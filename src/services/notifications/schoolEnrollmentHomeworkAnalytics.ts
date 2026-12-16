import {
  SCHOOL_ENROLLMENT_NOTIFICATION_CREATION_EVENT_LOG_KEY,
  SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_CLICK_KEY_PREFIX,
} from './schoolEnrollmentHomeworkNotificationsConfig';
import type { SchoolEnrollmentNotificationInteraction } from './schoolEnrollmentHomeworkNotificationsConfig';

export type PendingInteraction = {
  storageKey: string;
  interaction: SchoolEnrollmentNotificationInteraction;
};

const MAX_LOGGED_CREATION_EVENT_KEYS = 500;

const readLoggedCreationKeys = (): string[] => {
  try {
    const raw = localStorage.getItem(
      SCHOOL_ENROLLMENT_NOTIFICATION_CREATION_EVENT_LOG_KEY,
    );
    if (!raw) return [];
    const keys = JSON.parse(raw) as string[];
    return Array.isArray(keys) && keys.every((key) => typeof key === 'string')
      ? keys
      : [];
  } catch {
    return [];
  }
};

export const getSchoolEnrollmentCreationEventKey = (
  notificationId: string,
  scheduledAt: string,
): string | undefined => {
  if (!notificationId || !scheduledAt) return undefined;
  const eventKey = `${notificationId}:${scheduledAt}`;
  return readLoggedCreationKeys().includes(eventKey) ? undefined : eventKey;
};

export const markSchoolEnrollmentCreationEventLogged = (
  eventKey: string,
): void => {
  const loggedKeys = readLoggedCreationKeys();
  if (loggedKeys.includes(eventKey)) return;
  try {
    localStorage.setItem(
      SCHOOL_ENROLLMENT_NOTIFICATION_CREATION_EVENT_LOG_KEY,
      JSON.stringify([
        ...loggedKeys.slice(-(MAX_LOGGED_CREATION_EVENT_KEYS - 1)),
        eventKey,
      ]),
    );
  } catch {
    return;
  }
};

export const savePendingSchoolEnrollmentInteraction = (
  interaction: SchoolEnrollmentNotificationInteraction,
): string => {
  const storageKey =
    SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_CLICK_KEY_PREFIX +
    interaction.click_id;
  try {
    localStorage.setItem(storageKey, JSON.stringify(interaction));
  } catch {
    return '';
  }
  return storageKey;
};

const parseInteraction = (
  raw: string,
): SchoolEnrollmentNotificationInteraction | undefined => {
  try {
    const value = JSON.parse(
      raw,
    ) as Partial<SchoolEnrollmentNotificationInteraction>;
    if (
      typeof value.click_id !== 'string' ||
      typeof value.notification_id !== 'string' ||
      typeof value.parent_user_id !== 'string' ||
      typeof value.target_student_id !== 'string' ||
      typeof value.template_id !== 'string' ||
      typeof value.campaign_id !== 'string' ||
      typeof value.language !== 'string' ||
      typeof value.scheduled_at !== 'string' ||
      typeof value.clicked_at !== 'string'
    ) {
      return undefined;
    }
    return {
      click_id: value.click_id,
      notification_id: value.notification_id,
      parent_user_id: value.parent_user_id,
      target_student_id: value.target_student_id,
      template_id: value.template_id,
      campaign_id: value.campaign_id,
      language: value.language,
      scheduled_at: value.scheduled_at,
      clicked_at: value.clicked_at,
    };
  } catch {
    return undefined;
  }
};

export const getPendingSchoolEnrollmentInteractions =
  (): PendingInteraction[] => {
    const pending: PendingInteraction[] = [];
    try {
      const storageKeys = Array.from(
        { length: localStorage.length },
        (_, index) => localStorage.key(index),
      ).filter(
        (storageKey): storageKey is string =>
          !!storageKey?.startsWith(
            SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_CLICK_KEY_PREFIX,
          ),
      );
      for (const storageKey of storageKeys) {
        const raw = localStorage.getItem(storageKey);
        const interaction = raw ? parseInteraction(raw) : undefined;
        if (interaction) pending.push({ storageKey, interaction });
        else localStorage.removeItem(storageKey);
      }
    } catch {
      return pending;
    }
    return pending;
  };

export const removePendingSchoolEnrollmentInteraction = (
  storageKey: string,
): void => {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
};
