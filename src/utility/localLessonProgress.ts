import { useEffect } from 'react';
import {
  HOMEWORK_PATHWAY,
  SOURCE,
  STUDENT_RESULT,
  TableTypes,
} from '../common/constants';
import logger from './logger';
import { Util } from './util';

// Activation lesson completion guard.
export const ACTIVATION_LESSON_COMPLETED_EVENT = 'activation-lesson-completed';

const activationLessonCompletedKey = (studentId: string) =>
  `activation_lesson_completed_${studentId}`;

export const hasCompletedActivationLesson = (studentId: string): boolean => {
  try {
    return (
      localStorage.getItem(activationLessonCompletedKey(studentId)) === 'true'
    );
  } catch {
    return false;
  }
};

export const markActivationLessonCompleted = (studentId: string): void => {
  try {
    localStorage.setItem(activationLessonCompletedKey(studentId), 'true');
  } catch {
    // The normal result save still runs if browser storage is unavailable.
  }
  window.dispatchEvent(
    new CustomEvent(ACTIVATION_LESSON_COMPLETED_EVENT, {
      detail: { studentId },
    }),
  );
};

export const useActivationLessonCompletionListener = (
  onCompleted: (studentId: string) => void,
): void => {
  useEffect(() => {
    const handleCompletion = (event: Event) => {
      const studentId = (event as CustomEvent).detail?.studentId;
      if (typeof studentId === 'string') onCompleted(studentId);
    };
    window.addEventListener(
      ACTIVATION_LESSON_COMPLETED_EVENT,
      handleCompletion,
    );
    return () =>
      window.removeEventListener(
        ACTIVATION_LESSON_COMPLETED_EVENT,
        handleCompletion,
      );
  }, [onCompleted]);
};

export const useHomeworkActivationLessonCompletion = <
  T extends { showActivationLessonBanner: boolean },
>(
  studentId: string | undefined,
  classId: string | undefined,
  snapshots: Map<string, T>,
  setBanner: (visible: boolean) => void,
): void => {
  useEffect(() => {
    const handleCompletion = (event: Event) => {
      const completedStudentId = (event as CustomEvent).detail?.studentId;
      if (!studentId || completedStudentId !== studentId) return;
      setBanner(false);
      const key = `${studentId}:${classId}`;
      const snapshot = snapshots.get(key);
      if (snapshot) {
        snapshots.set(key, { ...snapshot, showActivationLessonBanner: false });
      }
    };
    window.addEventListener(
      ACTIVATION_LESSON_COMPLETED_EVENT,
      handleCompletion,
    );
    return () =>
      window.removeEventListener(
        ACTIVATION_LESSON_COMPLETED_EVENT,
        handleCompletion,
      );
  }, [classId, setBanner, snapshots, studentId]);
};

export const hasPlayedLessonThisSession = (studentId: string): boolean => {
  try {
    const raw = sessionStorage.getItem(STUDENT_RESULT);
    return raw ? JSON.parse(raw)?.[studentId] === true : false;
  } catch (error) {
    logger.error('Failed to parse studentResult from sessionStorage', error);
    return false;
  }
};

// Homepage and Homework pathway progress guards.
export interface LocalPathwayProgress {
  activeIndex: number;
  completedNodeIds: string[];
  pathId: string;
}

export interface LocalHomeworkCompletion {
  pathId: string;
  activeIndex: number;
  lessonCount: number;
}

type LearningPathLike = {
  courses?: {
    courseList?: Array<{
      course_id?: string;
      path_id?: string;
      path?: Array<{ lesson_id?: string; isPlayed?: boolean }>;
    }>;
  };
};

export const pathwayProgressStorageKey = (
  studentId: string,
  courseId: string,
) => `pathway_progress_${studentId}_${courseId}`;

const emptyProgress = (pathId: string): LocalPathwayProgress => ({
  activeIndex: 0,
  completedNodeIds: [],
  pathId,
});

