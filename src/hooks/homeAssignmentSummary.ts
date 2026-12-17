import { LIVE_QUIZ, TableTypes } from '../common/constants';
import type { HomeworkPathwayLesson } from '../components/assignment/homeworkPathwayHelpers';
import logger from '../utility/logger';

export const summarizeHomeAssignments = (
  assignments: TableTypes<'assignment'>[],
  lessonById: Map<string, TableTypes<'lesson'>>,
) => {
  let assignmentCount = 0;
  let liveQuizCount = 0;
  const validHomeworkAssignments: TableTypes<'assignment'>[] = [];
  const counts: Record<string, number> = {};
  const lessons: HomeworkPathwayLesson[] = [];

  assignments.forEach((assignment) => {
    const lesson = assignment.lesson_id
      ? lessonById.get(assignment.lesson_id)
      : null;
    const now = new Date().toISOString();
    if (assignment.type !== LIVE_QUIZ) {
      if (!lesson) {
        logger.warn(
          '[Home] Skipping stale pending homework assignment with missing lesson metadata',
          {
            assignmentId: assignment.id ?? null,
            lessonId: assignment.lesson_id ?? null,
          },
        );
        return;
      }
      assignmentCount++;
      validHomeworkAssignments.push(assignment);
      const subjectId = lesson.subject_id;
      if (!subjectId) return;
      const key = `count_of_subject_${subjectId}_pending`;
      counts[key] = (counts[key] || 0) + 1;
    } else if (
      assignment.ends_at &&
      assignment.starts_at &&
      assignment.starts_at <= now &&
      assignment.ends_at > now
    ) {
      liveQuizCount++;
    }
    if (lesson) {
      lessons.push({ ...lesson, course_id: assignment.course_id || null });
    }
  });

  const courseCount = validHomeworkAssignments.reduce<Record<string, number>>(
    (accumulator, current) => {
      const courseId = current.course_id;
      if (courseId) accumulator[courseId] = (accumulator[courseId] || 0) + 1;
      return accumulator;
    },
    {},
  );
  const pendingCourseCounts = Object.keys(courseCount).reduce<
    Record<string, number>
  >((acc, courseId) => {
    acc[`count_of_course_${courseId}_pending`] = courseCount[courseId];
    return acc;
  }, {});
  return {
    assignmentCount,
    liveQuizCount,
    validHomeworkAssignments,
    counts,
    lessons,
    pendingCourseCounts,
  };
};
