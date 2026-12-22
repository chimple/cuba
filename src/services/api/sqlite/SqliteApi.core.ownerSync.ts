import { v4 as uuidv4 } from 'uuid';
import { MUTATE_TYPES, TABLES } from '../../../common/constants';
import logger from '../../../utility/logger';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiCoreSync } from './SqliteApi.core.sync';

export class SqliteApiCoreOwnerSync extends SqliteApiCoreSync {
  private _syncTablesPromise: Promise<void> | null = null;

  protected createSyncTables(): Promise<void> {
    if (!this._syncTablesPromise) {
      this._syncTablesPromise = this.createSyncTablesOnce().catch((error) => {
        this._syncTablesPromise = null;
        throw error;
      });
    }
    return this._syncTablesPromise;
  }

  private async createSyncTablesOnce(): Promise<void> {
    const createPullSyncInfoTable = `CREATE TABLE IF NOT EXISTS pull_sync_info (
        table_name TEXT NOT NULL PRIMARY KEY,
        last_pulled TIMESTAMP NOT NULL
    )`;
    const createPushSyncInfoTable = `CREATE TABLE IF NOT EXISTS push_sync_info (
        id TEXT NOT NULL PRIMARY KEY,
        table_name TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        change_type TEXT NOT NULL,
        data TEXT NOT NULL,
        owner_auth_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending'
    )`;

    await this.executeQuery(createPullSyncInfoTable);
    await this.executeQuery(createPushSyncInfoTable);
    const columns =
      (await this.executeQuery(`PRAGMA table_info(push_sync_info)`))?.values ??
      [];
    const columnNames = new Set(
      columns.map((column: { name: string }) => column.name),
    );
    if (!columnNames.has('owner_auth_id')) {
      await this.executeQuery(
        `ALTER TABLE push_sync_info ADD COLUMN owner_auth_id TEXT`,
      );
    }
    if (!columnNames.has('status')) {
      await this.executeQuery(
        `ALTER TABLE push_sync_info ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'`,
      );
    }
    const resultColumns =
      (await this.executeQuery(`PRAGMA table_info(${TABLES.Result})`))
        ?.values ?? [];
    const resultColumnNames = new Set(
      resultColumns.map((column: { name: string }) => column.name),
    );
    if (!resultColumnNames.has('owner_auth_id')) {
      await this.executeQuery(
        `ALTER TABLE ${TABLES.Result} ADD COLUMN owner_auth_id TEXT`,
      );
    }
    if (!resultColumnNames.has('sync_status')) {
      await this.executeQuery(
        `ALTER TABLE ${TABLES.Result} ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'pending'`,
      );
    }
    await this.executeQuery(
      `CREATE TABLE IF NOT EXISTS campaign_reward_upload_queue (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        owner_auth_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        UNIQUE(campaign_id, student_id)
      )`,
    );
    const campaignQueueColumns =
      (
        await this.executeQuery(
          `PRAGMA table_info(campaign_reward_upload_queue)`,
        )
      )?.values ?? [];
    const campaignQueueColumnNames = new Set(
      campaignQueueColumns.map((column: { name: string }) => column.name),
    );
    if (!campaignQueueColumnNames.has('owner_auth_id')) {
      await this.executeQuery(
        `ALTER TABLE campaign_reward_upload_queue ADD COLUMN owner_auth_id TEXT`,
      );
    }
    if (!campaignQueueColumnNames.has('status')) {
      await this.executeQuery(
        `ALTER TABLE campaign_reward_upload_queue ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'`,
      );
    }
  }

  protected async queueCampaignRewardUpload(payload: {
    campaignId: string;
    studentId: string;
    rankAchieved: number | null;
    status: string;
    evaluatedAt: string;
  }): Promise<void> {
    await this.ensureInitialized();
    await this.createSyncTables();
    const now = new Date().toISOString();
    const ownerAuthId = await this.getOwnerAuthId();
    await this.executeQuery(
      `INSERT OR REPLACE INTO campaign_reward_upload_queue
       (id, campaign_id, student_id, payload, created_at, updated_at, owner_auth_id, status)
       VALUES (?, ?, ?, ?, COALESCE((SELECT created_at FROM campaign_reward_upload_queue WHERE campaign_id = ? AND student_id = ?), ?), ?, ?, 'pending')`,
      [
        `${payload.campaignId}:${payload.studentId}`,
        payload.campaignId,
        payload.studentId,
        JSON.stringify(payload),
        payload.campaignId,
        payload.studentId,
        now,
        now,
        ownerAuthId,
      ],
    );
  }

