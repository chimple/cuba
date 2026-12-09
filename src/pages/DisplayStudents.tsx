import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '../utility/screenOrientation';
import { IonPage } from '@ionic/react';
import { t } from 'i18next';
import { FC, useEffect, useState } from 'react';
import { useHistory, useLocation } from 'react-router';
import {
  AVATARS,
  EDIT_STUDENTS_MAP,
  EVENTS,
  MODES,
  PAGES,
  TableTypes,
} from '../common/constants';
import ParentalLock from '../components/parent/ParentalLock';
import SkeltonLoading from '../components/SkeltonLoading';
import InlineSvg from '../components/InlineSvg';
import { TRACKABLE_IDS, getTrackableProps } from '../analytics/trackable';
import { logClickAnalytics } from '../analytics/clickUtil';
import { updateLocalAttributes, useGbContext } from '../growthbook/Growthbook';
import { ServiceConfig } from '../services/ServiceConfig';
import logger from '../utility/logger';
import { getAppSearch } from '../utility/routerLocation';
import { schoolUtil } from '../utility/schoolUtil';
import { Util } from '../utility/util';
import BrandLogoIcon from './assets/brandLogoIcon.svg?raw';
import './DisplayStudents.css';
import { parsePath } from 'history';
import { setCertificateProfileSelectionInProgress } from '../redux/slices/campaignRewards/campaignRewardsSlice';
import { store } from '../redux/store';
import { applyStudentSchoolLanguage } from '../utility/studentSchoolLanguage';

