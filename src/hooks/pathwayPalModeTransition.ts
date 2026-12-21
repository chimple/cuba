import { SOURCE } from '../common/constants';
import type { LearningPath } from './useLearningPath.helpers';

export function preservePalOnlyCourseState(
  previousPath: LearningPath,
  rebuiltPath: LearningPath,
): void {
  const previousCourses = previousPath.courses?.courseList ?? [];
  const selectedCourse =
    previousCourses[previousPath.courses?.currentCourseIndex ?? 0];

  for (const course of rebuiltPath.courses.courseList) {
    const previous =
      previousCourses.find(
        (oldCourse) => oldCourse.course_id === course.course_id,
      ) ??
      (course.is_pal_consolidated
        ? selectedCourse?.subject_id === course.subject_id
          ? selectedCourse
          : previousCourses.find(
              (oldCourse) => oldCourse.subject_id === course.subject_id,
            )
        : undefined);
    if (!previous) continue;

    course.completedPath = previous.completedPath ?? 0;
    const activeLesson = previous.path?.find((node) => !node.isPlayed);
    if (
      (activeLesson?.source === SOURCE.LEARNING_PATHWAY_HOME_PAL ||
        !!activeLesson?.skill_id) &&
      !activeLesson.is_assessment &&
      !course.path.some((node) => node.is_assessment)
    ) {
      course.path_id = previous.path_id;
      course.path = previous.path;
    }
  }

  if (!selectedCourse) return;
  // A unified subject may use a different grade's course ID.
  const selectedIndex = rebuiltPath.courses.courseList.findIndex(
    (course) =>
      course.course_id === selectedCourse.course_id ||
      (course.is_pal_consolidated &&
        course.subject_id === selectedCourse.subject_id),
  );
  if (selectedIndex >= 0) {
    rebuiltPath.courses.currentCourseIndex = selectedIndex;
  }
}
