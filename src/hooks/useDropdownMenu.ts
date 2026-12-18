import { FC, useEffect, useRef, useState } from 'react';
import {
  COURSE_CHANGED,
  PATHWAY_COURSE_CHANGE_STARTED,
  EVENTS,
  LIVE_QUIZ,
  LATEST_LEARNING_PATH,
  REWARD_LEARNING_PATH,
  TableTypes,
} from '../common/constants';
import SelectIconImage from '../components/displaySubjects/SelectIconImage';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import { CoursePath, LessonNode } from './useLearningPath';
import logger from '../utility/logger';
import { downloadMissingCourseIcons } from '../utility/courseIconDeviceCache';
import { getCachedImageSrc } from '../utility/imageCache';
import { fetchLessonsById } from '../components/assignment/homeworkPathwayHelpers';
import {
  CourseDetails,
  getCachedCourseImageUrl,
  getCourseDisplayName,
  truncateCourseName,
} from './dropdownMenuDisplay';

const homeworkDropdownSnapshots = new Map<string, CourseDetails[]>();
const learningDropdownSnapshotKey = (studentId: string) =>
  `learning_dropdown_snapshot_${studentId}`;

const getLearningDropdownPreview = (
  student: ReturnType<typeof Util.getCurrentStudent>,
): { courses: CourseDetails[]; selectedIndex: number } | null => {
  if (!student?.id || !student.learning_path) return null;
  try {
    const path = JSON.parse(student.learning_path) as {
      courses?: {
        currentCourseIndex?: number;
        courseList?: Array<{
          course_id?: string;
          display_name?: string;
          course_code?: string | null;
        }>;
      };
    };
    const entries = path.courses?.courseList ?? [];
    const saved = JSON.parse(
      localStorage.getItem(learningDropdownSnapshotKey(student.id)) ?? '[]',
    ) as CourseDetails[];
    const savedById = new Map(
      saved
        .filter((detail) => detail?.course?.id)
        .map((detail) => [String(detail.course.id), detail]),
    );
    return {
      selectedIndex: path.courses?.currentCourseIndex ?? 0,
      courses: entries
        .filter((entry) => !!entry.course_id)
        .map((entry) => {
          const courseId = String(entry.course_id);
          const cached = savedById.get(courseId);
          return cached
            ? {
                ...cached,
                displayName: entry.display_name ?? cached.displayName,
              }
            : {
                course: {
                  id: courseId,
                  name: entry.display_name || entry.course_code || 'Course',
                } as TableTypes<'course'>,
                displayName: entry.display_name,
              };
        }),
    };
  } catch {
    return null;
  }
};

interface DropdownMenuProps {
  disabled?: boolean;
  hideArrow?: boolean;
  onCourseChange?: () => void; // used by LearningPathway
  onSubjectChange?: (subjectId: string) => void | Promise<void>; // used by HomeworkPathway & LP
  selectedSubject?: string | null; // external controlled value (Homework)
  syncWithLearningPath?: boolean;
  homeworkClassId?: string | null;
  refreshToken?: number;
}

