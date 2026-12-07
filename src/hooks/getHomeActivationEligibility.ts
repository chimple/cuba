import type { ApiHandler } from '../services/api/ApiHandler';
import { STUDENT_RESULT } from '../common/constants';
import logger from '../utility/logger';

export const getHomeActivationEligibility = async (
  studentId: string,
  api: Pick<ApiHandler, 'hasStudentResult'>,
) => {
  const hasStudentResult =
    typeof api.hasStudentResult === 'function'
      ? await api.hasStudentResult(studentId)
      : true;

  let playedNow = false;
  try {
    const studentResultStr = sessionStorage.getItem(STUDENT_RESULT);
    if (studentResultStr) {
      const studentResultObj = JSON.parse(studentResultStr);
      if (studentResultObj && studentResultObj[studentId] === true) {
        playedNow = true;
      }
    }
  } catch (e) {
    logger.error('Failed to parse studentResult from sessionStorage', e);
  }

  return !hasStudentResult && !playedNow;
};
