import type { GrowthBook } from '@growthbook/growthbook-react';
import { CLICK_ANALYTICS_CONFIG, EVENTS } from '../common/constants';
import { Util } from '../utility/util';
import { RoleType } from '../interface/modelInterfaces';
import { SupabaseAuth } from '../services/auth/SupabaseAuth';
import { store } from '../redux/store';
import { getAppHref, getAppPathname } from '../utility/routerLocation';
import {
  TRACKABLE_ID_ATTRIBUTE,
  TRACKABLE_MANUAL_ATTRIBUTE,
  type TrackableId,
  CLICKABLE_SELECTOR,
  TRACKABLE_PARENT_IGNORE_SELECTOR,
  TRACKABLE_SELECTOR,
} from './trackable';

type ClickAnalyticsConfig = {
  enabled_buttons: string[];
  global_override: boolean;
};

const CLICK_ANALYTICS_DISABLED_CONFIG: ClickAnalyticsConfig = {
  enabled_buttons: [],
  global_override: true,
};

const storedStudent: {
  id?: string;
  name?: string;
  gender?: string;
  type?: string;
} = {};

let activeGrowthBook: GrowthBook | undefined;
const CLICK_ANALYTICS_THROTTLE_MS = 500;
const lastTrackedClickAtByAction: Record<string, number> = {};

const getClickAnalyticsStudent = async () => {
  try {
    return (
      (await SupabaseAuth.i?.getCurrentUser?.()) ?? Util.getCurrentStudent?.()
    );
  } catch {
    return Util.getCurrentStudent?.();
  }
};

// Fail closed so an unpublished or malformed ruleset never emits click events.
const isClickAnalyticsEnabled = (
  growthbook: GrowthBook | undefined,
  buttonId: string,
): boolean => {
  if (!growthbook) return false;

  const config = growthbook.getFeatureValue<ClickAnalyticsConfig>(
    CLICK_ANALYTICS_CONFIG,
    CLICK_ANALYTICS_DISABLED_CONFIG,
  );

  return (
    !!config &&
    typeof config === 'object' &&
    config.global_override === false &&
    Array.isArray(config.enabled_buttons) &&
    config.enabled_buttons.includes(buttonId)
  );
};

export const logClickAnalytics = async (
  buttonId: TrackableId,
  actionType = 'click',
  growthbook: GrowthBook | undefined = activeGrowthBook,
  buttonLabel?: string,
): Promise<void> => {
  if (!isClickAnalyticsEnabled(growthbook, buttonId)) return;

  const now = Date.now();
  const throttleKey = buttonLabel ? `${buttonId}:${buttonLabel}` : buttonId;
  const lastTrackedClickAt = lastTrackedClickAtByAction[throttleKey] ?? 0;
  if (now - lastTrackedClickAt < CLICK_ANALYTICS_THROTTLE_MS) return;
  lastTrackedClickAtByAction[throttleKey] = now;

  const student = await getClickAnalyticsStudent();
  storedStudent.id = student?.id || storedStudent.id || 'null';
  storedStudent.name = student?.name || storedStudent.name || 'null';
  storedStudent.gender = student?.gender || storedStudent.gender || 'null';
  const userRoles = store.getState().auth.roles;
  // The selected school role is appended after any Ops roles during school selection.
  storedStudent.type = userRoles[userRoles.length - 1] || RoleType.STUDENT;

  const eventData = {
    user_id: storedStudent.id,
    user_name: storedStudent.name,
    user_gender: storedStudent.gender,
    user_type: storedStudent.type,
    button_id: buttonId,
    ...(buttonLabel ? { click_identifier: buttonLabel } : {}),
    ...(buttonLabel ? { button_label: buttonLabel } : {}),
    page_name: getAppPathname().replace('/', ''),
    page_path: getAppPathname(),
    complete_path: getAppHref(),
    action_type: actionType,
  };

  Util.logEvent(EVENTS.CLICK_ANALYTICS, eventData);
};

const handleClick = async (
  event: MouseEvent,
  growthbook?: GrowthBook,
): Promise<void> => {
  if (!(event.target instanceof Element)) {
    return;
  }

  const trackableElement = event.target.closest(TRACKABLE_SELECTOR);
  if (trackableElement?.getAttribute(TRACKABLE_MANUAL_ATTRIBUTE) === 'true') {
    return;
  }

  const clickableElement = event.target.closest(CLICKABLE_SELECTOR);
  const analyticsElement = trackableElement ?? clickableElement;
  if (!analyticsElement) return;

  const ignoredParentElement = event.target.closest(
    TRACKABLE_PARENT_IGNORE_SELECTOR,
  );
  if (
    ignoredParentElement &&
    !ignoredParentElement.contains(analyticsElement)
  ) {
    return;
  }

  const buttonId =
    trackableElement?.getAttribute(TRACKABLE_ID_ATTRIBUTE) ||
    analyticsElement.id ||
    analyticsElement.getAttribute('class')?.trim().split(/\s+/)[0];
  if (!buttonId) {
    return;
  }

  const buttonElement = clickableElement ?? analyticsElement;
  const buttonLabel =
    buttonElement.textContent?.replace(/\s+/g, ' ').trim() ||
    buttonElement.getAttribute('aria-label')?.trim() ||
    undefined;
  await logClickAnalytics(buttonId, event.type, growthbook, buttonLabel);
};

export const initializeClickListener = (
  growthbook?: GrowthBook,
): (() => void) => {
  activeGrowthBook = growthbook;
  const listener = (event: MouseEvent) => {
    void handleClick(event, growthbook);
  };
  document.addEventListener('click', listener, true);

  return () => {
    document.removeEventListener('click', listener, true);
    if (activeGrowthBook === growthbook) activeGrowthBook = undefined;
  };
};
