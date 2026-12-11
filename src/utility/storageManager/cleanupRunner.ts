import logger from '../logger';
import { StorageManagerEvictionQueue } from './evictionQueue';
import {
  getStoredDownloadedLessonIds,
  deleteLessonFolder,
  removeEvictedLessonMetadata,
} from './downloadMetadata';
import { StorageCheckPausedError } from './types';
import type { StorageCleanupCheckpoint } from './types';

export class StorageManagerCleanupRunner extends StorageManagerEvictionQueue {
  protected static async reconcileDownloadChanges(
    progress: StorageCleanupCheckpoint,
  ): Promise<void> {
    for (const lessonId of this.downloadChangedLessonIds) {
      this.ensureStorageCheckCanContinue();
      const previousSize = progress.topLevelSizes.get(lessonId) ?? 0;
      const currentSize = await this.getDirectorySize(lessonId);
      this.ensureStorageCheckCanContinue();
      const sizeChange = currentSize - previousSize;
      progress.totalBytes += sizeChange;
      progress.currentSizeBytes += sizeChange;
      progress.topLevelSizes.set(lessonId, currentSize);
      progress.measuredLessonSizes.set(lessonId, currentSize);
      this.downloadChangedLessonIds.delete(lessonId);
      this.persistCleanupCheckpoint(true);
    }
  }

  protected static async checkStorageLimit(
    scheduleStorageLimitCheck: () => void,
    onDeferredCheckReady: () => void,
  ): Promise<void> {
    this.restoreCleanupCheckpoint();
    if (this.hasActiveLesson()) {
      this.storageCheckDeferred = true;
      return;
    }
    if (
      !this.cleanupCheckpoint &&
      this.getRemainingStorageCheckCooldown() > 0
    ) {
      scheduleStorageLimitCheck();
      return;
    }

    this.storageCheckRunning = true;
    this.storageCheckAborted = false;
    this.storageCheckDeferred = false;
    let completed = false;
    try {
      this.ensureStorageCheckCanContinue();
      const storageLimitConfig = this.getStorageLimitConfig();
      if (!storageLimitConfig) {
        logger.warn('[StorageManager] Invalid storage config');
        this.resetCleanupCheckpoint();
        return;
      }

      if (!storageLimitConfig.isEnabled) {
        logger.warn('[StorageManager] Storage cleanup disabled');
        this.resetCleanupCheckpoint();
        return;
      }
      const storageLimitMB = storageLimitConfig.size;
      const limitBytes = storageLimitMB * 1024 * 1024;
      const progress = this.cleanupCheckpoint ?? this.createCleanupCheckpoint();
      this.cleanupCheckpoint = progress;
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

      logger.warn(
        `[StorageManager] Lesson folders: count=${progress.lessonFolders.length}, folders=${progress.lessonFolders.join(', ')}`,
      );

      const totalMB = progress.totalBytes / (1024 * 1024);
      logger.warn(
        `[StorageManager] Storage check: currentMB=${totalMB}, storageLimitMB=${storageLimitMB}`,
      );

      if (progress.phase === 'build-eviction-queue') {
        if (progress.totalBytes < limitBytes) {
          logger.warn('[StorageManager] Storage is within limit');
          completed = true;
          return;
        }

        logger.warn(
          `[StorageManager] Storage limit exceeded. currentMB=${totalMB}, limitMB=${storageLimitMB}`,
        );

        progress.evictionQueue = await this.buildEvictionQueue(
          progress.lessonFolders,
        );
        progress.currentSizeBytes = progress.totalBytes;
        progress.phase = 'evict-lessons';
        this.persistCleanupCheckpoint(true);
        this.ensureStorageCheckCanContinue();

        logger.warn(
          `[StorageManager] Eviction queue: ${progress.evictionQueue
            .map(
              (lesson) =>
                `${lesson.lessonId} (${lesson.lastPlayed ? 'played' : 'never played'})`,
            )
            .join(' -> ')}`,
        );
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
            (await this.getDirectorySize(lesson.lessonId));
          progress.measuredLessonSizes.delete(lesson.lessonId);
          this.ensureStorageCheckCanContinue();
          if (this.shouldKeepLesson(lesson)) {
            progress.evictionIndex += 1;
            this.persistCleanupCheckpoint(true);
            continue;
          }

          if (await deleteLessonFolder(lesson.lessonId)) {
            removeEvictedLessonMetadata(lesson.lessonId);
            progress.currentSizeBytes -= lessonSize;
            progress.totalBytes -= lessonSize;
            progress.topLevelSizes.set(lesson.lessonId, 0);

            logger.warn(
              `[StorageManager] Deleted lesson=${lesson.lessonId}, freedBytes=${lessonSize}, remainingBytes=${progress.currentSizeBytes}`,
            );
          }
          progress.evictionIndex += 1;
          this.persistCleanupCheckpoint(true);
          this.ensureStorageCheckCanContinue();
        }
      }

      completed = true;
    } catch (error) {
      if (error instanceof StorageCheckPausedError) return;
      logger.error('[StorageManager] Error during storage limit check', error);
    } finally {
      if (
        completed &&
        !this.storageCheckAborted &&
        !this.storageCheckDeferred
      ) {
        this.recordStorageCheckCompletion(Date.now());
        this.resetCleanupCheckpoint();
      }
      if (!completed) this.persistCleanupCheckpoint(true);
      this.storageCheckRunning = false;
      this.storageCheckAborted = false;
      onDeferredCheckReady();
    }
  }
}
