import type { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { LOCAL_LESSON_BUNDLES_PATH } from '../../../common/constants';
import logger from '../../../utility/logger';
import { Util } from '../../../utility/util';

export type LessonAssetRow = Record<string, unknown>;

const ASSET_CHECK_CONCURRENCY = 10;

const hasServedZip = async (lessonId: string): Promise<boolean> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3000);
  try {
    const path = `${LOCAL_LESSON_BUNDLES_PATH}${encodeURIComponent(lessonId)}.zip`;
    return (await fetch(path, { method: 'HEAD', signal: controller.signal }))
      .ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
};

const readDownloadedFolderNames = async (): Promise<Set<string>> => {
  const { files } = await Filesystem.readdir({
    path: '',
    directory: Directory.External,
  });
  return new Set(
    files.filter((file) => file.type === 'directory').map((file) => file.name),
  );
};

const readPackagedBundleIds = async (): Promise<Set<string> | null> => {
  try {
    const names = await Util.listPackagedBundleFiles();
    if (
      !Array.isArray(names) ||
      !names.length ||
      !names.every((name) => typeof name === 'string')
    )
      return null;
    return new Set(names.map((name) => name.replace(/\.zip$/, '')));
  } catch {
    // A failed native list is unknown; preserve the original URL probe below.
    return null;
  }
};

export async function findLocalLessonAssets(
  lessonIds: string[],
): Promise<Set<string>> {
  const pendingIds = Array.from(new Set(lessonIds.filter(Boolean)));
  const found = new Set<string>();
  if (!pendingIds.length) return found;

  const [downloadedFolders, packagedIds] = Capacitor.isNativePlatform()
    ? await Promise.all([readDownloadedFolderNames(), readPackagedBundleIds()])
    : [new Set<string>(), null];

  const checkLesson = async (lessonId: string) => {
    const exists =
      Boolean(packagedIds?.has(lessonId)) ||
      (downloadedFolders.has(lessonId) &&
        (await Util.hasExternalLessonBundle(lessonId))) ||
      (packagedIds === null && (await hasServedZip(lessonId)));
    if (exists) found.add(lessonId);
  };

  for (let i = 0; i < pendingIds.length; i += ASSET_CHECK_CONCURRENCY) {
    await Promise.all(
      pendingIds.slice(i, i + ASSET_CHECK_CONCURRENCY).map(checkLesson),
    );
  }

  return found;
}

export type UnverifiedLessonAsset = {
  lessonId: string;
  column: 'previous_lido_lesson_id' | 'previous_cocos_lesson_id';
  assetId: string;
  fallbackId: string | null;
};

const RESTORE_BATCH_SIZE = 400;

export async function restoreMissingLessonAssets(
  assets: UnverifiedLessonAsset[],
  execute: (statement: string, values: unknown[]) => Promise<unknown>,
): Promise<void> {
  const found = await findLocalLessonAssets(
    assets.map((asset) => asset.assetId),
  );
  const changesSeen = new Map<string, number>();
  const restoreRounds: Map<string, UnverifiedLessonAsset[]>[] = [];
  for (const asset of assets) {
    const change = `${asset.lessonId}|${asset.column}`;
    const round = changesSeen.get(change) ?? 0;
    changesSeen.set(change, round + 1);
    if (found.has(asset.assetId)) continue;
    const groups = (restoreRounds[round] ??= new Map());
    const key = `${asset.column}|${asset.fallbackId ?? ''}`;
    const group = groups.get(key) ?? [];
    group.push(asset);
    groups.set(key, group);
  }

  for (const groups of restoreRounds) {
    for (const group of groups?.values() ?? []) {
      const { column, fallbackId } = group[0];
      for (let i = 0; i < group.length; i += RESTORE_BATCH_SIZE) {
        const batch = group.slice(i, i + RESTORE_BATCH_SIZE);
        const placeholders = batch.map(() => '?').join(', ');
        await execute(
          `UPDATE lesson SET ${column} = ? WHERE id IN (${placeholders}) AND ${column} IN (${placeholders})`,
          [
            fallbackId,
            ...batch.map((asset) => asset.lessonId),
            ...batch.map((asset) => asset.assetId),
          ],
        );
      }
    }
  }
}

