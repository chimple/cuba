import './HomeworkPathwayStructure.css';
import '../PathwayNodeTransition.css';
import '../learningPathway/PathwayStructure.css';
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import Confetti from 'react-confetti';
import { t } from 'i18next';

import {
  CHIMPLE_MASCOT_INPUT_REWARD,
  CHIMPLE_MASCOT_STATE_MACHINE_REWARD,
} from '../../common/constants';
import DailyRewardModal from '../learningPathway/DailyRewardModal';
import PathwayModal from '../learningPathway/PathwayModal';
import RewardBox from '../learningPathway/RewardBox';
import RewardRive from '../learningPathway/RewardRive';
import ChimpleRiveMascot from '../learningPathway/ChimpleRiveMascot';
import StickerBookPreviewModal from '../learningPathway/StickerBookPreviewModal';
import SkeltonLoading, {
  HOMEWORK_PATHWAY_SKELETON_HEADER,
} from '../SkeltonLoading';
import { Util } from '../../utility/util';
import {
  getPathwayReturnScene,
  savePathwayReturnScene,
  showOptimisticPathwayCompletion,
} from '../pathwayReturnScene';
import { usePathwayReturnHandoff } from '../usePathwayReturnHandoff';
import { usePathwaySceneOverlay } from '../usePathwaySceneOverlay';

import { HomeworkPathwayStructureProps } from './homeworkPathwayStructureTypes';
import { useHomeworkPathwayStructureController } from './useHomeworkPathwayStructureController';

