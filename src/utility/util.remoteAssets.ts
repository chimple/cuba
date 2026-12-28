import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { unzip } from 'zip2';
import {
  ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
  CHIMPLE_RIVE_STATE_MACHINE_MAX,
  DOWNLOADED_LESSON_ID,
  DOWNLOADED_LESSONS_SIZE,
  DOWNLOADING_CHAPTER_ID,
  LESSON_DOWNLOAD_SUCCESS_EVENT,
  LOCAL_BUNDLES_PATH,
  LOCAL_LESSON_BUNDLES_PATH,
  TableTypes,
} from '../common/constants';
import { getCachedGrowthBookFeatureValue } from '../growthbook/Growthbook';
import {
  getBundleZipUrlsForEnv,
  getLidoBundleZipUrlsForEnv,
  REMOTE_CONFIG_KEYS,
} from '../services/RemoteConfig';
import { StorageManager } from '../utility/storageManager';
import { LessonBundleVersionManifest } from './lessonBundleVersionManifest';
import { runBackgroundWorkerTask } from '../workers/backgroundWorkerClient';
import logger from './logger';
import { getAndroidBundlePath } from './androidBundlePath';
import { setGameUrl } from './gameUrl';
import { UtilLessonDownloads } from './util.lessonDownloads';
type LessonBundleDownloadOptions = {
  lessonId: string;
  zipUrls?: string[];
  zipUrl?: string;
  dbVersion: number;
  cacheBust?: string;
  allowParallel?: boolean;
};

type LessonBundleDownloadResult = {
  byteLength: number;
  sha256Hex?: string;
};

type LessonBundlePlugin = {
  listPackagedBundles: () => Promise<{ names: string[] }>;
  downloadAndExtract: (
    options: LessonBundleDownloadOptions,
  ) => Promise<LessonBundleDownloadResult>;
  getDownloadCapabilities?: () => Promise<{
    totalMemoryBytes: number;
    availableProcessors: number;
    lowMemory: boolean;
    cpuAvailable: boolean;
  }>;
};

type DownloadedLessonMetadata = {
  size?: number;
  sha256?: string;
  userRequestedAt?: number;
};

type LessonBundleDownloadSource = 'requested' | 'predictive';

const MAX_PARALLEL_USER_REQUESTED_DOWNLOADS = 2;
const MIN_RAM_FOR_PARALLEL_DOWNLOADS_BYTES = 4 * 1024 * 1024 * 1024;

let lessonBundlePluginInstance: LessonBundlePlugin | null = null;
type CreateFilesystem = typeof import('capacitor-fs').default;
let createFilesystemPromise: Promise<CreateFilesystem> | null = null;

const getBundleZipUrlsFallback = (
  bundleZipUrlsKey: REMOTE_CONFIG_KEYS,
): string[] =>
  bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
    ? getLidoBundleZipUrlsForEnv()
    : getBundleZipUrlsForEnv();

const mergeBundleZipUrls = (...zipUrlLists: (string[] | null | undefined)[]) =>
  Array.from(
    new Set(
      zipUrlLists.flatMap((zipUrls) =>
        Array.isArray(zipUrls) ? zipUrls.filter(Boolean) : [],
      ),
    ),
  );

export const getPredictiveBundleZipUrls = (
  bundleZipUrlsKey: REMOTE_CONFIG_KEYS = REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
): string[] => {
  const cachedBundleZipUrls = getCachedGrowthBookFeatureValue<string[] | null>(
    bundleZipUrlsKey,
    null,
  );
  const fallbackBundleZipUrls = getBundleZipUrlsFallback(bundleZipUrlsKey);
  const cachedGeneralBundleZipUrls =
    bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
      ? getCachedGrowthBookFeatureValue<string[] | null>(
          REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
          null,
        )
      : null;
  const fallbackGeneralBundleZipUrls =
    bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
      ? getBundleZipUrlsForEnv()
      : [];

  return mergeBundleZipUrls(
    cachedBundleZipUrls,
    fallbackBundleZipUrls,
    cachedGeneralBundleZipUrls,
    fallbackGeneralBundleZipUrls,
  );
};

