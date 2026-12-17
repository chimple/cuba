/**
 * Build separate course OBBs and installer APKs:
 * npx ts-node scripts/build-course-installers.ts --language=en --course_ids="COURSE_ID_1,COURSE_ID_2" --output="C:\\course-installers" --skip-missing
 * Add --combined to create one package for all supplied courses.
 * Add --max-size-mb=2100 to split packages at the requested size.
 * Add --name="my-course" to use a custom installer APK name.
 */
import JSZip from 'jszip';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

type Row = Record<string, any>;
type Table = {
  name: string;
  schema: { column: string }[];
  values?: unknown[][];
};
type ImportJson = { tables: Table[] };
type Bundle = { id: string; data: Buffer; source: string; lesson: Row };

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env.local'), override: true });
const remoteBases = [
  'https://pub-9d27d46558f64e93a979827424d3e766.r2.dev/',
  'https://chimple-bundles.web.app/',
  'https://cuba-stage-zip-bundle.web.app/',
  'https://cdn.jsdelivr.net/gh/chimple/chimple-zips@main/',
  'https://raw.githubusercontent.com/chimple/chimple-zips/main/',
];
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  if (i >= 0) return process.argv[i + 1];
  return process.argv
    .find((v) => v.startsWith(`${name}=`))
    ?.slice(name.length + 1);
};
const flag = (name: string) => process.argv.includes(name);
const rows = <T extends Row>(data: ImportJson, name: string): T[] => {
  const table = data.tables.find((t) => t.name === name);
  if (!table) return [];
  return (table.values ?? []).map(
    (values) =>
      Object.fromEntries(
        table.schema.map((column, i) => [column.column, values[i]]),
      ) as T,
  );
};
const active = (row: Row) =>
  row.is_deleted === false ||
  row.is_deleted === 0 ||
  row.is_deleted === '0' ||
  row.is_deleted == null;

type SupabaseRow = Record<string, unknown>;
type PullSyncInfoRow = { table_name: string; last_pulled: string };
const liveMetadataTables = [
  'course',
  'chapter',
  'chapter_lesson',
  'lesson',
  'skill_lesson',
  'subject_lesson',
] as const;
const offlineGraphTables = [
  'framework',
  'domain',
  'competency',
  'outcome',
  'skill',
  'skill_lesson',
  'skill_relation',
  'subject_lesson',
] as const;

const sortedRows = (values: unknown[][]): unknown[][] =>
  [...values].sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b)),
  );

const canonicalImportJson = (value: ImportJson): string =>
  JSON.stringify({
    ...value,
    tables: [...value.tables]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((table) => ({ ...table, values: sortedRows(table.values ?? []) })),
  });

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

const mergeSupabaseRows = (table: Table, rowsToMerge: SupabaseRow[]): void => {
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
  for (const row of rowsToMerge) {
    const values = columns.map((column) => toImportValue(row[column], column));
    if (values[idIndex] != null) rowsById.set(String(values[idIndex]), values);
  }
  table.values = sortedRows([...rowsById.values()]);
};

const updatePullSyncInfo = (
  data: ImportJson,
  tableNames: readonly string[],
  syncStartedAt: string,
): void => {
  const table = data.tables.find(
    (candidate) => candidate.name === 'pull_sync_info',
  );
  if (!table)
    throw new Error('import.json is missing table schema: pull_sync_info');
  const tableNameIndex = table.schema.findIndex(
    (column) => column.column === 'table_name',
  );
  const lastPulledIndex = table.schema.findIndex(
    (column) => column.column === 'last_pulled',
  );
  if (tableNameIndex < 0 || lastPulledIndex < 0)
    throw new Error(
      'import.json pull_sync_info table must contain table_name and last_pulled columns',
    );
  const rowsByTable = new Map<string, unknown[]>();
  for (const row of table.values ?? []) {
    if (typeof row[tableNameIndex] === 'string')
      rowsByTable.set(String(row[tableNameIndex]), row);
  }
  for (const tableName of tableNames) {
    const row =
      rowsByTable.get(tableName) ??
      Array.from({ length: table.schema.length }, () => null);
    row[tableNameIndex] = tableName;
    row[lastPulledIndex] = syncStartedAt;
    rowsByTable.set(tableName, row);
  }
  table.values = sortedRows([...rowsByTable.values()]);
};

