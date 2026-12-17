import React from 'react';
import ReactDOM from 'react-dom';
import Confetti from 'react-confetti';
import { t } from 'i18next';
import {
  CHIMPLE_MASCOT_INPUT_REWARD,
  CHIMPLE_MASCOT_STATE_MACHINE_REWARD,
} from '../../common/constants';
import ChimpleRiveMascot from '../learningPathway/ChimpleRiveMascot';
import DailyRewardModal from '../learningPathway/DailyRewardModal';
import RewardBox from '../learningPathway/RewardBox';
import RewardRive from '../learningPathway/RewardRive';
import StickerBookPreviewModal from '../learningPathway/StickerBookPreviewModal';
import type { useHomeworkPathwayStructureController } from './useHomeworkPathwayStructureController';
import { TRACKABLE_IDS } from '../../analytics/trackable';

export const HomeworkPathwayExtras: React.FC<{
  controller: ReturnType<typeof useHomeworkPathwayStructureController>;
}> = ({ controller }) => {
  const {
    chimpleRiveAnimationName,
    chimpleRiveInputName,
    chimpleRiveStateMachineName,
    chimpleRiveStateValue,
    closeStickerCompletion,
    closeStickerPreview,
    handleClose,
    handleMascotReplayClick,
    handleOnPlay,
    handleOpen,
    hasTodayReward,
    isRewardFeatureOn,
    isStickerCompletionOpen,
    isStickerPreviewOpen,
    mascotKey,
    rewardModalOpen,
    rewardRiveContainer,
    rewardRiveState,
    riveContainer,
    showRewardConfetti,
    stickerCompletionData,
    stickerPreviewData,
    stickerPreviewFlyoutMotion,
    stickerPreviewLaunchMotion,
    stickerPreviewTrigger,
  } = controller;

  return (
    <>
      {riveContainer &&
        ReactDOM.createPortal(
          <div className="homeworkpathway-mascot-wrapper">
            <ChimpleRiveMascot
              id="homeworkpathway-mascot-replay"
              className="homeworkpathway-mascot-replay"
              data-trackable-id={TRACKABLE_IDS.HOMEWORK_MASCOT_REPLAY}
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