export const getPathIdForLesson = (
  learningPathJson: string | null | undefined,
  courseId: string | undefined,
  lessonId: string,
): string | undefined => {
  if (!learningPathJson || !courseId) return undefined;

  try {
    const learningPath = JSON.parse(learningPathJson) as LearningPathLike;
    const course = learningPath.courses?.courseList?.find(
      (candidate) =>
        candidate.course_id === courseId &&
        candidate.path?.some((node) => node.lesson_id === lessonId),
    );
    return course?.path_id;
  } catch {
    return undefined;
  }
};

export const readPathwayProgress = (
  studentId: string,
  courseId: string,
  pathId: string,
): LocalPathwayProgress => {
  const key = pathwayProgressStorageKey(studentId, courseId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return emptyProgress(pathId);

    const parsed = JSON.parse(raw) as Partial<LocalPathwayProgress>;
    if (
      parsed.pathId !== pathId ||
      !Number.isInteger(parsed.activeIndex) ||
      !Array.isArray(parsed.completedNodeIds)
    ) {
      // Discard the old segment after a new pathway ID becomes active.
      localStorage.removeItem(key);
      return emptyProgress(pathId);
    }

    return {
      pathId,
      activeIndex: Math.max(0, parsed.activeIndex as number),
      completedNodeIds: Array.from(
        new Set(
          parsed.completedNodeIds.filter(
            (id): id is string => typeof id === 'string',
          ),
        ),
      ),
    };
  } catch {
    return emptyProgress(pathId);
  }
};

export const recordPathwayLessonCompleted = (
  studentId: string,
  courseId: string,
  pathId: string,
  lessonId: string,
): LocalPathwayProgress => {
  const progress = readPathwayProgress(studentId, courseId, pathId);
  if (!progress.completedNodeIds.includes(lessonId)) {
    progress.completedNodeIds.push(lessonId);
    progress.activeIndex += 1;
  }

  try {
    localStorage.setItem(
      pathwayProgressStorageKey(studentId, courseId),
      JSON.stringify(progress),
    );
  } catch {
    // Pathway/database progression continues if browser storage is unavailable.
  }
  return progress;
};

export const recordLiveQuizPathwayProgress = (
  studentId: string | undefined,
  isLearningPathway: boolean | undefined,
  courseId: string | undefined,
  lessonId: string,
  pathId: string | undefined,
  learningPath: string | null | undefined,
): LocalPathwayProgress | undefined => {
  if (!studentId || !isLearningPathway || !courseId) return undefined;
  const resolvedPathId =
    pathId ?? getPathIdForLesson(learningPath, courseId, lessonId);
  return resolvedPathId
    ? recordPathwayLessonCompleted(
        studentId,
        courseId,
        resolvedPathId,
        lessonId,
      )
    : undefined;
};

export const markQuizPath = (
  student: TableTypes<'user'> | undefined,
  enabled: boolean,
  quizData: { courseId?: string; lessonid: string } | undefined,
): void => {
  if (!enabled || !student || !quizData?.courseId || !quizData.lessonid) return;
  recordLiveQuizPathwayProgress(
    student?.id,
    enabled,
    quizData.courseId,
    quizData.lessonid,
    undefined,
    student ? Util.getLatestLearningPathByUpdatedAt(student) : undefined,
  );
};

export const flushPathwayResultsAtSetEnd = async (
  api: {
    flushFailedPathwayResults: (
      studentId: string,
      source: SOURCE,
      courseId?: string,
    ) => Promise<boolean>;
  },
  studentId: string | undefined,
  source: SOURCE | undefined,
  courseId: string | undefined,
  activeIndex: number,
): Promise<void> => {
  if (activeIndex >= 5 && studentId && source) {
    await api.flushFailedPathwayResults(studentId, source, courseId);
  }
};

