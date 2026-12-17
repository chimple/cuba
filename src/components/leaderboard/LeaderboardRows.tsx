import { IonCol, IonRow } from '@ionic/react';
import type { ReactElement } from 'react';
import type { TableTypes } from '../../common/constants';
import LeaderboardRowsSkeleton from './LeaderboardRowsSkeleton';

type LeaderboardRowCell = string | number;
export type LeaderboardTableRow = LeaderboardRowCell[];

type LeaderboardRowsProps = {
  currentStudent?: TableTypes<'user'>;
  currentUserDataContent: LeaderboardTableRow[];
  isLoading: boolean;
  leaderboardData: LeaderboardTableRow[];
};

const LeaderboardRows = ({
  currentStudent,
  currentUserDataContent,
  isLoading,
  leaderboardData,
}: LeaderboardRowsProps): ReactElement => {
  let headerRowIndicator = -1;
  const currentStudentRank = currentUserDataContent[0]?.[1];
  const columnWidth = ['3vw', '14vw', '15vw', '7vw', '18vw'];
  const rankColors = ['', '#FFC32C', '#C4C4C4', '#D39A66', '#959595'];

  return (
    <div
      id="leaderboard-right-UI"
      className={isLoading ? 'leaderboard-rows-panel--loading' : undefined}
      aria-busy={isLoading}
    >
      {leaderboardData.map((row, rowIndex) => {
        headerRowIndicator++;

        return (
          <IonRow
            key={`leaderboard-row-${rowIndex}`}
            className={
              headerRowIndicator === 0 ? 'leaderboard-row-header' : undefined
            }
            style={{
              backgroundColor:
                headerRowIndicator === 0
                  ? 'rgb(200 200 200)'
                  : Number(currentStudentRank) === headerRowIndicator ||
                      currentStudentRank === headerRowIndicator + '+'
                    ? '#FF7925'
                    : '',
              padding:
                headerRowIndicator === 0
                  ? '1vh 2vh'
                  : Number(currentStudentRank) === headerRowIndicator ||
                      currentStudentRank === headerRowIndicator + '+'
                    ? '0vh 2vh'
                    : '1vh 2vh ',
              position: 'sticky',
              zIndex: headerRowIndicator === 0 ? '3' : '0',
              top: '0px',
            }}
          >
            {row.map((cell, columnIndex) => (
              <IonCol key={`leaderboard-cell-${columnIndex}`} size="auto">
                <p
                  style={{
                    color:
                      columnIndex === 0 && headerRowIndicator !== 0
                        ? Number(currentStudentRank) === headerRowIndicator
                          ? 'black'
                          : 'white'
                        : '',
                    backgroundColor:
                      columnIndex === 0 && headerRowIndicator !== 0
                        ? Number(currentStudentRank) === headerRowIndicator
                          ? 'white'
                          : rankColors[Number(row[0])] || rankColors[4]
                        : '',
                    borderRadius:
                      columnIndex === 0 && headerRowIndicator !== 0
                        ? '100vw'
                        : '',
                    height:
                      columnIndex === 0 && headerRowIndicator !== 0
                        ? columnWidth[columnIndex]
                        : '',
                    fontSize: '1.5vw',
                    width: columnWidth[columnIndex],
                    textAlign: columnIndex === 0 ? 'center' : 'left',
                  }}
                  id="leaderboard-right-UI-content"
                >
                  {columnIndex === 1 ? (
                    <p id="leaderboard-profile-name">
                      {Number(currentStudentRank) === headerRowIndicator &&
                      currentStudent?.name
                        ? currentStudent.name
                        : cell}
                    </p>
                  ) : isNaN(Math.round(Number(cell))) ? (
                    cell
                  ) : (
                    Math.round(Number(cell))
                  )}
                </p>
              </IonCol>
            ))}
          </IonRow>
        );
      })}
      {isLoading && <LeaderboardRowsSkeleton />}
    </div>
  );
};

export default LeaderboardRows;
