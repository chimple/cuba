import { useFeatureValue } from '@growthbook/growthbook-react';
import { POST_LESSON_CLASS_ENROLLMENT_PROMPT } from '../../common/constants/rewardsPathway';
import type { ClassEnrollmentPromptConfig } from '../../redux/slices/classEnrollmentPrompt/classEnrollmentPromptSlice';
import {
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
  type SchoolEnrollmentHomeworkNotificationsConfigInput,
} from '../../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';

export const useClassEnrollmentVoiceoverEnabled = (
  prompt?: boolean,
): boolean => {
  const postLessonConfig = useFeatureValue<ClassEnrollmentPromptConfig | null>(
    POST_LESSON_CLASS_ENROLLMENT_PROMPT,
    null,
  );
  const homeworkNotificationConfig =
    useFeatureValue<SchoolEnrollmentHomeworkNotificationsConfigInput | null>(
      SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
      null,
    );
  return prompt
    ? postLessonConfig?.voiceoverEnabled === true
    : homeworkNotificationConfig?.voiceoverEnabled === true;
};
