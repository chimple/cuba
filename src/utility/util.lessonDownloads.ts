import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  CURRENT_STUDENT,
  TableTypes,
  PortPlugin,
  SOUND,
  MUSIC,
  DOWNLOADED_LESSON_ID,
  GAME_URL,
  LOCAL_BUNDLES_PATH,
} from '../common/constants';
import { Chapter as curriculamInterfaceChapter } from '../interface/curriculumInterfaces';
import { GUIDRef } from '../interface/modelInterfaces';
import { ServiceConfig } from '../services/ServiceConfig';
import { SqliteApi } from '../services/api/SqliteApi';
import { REMOTE_CONFIG_KEYS } from '../services/RemoteConfig';
import { StorageManager } from './storageManager';
import { LessonBundleTaskQueue } from './lessonBundleTaskQueue';
import logger from './logger';
import { getAndroidBundlePath } from './androidBundlePath';

type OfflineContentPlugin = {
  extractLesson(options: { bundleId: string }): Promise<{ extracted: boolean }>;
  getImportedMetadata(): Promise<{
    files?: Array<{
      name?: string;
      modified?: number;
      size?: number;
      metadata?: Record<string, unknown>;
    }>;
  }>;
  getImportedLessonIds?(): Promise<{ lessonIds?: string[] }>;
};
const offlineContentPlugin =
  registerPlugin<OfflineContentPlugin>('OfflineContent');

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

export class UtilLessonDownloads {
  static [key: string]: any;
  public static port: PortPlugin;

  protected static inFlightBundleLessonIds = new Set<string>();

  static TIME_LIMIT = 25 * 60;

  static LAST_MODAL_SHOWN_KEY = 'lastModalShown';

  // Normalize GrowthBook attributes that may come as a scalar or array into a consistent array.

  public static normalizeGrowthbookArrayAttribute<T>(
    value: T | T[] | null | undefined,
  ): T[] {
    if (Array.isArray(value)) {
      return value;
    }
    return value ? [value] : [];
  }

  public static async getNextLessonFromGivenChapter(
    chapters: curriculamInterfaceChapter[],
    currentChapterId: string,
    currentLessonId: string,
    ChapterDetail: curriculamInterfaceChapter | undefined,
  ): Promise<TableTypes<'lesson'> | undefined> {
    const api = ServiceConfig.getI().apiHandler;
    const currentChapter = ChapterDetail;
    const currentStudentDocId: string = this.getCurrentStudent()?.id || '';

    if (!currentChapter) return undefined;
    let currentLessonIndex = -1;

    const cChapter = await api.getLessonsForChapter(currentChapter.id);

    for (let i = 0; i < cChapter.length - 1; i++) {
      const currentLesson = cChapter[i];
      if (currentLesson.id === currentLessonId) {
        currentLessonIndex = i;
        break;
      }
    }

    if (
      currentLessonIndex >= 0 &&
      currentLessonIndex < currentChapter.lessons.length - 1
    ) {
      let nextLesson = currentChapter.lessons[currentLessonIndex + 1];
      let lessonId = nextLesson.id;
      let studentResult:
        | { [lessonDocId: string]: TableTypes<'result'> }
        | undefined = {};
      const studentProfile =
        await api.getStudentResultInMap(currentStudentDocId);
      studentResult = studentProfile;

      if (!studentResult) return undefined;
      while (studentResult && studentResult[lessonId]) {
        currentLessonIndex += 1;
        nextLesson = currentChapter.lessons[currentLessonIndex + 1];
        if (!nextLesson) break;
        lessonId = nextLesson.id;
      }
      if (nextLesson) {
        const lessonObj = (await api.getLesson(
          nextLesson.id,
        )) as TableTypes<'lesson'>;
        if (lessonObj) {
          return lessonObj;
        }
      }
    }

    const nextChapterIndex =
      chapters.findIndex((chapter: curriculamInterfaceChapter) => {
        return chapter.id === currentChapterId;
      }) + 1;
    if (nextChapterIndex < chapters.length) {
      return undefined;
    }
  }

