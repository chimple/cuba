import { FC } from 'react';
import { IonAlert, AlertButton } from '@ionic/react';
import { t } from 'i18next';
import './CommonDialogBox.css';
import { getTrackableProps, type TrackableId } from '../analytics/trackable';

const CommonDialogBox: FC<{
  message: string;
  showConfirmFlag: boolean;
  header?: string;
  leftButtonText?: string;
  leftButtonHandler?: () => void;
  onDidDismiss: () => void;
  rightButtonText?: string;
  rightButtonHandler?: () => void;
  leftButtonTrackableId?: TrackableId;
  rightButtonTrackableId?: TrackableId;
}> = ({
  message,
  showConfirmFlag,
  header,
  leftButtonText,
  leftButtonHandler,
  onDidDismiss,
  rightButtonText,
  rightButtonHandler,
  leftButtonTrackableId,
  rightButtonTrackableId,
}) => {
  const buttons: AlertButton[] = [];

  if (leftButtonText) {
    buttons.push({
      text: t(leftButtonText),
      cssClass: leftButtonTrackableId
        ? ['custom-dailog-alert-delete-button', leftButtonTrackableId]
        : 'custom-dailog-alert-delete-button',
      handler: leftButtonHandler,
      ...(leftButtonTrackableId
        ? {
            id: leftButtonTrackableId,
            htmlAttributes: getTrackableProps(leftButtonTrackableId),
          }
        : {}),
    });
  }

  if (rightButtonText) {
    buttons.push({
      text: t(rightButtonText),
      cssClass: rightButtonTrackableId
        ? ['custom-dailog-alert-cancel-button', rightButtonTrackableId]
        : 'custom-dailog-alert-cancel-button',
      handler: rightButtonHandler,
      ...(rightButtonTrackableId
        ? {
            id: rightButtonTrackableId,
            htmlAttributes: getTrackableProps(rightButtonTrackableId),
          }
        : {}),
    });
  }

  return (
    <div>
      <IonAlert
        isOpen={showConfirmFlag}
        header={header}
        onDidDismiss={onDidDismiss}
        cssClass="custom-dailog-alert"
        message={t(message) || ''}
        buttons={buttons}
      />
    </div>
  );
};

export default CommonDialogBox;
