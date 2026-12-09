import React from 'react';
import { IonButton, IonItem } from '@ionic/react';
// You can replace this with Ionic icons if you prefer.
import { t } from 'i18next';
import { ServiceConfig } from '../../services/ServiceConfig';
import './ClassCodeGenerateButton.css'; // Ensure this still styles your component appropriately.
import { Util } from '../../utility/util';
import { buildHashAppUrl } from '../../utility/routerLocation';
import { PAGES } from '../../common/constants';
import { getTrackableProps, TRACKABLE_IDS } from '../../analytics/trackable';

interface ClassCodeProps {
  currentClassId: string;
  setClassCode: (code: number | undefined) => void;
  classCode: number | undefined;
  className: string;
  isGenerateDisabled?: boolean;
}

const ClassCodeGenerateButton: React.FC<ClassCodeProps> = ({
  classCode,
  currentClassId,
  setClassCode,
  className,
  isGenerateDisabled = false,
}) => {
  const api = ServiceConfig.getI()?.apiHandler;
  const generateClassCode = async (classId: string) => {
    if (isGenerateDisabled) return;
    if (classId) {
      const generatedClassCode = await api.createClassCode(classId);
      if (generatedClassCode) {
        setClassCode(generatedClassCode);
      }
    }
  };

  const shareClassCode = async () => {
    if (classCode) {
      const classCodeString = classCode.toString();
      const joinClassUrl = buildHashAppUrl(
        {
          pathname: PAGES.JOIN_CLASS,
          search: `?classCode=${encodeURIComponent(classCodeString)}`,
        },
        'https://chimple.cc',
      ).toString();
      const message = `${t('Hi Students')},
  
  ${t('To join the class')} "${className}", ${t('please install the Chimple Kids app:')} https://play.google.com/store/apps/details?id=org.chimple.bahama.
  
  ${t("After creating your account, open the app and click the 'Homework' icon from the top header. Then, enter this code:")} ${classCodeString}.
  
  ${t('Or, directly click on this link to join the class:')}`;

      Util.sendContentToAndroidOrWebShare(
        message,
        t('Hi Students'),
        joinClassUrl,
      );
    }
  };

  return (
    <div className="class-code">
      <IonItem lines="none">
        <div>
          {t('Class Code')} {' : '}
        </div>
        {classCode ? (
          <div className="share-code">
            <div className="code">{classCode}</div>
            <img
              src="assets/icons/shareClassCode.svg"
              alt="Share_Code"
              id={TRACKABLE_IDS.TEACHER_CLASS_CODE_SHARE_BUTTON}
              className={TRACKABLE_IDS.TEACHER_CLASS_CODE_SHARE_BUTTON}
              aria-label={String(t('Share'))}
              {...getTrackableProps(
                TRACKABLE_IDS.TEACHER_CLASS_CODE_SHARE_BUTTON,
              )}
              onClick={shareClassCode}
              style={{ width: '18px', height: '18px' }}
            />
          </div>
        ) : null}
      </IonItem>

      {!classCode && (
        <IonButton
          id={TRACKABLE_IDS.TEACHER_CLASS_CODE_GENERATE_BUTTON}
          {...getTrackableProps(
            TRACKABLE_IDS.TEACHER_CLASS_CODE_GENERATE_BUTTON,
          )}
          className="generate-code-button teacher_class_code_generate_button"
          disabled={isGenerateDisabled}
          onClick={async () => {
            await generateClassCode(currentClassId);
          }}
          color="#3bd95a"
        >
          {t('Generate')}
        </IonButton>
      )}
    </div>
  );
};

export default ClassCodeGenerateButton;
