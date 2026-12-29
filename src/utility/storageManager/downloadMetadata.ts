import { Directory, Filesystem } from '@capacitor/filesystem';
import {
  DOWNLOADED_LESSON_ID,
  DOWNLOADED_LESSONS_SIZE,
  PREDICTIVE_BUFFER_LESSON_IDS,
} from '../../common/constants';
import logger from '../logger';
import { LessonBundleVersionManifest } from '../lessonBundleVersionManifest';
import { USER_REQUESTED_RETENTION_MS } from './types';
import type { DownloadedLessonMetadata } from './types';

export function getPredictiveBufferLessonIds(): Set<string> {
  try {
    const value = JSON.parse(
      localStorage.getItem(PREDICTIVE_BUFFER_LESSON_IDS) || '[]',
    );
    return new Set(
      Array.isArray(value)
        ? value.filter(
            (lessonId): lessonId is string => typeof lessonId === 'string',
          )
        : [],
    );
  } catch {
    return new Set();
  }
}

export function getStoredDownloadedLessonIds(): Set<string> {
  try {
    const value = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSON_ID) || '[]',
    ) as string[];
    return new Set(
      Array.isArray(value)
        ? value.filter(
            (lessonId): lessonId is string =>
              typeof lessonId === 'string' && lessonId.length > 0,
          )
        : [],
    );
  } catch {
    return new Set();
  }
}

export function getRecentlyRequestedLessonIds(): Set<string> {
  try {
    const metadata = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSONS_SIZE) || '{}',
    ) as Record<string, DownloadedLessonMetadata>;
    const retentionCutoff = Date.now() - USER_REQUESTED_RETENTION_MS;
    return new Set(
      Object.entries(metadata)
        .filter(
          ([, lesson]) =>
            typeof lesson?.userRequestedAt === 'number' &&
            Number.isFinite(lesson.userRequestedAt) &&
            lesson.userRequestedAt > retentionCutoff,
        )
        .map(([lessonId]) => lessonId),
    );
  } catch {
    return new Set();
  }
}

export async function deleteLessonFolder(lessonId: string): Promise<boolean> {
  try {
    await Filesystem.rmdir({
      path: lessonId,
      directory: Directory.External,
      recursive: true,
    });

    return true;
  } catch (error) {
    logger.warn(
      `[StorageManager] Failed to delete lesson folder lessonId =${lessonId} error=${error}`,
    );
    return false;
  }
}

export async function removeEvictedLessonMetadata(
  lessonId: string,
): Promise<void> {
  await LessonBundleVersionManifest.removeVersion(lessonId);
  try {
    const downloadedIds = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSON_ID) || '[]',
    );
    if (Array.isArray(downloadedIds)) {
      localStorage.setItem(
        DOWNLOADED_LESSON_ID,
        JSON.stringify(downloadedIds.filter((id) => id !== lessonId)),
      );
    }

    const sizes = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSONS_SIZE) || '{}',
    );
    if (sizes && typeof sizes === 'object' && !Array.isArray(sizes)) {
      delete sizes[lessonId];
      localStorage.setItem(DOWNLOADED_LESSONS_SIZE, JSON.stringify(sizes));
    }
  } catch (error) {
    logger.warn('[StorageManager] Failed to clear evicted lesson metadata', {
      lessonId,
      error,
    });
  }
}
