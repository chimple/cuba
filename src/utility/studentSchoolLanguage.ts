import {
  LANG,
  LANGUAGE,
  STUDENT_SCHOOL_LANGUAGE_OVERRIDE,
  TableTypes,
} from '../common/constants';
import type { ServiceApi } from '../services/api/ServiceApi';
import i18n from '../i18n';
import logger from './logger';

type StoredStudentLanguagePreference = {
  studentLanguageId: string | null;
  appLanguage: string;
  schoolLanguageId: string;
};
type StudentLanguageApi = Pick<
  ServiceApi,
  'getLanguageWithId' | 'getSchoolById'
>;
type SetCurrentStudent = (
  student: TableTypes<'user'> | null,
  languageCode?: string,
  langFlag?: boolean,
  isStudent?: boolean,
) => Promise<void>;

const LANGUAGE_CODES = new Set<string>(Object.values(LANG));

const readStoredPreference = (
  key: string,
): StoredStudentLanguagePreference | undefined => {
  const stored = localStorage.getItem(key);
  if (!stored) return undefined;

  try {
    const parsed = JSON.parse(
      stored,
    ) as Partial<StoredStudentLanguagePreference>;
    if (
      (typeof parsed.studentLanguageId === 'string' ||
        parsed.studentLanguageId === null) &&
      typeof parsed.appLanguage === 'string' &&
      typeof parsed.schoolLanguageId === 'string'
    ) {
      return parsed as StoredStudentLanguagePreference;
    }
  } catch (error) {
    logger.warn('Unable to read saved student language preference', error);
  }

  return undefined;
};

export const getStoredStudentSchoolLanguagePreference = (
  student: TableTypes<'user'>,
): StoredStudentLanguagePreference | undefined =>
  readStoredPreference(`${STUDENT_SCHOOL_LANGUAGE_OVERRIDE}${student.id}`);

export const getStudentLanguagePreference = (
  student: TableTypes<'user'>,
): string | null => {
  const storedPreference = getStoredStudentSchoolLanguagePreference(student);
  return storedPreference &&
    student.language_id === storedPreference.schoolLanguageId
    ? storedPreference.studentLanguageId
    : (student.language_id ?? null);
};

export const resolveStudentSchoolLanguageCode = async (
  api: StudentLanguageApi,
  languageId: string,
): Promise<string | undefined> => {
  if (LANGUAGE_CODES.has(languageId)) return languageId;

  try {
    const language = await api.getLanguageWithId(languageId);
    return language?.code ?? undefined;
  } catch (error) {
    logger.error('Unable to resolve student school language', error);
    return undefined;
  }
};

export const applyStudentSchoolLanguage = async (
  api: StudentLanguageApi,
  student: TableTypes<'user'>,
  school: TableTypes<'school'> | undefined,
  setCurrentStudent: SetCurrentStudent,
): Promise<void> => {
  try {
    const preferenceKey = `${STUDENT_SCHOOL_LANGUAGE_OVERRIDE}${student.id}`;
    const storedPreference = readStoredPreference(preferenceKey);
    const stillUsingSchoolLanguage =
      !!storedPreference &&
      student.language_id === storedPreference.schoolLanguageId;
    const studentLanguageId = stillUsingSchoolLanguage
      ? storedPreference.studentLanguageId
      : (student.language_id ?? null);
    const appLanguage = stillUsingSchoolLanguage
      ? storedPreference.appLanguage
      : (localStorage.getItem(LANGUAGE) ?? i18n.language ?? LANG.ENGLISH);
    let schoolLanguageId = school?.language?.trim() || undefined;
    // Profile switching can retain a school row from before its language was synced.
    if (!schoolLanguageId && school?.id) {
      try {
        const refreshedSchool = await api.getSchoolById(school.id);
        schoolLanguageId = refreshedSchool?.language?.trim() || undefined;
      } catch (error) {
        logger.warn('Unable to refresh student school language', error);
      }
    }

    let activeLanguageId = studentLanguageId;
    let activeLanguageCode: string | undefined;
    let shouldApplyAppLanguage = false;

    if (schoolLanguageId) {
      // Store the original preference locally so the school override never changes the student row.
      const preference: StoredStudentLanguagePreference = {
        studentLanguageId,
        appLanguage,
        schoolLanguageId,
      };
      localStorage.setItem(preferenceKey, JSON.stringify(preference));
      activeLanguageId = schoolLanguageId;
      activeLanguageCode = await resolveStudentSchoolLanguageCode(
        api,
        schoolLanguageId,
      );
      shouldApplyAppLanguage = !!activeLanguageCode;
    } else if (storedPreference) {
      localStorage.removeItem(preferenceKey);
      activeLanguageCode = stillUsingSchoolLanguage
        ? storedPreference.appLanguage
        : studentLanguageId
          ? await resolveStudentSchoolLanguageCode(api, studentLanguageId)
          : storedPreference.appLanguage;
      shouldApplyAppLanguage = !!activeLanguageCode;
    } else if (school && studentLanguageId) {
      activeLanguageCode = await resolveStudentSchoolLanguageCode(
        api,
        studentLanguageId,
      );
      shouldApplyAppLanguage = !!activeLanguageCode;
    }

    const activeStudent =
      student.language_id === activeLanguageId
        ? student
        : { ...student, language_id: activeLanguageId };
    const currentAppLanguage =
      localStorage.getItem(LANGUAGE) ?? i18n.language ?? LANG.ENGLISH;

    await setCurrentStudent(activeStudent, currentAppLanguage, false, false);

    if (shouldApplyAppLanguage && activeLanguageCode) {
      localStorage.setItem(LANGUAGE, activeLanguageCode);
      await i18n.changeLanguage(activeLanguageCode);
    }
  } catch (error) {
    logger.error('Unable to apply student school language', error);
  }
};
