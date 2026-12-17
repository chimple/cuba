import { memo, useEffect, useRef, useState } from 'react';
import { Util } from '../utility/util';
import ChapterLessonBox from './learningPathway/chapterLessonBox';
import PathwayStructure from './learningPathway/PathwayStructure';
import './LearningPathway.css';
import DropdownMenu from './Home/DropdownMenu';
import { ServiceConfig } from '../services/ServiceConfig';
import { schoolUtil } from '../utility/schoolUtil';
import {
  LATEST_STARS,
  STARS_COUNT,
  TableTypes,
  LEARNING_PATHWAY_MODE,
  CURRENT_PATHWAY_MODE,
  COURSE_CHANGED,
  EVENTS,
} from '../common/constants';
import { useGrowthBook } from '@growthbook/growthbook-react';
import { v4 as uuidv4 } from 'uuid';
import { updateLocalAttributes, useGbContext } from '../growthbook/Growthbook';
import {
  consolidatePalEnabledCourses,
  sortCoursesByStudentLanguage,
  useLearningPath,
} from '../hooks/useLearningPath';
import logger from '../utility/logger';

const LearningPathway: React.FC<{
  isLessonReturn?: boolean;
  showUnlockPending?: boolean;
}> = ({ isLessonReturn = false, showUnlockPending = false }) => {
  const api = ServiceConfig.getI().apiHandler;
  const [from, setFrom] = useState<number>(0);
  const [to, setTo] = useState<number>(0);
  const gb = useGrowthBook();
  const { setGbUpdated } = useGbContext();

  const [mode, setMode] = useState<string>(LEARNING_PATHWAY_MODE.DISABLED);
  const [isModeResolved, setIsModeResolved] = useState(false);
  const [loadedPathContext, setLoadedPathContext] = useState<string | null>(
    null,
  );
  const [courseCode, setCourseCode] = useState<string | undefined>(undefined);
  const courseCodeRequestRef = useRef(0);

  let student = Util.getCurrentStudent();
  const [pathwayReady, setPathwayReady] = useState(false);

  const { getPath } = useLearningPath({
    student,
    gb,
  });

  const getPreferredStudent = (
    localStudent: TableTypes<'user'>,
    fetchedStudent?: TableTypes<'user'>,
  ): TableTypes<'user'> => {
    if (!fetchedStudent) return localStudent;

    const localLearningPath =
      Util.getLatestLearningPathByUpdatedAt(localStudent);
    if (localLearningPath && !fetchedStudent.learning_path) {
      return { ...fetchedStudent, learning_path: localLearningPath };
    }

    return fetchedStudent;
  };

  const updateCourseCodeFromSubject = async (subjectId?: string | null) => {
    if (!subjectId) return;
    const requestId = ++courseCodeRequestRef.current;
    const selectedCourse = await api.getCourse(subjectId);
    if (requestId === courseCodeRequestRef.current)
      setCourseCode(selectedCourse?.code ?? undefined);
  };
  /* -----------------------------------
   * 2️⃣ Resolve mode from GrowthBook
   * ----------------------------------- */
  useEffect(() => {
    if (!gb?.ready || !student?.id) return;

    const currentClass = schoolUtil.getCurrentClass();
    const existingAttributes = gb.getAttributes?.() ?? {};
    // Always target the active student's current class school only.
    const freshSchoolIds = currentClass?.school_id
      ? [currentClass.school_id]
      : [];
    gb.setAttributes({
      ...existingAttributes,
      student_id: student.id,
      school_ids: freshSchoolIds,
    });
    const resolvedMode = gb.getFeatureValue(
      'learning-pathway-mode',
      LEARNING_PATHWAY_MODE.DISABLED,
    ) as string;
    setMode(resolvedMode);
    localStorage.setItem(CURRENT_PATHWAY_MODE, resolvedMode);
    setIsModeResolved(true);
  }, [gb?.ready, student?.id]);

  /* -----------------------------------
   * 3️⃣ Fetch path
   * ----------------------------------- */
  useEffect(() => {
    if (!student?.id || !isModeResolved) return;
    const studentId = student.id;

    const init = async () => {
      try {
        if (!student?.id) return;
        const isLinked = await api.isStudentLinked(student.id);
        const currClass = isLinked ? schoolUtil.getCurrentClass() : null;

        const previousPath = Util.getCurrentStudent()?.learning_path;
        const latest = await api.getUserByDocId(student.id);
        student = getPreferredStudent(student, latest);
        await Util.setCurrentStudent(student);
        const courses = currClass
          ? await api.getCoursesForClassStudent(currClass.id)
          : await api.getCoursesForPathway(student.id);

        const sortedCourses = await sortCoursesByStudentLanguage(
          courses,
          student,
        );
        const learningPathMode = localStorage.getItem(CURRENT_PATHWAY_MODE);
        const mode = learningPathMode ?? LEARNING_PATHWAY_MODE.DISABLED;
        const pathwayCourses = await consolidatePalEnabledCourses(
          sortedCourses,
          mode,
        );
        const learningPath = student.learning_path
          ? JSON.parse(student.learning_path)
          : null;
        const selectedCourseIndex = learningPath?.courses?.currentCourseIndex;
        const selectedCourseId =
          selectedCourseIndex !== undefined
            ? learningPath?.courses?.courseList?.[selectedCourseIndex]
                ?.course_id
            : null;
        await updateCourseCodeFromSubject(selectedCourseId);
        updateStarCount(student);
        await getPath({
          courses: pathwayCourses,
          mode,
          classId: currClass?.id,
        });
        const currentPath = Util.getCurrentStudent()?.learning_path;
        if (currentPath && currentPath !== previousPath) {
          window.dispatchEvent(new CustomEvent(COURSE_CHANGED));
        }
      } catch (e) {
        logger.error('Error in init() learningPathway', e);
      } finally {
        setLoadedPathContext(`${studentId}:${mode}`);
      }
    };

    init();
  }, [student?.id, isModeResolved, mode]);

  const updateStarCount = async (currentStudent: TableTypes<'user'>) => {
    if (Util.isRespectMode) {
      await api.updateStudentStars(currentStudent.id, 0); // This will update LATEST_STARS
      // Now read from LATEST_STARS
      const latestStarsJson = localStorage.getItem(
        LATEST_STARS(currentStudent.id),
      );
      const latestStarsMap = latestStarsJson ? JSON.parse(latestStarsJson) : {};
      const totalStars = parseInt(latestStarsMap[currentStudent.id] || '0', 10);
      setFrom(totalStars);
      setTo(totalStars);
      return totalStars;
    }

    const storedStarsJson = localStorage.getItem(STARS_COUNT);
    const storedStarsMap = storedStarsJson ? JSON.parse(storedStarsJson) : {};
    const localStorageStars = parseInt(
      storedStarsMap[currentStudent.id] || '0',
      10,
    );

    const latestLocalStars = parseInt(
      localStorage.getItem(LATEST_STARS(currentStudent.id)) || '0',
      10,
    );
    const dbStars = currentStudent.stars || 0;
    const studentStars = Math.max(latestLocalStars, dbStars);

    if (localStorageStars < studentStars) {
      storedStarsMap[currentStudent.id] = studentStars;
      localStorage.setItem(STARS_COUNT, JSON.stringify(storedStarsMap));
      setFrom(localStorageStars);
      setTo(studentStars);
    } else {
      setFrom(studentStars);
      setTo(studentStars);
    }

    if (latestLocalStars <= dbStars) {
      localStorage.setItem(LATEST_STARS(currentStudent.id), dbStars.toString());
    } else {
      await api.updateStudentStars(currentStudent.id, latestLocalStars);
    }
  };

  const activePathContext = student?.id ? `${student.id}:${mode}` : null;
  const showPathwaySkeleton =
    !isModeResolved ||
    !activePathContext ||
    loadedPathContext !== activePathContext ||
    (Util.isRespectMode && !pathwayReady);

  return (
    <div className="learning-pathway-container">
      <div className="pathway_section">
        <DropdownMenu
          onSubjectChange={(subjectId) => {
            updateCourseCodeFromSubject(subjectId);
          }}
        />
        <PathwayStructure
          showPathwaySkeleton={showPathwaySkeleton}
          isLessonReturn={isLessonReturn}
          showUnlockPending={showUnlockPending}
        />
      </div>

      <div className="chapter-egg-container">
        <ChapterLessonBox courseCode={courseCode} />
      </div>
    </div>
  );
};

export default memo(LearningPathway);
