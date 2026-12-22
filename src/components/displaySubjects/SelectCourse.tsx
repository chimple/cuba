import { FC, useState, useEffect } from 'react';
import './SelectCourse.css';
import { t } from 'i18next';
import SelectIconImage from './SelectIconImage';
import { IoAddCircleSharp } from 'react-icons/io5';
import { Splide, SplideSlide } from '@splidejs/react-splide';
import {
  DEFUALT_SUBJECT_CARD_COLOUR,
  PAGES,
  TableTypes,
} from '../../common/constants';
import { useHistory } from 'react-router';
import { ServiceConfig } from '../../services/ServiceConfig';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';

interface CourseDetails {
  course: TableTypes<'course'>;
  grade?: TableTypes<'grade'> | null;
  curriculum?: TableTypes<'curriculum'> | null;
}
const SelectCourse: FC<{
  courses: TableTypes<'course'>[];
  modeParent: boolean;
  onCourseChange: (course: TableTypes<'course'>) => void;
}> = ({ courses, modeParent, onCourseChange }) => {
  const [courseDetails, setCourseDetails] = useState<CourseDetails[]>([]);
  const api = ServiceConfig.getI().apiHandler;

  useEffect(() => {
    fetchCourseDetails();
  }, [courses]);
  const fetchCourseDetails = async () => {
    const gradeLookups = new Map<
      string,
      Promise<TableTypes<'grade'> | undefined>
    >();
    const curriculumLookups = new Map<
      string,
      Promise<TableTypes<'curriculum'> | undefined>
    >();
    const detailedCourses: CourseDetails[] = await Promise.all(
      courses.map(async (course) => {
        const gradeId = course.grade_id!;
        let gradeLookup = gradeLookups.get(gradeId);
        if (!gradeLookup) {
          gradeLookup = api.getGradeById(gradeId);
          gradeLookups.set(gradeId, gradeLookup);
        }
        const curriculumId = course.curriculum_id!;
        let curriculumLookup = curriculumLookups.get(curriculumId);
        if (!curriculumLookup) {
          curriculumLookup = api.getCurriculumById(curriculumId);
          curriculumLookups.set(curriculumId, curriculumLookup);
        }
        const [gradeDoc, curriculumDoc] = await Promise.all([
          gradeLookup,
          curriculumLookup,
        ]);
        return {
          course,
          grade: gradeDoc,
          curriculum: curriculumDoc,
        };
      }),
    );
    setCourseDetails(detailedCourses);
  };
  courseDetails.sort((a, b) => {
    return a.course.sort_index! - b.course.sort_index!;
  });
  const history = useHistory();
  return (
    <Splide
      hasTrack={true}
      options={{
        arrows: false,
        wheel: true,
        lazyLoad: true,
        direction: 'ltr',
        pagination: false,
      }}
    >
      {courseDetails.map(({ course, grade, curriculum }, index) => {
        return (
          <SplideSlide key={index} className="slide">
            <div
              onClick={() => {
                onCourseChange(course);
              }}
              className="subject-button"
              key={course.id}
              {...getTrackableProps(TRACKABLE_IDS.SUBJECT_CARD)}
            >
              <div id="subject-card-subject-name">
                <div>
                  <p>{grade?.name}</p>
                </div>
              </div>
              <div
                className="course-icon"
                style={{
                  backgroundColor: course.color ?? DEFUALT_SUBJECT_CARD_COLOUR,
                }}
              >
                <SelectIconImage
                  localSrc={`courses/chapter_icons/${course.code}.webp`}
                  defaultSrc={'assets/icons/DefaultIcon.png'}
                  webSrc={course.image || 'assets/icons/DefaultIcon.png'}
                  enableOfflineDownload={false}
                  imageWidth={'80%'}
                  // Reserve the card height before the image metadata loads.
                  // This prevents the icon from briefly rendering at its
                  // intrinsic (small) size and then jumping to full size.
                  imageHeight={'100%'}
                />
              </div>
              <div className="course-title">{t(course.name)}</div>
              {curriculum && (
                <div className="course-curriculum">{curriculum.name}</div>
              )}
            </div>
          </SplideSlide>
        );
      })}
      {modeParent && courseDetails.length > 0 ? (
        <SplideSlide className="slide">
          <div
            onClick={() => {
              history.push(PAGES.ADD_SUBJECTS);
            }}
            className="subject-button"
            key={courses[0].id}
            {...getTrackableProps(TRACKABLE_IDS.ADD_SUBJECTS)}
          >
            <div
              className="course-icon"
              style={{
                backgroundColor: '#8F5AA5',
              }}
            >
              <IoAddCircleSharp color="white" size="20vh" onClick={() => {}} />
            </div>
            {t('Add Subject')}
          </div>
        </SplideSlide>
      ) : (
        <></>
      )}
    </Splide>
  );
};
export default SelectCourse;
