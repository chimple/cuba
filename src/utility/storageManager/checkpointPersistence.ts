import logger from '../logger';
import { StorageManagerCheckpointRestore } from './checkpointRestore';
import {
  STORAGE_CHECKPOINT_KEY,
  STORAGE_CHECKPOINT_VERSION,
  STORAGE_CHECKPOINT_WRITE_INTERVAL_MS,
} from './types';
import type { PersistedStorageCleanupCheckpoint } from './types';

export class StorageManagerCheckpointPersistence extends StorageManagerCheckpointRestore {
  protected static persistCleanupCheckpoint(force = false): void {
    const progress = this.cleanupCheckpoint;
    if (!progress) return;

    const now = Date.now();
    if (
      !force &&
      now - this.lastCheckpointPersistedAt <
        STORAGE_CHECKPOINT_WRITE_INTERVAL_MS
    ) {
      return;
    }

    const saved: PersistedStorageCleanupCheckpoint = {
      version: STORAGE_CHECKPOINT_VERSION,
      startedAt: progress.startedAt,
      phase: progress.phase,
      totalBytes: progress.totalBytes,
      topLevelSizes: [...progress.topLevelSizes.entries()],
      lessonFolders: progress.lessonFolders,
      evictionQueue: progress.evictionQueue,
      currentSizeBytes: progress.currentSizeBytes,
      evictionIndex: progress.evictionIndex,
      measuredLessonSizes: [...progress.measuredLessonSizes.entries()],
      deletedLessonCount: progress.deletedLessonCount,
      bytesFreed: progress.bytesFreed,
      failedDeleteCount: progress.failedDeleteCount,
      directoryScans: [...this.directorySizeCheckpoints.values()].map(
        (checkpoint) => ({
          rootPath: checkpoint.rootPath,
          frames: checkpoint.frames.map(
            ({ path, nextIndex, topLevelName }) => ({
              path,
              nextIndex,
              topLevelName,
            }),
          ),
          totalSize: checkpoint.totalSize,
          topLevelSizes: [...checkpoint.topLevelSizes.entries()],
        }),
      ),
      lessonFolderScan: this.lessonFolderScanCheckpoint
        ? {
            index: this.lessonFolderScanCheckpoint.index,
            downloadedIds: [...this.lessonFolderScanCheckpoint.downloadedIds],
            lessonFolders: this.lessonFolderScanCheckpoint.lessonFolders,
          }
        : null,
      downloadChangedLessonIds: [...this.downloadChangedLessonIds],
      evictionQueueNeedsRefresh: this.evictionQueueNeedsRefresh,
    };

    try {
      localStorage.setItem(STORAGE_CHECKPOINT_KEY, JSON.stringify(saved));
      this.lastCheckpointPersistedAt = now;
    } catch (error) {
      logger.warn('[StorageManager] Could not persist cleanup checkpoint', {
        error,
      });
    }
  }

  protected static resetCleanupCheckpoint(): void {
    this.cleanupCheckpoint = null;
    this.directorySizeCheckpoints.clear();
    this.lessonFolderScanCheckpoint = null;
    this.downloadChangedLessonIds.clear();
    this.downloadChangeGeneration = 0;
    this.evictionQueueNeedsRefresh = false;
    try {
      localStorage.removeItem(STORAGE_CHECKPOINT_KEY);
    } catch (error) {
      logger.warn('[StorageManager] Could not clear cleanup checkpoint', {
        error,
      });
    }
  }
}
