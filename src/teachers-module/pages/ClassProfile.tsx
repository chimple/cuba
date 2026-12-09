import { FC, useEffect, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { PAGES, TableTypes } from '../../common/constants';
import Header from '../components/homePage/Header';
import { Util } from '../../utility/util';
import './ClassProfile.css';
import { t } from 'i18next';
import DeleteClassDialog from '../components/classComponents/DeleteClassDialog';
import { schoolUtil } from '../../utility/schoolUtil';
import { parsePath } from 'history';
import { getTrackableProps, TRACKABLE_IDS } from '../../analytics/trackable';

const ClassProfile: FC = () => {
  const history = useHistory();
  const location = useLocation();
  const [currentClass, setCurrentClass] = useState<TableTypes<'class'>>();
  const { school: localSchool, classDoc: classData } = location.state as any;
  const currentSchool = localSchool ?? Util.getCurrentSchool();
  const isTeacherSchoolMode = schoolUtil.isTeacherSchoolMode();

  useEffect(() => {
    fetchClassDetails();
  }, []);

  const fetchClassDetails = async () => {
    if (classData) {
      setCurrentClass(classData);
    }
  };

  const handleEditClass = () => {
    history.replace({
      ...parsePath(PAGES.EDIT_CLASS),
      state: {
        school: currentSchool,
        classDoc: currentClass,
      },
    });
  };

  const onBackButtonClick = () => {
    Util.setPathToBackButton(PAGES.MANAGE_CLASS, history);
  };
  return (
    <div className="class-profile-page">
      <Header
        isBackButton={true}
        onBackButtonClick={onBackButtonClick}
        showSchool={true}
        showClass={true}
        className={currentClass?.name}
        schoolName={currentSchool?.name}
      />
      <div className="class-name-div">{t('Class')}</div>
      <hr className="class-profile-horizontal-line" />

      <div className="profile-div">
        <div className="class-profile-header">{t('Class') + ':'}</div>
        <div className="name-div"> {currentClass?.name}</div>
      </div>
      <hr className="class-profile-horizontal-line" />

      {!isTeacherSchoolMode && (
        <div className="edit-delete-section">
          <div
            id={TRACKABLE_IDS.TEACHER_CLASS_PROFILE_EDIT}
            className={TRACKABLE_IDS.TEACHER_CLASS_PROFILE_EDIT}
            {...getTrackableProps(TRACKABLE_IDS.TEACHER_CLASS_PROFILE_EDIT)}
            onClick={handleEditClass}
          >
            {t('Edit')}
          </div>
          <div className="vertical-line"></div>
          <DeleteClassDialog classId={currentClass?.id!} />
        </div>
      )}
    </div>
  );
};

export default ClassProfile;
