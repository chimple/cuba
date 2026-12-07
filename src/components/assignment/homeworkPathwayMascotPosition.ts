type HomeworkMascotPositionParams = {
  lessons: unknown[];
  startIndex: number;
  currentIndex: number;
  completedRewardIndex: number | null;
  newRewardId: string | number | null;
  isRewardFeatureOn: boolean;
  startIndexOffset: number;
  slotXValues: number[];
  mascotXOffset: number;
};

export const getHomeworkMascotX = ({
  lessons,
  startIndex,
  currentIndex,
  completedRewardIndex,
  newRewardId,
  isRewardFeatureOn,
  startIndexOffset,
  slotXValues,
  mascotXOffset,
}: HomeworkMascotPositionParams) => {
  const currentLessonIdx = lessons.findIndex(
    (_lesson, idx) => startIndex + idx === currentIndex,
  );
  const anchoredCurrentLessonIdx =
    currentLessonIdx >= 0
      ? currentLessonIdx
      : Math.min(Math.max(currentIndex, 0), Math.max(lessons.length - 1, 0));
  const lastCompletedLessonIdx =
    typeof completedRewardIndex === 'number'
      ? completedRewardIndex
      : anchoredCurrentLessonIdx - 1;
  const lessonIndex =
    lastCompletedLessonIdx < 0 || newRewardId == null || !isRewardFeatureOn
      ? anchoredCurrentLessonIdx
      : lastCompletedLessonIdx;
  const pathIndex = startIndexOffset + lessonIndex;
  const safePathIndex = Math.min(
    Math.max(pathIndex, 0),
    slotXValues.length - 1,
  );
  return slotXValues[safePathIndex] + mascotXOffset;
};