const getLessonBundlePlugin = (): LessonBundlePlugin | null => {
  if (lessonBundlePluginInstance) {
    return lessonBundlePluginInstance;
  }
  if (typeof registerPlugin !== 'function') {
    return null;
  }
  lessonBundlePluginInstance =
    registerPlugin<LessonBundlePlugin>('LessonBundle');
  return lessonBundlePluginInstance;
};

const getCreateFilesystem = async (): Promise<CreateFilesystem> => {
  if (!createFilesystemPromise) {
    createFilesystemPromise = import('capacitor-fs')
      .then((module) => module.default)
      .catch((error) => {
        createFilesystemPromise = null;
        throw error;
      });
  }
  return createFilesystemPromise;
};

declare global {
  interface Window {
    __LIDO_COMMON_AUDIO_PATH__?: string;
  }
}

export interface HotUpdateState {
  status: string;
  progress: number;
  channel: string;
  lastChecked: string;
  lastUpdated: string;
  error: string;
  isAuto: boolean;
}
export class UtilRemoteAssets extends UtilLessonDownloads {
  public static async listPackagedBundleFiles(): Promise<string[]> {
    const plugin = getLessonBundlePlugin();
    if (!plugin) throw new Error('LessonBundle plugin unavailable.');
    return (await plugin.listPackagedBundles()).names;
  }

  static [key: string]: any;

  private static packagedLessonVersions: Record<string, number> | null = null;
  protected static async getPackagedLessonVersion(
    lessonId: string,
  ): Promise<number> {
    if (this.packagedLessonVersions === null) {
      try {
        const response = await fetch(
          `${LOCAL_LESSON_BUNDLES_PATH}lesson-bundle-versions.json`,
          { cache: 'no-store' },
        );
        this.packagedLessonVersions = response.ok
          ? ((await response.json()) as Record<string, number>)
          : {};
      } catch {
        this.packagedLessonVersions = {};
      }
    }
    return Number(this.packagedLessonVersions[lessonId] ?? 0);
  }

