import type { Dispatch, SetStateAction } from 'react';
import { t } from 'i18next';
import type { DisplayStudent } from './SchoolStudents.types';
import verifiedIcon from '../../assets/icons/verifiedicon.svg';
import ErrorIcon from '../../assets/icons/erroricon.svg';
import logger from '../../../utility/logger';

type StudentRecord = {
  user?: { id?: string; fullName?: string; name?: string };
};
type MergeApi = {
  mergeStudentRequest: (
    sourceStudentId: string,
    targetStudentId: string,
  ) => Promise<{ success: boolean; message: string }>;
};
type PopupState = {
  open: boolean;
  image: string;
  heading: string;
  text: string;
  autoCloseSeconds: number;
};

type Params = {
  api: MergeApi;
  mergePrimaryStudent: DisplayStudent | null;
  setIsMergingStudent: Dispatch<SetStateAction<boolean>>;
  setPopup: Dispatch<SetStateAction<PopupState>>;
  invalidateStudentListCache: () => void;
  fetchStudents: (search: string, silent?: boolean) => Promise<void>;
  debouncedSearchTerm: string;
  setIsMergeStudentModalOpen: (open: boolean) => void;
  setMergePrimaryStudent: (student: DisplayStudent | null) => void;
};

export const mergeStudentRecords = async (
  params: Params,
  student: StudentRecord,
): Promise<void> => {
  const {
    api,
    mergePrimaryStudent,
    setIsMergingStudent,
    setPopup,
    invalidateStudentListCache,
    fetchStudents,
    debouncedSearchTerm,
    setIsMergeStudentModalOpen,
    setMergePrimaryStudent,
  } = params;
  try {
    if (!mergePrimaryStudent) return;
    const oldId = student.user?.id;
    const newId = mergePrimaryStudent.id;
    const fromName = student.user?.fullName || student.user?.name;
    const toName = mergePrimaryStudent.name;
    if (!oldId || !newId) {
      logger.error('Invalid student IDs');
      return;
    }
    if (oldId === newId) {
      logger.error('Cannot merge same student');
      return;
    }

    setIsMergingStudent(true);
    const mergeResult = await api.mergeStudentRequest(oldId, newId);
    if (mergeResult.success) {
      setPopup({
        open: true,
        image: verifiedIcon,
        heading: 'Successfully Merged',
        text: t("{{fromName}}\nhas been merged into {{toName}}'s profile", {
          fromName: fromName ?? '',
          toName: toName ?? '',
        }),
        autoCloseSeconds: 5,
      });
      invalidateStudentListCache();
      await fetchStudents(debouncedSearchTerm);
    } else {
      setPopup({
        open: true,
        image: ErrorIcon,
        heading: 'Something went wrong',
        text: mergeResult.message || t('Failed to merge student profile.'),
        autoCloseSeconds: 5,
      });
    }
    setIsMergeStudentModalOpen(false);
    setMergePrimaryStudent(null);
  } catch (error) {
    logger.error('Merge failed:', error);
    setPopup({
      open: true,
      image: ErrorIcon,
      heading: 'Something went wrong',
      text:
        error instanceof Error
          ? error.message
          : t('Unexpected error while merging.'),
      autoCloseSeconds: 5,
    });
    setIsMergeStudentModalOpen(false);
    setMergePrimaryStudent(null);
  } finally {
    setIsMergingStudent(false);
  }
};