const HomeworkPathwayStructure: React.FC<HomeworkPathwayStructureProps> = (
  props,
) => {
  const {
    chimpleRiveAnimationName,
    chimpleRiveInputName,
    chimpleRiveStateMachineName,
    chimpleRiveStateValue,
    closeStickerCompletion,
    closeStickerPreview,
    containerRef,
    handleClose,
    handleMascotReplayClick,
    handleOnPlay,
    handleOpen,
    hasTodayReward,
    inactiveText,
    isModalOpen,
    isRewardFeatureOn,
    isStickerCompletionOpen,
    isStickerPreviewOpen,
    mascotKey,
    modalText,
    rewardModalOpen,
    rewardRiveContainer,
    rewardRiveState,
    rewardText,
    riveContainer,
    setModalOpen,
    shouldAnimate,
    showRewardConfetti,
    stickerCompletionData,
    stickerPreviewData,
    stickerPreviewFlyoutMotion,
    stickerPreviewLaunchMotion,
    stickerPreviewTrigger,
  } = useHomeworkPathwayStructureController(props);
  const [readySvg, setReadySvg] = useState<SVGSVGElement | null>(null);
  const studentId = Util.getCurrentStudent()?.id;
  const returnSceneRefData = React.useRef<{
    studentId: string;
    scene?: SVGSVGElement;
  } | null>(null);
  if (!studentId) {
    returnSceneRefData.current = null;
  } else if (
    props.isLessonReturn &&
    returnSceneRefData.current?.studentId !== studentId
  ) {
    returnSceneRefData.current = {
      studentId,
      scene: getPathwayReturnScene('homework', studentId),
    };
  }
  const returnScene = returnSceneRefData.current?.scene;
  const returnSceneRef = React.useRef<HTMLDivElement>(null);
  const canShowRefreshedScene = usePathwayReturnHandoff({
    hasSvg: Boolean(readySvg),
    isDataLoading: Boolean(props.showPathwaySkeleton),
    readySceneKey: readySvg?.getAttribute('data-pathway-scene-key') ?? null,
    returnScene,
    showUnlockPending: Boolean(props.showUnlockPending),
  });
  const pathwayReady =
    Boolean(readySvg) &&
    (props.isLessonReturn || !props.showPathwaySkeleton) &&
    canShowRefreshedScene;
  const sawReturnRefreshRef = React.useRef(false);
  if (!props.showUnlockPending) sawReturnRefreshRef.current = false;
  else if (props.showPathwaySkeleton) sawReturnRefreshRef.current = true;
  const showReturnScene = usePathwaySceneOverlay(
    pathwayReady,
    Boolean(returnScene),
    returnSceneRef,
  );
  const isSceneVisible = pathwayReady || showReturnScene;
  const [keepSkeletonMounted, setKeepSkeletonMounted] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let lastSavedSvg: SVGSVGElement | null = null;
    const checkSvg = () => {
      const svg = container.querySelector<SVGSVGElement>(
        'svg[data-pathway-ready="true"]',
      );
      if (svg && studentId && svg !== lastSavedSvg) {
        savePathwayReturnScene('homework', studentId, svg);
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

  useEffect(() => {
    if (!isSceneVisible) {
      setKeepSkeletonMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setKeepSkeletonMounted(false), 220);
    return () => window.clearTimeout(timer);
  }, [isSceneVisible]);

  React.useLayoutEffect(() => {
    if (!showReturnScene || !returnSceneRef.current || !returnScene) return;
    const svg = returnScene.cloneNode(true) as SVGSVGElement;
    if (props.showUnlockPending) {
      showOptimisticPathwayCompletion(svg, 'homework');
    }
    returnSceneRef.current.replaceChildren(svg);
  }, [showReturnScene, returnScene, props.showUnlockPending]);

  return (
    <>
      {isModalOpen && (
        <PathwayModal
          text={modalText}
          onClose={() => setModalOpen(false)}
          onConfirm={() => setModalOpen(false)}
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
        className="homeworkpathway-structure-div"
        ref={containerRef}
        data-pathway-kind="homework"
        data-pathway-usable={pathwayReady && !props.showPathwaySkeleton}
        data-pathway-refresh-complete={
          sawReturnRefreshRef.current && !props.showPathwaySkeleton
        }
        style={{
          opacity: pathwayReady ? 1 : 0,
          pointerEvents: pathwayReady ? 'auto' : 'none',
          transition: returnScene ? 'none' : undefined,
        }}
      />
      {showReturnScene && (
        <div
          className="homeworkpathway-structure-div"
          ref={returnSceneRef}
          aria-hidden="true"
          style={{ pointerEvents: 'none' }}
        />
      )}
      <div
        className={`homeworkpathway-skeleton-transition${isSceneVisible ? ' homeworkpathway-skeleton-transition--hide' : ''}`}
      >
        <SkeltonLoading
          isLoading={!isSceneVisible || keepSkeletonMounted}
          header={HOMEWORK_PATHWAY_SKELETON_HEADER}
        />
      </div>
      {riveContainer &&
        ReactDOM.createPortal(
          <div className="homeworkpathway-mascot-wrapper">
            <ChimpleRiveMascot
              key={mascotKey}
              stateMachine={chimpleRiveStateMachineName}
              inputName={chimpleRiveInputName}
              stateValue={chimpleRiveStateValue}
              animationName={chimpleRiveAnimationName}
              onClick={handleMascotReplayClick}
              overlayRules={[
                {
                  stateMachine: CHIMPLE_MASCOT_STATE_MACHINE_REWARD,
                  inputName: CHIMPLE_MASCOT_INPUT_REWARD,
                },
              ]}
            />
          </div>,
          riveContainer,
        )}

      {rewardRiveContainer &&
        ReactDOM.createPortal(
          <RewardRive rewardRiveState={rewardRiveState} />,
          rewardRiveContainer,
        )}

      {showRewardConfetti && (
        <Confetti
          className="HomeworkPathwayStructure-reward-confetti"
          width={window.innerWidth}
          height={window.innerHeight}
          recycle={false}
          numberOfPieces={180}
          gravity={0.28}
        />
      )}

      {hasTodayReward && isRewardFeatureOn && (
        <RewardBox onRewardClick={handleOpen} />
      )}

      {rewardModalOpen && isRewardFeatureOn && (
        <DailyRewardModal
          text={t('Play one lesson and collect your daily reward!')}
          onClose={handleClose}
          onPlay={handleOnPlay}
        />
      )}

      {isStickerPreviewOpen && stickerPreviewData && (
        <StickerBookPreviewModal
          data={stickerPreviewData}
          variant={stickerPreviewTrigger}
          launchMotion={stickerPreviewLaunchMotion}
          flyoutMotion={stickerPreviewFlyoutMotion}
          onClose={closeStickerPreview}
        />
      )}

      {isStickerCompletionOpen && stickerCompletionData && (
        <StickerBookPreviewModal
          data={stickerCompletionData}
          mode="completion"
          onClose={closeStickerCompletion}
        />
      )}
    </>
  );
};

export default HomeworkPathwayStructure;
