import React, { useState } from 'react';
import { IonIcon, IonButton } from '@ionic/react';
import { searchOutline } from 'ionicons/icons';
import './InputField.css';
import { t } from 'i18next';
import { getTrackableProps, type TrackableId } from '../analytics/trackable';

type InputFieldTrackingIds = {
  input: TrackableId;
  search: TrackableId;
  useEmail: TrackableId;
  usePhone: TrackableId;
};

interface Props {
  useEmail: boolean;
  inputValue: string;
  setInputValue: (value: string) => void;
  onEnter: () => void;
  toggleInputMethod: () => void;
  resetUserNotFound: () => void;
  className?: string;
  trackableIds?: InputFieldTrackingIds;
}

const InputField: React.FC<Props> = ({
  useEmail,
  inputValue,
  setInputValue,
  onEnter,
  toggleInputMethod,
  resetUserNotFound,
  className = '',
  trackableIds,
}) => {
  const [showError, setShowError] = useState(false);
  const toggleTrackableId = useEmail
    ? trackableIds?.usePhone
    : trackableIds?.useEmail;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    setInputValue(newVal);
    if (newVal) {
      resetUserNotFound();
      setShowError(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (inputValue.trim() === '') {
        setShowError(true);
      } else {
        setShowError(false);
        onEnter();
      }
    }
  };

  const handleIconClick = () => {
    if (inputValue.trim() === '') {
      setShowError(true);
    } else {
      setShowError(false);
      onEnter();
    }
  };

  const handleToggleInputMethod = () => {
    resetUserNotFound();
    setShowError(false);
    toggleInputMethod();
  };

  return (
    <>
      <div className={`custom-search-bar ${className}`}>
        <input
          id={trackableIds?.input}
          className={`plain-input ${trackableIds?.input ?? ''}`.trim()}
          aria-label={String(t(useEmail ? 'Email' : 'Phone'))}
          {...(trackableIds?.input
            ? getTrackableProps(trackableIds.input)
            : {})}
          type={useEmail ? 'email' : 'number'}
          inputMode={useEmail ? 'email' : 'tel'}
          placeholder={useEmail ? t('Email') || '' : t('Phone') || ''}
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
        />
        <div
          id={trackableIds?.search}
          className={`search-icon-container ${
            !inputValue.trim() ? 'disabled-icon' : ''
          } ${trackableIds?.search ?? ''}`.trim()}
          aria-label={String(t('Search'))}
          {...(trackableIds?.search
            ? getTrackableProps(trackableIds.search)
            : {})}
          onClick={handleIconClick}
        >
          <IonIcon icon={searchOutline} />
        </div>
      </div>

      {showError && (
        <div className="field-error-text">{t('Field cannot be empty')}</div>
      )}

      <div className="toggle-text">
        <IonButton
          fill="clear"
          onClick={handleToggleInputMethod}
          id={toggleTrackableId}
          className={`inputField-toggle-text ${toggleTrackableId ?? ''}`.trim()}
          {...(toggleTrackableId ? getTrackableProps(toggleTrackableId) : {})}
        >
          {useEmail ? t('Use phone number instead') : t('Use email instead')}
        </IonButton>
      </div>
    </>
  );
};

export default InputField;
