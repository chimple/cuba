import { SqliteApiCoreBundledImport } from './SqliteApi.core.bundledImport';
import {
  CLASS,
  PROFILETYPE,
  SCHOOL,
  TABLES,
  TableTypes,
} from '../../../common/constants';
import logger from '../../../utility/logger';
import { Util } from '../../../utility/util';
import type { SqlStatement } from '../../../workers/background.worker.types';
import { runBackgroundWorkerStreamingSync } from '../../../workers/backgroundWorkerClient';
import { ServiceConfig } from '../../ServiceConfig';
import { hasLocalLessonAsset, preserveLessonAssetIds } from './lessonAssetSync';
import { measureLoginStep } from '../../../utility/loginPerformance';
export class SqliteApiCoreSync extends SqliteApiCoreBundledImport {
  [key: string]: any;
  public async uploadSchoolVisitMediaFile(params: {
    schoolId: string;
    file: File;
  }): Promise<string> {
    return this._serverApi.uploadSchoolVisitMediaFile(params);
  }
  async addProfileImages(
    id: string,
    file: File,
    profileType: PROFILETYPE,
  ): Promise<string | null> {
    return await this._serverApi.addProfileImages(id, file, profileType);
  }
  async uploadData(payload: any): Promise<boolean | null> {
    return await this._serverApi.uploadData(payload);
  }

  async migrateSchoolData(payload: { school_ids: string[] }): Promise<boolean> {
    return await this._serverApi.migrateSchoolData(payload);
  }

