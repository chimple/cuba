import './ProfileDetails.css';
import { useProfileDetails } from '../../hooks/useProfileDetails';
import ProfileClassCodeField from './ProfileClassCodeField';

const ProfileDetails = () => {
  const {
    AGE_OPTIONS,
    AVATARS,
    GENDER,
    InputWithIcons,
    Loading,
    PAGES,
    SelectWithIcons,
    Util,
    age,
    avatar,
    classCode,
    classCodeError,
    classCodeLoading,
    classCodeResult,
    className,
    currentStudent,
    fullName,
    gender,
    handleClassCodeChange,
    handleSave,
    handleSkip,
    history,
    isCreatingProfile,
    isEdit,
    isNameValid,
    invalidClassCode,
    isSaveEnabled,
    labelRef,
    languageId,
    languages,
    logProfileClick,
    logger,
    parentHasStudent,
    profileRef,
    schoolName,
    setAge,
    setFullName,
    setGender,
    setLanguageId,
    shouldShowSkip,
    t,
  } = useProfileDetails();
  const isEnrolled = isEdit && !!(className || schoolName);

  return (
    <div
      ref={profileRef}
      id="profiledetails-container"
      className="profiledetails-container"
      data-trackable-id="profiledetails-container"
      onClick={(e) => {
        logProfileClick(e).catch((err) =>
          logger.error('Error in logProfileClick', err),
        );
      }}
    >
      {parentHasStudent && (
        <button
          className="profiledetails-back-button click_on_profile_details_back_button"
          data-trackable-id="click_on_profile_details_back_button"
          onClick={() => {
            const state = history.location.state as any;
            const tmpPath = state?.from ?? PAGES.HOME;
            if (tmpPath === PAGES.HOME) {
              if (currentStudent)
                Util.setCurrentStudent(currentStudent, undefined, false, true);
            }
            Util.setPathToBackButton(tmpPath, history);
          }}
          aria-label="Back"
          id="click_on_profile_details_back_button"
        >
          <img src="/assets/icons/BackButtonIcon.svg" alt="BackButtonIcon" />
        </button>
      )}
      <div className="profiledetails-avatar-form">
        <div className="profiledetails-avatar-section">
          <img
            src={'assets/avatars/' + (avatar ?? AVATARS[0]) + '.png'}
            className="profiledetails-avatar-image"
          />
        </div>

        <div className="profiledetails-form-fields">
          {/* Header Info: Class Name | School Name */}
          {isEdit && (className || schoolName) && (
            <div className="profiledetails-header-info">
              {className && (
                <div className="pd-info-item">
                  <img
                    src="/assets/icons/classIcon.svg"
                    alt="class"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                  <span>{className}</span>
                </div>
              )}
              {className && schoolName && <span className="pd-divider">|</span>}
              {schoolName && (
                <div className="pd-info-item">
                  <img
                    src="/assets/icons/scholarIcon.svg"
                    alt="school"
                    className="profiledetails-info-icon"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                  <span>{schoolName}</span>
                </div>
              )}
            </div>
          )}

          <div className="profiledetails-full-name">
            <InputWithIcons
              id="click_on_profile_details_full_name"
              label={t('Full Name')}
              placeholder={t('Name Surname')}
              value={fullName ?? ''}
              setValue={setFullName}
              icon="/assets/icons/BusinessCard.svg"
              statusIcon={
                fullName ? (
                  <img
                    src={
                      isNameValid
                        ? '/assets/icons/CheckTickIcon.svg'
                        : '/assets/icons/Vector.svg'
                    }
                    alt={isNameValid ? 'Valid name' : 'Invalid name'}
                  />
                ) : null
              }
            />
          </div>

          <div className="profiledetails-row-group">
            <div className="profiledetails-flex-item">
              <SelectWithIcons
                id="click_on_profile_details_age"
                label={t('Age')}
                value={age?.toString() ?? ''}
                setValue={(age) => setAge(parseInt(age))}
                icon="/assets/icons/age.svg"
                optionId={`click_on_profile_details_age_option_${age}`}
                options={[
                  {
                    value: AGE_OPTIONS.LESS_THAN_EQUAL_4,
                    label: `=${t('4 years')}`,
                  },
                  { value: AGE_OPTIONS.FIVE, label: t('5 years') },
                  { value: AGE_OPTIONS.SIX, label: t('6 years') },
                  { value: AGE_OPTIONS.SEVEN, label: t('7 years') },
                  { value: AGE_OPTIONS.EIGHT, label: t('8 years') },
                  { value: AGE_OPTIONS.NINE, label: t('9 years') },
                  {
                    value: AGE_OPTIONS.GREATER_THAN_EQUAL_10,
                    label: `=${t('10 years')}`,
                  },
                ]}
                // required={mode === FORM_MODES.ALL_REQUIRED}
              />
            </div>

            <div className="profiledetails-flex-item">
              <SelectWithIcons
                id="click_on_profile_details_language"
                label={t('Language')}
                value={languageId}
                setValue={setLanguageId}
                icon="/assets/icons/GlobeHemisphereWest.svg"
                optionId={
                  `click_on_profile_details_language_option_` +
                  (languageId || '')
                }
                options={languages.map((lang) => ({
                  value: lang.id,
                  label: lang.name,
                }))}
                // required={mode === FORM_MODES.ALL_REQUIRED}
              />
            </div>
          </div>

          {!isEnrolled && (
            <div className="profiledetails-row-group profiledetails-enrollment-row">
              <div className="profiledetails-flex-item profiledetails-gender-select">
                <SelectWithIcons
                  id="click_on_profile_details_gender"
                  label={t('Gender')}
                  value={gender ?? ''}
                  setValue={(value) => setGender(value as typeof gender)}
                  icon="/assets/icons/Baby.svg"
                  optionId="click_on_profile_details_gender_option"
                  options={[
                    { value: GENDER.GIRL, label: t('GIRL') },
                    { value: GENDER.BOY, label: t('BOY') },
                    { value: GENDER.OTHER, label: t('UNSPECIFIED') },
                  ]}
                />
              </div>

              <ProfileClassCodeField
                classCode={classCode}
                classCodeError={classCodeError}
                classCodeLoading={classCodeLoading}
                classCodeResult={classCodeResult}
                handleClassCodeChange={handleClassCodeChange}
                invalidClassCode={invalidClassCode}
              />
            </div>
          )}

          {isEnrolled && (
            <fieldset className="profiledetails-form-group profiledetails-gender-fieldset">
              <legend className="profiledetails-gender-label">
                <div
                  className="profiledetails-gender-label-text"
                  ref={labelRef}
                >
                  {t('Gender')}
                </div>
              </legend>
              <div className="profiledetails-gender-buttons">
                {[
                  { label: t('GIRL'), value: GENDER.GIRL, name: 'GIRL' },
                  { label: t('BOY'), value: GENDER.BOY, name: 'BOY' },
                  {
                    label: t('UNSPECIFIED'),
                    value: GENDER.OTHER,
                    name: 'UNSPECIFIED',
                  },
                ].map(({ label, value, name }) => {
                  const isSelected = gender === value;
                  const iconName = isSelected
                    ? `${name.toLowerCase()}Selected`
                    : name.toLowerCase();
                  const genderButtonId = `click_on_profile_details_gender_${label.toLowerCase()}`;

                  return (
                    <button
                      key={label}
                      id={genderButtonId}
                      type="button"
                      className={`profiledetails-gender-btn ${genderButtonId} ${
                        isSelected ? 'selected' : ''
                      }`}
                      data-trackable-id={genderButtonId}
                      onClick={() => setGender(value)}
                    >
                      <img
                        src={`/assets/icons/${iconName}.svg`}
                        alt={`${label} icon`}
                      />
                      {t(label)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="profiledetails-button-group">
            {shouldShowSkip && (
              <button
                id="click_on_profile_details_skip"
                className="profiledetails-skip-button click_on_profile_details_skip"
                data-trackable-id="click_on_profile_details_skip"
                onClick={handleSkip}
              >
                {t('SKIP FOR NOW')}
              </button>
            )}
            <button
              id="click_on_profile_details_save"
              className="profiledetails-save-button click_on_profile_details_save"
              data-trackable-id="click_on_profile_details_save"
              disabled={!isSaveEnabled || isCreatingProfile}
              onClick={handleSave}
            >
              {t('SAVE')}
            </button>
          </div>
        </div>
      </div>
      <Loading isLoading={isCreatingProfile} />
    </div>
  );
};

export default ProfileDetails;
