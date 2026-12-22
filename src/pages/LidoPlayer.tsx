import React, { FC, useEffect, useRef, useState } from 'react';
import { IonPage } from '@ionic/react';
import { t } from 'i18next';
import type { TableTypes } from '../common/constants';
import Loading from '../components/Loading';
import ScoreCard from '../components/scorecards/ScoreCard';
import { useLidoPlayerController } from './useLidoPlayerController';
import { StorageManager } from '../utility/storageManager';
import JoinClass from '../components/assignment/JoinClass';
import { usePostLessonClassEnrollmentPrompt } from '../hooks/usePostLessonClassEnrollmentPrompt';
import './LidoPlayerEnrollment.css';

const LIDO_HOME_TAG = 'lido-home';
interface LidoPlayerViewProps {
  basePath?: string;
  courseDetail?: TableTypes<'course'>;
  courseDocId?: string;
  gameResult: any;
  isActivationLesson: boolean;
  isLoading: boolean;
  isReady: boolean;
  isRespectLidoLaunch: boolean;
  lessonDetail?: TableTypes<'lesson'>;
  lessonId?: string;
  onFirstActivityPresented: (totalActivities: number) => void;
  playerLanguage: string;
  push: (completedLesson?: boolean) => void;
  scoreCardProgressState: {
    isAborted: boolean;
    isFullPathwayTerminated: boolean;
  };
  setIsLoading: (isLoading: boolean) => void;
  setShowDialogBox: (show: boolean) => void;
  handlePlayerLoadError: (detail?: unknown) => Promise<void>;
  shouldShowDailyRewardProgressRow: boolean;
  shouldShowPathwayProgressRows: boolean;
  shouldShowScoreCardProgressRows: boolean;
  source: string;
  showDialogBox: boolean;
  state: any;
  xmlPath?: string;
  zipUrl?: string;
  commonAudioPath?: string;
}

