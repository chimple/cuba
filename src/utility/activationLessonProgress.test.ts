import { getHomeActivationEligibility } from '../hooks/getHomeActivationEligibility';
import {
  ACTIVATION_LESSON_COMPLETED_EVENT,
  hasCompletedActivationLesson,
  markActivationLessonCompleted,
} from './activationLessonProgress';

describe('activation lesson completion guard', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('records activation completion and bypasses the database eligibility check', async () => {
    const hasStudentResult = jest.fn(
      () => new Promise<boolean>(() => undefined),
    );

    markActivationLessonCompleted('student-1');

    expect(hasCompletedActivationLesson('student-1')).toBe(true);
    expect(ACTIVATION_LESSON_COMPLETED_EVENT).toBe(
      'activation-lesson-completed',
    );
    await expect(
      getHomeActivationEligibility('student-1', {
        hasStudentResult,
      } as Parameters<typeof getHomeActivationEligibility>[1]),
    ).resolves.toBe(false);
    expect(hasStudentResult).not.toHaveBeenCalled();
  });

  it('keeps completion across session resets and separate for each student', () => {
    markActivationLessonCompleted('student-1');
    sessionStorage.clear();
    expect(hasCompletedActivationLesson('student-1')).toBe(true);
    expect(hasCompletedActivationLesson('student-2')).toBe(false);
  });
});