export const useDropdownMenu = ({
  disabled = false,
  hideArrow = false,
  onCourseChange,
  onSubjectChange,
  selectedSubject = null,
  syncWithLearningPath = true,
  homeworkClassId,
  refreshToken = 0,
}: DropdownMenuProps) => {
  const currentStudentAtRender = Util.getCurrentStudent();
  const studentId = currentStudentAtRender?.id;
  const classId =
    homeworkClassId === undefined
      ? Util.getCurrentClass()?.id
      : homeworkClassId;
  const homeworkSnapshotKey =
    !syncWithLearningPath && studentId && classId
      ? `${studentId}:${classId}`
      : null;
  const cachedCourseDetails = homeworkSnapshotKey
    ? homeworkDropdownSnapshots.get(homeworkSnapshotKey)
    : undefined;
  const learningPreview = syncWithLearningPath
    ? getLearningDropdownPreview(currentStudentAtRender)
    : null;
  const initialCourseDetails =
    cachedCourseDetails ?? learningPreview?.courses ?? [];
  const [expanded, setExpanded] = useState<boolean>(false);
  const [courseDetails, setCourseDetails] =
    useState<CourseDetails[]>(initialCourseDetails);
  const [selected, setSelected] = useState<CourseDetails | null>(() => {
    const requestedCourse = initialCourseDetails.find(
      (detail) => String(detail.course.id) === String(selectedSubject),
    );
    if (requestedCourse) return requestedCourse;
    if (!syncWithLearningPath && selectedSubject) return null;
    return (
      initialCourseDetails[learningPreview?.selectedIndex ?? 0] ??
      initialCourseDetails[0] ??
      null
    );
  });
  const selectedSubjectRef = useRef(selectedSubject);
  const latestSelectionRef = useRef(0);
  const localSelectionQueueRef = useRef<Promise<void>>(Promise.resolve());
  const courseSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const courseDetailsRequestRef = useRef(0);
  const previousHomeworkSnapshotKey = useRef(homeworkSnapshotKey);
  const currentHomeworkSnapshotKey = useRef(homeworkSnapshotKey);
  currentHomeworkSnapshotKey.current = homeworkSnapshotKey;
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const api = ServiceConfig.getI().apiHandler;

  useEffect(() => {
    if (
      !syncWithLearningPath &&
      previousHomeworkSnapshotKey.current !== homeworkSnapshotKey
    ) {
      const nextCourses = homeworkSnapshotKey
        ? (homeworkDropdownSnapshots.get(homeworkSnapshotKey) ?? [])
        : [];
      setCourseDetails(nextCourses);
      setSelected(
        nextCourses.find(
          (detail) => String(detail.course.id) === String(selectedSubject),
        ) ??
          (selectedSubject ? null : nextCourses[0]) ??
          null,
      );
    }
    previousHomeworkSnapshotKey.current = homeworkSnapshotKey;
    void fetchLearningPathCourseDetails();
  }, [homeworkSnapshotKey, refreshToken, syncWithLearningPath]);

  useEffect(() => {
    if (!syncWithLearningPath) return;

    const syncLearningPathCourse = () => {
      fetchLearningPathCourseDetails().catch((error) => {
        logger.error('Error syncing learning path dropdown:', error);
      });
    };

    window.addEventListener(COURSE_CHANGED, syncLearningPathCourse);

    return () => {
      window.removeEventListener(COURSE_CHANGED, syncLearningPathCourse);
    };
  }, [syncWithLearningPath]);

  useEffect(() => {
    // For HomeworkPathway: keep internal "selected" in sync with selectedSubject
    if (!syncWithLearningPath) {
      selectedSubjectRef.current = selectedSubject;
    }
    if (!syncWithLearningPath && selectedSubject && courseDetails.length) {
      const matched = courseDetails.find(
        (detail) => String(detail.course.id) === String(selectedSubject),
      );
      setSelected(matched ?? null);
    }
  }, [selectedSubject, courseDetails, syncWithLearningPath]);

  const loadCourseDetails = async (
    courseIds: string[],
  ): Promise<CourseDetails[]> => {
    const uniqueCourseIds = Array.from(new Set(courseIds.filter(Boolean)));
    const coursePromises: Promise<CourseDetails | null>[] = uniqueCourseIds.map(
      async (courseId) => {
        try {
          const course = await api.getCourse(courseId);
          if (!course) return null;

          const [gradeDoc, curriculumDoc] = await Promise.all([
            course.grade_id
              ? api.getGradeById(course.grade_id)
              : Promise.resolve(null),
            course.curriculum_id
              ? api.getCurriculumById(course.curriculum_id)
              : Promise.resolve(null),
          ]);

          return { course, grade: gradeDoc, curriculum: curriculumDoc };
        } catch (err) {
          logger.error('Failed to fetch homework course', err);
          return null;
        }
      },
    );

    return (await Promise.all(coursePromises)).filter(
      Boolean,
    ) as CourseDetails[];
  };

  const fetchLearningPathCourseDetails = async () => {
    const requestId = ++courseDetailsRequestRef.current;
    try {
      const currentStudent = await Util.getCurrentStudent();
      if (requestId !== courseDetailsRequestRef.current) return;

      // ?? HOMEWORK MODE: don't depend on HOMEWORK_PATHWAY at all
      if (!syncWithLearningPath) {
        if (!currentStudent?.id || !classId) {
          if (homeworkClassId === null) return;
          setCourseDetails([]);
          return;
        }

        // ?? Get ALL pending assignments for this class & student
        const all = await api.getPendingAssignments(classId, currentStudent.id);
        const pendingAssignments = all.filter((a) => a.type !== LIVE_QUIZ);
        const lessonById = await fetchLessonsById(
          pendingAssignments.map((assignment) => assignment.lesson_id),
          api.getLessonsBylessonIds.bind(api),
        );
        const resolvedPendingAssignments = pendingAssignments.filter(
          (assignment) => {
            if (!assignment.lesson_id) return false;
            if (!lessonById.has(assignment.lesson_id)) {
              logger.warn(
                '[DropdownMenu] Skipping stale pending homework assignment with missing lesson metadata',
                {
                  assignmentId: assignment.id ?? null,
                  lessonId: assignment.lesson_id ?? null,
                },
              );
              return false;
            }
            return true;
          },
        );
        const pendingCourseIds = resolvedPendingAssignments
          .map((assignment) => assignment.course_id)
          .filter((id): id is string => !!id);
        const fallbackCourses =
          pendingCourseIds.length > 0
            ? []
            : await api.getCoursesForClassStudent(classId);
        const detailedCourses = await loadCourseDetails(
          pendingCourseIds.length > 0
            ? pendingCourseIds
            : fallbackCourses.map((course) => String(course.id)),
        );

        if (
          requestId !== courseDetailsRequestRef.current ||
          currentHomeworkSnapshotKey.current !== homeworkSnapshotKey
        )
          return;

        if (homeworkSnapshotKey) {
          homeworkDropdownSnapshots.set(homeworkSnapshotKey, detailedCourses);
        }
        setCourseDetails(detailedCourses);

        // initial selection in homework mode
        setSelected((prev) => {
          const requestedSubject = selectedSubjectRef.current;
          if (requestedSubject) {
            const matched = detailedCourses.find(
              (detail) => String(detail.course.id) === String(requestedSubject),
            );
            return matched ?? null;
          }

          if (prev) {
            const matched = detailedCourses.find(
              (detail) => detail.course.id === prev.course.id,
            );
            if (matched) return matched;
          }

          return detailedCourses[0] || null;
        });

        return;
      }

      // ?? LEARNING PATHWAY MODE (original behaviour)
      const pathToParse = currentStudent
        ? Util.getLatestLearningPathByUpdatedAt(currentStudent)
        : null;
      if (!pathToParse) {
        logger.error('No learning path found for the user');
        return;
      }
      let learningPath = pathToParse ? JSON.parse(pathToParse) : null;
      if (!learningPath) return;
      const { courseList } = learningPath.courses as {
        courseList: CoursePath[];
      };
      const currentIndex = learningPath.courses.currentCourseIndex ?? 0;

      const coursePromises: Promise<CourseDetails | null>[] = [];

      for (const entry of courseList) {
        const promise = (async () => {
          try {
            const course = await api.getCourse(entry.course_id);
            if (!course) return null;

            const [gradeDoc, curriculumDoc] = await Promise.all([
              course.grade_id
                ? api.getGradeById(course.grade_id)
                : Promise.resolve(null),
              course.curriculum_id
                ? api.getCurriculumById(course.curriculum_id)
                : Promise.resolve(null),
            ]);

            return {
              course,
              grade: gradeDoc,
              curriculum: curriculumDoc,
              displayName: entry.display_name,
            };
          } catch (error) {
            logger.error(
              `Failed to fetch details for course ${entry.course_id}`,
              error,
            );
            return null;
          }
        })();

        coursePromises.push(promise);
      }

      const detailedCourses = (await Promise.all(coursePromises)).filter(
        Boolean,
      ) as CourseDetails[];
      if (requestId !== courseDetailsRequestRef.current) return;

      setCourseDetails(detailedCourses);
      if (currentStudent?.id) {
        try {
          localStorage.setItem(
            learningDropdownSnapshotKey(currentStudent.id),
            JSON.stringify(detailedCourses),
          );
        } catch (error) {
          logger.warn('Unable to cache learning pathway courses', error);
        }
      }

      // INITIAL SELECTION LOGIC
      if (!syncWithLearningPath) {
        setSelected((prev) => {
          if (prev) return prev;
          if (selectedSubject) {
            const matched = detailedCourses.find(
              (detail) => String(detail.course.id) === String(selectedSubject),
            );
            if (matched) return matched;
          }
          return detailedCourses[0] || null;
        });
        return;
      }

      const selectedCourseId = courseList[currentIndex]?.course_id;
      setSelected(
        detailedCourses.find(
          (detail) => String(detail.course.id) === String(selectedCourseId),
        ) ??
          detailedCourses[0] ??
          null,
      );
    } catch (error) {
      logger.error('Error in fetchLearningPathCourseDetails:', error);
    }
  };

  const handleSelect = async (subject: CourseDetails) => {
    if (disabled) return;
    let selectionId: number | null = null;
    try {
      setSelected(subject);
      if (!syncWithLearningPath) {
        selectedSubjectRef.current = subject.course.id;
      }
      setExpanded(false);

      // ?? HOMEWORK MODE: DO NOT touch learning_path, only notify subject change
      if (!syncWithLearningPath) {
        if (onSubjectChange) {
          onSubjectChange(subject.course.id);
        }
        return;
      }

      // ?? LEARNING PATHWAY MODE (original behaviour)
      const currentStudent = Util.getCurrentStudent();
      if (!currentStudent?.learning_path) return;

      const pathToParse = Util.getLatestLearningPathByUpdatedAt(currentStudent);
      let learningPath = pathToParse ? JSON.parse(pathToParse) : null;
      if (!learningPath) return;
      const { courseList, currentCourseIndex } = learningPath.courses as {
        courseList: CoursePath[];
        currentCourseIndex: number;
      };
       const selectedCourseIndex = courseList.findIndex(
        (entry) => String(entry.course_id) === String(subject.course.id),
      );

      if (selectedCourseIndex < 0) return;  

      const prevCourse = courseList[currentCourseIndex];
      const prevPathItem = prevCourse?.path?.find(
        (p: LessonNode) => p.isPlayed === false,
      );

      const prevCourseId = prevCourse?.course_id;
      const prevLessonId = prevPathItem?.lesson_id;
      const prevChapterId = prevPathItem?.chapter_id;
      const prevPathId = prevCourse?.path_id;

      selectionId = ++latestSelectionRef.current;
      const currentSelectionId = selectionId;
      learningPath.courses.currentCourseIndex = selectedCourseIndex;
      learningPath.updated_at = new Date().toISOString();
      const selectedPath = JSON.stringify(learningPath);
      window.dispatchEvent(
        new CustomEvent(PATHWAY_COURSE_CHANGE_STARTED, {
          detail: {
            courseId: String(courseList[selectedCourseIndex]?.course_id ?? ''),
          },
        }),
      );
      localSelectionQueueRef.current = localSelectionQueueRef.current
        .catch(() => {})
        .then(async () => {
          if (currentSelectionId !== latestSelectionRef.current) return;
          await Util.setCurrentStudent({
            ...currentStudent,
            learning_path: selectedPath,
          });
          if (currentSelectionId !== latestSelectionRef.current) return;
          localStorage.setItem(
            `${LATEST_LEARNING_PATH}:${currentStudent.id}`,
            JSON.stringify({
              studentId: currentStudent.id,
              learningPath: selectedPath,
              updated_at: new Date(Date.now() + 10000).toISOString(),
            }),
          );
          if (sessionStorage.getItem(REWARD_LEARNING_PATH)) {
            sessionStorage.setItem(REWARD_LEARNING_PATH, selectedPath);
          }
          window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
          onSubjectChange?.(subject.course.id);
          onCourseChange?.();
        });
      await localSelectionQueueRef.current;
      if (currentSelectionId !== latestSelectionRef.current) return;

      // Persist selections in order, skipping choices superseded while queued.
      courseSaveQueueRef.current = courseSaveQueueRef.current
        .catch(() => {})
        .then(async () => {
          if (currentSelectionId !== latestSelectionRef.current) return;
          await api.updateLearningPath(currentStudent, selectedPath);
        });
      await courseSaveQueueRef.current;
      if (currentSelectionId !== latestSelectionRef.current) return;

      const currentCourse = courseList[selectedCourseIndex];
      const currentPathItem = currentCourse?.path?.find(
        (p: LessonNode) => p.isPlayed === false,
      );

      const eventData = {
        user_id: currentStudent.id,
        current_path_id: currentCourse?.path_id,
        current_course_id: currentCourse?.course_id,
        current_lesson_id: currentPathItem?.lesson_id,
        current_chapter_id: currentPathItem?.chapter_id,
        prev_path_id: prevPathId,
        prev_course_id: prevCourseId,
        prev_lesson_id: prevLessonId,
        prev_chapter_id: prevChapterId,
      };

      Util.logEvent(EVENTS.PATHWAY_COURSE_CHANGED, eventData);
    } catch (error) {
      logger.error('Error in handleSelect:', error);
      if (syncWithLearningPath && selectionId === latestSelectionRef.current)
        window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
    }
  };

  const handleToggleExpand = () => {
    if (hideArrow) return;
    requestAnimationFrame(() => setExpanded((prev) => !prev));
  };

  useEffect(() => {
    const preloadImage = async (src: string): Promise<boolean> => {
      const resolvedSrc = await getCachedImageSrc(src);

      return await new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = resolvedSrc;
      });
    };

    // Download online icons in background into the same localSrc path for offline reuse.
    const preloadTasks: Promise<unknown>[] = [];
    const processedSources = new Set<string>();
    const missingIconDownloadTargets: {
      localRelativePath: string;
      remoteUrl: string;
    }[] = [];

    courseDetails.forEach((detail) => {
      const localSrc = `courses/chapter_icons/${detail.course.id}.webp`;
      if (!processedSources.has(localSrc)) {
        processedSources.add(localSrc);
        preloadTasks.push(preloadImage(localSrc));
      }

      const onlineSrc = detail.course.image?.trim() || '';
      if (onlineSrc && !processedSources.has(onlineSrc)) {
        processedSources.add(onlineSrc);
        preloadTasks.push(preloadImage(onlineSrc));
      }

      if (onlineSrc) {
        missingIconDownloadTargets.push({
          localRelativePath: localSrc,
          remoteUrl: onlineSrc,
        });
      }
    });

    preloadTasks.push(downloadMissingCourseIcons(missingIconDownloadTargets));
    void Promise.allSettled(preloadTasks);
  }, [courseDetails]);

  useEffect(() => {
    if (!expanded || !selected) return;
    requestAnimationFrame(() => {
      const ref = itemRefs.current[selected.course.id];
      ref?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [expanded]);

  return {
    SelectIconImage,
    courseDetails,
    disabled,
    expanded,
    getCachedImageUrl: getCachedCourseImageUrl,
    getDisplayName: getCourseDisplayName,
    handleSelect,
    handleToggleExpand,
    hideArrow,
    itemRefs,
    selected,
    truncateName: truncateCourseName,
  };
};
