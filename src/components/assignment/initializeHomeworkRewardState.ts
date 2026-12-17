import { IDLE_REWARD_ID } from '../../common/constants';
import logger from '../../utility/logger';
import { Util } from '../../utility/util';

export const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

export const initializeHomeworkRewardState = async (
  checkAndUpdateReward: () => Promise<unknown>,
  setHasTodayReward: (value: boolean) => void,
  updateMascotToNormalState: (rewardId: string) => Promise<void>,
) => {
  try {
    const todaysReward = await Promise.all([
      checkAndUpdateReward(),
      Util.fetchTodaysReward(),
    ]).then(([, result]) => result);
    const currentReward = Util.retrieveUserReward();
    const today = new Date().toISOString().split('T')[0];
    const receivedTodayReward =
      currentReward?.timestamp &&
      new Date(currentReward.timestamp).toISOString().split('T')[0] === today &&
      todaysReward?.id === currentReward?.reward_id;
    setHasTodayReward(!receivedTodayReward);
    if (currentReward.reward_id !== IDLE_REWARD_ID) {
      await updateMascotToNormalState(currentReward.reward_id);
    }
  } catch (err) {
    logger.error('Error in initializeHomeworkRewardState:', err);
  }
};
