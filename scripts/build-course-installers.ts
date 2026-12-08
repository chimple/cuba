/**
 * Build separate course OBBs and installer APKs:
 * npx ts-node scripts/build-course-installers.ts --language=en --course_ids="COURSE_ID_1,COURSE_ID_2" --output="C:\\course-installers" --skip-missing
 * Add --combined to create one package for all supplied courses.
 * Add --max-size-mb=2100 to split packages at the requested size.
 */
import JSZip from 'jszip';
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
      const installerName = `${fileSafeName(courseName)}-part-${String(i + 1).padStart(3, '0')}-installer-debug.apk`;
      await buildInstaller(
        obb,
        path.join(outputDir, installerName),
        `org.chimple.bahama.offlineinstaller.${partId
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '_')}`,
        `Chimple Offline - ${courseName} part ${i + 1}`,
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
  const data = JSON.parse(
    await fs.readFile(
      path.resolve(
        arg('--import') ?? path.join(repoRoot, 'public/databases/import.json'),
      ),
      'utf8',
    ),
  ) as ImportJson;
  const language = arg('--language') ?? 'en';
  const outputDir = path.resolve(
    arg('--output') ?? path.join(repoRoot, 'course-installers'),
  );
  const localRoot = path.resolve(arg('--zip-source') ?? 'D:\\chimple-zips');
  const max = arg('--max-size-mb');
  const maxPartMb = max ? Number(max) : null;
  const skipMissing = flag('--skip-missing');
  const buildInstallers = !flag('--no-installers');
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
      );
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
