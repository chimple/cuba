import { Network } from '@capacitor/network';
import { v4 as uuidv4 } from 'uuid';
import { EVENTS, MUTATE_TYPES, TABLES } from '../../../common/constants';
import logger from '../../../utility/logger';
import { Util } from '../../../utility/util';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiCoreSync } from './SqliteApi.core.sync';
import { measureLoginStep } from '../../../utility/loginPerformance';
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

export class SqliteApiCorePushSync extends SqliteApiCoreSync {
  [key: string]: any;
  protected async onResultSyncCompleted(
    _resultRowsChanged: boolean,
  ): Promise<void> {}

  private async pushChanges(tableNames: TABLES[]) {
    if (!this._db) return false;
    // Results have their own resilient pipeline below. Everything else keeps
    // the original ordered, fail-fast queue processing behavior.
    // Keep the exact legacy query shape. Filtering in SQL changed SQLite's
    // tie ordering for rows sharing the same created_at second (user versus
    // parent_user), which broke foreign-key dependent pushes. Result rows are
    // removed after the query so standard rows retain their legacy order.
    const tablePushSync = `SELECT * FROM push_sync_info ORDER BY created_at;`;
    logSyncPush('queue_query_prepared', {
      query: tablePushSync,
    });
    let res: any[] = [];
    logSyncPush('queue_rows_initialized', res);
    logSyncPush('queue_read_started');
    try {
      const queuedRows = (await this._db.query(tablePushSync)).values ?? [];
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
      `UPDATE ${TABLES.Result} SET is_synced = 1 WHERE id IN (${placeholders})`,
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

  protected async pushResults(): Promise<void> {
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
      const pendingResult = await this.executeQuery(
        `SELECT * FROM ${TABLES.Result}
         WHERE is_synced = 0
         ORDER BY created_at, id`,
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
        const payload = batch.map(({ is_synced: _isSynced, ...row }) => row);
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
          const { is_synced: _isSynced, ...singlePayload } = row;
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

  private async pushResultsSafely(): Promise<void> {
    try {
      await this.pushResults();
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
  ): Promise<boolean | undefined> {
    await measureLoginStep('sync: initialize local SQLite database', () =>
      this.ensureInitialized(),
    );
    if (!this._db) return;
    await measureLoginStep('sync: prepare SQLite sync metadata', () =>
      this.createSyncTables(),
    );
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
      const syncResult = await measureLoginStep('sync: pull and save tables', () =>
        this.pullChanges(
          tableNames,
          isFirstSync,
          refreshTables.length > 0,
        ),
      );
      if (syncResult.resultRowsChanged) {
        await this.onResultSyncCompleted(true);
      }
      this.schedulePostSyncAssetPrefetch();
      const res = await measureLoginStep('sync: upload pending local changes', () =>
        this.pushChanges(Object.values(TABLES)),
      );
      await measureLoginStep('sync: upload queued campaign rewards', () =>
        this.pushQueuedCampaignRewards(),
      );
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
      await this.pushResultsSafely();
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

  private async createSyncTables() {
    const createPullSyncInfoTable = `CREATE TABLE IF NOT EXISTS pull_sync_info (
        table_name TEXT NOT NULL PRIMARY KEY,
        last_pulled TIMESTAMP NOT NULL
    )`;
    const createPushSyncInfoTable = `CREATE TABLE IF NOT EXISTS push_sync_info (
        id TEXT NOT NULL PRIMARY KEY,
        table_name TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        change_type TEXT NOT NULL,
        data TEXT NOT NULL
    )`;

    await this.executeQuery(createPullSyncInfoTable);
    await this.executeQuery(createPushSyncInfoTable);
    await this.executeQuery(
      `CREATE TABLE IF NOT EXISTS campaign_reward_upload_queue (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(campaign_id, student_id)
      )`,
    );
  }

  protected async queueCampaignRewardUpload(payload: {
    campaignId: string;
    studentId: string;
    rankAchieved: number | null;
    status: string;
    evaluatedAt: string;
  }): Promise<void> {
    await this.ensureInitialized();
    const now = new Date().toISOString();
    await this.executeQuery(
      `INSERT OR REPLACE INTO campaign_reward_upload_queue
       (id, campaign_id, student_id, payload, created_at, updated_at)
       VALUES (?, ?, ?, ?, COALESCE((SELECT created_at FROM campaign_reward_upload_queue WHERE campaign_id = ? AND student_id = ?), ?), ?)`,
      [
        `${payload.campaignId}:${payload.studentId}`,
        payload.campaignId,
        payload.studentId,
        JSON.stringify(payload),
        payload.campaignId,
        payload.studentId,
        now,
        now,
      ],
    );
  }

  private async pushQueuedCampaignRewards(): Promise<void> {
    const result = await this.executeQuery(
      'SELECT * FROM campaign_reward_upload_queue ORDER BY created_at',
    );
    for (const row of result?.values ?? []) {
      const payload = JSON.parse(String(row.payload));
      try {
        await this._serverApi.upsertCampaignStudentReward(payload);
        await this.executeQuery(
          'DELETE FROM campaign_reward_upload_queue WHERE id = ?',
          [row.id],
        );
      } catch (error) {
        logger.warn('Campaign reward upload queued for retry', error);
        break;
      }
    }
  }

  protected async updatePushChanges(
    tableName: TABLES,
    mutateType: MUTATE_TYPES,
    data: { [key: string]: any },
  ) {
    if (!this._db) return;
    data['updated_at'] = new Date().toISOString();
    if (tableName === TABLES.Result) {
      // Results are tracked directly by result.is_synced and must not enter the
      // fail-fast queue shared by standard tables.
      return await this.syncDbNow([TABLES.Result]);
    }
    const stmt = `INSERT OR REPLACE INTO push_sync_info (id, table_name, change_type, data) VALUES (?, ?, ?, ?)`;
    const variables = [
      uuidv4(),
      tableName.toString(),
      mutateType,
      JSON.stringify(data),
    ];
    await this.executeQuery(stmt, variables);
    return await this.syncDbNow(
      [tableName],
      undefined,
      undefined,
      // is_sync_immediate,
    );
  }
}