  public static handleAppStateChange = (state: any) => {
    if (state.isActive && Capacitor.isNativePlatform()) {
      const currentTime = Date.now();
      const startTime = Number(localStorage.getItem('startTime') || '0');
      const timeElapsed = (currentTime - startTime) / 1000; // in seconds
      if (timeElapsed >= this.TIME_LIMIT) {
        const today = new Date().toISOString().split('T')[0];

        if ('2024-11-05' !== today) {
          const showModalEvent = new CustomEvent('shouldShowModal', {
            detail: true,
          });
          document.dispatchEvent(showModalEvent);

          window.dispatchEvent(showModalEvent);
          localStorage.setItem(this.LAST_MODAL_SHOWN_KEY, today);

          return;
        }
      }
    }
    const showModalEvent = new CustomEvent('shouldShowModal', {
      detail: false,
    });
    window.dispatchEvent(showModalEvent);
  };

  public static checkLessonPresentInCourse(
    course: TableTypes<'course'>,
    lessonDoc: String,
  ): boolean {
    return false;
  }

  public static getCurrentStudent(): TableTypes<'user'> | undefined {
    const api = ServiceConfig.getI().apiHandler;
    if (!!api.currentStudent) return api.currentStudent;
    const temp = localStorage.getItem(CURRENT_STUDENT);

    if (!temp) return;
    const currentStudent = JSON.parse(temp) as TableTypes<'user'>;
    api.currentStudent = currentStudent;
    return currentStudent;
  }

  public static getCurrentSound(): number {
    const auth = ServiceConfig.getI().authHandler;
    const currUser = auth.currentUser;
    if (!!currUser?.sfx_off) return currUser.sfx_off ? 1 : 0;
    const currSound = localStorage.getItem(SOUND);
    if (!currSound) return 0;
    if (currUser) {
      ServiceConfig.getI().apiHandler.updateSoundFlag(
        currUser.id,
        currSound === '0' ? false : true,
      );
    }
    return currSound === '0' ? 0 : 1;
  }

  public static setCurrentSound = async (currSound: number) => {
    const auth = ServiceConfig.getI().authHandler;
    const currUser = auth.currentUser;
    if (currUser) {
      ServiceConfig.getI().apiHandler.updateSoundFlag(
        currUser.id,
        currSound === 1,
      );
    }
    localStorage.setItem(SOUND, currSound.toString());
  };

  public static getCurrentMusic(): number {
    const auth = ServiceConfig.getI().authHandler;
    const currUser = auth.currentUser;
    if (!!currUser?.music_off) return currUser?.music_off ? 1 : 0;
    const currMusic = localStorage.getItem(MUSIC);
    if (!currMusic) return 0;
    if (currUser) {
      ServiceConfig.getI().apiHandler.updateMusicFlag(
        currUser.id,
        currMusic === '0' ? false : true,
      );
    }
    return currMusic === '0' ? 0 : 1;
  }

  public static setCurrentMusic = async (currMusic: number) => {
    const auth = ServiceConfig.getI().authHandler;
    const currUser = auth.currentUser;
    if (currUser) {
      ServiceConfig.getI().apiHandler.updateMusicFlag(
        currUser.id,
        currMusic === 1,
      );
    }
    localStorage.setItem(MUSIC, currMusic.toString());
  };

  public static getGUIDRef(map: any): GUIDRef {
    return { href: map?.href, sourcedId: map?.sourcedId, type: map?.type };
  }

  public static storeLessonIdToLocalStorage = (
    id: string | string[],
    lessonIdStorageKey: string,
  ) => {
    const storedItems = JSON.parse(
      localStorage.getItem(lessonIdStorageKey) || '[]',
    );

    const updatedItems = [
      ...(Array.isArray(storedItems) ? storedItems : []),
      ...(Array.isArray(id) ? id : [id]),
    ];

    // Set the values outside the conditional statements
    localStorage.setItem(lessonIdStorageKey, JSON.stringify(updatedItems));
  };

