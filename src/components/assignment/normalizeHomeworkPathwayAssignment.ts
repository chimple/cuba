import type { ApiHandler } from '../../services/api/ApiHandler';
import logger from '../../utility/logger';
import type {
  HomeworkPathwayAssignment,
  HomeworkPathwayItem,
} from './homeworkPathwayHelpers';

/** Ensures saved nodes include the lesson metadata required by the pathway UI. */
export const normalizeHomeworkPathwayAssignment = async (
  assignment: HomeworkPathwayAssignment,
  api: ApiHandler,
): Promise<HomeworkPathwayItem | null> => {
  // Reuse lesson data from the payload when available to avoid extra fetches.
  const lesson =
    assignment.lesson ??
    (assignment.lesson_id ? await api.getLesson(assignment.lesson_id) : null);
  if (!lesson?.id) {
    logger.warn(
      '[HomeworkPathway] Skipping stale assignment because lesson metadata is unavailable',
      {
        assignmentId: assignment.assignment_id ?? assignment.id ?? null,
        lessonId: assignment.lesson_id ?? null,
      },
    );
    return null;
  }

  const lessonPathMetadata = lesson as {
    chapter_id?: string | null;
    course_id?: string | null;
  } | null;

  const lessonId = assignment.lesson_id ?? lesson.id ?? null;
  const chapterId =
    assignment.chapter_id ?? lessonPathMetadata?.chapter_id ?? null;
  const courseId =
    assignment.course_id ?? lessonPathMetadata?.course_id ?? null;

  if (!lessonId || !chapterId || !courseId) {
    logger.warn(
      '[HomeworkPathway] Skipping assignment because required pathway metadata is missing',
      {
        assignmentId: assignment.assignment_id ?? assignment.id ?? null,
        lessonId,
        chapterId,
        courseId,
      },
    );
    return null;
  }

  return {
    assignment_id: assignment.assignment_id ?? assignment.id ?? null,
    lesson_id: lessonId,
    // Preserve assignment ids first, but fall back to lesson metadata when the API omits them.
    chapter_id: chapterId,
    // Preserve assignment ids first, but fall back to lesson metadata when the API omits them.
    course_id: courseId,
    lesson,
    raw_assignment: assignment,
  };
};
