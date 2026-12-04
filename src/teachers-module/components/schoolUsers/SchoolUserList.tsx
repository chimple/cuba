import { IonIcon } from '@ionic/react';
import { t } from 'i18next';
import { trashOutline } from 'ionicons/icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import CommonDialogBox from '../../../common/CommonDialogBox';
import { OPS_ROLES, SCHOOL_USERS, TableTypes } from '../../../common/constants';
import { RoleType } from '../../../interface/modelInterfaces';
import { useAppSelector } from '../../../redux/hooks';
import { AuthState } from '../../../redux/slices/auth/authSlice';
import { RootState } from '../../../redux/store';
import { ServiceConfig } from '../../../services/ServiceConfig';
import logger from '../../../utility/logger';
import { schoolUtil } from '../../../utility/schoolUtil';
import { Util } from '../../../utility/util';
import {
  getTrackableIdForItem,
  getTrackableProps,
  TRACKABLE_IDS,
} from '../../../analytics/trackable';
import SchoolUserDetail from './SchoolUserDetail';
import './SchoolUserList.css';

const SchoolUserList: React.FC<{
  schoolDoc: TableTypes<'school'>;
  userType: SCHOOL_USERS;
  role: RoleType;
}> = ({ schoolDoc, userType, role }) => {
  const api = ServiceConfig.getI()?.apiHandler;
  const [allPrincipals, setAllPrincipals] = useState<TableTypes<'user'>[]>();
  const [allCoordinators, setAllCoordinators] =
    useState<TableTypes<'user'>[]>();
  const [allSponsors, setAllSponsors] = useState<TableTypes<'user'>[]>();
  const [currentUser, setCurrentUser] = useState<TableTypes<'user'> | null>(
    null,
  );
  const [showSelfDeleteError, setShowSelfDeleteError] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedUser, setSelectedUser] = useState<TableTypes<'user'> | null>(
    null,
  );
  const previousSchoolRef = useRef<TableTypes<'school'> | null>(null);
  const previousClassRef = useRef<TableTypes<'class'> | null>(null);
  const previousRoleRef = useRef<RoleType | undefined>(undefined);
  const hasBackedUpSelectionRef = useRef(false);
  const auth = ServiceConfig.getI()?.authHandler;
  const { roles } = useAppSelector(
    (state: RootState) => state.auth as AuthState,
  );
  const userRoles = roles || [];
  const isExternalUser = userRoles.includes(RoleType.EXTERNAL_USER);
  const isTeacherSchoolMode = schoolUtil.isTeacherSchoolMode();
  const getDeleteButtonProps = (user: TableTypes<'user'>) => {
    const id = getTrackableIdForItem(
      TRACKABLE_IDS.TEACHER_SCHOOL_USER_DELETE,
      user.id,
    );
    return {
      id,
      className: `delete-button ${id}`,
      'aria-label': `${String(t('Delete'))} ${user.name ?? ''}`,
      ...getTrackableProps(TRACKABLE_IDS.TEACHER_SCHOOL_USER_DELETE),
    };
  };

  useEffect(() => {
    init();
    return () => {
      void restorePreviousSelection();
    };
  }, []);

  const restorePreviousSelection = async () => {
    if (!hasBackedUpSelectionRef.current) return;

    if (previousSchoolRef.current) {
      await Util.setCurrentSchool(
        previousSchoolRef.current,
        previousRoleRef.current || role,
      );
    }

    if (previousClassRef.current) {
      await Util.setCurrentClass(previousClassRef.current);
    }
  };

  const init = async () => {
    if (!hasBackedUpSelectionRef.current) {
      previousSchoolRef.current = Util.getCurrentSchool() || null;
      previousClassRef.current = Util.getCurrentClass() || null;
      hasBackedUpSelectionRef.current = true;
    }

    const user = await auth?.getCurrentUser();
    setCurrentUser(user!);

    if (user && previousSchoolRef.current) {
      const previousRole = await api?.getUserRoleForSchool(
        user.id,
        String(previousSchoolRef.current.id),
      );
      if (previousRole) {
        previousRoleRef.current = previousRole;
      }
    }

    Util.setCurrentSchool(schoolDoc, role);
    if (userType === SCHOOL_USERS.PRINCIPALS) {
      const principalDocs = await api?.getPrincipalsForSchool(schoolDoc.id);
      setAllPrincipals(principalDocs);
    } else if (userType === SCHOOL_USERS.COORDINATORS) {
      const coordinatorsDoc = await api?.getCoordinatorsForSchool(schoolDoc.id);
      setAllCoordinators(coordinatorsDoc);
    } else {
      const sponsorsDoc = await api?.getSponsorsForSchool(schoolDoc.id);
      setAllSponsors(sponsorsDoc);
    }
  };

  const handleDeleteClick = (user: TableTypes<'user'>) => {
    if (user.id === currentUser?.id) {
      setShowSelfDeleteError(true);
      return;
    }
    setSelectedUser(user);
    setShowConfirm(true);
  };

  const confirmDelete = async () => {
    if (selectedUser) {
      try {
        if (userType === SCHOOL_USERS.PRINCIPALS) {
          await api?.deleteUserFromSchool(
            schoolDoc.id,
            selectedUser.id,
            RoleType.PRINCIPAL,
          );
          setAllPrincipals((prev) =>
            prev?.filter((principal) => principal.id !== selectedUser.id),
          );
        } else if (userType === SCHOOL_USERS.COORDINATORS) {
          await api?.deleteUserFromSchool(
            schoolDoc.id,
            selectedUser.id,
            RoleType.COORDINATOR,
          );
          setAllCoordinators((prev) =>
            prev?.filter((coordinator) => coordinator.id !== selectedUser.id),
          );
        } else {
          await api?.deleteUserFromSchool(
            schoolDoc.id,
            selectedUser.id,
            RoleType.SPONSOR,
          );
          setAllCoordinators((prev) =>
            prev?.filter((coordinator) => coordinator.id !== selectedUser.id),
          );
        }
        setShowConfirm(false);
        setSelectedUser(null);
      } catch (error) {
        logger.error('Error deleting user:', error);
      }
      await api.updateSchoolLastModified(schoolDoc.id);
      await api.updateUserLastModified(selectedUser.id);
    }
  };

  const canDelete = useMemo(
    () =>
      OPS_ROLES.includes(role) ||
      role === RoleType.PRINCIPAL ||
      role === RoleType.COORDINATOR,
    [role],
  );

  return (
    <div>
      {userType === SCHOOL_USERS.PRINCIPALS &&
        (allPrincipals && allPrincipals.length > 0 ? (
          allPrincipals.map((principal, index) => (
            <div key={index}>
              <div className="school-user-div">
                <div>
                  <SchoolUserDetail
                    user={principal}
                    schoolId={schoolDoc.id}
                    userType={userType}
                  />
                </div>
                {canDelete && !isExternalUser && !isTeacherSchoolMode && (
                  <div
                    {...getDeleteButtonProps(principal)}
                    onClick={() => handleDeleteClick(principal)}
                  >
                    <IonIcon icon={trashOutline} className="trash-icon" />
                  </div>
                )}
              </div>
              <hr className="horizontal-line" />
            </div>
          ))
        ) : (
          <div className="no-users-found">{t('No Principals Found')}</div>
        ))}

      {userType === SCHOOL_USERS.COORDINATORS &&
        (allCoordinators && allCoordinators.length > 0 ? (
          allCoordinators.map((coordinator, index) => (
            <div key={index}>
              <div className="school-user-div">
                <div>
                  <SchoolUserDetail
                    user={coordinator}
                    schoolId={schoolDoc.id}
                    userType={userType}
                  />
                </div>
                {canDelete && !isExternalUser && !isTeacherSchoolMode && (
                  <div
                    {...getDeleteButtonProps(coordinator)}
                    onClick={() => handleDeleteClick(coordinator)}
                  >
                    <IonIcon icon={trashOutline} className="trash-icon" />
                  </div>
                )}
              </div>
              <hr className="horizontal-line" />
            </div>
          ))
        ) : (
          <div className="no-users-found">{t('No Coordinators Found')}</div>
        ))}

      {userType === SCHOOL_USERS.SPONSORS &&
        (allSponsors && allSponsors.length > 0 ? (
          allSponsors.map((sponsor, index) => (
            <div key={index}>
              <div className="school-user-div">
                <div>
                  <SchoolUserDetail
                    user={sponsor}
                    schoolId={schoolDoc.id}
                    userType={userType}
                  />
                </div>
                {canDelete && !isExternalUser && !isTeacherSchoolMode && (
                  <div
                    {...getDeleteButtonProps(sponsor)}
                    onClick={() => handleDeleteClick(sponsor)}
                  >
                    <IonIcon icon={trashOutline} className="trash-icon" />
                  </div>
                )}
              </div>
              <hr className="horizontal-line" />
            </div>
          ))
        ) : (
          <div className="no-users-found">{t('No Sponsors Found')}</div>
        ))}

      <CommonDialogBox
        showConfirmFlag={showConfirm}
        onDidDismiss={() => setShowConfirm(false)}
        message="Are you sure you want to delete this user?"
        leftButtonText="Delete"
        leftButtonHandler={confirmDelete}
        leftButtonTrackableId={TRACKABLE_IDS.TEACHER_SCHOOL_USER_DELETE_CONFIRM}
        rightButtonText="Cancel"
        rightButtonHandler={() => setShowConfirm(false)}
        rightButtonTrackableId={TRACKABLE_IDS.TEACHER_SCHOOL_USER_DELETE_CANCEL}
      />
      <CommonDialogBox
        showConfirmFlag={showSelfDeleteError}
        onDidDismiss={() => setShowSelfDeleteError(false)}
        message="You cannot delete yourself."
        rightButtonText="OK"
        rightButtonHandler={() => setShowSelfDeleteError(false)}
      />
    </div>
  );
};

export default SchoolUserList;
