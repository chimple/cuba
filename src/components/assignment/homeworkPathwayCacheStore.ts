import { HOMEWORK_PATHWAY } from '../../common/constants';
import type {
  HomeworkPath,
  HomeworkPathwayAssignment,
} from './homeworkPathwayHelpers';

const assignmentsByClass = new Map<string, HomeworkPathwayAssignment[]>();
const pathsByCourse = new Map<string, HomeworkPath>();
const staleAssignmentClasses = new Set<string>();
const ASSIGNMENTS_CACHE_PREFIX = 'homework_assignments_cache_v1';
const PATH_CACHE_PREFIX = 'homework_course_path_cache_v1';
export const HOMEWORK_COURSE_PATH_UPDATED = 'homework-course-path-updated';

export const getHomeworkPathVisualSignature = (path: {
  currentIndex: number;
  lessons: Array<{
    assignment_id?: string | null;
    lesson_id?: string | null;
    course_id?: string | null;
    lesson?: { id?: string | null; course_id?: string | null } | null;
    raw_assignment?: { id?: string | null } | null;
  }>;
}) =>
  JSON.stringify([
    path.currentIndex,
    path.lessons.map((item) => [
      item.assignment_id ?? item.raw_assignment?.id ?? null,
      item.lesson_id ?? item.lesson?.id ?? null,
      item.course_id ?? item.lesson?.course_id ?? null,
    ]),
  ]);

const classKey = (studentId: string, classId: string) =>
  `${studentId}:${classId}`;
const courseKey = (studentId: string, classId: string, courseId: string) =>
  `${classKey(studentId, classId)}:${courseId}`;
const storageKey = (prefix: string, key: string) =>
  `${prefix}:${encodeURIComponent(key)}`;

export const getHomeworkPathCourseId = (
  path?: Pick<HomeworkPath, 'lessons'> | null,
): string | null => {
  const firstLesson = path?.lessons?.[0];
  const courseId =
    firstLesson?.course_id ??
    firstLesson?.lesson?.subject_id ??
    (firstLesson as { subject_id?: string | null } | undefined)?.subject_id;
  return courseId == null || courseId === '' ? null : String(courseId);
};

export const cacheHomeworkAssignments = (
  studentId: string,
  classId: string,
  assignments: HomeworkPathwayAssignment[],
) => {
  const key = classKey(studentId, classId);
  assignmentsByClass.set(key, assignments);
  staleAssignmentClasses.delete(key);
  try {
    localStorage.setItem(
      storageKey(ASSIGNMENTS_CACHE_PREFIX, key),
      JSON.stringify(assignments),
    );
  } catch {
    // Keep the in-memory result when storage is unavailable or full.
  }
};

export const getCachedHomeworkAssignments = (
  studentId: string,
  classId: string,
) => {
  const key = classKey(studentId, classId);
  if (staleAssignmentClasses.has(key)) return undefined;
  const cached = assignmentsByClass.get(key);
  if (cached) return cached;
  try {
    const stored = localStorage.getItem(
      storageKey(ASSIGNMENTS_CACHE_PREFIX, key),
    );
    if (!stored) return undefined;
    const parsed = JSON.parse(stored) as HomeworkPathwayAssignment[];
    if (!Array.isArray(parsed)) return undefined;
    assignmentsByClass.set(key, parsed);
    return parsed;
  } catch {
    return undefined;
  }
};

export const markHomeworkAssignmentsCacheStale = (
  studentId: string,
  classId: string,
) => {
  const key = classKey(studentId, classId);
  staleAssignmentClasses.add(key);
  assignmentsByClass.delete(key);
  try {
    localStorage.removeItem(storageKey(ASSIGNMENTS_CACHE_PREFIX, key));
  } catch {
    // The in-memory stale marker still blocks this snapshot.
  }
};

export const isHomeworkAssignmentsCacheStale = (
  studentId: string,
  classId: string,
) => staleAssignmentClasses.has(classKey(studentId, classId));

export const removeCachedHomeworkCoursePath = (
  studentId: string,
  classId: string,
  courseId: string,
) => {
  const key = courseKey(studentId, classId, courseId);
  pathsByCourse.delete(key);
  try {
    localStorage.removeItem(storageKey(PATH_CACHE_PREFIX, key));
  } catch {
    // The live HOMEWORK_PATHWAY remains the source of truth.
  }
};

export const removeCachedHomeworkCoursePathForPath = (
  studentId: string,
  classId: string,
  path?: Pick<HomeworkPath, 'lessons'> | null,
) => {
  const courseId = getHomeworkPathCourseId(path);
  if (!courseId) return;
  removeCachedHomeworkCoursePath(studentId, classId, courseId);
};

export const cacheHomeworkCoursePath = (
  studentId: string,
  classId: string,
  path: HomeworkPath,
) => {
  const courseId = getHomeworkPathCourseId(path);
  if (!courseId) return;
  if (path.isPlaceholderSnapshot || path.currentIndex >= path.lessons.length) {
    removeCachedHomeworkCoursePath(studentId, classId, courseId);
  } else {
    const key = courseKey(studentId, classId, courseId);
    pathsByCourse.set(key, path);
    try {
      localStorage.setItem(
        storageKey(PATH_CACHE_PREFIX, key),
        JSON.stringify(path),
      );
    } catch {
      // Keep the in-memory result when storage is unavailable or full.
    }
  }
};

/** Writes the active Homework path and its per-course cache through one path. */
export const persistHomeworkPath = (
  studentId: string,
  classId: string | null | undefined,
  path: HomeworkPath,
  activate = false,
) => {
  if (activate) {
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(path));
  }
  if (classId) {
    cacheHomeworkCoursePath(studentId, classId, path);
    if (!activate && path.lessons.length > path.currentIndex) {
      window.dispatchEvent(
        new CustomEvent(HOMEWORK_COURSE_PATH_UPDATED, {
          detail: { studentId, classId, path },
        }),
      );
    }
  }
};

export const getCachedHomeworkCoursePath = (
  studentId: string,
  classId: string,
  courseId: string,
) => {
  const key = courseKey(studentId, classId, courseId);
  const cached = pathsByCourse.get(key);
  if (cached) return cached;
  try {
    const stored = localStorage.getItem(storageKey(PATH_CACHE_PREFIX, key));
    if (!stored) return undefined;
    const parsed = JSON.parse(stored) as HomeworkPath;
    if (!Array.isArray(parsed.lessons) || !parsed.lessons.length) {
      return undefined;
    }
    pathsByCourse.set(key, parsed);
    return parsed;
  } catch {
    return undefined;
  }
};
