import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const appSessionId = `${Date.now()}-${Math.random()}`;

export type ClassEnrollmentPromptConfig = {
  enabled: boolean;
  maxDisplays: number;
  frequencyDays: number;
  voiceoverEnabled?: boolean;
};

export const DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG: ClassEnrollmentPromptConfig =
  {
    enabled: false,
    maxDisplays: 0,
    frequencyDays: 1,
  };

type PromptDisplay = {
  count: number;
  lastShownDay: string;
  lastShownSessionId: string;
};

export type ClassEnrollmentPromptState = {
  byStudent: Record<string, PromptDisplay>;
};

const initialState: ClassEnrollmentPromptState = { byStudent: {} };

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const startOfLocalDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const daysSince = (lastShownDay: string | undefined, date: Date) => {
  if (!lastShownDay) return Number.POSITIVE_INFINITY;
  const [year, month, day] = lastShownDay.split('-').map(Number);
  if (![year, month, day].every(Number.isFinite))
    return Number.POSITIVE_INFINITY;
  return Math.floor(
    (startOfLocalDay(date) - new Date(year, month - 1, day).getTime()) /
      (24 * 60 * 60 * 1000),
  );
};

const normalizeConfig = (
  config?: Partial<ClassEnrollmentPromptConfig> | null,
): ClassEnrollmentPromptConfig => {
  const maxDisplays = config?.maxDisplays;
  const frequencyDays = config?.frequencyDays;
  const hasValidMaxDisplays =
    typeof maxDisplays === 'number' &&
    Number.isFinite(maxDisplays) &&
    maxDisplays > 0;
  const hasValidFrequencyDays =
    typeof frequencyDays === 'number' &&
    Number.isFinite(frequencyDays) &&
    frequencyDays >= 0;
  return {
    enabled: config?.enabled === true,
    maxDisplays: hasValidMaxDisplays
      ? Math.floor(maxDisplays!)
      : DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG.maxDisplays,
    frequencyDays: hasValidFrequencyDays
      ? Math.floor(frequencyDays!)
      : DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG.frequencyDays,
  };
};

export const canShowClassEnrollmentPrompt = (
  state: ClassEnrollmentPromptState | undefined,
  studentId: string,
  date = new Date(),
  sessionId = appSessionId,
  config?: Partial<ClassEnrollmentPromptConfig> | null,
): boolean => {
  const normalizedConfig = normalizeConfig(config);
  const display = state?.byStudent[studentId];
  return (
    normalizedConfig.enabled &&
    Boolean(studentId) &&
    (display?.count ?? 0) < normalizedConfig.maxDisplays &&
    daysSince(display?.lastShownDay, date) >= normalizedConfig.frequencyDays &&
    display?.lastShownSessionId !== sessionId
  );
};

const classEnrollmentPromptSlice = createSlice({
  name: 'classEnrollmentPrompt',
  initialState,
  reducers: {
    classEnrollmentPromptShown: {
      reducer: (
        state,
        action: PayloadAction<{
          studentId: string;
          day: string;
          sessionId: string;
        }>,
      ) => {
        const { studentId, day, sessionId } = action.payload;
        const previous = state.byStudent[studentId];
        if (!studentId || previous?.lastShownSessionId === sessionId) {
          return;
        }
        state.byStudent[studentId] = {
          count: (previous?.count ?? 0) + 1,
          lastShownDay: day,
          lastShownSessionId: sessionId,
        };
      },
      prepare: (studentId: string, date = new Date()) => ({
        payload: { studentId, day: localDay(date), sessionId: appSessionId },
      }),
    },
  },
});

export const { classEnrollmentPromptShown } =
  classEnrollmentPromptSlice.actions;
export default classEnrollmentPromptSlice.reducer;
