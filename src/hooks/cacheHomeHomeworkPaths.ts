import { LIVE_QUIZ, TableTypes } from '../common/constants';
import { normalizeHomeworkPathwayAssignment } from '../components/assignment/normalizeHomeworkPathwayAssignment';
import {
  cacheHomeworkAssignments,
  refreshCachedHomeworkCoursePaths,
} from '../components/assignment/homeworkPathwayLocalCache';
import type { ApiHandler } from '../services/api/ApiHandler';
import logger from '../utility/logger';

export const cacheHomeHomeworkPaths = (
  studentId: string,
  classes: Array<{ id: string }>,
  assignmentsByClass: Map<string, TableTypes<'assignment'>[]>,
  lessonById: Map<string, TableTypes<'lesson'>>,
  api: ApiHandler,
) => {
  classes.forEach((classDoc) => {
    const cachedAssignments = (assignmentsByClass.get(classDoc.id) ?? [])
      .filter((assignment) => assignment.type !== LIVE_QUIZ)
      .flatMap((assignment) => {
        const lesson = assignment.lesson_id
          ? lessonById.get(assignment.lesson_id)
          : null;
        return lesson
          ? [{ ...assignment, lesson, subject_id: lesson.subject_id }]
          : [];
      });
    cacheHomeworkAssignments(studentId, classDoc.id, cachedAssignments);
    void refreshCachedHomeworkCoursePaths(
      studentId,
      classDoc.id,
      cachedAssignments,
      (assignment) => normalizeHomeworkPathwayAssignment(assignment, api),
      { clearReturnScene: false },
    ).catch((error) => {
      logger.warn('Failed to refresh cached Homework paths from Home:', error);
    });
  });
};