  protected static async runDownloadZipBundle(
    lessons: TableTypes<'lesson'>[],
    chapterId?: string,
    bundleZipUrlsKey: REMOTE_CONFIG_KEYS = REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
    zipUrl?: string,
    downloadSource: LessonBundleDownloadSource = 'requested',
    zipUrlsOverride?: string[],
  ): Promise<boolean> {
    const releaseLessonProtections: Array<() => void> = [];
    try {
      if (!Capacitor.isNativePlatform()) {
        return true;
      }
      if (zipUrl && lessons.length !== 1) return false;
      lessons
        .map((lesson) => this.getLessonBundleId(lesson))
        .filter((lessonId): lessonId is string => Boolean(lessonId))
        .forEach((lessonId) => {
          releaseLessonProtections.push(
            StorageManager.protectDownloadingLesson(lessonId),
          );
        });

      let parallelDownloadsSupported =
        lessons.length > 1 &&
        !StorageManager.hasActiveLesson() &&
        (await this.canParallelizeUserRequestedDownloads());
      for (let i = 0; i < lessons.length; ) {
        const allowParallel =
          parallelDownloadsSupported && !StorageManager.hasActiveLesson();
        const batchSize = allowParallel
          ? MAX_PARALLEL_USER_REQUESTED_DOWNLOADS
          : 1;
        const lessonsChunk = lessons.slice(i, i + batchSize);
        i += lessonsChunk.length;
        const results = await Promise.all(
          lessonsChunk.map(async (lesson) => {
            const lessonId = this.getLessonBundleId(lesson);
            if (!lessonId) {
              logger.error('[LessonDownloader] Missing bundle lesson id');
              return false;
            }

            try {
              let lessonDownloadSuccess = true;
              const androidPath = await getAndroidBundlePath();
              // 🔥 GET DB VERSION ONCE
              let dbVersion = Number(lesson.version ?? 1);

              let localVersion = 0;
              let packagedVersion = 0;

              // Predictive refreshes reuse one manifest entry per bundle so
              // they do not cross the native bridge for config/version checks
              // after the entry has been recorded.
              if (downloadSource === 'predictive') {
                const manifestVersion =
                  await LessonBundleVersionManifest.getVersion(lessonId);
                if (manifestVersion !== undefined) {
                  localVersion = manifestVersion ?? 0;
                } else {
                  try {
                    try {
                      await Filesystem.stat({
                        path: `${lessonId}/config.json`,
                        directory: Directory.External,
                      });
                    } catch {
                      await Filesystem.stat({
                        path: `${lessonId}/index.xml`,
                        directory: Directory.External,
                      });
                    }
                    localVersion = await this.getLocalLessonVersion(lessonId);
                    await LessonBundleVersionManifest.setVersion(
                      lessonId,
                      localVersion,
                    );
                  } catch {
                    await LessonBundleVersionManifest.setVersion(
                      lessonId,
                      null,
                    );
                  }
                }
              } else {
                try {
                  try {
                    await Filesystem.stat({
                      path: `${lessonId}/config.json`,
                      directory: Directory.External,
                    });
                  } catch {
                    await Filesystem.stat({
                      path: `${lessonId}/index.xml`,
                      directory: Directory.External,
                    });
                  }
                  localVersion = await this.getLocalLessonVersion(lessonId);
                } catch {
                  // Continue with packaged or remote bundle resolution.
                }
              }

              if (localVersion >= dbVersion) {
                await LessonBundleVersionManifest.setVersion(
                  lessonId,
                  localVersion,
                );
                // ✅ UP-TO-DATE → SKIP
                setGameUrl(androidPath);
                if (downloadSource === 'requested') {
                  this.markUserRequestedDownload(lessonId);
                }
                this.storeLessonIdToLocalStorage(
                  lessonId,
                  DOWNLOADED_LESSON_ID,
                );
                return true;
              }

              // ✅ KEEP THIS (local bundle fallback — IMPORTANT)
              // Packaged APK bundles are ZIP files. Live Quiz config.json is
              // inside the ZIP, not exposed as a loose asset.
              const localBundlePath =
                LOCAL_LESSON_BUNDLES_PATH + `${lessonId}.zip`;

              try {
                const response = await fetch(localBundlePath, {
                  method: 'HEAD',
                });
                packagedVersion = await this.getPackagedLessonVersion(lessonId);
                if (response.ok && packagedVersion >= dbVersion) {
                  setGameUrl(LOCAL_BUNDLES_PATH);
                  return true;
                }
              } catch {
                logger.error(
                  `[LessonDownloader] Local bundle not found, downloading...`,
                );
              }

              // 🔥 DOWNLOAD LOGIC (UNCHANGED)
              let bundleZipUrls: string[] = [];
              if (zipUrlsOverride) {
                bundleZipUrls = zipUrlsOverride;
              } else if (!zipUrl) {
                const fallbackBundleZipUrls =
                  getBundleZipUrlsFallback(bundleZipUrlsKey);
                const cachedBundleZipUrls = getCachedGrowthBookFeatureValue<
                  string[] | null
                >(bundleZipUrlsKey, null);
                const fallbackGeneralBundleZipUrls =
                  bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
                    ? getBundleZipUrlsForEnv()
                    : [];
                const cachedGeneralBundleZipUrls =
                  bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
                    ? getCachedGrowthBookFeatureValue<string[] | null>(
                        REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
                        null,
                      )
                    : null;
                bundleZipUrls =
                  bundleZipUrlsKey === REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS
                    ? mergeBundleZipUrls(
                        cachedBundleZipUrls,
                        fallbackBundleZipUrls,
                        cachedGeneralBundleZipUrls,
                        fallbackGeneralBundleZipUrls,
                      )
                    : (cachedBundleZipUrls ?? fallbackBundleZipUrls);
              }

              if (!zipUrl && bundleZipUrls.length < 1) {
                logger.error('[LessonDownloader] No remote ZIP URLs found');
                return false;
              }

              const lessonBundlePlugin = getLessonBundlePlugin();
              if (!lessonBundlePlugin) {
                logger.error(
                  '[LessonDownloader] LessonBundle plugin unavailable',
                );
                return false;
              }

              let nativeBundleResult;
              this.inFlightBundleLessonIds.add(lessonId);
              try {
                nativeBundleResult =
                  await lessonBundlePlugin.downloadAndExtract({
                    lessonId,
                    ...(zipUrl ? { zipUrl } : { zipUrls: bundleZipUrls }),
                    dbVersion,
                    allowParallel,
                  });
              } finally {
                this.inFlightBundleLessonIds.delete(lessonId);
              }

              if (!nativeBundleResult?.byteLength) {
                return false;
              }
              await LessonBundleVersionManifest.setVersion(lessonId, dbVersion);
              // ✅ KEEP ORIGINAL METADATA + EVENTS
              const lessonData = this.readDownloadedLessonMetadata();
              lessonData[lessonId] = {
                ...lessonData[lessonId],
                size: nativeBundleResult.byteLength,
                sha256: nativeBundleResult.sha256Hex || undefined,
                ...(downloadSource === 'requested'
                  ? { userRequestedAt: Date.now() }
                  : {}),
              };
              localStorage.setItem(
                DOWNLOADED_LESSONS_SIZE,
                JSON.stringify(lessonData),
              );
              setGameUrl(androidPath);
              this.storeLessonIdToLocalStorage(lessonId, DOWNLOADED_LESSON_ID);

              window.dispatchEvent(
                new CustomEvent(LESSON_DOWNLOAD_SUCCESS_EVENT, {
                  detail: { lessonId },
                }),
              );
              return lessonDownloadSuccess;
            } catch (err) {
              const errorDetails =
                err instanceof Error
                  ? {
                      name: err.name,
                      message: err.message,
                      stack: err.stack,
                      cause: err.cause,
                    }
                  : {
                      value: String(err),
                    };
              const errorSummary =
                err instanceof Error
                  ? `${err.name}: ${err.message}`
                  : String(err);
              logger.error(
                `[LessonDownloader] Error processing lesson: ${errorSummary}`,
                errorDetails,
              );
              return false;
            }
          }),
        );

        if (!results.every((r) => r === true)) {
          logger.error(
            '[LessonDownloader] Some lessons in chunk failed to download:',
            lessonsChunk.map(
              (lesson) => this.getLessonBundleId(lesson) ?? lesson.id,
            ),
          );
          return false;
        }
        if (parallelDownloadsSupported && i < lessons.length) {
          parallelDownloadsSupported =
            await this.canParallelizeUserRequestedDownloads();
        }
      }

      window.dispatchEvent(
        new CustomEvent(ALL_LESSON_DOWNLOAD_SUCCESS_EVENT, {
          detail: { chapterId },
        }),
      );

      if (chapterId) {
        this.removeLessonIdFromLocalStorage(chapterId, DOWNLOADING_CHAPTER_ID);
      }

      return true;
    } catch {
      return false;
    } finally {
      releaseLessonProtections.forEach((release) => release());
    }
  }

