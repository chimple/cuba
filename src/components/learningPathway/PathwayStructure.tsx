import { usePaintedPathwaySvg } from '../../hooks/usePaintedPathwaySvg';
import './PathwayStructure.css';
import '../PathwayNodeTransition.css';
import React from 'react';
import ReactDOM from 'react-dom';
import Confetti from 'react-confetti';
import { t } from 'i18next';
import PathwayModal from './PathwayModal';
import ChimpleRiveMascot from './ChimpleRiveMascot';
import RewardBox from './RewardBox';
import DailyRewardModal from './DailyRewardModal';
import RewardRive from './RewardRive';
import StickerBookPreviewModal from './StickerBookPreviewModal';
import Skeleton, {
  PATHWAY_STRUCTURE_SKELETON_HEADER as SKELETON,
} from '../SkeltonLoading';
import {
  CHIMPLE_MASCOT_INPUT_REWARD,
  CHIMPLE_MASCOT_STATE_MACHINE_REWARD,
  PATHWAY_COURSE_CHANGE_STARTED,
} from '../../common/constants';
import { usePathwayStructureController } from './usePathwayStructureController';
import { Util } from '../../utility/util';
import {
  getPathwayReturnScene,
  savePathwayReturnScene,
  showOptimisticPathwayCompletion,
} from '../pathwayReturnScene';
import { usePathwayReturnHandoff } from '../usePathwayReturnHandoff';
import { usePathwaySceneOverlay } from '../usePathwaySceneOverlay';
const PathwayStructure: React.FC<{
  showPathwaySkeleton?: boolean;
  isLessonReturn?: boolean;
  showUnlockPending?: boolean;
}> = ({
  showPathwaySkeleton = false,
  isLessonReturn = false,
  showUnlockPending = false,
}) => {
  const {
    closePathwayModal,
    closeStickerCompletion,
    closeStickerPreview,
    confirmPathwayModal,
    containerRef,
    handleMascotReplayClick,
    handleRewardBoxOpen,
    handleRewardModalClose,
    handleRewardModalPlay,
    hasTodayReward,
    inactiveText,
    isPathwaySvgLoading,
    isCourseChangeInProgress,
    isRewardFeatureOn,
    isStickerCompletionOpen,
    isStickerPreviewOpen,
    mascotKey,
    mascotProps,
    modalOpen,
    modalText,
    rewardModalOpen,
    rewardRiveContainer,
    rewardRiveState,
    rewardText,
    riveContainer,
    shouldAnimate,
    showRewardConfetti,
    stickerCompletionData,
    stickerPreviewData,
    stickerPreviewFlyoutMotion,
    stickerPreviewLaunchMotion,
    stickerPreviewTrigger,
    handleStickerPreviewVisible,
    handleStickerPreviewLoadStatus,
    stickerPreviewAttempt,
  } = usePathwayStructureController();
  const [readySvg, setReadySvg] = React.useState<SVGSVGElement | null>(null);
  const [returnSceneDismissed, setReturnSceneDismissed] = React.useState(false);
  React.useEffect(() => {
    const dismissReturnScene = () => setReturnSceneDismissed(true);
    window.addEventListener(PATHWAY_COURSE_CHANGE_STARTED, dismissReturnScene);
    return () =>
      window.removeEventListener(
        PATHWAY_COURSE_CHANGE_STARTED,
        dismissReturnScene,
      );
  }, []);
  React.useEffect(() => {
    if (!isLessonReturn) setReturnSceneDismissed(false);
  }, [isLessonReturn]);
  const studentId = Util.getCurrentStudent()?.id;
  const returnSceneRefData = React.useRef<{
    studentId: string;
    scene?: SVGSVGElement;
  } | null>(null);
  if (!isLessonReturn || !studentId) {
    returnSceneRefData.current = null;
  } else if (returnSceneRefData.current?.studentId !== studentId) {
    returnSceneRefData.current = {
      studentId,
      scene: getPathwayReturnScene('learning', studentId),
    };
  }
  const returnScene = returnSceneDismissed
    ? undefined
    : returnSceneRefData.current?.scene;
  const returnSceneRef = React.useRef<HTMLDivElement>(null);
  const canShowRefreshedScene = usePathwayReturnHandoff({
    hasSvg: Boolean(readySvg),
    isDataLoading: showPathwaySkeleton,
    isSvgLoading: isPathwaySvgLoading,
    readySceneKey: readySvg?.getAttribute('data-pathway-scene-key') ?? null,
    returnScene,
    showUnlockPending,
  });
  const pathwayReady =
    Boolean(readySvg?.isConnected) &&
    !showPathwaySkeleton &&
    !isPathwaySvgLoading &&
    !isCourseChangeInProgress &&
    canShowRefreshedScene;
  const sawReturnRefreshRef = React.useRef(false);
  if (!showUnlockPending) sawReturnRefreshRef.current = false;
  else if (showPathwaySkeleton || isPathwaySvgLoading)
    sawReturnRefreshRef.current = true;
  const showReturnScene = usePathwaySceneOverlay(
    pathwayReady,
    Boolean(returnScene),
    returnSceneRef,
    true,
  );
  const paintedSvg = usePaintedPathwaySvg(pathwayReady, readySvg);
  const isSceneVisible =
    !isCourseChangeInProgress &&
    ((pathwayReady && paintedSvg === readySvg) || showReturnScene);
  React.useLayoutEffect(() => {
    if (!showReturnScene || !returnSceneRef.current || !returnScene) return;
    const svg = returnScene.cloneNode(true) as SVGSVGElement;
    if (showUnlockPending) {
      showOptimisticPathwayCompletion(svg, 'learning');
    }
    returnSceneRef.current.replaceChildren(svg);
  }, [showReturnScene, returnScene, showUnlockPending]);
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let lastSavedSvg: SVGSVGElement | null = null;
    const checkSvg = () => {
      const svg = container.querySelector<SVGSVGElement>(
        'svg[data-pathway-ready="true"]',
      );
      if (svg && studentId && svg !== lastSavedSvg) {
        savePathwayReturnScene('learning', studentId, svg);
        lastSavedSvg = svg;
      }
      setReadySvg(svg);
    };
    const observer = new MutationObserver(checkSvg);
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-pathway-ready'],
    });
    checkSvg();
    return () => observer.disconnect();
  }, [containerRef, studentId]);
  return (
    <>
      {modalOpen && (
        <PathwayModal
          text={modalText}
          onClose={closePathwayModal}
          onConfirm={confirmPathwayModal}
          animate={shouldAnimate}
          audioFolder={
            modalText === inactiveText
              ? 'lessonLocked'
              : modalText === rewardText
                ? 'completeLesson'
                : undefined
          }
          audioClipName={
            modalText === inactiveText
              ? 'lesson_locked'
              : modalText === rewardText
                ? 'complete_lesson_to_get_reward'
                : undefined
          }
        />
      )}
      <div
        className="PathwayStructure-div"
        ref={containerRef}
        data-pathway-kind="learning"
        data-pathway-usable={pathwayReady && paintedSvg === readySvg}
        data-pathway-refresh-complete={
          sawReturnRefreshRef.current &&
          !showPathwaySkeleton &&
          !isPathwaySvgLoading
        }
        onClickCapture={(event) => {
          if (isCourseChangeInProgress) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        style={{
          opacity: pathwayReady ? 1 : 0,
          pointerEvents:
            pathwayReady && paintedSvg === readySvg ? 'auto' : 'none',
        }}
      />
      {showReturnScene && !isCourseChangeInProgress && (
        <div
          className="PathwayStructure-div"
          ref={returnSceneRef}
          aria-hidden="true"
          style={{ pointerEvents: 'none' }}
        />
      )}
      <Skeleton isLoading={!isSceneVisible} header={SKELETON} keepMounted />
      {riveContainer &&
        ReactDOM.createPortal(
          <ChimpleRiveMascot
            key={mascotKey}
            stateMachine={mascotProps.stateMachine}
            inputName={mascotProps.inputName}
            stateValue={mascotProps.stateValue}
            animationName={mascotProps.animationName}
            onClick={handleMascotReplayClick}
            overlayRules={[
              {
                stateMachine: CHIMPLE_MASCOT_STATE_MACHINE_REWARD,
                inputName: CHIMPLE_MASCOT_INPUT_REWARD,
              },
            ]}
          />,
          riveContainer,
        )}
      {rewardRiveContainer &&
        ReactDOM.createPortal(
          <RewardRive rewardRiveState={rewardRiveState} />,
          rewardRiveContainer,
        )}
      {showRewardConfetti && (
        <Confetti
          className="PathwayStructure-reward-confetti"
          width={window.innerWidth}
          height={window.innerHeight}
          recycle={false}
          numberOfPieces={180}
          gravity={0.28}
        />
      )}
      {hasTodayReward && isRewardFeatureOn && (
        <RewardBox onRewardClick={handleRewardBoxOpen} />
      )}
      {rewardModalOpen && isRewardFeatureOn && (
        <DailyRewardModal
          text={t('Play one lesson and collect your daily reward!')}
          onClose={handleRewardModalClose}
          onPlay={handleRewardModalPlay}
        />
      )}
      {isStickerPreviewOpen && stickerPreviewData && (
        <StickerBookPreviewModal
          key={stickerPreviewAttempt}
          onLoadStatus={
            stickerPreviewTrigger === 'pathway_completion_auto'
              ? handleStickerPreviewLoadStatus
              : undefined
          }
          data={stickerPreviewData}
          variant={
            stickerPreviewTrigger === 'pathway_completion_auto'
              ? 'drag_collect'
              : 'preview'
          }
          launchMotion={stickerPreviewLaunchMotion}
          flyoutMotion={stickerPreviewFlyoutMotion}
          onDragStickerShown={handleStickerPreviewVisible}
          onClose={closeStickerPreview}
        />
      )}
      {isStickerCompletionOpen && stickerCompletionData && (
        <StickerBookPreviewModal
          data={stickerCompletionData}
          mode="completion"
          onClose={
            closeStickerCompletion as (
              reason: 'close_button' | 'backdrop' | 'acknowledge_button',
            ) => void
          }
        />
      )}
    </>
  );
};
export default PathwayStructure;
