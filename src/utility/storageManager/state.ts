import { Directory } from '@capacitor/filesystem';
import logger from '../logger';
import { LessonBundleTaskQueue } from '../lessonBundleTaskQueue';
import {
  LAST_STORAGE_CHECK_AT_KEY,
  STORAGE_CHECK_INTERVAL_MS,
  StorageCheckPausedError,
} from './types';
import type {
  DirectorySizeCheckpoint,
  LessonFolderScanCheckpoint,
  StorageCleanupCheckpoint,
} from './types';

export class StorageManagerState {
  protected static readonly ROOT_DIRECTORY = Directory.External;
  protected static readonly PROTECTED_FOLDERS = new Set([
    'stickerBookAssetCache',
    'homeworkRemoteAsset',
  ]);
  protected static readonly downloadingLessonRefCounts = new Map<
    string,
    number
  >();
  protected static readonly activeLessonRefCounts = new Map<string, number>();
  protected static storageCheckTimer: number | null = null;
  protected static storageCheckRunning = false;
  protected static storageCheckAborted = false;
  protected static storageCheckDeferred = false;
  protected static lastStorageCheckAt = 0;
  protected static checkpointRestored = false;
  protected static lastCheckpointPersistedAt = 0;
  protected static cleanupCheckpoint: StorageCleanupCheckpoint | null = null;
  protected static readonly directorySizeCheckpoints = new Map<
    string,
    DirectorySizeCheckpoint
  >();
  protected static lessonFolderScanCheckpoint: LessonFolderScanCheckpoint | null =
    null;
  protected static readonly downloadChangedLessonIds = new Set<string>();
  protected static downloadChangeGeneration = 0;
  protected static evictionQueueNeedsRefresh = false;

  /**
   * Keeps a lesson being downloaded, plus its native staging folders, out of
   * storage eviction until the caller releases it.
   */
  public static protectDownloadingLesson(lessonId: string): () => void {
    if (!lessonId) return () => undefined;

    this.downloadingLessonRefCounts.set(
      lessonId,
      (this.downloadingLessonRefCounts.get(lessonId) ?? 0) + 1,
    );

    let released = false;
    return () => {
      if (released) return;
      released = true;

      const count = this.downloadingLessonRefCounts.get(lessonId) ?? 0;
      if (count <= 1) {
        this.downloadingLessonRefCounts.delete(lessonId);
      } else {
        this.downloadingLessonRefCounts.set(lessonId, count - 1);
      }
    };
  }

  public static hasActiveLesson(): boolean {
    return this.activeLessonRefCounts.size > 0;
  }

  protected static getRemainingStorageCheckCooldown(): number {
    try {
      const storedValue = localStorage.getItem(LAST_STORAGE_CHECK_AT_KEY);
      const parsedValue = storedValue ? Number(storedValue) : 0;
      if (Number.isFinite(parsedValue) && parsedValue > 0) {
        const lastCheckAt = Math.min(parsedValue, Date.now());
        this.lastStorageCheckAt = Math.max(
          this.lastStorageCheckAt,
          lastCheckAt,
        );
      }
    } catch {
      // Retain the in-memory timestamp if browser storage is unavailable.
    }

    return Math.max(
      0,
      this.lastStorageCheckAt + STORAGE_CHECK_INTERVAL_MS - Date.now(),
    );
  }

  protected static recordStorageCheckCompletion(completedAt: number): void {
    this.lastStorageCheckAt = completedAt;
    try {
      // Keep the daily limit in effect after the app process restarts.
      localStorage.setItem(LAST_STORAGE_CHECK_AT_KEY, String(completedAt));
    } catch (error) {
      logger.warn(
        '[StorageManager] Could not persist daily storage check time',
        {
          error,
        },
      );
    }
  }

  protected static ensureStorageCheckCanContinue(): void {
    if (this.storageCheckAborted) throw new StorageCheckPausedError();
    if (this.hasActiveLesson()) {
      this.storageCheckAborted = true;
      this.storageCheckDeferred = true;
      throw new StorageCheckPausedError();
    }
    if (LessonBundleTaskQueue.hasPendingDownloads()) {
      this.storageCheckAborted = true;
      throw new StorageCheckPausedError();
    }
  }
}