  private static async canParallelizeUserRequestedDownloads(): Promise<boolean> {
    if (StorageManager.hasActiveLesson()) return false;
    const plugin = getLessonBundlePlugin();
    if (!plugin?.getDownloadCapabilities) return false;
    try {
      const capabilities = await plugin.getDownloadCapabilities();
      return (
        capabilities.totalMemoryBytes > MIN_RAM_FOR_PARALLEL_DOWNLOADS_BYTES &&
        capabilities.availableProcessors > 1 &&
        !capabilities.lowMemory &&
        capabilities.cpuAvailable
      );
    } catch {
      return false;
    }
  }

  private static markUserRequestedDownload(lessonId: string): void {
    const lessonData = this.readDownloadedLessonMetadata();
    lessonData[lessonId] = {
      ...lessonData[lessonId],
      userRequestedAt: Date.now(),
    };
    localStorage.setItem(DOWNLOADED_LESSONS_SIZE, JSON.stringify(lessonData));
  }

  private static readDownloadedLessonMetadata(): Record<
    string,
    DownloadedLessonMetadata
  > {
    try {
      const metadata = JSON.parse(
        localStorage.getItem(DOWNLOADED_LESSONS_SIZE) || '{}',
      ) as Record<string, DownloadedLessonMetadata>;
      return metadata &&
        typeof metadata === 'object' &&
        !Array.isArray(metadata)
        ? metadata
        : {};
    } catch {
      return {};
    }
  }