  protected async pullChanges(
    tableNames: TABLES[],
    isFirstSync?: boolean,
    isRefreshSync = false,
  ): Promise<{ resultRowsChanged: boolean }> {
    if (!this._db) return { resultRowsChanged: false };

    const isInitialFetch = isFirstSync;
    logger.info('?? ~ pullChanges ~ isInitialFetch:', isInitialFetch);
    const FORCE_FULL_SYNC_DATE = '2024-01-01T00:00:00.000Z';
    const LESSON_FORCE_FULL_SYNC_DATE = '2026-04-10T00:00:00.000Z';
    if (this._tablesNeedingFullSync.size > 0) {
      for (const tableName of this._tablesNeedingFullSync) {
        if (tableNames.includes(tableName as TABLES)) {
          const fullSyncDate =
            tableName === TABLES.Lesson
              ? LESSON_FORCE_FULL_SYNC_DATE
              : FORCE_FULL_SYNC_DATE;
          await this.executeQuery(
            `INSERT OR REPLACE INTO pull_sync_info (table_name, last_pulled) VALUES (?, ?)`,
            [tableName, fullSyncDate],
          );
          logger.info(`Forcing full sync for table: ${tableName}`);
        }
      }
      this._tablesNeedingFullSync.clear();
    }
    const orderedTableNames = tableNames.includes(TABLES.User)
      ? [TABLES.User, ...tableNames.filter((t) => t !== TABLES.User)]
      : [...tableNames];

    const tables = orderedTableNames.map((t) => `'${t}'`).join(', ');
    const tablePullSync = `SELECT * FROM pull_sync_info WHERE table_name IN (${tables});`;
    let lastPullTables = new Map<string, string>();
    try {
      const res = (await this._db.query(tablePullSync)).values ?? [];
      res.forEach((row: any) =>
        lastPullTables.set(row.table_name, row.last_pulled),
      );
    } catch (error) {
      logger.error('?? ~ Api ~ syncDB ~ error:', error);
      await this.createSyncTables();
    }
    let data = new Map<string, any[]>();
    if (isInitialFetch === true) {
      let attempt = 1;
      const maxAttempts = 5;
      while (true) {
        try {
          data = await measureLoginStep('sync: download initial table data', () =>
            this._serverApi.getTablesData(
              orderedTableNames,
              lastPullTables,
              isInitialFetch,
            ),
          );
          break;
        } catch (err) {
          logger.error(`? Attempt ${attempt}: getTablesData failed`, err);
          if (attempt < maxAttempts) {
            const delay = 500 * Math.pow(2, attempt);
            await new Promise((res) => setTimeout(res, delay));
            attempt += 1;
            continue;
          }
          logger.warn('? All retries failed. Truncating local tables...');
          if (!this._db) return { resultRowsChanged: false };
          const query = `PRAGMA foreign_keys=OFF;`;
          const result = await this._db.query(query);
          logger.info(result);
          for (const table of orderedTableNames) {
            const tableDel = `DELETE FROM "${table}";`;
            const res = await this._db.query(tableDel);
            logger.info(res);
          }
          const vaccum = `VACUUM;`;
          const resv = await this._db.query(vaccum);
          logger.info(resv);
          const querys = `PRAGMA foreign_keys=ON;`;
          const results = await this._db.query(querys);
          logger.info(results);
          const userWantsRetry = await this.showToastWithRetry(
            'Sync failed. Retry now?',
          );
          if (userWantsRetry) {
            logger.warn('?? Final retry triggered by user.');
            attempt = 1;
            continue;
          }
          logger.warn('? User canceled final retry.');
          return { resultRowsChanged: false };
        }
      }
    } else {
      data = await measureLoginStep('sync: download changed table data', () =>
        this._serverApi.getTablesData(
          orderedTableNames,
          lastPullTables,
          isInitialFetch,
        ),
      );
    }

    const lastPulled = new Date().toISOString();
    const syncWriteTuning = this.getSyncWriteTuning();
    const DEFAULT_DB_BATCH_SIZE = syncWriteTuning.defaultBatchSize;
    const SAFE_USER_BATCH_SIZE = syncWriteTuning.userTableBatchSize;
    const STREAM_ROWS_CHUNK = syncWriteTuning.rowsPerChunk;
    const tablesForWorker: Record<string, any[]> = {};
    const tableColumnsByName: Record<string, string[]> = {};
    const tablesWritten = new Set<string>();
    const lessonAssetCandidates = new Map<
      string,
      { lido?: string; cocos?: string }
    >();
    const tableColumnEntries = await Promise.all(
      orderedTableNames.map(async (tableName) => {
        try {
          const columns = await this.getTableColumns(tableName);
          return [tableName, columns] as const;
        } catch (error) {
          logger.error(
            `[LessonSync] Failed to read table columns table=${tableName}`,
            error,
          );
          throw error;
        }
      }),
    );
    for (const [tableName, existingColumns] of tableColumnEntries) {
      let tableData = data.get(tableName) ?? [];
      if (tableName === TABLES.Lesson) {
        try {
          tableData = await preserveLessonAssetIds(
            this._db,
            tableData,
            lessonAssetCandidates,
          );
        } catch (error) {
          logger.error(
            '[LessonSync] Failed to prepare lesson asset IDs',
            error,
          );
          throw error;
        }
        data.set(tableName, tableData);
      }
      if (tableData.length === 0) continue;
      if (!existingColumns || existingColumns.length === 0) {
        throw new Error(`No SQLite columns found for table ${tableName}`);
      }
      tablesForWorker[tableName] =
        tableName === TABLES.Lesson
          ? tableData.map((row) => {
              const {
                lido_lesson_id: _lidoLessonId,
                cocos_lesson_id: _cocosLessonId,
                previous_lido_lesson_id: _previousLidoLessonId,
                previous_cocos_lesson_id: _previousCocosLessonId,
                ...lessonMetadata
              } = row;
              return lessonMetadata;
            })
          : tableData;
      tableColumnsByName[tableName] = existingColumns;
      tablesWritten.add(tableName);
    }

    const pullSyncStatements: SqlStatement[] = orderedTableNames.map(
      (tableName) => ({
        statement:
          'INSERT OR REPLACE INTO pull_sync_info (table_name, last_pulled) VALUES (?, ?)',
        values: [tableName, lastPulled],
      }),
    );
    const isWebPlatform = this.isWebPlatform();
    let syncWriteTransactionOpen = false;
    let webStoreDirty = false;

    const beginSyncWriteTransaction = async () => {
      if (!this._db || syncWriteTransactionOpen) return;
      await this._db.beginTransaction();
      syncWriteTransactionOpen = await this.isSqliteTransactionActive();
    };

    const commitSyncWriteTransaction = async () => {
      if (!this._db || !syncWriteTransactionOpen) return;
      const isTransactionActive = await this.isSqliteTransactionActive();
      if (!isTransactionActive) {
        syncWriteTransactionOpen = false;
        webStoreDirty = false;
        return;
      }
      await this._db.commitTransaction();
      syncWriteTransactionOpen = false;
      if (isWebPlatform && webStoreDirty) {
        await this._sqlite?.saveToStore(this.DB_NAME);
        webStoreDirty = false;
      }
    };

    const rollbackSyncWriteTransaction = async () => {
      if (!this._db || !syncWriteTransactionOpen) return;
      try {
        if (await this.isSqliteTransactionActive()) {
          await this._db.rollbackTransaction();
        }
      } finally {
        syncWriteTransactionOpen = false;
        webStoreDirty = false;
      }
    };

    const writeSyncBatch = async (batch: SqlStatement[]) => {
      if (!batch.length) return;
      await this.executeSqlStatementBatch(batch, !syncWriteTransactionOpen);
      if (isWebPlatform) {
        webStoreDirty = true;
      }
    };

    const lessonAssetAvailability = new Map<
      string,
      { lido: boolean; cocos: boolean }
    >();
    await Promise.all(
      Array.from(lessonAssetCandidates.entries()).map(
        async ([lessonId, candidate]) => {
          const [lido, cocos] = await Promise.all([
            candidate.lido ? hasLocalLessonAsset(candidate.lido) : false,
            candidate.cocos ? hasLocalLessonAsset(candidate.cocos) : false,
          ]);
          lessonAssetAvailability.set(lessonId, { lido, cocos });
        },
      ),
    );
    const lessonAssetIdStatements: SqlStatement[] = [];
    for (const lesson of data.get(TABLES.Lesson) ?? []) {
      if (!lesson?.id) continue;
      const candidate = lessonAssetCandidates.get(lesson.id) ?? {};
      const availability = lessonAssetAvailability.get(lesson.id) ?? {
        lido: false,
        cocos: false,
      };
      if (availability.lido && candidate.lido) {
        lesson.previous_lido_lesson_id = candidate.lido;
      }
      if (availability.cocos && candidate.cocos) {
        lesson.previous_cocos_lesson_id = candidate.cocos;
      }
      lessonAssetIdStatements.push({
        statement: `
          UPDATE lesson
             SET previous_lido_lesson_id = CASE
                   WHEN ? = 1 AND ? IS NOT NULL THEN ?
                   ELSE previous_lido_lesson_id
                 END,
                 previous_cocos_lesson_id = CASE
                   WHEN ? = 1 AND ? IS NOT NULL THEN ?
                   ELSE previous_cocos_lesson_id
                 END,
                 lido_lesson_id = ?,
                 cocos_lesson_id = ?
           WHERE id = ?`,
        values: [
          availability.lido ? 1 : 0,
          candidate.lido ?? null,
          candidate.lido ?? null,
          availability.cocos ? 1 : 0,
          candidate.cocos ?? null,
          candidate.cocos ?? null,
          lesson.lido_lesson_id ?? null,
          lesson.cocos_lesson_id ?? null,
          lesson.id,
        ],
      });
    }
    try {
      await beginSyncWriteTransaction();
      if (lessonAssetIdStatements.length > 0) {
        await writeSyncBatch(lessonAssetIdStatements);
      }
      const teacherLeaderboardRows = tablesForWorker[TABLES.TeacherLeaderboard];
      if (teacherLeaderboardRows?.length) {
        const columns = tableColumnsByName[TABLES.TeacherLeaderboard] ?? [];
        for (const row of teacherLeaderboardRows) {
          const fields = columns.filter((column) => Object.hasOwn(row, column));
          await writeSyncBatch([
            {
              statement: `INSERT OR REPLACE INTO ${TABLES.TeacherLeaderboard} (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`,
              values: fields.map((field) => row[field]),
            },
          ]);
        }
        delete tablesForWorker[TABLES.TeacherLeaderboard];
      }
      try {
        await measureLoginStep('sync: write downloaded rows to SQLite', () =>
          runBackgroundWorkerStreamingSync(
            {
              tables: tablesForWorker,
              tableColumns: tableColumnsByName,
              defaultBatchSize: DEFAULT_DB_BATCH_SIZE,
              userTableName: TABLES.User,
              userTableBatchSize: SAFE_USER_BATCH_SIZE,
              rowsPerChunk: STREAM_ROWS_CHUNK,
            },
            async (batch) => {
              await writeSyncBatch(batch);
            },
          ),
        );
      } catch {
        await rollbackSyncWriteTransaction();
        await beginSyncWriteTransaction();
        for (const tableName of Object.keys(tablesForWorker)) {
          const existingColumns = tableColumnsByName[tableName] ?? [];
          const tableData = tablesForWorker[tableName] ?? [];
          if (!existingColumns.length || !tableData.length) continue;
          const batchSize =
            tableName === TABLES.User
              ? SAFE_USER_BATCH_SIZE
              : DEFAULT_DB_BATCH_SIZE;
          let batchQueries: SqlStatement[] = [];
          let currentFieldNames: string[] | null = null;
          let currentRows: unknown[][] = [];
          const flushBatchRows = async () => {
            if (!currentFieldNames || currentRows.length === 0) return;
            const placeholdersPerRow = `(${currentFieldNames.map(() => '?').join(', ')})`;
            const valuesPlaceholders = currentRows
              .map(() => placeholdersPerRow)
              .join(', ');
            const conflictColumns =
              tableName === TABLES.UserCampaignRewards
                ? ['campaign_id', 'student_id']
                : ['id'];
            const updateSetClause = currentFieldNames
              .filter((field) => !conflictColumns.includes(field))
              .map((field) => `${field} = excluded.${field}`)
              .join(', ');
            const conflictTarget = conflictColumns.join(', ');
            const statement = updateSetClause
              ? `
            INSERT INTO ${tableName} (${currentFieldNames.join(', ')})
            VALUES ${valuesPlaceholders}
            ON CONFLICT(${conflictTarget}) DO UPDATE SET
            ${updateSetClause}
            `
              : `
            INSERT INTO ${tableName} (${currentFieldNames.join(', ')})
            VALUES ${valuesPlaceholders}
            ON CONFLICT(${conflictTarget}) DO NOTHING;
            `;
            batchQueries.push({ statement, values: currentRows.flat() });
            currentFieldNames = null;
            currentRows = [];
            if (batchQueries.length >= batchSize) {
              await writeSyncBatch(batchQueries);
              batchQueries = [];
            }
          };
          for (const row of tableData) {
            const fieldNames = existingColumns.filter((columnName) =>
              Object.prototype.hasOwnProperty.call(row, columnName),
            );
            if (fieldNames.length === 0) continue;
            const fieldValues = fieldNames.map((field) =>
              this.normalizeSqliteValue(row[field]),
            );
            const maxRowsPerStatement = Math.max(
              Math.floor(900 / fieldNames.length),
              1,
            );
            const fieldSignature = fieldNames.join('|');
            const currentSignature = currentFieldNames?.join('|');
            if (
              currentFieldNames &&
              (currentSignature !== fieldSignature ||
                currentRows.length >= maxRowsPerStatement)
            ) {
              await flushBatchRows();
            }
            if (!currentFieldNames) currentFieldNames = fieldNames;
            currentRows.push(fieldValues);
            if (currentRows.length >= maxRowsPerStatement)
              await flushBatchRows();
          }
          await flushBatchRows();
          if (batchQueries.length > 0) await writeSyncBatch(batchQueries);
        }
      }

      await writeSyncBatch(pullSyncStatements);
      await commitSyncWriteTransaction();

      const syncedLessons = data.get(TABLES.Lesson) ?? [];
      if (syncedLessons.length > 0 && this._db) {
        const syncedLessonIds = syncedLessons
          .map((lesson) => lesson?.id)
          .filter((id): id is string => Boolean(id));
        if (syncedLessonIds.length > 0) {
          const placeholders = syncedLessonIds.map(() => '?').join(', ');
          const verification = await this._db.query(
            `SELECT id, lido_lesson_id, cocos_lesson_id,
                    previous_lido_lesson_id, previous_cocos_lesson_id
               FROM lesson
              WHERE id IN (${placeholders})`,
            syncedLessonIds,
          );
          for (const row of verification.values ?? []) {
            const incoming = syncedLessons.find(
              (lesson) => lesson?.id === row.id,
            );
            const hasAssetIdMismatch =
              incoming &&
              (incoming.lido_lesson_id !== row.lido_lesson_id ||
                incoming.cocos_lesson_id !== row.cocos_lesson_id ||
                (incoming.previous_lido_lesson_id ?? null) !==
                  (row.previous_lido_lesson_id ?? null) ||
                (incoming.previous_cocos_lesson_id ?? null) !==
                  (row.previous_cocos_lesson_id ?? null));

            if (hasAssetIdMismatch) {
              await this.executeQuery(
                `UPDATE lesson
                    SET lido_lesson_id = ?,
                        cocos_lesson_id = ?,
                        previous_lido_lesson_id = ?,
                        previous_cocos_lesson_id = ?
                  WHERE id = ?`,
                [
                  incoming.lido_lesson_id ?? null,
                  incoming.cocos_lesson_id ?? null,
                  incoming.previous_lido_lesson_id ?? null,
                  incoming.previous_cocos_lesson_id ?? null,
                  row.id,
                ],
              );
            }
          }
        }
      }
    } catch (error) {
      await rollbackSyncWriteTransaction();
      throw error;
    }

    let totalpulledRows = 0;
    for (const value of data.values()) {
      if (Array.isArray(value) && value.length > 0) {
        totalpulledRows += value.length;
      }
    }
    const pulledRowsSizeInBytes = totalpulledRows * 128;
    this.updateDebugInfo(0, totalpulledRows, pulledRowsSizeInBytes);

    if (tablesWritten.has(TABLES.RiveReward)) {
      this._cachedRewards = undefined;
    }

    const resultRowsChanged = (data.get(TABLES.Result)?.length ?? 0) > 0;
    if (!isInitialFetch && !isRefreshSync) {
      const new_school = data.get(TABLES.School);
      const school_user_data = data.get(TABLES.SchoolUser);
      const hasSelectionUpdates =
        (new_school?.length ?? 0) > 0 ||
        (school_user_data?.length ?? 0) > 0 ||
        (data.get(TABLES.Class)?.length ?? 0) > 0 ||
        (data.get(TABLES.ClassUser)?.length ?? 0) > 0;
      if ((new_school && new_school?.length > 0) || hasSelectionUpdates) {
        const localSchoolRaw = localStorage.getItem(SCHOOL);
        if (localSchoolRaw) {
          let localSchool: TableTypes<'school'>;

          try {
            localSchool = JSON.parse(localSchoolRaw);
          } catch {
            localStorage.removeItem(SCHOOL);
            return { resultRowsChanged };
          }

          const localSchoolId = localSchool?.id;
          if (!localSchoolId || !Array.isArray(school_user_data)) {
            return { resultRowsChanged };
          }

          const deletedSchoolUser = school_user_data.find(
            (entry: TableTypes<'school_user'>) =>
              entry.school_id === localSchoolId && entry.is_deleted === true,
          );

          if (deletedSchoolUser) {
            localStorage.removeItem(SCHOOL);
            localStorage.removeItem(CLASS);
          }
        }
        await this.syncDbNow(Object.values(TABLES), [
          TABLES.Assignment,
          TABLES.Assignment_user,
          TABLES.School,
          TABLES.SchoolCourse,
          TABLES.Class,
          TABLES.ClassInvite_code,
          TABLES.Result,
          TABLES.User,
          TABLES.ClassUser,
          TABLES.SchoolUser,
          TABLES.ClassCourse,
        ]);
      }

      if (hasSelectionUpdates) {
        await this.reconcileCurrentClassSelection();
      }
    }

    if (data.get(TABLES.School)?.length) await Util.updateSchStdAttb();

    return { resultRowsChanged };
  }

