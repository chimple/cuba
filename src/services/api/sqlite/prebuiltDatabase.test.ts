import { SQLiteConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import {
  copyPrebuiltDatabase,
  PREBUILT_COPY_PENDING_KEY,
} from './prebuiltDatabase';

const DATABASE = 'db_issue10';

const createSqlite = (...existsResults: boolean[]) => {
  const isDatabase = jest.fn();
  existsResults.forEach((result) =>
    isDatabase.mockResolvedValueOnce({ result }),
  );
  const copyFromAssets = jest.fn().mockResolvedValue(undefined);
  return {
    isDatabase,
    copyFromAssets,
    sqlite: { isDatabase, copyFromAssets } as unknown as SQLiteConnection,
  };
};

const setPending = (value: string | null) =>
  (Preferences.get as jest.Mock).mockResolvedValue({ value });

describe('copyPrebuiltDatabase', () => {
  beforeEach(() => {
    (Capacitor.getPlatform as jest.Mock).mockReturnValue('android');
    setPending(null);
    (Preferences.set as jest.Mock).mockResolvedValue(undefined);
    (Preferences.remove as jest.Mock).mockResolvedValue(undefined);
  });

  it('copies for a new user without overwriting', async () => {
    const { sqlite, copyFromAssets } = createSqlite(false);

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(true);

    expect(copyFromAssets).toHaveBeenCalledWith(false);
    expect(Preferences.remove).toHaveBeenCalledWith({
      key: PREBUILT_COPY_PENDING_KEY,
    });
  });

  it('never touches an existing database', async () => {
    const { sqlite, copyFromAssets } = createSqlite(true);

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(false);

    expect(copyFromAssets).not.toHaveBeenCalled();
    expect(Preferences.set).not.toHaveBeenCalled();
  });

  it('overwrites a database left by an interrupted copy', async () => {
    setPending('true');
    const { sqlite, copyFromAssets } = createSqlite();

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(true);

    expect(copyFromAssets).toHaveBeenCalledWith(true);
  });

  it('falls back to import.json when the APK has no database', async () => {
    const { sqlite, copyFromAssets } = createSqlite(false, false);
    copyFromAssets.mockRejectedValue(new Error('no assets'));

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(false);

    expect(Preferences.remove).toHaveBeenCalledWith({
      key: PREBUILT_COPY_PENDING_KEY,
    });
  });

  it('keeps the retry flag when a copy leaves a partial file', async () => {
    const { sqlite, copyFromAssets } = createSqlite(false, true);
    copyFromAssets.mockRejectedValue(new Error('disk full'));

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).rejects.toThrow(
      'disk full',
    );

    expect(Preferences.remove).not.toHaveBeenCalled();
  });

  it('does not copy when the existing database cannot be checked', async () => {
    const { sqlite, isDatabase, copyFromAssets } = createSqlite();
    isDatabase.mockRejectedValue(new Error('plugin unavailable'));

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(false);

    expect(copyFromAssets).not.toHaveBeenCalled();
  });

  it('does nothing outside Android', async () => {
    (Capacitor.getPlatform as jest.Mock).mockReturnValue('web');
    const { sqlite, isDatabase } = createSqlite();

    await expect(copyPrebuiltDatabase(sqlite, DATABASE)).resolves.toBe(false);

    expect(isDatabase).not.toHaveBeenCalled();
  });
});