const validateGeneratedImportJson = (data: ImportJson): void => {
  for (const tableName of offlineGraphTables) {
    if (!data.tables.some((table) => table.name === tableName))
      throw new Error(
        `import.json is missing offline PAL/assessment table: ${tableName}`,
      );
  }
  const refreshed = new Set<string>(liveMetadataTables);
  for (const table of data.tables) {
    if (!refreshed.has(table.name)) continue;
    const columnCount = table.schema.length;
    const idIndex = table.schema.findIndex((column) => column.column === 'id');
    const ids = new Set<unknown>();
    for (const row of table.values ?? []) {
      if (row.length !== columnCount)
        throw new Error(
          `Generated import.json table ${table.name} has an invalid row length`,
        );
      if (idIndex >= 0 && row[idIndex] != null) {
        if (ids.has(row[idIndex]))
          throw new Error(
            `Generated import.json table ${table.name} contains duplicate id ${String(row[idIndex])}`,
          );
        ids.add(row[idIndex]);
      }
    }
  }
};

async function syncImportJson(
  existing: ImportJson,
  language: string,
  courseIds: string[],
  importPath: string,
): Promise<ImportJson> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey)
    throw new Error(
      'Supabase credentials are required in .env.local (VITE_SUPABASE_URL and VITE_SUPABASE_SERVICE_ROLE_KEY).',
    );
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const generated: ImportJson = {
    ...existing,
    tables: existing.tables.map((table) => ({
      ...table,
      values: table.values ? [...table.values] : table.values,
    })),
  };
  const syncStartedAt = new Date().toISOString();
  const pullRows = rows<PullSyncInfoRow>(generated, 'pull_sync_info');
  const lastPulledByTable = new Map(
    pullRows.map((row) => [row.table_name, row.last_pulled]),
  );
  console.log(
    `[COURSE_INSTALLER][SUPABASE] Syncing metadata for language=${language} courses=${courseIds.join(',')}`,
  );
  for (const tableName of liveMetadataTables) {
    const table = generated.tables.find(
      (candidate) => candidate.name === tableName,
    );
    if (!table)
      throw new Error(`import.json is missing table schema: ${tableName}`);
    const candidate = lastPulledByTable.get(tableName);
    const lastPulled =
      candidate && !Number.isNaN(Date.parse(candidate)) ? candidate : undefined;
    const changedRows = await fetchSupabaseRows(
      client,
      tableName,
      table.values?.length && lastPulled ? lastPulled : undefined,
      syncStartedAt,
    );
    if (lastPulled && table.values?.length) {
      mergeSupabaseRows(table, changedRows);
      console.log(
        `[COURSE_INSTALLER][SUPABASE] ${tableName}: ${changedRows.length} changed rows`,
      );
    } else {
      const columns = table.schema.map((column) => column.column);
      table.values = sortedRows(
        changedRows.map((row) =>
          columns.map((column) => toImportValue(row[column], column)),
        ),
      );
      console.log(
        `[COURSE_INSTALLER][SUPABASE] ${tableName}: ${changedRows.length} rows (full refresh)`,
      );
    }
  }
  updatePullSyncInfo(generated, liveMetadataTables, syncStartedAt);
  if (
    !rows<Row>(generated, 'language').some(
      (row) =>
        active(row) &&
        String(row.code).toLowerCase() === language.toLowerCase(),
    )
  )
    throw new Error(
      `Language code not found in Production Supabase: ${language}`,
    );
  validateGeneratedImportJson(generated);
  if (canonicalImportJson(existing) === canonicalImportJson(generated)) {
    console.log(
      '[COURSE_INSTALLER][SUPABASE] Metadata unchanged; import.json was not rewritten.',
    );
    return generated;
  }
  const tempPath = `${importPath}.tmp`;
  await fs.writeFile(
    tempPath,
    `${JSON.stringify(generated, null, 2)}\n`,
    'utf8',
  );
  JSON.parse(await fs.readFile(tempPath, 'utf8'));
  await fs.copyFile(tempPath, importPath);
  await fs.rm(tempPath, { force: true });
  console.log(
    '[COURSE_INSTALLER][SUPABASE] Metadata changed; import.json was updated.',
  );
  return generated;
}
const bundleId = (lesson: Row) =>
  lesson.lido_lesson_id ?? lesson.cocos_lesson_id ?? null;