export const readCompletedPathwayNodeIds = (
  studentId: string,
  courseId: string,
  pathId: string | undefined,
): Set<string> =>
  new Set(
    pathId
      ? readPathwayProgress(studentId, courseId, pathId).completedNodeIds
      : [],
  );

export const recommendNextUncompletedPathwayLesson = async <
  T extends { lesson_id: string; isPlayed?: boolean },
>(
  path: T[],
  completedNodeIds: Set<string>,
  recommend: (path: T[]) => Promise<T | null | undefined>,
): Promise<T | null> => {
  const recommendationPath = [...path];
  for (let attempt = 0; attempt <= completedNodeIds.size; attempt += 1) {
    const nextLesson = await recommend(recommendationPath);
    if (!nextLesson || !completedNodeIds.has(nextLesson.lesson_id)) {
      return nextLesson ?? null;
    }
    recommendationPath.push({ ...nextLesson, isPlayed: true });
  }
  return null;
};

export const recommendNextCachedLesson = <
  T extends { lesson_id: string; isPlayed?: boolean },
>(
  studentId: string,
  courseId: string,
  pathId: string | undefined,
  path: T[],
  recommend: (path: T[]) => Promise<T | null | undefined>,
): Promise<T | null> =>
  recommendNextUncompletedPathwayLesson(
    path,
    readCompletedPathwayNodeIds(studentId, courseId, pathId),
    recommend,
  );

export const applyCachedPathProgress = <T extends LearningPathLike>(
  learningPath: T,
  studentId: string,
  isRewardPath: boolean,
): T =>
  isRewardPath
    ? learningPath
    : applyLocalPathwayProgress(learningPath, studentId);

export const getPathwayRecommendationCourse = (course: {
  course_id: string;
  subject_id?: string | null;
  framework_id?: string | null;
  course_code?: string | null;
  display_name?: string | null;
  is_pal_consolidated?: boolean | null;
}) => ({
  id: course.course_id,
  subject_id: course.subject_id,
  framework_id: course.framework_id ?? null,
  code: course.course_code ?? null,
  pathway_display_name: course.display_name ?? undefined,
  is_pal_consolidated: course.is_pal_consolidated ?? undefined,
});

export const finishPathway = async (
  api: Parameters<typeof flushPathwayResultsAtSetEnd>[0],
  isLearningPathway: boolean | undefined,
  isReward: boolean,
  source: SOURCE | undefined,
  quizData: { courseId?: string; lessonid: string },
): Promise<void> => {
  if (!isLearningPathway) return;
  const student = Util.getCurrentStudent() as TableTypes<'user'>;
  const pathId = getPathIdForLesson(
    Util.getLatestLearningPathByUpdatedAt(student),
    quizData.courseId,
    quizData.lessonid,
  );
  await flushPathwayResultsAtSetEnd(
    api,
    student.id,
    source,
    quizData.courseId,
    pathId
      ? readPathwayProgress(student.id, quizData.courseId!, pathId).activeIndex
      : 0,
  );
  await Util.updateLearningPath(student, isReward);
};

/** Advance the separate Homework pathway cache before its SQLite result save. */
export const recordHomeworkLessonCompleted = (
  homeworkIndex: number,
  lessonId: string,
  assignmentId?: string,
): LocalHomeworkCompletion | undefined => {
  try {
    const raw = localStorage.getItem(HOMEWORK_PATHWAY);
    if (!raw) return undefined;
    const path = JSON.parse(raw) as {
      path_id?: string;
      lessons?: Array<{
        lesson_id?: string;
        assignment_id?: string;
        raw_assignment?: { id?: string };
      }>;
      currentIndex?: number;
      completedNodeIds?: string[];
    };
    if (!path.path_id || !Array.isArray(path.lessons)) return undefined;

    const item = path.lessons[homeworkIndex];
    const nodeId =
      assignmentId ??
      item?.assignment_id ??
      item?.raw_assignment?.id ??
      item?.lesson_id ??
      lessonId;
    const completedNodeIds = Array.isArray(path.completedNodeIds)
      ? path.completedNodeIds
      : [];
    if (!completedNodeIds.includes(nodeId)) {
      completedNodeIds.push(nodeId);
    }
    path.completedNodeIds = completedNodeIds;
    // Index is absolute, so duplicate completion callbacks cannot double-advance.
    path.currentIndex = Math.max(path.currentIndex ?? 0, homeworkIndex + 1);
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(path));

    return {
      pathId: path.path_id,
      activeIndex: path.currentIndex,
      lessonCount: path.lessons.length,
    };
  } catch {
    return undefined;
  }
};

