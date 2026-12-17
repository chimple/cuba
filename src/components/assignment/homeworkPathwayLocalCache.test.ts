import {
  cacheHomeworkAssignments,
  cacheHomeworkCoursePath,
  getCachedHomeworkCoursePath,
  getCachedHomeworkAssignments,
  isHomeworkCoursePathCurrent,
  markHomeworkAssignmentsCacheStale,
  persistHomeworkPath,
  refreshCachedHomeworkCoursePaths,
} from './homeworkPathwayLocalCache';
import { HOMEWORK_PATHWAY } from '../../common/constants';
import type {
  HomeworkPath,
  HomeworkPathwayAssignment,
  HomeworkPathwayItem,
} from './homeworkPathwayHelpers';

const CLASS_ID = 'class-cache-test';
const COURSE_ID = 'course-cache-test';

const createAssignment = (id: string): HomeworkPathwayAssignment => ({
  id,
  course_id: COURSE_ID,
  lesson_id: `lesson-${id}`,
  lesson: { id: `lesson-${id}`, subject_id: COURSE_ID },
});

const createPath = (): HomeworkPath => ({
  path_id: 'path-cache-test',
  lessons: ['a1', 'a2'].map((id) => ({
    assignment_id: id,
    lesson_id: `lesson-${id}`,
    course_id: COURSE_ID,
    lesson: { id: `lesson-${id}`, subject_id: COURSE_ID },
  })),
  currentIndex: 1,
  pendingAssignmentIds: ['a1', 'a2'],
});