const fileSafeName = (value: string) =>
  value
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'course';

async function downloadBundle(id: string, localRoot: string) {
  try {
    return {
      data: await fs.readFile(path.join(localRoot, `${id}.zip`)),
      source: 'local',
    };
  } catch {}
  for (const base of remoteBases)
    try {
      const response = await fetch(new URL(`${id}.zip`, base));
      if (response.ok)
        return {
          data: Buffer.from(await response.arrayBuffer()),
          source: base,
        };
    } catch {}
  return null;
}
const rootFor = (names: string[]) => {
  if (names.includes('index.xml') || names.includes('config.json')) return '';
  const roots = [...new Set(names.map((n) => n.split('/')[0]))];
  return roots.length === 1 &&
    (names.includes(`${roots[0]}/index.xml`) ||
      names.includes(`${roots[0]}/config.json`))
    ? `${roots[0]}/`
    : '';
};
async function stripCode(data: Buffer) {
  const input = await JSZip.loadAsync(data);
  const files = Object.values(input.files).filter((file) => !file.dir);
  const root = rootFor(files.map((file) => file.name.replace(/\\/g, '/')));
  const output = new JSZip();
  for (const file of files) {
    const name = file.name.replace(/\\/g, '/');
    const relative = root ? name.slice(root.length) : name;
    if (
      !relative ||
      relative.startsWith('../') ||
      relative.startsWith('dist/') ||
      /^code(?:\/|$)/i.test(relative)
    )
      continue;
    output.file(relative, await file.async('nodebuffer'));
  }
  if (!output.file('index.xml') && !output.file('config.json'))
    throw new Error(`Bundle has no entry point after stripping code`);
  return output.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

function resolveCourse(data: ImportJson, courseId: string, language: string) {
  const course = rows<Row>(data, 'course').find(
    (r) => String(r.id) === courseId && active(r),
  );
  if (!course) throw new Error(`Course not found: ${courseId}`);
  const languageId =
    rows<Row>(data, 'language').find((r) => r.code === language && active(r))
      ?.id ?? null;
  const chapters = rows<Row>(data, 'chapter').filter(
    (r) => String(r.course_id) === courseId && active(r),
  );
  const chapterIds = new Set(chapters.map((r) => String(r.id)));
  const chapterLessons = rows<Row>(data, 'chapter_lesson').filter(
    (r) =>
      chapterIds.has(String(r.chapter_id)) &&
      active(r) &&
      (!languageId ||
        r.language_id == null ||
        String(r.language_id) === String(languageId)),
  );
  const subjectId = course.subject_id ? String(course.subject_id) : null;
  const subjectLessons = rows<Row>(data, 'subject_lesson').filter(
    (r) =>
      active(r) &&
      subjectId &&
      String(r.subject_id) === subjectId &&
      (!course.framework_id ||
        !r.framework_id ||
        String(r.framework_id) === String(course.framework_id)),
  );
  const frameworkId = course.framework_id ? String(course.framework_id) : null;
  const domains = rows<Row>(data, 'domain').filter(
    (r) =>
      active(r) &&
      frameworkId &&
      String(r.framework_id) === frameworkId &&
      (!subjectId || String(r.subject_id) === subjectId),
  );
  const domainIds = new Set(domains.map((r) => String(r.id)));
  const competencies = rows<Row>(data, 'competency').filter(
    (r) => active(r) && domainIds.has(String(r.domain_id)),
  );
  const competencyIds = new Set(competencies.map((r) => String(r.id)));
  const outcomes = rows<Row>(data, 'outcome').filter(
    (r) => active(r) && competencyIds.has(String(r.competency_id)),
  );
  const outcomeIds = new Set(outcomes.map((r) => String(r.id)));
  const skills = rows<Row>(data, 'skill').filter(
    (r) => active(r) && outcomeIds.has(String(r.outcome_id)),
  );
  const skillIds = new Set(skills.map((r) => String(r.id)));
  const skillLessons = rows<Row>(data, 'skill_lesson').filter(
    (r) => active(r) && skillIds.has(String(r.skill_id)),
  );
  const skillRelations = rows<Row>(data, 'skill_relation').filter(
    (r) =>
      active(r) &&
      (skillIds.has(String(r.source_skill_id)) ||
        skillIds.has(String(r.target_skill_id))),
  );
  const lessonIds = new Set<string>([
    ...chapterLessons.map((r) => String(r.lesson_id)),
    ...subjectLessons.map((r) => String(r.lesson_id)),
    ...skillLessons.map((r) => String(r.lesson_id)),
  ]);
  const lessons = rows<Row>(data, 'lesson').filter(
    (r) => active(r) && lessonIds.has(String(r.id)),
  );
  return {
    course,
    chapters,
    chapterLessons,
    subjectLessons,
    lessons,
    framework: rows<Row>(data, 'framework').filter(
      (r) => active(r) && frameworkId && String(r.id) === frameworkId,
    ),
    domains,
    competencies,
    outcomes,
    skills,
    skillLessons,
    skillRelations,
  };
}

async function buildInstaller(
  obb: string,
  output: string,
  applicationId: string,
  appLabel: string,
) {
  const assetsDir = path.join(
    repoRoot,
    'android',
    'offline-installer',
    'src',
    'main',
    'assets',
  );
  const embedded = path.join(assetsDir, 'offline-content.obb');
  await fs.mkdir(assetsDir, { recursive: true });
  await fs.copyFile(obb, embedded);
  try {
    await new Promise<void>((resolve, reject) => {
      const command =
        process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
      const child = spawn(command, [':offline-installer:assembleDebug'], {
        cwd: path.join(repoRoot, 'android'),
        stdio: 'inherit',
        shell: process.platform === 'win32',
        env: {
          ...process.env,
          ORG_GRADLE_PROJECT_offlineInstallerApplicationId: applicationId,
          ORG_GRADLE_PROJECT_offlineInstallerLabel: appLabel,
        },
      });
      child.on('error', reject);
      child.on('exit', (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`Gradle exited with ${code}`)),
      );
    });
    await fs.copyFile(
      path.join(
        repoRoot,
        'android',
        'offline-installer',
        'build',
        'outputs',
        'apk',
        'debug',
        'offline-installer-debug.apk',
      ),
      output,
    );
    console.log(`Created ${output}`);
  } finally {
    await fs.rm(embedded, { force: true });
  }
}