const LidoPlayer: FC = () => {
  const {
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
    push,
    scoreCardProgressState,
    handlePlayerLoadError,
    setIsLoading,
    setShowDialogBox,
    shouldShowDailyRewardProgressRow,
    shouldShowPathwayProgressRows,
    shouldShowScoreCardProgressRows,
    source,
    showDialogBox,
    state,
    xmlPath,
    zipUrl,
  } = useLidoPlayerController() as LidoPlayerViewProps;
  const playerRef = useRef<HTMLElement | null>(null);
  const handlePlayerLoadErrorRef = useRef(handlePlayerLoadError);
  handlePlayerLoadErrorRef.current = handlePlayerLoadError;
  const onFirstActivityPresentedRef = useRef(onFirstActivityPresented);
  onFirstActivityPresentedRef.current = onFirstActivityPresented;
  const [isPlayerLoaded, setIsPlayerLoaded] = useState(false);
  const {
    enrollmentCloseTop,
    enrollmentScale,
    finishEnrollmentPrompt,
    handleGoalsContinue,
    showEnrollmentPrompt,
  } = usePostLessonClassEnrollmentPrompt({
    isRespectLidoLaunch,
    scoreCardProgressState,
    push,
    setIsLoading,
    setShowDialogBox,
  });

  // Storage cleanup may run in the background while a child is playing.
  // Keep this lesson's extracted folder intact until the player unmounts.
  useEffect(() => {
    if (!lessonId) return;
    return StorageManager.protectActiveLesson(lessonId);
  }, [lessonId]);

  useEffect(() => {
    if (!isReady || showDialogBox || showEnrollmentPrompt) {
      setIsPlayerLoaded(false);
      return;
    }

    const player = playerRef.current as
      | (HTMLElement & {
          componentOnReady?: () => Promise<HTMLElement>;
        })
      | null;

    if (!player) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let elementObserver: MutationObserver | undefined;
    const waitForElement = (selector: string) =>
      new Promise<HTMLElement>((resolve, reject) => {
        const existing = player.querySelector<HTMLElement>(selector);
        if (existing) {
          resolve(existing);
          return;
        }

        elementObserver = new MutationObserver(() => {
          const element = player.querySelector<HTMLElement>(selector);
          if (!element) return;
          elementObserver?.disconnect();
          elementObserver = undefined;
          if (timeoutId) clearTimeout(timeoutId);
          resolve(element);
        });
        elementObserver.observe(player, { childList: true, subtree: true });
        timeoutId = setTimeout(() => {
          elementObserver?.disconnect();
          elementObserver = undefined;
          reject(new Error(`${selector} did not render`));
        }, 15000);
      });
    const waitForPlayer = async () => {
      try {
        if (player.componentOnReady) {
          await Promise.race([
            player.componentOnReady(),
            new Promise<never>((_, reject) => {
              timeoutId = setTimeout(
                () => reject(new Error('Lido player did not initialize')),
                15000,
              );
            }),
          ]);
          if (timeoutId) clearTimeout(timeoutId);
        }
        if (cancelled) return;
        // The wrapper can resolve before its async player import registers lido-home.
        await Promise.race([
          customElements.whenDefined(LIDO_HOME_TAG),
          new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error('Lido home did not register')),
              15000,
            );
          }),
        ]);
        if (timeoutId) clearTimeout(timeoutId);
        if (cancelled) return;
        const game = (await waitForElement(LIDO_HOME_TAG)) as
          | (HTMLElement & {
              componentOnReady?: () => Promise<HTMLElement>;
              totalIndex?: number | string;
            });
        if (game.componentOnReady) {
          await Promise.race([
            game.componentOnReady(),
            new Promise<never>((_, reject) => {
              timeoutId = setTimeout(
                () => reject(new Error('Lido lesson did not finish loading')),
                15000,
              );
            }),
          ]);
          if (timeoutId) clearTimeout(timeoutId);
        }
        if (cancelled) return;
        // A home element with no container is also a failed lesson render.
        const totalActivities = Number(
          game.totalIndex ?? game.getAttribute('totalIndex'),
        );
        if (
          !player.querySelector('lido-container') ||
          !Number.isInteger(totalActivities) ||
          totalActivities <= 0
        ) {
          throw new Error('Lido lesson has no activities');
        }
        onFirstActivityPresentedRef.current(totalActivities);
      } catch {
        if (cancelled) return;
        void handlePlayerLoadErrorRef.current();
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (!cancelled) setIsPlayerLoaded(true);
      }
    };

    void waitForPlayer();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      elementObserver?.disconnect();
      elementObserver = undefined;
    };
  }, [
    isReady,
    showDialogBox,
    showEnrollmentPrompt,
    xmlPath,
    basePath,
    zipUrl,
  ]);

  return (
    <IonPage>
      <Loading
        isLoading={
          isLoading ||
          (isReady && !showDialogBox && !isPlayerLoaded)
        }
      />
      {showDialogBox && (
        <ScoreCard
          score={
            lessonDetail?.plugin_type === 'lido_assessment'
              ? 100
              : Math.round(gameResult?.finalScore ?? 0)
          }
          message={t('You Completed the Lesson :')}
          showDialogBox={showDialogBox}
          lessonName={lessonDetail?.name ?? ''}
          noText={t(isRespectLidoLaunch ? 'Exit' : 'Continue Playing')}
          handleClose={() => setShowDialogBox(false)}
          onContinueButtonClicked={() => {
            void handleGoalsContinue();
          }}
          progressContext={{
            completedCourseId: courseDetail?.id ?? courseDocId,
            completedLessonId: lessonDetail?.id ?? lessonId ?? undefined,
            completedAssignmentId:
              state?.homeworkAssignmentId ?? state?.assessmentId,
            completedHomeworkIndex:
              state?.isHomework && typeof state?.homeworkIndex === 'number'
                ? state.homeworkIndex
                : undefined,
            pathwayAssignments: state?.pathwayAssignments,
            pathwayStickerSource: state?.isHomework
              ? 'homework_pathway'
              : 'learning_pathway',
            animateDailyReward: Boolean(state?.reward),
            showDailyReward: shouldShowDailyRewardProgressRow,
            showStickerProgress:
              shouldShowPathwayProgressRows &&
              !isActivationLesson &&
              state?.isDefaultLesson !== true,
            countCompletedLessonTowardStickerProgress:
              !scoreCardProgressState.isFullPathwayTerminated,
            allowZeroStickerProgress:
              scoreCardProgressState.isFullPathwayTerminated,
            stickerProgressCurrentOverride:
              scoreCardProgressState.isFullPathwayTerminated ? 0 : undefined,
            source,
          }}
          courseId={courseDetail?.id ?? courseDocId}
          lessonId={lessonDetail?.id ?? lessonId ?? undefined}
          showProgressRows={shouldShowScoreCardProgressRows}
          variant="progress"
        />
      )}
      {showEnrollmentPrompt && (
        <div
          className="lido-enrollment-overlay"
          style={
            {
              '--class-enrollment-scale': enrollmentScale,
              '--class-enrollment-close-top': `${enrollmentCloseTop}px`,
            } as React.CSSProperties
          }
        >
          <JoinClass
            prompt
            onClose={() => finishEnrollmentPrompt('dismissed')}
            onClassJoin={() => finishEnrollmentPrompt('joined')}
          />
        </div>
      )}
      {isReady &&
      (xmlPath || basePath || zipUrl) &&
      !showDialogBox &&
      !showEnrollmentPrompt
        ? React.createElement(
            'div',
            {
              style: {
                visibility: isPlayerLoaded ? 'visible' : 'hidden',
                pointerEvents: isPlayerLoaded ? 'auto' : 'none',
              },
            },
            React.createElement('lido-standalone', {
              ref: playerRef,
              'xml-path': xmlPath,
              'base-url': basePath,
              canplay: true,
              'code-folder-path': '/Lido-player-code-versions',
              'common-audio-path': commonAudioPath ?? '/Lido-CommonAudios',
              'zip-url': zipUrl ?? '',
              language: playerLanguage,
            }),
          )
        : null}
    </IonPage>
  );
};

export default LidoPlayer;
