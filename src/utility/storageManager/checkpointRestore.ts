import logger from '../logger';
import { StorageManagerState } from './state';
import { isValidPersistedCheckpoint } from './checkpointValidation';
import { STORAGE_CHECKPOINT_KEY } from './types';
import type {
  PersistedStorageCleanupCheckpoint,
  StorageCleanupCheckpoint,
} from './types';

export class StorageManagerCheckpointRestore extends StorageManagerState {
  protected static createCleanupCheckpoint(): StorageCleanupCheckpoint {
    return {
      startedAt: Date.now(),
      phase: 'measure-total',
      totalBytes: 0,
      topLevelSizes: new Map(),
      lessonFolders: [],
      evictionQueue: [],
      currentSizeBytes: 0,
      evictionIndex: 0,
      measuredLessonSizes: new Map(),
      deletedLessonCount: 0,
      bytesFreed: 0,
      failedDeleteCount: 0,
    };
  }

  protected static restoreCleanupCheckpoint(): void {
    if (this.checkpointRestored) return;
    this.checkpointRestored = true;

    try {
      const serialized = localStorage.getItem(STORAGE_CHECKPOINT_KEY);
      if (!serialized) return;

      const saved = JSON.parse(serialized) as PersistedStorageCleanupCheckpoint;
      if (!isValidPersistedCheckpoint(saved)) {
        localStorage.removeItem(STORAGE_CHECKPOINT_KEY);
        return;
      }

      this.getRemainingStorageCheckCooldown();
      if (this.lastStorageCheckAt >= saved.startedAt) {
        localStorage.removeItem(STORAGE_CHECKPOINT_KEY);
        return;
      }

      this.cleanupCheckpoint = {
        startedAt: saved.startedAt,
        phase: saved.phase,
        totalBytes: saved.totalBytes,
        topLevelSizes: new Map(saved.topLevelSizes),
        lessonFolders: saved.lessonFolders,
        evictionQueue: saved.evictionQueue,
        currentSizeBytes: saved.currentSizeBytes,
        evictionIndex: saved.evictionIndex,
        measuredLessonSizes: new Map(saved.measuredLessonSizes),
        deletedLessonCount: saved.deletedLessonCount ?? 0,
        bytesFreed: saved.bytesFreed ?? 0,
        failedDeleteCount: saved.failedDeleteCount ?? 0,
      };
      this.directorySizeCheckpoints.clear();
      for (const scan of saved.directoryScans) {
        this.directorySizeCheckpoints.set(scan.rootPath, {
          rootPath: scan.rootPath,
          frames: scan.frames.map((frame) => ({
            ...frame,
            files: null,
          })),
          totalSize: scan.totalSize,
          topLevelSizes: new Map(scan.topLevelSizes),
        });
      }
      this.lessonFolderScanCheckpoint = saved.lessonFolderScan
        ? {
            files: null,
            index: saved.lessonFolderScan.index,
            downloadedIds: new Set(saved.lessonFolderScan.downloadedIds),
            lessonFolders: saved.lessonFolderScan.lessonFolders,
          }
        : null;
      this.downloadChangedLessonIds.clear();
      for (const lessonId of saved.downloadChangedLessonIds) {
        this.downloadChangedLessonIds.add(lessonId);
      }
      this.evictionQueueNeedsRefresh = saved.evictionQueueNeedsRefresh;
      this.downloadChangeGeneration = 0;
      if (this.downloadChangedLessonIds.size > 0) {
        this.lessonFolderScanCheckpoint = null;
      }
      this.lastCheckpointPersistedAt = Date.now();
    } catch (error) {
      logger.warn('[StorageManager] Could not restore cleanup checkpoint', {
        error,
      });
      try {
        localStorage.removeItem(STORAGE_CHECKPOINT_KEY);
      } catch {
        // Ignore storage failures; the cleanup will start a fresh scan.
      }
    }
  }
}
