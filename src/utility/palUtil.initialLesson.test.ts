import { ServiceConfig } from '../services/ServiceConfig';
import {
  CURRENT_PATHWAY_MODE,
  LEARNING_PATHWAY_MODE,
} from '../common/constants';
import { palUtil } from './palUtil';

const mockApi = {
  getCourse: jest.fn(),
  getSubject: jest.fn(),
  getDomainsBySubjectAndFramework: jest.fn(),
  getCompetenciesByDomainIds: jest.fn(),
  getOutcomesByCompetencyIds: jest.fn(),
  getSkillsByOutcomeIds: jest.fn(),
  getStudentClassesAndSchools: jest.fn(),
  getCoursesByGrade: jest.fn(),
  getSkillLessonsBySkillIds: jest.fn(),
  getLessonsBylessonIds: jest.fn(),
  getSkillRelationsByTargetIds: jest.fn(),
  getResultsBySkillIds: jest.fn(),
  getChaptersForCourse: jest.fn(),
  getLessonsForChapter: jest.fn(),
  getChapterByLesson: jest.fn(),
};

describe('PAL only initial lesson', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    jest
      .spyOn(ServiceConfig, 'getI')
      .mockReturnValue({ apiHandler: mockApi } as unknown as ServiceConfig);
    mockApi.getCourse.mockResolvedValue({
      id: 'course-1',
      subject_id: 'english',
      framework_id: 'framework-1',
      code: 'en',
    });
    mockApi.getSubject.mockResolvedValue({ name: 'English' });
    mockApi.getCoursesByGrade.mockResolvedValue([]);
    mockApi.getDomainsBySubjectAndFramework.mockResolvedValue([
      { id: 'domain-1' },
    ]);
    mockApi.getCompetenciesByDomainIds.mockResolvedValue([
      { id: 'competency-1' },
    ]);
    mockApi.getOutcomesByCompetencyIds.mockResolvedValue([
      { id: 'grade-1-outcome', grade_id: 'grade-1', sort_index: 1 },
      { id: 'grade-2-later', grade_id: 'grade-2', sort_index: 2 },
      { id: 'grade-2-first', grade_id: 'grade-2', sort_index: 1 },
    ]);
    mockApi.getSkillsByOutcomeIds.mockResolvedValue([
      {
        id: 'grade-1-skill',
        outcome_id: 'grade-1-outcome',
        difficulty: 0,
        sort_index: 1,
      },
      {
        id: 'grade-2-later-skill',
        outcome_id: 'grade-2-later',
        difficulty: 1,
        sort_index: 1,
      },
      {
        id: 'grade-2-first-skill',
        outcome_id: 'grade-2-first',
        difficulty: 2,
        sort_index: 1,
      },
    ]);
    mockApi.getSkillLessonsBySkillIds.mockImplementation(
      async (ids: string[]) => [
        { lesson_id: `${ids[0]}-later-lesson`, sort_index: 2 },
        { lesson_id: `${ids[0]}-lesson`, sort_index: 1 },
      ],
    );
    mockApi.getLessonsBylessonIds.mockImplementation(async (ids: string[]) =>
      ids.map((id) => ({ id, is_deleted: false })),
    );
    mockApi.getChaptersForCourse.mockResolvedValue([]);
    mockApi.getLessonsForChapter.mockResolvedValue([]);
    mockApi.getChapterByLesson.mockResolvedValue(undefined);
    mockApi.getSkillRelationsByTargetIds.mockResolvedValue([]);
    mockApi.getResultsBySkillIds.mockResolvedValue([]);
  });

  test('starts a linked Grade 2 student at the first Grade 2 outcome and skill', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [
        { id: 'other-class', grade_id: 'grade-1' },
        { id: 'active-class', grade_id: 'grade-2' },
      ],
      schools: [],
    });
    mockApi.getCoursesByGrade.mockResolvedValue([
      {
        id: 'grade-2-course',
        subject_id: 'english',
        framework_id: 'framework-2',
      },
    ]);

    const first = await palUtil.getInitialLessonForCourse(
      'student-1',
      'course-1',
      'active-class',
    );

    expect(first?.skill_id).toBe('grade-2-first-skill');
    expect(first?.lesson_id).toBe('grade-2-first-skill-lesson');
    expect(mockApi.getDomainsBySubjectAndFramework).toHaveBeenCalledWith(
      'english',
      'framework-2',
    );
    expect(mockApi.getSkillLessonsBySkillIds).toHaveBeenCalledWith(
      ['grade-2-first-skill'],
      undefined,
    );
  });

  test('starts an independent student at the lowest difficulty subject skill', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    const first = await palUtil.getInitialLessonForCourse(
      'student-2',
      'course-1',
    );

    expect(first?.skill_id).toBe('grade-1-skill');
    expect(first?.lesson_id).toBe('grade-1-skill-lesson');
    expect(mockApi.getDomainsBySubjectAndFramework).toHaveBeenCalledWith(
      'english',
      undefined,
    );
  });

  test('PAL only builds abilities from the whole subject across grade frameworks', async () => {
    localStorage.setItem(CURRENT_PATHWAY_MODE, LEARNING_PATHWAY_MODE.PAL_ONLY);

    await palUtil.buildAbilityStateAndGraphForCourse('student-3', 'course-1');

    expect(mockApi.getDomainsBySubjectAndFramework).toHaveBeenCalledWith(
      'english',
      undefined,
    );
    expect(mockApi.getResultsBySkillIds).toHaveBeenCalledWith('student-3', [
      'grade-1-skill',
      'grade-2-later-skill',
      'grade-2-first-skill',
    ]);
  });

  test('full adaptive keeps the existing framework-scoped ability graph', async () => {
    localStorage.setItem(
      CURRENT_PATHWAY_MODE,
      LEARNING_PATHWAY_MODE.FULL_ADAPTIVE,
    );

    await palUtil.buildAbilityStateAndGraphForCourse('student-4', 'course-1');

    expect(mockApi.getDomainsBySubjectAndFramework).toHaveBeenCalledWith(
      'english',
      'framework-1',
    );
  });

  test('switching graph scopes rebuilds old-mode abilities after a lesson', async () => {
    const studentId = 'student-scope-switch';
    localStorage.setItem(
      CURRENT_PATHWAY_MODE,
      LEARNING_PATHWAY_MODE.FULL_ADAPTIVE,
    );
    await palUtil.getAbilityStateAndGraph(studentId, 'course-1');

    localStorage.setItem(CURRENT_PATHWAY_MODE, LEARNING_PATHWAY_MODE.PAL_ONLY);
    await palUtil.updateAndGetAbilities({
      studentId,
      courseId: 'course-1',
      skillId: 'grade-1-skill',
      outcomes: [true],
    });

    localStorage.setItem(
      CURRENT_PATHWAY_MODE,
      LEARNING_PATHWAY_MODE.FULL_ADAPTIVE,
    );
    await palUtil.getAbilityStateAndGraph(studentId, 'course-1');

    expect(mockApi.getDomainsBySubjectAndFramework.mock.calls).toEqual([
      ['english', 'framework-1'],
      ['english', undefined],
      ['english', 'framework-1'],
    ]);
  });
});
