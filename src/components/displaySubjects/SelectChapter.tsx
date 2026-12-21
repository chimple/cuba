import { FC, useEffect, useRef } from 'react';
import './SelectChapter.css';
import SelectIconImage from './SelectIconImage';
import DownloadLesson from '../DownloadChapterAndLesson';
import { t } from 'i18next';
import { COURSES, TableTypes } from '../../common/constants';
import { Util } from '../../utility/util';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';

const SelectChapter: FC<{
  chapters: TableTypes<'chapter'>[];
  onChapterChange: (chapter: TableTypes<'chapter'>) => void;
  grades: TableTypes<'grade'>[];
  course: TableTypes<'course'>;
  currentGrade: TableTypes<'grade'>;
  onGradeChange: (grade: TableTypes<'grade'>) => void;
  currentChapterId: string | undefined;
}> = ({
  chapters,
  onChapterChange,
  grades,
  currentGrade,
  onGradeChange,
  course,
  currentChapterId,
}) => {
  let currentChapterRef = useRef<any>(null);
  const isMathCourse = course?.code?.toLowerCase().includes('math');

  useEffect(() => {
    currentChapterRef.current?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <div>
      <div className="grade-container" />
      <div className="chapter-container-in-select-chapter-page">
        {chapters.map((chapter) => {
          return (
            <div
              ref={
                currentChapterId === chapter.id ? currentChapterRef : undefined
              }
              onClick={() => {
                onChapterChange(chapter);
              }}
              className="chapter-button"
              key={chapter.id}
              {...getTrackableProps(TRACKABLE_IDS.CHAPTER_CARD)}
            >
              <div className="chapter-icon-and-chapter-download-container">
                <div className="chapter-icon">
                  <SelectIconImage
                    localSrc={
                      'assets/courses/' +
                      course.code +
                      '/icons/' +
                      chapter.id +
                      (Util.isRespectMode ? '.png' : '.webp')
                    }
                    defaultSrc={'assets/icons/DefaultIcon.png'}
                    webSrc={chapter.image || 'assets/icons/DefaultIcon.png'}
                    enableOfflineDownload={false}
                    imageWidth={'100%'}
                    // The chapter card has a fixed-size icon area; keep the
                    // image box fixed while the source is being resolved.
                    imageHeight={'100%'}
                  />
                </div>
                <div className="selectchapter-title">
                  {course?.code === COURSES.ENGLISH || isMathCourse
                    ? chapter?.name
                    : t(chapter?.name ?? '')}
                </div>
                <div className="chapter-download">
                  <DownloadLesson chapter={chapter} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default SelectChapter;
