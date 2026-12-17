import {
  ensurePlayableLearningPath,
  sanitizeLearningPathCourse,
} from './usePathwaySVG';
import { CoursePath, LearningPath, LessonNode } from './useLearningPath';
import { RECOMMENDATION_TYPE } from '../common/constants';

const buildCourse = (overrides?: Partial<CoursePath>): CoursePath => ({
  path_id: 'path-1',
  course_id: 'course-1',
  subject_id: 'subject-1',
  framework_id: null,
  course_code: 'kannada',
  display_name: 'Kannada',
  type: RECOMMENDATION_TYPE.CHAPTER,
  completedPath: 0,
  path: [],
  ...overrides,
});

const buildLearningPath = (
  courseList: CoursePath[],
  currentCourseIndex = 0,
): LearningPath => ({
  courses: {
    courseList,
    currentCourseIndex,
  },
  type: RECOMMENDATION_TYPE.CHAPTER,
  pathMode: 'disabled',
  updated_at: '2025-01-01T00:00:00.000Z',
});

describe('usePathwaySVG stale lesson cleanup', () => {
  test('removes an unassigned lido assessment from a course without a framework', async () => {
    const assessmentLesson: LessonNode = {
      lesson_id: 'lido-assessment-lesson',
      chapter_id: 'chapter-1',
      is_assessment: true,
      isPlayed: false,
    };

    const result = await sanitizeLearningPathCourse({
      course: buildCourse({ path: [assessmentLesson] }),
      getCachedLesson: jest.fn().mockResolvedValue({
        id: assessmentLesson.lesson_id,
        plugin_type: 'lido_assessment',
      }),
      resolveNextLesson: jest.fn().mockResolvedValue(null),
    });

    expect(result.updated).toBe(true);
    expect(result.course.path).toEqual([]);
  });

  test('keeps an assigned lido assessment even without a framework', async () => {
    const assignedAssessment: LessonNode = {
      lesson_id: 'assigned-lido-assessment',
      assignment_id: 'assignment-1',
      chapter_id: 'chapter-1',
      is_assessment: true,
      isPlayed: false,
    };

    const result = await sanitizeLearningPathCourse({
      course: buildCourse({ path: [assignedAssessment] }),
      getCachedLesson: jest.fn().mockResolvedValue({
        id: assignedAssessment.lesson_id,
        plugin_type: 'lido_assessment',
      }),
      resolveNextLesson: jest.fn().mockResolvedValue(null),
    });

    expect(result.updated).toBe(false);
    expect(result.course.path).toEqual([assignedAssessment]);
  });

  test('keeps a course when only its unassigned assessment remains', async () => {
    const invalidAssessment: LessonNode = {
      lesson_id: 'invalid-assessment',
      chapter_id: 'chapter-1',
      is_assessment: true,
      isPlayed: false,
    };
    const validLesson: LessonNode = {
      lesson_id: 'valid-lesson',
      chapter_id: 'chapter-2',
      is_assessment: false,
      isPlayed: false,
    };

    const result = await ensurePlayableLearningPath({
      learningPath: buildLearningPath([
        buildCourse({
          course_id: 'course-without-framework',
          path: [invalidAssessment],
        }),
        buildCourse({
          course_id: 'valid-course',
          framework_id: 'framework-valid',
          path: [validLesson],
        }),
      ]),
      getCachedLesson: jest
        .fn()
        .mockImplementation(async (lessonId: string) =>
          lessonId === invalidAssessment.lesson_id
            ? { id: lessonId, plugin_type: 'lido_assessment' }
            : { id: lessonId, plugin_type: 'lido' },
        ),
      resolveNextLesson: jest.fn().mockResolvedValue(null),
    });

    expect(result.updated).toBe(true);
    expect(result.learningPath.courses.courseList).toHaveLength(2);
    expect(result.learningPath.courses.courseList[0].course_id).toBe(
      'course-without-framework',
    );
    expect(result.learningPath.courses.courseList[0].path).toEqual([]);
    expect(result.learningPath.courses.currentCourseIndex).toBe(0);
    expect(result.currentCourse?.course_id).toBe('course-without-framework');
  });

  test('keeps an already-empty NULL-framework course in the Home pathway', async () => {
    const result = await ensurePlayableLearningPath({
      learningPath: buildLearningPath([
        buildCourse({
          course_id: 'empty-course-without-framework',
          path: [],
        }),
        buildCourse({
          course_id: 'valid-course',
          framework_id: 'framework-valid',
          path: [
            {
              lesson_id: 'valid-lesson',
              chapter_id: 'chapter-2',
              is_assessment: false,
              isPlayed: false,
            },
          ],
        }),
      ]),
      getCachedLesson: jest.fn().mockResolvedValue(null),
      resolveNextLesson: jest.fn().mockResolvedValue(null),
    });

    expect(result.updated).toBe(false);
    expect(result.learningPath.courses.courseList).toHaveLength(2);
    expect(result.learningPath.courses.courseList[0].course_id).toBe(
      'empty-course-without-framework',
    );
    expect(result.currentCourse?.course_id).toBe(
      'empty-course-without-framework',
    );
  });

  test('rebuilds a course after removing stale active lessons', async () => {
    const staleLessonNode: LessonNode = {
      lesson_id: 'deleted-lesson',
      chapter_id: 'chapter-1',
      is_assessment: false,
      isPlayed: false,
    };
    const replacementLesson: LessonNode = {
      lesson_id: 'replacement-lesson',
      chapter_id: 'chapter-2',
      is_assessment: false,
      isPlayed: false,
    };

    const result = await sanitizeLearningPathCourse({
      course: buildCourse({ path: [staleLessonNode] }),
      getCachedLesson: jest.fn().mockResolvedValue(null),
      resolveNextLesson: jest.fn().mockResolvedValue(replacementLesson),
    });

    expect(result.updated).toBe(true);
    expect(result.course.path).toEqual([replacementLesson]);
  });

  test('moves to the next playable course when the selected course becomes empty', async () => {
    const learningPath = buildLearningPath(
      [
        buildCourse({
          course_id: 'course-stale',
          framework_id: 'framework-stale',
          path: [
            {
              lesson_id: 'deleted-lesson',
              chapter_id: 'chapter-1',
              is_assessment: false,
              isPlayed: false,
            },
          ],
        }),
        buildCourse({
          path_id: 'path-2',
          course_id: 'course-valid',
          path: [
            {
              lesson_id: 'valid-lesson',
              chapter_id: 'chapter-2',
              is_assessment: false,
              isPlayed: false,
            },
          ],
        }),
      ],
      0,
    );

    const result = await ensurePlayableLearningPath({
      learningPath,
      getCachedLesson: jest
        .fn()
        .mockImplementation(async (lessonId: string) =>
          lessonId === 'valid-lesson' ? { id: lessonId } : null,
        ),
      resolveNextLesson: jest.fn().mockResolvedValue(null),
    });

    expect(result.updated).toBe(true);
    expect(result.learningPath.courses.currentCourseIndex).toBe(1);
    expect(result.currentCourse?.course_id).toBe('course-valid');
    expect(result.learningPath.courses.courseList[0].path).toEqual([]);
  });

  test('keeps reward snapshots from appending a replacement lesson', async () => {
    const playedLesson: LessonNode = {
      lesson_id: 'played-lesson',
      chapter_id: 'chapter-1',
      is_assessment: false,
      isPlayed: true,
    };
    const replacementLesson: LessonNode = {
      lesson_id: 'replacement-lesson',
      chapter_id: 'chapter-2',
      is_assessment: false,
      isPlayed: false,
    };

    const result = await ensurePlayableLearningPath({
      learningPath: buildLearningPath([buildCourse({ path: [playedLesson] })]),
      getCachedLesson: jest
        .fn()
        .mockResolvedValue({ id: playedLesson.lesson_id }),
      resolveNextLesson: jest.fn().mockResolvedValue(replacementLesson),
      options: {
        allowCourseSwitch: false,
        allowReplacementLesson: false,
      },
    });

    expect(result.updated).toBe(false);
    expect(result.currentCourse?.path).toEqual([playedLesson]);
  });
});
