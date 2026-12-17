import { IonCol, IonRow } from '@ionic/react';
import { t } from 'i18next';
import {
  AVATARS,
  LeaderboardDropdownList,
  MODES,
  TableTypes,
} from '../../common/constants';
import DropDown from '../DropDown';
import { TRACKABLE_IDS } from '../../analytics/trackable';
import LeaderboardRows from './LeaderboardRows';
import type { LeaderboardTableRow } from './LeaderboardRows';

type LeaderboardTableProps = {
  currentClassAndSchool?: {
    classes: TableTypes<'class'>[];
    schools: TableTypes<'school'>[];
  };
  currentStudent?: TableTypes<'user'>;
  currentUserDataContent: LeaderboardTableRow[];
  isLoading: boolean;
  fetchLeaderBoardData: (
    currentStudent: TableTypes<'user'>,
    leaderboardDropdownType: LeaderboardDropdownList,
    classId: string,
  ) => Promise<void>;
  leaderboardData: LeaderboardTableRow[];
  setWeeklySelectedValue: React.Dispatch<
    React.SetStateAction<string | undefined>
  >;
  studentMode?: string;
  weeklyList: {
    id: string;
    displayName: string;
    type: LeaderboardDropdownList;
  }[];
  weeklySelectedValue?: string;
};

const LeaderboardTable = ({
  currentClassAndSchool,
  currentStudent,
  currentUserDataContent,
  fetchLeaderBoardData,
  isLoading,
  leaderboardData,
  setWeeklySelectedValue,
  studentMode,
  weeklyList,
  weeklySelectedValue,
}: LeaderboardTableProps) => {
  let currentUserHeaderRowIndicator = -1;

  return (
    <div id="leaderboard-UI">
      <div id="leaderboard-left-UI">
        <DropDown
          placeholder={weeklySelectedValue || weeklyList[0]?.displayName}
          optionList={weeklyList}
          currentValue={weeklySelectedValue || weeklyList[0]?.id}
          width="26vw"
          trackableId={TRACKABLE_IDS.LEADERBOARD_PERIOD_DROPDOWN}
          optionTrackableId={TRACKABLE_IDS.LEADERBOARD_PERIOD_OPTION}
          onValueChange={(selectedValue) => {
            const selectedIndex =
              typeof selectedValue === 'number'
                ? selectedValue
                : Number(selectedValue);
            const selectedWeek = Number.isNaN(selectedIndex)
              ? weeklyList.find((week) => week.id === selectedValue)
              : weeklyList[selectedIndex];
            if (selectedWeek?.displayName != undefined) {
              setWeeklySelectedValue(selectedWeek.id);
              fetchLeaderBoardData(
                currentStudent!,
                selectedWeek.type ?? LeaderboardDropdownList.WEEKLY,
                currentClassAndSchool?.classes[0].id || '',
              );
            }
          }}
        ></DropDown>
        <div
          key={currentStudent?.id}
          className="avatar"
          id="leaderboard-avatar"
        >
          <img
            className="leaderboard-avatar-img"
            src={
              (studentMode === MODES.SCHOOL && currentStudent?.image) ||
              'assets/avatars/' +
                (currentStudent?.avatar ?? AVATARS[0]) +
                '.png'
            }
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              const fallback =
                'assets/avatars/' +
                (currentStudent?.avatar ?? AVATARS[0]) +
                '.png';
              if (
                target.src !== window.location.origin + '/' + fallback &&
                target.src !== fallback
              ) {
                target.src = fallback;
              }
            }}
            alt=""
          />
          <span id="leaderboard-student-name">{currentStudent?.name}</span>
        </div>
        <div>
          {currentUserDataContent.map((e) => {
            let i = -1;
            return (
              <IonRow>
                {e.map((d) => {
                  i++;
                  currentUserHeaderRowIndicator++;

                  return (
                    <IonCol key={d} size="0" size-sm="6">
                      <p
                        style={{
                          color:
                            i === 1 && currentUserHeaderRowIndicator === 1
                              ? 'black'
                              : '',
                          backgroundColor:
                            i === 1 && currentUserHeaderRowIndicator === 1
                              ? 'white'
                              : '',
                          borderRadius:
                            i === 1 && currentUserHeaderRowIndicator === 1
                              ? '100vw'
                              : '',
                          width:
                            i === 1 && currentUserHeaderRowIndicator === 1
                              ? '3vw'
                              : '',
                          textAlign:
                            i === 1 && currentUserHeaderRowIndicator === 1
                              ? 'center'
                              : 'left',
                        }}
                        id="leaderboard-left-UI-content"
                      >
                        {d || '0'}
                      </p>
                    </IonCol>
                  );
                })}
              </IonRow>
            );
          })}
        </div>
        <p id="leaderboard-left-note-message">
          {t(
            '***Be among the top performers in your class to win an exciting reward',
          )}
        </p>
      </div>
      <LeaderboardRows
        currentStudent={currentStudent}
        currentUserDataContent={currentUserDataContent}
        isLoading={isLoading}
        leaderboardData={leaderboardData}
      />
    </div>
  );
};

export default LeaderboardTable;
