import reducer, {
  canShowClassEnrollmentPrompt,
  classEnrollmentPromptShown,
} from './classEnrollmentPromptSlice';

const config = { enabled: true, maxDisplays: 7, frequencyDays: 1 };

test('counts seven displays per child, once per day and app session', () => {
  const firstDay = new Date(2026, 11, 14, 10);
  let state = reducer(undefined, { type: 'init' });
  expect(
    canShowClassEnrollmentPrompt(state, 'child-1', firstDay, undefined, config),
  ).toBe(true);
  state = reducer(state, classEnrollmentPromptShown('child-1', firstDay));
  expect(
    canShowClassEnrollmentPrompt(state, 'child-1', firstDay, undefined, config),
  ).toBe(false);
  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      new Date(2026, 11, 15),
      'new-session',
      config,
    ),
  ).toBe(true);
  expect(
    canShowClassEnrollmentPrompt(state, 'child-2', firstDay, undefined, config),
  ).toBe(true);

  for (let day = 15; day <= 20; day += 1) {
    state = reducer(state, {
      type: classEnrollmentPromptShown.type,
      payload: {
        studentId: 'child-1',
        day: `2026-12-${day}`,
        sessionId: `session-${day}`,
      },
    });
  }
  expect(state.byStudent['child-1'].count).toBe(7);
  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      new Date(2026, 11, 21),
      'new-session',
      config,
    ),
  ).toBe(false);
});

test('uses GrowthBook values for enablement, display limit, and frequency', () => {
  const date = new Date(2026, 11, 14);
  let state = reducer(undefined, { type: 'init' });
  const customConfig = { enabled: true, maxDisplays: 2, frequencyDays: 2 };

  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      date,
      'session-1',
      customConfig,
    ),
  ).toBe(true);
  state = reducer(state, {
    type: classEnrollmentPromptShown.type,
    payload: {
      studentId: 'child-1',
      day: '2026-12-14',
      sessionId: 'session-1',
    },
  });
  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      new Date(2026, 11, 15),
      'session-2',
      customConfig,
    ),
  ).toBe(false);
  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      new Date(2026, 11, 16),
      'session-2',
      customConfig,
    ),
  ).toBe(true);
  state = reducer(state, {
    type: classEnrollmentPromptShown.type,
    payload: {
      studentId: 'child-1',
      day: '2026-12-16',
      sessionId: 'session-2',
    },
  });
  expect(
    canShowClassEnrollmentPrompt(
      state,
      'child-1',
      new Date(2026, 11, 18),
      'session-3',
      customConfig,
    ),
  ).toBe(false);
  expect(
    canShowClassEnrollmentPrompt(state, 'child-2', date, 'session-1', {
      ...customConfig,
      enabled: false,
    }),
  ).toBe(false);
});

test('a fresh Redux state after reinstall starts the prompt count again', () => {
  const date = new Date(2026, 11, 14);
  let state = reducer(undefined, classEnrollmentPromptShown('child-1', date));
  expect(state.byStudent['child-1'].count).toBe(1);
  state = reducer(undefined, { type: 'init' });
  expect(
    canShowClassEnrollmentPrompt(state, 'child-1', date, undefined, config),
  ).toBe(true);
});
