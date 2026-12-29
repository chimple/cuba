import { usePathwayRewardHandoff } from '../hooks/usePathwayRewardHandoff';
import { getLearningPathSceneKey } from '../utility/learningPathSceneKey';
import { useEffect, useRef, useState } from 'react';
import Loading from '../components/Loading';
import { usePathwayReturnLoading } from '../hooks/usePathwayReturnLoading';
import { getPathwayReturnScene } from '../components/pathwayReturnScene';
import { useLocation } from 'react-router';
import { useHome } from '../hooks/useHome';
import BadgeCelebrationModal from '../components/badges/BadgeCelebrationModal';
import { PENDING_BADGE_MILESTONE_KEY } from '../common/Badges/badgeProgress';
import type { BadgeAnalyticsProgress } from '../common/Badges/badgeAnalytics';
import { Util } from '../utility/util';
import { useFeatureValue } from '@growthbook/growthbook-react';
import {
  CURRENT_STUDENT_CHANGED_EVENT,
  HOME_SUBJECT_BUTTON_ENABLED,
} from '../common/constants';
import LearningPathway from '../components/LearningPathway';
import './Home.css';
import AssignmentPage from './Assignment';
import Subjects from './Subjects';
import LiveQuiz from './LiveQuiz';
import SearchLesson from './SearchLesson';
const Home = () => {
  const showHomeSubjectButton = useFeatureValue<boolean>(
    HOME_SUBJECT_BUTTON_ENABLED,
    true,
  );
  const location = useLocation<{
    fromLido?: boolean;
    fromLiveQuiz?: boolean;
    isHomework?: boolean;
    learning_path?: boolean;
    pathwayUnlockPending?: boolean;
    pathwayReturnVisitId?: string;
  }>();
  const returnVisit = location.state?.pathwayReturnVisitId ?? location.state;
  const returningFromPathwayGame =
    location.state?.fromLido === true ||
    (location.state?.fromLiveQuiz === true &&
      (location.state?.learning_path === true ||
        location.state?.isHomework === true));
  const returningFromLearningLesson =
    returningFromPathwayGame && location.state?.isHomework !== true;
  const returningFromHomeworkLesson =
    returningFromPathwayGame && location.state?.isHomework === true;
  const [consumedReturnVisit, setConsumedReturnVisit] = useState<unknown>(null);
  const showUnlockPending =
    location.state?.pathwayUnlockPending === true &&
    consumedReturnVisit !== returnVisit;
  const returnContentRef = useRef<HTMLDivElement>(null);
  const returnSceneKey = showUnlockPending
    ? (getPathwayReturnScene(
        returningFromHomeworkLesson ? 'homework' : 'learning',
        Util.getCurrentStudent()?.id,
      )?.getAttribute('data-pathway-scene-key') ?? null)
    : null;
  const [, refreshReturnProgress] = useState(0);
  useEffect(() => {
    if (!showUnlockPending) return;
    const update = () => refreshReturnProgress((version) => version + 1);
    window.addEventListener(CURRENT_STUDENT_CHANGED_EVENT, update);
    return () =>
      window.removeEventListener(CURRENT_STUDENT_CHANGED_EVENT, update);
  }, [showUnlockPending]);
  const returnStudent = Util.getCurrentStudent();
  const currentLearningSceneKey = returnStudent
    ? getLearningPathSceneKey(
        Util.getLatestLearningPathByUpdatedAt(returnStudent, false),
      )
    : null;
  const expectedReturnSceneKey = returningFromLearningLesson
    ? currentLearningSceneKey
    : null;
  const rewardHandoffWaiting = usePathwayRewardHandoff(
    returnContentRef,
    currentLearningSceneKey,
  );
  const returnWaiting = usePathwayReturnLoading(
    returnContentRef,
    showUnlockPending,
    returningFromHomeworkLesson,
    returnSceneKey,
    returnVisit,
    expectedReturnSceneKey,
  );
  const isPathwayReady = !returnWaiting && !rewardHandoffWaiting;
  useEffect(() => {
    if (showUnlockPending && isPathwayReady) {
      setConsumedReturnVisit(returnVisit);
    }
  }, [showUnlockPending, isPathwayReady, returnVisit]);
  const [badgeMilestone, setBadgeMilestone] = useState<number | null>(null);
  const [badgeProgress, setBadgeProgress] =
    useState<BadgeAnalyticsProgress | null>(null);
  const {
    ActivationLessonBanner,
    HOMEHEADERLIST,
    HomeHeader,
    IonHeader,
    IonPage,
    SOURCE,
    SkeltonLoading,
    WinterCampaignPopupGating,
    canShowAvatar,
    currentHeader,
    isLoading,
    onHeaderIconClick,
    pendingAssignmentCount,
    notificationEnrollmentVisit,
    pendingLiveQuizCount,
    refreshKey,
    isReturnFromSwitchProfileReturn,
    isReturnFromLidoOrSwitchProfile,
    isActivationLessonReturn,
    setCurrentHeader,
    setPendingAssignmentCount,
    setPendingLiveQuizCount,
    showActivationLessonBanner,
    activationLesson,
    isActivationResolved,
  } = useHome();
  const shownPathwayStudentId = useRef<string | null>(null);
  const shownAssignmentStudentId = useRef<string | null>(null);
  const currentStudentId = Util.getCurrentStudent()?.id ?? null;
  const isAssignmentVisible = currentHeader === HOMEHEADERLIST.ASSIGNMENT;
  if (isAssignmentVisible) shownAssignmentStudentId.current = currentStudentId;
  const keepAssignmentMounted =
    !!currentStudentId &&
    (isAssignmentVisible ||
      shownAssignmentStudentId.current === currentStudentId);
  const leftReturnedPathway = returningFromHomeworkLesson
    ? !isAssignmentVisible
    : currentHeader !== HOMEHEADERLIST.HOME;
  useEffect(() => {
    if (showUnlockPending && leftReturnedPathway)
      setConsumedReturnVisit(returnVisit);
  }, [showUnlockPending, leftReturnedPathway, returnVisit]);
  // Keep the return screen visible while activation eligibility refreshes.
  const canShowHomeContent =
    isActivationResolved ||
    (isReturnFromLidoOrSwitchProfile &&
      !isReturnFromSwitchProfileReturn &&
      !isActivationLessonReturn);
  const isPathwayVisible =
    canShowHomeContent &&
    currentHeader === HOMEHEADERLIST.HOME &&
    !!canShowAvatar &&
    !showActivationLessonBanner;
  // Preserve the loaded Home pathway across tab switches.
  if (isPathwayVisible) shownPathwayStudentId.current = currentStudentId;
  const keepPathwayMounted =
    canShowHomeContent &&
    !showActivationLessonBanner &&
    !!currentStudentId &&
    (isPathwayVisible || shownPathwayStudentId.current === currentStudentId);
  // The pathway owns its initial skeleton, so Home can render it immediately
  // while reward and student metadata continue loading.
  const showHomeImmediately =
    currentHeader === HOMEHEADERLIST.HOME &&
    !!currentStudentId &&
    canShowHomeContent;
  useEffect(() => {
    if (!isPathwayReady) return;
    const currentStudentId = Util.getCurrentStudent()?.id;
    const pendingBadge = sessionStorage.getItem(PENDING_BADGE_MILESTONE_KEY);
    if (!currentStudentId || !pendingBadge) return;
    let waitTimer: number | undefined;
    try {
      const parsed = JSON.parse(pendingBadge) as {
        milestone?: number;
        studentId?: string;
        progress?: BadgeAnalyticsProgress;
      };
      if (
        parsed.studentId === currentStudentId &&
        Number.isInteger(parsed.milestone)
      ) {
        const showBadgeWhenStickerCloses = () => {
          const stickerPopupIsVisible = Array.from(
            document.querySelectorAll(
              '.StickerBookPreviewModal-overlay, .StickerBookCompletionModal-overlay',
            ),
          ).some((popup) => popup.getClientRects().length > 0);
          if (stickerPopupIsVisible) {
            waitTimer = window.setTimeout(showBadgeWhenStickerCloses, 100);
            return;
          }
          // Badge celebration waits until sticker UI has released the screen.
          setBadgeMilestone(parsed.milestone ?? null);
          setBadgeProgress(
            parsed.progress ?? {
              lessons_played_count: 0,
              latest_badge_milestone: parsed.milestone ?? 0,
              has_unseen_badge: false,
            },
          );
          sessionStorage.removeItem(PENDING_BADGE_MILESTONE_KEY);
        };
        showBadgeWhenStickerCloses();
      }
    } catch {
      sessionStorage.removeItem(PENDING_BADGE_MILESTONE_KEY);
    }
    return () => {
      if (waitTimer !== undefined) window.clearTimeout(waitTimer);
    };
  }, [isPathwayReady]);
  return (
    <IonPage
      id="home-page"
      className={isAssignmentVisible ? 'home-page--homework' : undefined}
    >
      {/* Reward refreshes use the pathway skeleton; lesson returns keep their loader. */}
      <Loading isLoading={returnWaiting && !rewardHandoffWaiting} />
      <IonHeader id="home-header">
        <HomeHeader
          key={refreshKey}
          currentHeader={currentHeader}
          onHeaderIconClick={onHeaderIconClick}
          pendingAssignmentCount={pendingAssignmentCount}
          pendingLiveQuizCount={pendingLiveQuizCount}
          isReturnFromSwitchProfileReturn={isReturnFromSwitchProfileReturn}
          isReturnFromLidoOrSwitchProfile={isReturnFromLidoOrSwitchProfile}
        />
      </IonHeader>
      <div className="slider-content" ref={returnContentRef}>
        {!isLoading || isAssignmentVisible || showHomeImmediately ? (
          <div className="space-between">
            {currentHeader === HOMEHEADERLIST.HOME &&
              !!canShowAvatar &&
              showActivationLessonBanner && (
                <ActivationLessonBanner
                  source={SOURCE.INITIAL_ASSESSMENT}
                  lesson={activationLesson}
                />
              )}
            {keepPathwayMounted && (
              <div style={{ display: isPathwayVisible ? 'contents' : 'none' }}>
                <LearningPathway
                  key={currentStudentId}
                  refreshKey={refreshKey}
                  isLessonReturn={returningFromLearningLesson}
                  showUnlockPending={
                    returningFromLearningLesson && showUnlockPending
                  }
                />
              </div>
            )}
            {currentHeader === HOMEHEADERLIST.SUBJECTS &&
              showHomeSubjectButton && <Subjects />}
            {keepAssignmentMounted && (
              <div
                style={{ display: isAssignmentVisible ? 'contents' : 'none' }}
              >
                <AssignmentPage
                  key={currentStudentId}
                  isActive={isAssignmentVisible}
                  isLessonReturn={returningFromHomeworkLesson}
                  showUnlockPending={
                    returningFromHomeworkLesson && showUnlockPending
                  }
                  assignmentCount={setPendingAssignmentCount}
                  notificationEnrollmentVisit={notificationEnrollmentVisit}
                  onPlayMoreHomework={() => {
                    setCurrentHeader(HOMEHEADERLIST.HOME);
                  }}
                />
              </div>
            )}

            {currentHeader === HOMEHEADERLIST.SEARCH && <SearchLesson />}
            {currentHeader === HOMEHEADERLIST.LIVEQUIZ && (
              <LiveQuiz liveQuizCount={setPendingLiveQuizCount} />
            )}
          </div>
        ) : null}
        {(isLoading ||
          (currentHeader === HOMEHEADERLIST.HOME && !isActivationResolved)) &&
          currentHeader !== HOMEHEADERLIST.ASSIGNMENT &&
          !showHomeImmediately && (
            <SkeltonLoading isLoading header={currentHeader} />
          )}
      </div>
      <WinterCampaignPopupGating />
      <BadgeCelebrationModal
        milestone={badgeMilestone}
        studentId={Util.getCurrentStudent()?.id}
        progress={badgeProgress ?? undefined}
        languageCode={localStorage.getItem('language') ?? 'en'}
        onClose={() => {
          setBadgeMilestone(null);
          setBadgeProgress(null);
        }}
      />
    </IonPage>
  );
};

export default Home;
