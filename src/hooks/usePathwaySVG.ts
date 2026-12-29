import { hasCompletedPathwayRewardContext } from './pathwayRewardContext';
import { loadPathwaySceneMetadata } from './pathwaySceneMetadata';

import { useCallback, useEffect, useRef } from 'react';
import { ServiceConfig } from '../services/ServiceConfig';
import {
  REWARD_LEARNING_PATH,
  COURSE_CHANGED,
  CURRENT_STUDENT_CHANGED_EVENT,
  PATHWAY_COURSE_CHANGE_STARTED,
  IS_REWARD_FEATURE_ON,
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
  PENDING_PATHWAY_STICKER_REWARD_KEY,
} from '../common/constants';
import { Util } from '../utility/util';
import { CoursePath, LessonNode, recommendNextLesson } from './useLearningPath';
import logger from '../utility/logger';
import { getCachedImageSrc } from '../utility/imageCache';
import { schoolUtil } from '../utility/schoolUtil';
import { ensurePlayableLearningPath } from './pathwayLearningPathRepair';
import {
  loadPathwaySceneAssets,
  resolvePathwayLessonImageUrls,
} from './pathwaySvgAssets';
import {
  getPathwayStickerCompletionPayload,
  getPathwayStickerPreviewPayload,
  getPersistedPathwayStickerCompletionPayload,
} from './pathwayStickerPayloads';
import { runPathwayRewardAnimation } from './pathwayRewardAnimation';
import { createPathwayLessonClickHandler } from './pathwayLessonNavigation';
import { renderPathwaySvgScene } from './pathwaySvgSceneRenderer';
import { usePathwayStickerFeatureFlags } from './usePathwayStickerFeatureFlags';
import { parsePathwayStickerSession } from '../utility/pathwayStickerSession';
import {
  PendingStickerReward,
  UsePathwaySVGParams,
} from './usePathwaySVG.types';
const PATH_SIZE = 5;
export function usePathwaySVG({
  containerRef,
  setModalOpen,
  setModalText,
  history,
  getCachedLesson,
  checkAndUpdateReward,
  updateMascotToNormalState,
  invokeMascotCelebration,
  setRewardRiveState,
  setRiveContainer,
  setRewardRiveContainer,
  setHasTodayReward,
  setCurrentCourse,
  setCurrentChapter,
  setIsRewardPathLoaded,
  setPathwayLoading,
  onStickerPreviewReady,
  onPendingStickerPreviewDetected,
  onPendingStickerPreviewPaused,
  onStickerCompletionReady,
}: UsePathwaySVGParams) {
  const api = ServiceConfig.getI().apiHandler;
  const loadRequestRef = useRef(0);
  const progressRevisionRef = useRef<string | null>(null);
  const pendingCourseIdRef = useRef<string | null>(null);
  const {
    isOffline,
    isStickerBookCelebrationPopupOn,
    isStickerBookCompletionPopupOn,
    isStickerBookPreviewOn,
    rewardBoxVariant,
  } = usePathwayStickerFeatureFlags();
  const loadSVG = useCallback(async () => {
    const requestId = ++loadRequestRef.current;

    let studentId: string | undefined;
    let progressPath: string | null = null;
    const isCurrentRequest = () => {
      if (requestId !== loadRequestRef.current) return false;
      if (!studentId) return true;
      const student = Util.getCurrentStudent();
      if (!student || student.id !== studentId) return false;
      return (
        Util.getLatestLearningPathByUpdatedAt(student, false) === progressPath
      );
    };
    const stopPathwayLoading = () => {
      if (isCurrentRequest()) setPathwayLoading?.(false);
    };
    if (!containerRef.current) {
      stopPathwayLoading();
      return;
    }
    setPathwayLoading?.(true);
    try {
      const currentStudent = Util.getCurrentStudent();
      if (!currentStudent) {
        stopPathwayLoading();
        return;
      }
      studentId = currentStudent.id;
      progressPath = Util.getLatestLearningPathByUpdatedAt(
        currentStudent,
        false,
      );
      progressRevisionRef.current = JSON.stringify([studentId, progressPath]);
      if (!progressPath) {
        logger.warn('No learning path found for current student');
        stopPathwayLoading();
        return;
      }
      // Reward snapshots belong to celebration UI, not playable node selection.
      let learningPath = JSON.parse(progressPath);
      const currentClass = schoolUtil.getCurrentClass();
      let linkedClassId: string | undefined;
      const resolveNextLesson = async (course: CoursePath) => {
        if (linkedClassId === undefined) {
          try {
            const isLinked = await api.isStudentLinked(currentStudent.id);
            linkedClassId = isLinked ? currentClass?.id : undefined;
          } catch (error) {
            logger.warn(
              'Unable to confirm linked class while rebuilding learning pathway',
              error,
            );
            linkedClassId = undefined;
          }
        }
        const courseInput = {
          id: course.course_id,
          subject_id: course.subject_id,
          framework_id: course.framework_id ?? null,
          code: course.course_code ?? null,
          pathway_display_name: course.display_name,
          is_pal_consolidated: course.is_pal_consolidated,
        };
        return recommendNextLesson({
          student: currentStudent,
          course: courseInput,
          mode: learningPath.pathMode,
          classId: linkedClassId,
          coursePath: { path: course.path },
        });
      };

      const playablePathState = await ensurePlayableLearningPath({
        learningPath,
        getCachedLesson,
        resolveNextLesson,
      });
      if (!isCurrentRequest()) return;
      learningPath = playablePathState.learningPath;
      if (playablePathState.updated) {
        const pathString = JSON.stringify(learningPath);
        const previousPath = progressPath;
        const savedStudent = await api.updateLearningPath(
          currentStudent,
          pathString,
        );
        if (savedStudent.learning_path !== pathString)
          throw new Error('Learning path repair save could not be confirmed');
        const latestStudent = Util.getCurrentStudent();
        const latestPath =
          latestStudent &&
          Util.getLatestLearningPathByUpdatedAt(latestStudent, false);
        if (
          requestId !== loadRequestRef.current ||
          !latestStudent ||
          latestStudent.id !== studentId ||
          (latestPath !== previousPath && latestPath !== pathString)
        )
          return;
        // SQLite publishes its cache during save; other backends publish here.
        progressPath = pathString;
        progressRevisionRef.current = JSON.stringify([studentId, progressPath]);
        await Util.setCurrentStudent({
          ...latestStudent,
          learning_path: pathString,
        });
        if (!isCurrentRequest()) return;
        window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
      }
      const course = playablePathState.currentCourse;
      if (!course) {
        stopPathwayLoading();
        return;
      }
      const pathItem =
        course.path.find((p: LessonNode) => p && p.isPlayed === false) ??
        course.path[course.path.length - 1];
      if (!pathItem) {
        stopPathwayLoading();
        return;
      }
      const isAssessment = pathItem?.is_assessment;
      const assessmentId = pathItem?.assignment_id;
      const activeIndex = course.path.findIndex(
        (p: LessonNode) => p.isPlayed === false,
      );
      const currentIndex =
        activeIndex === -1 ? course.path.length - 1 : activeIndex;
      const startIndex = Math.max(0, currentIndex - (PATH_SIZE - 1));
      const pathEndIndex = Math.min(
        Math.max(course.path.length - 1, 4),
        startIndex + PATH_SIZE - 1,
      );
      // Metadata, reward reads, and visual assets are independent. Start them
      // together and still wait for all of them before committing the scene.
      const metadataPromise = loadPathwaySceneMetadata(
        api,
        course.course_id,
        pathItem.chapter_id,
      );
      let overrideParsed: any = null;
      let completionOverrideParsed: any = null;
      let pendingStickerRewardParsed: PendingStickerReward | null = null;
      if (isStickerBookPreviewOn) {
        const raw = sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY);
        const parsed = parsePathwayStickerSession(raw, 'learning_pathway');
        if (parsed?.studentId === currentStudent.id) {
          overrideParsed = parsed;
        }
      } else {
        // Preview disabled: clear pending auto-open state and refresh to new path.
        const learningPreview = parsePathwayStickerSession(
          sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY),
          'learning_pathway',
        );
        if (learningPreview) {
          sessionStorage.removeItem(AUTO_OPEN_STICKER_PREVIEW_KEY);
        }
        const learningReward = parsePathwayStickerSession(
          sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
          'learning_pathway',
        );
        if (learningReward) {
          sessionStorage.removeItem(PENDING_PATHWAY_STICKER_REWARD_KEY);
        }
        if (sessionStorage.getItem(REWARD_LEARNING_PATH)) {
          sessionStorage.removeItem(REWARD_LEARNING_PATH);
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
          }, 0);
        }
      }
      const shouldOpenCelebrationPopup =
        isStickerBookPreviewOn &&
        isStickerBookCelebrationPopupOn &&
        Boolean(overrideParsed);
      if (overrideParsed && !shouldOpenCelebrationPopup) {
        sessionStorage.removeItem(AUTO_OPEN_STICKER_PREVIEW_KEY);
        const learningReward = parsePathwayStickerSession(
          sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
          'learning_pathway',
        );
        if (learningReward) {
          sessionStorage.removeItem(PENDING_PATHWAY_STICKER_REWARD_KEY);
        }
        if (sessionStorage.getItem(REWARD_LEARNING_PATH)) {
          sessionStorage.removeItem(REWARD_LEARNING_PATH);
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
          }, 0);
        }
      }
      const rawCompletionPopup = sessionStorage.getItem(
        AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      );
      const parsedCompletion = parsePathwayStickerSession(
        rawCompletionPopup,
        'learning_pathway',
      );
      if (parsedCompletion?.studentId === currentStudent.id) {
        completionOverrideParsed = parsedCompletion;
      }
      const rawPendingStickerReward = sessionStorage.getItem(
        PENDING_PATHWAY_STICKER_REWARD_KEY,
      );
      const parsedPendingReward =
        parsePathwayStickerSession<PendingStickerReward>(
          rawPendingStickerReward,
          'learning_pathway',
        );
      if (parsedPendingReward?.studentId === currentStudent.id) {
        pendingStickerRewardParsed = parsedPendingReward;
      }
      const isRewardFeatureEnabled =
        localStorage.getItem(IS_REWARD_FEATURE_ON) === 'true';
      // Start this before the Home asset fan-out. The result is only used to
      // preserve the existing daily-reward-before-sticker ordering.
      const rewardCheckPromise = isRewardFeatureEnabled
        ? checkAndUpdateReward().catch((error) => {
            logger.warn('Could not refresh Home pathway reward:', error);
            return null;
          })
        : Promise.resolve(null);
      const stickerPreviewPromise = isStickerBookPreviewOn
        ? overrideParsed
          ? getPathwayStickerPreviewPayload(
              api,
              overrideParsed.awardedStickerId,
              Array.isArray(overrideParsed.preAwardCollectedStickerIds)
                ? overrideParsed.preAwardCollectedStickerIds
                : undefined,
              {
                stickerBookId: overrideParsed.stickerBookId,
                stickerBookTitle: overrideParsed.stickerBookTitle,
                stickerBookSvgUrl: overrideParsed.stickerBookSvgUrl,
              },
            )
          : getPathwayStickerPreviewPayload(api)
        : Promise.resolve(null);
      const stickerCompletionPromise = isStickerBookCompletionPopupOn
        ? getPersistedPathwayStickerCompletionPayload(completionOverrideParsed)
          ? Promise.resolve(
              getPersistedPathwayStickerCompletionPayload(
                completionOverrideParsed,
              ),
            )
          : getPathwayStickerCompletionPayload(api)
        : Promise.resolve(null);
      const lessonsPromise = Promise.all(
        course.path
          .slice(startIndex, pathEndIndex + 1)
          .map((p: LessonNode) => getCachedLesson(p.lesson_id)),
      );
      const pathwayAssetsPromise = loadPathwaySceneAssets();
      const resolvedLessonImageUrlsPromise = lessonsPromise.then(
        resolvePathwayLessonImageUrls,
      );
      const rewardPayloadsPromise = Promise.all([
        stickerPreviewPromise,
        stickerCompletionPromise,
        rewardCheckPromise,
      ]);
      const decorationImagesPromise = pathwayAssetsPromise.then((assets) =>
        Promise.all([
          typeof assets[7] === 'string' ? getCachedImageSrc(assets[7]) : null,
          getCachedImageSrc('/pathwayAssets/touchpointer.svg'),
        ]),
      );
      const stickerImagePromise = stickerPreviewPromise.then((payload) =>
        typeof payload?.nextStickerImage === 'string'
          ? getCachedImageSrc(payload.nextStickerImage)
          : null,
      );

      const [
        [courseData, chapterData],
        lessons,
        [
          pathwaySVG,
          flowerActive,
          flowerInactive,
          playedLessonSVG,
          mysteryBox1,
          mysteryBox2,
          mysteryBox3,
          halo,
        ],
        resolvedLessonImageUrls,
        [stickerPreviewPayload, stickerCompletionPayload, newRewardIdFromCheck],
        [resolvedHaloSrc, resolvedPointerSrc],
        resolvedStickerImageSrc,
      ] = await Promise.all([
        metadataPromise,
        lessonsPromise,
        pathwayAssetsPromise,
        resolvedLessonImageUrlsPromise,
        rewardPayloadsPromise,
        decorationImagesPromise,
        stickerImagePromise,
      ]);
      if (!isCurrentRequest()) return;
      window.__currentCourseForPathway__ = courseData;
      window.__currentChapterForPathway__ = chapterData;
      setCurrentCourse(courseData);
      setCurrentChapter(chapterData);

      if (shouldOpenCelebrationPopup) onPendingStickerPreviewDetected();
      const shouldWaitForRewardAnimationBeforeSticker =
        typeof newRewardIdFromCheck === 'string' && isRewardFeatureEnabled;
      let didScheduleStickerCompletionPopup = false;
      if (
        completionOverrideParsed?.studentId === currentStudent.id &&
        !shouldOpenCelebrationPopup &&
        isStickerBookCompletionPopupOn &&
        stickerCompletionPayload
      ) {
        sessionStorage.removeItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY);
        didScheduleStickerCompletionPopup = true;
        if (!shouldWaitForRewardAnimationBeforeSticker) {
          setTimeout(
            () => onStickerCompletionReady(stickerCompletionPayload),
            0,
          );
        }
      }

      if (!isCurrentRequest()) return;
      // Keep the pre-#5143 ordering: wait for every Home asset, including the
      // final cached images, before starting the automatic sticker popup.
      if (
        shouldOpenCelebrationPopup &&
        !shouldWaitForRewardAnimationBeforeSticker &&
        stickerPreviewPayload &&
        !didScheduleStickerCompletionPopup
      ) {
        setTimeout(
          () =>
            onStickerPreviewReady(
              stickerPreviewPayload,
              'pathway_completion_auto',
            ),
          0,
        );
      }
      renderPathwaySvgScene({
        hasCompletedRewardContext: hasCompletedPathwayRewardContext(
          currentStudent.id,
        ),
        isCurrentRequest,
        activeIndex,
        assessmentId,
        containerRef,
        course,
        currentIndex,
        didScheduleStickerCompletionPopup,
        flowerActive,
        flowerInactive,
        halo,
        handleLessonClick,
        isAssessment,
        isOffline,
        isStickerBookPreviewOn,
        lessons,
        mysteryBox1,
        mysteryBox2,
        mysteryBox3,
        newRewardIdFromCheck,
        onStickerCompletionReady,
        onPendingStickerPreviewDetected,
        onStickerPreviewReady,
        onSceneRendered: () => {
          if (
            isCurrentRequest() &&
            pendingCourseIdRef.current === course.course_id
          ) {
            pendingCourseIdRef.current = null;
          }
        },
        pathEndIndex,
        pathItem,
        pathwaySVG,
        pendingStickerRewardParsed,
        playedLessonSVG,
        resolvedHaloSrc,
        resolvedLessonImageUrls,
        resolvedPointerSrc,
        resolvedStickerImageSrc,
        rewardBoxVariant,
        runRewardAnimation: (
          newRewardId: string,
          animationLessons: any[],
          animationStartIndex: number,
          animationCurrentIndex: number,
          svg: SVGSVGElement,
          startPoint: DOMPoint,
          xValues: number[],
          chimple: SVGForeignObjectElement,
          animationPathEndIndex: number,
          completedLessonGlobalIndex: number,
          shouldSkipMascotMovement: boolean,
          shouldPlayFinalRewardAudioBeforeComplete: boolean,
          onComplete?: () => void,
        ) =>
          runPathwayRewardAnimation({
            newRewardId,
            lessons: animationLessons,
            startIndex: animationStartIndex,
            currentIndex: animationCurrentIndex,
            svg,
            startPoint,
            xValues,
            chimple,
            pathEndIndex: animationPathEndIndex,
            completedLessonGlobalIndex,
            shouldSkipMascotMovement,
            shouldPlayFinalRewardAudioBeforeComplete,
            invokeMascotCelebration,
            onComplete,
            setHasTodayReward,
            setIsRewardPathLoaded,
            setRewardRiveContainer,
            setRewardRiveState,
            updateMascotToNormalState,
          }),
        setHasTodayReward,
        setModalOpen,
        setModalText,
        setRiveContainer,
        shouldOpenCelebrationPopup,
        startIndex,
        stickerCompletionPayload,
        stickerPreviewPayload,
        stopPathwayLoading,
        updateMascotToNormalState,
      });
      if (
        shouldOpenCelebrationPopup &&
        shouldWaitForRewardAnimationBeforeSticker &&
        stickerPreviewPayload
      ) {
        onPendingStickerPreviewPaused();
      }
    } catch (error) {
      logger.error('Failed to load SVG:', error);
      stopPathwayLoading();
    }
  }, [
    api,
    checkAndUpdateReward,
    containerRef,
    getCachedLesson,
    history,
    invokeMascotCelebration,
    isStickerBookCompletionPopupOn,
    isStickerBookPreviewOn,
    onStickerCompletionReady,
    onPendingStickerPreviewDetected,
    onPendingStickerPreviewPaused,
    onStickerPreviewReady,
    rewardBoxVariant,
    setCurrentChapter,
    setCurrentCourse,
    setHasTodayReward,
    setIsRewardPathLoaded,
    setPathwayLoading,
    setModalOpen,
    setModalText,
    setRewardRiveContainer,
    setRewardRiveState,
    setRiveContainer,
    updateMascotToNormalState,
  ]);

  useEffect(() => {
    const cancelPendingLoad = (event: Event) => {
      loadRequestRef.current += 1;
      pendingCourseIdRef.current =
        (event as CustomEvent<{ courseId?: string }>).detail?.courseId ?? null;
    };
    const reloadUpdatedProgress = () => {
      const student = Util.getCurrentStudent();
      const revision = JSON.stringify([
        student?.id,
        student ? Util.getLatestLearningPathByUpdatedAt(student, false) : null,
      ]);
      if (revision !== progressRevisionRef.current) void loadSVG();
    };
    window.addEventListener(PATHWAY_COURSE_CHANGE_STARTED, cancelPendingLoad);
    window.addEventListener(
      CURRENT_STUDENT_CHANGED_EVENT,
      reloadUpdatedProgress,
    );
    window.__triggerPathwayReload__ = loadSVG;
    loadSVG();

    return () => {
      window.removeEventListener(
        PATHWAY_COURSE_CHANGE_STARTED,
        cancelPendingLoad,
      );
      window.removeEventListener(
        CURRENT_STUDENT_CHANGED_EVENT,
        reloadUpdatedProgress,
      );
      delete window.__triggerPathwayReload__;
    };
  }, [loadSVG]);

  const handleLessonClick = createPathwayLessonClickHandler(
    history,
    containerRef,
  );

  return {};
}

export * from './pathwayLearningPathRepair';
