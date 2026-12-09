import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Badge from '../../common/Badges/Badge';
import sharedBadgeSvg from '../../assets/images/badges/Shared Badge.svg?raw';
import InlineSvg from '../InlineSvg';

type SharedBadgeArtworkProps = {
  milestone: number;
  heading: string;
  completedText: string;
  languageCode?: string;
  badge?: ReactNode;
};

const SharedBadgeArtwork = forwardRef<HTMLDivElement, SharedBadgeArtworkProps>(
  (
    { milestone, heading: _heading, completedText, languageCode = 'en', badge },
    ref,
  ) => {
    const completedTextRef = useRef<HTMLDivElement>(null);
    const [isCompletedTextMultiline, setIsCompletedTextMultiline] =
      useState(false);
    const isKannada = languageCode.toLowerCase().split('-')[0] === 'kn';

    useLayoutEffect(() => {
      const textElement = completedTextRef.current;
      if (!textElement) return;

      const updateLineState = () => {
        setIsCompletedTextMultiline(textElement.clientHeight > 22);
      };

      updateLineState();
      if (typeof ResizeObserver === 'undefined') return;

      const observer = new ResizeObserver(updateLineState);
      observer.observe(textElement);
      return () => observer.disconnect();
    }, [completedText]);

    return (
      <div ref={ref} className="BadgeCelebrationModal-share-card">
        <div
          className={`BadgeCelebrationModal-badge-art${
            isCompletedTextMultiline
              ? ' BadgeCelebrationModal-badge-art--multiline'
              : ''
          }`}
        >
          <InlineSvg ariaHidden svg={sharedBadgeSvg} />
          <div className="BadgeCelebrationModal-copy-content">
            <div
              ref={completedTextRef}
              className={[
                'BadgeCelebrationModal-copy-completed',
                isKannada
                  ? 'BadgeCelebrationModal-copy-completed--kannada'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {completedText}
            </div>
            <div
              className="BadgeCelebrationModal-copy-divider BadgeCelebrationModal-copy-divider--first"
              aria-hidden="true"
            />
            <div
              className="BadgeCelebrationModal-copy-divider BadgeCelebrationModal-copy-divider--second"
              aria-hidden="true"
            />
          </div>
          <div className="BadgeCelebrationModal-generated-badge">
            {badge ?? <Badge number={milestone} />}
          </div>
          <img
            className="BadgeCelebrationModal-logo"
            src="assets/icons/chimpleLearningLogo.svg"
            alt="Chimple Learning"
          />
        </div>
      </div>
    );
  },
);

SharedBadgeArtwork.displayName = 'SharedBadgeArtwork';

export default SharedBadgeArtwork;
