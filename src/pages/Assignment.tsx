import './Assignment.css';
import { useRef, type CSSProperties } from 'react';
import { useHomeworkEnrollmentScale } from '../hooks/useHomeworkEnrollmentScale';
import { useAssignmentPage } from '../hooks/useAssignmentPage';
import { TRACKABLE_IDS, getTrackableProps } from '../analytics/trackable';
import { HOMEWORK_PATHWAY_SKELETON_HEADER } from '../components/SkeltonLoading';
import {
  HOMEWORK_PATHWAY,
  PENDING_HOMEWORK_REWARD_TRANSITION_KEY,
} from '../common/constants';
import { hasPendingHomeworkStickerFlow } from '../utility/homeworkStickerFlow';
import { schoolUtil } from '../utility/schoolUtil';
import { Util } from '../utility/util';

const AssignmentPage = (
  props: Parameters<typeof useAssignmentPage>[0] & {
    isLessonReturn?: boolean;
    showUnlockPending?: boolean;
    notificationEnrollmentVisit?: { clickId: string; studentId: string } | null;
  },
) => {
  const {
    ActivationLessonBanner,
    Capacitor,
    HOMEHEADERLIST,
    HomeworkCompleteModal,
    HomeworkPathway,
    IonButton,
    JoinClass,
    LessonSlider,
    SOURCE,
    SkeltonLoading,
    TfiDownload,
    assignmentLessonCourseMap,
    assignmentRefreshToken,
    dropdownRefreshToken,
    assignments,
    bodyClass,
    checkAllHomeworkDownloaded,
    currentClass,
    downloadAllHomeWork,
    downloadButtonLoading,
    isHomeworkPathwayOnLocal,
    isHomeworkModeResolved,
    isLinked,
    isLinkStatusResolved,
    lessonChapterMap,
    lessonResultMap,
    lessons,
    loading,
    hasLoadedAssignments,
    hasResolvedAssignments,
    onPlayMoreHomework,
    online,
    presentToast,
    refreshAssignmentPageAfterJoin,
    schoolName,
    setLoading,
    setShowHomeworkCompleteModal,
    showActivationLessonBanner,
    showDownloadHomeworkButton,
    showHomeworkCompleteModal,
    t,
  } = useAssignmentPage(props);
  const enrollmentLayout = useHomeworkEnrollmentScale();
  const enrollmentScale = enrollmentLayout.scale;

  // HomeworkPathway needs the resolved class before it can show its scene.
  const canRenderCurrentAssignmentView =
    !isHomeworkPathwayOnLocal || !isLinked || Boolean(currentClass);
  const showContent =
    isHomeworkModeResolved &&
    canRenderCurrentAssignmentView &&
    (!loading ||
      hasLoadedAssignments ||
      (isLinked && isHomeworkPathwayOnLocal));
  const showHomeworkSkeleton =
    isLinkStatusResolved &&
    isLinked &&
    Boolean(currentClass ?? schoolUtil.getCurrentClass()) &&
    (isHomeworkPathwayOnLocal || !isHomeworkModeResolved);
  const showNotificationEnrollment =
    Boolean(props.isActive) &&
    !isLinked &&
    props.notificationEnrollmentVisit?.studentId ===
      Util.getCurrentStudent()?.id;
  // Home keeps Homework mounted across tab changes, so only the first entry autoplays.
  const hasEnteredHomework = useRef(false);
  const hasLeftHomework = useRef(false);
  if (props.isActive && showContent && !isLinked)
    hasEnteredHomework.current = true;
  if (!props.isActive && hasEnteredHomework.current)
    hasLeftHomework.current = true;
  const autoPlayVoiceover = Boolean(props.isActive) && !hasLeftHomework.current;
  const hasPendingHomeworkReturnFlow =
    Boolean(sessionStorage.getItem(PENDING_HOMEWORK_REWARD_TRANSITION_KEY)) ||
    hasPendingHomeworkStickerFlow();
  const hasInProgressHomeworkPath = (() => {
    try {
      const storedPath = localStorage.getItem(HOMEWORK_PATHWAY);
      if (!storedPath) return false;
      const { lessons, currentIndex } = JSON.parse(storedPath) as {
        lessons?: unknown[];
        currentIndex?: number;
      };
      return (
        Array.isArray(lessons) &&
        lessons.length > 0 &&
        (currentIndex ?? 0) < lessons.length
      );
    } catch {
      return false;
    }
  })();

  // Wait for the first assignment result before showing the pathway skeleton.
  // With no Homework, that skeleton would flash just before the completion banner.
  if (!showContent && showHomeworkSkeleton && !hasResolvedAssignments) {
    return null;
  }

  return showContent ? (
    <div>
      <div
        className={`assignment-main${isLinked ? '' : '-join-class'}${!isLinked ? ' assignment-main--enrollment-overlay' : ''}`}
      >
        <div className={bodyClass}>
          {!isHomeworkPathwayOnLocal &&
            !showHomeworkCompleteModal &&
            assignments.length > 0 && (
              <div className="assignment-header">
                <div className="right-button"></div>

                <div className="dowload-homework-button-container">
                  <div className="school-class-header">
                    <div className="classname-header">{schoolName}</div>
                    <div className="classname-header">
                      {currentClass?.name ? currentClass?.name : ''}
                    </div>
                  </div>
                </div>

                {isLinked &&
                showDownloadHomeworkButton &&
                lessons.length > 0 &&
                Capacitor.isNativePlatform() ? (
                  <IonButton
                    size="small"
                    color="white"
                    shape="round"
                    disabled={downloadButtonLoading}
                    className="dowload-homework-button"
                    {...getTrackableProps(TRACKABLE_IDS.DOWNLOAD_ALL_HOMEWORK)}
                    onClick={() => {
                      if (!online) {
                        presentToast({
                          message: t(`Device is offline.`),
                          color: 'danger',
                          duration: 3000,
                          position: 'bottom',
                          buttons: [{ text: 'Dismiss', role: 'cancel' }],
                        });
                        setLoading(false);
                        return;
                      }
                      downloadAllHomeWork(lessons);
                    }}
                  >
                    <div className="download-homework-label">
                      {downloadButtonLoading
                        ? t('Downloading...')
                        : t('Download all')}
                    </div>

                    {!downloadButtonLoading && (
                      <div className="dowload-homework-icon-container">
                        <TfiDownload className="dowload-homework-icon" />
                      </div>
                    )}
                  </IonButton>
                ) : (
                  <div className="right-button"></div>
                )}
              </div>
            )}

          <div>
            {!isLinked ? (
              <div
                className={`assignment-enrollment-overlay${enrollmentLayout.keyboardOpen ? ' assignment-enrollment-overlay--keyboard' : ''}`}
                style={
                  {
                    '--enrollment-visual-top': `${enrollmentLayout.viewportTop}px`,
                    '--enrollment-visual-height': `${enrollmentLayout.visibleHeight}px`,
                    '--enrollment-card-height': `${Math.max((enrollmentLayout.visibleHeight - 16) / enrollmentScale, 80)}px`,
                  } as CSSProperties
                }
              >
                <div className="hw-scale" style={{ zoom: enrollmentScale }}>
                  <JoinClass
                    key={
                      showNotificationEnrollment
                        ? props.notificationEnrollmentVisit?.clickId
                        : 'homework'
                    }
                    notificationPrompt
                    keyboardOpen={enrollmentLayout.keyboardOpen}
                    autoPlayVoiceover={autoPlayVoiceover}
                    onClassJoin={refreshAssignmentPageAfterJoin}
                  />
                </div>
              </div>
            ) : showActivationLessonBanner ? (
              <ActivationLessonBanner
                source={SOURCE.LEARNING_PATHWAY_HOMEWORK}
              />
            ) : (
              <div>
                {!isHomeworkPathwayOnLocal ? (
                  // ✅ Flag ON → old LessonSlider flow
                  assignments.length > 0 ? (
                    <LessonSlider
                      key={assignments.length}
                      lessonData={lessons}
                      isHome={true}
                      course={undefined}
                      lessonsScoreMap={lessonResultMap || {}}
                      startIndex={0}
                      showSubjectName={true}
                      showChapterName={true}
                      assignments={assignments}
                      downloadButtonLoading={downloadButtonLoading}
                      showDate={true}
                      onDownloadOrDelete={checkAllHomeworkDownloaded}
                      lessonChapterMap={lessonChapterMap}
                      lessonCourseMap={assignmentLessonCourseMap}
                    />
                  ) : (
                    <div className="pending-assignment">
                      {showHomeworkCompleteModal && (
                        <HomeworkCompleteModal
                          text={t(
                            'Yay!! You have completed all the Homework!!',
                          )}
                          borderImageSrc="/pathwayAssets/homeworkCelebration.svg"
                          onClose={() => setShowHomeworkCompleteModal(false)}
                          onPlayMore={() => {
                            setShowHomeworkCompleteModal(false);
                            if (onPlayMoreHomework) {
                              onPlayMoreHomework();
                            }
                          }}
                        />
                      )}
                    </div>
                  )
                ) : (
                  // ✅ Pathway mode: always render HomeworkPathway.
                  // It handles reward-transition and completion modal internally.
                  <HomeworkPathway
                    showInitialSkeleton={
                      !hasResolvedAssignments ||
                      hasInProgressHomeworkPath ||
                      hasPendingHomeworkReturnFlow ||
                      (hasResolvedAssignments && assignments.length > 0)
                    }
                    initiallyNoHomework={
                      hasResolvedAssignments &&
                      assignments.length === 0 &&
                      !hasPendingHomeworkReturnFlow &&
                      !hasInProgressHomeworkPath
                    }
                    isLessonReturn={props.isLessonReturn}
                    showUnlockPending={props.showUnlockPending}
                    classId={currentClass?.id ?? null}
                    onPlayMoreHomework={onPlayMoreHomework}
                    refreshToken={assignmentRefreshToken}
                    dropdownRefreshToken={dropdownRefreshToken}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : (
    <div className="assignment-loading">
      <SkeltonLoading
        isLoading={true}
        header={
          showHomeworkSkeleton
            ? HOMEWORK_PATHWAY_SKELETON_HEADER
            : HOMEHEADERLIST.ASSIGNMENT
        }
      />
    </div>
  );
};
export default AssignmentPage;
