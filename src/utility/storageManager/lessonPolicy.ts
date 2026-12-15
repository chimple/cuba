import { REMOTE_CONFIG_KEYS } from '../../services/RemoteConfig';
import { getCachedGrowthBookFeatureValue } from '../../growthbook/Growthbook';
import { StorageManagerLessonFolderScanner } from './lessonFolderScanner';
import {
  getPredictiveBufferLessonIds,
  getRecentlyRequestedLessonIds,
} from './downloadMetadata';
import type { LessonEvictionCandidate, StorageLimitConfig } from './types';

export class StorageManagerLessonPolicy extends StorageManagerLessonFolderScanner {
  protected static getStorageLimitConfig(): StorageLimitConfig | null {
    const config = getCachedGrowthBookFeatureValue<StorageLimitConfig | null>(
      REMOTE_CONFIG_KEYS.MAX_ASSET_STORAGE_MB_NEW,
      null,
    );

    if (
      !config ||
      typeof config.size !== 'number' ||
      !Number.isFinite(config.size)
    ) {
      return null;
    }

    return config;
  }

  protected static isProtectedFolder(folderName: string): boolean {
    if (this.PROTECTED_FOLDERS.has(folderName)) return true;

    const protectedLessonIds = new Set([
      ...this.downloadingLessonRefCounts.keys(),
      ...this.activeLessonRefCounts.keys(),
    ]);
    for (const lessonId of protectedLessonIds) {
      if (
        folderName === lessonId ||
        folderName === `${lessonId}_temp` ||
        folderName === `${lessonId}_old`
      ) {
        return true;
      }
    }

    return false;
  }

  protected static shouldKeepLesson(lesson: LessonEvictionCandidate): boolean {
    if (this.isProtectedFolder(lesson.lessonId)) return true;
    if (getRecentlyRequestedLessonIds().has(lesson.lessonId)) return true;
    return (
      !lesson.lastPlayed && getPredictiveBufferLessonIds().has(lesson.lessonId)
    );
  }
}