  async getTableColumns(tableName: string): Promise<string[] | undefined> {
    await this.ensureInitialized();
    const cachedColumns = this._tableColumnsCache.get(tableName);
    if (cachedColumns?.length) {
      return cachedColumns;
    }
    const query = `PRAGMA table_info(${tableName})`;
    const result = await this._db?.query(query);
    const columns = result?.values
      ?.map((row: any) => row.name)
      .filter((name: string | undefined): name is string => Boolean(name));
    if (columns?.length) {
      this._tableColumnsCache.set(tableName, columns);
    }
    return columns;
  }

  protected async reconcileCurrentClassSelection() {
    const currentUser = await ServiceConfig.getI().authHandler.getCurrentUser();
    const currentSchool = Util.getCurrentSchool();
    const storedClass = Util.getCurrentClass();

    if (!currentUser?.id || !currentSchool?.id) {
      return;
    }

    const classes = await this.getClassesForSchool(
      currentSchool.id,
      currentUser.id,
    );

    if (!classes.length) {
      await Util.setCurrentClass(null);
      return;
    }

    const resolvedClass = storedClass
      ? (classes.find(
          (classItem: TableTypes<'class'>) => classItem.id === storedClass.id,
        ) ?? classes[0])
      : classes[0];

    if (storedClass?.id !== resolvedClass.id) {
      await Util.setCurrentClass(resolvedClass);
    }
  }
}