describe('homework pathway local cache', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('keeps an in-progress course path when its pending assignments change', () => {
    const studentId = 'memory-cache-student';
    const path = createPath();

    cacheHomeworkAssignments(studentId, CLASS_ID, [
      createAssignment('a1'),
      createAssignment('a2'),
    ]);
    cacheHomeworkCoursePath(studentId, CLASS_ID, path);

    cacheHomeworkAssignments(studentId, CLASS_ID, [
      createAssignment('a1'),
      createAssignment('a2'),
      createAssignment('a3'),
    ]);

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID),
    ).toMatchObject({
      currentIndex: 1,
      pendingAssignmentIds: ['a1', 'a2'],
      lessons: [{ assignment_id: 'a1' }, { assignment_id: 'a2' }],
    });
  });

  test('keeps a persisted course path when refreshed assignments differ', () => {
    const studentId = 'persisted-cache-student';
    const path = createPath();
    const key = encodeURIComponent(`${studentId}:${CLASS_ID}:${COURSE_ID}`);
    localStorage.setItem(
      `homework_course_path_cache_v1:${key}`,
      JSON.stringify(path),
    );
    cacheHomeworkAssignments(studentId, CLASS_ID, [
      createAssignment('a1'),
      createAssignment('a2'),
      createAssignment('a3'),
    ]);

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID),
    ).toMatchObject({ currentIndex: 1, path_id: path.path_id });
  });

  test('persists the active path and course cache together', () => {
    const studentId = 'active-path-cache-student';
    const path = createPath();

    persistHomeworkPath(studentId, CLASS_ID, path, true);

    expect(localStorage.getItem(HOMEWORK_PATHWAY)).toBe(JSON.stringify(path));
    expect(getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID)).toEqual(
      path,
    );
  });

  test('hides assignment snapshots until the assignment refresh completes', () => {
    const studentId = 'stale-assignment-cache-student';
    const assignments = [createAssignment('a1')];
    cacheHomeworkAssignments(studentId, CLASS_ID, assignments);
    const storageKey = localStorage.key(0);
    expect(storageKey).not.toBeNull();
    markHomeworkAssignmentsCacheStale(studentId, CLASS_ID);

    expect(getCachedHomeworkAssignments(studentId, CLASS_ID)).toBeUndefined();
    expect(localStorage.getItem(storageKey!)).toBeNull();

    cacheHomeworkAssignments(studentId, CLASS_ID, assignments);
    expect(getCachedHomeworkAssignments(studentId, CLASS_ID)).toEqual(
      assignments,
    );
  });

  test('treats a cached course path as current only when visible lessons match', () => {
    const path = createPath();
    const assignments = [createAssignment('a1'), createAssignment('a2')];

    expect(isHomeworkCoursePathCurrent(path, assignments)).toBe(true);
    expect(
      isHomeworkCoursePathCurrent(path, [
        assignments[0],
        { ...assignments[1], lesson_id: 'replacement-lesson' },
      ]),
    ).toBe(false);
  });

  test('updates a saved course path when another lesson is assigned', async () => {
    const studentId = 'new-lesson-cache-student';
    const path = {
      ...createPath(),
      currentIndex: 0,
      lessons: createPath().lessons.slice(0, 1),
    };
    cacheHomeworkAssignments(studentId, CLASS_ID, [createAssignment('a1')]);
    cacheHomeworkCoursePath(studentId, CLASS_ID, path);

    const assignments = [createAssignment('a2'), createAssignment('a1')];
    cacheHomeworkAssignments(studentId, CLASS_ID, assignments);
    await refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      assignments,
      async (assignment) => ({
        assignment_id: assignment.id,
        lesson_id: assignment.lesson_id,
        course_id: COURSE_ID,
        lesson: assignment.lesson,
      }),
    );

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID),
    ).toMatchObject({
      currentIndex: 0,
      pendingAssignmentIds: ['a2', 'a1'],
      lessons: [{ assignment_id: 'a1' }, { assignment_id: 'a2' }],
    });
  });

  test('prepares a new course path before its first switch', async () => {
    const studentId = 'new-course-cache-student';
    const assignments = [createAssignment('a1')];
    cacheHomeworkAssignments(studentId, CLASS_ID, assignments);

    await refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      assignments,
      async (assignment) => ({
        assignment_id: assignment.id,
        lesson_id: assignment.lesson_id,
        course_id: COURSE_ID,
        lesson: assignment.lesson,
      }),
    );

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID),
    ).toMatchObject({
      currentIndex: 0,
      pendingAssignmentIds: ['a1'],
      lessons: [{ assignment_id: 'a1' }],
    });
  });

  test('keeps manual assignments in the first five cached lessons', async () => {
    const studentId = 'manual-priority-cache-student';
    const assignments = [
      ...['a1', 'a2', 'a3', 'a4', 'a5'].map((id) => ({
        ...createAssignment(id),
        source: 'auto',
      })),
      { ...createAssignment('manual'), source: 'manual' },
    ];

    await refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      assignments,
      async (assignment) => ({
        assignment_id: assignment.id,
        lesson_id: assignment.lesson_id,
        course_id: COURSE_ID,
        lesson: assignment.lesson,
      }),
    );

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID)?.lessons.map(
        (lesson) => lesson.assignment_id,
      ),
    ).toEqual(['manual', 'a1', 'a2', 'a3', 'a4']);
  });

  test('caches five lessons at a time and prepares the next batch after completion', async () => {
    const studentId = 'homework-batch-cache-student';
    const assignments = Array.from({ length: 20 }, (_, index) =>
      createAssignment(`batch-${index + 1}`),
    );
    const normalizeAssignment = async (
      assignment: HomeworkPathwayAssignment,
    ) => ({
      assignment_id: assignment.id,
      lesson_id: assignment.lesson_id,
      course_id: COURSE_ID,
      lesson: assignment.lesson,
    });

    cacheHomeworkAssignments(studentId, CLASS_ID, assignments);
    await refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      assignments,
      normalizeAssignment,
    );

    const firstBatch = getCachedHomeworkCoursePath(
      studentId,
      CLASS_ID,
      COURSE_ID,
    )!;
    expect(firstBatch.lessons.map((lesson) => lesson.assignment_id)).toEqual([
      'batch-1',
      'batch-2',
      'batch-3',
      'batch-4',
      'batch-5',
    ]);
    expect(firstBatch.pendingAssignmentIds).toHaveLength(20);

    cacheHomeworkCoursePath(studentId, CLASS_ID, {
      ...firstBatch,
      currentIndex: firstBatch.lessons.length,
    });
    const remainingAssignments = assignments.slice(5);
    cacheHomeworkAssignments(studentId, CLASS_ID, remainingAssignments);
    await refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      remainingAssignments,
      normalizeAssignment,
    );

    expect(
      getCachedHomeworkCoursePath(studentId, CLASS_ID, COURSE_ID)?.lessons.map(
        (lesson) => lesson.assignment_id,
      ),
    ).toEqual(['batch-6', 'batch-7', 'batch-8', 'batch-9', 'batch-10']);
  });

  test('does not let a stale refresh overwrite the path built after completion', async () => {
    const studentId = 'completed-path-cache-student';
    const oldAssignments = Array.from({ length: 5 }, (_, index) =>
      createAssignment(`old-${index + 1}`),
    );
    const newAssignments = Array.from({ length: 5 }, (_, index) =>
      createAssignment(`new-${index + 1}`),
    );
    let releaseNormalization!: () => void;
    const normalizationGate = new Promise<void>((resolve) => {
      releaseNormalization = resolve;
    });
    const normalizeAssignment = async (
      assignment: HomeworkPathwayAssignment,
    ): Promise<HomeworkPathwayItem> => {
      await normalizationGate;
      return {
        assignment_id: assignment.id,
        lesson_id: assignment.lesson_id,
        course_id: COURSE_ID,
        lesson: assignment.lesson,
      };
    };

    cacheHomeworkAssignments(studentId, CLASS_ID, oldAssignments);
    const olderRefresh = refreshCachedHomeworkCoursePaths(
      studentId,
      CLASS_ID,
      oldAssignments,
      normalizeAssignment,
    );
    await Promise.resolve();

    const completedPath = {
      path_id: 'newly-built-path',
      lessons: newAssignments.map((assignment) => ({
        assignment_id: assignment.id,
        lesson_id: assignment.lesson_id,
        course_id: COURSE_ID,
        lesson: assignment.lesson,
      })),
      currentIndex: 0,
      pendingAssignmentIds: newAssignments.map((assignment) => assignment.id!),
    };
    cacheHomeworkAssignments(studentId, CLASS_ID, newAssignments);
    cacheHomeworkCoursePath(studentId, CLASS_ID, completedPath);
    releaseNormalization();
    await olderRefresh;

    const savedPath = getCachedHomeworkCoursePath(
      studentId,
      CLASS_ID,
      COURSE_ID,
    );
    expect(savedPath?.path_id).toBe('newly-built-path');
    expect(savedPath?.lessons.map((lesson) => lesson.assignment_id)).toEqual(
      newAssignments.map((assignment) => assignment.id),
    );
  });
});
