import { useEffect, useState } from 'react';

import { useHistory, useLocation } from 'react-router';
import { ServiceConfig } from '../services/ServiceConfig';
import {
  CONTINUE,
  CURRENT_SELECTED_COURSE,
  GRADE_MAP,
  HOMEHEADERLIST,
  MODES,
  PAGES,
  TableTypes,
} from '../common/constants';
import './Subjects.css';
import SelectCourse from '../components/displaySubjects/SelectCourse';
import { Util } from '../utility/util';
import { schoolUtil } from '../utility/schoolUtil';
import SkeltonLoading from '../components/SkeltonLoading';

const localData: any = {};
let localStorageData: any = {};
const courseSnapshots = new Map<
  string,
  { courses: TableTypes<'course'>[]; userMode: boolean }
>();

const Subjects: React.FC<{}> = ({}) => {
  const studentId = Util.getCurrentStudent()?.id;
  const classId = schoolUtil.getCurrentClass()?.id ?? '';
  const snapshotKey = studentId ? `${studentId}:${classId}` : null;
  const snapshot = snapshotKey ? courseSnapshots.get(snapshotKey) : undefined;
  enum STAGES {
    SUBJECTS,
  }
  const [stage, setStage] = useState(STAGES.SUBJECTS);
  const [isLoading, setIsLoading] = useState<boolean>(!snapshot);
  const [courses, setCourses] = useState<TableTypes<'course'>[] | undefined>(
    snapshot?.courses,
  );
  const [currentCourse, setCurrentCourse] = useState<TableTypes<'course'>>();
  const [currentChapter, setCurrentChapter] = useState<TableTypes<'chapter'>>();
  const [currentClass, setCurrentClass] = useState<TableTypes<'class'>>();
  const [lessons, setLessons] = useState<TableTypes<'lesson'>[]>();
  const [mode, setMode] = useState<MODES>();

  const [localGradeMap, setLocalGradeMap] = useState<{
    grades: TableTypes<'grade'>[];
    courses: TableTypes<'course'>[];
  }>();
  const [currentGrade, setCurrentGrade] = useState<TableTypes<'grade'>>();
  const [lessonResultMap, setLessonResultMap] = useState<{
    [lessonDocId: string]: TableTypes<'result'>;
  }>();
  const [userMode, setUserMode] = useState<boolean>(
    snapshot?.userMode ?? false,
  );
  const history = useHistory();
  const location = useLocation();
  const api = ServiceConfig.getI().apiHandler;
  const urlParams = new URLSearchParams(location.search);
  useEffect(() => {
    void init();
  }, []);

  const init = async () => {
    if (
      !!urlParams.get(CONTINUE) &&
      localData.studentId === studentId &&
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
          const result = await api.getStudentResultInMap(currentStudent.id);
          const lessons = result;
          localData.lessonResultMap = lessons;
          setLessonResultMap(lessons);
        }
      }

      !!localData.localGradeMap && setLocalGradeMap(localData.localGradeMap);
      localStorageData.lessonResultMap = localData.lessonResultMap;

      setIsLoading(false);
    } else if (!!urlParams.get('isReload')) {
      await getCourses();
    } else {
      let result = await getCourses();
    }
    let map = localStorage.getItem(GRADE_MAP);
    if (!!map) {
      let _localMap: {
        grades: TableTypes<'grade'>[];
        courses: TableTypes<'course'>[];
      } = JSON.parse(map);

      setLocalGradeMap(_localMap);
    }
  };

  const getCourses = async (): Promise<TableTypes<'course'>[]> => {
    if (!snapshot) setIsLoading(true);
    const currentStudent = Util.getCurrentStudent();
    if (!currentStudent) {
      history.replace(PAGES.SELECT_MODE);
      return [];
    }

    let currClass;

    const linkedData = await api.isStudentLinked(currentStudent.id);

    if (linkedData) {
      currClass = schoolUtil.getCurrentClass();
    }

    if (!!currClass) setCurrentClass(currClass);

    const res = await api.getStudentResultInMap(currentStudent.id);
    localData.lessonResultMap = res;
    localStorageData.lessonResultMap = res;
    setLessonResultMap(res);

    const currMode = await schoolUtil.getCurrMode();

    const canAddSubject =
      !linkedData &&
      (currMode === MODES.PARENT || currMode === MODES.TEACHER_HOME);
    setUserMode(canAddSubject);

    const courses = await (!!currClass
      ? api.getCoursesForClassStudent(currClass.id)
      : api.getCoursesForParentsStudent(currentStudent.id));
    const nextSnapshot = { courses, userMode: canAddSubject };
    courseSnapshots.set(
      `${currentStudent.id}:${currClass?.id ?? ''}`,
      nextSnapshot,
    );
    if (snapshotKey) courseSnapshots.set(snapshotKey, nextSnapshot);
    localData.studentId = currentStudent.id;
    localData.courses = courses;

    setCourses(courses);

    setIsLoading(false);
    return courses;
  };

  const onCourseChanges = async (course: TableTypes<'course'>) => {
    const gradesMap: {
      grades: TableTypes<'grade'>[];
      courses: TableTypes<'course'>[];
    } = await api.getDifferentGradesForCourse(course);
    const currentGrade = gradesMap.grades.find(
      (grade) => grade.id === course.grade_id,
    );
    localStorage.setItem(GRADE_MAP, JSON.stringify(gradesMap));
    localData.currentGrade = currentGrade ?? gradesMap.grades[0];
    localStorageData.currentGrade = localData.currentGrade;
    localData.gradesMap = gradesMap;
    localStorageData.gradesMap = localData.gradesMap;
    localData.currentCourse = course;
    localStorageData.currentCourseId = course.id;
    setCurrentGrade(currentGrade ?? gradesMap.grades[0]);
    setLocalGradeMap(gradesMap);
    setCurrentCourse(course);
    localStorage.setItem(CURRENT_SELECTED_COURSE, JSON.stringify(course));

    const params = `courseDocId=${course.id}`;

    if (urlParams.get(CONTINUE)) {
      history.push(PAGES.DISPLAY_CHAPTERS + `?${CONTINUE}=true` + '&' + params);
    } else {
      history.push(PAGES.DISPLAY_CHAPTERS + '?' + params);
    }
  };

  return (
    <div id="display-subjects-page" style={{ height: '100vh' }}>
      <SkeltonLoading isLoading={isLoading} header={HOMEHEADERLIST.SUBJECTS} />
      <div className="subjects-content">
        {(!isLoading || !!snapshot) &&
          stage === STAGES.SUBJECTS &&
          courses &&
          (courses.length > 0 || userMode) && (
            <SelectCourse
              courses={courses}
              modeParent={userMode}
              onCourseChange={onCourseChanges}
            />
          )}
      </div>
    </div>
  );
};
export default Subjects;
