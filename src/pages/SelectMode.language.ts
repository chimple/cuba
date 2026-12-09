import { LANG, LANGUAGE, TableTypes } from '../common/constants';
import i18n from '../i18n';
import type { ServiceApi } from '../services/api/ServiceApi';
import { schoolUtil } from '../utility/schoolUtil';
import { Util } from '../utility/util';
import { applyStudentSchoolLanguage } from '../utility/studentSchoolLanguage';
import logger from '../utility/logger';

type AutoUserModeLanguageApi = Pick<
  ServiceApi,
  'getLanguageWithId' | 'getSchoolById'
>;

const SUPPORTED_LANGUAGE_CODES = new Set<string>(Object.values(LANG));

const getLanguageCodeForId = async (
  apiHandler: AutoUserModeLanguageApi,
  languageId: string,
): Promise<string | undefined> => {
  if (SUPPORTED_LANGUAGE_CODES.has(languageId)) {
    return languageId;
  }

  try {
    const language = await apiHandler.getLanguageWithId(languageId);
    return language?.code ?? undefined;
  } catch (error) {
    logger.error('Failed to resolve auto user mode language:', error);
    return undefined;
  }
};

const resolveAutoUserModeLanguageCode = async (
  apiHandler: AutoUserModeLanguageApi,
  currentSchool?: TableTypes<'school'>,
): Promise<string> => {
  const candidateSchool =
    currentSchool ?? schoolUtil.getCurrentSchool() ?? Util.getCurrentSchool();

  if (candidateSchool?.language) {
    const schoolLanguageCode = await getLanguageCodeForId(
      apiHandler,
      candidateSchool.language,
    );

    if (schoolLanguageCode) {
      return schoolLanguageCode;
    }
  }

  if (candidateSchool?.id) {
    try {
      const freshSchool = await apiHandler.getSchoolById(candidateSchool.id);
      if (freshSchool?.language) {
        const freshSchoolLanguageCode = await getLanguageCodeForId(
          apiHandler,
          freshSchool.language,
        );

        if (freshSchoolLanguageCode) {
          return freshSchoolLanguageCode;
        }
      }
    } catch (error) {
      logger.error('Failed to refresh auto user school language:', error);
    }
  }

  const studentLanguageId = Util.getCurrentStudent()?.language_id;
  if (studentLanguageId) {
    const studentLanguageCode = await getLanguageCodeForId(
      apiHandler,
      studentLanguageId,
    );

    if (studentLanguageCode) {
      return studentLanguageCode;
    }
  }

  // If the school has no configured language, preserve the current app preference.
  return localStorage.getItem(LANGUAGE) || i18n.language || LANG.ENGLISH;
};

export const applyAutoUserModeLanguage = async (
  apiHandler: AutoUserModeLanguageApi,
  school?: TableTypes<'school'>,
): Promise<void> => {
  const candidateSchool =
    school ?? schoolUtil.getCurrentSchool() ?? Util.getCurrentSchool();
  const student = Util.getCurrentStudent();

  if (student) {
    let languageSchool = candidateSchool;
    if (!languageSchool?.language && languageSchool?.id) {
      try {
        languageSchool =
          (await apiHandler.getSchoolById(languageSchool.id)) ?? languageSchool;
      } catch (error) {
        logger.error('Failed to refresh auto user school language:', error);
      }
    }

    await applyStudentSchoolLanguage(
      apiHandler,
      student,
      languageSchool,
      Util.setCurrentStudent,
    );
    return;
  }

  const languageCode = await resolveAutoUserModeLanguageCode(
    apiHandler,
    candidateSchool,
  );
  localStorage.setItem(LANGUAGE, languageCode);
  await i18n.changeLanguage(languageCode);
};
