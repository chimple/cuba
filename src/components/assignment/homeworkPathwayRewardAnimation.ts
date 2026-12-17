import {
  HOMEWORK_PATHWAY,
  PATHWAY_REWARD_AUDIO_READY_EVENT,
  PATHWAY_REWARD_CELEBRATION_STARTED_EVENT,
  REWARD_LEARNING_PATH,
  RewardBoxState,
} from '../../common/constants';
import { Util } from '../../utility/util';
import logger from '../../utility/logger';
import { hasPendingHomeworkStickerFlow } from '../../utility/homeworkStickerFlow';
import {
  getCachedHomeworkCoursePath,
  getHomeworkPathCourseId,
  markHomeworkAssignmentsCacheStale,
  removeCachedHomeworkCoursePathForPath,
} from './homeworkPathwayCacheStore';
import type { HomeworkPath } from './homeworkPathwayHelpers';

const getPathLessonSignature = (
  path?: { lessons?: HomeworkPath['lessons'] } | null,
) =>
  Array.isArray(path?.lessons)
    ? JSON.stringify(
        path.lessons.map((lesson) => [
          lesson.assignment_id ?? lesson.id ?? '',
          lesson.lesson_id ?? lesson.lesson?.id ?? '',
          lesson.course_id ?? lesson.lesson?.course_id ?? '',
        ]),
      )
    : null;

