export const SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG =
  'school_enrollment_homework_notifications_config';
export const SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE =
  'school_enrollment_homework_local';
export const SCHOOL_ENROLLMENT_HOMEWORK_CAMPAIGN_ID =
  'school_enrollment_homework';
export const SCHOOL_ENROLLMENT_HOMEWORK_PROGRESS_KEY_PREFIX =
  'school_enrollment_homework_progress_';
export const SCHOOL_ENROLLMENT_NOTIFICATION_CREATION_EVENT_LOG_KEY =
  'school_enrollment_notification_creation_event_log_v2';
export const SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_CLICK_KEY_PREFIX =
  'school_enrollment_notification_pending_click_';
export const SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT =
  'school-enrollment-notification-pending-interaction';
export const SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS = 60_000;
export const SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS = {
  LANDED: 'landed',
  NOT_LANDED: 'not_landed',
} as const;
export const SCHOOL_ENROLLMENT_HOMEWORK_TEMPLATE_COUNT = 3;
export const SCHOOL_ENROLLMENT_HOMEWORK_SCHEDULE_LOOKAHEAD_DAYS = 30;
export const SCHOOL_ENROLLMENT_HOMEWORK_MAX_CAMPAIGN_DAYS =
  SCHOOL_ENROLLMENT_HOMEWORK_SCHEDULE_LOOKAHEAD_DAYS;

export type SchoolEnrollmentHomeworkLanguage = string;

export type SchoolEnrollmentHomeworkCopy = {
  title_with_child_name: string;
  title_without_child_name: string;
  body: string;
};

export type SchoolEnrollmentHomeworkTemplate = SchoolEnrollmentHomeworkCopy & {
  id: string;
  translations?: Record<string, SchoolEnrollmentHomeworkCopy>;
};

export type SchoolEnrollmentHomeworkNotificationsConfig = {
  global_enable: boolean;
  /** If omitted in GrowthBook, choose and save a random local time per day. */
  trigger_time?: string;
  /** Days between reminders; the default is one day. */
  frequency_days: number;
  /** Total campaign days, unless an explicit date range is provided. */
  duration_days: number;
  /** Inclusive date bounds; when both are set, they define the campaign days. */
  start_date?: string;
  end_date?: string;
  channel: { id: string; name: string; description: string };
  templates: SchoolEnrollmentHomeworkTemplate[];
};

export type SchoolEnrollmentHomeworkNotificationsConfigInput = {
  global_enable?: boolean;
  voiceoverEnabled?: boolean;
  /** Null schedule values mean that field is unused for the selected schedule. */
  trigger_time?: string | null;
  frequency_days?: number | null;
  duration_days?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  channel?: SchoolEnrollmentHomeworkNotificationsConfig['channel'];
  templates?: SchoolEnrollmentHomeworkTemplate[];
};

export type SchoolEnrollmentNotificationInteraction = {
  click_id: string;
  notification_id: string;
  parent_user_id: string;
  target_student_id: string;
  template_id: string;
  campaign_id: string;
  language: string;
  scheduled_at: string;
  clicked_at: string;
};

/**
 * Use these defaults only when GrowthBook has no feature with this key. A
 * defined feature must provide valid settings instead of inheriting this copy.
 */
export const SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT: SchoolEnrollmentHomeworkNotificationsConfig =
  {
    global_enable: true,
    trigger_time: '09:00',
    frequency_days: 1,
    duration_days: 3,
    channel: {
      id: 'school_enrollment_homework',
      name: 'School enrollment reminders',
      description: 'Reminders to connect a child to a school',
    },
    templates: [
      {
        id: 'school_enrollment_1',
        title_with_child_name: '{child_name} hasn’t joined the school yet! 🏫',
        title_without_child_name: 'Your child hasn’t joined the school yet! 🏫',
        body: 'Enroll to access homework from your child’s school.',
        translations: {
          hi: {
            title_with_child_name:
              '{child_name} ने अभी तक स्कूल जॉइन नहीं किया है! 🏫',
            title_without_child_name:
              'आपके बच्चे ने अभी तक स्कूल जॉइन नहीं किया है! 🏫',
            body: 'स्कूल से मिलने वाला होमवर्क देखने के लिए अपने बच्चे को स्कूल से जोड़ें।',
          },
          kn: {
            title_with_child_name: '{child_name} ಇನ್ನೂ ಶಾಲೆಗೆ ಸೇರಿಲ್ಲ! 🏫',
            title_without_child_name: 'ನಿಮ್ಮ ಮಗು ಇನ್ನೂ ಶಾಲೆಗೆ ಸೇರಿಲ್ಲ! 🏫',
            body: 'ಶಾಲೆಯಿಂದ ನೀಡುವ ಹೋಮ್‌ವರ್ಕ್ ನೋಡಲು ನಿಮ್ಮ ಮಗುವನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಿ.',
          },
        },
      },
      {
        id: 'school_enrollment_2',
        title_with_child_name: 'Enroll {child_name} in the school! 📚',
        title_without_child_name: 'Enroll your child in the school! 📚',
        body: 'Help them start with HW assigned by their teacher.',
        translations: {
          hi: {
            title_with_child_name: '{child_name} को स्कूल से जोड़ें! 📚',
            title_without_child_name: 'अपने बच्चे को स्कूल से जोड़ें! 📚',
            body: 'टीचर का दिया हुआ होमवर्क शुरू करने में अपने बच्चे की मदद करें।',
          },
          kn: {
            title_with_child_name: '{child_name} ಅವರನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಿ! 📚',
            title_without_child_name: 'ನಿಮ್ಮ ಮಗುವನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಿ! 📚',
            body: 'ಶಿಕ್ಷಕರು ಕೊಟ್ಟ ಹೋಮ್‌ವರ್ಕ್ ಆರಂಭಿಸಲು ನಿಮ್ಮ ಮಗುವಿಗೆ ಸಹಾಯ ಮಾಡಿ.',
          },
        },
      },
      {
        id: 'school_enrollment_3',
        title_with_child_name: 'Ready to enroll {child_name}? 🎒',
        title_without_child_name: 'Ready to enroll your child? 🎒',
        body: 'Join a school so they can complete their homework.',
        translations: {
          hi: {
            title_with_child_name:
              '{child_name} को स्कूल से जोड़ने के लिए तैयार हैं? 🎒',
            title_without_child_name:
              'अपने बच्चे को स्कूल से जोड़ने के लिए तैयार हैं? 🎒',
            body: 'अपने बच्चे को स्कूल से जोड़ें ताकि वह अपना होमवर्क पूरा कर सके।',
          },
          kn: {
            title_with_child_name:
              '{child_name} ಅವರನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ? 🎒',
            title_without_child_name:
              'ನಿಮ್ಮ ಮಗುವನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ? 🎒',
            body: 'ನಿಮ್ಮ ಮಗುವನ್ನು ಶಾಲೆಗೆ ಸೇರಿಸಿ. ಆಗ ನಿಮ್ಮ ಮಗು ತನ್ನ ಹೋಮ್‌ವರ್ಕ್ ಪೂರ್ಣಗೊಳಿಸಬಹುದು.',
          },
        },
      },
    ],
  };
