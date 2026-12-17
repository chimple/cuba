import { v4 as uuidv4 } from 'uuid';
import {
  AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  EVENTS,
  HOMEWORK_PATHWAY,
  PENDING_PATHWAY_STICKER_REWARD_KEY,
  TableTypes,
} from '../../common/constants';
import type { ApiHandler } from '../../services/api/ApiHandler';
import { Util } from '../../utility/util';
import logger from '../../utility/logger';
import { parsePathwayStickerSession } from '../../utility/pathwayStickerSession';

/**
 * Represents a lesson shape that can be safely stored inside the homework path.
 */
export type HomeworkPathwayLesson = Partial<TableTypes<'lesson'>> & {
  chapter_id?: string | null;
  course_id?: string | null;
};

/**
 * Represents a pending homework assignment enriched with lesson data when available.
 */
export type HomeworkPathwayAssignment = Partial<TableTypes<'assignment'>> & {
  assignment_id?: string | null;
  lesson?: HomeworkPathwayLesson | null;
  subject_id?: string | null;
};

/**
 * Represents one node inside the persisted homework pathway.
 */
export type HomeworkPathwayItem = {
  assignment_id?: string | null;
  id?: string | null;
  lesson_id?: string | null;
  chapter_id?: string | null;
  course_id?: string | null;
  lesson?: HomeworkPathwayLesson | null;
  raw_assignment?: HomeworkPathwayAssignment;
};

/**
 * Fetches each unique lesson in one batch so stale-homework validation does not
 * issue duplicate per-lesson API requests when multiple assignments point at
 * the same lesson.
 */
export const fetchLessonsById = async <
  TLesson extends HomeworkPathwayLesson = HomeworkPathwayLesson,
>(
  lessonIds: Array<string | null | undefined>,
  getLessonsBylessonIds: (
    lessonIds: string[],
  ) => Promise<TLesson[] | null | undefined>,
): Promise<Map<string, TLesson>> => {
  const uniqueLessonIds = Array.from(
    new Set(lessonIds.filter((id): id is string => !!id)),
  );

  if (uniqueLessonIds.length === 0) {
    return new Map();
  }

  const lessons = (await getLessonsBylessonIds(uniqueLessonIds)) ?? [];

  return lessons.reduce<Map<string, TLesson>>((lessonMap, lesson) => {
    if (lesson?.id) lessonMap.set(lesson.id, lesson);
    return lessonMap;
  }, new Map());
};

/**
 * Represents the stored homework path along with progress metadata.
 */
export interface HomeworkPath {
  path_id: string;
  lessons: HomeworkPathwayItem[];
  currentIndex: number;
  pendingAssignmentIds?: string[];
  isPlaceholderSnapshot?: boolean;
}

export const getHomeworkPathSignature = (path: HomeworkPath): string =>
  JSON.stringify({
    currentIndex: path.currentIndex,
    isPlaceholderSnapshot: path.isPlaceholderSnapshot,
    lessons: path.lessons.map((item) => [
      item.assignment_id,
      item.lesson_id,
      item.course_id,
    ]),
  });

export const getStoredHomeworkPathSignature = (): string | null => {
  try {
    const storedPath = localStorage.getItem(HOMEWORK_PATHWAY);
    return storedPath
      ? getHomeworkPathSignature(JSON.parse(storedPath) as HomeworkPath)
      : null;
  } catch {
    return null;
  }
};

/**
 * Compares two string arrays in order so we can detect real pathway changes.
 */
export const areStringArraysEqual = (
  left: string[] = [],
  right: string[] = [],
): boolean =>
  left.length === right.length &&
  left.every((value, index) => value === right[index]);

/**
 * Normalizes assignment identifiers because some stored items use `id` and others use `assignment_id`.
 */
export const getHomeworkAssignmentId = (
  assignment?: HomeworkPathwayAssignment | HomeworkPathwayItem | null,
): string | null => {
  const rawId = assignment?.assignment_id ?? assignment?.id ?? null;
  return rawId ? String(rawId) : null;
};

/**
 * Rebuilds the playable tail of the path from the latest pending assignments.
 * Completed nodes and the still-pending active lesson are preserved. New work
 * fills the remaining slots after the active lesson.
 */
