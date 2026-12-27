import React, { useEffect, useState } from 'react';
import { t } from 'i18next';
import type { StudentInfo } from '../../../common/constants';
import FormCard, { FieldConfig, MessageConfig } from './FormCard';
import ExistingStudentProfiles from './ExistingStudentProfiles';
import type { ProfileSearchApi } from './useExistingStudentProfiles';
import {
  formatIndianStudentPhone,
  getStudentContactEntries,
} from '../../utils/studentContactNumbers';
import type { ConfirmationState } from './StudentConfirmationDialog';

type Props = {
  api: ProfileSearchApi;
  addStudentFields: FieldConfig[];
  currentClass: { id: string; name: string } | null;
  editStudentData: StudentInfo | null;
  editStudentFields: FieldConfig[];
  errorMessage?: MessageConfig;
  editErrorMessage?: MessageConfig;
  handleCloseAddStudentModal: () => void;
  handleAddStudentFieldChange: (name: string, value: string) => void;
  handleEditSubmit: (values: Record<string, string>) => void;
  handleLinkExistingStudent: (
    studentId: string,
    contact: string,
  ) => Promise<void>;
  handleSubmitAddStudentModal: (values: Record<string, string>) => void;
  handleMergeExistingStudent: (
    sourceStudentId: string,
    newPhones?: string[],
  ) => Promise<void>;
  handleSelectExistingStudent: (studentId: string | null) => void;
  isAddStudentModalOpen: boolean;
  isEditStudentModalOpen: boolean;
  isSubmitting: boolean;
  issTotal: boolean;
  selectedExistingStudentId: string | null;
  studentProfileClassId: string;
  studentProfileContact: string;
  setEditStudentData: (student: StudentInfo | null) => void;
  setIsEditStudentModalOpen: (open: boolean) => void;
  onRequestConfirmation: (
    confirmation: Exclude<ConfirmationState, null>,
  ) => void;
};

const normalizePhoneKey = (raw: string) => {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.length === 10 ? digits : '';
};

