import { SQLiteConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import logger from '../../../utility/logger';

export const PREBUILT_COPY_PENDING_KEY = 'prebuilt_database_copy_pending';

const databaseExists = async (
  sqlite: SQLiteConnection,
  databaseName: string,
): Promise<boolean> => (await sqlite.isDatabase(databaseName)).result !== false;

export const copyPrebuiltDatabase = async (
  sqlite: SQLiteConnection,
  databaseName: string,
): Promise<boolean> => {
  if (Capacitor.getPlatform() !== 'android') return false;

  let interrupted = false;
  try {
    interrupted =
      (await Preferences.get({ key: PREBUILT_COPY_PENDING_KEY })).value ===
      'true';
    if (!interrupted && (await databaseExists(sqlite, databaseName))) {
      return false;
    }
    await Preferences.set({ key: PREBUILT_COPY_PENDING_KEY, value: 'true' });
  } catch (error) {
    logger.warn('SqliteApi could not check for a prebuilt database.', error);
    return false;
  }

  try {
    await sqlite.copyFromAssets(interrupted);
  } catch (error) {
    if (await databaseExists(sqlite, databaseName)) throw error;
    await Preferences.remove({ key: PREBUILT_COPY_PENDING_KEY });
    logger.warn(
      'SqliteApi found no usable prebuilt database. Falling back to import.json.',
      error,
    );
    return false;
  }

  await Preferences.remove({ key: PREBUILT_COPY_PENDING_KEY });
  return true;
};
