import React from 'react';
import {
  ContactTarget,
  EnumType,
  StudentInfo,
} from '../../../common/constants';
import FcInteractPopUp from '../fcInteractComponents/FcInteractPopUp';
import OpsGenericPopup from '../../common/OpsGenericPopup';
import CardListModal from './CardListModal';
import type { DisplayStudent } from './SchoolStudents.types';
import type { FieldConfig, MessageConfig } from './FormCard';
import type { ProfileSearchApi } from './useExistingStudentProfiles';
import StudentConfirmationDialog, {
  ConfirmationState,
} from './StudentConfirmationDialog';
import StudentDeleteDialog from './StudentDeleteDialog';
import SchoolStudentProfileForms from './SchoolStudentProfileForms';

type PopupState = {
  open: boolean;
  image: string;
  heading: string;
  text: string;
  autoCloseSeconds: number;
};

type SchoolStudentsDialogsProps = {
  api: ProfileSearchApi;
  addStudentFields: FieldConfig[];
  currentClass: { id: string; name: string } | null;
  deleteTargetStudent: StudentInfo | null;
  editStudentData: StudentInfo | null;
  editStudentFields: FieldConfig[];
  errorMessage?: MessageConfig;
  editErrorMessage?: MessageConfig;
  handleCloseAddStudentModal: () => void;
  handleAddStudentFieldChange: (name: string, value: string) => void;
  handleSelectExistingStudent: (studentId: string | null) => void;
  handleConfirmDelete: () => void;
  handleEditSubmit: (values: Record<string, string>) => void;
  handleMergeExistingStudent: (
    sourceStudentId: string,
    newPhones?: string[],
  ) => Promise<void>;
  handleMergeStudents: (student: any) => Promise<void>;
  handleLinkExistingStudent: (
    studentId: string,
    contact: string,
  ) => Promise<void>;
  handleSubmitAddStudentModal: (values: Record<string, string>) => void;
  isAddStudentModalOpen: boolean;
  isDeleting: boolean;
  isDeleteModalOpen: boolean;
  isEditStudentModalOpen: boolean;
  isMergeStudentModalOpen: boolean;
  isMergingStudent: boolean;
  isSubmitting: boolean;
  issTotal: boolean;
  mergeModalClassId: string;
  mergePrimaryStudent: DisplayStudent | null;
  openPopup: boolean;
  popup: PopupState;
  schoolId: string;
  setDeleteTargetStudent: (student: StudentInfo | null) => void;
  setEditStudentData: (student: StudentInfo | null) => void;
  setIsDeleteModalOpen: (open: boolean) => void;
  setIsEditStudentModalOpen: (open: boolean) => void;
  setIsMergeStudentModalOpen: (open: boolean) => void;
  setMergePrimaryStudent: (student: DisplayStudent | null) => void;
  setOpenPopup: (open: boolean) => void;
  setPopup: React.Dispatch<React.SetStateAction<PopupState>>;
  studentData?: StudentInfo;
  studentStatus?: EnumType<'fc_support_level'>;
  studentProfileClassId: string;
  studentProfileContact: string;
  selectedExistingStudentId: string | null;
};

export const SchoolStudentsDialogs = ({
  api,
  addStudentFields,
  currentClass,
  deleteTargetStudent,
  editStudentData,
  editStudentFields,
  errorMessage,
  editErrorMessage,
  handleAddStudentFieldChange,
  handleCloseAddStudentModal,
  handleConfirmDelete,
  handleEditSubmit,
  handleMergeExistingStudent,
  handleSelectExistingStudent,
  handleMergeStudents,
  handleLinkExistingStudent,
  handleSubmitAddStudentModal,
  isAddStudentModalOpen,
  isDeleting,
  isDeleteModalOpen,
  isEditStudentModalOpen,
  isMergeStudentModalOpen,
  isMergingStudent,
  isSubmitting,
  issTotal,
  mergeModalClassId,
  mergePrimaryStudent,
  openPopup,
  popup,
  schoolId,
  setDeleteTargetStudent,
  setEditStudentData,
  setIsDeleteModalOpen,
  setIsEditStudentModalOpen,
  setIsMergeStudentModalOpen,
  setMergePrimaryStudent,
  setOpenPopup,
  setPopup,
  studentData,
  studentStatus,
  studentProfileClassId,
  studentProfileContact,
  selectedExistingStudentId,
}: SchoolStudentsDialogsProps) => {
  const [confirmation, setConfirmation] =
    React.useState<ConfirmationState>(null);

  const confirmMerge = (sourceStudentId: string, newPhones: string[]) => {
    setConfirmation(null);
    void handleMergeExistingStudent(sourceStudentId, newPhones);
  };

  return (
    <>
      <OpsGenericPopup
        isOpen={popup.open}
        imageSrc={popup.image}
        heading={popup.heading}
        text={popup.text}
        autoCloseSeconds={5}
        onClose={() =>
          setPopup((prev) => ({
            ...prev,
            open: false,
          }))
        }
      />

      <SchoolStudentProfileForms
        api={api}
        addStudentFields={addStudentFields}
        currentClass={currentClass}
        editStudentData={editStudentData}
        editStudentFields={editStudentFields}
        errorMessage={errorMessage}
        editErrorMessage={editErrorMessage}
        handleCloseAddStudentModal={handleCloseAddStudentModal}
        handleAddStudentFieldChange={handleAddStudentFieldChange}
        handleEditSubmit={handleEditSubmit}
        handleLinkExistingStudent={handleLinkExistingStudent}
        handleSubmitAddStudentModal={handleSubmitAddStudentModal}
        handleMergeExistingStudent={handleMergeExistingStudent}
        handleSelectExistingStudent={handleSelectExistingStudent}
        isAddStudentModalOpen={isAddStudentModalOpen}
        isEditStudentModalOpen={isEditStudentModalOpen}
        isSubmitting={isSubmitting}
        issTotal={issTotal}
        selectedExistingStudentId={selectedExistingStudentId}
        studentProfileClassId={studentProfileClassId}
        studentProfileContact={studentProfileContact}
        setEditStudentData={setEditStudentData}
        setIsEditStudentModalOpen={setIsEditStudentModalOpen}
        onRequestConfirmation={setConfirmation}
      />

      <CardListModal
        open={isMergeStudentModalOpen}
        schoolId={schoolId}
        classId={mergeModalClassId}
        primaryStudentId={mergePrimaryStudent?.id}
        onClose={() => {
          setIsMergeStudentModalOpen(false);
          setMergePrimaryStudent(null);
        }}
        onSubmit={handleMergeStudents}
        isSubmitting={isMergingStudent}
      />

      <StudentConfirmationDialog
        confirmation={confirmation}
        isMergingStudent={isMergingStudent}
        onClose={() => setConfirmation(null)}
        onConfirmMerge={confirmMerge}
      />

      <StudentDeleteDialog
        open={isDeleteModalOpen}
        student={deleteTargetStudent}
        isDeleting={isDeleting}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteTargetStudent(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      {openPopup && studentData && (
        <FcInteractPopUp
          studentData={studentData}
          schoolId={schoolId}
          status={studentStatus}
          onClose={() => setOpenPopup(false)}
          initialUserType={ContactTarget.STUDENT}
        />
      )}
    </>
  );
};