export const PENDING_LESSON_CHECK_SCHEMA = `CREATE TABLE IF NOT EXISTS pending_lesson_asset_check (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id TEXT NOT NULL,
  column_name TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  fallback_id TEXT,
  UNIQUE (lesson_id, column_name, asset_id)
)`;

export const buildPendingLessonCheckStatements = (
  assets: UnverifiedLessonAsset[],
) =>
  assets.map((asset) => ({
    statement:
      'INSERT OR REPLACE INTO pending_lesson_asset_check (lesson_id, column_name, asset_id, fallback_id) VALUES (?, ?, ?, ?)',
    values: [asset.lessonId, asset.column, asset.assetId, asset.fallbackId],
  }));

export async function checkPendingLessonAssets(
  db: Pick<SQLiteDBConnection, 'query'>,
  execute: (statement: string, values: unknown[]) => Promise<unknown>,
): Promise<void> {
  const rows =
    (
      await db.query(
        'SELECT id, lesson_id, column_name, asset_id, fallback_id FROM pending_lesson_asset_check ORDER BY id DESC',
      )
    ).values ?? [];
  if (!rows.length) return;

  await restoreMissingLessonAssets(
    rows.map((row) => ({
      lessonId: row.lesson_id,
      column:
        row.column_name === 'previous_cocos_lesson_id'
          ? 'previous_cocos_lesson_id'
          : 'previous_lido_lesson_id',
      assetId: row.asset_id,
      fallbackId: row.fallback_id,
    })),
    execute,
  );

  for (let i = 0; i < rows.length; i += RESTORE_BATCH_SIZE) {
    const ids = rows.slice(i, i + RESTORE_BATCH_SIZE).map((row) => row.id);
    await execute(
      `DELETE FROM pending_lesson_asset_check WHERE id IN (${ids.map(() => '?').join(', ')})`,
      ids,
    );
  }
}

export async function preserveLessonAssetIds(
  db: SQLiteDBConnection,
  incomingLessons: LessonAssetRow[],
  assetCandidates?: Map<string, { lido?: string; cocos?: string }>,
): Promise<LessonAssetRow[]> {
  if (!incomingLessons.length) return incomingLessons;

  const lessonIds = incomingLessons
    .map((lesson) => lesson.id)
    .filter((id): id is string => typeof id === 'string' && Boolean(id));
  if (!lessonIds.length) return incomingLessons;

  const placeholders = lessonIds.map(() => '?').join(', ');
  const result = await db.query(
    `SELECT id, lido_lesson_id, cocos_lesson_id,
            previous_lido_lesson_id, previous_cocos_lesson_id
       FROM lesson
      WHERE id IN (${placeholders})`,
    lessonIds,
  );
  const localById = new Map<string, LessonAssetRow>(
    (result.values ?? []).map((row: LessonAssetRow) => [String(row.id), row]),
  );

  return Promise.all(
    incomingLessons.map(async (incoming) => {
      const incomingRowId =
        typeof incoming.id === 'string' ? incoming.id : undefined;
      const local = incomingRowId ? localById.get(incomingRowId) : undefined;
      if (!local) return incoming;

      const enriched = { ...incoming };
      for (const [currentKey, previousKey] of [
        ['lido_lesson_id', 'previous_lido_lesson_id'],
        ['cocos_lesson_id', 'previous_cocos_lesson_id'],
      ] as const) {
        const localId =
          typeof local[currentKey] === 'string' ? local[currentKey] : undefined;
        const incomingId =
          typeof incoming[currentKey] === 'string'
            ? incoming[currentKey]
            : undefined;
        const existingPreviousId =
          typeof local[previousKey] === 'string'
            ? local[previousKey]
            : undefined;

        if (existingPreviousId) enriched[previousKey] = existingPreviousId;
        if (incomingRowId && localId && incomingId !== localId) {
          const candidate = assetCandidates?.get(incomingRowId) ?? {};
          if (currentKey === 'lido_lesson_id') candidate.lido = localId;
          else candidate.cocos = localId;
          assetCandidates?.set(incomingRowId, candidate);
        }
      }
      return enriched;
    }),
  );
}
