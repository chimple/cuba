import type { FileInfo } from '@capacitor/filesystem';

export interface LessonEvictionCandidate {
  lessonId: string;
  lastPlayed: string | null;
}

export type StorageCleanupPhase =
  | 'measure-total'
  | 'find-lessons'
  | 'build-eviction-queue'
  | 'evict-lessons';

export type DirectoryScanEntry = Pick<FileInfo, 'name' | 'type' | 'size'>;

export interface DirectoryScanFrame {
  path: string;
  files: DirectoryScanEntry[] | null;
  nextIndex: number;
  topLevelName: string | null;
}

export interface DirectorySizeCheckpoint {
  rootPath: string;
  frames: DirectoryScanFrame[];
  totalSize: number;
  topLevelSizes: Map<string, number>;
}

export interface StorageCleanupCheckpoint {
  startedAt: number;
  phase: StorageCleanupPhase;
  totalBytes: number;
  topLevelSizes: Map<string, number>;
  lessonFolders: string[];
  evictionQueue: LessonEvictionCandidate[];
  currentSizeBytes: number;
  evictionIndex: number;
  measuredLessonSizes: Map<string, number>;
  deletedLessonCount: number;
  bytesFreed: number;
  failedDeleteCount: number;
}

export interface LessonFolderScanCheckpoint {
  files: DirectoryScanEntry[] | null;
  index: number;
  downloadedIds: Set<string>;
  lessonFolders: string[];
}

export interface PersistedDirectoryScanFrame {
  path: string;
  nextIndex: number;
  topLevelName: string | null;
}

export interface PersistedDirectorySizeCheckpoint {
  rootPath: string;
  frames: PersistedDirectoryScanFrame[];
  totalSize: number;
  topLevelSizes: Array<[string, number]>;
}

export interface PersistedLessonFolderScanCheckpoint {
  index: number;
  downloadedIds: string[];
  lessonFolders: string[];
}

export interface PersistedStorageCleanupCheckpoint {
  version: number;
  startedAt: number;
  phase: StorageCleanupPhase;
  totalBytes: number;
  topLevelSizes: Array<[string, number]>;
  lessonFolders: string[];
  evictionQueue: LessonEvictionCandidate[];
  currentSizeBytes: number;
  evictionIndex: number;
  measuredLessonSizes: Array<[string, number]>;
  directoryScans: PersistedDirectorySizeCheckpoint[];
  lessonFolderScan: PersistedLessonFolderScanCheckpoint | null;
  downloadChangedLessonIds: string[];
  evictionQueueNeedsRefresh: boolean;
  deletedLessonCount?: number;
  bytesFreed?: number;
  failedDeleteCount?: number;
}

export interface StorageLimitConfig {
  size: number;
  isEnabled: boolean;
}

export type DownloadedLessonMetadata = {
  userRequestedAt?: number;
};

export class StorageCheckPausedError extends Error {}

export const USER_REQUESTED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const STORAGE_CHECK_DELAY_MS = 120 * 1000;
export const STORAGE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const LAST_STORAGE_CHECK_AT_KEY = 'storageLimitLastCheckAt';
export const STORAGE_CHECKPOINT_KEY = 'storageManagerCleanupCheckpoint';
export const STORAGE_CHECKPOINT_VERSION = 1;
export const STORAGE_CHECKPOINT_WRITE_INTERVAL_MS = 500;
