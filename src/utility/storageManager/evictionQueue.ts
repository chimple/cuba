import logger from '../logger';
import { SqliteApi } from '../../services/api/SqliteApi';
import { StorageManagerLessonPolicy } from './lessonPolicy';
import type { LessonEvictionCandidate } from './types';
import {
  getPredictiveBufferLessonIds,
  getRecentlyRequestedLessonIds,
} from './downloadMetadata';

export class StorageManagerEvictionQueue extends StorageManagerLessonPolicy {
  protected static async buildEvictionQueue(
    lessonFolderIds: string[],
  ): Promise<LessonEvictionCandidate[]> {
    const lessonFolders = lessonFolderIds.filter(
      (folder) => !this.PROTECTED_FOLDERS.has(folder),
    );

    const api = await SqliteApi.getInstance();
    this.ensureStorageCheckCanContinue();
    const playedLessons = await api.getLessonLastPlayed(lessonFolders);
    this.ensureStorageCheckCanContinue();

    logger.warn(
      `[StorageManager] Played lessons from DB: ${JSON.stringify(playedLessons)}`,
    );
    const playedMap = new Map(
      playedLessons.map((lesson) => [lesson.lesson_id, lesson.last_played]),
    );
    const predictiveBufferLessonIds = getPredictiveBufferLessonIds();
    const recentlyRequestedLessonIds = getRecentlyRequestedLessonIds();

    const neverPlayed: LessonEvictionCandidate[] = [];

    const played: LessonEvictionCandidate[] = [];

    for (const lessonId of lessonFolders) {
      const lastPlayed = playedMap.get(lessonId);

      // Keep the current offline window until a lesson is played or replaced.
      if (predictiveBufferLessonIds.has(lessonId) && !lastPlayed) continue;
      if (recentlyRequestedLessonIds.has(lessonId)) continue;

      if (!lastPlayed) {
        neverPlayed.push({
          lessonId,
          lastPlayed: null,
        });
      } else {
        played.push({
          lessonId,
          lastPlayed,
        });
      }
    }

    logger.warn(
      `[StorageManager] Never played: ${neverPlayed.map((l) => l.lessonId).join(', ')}`,
    );

    logger.warn(
      `[StorageManager] Played: ${played
        .map((l) => `${l.lessonId} (${l.lastPlayed})`)
        .join(', ')}`,
    );

    played.sort(
      (a, b) =>
        new Date(a.lastPlayed!).getTime() - new Date(b.lastPlayed!).getTime(),
    );

    return [...neverPlayed, ...played];
  }
}
