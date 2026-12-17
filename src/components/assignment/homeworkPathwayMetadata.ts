import { TableTypes } from '../../common/constants';

interface HomeworkPathwayMetadataApi {
  getCourse(id: string): Promise<TableTypes<'course'> | undefined>;
  getChapterById(id: string): Promise<TableTypes<'chapter'> | undefined>;
}

interface CachedMetadata<T> {
  promise: Promise<T | undefined>;
  expiresAt: number;
}

interface HomeworkPathwayMetadataCache {
  courses: Map<string, CachedMetadata<TableTypes<'course'>>>;
  chapters: Map<string, CachedMetadata<TableTypes<'chapter'>>>;
}

const METADATA_CACHE_TTL_MS = 5_000;
const metadataCaches = new WeakMap<object, HomeworkPathwayMetadataCache>();

const getCacheForApi = (
  api: HomeworkPathwayMetadataApi,
): HomeworkPathwayMetadataCache => {
  let cache = metadataCaches.get(api);
  if (!cache) {
    cache = { courses: new Map(), chapters: new Map() };
    metadataCaches.set(api, cache);
  }
  return cache;
};

const getCachedMetadata = <T>(
  cache: Map<string, CachedMetadata<T>>,
  id: string,
  load: () => Promise<T | undefined>,
): Promise<T | undefined> => {
  const existing = cache.get(id);
  if (existing && existing.expiresAt > Date.now()) return existing.promise;
  if (existing) cache.delete(id);

  const entry: CachedMetadata<T> = {
    expiresAt: Number.POSITIVE_INFINITY,
    promise: Promise.resolve(undefined),
  };
  entry.promise = load().then(
    (value) => {
      if (cache.get(id) === entry) {
        if (value === undefined) cache.delete(id);
        else entry.expiresAt = Date.now() + METADATA_CACHE_TTL_MS;
      }
      return value;
    },
    (error: unknown) => {
      if (cache.get(id) === entry) cache.delete(id);
      throw error;
    },
  );
  cache.set(id, entry);
  return entry.promise;
};

export const getHomeworkPathwayMetadata = async (
  api: HomeworkPathwayMetadataApi,
  courseId?: string | null,
  chapterId?: string | null,
): Promise<{
  course: TableTypes<'course'> | undefined;
  chapter: TableTypes<'chapter'> | undefined;
}> => {
  const cache = getCacheForApi(api);
  const [course, chapter] = await Promise.all([
    courseId
      ? getCachedMetadata(cache.courses, courseId, () =>
          api.getCourse(courseId),
        )
      : Promise.resolve(undefined),
    chapterId
      ? getCachedMetadata(cache.chapters, chapterId, () =>
          api.getChapterById(chapterId),
        )
      : Promise.resolve(undefined),
  ]);

  return { course, chapter };
};