export async function runHomeworkPathwayRewardAnimation(params: any) {
  const {
    api,
    chimple,
    completedRewardIndex,
    currentIndex,
    delay,
    FINAL_HOMEWORK_REWARD_AUDIO_DELAY_MS,
    FINAL_HOMEWORK_REWARD_AUDIO_TIMEOUT_MS,
    HOMEWORK_REWARD_COMPLETED_INDEX_KEY,
    invokeMascotCelebration,
    lessons,
    lessonsToRender,
    MASCOT_X_OFFSET,
    newRewardId,
    onComplete,
    pathEndIndex,
    PENDING_HOMEWORK_REWARD_TRANSITION_KEY,
    REWARD_FLIGHT_ARC_Y_OFFSET,
    REWARD_FLIGHT_DURATION_MS,
    REWARD_FLIGHT_TARGET_X_OFFSET,
    reloadHomeworkPathway,
    setHasTodayReward,
    setIsRewardPathLoaded,
    setRewardRiveContainer,
    setRewardRiveState,
    shouldPlayFinalRewardAudioBeforeComplete,
    slotXValues,
    startIndex,
    startIndexOffset,
    startPoint,
    svg,
    updateMascotToNormalState,
    signal,
    onSettled,
  } = params;

  const animatedPathSignature = getPathLessonSignature({
    lessons: lessonsToRender,
  });
  let animatedPathId: string | null = null;
  try {
    const initialPath = JSON.parse(
      localStorage.getItem(HOMEWORK_PATHWAY) ?? 'null',
    ) as HomeworkPath | null;
    if (
      initialPath &&
      animatedPathSignature !== null &&
      getPathLessonSignature(initialPath) === animatedPathSignature
    ) {
      animatedPathId = initialPath.path_id ?? null;
    }
  } catch {
    // A malformed path must not prevent the reward animation from running.
  }

  let rewardForeignObject: SVGForeignObjectElement | null = null;
  let mascotTransitionCleanup: (() => void) | null = null;
  let finishAnimation: (() => void) | null = null;
  let shouldReloadPathway = false;
  const animationFrameIds = new Set<number>();
  let settled = false;

  const isCancelled = () => signal?.aborted || !svg.isConnected;
  const requestFrame = (callback: FrameRequestCallback) => {
    const frameId = window.requestAnimationFrame((time) => {
      animationFrameIds.delete(frameId);
      if (!isCancelled()) callback(time);
    });
    animationFrameIds.add(frameId);
    return frameId;
  };
  const cleanup = () => {
    for (const frameId of animationFrameIds) {
      window.cancelAnimationFrame(frameId);
    }
    animationFrameIds.clear();
    mascotTransitionCleanup?.();
    mascotTransitionCleanup = null;
    finishAnimation?.();
    finishAnimation = null;
    rewardForeignObject?.remove();
    rewardForeignObject = null;
  };
  const settle = () => {
    if (settled) return;
    settled = true;
    cleanup();
    onSettled?.();
  };

  signal?.addEventListener('abort', cleanup, { once: true });

  const animateChimpleMovement = () => {
    if (!chimple || isCancelled()) return;
    const mascotElement = chimple;
    if (currentIndex > pathEndIndex) {
      sessionStorage.removeItem(REWARD_LEARNING_PATH);
      setIsRewardPathLoaded(true);
      return;
    }
    const currentLessonIndex = lessons.findIndex(
      (_: unknown, idx: number) => startIndex + idx === currentIndex,
    );
    if (currentLessonIndex < 0) return;
    const previousLessonIndex =
      typeof completedRewardIndex === 'number'
        ? completedRewardIndex
        : currentLessonIndex - 1;
    if (previousLessonIndex < 0) return;

    const fromPathIndex = startIndexOffset + previousLessonIndex;
    const toPathIndex = startIndexOffset + currentLessonIndex;

    const fromSlotX = slotXValues[fromPathIndex] ?? 0;
    const toSlotX = slotXValues[toPathIndex] ?? 0;

    const fromMascotX = fromSlotX + MASCOT_X_OFFSET;
    const toMascotX = toSlotX + MASCOT_X_OFFSET;

    mascotElement.setAttribute('x', `${toMascotX}`);
    let chimpleAnimY = startPoint.y - 12;
    if (window.innerWidth <= 1024) {
      chimpleAnimY -= 12;
    }
    mascotElement.setAttribute('y', `${chimpleAnimY}`);

    mascotElement.style.display = 'block';
    (
      mascotElement.style as CSSStyleDeclaration & {
        transformBox?: string;
      }
    ).transformBox = 'fill-box';
    mascotElement.style.transformOrigin = '0 0';
    mascotElement.style.willChange = 'transform';
    const fromTranslateX = fromMascotX - toMascotX;
    mascotElement.style.transition = 'none';
    mascotElement.style.transform = `translate(${fromTranslateX}px, 0px)`;
    void mascotElement.getBoundingClientRect();
    return new Promise<void>((resolve) => {
      let hasResolved = false;
      const finishMovement = () => {
        if (hasResolved) return;
        hasResolved = true;
        window.clearTimeout(fallbackTimer);
        mascotElement.removeEventListener('transitionend', handleTransitionEnd);
        mascotTransitionCleanup = null;
        resolve();
      };
      const handleTransitionEnd = (event: TransitionEvent) => {
        if (
          event.target === mascotElement &&
          event.propertyName === 'transform'
        )
          finishMovement();
      };
      const fallbackTimer = window.setTimeout(finishMovement, 2400);

      mascotElement.addEventListener('transitionend', handleTransitionEnd);
      mascotTransitionCleanup = () => {
        window.clearTimeout(fallbackTimer);
        mascotElement.removeEventListener('transitionend', handleTransitionEnd);
      };
      requestFrame(() => {
        mascotElement.style.transition =
          'transform 2000ms cubic-bezier(0.22, 0.61, 0.36, 1)';
        mascotElement.style.transform = 'translate(0px, 0px)';
      });
    });
  };

  const waitForFinalHomeworkRewardAudio = (): {
    promise: Promise<void>;
    resolve: () => void;
  } => {
    let didResolve = false;
    let resolveAudio = () => {};

    const resolve = () => {
      if (didResolve) return;
      didResolve = true;
      resolveAudio();
    };

    const promise = Promise.race([
      new Promise<void>((resolvePromise) => {
        resolveAudio = resolvePromise;
      }),
      delay(FINAL_HOMEWORK_REWARD_AUDIO_TIMEOUT_MS).then(() => undefined),
    ]);

    return { promise, resolve };
  };

  const runRewardAnimation = async (
    newRewardId: string,
    shouldPlayFinalRewardAudioBeforeComplete: boolean,
    onComplete?: () => void,
  ) => {
    // If offline, this might fail, wrap in try/catch or skip if no internet
    let completionDelivered = false;
    const deliverCompletion = () => {
      if (completionDelivered || isCancelled()) return;
      completionDelivered = true;
      onComplete?.();
    };
    try {
      if (isCancelled()) return;
      const rewardRecord = await api.getRewardById(newRewardId);
      if (isCancelled()) return;
      if (!rewardRecord) {
        deliverCompletion();
        settle();
        return;
      }
      setHasTodayReward(false);
      const rewardStateValue = rewardRecord.state_number_input || 1;
      const completedLessonIndex =
        typeof completedRewardIndex === 'number'
          ? completedRewardIndex
          : lessons.findIndex(
              (_: unknown, idx: number) =>
                startIndex + idx === currentIndex - 1,
            );
      if (completedLessonIndex < 0) {
        sessionStorage.removeItem(HOMEWORK_REWARD_COMPLETED_INDEX_KEY);
        sessionStorage.removeItem(PENDING_HOMEWORK_REWARD_TRANSITION_KEY);
        deliverCompletion();
        settle();
        return;
      }
      const isFinalRewardTransition =
        completedLessonIndex + 1 >= lessonsToRender.length;

      const completedLessonPathIndex = startIndexOffset + completedLessonIndex;
      const destinationX = slotXValues[completedLessonPathIndex] ?? 0;

      const flightNode = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'foreignObject',
      );
      rewardForeignObject = flightNode;
      flightNode.setAttribute('width', '140');
      flightNode.setAttribute('height', '140');
      flightNode.setAttribute('x', '0');
      flightNode.setAttribute('y', '0');
      flightNode.style.display = 'block';
      (
        flightNode.style as CSSStyleDeclaration & {
          transformBox?: string;
          contain?: string;
        }
      ).transformBox = 'fill-box';
      flightNode.style.transformOrigin = '0 0';
      flightNode.style.willChange = 'transform';
      flightNode.style.backfaceVisibility = 'hidden';
      (
        flightNode.style as CSSStyleDeclaration & {
          transformBox?: string;
          contain?: string;
        }
      ).contain = 'layout paint style';
      const fromX = 570,
        fromY = 110;
      const toX = destinationX + REWARD_FLIGHT_TARGET_X_OFFSET,
        toY = startPoint.y - 69;
      const controlX = (fromX + toX) / 2,
        controlY = Math.min(fromY, toY) - REWARD_FLIGHT_ARC_Y_OFFSET;
      const duration = REWARD_FLIGHT_DURATION_MS;
      const start = performance.now();
      const easeInOutCubic = (val: number) =>
        val < 0.5 ? 4 * val * val * val : 1 - Math.pow(-2 * val + 2, 3) / 2;
      const bezier = (tVal: number, p0: number, p1: number, p2: number) =>
        (1 - tVal) ** 2 * p0 + 2 * (1 - tVal) * tVal * p1 + tVal ** 2 * p2;
      await new Promise<void>((resolve) => {
        let completed = false;
        const complete = () => {
          if (completed) return;
          completed = true;
          finishAnimation = null;
          resolve();
        };
        finishAnimation = complete;
        const onBoxArrival = async () => {
          if (isCancelled()) {
            complete();
            return;
          }
          setRewardRiveState(RewardBoxState.BLAST);
          await delay(2000);
          if (isCancelled()) {
            complete();
            return;
          }
          await invokeMascotCelebration(rewardStateValue);
          if (isCancelled()) {
            complete();
            return;
          }
          window.dispatchEvent(
            new CustomEvent(PATHWAY_REWARD_CELEBRATION_STARTED_EVENT, {
              detail: {
                rewardId: newRewardId,
                stateValue: rewardStateValue,
                forceRewardAudio: shouldPlayFinalRewardAudioBeforeComplete,
                dailyRewardAudioClipName:
                  shouldPlayFinalRewardAudioBeforeComplete
                    ? 'reward_02'
                    : 'reward',
              },
            }),
          );
          await delay(500);
          if (isCancelled()) {
            complete();
            return;
          }
          flightNode.style.display = 'none';
          await delay(1000);
          if (isCancelled()) {
            complete();
            return;
          }
          await updateMascotToNormalState(newRewardId);
          await delay(500);
          if (isCancelled()) {
            complete();
            return;
          }
          sessionStorage.removeItem(HOMEWORK_REWARD_COMPLETED_INDEX_KEY);
          sessionStorage.removeItem(PENDING_HOMEWORK_REWARD_TRANSITION_KEY);
          if (isFinalRewardTransition) {
            if (!hasPendingHomeworkStickerFlow()) {
              const studentId = Util.getCurrentStudent()?.id;
              const classId = Util.getCurrentClass()?.id;
              const storedPathRaw = localStorage.getItem(HOMEWORK_PATHWAY);
              let completedPath: HomeworkPath | null = null;
              try {
                completedPath = storedPathRaw
                  ? (JSON.parse(storedPathRaw) as HomeworkPath)
                  : null;
              } catch {
                // A damaged active path must not block its own cleanup.
              }
              const isStillTheAnimatedPath = Boolean(
                completedPath &&
                animatedPathSignature !== null &&
                getPathLessonSignature(completedPath) ===
                  animatedPathSignature &&
                (animatedPathId
                  ? completedPath.path_id === animatedPathId
                  : !completedPath.path_id),
              );
              if (isStillTheAnimatedPath) {
                if (studentId && classId) {
                  const courseId = getHomeworkPathCourseId(completedPath);
                  const cachedPath = courseId
                    ? getCachedHomeworkCoursePath(studentId, classId, courseId)
                    : undefined;
                  const cachedPathIsStillCompleted = Boolean(
                    cachedPath &&
                    getPathLessonSignature(cachedPath) ===
                      animatedPathSignature &&
                    (animatedPathId
                      ? cachedPath.path_id === animatedPathId
                      : !cachedPath.path_id),
                  );
                  if (!cachedPath || cachedPathIsStillCompleted) {
                    markHomeworkAssignmentsCacheStale(studentId, classId);
                    if (cachedPathIsStillCompleted) {
                      removeCachedHomeworkCoursePathForPath(
                        studentId,
                        classId,
                        completedPath,
                      );
                    }
                  }
                }
                localStorage.removeItem(HOMEWORK_PATHWAY);
              }
            }
          } else {
            await animateChimpleMovement();
            if (isCancelled()) {
              complete();
              return;
            }
          }
          const finalRewardAudioWait = shouldPlayFinalRewardAudioBeforeComplete
            ? waitForFinalHomeworkRewardAudio()
            : null;
          window.dispatchEvent(
            new CustomEvent(PATHWAY_REWARD_AUDIO_READY_EVENT, {
              detail: {
                rewardId: newRewardId,
                stateValue: rewardStateValue,
                forceRewardAudio: shouldPlayFinalRewardAudioBeforeComplete,
                dailyRewardAudioClipName:
                  shouldPlayFinalRewardAudioBeforeComplete
                    ? 'reward_02'
                    : 'reward',
                onRewardAudioComplete: shouldPlayFinalRewardAudioBeforeComplete
                  ? finalRewardAudioWait?.resolve
                  : undefined,
              },
            }),
          );
          await Util.updateUserReward();
          if (isCancelled()) {
            complete();
            return;
          }
          if (finalRewardAudioWait) {
            await finalRewardAudioWait.promise;
            await delay(FINAL_HOMEWORK_REWARD_AUDIO_DELAY_MS);
            if (isCancelled()) {
              complete();
              return;
            }
          }
          deliverCompletion();
          // Reload only after every animation/audio callback has settled. This
          // prevents Android from tearing down the WebView render tree mid-frame.
          shouldReloadPathway =
            isFinalRewardTransition && !hasPendingHomeworkStickerFlow();
          complete();
        };
        const animateBezier = (now: number) => {
          if (isCancelled()) {
            complete();
            return;
          }
          let t = (now - start) / duration;
          if (t > 1) t = 1;

          const easedT = easeInOutCubic(t);
          const x = bezier(easedT, fromX, controlX, toX);
          const y = bezier(easedT, fromY, controlY, toY);
          flightNode.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          if (t < 1) {
            requestFrame(animateBezier);
          } else {
            void onBoxArrival().catch((error) => {
              if (!isCancelled()) {
                logger.warn('Homework reward arrival failed', error);
                deliverCompletion();
              }
              complete();
            });
          }
        };
        const rewardDiv = document.createElement('div');
        rewardDiv.style.width = '100%';
        rewardDiv.style.height = '100%';
        flightNode.appendChild(rewardDiv);
        svg.appendChild(flightNode);
        setRewardRiveState(RewardBoxState.IDLE);
        setRewardRiveContainer(rewardDiv);
        // Let React mount RewardRive into rewardDiv before flight starts.
        requestFrame(() => {
          requestFrame(animateBezier);
        });
      });

      if (!isCancelled() && shouldReloadPathway) {
        // Dispose the current animation before rebuilding the SVG scene.
        // Replacing it first can leave WebView/RenderThread waiting on a
        // still-active canvas/foreignObject frame.
        settle();
        reloadHomeworkPathway();
      }
    } catch (e) {
      if (!isCancelled()) logger.warn('Reward animation failed offline', e);
      deliverCompletion();
      settle();
    }
  };

  return runRewardAnimation(
    newRewardId,
    shouldPlayFinalRewardAudioBeforeComplete,
    onComplete,
  ).finally(settle);
}
