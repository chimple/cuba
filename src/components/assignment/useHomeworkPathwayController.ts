import { useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ServiceConfig } from '../../services/ServiceConfig';
import {
  EVENTS,
  HOMEWORK_PATHWAY_DROPDOWN,
  HOMEWORK_PATHWAY,
  STICKER_BOOK_CELEBRATION_POPUP_ENABLED,
  STICKER_BOOK_COMPLETION_POPUP,
  TableTypes,
  LIVE_QUIZ,
} from '../../common/constants';
import { Util } from '../../utility/util';
import { useGbContext } from '../../growthbook/Growthbook';
import { useFeatureIsOn } from '@growthbook/growthbook-react';
import logger from '../../utility/logger';
import {
  clearPendingHomeworkStickerFlow,
  clearPendingHomeworkStickerPreviewState,
  hasPendingHomeworkStickerFlow,
  hasPendingHomeworkStickerSession,
  setPendingFinalHomeworkStickerFlow,
} from '../../utility/homeworkStickerFlow';
import {
  areStringArraysEqual,
  buildAndSaveInitialHomeworkPath,
  filterPlayableHomeworkItems,
  fetchLessonsById,
  hasHomeworkPathChanged,
  HomeworkPath,
  HomeworkPathwayAssignment,
  HomeworkPathwayItem,
  mergeHomeworkPathWithPendingAssignments,
} from './homeworkPathwayHelpers';
import { loadHomeworkPathway } from './HomeworkPathway.loader';
import { normalizeHomeworkPathwayAssignment } from './normalizeHomeworkPathwayAssignment';

const HOMEWORK_REWARD_COMPLETED_INDEX_KEY = 'homework_reward_completed_index';
const PENDING_HOMEWORK_REWARD_TRANSITION_KEY =
  'pending_homework_reward_transition';

interface HomeworkPathwayProps {
  initiallyNoHomework?: boolean;
  onPlayMoreHomework?: () => void;
  refreshToken?: number;
  classId?: string | null;
}