async function createPackage(
  data: ImportJson,
  courseIds: string[],
  modeName: string,
  language: string,
  maxPartMb: number | null,
  outputDir: string,
  localRoot: string,
  skipMissing: boolean,
  buildInstallers: boolean,
  customName: string | null,
  nameSuffix = '',
) {
  const resolved = courseIds.map((id) => resolveCourse(data, id, language));
  const courses = resolved.map((r) => r.course);
  const allLessons = [
    ...new Map(
      resolved.flatMap((r) => r.lessons).map((r) => [String(r.id), r]),
    ).values(),
  ];
  const bundles: Bundle[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const lesson of allLessons) {
    const id = bundleId(lesson);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const raw = await downloadBundle(id, localRoot);
    if (!raw) {
      if (!skipMissing)
        throw new Error(`No ZIP found locally or remotely for ${id}`);
      missing.push(id);
      continue;
    }
    bundles.push({
      id,
      data: await stripCode(raw.data),
      source: raw.source,
      lesson,
    });
    console.log(`Prepared ${id}`);
  }
  if (!bundles.length)
    throw new Error(`No lesson bundles prepared for ${modeName}`);
  const parts: Bundle[][] = [];
  let current: Bundle[] = [];
  let bytes = 0;
  for (const b of bundles) {
    if (
      maxPartMb &&
      current.length &&
      bytes + b.data.length > maxPartMb * 1024 * 1024
    ) {
      parts.push(current);
      current = [];
      bytes = 0;
    }
    current.push(b);
    bytes += b.data.length;
  }
  if (current.length) parts.push(current);
  for (let i = 0; i < parts.length; i++) {
    const partId = `${modeName}-part-${String(i + 1).padStart(3, '0')}`;
    const part = parts[i];
    const ids = new Set(part.map((b) => b.id));
    const metadata = {
      upsert: true,
      courses,
      ...Object.fromEntries(
        [
          'chapters',
          'chapterLessons',
          'subjectLessons',
          'lessons',
          'framework',
          'domains',
          'competencies',
          'outcomes',
          'skills',
          'skillLessons',
          'skillRelations',
        ].map((key) => [
          key,
          [
            ...new Map(
              resolved
                .flatMap((r) => r[key as keyof typeof r] as Row[])
                .filter((row) =>
                  !row || key === 'lessons'
                    ? !row || ids.has(bundleId(row))
                    : true,
                )
                .map((row) => [String(row?.id ?? JSON.stringify(row)), row]),
            ).values(),
          ],
        ]),
      ),
    };
    const zip = new JSZip();
    for (const b of part) zip.file(`lessons/${b.id}.zip`, b.data);
    zip.file(
      'manifest.json',
      JSON.stringify(
        {
          format: 'chimple.offline-content.v1',
          partId,
          courseIds,
          lessons: part.map((b) => ({
            lessonId: b.lesson.id,
            bundleId: b.id,
            source: b.source,
          })),
        },
        null,
        2,
      ),
    );
    zip.file(
      'curriculum.json',
      JSON.stringify(
        { partId, mode: modeName, palUpsert: true, ...metadata },
        null,
        2,
      ),
    );
    const obb = path.join(outputDir, `${partId}.obb`);
    await fs.writeFile(
      obb,
      await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }),
    );
    console.log(`Created ${obb}`);
    if (buildInstallers) {
      const courseName =
        courses.length === 1 ? String(courses[0].name ?? modeName) : modeName;
      const baseName = customName
        ? fileSafeName(customName)
        : fileSafeName(courseName);
      const installerName = `${baseName}${nameSuffix}-part-${String(i + 1).padStart(3, '0')}-installer-debug.apk`;
      const installerLabel = customName
        ? `${customName} part ${i + 1}`
        : `Chimple Offline - ${courseName} part ${i + 1}`;
      await buildInstaller(
        obb,
        path.join(outputDir, installerName),
        `org.chimple.bahama.offlineinstaller.${partId
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '_')}`,
        installerLabel,
      );
    }
  }
  if (missing.length)
    console.warn(`Skipped missing bundle(s): ${missing.join(', ')}`);
}

