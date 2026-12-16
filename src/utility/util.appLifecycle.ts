import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import {
  LAST_PERMISSION_CHECKED,
  LAST_UPDATE_CHECKED,
  EVENTS,
  PAGES,
  PortPlugin,
  IS_MIGRATION_CHECKED,
  LANGUAGE,
  MODES,
  HOMEHEADERLIST,
  ASSIGNMENT_TYPE,
  ASSIGNMENT_POPUP_SHOWN,
  QUIZ_POPUP_SHOWN,
} from '../common/constants';
import { ServiceConfig } from '../services/ServiceConfig';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import {
  AppUpdate,
  AppUpdateAvailability,
  AppUpdateResultCode,
} from '@capawesome/capacitor-app-update';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { schoolUtil } from './schoolUtil';
import { InAppReview } from '@capacitor-community/in-app-review';
import logger from './logger';
import { replaceWithNavigationTarget } from '../helper/navigation/NavigationHandler';
import { UtilNotifications } from './util.notifications';
import { DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE } from '../services/notifications/dailyRewardsNotificationsConfig';
import {
  SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS,
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS,
  SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE,
} from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import type { SchoolEnrollmentNotificationInteraction } from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import {
  getPendingSchoolEnrollmentInteractions,
  removePendingSchoolEnrollmentInteraction,
  savePendingSchoolEnrollmentInteraction,
} from '../services/notifications/schoolEnrollmentHomeworkAnalytics';

declare global {
  interface Window {
    __LIDO_COMMON_AUDIO_PATH__?: string;
  }
}

export interface HotUpdateState {
  status: string;
  progress: number;
  channel: string;
  lastChecked: string;
  lastUpdated: string;
  error: string;
  isAuto: boolean;
}

type NotificationNavigationData = {
  notificationType?: string;
  notification_id?: string;
  parent_user_id?: string;
  target_student_id?: string;
  template_id?: string;
  campaign_id?: string;
  language?: string;
  scheduled_at?: string;
  deep_link?: string;
  rewardProfileId?: string;
  classId?: string;
  assignmentId?: string;
};

export class UtilAppLifecycle extends UtilNotifications {
  static [key: string]: any;

