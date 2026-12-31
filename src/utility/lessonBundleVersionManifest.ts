import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import logger from './logger';

const MANIFEST_PATH = 'lesson-bundle-versions.json';
const MANIFEST_SCHEMA_VERSION = 1;
const MANIFEST_WRITE_DEBOUNCE_MS = 100;

type LessonBundleVersionManifestData = {
  schemaVersion: number;
  versions: Record<string, number | null>;
};

let versions: Record<string, number | null> | null = null;
let loadPromise: Promise<Record<string, number | null>> | null = null;
let writeTimer: ReturnType<typeof setTimeout> | undefined;
let writeQueue: Promise<void> = Promise.resolve();

async function loadVersions(): Promise<Record<string, number | null>> {
  if (versions) return versions;
  if (loadPromise) return loadPromise;

  const pendingLoad = (async () => {
    let loadedVersions: Record<string, number | null> = {};
    try {
      const file = await Filesystem.readFile({
        path: MANIFEST_PATH,
        directory: Directory.External,
        encoding: Encoding.UTF8,
      });
      const manifest = JSON.parse(String(file.data)) as Partial<
        LessonBundleVersionManifestData
      >;
      if (
        manifest.schemaVersion === MANIFEST_SCHEMA_VERSION &&
        manifest.versions &&
        typeof manifest.versions === 'object' &&
        !Array.isArray(manifest.versions)
      ) {
        loadedVersions = Object.fromEntries(
          Object.entries(manifest.versions).filter(
            ([, version]) =>
              version === null ||
              (typeof version === 'number' && Number.isFinite(version)),
          ),
        ) as Record<string, number | null>;
      }
    } catch {
      // A missing or invalid manifest is bootstrapped from the existing bundle
      // files the first time each lesson is checked.
      loadedVersions = {};
    }
    versions = loadedVersions;
    return loadedVersions;
  })();
  loadPromise = pendingLoad;

  return pendingLoad;
}

function scheduleWrite(): void {
  if (writeTimer !== undefined) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = undefined;
    writeQueue = writeQueue.then(writeManifest).catch((error: unknown) => {
      logger.warn('[LessonBundleVersionManifest] Could not save manifest', {
        error,
      });
    });
  }, MANIFEST_WRITE_DEBOUNCE_MS);
}

async function writeManifest(): Promise<void> {
  const currentVersions = await loadVersions();
  const manifest: LessonBundleVersionManifestData = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    versions: currentVersions,
  };
  await Filesystem.writeFile({
    path: MANIFEST_PATH,
    directory: Directory.External,
    data: JSON.stringify(manifest),
    encoding: Encoding.UTF8,
  });
}

export class LessonBundleVersionManifest {
  /** `undefined` means not recorded; `null` means checked and absent. */
  static async getVersion(lessonId: string): Promise<number | null | undefined> {
    const currentVersions = await loadVersions();
    return Object.prototype.hasOwnProperty.call(currentVersions, lessonId)
      ? currentVersions[lessonId]
      : undefined;
  }

  static async setVersion(
    lessonId: string,
    version: number | null,
  ): Promise<void> {
    const currentVersions = await loadVersions();
    currentVersions[lessonId] = version;
    scheduleWrite();
  }

  static async removeVersion(lessonId: string): Promise<void> {
    const currentVersions = await loadVersions();
    delete currentVersions[lessonId];
    if (writeTimer !== undefined) {
      clearTimeout(writeTimer);
      writeTimer = undefined;
    }
    writeQueue = writeQueue
      .then(writeManifest)
      .catch((error: unknown) => {
        logger.warn('[LessonBundleVersionManifest] Could not save manifest', {
          error,
        });
      });
    await writeQueue;
  }

  static async flush(): Promise<void> {
    if (writeTimer !== undefined) {
      clearTimeout(writeTimer);
      writeTimer = undefined;
    }
    writeQueue = writeQueue
      .then(writeManifest)
      .catch((error: unknown) => {
        logger.warn('[LessonBundleVersionManifest] Could not save manifest', {
          error,
        });
      });
    await writeQueue;
  }
}