  public static async blobToString(data: string | Blob): Promise<string> {
    if (typeof data === 'string') {
      return data;
    }

    if (data instanceof Blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result?.toString() ?? '';
          const base64 = result.split(',')[1] || '';
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(data);
      });
    }

    throw new Error('Invalid data type — expected string or Blob');
  }

  // In your this.ts file

  // ✅ Renamed and made generic

  public static async DownloadRemoteAssets(
    zipUrl: string,
    uniqueId: string,
    destinationPath: string, // e.g., 'remoteAsset'
    assetType: string, // e.g., 'Learning Path'
  ): Promise<boolean> {
    try {
      if (!Capacitor.isNativePlatform()) return true;

      const createFilesystem = await getCreateFilesystem();
      const fs = createFilesystem(Filesystem, {
        rootDir: '',
        directory: Directory.External,
      });
      const androidPath = await getAndroidBundlePath();

      // ✅ Use the dynamic destinationPath parameter
      const configPath = `${destinationPath}/config.json`;

      // Logic for reading config.json
      try {
        const res = await fetch(configPath); // ✅ Use dynamic path
        const isExists = res.ok;
        if (isExists) {
          const configFile = await Filesystem.readFile({
            path: configPath, // ✅ Use dynamic path
            directory: Directory.External,
          });

          const base64Data = await this.blobToString(configFile.data);
          const decoded = atob(base64Data);
          const config = JSON.parse(decoded);

          if (config.uniqueId === uniqueId) {
            setGameUrl(androidPath);
            return true;
          }
        }
      } catch (err) {
        logger.warn(
          `Could not read existing config for ${assetType}, proceeding with download.`,
        );
      }

      // Download and unzip
      const response = await CapacitorHttp.get({
        url: zipUrl,
        responseType: 'blob',
      });

      if (!response?.data || response.status !== 200) return false;
      let buffer: Uint8Array;
      try {
        const prepared = await runBackgroundWorkerTask(
          'PREPARE_BINARY_FROM_BASE64',
          {
            base64: response.data,
            algorithm: 'SHA-256',
          },
        );
        buffer = new Uint8Array(prepared.arrayBuffer);
      } catch (workerError) {
        logger.warn(
          `[${assetType}] Worker decode failed, falling back to main thread decode.`,
          workerError,
        );
        buffer = Uint8Array.from(atob(response.data), (c) => c.charCodeAt(0));
      }
      await unzip({
        fs,
        extractTo: '', // The zip file itself should contain the destination folder
        filepaths: ['.'],
        filter: (filepath: string) => !filepath.startsWith('dist/'),
        onProgress: (event) => {
          // ✅ Use the dynamic assetType parameter for clearer logging
          logger.info(`Unzipping ${assetType} assets:`, event.filename);
        },
        data: buffer,
      });

      // After unzip and extraction
      const configFile = await Filesystem.readFile({
        path: configPath, // ✅ Use dynamic path
        directory: Directory.External,
      });
      const decoded = atob(await this.blobToString(configFile.data));
      const config = JSON.parse(decoded);

      // Important Note: Decide if this logic applies to BOTH asset types
      if (typeof config.riveMax === 'number') {
        localStorage.setItem(
          CHIMPLE_RIVE_STATE_MACHINE_MAX,
          config.riveMax.toString(),
        );
      }
      setGameUrl(androidPath);
      return true;
    } catch (err) {
      logger.error(
        `Unexpected error in DownloadRemoteAssets for ${assetType}:`,
        err,
      );
      return false;
    }
  }
}
