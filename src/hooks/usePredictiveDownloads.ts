import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  CLASS_JOINED_EVENT,
  COURSE_CHANGED,
  EVENTS,
  LidoActivityEndKey,
  LidoGameCompletedKey,
  LidoGameExitKey,
  LidoGameStartKey,
} from '../common/constants';
import { useAppSelector } from '../redux/hooks';
import { logger } from '../utility/logger';
import { StorageManager } from '../utility/storageManager';

const PREDICTIVE_REFRESH_INTERVAL_MS = 2 * 60 * 1000;
const PREDICTIVE_REFRESH_DEBOUNCE_MS = 1000;
let predictiveServicePromise:
  | Promise<typeof import('../services/offline/PredictiveDownloadService')>
  | undefined;

export const usePredictiveDownloads = (): void => {
  const student = useAppSelector((state) => state.auth.user);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      StorageManager.scheduleStorageLimitCheck();
    }
  }, []);

  useEffect(() => {
    if (!student?.id) {
      logger.info('[***] Waiting for authenticated student');
      return;
    }

    logger.info('[***] Hook active', {
      page: window.location.pathname,
    });

    let refreshTimeout: number | undefined;
    const runRefresh = (): void => {
      predictiveServicePromise ??=
        import('../services/offline/PredictiveDownloadService').catch(
          (error) => {
            predictiveServicePromise = undefined;
            throw error;
          },
        );
      void predictiveServicePromise
        .then(({ PredictiveDownloadService }) =>
          PredictiveDownloadService.refresh(),
        )
        .catch((error) =>
          logger.warn('[Predictive Downloads] refresh failed', error),
        );
    };
    const refresh = (): void => {
      if (refreshTimeout !== undefined) {
        window.clearTimeout(refreshTimeout);
      }
      refreshTimeout = window.setTimeout(() => {
        refreshTimeout = undefined;
        runRefresh();
      }, PREDICTIVE_REFRESH_DEBOUNCE_MS);
    };
    refresh();
    const interval = window.setInterval(
      refresh,
      PREDICTIVE_REFRESH_INTERVAL_MS,
    );
    window.addEventListener(EVENTS.LESSON_END, refresh);
    window.addEventListener(COURSE_CHANGED, refresh);
    window.addEventListener(CLASS_JOINED_EVENT, refresh);
    window.addEventListener(LidoGameStartKey, refresh);
    window.addEventListener(LidoGameCompletedKey, refresh);
    window.addEventListener(LidoGameExitKey, refresh);
    window.addEventListener(LidoActivityEndKey, refresh);
    return () => {
      window.clearInterval(interval);
      if (refreshTimeout !== undefined) {
        window.clearTimeout(refreshTimeout);
      }
      window.removeEventListener(EVENTS.LESSON_END, refresh);
      window.removeEventListener(COURSE_CHANGED, refresh);
      window.removeEventListener(CLASS_JOINED_EVENT, refresh);
      window.removeEventListener(LidoGameStartKey, refresh);
      window.removeEventListener(LidoGameCompletedKey, refresh);
      window.removeEventListener(LidoGameExitKey, refresh);
      window.removeEventListener(LidoActivityEndKey, refresh);
    };
  }, [student]);
};