export const mergeHomeworkPathWithPendingAssignments = async (
  existingPath: HomeworkPath,
  pendingAssignments: HomeworkPathwayAssignment[],
  pendingAssignmentIds: string[],
  normalizeAssignment: (
    assignment: HomeworkPathwayAssignment,
  ) => Promise<HomeworkPathwayItem | null>,
): Promise<HomeworkPath> => {
  // Keep every completed lesson before the active index exactly as-is.
  const completedCount = Math.min(
    Math.max(existingPath.currentIndex ?? 0, 0),
    existingPath.lessons.length,
  );
  const completedLessons = existingPath.lessons.slice(0, completedCount);
  const activeLesson = existingPath.lessons[completedCount];
  const activeAssignmentId = getHomeworkAssignmentId(activeLesson);
  const activeAssignment = pendingAssignments.find(
    (assignment) => getHomeworkAssignmentId(assignment) === activeAssignmentId,
  );
  const keepActiveLesson = Boolean(
    activeLesson &&
    activeAssignmentId &&
    activeAssignment &&
    String(activeAssignment.lesson_id) === String(activeLesson.lesson_id),
  );
  const preservedLessons = keepActiveLesson
    ? [...completedLessons, activeLesson]
    : completedLessons;
  const remainingSlots = Math.max(5 - preservedLessons.length, 0);

  // Keep preserved assignments out of the remaining queue.
  const preservedAssignmentIds = new Set(
    preservedLessons
      .map((lesson) => getHomeworkAssignmentId(lesson))
      .filter((assignmentId): assignmentId is string => !!assignmentId),
  );

  // Keep the server order for assignments after the active lesson.
  const mergedPendingAssignments: HomeworkPathwayAssignment[] = [];
  const usedAssignmentIds = new Set<string>();

  pendingAssignments.forEach((assignment) => {
    if (mergedPendingAssignments.length >= remainingSlots) return;

    const assignmentId = getHomeworkAssignmentId(assignment);
    if (
      !assignmentId ||
      preservedAssignmentIds.has(assignmentId) ||
      usedAssignmentIds.has(assignmentId)
    ) {
      return;
    }

    mergedPendingAssignments.push(assignment);
    usedAssignmentIds.add(assignmentId);
  });

  // Normalize the final playable slice before saving it back to local storage.
  const normalizedPendingLessons = (
    await Promise.all(
      mergedPendingAssignments
        .slice(0, remainingSlots)
        .map(async (assignment) => normalizeAssignment(assignment)),
    )
  ).filter((lesson): lesson is HomeworkPathwayItem => lesson !== null);

  return {
    ...existingPath,
    lessons: [...preservedLessons, ...normalizedPendingLessons],
    currentIndex: Math.min(
      completedCount,
      preservedLessons.length + normalizedPendingLessons.length,
    ),
    pendingAssignmentIds,
  };
};

/**
 * Removes homework nodes that no longer have enough lesson metadata to be played.
 */
export const filterPlayableHomeworkItems = (
  lessons: Array<HomeworkPathwayItem | null | undefined>,
): HomeworkPathwayItem[] =>
  lessons.filter((lesson): lesson is HomeworkPathwayItem => {
    if (!lesson) return false;

    const lessonId = lesson.lesson_id ?? lesson.lesson?.id ?? null;
    return Boolean(lessonId && lesson.lesson?.id);
  });

/**
 * Detects whether the stored path actually changed before we overwrite local storage.
 */
export const hasHomeworkPathChanged = (
  left: HomeworkPath,
  right: HomeworkPath,
): boolean => {
  if (left.currentIndex !== right.currentIndex) return true;
  if (
    !areStringArraysEqual(
      left.pendingAssignmentIds ?? [],
      right.pendingAssignmentIds ?? [],
    )
  ) {
    return true;
  }
  if (left.lessons.length !== right.lessons.length) return true;

  return left.lessons.some((lesson, index) => {
    return (
      getHomeworkAssignmentId(lesson) !==
      getHomeworkAssignmentId(right.lessons[index])
    );
  });
};

export const getHomeworkStickerSessionSignature = (): string[] => {
  const sessionValue = (key: string, fallback: string) => {
    const raw = sessionStorage.getItem(key);
    return parsePathwayStickerSession(raw, 'homework_pathway')
      ? (raw ?? fallback)
      : fallback;
  };

  return [
    sessionValue(AUTO_OPEN_STICKER_PREVIEW_KEY, 'no-sticker-preview'),
    sessionValue(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      'no-sticker-completion',
    ),
    sessionValue(
      PENDING_PATHWAY_STICKER_REWARD_KEY,
      'no-pending-sticker-reward',
    ),
  ];
};

