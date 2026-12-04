import React, { useEffect, useState } from 'react';
import Tabs from '../../common/Tabs';
import Header from '../components/homePage/Header';
import AddButton from '../../common/AddButton';
import './ClassUsers.css';
import { PAGES, SCHOOL_USERS, SchoolWithRole } from '../../common/constants';
import { Util } from '../../utility/util';
import { useHistory, useLocation } from 'react-router-dom';
import { RoleType } from '../../interface/modelInterfaces';
import SchoolUserList from '../components/schoolUsers/SchoolUserList';
import { IonPage } from '@ionic/react';
import { parsePath } from 'history';
import { TRACKABLE_IDS } from '../../analytics/trackable';

const SchoolUsers: React.FC = () => {
  const history = useHistory();
  const location = useLocation();

  const [selectedTab, setSelectedTab] = useState(SCHOOL_USERS.PRINCIPALS);

  const { school, role } = (location.state as SchoolWithRole) || {};
  useEffect(() => {
    init();
  }, []);

  const canAddPrincipalOrCoordinator = [
    RoleType.PRINCIPAL,
    RoleType.COORDINATOR,
    RoleType.SUPER_ADMIN,
    RoleType.OPERATIONAL_DIRECTOR,
    RoleType.PROGRAM_MANAGER,
    RoleType.FIELD_COORDINATOR,
  ].includes(role);

  const canAddSponsor = [RoleType.PRINCIPAL, RoleType.COORDINATOR].includes(
    role,
  );

  const init = async () => {
    const queryParams = new URLSearchParams(location.search);
    const tab = queryParams.get('tab');
    if (tab === SCHOOL_USERS.COORDINATORS) {
      handleTabSelect(SCHOOL_USERS.COORDINATORS);
    } else if (tab === SCHOOL_USERS.SPONSORS) {
      handleTabSelect(SCHOOL_USERS.SPONSORS);
    } else {
      handleTabSelect(SCHOOL_USERS.PRINCIPALS);
    }
  };

  const handleTabSelect = (tab: string) => {
    if (tab === SCHOOL_USERS.COORDINATORS) {
      setSelectedTab(SCHOOL_USERS.COORDINATORS);
      return;
    }
    if (tab === SCHOOL_USERS.SPONSORS) {
      setSelectedTab(SCHOOL_USERS.SPONSORS);
      return;
    }
    setSelectedTab(SCHOOL_USERS.PRINCIPALS);
  };
  const addPrincipal = () => {
    history.replace({
      ...parsePath(PAGES.ADD_PRINCIPAL),
      state: {
        school: school,
        role: role,
      },
    });
  };
  const addCoordinator = () => {
    history.replace({
      ...parsePath(PAGES.ADD_COORDINATOR),
      state: {
        school: school,
        role: role,
      },
    });
  };
  const addSponsor = () => {
    history.replace({
      ...parsePath(PAGES.ADD_SPONSOR),
      state: {
        school: school,
        role: role,
      },
    });
  };

  const tabLabels = Object.values(SCHOOL_USERS).map((key) => key);
  const onBackButtonClick = () => {
    Util.setPathToBackButton(PAGES.MANAGE_SCHOOL, history);
  };
  return (
    <>
      {school && (
        <IonPage className="main-page">
          <div className="fixed-header">
            <Header
              isBackButton={true}
              showSchool={true}
              schoolName={school.name}
              onBackButtonClick={onBackButtonClick}
            />
            <Tabs
              tabs={tabLabels}
              selectedTab={selectedTab}
              onSelectTab={handleTabSelect}
              trackableIds={{
                [SCHOOL_USERS.PRINCIPALS]:
                  TRACKABLE_IDS.TEACHER_SCHOOL_USERS_PRINCIPALS_TAB,
                [SCHOOL_USERS.COORDINATORS]:
                  TRACKABLE_IDS.TEACHER_SCHOOL_USERS_COORDINATORS_TAB,
                [SCHOOL_USERS.SPONSORS]:
                  TRACKABLE_IDS.TEACHER_SCHOOL_USERS_SPONSORS_TAB,
              }}
            />
          </div>

          <div className="scrollable-content">
            {selectedTab === SCHOOL_USERS.PRINCIPALS && (
              <SchoolUserList
                schoolDoc={school}
                userType={SCHOOL_USERS.PRINCIPALS}
                role={role}
              />
            )}
            {selectedTab === SCHOOL_USERS.COORDINATORS && (
              <SchoolUserList
                schoolDoc={school}
                userType={SCHOOL_USERS.COORDINATORS}
                role={role}
              />
            )}
            {selectedTab === SCHOOL_USERS.SPONSORS && (
              <SchoolUserList
                schoolDoc={school}
                userType={SCHOOL_USERS.SPONSORS}
                role={role}
              />
            )}
          </div>
          <>
            {selectedTab === SCHOOL_USERS.PRINCIPALS &&
              canAddPrincipalOrCoordinator && (
                <AddButton
                  onClick={addPrincipal}
                  trackableId={TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_PRINCIPAL}
                />
              )}
            {selectedTab === SCHOOL_USERS.COORDINATORS &&
              canAddPrincipalOrCoordinator && (
                <AddButton
                  onClick={addCoordinator}
                  trackableId={
                    TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_COORDINATOR
                  }
                />
              )}
            {selectedTab === SCHOOL_USERS.SPONSORS && canAddSponsor && (
              <AddButton
                onClick={addSponsor}
                trackableId={TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_SPONSOR}
              />
            )}
          </>
        </IonPage>
      )}
    </>
  );
};

export default SchoolUsers;
