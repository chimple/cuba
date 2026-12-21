import { Network } from '@capacitor/network';
import { EVENTS, TABLES } from '../../../common/constants';
import logger from '../../../utility/logger';
import { Util } from '../../../utility/util';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiCoreOwnerSync } from './SqliteApi.core.ownerSync';
import {
  logPushErrorMessage,
  logPushQueueRows,
  logPushResponse,
  logSyncPush,
  type PushMutationResponse,
} from './SqliteApi.core.pushSync.logging';

const RESULT_BATCH_SIZE = 50;
const RESULT_SYNC_LOG = '[RESULT_SYNC]';

type PushResponse = PushMutationResponse;

const formatResultSyncError = (error: unknown): string => {
  if (error instanceof Error) {
    return JSON.stringify({ message: error.message, stack: error.stack });
  }
  try {
    return JSON.stringify(error ?? null);
  } catch {
    return String(error);
  }
};

export class SqliteApiCorePushSync extends SqliteApiCoreOwnerSync {
  [key: string]: any;
  protected async onResultSyncCompleted(
    _resultRowsChanged: boolean,
  ): Promise<void> {}

  private async pushChanges(_tableNames: TABLES[], includeQuarantined = false) {
    if (!this._db) return false;
    const currentAuthId = await this.getOwnerAuthId();
    if (!currentAuthId) return false;
    await this.preparePushQueue();
    // Results have their own resilient pipeline below. Everything else keeps
    // the original ordered, fail-fast queue processing behavior.
    // Preserve oldest-first ordering and use SQLite insertion order to make
    // rows with the same second-level created_at timestamp deterministic.
    const statuses = includeQuarantined
      ? "'pending', 'quarantined'"
      : "'pending'";
    const tablePushSync = `
      SELECT * FROM push_sync_info
      WHERE owner_auth_id = ? AND status IN (${statuses})
      ORDER BY created_at, rowid;
    `;
    logSyncPush('queue_query_prepared', {
      query: tablePushSync,
    });
    let res: any[] = [];
    logSyncPush('queue_rows_initialized', res);
    logSyncPush('queue_read_started');
    try {
      const queuedRows =
        (await this._db.query(tablePushSync, [currentAuthId])).values ?? [];
      res = queuedRows.filter((row) => row.table_name !== TABLES.Result);
      if (res.length > 0) {
        // Keep queued student payloads out of logs; table/action/time are enough to trace order.
        logPushQueueRows(
          'queue_query_result',
          res,
          tablePushSync,
          queuedRows.length,
        );
      }

      this.updateDebugInfo(res.length, 0, 0); //update debug info
    } catch (error) {
      logSyncPush('queue_query_failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      await this.createSyncTables();
    }
    if (res && res.length) {
      let queuePosition = 0;
      for (const data of res) {
        queuePosition += 1;
        // Queue payloads contain student data; diagnostics only include queue metadata.
        const pushContext = {
          queue_position: queuePosition,
          queue_size: res.length,
          table_name: data.table_name,
          change_type: data.change_type,
          queued_at: data.created_at,
        };
        logSyncPush('attempt_started', pushContext);
        const newData = JSON.parse(data.data);
        const mutate = await this._serverApi.mutate(
          data.change_type,
          data.table_name,
          newData,
          newData.id,
        );
        let networkError = false;
        let isPermissionDenied = false;
        if (!mutate || mutate.error) {
          const _currentUser =
            await ServiceConfig.getI().authHandler.getCurrentUser();
          Util.logEvent(EVENTS.ERROR_LOGS, {
            user_id: _currentUser?.id,
            ...mutate?.error,
          });
          const mutateStatus = Number(mutate?.status ?? 0);
          const mutateCode = String(mutate?.error?.code ?? '').toLowerCase();
          const mutateMessage = String(
            mutate?.error?.message ?? mutate?.error?.details ?? '',
          ).toLowerCase();
          const isDuplicateConflict =
            mutateCode === '23505' || mutateStatus === 409;
          isPermissionDenied =
            mutateStatus === 401 ||
            mutateStatus === 403 ||
            mutateCode === '42501' ||
            mutateMessage.includes('permission denied') ||
            mutateMessage.includes('row-level security') ||
            mutateMessage.includes('violates row-level security') ||
            mutateMessage.includes('unauthorized');
          networkError =
            mutateStatus === 0 ||
            mutateStatus >= 500 ||
            mutateMessage.includes('network error') ||
            mutateMessage.includes('failed to fetch');

          if (networkError) {
            logPushErrorMessage(
              '🔁 Network error during push, will retry in next sync',
              _currentUser?.id,
              mutateStatus,
              mutate?.error,
            );
            logPushResponse(
              'request_failed',
              pushContext,
              _currentUser?.id,
              mutate,
              'network',
              'retain_and_stop',
            );
            return false;
          }
          if (isDuplicateConflict || !isPermissionDenied) {
            logSyncPush('duplicate_key_ignored');
            if (isDuplicateConflict) {
              logPushResponse(
                'duplicate_conflict',
                pushContext,
                _currentUser?.id,
                mutate,
                'duplicate',
                'remove_and_continue',
              );
            } else {
              logPushResponse(
                'response_discarded',
                pushContext,
                _currentUser?.id,
                mutate,
                'non_permission_api_error',
                'remove_and_continue',
              );
            }
          } else {
            logPushErrorMessage(
              '🔴 Real push error:',
              _currentUser?.id,
              mutateStatus,
              mutate?.error,
            );
            logPushResponse(
              'request_blocked',
              pushContext,
              _currentUser?.id,
              mutate,
              'permission',
              'retain_and_stop',
            );
            return false;
          }
        }
        await this.executeQuery(
          `DELETE FROM push_sync_info WHERE id = ? AND table_name = ?`,
          [data.id, data.table_name],
        );
        logSyncPush('queue_item_acknowledged', pushContext);
        if (mutate?.error && isPermissionDenied) {
          continue;
        }
        await this.executeQuery(
          `INSERT OR REPLACE INTO pull_sync_info (table_name, last_pulled) VALUES (?, ?)`,
          [data.table_name, new Date().toISOString()],
        );
      }
      logSyncPush('queue_complete', {
        processed_count: res.length,
      });
    }
    return true;
  }

  private isTransientResultPushFailure(response?: PushResponse): boolean {
    if (!response) return true;
    const status = Number(response.status ?? 0);
    const message = String(
      response.error?.message ?? response.error?.details ?? '',
    ).toLowerCase();
    return (
      status === 0 ||
      status === 401 ||
      status === 403 ||
      status === 408 ||
      status === 429 ||
      status >= 500 ||
      message.includes('network') ||
      message.includes('failed to fetch') ||
      message.includes('timeout')
    );
  }

  private isDuplicateResult(response?: PushResponse): boolean {
    return (
      response?.status === 409 ||
      String(response?.error?.code ?? '').toLowerCase() === '23505'
    );
  }

  private async markResultsSynced(resultIds: string[]): Promise<void> {
    if (resultIds.length === 0) return;
    logger.info(
      `${RESULT_SYNC_LOG} sqlite_mark_start count=${resultIds.length} row_ids=${JSON.stringify(resultIds)}`,
    );
    const placeholders = resultIds.map(() => '?').join(', ');
    await this.executeQuery(
      `UPDATE ${TABLES.Result}
       SET is_synced = 1, sync_status = 'completed'
       WHERE id IN (${placeholders})`,
      resultIds,
    );

    // Version 27 migrates old result queue entries to result.is_synced. Remove
    // those compatibility entries only after the corresponding rows succeed.
    await this.executeQuery(
      `DELETE FROM push_sync_info
       WHERE table_name = ?
         AND json_extract(data, '$.id') IN (${placeholders})`,
      [TABLES.Result, ...resultIds],
    );
    logger.info(
      `${RESULT_SYNC_LOG} sqlite_mark_complete count=${resultIds.length} row_ids=${JSON.stringify(resultIds)}`,
    );
  }

  private async logRejectedResult(
    resultId: string,
    response?: PushResponse,
  ): Promise<void> {
    let currentUser;
    try {
      currentUser = await ServiceConfig.getI().authHandler.getCurrentUser();
    } catch (error) {
      logger.warn(
        `${RESULT_SYNC_LOG} telemetry_user_lookup_failed error=${formatResultSyncError(error)}`,
      );
    }
    logger.error(
      `${RESULT_SYNC_LOG} row_rejected row_id=${resultId} action=retain_for_retry status=${response?.status ?? 0} error=${formatResultSyncError(response?.error)}`,
    );
    Util.logEvent(EVENTS.ERROR_LOGS, {
      user_id: currentUser?.id,
      result_id: resultId,
      sync_phase: 'result_push',
      ...response?.error,
    });
  }

  protected async pushResults(includeQuarantined = false): Promise<void> {
    logger.info(`${RESULT_SYNC_LOG} phase_start`);
    if (!this._db) {
      logger.warn(
        `${RESULT_SYNC_LOG} phase_skipped reason=database_unavailable`,
      );
      return;
    }
    if (this._resultPushInProgress) {
      logger.info(`${RESULT_SYNC_LOG} phase_skipped reason=already_running`);
      return;
    }
    this._resultPushInProgress = true;
    try {
      const resultColumns = await this.executeQuery(
        `PRAGMA table_info(${TABLES.Result})`,
      );
      const columnNames = (resultColumns?.values ?? []).map(
        (row: Record<string, unknown>) => String(row.name ?? ''),
      );
      const hasSyncColumn = columnNames.includes('is_synced');
      logger.info(
        `${RESULT_SYNC_LOG} schema_check table=${TABLES.Result} is_synced_present=${hasSyncColumn} columns=${JSON.stringify(columnNames)}`,
      );
      if (!hasSyncColumn) {
        logger.error(
          `${RESULT_SYNC_LOG} phase_aborted reason=is_synced_column_missing`,
        );
        return;
      }

      const networkStatus = await Network.getStatus();
      logger.info(
        `${RESULT_SYNC_LOG} network_check connected=${networkStatus.connected} connection_type=${networkStatus.connectionType}`,
      );
      if (!networkStatus.connected) {
        logger.info(`${RESULT_SYNC_LOG} phase_skipped reason=offline`);
        return;
      }

      // Only rows not acknowledged by Supabase are eligible for this retryable phase.
      const currentAuthId = await this.getOwnerAuthId();
      if (!currentAuthId) {
        return;
      }
      const resultStatuses = includeQuarantined
        ? "'pending', 'quarantined'"
        : "'pending'";
      const pendingResult = await this.executeQuery(
        `SELECT * FROM ${TABLES.Result}
         WHERE is_synced = 0
           AND owner_auth_id = ?
           AND sync_status IN (${resultStatuses})
         ORDER BY created_at, id`,
        [currentAuthId],
      );
      const pendingRows = pendingResult?.values ?? [];
      logger.info(
        `${RESULT_SYNC_LOG} pending_loaded count=${pendingRows.length} row_ids=${JSON.stringify(pendingRows.map((row: Record<string, unknown>) => row.id))}`,
      );

      for (
        let offset = 0;
        offset < pendingRows.length;
        offset += RESULT_BATCH_SIZE
      ) {
        const batch = pendingRows.slice(offset, offset + RESULT_BATCH_SIZE);
        const batchNumber = Math.floor(offset / RESULT_BATCH_SIZE) + 1;
        const batchIds = batch.map((row: Record<string, unknown>) =>
          String(row.id),
        );
        logger.info(
          `${RESULT_SYNC_LOG} batch_start batch=${batchNumber} count=${batch.length} row_ids=${JSON.stringify(batchIds)}`,
        );
        const payload = batch.map(
          ({
            is_synced: _isSynced,
            owner_auth_id: _ownerAuthId,
            sync_status: _syncStatus,
            ...row
          }) => row,
        );
        const bulkResponse = (await this._serverApi.insertResults(payload)) as
          | PushResponse
          | undefined;

        if (bulkResponse && !bulkResponse.error) {
          logger.info(
            `${RESULT_SYNC_LOG} batch_success batch=${batchNumber} status=${bulkResponse.status ?? 0} count=${batch.length}`,
          );
          await this.markResultsSynced(batchIds);
          continue;
        }

        logger.warn(
          `${RESULT_SYNC_LOG} batch_failed batch=${batchNumber} status=${bulkResponse?.status ?? 0} error=${formatResultSyncError(bulkResponse?.error)}`,
        );

        // Retrying every row cannot isolate an outage and would waste battery.
        // Only deterministic API/database rejections use the single-row path.
        if (this.isTransientResultPushFailure(bulkResponse)) {
          logger.warn(
            `${RESULT_SYNC_LOG} phase_stopped reason=transient_batch_failure batch=${batchNumber}`,
          );
          return;
        }

        logger.info(
          `${RESULT_SYNC_LOG} fallback_start batch=${batchNumber} count=${batch.length}`,
        );

        for (let rowIndex = 0; rowIndex < batch.length; rowIndex++) {
          const row = batch[rowIndex];
          const {
            is_synced: _isSynced,
            owner_auth_id: _ownerAuthId,
            sync_status: _syncStatus,
            ...singlePayload
          } = row;
          logger.info(
            `${RESULT_SYNC_LOG} row_attempt batch=${batchNumber} position=${rowIndex + 1} row_id=${row.id}`,
          );
          const response = (await this._serverApi.insertResults([
            singlePayload,
          ])) as PushResponse | undefined;

          if (
            (response && !response.error) ||
            this.isDuplicateResult(response)
          ) {
            logger.info(
              `${RESULT_SYNC_LOG} row_success batch=${batchNumber} position=${rowIndex + 1} row_id=${row.id} status=${response?.status ?? 0} duplicate=${this.isDuplicateResult(response)}`,
            );
            await this.markResultsSynced([row.id]);
            continue;
          }

          if (this.isTransientResultPushFailure(response)) {
            logger.warn(
              `${RESULT_SYNC_LOG} phase_stopped reason=transient_row_failure batch=${batchNumber} position=${rowIndex + 1} row_id=${row.id} status=${response?.status ?? 0} error=${formatResultSyncError(response?.error)}`,
            );
            return;
          }

          // Deliberately leave is_synced = 0 so the next sync retries this row.
          logger.error(
            `${RESULT_SYNC_LOG} row_data_rejected batch=${batchNumber} position=${rowIndex + 1} row_id=${row.id} data=${JSON.stringify(singlePayload)} error=${formatResultSyncError(response?.error)}`,
          );
          await this.logRejectedResult(row.id, response);
        }
        logger.info(
          `${RESULT_SYNC_LOG} fallback_complete batch=${batchNumber}`,
        );
      }
      logger.info(
        `${RESULT_SYNC_LOG} phase_complete pending_count=${pendingRows.length}`,
      );
    } finally {
      this._resultPushInProgress = false;
      logger.info(`${RESULT_SYNC_LOG} phase_unlock`);
    }
  }

  private async pushResultsSafely(includeQuarantined = false): Promise<void> {
    try {
      await this.pushResults(includeQuarantined);
    } catch (error) {
      // Result sync must never replace a legacy pull/push error.
      logger.error(
        `${RESULT_SYNC_LOG} phase_exception error=${formatResultSyncError(error)}`,
      );
    }
  }

  async syncDbNow(
    tableNames: TABLES[] = Object.values(TABLES),
    refreshTables: TABLES[] = [],
    isFirstSync?: boolean,
    includeQuarantined = false,
  ): Promise<boolean | undefined> {
    await this.ensureInitialized();
    if (!this._db) return;
    await this.createSyncTables();
    const initialSession = await ServiceConfig.getI().authHandler.getSession();
    const initialAuthId = initialSession.data.session?.user?.id ?? null;
    if (!initialAuthId) return false;
    // 🔒 LOCK
    if (this._syncInProgress) {
      if (refreshTables && refreshTables.length > 0) {
        this._retryRefreshTables.push(...refreshTables);
      }
      this._syncRequestedAgain = true;
      return true;
    }
    this._syncInProgress = true;
    try {
      if (refreshTables.length > 0) {
        const refresh_tables = "'" + refreshTables.join("', '") + "'";
        logger.info(
          'logs to check synced tables',
          JSON.stringify(refresh_tables),
        );
        await this.executeQuery(
          `UPDATE pull_sync_info SET last_pulled = '2024-01-01 00:00:00' WHERE table_name IN (${refresh_tables})`,
        );
      }
      const syncResult = await this.pullChanges(
        tableNames,
        isFirstSync,
        refreshTables.length > 0,
      );
      if (syncResult.resultRowsChanged) {
        await this.onResultSyncCompleted(true);
      }
      this.schedulePostSyncAssetPrefetch();
      const res = await this.pushChanges(
        Object.values(TABLES),
        includeQuarantined,
      );
      const currentAuthId = await this.getOwnerAuthId();
      if (currentAuthId) {
        await this.quarantineForeignPendingItems(currentAuthId);
        await this.deleteExpiredQuarantinedItems();
      }
      await this.pushQueuedCampaignRewards(includeQuarantined);
      const tables = "'" + tableNames.join("', '") + "'";
      // logger.info('logs to check synced tables1', JSON.stringify(tables));
      const currentTimestamp = new Date();
      const reducedTimestamp = new Date(currentTimestamp); // clone it
      reducedTimestamp.setMinutes(reducedTimestamp.getMinutes() - 1);
      const formattedTimestamp = reducedTimestamp.toISOString();
      this.executeQuery(
        `UPDATE pull_sync_info SET last_pulled = '${formattedTimestamp}'  WHERE table_name IN (${tables})`,
      );
      return res;
    } finally {
      // This runs even when pullChanges or a standard-table push throws.
      const finalSession = await ServiceConfig.getI().authHandler.getSession();
      const finalAuthId = finalSession.data.session?.user?.id ?? null;
      if (finalAuthId) {
        await this.pushResultsSafely(includeQuarantined);
      }
      this._syncInProgress = false;
      if (this._syncRequestedAgain) {
        logger.info(
          '🔁 Running sync again because changes happened during sync',
        );
        this._syncRequestedAgain = false;

        const retryTablesToRefresh = [
          ...new Set([...this._retryRefreshTables]),
        ];
        this._retryRefreshTables = [];

        setTimeout(() => {
          this.syncDbNow(Object.values(TABLES), retryTablesToRefresh);
        }, 0);
      }
    }
    // logger.info("logs to check synced tables2", JSON.stringify(tables));
  }
}