export const useHomeworkPathwayController = ({
  initiallyNoHomework = false,
  onPlayMoreHomework,
  refreshToken,
  classId,
}: HomeworkPathwayProps) => {
  const api = ServiceConfig.getI().apiHandler;
  const [loading, setLoading] = useState<boolean>(true);
  const [loadedStudentId, setLoadedStudentId] = useState<string | null>(null);
  const [isChangingSubject, setIsChangingSubject] = useState(false);
  const [boxDetails, setBoxDetails] = useState<{
    cName: string;
    lName: string;
    courseCode?: string;
  } | null>(null);

  const [from, setFrom] = useState<number>(0);
  const [to, setTo] = useState<number>(0);
  const currentStudent = Util.getCurrentStudent();
  const { setGbUpdated } = useGbContext();

  // ✅ New state variables for dropdown logic
  const [isDropdownDisabled, setIsDropdownDisabled] = useState<boolean>(true);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [showDisabledDropdownModal, setShowDisabledDropdownModal] =
    useState<boolean>(false);
  const isDropdownAlwaysEnabled = useFeatureIsOn(HOMEWORK_PATHWAY_DROPDOWN);
  const isStickerBookCelebrationPopupOn = useFeatureIsOn(
    STICKER_BOOK_CELEBRATION_POPUP_ENABLED,
  );
  const isStickerBookCompletionPopupOn = useFeatureIsOn(
    STICKER_BOOK_COMPLETION_POPUP,
  );
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [isHomeworkComplete, setIsHomeworkComplete] =
    useState(initiallyNoHomework);

  useEffect(() => {
    if (initiallyNoHomework) setIsHomeworkComplete(true);
  }, [initiallyNoHomework]);
  const activeSubjectRef = useRef<string | null>(null);
  const subjectChangeRequestRef = useRef(0);
  const pathwayRequestRef = useRef(0);
  const boxDetailsRequestRef = useRef(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const lastPathSignatureRef = useRef<string | null>(null);
  const activeClassId =
    classId === undefined ? Util.getCurrentClass()?.id : classId;

  useEffect(() => {
    if (isStickerBookCelebrationPopupOn) return;

    clearPendingHomeworkStickerPreviewState();
    if (!isStickerBookCompletionPopupOn) {
      clearPendingHomeworkStickerFlow();
    }
  }, [isStickerBookCelebrationPopupOn, isStickerBookCompletionPopupOn]);

  useEffect(() => {
    if (!currentStudent?.id) {
      setLoading(false);
      return;
    }
    if (!activeClassId) {
      setLoadedStudentId(currentStudent.id);
      setLoading(false);
      return;
    }
    updateStarCount(currentStudent);
    fetchHomeworkPathway(
      currentStudent,
      activeSubjectRef.current || selectedSubject || undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentStudent?.id,
    activeClassId,
    isDropdownAlwaysEnabled,
    refreshToken,
  ]);

  const updateStarCount = async (currentStudent: TableTypes<'user'>) => {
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

  const onSubjectChange = (subjectId: string): Promise<void> => {
    if (subjectId === selectedSubject && !isChangingSubject) {
      return Promise.resolve();
    }
    const requestId = ++subjectChangeRequestRef.current;
    const currentStudent = Util.getCurrentStudent();
    setIsChangingSubject(true);
    setIsHomeworkComplete(false);
    boxDetailsRequestRef.current += 1;
    localStorage.removeItem(HOMEWORK_PATHWAY);
    setIsDropdownDisabled(false);
    activeSubjectRef.current = subjectId;
    setSelectedSubject(subjectId);

    return (async () => {
      let pathwayRequestId: number | null = null;
      try {
        if (currentStudent) {
          const pathwayRequest = fetchHomeworkPathway(
            currentStudent,
            subjectId,
          );
          pathwayRequestId = pathwayRequestRef.current;
          await pathwayRequest;
        }
      } finally {
        if (
          requestId === subjectChangeRequestRef.current &&
          (pathwayRequestId === null ||
            pathwayRequestId === pathwayRequestRef.current)
        ) {
          setIsChangingSubject(false);
        }
      }
    })();
  };

  const buildTemporaryStickerHomeworkPath = async (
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

  const normalizeAssignment = (assignment: HomeworkPathwayAssignment) =>
    normalizeHomeworkPathwayAssignment(assignment, api);

  const syncBoxDetailsFromPath = async (
    path: HomeworkPath,
    subjectId?: string,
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
      const [chapter, course] = await Promise.all([
        currentObj.chapter_id
          ? api.getChapterById(currentObj.chapter_id)
          : Promise.resolve(null),
        resolvedSubjectId
          ? api.getCourse(resolvedSubjectId)
          : Promise.resolve(null),
      ]);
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

  const fetchHomeworkPathway = (
    student: TableTypes<'user'>,
    subjectId?: string,
  ): Promise<void> => {
    const requestId = ++pathwayRequestRef.current;
    const isCurrentRequest = () => requestId === pathwayRequestRef.current;

    return loadHomeworkPathway(
      {
        isCurrentRequest,
        activeSubjectRef,
        api,
        buildAndSaveInitialHomeworkPath: (
          pathStudent: TableTypes<'user'>,
          assignments: HomeworkPathwayAssignment[],
          pathSubjectId?: string,
        ) =>
          isCurrentRequest()
            ? buildAndSaveInitialHomeworkPath(
                api,
                pathStudent,
                assignments,
                pathSubjectId,
                normalizeAssignment,
                saveHomeworkPath,
                setSelectedSubject,
                isCurrentRequest,
              )
            : Promise.resolve(null),
        buildTemporaryStickerHomeworkPath,
        isDropdownAlwaysEnabled,
        normalizeAssignment,
        selectedSubject,
        setBoxDetails: (value: typeof boxDetails) => {
          if (isCurrentRequest()) setBoxDetails(value);
        },
        setCurrentIndex: (value: number) => {
          if (isCurrentRequest()) setCurrentIndex(value);
        },
        setIsDropdownDisabled: (value: boolean) => {
          if (isCurrentRequest()) setIsDropdownDisabled(value);
        },
        setIsHomeworkComplete: (value: boolean) => {
          if (isCurrentRequest()) setIsHomeworkComplete(value);
        },
        setLoading: (value: boolean) => {
          if (!isCurrentRequest()) return;
          setLoading(value);
          if (!value) setIsChangingSubject(false);
        },
        onPathReady: (path: HomeworkPath) => {
          if (!isCurrentRequest()) return;
          setLoadedStudentId(student.id);
          const signature = JSON.stringify({
            currentIndex: path.currentIndex,
            isPlaceholderSnapshot: path.isPlaceholderSnapshot,
            lessons: path.lessons.map((item) => [
              item.assignment_id,
              item.lesson_id,
              item.course_id,
            ]),
          });
          if (
            lastPathSignatureRef.current !== null &&
            lastPathSignatureRef.current !== signature
          ) {
            setRefreshKey((previous) => previous + 1);
          }
          lastPathSignatureRef.current = signature;
        },
        setSelectedSubject: (value: string | null) => {
          if (isCurrentRequest()) setSelectedSubject(value);
        },
        syncBoxDetailsFromPath: (path: HomeworkPath, pathSubjectId?: string) =>
          isCurrentRequest()
            ? syncBoxDetailsFromPath(path, pathSubjectId)
            : Promise.resolve(),
        saveHomeworkPath: (...args: Parameters<typeof saveHomeworkPath>) =>
          isCurrentRequest() ? saveHomeworkPath(...args) : Promise.resolve(),
      },
      student,
      subjectId,
    );
  };
  const saveHomeworkPath = async (
    student: TableTypes<'user'>,
    path: HomeworkPath,
  ) => {
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(path));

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

  // ✅ New handler for clicking the disabled dropdown wrapper
  const handleDropdownWrapperClick = () => {
    if (isDropdownDisabled) {
      setShowDisabledDropdownModal(true);
    }
  };

  const handleHomeworkStickerFlowComplete = async () => {
    clearPendingHomeworkStickerFlow();
    localStorage.removeItem(HOMEWORK_PATHWAY);
    setIsHomeworkComplete(false);
    const student = Util.getCurrentStudent();
    if (!student) return;
    const requestId = ++subjectChangeRequestRef.current;
    setIsChangingSubject(true);
    let pathwayRequestId: number | null = null;
    try {
      // Recompute across all subjects after the completed course path has been
      // released, so remaining Homework can advance immediately.
      const pathwayRequest = fetchHomeworkPathway(student);
      pathwayRequestId = pathwayRequestRef.current;
      await pathwayRequest;
    } finally {
      if (
        requestId === subjectChangeRequestRef.current &&
        (pathwayRequestId === null ||
          pathwayRequestId === pathwayRequestRef.current)
      ) {
        setIsChangingSubject(false);
      }
    }
  };

  const handleHomeworkComplete = async () => {
    const student = Util.getCurrentStudent();
    if (!student) return;
    if (!isStickerBookCelebrationPopupOn) {
      clearPendingHomeworkStickerPreviewState();
      if (!isStickerBookCompletionPopupOn) {
        clearPendingHomeworkStickerFlow();
      }
    }

    const resolveHomeworkCompletionState = async () => {
      await fetchHomeworkPathway(student);

      const refreshedPathStr = localStorage.getItem(HOMEWORK_PATHWAY);
      if (!refreshedPathStr) {
        setIsHomeworkComplete(!hasPendingHomeworkStickerFlow());
        return;
      }

      try {
        const refreshedPath = JSON.parse(refreshedPathStr) as HomeworkPath;
        const hasLessons =
          Array.isArray(refreshedPath.lessons) &&
          refreshedPath.lessons.length > 0;

        setIsHomeworkComplete(!hasLessons && !hasPendingHomeworkStickerFlow());
      } catch (error) {
        logger.error(
          'Failed to resolve refreshed homework completion state',
          error,
        );
        setIsHomeworkComplete(!hasPendingHomeworkStickerFlow());
      }
    };

    const pathStr = localStorage.getItem(HOMEWORK_PATHWAY);
    if (pathStr) {
      try {
        const path = JSON.parse(pathStr) as HomeworkPath;
        const newIndex = (path.currentIndex || 0) + 1;

        if (newIndex >= path.lessons.length) {
          const hasPendingStickerFlow =
            (isStickerBookCelebrationPopupOn ||
              isStickerBookCompletionPopupOn) &&
            hasPendingHomeworkStickerSession();

          if (hasPendingStickerFlow) {
            path.currentIndex = newIndex;
            await saveHomeworkPath(student, path);
            setCurrentIndex(newIndex);
            if (!isDropdownAlwaysEnabled) {
              setIsDropdownDisabled(newIndex > 0);
            }
            await syncBoxDetailsFromPath(path, selectedSubject || undefined);
            setRefreshKey((prev) => prev + 1);
          } else {
            localStorage.removeItem(HOMEWORK_PATHWAY);
            await resolveHomeworkCompletionState();
          }
        } else {
          path.currentIndex = newIndex;
          await saveHomeworkPath(student, path);
          setCurrentIndex(newIndex);
          if (!isDropdownAlwaysEnabled) {
            setIsDropdownDisabled(newIndex > 0);
          }
          await syncBoxDetailsFromPath(path, selectedSubject || undefined);
          setRefreshKey((prev) => prev + 1);
        }
      } catch (e) {
        logger.error('Failed to update homework progress', e);
        await resolveHomeworkCompletionState();
      }
    } else {
      await resolveHomeworkCompletionState();
    }
  };

  return {
    activeSubjectRef,
    boxDetails,
    fetchHomeworkPathway,
    hasActiveClass: Boolean(activeClassId),
    loadedStudentId,
    isChangingSubject,
    handleDropdownWrapperClick,
    handleHomeworkStickerFlowComplete,
    handleHomeworkComplete,
    isDropdownDisabled,
    isHomeworkComplete,
    loading,
    onPlayMoreHomework,
    onSubjectChange,
    refreshKey,
    selectedSubject,
    setIsHomeworkComplete,
    setShowDisabledDropdownModal,
    showDisabledDropdownModal,
  };
};
