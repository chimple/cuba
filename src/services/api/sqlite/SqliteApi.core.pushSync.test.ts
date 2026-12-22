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
  const pushResultsSafely = jest.fn().mockResolvedValue(undefined);
  const executeQuery = jest.fn().mockResolvedValue(undefined);

  Object.assign(api, {
    _db: {},
    _syncInProgress: false,
    _syncRequestedAgain: false,
    _retryRefreshTables: [],
    _retryIncludeQuarantined: false,
    ensureInitialized: jest.fn().mockResolvedValue(undefined),
    getOwnerAuthId: jest.fn().mockResolvedValue('auth-id'),
    quarantineForeignPendingItems: jest.fn().mockResolvedValue(undefined),
    deleteExpiredQuarantinedItems: jest.fn().mockResolvedValue(undefined),
    pullChanges,
    schedulePostSyncAssetPrefetch: jest.fn(),
    pushChanges,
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

  it('syncs using the schema initialized during database setup', async () => {
    const { api, pullChanges, pushChanges } = createSyncHarness();

    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(pullChanges).toHaveBeenCalledTimes(1);
    expect(pushChanges).toHaveBeenCalledTimes(1);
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

  it('includes quarantined owned records when requested on login', async () => {
    const { api, pushChanges } = createSyncHarness();

    await expect(
      api.syncDbNow([TABLES.Assignment], [], false, true),
    ).resolves.toBe(true);

    expect(pushChanges).toHaveBeenCalledWith(expect.any(Array), true);
  });

  it('preserves login replay across overlapping normal sync requests', async () => {
    jest.useFakeTimers();
    const { api, pullChanges, pushChanges } = createSyncHarness();
    let finishPull: (() => void) | undefined;
    pullChanges.mockReturnValueOnce(
      new Promise((resolve) => {
        finishPull = () => resolve({ resultRowsChanged: false });
      }),
    );
    const firstSync = api.syncDbNow([TABLES.Assignment]);
    await Promise.resolve();
    await api.syncDbNow([TABLES.Assignment], [], undefined, true);
    await api.syncDbNow([TABLES.Assignment]);
    finishPull?.();
    await firstSync;
    await jest.runOnlyPendingTimersAsync();
    expect(pushChanges).toHaveBeenNthCalledWith(1, expect.any(Array), false);
    expect(pushChanges).toHaveBeenNthCalledWith(2, expect.any(Array), true);
    await api.syncDbNow([TABLES.Assignment]);
    expect(pushChanges).toHaveBeenNthCalledWith(3, expect.any(Array), false);
  });

  it('releases the lock and schedules replay when cleanup auth lookup fails', async () => {
    jest.useFakeTimers();
    const { api, pushChanges, pushResultsSafely } = createSyncHarness();
    const getOwnerAuthId = jest
      .fn()
      .mockResolvedValue('auth-id')
      .mockResolvedValueOnce('auth-id')
      .mockRejectedValueOnce(new Error('auth storage failed'));
    Object.assign(api, { getOwnerAuthId });
    pushChanges.mockImplementationOnce(async () => {
      await api.syncDbNow([TABLES.Assignment], [], undefined, true);
      return true;
    });
    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(Reflect.get(api, '_syncInProgress')).toBe(false);
    expect(pushResultsSafely).not.toHaveBeenCalled();
    await jest.runOnlyPendingTimersAsync();
    expect(pushChanges).toHaveBeenNthCalledWith(2, expect.any(Array), true);
    expect(pushResultsSafely).toHaveBeenCalledTimes(1);
    expect(Reflect.get(api, '_syncInProgress')).toBe(false);
  });
});