const SchoolStudentProfileForms = ({
  api,
  addStudentFields,
  currentClass,
  editStudentData,
  editStudentFields,
  errorMessage,
  editErrorMessage,
  handleCloseAddStudentModal,
  handleAddStudentFieldChange,
  handleEditSubmit,
  handleLinkExistingStudent,
  handleSubmitAddStudentModal,
  handleMergeExistingStudent,
  handleSelectExistingStudent,
  isAddStudentModalOpen,
  isEditStudentModalOpen,
  isSubmitting,
  issTotal,
  selectedExistingStudentId,
  studentProfileClassId,
  studentProfileContact,
  setEditStudentData,
  setIsEditStudentModalOpen,
  onRequestConfirmation,
}: Props) => {
  const initialEditPhone = getStudentContactEntries(editStudentData)
    .map((contact) =>
      contact.type === 'phone'
        ? formatIndianStudentPhone(contact.value)
        : contact.value,
    )
    .join(' / ');
  const [editPhoneValue, setEditPhoneValue] = useState(initialEditPhone);
  const [editNewPhones, setEditNewPhones] = useState<string[]>([]);
  const [editProfilesFound, setEditProfilesFound] = useState(false);
  const [editSelectedProfileId, setEditSelectedProfileId] = useState<
    string | null
  >(null);
  const [editMergeDecision, setEditMergeDecision] = useState<
    'continue' | 'merge' | null
  >(null);

  useEffect(() => {
    if (!isEditStudentModalOpen) return;
    setEditPhoneValue(initialEditPhone);
    setEditNewPhones([]);
    setEditProfilesFound(false);
    setEditSelectedProfileId(null);
    setEditMergeDecision(null);
  }, [editStudentData?.user?.id, initialEditPhone, isEditStudentModalOpen]);

  const handleEditFieldChange = (name: string, value: string) => {
    if (name !== 'phone') return;
    setEditPhoneValue(value);
    setEditSelectedProfileId(null);
    setEditMergeDecision(null);
    const originalPhones = new Set(
      initialEditPhone.split('/').map(normalizePhoneKey).filter(Boolean),
    );
    const newPhones = value
      .split('/')
      .map((item) => item.trim())
      .filter((item) => {
        const digits = normalizePhoneKey(item);
        return Boolean(digits) && !originalPhones.has(digits);
      });
    setEditNewPhones(Array.from(new Set(newPhones)));
  };

  return (
    <>
      <FormCard
        open={isAddStudentModalOpen}
        id="add-student-formcard"
        className="add-student-formcard"
        data-trackable-id="add-student-formcard"
        title={
          !issTotal && currentClass
            ? `${t('Add New Student')} - ${currentClass.name}`
            : t('Add New Student')
        }
        submitLabel={
          selectedExistingStudentId
            ? t('Link to this class')
            : isSubmitting
              ? t('Adding...')
              : t('Create New Profile')
        }
        fields={addStudentFields}
        onClose={handleCloseAddStudentModal}
        onSubmit={(values) => {
          if (selectedExistingStudentId) {
            void handleLinkExistingStudent(
              selectedExistingStudentId,
              studentProfileContact,
            );
            return;
          }
          handleSubmitAddStudentModal(values);
        }}
        onFieldChange={handleAddStudentFieldChange}
        selectedExistingStudentId={selectedExistingStudentId}
        message={errorMessage}
        disabled={isSubmitting}
      >
        <ExistingStudentProfiles
          api={api}
          classId={issTotal ? studentProfileClassId : currentClass?.id || ''}
          contact={studentProfileContact}
          disabled={isSubmitting}
          selectedStudentId={selectedExistingStudentId}
          onSelectStudent={handleSelectExistingStudent}
          open={isAddStudentModalOpen}
        />
      </FormCard>

      <FormCard
        open={isEditStudentModalOpen}
        id="edit-student-formcard"
        className="edit-student-formcard"
        data-trackable-id="edit-student-formcard"
        title={t('Edit Student Details')}
        submitLabel={t('Save Changes')}
        fields={editStudentFields}
        initialValues={{
          studentName: editStudentData?.user?.name ?? '',
          gender: editStudentData?.user?.gender ?? '',
          ageGroup: String(editStudentData?.user?.age ?? ''),
          studentID: editStudentData?.user?.student_id ?? '',
          classAndSection: String(editStudentData?.classWithidname?.id ?? ''),
          phone: initialEditPhone,
          studentConnectivity:
            editStudentData?.user?.student_connectivity ?? '',
        }}
        onClose={() => {
          setIsEditStudentModalOpen(false);
          setEditStudentData(null);
        }}
        onSubmit={handleEditSubmit}
        message={editErrorMessage}
        submitDisabled={editProfilesFound && editMergeDecision === null}
        onFieldChange={handleEditFieldChange}
        onRequestPhoneRemoval={(phone, onConfirm) =>
          onRequestConfirmation({ type: 'removePhone', phone, onConfirm })
        }
      >
        <ExistingStudentProfiles
          api={api}
          classId={String(editStudentData?.classWithidname?.id ?? '')}
          contact={editPhoneValue}
          contacts={editNewPhones}
          disabled={isSubmitting}
          selectedStudentId={editSelectedProfileId}
          onSelectStudent={(studentId) => {
            setEditSelectedProfileId(studentId);
            setEditMergeDecision(null);
          }}
          excludeStudentId={editStudentData?.user?.id}
          showMergeActions
          allowSelectInClass
          onProfilesFound={(found) => {
            setEditProfilesFound(found);
            if (!found) {
              setEditSelectedProfileId(null);
              setEditMergeDecision(null);
            }
          }}
          onContinueWithoutMerging={() => setEditMergeDecision('continue')}
          onSelectAndMerge={(studentId) =>
            onRequestConfirmation({
              type: 'merge',
              sourceStudentId: studentId,
              newPhones: editNewPhones,
            })
          }
          open={isEditStudentModalOpen}
        />
      </FormCard>
    </>
  );
};

export default SchoolStudentProfileForms;
