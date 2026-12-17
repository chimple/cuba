import { useTranslation } from 'react-i18next';
import { useFeatureIsOn, useFeatureValue } from '@growthbook/growthbook-react';
import {
  HOMEHEADERLIST,
  AVATARS,
  DEFAULT_HEADER_ICON_CONFIGS,
  HeaderIconConfig,
  PAGES,
  MODES,
  CURRENT_MODE,
  IS_CONECTED,
  TableTypes,
  CURRENT_STUDENT_CHANGED_EVENT,
  HOME_HEADER_SPECIALS_ENABLED,
  HOME_SUBJECT_BUTTON_ENABLED,
} from '../common/constants';
import './HomeHeader.css';
import HeaderIcon from './HeaderIcon';
import React, { useEffect, useRef, useState } from 'react';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import { useHistory } from 'react-router';
import { schoolUtil } from '../utility/schoolUtil';
import ProfileMenu from './ProfileMenu/ProfileMenu';
import logger from '../utility/logger';
// Define the Props for StarsCounter
interface StarsCounterProps {
  starsCount: number;
}
// StarsCounter Component
const StarsCounter: React.FC<StarsCounterProps> = ({ starsCount }) => {
  return (
    <div className="home-header-stars-counter">
      <span>{starsCount}</span>
      <img
        src="assets/StarsCounter.svg"
        alt="Stars"
        className="home-header-star-icon"
      />
    </div>
  );
};
const HomeHeader: React.FC<{
  currentHeader: string;
  onHeaderIconClick: Function;
  pendingAssignmentCount: number;
  pendingLiveQuizCount: number;
  isReturnFromLidoOrSwitchProfile?: boolean;
  isReturnFromSwitchProfileReturn?: boolean;
}> = ({
  currentHeader,
  onHeaderIconClick,
  pendingAssignmentCount,
  pendingLiveQuizCount,
  isReturnFromLidoOrSwitchProfile,
  isReturnFromSwitchProfileReturn,
}) => {
  const { t } = useTranslation();
  const currentStudent = Util.getCurrentStudent();
  const currentMode = localStorage.getItem(CURRENT_MODE);
  const [currentHeaderIconList, setCurrentHeaderIconList] = useState<
    HeaderIconConfig[] | undefined
  >(() =>
    Array.from(DEFAULT_HEADER_ICON_CONFIGS.values()).filter((element) => {
      if (
        currentMode === MODES.SCHOOL &&
        element.headerList === HOMEHEADERLIST.ASSIGNMENT
      ) {
        return false;
      }
      return true;
    }),
  );
  var headerIconList: HeaderIconConfig[] = [];
  const history = useHistory();
  const [student, setStudent] = useState<TableTypes<'user'> | undefined>(
    currentStudent,
  );
  const studentRef = useRef<TableTypes<'user'> | null>(currentStudent ?? null);
  const [studentMode, setStudentMode] = useState<string | undefined>(
    localStorage.getItem(CURRENT_MODE) ?? undefined,
  );
  const [canShowAvatar, setCanShowAvatar] = useState<boolean>(true);
  const [isProfileMenuOpen, setProfileMenuOpen] = useState(false);
  const [starsCount, setStarsCount] = useState<number>(() =>
    currentStudent?.id
      ? Util.getLocalStarsForStudent(
          currentStudent.id,
          currentStudent.stars || 0,
        )
      : 0,
  ); // State for stars count
  const [isLinked, setIsLinked] = useState<boolean>(() => {
    if (!currentStudent?.id) return false;
    try {
      const connectedData = localStorage.getItem(IS_CONECTED);
      const parsedConnectedData = connectedData
        ? JSON.parse(connectedData)
        : {};
      return Boolean(parsedConnectedData[currentStudent.id]);
    } catch {
      return false;
    }
  });
  const isHomeHeaderSpecialsEnabled = useFeatureIsOn(
    HOME_HEADER_SPECIALS_ENABLED,
  );
  const showHomeSubjectButton = useFeatureValue<boolean>(
    HOME_SUBJECT_BUTTON_ENABLED,
    true,
  );
  const api = ServiceConfig.getI().apiHandler;
  // 🔹 helper to always read the latest local-first stars
  const refreshStarsFromLocal = () => {
    const curr = studentRef.current || Util.getCurrentStudent();
    if (!curr?.id) {
      setStarsCount(0);
      return;
    }
    const dbStars = curr.stars || 0;
    const localStars = Util.getLocalStarsForStudent(curr.id, dbStars);
    setStarsCount(localStars);
  };
  const init = async (fromCache: boolean = true) => {
    try {
      const [canShowAvatarValue, student, currMode] = await Promise.all([
        Util.getCanShowAvatar(),
        Util.getCurrentStudent(),
        schoolUtil.getCurrMode(),
      ]);
      if (!student) {
        history.replace(PAGES.SELECT_MODE);
        return;
      }
      const linked = await api.isStudentLinked(student.id, fromCache);
      setIsLinked(linked);
      setStudentMode(currMode);
      // Fetch stars count for the current student
      const currentStudent = Util.getCurrentStudent();
      setStarsCount(currentStudent?.stars || 0);
      // 🔹 store student in state + ref
      setStudent(student);
      studentRef.current = student;
      // 🔹 initial stars: LOCAL-FIRST
      refreshStarsFromLocal();
      DEFAULT_HEADER_ICON_CONFIGS.forEach(async (element) => {
        if (
          !(
            (currMode === MODES.SCHOOL &&
              element.headerList === HOMEHEADERLIST.ASSIGNMENT) ||
            (canShowAvatarValue === false &&
              element.headerList === HOMEHEADERLIST.SUGGESTIONS)
          )
        ) {
          headerIconList.push(element);
        }
      });
      if (!headerIconList) return;
      setCurrentHeaderIconList(headerIconList);
      setStudent(student);
    } catch (error) {
      logger.error('Error in init:', error);
    }
  };
  useEffect(() => {
    if (!isReturnFromLidoOrSwitchProfile && !isReturnFromSwitchProfileReturn) {
      init();
    }
    window.addEventListener('JoinClassListner', handleJoinClassListner);

    const handleStudentChange = (e: Event) => {
      const customEvent = e as CustomEvent<TableTypes<'user'> | null>;
      if (customEvent.detail) {
        setStudent(customEvent.detail);
        studentRef.current = customEvent.detail;
      }
    };
    window.addEventListener(CURRENT_STUDENT_CHANGED_EVENT, handleStudentChange);

    return () => {
      window.removeEventListener('JoinClassListner', handleJoinClassListner);
      window.removeEventListener(
        CURRENT_STUDENT_CHANGED_EVENT,
        handleStudentChange,
      );
    };
  }, [
    isHomeHeaderSpecialsEnabled,
    isReturnFromLidoOrSwitchProfile,
    isReturnFromSwitchProfileReturn,
  ]);

  const handleJoinClassListner = () => {
    setIsLinked(true);
    window.removeEventListener('JoinClassListner', handleJoinClassListner);
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ studentId: string; newStars: number }>;
      const curr = studentRef.current || Util.getCurrentStudent();
      if (!curr?.id) return;

      // if event has studentId, ignore for other profiles
      if (custom.detail?.studentId && custom.detail.studentId !== curr.id) {
        return;
      }

      // EITHER use detail.newStars, OR recompute from local
      // setStarsCount(custom.detail.newStars);
      refreshStarsFromLocal();
    };

    window.addEventListener('starsUpdated', handler);
    return () => {
      window.removeEventListener('starsUpdated', handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div id="home-header-icons">
      <div className="home-header-outer-icon">
        <HeaderIcon
          headerConfig={{
            displayName: t('Home'),
            iconSrc: 'assets/icons/HomeIconInactive.svg',
            headerList: HOMEHEADERLIST.HOME,
          }}
          currentHeader={currentHeader}
          pendingAssignmentCount={0}
          pendingLiveQuizCount={0}
          onHeaderIconClick={() => {
            if (currentHeader != HOMEHEADERLIST.HOME) {
              onHeaderIconClick(HOMEHEADERLIST.HOME);
            }
          }}
        />
      </div>

      <div id="home-header-middle-icons">
        {!!currentHeaderIconList &&
          currentHeaderIconList.map((element, index) => {
            if (
              element.headerList === HOMEHEADERLIST.SUBJECTS &&
              !showHomeSubjectButton
            ) {
              return null;
            }
            if (
              element.headerList === HOMEHEADERLIST.LIVEQUIZ &&
              (!isLinked || !isHomeHeaderSpecialsEnabled)
            ) {
              return null;
            }
            return (
              <HeaderIcon
                key={index}
                headerConfig={element}
                currentHeader={currentHeader}
                pendingAssignmentCount={pendingAssignmentCount}
                pendingLiveQuizCount={pendingLiveQuizCount}
                onHeaderIconClick={() => {
                  if (currentHeader != element.headerList) {
                    onHeaderIconClick(element.headerList);
                  }
                }}
              />
            );
          })}
      </div>

      <div className="home-header-outer-icon">
        <StarsCounter starsCount={starsCount} />
        <HeaderIcon
          headerConfig={{
            displayName: student?.name || t('Name'),
            iconSrc:
              (studentMode === MODES.SCHOOL && student?.image) ||
              `assets/avatars/${student?.avatar ?? AVATARS[0]}.png`,
            headerList: HOMEHEADERLIST.PROFILE,
          }}
          currentHeader={currentHeader}
          pendingAssignmentCount={0}
          pendingLiveQuizCount={0}
          onHeaderIconClick={() => {
            setProfileMenuOpen(true);
          }}
          isProfile={true}
        />
      </div>
      {isProfileMenuOpen && (
        <div
          className="home-header-menu-overlay"
          onClick={() => setProfileMenuOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <ProfileMenu onClose={() => setProfileMenuOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};

export default HomeHeader;
