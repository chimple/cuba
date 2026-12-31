import { v4 as uuidv4 } from 'uuid';
import { MUTATE_TYPES, TABLES } from '../../../common/constants';
import logger from '../../../utility/logger';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiCoreSync } from './SqliteApi.core.sync';

export class SqliteApiCoreOwnerSync extends SqliteApiCoreSync {
  protected async queueCampaignRewardUpload(payload: {
    campaignId: string;
    studentId: string;
    rankAchieved: number | null;
    status: string;
    evaluatedAt?: string;
  }): Promise<void> {
    await this.updatePushChanges(
      TABLES.UserCampaignRewards,
      MUTATE_TYPES.UPSERT,
      {
        campaign_id: payload.campaignId,
        student_id: payload.studentId,
        rank_achieved: payload.rankAchieved,
        status: payload.status,
        evaluated_at: payload.evaluatedAt ?? new Date().toISOString(),
        is_deleted: false,
      },
    );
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

  protected async queueAndSyncInBackground(
    tableName: TABLES,
    mutateType: MUTATE_TYPES,
    data: object,
  ) {
    const currentUser = await ServiceConfig.getI().authHandler.getCurrentUser();
    await this.enqueuePushChange(tableName, mutateType, data, currentUser?.id);
    void this.syncDbNow([tableName]).catch((error: unknown) =>
      logger.warn('Background sync failed', { tableName, error }),
    );
  }

  protected async enqueuePushChange(
    tableName: TABLES,
    mutateType: MUTATE_TYPES,
    data: object,
    ownerAuthId?: string,
  ) {
    await this.ensureInitialized();
    if (!this._db || tableName === TABLES.Result) return;
    const payload = { ...data, updated_at: new Date().toISOString() };
    const currentAuthId = ownerAuthId ?? (await this.getOwnerAuthId());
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
  }

  protected async deleteExpiredQuarantinedItems(): Promise<void> {
    await this.executeQuery(
      `
        DELETE FROM push_sync_info
        WHERE status = 'quarantined'
          AND datetime(created_at) < datetime('now', '-90 days')
      `,
    );
  }
}
