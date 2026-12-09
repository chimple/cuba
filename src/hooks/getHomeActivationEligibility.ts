import type { ApiHandler } from '../services/api/ApiHandler';
import { STUDENT_RESULT } from '../common/constants';
import logger from '../utility/logger';
import { hasCompletedActivationLesson } from '../utility/activationLessonProgress';

const eligibilityStorageKey = (studentId: string) =>
  `home_activation_eligibility:${studentId}`;

const hasPlayedLessonThisSession = (studentId: string) => {
  try {
    const studentResultStr = sessionStorage.getItem(STUDENT_RESULT);
    if (!studentResultStr) return false;
    const studentResultObj = JSON.parse(studentResultStr);
    return studentResultObj?.[studentId] === true;
  } catch (error) {
    logger.error('Failed to parse studentResult from sessionStorage', error);
    return false;
  }
};

export const getCachedHomeActivationEligibility = (
  studentId: string,
): boolean | undefined => {
  if (hasCompletedActivationLesson(studentId)) return false;
  if (hasPlayedLessonThisSession(studentId)) return false;

  try {
    const cachedEligibility = sessionStorage.getItem(
      eligibilityStorageKey(studentId),
    );
    return cachedEligibility === 'true'
      ? true
      : cachedEligibility === 'false'
        ? false
        : undefined;
  } catch (error) {
    logger.warn('Failed to read cached activation eligibility', error);
    return undefined;
  }
};

export const getHomeActivationEligibility = async (
  studentId: string,
  api: Pick<ApiHandler, 'hasStudentResult'>,
) => {
  // Bypass the database check after activation completion.
  if (hasCompletedActivationLesson(studentId)) return false;

  const hasStudentResult =
    typeof api.hasStudentResult === 'function'
      ? await api.hasStudentResult(studentId)
      : true;

  const playedNow = hasPlayedLessonThisSession(studentId);

  const isEligible = !hasStudentResult && !playedNow;
  try {
    sessionStorage.setItem(
      eligibilityStorageKey(studentId),
      String(isEligible),
    );
  } catch (error) {
    logger.warn('Failed to cache activation eligibility', error);
  }
  return isEligible;
};
