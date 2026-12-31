import { Capacitor } from '@capacitor/core';
import { MUTATE_TYPES, TABLES } from '../../../common/constants';
import { ServiceConfig } from '../../ServiceConfig';
import { SqliteApiCorePushSync } from './SqliteApi.core.pushSync';
import {
  buildPendingLessonCheckStatements,
  checkPendingLessonAssets,
  findLocalLessonAssets,
  PENDING_LESSON_CHECK_SCHEMA,
} from './lessonAssetSync';

// The production class hierarchy loops back through SqliteApi user lookups.
// Exercise syncDbNow with its inherited operations stubbed below.
jest.mock('./SqliteApi.core.sync', () => ({
  SqliteApiCoreSync: class {},
}));
jest.mock('../../ServiceConfig', () => ({
  ServiceConfig: { getI: jest.fn() },
}));
jest.mock('../../../utility/util', () => ({ Util: {} }));
jest.mock('@capacitor/filesystem', () => ({
  ...jest.requireActual('@capacitor/filesystem'),
  Filesystem: { readdir: jest.fn() },
}));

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
  const checkPreviousLessonAssets = jest.fn().mockResolvedValue(undefined);
  Object.assign(api, { checkPreviousLessonAssets });

  return {
    api,
    pullChanges,
    pushChanges,
    pushResultsSafely,
    executeQuery,
    checkPreviousLessonAssets,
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

  it('checks old lesson files only after the sync has finished', async () => {
    const { api, pushResultsSafely, checkPreviousLessonAssets } =
      createSyncHarness();
    checkPreviousLessonAssets.mockImplementation(() => {
      expect(pushResultsSafely).toHaveBeenCalledTimes(1);
      expect(Reflect.get(api, '_syncInProgress')).toBe(false);
      return new Promise(() => {});
    });

    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(checkPreviousLessonAssets).toHaveBeenCalledTimes(1);
  });

  it('does not check old lesson files when the sync fails', async () => {
    const { api, pullChanges, checkPreviousLessonAssets } = createSyncHarness();
    pullChanges.mockRejectedValue(new Error('offline'));

    await expect(api.syncDbNow([TABLES.Assignment])).rejects.toThrow('offline');
    expect(checkPreviousLessonAssets).not.toHaveBeenCalled();
  });

  it('pushes but keeps the last sync time when the download fails', async () => {
    const {
      api,
      pullChanges,
      pushChanges,
      executeQuery,
      checkPreviousLessonAssets,
    } = createSyncHarness();
    pullChanges.mockResolvedValue({
      resultRowsChanged: false,
      pullFailed: true,
    });

    await expect(api.syncDbNow([TABLES.Assignment])).resolves.toBe(true);
    expect(pushChanges).toHaveBeenCalledTimes(1);
    expect(executeQuery).not.toHaveBeenCalled();
    expect(checkPreviousLessonAssets).not.toHaveBeenCalled();
  });

  it('waits for a queued sync before checking old lesson files', async () => {
    jest.useFakeTimers();
    const { api, pullChanges, checkPreviousLessonAssets } = createSyncHarness();
    pullChanges.mockImplementationOnce(async () => {
      await api.syncDbNow([TABLES.Assignment]);
      return { resultRowsChanged: false };
    });

    await api.syncDbNow([TABLES.Assignment]);
    expect(checkPreviousLessonAssets).not.toHaveBeenCalled();

    await jest.runAllTimersAsync();
    expect(pullChanges).toHaveBeenCalledTimes(2);
    expect(checkPreviousLessonAssets).toHaveBeenCalledTimes(1);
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

describe('pending old lesson file checks', () => {
  const createDatabase = async () => {
    const initSqlJs = jest.requireActual('sql.js') as () => Promise<{
      Database: new () => {
        run: (statement: string, values?: unknown[]) => void;
        exec: (statement: string) => {
          columns: string[];
          values: unknown[][];
        }[];
      };
    }>;
    const database = new (await initSqlJs()).Database();
    const rows = (statement: string) => {
      const result = database.exec(statement)[0];
      return (result?.values ?? []).map((values) =>
        Object.fromEntries(
          result.columns.map((column, index) => [column, values[index]]),
        ),
      );
    };
    database.run(PENDING_LESSON_CHECK_SCHEMA);
    database.run(
      'CREATE TABLE lesson (id TEXT, previous_lido_lesson_id TEXT, previous_cocos_lesson_id TEXT)',
    );
    return {
      run: database.run.bind(database),
      rows,
      db: { query: jest.fn(async (sql: string) => ({ values: rows(sql) })) },
      execute: async (statement: string, values: unknown[]) =>
        database.run(statement, values),
    };
  };
  const save = (
    run: (statement: string, values: unknown[]) => void,
    assetId: string,
    fallbackId: string,
  ) =>
    buildPendingLessonCheckStatements([
      {
        lessonId: 'lesson',
        column: 'previous_lido_lesson_id',
        assetId,
        fallbackId,
      },
    ]).forEach(({ statement, values }) => run(statement, values));

  beforeEach(() => {
    global.fetch = jest.fn(async (path) => ({
      ok: String(path).includes('/A.zip'),
    })) as unknown as typeof fetch;
  });

  it('restores the oldest file that exists after several syncs', async () => {
    const { run, rows, db, execute } = await createDatabase();
    run("INSERT INTO lesson VALUES ('lesson', 'C', NULL)");
    save(run, 'B', 'A');
    save(run, 'C', 'B');

    await checkPendingLessonAssets(db as never, execute);

    expect(rows('SELECT previous_lido_lesson_id AS id FROM lesson')).toEqual([
      { id: 'A' },
    ]);
    expect(rows('SELECT * FROM pending_lesson_asset_check')).toEqual([]);
  });

  it('keeps the list when the check is interrupted', async () => {
    const { run, rows, db, execute } = await createDatabase();
    run("INSERT INTO lesson VALUES ('lesson', 'B', NULL)");
    save(run, 'B', 'A');

    await expect(
      checkPendingLessonAssets(db as never, async () => {
        throw new Error('app closed');
      }),
    ).rejects.toThrow('app closed');
    expect(rows('SELECT * FROM pending_lesson_asset_check')).toHaveLength(1);

    await checkPendingLessonAssets(db as never, execute);
    expect(rows('SELECT * FROM pending_lesson_asset_check')).toEqual([]);
  });
});

describe('failed download from the server', () => {
  const { SqliteApiCoreSync } = jest.requireActual('./SqliteApi.core.sync');
  const { SupabaseApiCoreSync } = jest.requireActual(
    '../supabase/SupabaseApi.core.sync',
  );
  const pull = async (isFirstSync: boolean) => {
    const query = jest.fn().mockResolvedValue({ values: [] });
    const getTablesData = jest.fn().mockRejectedValue(new Error('offline'));
    const showToastWithRetry = jest.fn().mockResolvedValue(false);
    const result = SqliteApiCoreSync.prototype.pullChanges.call(
      {
        _db: { query },
        _tablesNeedingFullSync: new Set(),
        _serverApi: { getTablesData },
        showToastWithRetry,
      },
      [TABLES.Assignment],
      isFirstSync,
    );
    await jest.runAllTimersAsync();
    return { result: await result, query, getTablesData };
  };

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reports a failed pull without writing anything', async () => {
    const { result, query } = await pull(false);

    expect(result).toEqual({ resultRowsChanged: false, pullFailed: true });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('keeps local data when every first sync attempt fails', async () => {
    const { result, query, getTablesData } = await pull(true);

    expect(result).toEqual({ resultRowsChanged: false, pullFailed: true });
    expect(getTablesData).toHaveBeenCalledTimes(5);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('treats a server error as a failure', async () => {
    Reflect.set(
      jest.requireMock('../../../utility/util').Util,
      'logEvent',
      jest.fn(),
    );
    const rpc = jest
      .fn()
      .mockResolvedValue({ data: null, error: new Error('offline') });

    await expect(
      SupabaseApiCoreSync.prototype.getTablesData.call({ supabase: { rpc } }, [
        TABLES.Assignment,
      ]),
    ).rejects.toThrow('offline');
  });
});

describe('saving while the server is not responding', () => {
  const never = () => new Promise<never>(() => {});

  const createOwnerHarness = (authHandler: Record<string, jest.Mock>) => {
    (ServiceConfig.getI as jest.Mock).mockReturnValue({ authHandler });
    const { api, executeQuery } = createSyncHarness();
    Reflect.deleteProperty(api, 'getOwnerAuthId');
    const syncDbNow = jest.fn().mockResolvedValue(true);
    Object.assign(api, { syncDbNow });
    return { api: api as any, executeQuery, syncDbNow };
  };

  it('uses the current user when the server user lookup fails', async () => {
    const { api } = createOwnerHarness({
      getUser: jest.fn().mockResolvedValue({
        data: { user: null },
        error: new Error('AbortError'),
      }),
      getCurrentUser: jest.fn().mockResolvedValue({ id: 'current-id' }),
    });

    await expect(api.getOwnerAuthId()).resolves.toBe('current-id');
  });

  it('queues a change locally without asking the server who the user is', async () => {
    const getUser = jest.fn(never);
    const { api, executeQuery, syncDbNow } = createOwnerHarness({
      getUser,
      getCurrentUser: jest.fn().mockResolvedValue({ id: 'current-id' }),
    });

    await api.updatePushChanges(TABLES.UserStickerBook, MUTATE_TYPES.UPDATE, {
      id: 'row-id',
    });

    expect(executeQuery).toHaveBeenCalledWith(
      expect.stringContaining('push_sync_info'),
      expect.arrayContaining([TABLES.UserStickerBook, 'current-id']),
    );
    expect(syncDbNow).toHaveBeenCalledWith([TABLES.UserStickerBook]);
    expect(getUser).not.toHaveBeenCalled();
  });
});

describe('finding old lesson files on a device', () => {
  const useDevice = (listPackagedBundleFiles: jest.Mock) => {
    jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    jest
      .requireMock('@capacitor/filesystem')
      .Filesystem.readdir.mockResolvedValue({
        files: [{ name: 'downloaded', type: 'directory' }],
      });
    global.fetch = jest.fn();
    const { Util } = jest.requireMock('../../../utility/util');
    Object.assign(Util, {
      listPackagedBundleFiles,
      hasExternalLessonBundle: jest.fn().mockResolvedValue(true),
    });
    return Util;
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('finds them without requesting each file', async () => {
    const Util = useDevice(jest.fn().mockResolvedValue(['packaged.zip']));

    await expect(
      findLocalLessonAssets(['packaged', 'downloaded', 'missing']),
    ).resolves.toEqual(new Set(['packaged', 'downloaded']));
    expect(global.fetch).not.toHaveBeenCalled();
    expect(Util.hasExternalLessonBundle).toHaveBeenCalledTimes(1);
  });

  it('checks ZIP URLs and preserves downloaded lessons when the packaged listing fails', async () => {
    const Util = useDevice(
      jest.fn().mockRejectedValue(new Error('not implemented')),
    );
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => ({
      ok: url.endsWith('/packaged.zip'),
    }));

    await expect(
      findLocalLessonAssets(['packaged', 'downloaded', 'missing']),
    ).resolves.toEqual(new Set(['packaged', 'downloaded']));
    expect(Util.hasExternalLessonBundle).toHaveBeenCalledWith('downloaded');
    expect(global.fetch).toHaveBeenCalledTimes(2);
    for (const lessonId of ['packaged', 'missing']) {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining(`/${lessonId}.zip`),
        expect.objectContaining({
          method: 'HEAD',
          signal: expect.any(AbortSignal),
        }),
      );
    }
  });
});
