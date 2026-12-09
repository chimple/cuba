//@ts-nocheck
import { FC, useEffect, useState } from 'react';
import Course from '../models/Course';
import Lesson from '../models/Lesson';

import { Chapter } from '../common/courseConstants';
import { useHistory, useLocation } from 'react-router';
import { ServiceConfig } from '../services/ServiceConfig';
import {
  CONTINUE,
  GRADE_MAP,
  MODES,
  PAGES,
  TableTypes,
} from '../common/constants';
import { IonPage } from '@ionic/react';
import { t } from 'i18next';
import SelectCourse from '../components/displaySubjects/SelectCourse';
import Loading from '../components/Loading';
import SelectChapter from '../components/displaySubjects/SelectChapter';
import LessonSlider from '../components/LessonSlider';
import Grade from '../models/Grade';
import BackButton from '../components/common/BackButton';
import { Util } from '../utility/util';
import { schoolUtil } from '../utility/schoolUtil';
import DropDown from '../components/DropDown';
import { Timestamp } from 'firebase/firestore';

const localData: any = {};
let localStorageData: any = {};

// Keep curriculum data for the active student while navigating between the
// subjects, chapters, and lessons screens. The hook can mount again when the
// route changes, so component state alone is not enough to avoid duplicate
// requests.
const screenCache: {
  studentId?: string;
  courses?: TableTypes<'course'>[];
  lessonResultMap?: { [lessonDocId: string]: TableTypes<'result'> };
  gradesByCourse: Record<
    string,
    { grades: TableTypes<'grade'>[]; courses: TableTypes<'course'>[] }
  >;
  chaptersByCourse: Record<string, Chapter[]>;
  lessonsByChapter: Record<string, TableTypes<'lesson'>[]>;
} = { gradesByCourse: {}, chaptersByCourse: {}, lessonsByChapter: {} };

// Match the pathway loaders: resolve visible artwork before exposing the next
// screen, so the browser never paints an unloaded icon at its intrinsic size.
const preloadedIconSources = new Set<string>();
const preloadIcon = (src?: string | null): Promise<void> => {
  if (!src || preloadedIconSources.has(src)) return Promise.resolve();
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = image.onerror = () => {
      preloadedIconSources.add(src);
      resolve();
    };
    image.src = src;
  });
};

const preloadLessonIcons = (items: Array<{ image?: string | null }>) =>
  Promise.all(
    items.map((item) =>
      preloadIcon(
        item.image && /^(https?:\/\/|\/)/.test(item.image)
          ? item.image
          : 'assets/icons/DefaultIcon.png',
      ),
    ),
  ).then(() => undefined);

const preloadChapterIcons = (items: Array<{ image?: string | null }>) =>
  Promise.all(items.map((item) => preloadIcon(item.image))).then(
    () => undefined,
  );
