import { useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  OFFLINE_IMPORT_COMPLETED_EVENT,
  OFFLINE_IMPORT_PROGRESS_EVENT,
  OFFLINE_IMPORT_FAILED_EVENT,
} from '../common/constants';
import './OfflineImportSnackbar.css';

type ImportProgress = { percent: number; stage: string };

type OfflineContentStatusPlugin = {
  getImportStatus: () => Promise<{
    active?: boolean;
    completed?: boolean;
    failed?: boolean;
    message?: string;
    percent?: number;
    stage?: string;
  }>;
};

const OfflineImportSnackbar = () => {
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [completed, setCompleted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onProgress = (event: Event) => {
      const detail = (event as CustomEvent<ImportProgress>).detail;
      setCompleted(false);
      setFailed(false);
      setProgress({
        percent: Math.max(0, Math.min(100, detail?.percent ?? 0)),
        stage: detail?.stage ?? 'Transferring lessons',
      });
    };
    const onFailed = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      setFailed(true);
      setCompleted(false);
      setProgress({
        percent: 0,
        stage: detail?.message ?? 'Lessons import failed. Please try again.',
      });
    };
    const onCompleted = () => {
      setCompleted(true);
      setProgress({ percent: 100, stage: 'Lessons imported successfully.' });
    };
    window.addEventListener(OFFLINE_IMPORT_PROGRESS_EVENT, onProgress);
    window.addEventListener(OFFLINE_IMPORT_COMPLETED_EVENT, onCompleted);
    window.addEventListener(OFFLINE_IMPORT_FAILED_EVENT, onFailed);
    return () => {
      window.removeEventListener(OFFLINE_IMPORT_PROGRESS_EVENT, onProgress);
      window.removeEventListener(OFFLINE_IMPORT_COMPLETED_EVENT, onCompleted);
      window.removeEventListener(OFFLINE_IMPORT_FAILED_EVENT, onFailed);
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const offlineContent =
      registerPlugin<OfflineContentStatusPlugin>('OfflineContent');
    void offlineContent
      .getImportStatus()
      .then((status) => {
        if (status.failed) {
          setFailed(true);
          setCompleted(false);
          setProgress({
            percent: 0,
            stage: status.message ?? 'Lessons import failed. Please try again.',
          });
        } else if (status.completed) {
          setFailed(false);
          setCompleted(true);
          setProgress({
            percent: 100,
            stage: 'Lessons imported successfully.',
          });
        } else if (status.active) {
          setFailed(false);
          setCompleted(false);
          setProgress({
            percent: Math.max(0, Math.min(100, status.percent ?? 0)),
            stage: status.stage ?? 'Starting import',
          });
        }
      })
      .catch(() => {
        // The Snackbar remains hidden when no import status is available.
      });
  }, []);

  if (!progress) return null;

  return (
    <div
      className="offline-import-snackbar"
      data-status={failed ? 'error' : completed ? 'success' : 'progress'}
      role="status"
      aria-live="polite"
    >
      <span className="offline-import-snackbar__title">
        <span>
          {failed
            ? 'Lessons import failed'
            : completed
              ? 'Lessons imported successfully.'
              : 'Transferring lessons'}
        </span>
        {!completed && !failed && <span>{progress.percent}%</span>}
      </span>
      {!completed && (
        <span className="offline-import-snackbar__stage">
          {failed ? progress.stage : `${progress.stage}…`}
        </span>
      )}
      {!failed && (
        <span className="offline-import-snackbar__track" aria-hidden="true">
          <span
            className="offline-import-snackbar__bar"
            style={{ width: `${progress.percent}%` }}
          />
        </span>
      )}
      {(completed || failed) && (
        <button
          type="button"
          id="offline-import-snackbar-close"
          className="offline-import-snackbar-close"
          data-trackable-id="offline-import-snackbar-close"
          onClick={() => setProgress(null)}
        >
          Close
        </button>
      )}
    </div>
  );
};

export default OfflineImportSnackbar;
