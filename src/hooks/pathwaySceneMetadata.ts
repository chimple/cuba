import type { TableTypes } from '../common/constants';
import logger from '../utility/logger';

type MetadataApi = {
  getCourse: (id: string) => Promise<TableTypes<'course'> | undefined>;
  getChapterById: (id: string) => Promise<TableTypes<'chapter'> | undefined>;
};

export function loadPathwaySceneMetadata(
  api: MetadataApi,
  courseId: string,
  chapterId?: string,
) {
  return Promise.all([
    api.getCourse(courseId),
    chapterId ? api.getChapterById(chapterId) : Promise.resolve(null),
  ]).catch((error) => {
    logger.warn(
      'Offline: Could not fetch Course/Chapter metadata. Using fallbacks.',
      error,
    );
    return [
      { id: courseId, name: 'Course' },
      { id: chapterId, name: 'Chapter' },
    ] as const;
  });
}
