// @ts-nocheck
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const arg = (name: string) => {
  const index = process.argv.indexOf(name);
  if (index >= 0) return process.argv[index + 1];
  const prefix = `${name}=`;
  return process.argv
    .find((value) => value.startsWith(prefix))
    ?.slice(prefix.length);
};
const obbArg = arg('--obb');
if (!obbArg) throw new Error('--obb is required');
const applicationId =
  arg('--application-id') ?? 'org.chimple.bahama.offlineinstaller';
const appLabel = arg('--app-label') ?? 'Chimple Offline Content';
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(applicationId))
  throw new Error(`Invalid --application-id: ${applicationId}`);
const obb = path.resolve(obbArg);
if (!(await fs.stat(obb).catch(() => false)))
  throw new Error(`OBB not found: ${obb}`);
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
  const gradle = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      gradle,
      [
        ':offline-installer:assembleDebug',
        `-PofflineInstallerApplicationId=${applicationId}`,
        `-PofflineInstallerLabel=${appLabel}`,
      ],
      {
        cwd: path.join(repoRoot, 'android'),
        stdio: 'inherit',
        shell: process.platform === 'win32',
      },
    );
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`Gradle exited with ${code}`)),
    );
  });
  const output = path.resolve(
    arg('--output') ?? path.join(repoRoot, 'offline-installer-debug.apk'),
  );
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
