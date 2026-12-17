import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { useGrowthBook } from '@growthbook/growthbook-react';
import { Util } from '../utility/util';
import logger from '../utility/logger';

export const homeworkPathwayModeByStudent = new Map<string, boolean>();

export const refreshAssignmentPathwayMode = (
  growthbook: ReturnType<typeof useGrowthBook>,
  gbUpdated: boolean,
  setGbUpdated: (value: boolean) => void,
  lastEvaluatedStudentId: MutableRefObject<string | null>,
  setIsHomeworkPathwayOnLocal: Dispatch<SetStateAction<boolean>>,
  setIsHomeworkModeResolved: Dispatch<SetStateAction<boolean>>,
) => {
  try {
    const student = Util.getCurrentStudent();
    const studentId = student?.id ?? null;
    if (!studentId) {
      lastEvaluatedStudentId.current = null;
      setIsHomeworkPathwayOnLocal(false);
      setIsHomeworkModeResolved(true);
      if (gbUpdated && typeof setGbUpdated === 'function') setGbUpdated(false);
      return;
    }
    if (lastEvaluatedStudentId.current === studentId && !gbUpdated) {
      setIsHomeworkModeResolved(true);
      return;
    }
    const existingAttributes = growthbook.getAttributes?.() ?? {};
    growthbook.setAttributes({
      ...existingAttributes,
      student_id: studentId,
      age: student?.age ?? null,
      grade_id: student?.grade_id ?? null,
    });
    const val = (growthbook.getFeatureValue?.(
      'homework-learning-pathway',
      true,
    ) ?? true) as boolean;
    setIsHomeworkPathwayOnLocal(Boolean(val));
    homeworkPathwayModeByStudent.set(studentId, Boolean(val));
    setIsHomeworkModeResolved(true);
    lastEvaluatedStudentId.current = studentId;
    if (gbUpdated && typeof setGbUpdated === 'function') setGbUpdated(false);
  } catch (error) {
    logger.warn('GrowthBook evaluation error:', error);
    setIsHomeworkModeResolved(true);
  }
};
