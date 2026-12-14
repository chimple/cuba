import logger from '../logger';
import type { StorageCleanupCheckpoint } from './types';

export type StorageCleanupEvent =
  | 'started'
  | 'resumed'
  | 'deferred'
  | 'paused'
  | 'completed'
  | 'skipped'
  | 'failed';

export type StorageCleanupReason =
  | 'active_lesson'
  | 'daily_cooldown'
  | 'invalid_remote_config'
  | 'disabled_by_remote_config'
  | 'storage_within_limit'
  | 'no_eligible_lessons'
  | 'delete_failed'
  | 'higher_priority_download'
  | 'interrupted';

interface StorageCleanupLogDetails {
  reason?: StorageCleanupReason;
  storageBytes?: number;
  limitBytes?: number;
}

export function logStorageCleanupEvent(
  event: StorageCleanupEvent,
  checkpoint: StorageCleanupCheckpoint | null,
  details: StorageCleanupLogDetails = {},
): void {
  logger.info(`[StorageManager] Cleanup ${event}`, {
    runId: checkpoint?.startedAt ?? Date.now(),
    phase: checkpoint?.phase ?? null,
    deletedLessonCount: checkpoint?.deletedLessonCount ?? 0,
    bytesFreed: checkpoint?.bytesFreed ?? 0,
    failedDeleteCount: checkpoint?.failedDeleteCount ?? 0,
    ...details,
  });
}
