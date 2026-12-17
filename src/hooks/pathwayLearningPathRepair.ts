import { CoursePath, LearningPath, LessonNode } from './useLearningPath';
import { LIDO_ASSESSMENT } from '../common/constants';

type CachedLesson = Partial<
  import('../common/constants').TableTypes<'lesson'>
> | null;

type EnsurePlayableLearningPathResult = {
  currentCourse: CoursePath | null;
  learningPath: LearningPath;
  updated: boolean;
};

type LearningPathRepairOptions = {
  allowCourseSwitch?: boolean;
  allowReplacementLesson?: boolean;
};

const getCourseResolutionOrder = (
  preferredIndex: number,
  totalCourses: number,
): number[] => {
  if (totalCourses <= 0) return [];

  const safeIndex = Math.min(Math.max(preferredIndex, 0), totalCourses - 1);
  const remainingIndexes = Array.from(
    { length: totalCourses },
    (_, index) => index,
  ).filter((index) => index !== safeIndex);

  return [safeIndex, ...remainingIndexes];
};

const hasCoursePathContent = (course?: Pick<CoursePath, 'path'> | null) =>
  Boolean(course?.path?.length);

export const sanitizeLearningPathCourse = async ({
  course,
  getCachedLesson,
  resolveNextLesson,
  allowReplacementLesson = true,
}: {
  course: CoursePath;
  getCachedLesson: (lessonId: string) => Promise<CachedLesson>;
  resolveNextLesson: (course: CoursePath) => Promise<LessonNode | null>;
  allowReplacementLesson?: boolean;
}): Promise<{
  course: CoursePath;
  updated: boolean;
  removedUnassignedAssessments: boolean;
}> => {
  const validPath: LessonNode[] = [];
  let removedUnassignedAssessments = false;
  for (const pathItem of course.path) {
    if (!pathItem?.lesson_id) {
      continue;
    }

    const lesson = await getCachedLesson(pathItem.lesson_id);
    const isUnassignedAssessmentWithoutFramework =
      !course.framework_id &&
      !pathItem.assignment_id &&
      lesson?.plugin_type === LIDO_ASSESSMENT;

    if (isUnassignedAssessmentWithoutFramework) {
      removedUnassignedAssessments = true;
    }

    if (lesson?.id && !isUnassignedAssessmentWithoutFramework) {
      validPath.push({ ...pathItem });
    }
  }

  const removedStaleLessons = validPath.length !== course.path.length;
  const hasActiveLesson = validPath.some((pathItem) => !pathItem.isPlayed);
  let rebuiltPath = validPath;
  let appendedReplacementLesson = false;

  if (!hasActiveLesson && allowReplacementLesson) {
    const nextLesson = await resolveNextLesson({
      ...course,
      path: validPath,
    });

    const nextLessonDetails = nextLesson
      ? await getCachedLesson(nextLesson.lesson_id)
      : null;
    const isUnassignedReplacementWithoutFramework =
      !course.framework_id &&
      !nextLesson?.assignment_id &&
      nextLessonDetails?.plugin_type === LIDO_ASSESSMENT;

    if (nextLesson && !isUnassignedReplacementWithoutFramework) {
      rebuiltPath = [...validPath, nextLesson];
      appendedReplacementLesson = true;
    }
  }

  if (!removedStaleLessons && !appendedReplacementLesson) {
    return {
      course,
      updated: false,
      removedUnassignedAssessments,
    };
  }

  return {
    course: {
      ...course,
      path: rebuiltPath,
    },
    updated: true,
    removedUnassignedAssessments,
  };
};

export const ensurePlayableLearningPath = async ({
  learningPath,
  getCachedLesson,
  resolveNextLesson,
  options,
}: {
  learningPath: LearningPath;
  getCachedLesson: (lessonId: string) => Promise<CachedLesson>;
  resolveNextLesson: (course: CoursePath) => Promise<LessonNode | null>;
  options?: LearningPathRepairOptions;
}): Promise<EnsurePlayableLearningPathResult> => {
  const allowCourseSwitch = options?.allowCourseSwitch ?? true;
  const allowReplacementLesson = options?.allowReplacementLesson ?? true;
  const courseList = learningPath.courses?.courseList ?? [];
  const courseResolutionOrder = getCourseResolutionOrder(
    learningPath.courses?.currentCourseIndex ?? 0,
    courseList.length,
  );

  if (!courseResolutionOrder.length) {
    return { currentCourse: null, learningPath, updated: false };
  }

  const nextCourseList = [...courseList];
  let currentCourseIndex = learningPath.courses.currentCourseIndex ?? 0;
  let updated = false;
  const coursesToRemove = new Set<number>();

  for (const courseIndex of courseResolutionOrder) {
    const course = nextCourseList[courseIndex];
    if (!course) continue;

    const sanitizedCourse = await sanitizeLearningPathCourse({
      course,
      getCachedLesson,
      resolveNextLesson,
      allowReplacementLesson,
    });

    if (sanitizedCourse.updated) {
      nextCourseList[courseIndex] = sanitizedCourse.course;
      updated = true;
    }

    const hasPathContent = hasCoursePathContent(nextCourseList[courseIndex]);
    const shouldRemoveEmptyCourse =
      !hasPathContent &&
      (!course.framework_id || sanitizedCourse.removedUnassignedAssessments);

    if (shouldRemoveEmptyCourse) {
      coursesToRemove.add(courseIndex);
      updated = true;
      continue;
    }

    if (hasPathContent) {
      if (allowCourseSwitch && currentCourseIndex !== courseIndex) {
        currentCourseIndex = courseIndex;
        updated = true;
      }
      break;
    }

    if (!allowCourseSwitch && courseIndex === currentCourseIndex) {
      break;
    }
  }

  if (coursesToRemove.size > 0) {
    const previousCurrentCourseIndex = currentCourseIndex;
    const filteredCourseList = nextCourseList.filter(
      (_course, index) => !coursesToRemove.has(index),
    );

    if (coursesToRemove.has(previousCurrentCourseIndex)) {
      const nextPlayableIndex = filteredCourseList.findIndex((course) =>
        hasCoursePathContent(course),
      );
      currentCourseIndex = nextPlayableIndex >= 0 ? nextPlayableIndex : 0;
    } else {
      currentCourseIndex = nextCourseList
        .slice(0, previousCurrentCourseIndex)
        .filter((_course, index) => !coursesToRemove.has(index)).length;
    }

    nextCourseList.length = 0;
    nextCourseList.push(...filteredCourseList);
  }

  const currentCourse = nextCourseList[currentCourseIndex] ?? null;

  if (!updated) {
    return {
      currentCourse,
      learningPath,
      updated: false,
    };
  }

  return {
    currentCourse,
    updated: true,
    learningPath: {
      ...learningPath,
      updated_at: new Date().toISOString(),
      courses: {
        ...learningPath.courses,
        courseList: nextCourseList,
        currentCourseIndex,
      },
    },
  };
};
