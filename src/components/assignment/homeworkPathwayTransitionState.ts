import {
  clearPendingFinalHomeworkStickerFlow,
  setPendingFinalHomeworkStickerFlow,
} from '../../utility/homeworkStickerFlow';

export const syncPendingFinalHomeworkFlow = (
  studentId: string,
  shouldKeep: boolean,
) => {
  if (shouldKeep) {
    setPendingFinalHomeworkStickerFlow(studentId);
  } else {
    clearPendingFinalHomeworkStickerFlow();
  }
};

export const hasPendingHomeworkRewardTransition = () => {
  const completedIndexRaw = sessionStorage.getItem(
    'homework_reward_completed_index',
  );
  if (completedIndexRaw === null || !/^-?\d+$/.test(completedIndexRaw)) {
    return false;
  }
  const rawTransition = sessionStorage.getItem(
    'pending_homework_reward_transition',
  );
  if (!rawTransition) return false;
  try {
    const transition = JSON.parse(rawTransition) as {
      completedIndex?: number;
      pathSnapshot?: string;
    };
    return (
      typeof transition.completedIndex === 'number' &&
      Number.isFinite(transition.completedIndex) &&
      typeof transition.pathSnapshot === 'string' &&
      Number(completedIndexRaw) === transition.completedIndex
    );
  } catch {
    return false;
  }
};
