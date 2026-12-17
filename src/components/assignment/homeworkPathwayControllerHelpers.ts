import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { EVENTS, HOMEWORK_PATHWAY, TableTypes } from '../../common/constants';
import type { ApiHandler } from '../../services/api/ApiHandler';
import { Util } from '../../utility/util';
import logger from '../../utility/logger';
import type { HomeworkPath } from './homeworkPathwayHelpers';
import { getHomeworkPathwayMetadata } from './homeworkPathwayMetadata';
import { persistHomeworkPath } from './homeworkPathwayLocalCache';

export type BoxDetails = { cName: string; lName: string; courseCode?: string };

export const getPathSignature = (path: HomeworkPath) =>
  JSON.stringify({
    currentIndex: path.currentIndex,
    isPlaceholderSnapshot: path.isPlaceholderSnapshot,
    lessons: path.lessons.map((item) => [
      item.assignment_id,
      item.lesson_id,
      item.course_id,
    ]),
  });

export const getStoredHomeworkSubject = (): string | null => {
  try {
    const storedPath = localStorage.getItem(HOMEWORK_PATHWAY);
    if (!storedPath) return null;
    const path = JSON.parse(storedPath) as HomeworkPath;
    const courseId = path.lessons?.[0]?.course_id;
    return courseId == null ? null : String(courseId);
  } catch {
    return null;
  }
};

export const updateHomeworkStarCount = async (
  currentStudent: TableTypes<'user'>,
  api: ApiHandler,
  setFrom: Dispatch<SetStateAction<number>>,
  setTo: Dispatch<SetStateAction<number>>,
) => {
  if (!currentStudent?.id) return;

  const studentId = currentStudent.id;
  const dbStars = currentStudent.stars || 0;

  // ⭐ Local-first: read from localStorage (STARS_COUNT/LATEST_STARS) via Util,
  // fallback to DB value if nothing stored.
  const localStars = Util.getLocalStarsForStudent(studentId, dbStars);

  // Decide animation range
  let fromVal = localStars;
  let toVal = localStars;

  if (localStars < dbStars) {
    // DB has more stars (e.g. user played on another device) → animate up to DB
    fromVal = localStars;
    toVal = dbStars;

    // Sync local storage to DB value so future reads start at correct value
    Util.setLocalStarsForStudent(studentId, dbStars);
  } else if (localStars > dbStars) {
    // Local is ahead of the DB (offline play / UI already bumped)
    // For UI we animate from DB → local (if you want that effect)
    fromVal = dbStars;
    toVal = localStars;
  }

  setFrom(fromVal);
  setTo(toVal);

  // Best-effort: if local is ahead, push to backend when online.
  // This keeps DB in sync but UI never waits on it.
  try {
    if (
      typeof navigator === 'undefined' ||
      (navigator && navigator.onLine && localStars > dbStars)
    ) {
      await api.updateStudentStars(studentId, localStars);
    }
  } catch (err) {
    logger.error('[Stars sync] Failed to sync stars with backend', err);
  }
};

export const buildTemporaryStickerHomeworkPath = async (
  api: ApiHandler,
  currClassId: string,
  preferredCourseId?: string,
): Promise<HomeworkPath | null> => {
  try {
    const classCourses = await api.getCoursesForClassStudent(currClassId);
    const selectedCourse =
      classCourses.find((course) => course.id === preferredCourseId) ||
      classCourses[0];

    if (!selectedCourse?.id) return null;

    const placeholderLessons = Array.from({ length: 5 }, (_, index) => ({
      assignment_id: `sticker-placeholder-${index + 1}`,
      lesson_id: `sticker-placeholder-${index + 1}`,
      chapter_id: '',
      course_id: selectedCourse.id,
      lesson: {
        id: `sticker-placeholder-${index + 1}`,
        name: selectedCourse.name || 'Homework',
        image: 'assets/icons/NextNodeIcon.svg',
        plugin_type: 'lido',
      } as TableTypes<'lesson'>,
    }));

    return {
      path_id: uuidv4(),
      lessons: placeholderLessons,
      currentIndex: placeholderLessons.length,
      pendingAssignmentIds: [],
      isPlaceholderSnapshot: true,
    };
  } catch (error) {
    logger.error(
      '[HomeworkPathway] Failed to build temporary sticker homework path',
      error,
    );
    return null;
  }
};

export const syncHomeworkBoxDetailsFromPath = async (
  api: ApiHandler,
  path: HomeworkPath,
  subjectId: string | undefined,
  boxDetailsRequestRef: MutableRefObject<number>,
  setBoxDetails: Dispatch<SetStateAction<BoxDetails | null>>,
) => {
  if (!path.lessons || path.lessons.length === 0) {
    return;
  }

  const idx = path.isPlaceholderSnapshot
    ? 0
    : Math.min(Math.max(path.currentIndex ?? 0, 0), path.lessons.length - 1);
  const currentObj = path.lessons[idx];

  if (!currentObj) return;

  const lessonName = currentObj.lesson?.name || 'Lesson';
  let chapterName = 'Chapter';
  let courseCode: string | undefined;
  const requestId = ++boxDetailsRequestRef.current;

  // Show the selected lesson immediately; chapter/course metadata can arrive
  // after the pathway has become interactive.
  setBoxDetails({ cName: chapterName, lName: lessonName, courseCode });

  try {
    const resolvedSubjectId = subjectId ?? currentObj.course_id ?? null;
    const { chapter, course } = await getHomeworkPathwayMetadata(
      api,
      resolvedSubjectId,
      currentObj.chapter_id,
    );
    if (requestId !== boxDetailsRequestRef.current) return;
    chapterName = chapter?.name || chapterName;
    courseCode = course?.code ?? undefined;
  } catch (error) {
    if (requestId !== boxDetailsRequestRef.current) return;
    logger.error('Failed fetching chapter details', error);
  }

  if (requestId !== boxDetailsRequestRef.current) return;
  setBoxDetails({
    cName: chapterName,
    lName: lessonName,
    courseCode,
  });
};

export const saveHomeworkPathWithEvent = async (
  student: TableTypes<'user'>,
  path: HomeworkPath,
  activeClassId: string | null | undefined,
) => {
  persistHomeworkPath(student.id, activeClassId, path, true);

  if (!path.lessons || path.lessons.length < 5) {
    return;
  }

  const assignmentIds = (path.lessons || []).map(
    (lesson) => lesson.assignment_id ?? null,
  );

  // Build compact list of up to 5 assignment ids with explicit keys (assignment_id_1 .. 5)
  const assignmentSlots: Record<string, string | null> = {};
  for (let i = 0; i < 5; i++) {
    assignmentSlots[`assignment_id_${i + 1}`] = assignmentIds[i] ?? null;
  }

  const eventData = {
    user_id: student.id,
    path_id: path.path_id,
    current_course_id: path.lessons?.[0]?.course_id ?? null,
    current_lesson_id: path.lessons?.[0]?.lesson_id ?? null,
    current_chapter_id: path.lessons?.[0]?.chapter_id ?? null,
    total_lessons_in_path: path.lessons?.length ?? 0,
    lesson_ids: path.lessons?.map((lesson) => lesson.lesson_id ?? null) ?? [],
    assignment_ids: assignmentIds,
    created_at: new Date().toISOString(),
    ...assignmentSlots,
  };

  Util.logEvent(EVENTS.HOMEWORK_PATHWAY_CREATED, eventData);
};