export const applyLocalPathwayProgress = <T extends LearningPathLike>(
  learningPath: T,
  studentId: string,
): T => {
  const courses = learningPath.courses?.courseList;
  if (!courses) return learningPath;

  for (const course of courses) {
    if (!course.course_id || !course.path_id || !course.path) continue;
    const progress = readPathwayProgress(
      studentId,
      course.course_id,
      course.path_id,
    );
    if (!progress.completedNodeIds.length) continue;

    const completedIds = new Set(progress.completedNodeIds);
    course.path = course.path.map((node) =>
      node.lesson_id && completedIds.has(node.lesson_id)
        ? { ...node, isPlayed: true }
        : node,
    );
  }

  return learningPath;
};

// Failed SQLite result payloads retained until pathway recovery can save them.
export type RecoverablePathwaySource =
  | SOURCE.LEARNING_PATHWAY_HOME_NO_PAL
  | SOURCE.LEARNING_PATHWAY_HOME_PAL
  | SOURCE.LEARNING_PATHWAY_HOMEWORK;

export interface FailedPathwayResult {
  source: RecoverablePathwaySource;
  courseId: string | null;
  result: TableTypes<'result'>;
}

const failedPathwayResultsKey = (studentId: string) =>
  `pathway_failed_results_${studentId}`;

const isRecoverablePathwaySource = (
  source: SOURCE | null | undefined,
): source is RecoverablePathwaySource =>
  source === SOURCE.LEARNING_PATHWAY_HOME_NO_PAL ||
  source === SOURCE.LEARNING_PATHWAY_HOME_PAL ||
  source === SOURCE.LEARNING_PATHWAY_HOMEWORK;

export const saveFailedPathwayResult = (
  studentId: string,
  source: SOURCE | null | undefined,
  courseId: string | undefined,
  result: TableTypes<'result'>,
): boolean => {
  if (!isRecoverablePathwaySource(source)) return false;

  const key = failedPathwayResultsKey(studentId);
  try {
    const raw = localStorage.getItem(key);
    const saved = raw ? (JSON.parse(raw) as FailedPathwayResult[]) : [];
    if (!saved.some((entry) => entry.result?.id === result.id)) {
      saved.push({ source, courseId: courseId ?? null, result });
    }
    localStorage.setItem(key, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
};

export const getFailedPathwayResults = (
  studentId: string,
  source: SOURCE,
  courseId?: string,
): FailedPathwayResult[] => {
  try {
    const raw = localStorage.getItem(failedPathwayResultsKey(studentId));
    const saved = raw ? (JSON.parse(raw) as FailedPathwayResult[]) : [];
    return saved.filter(
      (entry) =>
        entry.source === source &&
        (courseId === undefined || entry.courseId === courseId),
    );
  } catch {
    return [];
  }
};

export const removeFailedPathwayResult = (
  studentId: string,
  resultId: string,
): void => {
  const key = failedPathwayResultsKey(studentId);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const saved = JSON.parse(raw) as FailedPathwayResult[];
    const remaining = saved.filter((entry) => entry.result?.id !== resultId);
    if (remaining.length) {
      localStorage.setItem(key, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Preserve unreadable recovery data for inspection rather than deleting it.
  }
};
