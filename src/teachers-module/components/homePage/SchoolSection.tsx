import React, { useState, useEffect } from 'react';
import { IonButton, IonLabel } from '@ionic/react';
import { ServiceConfig } from '../../../services/ServiceConfig';
import { t } from 'i18next';
import './SchoolSection.css';
import AutocompleteDropdown from '../SearchableDropdown';
import { TableTypes } from '../../../common/constants';
import { RoleType } from '../../../interface/modelInterfaces';
import logger from '../../../utility/logger';
import { sortBySchoolSearchRelevance } from '../../../utility/schoolSearchUtil';
import { getTrackableProps, TRACKABLE_IDS } from '../../../analytics/trackable';

interface SchoolSectionProps {
  schoolData: { id: string | number; name: string }[];
  currentSchoolDetail: { id: string | number; name: string };
  handleSchoolSelect: (school: {
    id: string | number;
    name: string;
    role?: RoleType;
  }) => void;
  handleManageSchoolClick: () => void;
  resetTrigger?: number;
}

const SchoolSection: React.FC<SchoolSectionProps> = ({
  schoolData,
  currentSchoolDetail,
  handleSchoolSelect,
  handleManageSchoolClick,
  resetTrigger,
}) => {
  const api = ServiceConfig.getI()?.apiHandler;
  const [currentUser, setCurrentUser] = useState<TableTypes<'user'> | null>(
    null,
  );

  useEffect(() => {
    const fetchUser = async () => {
      const user = await ServiceConfig.getI()?.authHandler.getCurrentUser();
      if (!user) {
        logger.error('No user is logged in.');
        return;
      }
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const fetchSchools = async (query: string, page: number) => {
    if (!currentUser) return [];

    try {
      const result = await api.getSchoolsForUser(currentUser.id, {
        page,
        page_size: 20,
        search: query || '',
      });

      const mappedResults = result.map(({ school, role }: any) => ({
        id: school.id,
        name: school.name,
        role: role,
      }));

      return sortBySchoolSearchRelevance(
        mappedResults,
        query,
        (item) => item.name,
      );
    } catch (err) {
      logger.error('Error fetching schools:', err);
      return [];
    }
  };
  const handleClearSchool = () => {
    handleSchoolSelect({ id: '', name: '' });
  };
  return (
    <>
      <div className="schoolsection-school">
        <img src="assets/icons/scholarIcon.svg" alt="SCHOOL" className="icon" />
        <span className="school-iconlabel">{t('School')}</span>
      </div>

      <div className="school-dropdown">
        <AutocompleteDropdown
          placeholder="Search or select a school"
          trackableId={TRACKABLE_IDS.TEACHER_MENU_SCHOOL_DROPDOWN}
          fetchOptions={fetchSchools}
          selectedValue={currentSchoolDetail}
          onOptionSelect={handleSchoolSelect}
          onClear={handleClearSchool}
          resetTrigger={resetTrigger}
        />
        <div className="divider-line">
          <div className="school-divider" />
        </div>
      </div>
      <div className="manage-school">
        <div className="manage-school-button">
          <IonButton
            id={TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_BUTTON}
            {...getTrackableProps(TRACKABLE_IDS.TEACHER_MANAGE_SCHOOL_BUTTON)}
            fill="clear"
            color=""
            onClick={handleManageSchoolClick}
            className="teacher_manage_school_button"
            style={{ textTransform: 'none', margin: '0px', padding: '0px' }}
          >
            <IonLabel style={{ color: '#707070', fontSize: '18px' }}>
              {t('Manage School')}
            </IonLabel>
          </IonButton>
        </div>
      </div>
      <div className="divider-line">
        <div className="divider" />
      </div>
    </>
  );
};

export default SchoolSection;
