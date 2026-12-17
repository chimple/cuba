import {
  getCachedHomeActivationEligibility,
  getHomeActivationEligibility,
} from './getHomeActivationEligibility';
import { IonPage, IonHeader, useIonViewWillEnter } from '@ionic/react';
import { FC, useCallback, useEffect, useRef, useState } from 'react';
import {
  HOMEHEADERLIST,
  HOME_SUBJECT_BUTTON_ENABLED,
  PAGES,
  PREVIOUS_SELECTED_COURSE,
  DEFAULT_HEADER_ICON_CONFIGS,
  CONTINUE,
  LIVE_QUIZ,
  SHOW_DAILY_PROGRESS_FLAG,
  IS_CONECTED,
  TableTypes,
  LANGUAGE,
  IS_REWARD_FEATURE_ON,
  GENERIC_POP_UP,
  SOURCE,
  CURRENT_HEADER,
} from '../common/constants';
import HomeHeader from '../components/HomeHeader';
import { useHistory, useLocation } from 'react-router';
import { Util } from '../utility/util';
import { ServiceConfig } from '../services/ServiceConfig';
import { App } from '@capacitor/app';
import SkeltonLoading from '../components/SkeltonLoading';
import { AvatarObj } from '../components/animation/Avatar';
import { updateLocalAttributes, useGbContext } from '../growthbook/Growthbook';
import i18n from '../i18n';
import { useFeatureIsOn, useFeatureValue } from '@growthbook/growthbook-react';
import WinterCampaignPopupGating from '../components/WinterCampaignPopup/WinterCampaignPopupGating';
import PopupManager from '../components/GenericPopUp/GenericPopUpManager';
import ActivationLessonBanner from '../components/activationLesson/ActivationLessonBanner';
import logger from '../utility/logger';
import { useActivationLessonCompletionListener } from '../utility/activationLessonProgress';
import {
  fetchLessonsById,
  HomeworkPathwayLesson,
} from '../components/assignment/homeworkPathwayHelpers';
import { markHomeworkAssignmentsCacheStale } from '../components/assignment/homeworkPathwayLocalCache';
import { cacheHomeHomeworkPaths } from './cacheHomeHomeworkPaths';
import { summarizeHomeAssignments } from './homeAssignmentSummary';
import { replaceWithNavigationTarget } from '../helper/navigation/NavigationHandler';
import { getAppSearchParams } from '../utility/routerLocation';
import { PopupConfig } from '../components/GenericPopUp/GenericPopUpType';
import { Capacitor } from '@capacitor/core';
import { EVENTS } from '../common/constants';
import {
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS,
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS,
  SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
} from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import {
  getPendingSchoolEnrollmentInteractions,
  removePendingSchoolEnrollmentInteraction,
} from '../services/notifications/schoolEnrollmentHomeworkAnalytics';
const localData: any = {};
export const useHome = () => {
  const initialStudentId = Util.getCurrentStudent()?.id ?? null;
  const cachedActivationEligibility = initialStudentId
    ? getCachedHomeActivationEligibility(initialStudentId)
    : undefined;
  const [dataCourse, setDataCourse] = useState<HomeworkPathwayLesson[]>([]);
  const [isStudentLinked, setIsStudentLinked] = useState<boolean>();
  const [refreshKey, setRefreshKey] = useState(0);
  const homeworkAssignmentsRefreshTimer = useRef<number | null>(null);
  const latestHomeworkAssignmentsRequestRef = useRef(0);
  const [lessonCourseMap, setLessonCourseMap] = useState<{
    [lessonId: string]: { course_id: string };
  }>({});
  const [lessonResultMap, setLessonResultMap] = useState<{
    [lessonDocId: string]: TableTypes<'result'>;
  }>();
  const [pendingAssignments, setPendingAssignments] = useState<
    TableTypes<'assignment'>[]
  >([]);
  const [pendingLiveQuizCount, setPendingLiveQuizCount] = useState<number>(0);
  const [pendingAssignmentCount, setPendingAssignmentCount] =
    useState<number>(0);
  const [activationStudentId, setActivationStudentId] = useState<string | null>(
    cachedActivationEligibility === undefined ? null : initialStudentId,
  );
  const [showActivationLessonBanner, setShowActivationLessonBanner] =
    useState<boolean>(cachedActivationEligibility ?? false);
  const history = useHistory();
  const { setGbUpdated } = useGbContext();
  const isRewardFeatureOn = useFeatureIsOn(IS_REWARD_FEATURE_ON);
  const showHomeSubjectButton = useFeatureValue<boolean>(
    HOME_SUBJECT_BUTTON_ENABLED,
    true,
  );
  const location = useLocation<Record<string, boolean | undefined>>();
  const urlParams = new URLSearchParams(location.search);
  const isReturnFromSwitchProfileReturn =
    location.state?.fromSwitchProfileReturn === true;
  const isReturnFromLidoOrSwitchProfile =
    location.state?.fromLido === true ||
    isReturnFromSwitchProfileReturn ||
    urlParams.get('isReload') === 'true';
  const [isLoading, setIsLoading] = useState<boolean>(
    !isReturnFromLidoOrSwitchProfile || !Util.getCurrentStudent(),
  );

  useActivationLessonCompletionListener(
    useCallback((studentId) => {
      if (studentId === Util.getCurrentStudent()?.id)
        setShowActivationLessonBanner(false);
    }, []),
  );
  if (isRewardFeatureOn === true) {
    localStorage.setItem(IS_REWARD_FEATURE_ON, 'true');
  } else if (isRewardFeatureOn === false) {
    localStorage.setItem(IS_REWARD_FEATURE_ON, 'false');
  }
  const getCanShowAvatar = async () => {
    setCanShowAvatar(true);
  };
  const [canShowAvatar, setCanShowAvatar] = useState<boolean>(true);
  const hasSkippedSwitchProfileReturnTabSyncRef = useRef(false);
  const [currentHeader, setCurrentHeader] = useState(() => {
    if (location.state?.isHomework === true) return HOMEHEADERLIST.ASSIGNMENT;
    if (isReturnFromLidoOrSwitchProfile) {
      return HOMEHEADERLIST.HOME;
    }
    const currPage = urlParams.get('tab');
    if (
      currPage &&
      Object.values(HOMEHEADERLIST).includes(currPage as HOMEHEADERLIST)
    ) {
      return currPage as HOMEHEADERLIST;
    } else {
      return localStorage.getItem(CURRENT_HEADER) || HOMEHEADERLIST.HOME;
    }
  });
  const appStateChange = (isActive: boolean) => {
    Util.onAppStateChange({ isActive });
  };
  const [from, setFrom] = useState<number>(0);
  const [to, setTo] = useState<number>(0);
  useEffect(() => {
    if (
      isReturnFromSwitchProfileReturn &&
      !hasSkippedSwitchProfileReturnTabSyncRef.current
    ) {
      hasSkippedSwitchProfileReturnTabSyncRef.current = true;
      return;
    }
    const params = new URLSearchParams(location.search);
    const tabFromUrl = params.get('tab');
    if (
      tabFromUrl &&
      Object.values(HOMEHEADERLIST).includes(tabFromUrl as HOMEHEADERLIST) &&
      tabFromUrl !== currentHeader
    ) {
      setCurrentHeader(tabFromUrl as HOMEHEADERLIST);
    }
  }, [location.search, currentHeader]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (currentHeader && params.get('tab') !== currentHeader) {
      history.replace({
        pathname: location.pathname,
        state: location.state,
        search: `?${new URLSearchParams({
          ...Object.fromEntries(params.entries()),
          tab: currentHeader,
        }).toString()}`,
      });
    }
  }, [currentHeader, history, location.pathname, location.search]);
  useEffect(() => {
    if (showHomeSubjectButton || currentHeader !== HOMEHEADERLIST.SUBJECTS) {
      return;
    }
    setCurrentHeader(HOMEHEADERLIST.HOME);
    localStorage.setItem(CURRENT_HEADER, HOMEHEADERLIST.HOME);
    history.replace({
      pathname: PAGES.HOME,
      search: `?tab=${HOMEHEADERLIST.HOME}`,
    });
  }, [currentHeader, history, showHomeSubjectButton]);
  useEffect(() => {
    const recordPendingInteractions = () => {
      if (currentHeader !== HOMEHEADERLIST.ASSIGNMENT) return;
      for (const {
        storageKey,
        interaction,
      } of getPendingSchoolEnrollmentInteractions()) {
        const elapsed = Date.now() - new Date(interaction.clicked_at).getTime();
        const homeworkPageLanded =
          Number.isFinite(elapsed) &&
          elapsed <= SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS;
        removePendingSchoolEnrollmentInteraction(storageKey);
        void Util.logEvent(EVENTS.SCHOOL_ENROLLMENT_NOTIFICATION_INTERACTION, {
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
    };
    recordPendingInteractions();
    window.addEventListener(
      SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
      recordPendingInteractions,
    );
    return () => {
      window.removeEventListener(
        SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
        recordPendingInteractions,
      );
    };
  }, [currentHeader, location.key, location.search]);
  const popupConfig = useFeatureValue<PopupConfig | null>(GENERIC_POP_UP, null);
  useEffect(() => {
    if (!popupConfig) return;
    if (
      currentHeader &&
      popupConfig.screen_name &&
      currentHeader.toLowerCase() === popupConfig.screen_name.toLowerCase()
    ) {
      PopupManager.onAppOpen(popupConfig);
      PopupManager.onTimeElapsed(popupConfig);
    }
  }, [currentHeader, popupConfig]);
  useEffect(() => {
    const student = Util.getCurrentStudent();
    if (!student) {
      history.replace(PAGES.SELECT_MODE);
      return;
    }
    if (isReturnFromLidoOrSwitchProfile) {
      void resolveActivationEligibility(student);
      // Keep reward data current without delaying the lesson-return screen.
      void fetchData();
      // Refresh the Homework badge without delaying the returned pathway.
      void getAssignments(true).catch((error) => {
        logger.warn('Could not refresh Homework badge after return', error);
      });
      setIsLoading(false);
      return;
    }
    const studentDetails = student;
    let parent;
    (async () => {
      let updatedStudentDetails = { ...studentDetails };
      // Get Parent Info
      if (!(updatedStudentDetails as any).parent_id) {
        parent = await ServiceConfig.getI()?.authHandler.getCurrentUser();
        (updatedStudentDetails as any).parent_id = parent?.id;
      }
      // Get Device Info
      const device = await Util.logDeviceInfo();
      // Initial Update with Student and Device info
      updateLocalAttributes({
        studentDetails: updatedStudentDetails,
        ...device,
      });
      setGbUpdated(true);
    })();
    localStorage.setItem(SHOW_DAILY_PROGRESS_FLAG, 'true');
    Util.checkDownloadedLessonsFromLocal();
    initData();
    setSubTab(SUBTAB.SUGGESTIONS);
    getCanShowAvatar();
    if (!!urlParams.get(CONTINUE)) {
      setCurrentHeader(currentHeader);
    }
    window.addEventListener('JoinClassListner', handleJoinClassEvent);
    App.addListener('appStateChange', ({ isActive }) =>
      appStateChange(isActive),
    );
    const handlePathwayCreated = (e: Event) => {
      const customEvent = e as CustomEvent;
    };
    window.addEventListener('PathwayCreated', handlePathwayCreated);
    return () => {
      window.removeEventListener('PathwayCreated', handlePathwayCreated);
    };
  }, []);

  useEffect(() => {
    setCurrentHeader(
      currentHeader === HOMEHEADERLIST.PROFILE
        ? HOMEHEADERLIST.HOME
        : currentHeader,
    );
    localStorage.setItem(CURRENT_HEADER, currentHeader);
  }, [currentHeader]);
  // adding background image for learning-pathway
  useEffect(() => {
    Util.loadBackgroundImage();
  }, [currentHeader, canShowAvatar]);
  const handleJoinClassEvent = async (event: Event) => {
    // The join flow applies language from its fetched school record directly.
    await Util.updateSchStdAttb(false);
    await getAssignments(true);
    setGbUpdated(true);
    setCanShowAvatar(true);
    setIsStudentLinked(true);
    setRefreshKey((oldKey) => oldKey + 1);
    window.removeEventListener('JoinClassListner', handleJoinClassEvent);
  };
  const resolveActivationEligibility = async (student: TableTypes<'user'>) => {
    setShowActivationLessonBanner(
      await getHomeActivationEligibility(student.id, api),
    );
    setActivationStudentId(student.id);
  };

  const initData = async () => {
    const selectedStudent = Util.getCurrentStudent();
    if (!selectedStudent) {
      history.replace(PAGES.SELECT_MODE);
      return;
    }
    await Util.updateSchStdAttb();
    setGbUpdated(true);
    const student = Util.getCurrentStudent() ?? selectedStudent;
    // Reapply the resolved app language without fetching the language again.
    const tempLangCode = localStorage.getItem(LANGUAGE);
    if (tempLangCode) await i18n.changeLanguage(tempLangCode);
    await resolveActivationEligibility(student);
    const studentResult = await api.getStudentResultInMap(student.id);
    if (!!studentResult) {
      setLessonResultMap(studentResult);
      const count_of_lessons_played = Object.values(studentResult).filter(
        (item) => item.assignment_id === null,
      );
      const total_assignments_played = Object.values(studentResult).filter(
        (item) => item.assignment_id !== null,
      );
      let latestDate = null;
      for (const lessonId in studentResult) {
        const currentDate: any = studentResult[lessonId].updated_at;
        if (!latestDate || new Date(currentDate) > new Date(latestDate)) {
          latestDate = currentDate;
        }
      }
      const attributes = {
        count_of_lessons_played: count_of_lessons_played.length,
        count_of_assignment_played: total_assignments_played.length,
        last_assignment_played_at: latestDate,
      };
      updateLocalAttributes(attributes);
      setGbUpdated(true);
    }
    const lessonCourseMap = Object.fromEntries(
      Object.entries(studentResult).map(([lessonDocId, details]) => [
        lessonDocId,
        { course_id: details.course_id || '' },
      ]),
    );
    setLessonCourseMap(lessonCourseMap);
    await fetchData();
    await isLinked();
    await getAssignments(true);

    const urlParams = getAppSearchParams();
    if (urlParams.get('page') === PAGES.JOIN_CLASS) {
      setCurrentHeader(HOMEHEADERLIST.ASSIGNMENT);
      setTimeout(() => {
        setCurrentHeader(HOMEHEADERLIST.ASSIGNMENT);
      }, 500);
    } else if (urlParams.get('page') === PAGES.LIVE_QUIZ) {
      if (isStudentLinked) setCurrentHeader(HOMEHEADERLIST.LIVEQUIZ);
      else setCurrentHeader(HOMEHEADERLIST.ASSIGNMENT);
    }
  };

  const fetchData = async () => {
    // Refresh rewards without covering the existing tab after a lesson return.
    if (!isReturnFromLidoOrSwitchProfile) setIsLoading(true);
    try {
      const unlockedRewards = await Util.getAllUnlockedRewards();
      // Undefined means no refresh data; preserve rewards already in memory.
      if (unlockedRewards) {
        AvatarObj.getInstance().unlockedRewards = unlockedRewards;
      }
    } catch (error) {
      logger.warn('Unlocked rewards could not be refreshed', error);
    } finally {
      if (!isReturnFromLidoOrSwitchProfile) setIsLoading(false);
    }
  };

  async function isLinked() {
    const student = Util.getCurrentStudent();
    const conectedData = localStorage.getItem(IS_CONECTED);

    const parsedConectedData = conectedData ? JSON.parse(conectedData) : {};
    if (student && parsedConectedData[student.id] != undefined) {
      setIsStudentLinked(parsedConectedData[student.id]);
      // linked = parsedConectedData[student.id];
    }
    if (student) {
      if (isStudentLinked == undefined) {
        var linked = await api.isStudentLinked(student.id);
        parsedConectedData[student.id] = linked;
        setIsStudentLinked(linked);
      } else {
        api.isStudentLinked(student.id).then((value) => {
          parsedConectedData[student.id] = value;
        });
      }

      localStorage.setItem(IS_CONECTED, JSON.stringify(parsedConectedData));
    }
  }

  const api = ServiceConfig.getI().apiHandler;

  useEffect(
    () => () => {
      if (homeworkAssignmentsRefreshTimer.current !== null) {
        window.clearTimeout(homeworkAssignmentsRefreshTimer.current);
      }
    },
    [],
  );

  const scheduleHomeworkAssignmentsRefresh = () => {
    if (homeworkAssignmentsRefreshTimer.current !== null) {
      window.clearTimeout(homeworkAssignmentsRefreshTimer.current);
    }
    homeworkAssignmentsRefreshTimer.current = window.setTimeout(() => {
      homeworkAssignmentsRefreshTimer.current = null;
      void getAssignments(false);
    }, 250);
  };

  async function getAssignments(
    withListeners: boolean = true,
  ): Promise<HomeworkPathwayLesson[]> {
    const requestId = ++latestHomeworkAssignmentsRequestRef.current;
    const student = Util.getCurrentStudent();
    const linkedData =
      student != null
        ? await api.getStudentClassesAndSchools(student.id)
        : null;
    const classDoc = linkedData?.classes[0];
    if (withListeners) {
      if (classDoc?.id) {
        await api.assignmentListner(classDoc.id, () => {
          if (student) {
            markHomeworkAssignmentsCacheStale(student.id, classDoc.id);
          }
          setRefreshKey((oldKey) => oldKey + 1);
          scheduleHomeworkAssignmentsRefresh();
        });
      }
      if (student) {
        await api.assignmentUserListner(student.id, () => {
          linkedData?.classes.forEach((_class) => {
            markHomeworkAssignmentsCacheStale(student.id, _class.id);
          });
          setRefreshKey((oldKey) => oldKey + 1);
          scheduleHomeworkAssignmentsRefresh();
        });
      }
    }

    if (
      student != null &&
      !!linkedData &&
      !!linkedData.classes &&
      linkedData.classes.length > 0
    ) {
      const allAssignments: TableTypes<'assignment'>[] = [];
      const assignmentsByClass = new Map<string, TableTypes<'assignment'>[]>();

      await Promise.all(
        linkedData.classes.map(async (_class) => {
          const res = await api.getPendingAssignments(_class.id, student.id);
          assignmentsByClass.set(_class.id, res);
          allAssignments.push(...res);
        }),
      );
      const homeworkAssignments = allAssignments.filter(
        (assignment) => assignment.type !== LIVE_QUIZ,
      );
      const lessonById = await fetchLessonsById(
        homeworkAssignments.map((assignment) => assignment.lesson_id),
        api.getLessonsBylessonIds.bind(api),
      );
      if (requestId !== latestHomeworkAssignmentsRequestRef.current) return [];

      cacheHomeHomeworkPaths(
        student.id,
        linkedData.classes,
        assignmentsByClass,
        lessonById,
        api,
      );

      const {
        assignmentCount,
        liveQuizCount,
        validHomeworkAssignments,
        counts,
        lessons,
        pendingCourseCounts,
      } = summarizeHomeAssignments(allAssignments, lessonById);
      setPendingLiveQuizCount(liveQuizCount);
      setPendingAssignmentCount(assignmentCount);
      setPendingAssignments(validHomeworkAssignments);

      const device = await Util.logDeviceInfo();
      const attributeParams = {
        studentDetails: student,
        schools: linkedData.schools.map((item: any) => item.id),
        // Keep the raw school_ids array available for GrowthBook targeting.
        school_ids: linkedData.schools.map(
          (item: TableTypes<'school'>) => item.id,
        ),
        school_name: linkedData.schools[0]?.name,
        classes: linkedData.classes.map((item: any) => item.id),
        liveQuizCount: liveQuizCount,
        assignmentCount: assignmentCount,
        pending_course_counts: pendingCourseCounts,
        pending_subject_counts: counts,
        ...device,
      };
      updateLocalAttributes(attributeParams);
      setGbUpdated(true);
      setDataCourse(lessons);
      return lessons;
    } else {
      return [];
    }
  }

  enum SUBTAB {
    SUGGESTIONS,
    FAVOURITES,
    HISTORY,
  }
  const [subTab, setSubTab] = useState(SUBTAB.SUGGESTIONS);

  const handleHomeIconClick = () => {
    setSubTab(SUBTAB.SUGGESTIONS);
  };

  async function onHeaderIconClick(selectedHeader: any) {
    setCurrentHeader(selectedHeader);
    localStorage.setItem(CURRENT_HEADER, selectedHeader);
    localStorage.setItem(PREVIOUS_SELECTED_COURSE(), selectedHeader);
    switch (selectedHeader) {
      case HOMEHEADERLIST.HOME:
        handleHomeIconClick();
        break;
      case HOMEHEADERLIST.PROFILE:
        Util.setPathToBackButton(PAGES.LEADERBOARD, history);
        const body = document.querySelector('body');
        body?.style.removeProperty('background-image');
        break;
      default:
        break;
    }
  }
  return {
    ActivationLessonBanner,
    HOMEHEADERLIST,
    HomeHeader,
    IonHeader,
    IonPage,
    SOURCE,
    SkeltonLoading,
    WinterCampaignPopupGating,
    canShowAvatar,
    currentHeader,
    isLoading,
    onHeaderIconClick,
    pendingAssignmentCount,
    pendingLiveQuizCount,
    refreshKey,
    isReturnFromSwitchProfileReturn,
    isReturnFromLidoOrSwitchProfile,
    setCurrentHeader,
    setPendingAssignmentCount,
    setPendingLiveQuizCount,
    showActivationLessonBanner,
    isActivationResolved: activationStudentId === Util.getCurrentStudent()?.id,
  };
};
