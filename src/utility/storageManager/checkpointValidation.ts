import { STORAGE_CHECKPOINT_VERSION } from './types';
import type {
  LessonEvictionCandidate,
  PersistedStorageCleanupCheckpoint,
  StorageCleanupPhase,
} from './types';

export function isValidPersistedCheckpoint(
  saved: PersistedStorageCleanupCheckpoint,
): boolean {
  const validSizes = (entries: Array<[string, number]>): boolean =>
    Array.isArray(entries) &&
    entries.every(
      (entry) =>
        Array.isArray(entry) &&
        entry.length === 2 &&
        typeof entry[0] === 'string' &&
        typeof entry[1] === 'number' &&
        Number.isFinite(entry[1]),
    );
  const validStringList = (entries: string[]): boolean =>
    Array.isArray(entries) &&
    entries.every((entry) => typeof entry === 'string');
  const validCandidateList = (entries: LessonEvictionCandidate[]): boolean =>
    Array.isArray(entries) &&
    entries.every(
      (entry) =>
        Boolean(entry) &&
        typeof entry.lessonId === 'string' &&
        (entry.lastPlayed === null || typeof entry.lastPlayed === 'string'),
    );
  const validPhase = (phase: StorageCleanupPhase): boolean =>
    phase === 'measure-total' ||
    phase === 'find-lessons' ||
    phase === 'build-eviction-queue' ||
    phase === 'evict-lessons';

  if (
    !saved ||
    typeof saved !== 'object' ||
    saved.version !== STORAGE_CHECKPOINT_VERSION ||
    !Number.isFinite(saved.startedAt) ||
    !validPhase(saved.phase) ||
    !Number.isFinite(saved.totalBytes) ||
    !Number.isFinite(saved.currentSizeBytes) ||
    !Number.isInteger(saved.evictionIndex) ||
    saved.evictionIndex < 0 ||
    !validSizes(saved.topLevelSizes) ||
    !validSizes(saved.measuredLessonSizes) ||
    !validStringList(saved.lessonFolders) ||
    !validCandidateList(saved.evictionQueue) ||
    !validStringList(saved.downloadChangedLessonIds) ||
    typeof saved.evictionQueueNeedsRefresh !== 'boolean' ||
    (saved.deletedLessonCount !== undefined &&
      (!Number.isInteger(saved.deletedLessonCount) ||
        saved.deletedLessonCount < 0)) ||
    (saved.bytesFreed !== undefined &&
      (!Number.isFinite(saved.bytesFreed) || saved.bytesFreed < 0)) ||
    (saved.failedDeleteCount !== undefined &&
      (!Number.isInteger(saved.failedDeleteCount) ||
        saved.failedDeleteCount < 0)) ||
    !Array.isArray(saved.directoryScans)
  ) {
    return false;
  }

  const validDirectoryScans = saved.directoryScans.every(
    (scan) =>
      Boolean(scan) &&
      typeof scan.rootPath === 'string' &&
      Number.isFinite(scan.totalSize) &&
      validSizes(scan.topLevelSizes) &&
      Array.isArray(scan.frames) &&
      scan.frames.every(
        (frame) =>
          Boolean(frame) &&
          typeof frame.path === 'string' &&
          Number.isInteger(frame.nextIndex) &&
          frame.nextIndex >= 0 &&
          (frame.topLevelName === null ||
            typeof frame.topLevelName === 'string'),
      ),
  );
  const scan = saved.lessonFolderScan;
  const validLessonScan =
    scan === null ||
    (Boolean(scan) &&
      Number.isInteger(scan.index) &&
      scan.index >= 0 &&
      validStringList(scan.downloadedIds) &&
      validStringList(scan.lessonFolders));

  return validDirectoryScans && validLessonScan;
}
