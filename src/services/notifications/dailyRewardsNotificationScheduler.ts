import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { GrowthBook } from '@growthbook/growthbook-react';
import { getCachedGrowthBookFeatureValue } from '../../growthbook/Growthbook';
import { store } from '../../redux/store';
import { ServiceConfig } from '../ServiceConfig';
import logger from '../../utility/logger';
import {
  CURRENT_STUDENT,
  EVENTS,
  HOMEHEADERLIST,
  LANGUAGE,
  PAGES,
  RESULT_STATUS,
  TableTypes,
} from '../../common/constants';
import { Util } from '../../utility/util';
import {
  DAILY_REWARDS_NOTIFICATIONS_CONFIG,
  DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
  DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE,
} from './dailyRewardsNotificationsConfig';
import type {
  DailyRewardsLanguage,
  DailyRewardsNotificationCampaign,
  DailyRewardsNotificationsConfig,
} from './dailyRewardsNotificationsConfig';
import {
  dateKey,
  matchesCampaign,
  StudentActivity,
} from './dailyRewardsNotificationRules';
import {
  SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE,
  SCHOOL_ENROLLMENT_HOMEWORK_PROGRESS_KEY_PREFIX,
} from './schoolEnrollmentHomeworkNotificationsConfig';
import type {
  SchoolEnrollmentHomeworkLanguage,
  SchoolEnrollmentHomeworkNotificationsConfig,
  SchoolEnrollmentHomeworkTemplate,
} from './schoolEnrollmentHomeworkNotificationsConfig';
import {
  buildSchoolEnrollmentSchedule,
  nextSchoolEnrollmentStartDate,
  schoolEnrollmentScheduleSignature,
} from './schoolEnrollmentHomeworkSchedule';
import type { SchoolEnrollmentScheduleState } from './schoolEnrollmentHomeworkSchedule';
import {
  getSchoolEnrollmentCreationEventKey,
  markSchoolEnrollmentCreationEventLogged,
} from './schoolEnrollmentHomeworkAnalytics';

type HistoryEntry = { templateId: string; sentAt: string };
type LocalNotification = Parameters<
  typeof LocalNotifications.schedule
>[0]['notifications'][number];
type RichLocalNotificationsPlugin = {
  cacheImages(options: {
    assets: Array<{ imageId: string; url: string }>;
  }): Promise<void>;
  schedule(options: {
    notifications: Array<Record<string, unknown>>;
  }): Promise<void>;
  clearScheduled(): Promise<void>;
};
type SchoolEnrollmentNotificationCreationContext = {
  notificationId: string;
  parentUserId: string;
  targetStudentId: string;
  templateId: string;
  language: SchoolEnrollmentHomeworkLanguage;
  scheduledAt: Date;
};
type SchoolEnrollmentNotificationBuildResult = {
  notifications: LocalNotification[];
  creationContexts: SchoolEnrollmentNotificationCreationContext[];
};

const richLocalNotifications = registerPlugin<RichLocalNotificationsPlugin>(
  'RichLocalNotifications',
);
const HISTORY_KEY = 'daily_rewards_notification_history_v2';
export const DAILY_REWARDS_ACTIVITY_CHANGED =
  'daily-rewards-pathway-activity-changed';

const interpolate = (text: string, childName: string, dailyReward: string) =>
  text
    .replaceAll('{child_name}', childName)
    .replaceAll('{daily_reward}', dailyReward);

export class DailyRewardsNotificationScheduler {
  private static growthbook?: GrowthBook;
  private static scheduleQueue: Promise<void> = Promise.resolve();

  static setGrowthBookClient(growthbook?: GrowthBook): void {
    this.growthbook = growthbook;
  }

  static schedule(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return Promise.resolve();
    const scheduled = this.scheduleQueue.then(() => this.scheduleOnce());
    this.scheduleQueue = scheduled.catch(() => {});
    return scheduled;
  }

