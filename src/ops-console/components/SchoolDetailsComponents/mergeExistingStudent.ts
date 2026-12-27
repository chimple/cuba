import type { Dispatch, SetStateAction } from 'react';
import type { StudentInfo } from '../../../common/constants';
import logger from '../../../utility/logger';
import type { MessageConfig } from './FormCard';

type MergeApi = {
  validateStudentMergeProfileLimit: (
    sourceStudentId: string,
    targetStudentId: string,
    newPhones: string[],
  ) => Promise<void>;
  mergeStudentRequest: (
    sourceStudentId: string,
    targetStudentId: string,
  ) => Promise<{ success: boolean; message: string }>;
  linkParentContactToStudent: (
    studentId: string,
    classId: string,
    phone: string,
  ) => Promise<void>;
  recordStudentMergeHistory: (params: {
    sourceStudentId: string;
    targetStudentId: string;
    schoolId: string;
    classId: string;
    mergeSource: string;
  }) => Promise<void>;
};

type Params = {
  api: MergeApi;
  editStudentData: StudentInfo | null;
  schoolId: string;
  debouncedSearchTerm: string;
  fetchStudents: (search: string, silent?: boolean) => Promise<void>;
  setEditErrorMessage: Dispatch<SetStateAction<MessageConfig | undefined>>;
  setIsEditStudentModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsMergingStudent: Dispatch<SetStateAction<boolean>>;
};

export const mergeExistingStudent = async (
  params: Params,
  sourceStudentId: string,
  newPhones: string[] = [],
): Promise<void> => {
  const {
    api,
    editStudentData,
    schoolId,
    debouncedSearchTerm,
    fetchStudents,
    setEditErrorMessage,
    setIsEditStudentModalOpen,
    setIsMergingStudent,
  } = params;
  if (!editStudentData) return;

  const targetStudentId = editStudentData.user?.id;
  const classId = editStudentData.classWithidname?.id;
  if (!targetStudentId || !classId || sourceStudentId === targetStudentId) {
    setEditErrorMessage({
      text: 'Unable to merge the selected student profile.',
      type: 'error',
    });
    return;
  }

  setIsMergingStudent(true);
  setEditErrorMessage(undefined);
  try {
    await api.validateStudentMergeProfileLimit(
      sourceStudentId,
      targetStudentId,
      newPhones,
    );
    const result = await api.mergeStudentRequest(
      sourceStudentId,
      targetStudentId,
    );
    if (!result.success) throw new Error(result.message);

    for (const phone of newPhones) {
      await api.linkParentContactToStudent(targetStudentId, classId, phone);
    }
    await api.recordStudentMergeHistory({
      sourceStudentId,
      targetStudentId,
      schoolId,
      classId,
      mergeSource: 'ops_console',
    });
    setIsEditStudentModalOpen(false);
    await fetchStudents(debouncedSearchTerm);
  } catch (error) {
    logger.error('Failed to merge existing student profile:', error);
    setEditErrorMessage({
      text:
        error instanceof Error
          ? error.message
          : 'Failed to merge student profile.',
      type: 'error',
    });
  } finally {
    setIsMergingStudent(false);
  }
};
