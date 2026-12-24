/**
 * Incrementally update public/databases/import.json from Supabase.
 *
 * A table is synced when it has a row in pull_sync_info. Run from cuba/:
 *   npx ts-node scripts/update-import-json-from-supabase.ts
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type Column = { column: string };
type Table = { name: string; schema: Column[]; values?: unknown[][] };
type ImportJson = { tables: Table[] };
type SupabaseRow = Record<string, unknown>;
type PullSyncInfoRow = { table_name: string; last_pulled: string | null };

const tablesToSync = new Set([
  'course',
  'chapter',
  'chapter_lesson',
  'lesson',
  'skill_lesson',
  'subject_lesson',
  'subject',
  'grade',
  'framework',
  'domain',
  'competency',
  'outcome',
  'skill',
  'skill_relation',
]);

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const importPath = path.join(repoRoot, 'public', 'databases', 'import.json');
dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env.local'), override: true });

const sortedRows = (values: unknown[][]): unknown[][] =>
  [...values].sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b)),
  );

const toImportValue = (value: unknown, column: string): unknown => {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' && value.trim().toLowerCase() === 'null')
    return null;
  if (value && typeof value === 'object') return JSON.stringify(value);
  if (column === 'is_deleted' && typeof value === 'string') {
    if (value.toLowerCase() === 'true') return 1;
    if (value.toLowerCase() === 'false') return 0;
  }
  return value ?? null;
};

const fetchSupabaseRows = async (
  client: SupabaseClient,
  tableName: string,
  lastPulled: string | undefined,
  syncStartedAt: string,
): Promise<SupabaseRow[]> => {
  const pageSize = 1000;
  const result: SupabaseRow[] = [];
  for (let offset = 0; ; offset += pageSize) {
    let query = client
      .from(tableName)
      .select('*')
      .order('id', { ascending: true });
    if (lastPulled) {
      query = query
        .gt('updated_at', lastPulled)
        .lte('updated_at', syncStartedAt);
    }
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error)
      throw new Error(`Supabase ${tableName} query failed: ${error.message}`);
    const page = (data ?? []) as SupabaseRow[];
    result.push(...page);
    if (page.length < pageSize) break;
  }
  return result;
};

const mergeSupabaseRows = (table: Table, rows: SupabaseRow[]): void => {
  const columns = table.schema.map((column) => column.column);
  const idIndex = columns.indexOf('id');
  if (idIndex < 0)
    throw new Error(
      `Incremental Supabase sync requires an id column: ${table.name}`,
    );
  const rowsById = new Map<string, unknown[]>();
  for (const row of table.values ?? []) {
    if (row[idIndex] != null) rowsById.set(String(row[idIndex]), row);
  }
  for (const row of rows) {
    const values = columns.map((column) => toImportValue(row[column], column));
    if (values[idIndex] != null) rowsById.set(String(values[idIndex]), values);
  }
  table.values = sortedRows([...rowsById.values()]);
};

const updatePullSyncInfo = (
  table: Table,
  tableNames: string[],
  syncStartedAt: string,
): void => {
  const nameIndex = table.schema.findIndex(
    (column) => column.column === 'table_name',
  );
  const pulledIndex = table.schema.findIndex(
    (column) => column.column === 'last_pulled',
  );
  if (nameIndex < 0 || pulledIndex < 0) {
    throw new Error(
      'pull_sync_info must contain table_name and last_pulled columns',
    );
  }
  for (const row of table.values ?? []) {
    if (
      typeof row[nameIndex] === 'string' &&
      tableNames.includes(row[nameIndex] as string)
    ) {
      row[pulledIndex] = syncStartedAt;
    }
  }
  table.values = sortedRows(table.values ?? []);
};

async function main(): Promise<void> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Set VITE_SUPABASE_URL and VITE_SUPABASE_SERVICE_ROLE_KEY in cuba/.env.local',
    );
  }
  const importJson = JSON.parse(
    await fs.readFile(importPath, 'utf8'),
  ) as ImportJson;
  const syncTable = importJson.tables.find(
    (table) => table.name === 'pull_sync_info',
  );
  if (!syncTable)
    throw new Error('import.json is missing table: pull_sync_info');
  const columns = syncTable.schema.map((column) => column.column);
  const nameIndex = columns.indexOf('table_name');
  const pulledIndex = columns.indexOf('last_pulled');
  if (nameIndex < 0 || pulledIndex < 0) {
    throw new Error(
      'pull_sync_info must contain table_name and last_pulled columns',
    );
  }
  const tracked = (syncTable.values ?? [])
    .map((row) => ({
      table_name: row[nameIndex],
      last_pulled: row[pulledIndex],
    }))
    .filter(
      (row): row is PullSyncInfoRow =>
        typeof row.table_name === 'string' && tablesToSync.has(row.table_name),
    );
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const syncStartedAt = new Date().toISOString();
  const synced: string[] = [];
  for (const info of tracked) {
    const table = importJson.tables.find(
      (candidate) => candidate.name === info.table_name,
    );
    if (!table) {
      console.warn(
        `Skipping ${info.table_name}: table is not defined in import.json`,
      );
      continue;
    }
    if (!table.schema.some((column) => column.column === 'updated_at')) {
      console.warn(
        `Skipping ${info.table_name}: schema has no updated_at column`,
      );
      continue;
    }
    if (!table.schema.some((column) => column.column === 'id')) {
      console.warn(`Skipping ${info.table_name}: schema has no id column`);
      continue;
    }
    const lastPulled =
      info.last_pulled && !Number.isNaN(Date.parse(info.last_pulled))
        ? info.last_pulled
        : undefined;
    const hasRows = (table.values?.length ?? 0) > 0;
    const changedRows = await fetchSupabaseRows(
      client,
      info.table_name,
      hasRows ? lastPulled : undefined,
      syncStartedAt,
    );
    if (hasRows && lastPulled) {
      mergeSupabaseRows(table, changedRows);
    } else {
      const schemaColumns = table.schema.map((column) => column.column);
      table.values = sortedRows(
        changedRows.map((row) =>
          schemaColumns.map((column) => toImportValue(row[column], column)),
        ),
      );
    }
    synced.push(info.table_name);
    console.log(`${info.table_name}: ${changedRows.length} rows fetched`);
  }
  updatePullSyncInfo(syncTable, synced, syncStartedAt);
  const tempPath = `${importPath}.tmp`;
  await fs.writeFile(
    tempPath,
    `${JSON.stringify(importJson, null, 2)}\n`,
    'utf8',
  );
  JSON.parse(await fs.readFile(tempPath, 'utf8'));
  await fs.copyFile(tempPath, importPath);
  await fs.rm(tempPath, { force: true });
  console.log(
    `Updated ${path.relative(repoRoot, importPath)}; synced ${synced.length} tracked tables.`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
