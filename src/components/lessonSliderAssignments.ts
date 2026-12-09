import type { TableTypes } from '../common/constants';

type Assignment = TableTypes<'assignment'>;
type Lesson = TableTypes<'lesson'>;

export const matchLessonAssignments = (
  lessons: Lesson[],
  assignments: Assignment[],
): Array<Assignment | undefined> => {
  const byLesson = new Map<Assignment['lesson_id'], Assignment[]>();
  for (const assignment of assignments) {
    const matches = byLesson.get(assignment.lesson_id);
    if (matches) matches.push(assignment);
    else byLesson.set(assignment.lesson_id, [assignment]);
  }

  const nextIndexByLesson = new Map<Lesson['id'], number>();
  const usedAssignmentIds = new Set<Assignment['id']>();
  return lessons.map((lesson) => {
    if (!lesson) return undefined;
    const matches = byLesson.get(lesson.id);
    if (!matches) return undefined;

    let nextIndex = nextIndexByLesson.get(lesson.id) ?? 0;
    while (nextIndex < matches.length) {
      const match = matches[nextIndex++];
      if (usedAssignmentIds.has(match.id)) continue;
      nextIndexByLesson.set(lesson.id, nextIndex);
      usedAssignmentIds.add(match.id);
      return match;
    }
    nextIndexByLesson.set(lesson.id, nextIndex);
    return undefined;
  });
};
