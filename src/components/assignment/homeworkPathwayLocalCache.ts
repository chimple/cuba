import { v4 as uuidv4 } from 'uuid';
import { clearPathwayReturnScene } from '../pathwayReturnScene';
import type {
  HomeworkPath,
  HomeworkPathwayAssignment,
  HomeworkPathwayItem,
} from './homeworkPathwayHelpers';
import {
  areStringArraysEqual,
  filterPlayableHomeworkItems,
  getHomeworkAssignmentId,
  hasHomeworkPathChanged,
  mergeHomeworkPathWithPendingAssignments,
} from './homeworkPathwayHelpers';
import {
  getCachedHomeworkAssignments,
  getCachedHomeworkCoursePath,
  isHomeworkAssignmentsCacheStale,
  persistHomeworkPath,
} from './homeworkPathwayCacheStore';

export {
  HOMEWORK_COURSE_PATH_UPDATED,
  cacheHomeworkAssignments,
  cacheHomeworkCoursePath,
  getCachedHomeworkAssignments,
  getCachedHomeworkCoursePath,
  getHomeworkPathCourseId,
  isHomeworkAssignmentsCacheStale,
  markHomeworkAssignmentsCacheStale,
  persistHomeworkPath,
  removeCachedHomeworkCoursePath,
  removeCachedHomeworkCoursePathForPath,
} from './homeworkPathwayCacheStore';

export const getHomeworkAssignmentCourseId = (
  assignment: HomeworkPathwayAssignment,
): string | null => {
  const courseId =
    assignment.course_id ??
    assignment.lesson?.course_id ??
    assignment.subject_id ??
    assignment.lesson?.subject_id;
  return courseId == null || courseId === '' ? null : String(courseId);
};

export const getHomeworkCourseAssignments = (
  assignments: HomeworkPathwayAssignment[] | undefined,
  courseId: string,
) =>
  assignments?.filter(
    (assignment) => getHomeworkAssignmentCourseId(assignment) === courseId,
  );

export const getCachedHomeworkCourseState = (
  studentId: string,
  classId: string,
  courseId: string,
) => {
  const path = getCachedHomeworkCoursePath(studentId, classId, courseId);
  const assignments = getHomeworkCourseAssignments(
    getCachedHomeworkAssignments(studentId, classId),
    courseId,
  );
  return {
    path,
    assignments,
    isCurrent: isHomeworkCoursePathCurrent(path, assignments),
  };
};

const getAssignmentSnapshotKey = (assignments: HomeworkPathwayAssignment[]) =>
  JSON.stringify(
    assignments
      .map((assignment) => [
        getHomeworkAssignmentId(assignment),
        String(assignment.lesson_id ?? assignment.lesson?.id ?? ''),
        getHomeworkAssignmentCourseId(assignment) ?? '',
        assignment.source ?? null,
      ])
      .sort((left, right) =>
        JSON.stringify(left).localeCompare(JSON.stringify(right)),
      ),
  );

const isAssignmentSnapshotCurrent = (
  studentId: string,
  classId: string,
  expectedSnapshotKey: string,
) => {
  if (isHomeworkAssignmentsCacheStale(studentId, classId)) return false;
  const currentAssignments = getCachedHomeworkAssignments(studentId, classId);
  if (currentAssignments === undefined) return true;
  return getAssignmentSnapshotKey(currentAssignments) === expectedSnapshotKey;
};

