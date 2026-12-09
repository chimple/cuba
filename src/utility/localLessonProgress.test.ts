import { SOURCE, HOMEWORK_PATHWAY } from '../common/constants';
import type { TableTypes } from '../common/constants';
import { getHomeActivationEligibility } from '../hooks/getHomeActivationEligibility';
import {
  ACTIVATION_LESSON_COMPLETED_EVENT,
  applyLocalPathwayProgress,
  getFailedPathwayResults,
  hasCompletedActivationLesson,
  markActivationLessonCompleted,
  markQuizPath,
  pathwayProgressStorageKey,
  readPathwayProgress,
  recordHomeworkLessonCompleted,
  recordPathwayLessonCompleted,
  removeFailedPathwayResult,
  saveFailedPathwayResult,
} from './localLessonProgress';

describe('local lesson progress guards', () => {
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

  it('applies a synchronously completed node before a delayed result save resolves', async () => {
    let resolveResultSave: (() => void) | undefined;
    const delayedResultSave = new Promise<void>((resolve) => {
      resolveResultSave = resolve;
    });
    const completeLesson = async () => {
      recordPathwayLessonCompleted(
        'student-1',
        'course-1',
        'path-1',
        'lesson-1',
      );
      await delayedResultSave;
    };

    const completion = completeLesson();
    const stalePath = {
      courses: {
        courseList: [
          {
            course_id: 'course-1',
            path_id: 'path-1',
            path: [
              { lesson_id: 'lesson-1', isPlayed: false },
              { lesson_id: 'lesson-2', isPlayed: false },
            ],
          },
        ],
      },
    };
    const guardedPath = applyLocalPathwayProgress(stalePath, 'student-1');

    expect(guardedPath.courses.courseList[0].path[0].isPlayed).toBe(true);
    expect(guardedPath.courses.courseList[0].path[1].isPlayed).toBe(false);
    expect(
      readPathwayProgress('student-1', 'course-1', 'path-1').activeIndex,
    ).toBe(1);

    resolveResultSave?.();
    await completion;
  });

  it('drops the old pathway segment when a new path ID becomes active', () => {
    recordPathwayLessonCompleted(
      'student-1',
      'course-1',
      'path-old',
      'lesson-1',
    );

    expect(readPathwayProgress('student-1', 'course-1', 'path-new')).toEqual({
      activeIndex: 0,
      completedNodeIds: [],
      pathId: 'path-new',
    });
    expect(
      localStorage.getItem(pathwayProgressStorageKey('student-1', 'course-1')),
    ).toBeNull();
  });

  it('advances Homework synchronously and idempotently', () => {
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'homework-path-1',
        currentIndex: 0,
        lessons: [
          { lesson_id: 'lesson-1', assignment_id: 'assignment-1' },
          { lesson_id: 'lesson-2', assignment_id: 'assignment-2' },
        ],
      }),
    );

    recordHomeworkLessonCompleted(0, 'lesson-1', 'assignment-1');
    recordHomeworkLessonCompleted(0, 'lesson-1', 'assignment-1');

    const saved = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
    expect(saved.currentIndex).toBe(1);
    expect(saved.completedNodeIds).toEqual(['assignment-1']);
  });

  it('skips room quiz tracking without quizData', () => {
    expect(() => markQuizPath(undefined, false, undefined)).not.toThrow();
    const student = { id: 'student-1' } as TableTypes<'user'>;
    expect(() => markQuizPath(student, false, undefined)).not.toThrow();
    expect(() => markQuizPath(student, true, undefined)).not.toThrow();
    expect(localStorage.length).toBe(0);
  });

  it('stores the full failed pathway result payload', () => {
    const result = {
      id: 'result-1',
      student_id: 'student-1',
      lesson_id: 'lesson-1',
      score: 82,
      activities_scores: '[{"outcome":"outcome-1"}]',
    } as unknown as TableTypes<'result'>;

    expect(
      saveFailedPathwayResult(
        'student-1',
        SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
        'course-1',
        result,
      ),
    ).toBe(true);
    expect(
      getFailedPathwayResults(
        'student-1',
        SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
        'course-1',
      )[0].result,
    ).toEqual(result);
  });

  it('removes a failed result after recovery succeeds', () => {
    saveFailedPathwayResult(
      'student-1',
      SOURCE.LEARNING_PATHWAY_HOMEWORK,
      'course-1',
      { id: 'result-1' } as unknown as TableTypes<'result'>,
    );

    removeFailedPathwayResult('student-1', 'result-1');

    expect(
      getFailedPathwayResults('student-1', SOURCE.LEARNING_PATHWAY_HOMEWORK),
    ).toEqual([]);
  });
});
