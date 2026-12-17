import { IonCol, IonRow, IonSkeletonText } from '@ionic/react';
import { t } from 'i18next';
import type { ReactElement } from 'react';
import './LeaderboardRowsSkeleton.css';

const LEADERBOARD_SKELETON_ROW_COUNT = 8;
const LEADERBOARD_SKELETON_COLUMNS = [
  'rank',
  'name',
  'lessons',
  'score',
  'time',
] as const;

const LeaderboardRowsSkeleton = (): ReactElement => (
  <div
    className="leaderboard-rows-skeleton"
    role="status"
    aria-busy="true"
    aria-label={String(t('Loading leaderboard rows'))}
  >
    {Array.from({ length: LEADERBOARD_SKELETON_ROW_COUNT }, (_, rowIndex) => (
      <IonRow
        key={`leaderboard-skeleton-row-${rowIndex}`}
        className="leaderboard-row-skeleton"
        aria-hidden="true"
      >
        {LEADERBOARD_SKELETON_COLUMNS.map((column) => (
          <IonCol
            key={column}
            className={
              column === 'time'
                ? 'leaderboard-row-skeleton-column--time'
                : undefined
            }
            size="auto"
          >
            <div
              className={`leaderboard-row-skeleton-cell-container leaderboard-row-skeleton-cell-container--${column}`}
            >
              <IonSkeletonText
                animated
                className={`leaderboard-row-skeleton-cell leaderboard-row-skeleton-cell--${column}`}
              />
            </div>
          </IonCol>
        ))}
      </IonRow>
    ))}
  </div>
);

export default LeaderboardRowsSkeleton;
