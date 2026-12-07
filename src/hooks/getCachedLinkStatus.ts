import { IS_CONECTED } from '../common/constants';
import logger from '../utility/logger';

const getCachedLinkStatus = (studentId?: string): boolean | undefined => {
  if (!studentId) return undefined;

  try {
    const cachedStatus = localStorage.getItem(IS_CONECTED);
    const parsedStatus = cachedStatus ? JSON.parse(cachedStatus) : undefined;
    return typeof parsedStatus?.[studentId] === 'boolean'
      ? parsedStatus[studentId]
      : undefined;
  } catch (error) {
    logger.warn('Failed to read cached student link status', error);
    return undefined;
  }
};

export default getCachedLinkStatus;