export const buildAndSaveInitialHomeworkPath = async (
  api: ApiHandler,
  student: TableTypes<'user'>,
  pendingAssignments: HomeworkPathwayAssignment[],
  subjectId: string | undefined,
  normalizeAssignment: (
    assignment: HomeworkPathwayAssignment,
  ) => Promise<HomeworkPathwayItem | null>,
  saveHomeworkPath: (
    student: TableTypes<'user'>,
    path: HomeworkPath,
  ) => Promise<void>,
  setSelectedSubject: (subjectId: string) => void,
  isCurrentRequest: () => boolean = () => true,
): Promise<HomeworkPath | null> => {
  if (!isCurrentRequest()) return null;
  if (!pendingAssignments.length) {
    const emptyPath: HomeworkPath = {
      path_id: uuidv4(),
      lessons: [],
      currentIndex: 0,
      pendingAssignmentIds: [],
    };
    if (!isCurrentRequest()) return null;
    await saveHomeworkPath(student, emptyPath);
    return emptyPath;
  }

  const pendingBySubject: Record<string, HomeworkPathwayAssignment[]> = {};
  for (const assignment of pendingAssignments) {
    if (!assignment.lesson_id) continue;
    const lesson =
      assignment.lesson ??
      (assignment.lesson_id ? await api.getLesson(assignment.lesson_id) : null);
    if (!isCurrentRequest()) return null;
    if (lesson?.subject_id) {
      pendingBySubject[lesson.subject_id] = [
        ...(pendingBySubject[lesson.subject_id] || []),
        assignment,
      ];
    }
  }

  let maxPending = 0;
  let subjectsWithMaxPending: string[] = [];
  Object.keys(pendingBySubject).forEach((subject) => {
    const length = pendingBySubject[subject].length;
    if (length > maxPending) {
      maxPending = length;
      subjectsWithMaxPending = [subject];
    } else if (length === maxPending) {
      subjectsWithMaxPending.push(subject);
    }
  });

  const bestSubject = subjectsWithMaxPending[0];
  const assignmentsForSubject = pendingBySubject[bestSubject] || [];
  assignmentsForSubject.sort((a, b) => {
    const isAManual = a.source === 'manual';
    const isBManual = b.source === 'manual';
    if (isAManual && !isBManual) return -1;
    if (!isAManual && isBManual) return 1;
    return 0;
  });

  const lessonsWithDetails = await Promise.all(
    assignmentsForSubject
      .slice(0, 5)
      .map((assignment) => normalizeAssignment(assignment)),
  );
  if (!isCurrentRequest()) return null;
  const newHomeworkPath: HomeworkPath = {
    path_id: uuidv4(),
    lessons: filterPlayableHomeworkItems(lessonsWithDetails),
    currentIndex: 0,
    pendingAssignmentIds: pendingAssignments
      .map((assignment) => assignment.id ?? assignment.assignment_id)
      .filter((id): id is string => !!id)
      .map(String),
  };

  if (!isCurrentRequest()) return null;
  await saveHomeworkPath(student, newHomeworkPath);
  if (!isCurrentRequest()) return null;
  if (subjectId) setSelectedSubject(subjectId);
  try {
    const changedEvent = {
      user_id: student.id,
      new_path_id: newHomeworkPath.path_id,
      subject_id: subjectId ?? null,
      new_course_id: newHomeworkPath.lessons[0]?.course_id ?? null,
      new_lesson_id: newHomeworkPath.lessons[0]?.lesson_id ?? null,
      assignment_id: newHomeworkPath.lessons[0]?.assignment_id ?? null,
      total_lessons_in_path: newHomeworkPath.lessons.length,
      lesson_ids: newHomeworkPath.lessons.map(
        (lesson) => lesson.lesson_id ?? null,
      ),
      assignment_ids: newHomeworkPath.lessons.map(
        (lesson) => lesson.assignment_id ?? null,
      ),
      changed_at: new Date().toISOString(),
      reason: subjectId ? 'subject_changed' : 'default_pathway',
    };
    Util.logEvent(EVENTS.HOMEWORK_PATHWAY_COURSE_CHANGED, changedEvent);
  } catch (error) {
    logger.error(
      '[HomeworkPathway] Failed to log HOMEWORK_PATHWAY_CHANGED event',
      error,
    );
  }

  return newHomeworkPath;
};