export const useDisplaySubjects = () => {
  enum STAGES {
    SUBJECTS,
    CHAPTERS,
    LESSONS,
  }
  const [stage, setStage] = useState(STAGES.SUBJECTS);
  // A remount of the tab should not briefly show its skeleton when the
  // student data is already in the screen cache.
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !screenCache.courses,
  );
  const [courses, setCourses] = useState<TableTypes<'course'>[]>();
  const [currentCourse, setCurrentCourse] = useState<TableTypes<'course'>>();
  const [currentChapter, setCurrentChapter] = useState<TableTypes<'chapter'>>();
  const [currentClass, setCurrentClass] = useState<TableTypes<'class'>>();
  const [lessons, setLessons] = useState<TableTypes<'lesson'>[]>();
  // const [gradesMap, setGradesMap] = useState<{
  //   grades: Grade[];
  //   courses: Course[];
  // }>();

  const [localGradeMap, setLocalGradeMap] = useState<{
    grades: TableTypes<'grade'>[];
    courses: TableTypes<'course'>[];
  }>();

  const [currentGrade, setCurrentGrade] = useState<TableTypes<'grade'>>();
  const [lessonResultMap, setLessonResultMap] = useState<{
    [lessonDocId: string]: TableTypes<'result'>;
  }>();
  const history = useHistory();
  const location = useLocation();
  const api = ServiceConfig.getI().apiHandler;
  useEffect(() => {
    init();
  }, []);
  useEffect(() => {
    if (!localGradeMap || !localGradeMap.grades) {
      if (currentCourse) {
        setIsLoading(true);
        api.getDifferentGradesForCourse(currentCourse).then(({ grades }) => {
          localData.gradesMap = { grades, courses: [currentCourse] };
          localStorageData.gradesMap = localData.gradesMap;
          // addDataToLocalStorage();
          setLocalGradeMap({ grades: grades, courses: [currentCourse] });
          setIsLoading(false);
        });
      }
    }
  }, [localGradeMap, currentCourse]);

  const init = async () => {
    const urlParams = new URLSearchParams(location.search);
    if (
      !!urlParams.get(CONTINUE) &&
      !!localData.currentCourse &&
      !!localData.currentGrade &&
      !!localData.currentChapter
    ) {
      setCourses(localData.courses);
      setLessons(localData.lessons);
      setCurrentGrade(localData.currentGrade);
      setCurrentCourse(localData.currentCourse);
      setCurrentChapter(localData.currentChapter);
      if (localData.lessonResultMap) {
        setLessonResultMap(localData.lessonResultMap);
      } else {
        const currentStudent = await Util.getCurrentStudent();
        if (currentStudent) {
          //loading student result cache (seems like a new user)
          const result = await api.getStudentResult(currentStudent.docId, true);
          const lessons = result?.lessons;
          localData.lessonResultMap = lessons;
          setLessonResultMap(lessons);
        }
      }

      !!localData.localGradeMap && setLocalGradeMap(localData.localGradeMap);
      localStorageData.lessonResultMap = localData.lessonResultMap;
      localStorageData.stage = STAGES.LESSONS;

      setStage(STAGES.LESSONS);

      setIsLoading(false);
    } else if (!!urlParams.get('isReload')) {
    } else {
      await getCourses();
    }
    getLocalGradeMap();
  };

  function getLocalGradeMap():
    | {
        grades: Grade[];
        courses: Course[];
      }
    | undefined {
    let map = localStorage.getItem(GRADE_MAP);
    if (!!map) {
      let _localMap: {
        grades: Grade[];
        courses: Course[];
      } = JSON.parse(map);
      let convertedCourses = Util.convertCourses(_localMap.courses);
      _localMap.courses = convertedCourses;
      setLocalGradeMap(_localMap);
      return _localMap;
    }
  }

  const getCourses = async (): Promise<Course[]> => {
    const currentStudent = await Util.getCurrentStudent();
    if (!currentStudent) {
      history.replace(PAGES.SELECT_MODE);
      return [];
    }

    const currClass = schoolUtil.getCurrentClass();
    if (!!currClass) setCurrentClass(currClass);

    const studentId = currentStudent.id ?? currentStudent.docId;
    if (screenCache.studentId !== studentId) {
      screenCache.studentId = studentId;
      screenCache.courses = undefined;
      screenCache.lessonResultMap = undefined;
      screenCache.gradesByCourse = {};
      screenCache.chaptersByCourse = {};
      screenCache.lessonsByChapter = {};
    }

    const hasCachedScreenData =
      Boolean(screenCache.courses) && Boolean(screenCache.lessonResultMap);
    if (!hasCachedScreenData) {
      setIsLoading(true);
    }

    if (screenCache.lessonResultMap) {
      setLessonResultMap(screenCache.lessonResultMap);
    } else {
      const res = await api.getStudentResultInMap(currentStudent.docId);
      screenCache.lessonResultMap = res;
      localData.lessonResultMap = res;
      localStorageData.lessonResultMap = res;
      setLessonResultMap(res);
    }

    if (screenCache.courses) {
      setCourses(screenCache.courses);
      setIsLoading(false);
      return screenCache.courses;
    }
    const currMode = await schoolUtil.getCurrMode();

    const courses = await (currMode === MODES.SCHOOL && !!currClass
      ? api.getCoursesForClassStudent(currClass)
      : api.getCoursesForParentsStudent(currentStudent));
    localData.courses = courses;
    localStorageData.courses = courses;
    screenCache.courses = courses;
    setCourses(courses);
    // addDataToLocalStorage();
    setIsLoading(false);
    return courses;
  };

  const getLessonsForChapter = async (chapter: Chapter): Promise<Lesson[]> => {
    if (!chapter) {
      return [];
    }
    const cachedLessons = screenCache.lessonsByChapter[chapter.id];
    if (cachedLessons) {
      localData.lessons = cachedLessons;
      setLessons(cachedLessons);
      return cachedLessons;
    }
    setIsLoading(true);
    const lessons = await api.getLessonsForChapter(chapter);
    await preloadLessonIcons(lessons);
    screenCache.lessonsByChapter[chapter.id] = lessons;
    localData.lessons = lessons;
    setLessons(lessons);
    setIsLoading(false);
    return lessons;
  };

  const onBackButton = () => {
    switch (stage) {
      case STAGES.SUBJECTS:
        history.replace(PAGES.HOME);
        break;
      case STAGES.CHAPTERS:
        delete localData.currentChapter;
        delete localStorageData.currentChapterId;
        setCurrentChapter(undefined);
        localStorageData.stage = STAGES.SUBJECTS;

        setStage(STAGES.SUBJECTS);
        break;
      case STAGES.LESSONS:
        delete localData.lessons;
        setLessons(undefined);
        localStorageData.stage = STAGES.CHAPTERS;

        setStage(STAGES.CHAPTERS);

        break;
      default:
        break;
    }
  };
  const onCourseChanges = async (course: Course) => {
    const cachedGradesMap = screenCache.gradesByCourse[course.id];
    const gradesMap: { grades: Grade[]; courses: Course[] } =
      cachedGradesMap ?? (await api.getDifferentGradesForCourse(course));
    screenCache.gradesByCourse[course.id] = gradesMap;
    const cachedChapters = screenCache.chaptersByCourse[course.id];
    const courseChapters = cachedChapters ?? course.chapters ?? [];
    screenCache.chaptersByCourse[course.id] = courseChapters;
    // Keep the chapter list attached to the course object consumed by
    // SelectChapter, even when the subject screen remounts.
    course = { ...course, chapters: courseChapters };
    const currentGrade = gradesMap.grades.find(
      (grade) => grade.docId === course.grade.id,
    );
    localStorage.setItem(GRADE_MAP, JSON.stringify(gradesMap));
    localData.currentGrade = currentGrade ?? gradesMap.grades[0];
    localStorageData.currentGrade = localData.currentGrade;
    localData.gradesMap = gradesMap;
    localStorageData.gradesMap = localData.gradesMap;
    await preloadChapterIcons(course.chapters ?? []);
    localData.currentCourse = course;
    localStorageData.currentCourseId = course.docId;
    setCurrentGrade(currentGrade ?? gradesMap.grades[0]);
    setLocalGradeMap(gradesMap);
    setCurrentCourse(course);
    localStorageData.stage = STAGES.CHAPTERS;
    addDataToLocalStorage();
    setStage(STAGES.CHAPTERS);
  };

  const onGradeChanges = async (grade: Grade) => {
    const currentCourse = localGradeMap?.courses.find(
      (course) => course.grade.id === grade.docId,
    );
    localData.currentGrade = grade;
    localStorageData.currentGrade = grade;
    addDataToLocalStorage();
    setCurrentGrade(grade);
    setCurrentCourse(currentCourse);
  };

  const onChapterChange = async (chapter: Chapter) => {
    await getLessonsForChapter(chapter);
    localData.currentChapter = chapter;
    localStorageData.currentChapterId = chapter.id;
    setCurrentChapter(chapter);
    localStorageData.stage = STAGES.LESSONS;
    addDataToLocalStorage();
    setStage(STAGES.LESSONS);
  };

  function getLastPlayedLessonIndex() {
    let lastPlayedLessonDate: Timestamp;
    let startIndex = 0;
    if (!!lessonResultMap)
      lessons?.forEach((less: Lesson, i: number) => {
        const studentResultOfLess = lessonResultMap[less.docId];
        if (!!studentResultOfLess) {
          if (!lastPlayedLessonDate) {
            lastPlayedLessonDate = lessonResultMap[less.docId].date;
            startIndex = i;
          } else {
            if (lessonResultMap[less.docId].date > lastPlayedLessonDate) {
              lastPlayedLessonDate = studentResultOfLess.date;
              startIndex = i;
            }
          }
        }
      });

    return startIndex;
  }
  return {
    BackButton,
    DropDown,
    IonPage,
    LessonSlider,
    Loading,
    STAGES,
    SelectChapter,
    SelectCourse,
    courses,
    currentChapter,
    currentCourse,
    currentGrade,
    getLastPlayedLessonIndex,
    isLoading,
    lessonResultMap,
    lessons,
    localGradeMap,
    onBackButton,
    onChapterChange,
    onCourseChanges,
    onGradeChanges,
    stage,
    t,
  };
};
