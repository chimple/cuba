import SchoolIcon from '@mui/icons-material/School';
import { t } from 'i18next';
import React from 'react';
import { useHistory } from 'react-router-dom';
import {
  IconType,
  PAGES,
  SchoolWithRole,
  TableTypes,
} from '../../../common/constants';
import { RoleType } from '../../../interface/modelInterfaces';
import { useAppSelector } from '../../../redux/hooks';
import { AuthState } from '../../../redux/slices/auth/authSlice';
import { RootState } from '../../../redux/store';
import { schoolUtil } from '../../../utility/schoolUtil';
import {
  getTrackableIdForItem,
  getTrackableProps,
  TRACKABLE_IDS,
} from '../../../analytics/trackable';
import './DetailList.css';
import { parsePath } from 'history';

interface DetailListProps {
  type: IconType;
  school?: TableTypes<'school'>;
  data: SchoolWithRole[] | TableTypes<'class'>[];
}

const DetailList: React.FC<DetailListProps> = ({ type, school, data }) => {
  const history = useHistory();
  const { roles } = useAppSelector(
    (state: RootState) => state.auth as AuthState,
  );
  const userRoles = roles || [];
  const isExternalUser = userRoles.includes(RoleType.EXTERNAL_USER);
  const isTeacherSchoolMode = schoolUtil.isTeacherSchoolMode();

  if (data.length === 0) {
    return (
      <div className="no-school-available">{t('School is not Available')}</div>
    );
  }

  const handleItemClick = (item: any) => {
    if (type === IconType.SCHOOL) {
      history.replace({
        ...parsePath(PAGES.SCHOOL_PROFILE),
        state: {
          school: item.school,
          role: item.role,
        },
      });
    } else {
      history.replace({
        ...parsePath(PAGES.CLASS_PROFILE),
        state: { school, classDoc: item },
      });
    }
  };

  const handleUserIconClick = (item: any) => {
    if (type === IconType.SCHOOL) {
      history.replace({
        ...parsePath(PAGES.SCHOOL_USERS),
        state: {
          school: item.school,
          role: item.role,
        },
      });
    } else {
      history.replace({ ...parsePath(PAGES.CLASS_USERS), state: item });
    }
  };

  const handleSubjectIconClick = (item: any) => {
    if (type === IconType.SCHOOL) {
      history.replace({
        ...parsePath(PAGES.SUBJECTS_PAGE),
        state: { schoolId: item.school.id },
      });
    } else {
      history.replace({
        ...parsePath(PAGES.SUBJECTS_PAGE),
        state: { classId: item.id },
      });
    }
  };

  return (
    <div className="main-list">
      {data.map((item) => {
        const name =
          type === IconType.SCHOOL
            ? (item as SchoolWithRole).school.name
            : (item as TableTypes<'class'>).name;

        const id =
          type === IconType.SCHOOL
            ? (item as SchoolWithRole).school.id
            : (item as TableTypes<'class'>).id;
        const nameTrackableId =
          type === IconType.SCHOOL
            ? TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_NAME
            : TRACKABLE_IDS.TEACHER_MANAGE_CLASS_NAME;
        const iconTrackableId =
          type === IconType.SCHOOL
            ? TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_ICON
            : undefined;
        const usersTrackableId =
          type === IconType.SCHOOL
            ? TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_USERS
            : TRACKABLE_IDS.TEACHER_MANAGE_CLASS_USERS;
        const subjectsTrackableId =
          type === IconType.SCHOOL
            ? TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_SUBJECTS
            : TRACKABLE_IDS.TEACHER_MANAGE_CLASS_SUBJECTS;
        const detailNameElementId = !isExternalUser
          ? getTrackableIdForItem(nameTrackableId, id)
          : undefined;
        const detailIconElementId =
          iconTrackableId && !isExternalUser
            ? getTrackableIdForItem(iconTrackableId, id)
            : undefined;
        const usersElementId = getTrackableIdForItem(usersTrackableId, id);
        const subjectsElementId = getTrackableIdForItem(
          subjectsTrackableId,
          id,
        );

        return (
          <div key={id}>
            <div className="detail-container">
              <div
                id={detailNameElementId}
                className={`detail-section ${
                  isExternalUser
                    ? 'detail-section-disabled'
                    : 'detail-section-clickable'
                } ${detailNameElementId ?? ''}`.trim()}
                {...(detailNameElementId
                  ? getTrackableProps(nameTrackableId)
                  : {})}
                onClick={
                  isExternalUser ? undefined : () => handleItemClick(item)
                }
              >
                {type === IconType.SCHOOL && (
                  <SchoolIcon
                    id={detailIconElementId}
                    className={`list-icon ${detailIconElementId ?? ''}`.trim()}
                    aria-label={
                      detailIconElementId
                        ? `${String(t('School'))}: ${name}`
                        : undefined
                    }
                    {...(detailIconElementId
                      ? getTrackableProps(
                          TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_ICON,
                        )
                      : {})}
                  />
                )}
                <span className="detail-school-name">{name}</span>
              </div>

              <div className="class-icons">
                <img
                  src="assets/icons/schoolUserIcon.svg"
                  alt="User_Icon"
                  id={usersElementId}
                  aria-label={`${String(t('Users'))}: ${name}`}
                  onClick={() => handleUserIconClick(item)}
                  className={`class-user-icon ${usersElementId}`.trim()}
                  {...getTrackableProps(usersTrackableId)}
                />
                {!isExternalUser && !isTeacherSchoolMode && (
                  <img
                    src="assets/icons/subjectUserIcon.svg"
                    alt="User_Subject"
                    id={subjectsElementId}
                    aria-label={`${String(t('Subjects'))}: ${name}`}
                    onClick={() => handleSubjectIconClick(item)}
                    className={`class-subjects-icon ${subjectsElementId}`.trim()}
                    {...getTrackableProps(subjectsTrackableId)}
                  />
                )}
              </div>
            </div>
            <hr className="detail-horizontal-line" />
          </div>
        );
      })}
    </div>
  );
};

export default DetailList;
