import { FC, useState, useEffect } from 'react';
import { t } from 'i18next';
import SelectIconImage from './SelectIconImage';
import { Splide, SplideSlide } from '@splidejs/react-splide';
import {
  DEFUALT_SUBJECT_CARD_COLOUR,
  TableTypes,
} from '../../common/constants';
import { BsFillCheckCircleFill } from 'react-icons/bs';
import { useOnlineOfflineErrorMessageHandler } from '../../common/onlineOfflineErrorMessageHandler';
import Loading from '../Loading';
import './AddCourse.css';
import { ServiceConfig } from '../../services/ServiceConfig';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';

const AddCourse: FC<{
  courses: TableTypes<'course'>[];
  onSelectedCoursesChange: (selectedCourses: TableTypes<'course'>[]) => void;
}> = ({ courses, onSelectedCoursesChange }) => {
  const { online, presentToast } = useOnlineOfflineErrorMessageHandler();
  const [showDialogBox, setShowDialogBox] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [coursesSelected, setCoursesSelected] =
    useState<TableTypes<'course'>[]>();
  const [curriculums, setCurriculums] = useState<TableTypes<'curriculum'>[]>();
  const [gradesMap, setGradesMap] = useState(
    new Map<String, TableTypes<'grade'>>(),
  );
  const api = ServiceConfig.getI().apiHandler;
  const [allCourses, setAllCourses] = useState([
    ...courses.map((course) => {
      return { course, selected: false };
    }),
  ]);
  allCourses.sort((a, b) => {
    return (a.course.sort_index ?? 0) - (b.course.sort_index ?? 0);
  });
  let selectedCourses: TableTypes<'course'>[] = [];

  useEffect(() => {
    getCurriculum();
    getAllGradeDocs();
  }, []);
  const getCurriculum = async () => {
    const curriculumDocs = await api.getAllCurriculums();
    if (curriculumDocs.length > 0) {
      setCurriculums(curriculumDocs);
    }
  };
  const getAllGradeDocs = async () => {
    const grades = await api.getAllGrades();
    if (grades && grades.length > 0) {
      const temp = new Map<string, TableTypes<'grade'>>();
      grades.forEach((grade) => {
        temp.set(grade.id, grade);
      });
      setGradesMap(temp);
    }
  };

  const handleClick = (course: TableTypes<'course'>) => {
    if (!online) {
      presentToast({
        message: t(`Device is offline.`),
        color: 'danger',
        duration: 3000,
        position: 'bottom',
        buttons: [
          {
            text: 'Dismiss',
            role: 'cancel',
          },
        ],
      });
      return;
    } else {
      if (coursesSelected == null || coursesSelected == undefined) {
        selectedCourses.push(course);
        setCoursesSelected(selectedCourses);
        onSelectedCoursesChange(selectedCourses);
      } else {
        selectedCourses = coursesSelected!;
        const cCourse = selectedCourses?.find(
          (courseObject) => courseObject.id === course.id,
        );
        if (cCourse == null || cCourse == undefined) {
          selectedCourses.push(course);
          setCoursesSelected(selectedCourses);
        } else if (cCourse?.id === course?.id) {
          selectedCourses.splice(selectedCourses?.indexOf(cCourse!), 1);
          setCoursesSelected(selectedCourses);
        }
        onSelectedCoursesChange(selectedCourses);
      }
    }
  };

  const getCurriculumDisplayName = (name: string) =>
    name === 'Karnataka State Board' ? t('Karnataka') : t(name);

  const renderSubjectCard = (curr: string, currt: string) => {
    return (
      <div className="add-course-subject-slider-content">
        <Splide
          hasTrack={true}
          options={{
            arrows: false,
            wheel: false,
            lazyLoad: true,
            direction: 'ltr',
            pagination: false,
          }}
        >
          {allCourses.map((course) => {
            if (course.course.curriculum_id === curr) {
              const grade = gradesMap.get(course.course.grade_id!);
              const gradeTitle = grade ? grade.name : '';

              return (
                <SplideSlide
                  className="add-course-slide"
                  key={course.course.id}
                >
                  <div
                    onClick={async () => {
                      const newCourses = allCourses.map((c) => {
                        if (c.course.id === course.course.id)
                          c.selected = !c.selected;
                        return c;
                      });
                      setAllCourses(newCourses);
                      handleClick(course.course!);
                    }}
                    className="add-course-subject-button"
                    {...getTrackableProps(TRACKABLE_IDS.ADDITIONAL_SUBJECT)}
                  >
                    <div className="add-course-card">
                      <div id="add-course-subject-card-subject-name">
                        <p>{gradeTitle}</p>
                      </div>

                      <div
                        className="add-course-course-icon"
                        style={{
                          backgroundColor:
                            course.course.color ?? DEFUALT_SUBJECT_CARD_COLOUR,
                          flexDirection: 'column',
                        }}
                      >
                        {course.selected ? (
                          <div id="add-course-subject-card-select-icon">
                            <div>
                              <BsFillCheckCircleFill
                                color={'white'}
                                className="add-course-gender-check-box"
                                size="4vh"
                              />
                            </div>
                          </div>
                        ) : null}

                        <SelectIconImage
                          localSrc={`courses/chapter_icons/${course.course.code}.png`}
                          defaultSrc={'assets/icons/DefaultIcon.png'}
                          webSrc={
                            course.course.image ||
                            'assets/icons/DefaultIcon.png'
                          }
                          enableOfflineDownload={false}
                          imageWidth={'80%'}
                          imageHeight={'auto'}
                        />
                      </div>
                    </div>

                    <div>
                      <p>{t(course?.course.name)}</p>
                    </div>

                    {currt ? (
                      <div id="add-course-ignore">
                        <p className="add-course-curriculum-label-mobile">
                          {currt} Curriculum
                        </p>
                        <p className="add-course-curriculum-label-desktop">
                          {getCurriculumDisplayName(currt) +
                            ' ' +
                            t('Curriculum')}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </SplideSlide>
              );
            }
          })}

          <Loading isLoading={isLoading} />
        </Splide>
      </div>
    );
  };

  return (
    <>
      {curriculums && curriculums.length > 0 && (
        <div>
          {curriculums.map((curriculum) => {
            const coursesForCurriculum = allCourses.filter(
              (course) => course.course.curriculum_id === curriculum.id,
            );

            if (coursesForCurriculum.length > 0) {
              return (
                <div key={curriculum.id}>
                  <div className="add-course-subject-header">
                    {getCurriculumDisplayName(curriculum.name) +
                      ' ' +
                      t('Curriculum')}
                  </div>
                  {renderSubjectCard(curriculum.id, curriculum.name)}
                </div>
              );
            }
            return null;
          })}
        </div>
      )}
    </>
  );
};
export default AddCourse;
