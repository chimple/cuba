import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ServiceConfig } from '../../services/ServiceConfig';
import {
  HOMEWORK_PATHWAY_DROPDOWN,
  HOMEWORK_PATHWAY,
  STICKER_BOOK_CELEBRATION_POPUP_ENABLED,
  STICKER_BOOK_COMPLETION_POPUP,
  TableTypes,
} from '../../common/constants';
import { Util } from '../../utility/util';
import { useGbContext } from '../../growthbook/Growthbook';
import { useFeatureIsOn } from '@growthbook/growthbook-react';
import logger from '../../utility/logger';
import {
  buildTemporaryStickerHomeworkPath,
  getPathSignature,
  getStoredHomeworkSubject,
  syncHomeworkBoxDetailsFromPath,
  updateHomeworkStarCount,
  saveHomeworkPathWithEvent,
} from './homeworkPathwayControllerHelpers';
import {
  clearPendingHomeworkStickerFlow,
  clearPendingHomeworkStickerPreviewState,
  hasPendingHomeworkStickerFlow,
  hasPendingHomeworkStickerSession,
  setPendingFinalHomeworkStickerFlow,
} from '../../utility/homeworkStickerFlow';
import {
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
import {
  HOMEWORK_COURSE_PATH_UPDATED,
  getCachedHomeworkCourseState,
  isHomeworkCoursePathCurrent,
  markHomeworkAssignmentsCacheStale,
  persistHomeworkPath,
} from './homeworkPathwayLocalCache';

const HOMEWORK_REWARD_COMPLETED_INDEX_KEY = 'homework_reward_completed_index';
const PENDING_HOMEWORK_REWARD_TRANSITION_KEY =
  'pending_homework_reward_transition';

interface HomeworkPathwayProps {
  initiallyNoHomework?: boolean;
  onPlayMoreHomework?: () => void;
  refreshToken?: number;
  classId?: string | null;
  isLessonReturn?: boolean;
}

export const useHomeworkPathwayController = ({
  initiallyNoHomework = false,
  onPlayMoreHomework,
  refreshToken,
  classId,
  isLessonReturn = false,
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
  const [selectedSubject, setSelectedSubject] = useState<string | null>(() =>
    isLessonReturn ? getStoredHomeworkSubject() : null,
  );
  const [isHomeworkComplete, setIsHomeworkComplete] =
    useState(initiallyNoHomework);

  useEffect(() => {
    if (initiallyNoHomework) setIsHomeworkComplete(true);
  }, [initiallyNoHomework]);
  const activeSubjectRef = useRef<string | null>(selectedSubject);
  const subjectChangeRequestRef = useRef(0);
  const pathwayRequestRef = useRef(0);
  const boxDetailsRequestRef = useRef(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const lastPathSignatureRef = useRef<string | null>(null);
  const activeClassId =
    classId === undefined ? Util.getCurrentClass()?.id : classId;

  useEffect(() => {
    if (!currentStudent?.id || !activeClassId) return;
    const handleCachedPathUpdate = (event: Event) => {
      const {
        studentId,
        classId: updatedClassId,
        path,
      } = (
        event as CustomEvent<{
          studentId: string;
          classId: string;
          path: HomeworkPath;
        }>
      ).detail;
      if (
        studentId !== currentStudent.id ||
        updatedClassId !== activeClassId ||
        hasPendingHomeworkStickerFlow() ||
        hasPendingHomeworkStickerSession()
      )
        return;

      const activePathStr = localStorage.getItem(HOMEWORK_PATHWAY);
      if (activePathStr) {
        try {
          const activePath = JSON.parse(activePathStr) as HomeworkPath;
          if (activePath.lessons?.length > activePath.currentIndex) return;
        } catch {
          // A damaged active path must not block a freshly built path.
        }
      }
      const courseId = path.lessons[0]?.course_id;
      if (!courseId) return;
      if (
        activeSubjectRef.current &&
        activeSubjectRef.current !== String(courseId)
      ) {
        return;
      }
      const signature = getPathSignature(path);
      if (lastPathSignatureRef.current === signature) return;
      pathwayRequestRef.current += 1;
      localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(path));
      activeSubjectRef.current = String(courseId);
      setSelectedSubject(String(courseId));
      setLoadedStudentId(studentId);
      setCurrentIndex(path.currentIndex);
      setIsHomeworkComplete(false);
      setIsChangingSubject(false);
      setLoading(false);
      lastPathSignatureRef.current = signature;
      setRefreshKey((previous) => previous + 1);
      void syncBoxDetailsFromPath(path, String(courseId));
    };
    window.addEventListener(
      HOMEWORK_COURSE_PATH_UPDATED,
      handleCachedPathUpdate,
    );
    return () =>
      window.removeEventListener(
        HOMEWORK_COURSE_PATH_UPDATED,
        handleCachedPathUpdate,
      );
  }, [currentStudent?.id, activeClassId]);

  // HomeworkPathway can remain mounted while the player is open. Restore the
  // course recorded in the returned path before the browser paints the page,
  // so the dropdown never briefly shows the previous course.
  useLayoutEffect(() => {
    if (!isLessonReturn) return;
    const storedSubject = getStoredHomeworkSubject();
    if (!storedSubject) return;
    if (
      storedSubject !== selectedSubject ||
      storedSubject !== activeSubjectRef.current
    ) {
      activeSubjectRef.current = storedSubject;
      setSelectedSubject(storedSubject);
    }
  }, [isLessonReturn, refreshToken, selectedSubject]);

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
    void updateHomeworkStarCount(currentStudent, api, setFrom, setTo);
    fetchHomeworkPathway(
      currentStudent,
      activeSubjectRef.current || selectedSubject || undefined,
      Boolean(refreshToken) && !isLessonReturn,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentStudent?.id,
    activeClassId,
    isDropdownAlwaysEnabled,
    isLessonReturn,
    refreshToken,
  ]);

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
          const currentClassId = activeClassId ?? '';
          const {
            path: cachedPath,
            assignments: localAssignments,
            isCurrent: cachedPathIsCurrent,
          } = currentClassId
            ? getCachedHomeworkCourseState(
                currentStudent.id,
                currentClassId,
                subjectId,
              )
            : { path: undefined, assignments: undefined, isCurrent: false };
          const localPath =
            (cachedPathIsCurrent ? cachedPath : undefined) ??
            (localAssignments?.length
              ? await buildAndSaveInitialHomeworkPath(
                  api,
                  currentStudent,
                  localAssignments,
                  subjectId,
                  normalizeAssignment,
                  saveHomeworkPath,
                  setSelectedSubject,
                  () => requestId === subjectChangeRequestRef.current,
                )
              : null);
          if (requestId !== subjectChangeRequestRef.current) return;
          if (localPath?.lessons.length) {
            persistHomeworkPath(
              currentStudent.id,
              currentClassId,
              localPath,
              true,
            );
            lastPathSignatureRef.current = getPathSignature(localPath);
            setLoadedStudentId(currentStudent.id);
            const localPathIsCurrent = isHomeworkCoursePathCurrent(
              localPath,
              localAssignments,
            );
            if (localPathIsCurrent) {
              setRefreshKey((previous) => previous + 1);
              setIsChangingSubject(false);
              void syncBoxDetailsFromPath(localPath, subjectId);
            }
          }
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

  const normalizeAssignment = (assignment: HomeworkPathwayAssignment) =>
    normalizeHomeworkPathwayAssignment(assignment, api);

  const syncBoxDetailsFromPath = (path: HomeworkPath, subjectId?: string) =>
    syncHomeworkBoxDetailsFromPath(
      api,
      path,
      subjectId,
      boxDetailsRequestRef,
      setBoxDetails,
    );

  const fetchHomeworkPathway = (
    student: TableTypes<'user'>,
    subjectId?: string,
    preferCachedPath = false,
  ): Promise<void> => {
    if (preferCachedPath && subjectId && activeClassId) {
      const { path: cachedPath, isCurrent: cachedPathIsCurrent } =
        getCachedHomeworkCourseState(student.id, activeClassId, subjectId);

      if (cachedPathIsCurrent && cachedPath) {
        activeSubjectRef.current = subjectId;
        setSelectedSubject(subjectId);
        persistHomeworkPath(student.id, activeClassId, cachedPath, true);
        setLoadedStudentId(student.id);
        setCurrentIndex(cachedPath.currentIndex ?? 0);
        setIsHomeworkComplete(false);
        setIsChangingSubject(false);
        if (isDropdownAlwaysEnabled) {
          setIsDropdownDisabled(false);
        } else {
          setIsDropdownDisabled((cachedPath.currentIndex ?? 0) > 0);
        }
        const signature = getPathSignature(cachedPath);
        if (lastPathSignatureRef.current !== signature) {
          setRefreshKey((previous) => previous + 1);
        }
        lastPathSignatureRef.current = signature;
        void syncBoxDetailsFromPath(cachedPath, subjectId);
      } else {
        setIsChangingSubject(true);
      }
    }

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
        buildTemporaryStickerHomeworkPath: (
          currClassId: string,
          preferredCourseId?: string,
        ) =>
          buildTemporaryStickerHomeworkPath(
            api,
            currClassId,
            preferredCourseId,
          ),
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
          persistHomeworkPath(student.id, activeClassId, path);
          const signature = getPathSignature(path);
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
  const saveHomeworkPath = (student: TableTypes<'user'>, path: HomeworkPath) =>
    saveHomeworkPathWithEvent(student, path, activeClassId);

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

          path.currentIndex = newIndex;
          if (activeClassId) {
            persistHomeworkPath(student.id, activeClassId, path);
            markHomeworkAssignmentsCacheStale(student.id, activeClassId);
          }

          if (hasPendingStickerFlow) {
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
