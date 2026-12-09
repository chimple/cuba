import { t } from 'i18next';
import './ParentLogout.css';
import { ImSwitch } from 'react-icons/im';
import { useState } from 'react';
import DialogBoxButtons from './DialogBoxButtons';
import { APIMode, ServiceConfig } from '../../services/ServiceConfig';
import { useHistory } from 'react-router';
import {
  CLASS,
  CURRENT_MODE,
  PAGES,
  SCHOOL,
  SCHOOL_LOGIN,
} from '../../common/constants';
import { Capacitor } from '@capacitor/core';
import { Util } from '../../utility/util';
import { ClearCacheData } from './DataClear';
import { logAuthDebug } from '../../utility/authDebug';
import { getAppPathname } from '../../utility/routerLocation';
import logger from '../../utility/logger';
import { TRACKABLE_IDS } from '../../analytics/trackable';
import { schoolUtil } from '../../utility/schoolUtil';

const ParentLogout: React.FC = () => {
  const [showDialogBox, setShowDialogBox] = useState(false);
  const history = useHistory();
  const onSignOut = async () => {
    const auth = ServiceConfig.getI().authHandler;
    logAuthDebug('User initiated parent logout.', {
      source: 'ParentLogout.onSignOut',
      reason: 'parent_logout_button',
    });
    await Util.setCurrentStudent(null, undefined, false, false);
    await auth.logOut();
    Util.unSubscribeToClassTopicForAllStudents();
    localStorage.removeItem(SCHOOL);
    localStorage.removeItem(CLASS);
    localStorage.removeItem(CURRENT_MODE);
    schoolUtil.clearStartupMode();
    localStorage.removeItem(SCHOOL_LOGIN);
    await ClearCacheData();
    logAuthDebug('Navigating to login after parent logout.', {
      source: 'ParentLogout.onSignOut',
      reason: 'logout_complete_navigate_login',
      from_page: getAppPathname(),
      to_page: PAGES.LOGIN,
    });
    history.replace(PAGES.LOGIN);
    if (Capacitor.isNativePlatform()) window.location.reload();
  };
  return (
    <div
      onClick={() => {
        setShowDialogBox(!showDialogBox);
      }}
      className="parent-logout-btn"
    >
      <ImSwitch className="parent-logout-icon" />
      <div>{t('Sign out as a Parent')}</div>
      <DialogBoxButtons
        width={'40vw'}
        height={'30vh'}
        message={t('Do you want to sign out')}
        showDialogBox={showDialogBox}
        yesText={t('Cancel')}
        noText={t('Sign Out')}
        handleClose={() => {
          setShowDialogBox(false);
        }}
        onYesButtonClicked={() => {
          setShowDialogBox(false);
          localStorage.setItem('isRespectMode', 'false');
          ServiceConfig.getInstance(APIMode.SUPABASE).switchMode(
            APIMode.SUPABASE,
          );
          logger.info('Switched to Supabase mode on logout');
        }}
        onNoButtonClicked={onSignOut}
        yesTrackableId={TRACKABLE_IDS.SETTINGS_SIGN_OUT_CANCEL}
      />
    </div>
  );
};

export default ParentLogout;
