import { ServiceConfig } from '../services/ServiceConfig';

export type InitialPalLesson = {
  lesson_id: string;
  skill_id: string;
  chapter_id?: string;
};

export async function getInitialPalLessonForCourse({
  studentId,
  courseId,
  classId,
  getLanguageCode,
  getChapterId,
}: {
  studentId: string;
  courseId: string;
  classId?: string;
  getLanguageCode: (courseId: string) => Promise<string | undefined>;
  getChapterId: (
    courseId: string,
    lessonId: string,
  ) => Promise<string | undefined>;
}): Promise<InitialPalLesson | undefined> {
  const api = ServiceConfig.getI().apiHandler;
  const course = await api.getCourse(courseId);
  if (!course?.subject_id || !course.framework_id) return undefined;

  const { classes } = await api.getStudentClassesAndSchools(studentId);
  const currentClass =
    classes.find((item) => item.id === classId) ?? classes[0];
  const gradeId = currentClass?.grade_id;
  const gradeCourses = gradeId ? await api.getCoursesByGrade(gradeId) : [];
  const matchingGradeCourses = gradeCourses.filter(
    (item) => item.subject_id === course.subject_id && !!item.framework_id,
  );
  const gradeCourse =
    matchingGradeCourses.find(
      (item) => item.curriculum_id === course.curriculum_id,
    ) ?? matchingGradeCourses[0];
  // The consolidated course may represent a different grade; use that grade's framework.
  const frameworkId = gradeCourse?.framework_id ?? course.framework_id;
  const domains = await api.getDomainsBySubjectAndFramework(
    course.subject_id,
    gradeId && gradeCourse ? frameworkId : undefined,
  );
  const competencies = await api.getCompetenciesByDomainIds(
    domains.map((domain) => domain.id),
  );
  const outcomes = await api.getOutcomesByCompetencyIds(
    competencies.map((competency) => competency.id),
  );
  if (!outcomes.length) return undefined;

  const gradeOutcomes = gradeId
    ? outcomes.filter((outcome) => outcome.grade_id === gradeId)
    : [];
  if (gradeId && !gradeOutcomes.length) return undefined;

  const sortIndex = (value: number | null | undefined) =>
    value ?? Number.MAX_SAFE_INTEGER;
  const rankedOutcomes = [...(gradeId ? gradeOutcomes : outcomes)].sort(
    (a, b) => sortIndex(a.sort_index) - sortIndex(b.sort_index),
  );
  const skills = await api.getSkillsByOutcomeIds(
    rankedOutcomes.map((outcome) => outcome.id),
  );
  const outcomeOrder = new Map(
    rankedOutcomes.map((outcome, index) => [outcome.id, index]),
  );
  const rankedSkills = [...skills].sort((a, b) =>
    gradeId
      ? (outcomeOrder.get(a.outcome_id) ?? Number.MAX_SAFE_INTEGER) -
          (outcomeOrder.get(b.outcome_id) ?? Number.MAX_SAFE_INTEGER) ||
        sortIndex(a.sort_index) - sortIndex(b.sort_index) ||
        a.difficulty - b.difficulty
      : a.difficulty - b.difficulty ||
        sortIndex(a.sort_index) - sortIndex(b.sort_index),
  );
  const languageCode = await getLanguageCode(courseId);
  for (const skill of rankedSkills) {
    const skillLessons = await api.getSkillLessonsBySkillIds(
      [skill.id],
      languageCode,
    );
    const orderedSkillLessons = [...skillLessons]
      .filter((item) => !!item.lesson_id)
      .sort((a, b) => sortIndex(a.sort_index) - sortIndex(b.sort_index));
    if (!orderedSkillLessons.length) continue;
    const availableLessons = await api.getLessonsBylessonIds(
      orderedSkillLessons.map((item) => item.lesson_id),
    );
    const availableLessonIds = new Set(
      (availableLessons ?? [])
        .filter((item) => !item.is_deleted)
        .map((item) => item.id),
    );
    const firstLesson = orderedSkillLessons.find((item) =>
      availableLessonIds.has(item.lesson_id),
    );
    if (!firstLesson) continue;
    const chapterId =
      (await getChapterId(
        gradeCourse?.id ?? courseId,
        firstLesson.lesson_id,
      )) ??
      (
        await api.getChapterByLesson(firstLesson.lesson_id, classId, studentId)
      )?.toString();
    return {
      lesson_id: firstLesson.lesson_id,
      skill_id: skill.id,
      chapter_id: chapterId,
    };
  }
  return undefined;
}
