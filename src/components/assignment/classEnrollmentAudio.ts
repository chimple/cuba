import { normalizeAudioLanguageCode } from '../../utility/audioUtilHelpers';

const CLASS_ENROLLMENT_AUDIO_FILES = {
  en: 'join_school_en_v3.mp3',
  hi: 'join_school_hi_v2.mp3',
  kn: 'join_school_kn_final_v1.mp3',
  mr: 'join_school_mr_v3.mp3',
  pt: 'join_school_pt_african_v2.mp3',
} as const;

export const getClassEnrollmentAudioUrl = (languageCode?: string): string => {
  const language = normalizeAudioLanguageCode(languageCode);
  return `/assets/audios/classEnrollment/${CLASS_ENROLLMENT_AUDIO_FILES[language as keyof typeof CLASS_ENROLLMENT_AUDIO_FILES]}`;
};