  public static async startFlexibleUpdate(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const canCheckUpdate = this.canCheckUpdate(LAST_UPDATE_CHECKED);

      if (!canCheckUpdate) return;
      const result = await AppUpdate.getAppUpdateInfo();

      if (
        result.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE
      ) {
        return;
      }
      if (result.flexibleUpdateAllowed) {
        const appUpdateResult = await AppUpdate.startFlexibleUpdate();

        if (appUpdateResult.code === AppUpdateResultCode.OK) {
          await AppUpdate.completeFlexibleUpdate();
        }
      }
    } catch (error) {
      logger.error(
        '🚀 ~ file: util.ts:482 ~ startFlexibleUpdate ~ error:',
        JSON.stringify(error),
      );
    }
  }

  public static notificationsCount = 0;

  public static async notificationListener(
    onNotification: (extraData?: object) => void,
  ) {
    if (!Capacitor.isNativePlatform()) return;
    try {
      FirebaseMessaging.addListener(
        'notificationReceived',
        async ({ notification }) => {
          try {
            await LocalNotifications.schedule({
              notifications: [
                {
                  id: this.notificationsCount++,
                  body: notification.body ?? '',
                  title: notification.title ?? 'Chimple',
                  attachments: !!notification.image
                    ? [{ id: notification.image, url: notification.image }]
                    : undefined,
                  extra: notification.data,
                },
              ],
            });
            LocalNotifications.addListener(
              'localNotificationActionPerformed',
              (notification) => {
                const extraData = notification.notification.extra;
                onNotification(extraData);
              },
            );
          } catch (error) {
            logger.error(
              '🚀 ~ file: util.ts:630 ~ error:',
              JSON.stringify(error),
            );
          }
        },
      );
      const canCheckPermission = this.canCheckUpdate(LAST_PERMISSION_CHECKED);
      if (!canCheckPermission) return;
      const result = await FirebaseMessaging.checkPermissions();
      if (result.receive === 'granted') return;
      await FirebaseMessaging.requestPermissions();
    } catch (error) {
      logger.error(
        '🚀 ~ file: util.ts:514 ~ checkNotificationPermissionsAndType ~ error:',
        JSON.stringify(error),
      );
    }
  }

  public static async navigateTabByNotificationData(
    data?: NotificationNavigationData,
  ) {
    if (!data) return;
    const currentStudent = this.getCurrentStudent();
    const api = ServiceConfig.getI().apiHandler;
    const isSchoolEnrollmentNotification =
      data?.notificationType === SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE;
    if (
      data?.notificationType === DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE ||
      isSchoolEnrollmentNotification
    ) {
      if (isSchoolEnrollmentNotification) {
        this.beginSchoolEnrollmentNotificationInteraction(
          data,
          currentStudent?.id,
        );
      }
      const targetStudentId = data.target_student_id;
      if (targetStudentId && currentStudent?.id !== targetStudentId) {
        const students = await api.getParentStudentProfiles();
        const targetStudent = students.find(
          (student) => student.id === targetStudentId,
        );
        if (targetStudent)
          await this.setCurrentStudent(targetStudent, undefined, true);
      }
      let targetSchoolId = 'unknown';
      if (targetStudentId) {
        try {
          const linked = await api.getStudentClassesAndSchools(targetStudentId);
          targetSchoolId = linked.schools[0]?.id ?? 'unknown';
        } catch (error) {
          logger.warn('Unable to read notification target school', error);
        }
      }
      void this.logEvent(EVENTS.LOCAL_NOTIFICATION_OPENED, {
        student_id: targetStudentId ?? currentStudent?.id ?? 'unknown',
        school_id: targetSchoolId,
        language: localStorage.getItem(LANGUAGE) || 'en',
        template_id: data.template_id ?? '',
        campaign_id:
          data.campaign_id ??
          (isSchoolEnrollmentNotification
            ? SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID
            : ''),
        deep_link: data.deep_link ?? '',
        target_student_id: targetStudentId ?? '',
      });
      const deepLink =
        data.deep_link ??
        (isSchoolEnrollmentNotification
          ? `${PAGES.HOME}?tab=${HOMEHEADERLIST.ASSIGNMENT}`
          : '');
      if (deepLink) {
        replaceWithNavigationTarget(deepLink);
      }
      return;
    }
    if (data && data.notificationType === ASSIGNMENT_TYPE.REWARD) {
      const rewardProfileId = data.rewardProfileId;
      if (rewardProfileId)
        if (currentStudent?.id === rewardProfileId) {
          replaceWithNavigationTarget(
            PAGES.HOME + '?tab=' + HOMEHEADERLIST.HOME,
          );
        } else {
          await this.setCurrentStudent(null);
          const students = await api.getParentStudentProfiles();
          let matchingUser =
            students.find((user) => user.id === rewardProfileId) || students[0];
          if (matchingUser) {
            await this.setCurrentStudent(matchingUser, undefined, true);
            replaceWithNavigationTarget(
              PAGES.HOME + '?tab=' + HOMEHEADERLIST.HOME,
            );
          } else {
            return;
          }
        }
    } else if (data && data.notificationType === ASSIGNMENT_TYPE.ASSIGNMENT) {
      sessionStorage.setItem(ASSIGNMENT_POPUP_SHOWN, 'false');
      if (data.classId) {
        const classId = data.classId;
        if (!classId) return;
        const studentsData = await api.getStudentsForClass(classId);
        let tempStudentIds: string[] = [];
        for (let student of studentsData) {
          tempStudentIds.push(student.id);
        }
        let foundMatch = false;
        for (let studentId of tempStudentIds) {
          if (currentStudent?.id === studentId) {
            foundMatch = true;
            break;
          }
        }
        if (!foundMatch) {
          await this.setCurrentStudent(null);
          const students = await api.getParentStudentProfiles();
          let matchingUser =
            students.find((user) => tempStudentIds.includes(user.id)) ||
            students[0];
          if (matchingUser) {
            await this.setCurrentStudent(matchingUser, undefined, true);
            replaceWithNavigationTarget(
              PAGES.HOME + '?tab=' + HOMEHEADERLIST.ASSIGNMENT,
            );
          }
        } else {
          replaceWithNavigationTarget(
            PAGES.HOME + '?tab=' + HOMEHEADERLIST.ASSIGNMENT,
          );
          return;
        }
      }
    } else if (data && data.notificationType === ASSIGNMENT_TYPE.LIVEQUIZ) {
      sessionStorage.setItem(QUIZ_POPUP_SHOWN, 'false');
      if (data.classId) {
        const classId = data.classId;
        const studentsData = await api.getStudentsForClass(classId);
        let tempStudentIds: string[] = [];
        for (let student of studentsData) {
          tempStudentIds.push(student.id);
        }
        let foundMatch = false;
        for (let studentId of tempStudentIds) {
          if (currentStudent?.id === studentId) {
            replaceWithNavigationTarget(
              data.assignmentId
                ? PAGES.LIVE_QUIZ_JOIN + `?assignmentId=${data.assignmentId}`
                : PAGES.HOME + '?tab=' + HOMEHEADERLIST.LIVEQUIZ,
            );
            foundMatch = true;
            break;
          }
        }
        if (!foundMatch) {
          await this.setCurrentStudent(null);
          const students = await api.getParentStudentProfiles();
          let matchingUser =
            students.find((user) => tempStudentIds.includes(user.id)) ||
            students[0];
          if (matchingUser) {
            await this.setCurrentStudent(matchingUser, undefined, true);
            replaceWithNavigationTarget(
              PAGES.HOME + '?tab=' + HOMEHEADERLIST.LIVEQUIZ,
            );
          }
        }
      } else {
        replaceWithNavigationTarget(
          PAGES.HOME + '?tab=' + HOMEHEADERLIST.LIVEQUIZ,
        );
        return;
      }
    }
  }

  private static beginSchoolEnrollmentNotificationInteraction(
    data: NotificationNavigationData,
    currentStudentId?: string,
  ): void {
    const clickedAt = new Date();
    const notificationId =
      data.notification_id ??
      `${SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID}:${data.target_student_id ?? currentStudentId ?? 'unknown'}:${clickedAt.getTime()}`;
    const existingInteraction = getPendingSchoolEnrollmentInteractions().find(
      (entry) => entry.interaction.notification_id === notificationId,
    );
    if (existingInteraction) {
      const elapsed =
        clickedAt.getTime() -
        new Date(existingInteraction.interaction.clicked_at).getTime();
      if (
        Number.isFinite(elapsed) &&
        elapsed < SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS
      ) {
        return;
      }
      removePendingSchoolEnrollmentInteraction(existingInteraction.storageKey);
      void this.logSchoolEnrollmentNotificationInteraction(
        existingInteraction.interaction,
        false,
      );
    }
    const interaction: SchoolEnrollmentNotificationInteraction = {
      click_id: `${notificationId}:${clickedAt.getTime()}:${Math.random().toString(36).slice(2, 8)}`,
      notification_id: notificationId,
      parent_user_id: data.parent_user_id ?? '',
      target_student_id: data.target_student_id ?? currentStudentId ?? '',
      template_id: data.template_id ?? '',
      campaign_id: data.campaign_id ?? SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID,
      language: data.language ?? localStorage.getItem(LANGUAGE) ?? 'en',
      scheduled_at: data.scheduled_at ?? '',
      clicked_at: clickedAt.toISOString(),
    };
    const storageKey = savePendingSchoolEnrollmentInteraction(interaction);
    if (!storageKey) return;
    window.dispatchEvent(
      new Event(SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT),
    );
    window.setTimeout(() => {
      const pending = getPendingSchoolEnrollmentInteractions().find(
        (entry) => entry.storageKey === storageKey,
      );
      if (!pending) return;
      removePendingSchoolEnrollmentInteraction(storageKey);
      void this.logSchoolEnrollmentNotificationInteraction(
        pending.interaction,
        false,
      );
    }, SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS);
  }

  private static async logSchoolEnrollmentNotificationInteraction(
    interaction: SchoolEnrollmentNotificationInteraction,
    homeworkPageLanded: boolean,
  ): Promise<void> {
    await this.logEvent(EVENTS.SCHOOL_ENROLLMENT_NOTIFICATION_INTERACTION, {
      click_id: interaction.click_id,
      notification_id: interaction.notification_id,
      parent_user_id: interaction.parent_user_id,
      target_student_id: interaction.target_student_id,
      template_id: interaction.template_id,
      campaign_id: interaction.campaign_id,
      language: interaction.language,
      scheduled_at: interaction.scheduled_at,
      clicked_at: interaction.clicked_at,
      landed_at: homeworkPageLanded ? new Date().toISOString() : '',
      notification_clicked: true,
      homework_page_landed: homeworkPageLanded,
      landing_status: homeworkPageLanded
        ? SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS.LANDED
        : SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS.NOT_LANDED,
      platform: Capacitor.getPlatform(),
    });
  }

  public static canCheckUpdate(updateFor: string) {
    const tempLastUpdateChecked = localStorage.getItem(updateFor);
    const now = new Date();
    let lastUpdateChecked: Date | undefined;
    if (!!tempLastUpdateChecked) {
      lastUpdateChecked = new Date(tempLastUpdateChecked);
    }
    if (!lastUpdateChecked) {
      localStorage.setItem(updateFor, now.toString());
      return true;
    }
    const lessThanOneHourAgo = (date: Date): boolean => {
      const now = new Date();
      const ONE_HOUR = 60 * 60 * 1000; /* ms */
      const res = now.getTime() - date.getTime() < ONE_HOUR;
      return res;
    };
    const _canCheckUpdate = !lessThanOneHourAgo(lastUpdateChecked);
    if (_canCheckUpdate) {
      localStorage.setItem(updateFor, now.toString());
    }
    return _canCheckUpdate;
  }

  public static listenToNetwork() {}

  public static async showInAppReview() {
    try {
      await InAppReview.requestReview();
    } catch (error) {
      logger.error(
        '🚀 ~ file: util.ts:694 ~ showInAppReview ~ error:',
        JSON.stringify(error),
      );
    }
  }

  public static async fetchNotificationData() {
    if (!this.port) this.port = registerPlugin<PortPlugin>('Port');
    return this.port.fetchNotificationData();
  }

  public static async migrate() {
    if (
      !Capacitor.isNativePlatform() ||
      !!localStorage.getItem(IS_MIGRATION_CHECKED)
    )
      return { migrated: false };
    const path = await Filesystem.getUri({
      directory: Directory.Data,
      path: '',
    });
    const filePath = path.uri.replace('/files', '/databases/') + 'jsb.sqlite';
    const url = Capacitor.convertFileSrc(filePath);
    const res = await fetch(url);
    const isExists = res.ok;
    if (!isExists) return { migrated: false };

    if (!this.port) {
      this.port = registerPlugin<PortPlugin>('Port');
    }
    try {
      const port = await this.port.getMigrateUsers();
      const functions = getFunctions();
      const migrateUsers = httpsCallable(functions, 'MigrateUsers');
      const result = await migrateUsers({
        users: port.users,
      });
      void result.data;
    } catch (error) {
      logger.error('🚀 ~ file: util.ts:707 ~ migrate ~ error:', error);
      return { migrated: false };
    }
  }

  public static async getCanShowAvatar(): Promise<boolean> {
    try {
      const currMode = await schoolUtil.getCurrMode();

      if (currMode === MODES.SCHOOL) {
        return true;
      }

      const student = await this.getCurrentStudent();

      if (!student) {
        logger.error('Student is undefined or null');
        return false;
      }

      const api = ServiceConfig.getI().apiHandler;
      const studentResult = await api.getStudentClassesAndSchools(student.id);

      if (
        studentResult &&
        studentResult.classes &&
        studentResult.classes.length > 0
      ) {
        return true;
      }

      // If Remote Config allows showing avatar, return true
      const canShowAvatarValue = false;

      return canShowAvatarValue;
    } catch (error) {
      logger.error('Error in getCanShowAvatar:', error);
      return false;
    }
  }
}
