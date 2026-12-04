import { IonAlert, IonIcon } from '@ionic/react';
import { t } from 'i18next';
import { trashOutline } from 'ionicons/icons';
import React, { useEffect, useMemo, useState } from 'react';
import CommonDialogBox from '../../../common/CommonDialogBox';
import { CLASS_USERS, OPS_ROLES, TableTypes } from '../../../common/constants';
import { RoleType } from '../../../interface/modelInterfaces';
import { useAppSelector } from '../../../redux/hooks';
import { AuthState } from '../../../redux/slices/auth/authSlice';
import { RootState } from '../../../redux/store';
import { ServiceConfig } from '../../../services/ServiceConfig';
import logger from '../../../utility/logger';
import { schoolUtil } from '../../../utility/schoolUtil';
import {
  getTrackableIdForItem,
  getTrackableProps,
  TRACKABLE_IDS,
} from '../../../analytics/trackable';
import UserDetail from './UserDetail';
import './UserList.css';

const UserList: React.FC<{
  schoolDoc: TableTypes<'school'>;
  classDoc: TableTypes<'class'>;
  userType: CLASS_USERS;
}> = ({ schoolDoc, classDoc, userType }) => {
  const api = ServiceConfig.getI()?.apiHandler;
  const [allStudents, setAllStudents] = useState<TableTypes<'user'>[]>();
  const [allTeachers, setAllTeachers] = useState<TableTypes<'user'>[]>();
  const [showConfirm, setShowConfirm] = useState(false);
  const [showSelfDeleteError, setShowSelfDeleteError] = useState(false);
  const [selectedUser, setSelectedUser] = useState<TableTypes<'user'> | null>(
    null,
  );
  const currentUser = useAppSelector(
    (state: RootState) => state.auth as AuthState,
  ).user;
  const { roles } = useAppSelector(
    (state: RootState) => state.auth as AuthState,
  );
  const userRoles = roles || [];
  const isExternalUser = userRoles.includes(RoleType.EXTERNAL_USER);
  const currentUserRoles = roles || [];
  const isTeacherSchoolMode = schoolUtil.isTeacherSchoolMode();
  const getDeleteButtonProps = (user: TableTypes<'user'>) => {
    const id = getTrackableIdForItem(
      TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE,
      user.id,
    );
    return {
      id,
      className: `delete-button ${id}`,
      'aria-label': `${String(t('Delete'))} ${user.name ?? ''}`,
      ...getTrackableProps(TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE),
    };
  };

  useEffect(() => {
    init();
  }, []);

  const canDelete = useMemo(
    () =>
      OPS_ROLES.some((role) => currentUserRoles.includes(role)) ||
      currentUserRoles.includes(RoleType.PRINCIPAL) ||
      currentUserRoles.includes(RoleType.COORDINATOR),
    [currentUserRoles],
  );
  const init = async () => {
    if (userType === CLASS_USERS.STUDENTS) {
      const studentsDoc = await api?.getStudentsForClass(classDoc.id);
      setAllStudents(studentsDoc);
    } else {
      const teachersDoc = await api?.getTeachersForClass(classDoc.id);
      setAllTeachers(teachersDoc);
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
        if (userType === CLASS_USERS.STUDENTS) {
          await api?.deleteApprovedOpsRequestsForUser(
            selectedUser.id,
            schoolDoc.id,
            classDoc.id,
          );
          await api?.deleteUserFromClass(selectedUser.id, classDoc.id);
          setAllStudents((prev) =>
            prev?.filter((student) => student.id !== selectedUser.id),
          );
        } else if (userType === CLASS_USERS.TEACHERS) {
          await api?.deleteApprovedOpsRequestsForUser(
            selectedUser.id,
            schoolDoc.id,
            classDoc.id,
          );
          await api?.deleteTeacher(classDoc.id, selectedUser.id);

          await api.updateSchoolLastModified(schoolDoc.id);
          await api.updateClassLastModified(classDoc.id);
          await api.updateUserLastModified(selectedUser.id);

          setAllTeachers((prev) =>
            prev?.filter((teacher) => teacher.id !== selectedUser.id),
          );
        } else {
          await api?.deleteApprovedOpsRequestsForUser(
            selectedUser.id,
            schoolDoc.id,
          );
        }
        setShowConfirm(false);
        setSelectedUser(null);
      } catch (error) {
        logger.error('Error deleting user:', error);
      }
    }
  };

  return (
    <div>
      {userType === CLASS_USERS.STUDENTS &&
      allStudents &&
      allStudents.length > 0
        ? allStudents.map((student, index) => (
            <div key={index}>
              <div className="student-div">
                <div>
                  <UserDetail
                    user={student}
                    schoolDoc={schoolDoc}
                    classDoc={classDoc}
                    userType={userType}
                  />
                </div>

                {!isExternalUser && !isTeacherSchoolMode && (
                  <div
                    {...getDeleteButtonProps(student)}
                    onClick={() => handleDeleteClick(student)}
                  >
                    <IonIcon icon={trashOutline} className="trash-icon" />
                  </div>
                )}
              </div>

              <hr className="horizontal-line" />
            </div>
          ))
        : null}

      {userType === CLASS_USERS.TEACHERS &&
      allTeachers &&
      allTeachers.length > 0
        ? allTeachers.map((teacher, index) => (
            <div key={index}>
              <div className="student-div">
                <div>
                  <UserDetail
                    schoolDoc={schoolDoc}
                    user={teacher}
                    classDoc={classDoc}
                    userType={userType}
                  />
                </div>

                {canDelete && !isExternalUser && !isTeacherSchoolMode && (
                  <div
                    {...getDeleteButtonProps(teacher)}
                    onClick={() => handleDeleteClick(teacher)}
                  >
                    <IonIcon icon={trashOutline} className="trash-icon" />
                  </div>
                )}
              </div>

              <hr className="horizontal-line" />
            </div>
          ))
        : null}

      <IonAlert
        isOpen={showConfirm}
        onDidDismiss={() => setShowConfirm(false)}
        cssClass="custom-alert"
        message={t('Are you sure you want to delete this user?') || ''}
        buttons={[
          {
            text: t('Delete'),
            id: TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CONFIRM,
            cssClass: [
              'alert-delete-button',
              TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CONFIRM,
            ],
            htmlAttributes: getTrackableProps(
              TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CONFIRM,
            ),
            handler: confirmDelete,
          },
          {
            text: t('Cancel') || '',
            id: TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CANCEL,
            cssClass: [
              'alert-cancel-button',
              TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CANCEL,
            ],
            htmlAttributes: getTrackableProps(
              TRACKABLE_IDS.TEACHER_CLASS_USER_DELETE_CANCEL,
            ),
            handler: () => setShowConfirm(false),
          },
        ]}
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

export default UserList;
