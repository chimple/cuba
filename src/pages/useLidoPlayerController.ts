import { useEffect, useState, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useHistory } from 'react-router';
import {
  LIDO_SCORES_KEY,
  LidoActivityEndKey,
  LidoGameCompletedKey,
  LidoGameExitKey,
  LidoPlayerErrorKey,
  LidoLessonLoadFailedKey,
  LidoLessonEndKey,
  LidoNextContainerKey,
  CURRENT_MODE,
  MODES,
  PAGES,
  TableTypes,
  IS_REWARD_FEATURE_ON,
  SOURCE,
  CURRENT_HEADER,
  EVENTS,
  GENERIC_POP_UP,
  LidoGameStartKey,
} from '../common/constants';
import { useIonToast, useIonViewWillEnter } from '@ionic/react';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '../utility/screenOrientation';
import { APIMode, ServiceConfig } from '../services/ServiceConfig';
import { Lesson } from '../interface/curriculumInterfaces';
import PopupManager from '../components/GenericPopUp/GenericPopUpManager';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { registerBackButtonHandler } from '../common/backButtonRegistry';
import logger from '../utility/logger';
import { getAppPathname, getAppSearchParams } from '../utility/routerLocation';
import { parsePath } from 'history';
import { PopupConfig } from '../components/GenericPopUp/GenericPopUpType';
import {
  getSourceFromState,
  resolveLessonZipUrl,
  waitForLearningPathAssessmentFinalizationSettle,
} from './LidoPlayer.helpers';
import { hasDailyRewardEarnedToday } from '../components/scorecards/scoreCardDailyReward';
import { Util } from '../utility/util';
import { processLidoStoredResults } from './LidoPlayer.results';
import { handleLidoLessonEnd } from './LidoPlayer.lessonEnd';
import {
  handleLidoActivityEnd,
  handleLidoGameExit,
} from './LidoPlayer.activityEvents';
import { initializeLidoPlayer } from './LidoPlayer.init';
import { createLidoPlayerControllerHelpers } from './LidoPlayer.controllerHelpers';
import {
  returnToLauncherIfNeeded,
  wasRespectLessonLaunchReceived,
} from '../services/respect/RespectLessonLaunchService';
import { getPreparedRespectLessonLaunchState } from '../services/respect/RespectLaunchCache';
import type { PathwayGoalAssignment } from '../components/scorecards/scoreCardTypes';
import { preparePathwayReturnScene } from '../components/pathwayReturnScene';
interface LidoPlayerRouteState {
  courseDocId?: string;
  lesson?: string;
  lessonId?: string;
  source?: string;
  isHomework?: boolean;
  homeworkAssignmentId?: string;
  pathwayAssignments?: PathwayGoalAssignment[];
  learning_path?: boolean;
  is_assessment?: boolean;
  isDefaultLesson?: boolean;
  assignment?: { type?: string };
  assessmentId?: string;
  course?: string;
  chapter?: string;
  from?: string;
  returnState?: LidoPlayerRouteState;
}
export const useLidoPlayerController = () => {
  const history = useHistory();
  const [present] = useIonToast();
  // State
  const routeState = history.location.state as LidoPlayerRouteState | undefined;
  const preparedRespectLaunchState = getPreparedRespectLessonLaunchState();
  const state: LidoPlayerRouteState | undefined = routeState?.lesson
    ? routeState
    : (preparedRespectLaunchState ?? routeState);
  const isRespectLidoLaunch =
    wasRespectLessonLaunchReceived() || !!preparedRespectLaunchState;
  const isActivationLesson = state?.isDefaultLesson === true;
  const source: SOURCE =
    getSourceFromState(state?.source) ??
    (state?.isHomework
      ? SOURCE.LEARNING_PATHWAY_HOMEWORK
      : state?.learning_path
        ? state?.is_assessment
          ? SOURCE.INITIAL_ASSESSMENT
          : SOURCE.LEARNING_PATHWAY_HOME_NO_PAL
        : SOURCE.SUBJECT_PAGE);
  const shouldShowDailyRewardProgressRow =
    localStorage.getItem(IS_REWARD_FEATURE_ON) === 'true' ||
    hasDailyRewardEarnedToday(Util.getCurrentStudent());
  const shouldShowPathwayProgressRows = [
    SOURCE.LEARNING_PATHWAY_HOMEWORK,
    SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
    SOURCE.LEARNING_PATHWAY_HOME_PAL,
    SOURCE.INITIAL_ASSESSMENT,
  ].includes(source);
  const shouldShowScoreCardProgressRows =
    shouldShowPathwayProgressRows || shouldShowDailyRewardProgressRow;
  const urlSearchParams = getAppSearchParams();
  const lessonId = urlSearchParams.get('lessonid') ?? state?.lessonId;
  const chapterId = urlSearchParams.get('chapterid') ?? undefined;
  const assignmentType = state?.assignment?.type || 'self-played';
  const playedFrom = localStorage.getItem(CURRENT_HEADER);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [basePath, setBasePath] = useState<string>();
  const [xmlPath, setXmlPath] = useState<string>();
  const [zipUrl, setZipUrl] = useState<string>();
  const [commonAudioPath, setCommonAudioPath] = useState<string>();
  const [playerLanguage, setPlayerLanguage] = useState<string>('en');
  const [showDialogBox, setShowDialogBox] = useState<boolean>(false);
  const [scoreCardProgressState, setScoreCardProgressState] = useState({
    isAborted: false,
    isFullPathwayTerminated: false,
  });
  const [isReady, setIsReady] = useState<boolean>(false);
  const [playerInstanceKey, setPlayerInstanceKey] = useState(0);
  const [gameResult, setGameResult] = useState<any>(null);
  // The player route opens from Play, so create its session before loading begins.
  const [lessonSession] = useState(() => ({
    id: uuidv4(),
    startedAt: Date.now(),
  }));
  const lessonStartLoggedRef = useRef(false);
  const lastCompletedActivityIndexRef = useRef(0);
  const popupConfig = useFeatureValue<PopupConfig | null>(GENERIC_POP_UP, null);
  // Data Objects
  // Ensure we handle String vs string here if needed, but usually these are safe if parsed from JSON
  const courseDocId: string | undefined = state?.courseDocId;
  const lesson: Lesson = state?.lesson
    ? JSON.parse(state.lesson)
    : ({} as Lesson);
  const isAssessmentLesson = state?.is_assessment;
  const assignment = state?.assessmentId;
  const courseDetail: TableTypes<'course'> = state?.course
    ? JSON.parse(state.course)
    : undefined;
  const courseDetailWithPathFields = courseDetail as
    | (Partial<TableTypes<'course'>> & {
        course_id?: string | null;
        course_code?: string | null;
      })
    | undefined;
  const chapterDetail: TableTypes<'chapter'> = state?.chapter
    ? JSON.parse(state.chapter)
    : undefined;
  const lessonDetail: TableTypes<'lesson'> = state?.lesson
    ? JSON.parse(state.lesson)
    : undefined;
  const api = isRespectLidoLaunch
    ? ServiceConfig.getInstance(APIMode.ONEROSTER).apiHandler
    : ServiceConfig.getI().apiHandler;
  const resultsRef = useRef<Record<number, 0 | 1>>({});
  const previousAssessmentSkippedRef = useRef<boolean | null>(null);
  const resultFinalizationStartedRef = useRef(false);
  const assessmentLessonEndSettlingRef = useRef(false);

  const contextRef = useRef({
    classId: undefined as string | undefined,
    schoolId: undefined as string | undefined,
    chapterId: undefined as string | undefined,
    isStudentLinked: false,
  });

  const isExitingRef = useRef(false);
  const playerLoadFailureHandledRef = useRef(false);
  const {
    getAssessmentFailStreak,
    getAssessmentProgressKey,
    getCoursePalContext,
    getLessonEventContext,
    getNormalizedMoveCounts,
    getStoredLidoScores,
    getTotalStoredLessonTime,
    doesSkillBelongToCourseSubject,
    logUserActivationLessonEvent,
    parseNumericValue,
    resolveLidoPlayerLanguage,
    resolveStudentContext,
    shouldTerminateAssessmentPathway,
  } = createLidoPlayerControllerHelpers({
    api,
    assignmentId: assignment,
    assignmentType,
    chapterId,
    chapterDetail,
    courseDetail,
    courseDetailWithPathFields,
    courseDocId,
    isActivationLesson,
    isAssessmentLesson,
    lesson,
    lessonDetail,
    lessonId,
    lessonSessionId: lessonSession.id,
    playedFrom,
    previousAssessmentSkippedRef,
    source,
  });

  const getLessonAnalyticsContext = (
    studentId: string,
    userId: string | undefined,
  ) => ({
    ...getLessonEventContext(studentId, userId),
    source,
  });

  const logLessonStart = async (totalActivities: number): Promise<void> => {
    try {
      const { studentId, userId } = await resolveStudentContext();
      if (!studentId) return;
      await Util.logEvent(EVENTS.LESSON_START, {
        ...getLessonAnalyticsContext(studentId, userId),
        total_activities: totalActivities,
      });
    } catch (error) {
      logger.error('[LidoPlayer] Failed to log lesson start', error);
    }
  };
  const onFirstActivityPresented = (totalActivities: number): void => {
    if (
      lessonStartLoggedRef.current ||
      !Number.isInteger(totalActivities) ||
      totalActivities <= 0
    ) {
      return;
    }
    lessonStartLoggedRef.current = true;
    void logLessonStart(totalActivities);
  };

  const trackLessonActivityCompleted = ({
    activityIndex,
    activityScore,
    timeSpent,
    studentId,
    userId,
  }: {
    activityIndex: number | undefined;
    activityScore: 0 | 1;
    timeSpent: number;
    studentId: string | undefined;
    userId: string | undefined;
  }): void => {
    if (studentId && activityIndex !== undefined) {
      void Util.logEvent(EVENTS.LESSON_ACTIVITY_COMPLETED, {
        ...getLessonAnalyticsContext(studentId, userId),
        activity_index: activityIndex,
        activity_score: activityScore,
        time_spent: timeSpent,
      });
    }
  };

  const trackLessonExit = (
    studentId: string | undefined,
    userId: string | undefined,
  ): number => {
    const totalTimeSpent = Math.max(
      0,
      Math.floor((Date.now() - lessonSession.startedAt) / 1000),
    );
    if (studentId) {
      void Util.logEvent(EVENTS.LESSON_EXIT, {
        ...getLessonAnalyticsContext(studentId, userId),
        last_completed_activity_index: lastCompletedActivityIndexRef.current,
        total_time_spent: totalTimeSpent,
      });
    }
    return totalTimeSpent;
  };

  const onNextContainer = (e: any) => logger.info('Next', e);
  const gameCompleted = () => {
    if (popupConfig) {
      PopupManager.onGameComplete(popupConfig);
    }
  };

  const push = async (completedLesson = false) => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    localStorage.removeItem(LIDO_SCORES_KEY);

    if (await returnToLauncherIfNeeded()) {
      setIsLoading(false);
      setTimeout(() => {
        isExitingRef.current = false;
      }, 300);
      return;
    }

    const urlParams = getAppSearchParams();
    const fromPath: string = state?.from ?? PAGES.HOME;
    const isPathwayCompletion =
      completedLesson && Boolean(state?.learning_path || state?.isHomework);
    const returnState = {
      ...(state?.returnState ?? state),
      fromLido: true,
      pathwayUnlockPending: isPathwayCompletion,
      ...(isPathwayCompletion ? { pathwayReturnVisitId: uuidv4() } : {}),
    };
    if (isPathwayCompletion) {
      preparePathwayReturnScene(
        state?.isHomework ? 'homework' : 'learning',
        Util.getCurrentStudent()?.id,
      );
    }
    let targetPath = fromPath;
    if (Capacitor.isNativePlatform() || !!urlParams.get('isReload')) {
      const separator = fromPath.includes('?') ? '&' : '?';
      targetPath = `${fromPath}${separator}isReload=true`;
    }

    history.replace({ ...parsePath(targetPath), state: returnState });
    setIsLoading(false);
    setTimeout(() => {
      isExitingRef.current = false;
    }, 300);
  };

  const handlePlayerLoadError = async (detail?: unknown) => {
    if (playerLoadFailureHandledRef.current) return;
    playerLoadFailureHandledRef.current = true;
    logger.error('[LidoPlayer] Lesson package could not be loaded', detail);
    setIsLoading(false);
    setIsReady(false);
    setShowDialogBox(false);
    await push();
    window.dispatchEvent(new Event(LidoLessonLoadFailedKey));
  };

  const processStoredResults = (
    isAborted: boolean = false,
    isFullPathwayTerminated: boolean = false,
  ) =>
    processLidoStoredResults(
      {
        api,
        assignment,
        courseDetail,
        courseDocId,
        doesSkillBelongToCourseSubject,
        getCoursePalContext,
        getStoredLidoScores,
        getTotalStoredLessonTime,
        isAssessmentLesson,
        lesson,
        playedFrom,
        push,
        resolveStudentContext,
        source,
        state,
      },
      isAborted,
      isFullPathwayTerminated,
    );
  const exitLidoGame = async (
    isAborted: boolean = false,
    isFullPathwayTerminated: boolean = false,
  ) => {
    if (resultFinalizationStartedRef.current) return;
    resultFinalizationStartedRef.current = true;
    setIsLoading(true);
    await processStoredResults(isAborted, isFullPathwayTerminated);
    setScoreCardProgressState({ isAborted, isFullPathwayTerminated });
    setShowDialogBox(true);
    setIsLoading(false);
  };

  const onActivityEnd = (e: any) =>
    handleLidoActivityEnd(
      {
        chapterDetail,
        courseDetail,
        courseDocId,
        exitLidoGame,
        getAssessmentProgressKey,
        getNormalizedMoveCounts,
        getStoredLidoScores,
        isAssessmentLesson,
        lesson,
        lessonDetail,
        lessonId,
        lastCompletedActivityIndexRef,
        parseNumericValue,
        playedFrom,
        resolveStudentContext,
        resultFinalizationStartedRef,
        trackLessonActivityCompleted,
        shouldTerminateAssessmentPathway,
      },
      e,
    );

  const onLessonEnd = (e: any) =>
    handleLidoLessonEnd(
      {
        assessmentLessonEndSettlingRef,
        api,
        assignmentType,
        chapterDetail,
        courseDetail,
        doesSkillBelongToCourseSubject,
        exitLidoGame,
        getAssessmentFailStreak,
        getAssessmentProgressKey,
        getCoursePalContext,
        getNormalizedMoveCounts,
        getStoredLidoScores,
        isAssessmentLesson,
        lesson,
        lessonDetail,
        lessonId,
        lessonSessionId: lessonSession.id,
        getLessonEventContext,
        logUserActivationLessonEvent,
        parseNumericValue,
        playedFrom,
        push,
        resolveStudentContext,
        resultFinalizationStartedRef,
        setGameResult,
        setIsLoading,
        setScoreCardProgressState,
        setShowDialogBox,
        shouldTerminateAssessmentPathway,
        source,
        state,
        waitForLearningPathAssessmentFinalizationSettle,
      },
      e,
    );

  const onGameExit = (e: Event) => {
    if (resultFinalizationStartedRef.current) return;

    handleLidoGameExit(
      {
        assignmentType,
        chapterDetail,
        courseDetail,
        courseDocId,
        getAssessmentProgressKey,
        getNormalizedMoveCounts,
        getStoredLidoScores,
        lesson,
        lessonDetail,
        lessonId,
        lessonSessionId: lessonSession.id,
        getLessonEventContext,
        logUserActivationLessonEvent,
        parseNumericValue,
        playedFrom,
        push,
        resolveStudentContext,
        trackLessonExit,
      },
      e,
    );
  };

  const onPlayerError = (e: Event) => {
    const detail = (e as CustomEvent<{ code?: string; message?: string }>)
      .detail;
    void handlePlayerLoadError(detail);
  };
  useIonViewWillEnter(() => {
    // Ionic keeps route pages mounted. Start a new player for each visit so a
    // lesson replaced on disk is not read from the previous player instance.
    setIsReady(false);
    setBasePath(undefined);
    setXmlPath(undefined);
    setZipUrl(undefined);
    setPlayerInstanceKey((key) => key + 1);
    window.dispatchEvent(new Event(LidoGameStartKey));
    void init();
  });

  useEffect(() => {
    if (
      Capacitor.isNativePlatform() &&
      localStorage.getItem(CURRENT_MODE) === MODES.TEACHER
    ) {
      ScreenOrientation.lock({ orientation: 'landscape' }).catch((error) => {
        logger.warn('[LidoPlayer] Failed to lock initial orientation', error);
      });
    }
    window.addEventListener(LidoGameExitKey, onGameExit);
    window.addEventListener(LidoNextContainerKey, onNextContainer);
    window.addEventListener(LidoGameCompletedKey, gameCompleted);
    window.addEventListener(LidoLessonEndKey, onLessonEnd);
    window.addEventListener(LidoActivityEndKey, onActivityEnd);
    window.addEventListener(LidoPlayerErrorKey, onPlayerError);
    return () => {
      window.removeEventListener(LidoGameExitKey, onGameExit);
      window.removeEventListener(LidoNextContainerKey, onNextContainer);
      window.removeEventListener(LidoGameCompletedKey, gameCompleted);
      window.removeEventListener(LidoLessonEndKey, onLessonEnd);
      window.removeEventListener(LidoActivityEndKey, onActivityEnd);
      window.removeEventListener(LidoPlayerErrorKey, onPlayerError);
    };
  }, []);

  useEffect(() => {
    const unregister = registerBackButtonHandler(
      () => {
        if (getAppPathname() !== PAGES.LIDO_PLAYER) return false;
        push();
        return true;
      },
      { path: PAGES.LIDO_PLAYER },
    );

    return unregister;
  }, []);

  const presentToast = async (message: string = 'Something went wrong!') => {
    await present({
      message,
      color: 'danger',
      duration: 3000,
      position: 'bottom',
      buttons: [
        {
          text: 'Dismiss',
          role: 'cancel',
        },
      ],
    });
  };

  const init = async () => {
    let currentLesson = lessonDetail;
    if (lessonDetail?.id) {
      try {
        currentLesson = (await api.getLesson(lessonDetail.id)) ?? lessonDetail;
      } catch (error) {
        logger.warn('[LidoPlayer] Could not refresh lesson metadata', error);
      }
    }
    await initializeLidoPlayer({
      lessonDetail: currentLesson,
      presentToast,
      push,
      resolveLessonZipUrl,
      resolveLidoPlayerLanguage,
      resolveStudentContext,
      resultsRef,
      setBasePath,
      setCommonAudioPath,
      setIsLoading,
      setIsReady,
      setPlayerLanguage,
      setShowDialogBox,
      setZipUrl,
      state,
    });
  };

  return {
    basePath,
    commonAudioPath,
    courseDetail,
    courseDocId,
    gameResult,
    isActivationLesson,
    isLoading,
    isReady,
    isRespectLidoLaunch,
    lessonDetail,
    lessonId,
    onFirstActivityPresented,
    playerLanguage,
    playerInstanceKey,
    presentToast,
    push,
    scoreCardProgressState,
    setIsLoading,
    setShowDialogBox,
    shouldShowDailyRewardProgressRow,
    shouldShowPathwayProgressRows,
    shouldShowScoreCardProgressRows,
    source,
    showDialogBox,
    handlePlayerLoadError,
    state,
    xmlPath,
    zipUrl,
  };
};
