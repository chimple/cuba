import type { LearningPath } from '../hooks/useLearningPath.helpers';

// Node position and path identity matter: recommendations can repeat a lesson.
export const learningPathSceneKey = (
  courseId: string,
  index: number,
  lessonId: string,
  pathId: string,
) => JSON.stringify([courseId, index, lessonId, pathId]);

export function getLearningPathSceneKey(path: string | null): string | null {
  if (!path) return null;
  try {
    const parsed = JSON.parse(path) as LearningPath;
    const courses = parsed.courses;
    const course = courses?.courseList?.[courses.currentCourseIndex];
    if (!course?.path?.length) return null;
    const activeIndex = course.path.findIndex(
      (node) => node.isPlayed === false,
    );
    const index = activeIndex === -1 ? course.path.length - 1 : activeIndex;
    const lesson = course.path[index];
    if (!lesson?.lesson_id) return null;
    return learningPathSceneKey(
      course.course_id,
      index,
      lesson.lesson_id,
      course.path_id,
    );
  } catch {
    return null;
  }
}
