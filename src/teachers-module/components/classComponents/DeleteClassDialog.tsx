import { FC, useState } from 'react';
import { ServiceConfig } from '../../../services/ServiceConfig';
import {
  PAGES,
  CLASS,
  DELETED_CLASSES,
  CLASSES,
  CLASS_OR_SCHOOL_CHANGE_EVENT,
} from '../../../common/constants';
import { useHistory } from 'react-router-dom';
import { t } from 'i18next';
import './DeleteClassDialog.css';
import { Util } from '../../../utility/util';
import logger from '../../../utility/logger';
import { getTrackableProps, TRACKABLE_IDS } from '../../../analytics/trackable';

const CLASS_HAS_CONNECTED_USERS_MESSAGE =
  'Cannot delete this class because students or teachers are still connected to it. Please remove or migrate them to a different class before deleting the class.';
const getClassHasConnectedUsersMessage = (): string => {
  const message = t(CLASS_HAS_CONNECTED_USERS_MESSAGE);
  return typeof message === 'string'
    ? message
    : CLASS_HAS_CONNECTED_USERS_MESSAGE;
};

const DeleteClassDialog: FC<{ classId: string }> = ({ classId }) => {
  const api = ServiceConfig.getI()?.apiHandler;
  const [showConfirm, setShowConfirm] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const history = useHistory();

  const handleDeleteClass = async () => {
    try {
      const [students, teachers] = await Promise.all([
        api.getStudentsForClass(classId),
        api.getTeachersForClass(classId),
      ]);
      if (students.length > 0 || (teachers?.length ?? 0) > 0) {
        setDeleteErrorMessage(getClassHasConnectedUsersMessage());
        setShowAlert(true);
      } else {
        setShowConfirm(true);
      }
    } catch (error) {
      logger.error('Failed to fetch class users for deletion', error);
    }
  };

  const confirmDelete = async () => {
    try {
      await api.deleteClass(classId);
      const tempDeleted = sessionStorage.getItem(DELETED_CLASSES);
      if (tempDeleted) {
        const deletedClasses = JSON.parse(tempDeleted) as string[];
        deletedClasses.push(classId);
        sessionStorage.setItem(DELETED_CLASSES, JSON.stringify(deletedClasses));
      } else {
        sessionStorage.setItem(DELETED_CLASSES, JSON.stringify([classId]));
      }
      const temp = localStorage.getItem(CLASSES);
      if (temp) {
        const classes = JSON.parse(temp) as any[];
        const updatedClasses = classes.filter((cls) => cls.id !== classId);
        localStorage.setItem(CLASSES, JSON.stringify(updatedClasses));
        localStorage.setItem(CLASS, JSON.stringify(updatedClasses[0] || {}));
        api.currentClass = updatedClasses[0];
        Util.setCurrentClass(updatedClasses[0]);
      }
      window.dispatchEvent(new Event(CLASS_OR_SCHOOL_CHANGE_EVENT));
      history.replace(PAGES.MANAGE_CLASS);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('CLASS_HAS_ACTIVE_STUDENTS_OR_TEACHERS')
      ) {
        setDeleteErrorMessage(getClassHasConnectedUsersMessage());
        setShowAlert(true);
        return;
      }
      logger.error('Failed to delete class', error);
    }
  };

  return (
    <div>
      <div
        id={TRACKABLE_IDS.TEACHER_CLASS_PROFILE_DELETE}
        className={`del-class-dialog ${TRACKABLE_IDS.TEACHER_CLASS_PROFILE_DELETE}`}
        {...getTrackableProps(TRACKABLE_IDS.TEACHER_CLASS_PROFILE_DELETE)}
        onClick={handleDeleteClass}
      >
        {t('Delete')}
      </div>

      {/* Alert Modal */}
      {showAlert && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">{t('Cannot Delete Class')}</div>
            <div className="modal-message delete-class-modal-message">
              {deleteErrorMessage || t('Delete all students to delete class')}
            </div>
            <div className="modal-buttons">
              <button
                className="modal-button-confirm"
                onClick={() => setShowAlert(false)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {showConfirm && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-message">
              {t(
                'You have selected to delete a class, would you like to continue?',
              )}
            </div>
            <div className="modal-buttons">
              <button
                id={TRACKABLE_IDS.TEACHER_CLASS_DELETE_CANCEL}
                className={`modal-button-cancel ${TRACKABLE_IDS.TEACHER_CLASS_DELETE_CANCEL}`}
                {...getTrackableProps(
                  TRACKABLE_IDS.TEACHER_CLASS_DELETE_CANCEL,
                )}
                onClick={() => setShowConfirm(false)}
              >
                {t('Cancel')}
              </button>
              <button
                id={TRACKABLE_IDS.TEACHER_CLASS_DELETE_CONFIRM}
                className={`modal-button-confirm ${TRACKABLE_IDS.TEACHER_CLASS_DELETE_CONFIRM}`}
                {...getTrackableProps(
                  TRACKABLE_IDS.TEACHER_CLASS_DELETE_CONFIRM,
                )}
                onClick={confirmDelete}
              >
                {t('Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeleteClassDialog;
