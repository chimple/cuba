import { Directory, Filesystem } from '@capacitor/filesystem';
import { LOCAL_LESSON_BUNDLES_PATH, TableTypes } from '../common/constants';
import { Util } from './util';
import { UtilRemoteAssets } from './util.remoteAssets';

export type LatestLessonsProgress = {
  phase: 'checking' | 'downloading' | 'complete';
  checked: number;
  total: number;
  updatesAvailable: number;
  downloaded: number;
  skipped: number;
  failed: Array<{ lessonId: string; error: string }>;
  currentLessonId?: string;
};

export type LatestLessonsReport = Omit<
  LatestLessonsProgress,
  'phase' | 'currentLessonId'
>;

export class UtilLatestLessons extends UtilRemoteAssets {
  private static packagedCourseIds: string[] | null | undefined;

  public static async getInstalledExternalBundleIds(): Promise<string[]> {
    const { files } = await Filesystem.readdir({
      path: '',
      directory: Directory.External,
    });
    const folders = files.filter((file) => file.type === 'directory');
    const installed: string[] = [];
    for (let offset = 0; offset < folders.length; offset += 20) {
      const batch = folders.slice(offset, offset + 20);
      const present = await Promise.all(
        batch.map(async ({ name }) =>
          (await Util.hasExternalLessonBundle(name)) ? name : null,
        ),
      );
      installed.push(
        ...present.filter((name): name is string => name !== null),
      );
    }
    return installed;
  }

  public static async getPackagedBundleIds(): Promise<string[]> {
    const response = await fetch(
      `${LOCAL_LESSON_BUNDLES_PATH}lesson-bundle-versions.json`,
      { cache: 'no-store' },
    );
    if (!response.ok) {
      throw new Error('Packaged lesson bundle list is unavailable.');
    }
    const versions: unknown = await response.json();
    if (!versions || typeof versions !== 'object' || Array.isArray(versions)) {
      throw new Error('Packaged lesson bundle list is invalid.');
    }
    return Object.keys(versions);
  }

  public static async getPackagedCourseIds(): Promise<string[] | null> {
    if (this.packagedCourseIds !== undefined) return this.packagedCourseIds;
    try {
      const response = await fetch(
        `${LOCAL_LESSON_BUNDLES_PATH}lesson-course-scope.json`,
        { cache: 'no-store' },
      );
      if (!response.ok) {
        this.packagedCourseIds = null;
      } else {
        const manifest = (await response.json()) as { courseIds?: unknown };
        this.packagedCourseIds = Array.isArray(manifest.courseIds)
          ? manifest.courseIds.filter(
              (courseId): courseId is string => typeof courseId === 'string',
            )
          : null;
      }
    } catch {
      this.packagedCourseIds = null;
    }
    return this.packagedCourseIds;
  }

  private static async getInstalledLessonVersion(
    lessonId: string,
  ): Promise<number> {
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
      return await Util.getLocalLessonVersion(lessonId);
    } catch {
      return this.getPackagedLessonVersion(lessonId);
    }
  }

  public static async downloadLatestLessons(
    lessons: TableTypes<'lesson'>[],
    onProgress?: (progress: LatestLessonsProgress) => void,
  ): Promise<LatestLessonsReport> {
    const lessonsByBundleId = new Map<string, TableTypes<'lesson'>>();
    for (const lesson of lessons) {
      const status = String(lesson.status ?? '')
        .trim()
        .toLowerCase();
      if (['draft', 'unpublished', 'pending'].includes(status)) continue;
      const bundleId = this.getLessonBundleId(lesson);
      if (!bundleId) continue;
      const existing = lessonsByBundleId.get(bundleId);
      if (
        !existing ||
        Number(lesson.version ?? 1) > Number(existing.version ?? 1)
      ) {
        lessonsByBundleId.set(bundleId, lesson);
      }
    }
    const uniqueLessons = Array.from(lessonsByBundleId.values());
    const progress: LatestLessonsProgress = {
      phase: 'checking',
      checked: 0,
      total: uniqueLessons.length,
      updatesAvailable: 0,
      downloaded: 0,
      skipped: 0,
      failed: [],
    };
    onProgress?.({ ...progress });

    const updates: TableTypes<'lesson'>[] = [];
    for (const lesson of uniqueLessons) {
      const lessonId = this.getLessonBundleId(lesson);
      if (!lessonId) continue;
      const localVersion = await this.getInstalledLessonVersion(lessonId);
      const dbVersion = Number(lesson.version ?? 1);
      progress.checked += 1;
      if (dbVersion > localVersion) {
        progress.updatesAvailable += 1;
        updates.push(lesson);
      } else {
        progress.skipped += 1;
      }
      onProgress?.({ ...progress, currentLessonId: lessonId });
    }

    progress.phase = 'downloading';
    onProgress?.({ ...progress });
    for (const lesson of updates) {
      const lessonId = this.getLessonBundleId(lesson) as string;
      progress.currentLessonId = lessonId;
      try {
        const success = await this.downloadZipBundle([lesson]);
        if (success) progress.downloaded += 1;
        else progress.failed.push({ lessonId, error: 'Download failed' });
      } catch (error) {
        progress.failed.push({
          lessonId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      onProgress?.({ ...progress });
    }

    progress.phase = 'complete';
    onProgress?.({ ...progress });
    const {
      phase: _phase,
      currentLessonId: _currentLessonId,
      ...report
    } = progress;
    return report;
  }
}
