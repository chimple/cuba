import type {
  SchoolEnrollmentHomeworkCopy,
  SchoolEnrollmentHomeworkNotificationsConfig,
  SchoolEnrollmentHomeworkNotificationsConfigInput,
} from './schoolEnrollmentHomeworkNotificationsConfig';
import {
  SCHOOL_ENROLLMENT_HOMEWORK_MAX_CAMPAIGN_DAYS,
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT,
  SCHOOL_ENROLLMENT_HOMEWORK_SCHEDULE_LOOKAHEAD_DAYS,
  SCHOOL_ENROLLMENT_HOMEWORK_TEMPLATE_COUNT,
} from './schoolEnrollmentHomeworkNotificationsConfig';

export type SchoolEnrollmentScheduleState = {
  start_date: string;
  student_ids: string[];
  selected_template_ids_by_date: Record<string, string>;
  selected_send_times_by_date: Record<string, string>;
  config_signature: string;
};

export type SchoolEnrollmentScheduledMessage = {
  studentId: string;
  scheduledDate: string;
};

type CalendarDate = { key: string; timestamp: number };

const parseTriggerTime = (
  value: string | null | undefined,
): { hours: number; minutes: number } | undefined => {
  if (!value) return undefined;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return undefined;
  return { hours, minutes };
};

const parseCalendarDate = (
  value: string | undefined,
): CalendarDate | undefined => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }
  return { key: value, timestamp };
};

const hasValidDateRange = (
  start: CalendarDate | undefined,
  end: CalendarDate | undefined,
): boolean =>
  !!start &&
  !!end &&
  end.timestamp >= start.timestamp &&
  (end.timestamp - start.timestamp) / 86_400_000 + 1 <=
    SCHOOL_ENROLLMENT_HOMEWORK_MAX_CAMPAIGN_DAYS;

const dateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const isValidTemplate = (
  template: SchoolEnrollmentHomeworkNotificationsConfig['templates'][number],
): boolean =>
  !!template &&
  typeof template.id === 'string' &&
  !!template.id.trim() &&
  typeof template.title_with_child_name === 'string' &&
  typeof template.title_without_child_name === 'string' &&
  typeof template.body === 'string' &&
  isValidTranslations(template.translations);

const isValidCopy = (copy: SchoolEnrollmentHomeworkCopy): boolean =>
  !!copy &&
  typeof copy === 'object' &&
  typeof copy.title_with_child_name === 'string' &&
  typeof copy.title_without_child_name === 'string' &&
  typeof copy.body === 'string';

const isValidTranslations = (
  translations: Record<string, SchoolEnrollmentHomeworkCopy> | undefined,
): boolean =>
  translations === undefined ||
  (!!translations &&
    typeof translations === 'object' &&
    !Array.isArray(translations) &&
    Object.entries(translations).every(
      ([language, copy]) => !!language.trim() && isValidCopy(copy),
    ));

const isValidTemplates = (
  templates:
    | SchoolEnrollmentHomeworkNotificationsConfig['templates']
    | undefined,
): templates is SchoolEnrollmentHomeworkNotificationsConfig['templates'] =>
  Array.isArray(templates) &&
  templates.length === SCHOOL_ENROLLMENT_HOMEWORK_TEMPLATE_COUNT &&
  templates.every(isValidTemplate);

const isValidChannel = (
  channel: SchoolEnrollmentHomeworkNotificationsConfig['channel'] | undefined,
): channel is SchoolEnrollmentHomeworkNotificationsConfig['channel'] =>
  !!channel &&
  typeof channel.id === 'string' &&
  !!channel.id.trim() &&
  typeof channel.name === 'string' &&
  typeof channel.description === 'string';

const isValidDayCount = (value: number | null | undefined): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= SCHOOL_ENROLLMENT_HOMEWORK_MAX_CAMPAIGN_DAYS;

