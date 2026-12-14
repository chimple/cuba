import type { MutableRefObject } from 'react';
import { HOMEWORK_PATHWAY } from '../../common/constants';
import type { HomeworkPath } from './homeworkPathwayHelpers';

type ResolveEmptyHomeworkPathParams = {
  activeSubjectRef: MutableRefObject<string | null>;
  currentPendingAssignmentIds: string[];
  effectiveSubjectId?: string;
  hasPendingHomeworkStickerFlow: () => boolean;
  hasPendingRewardTransition: boolean;
  isCurrentRequest: () => boolean;
  loadAllSubjects: () => Promise<void>;
  pathData: HomeworkPath;
  setBoxDetails: (value: null) => void;
  setCurrentIndex: (value: number) => void;
  setIsHomeworkComplete: (value: boolean) => void;
  setLoading: (value: boolean) => void;
  setSelectedSubject: (value: string | null) => void;
};

export const resolveEmptyHomeworkPath = async ({
  activeSubjectRef,
  currentPendingAssignmentIds,
  effectiveSubjectId,
  hasPendingHomeworkStickerFlow,
  hasPendingRewardTransition,
  isCurrentRequest,
  loadAllSubjects,
  pathData,
  setBoxDetails,
  setCurrentIndex,
  setIsHomeworkComplete,
  setLoading,
  setSelectedSubject,
}: ResolveEmptyHomeworkPathParams): Promise<boolean> => {
  if (pathData.lessons.length > 0) return false;
  const hasPendingStickerFlow = hasPendingHomeworkStickerFlow();
  if (
    pathData.lessons.length === 0 &&
    currentPendingAssignmentIds.length === 0 &&
    !hasPendingRewardTransition &&
    !hasPendingStickerFlow
  ) {
    if (isCurrentRequest()) localStorage.removeItem(HOMEWORK_PATHWAY);
    setCurrentIndex(0);
    setBoxDetails(null);
    setIsHomeworkComplete(true);
    return true;
  }

  if (
    pathData.lessons.length === 0 &&
    currentPendingAssignmentIds.length > 0 &&
    !hasPendingRewardTransition &&
    !hasPendingStickerFlow
  ) {
    if (effectiveSubjectId) {
      if (!isCurrentRequest()) return true;
      setSelectedSubject(null);
      activeSubjectRef.current = null;
      localStorage.removeItem(HOMEWORK_PATHWAY);
      await loadAllSubjects();
      return true;
    }

    if (isCurrentRequest()) localStorage.removeItem(HOMEWORK_PATHWAY);
    setCurrentIndex(0);
    setBoxDetails(null);
    setIsHomeworkComplete(true);
    setLoading(false);
    return true;
  }

  return false;
};