  public static getStoredLessonIds = () => {
    const storedItems = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSON_ID) || JSON.stringify([]),
    );

    return storedItems;
  };

  /** Merge bundles imported from an offline content archive into the local
   * download index. The archive is device-wide, so this must not depend on a
   * particular student/profile having downloaded the lesson before. */
  public static async syncImportedLessonIds(): Promise<string[]> {
    if (!Capacitor.isNativePlatform()) return [];
    try {
      if (
        Capacitor.getPlatform() === 'android' &&
        typeof offlineContentPlugin.getImportedLessonIds === 'function'
      ) {
        const nativeResponse =
          await offlineContentPlugin.getImportedLessonIds();
        const nativeIds = Array.from(
          new Set(
            (nativeResponse?.lessonIds ?? []).filter(
              (id): id is string => typeof id === 'string' && id.length > 0,
            ),
          ),
        );
        if (nativeIds.length > 0) {
          const existing = this.getStoredLessonIds();
          localStorage.setItem(
            DOWNLOADED_LESSON_ID,
            JSON.stringify(Array.from(new Set([...existing, ...nativeIds]))),
          );
          return nativeIds;
        }
      }
      const base = await getAndroidBundlePath();
      const response = await fetch(`${base}offline-content-manifest.json`, {
        cache: 'no-store',
      });
      if (!response.ok) return [];
      const manifest = (await response.json()) as {
        lessons?: Array<{ bundleId?: string }>;
      };
      const importedIds = Array.from(
        new Set(
          (manifest.lessons ?? [])
            .map((lesson) => lesson.bundleId)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      if (!importedIds.length) return [];
      const existing = this.getStoredLessonIds();
      const merged = Array.from(new Set([...existing, ...importedIds]));
      localStorage.setItem(DOWNLOADED_LESSON_ID, JSON.stringify(merged));
      return importedIds;
    } catch (error) {
      logger.warn('Unable to read imported offline lesson manifest', error);
      return [];
    }
  }

  /** Merge PAL/course rows saved by the native OBB importer into SQLite. */
  public static async syncImportedContentMetadata(): Promise<string[]> {
    if (Capacitor.getPlatform() !== 'android') return [];
    try {
      const response = await offlineContentPlugin.getImportedMetadata();
      const files = response?.files ?? [];
      if (files.length === 0) return [];
      const api = await SqliteApi.getInstance();
      const imported = new Set<string>();
      for (const file of files) {
        const marker = `offline-metadata-merged:${file.name ?? ''}:${file.modified ?? 0}:${file.size ?? 0}`;
        if (file.name && localStorage.getItem(marker) === '1') continue;
        if (!file.metadata || file.metadata.palUpsert !== true) continue;
        const tables = await api.mergeOfflineContentMetadata(file.metadata);
        tables.forEach((table) => imported.add(table));
        if (file.name) localStorage.setItem(marker, '1');
      }
      if (imported.size > 0) {
        logger.info(
          `Merged offline course/PAL metadata into SQLite: ${Array.from(imported).join(', ')}`,
        );
      }
      return Array.from(imported);
    } catch (error) {
      logger.warn(
        'Unable to merge imported offline course/PAL metadata',
        error,
      );
      return [];
    }
  }

  public static removeLessonIdFromLocalStorage = (
    id: string | string[],
    lessonIdStorageKey: string,
  ): void => {
    const storedItems = JSON.parse(
      localStorage.getItem(lessonIdStorageKey) || '[]',
    );

    let idsToRemove: string[];

    if (Array.isArray(id)) {
      idsToRemove = id;
    } else {
      idsToRemove = [id];
    }

    const updatedItems = Array.isArray(storedItems)
      ? storedItems.filter((itemId: string) => !idsToRemove.includes(itemId))
      : [];

    localStorage.setItem(lessonIdStorageKey, JSON.stringify(updatedItems));
  };

  public static async getLessonPath({
    lessonId,
  }: {
    lessonId: string;
  }): Promise<string | null> {
    const gameUrl = localStorage.getItem(GAME_URL);

    const exists = async (path: string) => {
      try {
        const res = await fetch(path);
        return res.ok;
      } catch {
        return false;
      }
    };
    const existsLessonEntry = async (basePath: string) =>
      (await exists(`${basePath}index.xml`)) ||
      (await exists(`${basePath}config.json`));
    const androidBase = await getAndroidBundlePath();
    if (
      androidBase &&
      (await existsLessonEntry(`${androidBase}${lessonId}/`))
    ) {
      return `${androidBase}${lessonId}/`;
    }

    const extractedLessonPath = `/assets/lessonBundles/${lessonId}/`;

    // Prefer an extracted/downloaded copy over the APK-bundled ZIP. Support
    // both standard Lido lessons (index.xml) and Live Quiz bundles
    // (config.json).
    if (gameUrl?.startsWith(LOCAL_BUNDLES_PATH)) {
      if (await existsLessonEntry(extractedLessonPath))
        return extractedLessonPath;
    } else if (await existsLessonEntry(extractedLessonPath)) {
      return extractedLessonPath;
    }

    logger.error('Lesson bundle not found');
    return null;
  }

  public static async ensureOfflineLessonExtracted(
    bundleId: string,
  ): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const result = await offlineContentPlugin.extractLesson({ bundleId });
      return Boolean(result?.extracted);
    } catch (error) {
      logger.warn(`Unable to lazily extract offline lesson ${bundleId}`, error);
      return false;
    }
  }

  public static getLessonBundleId(
    lesson?: Partial<
      Pick<TableTypes<'lesson'>, 'cocos_lesson_id' | 'lido_lesson_id'>
    >,
  ): string | null {
    return lesson?.lido_lesson_id ?? lesson?.cocos_lesson_id ?? null;
  }

  public static async downloadZipBundle(
    lessons: TableTypes<'lesson'>[],
    chapterId?: string,
    bundleZipUrlsKey: REMOTE_CONFIG_KEYS = REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
    zipUrl?: string,
  ): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const changedLessonIds = lessons
        .map((lesson) => this.getLessonBundleId(lesson))
        .filter((lessonId): lessonId is string => Boolean(lessonId));
      StorageManager.cancelScheduledStorageLimitCheck(changedLessonIds);
    }
    try {
      const singleLessonId =
        lessons.length === 1 && !chapterId
          ? this.getLessonBundleId(lessons[0])
          : null;
      if (
        singleLessonId &&
        LessonBundleTaskQueue.isBusy() &&
        !this.inFlightBundleLessonIds.has(singleLessonId)
      ) {
        return await this.runDownloadZipBundle(
          lessons,
          chapterId,
          bundleZipUrlsKey,
          zipUrl,
        );
      }
      return await LessonBundleTaskQueue.enqueueDownload(
        () =>
          this.runDownloadZipBundle(
            lessons,
            chapterId,
            bundleZipUrlsKey,
            zipUrl,
          ),
        'requested',
      );
    } finally {
      if (Capacitor.isNativePlatform()) {
        StorageManager.scheduleStorageLimitCheck();
      }
    }
  }

  public static downloadPredictiveLessonBundle(
    lesson: TableTypes<'lesson'>,
    zipUrls: string[],
  ): Promise<boolean> {
    return this.runDownloadZipBundle(
      [lesson],
      undefined,
      REMOTE_CONFIG_KEYS.BUNDLE_ZIP_URLS,
      undefined,
      'predictive',
      zipUrls,
    );
  }

  public static enqueueLessonBundleTask(
    downloadTask: () => Promise<boolean>,
    lessonId?: string,
  ): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      StorageManager.cancelScheduledStorageLimitCheck(
        lessonId ? [lessonId] : [],
      );
    }
    return LessonBundleTaskQueue.enqueueDownload(downloadTask, 'predictive');
  }
}