  protected async pushQueuedCampaignRewards(
    includeQuarantined = false,
  ): Promise<void> {
    const ownerAuthId = await this.getOwnerAuthId();
    if (!ownerAuthId) return;
    const statuses = includeQuarantined
      ? "'pending', 'quarantined'"
      : "'pending'";
    const result = await this.executeQuery(
      `SELECT * FROM campaign_reward_upload_queue
       WHERE owner_auth_id = ?
         AND status IN (${statuses})
       ORDER BY created_at`,
      [ownerAuthId],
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
    data: object,
  ) {
    await this.ensureInitialized();
    if (!this._db) return;
    if (tableName === TABLES.Result) {
      // Results are tracked directly by result.is_synced and must not enter the
      // fail-fast queue shared by standard tables.
      return await this.syncDbNow([TABLES.Result]);
    }
    await this.enqueuePushChange(tableName, mutateType, data);
    return await this.syncDbNow([tableName]);
  }

  protected async enqueuePushChange(
    tableName: TABLES,
    mutateType: MUTATE_TYPES,
    data: object,
  ) {
    await this.ensureInitialized();
    if (!this._db || tableName === TABLES.Result) return;
    await this.createSyncTables();
    const payload = { ...data, updated_at: new Date().toISOString() };
    const currentAuthId = await this.getOwnerAuthId();
    const stmt = `
      INSERT OR REPLACE INTO push_sync_info
        (id, table_name, change_type, data, owner_auth_id, status)
      VALUES (?, ?, ?, ?, ?, 'pending')`;
    const variables = [
      uuidv4(),
      tableName.toString(),
      mutateType,
      JSON.stringify(payload),
      currentAuthId,
    ];
    await this.executeQuery(stmt, variables);
  }

  protected async preparePushQueue(): Promise<void> {
    // Legacy rows have no trustworthy owner and must not be replayed under a
    // different authenticated session.
    await this.executeQuery(
      `DELETE FROM push_sync_info WHERE owner_auth_id IS NULL`,
    );
    await this.executeQuery(
      `DELETE FROM ${TABLES.Result}
       WHERE is_synced = 0 AND owner_auth_id IS NULL`,
    );
    await this.executeQuery(
      `DELETE FROM campaign_reward_upload_queue WHERE owner_auth_id IS NULL`,
    );
    await this.deleteExpiredQuarantinedItems();
  }

  protected async getOwnerAuthId(): Promise<string | null> {
    try {
      const authUser = (await ServiceConfig.getI().authHandler.getUser()).data
        ?.user;
      if (authUser?.id) return authUser.id;
    } catch {
      // Fall back to the app-level user for auth providers that do not expose
      // a Supabase user object (for example, the local/native auth adapter).
    }
    const currentUser = await ServiceConfig.getI().authHandler.getCurrentUser();
    return currentUser?.id ?? null;
  }

  protected async quarantineForeignPendingItems(
    currentAuthId: string,
  ): Promise<void> {
    await this.executeQuery(
      `
        UPDATE push_sync_info
        SET status = 'quarantined'
        WHERE status = 'pending'
          AND owner_auth_id IS NOT NULL
          AND owner_auth_id <> ?
      `,
      [currentAuthId],
    );
    await this.executeQuery(
      `
        UPDATE ${TABLES.Result}
        SET sync_status = 'quarantined'
        WHERE is_synced = 0
          AND sync_status = 'pending'
          AND owner_auth_id IS NOT NULL
          AND owner_auth_id <> ?
      `,
      [currentAuthId],
    );
    await this.executeQuery(
      `
        UPDATE campaign_reward_upload_queue
        SET status = 'quarantined'
        WHERE status = 'pending'
          AND owner_auth_id IS NOT NULL
          AND owner_auth_id <> ?
      `,
      [currentAuthId],
    );
  }

  protected async deleteExpiredQuarantinedItems(): Promise<void> {
    await this.executeQuery(
      `
        DELETE FROM push_sync_info
        WHERE status = 'quarantined'
          AND datetime(created_at) < datetime('now', '-90 days')
      `,
    );
    await this.executeQuery(
      `
        DELETE FROM ${TABLES.Result}
        WHERE is_synced = 0
          AND sync_status = 'quarantined'
          AND datetime(created_at) < datetime('now', '-90 days')
      `,
    );
    await this.executeQuery(
      `
        DELETE FROM campaign_reward_upload_queue
        WHERE status = 'quarantined'
          AND datetime(created_at) < datetime('now', '-90 days')
      `,
    );
  }
}