async function main() {
  const courseIds = (arg('--course_ids') ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  if (!courseIds.length) throw new Error('--course_ids is required');
  const language = arg('--language') ?? 'en';
  const importPath = path.resolve(
    arg('--import') ?? path.join(repoRoot, 'public/databases/import.json'),
  );
  const existing = JSON.parse(
    await fs.readFile(importPath, 'utf8'),
  ) as ImportJson;
  const data = await syncImportJson(existing, language, courseIds, importPath);
  const outputDir = path.resolve(
    arg('--output') ?? path.join(repoRoot, 'course-installers'),
  );
  const localRoot = path.resolve(arg('--zip-source') ?? 'D:\\chimple-zips');
  const max = arg('--max-size-mb');
  const maxPartMb = max ? Number(max) : null;
  const skipMissing = flag('--skip-missing');
  const buildInstallers = !flag('--no-installers');
  const customName = arg('--name')?.trim() || null;
  await fs.mkdir(outputDir, { recursive: true });
  if (flag('--combined'))
    await createPackage(
      data,
      courseIds,
      'combined',
      language,
      maxPartMb,
      outputDir,
      localRoot,
      skipMissing,
      buildInstallers,
      customName,
    );
  else
    for (const courseId of courseIds)
      await createPackage(
        data,
        [courseId],
        `course-${courseId}`,
        language,
        maxPartMb,
        outputDir,
        localRoot,
        skipMissing,
        buildInstallers,
        customName,
        courseIds.length > 1 ? `-${fileSafeName(courseId).slice(0, 8)}` : '',
      );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
