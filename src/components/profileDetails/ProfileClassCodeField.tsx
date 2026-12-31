import InputWithIcons from '../common/InputWithIcons';
import { JoinClassInviteLookupResult } from '../../services/api/ServiceApi';
import { t } from 'i18next';

type ProfileClassCodeFieldProps = {
  classCode: string;
  classCodeError: string;
  classCodeLoading: boolean;
  classCodeResult?: JoinClassInviteLookupResult;
  handleClassCodeChange: (value: string) => void;
  invalidClassCode: string;
};

const ProfileClassCodeField = ({
  classCode,
  classCodeError,
  classCodeLoading,
  classCodeResult,
  handleClassCodeChange,
  invalidClassCode,
}: ProfileClassCodeFieldProps) => (
  <div className="profiledetails-class-code profiledetails-flex-item">
    <InputWithIcons
      id="click_on_profile_details_class_code"
      label={t('Class Code')}
      placeholder={classCodeError ? '' : t('Enter code')}
      value={classCode}
      setValue={handleClassCodeChange}
      icon="/assets/icons/OpenBook.svg"
      inputMode="numeric"
      maxLength={6}
      statusIcon={
        classCodeLoading ? null : classCodeResult ? (
          <img src="/assets/icons/CheckTickIcon.svg" alt="Valid class code" />
        ) : classCodeError ? (
          <img
            className="profiledetails-error-icon"
            src="/assets/icons/ErrorInput.svg"
            alt="Invalid class code"
          />
        ) : null
      }
    />
    <div
      className={`profiledetails-class-code-message ${
        classCodeError ? 'error' : ''
      }`}
    >
      {(classCodeError ? `${invalidClassCode} ${classCodeError}` : null) ||
        (classCodeResult
          ? `${classCodeResult.inviteData['school_name']}, ${classCodeResult.inviteData['class_name']}`
          : t('Join the school with a 6 digit code'))}
    </div>
  </div>
);

export default ProfileClassCodeField;