const DisplayStudents: FC<{}> = () => {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [students, setStudents] = useState<TableTypes<'user'>[]>();
  const [showDialogBox, setShowDialogBox] = useState<boolean>(false);
  const [studentMode, setStudentMode] = useState<string | undefined>();
  const api = ServiceConfig.getI().apiHandler;
  const history = useHistory();
  const location = useLocation<{ fromSwitchProfileReturn?: boolean }>();
  const { setGbUpdated } = useGbContext();
  const isWebPlatform = Capacitor.getPlatform() === 'web';
  const getProfileCardPlayActionParams = (
    student: TableTypes<'user'>,
  ): Record<string, string> => {
    const currentClass = Util.getCurrentClass();
    return {
      action_type: 'play',
      student_id: student.id,
      target_student_id: student.id,
      target_student_grade: student.grade_id ?? '',
      ...(studentMode === MODES.TEACHER_SCHOOL && currentClass?.id
        ? { class_id: currentClass.id }
        : {}),
    };
  };

  useEffect(() => {
    Util.loadBackgroundImage();
    getStudents();
    lockOrientation();
    return () => {
      setIsLoading(false);
    };
  }, []);
  const lockOrientation = () => {
    if (Capacitor.isNativePlatform()) {
      ScreenOrientation.lock({ orientation: 'landscape' });
    }
  };
  const getStudents = async () => {
    const currMode = await schoolUtil.getCurrMode();
    setStudentMode(currMode);
    const tempStudents = await api.getParentStudentProfiles();
    const storedMapStr = sessionStorage.getItem(EDIT_STUDENTS_MAP);
    const mergedStudents = Util.mergeStudentsByUpdatedAt(
      tempStudents,
      storedMapStr,
    );
    if (!mergedStudents || mergedStudents.length < 1) {
      history.replace({
        ...parsePath(PAGES.CREATE_STUDENT),
        state: {
          showBackButton: false,
        },
      });
      return;
    }
    setStudents(mergedStudents);
    updateLocalAttributes({ count_of_children: mergedStudents.length });
    setGbUpdated(true);
    setIsLoading(false);
  };
  const onStudentClick = async (student: TableTypes<'user'>) => {
    if (studentMode !== MODES.SCHOOL && studentMode !== MODES.TEACHER_SCHOOL)
      schoolUtil.setCurrMode(MODES.PARENT);
    const linkedData = await api.getStudentClassesAndSchools(student.id);
    const connectedSchool =
      linkedData?.schools[0] ??
      (studentMode === MODES.SCHOOL || studentMode === MODES.TEACHER_SCHOOL
        ? schoolUtil.getCurrentSchool()
        : undefined);
    await applyStudentSchoolLanguage(
      api,
      student,
      connectedSchool,
      Util.setCurrentStudent,
    );
    void Util.ensureLidoCommonAudioForStudent(
      Util.getCurrentStudent() ?? student,
    ).catch((error) => {
      logger.warn('Failed to prefetch Lido common audio in background.', error);
    });
    let resolvedSchoolIds: string[] = [];
    if (linkedData?.classes && linkedData.classes.length > 0) {
      const firstClass = linkedData.classes[0];
      const currClass = await api.getClassById(firstClass.id);
      await schoolUtil.setCurrentClass(currClass ?? undefined);
      resolvedSchoolIds = currClass?.school_id ? [currClass.school_id] : [];
    } else {
      logger.warn('No classes found for the student.');
      await schoolUtil.setCurrentClass(undefined);
    }
    // Sync GrowthBook with the selected child's current school linkage.
    updateLocalAttributes({
      student_id: student.id,
      age: student.age ?? null,
      grade_id: student.grade_id ?? null,
      school_ids: resolvedSchoolIds,
    });
    setGbUpdated(true);
    if (!student.language_id) {
      store.dispatch(setCertificateProfileSelectionInProgress(false));
      history.replace({
        ...parsePath(PAGES.EDIT_STUDENT),
        state: {
          from: history.location.pathname,
        },
      });
    } else {
      store.dispatch(setCertificateProfileSelectionInProgress(false));
      history.replace({
        ...parsePath(PAGES.HOME),
        state: location.state?.fromSwitchProfileReturn
          ? { fromSwitchProfileReturn: true }
          : undefined,
      });
    }
  };
  return (
    <IonPage
      id="display-students"
      className={isWebPlatform ? 'display-students-web' : undefined}
    >
      <div id="display-students-chimple-logo">
        <div id="display-students-parent-icon"></div>
        <div className="display-students-title">
          <div className="display-students-welcome-title">
            <InlineSvg
              svg={BrandLogoIcon}
              className="display-students-brand-logo"
            />
            <span>{t('Welcome to Chimple!')}</span>
          </div>
          <span className="display-students-subtitle">
            {t("Select the child's profile")}
          </span>
        </div>
        <button
          id="display-students-parent-button"
          type="button"
          onClick={() => {
            setShowDialogBox(true);
          }}
          {...getTrackableProps(TRACKABLE_IDS.PROFILE_SWITCHER_PARENT)}
        >
          {t('Parent')}
          <img id="parent-icon" src={'assets/icons/user.png'} alt="" />
        </button>
      </div>
      {!isLoading && students && (
        <div className="display-student-content">
          <div className="avatar-container">
            {students.map((student) => (
              <article
                key={
                  Util.isRespectMode
                    ? (student as any).registration
                    : student.id
                }
                className="display-students-card display-students-avatar"
              >
                <img
                  className="avatar-img display-students-avatar-img"
                  src={
                    (studentMode === MODES.SCHOOL && student.image) ||
                    'assets/avatars/' + (student.avatar ?? AVATARS[0]) + '.png'
                  }
                  alt=""
                />
                {student.name && (
                  <span className="display-student-name-profile">Profile:</span>
                )}
                <span className="display-student-name">
                  {student.name ? student.name : '\u00A0'}
                </span>
                <div id="play-button-shadow" className="play-button-shadow">
                  <button
                    id="display-students-play-button"
                    type="button"
                    className="display-students-play-button"
                    onClick={async () => {
                      // The active child changes before navigation completes.
                      // Keep that child's queued certificate off this selector page.
                      store.dispatch(
                        setCertificateProfileSelectionInProgress(true),
                      );
                      // Set the selected profile before logging the selection event
                      // so global analytics context contains this student ID.
                      await Util.setCurrentStudent(student, undefined, true);
                      await logClickAnalytics(
                        TRACKABLE_IDS.PROFILE_SWITCHER_PLAY_PROFILE,
                      );
                      await Util.logEvent(
                        EVENTS.PROFILE_CARD_ACTION_CLICKED,
                        getProfileCardPlayActionParams(student),
                      );
                      await onStudentClick(student);
                    }}
                  >
                    {t('Play')}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {showDialogBox ? (
            <ParentalLock
              showDialogBox={showDialogBox}
              onHandleClose={() => {
                setShowDialogBox(false);
              }}
            ></ParentalLock>
          ) : null}
        </div>
      )}
      <SkeltonLoading isLoading={isLoading} header={PAGES.DISPLAY_STUDENT} />
    </IonPage>
  );
};
export default DisplayStudents;
