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
    const waitForPlayer = async () => {
      try {
        if (player.componentOnReady) {
          await player.componentOnReady();
        }
        if (cancelled) return;
        // The wrapper resolves before its child finishes extracting and parsing the lesson.
        await customElements.whenDefined(LIDO_HOME_TAG);
        const game = player.querySelector(LIDO_HOME_TAG) as
          | (HTMLElement & {
              componentOnReady?: () => Promise<HTMLElement>;
              totalIndex?: number | string;
            })
          | null;
        if (game?.componentOnReady) await game.componentOnReady();
        if (cancelled) return;
        if (game) {
          // The loaded activity count confirms the first activity is ready to show.
          const totalActivities = Number(
            game.totalIndex ?? game.getAttribute('totalIndex'),
          );
          if (Number.isInteger(totalActivities) && totalActivities > 0) {
            onFirstActivityPresentedRef.current(totalActivities);
          }
        }
      } finally {
        if (!cancelled) setIsPlayerLoaded(true);
      }
    };

    void waitForPlayer();
    return () => {
      cancelled = true;
    };
  }, [isReady, showDialogBox, showEnrollmentPrompt, xmlPath, basePath, zipUrl]);

  return (
    <IonPage>
      <Loading
        isLoading={isLoading || (isReady && !showDialogBox && !isPlayerLoaded)}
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
        ? React.createElement('lido-standalone', {
            ref: playerRef,
            'xml-path': xmlPath,
            'base-url': basePath,
            canplay: true,
            'code-folder-path': '/Lido-player-code-versions',
            'common-audio-path': commonAudioPath ?? '/Lido-CommonAudios',
            'zip-url': zipUrl ?? '',
            language: playerLanguage,
          })
        : null}
    </IonPage>
  );
};

export default LidoPlayer;
