import { LessonBundleTaskQueue } from './lessonBundleTaskQueue';
import { StorageManagerCleanupRunner } from './storageManager/cleanupRunner';
import { STORAGE_CHECK_DELAY_MS } from './storageManager/types';

export class StorageManager extends StorageManagerCleanupRunner {
  public static scheduleStorageLimitCheck(): void {
    this.restoreCleanupCheckpoint();
    if (this.storageCheckTimer !== null) {
      window.clearTimeout(this.storageCheckTimer);
    }
    const delay = Math.max(
      STORAGE_CHECK_DELAY_MS,
      this.getRemainingStorageCheckCooldown(),
    );
    this.storageCheckTimer = window.setTimeout(() => {
      this.storageCheckTimer = null;
      LessonBundleTaskQueue.enqueueCleanup(() =>
        this.checkStorageLimit(
          () => this.scheduleStorageLimitCheck(),
          () => this.scheduleDeferredCheckIfReady(),
        ),
      );
    }, delay);
  }

  public static cancelScheduledStorageLimitCheck(
    changedLessonIds: string[] = [],
  ): void {
    if (this.storageCheckTimer !== null) {
      window.clearTimeout(this.storageCheckTimer);
      this.storageCheckTimer = null;
    }
    LessonBundleTaskQueue.cancelCleanup();
    if (this.storageCheckRunning) this.storageCheckAborted = true;
    for (const lessonId of changedLessonIds) {
      if (lessonId) {
        this.downloadChangedLessonIds.add(lessonId);
      }
    }
    if (changedLessonIds.length > 0) {
      this.downloadChangeGeneration += 1;
      this.lessonFolderScanCheckpoint = null;
      for (const rootPath of this.directorySizeCheckpoints.keys()) {
        if (
          changedLessonIds.some(
            (lessonId) =>
              rootPath === lessonId || rootPath.startsWith(`${lessonId}/`),
          )
        ) {
          this.directorySizeCheckpoints.delete(rootPath);
        }
      }
    }
    this.persistCleanupCheckpoint();
  }

  /** Keep a lesson's files available until its player has been closed. */
  public static protectActiveLesson(lessonId: string): () => void {
    if (!lessonId) return () => undefined;

    this.activeLessonRefCounts.set(
      lessonId,
      (this.activeLessonRefCounts.get(lessonId) ?? 0) + 1,
    );
    if (this.storageCheckRunning) {
      this.storageCheckAborted = true;
      this.storageCheckDeferred = true;
      if (
        this.cleanupCheckpoint?.phase === 'build-eviction-queue' ||
        this.cleanupCheckpoint?.phase === 'evict-lessons'
      ) {
        this.evictionQueueNeedsRefresh = true;
      }
      this.persistCleanupCheckpoint();
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;

      const count = this.activeLessonRefCounts.get(lessonId) ?? 0;
      if (count <= 1) {
        this.activeLessonRefCounts.delete(lessonId);
      } else {
        this.activeLessonRefCounts.set(lessonId, count - 1);
      }
      this.scheduleDeferredCheckIfReady();
    };
  }

  private static scheduleDeferredCheckIfReady(): void {
    if (
      !this.storageCheckDeferred ||
      this.storageCheckRunning ||
      this.hasActiveLesson()
    ) {
      return;
    }

    this.storageCheckDeferred = false;
    this.scheduleStorageLimitCheck();
  }
}
