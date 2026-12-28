import { useEffect, useId } from 'react';
import { t } from 'i18next';
import { useExistingStudentProfiles } from './useExistingStudentProfiles';
import type { ProfileSearchApi } from './useExistingStudentProfiles';
import './ExistingStudentProfiles.css';

type ExistingStudentProfilesProps = {
  api: ProfileSearchApi;
  classId: string;
  contact: string;
  disabled: boolean;
  selectedStudentId: string | null;
  onSelectStudent: (studentId: string | null) => void;
  open: boolean;
  contacts?: string[];
  excludeStudentId?: string;
  showMergeActions?: boolean;
  onProfilesFound?: (found: boolean) => void;
  onSelectAndMerge?: (studentId: string) => void;
  onContinueWithoutMerging?: () => void;
  allowSelectInClass?: boolean;
};

const ExistingStudentProfiles = ({
  api,
  classId,
  contact,
  disabled,
  selectedStudentId,
  onSelectStudent,
  open,
  contacts,
  excludeStudentId,
  showMergeActions = false,
  onProfilesFound,
  onSelectAndMerge,
  onContinueWithoutMerging,
  allowSelectInClass = false,
}: ExistingStudentProfilesProps) => {
  const idPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { profiles, profileCount, isSearching, searchError, searchContact } =
    useExistingStudentProfiles({ api, classId, contact, contacts, open });

  const eligibleProfiles = profiles.filter(
    (profile) => profile.id !== excludeStudentId,
  );

  useEffect(() => {
    onProfilesFound?.(eligibleProfiles.length > 0);
  }, [eligibleProfiles.length, onProfilesFound]);

  if (!open || !classId || !contact.trim() || !searchContact) return null;

  if (
    showMergeActions &&
    !isSearching &&
    !searchError &&
    eligibleProfiles.length === 0
  ) {
    return null;
  }

  return (
    <section
      id={`ops-student-profile-lookup-${idPrefix}`}
      className="ops-student-profile-lookup"
      aria-live="polite"
    >
      {isSearching && (
        <p role="status">{t('Searching existing profiles...')}</p>
      )}
      {searchError && (
        <p
          id={`ops-student-profile-lookup__error-${idPrefix}`}
          className="ops-student-profile-lookup__error"
          role="alert"
        >
          {t('Unable to search for existing student profiles.')}
        </p>
      )}
      {!isSearching && !searchError && profiles.length === 0 && (
        <p>
          {profileCount >= 3
            ? t(
                'This phone number already has the maximum limit of 3 student profiles.',
              )
            : t('No matching student profiles found. Create a new profile.')}
        </p>
      )}
      {eligibleProfiles.length > 0 && (
        <ul
          id={`ops-student-profile-lookup__list-${idPrefix}`}
          className="ops-student-profile-lookup__list"
        >
          {eligibleProfiles.map((profile) => (
            <li
              id={`ops-student-profile-lookup__item-${idPrefix}-${profile.id}`}
              className="ops-student-profile-lookup__item"
              key={profile.id}
            >
              {profile.isInSelectedClass && !allowSelectInClass ? (
                <div
                  id={`ops-student-profile-lookup__selection-${idPrefix}-${profile.id}`}
                  className="ops-student-profile-lookup__selection"
                >
                  <span
                    id={`ops-student-profile-lookup__name-${idPrefix}-${profile.id}`}
                    className="ops-student-profile-lookup__name"
                  >
                    {profile.name || t('Unnamed student')}
                    {profile.studentCode ? ` (${profile.studentCode})` : ''}
                  </span>
                </div>
              ) : (
                <label
                  id={`ops-student-profile-lookup__selection-${idPrefix}-${profile.id}`}
                  className="ops-student-profile-lookup__selection"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudentId === profile.id}
                    disabled={disabled}
                    onChange={(event) =>
                      onSelectStudent(event.target.checked ? profile.id : null)
                    }
                  />
                  <span
                    id={`ops-student-profile-lookup__name-${idPrefix}-${profile.id}`}
                    className="ops-student-profile-lookup__name"
                  >
                    {profile.name || t('Unnamed student')}
                    {profile.studentCode ? ` (${profile.studentCode})` : ''}
                  </span>
                </label>
              )}
              {profile.isInSelectedClass && (
                <span
                  id={`ops-student-profile-lookup__already-linked-${idPrefix}-${profile.id}`}
                  className="ops-student-profile-lookup__already-linked"
                >
                  {t('Already in this class')}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {showMergeActions && eligibleProfiles.length > 0 && (
        <div className="ops-student-profile-lookup__actions">
          <button
            type="button"
            id="ops-student-profile-continue-without-merging"
            className="formcard-btn formcard-btn-text ops-student-profile-continue-without-merging"
            data-trackable-id="ops-student-profile-continue-without-merging"
            onClick={onContinueWithoutMerging}
          >
            {t('Continue Without Merging')}
          </button>
          <button
            type="button"
            id="ops-student-profile-select-and-merge"
            className="formcard-btn formcard-btn-primary ops-student-profile-select-and-merge"
            data-trackable-id="ops-student-profile-select-and-merge"
            disabled={!selectedStudentId}
            onClick={() => {
              if (selectedStudentId) onSelectAndMerge?.(selectedStudentId);
            }}
          >
            {t('Select Existing Profile and Merge')}
          </button>
        </div>
      )}
    </section>
  );
};

export default ExistingStudentProfiles;
