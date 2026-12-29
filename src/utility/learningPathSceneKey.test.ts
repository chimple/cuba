import {
  getLearningPathSceneKey,
  learningPathSceneKey,
} from './learningPathSceneKey';

const path = (pathId: string, played: boolean) =>
  JSON.stringify({
    courses: {
      currentCourseIndex: 0,
      courseList: [
        {
          course_id: 'course',
          path_id: pathId,
          path: [
            { lesson_id: 'repeated-lesson', isPlayed: played },
            { lesson_id: 'repeated-lesson', isPlayed: false },
          ],
        },
      ],
    },
  });

it('distinguishes different positions even when the lesson is repeated', () => {
  expect(getLearningPathSceneKey(path('path-a', true))).toBe(
    learningPathSceneKey('course', 1, 'repeated-lesson', 'path-a'),
  );
  expect(getLearningPathSceneKey(path('path-a', false))).not.toBe(
    getLearningPathSceneKey(path('path-a', true)),
  );
});

it('distinguishes a new path containing the same lesson at the same position', () => {
  expect(getLearningPathSceneKey(path('path-a', true))).not.toBe(
    getLearningPathSceneKey(path('path-b', true)),
  );
});

it.each([null, '', '{', '{}', 'null'])(
  'does not accept absent or invalid progress: %s',
  (value) => expect(getLearningPathSceneKey(value)).toBeNull(),
);
