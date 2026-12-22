import { TABLES } from '../../../common/constants';
import { SqliteApiCorePushSync } from './SqliteApi.core.pushSync';

// The production class hierarchy loops back through SqliteApi user lookups.
// Exercise syncDbNow with its inherited operations stubbed below.
jest.mock('./SqliteApi.core.sync', () => ({
  SqliteApiCoreSync: class {},
}));
jest.mock('../../ServiceConfig', () => ({ ServiceConfig: {} }));
jest.mock('../../../utility/util', () => ({ Util: {} }));

const createSyncHarness = () => {
  const api = Object.create(
    SqliteApiCorePushSync.prototype,
  ) as SqliteApiCorePushSync;
  const pullChanges = jest.fn().mockResolvedValue({ resultRowsChanged: false });
  const pushChanges = jest.fn().mockResolvedValue(true);
  const pushQueuedCampaignRewards = jest.fn().mockResolvedValue(undefined);
  const pushResultsSafely = jest.fn().mockResolvedValue(undefined);
  const executeQuery = jest.fn().mockResolvedValue(undefined);

  Object.assign(api, {
    _db: {},
    _syncInProgress: false,
    _syncRequestedAgain: false,
    _retryRefreshTables: [],
    ensureInitialized: jest.fn().mockResolvedValue(undefined),
    pullChanges,
    schedulePostSyncAssetPrefetch: jest.fn(),
    pushChanges,
    pushQueuedCampaignRewards,
    executeQuery,
    pushResultsSafely,
  });

  return {
    api,
    pullChanges,
    pushChanges,
    pushResultsSafely,
    executeQuery,
  };
};

describe('syncDbNow without runtime table setup', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('syncs without creating tables', async () => {
    const { api, pullChanges, pushChanges, executeQuery } = createSyncHarness();

    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(pullChanges).toHaveBeenCalledTimes(1);
    expect(pushChanges).toHaveBeenCalledTimes(1);
    expect(
      executeQuery.mock.calls.some(([sql]) => sql.includes('CREATE TABLE')),
    ).toBe(false);
  });

  it('queues an overlapping sync and releases the lock', async () => {
    jest.useFakeTimers();
    const { api, pullChanges, pushResultsSafely } = createSyncHarness();
    let finishPull: (() => void) | undefined;
    pullChanges.mockReturnValueOnce(
      new Promise((resolve) => {
        finishPull = () => resolve({ resultRowsChanged: false });
      }),
    );

    const firstSync = api.syncDbNow([TABLES.Assignment]);
    await Promise.resolve();
    await expect(
      api.syncDbNow([TABLES.Assignment], [TABLES.Assignment]),
    ).resolves.toBe(true);
    expect(pullChanges).toHaveBeenCalledTimes(1);
    expect(Reflect.get(api, '_retryRefreshTables')).toEqual([
      TABLES.Assignment,
    ]);

    finishPull?.();
    await firstSync;
    expect(pushResultsSafely).toHaveBeenCalledTimes(1);
    expect(Reflect.get(api, '_syncInProgress')).toBe(false);
    expect(jest.getTimerCount()).toBe(1);
  });

  it('releases the lock after a pull error so a later sync can retry', async () => {
    const { api, pullChanges, pushResultsSafely } = createSyncHarness();
    pullChanges.mockRejectedValueOnce(new Error('pull failed'));

    await expect(api.syncDbNow([TABLES.Assignment])).rejects.toThrow(
      'pull failed',
    );
    expect(Reflect.get(api, '_syncInProgress')).toBe(false);
    expect(pushResultsSafely).toHaveBeenCalledTimes(1);

    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(pullChanges).toHaveBeenCalledTimes(2);
  });

  it('surfaces a missing campaign queue instead of silently dropping rewards', async () => {
    const { api, executeQuery } = createSyncHarness();
    Reflect.deleteProperty(api, 'pushQueuedCampaignRewards');
    executeQuery.mockRejectedValueOnce(
      new Error('no such table: campaign_reward_upload_queue'),
    );

    await expect(api.syncDbNow([TABLES.Assignment])).rejects.toThrow(
      'no such table: campaign_reward_upload_queue',
    );
    expect(Reflect.get(api, '_syncInProgress')).toBe(false);
  });
});
