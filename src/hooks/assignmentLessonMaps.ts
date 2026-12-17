import type { Dispatch, SetStateAction } from 'react';
import type { ApiHandler } from '../services/api/ApiHandler';
import type { TableTypes } from '../common/constants';

type ChapterMap = Record<string, TableTypes<'chapter'>>;
type LessonCourseMap = Record<string, { course_id: string }>;

export const updateAssignmentLessonMaps = async (
  api: ApiHandler,
  assignments: TableTypes<'assignment'>[],
  setChapterMap: Dispatch<SetStateAction<ChapterMap>>,
  setCourseMap: Dispatch<SetStateAction<LessonCourseMap>>,
) => {
  const chapterIds = Array.from(
    new Set(
      assignments
        .map((assignment) => assignment.chapter_id)
        .filter((id): id is string => !!id),
    ),
  );
  const chapters = await api.getChaptersByIds(chapterIds);
  const chaptersById = chapters.reduce<ChapterMap>((acc, chapter) => {
    acc[chapter.id] = chapter;
    return acc;
  }, {});
  const chapterMap: ChapterMap = {};
  assignments.forEach((assignment) => {
    if (assignment.lesson_id && assignment.chapter_id) {
      const chapter = chaptersById[assignment.chapter_id];
      if (chapter) chapterMap[assignment.lesson_id] = chapter;
    }
  });
  setChapterMap(chapterMap);
  const lessonCourseMap: LessonCourseMap = {};
  assignments.forEach((assignment) => {
    if (assignment.lesson_id && assignment.course_id) {
      lessonCourseMap[assignment.lesson_id] = {
        course_id: assignment.course_id,
      };
    }
  });
  setCourseMap(lessonCourseMap);
  return { chapterMap, lessonCourseMap };
};
