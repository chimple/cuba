import React, { useEffect, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import AddButton from '../../common/AddButton';
import { TRACKABLE_IDS } from '../../analytics/trackable';
import {
  AUTO_USER_ACTION_TYPES,
  CLASS_USERS,
  EVENTS,
  PAGES,
  TableTypes,
} from '../../common/constants';
import Tabs from '../../common/Tabs';
import { RoleType } from '../../interface/modelInterfaces';
import { useAppSelector } from '../../redux/hooks';
import { AuthState } from '../../redux/slices/auth/authSlice';
import { RootState } from '../../redux/store';
import { schoolUtil } from '../../utility/schoolUtil';
import { Util } from '../../utility/util';
import Header from '../components/homePage/Header';
import UserList from '../components/studentProfile/UserList';
import './ClassUsers.css';
import { parsePath } from 'history';

const ClassUsers: React.FC = () => {
  const history = useHistory();
  const location = useLocation();
  const [selectedTab, setSelectedTab] = useState(CLASS_USERS.STUDENTS);
  const [currentClass, setCurrentClass] = useState<TableTypes<'class'>>();
  const classData = (location.state as TableTypes<'class'>) || {};
  const currentSchool = Util.getCurrentSchool();
  const { roles } = useAppSelector(
    (state: RootState) => state.auth as AuthState,
  );
  const userRoles = roles || [];
  const isExternalUser = userRoles.includes(RoleType.EXTERNAL_USER);
  const currentRoles = roles || [];
  const canAddTeacher = [
    RoleType.PRINCIPAL,
    RoleType.COORDINATOR,
    RoleType.SPONSOR,
    RoleType.SUPER_ADMIN,
    RoleType.OPERATIONAL_DIRECTOR,
    RoleType.PROGRAM_MANAGER,
    RoleType.FIELD_COORDINATOR,
  ].some((role) => currentRoles.includes(role));
  const isTeacherSchoolMode = schoolUtil.isTeacherSchoolMode();
  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    if (classData) {
      setCurrentClass(classData);
    }
    const queryParams = new URLSearchParams(location.search);
    const tab = queryParams.get('tab');

    if (tab === CLASS_USERS.TEACHERS) {
      handleTabSelect(CLASS_USERS.TEACHERS);
    } else {
      handleTabSelect(CLASS_USERS.STUDENTS);
    }
  };

  const handleTabSelect = (tab: string) => {
    if (tab === CLASS_USERS.TEACHERS) {
      setSelectedTab(CLASS_USERS.TEACHERS);
      return;
    }
    setSelectedTab(CLASS_USERS.STUDENTS);
  };
  const addStudent = async () => {
    if (isTeacherSchoolMode) {
      Util.logEvent(EVENTS.AUTO_USER_ACTION_ATTEMPTED, {
        action_type: AUTO_USER_ACTION_TYPES.ADD_STUDENT,
      });
    }
    history.replace({
      ...parsePath(PAGES.ADD_STUDENT),
      state: {
        classDoc: classData,
        school: currentSchool,
      },
    });
  };
  const addTeacher = () => {
    history.replace({
      ...parsePath(PAGES.ADD_TEACHER),
      state: {
        classDoc: classData,
        school: currentSchool,
      },
    });
  };

  const tabLabels = Object.values(CLASS_USERS).map((key) => key);
  const onBackButtonClick = () => {
    Util.setPathToBackButton(PAGES.MANAGE_CLASS, history);
  };
  return (
    <>
      {currentSchool && currentClass && (
        <div className="main-page">
          <div className="fixed-header">
            <Header
              isBackButton={true}
              showSchool={true}
              showClass={true}
              className={currentClass?.name}
              schoolName={currentSchool?.name}
              onBackButtonClick={onBackButtonClick}
            />
            <Tabs
              tabs={tabLabels}
              selectedTab={selectedTab}
              onSelectTab={handleTabSelect}
              trackableIds={{
                [CLASS_USERS.STUDENTS]:
                  TRACKABLE_IDS.TEACHER_CLASS_USERS_STUDENTS_TAB,
                [CLASS_USERS.TEACHERS]:
                  TRACKABLE_IDS.TEACHER_CLASS_USERS_TEACHERS_TAB,
              }}
            />
          </div>

          <div className="scrollable-content">
            {selectedTab === CLASS_USERS.STUDENTS && (
              <UserList
                schoolDoc={currentSchool}
                classDoc={currentClass}
                userType={CLASS_USERS.STUDENTS}
              />
            )}
            {selectedTab === CLASS_USERS.TEACHERS && (
              <UserList
                schoolDoc={currentSchool}
                classDoc={currentClass}
                userType={CLASS_USERS.TEACHERS}
              />
            )}
          </div>
          {selectedTab === CLASS_USERS.STUDENTS && !isExternalUser && (
            <AddButton
              onClick={addStudent}
              trackableId={TRACKABLE_IDS.TEACHER_OPEN_ADD_STUDENT}
            />
          )}
          {selectedTab === CLASS_USERS.TEACHERS &&
            canAddTeacher &&
            !isExternalUser &&
            !isTeacherSchoolMode && (
              <AddButton
                onClick={addTeacher}
                trackableId={TRACKABLE_IDS.TEACHER_ADD_TEACHER}
              />
            )}
        </div>
      )}
    </>
  );
};

export default ClassUsers;