export const isHomeworkCoursePathCurrent = (
  path: HomeworkPath | undefined,
  assignments: HomeworkPathwayAssignment[] | undefined,
) => {
  if (
    !path ||
    path.isPlaceholderSnapshot ||
    !Array.isArray(path.pendingAssignmentIds) ||
    !assignments
  ) {
    return false;
  }

  const pendingIds = assignments
    .map(getHomeworkAssignmentId)
    .filter((id): id is string => id !== null)
    .sort();
  const pathPendingIds = path.pendingAssignmentIds.map(String).sort();
  if (!areStringArraysEqual(pathPendingIds, pendingIds)) return false;

  const visibleIds = new Set(path.lessons.map(getHomeworkAssignmentId));
  const hasChangedVisibleLesson = path.lessons.some((item) => {
    const assignmentId = getHomeworkAssignmentId(item);
    const assignment = assignments.find(
      (candidate) => getHomeworkAssignmentId(candidate) === assignmentId,
    );
    return Boolean(
      assignment?.lesson_id &&
      String(assignment.lesson_id) !== String(item.lesson_id),
    );
  });

  return (
    !hasChangedVisibleLesson &&
    (path.lessons.length >= 5 || pendingIds.every((id) => visibleIds.has(id)))
  );
};

export const refreshCachedHomeworkCoursePaths = async (
  studentId: string,
  classId: string,
  assignments: HomeworkPathwayAssignment[],
  normalizeAssignment: (
    assignment: HomeworkPathwayAssignment,
  ) => Promise<HomeworkPathwayItem | null>,
  options: { clearReturnScene?: boolean } = {},
) => {
  const clearReturnScene = options.clearReturnScene ?? true;
  const assignmentSnapshotKey = getAssignmentSnapshotKey(assignments);
  const assignmentsByCourse = new Map<string, HomeworkPathwayAssignment[]>();
  for (const assignment of assignments) {
    const courseId = getHomeworkAssignmentCourseId(assignment);
    if (!courseId) continue;
    const courseAssignments = assignmentsByCourse.get(courseId);
    if (courseAssignments) courseAssignments.push(assignment);
    else assignmentsByCourse.set(courseId, [assignment]);
  }

  await Promise.all(
    [...assignmentsByCourse].map(async ([courseId, courseAssignments]) => {
      const path = getCachedHomeworkCoursePath(studentId, classId, courseId);
      if (
        !isAssignmentSnapshotCurrent(studentId, classId, assignmentSnapshotKey)
      ) {
        return;
      }
      const pendingIds = courseAssignments
        .map(getHomeworkAssignmentId)
        .filter((id): id is string => id !== null);
      if (
        !path ||
        path.isPlaceholderSnapshot ||
        path.currentIndex >= path.lessons.length
      ) {
        const prioritizedAssignments = [...courseAssignments].sort((a, b) => {
          const aManual = a.source === 'manual';
          const bManual = b.source === 'manual';
          return Number(bManual) - Number(aManual);
        });
        const lessons = filterPlayableHomeworkItems(
          await Promise.all(
            prioritizedAssignments.slice(0, 5).map(normalizeAssignment),
          ),
        );
        if (
          !isAssignmentSnapshotCurrent(
            studentId,
            classId,
            assignmentSnapshotKey,
          ) ||
          getCachedHomeworkCoursePath(studentId, classId, courseId) !== path
        ) {
          return;
        }
        if (clearReturnScene) {
          clearPathwayReturnScene('homework', studentId, courseId);
        }
        if (lessons.length) {
          persistHomeworkPath(studentId, classId, {
            path_id: uuidv4(),
            lessons,
            currentIndex: 0,
            pendingAssignmentIds: pendingIds,
          });
        }
        return;
      }
      if (isHomeworkCoursePathCurrent(path, courseAssignments)) return;

      const updatedPath = await mergeHomeworkPathWithPendingAssignments(
        path,
        courseAssignments,
        pendingIds,
        normalizeAssignment,
      );
      if (
        !isAssignmentSnapshotCurrent(
          studentId,
          classId,
          assignmentSnapshotKey,
        ) ||
        getCachedHomeworkCoursePath(studentId, classId, courseId) !== path
      ) {
        return;
      }
      if (hasHomeworkPathChanged(path, updatedPath)) {
        persistHomeworkPath(studentId, classId, updatedPath);
        if (clearReturnScene) {
          clearPathwayReturnScene('homework', studentId, courseId);
        }
      }
    }),
  );
};
