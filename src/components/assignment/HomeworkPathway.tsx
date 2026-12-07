import '../LearningPathway.css';
import './HomeworkPathway.css';
import { t } from 'i18next';
import DropdownMenu from '../Home/DropdownMenu';
import ChapterLessonBox from '../learningPathway/chapterLessonBox';
import HomeworkPathwayStructure from './HomeworkPathwayStructure';
import PathwayModal from '../learningPathway/PathwayModal';
import HomeworkCompleteModal from './HomeworkCompleteModal';
import { Util } from '../../utility/util';
import { getPathwayReturnScene } from '../pathwayReturnScene';
import SkeltonLoading, {
  HOMEWORK_PATHWAY_SKELETON_HEADER,
} from '../SkeltonLoading';

import { useHomeworkPathwayController } from './useHomeworkPathwayController';

interface HomeworkPathwayProps {
  onPlayMoreHomework?: () => void;
  refreshToken?: number;
  classId?: string | null;
  isLessonReturn?: boolean;
  showUnlockPending?: boolean;
}

const HomeworkPathway: React.FC<HomeworkPathwayProps> = (props) => {
  const {
    activeSubjectRef,
    boxDetails,
    fetchHomeworkPathway,
    handleDropdownWrapperClick,
    handleFinalHomeworkStickerComplete,
    handleHomeworkComplete,
    hasActiveClass = true,
    isDropdownDisabled,
    isHomeworkComplete,
    isChangingSubject,
    loadedStudentId,
    loading,
    onPlayMoreHomework,
    onSubjectChange,
    refreshKey,
    selectedSubject,
    setIsHomeworkComplete,
    setShowDisabledDropdownModal,
    showDisabledDropdownModal,
  } = useHomeworkPathwayController(props);

  const showPathwaySkeleton =
    loading &&
    (loadedStudentId !== Util.getCurrentStudent()?.id || isChangingSubject);
  const hasLoadedCurrentStudent =
    loadedStudentId === Util.getCurrentStudent()?.id;
  const cachedScene = getPathwayReturnScene(
    'homework',
    Util.getCurrentStudent()?.id,
  );
  const currentClassId = props.classId ?? Util.getCurrentClass()?.id ?? '';
  const hasReturnScene =
    Boolean(cachedScene) &&
    (props.isLessonReturn ||
      cachedScene?.getAttribute('data-homework-class-id') === currentClassId);

  // AssignmentPage renders the join-class screen for unlinked students. Avoid
  // rendering an indefinite pathway skeleton while that state is being shown.
  if (!hasActiveClass) return null;

  if (isHomeworkComplete) {
    return (
      <div className="pending-assignment">
        <HomeworkCompleteModal
          text={t('Yay!! You have completed all the Homework!!')}
          borderImageSrc="/pathwayAssets/homeworkCelebration.svg"
          onClose={() => setIsHomeworkComplete(false)}
          onPlayMore={() => {
            setIsHomeworkComplete(false);
            if (onPlayMoreHomework) {
              onPlayMoreHomework();
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="homework-pathway-container">
      <div className="homeworkpathway-pathway_section">
        <div
          className="homework-dropdown-wrapper"
          onClick={handleDropdownWrapperClick}
        >
          <DropdownMenu
            homeworkClassId={props.classId}
            refreshToken={props.refreshToken}
            selectedSubject={selectedSubject}
            onSubjectChange={onSubjectChange}
            onCourseChange={() => {
              const currentStudent = Util.getCurrentStudent();
              if (currentStudent) {
                fetchHomeworkPathway(
                  currentStudent,
                  selectedSubject || activeSubjectRef.current || undefined,
                );
              }
            }}
            disabled={isDropdownDisabled}
            hideArrow={isDropdownDisabled}
            syncWithLearningPath={false}
          />
        </div>
        {(hasLoadedCurrentStudent || hasReturnScene) && !isChangingSubject ? (
          <HomeworkPathwayStructure
            key={refreshKey}
            showPathwaySkeleton={showPathwaySkeleton}
            isLessonReturn={
              props.isLessonReturn ||
              (hasReturnScene && !hasLoadedCurrentStudent)
            }
            showUnlockPending={props.showUnlockPending}
            selectedSubject={selectedSubject}
            onHomeworkComplete={handleHomeworkComplete}
            onFinalHomeworkStickerComplete={handleFinalHomeworkStickerComplete}
          />
        ) : (
          <SkeltonLoading
            isLoading={true}
            header={HOMEWORK_PATHWAY_SKELETON_HEADER}
          />
        )}
      </div>

      <div className="homeworkpathway-chapter-egg-container">
        <ChapterLessonBox
          chapterName={boxDetails?.cName || 'Loading'}
          lessonName={boxDetails?.lName || '...'}
          courseCode={boxDetails?.courseCode}
        />
      </div>

      {/* ✅ Render the modal when its state is true */}
      {showDisabledDropdownModal && (
        <PathwayModal
          text={t(
            'Keep going!\nFinish these lessons to choose another subject.',
          )}
          onClose={() => setShowDisabledDropdownModal(false)}
          onConfirm={() => setShowDisabledDropdownModal(false)}
          audioFolder={'subDisabled'}
          audioClipName={'sub_disabled'}
        />
      )}
    </div>
  );
};

export default HomeworkPathway;
