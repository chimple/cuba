import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from 'i18next';
import { getGeneratedBadge } from '../../common/Badges/badgeGenerator';
import type { BadgeAnalyticsProgress } from '../../common/Badges/badgeAnalytics';
import { logBadgeEvent } from '../../common/Badges/badgeAnalytics';
import { EVENTS } from '../../common/constants';
import { Util } from '../../utility/util';
import { SharedBadgeArtwork } from '../badges/BadgeCelebrationModal';
import { createShareFile } from '../badges/badgeShareUtils';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';
import LessonCompletionBadge from './LessonCompletionBadge';
import './LessonCompletionRewards.css';

type Props = {
  studentId?: string;
  progress: BadgeAnalyticsProgress;
};

const LessonCompletionRewards = ({ studentId, progress }: Props) => {
  const [detailsMilestone, setDetailsMilestone] = useState<number | null>(null);
  const [shareMilestone, setShareMilestone] = useState<number | null>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const preparedShareRef = useRef<{
    milestone: number;
    filePromise: Promise<File>;
  } | null>(null);
  const languageCode = localStorage.getItem('language') ?? 'en';
  const earnedBadges = Array.from(
    { length: Math.max(0, Math.floor(progress.latest_badge_milestone / 50)) },
    (_, index) => (index + 1) * 50,
  );
  const upcomingBadge =
    progress.latest_badge_milestone < 3000
      ? progress.latest_badge_milestone + 50
      : null;
  const displayedBadges =
    upcomingBadge === null ? earnedBadges : [...earnedBadges, upcomingBadge];
  const generatedBadges = useMemo(() => {
    const milestones = Array.from(
      {
        length: Math.max(0, Math.floor(progress.latest_badge_milestone / 50)),
      },
      (_, index) => (index + 1) * 50,
    );
    if (progress.latest_badge_milestone < 3000) {
      milestones.push(progress.latest_badge_milestone + 50);
    }
    return new Map(
      milestones.map((milestone) => [milestone, getGeneratedBadge(milestone)]),
    );
  }, [progress.latest_badge_milestone]);

  const openShare = (milestone: number) => {
    if (studentId) {
      void logBadgeEvent(
        EVENTS.REWARD_BADGE_SHARE_CLICKED,
        studentId,
        progress,
        {
          shared_milestone_number: milestone,
          source_location: 'rewards_page_tab',
        },
      );
    }
    setShareMilestone(milestone);
  };

  const openDetails = (milestone: number) => {
    setDetailsMilestone(milestone);
  };

  useEffect(() => {
    if (detailsMilestone === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailsMilestone(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detailsMilestone]);

  useEffect(() => {
    preparedShareRef.current = null;
    if (shareMilestone === null) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || !captureRef.current) return;
      preparedShareRef.current = {
        milestone: shareMilestone,
        filePromise: createShareFile(captureRef.current, shareMilestone),
      };
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shareMilestone]);

  const sharePreview = async () => {
    if (shareMilestone === null || !captureRef.current || !studentId) return;
    const milestone = shareMilestone;
    try {
      const preparedShare = preparedShareRef.current;
      const file =
        preparedShare?.milestone === milestone
          ? await preparedShare.filePromise
          : await createShareFile(captureRef.current, milestone);
      await Util.sendContentToAndroidOrWebShare(
        `I have completed ${milestone} lessons!`,
        'My Chimple Badge',
        undefined,
        [file],
        { rethrowOnError: true },
      );
      void logBadgeEvent(
        EVENTS.REWARD_BADGE_SHARE_SUCCESS,
        studentId,
        progress,
        { shared_milestone_number: milestone },
      );
    } catch (error) {
      void logBadgeEvent(
        EVENTS.REWARD_BADGE_SHARE_FAILED,
        studentId,
        progress,
        {
          shared_milestone_number: milestone,
          error_message: error instanceof Error ? error.message : String(error),
        },
      );
    } finally {
      setShareMilestone(null);
    }
  };

  return (
    <section
      className="lesson-completion-rewards-root"
      aria-label="Lesson completion badges"
    >
      <div className="lesson-completion-rewards-subheading">
        {t('lessons_completed_title', {
          defaultValue: 'Lessons Completed',
        })}
      </div>
      <div className="lesson-completion-rewards-grid">
        {displayedBadges.map((milestone) => {
          const isLocked = milestone === upcomingBadge;
          return (
            <article
              key={milestone}
              className={`lesson-completion-rewards-card${
                isLocked ? ' lesson-completion-rewards-card--locked' : ''
              }`}
            >
              <div className="lesson-completion-rewards-badge-art">
                {isLocked ? (
                  <LessonCompletionBadge
                    number={milestone}
                    isLocked
                    generatedBadge={generatedBadges.get(milestone)}
                  />
                ) : (
                  <button
                    type="button"
                    className="lesson-completion-rewards-badge-trigger"
                    id="lesson-completion-rewards-badge-trigger"
                    aria-label={`View ${milestone} lesson badge details`}
                    onClick={() => openDetails(milestone)}
                  >
                    <LessonCompletionBadge
                      number={milestone}
                      isLocked={false}
                      generatedBadge={generatedBadges.get(milestone)}
                    />
                  </button>
                )}
              </div>
              {!isLocked && (
                <button
                  type="button"
                  className="lesson-completion-rewards-share-button"
                  aria-label={`Share ${milestone} lesson badge`}
                  onClick={() => openShare(milestone)}
                  {...getTrackableProps(TRACKABLE_IDS.REWARDS_BADGE_SHARE)}
                >
                  <img src="/assets/icons/share button icon.svg" alt="" />
                </button>
              )}
            </article>
          );
        })}
      </div>

      {detailsMilestone !== null && (
        <div
          className="lesson-completion-rewards-details-overlay"
          id="lesson-completion-rewards-details-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDetailsMilestone(null);
          }}
        >
          <div
            className="lesson-completion-rewards-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lesson-completion-details-title"
          >
            <button
              type="button"
              className="lesson-completion-rewards-details-close"
              id="lesson-completion-rewards-details-close"
              aria-label={String(t('Close', { defaultValue: 'Close' }))}
              onClick={() => setDetailsMilestone(null)}
            >
              <img src="/assets/icons/LessonCompletionBadgeClose.svg" alt="" />
            </button>
            <h2 id="lesson-completion-details-title">
              {t('Lesson Completion Badge Received', {
                defaultValue: 'Lesson Completion Badge Received',
              })}
            </h2>
            <p>
              {t('You completed {{count}} lessons!', {
                count: detailsMilestone,
                defaultValue: `You completed ${detailsMilestone} lessons!`,
              })}
            </p>
            <div className="lesson-completion-rewards-pathway-elements">
              <img
                src="/pathwayAssets/English/FlowerActive.svg"
                alt="Flower pathway element"
              />
              <img
                src="/pathwayAssets/English/ActiveFruit.svg"
                alt="Fruit pathway element"
              />
            </div>
            <button
              type="button"
              className="lesson-completion-rewards-details-share"
              id="lesson-completion-rewards-details-share"
              aria-label={`Share ${detailsMilestone} lesson badge`}
              onClick={() => {
                const milestone = detailsMilestone;
                setDetailsMilestone(null);
                openShare(milestone);
              }}
            >
              <img src="/assets/icons/share button icon.svg" alt="" />
            </button>
          </div>
        </div>
      )}

      {shareMilestone !== null && (
        <div
          className="lesson-completion-rewards-share-artwork"
          role="presentation"
        >
          <button
            type="button"
            className="lesson-completion-rewards-share-preview-trigger"
            id="lesson-completion-rewards-share-preview-trigger"
            aria-label={`Share ${shareMilestone} lesson badge preview`}
            onClick={() => void sharePreview()}
          >
            <SharedBadgeArtwork
              ref={captureRef}
              milestone={shareMilestone}
              heading={String(
                t('Congratulations!', { defaultValue: 'Congratulations!' }),
              )}
              completedText={String(
                t('I have completed {{count}} lessons!', {
                  count: shareMilestone,
                  defaultValue: `I have completed ${shareMilestone} lessons!`,
                }),
              )}
              languageCode={languageCode}
              badge={
                <LessonCompletionBadge
                  number={shareMilestone}
                  isShared
                  generatedBadge={generatedBadges.get(shareMilestone)}
                />
              }
            />
          </button>
        </div>
      )}
    </section>
  );
};

export default LessonCompletionRewards;