export const normalizeSchoolEnrollmentHomeworkConfig = (
  input: SchoolEnrollmentHomeworkNotificationsConfigInput | null | undefined,
  useLocalFallback = true,
): SchoolEnrollmentHomeworkNotificationsConfig => {
  const disabledConfig = {
    ...SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT,
    global_enable: false,
  };
  if (!input) {
    return useLocalFallback
      ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT
      : disabledConfig;
  }

  // A defined GrowthBook feature must not inherit missing local campaign values.
  if (
    !useLocalFallback &&
    (typeof input.global_enable !== 'boolean' ||
      !isValidChannel(input.channel) ||
      !isValidTemplates(input.templates))
  ) {
    return disabledConfig;
  }

  if (input.global_enable === false) return disabledConfig;

  // Treat null schedule fields as unset so one GrowthBook shape supports each combination.
  const hasTriggerTime =
    typeof input.trigger_time === 'string' && input.trigger_time !== '';
  const hasFrequency = input.frequency_days != null;
  const hasDuration = input.duration_days != null;
  const hasStartDate =
    typeof input.start_date === 'string' && input.start_date !== '';
  const hasEndDate =
    typeof input.end_date === 'string' && input.end_date !== '';
  const hasDateInput = hasStartDate || hasEndDate;
  const hasScheduleInput =
    hasTriggerTime || hasFrequency || hasDuration || hasDateInput;
  const hasOnlyTime =
    hasTriggerTime &&
    !!parseTriggerTime(input.trigger_time) &&
    !hasFrequency &&
    !hasDuration &&
    !hasDateInput;
  const start = parseCalendarDate(
    typeof input.start_date === 'string' ? input.start_date : undefined,
  );
  const end = parseCalendarDate(
    typeof input.end_date === 'string' ? input.end_date : undefined,
  );
  const validDateRange = hasValidDateRange(start, end);
  const hasInvalidTriggerTime =
    input.trigger_time != null &&
    input.trigger_time !== '' &&
    !parseTriggerTime(input.trigger_time);
  const hasInvalidFrequency =
    input.frequency_days != null && !isValidDayCount(input.frequency_days);
  const hasInvalidDuration =
    input.duration_days != null && !isValidDayCount(input.duration_days);
  const durationFromRange =
    validDateRange && start && end
      ? (end.timestamp - start.timestamp) / 86_400_000 + 1
      : undefined;
  const triggerTime = !hasScheduleInput
    ? useLocalFallback
      ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.trigger_time
      : undefined
    : input.trigger_time == null || input.trigger_time === ''
      ? undefined
      : parseTriggerTime(input.trigger_time)
        ? input.trigger_time
        : useLocalFallback
          ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.trigger_time
          : undefined;
  const frequencyDays = isValidDayCount(input.frequency_days)
    ? input.frequency_days
    : input.frequency_days == null
      ? 1
      : undefined;
  const durationDays = isValidDayCount(input.duration_days)
    ? input.duration_days
    : (durationFromRange ??
      (hasOnlyTime
        ? 1
        : useLocalFallback
          ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.duration_days
          : undefined));

  if (
    hasInvalidTriggerTime ||
    hasInvalidFrequency ||
    hasInvalidDuration ||
    (hasDateInput && !validDateRange) ||
    frequencyDays === undefined ||
    durationDays === undefined ||
    (!useLocalFallback && !hasScheduleInput)
  ) {
    return disabledConfig;
  }

  return {
    global_enable:
      typeof input.global_enable === 'boolean'
        ? input.global_enable
        : useLocalFallback
          ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.global_enable
          : false,
    trigger_time: triggerTime,
    frequency_days: frequencyDays,
    duration_days: durationDays,
    start_date: validDateRange && start ? start.key : undefined,
    end_date: validDateRange && end ? end.key : undefined,
    channel: isValidChannel(input.channel)
      ? input.channel
      : useLocalFallback
        ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.channel
        : disabledConfig.channel,
    templates: isValidTemplates(input.templates)
      ? input.templates
      : useLocalFallback
        ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT.templates
        : disabledConfig.templates,
  };
};

export const nextSchoolEnrollmentStartDate = (
  now: Date,
  triggerTime?: string,
): Date | undefined => {
  const start = new Date(now);
  if (!triggerTime) {
    start.setHours(0, 0, 0, 0);
    return start;
  }
  const parsedTime = parseTriggerTime(triggerTime);
  if (!parsedTime) return undefined;
  start.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
  if (start.getTime() <= now.getTime()) start.setDate(start.getDate() + 1);
  return start;
};

export const buildSchoolEnrollmentSchedule = (
  studentIds: string[],
  state: SchoolEnrollmentScheduleState,
  now: Date,
  config: SchoolEnrollmentHomeworkNotificationsConfig,
): SchoolEnrollmentScheduledMessage[] => {
  const stateStart = parseCalendarDate(state.start_date);
  const rangeStart = parseCalendarDate(config.start_date);
  const rangeEnd = parseCalendarDate(config.end_date);
  const start = config.start_date && config.end_date ? rangeStart : stateStart;
  const end =
    config.start_date && config.end_date
      ? rangeEnd
      : stateStart
        ? {
            key: dateKey(
              addDays(
                new Date(`${stateStart.key}T00:00:00`),
                config.duration_days - 1,
              ),
            ),
            timestamp:
              stateStart.timestamp + (config.duration_days - 1) * 86_400_000,
          }
        : undefined;
  if (
    !studentIds.length ||
    !start ||
    !end ||
    !hasValidDateRange(start, end) ||
    !isValidDayCount(config.frequency_days)
  ) {
    return [];
  }

  const today = dateKey(now);
  const lastSchedulableDate = dateKey(
    addDays(now, SCHOOL_ENROLLMENT_HOMEWORK_SCHEDULE_LOOKAHEAD_DAYS),
  );
  const schedule: SchoolEnrollmentScheduledMessage[] = [];
  let notificationIndex = 0;
  for (
    let offset = 0;
    start.timestamp + offset * 86_400_000 <= end.timestamp;
    offset += config.frequency_days
  ) {
    const date = addDays(new Date(`${start.key}T00:00:00`), offset);
    const scheduledDate = dateKey(date);
    const studentId = studentIds[notificationIndex % studentIds.length];
    notificationIndex++;
    if (scheduledDate < today || scheduledDate > lastSchedulableDate) continue;
    schedule.push({ studentId, scheduledDate });
  }
  return schedule;
};

export const schoolEnrollmentScheduleSignature = (
  config: SchoolEnrollmentHomeworkNotificationsConfig,
): string =>
  JSON.stringify({
    trigger_time: config.trigger_time ?? null,
    frequency_days: config.frequency_days,
    duration_days: config.duration_days,
    start_date: config.start_date ?? null,
    end_date: config.end_date ?? null,
    template_ids: config.templates.map(({ id }) => id),
  });
