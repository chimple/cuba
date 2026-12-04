import React, { useState } from 'react';
import { IonButton, IonPage } from '@ionic/react';
import InputField from '../../common/InputField';
import {
  PAGES,
  SCHOOL_USERS,
  SchoolWithRole,
  TableTypes,
} from '../../common/constants';
import Header from '../components/homePage/Header';
import { useHistory, useLocation } from 'react-router-dom';
import './AddSchoolUser.css';
import { ServiceConfig } from '../../services/ServiceConfig';
import { t } from 'i18next';
import { RoleType } from '../../interface/modelInterfaces';
import CommonDialogBox from '../../common/CommonDialogBox';
import logger from '../../utility/logger';
import { parsePath } from 'history';
import { getTrackableProps, TRACKABLE_IDS } from '../../analytics/trackable';

const AddSchoolUser: React.FC = () => {
  const history = useHistory();
  const location = useLocation();
  const [useEmail, setUseEmail] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [user, setUser] = useState<TableTypes<'user'> | undefined>();
  const [showAlert, setShowAlert] = useState(false);
  const [showUserNotFoundAlert, setShowUserNotFoundAlert] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { school, role } = (location.state as SchoolWithRole) || {};
  const api = ServiceConfig.getI()?.apiHandler;
  const path = location.pathname;
  const currentRole: RoleType =
    path === PAGES.ADD_PRINCIPAL
      ? RoleType.PRINCIPAL
      : path === PAGES.ADD_COORDINATOR
        ? RoleType.COORDINATOR
        : RoleType.SPONSOR;

  const tempTabName =
    currentRole === RoleType.PRINCIPAL
      ? SCHOOL_USERS.PRINCIPALS
      : currentRole === RoleType.COORDINATOR
        ? SCHOOL_USERS.COORDINATORS
        : SCHOOL_USERS.SPONSORS;

  const resetUserNotFound = () => {
    setShowUserNotFoundAlert(false);
  };

  const toggleInputMethod = () => {
    setUseEmail((prevUseEmail) => !prevUseEmail);
    setInputValue('');
    setUser(undefined);
  };

  const onBackButtonClick = () => {
    history.replace({
      ...parsePath(`${PAGES.SCHOOL_USERS}?tab=${tempTabName}`),
      state: {
        school: school,
        role: role,
      },
    });
  };

  const handleSearch = async () => {
    setUser(undefined);
    setShowUserNotFoundAlert(false);
    setIsLoading(true);

    try {
      let fetchedUser;
      if (useEmail) {
        fetchedUser = await api?.getUserByEmail(inputValue);
      } else {
        fetchedUser = await api?.getUserByPhoneNumber(inputValue);
      }

      if (school && fetchedUser && fetchedUser.id) {
        const userInSchool = await api?.checkUserExistInSchool(
          school?.id,
          fetchedUser.id,
        );
        if (userInSchool) {
          setShowAlert(true);
          setUser(undefined);
        } else {
          setUser(fetchedUser);
        }
      } else {
        setShowUserNotFoundAlert(true);
        setUser(undefined);
      }
    } catch (error) {
      logger.error('Failed to fetch user', error);
      setShowUserNotFoundAlert(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddSchoolUser = async () => {
    if (!school || !user) {
      logger.error('Cannot add user: school or user is missing.');
      return;
    }

    setIsLoading(true);
    try {
      await api?.addUserToSchool(school.id, user, currentRole);
      await api.updateSchoolLastModified(school.id);
      await api.updateUserLastModified(user.id);

      history.replace({
        ...parsePath(`${PAGES.SCHOOL_USERS}?tab=${tempTabName}`),
        state: {
          school: school,
          role: role,
        },
      });
    } catch (error) {
      logger.error('Failed to add user to school', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <IonPage className="add-school-user-main">
      <Header
        isBackButton={true}
        onBackButtonClick={onBackButtonClick}
        showSchool={true}
        schoolName={school?.name}
      />
      <div className="ion-padding">
        <div className="add-school-user-div">
          {currentRole === RoleType.PRINCIPAL
            ? t('Add Principal')
            : currentRole === RoleType.COORDINATOR
              ? t('Add Coordinator')
              : t('Add Sponsor')}
        </div>

        <InputField
          useEmail={useEmail}
          inputValue={inputValue}
          setInputValue={setInputValue}
          onEnter={handleSearch}
          toggleInputMethod={toggleInputMethod}
          resetUserNotFound={resetUserNotFound}
          className={'add-school-user-input'}
          trackableIds={{
            input: TRACKABLE_IDS.TEACHER_SCHOOL_USER_SEARCH_INPUT,
            search: TRACKABLE_IDS.TEACHER_SCHOOL_USER_SEARCH,
            useEmail: TRACKABLE_IDS.TEACHER_SCHOOL_USER_TOGGLE_TO_EMAIL,
            usePhone: TRACKABLE_IDS.TEACHER_SCHOOL_USER_TOGGLE_TO_PHONE,
          }}
        />

        {user && (
          <div className="user-details">
            <hr className="horizontal-line" />

            <div className="user-info-container">
              <img
                src={user.image ? user.image : 'assets/icons/userIcon.png'}
                className="user-image"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'assets/icons/userIcon.png';
                }}
              />
              <p id="add-school-user-name">{user.name}</p>
              <IonButton
                color="#7C5DB0"
                onClick={handleAddSchoolUser}
                disabled={isLoading}
                id={TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_CONFIRM}
                className={`add-user-btn ${TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_CONFIRM}`}
                {...getTrackableProps(
                  TRACKABLE_IDS.TEACHER_SCHOOL_USER_ADD_CONFIRM,
                )}
              >
                {isLoading ? t('Adding') + '...' : t('Add')}
              </IonButton>
            </div>
          </div>
        )}
      </div>

      <CommonDialogBox
        showConfirmFlag={showAlert}
        onDidDismiss={() => setShowAlert(false)}
        header="User Already in School"
        message="This user is already added to the school."
        rightButtonText="OK"
        rightButtonHandler={() => setShowAlert(false)}
      />

      {showUserNotFoundAlert && (
        <div className="no-data-div">
          {t("Sorry, we couldn't find any matches for")}&nbsp;'{inputValue}'
        </div>
      )}
    </IonPage>
  );
};

export default AddSchoolUser;
