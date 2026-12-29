import logger from '../logger';
import { LessonBundleTaskQueue } from '../lessonBundleTaskQueue';
import { StorageManagerDownloadReconciler } from './downloadReconciler';
import {
  getStoredDownloadedLessonIds,
  deleteLessonFolder,
  removeEvictedLessonMetadata,
} from './downloadMetadata';
import {
  logStorageCleanupEvent,
  type StorageCleanupReason,
} from './cleanupDiagnostics';
import { StorageCheckPausedError } from './types';

export class StorageManagerCleanupRunner extends StorageManagerDownloadReconciler {
  protected static async checkStorageLimit(
    scheduleStorageLimitCheck: () => void,
    onDeferredCheckReady: () => void,
  ): Promise<void> {
    this.restoreCleanupCheckpoint();
    if (this.hasActiveLesson()) {
      this.storageCheckDeferred = true;
      logStorageCleanupEvent('deferred', this.cleanupCheckpoint, {
        reason: 'active_lesson',
      });
      return;
    }
    if (
      !this.cleanupCheckpoint &&
      this.getRemainingStorageCheckCooldown() > 0
    ) {
      logStorageCleanupEvent('deferred', this.cleanupCheckpoint, {
        reason: 'daily_cooldown',
      });
      scheduleStorageLimitCheck();
      return;
    }

    const isResume = this.cleanupCheckpoint !== null;
    let progress = this.cleanupCheckpoint;
    let skipReason: StorageCleanupReason | null = null;
    let failed = false;
    let limitBytes = 0;
    this.storageCheckRunning = true;
    this.storageCheckAborted = false;
    this.storageCheckDeferred = false;
    let completed = false;
    try {
      this.ensureStorageCheckCanContinue();
      const storageLimitConfig = this.getStorageLimitConfig();
      if (!storageLimitConfig) {
        logger.warn('[StorageManager] Invalid storage config');
        skipReason = 'invalid_remote_config';
        logStorageCleanupEvent('skipped', progress, { reason: skipReason });
        this.resetCleanupCheckpoint();
        return;
      }

      if (!storageLimitConfig.isEnabled) {
        logger.warn('[StorageManager] Storage cleanup disabled');
        skipReason = 'disabled_by_remote_config';
        logStorageCleanupEvent('skipped', progress, { reason: skipReason });
        this.resetCleanupCheckpoint();
        return;
      }
      const storageLimitMB = storageLimitConfig.size;
      limitBytes = storageLimitMB * 1024 * 1024;
      progress = progress ?? this.createCleanupCheckpoint();
      this.cleanupCheckpoint = progress;
      logStorageCleanupEvent(isResume ? 'resumed' : 'started', progress);
      this.persistCleanupCheckpoint(true);

      if (progress.phase !== 'measure-total') {
        await this.reconcileDownloadChanges(progress);
      }

      if (progress.phase === 'measure-total') {
        progress.totalBytes = await this.getDirectorySize('');
        progress.currentSizeBytes = progress.totalBytes;
        progress.phase = 'find-lessons';
        this.persistCleanupCheckpoint(true);
        await this.reconcileDownloadChanges(progress);
        this.ensureStorageCheckCanContinue();
      }

      if (progress.phase === 'find-lessons') {
        progress.lessonFolders = await this.getLessonFolders();
        progress.phase = 'build-eviction-queue';
        this.persistCleanupCheckpoint(true);
        this.ensureStorageCheckCanContinue();
      }

      if (progress.phase === 'build-eviction-queue') {
        if (progress.totalBytes < limitBytes) {
          completed = true;
          return;
        }

        progress.evictionQueue = await this.buildEvictionQueue(
          progress.lessonFolders,
        );
        progress.currentSizeBytes = progress.totalBytes;
        progress.phase = 'evict-lessons';
        this.persistCleanupCheckpoint(true);
        this.ensureStorageCheckCanContinue();
      }

      if (progress.phase === 'evict-lessons') {
        await this.reconcileDownloadChanges(progress);
        if (this.evictionQueueNeedsRefresh) {
          const downloadedIds = getStoredDownloadedLessonIds();
          progress.evictionQueue = await this.buildEvictionQueue(
            progress.lessonFolders.filter((lessonId) =>
              downloadedIds.has(lessonId),
            ),
          );
          progress.evictionIndex = 0;
          if (!this.storageCheckAborted && !this.hasActiveLesson()) {
            this.evictionQueueNeedsRefresh = false;
          }
          this.persistCleanupCheckpoint(true);
          this.ensureStorageCheckCanContinue();
        }
        while (progress.evictionIndex < progress.evictionQueue.length) {
          this.ensureStorageCheckCanContinue();
          if (progress.currentSizeBytes < limitBytes) break;

          const lesson = progress.evictionQueue[progress.evictionIndex];
          if (this.shouldKeepLesson(lesson)) {
            if (this.PROTECTED_FOLDERS.has(lesson.lessonId)) {
              logger.warn(
                `[StorageManager] Skipping protected folder=${lesson.lessonId}`,
              );
            }
            progress.evictionIndex += 1;
            this.persistCleanupCheckpoint(true);
            continue;
          }

          const lessonSize =
            progress.measuredLessonSizes.get(lesson.lessonId) ??
            progress.topLevelSizes.get(lesson.lessonId) ??
            0;
          progress.measuredLessonSizes.delete(lesson.lessonId);
          this.ensureStorageCheckCanContinue();
          if (this.shouldKeepLesson(lesson)) {
            progress.evictionIndex += 1;
            this.persistCleanupCheckpoint(true);
            continue;
          }

          if (await deleteLessonFolder(lesson.lessonId)) {
            await removeEvictedLessonMetadata(lesson.lessonId);
            progress.deletedLessonCount += 1;
            progress.bytesFreed += lessonSize;
            progress.currentSizeBytes -= lessonSize;
            progress.totalBytes -= lessonSize;
            progress.topLevelSizes.set(lesson.lessonId, 0);
          } else {
            progress.failedDeleteCount += 1;
          }
          progress.evictionIndex += 1;
          this.persistCleanupCheckpoint(true);
          this.ensureStorageCheckCanContinue();
        }
      }

      completed = true;
    } catch (error) {
      if (error instanceof StorageCheckPausedError) return;
      failed = true;
      logger.error('[StorageManager] Error during storage limit check', error);
    } finally {
      const cleanupFinished =
        completed && !this.storageCheckAborted && !this.storageCheckDeferred;
      const pauseReason: StorageCleanupReason = this.hasActiveLesson()
        ? 'active_lesson'
        : LessonBundleTaskQueue.hasPendingDownloads()
          ? 'higher_priority_download'
          : 'interrupted';

      if (cleanupFinished) {
        this.recordStorageCheckCompletion(Date.now());
        this.resetCleanupCheckpoint();
      }
      if (!cleanupFinished) this.persistCleanupCheckpoint(true);
      this.storageCheckRunning = false;
      this.storageCheckAborted = false;
      if (cleanupFinished) {
        const completionReason =
          progress?.deletedLessonCount === 0
            ? progress.failedDeleteCount > 0
              ? 'delete_failed'
              : progress.currentSizeBytes < limitBytes
                ? 'storage_within_limit'
                : 'no_eligible_lessons'
            : undefined;
        logStorageCleanupEvent('completed', progress, {
          ...(completionReason ? { reason: completionReason } : {}),
          storageBytes: progress?.currentSizeBytes ?? 0,
          limitBytes,
        });
      } else if (failed) {
        logStorageCleanupEvent('failed', progress);
      } else if (!skipReason) {
        logStorageCleanupEvent('paused', progress, { reason: pauseReason });
      }
      onDeferredCheckReady();
    }
  }
}
