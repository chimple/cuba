import { renderHook } from '@testing-library/react';
import { HOMEHEADERLIST } from '../common/constants';
import { Util } from '../utility/util';
import { savePendingSchoolEnrollmentInteraction } from '../services/notifications/schoolEnrollmentHomeworkAnalytics';
import { useSchoolEnrollmentNotificationLanding } from './useSchoolEnrollmentNotificationLanding';

jest.mock('../utility/util', () => ({
  Util: {
    getCurrentStudent: jest.fn(),
    logEvent: jest.fn(),
  },
}));

jest.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'web', isNativePlatform: () => false },
}));

const saveClick = (studentId: string) =>
  savePendingSchoolEnrollmentInteraction({
    click_id: 'click-1',
    notification_id: 'notification-1',
    parent_user_id: 'parent-1',
    target_student_id: studentId,
    template_id: 'template-1',
    campaign_id: 'campaign-1',
    language: 'en',
    scheduled_at: new Date().toISOString(),
    clicked_at: new Date().toISOString(),
  });

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 'student-1' });
});

test('shows enrollment only after a matching notification lands on Homework', () => {
  const storageKey = saveClick('student-1');
  const { result, rerender } = renderHook(
    ({ tab }) => useSchoolEnrollmentNotificationLanding(tab, 'route', ''),
    { initialProps: { tab: HOMEHEADERLIST.HOME as string } },
  );

  expect(result.current).toBeNull();
  expect(localStorage.getItem(storageKey)).not.toBeNull();

  rerender({ tab: HOMEHEADERLIST.ASSIGNMENT });

  expect(result.current).toEqual({
    clickId: 'click-1',
    studentId: 'student-1',
  });
  expect(localStorage.getItem(storageKey)).toBeNull();

  rerender({ tab: HOMEHEADERLIST.HOME });
  expect(result.current).toBeNull();

  rerender({ tab: HOMEHEADERLIST.ASSIGNMENT });
  expect(result.current).toBeNull();
});

test('does not show enrollment for a different student', () => {
  saveClick('student-2');

  const { result } = renderHook(() =>
    useSchoolEnrollmentNotificationLanding(
      HOMEHEADERLIST.ASSIGNMENT,
      'route',
      '',
    ),
  );

  expect(result.current).toBeNull();
});