  private static async scheduleOnce(): Promise<void> {
    let enrollmentBuildResult:
      | SchoolEnrollmentNotificationBuildResult
      | undefined;
    try {
      const now = new Date();
      const isAndroid = Capacitor.getPlatform() === 'android';
      const history = isAndroid
        ? []
        : this.history().filter(
            (entry) => new Date(entry.sentAt).getTime() <= now.getTime(),
          );
      const api = ServiceConfig.getI().apiHandler;
      const students = await api.getParentStudentProfiles();
      const candidates = (
        await Promise.all(
          students.map(async (student) => {
            try {
              const language = await this.languageForStudent(student);
              return {
                student,
                language,
                config: await this.configForStudent(student, language),
              };
            } catch (error) {
              logger.warn(
                'Unable to evaluate daily rewards for student',
                error,
              );
              return {
                student,
                language: 'en' as DailyRewardsLanguage,
                config: DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
              };
            }
          }),
        )
      ).filter(({ config }) => config.global_enable);
      const enrollmentConfig = getCachedGrowthBookFeatureValue<
        SchoolEnrollmentHomeworkNotificationsConfig | undefined
      >(SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG, undefined);
      if (!enrollmentConfig?.global_enable) {
        await this.clearSchoolEnrollmentSequence();
      }
      enrollmentBuildResult = enrollmentConfig?.global_enable
        ? await this.buildSchoolEnrollmentNotifications(
            students,
            enrollmentConfig,
            now,
            isAndroid,
          )
        : {
            notifications: [],
            creationContexts: [],
          };
      const enrollmentNotifications = enrollmentBuildResult.notifications;
      if (!candidates.length && !enrollmentNotifications.length) {
        await this.clearScheduled();
        if (!isAndroid) this.saveHistory(history);
        return;
      }
      const selectedCandidate = candidates.length
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : undefined;
      const config =
        selectedCandidate?.config ?? DAILY_REWARDS_NOTIFICATIONS_DEFAULT;
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== 'granted') {
        const requested = await LocalNotifications.requestPermissions();
        if (requested.display !== 'granted') return;
      }
      const channels = new Map(Object.entries(config.channels));
      if (enrollmentConfig?.global_enable) {
        channels.set(enrollmentConfig.channel.id, {
          name: enrollmentConfig.channel.name,
          description: enrollmentConfig.channel.description,
        });
      }
      await Promise.all(
        Array.from(channels.entries()).map(([id, channel]) =>
          LocalNotifications.createChannel({
            id,
            name: channel.name,
            description: channel.description,
            importance: 4,
            visibility: 1,
          }),
        ),
      );
      const notifications: LocalNotification[] = [...enrollmentNotifications];
      const selectedHistory = [...history];
      if (selectedCandidate) {
        const { student, language } = selectedCandidate;
        const playedDatesByStudent = isAndroid
          ? new Map<string, StudentActivity>()
          : await this.getPlayedDatesByStudent([student]);
        const rewardsByStudent = await this.getDailyRewardsByStudent([student]);
        for (
          let offset = 0;
          offset <= Math.max(0, config.max_lookahead_days);
          offset++
        ) {
          const date = new Date(now);
          date.setDate(now.getDate() + offset);
          for (const campaign of config.campaigns) {
            const at = this.toTriggerDate(date, campaign.trigger_time);
            if (at <= now) continue;
            if (
              !isAndroid &&
              !matchesCampaign(
                campaign,
                date,
                offset,
                playedDatesByStudent.get(student.id) ?? {
                  records: [],
                  dates: new Set(),
                  completedCount: 0,
                  completedDates: [],
                },
              )
            )
              continue;
            const template = isAndroid
              ? campaign.templates[0]
              : this.pickTemplate(
                  campaign,
                  campaign.cooldown_days ?? config.anti_spam_cooldown_days,
                  at,
                  selectedHistory,
                );
            if (!template) continue;
            const copy = this.resolveTemplateCopy(template, language);
            const childName = student.name?.trim() || copy.fallbackChildName;
            const deepLink =
              template.deep_links[
                Math.floor(Math.random() * template.deep_links.length)
              ] ?? 'home';
            const imageUrl = this.imageUrl(config, template);
            notifications.push({
              id: this.notificationId(student.id, campaign.id, date),
              title: interpolate(
                copy.title,
                childName,
                rewardsByStudent.get(student.id) ?? 'daily reward',
              ),
              body: interpolate(
                copy.body,
                childName,
                rewardsByStudent.get(student.id) ?? 'daily reward',
              ),
              channelId: campaign.channel_id ?? 'daily_rewards',
              attachments: imageUrl
                ? [
                    {
                      id: this.imageCacheKey(template, imageUrl),
                      url: imageUrl,
                    },
                  ]
                : undefined,
              schedule: { at, allowWhileIdle: true },
              extra: {
                notificationType: DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE,
                target_student_id: student.id,
                deep_link:
                  deepLink === 'homework'
                    ? `${PAGES.HOME}?tab=${HOMEHEADERLIST.ASSIGNMENT}`
                    : `${PAGES.HOME}?tab=${HOMEHEADERLIST.HOME}`,
                template_id: copy.id,
                campaign_id: campaign.id,
                guard: isAndroid
                  ? {
                      trigger: campaign.trigger,
                      eligibility: campaign.eligibility,
                      activity_sources: campaign.activity_sources,
                      template_id: template.id,
                      cooldown_days:
                        campaign.cooldown_days ??
                        config.anti_spam_cooldown_days,
                      variants: campaign.templates.map((candidate) => {
                        const candidateCopy = this.resolveTemplateCopy(
                          candidate,
                          language,
                        );
                        const candidateName =
                          student.name?.trim() ||
                          candidateCopy.fallbackChildName;
                        const candidateLink =
                          candidate.deep_links[
                            Math.floor(
                              Math.random() * candidate.deep_links.length,
                            )
                          ] ?? 'home';
                        const candidateImage = this.imageUrl(config, candidate);
                        return {
                          template_id: candidate.id,
                          copy_id: candidateCopy.id,
                          weight: candidate.weight,
                          title: interpolate(
                            candidateCopy.title,
                            candidateName,
                            rewardsByStudent.get(student.id) ?? 'daily reward',
                          ),
                          body: interpolate(
                            candidateCopy.body,
                            candidateName,
                            rewardsByStudent.get(student.id) ?? 'daily reward',
                          ),
                          image_id: candidateImage
                            ? this.imageCacheKey(candidate, candidateImage)
                            : undefined,
                          deep_link:
                            candidateLink === 'homework'
                              ? `${PAGES.HOME}?tab=${HOMEHEADERLIST.ASSIGNMENT}`
                              : `${PAGES.HOME}?tab=${HOMEHEADERLIST.HOME}`,
                        };
                      }),
                    }
                  : undefined,
              },
            });
            if (!isAndroid) {
              selectedHistory.push({
                templateId: template.id,
                sentAt: at.toISOString(),
              });
            }
          }
        }
      }
      if (!notifications.length) {
        await this.clearScheduled();
        if (!isAndroid) this.saveHistory(history);
        return;
      }
      await this.sendNotifications(config, notifications);
      if (enrollmentConfig?.global_enable) {
        await Promise.all(
          enrollmentBuildResult.creationContexts.map((context) =>
            this.reportSchoolEnrollmentCreation(context, enrollmentConfig),
          ),
        );
      }
      if (!isAndroid) this.saveHistory(selectedHistory);
    } catch (error) {
      logger.error('Failed to schedule daily reward notifications', error);
    }
  }

  private static async buildSchoolEnrollmentNotifications(
    students: TableTypes<'user'>[],
    config: SchoolEnrollmentHomeworkNotificationsConfig,
    now: Date,
    isAndroid: boolean,
  ): Promise<SchoolEnrollmentNotificationBuildResult> {
    // Persisting the child rotation and date-level variation makes repeated
    // app opens update the same daily reminder instead of creating new ones.
    if (!config.global_enable) {
      return {
        notifications: [],
        creationContexts: [],
      };
    }
    const api = ServiceConfig.getI().apiHandler;
    const parent = await ServiceConfig.getI().authHandler.getCurrentUser();
    if (!parent?.id) {
      return {
        notifications: [],
        creationContexts: [],
      };
    }

    const profiles = Array.from(
      new Map(
        students
          .filter(({ id }) => !!id)
          .map((student) => [student.id, student]),
      ).values(),
    );
    const statuses = await Promise.all(
      profiles.map(async (student) => {
        try {
          const links = await api.getStudentClassesAndSchools(student.id);
          return {
            id: student.id,
            isLinked: links.classes.length > 0,
          };
        } catch (error) {
          logger.warn(
            'Unable to check school link status; skipping an enrollment reminder.',
            error,
          );
          return { id: student.id, isLinked: true };
        }
      }),
    );
    const eligibleIds = statuses
      .filter(({ isLinked }) => !isLinked)
      .map(({ id }) => id)
      .sort((left, right) => left.localeCompare(right));
    // The day is the idempotency boundary: one notification can be replaced
    // while rescheduling the same parent/date, but never duplicated.
    const storageKey = `${SCHOOL_ENROLLMENT_HOMEWORK_PROGRESS_KEY_PREFIX}${parent.id}`;
    if (!eligibleIds.length) {
      localStorage.removeItem(storageKey);
      return {
        notifications: [],
        creationContexts: [],
      };
    }

    const signature = schoolEnrollmentScheduleSignature(config);
    const previous = this.readSchoolEnrollmentSequence(storageKey);
    const canContinue = previous?.config_signature === signature;
    const eligibleIdSet = new Set(eligibleIds);
    const orderedStudentIds = canContinue
      ? [
          ...previous.student_ids.filter((id) => eligibleIdSet.has(id)),
          ...eligibleIds.filter((id) => !previous.student_ids.includes(id)),
        ]
      : eligibleIds;
    const startDate = canContinue
      ? new Date(`${previous.start_date}T00:00:00`)
      : config.start_date
        ? new Date(`${config.start_date}T00:00:00`)
        : nextSchoolEnrollmentStartDate(now, config.trigger_time);
    if (!startDate || !Number.isFinite(startDate.getTime())) {
      localStorage.removeItem(storageKey);
      return {
        notifications: [],
        creationContexts: [],
      };
    }
    const selectedTemplateIdsByDate = canContinue
      ? { ...previous.selected_template_ids_by_date }
      : {};
    const selectedSendTimesByDate = canContinue
      ? { ...previous.selected_send_times_by_date }
      : {};
    const state: SchoolEnrollmentScheduleState = {
      start_date: dateKey(startDate),
      student_ids: orderedStudentIds,
      selected_template_ids_by_date: selectedTemplateIdsByDate,
      selected_send_times_by_date: selectedSendTimesByDate,
      config_signature: signature,
    };

    const schedule = buildSchoolEnrollmentSchedule(
      state.student_ids,
      state,
      now,
      config,
    );
    if (!schedule.length) {
      // Keep the campaign start date after the last send so opening the app
      // cannot restart a completed duration window.
      localStorage.setItem(storageKey, JSON.stringify(state));
      return {
        notifications: [],
        creationContexts: [],
      };
    }

    const profileById = new Map(
      profiles.map((student) => [student.id, student]),
    );
    const languagesByStudent = new Map<
      string,
      SchoolEnrollmentHomeworkLanguage
    >();
    await Promise.all(
      eligibleIds.map(async (studentId) => {
        const student = profileById.get(studentId);
        if (student) {
          languagesByStudent.set(
            studentId,
            await this.schoolEnrollmentLanguageForStudent(student),
          );
        }
      }),
    );
    const notifications: LocalNotification[] = [];
    const creationContexts: SchoolEnrollmentNotificationCreationContext[] = [];
    for (const scheduledDate of Object.keys(selectedTemplateIdsByDate)) {
      if (scheduledDate < dateKey(now)) {
        delete selectedTemplateIdsByDate[scheduledDate];
      }
    }
    for (const scheduledDate of Object.keys(selectedSendTimesByDate)) {
      if (scheduledDate < dateKey(now)) {
        delete selectedSendTimesByDate[scheduledDate];
      }
    }
    for (const item of schedule) {
      if (!eligibleIdSet.has(item.studentId)) continue;
      const student = profileById.get(item.studentId);
      const scheduledDate = item.scheduledDate;
      const scheduledAt = this.schoolEnrollmentSendTime(
        scheduledDate,
        selectedSendTimesByDate[scheduledDate],
        config.trigger_time,
        now,
      );
      if (!scheduledAt || scheduledAt <= now) continue;
      selectedSendTimesByDate[scheduledDate] = scheduledAt.toISOString();
      let template = config.templates.find(
        ({ id }) => id === selectedTemplateIdsByDate[scheduledDate],
      );
      if (!template) {
        template =
          config.templates[Math.floor(Math.random() * config.templates.length)];
        if (template) selectedTemplateIdsByDate[scheduledDate] = template.id;
      }
      if (!student || !template) continue;
      const language = languagesByStudent.get(student.id) ?? 'en';
      const copy = this.resolveSchoolEnrollmentCopy(template, language);
      const childName = student.name?.trim();
      const title = childName
        ? copy.title_with_child_name.replaceAll('{child_name}', childName)
        : copy.title_without_child_name;
      const deepLink = `${PAGES.HOME}?tab=${HOMEHEADERLIST.ASSIGNMENT}`;
      const templateId = `${SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID}_${student.id}_${template.id}`;
      const notificationId = this.notificationId(
        parent.id,
        SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
        scheduledAt,
      );
      notifications.push({
        id: notificationId,
        title,
        body: copy.body,
        channelId: config.channel.id,
        schedule: { at: scheduledAt, allowWhileIdle: true },
        extra: {
          notificationType: SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE,
          notification_id: String(notificationId),
          parent_user_id: parent.id,
          target_student_id: student.id,
          deep_link: deepLink,
          template_id: template.id,
          campaign_id: SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
          scheduled_at: scheduledAt.toISOString(),
          language,
          ...(isAndroid
            ? {
                guard: {
                  target_student_id: student.id,
                  template_id: templateId,
                },
              }
            : {}),
        },
      });
      creationContexts.push({
        notificationId: String(notificationId),
        parentUserId: parent.id,
        targetStudentId: student.id,
        templateId: template.id,
        language,
        scheduledAt,
      });
    }
    localStorage.setItem(storageKey, JSON.stringify(state));
    return {
      notifications,
      creationContexts,
    };
  }

  private static schoolEnrollmentSendTime(
    scheduledDate: string,
    savedTime: string | undefined,
    triggerTime: string | undefined,
    now: Date,
  ): Date | undefined {
    if (savedTime) {
      const parsed = new Date(savedTime);
      if (
        Number.isFinite(parsed.getTime()) &&
        dateKey(parsed) === scheduledDate
      ) {
        return parsed;
      }
    }

    const scheduledAt = new Date(`${scheduledDate}T00:00:00`);
    if (triggerTime) {
      const [hours, minutes] = triggerTime.split(':').map(Number);
      scheduledAt.setHours(hours, minutes, 0, 0);
      return scheduledAt;
    }

    const endOfDay = new Date(scheduledAt);
    endOfDay.setHours(23, 59, 59, 999);
    const earliestTime =
      dateKey(now) === scheduledDate
        ? Math.max(now.getTime(), scheduledAt.getTime())
        : scheduledAt.getTime();
    const availableMs = endOfDay.getTime() - earliestTime;
    if (availableMs <= 0) return undefined;
    return new Date(earliestTime + Math.floor(Math.random() * availableMs));
  }

  private static resolveSchoolEnrollmentCopy(
    template: SchoolEnrollmentHomeworkTemplate,
    language: SchoolEnrollmentHomeworkLanguage,
  ) {
    const translations = Object.entries(template.translations ?? {});
    const normalizedLanguage = this.normalizeLanguageCode(language);
    const exactTranslation = translations.find(
      ([code]) => this.normalizeLanguageCode(code) === normalizedLanguage,
    )?.[1];
    const baseLanguage = normalizedLanguage.split('-')[0];
    const baseTranslation = translations.find(
      ([code]) => this.normalizeLanguageCode(code) === baseLanguage,
    )?.[1];
    return exactTranslation ?? baseTranslation ?? template;
  }

  private static readSchoolEnrollmentSequence(
    storageKey: string,
  ): SchoolEnrollmentScheduleState | undefined {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return undefined;
      const state = JSON.parse(raw) as SchoolEnrollmentScheduleState;
      const selectedTemplateIdsByDate =
        state.selected_template_ids_by_date ?? {};
      const selectedSendTimesByDate = state.selected_send_times_by_date ?? {};
      return /^\d{4}-\d{2}-\d{2}$/.test(state.start_date) &&
        Array.isArray(state.student_ids) &&
        state.student_ids.every((id) => typeof id === 'string' && !!id) &&
        typeof state.config_signature === 'string' &&
        typeof selectedTemplateIdsByDate === 'object' &&
        !Array.isArray(selectedTemplateIdsByDate) &&
        Object.entries(selectedTemplateIdsByDate).every(
          ([date, templateId]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) && typeof templateId === 'string',
        ) &&
        typeof selectedSendTimesByDate === 'object' &&
        !Array.isArray(selectedSendTimesByDate) &&
        Object.entries(selectedSendTimesByDate).every(
          ([date, sendTime]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            typeof sendTime === 'string' &&
            Number.isFinite(new Date(sendTime).getTime()),
        )
        ? {
            ...state,
            selected_template_ids_by_date: selectedTemplateIdsByDate,
            selected_send_times_by_date: selectedSendTimesByDate,
          }
        : undefined;
    } catch {
      return undefined;
    }
  }

  private static async clearSchoolEnrollmentSequence(): Promise<void> {
    const parent = await ServiceConfig.getI().authHandler.getCurrentUser();
    if (!parent?.id) return;
    localStorage.removeItem(
      `${SCHOOL_ENROLLMENT_HOMEWORK_PROGRESS_KEY_PREFIX}${parent.id}`,
    );
  }

  private static async configForStudent(
    student: TableTypes<'user'>,
    language: DailyRewardsLanguage,
  ): Promise<DailyRewardsNotificationsConfig> {
    const growthbook = this.growthbook;
    if (!growthbook || !Object.keys(growthbook.getFeatures()).length) {
      let activeId = growthbook?.getAttributes().student_id;
      if (!activeId) {
        try {
          activeId = JSON.parse(
            localStorage.getItem(CURRENT_STUDENT) ?? 'null',
          )?.id;
        } catch {
          activeId = undefined;
        }
      }
      return activeId === student.id
        ? getCachedGrowthBookFeatureValue(
            DAILY_REWARDS_NOTIFICATIONS_CONFIG,
            DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
          )
        : DAILY_REWARDS_NOTIFICATIONS_DEFAULT;
    }
    const current = growthbook.getAttributes();
    const auth = store.getState().auth;
    const linked =
      await ServiceConfig.getI().apiHandler.getStudentClassesAndSchools(
        student.id,
      );
    const attributes = {
      parent_id: current.parent_id ?? auth.user?.id ?? auth.authUser?.id,
      language,
      device_language: current.device_language,
      platform: current.platform,
      count_of_children: current.count_of_children,
      id: student.id,
      student_id: student.id,
      age: student.age,
      curriculum_id: student.curriculum_id,
      grade_id: student.grade_id,
      gender: student.gender,
      stars: student.stars ?? 0,
      school_ids: linked.schools.map((school) => school.id),
      school_name: linked.schools[0]?.name,
      class_ids: linked.classes.map((studentClass) => studentClass.id),
    };
    const evaluator = new GrowthBook({
      attributes,
      features: growthbook.getFeatures(),
      experiments: growthbook.getExperiments(),
      savedGroups: growthbook.getDecryptedPayload().savedGroups,
      url: growthbook.getUrl(),
      forcedFeatureValues: growthbook.getForcedFeatures(),
      forcedVariations: growthbook.getForcedVariations(),
    });
    return evaluator.getFeatureValue(
      DAILY_REWARDS_NOTIFICATIONS_CONFIG,
      DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
    );
  }

  private static async languageForStudent(
    student: TableTypes<'user'>,
  ): Promise<DailyRewardsLanguage> {
    if (!student.language_id) return this.localLanguageFallback();
    try {
      const language = await ServiceConfig.getI().apiHandler.getLanguageWithId(
        student.language_id,
      );
      const code = language?.code?.toLowerCase().split(/[-_]/)[0];
      if (code === 'hi' || code === 'kn') return code;
    } catch (error) {
      logger.warn('Unable to resolve notification student language', error);
    }
    return this.localLanguageFallback();
  }

  private static async schoolEnrollmentLanguageForStudent(
    student: TableTypes<'user'>,
  ): Promise<SchoolEnrollmentHomeworkLanguage> {
    if (!student.language_id) return this.localLanguageCodeFallback();
    try {
      const language = await ServiceConfig.getI().apiHandler.getLanguageWithId(
        student.language_id,
      );
      const code = this.normalizeLanguageCode(language?.code);
      if (code) return code;
    } catch (error) {
      logger.warn('Unable to resolve enrollment notification language', error);
    }
    return this.localLanguageCodeFallback();
  }

  private static normalizeLanguageCode(
    code: string | null | undefined,
  ): string {
    return code?.trim().toLowerCase().replaceAll('_', '-') ?? '';
  }

  private static localLanguageCodeFallback(): string {
    return this.normalizeLanguageCode(localStorage.getItem(LANGUAGE)) || 'en';
  }

  private static localLanguageFallback(): DailyRewardsLanguage {
    const code = localStorage.getItem(LANGUAGE)?.toLowerCase().split(/[-_]/)[0];
    return code === 'hi' || code === 'kn' ? code : 'en';
  }

  private static resolveTemplateCopy(
    template: DailyRewardsNotificationCampaign['templates'][number],
    language: DailyRewardsLanguage,
  ): { id: string; title: string; body: string; fallbackChildName: string } {
    const translation =
      language === 'en' ? undefined : template.translations?.[language];
    return {
      id: translation?.id ?? template.id,
      title: translation?.title ?? template.title,
      body: translation?.body ?? template.body,
      fallbackChildName:
        translation?.fallback_child_name ??
        template.fallback_child_name ??
        'Your child',
    };
  }

  static async prefetchImages(
    config: DailyRewardsNotificationsConfig,
  ): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') return;
    const assets = Array.from(
      new Map(
        config.campaigns
          .flatMap((campaign) => campaign.templates)
          .map((template) => {
            const url = this.imageUrl(config, template);
            return url ? [this.imageCacheKey(template, url), url] : undefined;
          })
          .filter((asset): asset is [string, string] => !!asset),
      ),
    ).map(([imageId, url]) => ({ imageId, url }));
    if (assets.length) await richLocalNotifications.cacheImages({ assets });
  }

  private static async getPlayedDatesByStudent(
    students: TableTypes<'user'>[],
  ): Promise<Map<string, StudentActivity>> {
    const api = ServiceConfig.getI().apiHandler;
    const datesByStudent = new Map<string, StudentActivity>();
    await Promise.all(
      students.map(async (student) => {
        const results = await api.getStudentResult(student.id, true);
        const completed = results.filter(
          (row) =>
            !row.is_deleted &&
            !!row.created_at &&
            row.status === RESULT_STATUS.COMPLETED,
        );
        const records = completed.map((row) => ({
          date: dateKey(new Date(row.created_at)),
          source: row.source ?? null,
        }));
        datesByStudent.set(student.id, {
          records,
          dates: new Set(records.map((record) => record.date)),
          completedCount: completed.length,
          completedDates: records.map((record) => record.date),
        });
      }),
    );
    return datesByStudent;
  }

  private static async getDailyRewardsByStudent(
    students: TableTypes<'user'>[],
  ): Promise<Map<string, string>> {
    const api = ServiceConfig.getI().apiHandler;
    const rewards = new Map<string, string>();
    await Promise.all(
      students.map(async (student) => {
        try {
          const rewardId = student.reward
            ? JSON.parse(student.reward).reward_id
            : undefined;
          if (!rewardId) return;
          const reward = await api.getRewardById(rewardId);
          const name =
            (reward as { name?: string; display_name?: string })
              ?.display_name ?? (reward as { name?: string })?.name;
          if (name) rewards.set(student.id, name);
        } catch {
          // A malformed local reward must not prevent scheduling reminders.
        }
      }),
    );
    return rewards;
  }

  private static imageUrl(
    config: DailyRewardsNotificationsConfig,
    template: DailyRewardsNotificationCampaign['templates'][number],
  ): string | undefined {
    if (/^https:\/\//.test(template.image_url ?? '')) return template.image_url;
    return template.image_id && config.asset_base_url
      ? [
          config.asset_base_url,
          encodeURIComponent(template.image_id) + '.png',
        ].join('/')
      : undefined;
  }

  private static imageCacheKey(
    template: DailyRewardsNotificationCampaign['templates'][number],
    imageUrl?: string,
  ): string {
    return `${template.image_id ?? 'url'}_${this.hash(imageUrl ?? '')}`;
  }

  private static hash(value: string): string {
    let hash = 5381;
    for (let index = 0; index < value.length; index++) {
      hash = (hash * 33) ^ value.charCodeAt(index);
    }
    return (hash >>> 0).toString(36);
  }

  private static async sendNotifications(
    config: DailyRewardsNotificationsConfig,
    notifications: LocalNotification[],
  ): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') {
      await this.clearScheduled();
      if (notifications.length) {
        await LocalNotifications.schedule({ notifications });
      }
      return;
    }
    await richLocalNotifications.schedule({
      notifications: notifications.map(this.toNativeNotification),
    });
    void this.prefetchImages(config).catch((error) =>
      logger.warn('[Daily Rewards] image prefetch failed', error),
    );
  }

  private static async reportSchoolEnrollmentCreation(
    context: SchoolEnrollmentNotificationCreationContext,
    config: SchoolEnrollmentHomeworkNotificationsConfig,
  ): Promise<void> {
    const eventKey = getSchoolEnrollmentCreationEventKey(
      context.notificationId,
      context.scheduledAt.toISOString(),
    );
    if (!eventKey) return;
    const logged = await Util.logEvent(
      EVENTS.SCHOOL_ENROLLMENT_NOTIFICATION_CREATION,
      {
        notification_id: context.notificationId,
        parent_user_id: context.parentUserId,
        target_student_id: context.targetStudentId,
        campaign_id: SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
        template_id: context.templateId,
        language: context.language,
        scheduled_at: context.scheduledAt.toISOString(),
        platform: Capacitor.getPlatform(),
        trigger_time: config.trigger_time ?? 'random',
        frequency_days: config.frequency_days,
        duration_days: config.duration_days,
        start_date: config.start_date ?? '',
        end_date: config.end_date ?? '',
      },
    );
    if (logged) markSchoolEnrollmentCreationEventLogged(eventKey);
  }

  private static toNativeNotification(
    notification: LocalNotification,
  ): Record<string, unknown> {
    return {
      id: notification.id,
      title: notification.title,
      body: notification.body,
      channelId: notification.channelId,
      at: notification.schedule?.at?.getTime() ?? 0,
      imageId: notification.attachments?.[0]?.id,
      extra: notification.extra,
    };
  }

  private static async clearScheduled(): Promise<void> {
    if (Capacitor.getPlatform() === 'android') {
      await richLocalNotifications.clearScheduled();
      return;
    }
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  }

  private static toTriggerDate(date: Date, value: string): Date {
    const [hours, minutes] = value.split(':').map(Number);
    const at = new Date(date);
    at.setHours(hours || 0, minutes || 0, 0, 0);
    return at;
  }

  private static notificationId(
    notificationOwnerId: string,
    campaignId: string,
    date: Date,
  ): number {
    return (
      ((`${notificationOwnerId}:${campaignId}:${dateKey(date)}`
        .split('')
        .reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) | 0, 0) >>>
        0) %
        2_147_483_646) +
      1
    );
  }

  private static pickTemplate(
    campaign: DailyRewardsNotificationCampaign,
    cooldownDays: number,
    scheduledAt: Date,
    history: HistoryEntry[],
  ) {
    const cutoff = scheduledAt.getTime() - cooldownDays * 86_400_000;
    const recentHistory = history.filter((entry) => {
      const sentAt = new Date(entry.sentAt).getTime();
      return sentAt >= cutoff && sentAt <= scheduledAt.getTime();
    });
    const eligible = campaign.templates.filter(
      (template) =>
        !recentHistory.some((entry) => entry.templateId === template.id),
    );
    if (!eligible.length) return undefined;
    const weight = eligible.reduce(
      (total, template) => total + Math.max(1, template.weight),
      0,
    );
    let cursor = Math.random() * weight;
    return eligible.find(
      (template) => (cursor -= Math.max(1, template.weight)) < 0,
    );
  }

  private static history(): HistoryEntry[] {
    try {
      return JSON.parse(
        localStorage.getItem(HISTORY_KEY) ?? '[]',
      ) as HistoryEntry[];
    } catch {
      return [];
    }
  }

  private static saveHistory(history: HistoryEntry[]): void {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-100)));
  }
}
