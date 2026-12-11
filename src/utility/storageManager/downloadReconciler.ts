import { StorageManagerEvictionQueue } from './evictionQueue';
import type { StorageCleanupCheckpoint } from './types';

export class StorageManagerDownloadReconciler extends StorageManagerEvictionQueue {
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
}
