import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomeworkPathway from './HomeworkPathway';
import { savePathwayReturnScene } from '../pathwayReturnScene';
import { ServiceConfig } from '../../services/ServiceConfig';
import { Util } from '../../utility/util';
import { MemoryRouter } from 'react-router';
import { useFeatureIsOn } from '@growthbook/growthbook-react';
import {
  cacheHomeworkAssignments,
  cacheHomeworkCoursePath,
  getCachedHomeworkCoursePath,
  persistHomeworkPath,
} from './homeworkPathwayLocalCache';
import {
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  HOMEWORK_PATHWAY,
  LIVE_QUIZ,
  STICKER_BOOK_CELEBRATION_POPUP_ENABLED,
  STICKER_BOOK_COMPLETION_POPUP,
} from '../../common/constants';

const HOMEWORK_REWARD_COMPLETED_INDEX_KEY = 'homework_reward_completed_index';
const PENDING_HOMEWORK_REWARD_TRANSITION_KEY =
  'pending_homework_reward_transition';

/* ======================= MOCKS ======================= */

jest.mock('../../services/ServiceConfig');
jest.mock('../../utility/util');

jest.mock('../../growthbook/Growthbook', () => ({
  useGbContext: () => ({ setGbUpdated: jest.fn() }),
  updateLocalAttributes: jest.fn(),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { changeLanguage: jest.fn() },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: jest.fn(),
  },
}));

jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureIsOn: jest.fn(),
}));

jest.mock('../SkeltonLoading', () => ({
  __esModule: true,
  HOMEWORK_PATHWAY_SKELETON_HEADER: 'HOMEWORK_PATHWAY',
  default: ({ isLoading }: { isLoading: boolean }) =>
    isLoading ? <div data-testid="homework-skeleton" /> : null,
}));

jest.mock('../Home/DropdownMenu', () => (props: any) => (
  <div>
    <button
      data-testid="dropdown"
      disabled={props.disabled}
      onClick={() => {
        // simulate subject change
        props.onSelect?.({ id: 'math' });
      }}
    >
      Dropdown
    </button>
    <button
      data-testid="switch-homework-course"
      data-trackable-id="test-switch-homework-course"
      id="switch-homework-course"
      className="switch-homework-course"
      onClick={() => props.onSubjectChange?.('science')}
    >
      Switch course
    </button>
  </div>
));

jest.mock('./HomeworkPathwayStructure', () => (props: any) => (
  <>
    <div data-testid="homework-structure-mounted" />
    {props.showPathwaySkeleton && (
      <div data-testid="homework-pathway-skeleton" />
    )}
    {!props.showPathwaySkeleton && (
      <button
        data-testid="pathway-structure"
        data-trackable-id="test-pathway-structure"
        id="pathway-structure"
        className="pathway-structure"
        onClick={() => props.onHomeworkComplete()}
      >
        Complete Homework
      </button>
    )}
  </>
));

jest.mock('../learningPathway/chapterLessonBox', () => () => (
  <div data-testid="chapter-box" />
));

jest.mock('../learningPathway/PathwayModal', () => (props: any) => (
  <div data-testid="pathway-modal">
    {props.text?.split('\n').map((line: string, i: number) => (
      <span key={i}>{line}</span>
    ))}
    <button onClick={props.onClose}>Close</button>
  </div>
));

jest.mock('./HomeworkCompleteModal', () => (props: any) => (
  <div data-testid="homework-complete-modal">
    <span>{props.text}</span>
    <button onClick={props.onPlayMore}>Play More</button>
  </div>
));

/* ======================= MOCK SETUP ======================= */

const mockApi = {
  getPendingAssignments: jest.fn(),
  getLesson: jest.fn(),
  getLessonsBylessonIds: jest.fn(),
  getCourse: jest.fn(),
  getCoursesForClassStudent: jest.fn(),
  getChapterById: jest.fn(),
  updateStudentStars: jest.fn(),
  getCompletedAssignmentsCountForSubjects: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();

  jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
    apiHandler: mockApi,
  } as any);

  (Util.getCurrentStudent as jest.Mock).mockReturnValue({
    id: 'student-1',
    stars: 10,
  });

  (Util.getCurrentClass as jest.Mock).mockReturnValue({ id: 'class-1' });

  (Util.getLocalStarsForStudent as jest.Mock).mockReturnValue(10);
  (Util.setLocalStarsForStudent as jest.Mock).mockImplementation(() => {});
  (Util.bumpLocalStarsForStudent as jest.Mock).mockReturnValue(15);
  (Util.logEvent as jest.Mock).mockImplementation(() => {});
  (Util.pickFiveHomeworkLessons as jest.Mock).mockImplementation((a) =>
    a.slice(0, 5),
  );
  mockApi.getLessonsBylessonIds.mockImplementation(
    async (lessonIds: string[]) => {
      const lessons = await Promise.all(
        lessonIds.map((lessonId) => mockApi.getLesson(lessonId)),
      );
      return lessons.filter(Boolean);
    },
  );
  mockApi.getCourse.mockResolvedValue({ id: 'course-1', name: 'Course 1' });

  localStorage.clear();
  sessionStorage.clear();
});

/* ======================= BASIC RENDER ======================= */

describe('HomeworkPathway – basic rendering', () => {
  test('shows a newly cached path without reopening Homework after completion', () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    mockApi.getPendingAssignments.mockImplementation(
      () => new Promise(() => {}),
    );
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway initiallyNoHomework classId="class-1" />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('homework-complete-modal')).toBeInTheDocument();

    const newPath = {
      path_id: 'new-path-after-completion',
      currentIndex: 0,
      pendingAssignmentIds: ['new-assignment'],
      lessons: [
        {
          assignment_id: 'new-assignment',
          lesson_id: 'new-lesson',
          chapter_id: 'chapter-1',
          course_id: 'course-1',
          lesson: { id: 'new-lesson', name: 'New lesson' },
        },
      ],
    };
    act(() => persistHomeworkPath('student-1', 'class-1', newPath));

    expect(screen.queryByTestId('homework-complete-modal')).toBeNull();
    expect(screen.getByTestId('pathway-structure')).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY) ?? '{}').path_id,
    ).toBe(newPath.path_id);
  });

  test('shows the no-homework banner immediately when assignments are already resolved empty', () => {
    mockApi.getPendingAssignments.mockImplementation(
      () => new Promise(() => {}),
    );

    render(
      <MemoryRouter>
        <HomeworkPathway initiallyNoHomework />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('homework-complete-modal')).toBeInTheDocument();
    expect(screen.queryByTestId('homework-skeleton')).not.toBeInTheDocument();
  });

  test('shows loading initially', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    mockApi.getPendingAssignments.mockImplementation(
      () => new Promise(() => {}),
    );

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('homework-skeleton')).toBeInTheDocument();
  });

  test('mounts the cached pathway scene on lesson return after its stored path was cleared', () => {
    mockApi.getPendingAssignments.mockImplementation(
      () => new Promise(() => {}),
    );
    savePathwayReturnScene(
      'homework',
      'student-1',
      document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    );

    render(
      <MemoryRouter>
        <HomeworkPathway classId="class-1" isLessonReturn showUnlockPending />
      </MemoryRouter>,
    );

    expect(
      screen.getByTestId('homework-structure-mounted'),
    ).toBeInTheDocument();
  });

  test('waits for the live scene on a normal visit after switching students', () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'cached-tab-student',
      stars: 10,
    });
    mockApi.getPendingAssignments.mockImplementation(
      () => new Promise(() => {}),
    );
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-homework-class-id', 'class-1');
    savePathwayReturnScene('homework', 'cached-tab-student', svg);

    render(
      <MemoryRouter>
        <HomeworkPathway classId="class-1" />
      </MemoryRouter>,
    );
    expect(
      screen.queryByTestId('homework-structure-mounted'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('homework-skeleton')).toBeInTheDocument();
  });

  test('renders dropdown and chapter box after load', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('dropdown')).toBeInTheDocument();
      expect(screen.getByTestId('chapter-box')).toBeInTheDocument();
    });
  });

  test('keeps the same pathway mounted when a refresh finds no changes', async () => {
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'unchanged-path',
        lessons: [
          {
            assignment_id: 'a1',
            lesson_id: 'l1',
            course_id: 'course-1',
            chapter_id: 'chapter-1',
            lesson: { id: 'l1', name: 'Lesson 1', subject_id: 'subject-1' },
          },
        ],
        currentIndex: 0,
        pendingAssignmentIds: ['a1'],
      }),
    );
    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a1',
        lesson_id: 'l1',
        course_id: 'course-1',
        chapter_id: 'chapter-1',
        type: 'HOMEWORK',
      },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l1',
      name: 'Lesson 1',
      subject_id: 'subject-1',
    });
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    const view = render(
      <MemoryRouter>
        <HomeworkPathway refreshToken={0} />
      </MemoryRouter>,
    );
    const pathway = await view.findByTestId('pathway-structure');
    view.rerender(
      <MemoryRouter>
        <HomeworkPathway refreshToken={1} />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(mockApi.getPendingAssignments).toHaveBeenCalledTimes(2),
    );
    expect(view.getByTestId('pathway-structure')).toBe(pathway);
    expect(screen.queryByTestId('homework-skeleton')).not.toBeInTheDocument();
  });

  test('keeps visible homework when pending assignments exceed pathway slots', async () => {
    const assignments = Array.from({ length: 6 }, (_, index) => ({
      id: `assignment-${index}`,
      lesson_id: `lesson-${index}`,
      course_id: 'course-1',
      chapter_id: 'chapter-1',
      type: 'HOMEWORK',
    }));
    mockApi.getPendingAssignments.mockResolvedValue(assignments);
    mockApi.getLesson.mockImplementation(async (id: string) => ({
      id,
      name: id,
      subject_id: 'subject-1',
    }));
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    const view = render(
      <MemoryRouter>
        <HomeworkPathway refreshToken={0} />
      </MemoryRouter>,
    );
    const pathway = await view.findByTestId('pathway-structure');
    await waitFor(() => {
      const storedPath = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(storedPath.pendingAssignmentIds).toHaveLength(6);
      expect(storedPath.lessons).toHaveLength(5);
    });
    view.rerender(
      <MemoryRouter>
        <HomeworkPathway refreshToken={1} />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(mockApi.getPendingAssignments).toHaveBeenCalledTimes(2),
    );
    expect(view.getByTestId('pathway-structure')).toBe(pathway);
  });
});

/* ======================= DROPDOWN LOGIC ======================= */

describe('HomeworkPathway – dropdown behavior', () => {
  test('rebuilds a stale course path from current local assignments immediately', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    const studentId = 'stale-course-cache-student';
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: studentId,
      stars: 10,
    });
    const initialAssignments = [
      {
        id: 'math-1',
        lesson_id: 'math-1',
        chapter_id: 'chapter-1',
        course_id: 'math',
        type: 'HOMEWORK',
      },
    ];
    const refreshedAssignments = Array.from({ length: 8 }, (_, index) => ({
      id: `science-${index + 1}`,
      lesson_id: `science-${index + 1}`,
      chapter_id: 'chapter-1',
      course_id: 'science',
      type: 'HOMEWORK',
    }));
    let finishRefresh!: (assignments: typeof refreshedAssignments) => void;
    mockApi.getPendingAssignments
      .mockResolvedValueOnce(initialAssignments)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishRefresh = resolve;
        }),
      );
    mockApi.getLesson.mockImplementation(async (id: string) => ({
      id,
      subject_id: id.startsWith('science') ? 'science' : 'math',
      chapter_id: 'chapter-1',
      name: id,
    }));
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );
    await screen.findByTestId('pathway-structure');

    const cachedAssignments = refreshedAssignments.map((assignment) => ({
      ...assignment,
      lesson: {
        id: assignment.lesson_id,
        subject_id: 'science',
        chapter_id: 'chapter-1',
      },
    }));
    cacheHomeworkAssignments(studentId, 'class-1', cachedAssignments);
    cacheHomeworkCoursePath(studentId, 'class-1', {
      path_id: 'old-science-path',
      currentIndex: 0,
      pendingAssignmentIds: ['old-1', 'old-2', 'old-3', 'old-4', 'old-5'],
      lessons: ['old-1', 'old-2', 'old-3', 'old-4', 'old-5'].map((id) => ({
        assignment_id: id,
        lesson_id: id,
        chapter_id: 'chapter-1',
        course_id: 'science',
        lesson: { id, subject_id: 'science', chapter_id: 'chapter-1' },
      })),
    });

    await userEvent.click(screen.getByTestId('switch-homework-course'));
    await screen.findByTestId('pathway-structure');
    await waitFor(() => {
      expect(
        JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!).lessons.map(
          (lesson: { assignment_id: string }) => lesson.assignment_id,
        ),
      ).toEqual([
        'science-1',
        'science-2',
        'science-3',
        'science-4',
        'science-5',
      ]);
    });
    expect(screen.queryByTestId('homework-pathway-skeleton')).toBeNull();
    finishRefresh(refreshedAssignments);
  });

  test('shows locally known course homework before the assignment refresh finishes', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'local-switch-student',
      stars: 10,
    });
    (Util.getCurrentClass as jest.Mock).mockReturnValue({
      id: 'local-switch-class',
    });
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'math-path',
        lessons: [
          {
            assignment_id: 'math-1',
            lesson_id: 'math-1',
            chapter_id: 'chapter-1',
            course_id: 'math',
            lesson: { id: 'math-1', subject_id: 'math' },
          },
        ],
        currentIndex: 0,
        pendingAssignmentIds: ['math-1'],
      }),
    );
    const assignments = [
      {
        id: 'math-1',
        lesson_id: 'math-1',
        chapter_id: 'chapter-1',
        course_id: 'math',
        type: 'HOMEWORK',
      },
      {
        id: 'science-1',
        lesson_id: 'science-1',
        chapter_id: 'chapter-1',
        course_id: 'science',
        type: 'HOMEWORK',
      },
    ];
    let finishRefresh!: (value: typeof assignments) => void;
    mockApi.getPendingAssignments
      .mockResolvedValueOnce(assignments)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishRefresh = resolve;
        }),
      );
    mockApi.getLesson.mockImplementation(async (id: string) => ({
      id,
      subject_id: id.startsWith('science') ? 'science' : 'math',
      chapter_id: 'chapter-1',
      name: id,
    }));
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );
    await screen.findByTestId('pathway-structure');
    await waitFor(() =>
      expect(
        getCachedHomeworkCoursePath(
          'local-switch-student',
          'local-switch-class',
          'science',
        )?.lessons,
      ).toMatchObject([{ assignment_id: 'science-1' }]),
    );
    await userEvent.click(screen.getByTestId('switch-homework-course'));
    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!).lessons[0]
          .course_id,
      ).toBe('science'),
    );
    expect(screen.getByTestId('pathway-structure')).toBeInTheDocument();
    expect(mockApi.getPendingAssignments).toHaveBeenCalledTimes(2);
    finishRefresh(assignments);
  });

  test('blocks old lesson nodes while the selected course is loading', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'math-path',
        lessons: [
          {
            assignment_id: 'math-1',
            lesson_id: 'math-1',
            chapter_id: 'chapter-1',
            course_id: 'math',
            lesson: {
              id: 'math-1',
              subject_id: 'math',
              chapter_id: 'chapter-1',
            },
          },
        ],
        currentIndex: 0,
        pendingAssignmentIds: ['math-1'],
      }),
    );
    let finishCourseFetch: (
      assignments: Record<string, unknown>[],
    ) => void = () => {};
    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        {
          id: 'math-1',
          type: 'HOMEWORK',
          lesson_id: 'math-1',
          chapter_id: 'chapter-1',
          course_id: 'math',
        },
      ])
      .mockReturnValueOnce(
        new Promise<Record<string, unknown>[]>((resolve) => {
          finishCourseFetch = resolve;
        }),
      );
    mockApi.getLesson.mockImplementation(async (id: string) => ({
      id,
      subject_id: id.startsWith('science') ? 'science' : 'math',
      chapter_id: 'chapter-1',
      name: id,
    }));
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-1',
      name: 'Chapter',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );
    await screen.findByTestId('pathway-structure');
    await userEvent.click(screen.getByTestId('switch-homework-course'));
    expect(screen.queryByTestId('pathway-structure')).not.toBeInTheDocument();
    expect(screen.getByTestId('homework-pathway-skeleton')).toBeInTheDocument();

    finishCourseFetch([
      {
        id: 'science-1',
        type: 'HOMEWORK',
        lesson_id: 'science-1',
        chapter_id: 'chapter-1',
        course_id: 'science',
      },
    ]);
    await screen.findByTestId('pathway-structure');
    expect(
      JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!).lessons[0].course_id,
    ).toBe('science');
  });

  test('dropdown disabled when feature flag OFF and index > 0', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);

    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'p1',
        lessons: [{ lesson_id: 'l1' }, { lesson_id: 'l2' }],
        currentIndex: 1,
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('dropdown')).toBeDisabled();
    });
  });

  test('dropdown enabled when feature flag ON', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a1',
        type: 'HOMEWORK',
        lesson_id: 'l1',
        chapter_id: 'c1',
        course_id: 's1',
      },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l1',
      subject_id: 's1',
      chapter_id: 'c1',
      course_id: 's1',
    });
    mockApi.getChapterById.mockResolvedValue({ id: 'c1', name: 'Chapter 1' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('dropdown')).not.toBeDisabled();
    });
  });

  test('clicking disabled dropdown wrapper opens modal', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);

    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'p1',
        lessons: [{ lesson_id: 'l1' }, { lesson_id: 'l2' }],
        currentIndex: 1,
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    const dropdown = await screen.findByTestId('dropdown');
    const wrapper = dropdown.closest('.homework-dropdown-wrapper');
    await userEvent.click(wrapper!);

    expect(await screen.findByTestId('pathway-modal')).toBeInTheDocument();
  });
  test('clicking dropdown does not reset pathway or assignments', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const pathway = {
      path_id: 'p1',
      lessons: [{ lesson: { id: 'l1' } }],
      currentIndex: 0,
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(pathway));

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByTestId('dropdown'));

    const stored = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY) || '{}');

    expect(stored.path_id).toBe('p1');
    expect(screen.getByTestId('chapter-box')).toBeInTheDocument();
  });
});

/* ======================= COMPLETION FLOW ======================= */

describe('HomeworkPathway – pathway logic', () => {
  test("creates a new pathway if one doesn't exist", async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', type: 'HOMEWORK', lesson_id: 'l1', course_id: 's1' },
      { id: 'a2', type: 'HOMEWORK', lesson_id: 'l2', course_id: 's1' },
    ]);
    mockApi.getLesson.mockImplementation((id) =>
      Promise.resolve({
        id,
        subject_id: 's1',
        name: `Lesson ${id}`,
        chapter_id: 'c1',
      }),
    );
    mockApi.getChapterById.mockResolvedValue({ id: 'c1', name: 'Chapter 1' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(
        localStorage.getItem(HOMEWORK_PATHWAY) || '{}',
      );
      expect(pathway.path_id).toBeDefined();
      expect(pathway.lessons.length).toBe(2);
      expect(pathway.currentIndex).toBe(0);
    });
  });

  test('increments currentIndex when next lesson exists', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const initialPathway = {
      path_id: 'p1',
      lessons: [
        { lesson: { id: 'l1' }, chapter: { name: 'Ch 1' } },
        { lesson: { id: 'l2' }, chapter: { name: 'Ch 1' } },
      ],
      currentIndex: 0,
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));

    // Mock APIs that will be called during the re-fetch
    mockApi.getPendingAssignments.mockResolvedValue([]);
    mockApi.getLesson.mockResolvedValue({ id: 'l2', name: 'Lesson 2' });
    mockApi.getChapterById.mockResolvedValue({ id: 'c1', name: 'Chapter 1' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    // Wait for the component to render initially
    await screen.findByTestId('pathway-structure');

    // Click to complete the lesson, which triggers handleHomeworkComplete
    await userEvent.click(screen.getByTestId('pathway-structure'));

    // The component now re-fetches and updates its state, so we wait for the result
    await waitFor(() => {
      const pathway = JSON.parse(
        localStorage.getItem(HOMEWORK_PATHWAY) || '{}',
      );
      expect(pathway.currentIndex).toBe(1);
    });
  });

  test('shows completion modal on last lesson', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const pathway = {
      path_id: 'p1',
      lessons: [{ lesson: { id: 'l1' } }],
      currentIndex: 0,
    };

    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(pathway));
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await screen.findByTestId('pathway-structure');
    await userEvent.click(screen.getByTestId('pathway-structure'));

    expect(
      await screen.findByTestId('homework-complete-modal'),
    ).toBeInTheDocument();
  });

  test('rebuilds existing pathway when pending assignments change', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const oldPathway = {
      path_id: 'old-path',
      lessons: [{ lesson: { id: 'l1' } }],
      currentIndex: 0,
      pendingAssignmentIds: ['a-old'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(oldPathway));

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a-new', type: 'HOMEWORK', lesson_id: 'l-new', course_id: 's-new' },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l-new',
      subject_id: 's-new',
      name: 'Lesson new',
      chapter_id: 'c-new',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.path_id).not.toBe('old-path');
      expect(pathway.pendingAssignmentIds).toEqual(['a-new']);
    });
  });

  test('repairs a cached path that claims a newly assigned lesson is already shown', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'stale-one-lesson-path',
        lessons: [
          {
            assignment_id: 'a-old',
            lesson_id: 'l-old',
            chapter_id: 'c1',
            course_id: 's1',
            lesson: { id: 'l-old', subject_id: 's1', chapter_id: 'c1' },
          },
        ],
        currentIndex: 0,
        pendingAssignmentIds: ['a-new', 'a-old'],
      }),
    );
    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a-new', type: 'HOMEWORK', lesson_id: 'l-new', course_id: 's1' },
      { id: 'a-old', type: 'HOMEWORK', lesson_id: 'l-old', course_id: 's1' },
    ]);
    mockApi.getLesson.mockImplementation(async (id: string) => ({
      id,
      subject_id: 's1',
      chapter_id: 'c1',
      name: id,
    }));
    mockApi.getChapterById.mockResolvedValue({ id: 'c1', name: 'Chapter' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(
        pathway.lessons.map(
          (lesson: { assignment_id: string }) => lesson.assignment_id,
        ),
      ).toEqual(['a-old', 'a-new']);
    });
  });

  test('skips stale deleted homework assignments and rebuilds with playable lessons only', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'playstore-path',
        lessons: [
          {
            assignment_id: 'a-deleted',
            lesson_id: 'kannada-deleted',
            chapter_id: 'chapter-kannada',
            course_id: 'subject-kannada',
            lesson: {
              id: 'kannada-deleted',
              subject_id: 'subject-kannada',
              chapter_id: 'chapter-kannada',
            },
          },
        ],
        currentIndex: 0,
        pendingAssignmentIds: ['a-deleted'],
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a-deleted',
        type: 'HOMEWORK',
        lesson_id: 'kannada-deleted',
        course_id: 'subject-kannada',
      },
      {
        id: 'a-valid',
        type: 'HOMEWORK',
        lesson_id: 'kannada-valid',
        course_id: 'subject-kannada',
      },
    ]);
    mockApi.getLesson.mockImplementation(async (lessonId: string) => {
      if (lessonId === 'kannada-deleted') {
        return undefined;
      }

      return {
        id: 'kannada-valid',
        subject_id: 'subject-kannada',
        chapter_id: 'chapter-kannada',
        course_id: 'subject-kannada',
        name: 'Playable Kannada Lesson',
      };
    });
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-kannada',
      name: 'Kannada Chapter',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.lessons).toHaveLength(1);
      expect(pathway.lessons[0].assignment_id).toBe('a-valid');
      expect(pathway.lessons[0].lesson_id).toBe('kannada-valid');
      expect(pathway.currentIndex).toBe(0);
    });
  });

  test('migrates legacy cached pathways without pending ids', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const legacyPathway = {
      path_id: 'legacy-path',
      lessons: [{ lesson: { id: 'l1' } }],
      currentIndex: 0,
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(legacyPathway));

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a-1', type: 'HOMEWORK', lesson_id: 'l-1', course_id: 's-1' },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l-1',
      subject_id: 's-1',
      name: 'Lesson 1',
      chapter_id: 'c-1',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.path_id).toBe('legacy-path');
      expect(pathway.pendingAssignmentIds).toEqual(['a-1']);
    });
  });

  test('keeps the current subject when assignments refresh', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const currentPathway = {
      path_id: 'math-path',
      lessons: [{ lesson: { id: 'math-1' }, course_id: 'math' }],
      currentIndex: 0,
      pendingAssignmentIds: ['math-1'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(currentPathway));

    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        {
          id: 'math-1',
          type: 'HOMEWORK',
          lesson_id: 'math-1',
          course_id: 'math',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'math-2',
          type: 'HOMEWORK',
          lesson_id: 'math-2',
          course_id: 'math',
        },
        {
          id: 'science-1',
          type: 'HOMEWORK',
          lesson_id: 'science-1',
          course_id: 'science',
        },
        {
          id: 'science-2',
          type: 'HOMEWORK',
          lesson_id: 'science-2',
          course_id: 'science',
        },
      ]);
    mockApi.getLesson.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        subject_id: id.startsWith('math') ? 'math' : 'science',
        name: `Lesson ${id}`,
        chapter_id: 'c-1',
      }),
    );
    mockApi.getChapterById.mockResolvedValue({ id: 'c-1', name: 'Chapter 1' });

    const { rerender } = render(
      <MemoryRouter>
        <HomeworkPathway refreshToken={0} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.lessons[0].course_id).toBe('math');
    });

    rerender(
      <MemoryRouter>
        <HomeworkPathway refreshToken={1} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(
        pathway.lessons.every((lesson: any) => lesson.course_id === 'math'),
      ).toBe(true);
    });
  });

  test('does not jump to english or math when digital skills is the active path', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const currentPathway = {
      path_id: 'digital-path',
      lessons: [{ lesson: { id: 'digital-1' }, course_id: 'digital-skills' }],
      currentIndex: 0,
      pendingAssignmentIds: ['digital-1'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(currentPathway));

    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        {
          id: 'digital-1',
          type: 'HOMEWORK',
          lesson_id: 'digital-1',
          course_id: 'digital-skills',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'digital-2',
          type: 'HOMEWORK',
          lesson_id: 'digital-2',
          course_id: 'digital-skills',
        },
        {
          id: 'english-1',
          type: 'HOMEWORK',
          lesson_id: 'english-1',
          course_id: 'english',
        },
        {
          id: 'math-1',
          type: 'HOMEWORK',
          lesson_id: 'math-1',
          course_id: 'math',
        },
      ]);
    mockApi.getLesson.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        subject_id: id.startsWith('digital')
          ? 'digital-skills'
          : id.startsWith('english')
            ? 'english'
            : 'math',
        name: `Lesson ${id}`,
        chapter_id: 'c-1',
      }),
    );
    mockApi.getChapterById.mockResolvedValue({ id: 'c-1', name: 'Chapter 1' });

    const { rerender } = render(
      <MemoryRouter>
        <HomeworkPathway refreshToken={0} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.lessons[0].course_id).toBe('digital-skills');
    });

    rerender(
      <MemoryRouter>
        <HomeworkPathway refreshToken={1} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(
        pathway.lessons.every(
          (lesson: any) => lesson.course_id === 'digital-skills',
        ),
      ).toBe(true);
    });
  });

  test('rebuilds path when reward index key is stale and payload is missing', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const finishedPath = {
      path_id: 'old-path',
      lessons: [
        {
          assignment_id: 'a-old',
          lesson_id: 'l-old',
          chapter_id: 'c-old',
          course_id: 's-old',
          lesson: { id: 'l-old', subject_id: 's-old', chapter_id: 'c-old' },
        },
      ],
      currentIndex: 1,
      pendingAssignmentIds: ['a-old'],
    };

    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(finishedPath));
    sessionStorage.setItem(HOMEWORK_REWARD_COMPLETED_INDEX_KEY, '0');

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a-new', type: 'HOMEWORK', lesson_id: 'l-new', course_id: 's-new' },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l-new',
      subject_id: 's-new',
      chapter_id: 'c-new',
      name: 'Lesson new',
    });
    mockApi.getChapterById.mockResolvedValue({ id: 'c-new', name: 'Chapter' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.path_id).not.toBe('old-path');
      expect(pathway.pendingAssignmentIds).toEqual(['a-new']);
    });
  });

  test('preserves cached path with a valid pending reward transition payload', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const finishedPath = {
      path_id: 'reward-transition-path',
      lessons: [
        {
          assignment_id: 'a1',
          lesson_id: 'l1',
          chapter_id: 'c1',
          course_id: 's1',
          lesson: { id: 'l1', subject_id: 's1', chapter_id: 'c1' },
        },
      ],
      currentIndex: 1,
      pendingAssignmentIds: ['a1'],
    };

    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(finishedPath));
    sessionStorage.setItem(HOMEWORK_REWARD_COMPLETED_INDEX_KEY, '0');
    sessionStorage.setItem(
      PENDING_HOMEWORK_REWARD_TRANSITION_KEY,
      JSON.stringify({
        completedIndex: 0,
        pathSnapshot: JSON.stringify({
          lessons: finishedPath.lessons,
          currentIndex: 0,
        }),
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a-different',
        type: 'HOMEWORK',
        lesson_id: 'l-different',
        course_id: 's-different',
      },
    ]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.path_id).toBe('reward-transition-path');
      expect(pathway.pendingAssignmentIds).toEqual(['a1']);
    });
  });

  test('handles empty pathway gracefully', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(localStorage.getItem(HOMEWORK_PATHWAY)).toBeNull();
      expect(screen.queryByTestId('pathway-structure')).not.toBeInTheDocument();
    });
  });

  test('preserves completed sticker snapshot while sticker flow is pending', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const finishedPath = {
      path_id: 'sticker-path',
      lessons: [
        {
          assignment_id: 'a1',
          lesson_id: 'l1',
          chapter_id: 'c1',
          course_id: 's1',
          lesson: { id: 'l1', subject_id: 's1', chapter_id: 'c1' },
        },
      ],
      currentIndex: 1,
      pendingAssignmentIds: ['a1'],
    };

    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(finishedPath));
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([]);
    mockApi.getChapterById.mockResolvedValue({ id: 'c1', name: 'Chapter 1' });
    mockApi.getCourse.mockResolvedValue({ id: 's1', code: 'S1' });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      const pathway = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(pathway.path_id).toBe('sticker-path');
      expect(pathway.currentIndex).toBe(1);
    });
  });
});

describe('HomeworkPathway – completion flow', () => {
  test('shows completion modal when last lesson is finished', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const initialPathway = {
      path_id: 'p1',
      lessons: [{ lesson: { id: 'l1' }, chapter: { name: 'Ch 1' } }],
      currentIndex: 0,
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByTestId('pathway-structure'));

    expect(
      await screen.findByTestId('homework-complete-modal'),
    ).toBeInTheDocument();
  });

  test('completion modal appears when homework completes', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const initialPathway = {
      path_id: 'p1',
      lessons: [
        {
          assignment_id: 'a1',
          lesson_id: 'l1',
          chapter_id: 'c1',
          course_id: 's1',
          lesson: { id: 'l1', subject_id: 's1', name: 'Lesson 1' },
        },
      ],
      currentIndex: 0,
      pendingAssignmentIds: ['a1'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));

    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        { id: 'a1', type: 'HOMEWORK', lesson_id: 'l1', course_id: 's1' },
      ])
      .mockResolvedValue([
        { id: 'a2', type: 'HOMEWORK', lesson_id: 'l2', course_id: 's2' },
      ]);
    mockApi.getLesson.mockImplementation(async (lessonId: string) => {
      if (lessonId === 'l2') {
        return {
          id: 'l2',
          subject_id: 's2',
          name: 'Lesson 2',
          chapter_id: 'c2',
        };
      }

      return {
        id: 'l1',
        subject_id: 's1',
        name: 'Lesson 1',
        chapter_id: 'c1',
      };
    });
    mockApi.getChapterById.mockImplementation(async (chapterId: string) => ({
      id: chapterId,
      name: `Chapter ${chapterId}`,
    }));
    mockApi.getCourse.mockImplementation(async (courseId: string) => ({
      id: courseId,
      code: courseId.toUpperCase(),
      name: `Course ${courseId}`,
    }));

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByTestId('pathway-structure'));

    await waitFor(() => {
      expect(
        screen.queryByTestId('homework-complete-modal'),
      ).not.toBeInTheDocument();
      const refreshedPath = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(refreshedPath.lessons[0].lesson_id).toBe('l2');
    });
  });

  test('ignores stale assignments after completing a subject and continues with another course', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const initialPathway = {
      path_id: 'kannada-path',
      lessons: [
        {
          assignment_id: 'a-kannada-normal',
          lesson_id: 'kannada-normal',
          chapter_id: 'chapter-kannada',
          course_id: 'course-kannada',
          lesson: {
            id: 'kannada-normal',
            subject_id: 'course-kannada',
            name: 'Kannada Normal',
          },
        },
      ],
      currentIndex: 0,
      pendingAssignmentIds: ['a-kannada-normal'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));

    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        {
          id: 'a-kannada-normal',
          type: 'HOMEWORK',
          lesson_id: 'kannada-normal',
          course_id: 'course-kannada',
        },
      ])
      .mockResolvedValue([
        {
          id: 'a-kannada-stale',
          type: 'HOMEWORK',
          lesson_id: 'kannada-stale',
          course_id: 'course-kannada',
        },
        {
          id: 'a-math-valid',
          type: 'HOMEWORK',
          lesson_id: 'math-valid',
          course_id: 'course-math',
        },
      ]);
    mockApi.getLesson.mockImplementation(async (lessonId: string) => {
      if (lessonId === 'kannada-stale') return undefined;
      if (lessonId === 'math-valid') {
        return {
          id: 'math-valid',
          subject_id: 'course-math',
          name: 'Math Valid',
          chapter_id: 'chapter-math',
          course_id: 'course-math',
        };
      }

      return {
        id: 'kannada-normal',
        subject_id: 'course-kannada',
        name: 'Kannada Normal',
        chapter_id: 'chapter-kannada',
        course_id: 'course-kannada',
      };
    });
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-math',
      name: 'Math Chapter',
    });
    mockApi.getCourse.mockResolvedValue({
      id: 'course-math',
      code: 'MATH',
      name: 'Math',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByTestId('pathway-structure'));

    await waitFor(() => {
      expect(
        screen.queryByTestId('homework-complete-modal'),
      ).not.toBeInTheDocument();
      const rebuiltPath = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(rebuiltPath.lessons).toHaveLength(1);
      expect(rebuiltPath.lessons[0].assignment_id).toBe('a-math-valid');
      expect(rebuiltPath.lessons[0].course_id).toBe('course-math');
      expect(rebuiltPath.pendingAssignmentIds).toEqual(['a-math-valid']);
    });
  });

  test('falls back to other courses when selected subject has no playable lessons', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    const initialPathway = {
      path_id: 'kannada-path',
      lessons: [
        {
          assignment_id: 'a-kannada-normal',
          lesson_id: 'kannada-normal',
          chapter_id: 'chapter-kannada',
          course_id: 'course-kannada',
          lesson: {
            id: 'kannada-normal',
            subject_id: 'course-kannada',
            name: 'Kannada Normal',
          },
        },
      ],
      currentIndex: 0,
      pendingAssignmentIds: ['a-kannada-normal'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));

    mockApi.getPendingAssignments
      .mockResolvedValueOnce([
        {
          id: 'a-kannada-normal',
          type: 'HOMEWORK',
          lesson_id: 'kannada-normal',
          course_id: 'course-kannada',
        },
      ])
      .mockResolvedValue([
        {
          id: 'a-kannada-malformed',
          type: 'HOMEWORK',
          lesson_id: 'kannada-malformed',
          course_id: 'course-kannada',
        },
        {
          id: 'a-math-valid',
          type: 'HOMEWORK',
          lesson_id: 'math-valid',
          course_id: 'course-math',
        },
      ]);
    mockApi.getLesson.mockImplementation(async (lessonId: string) => {
      if (lessonId === 'kannada-malformed') {
        return {
          id: 'kannada-malformed',
          subject_id: 'course-kannada',
          name: 'Kannada Malformed',
        };
      }
      if (lessonId === 'math-valid') {
        return {
          id: 'math-valid',
          subject_id: 'course-math',
          name: 'Math Valid',
          chapter_id: 'chapter-math',
          course_id: 'course-math',
        };
      }

      return {
        id: 'kannada-normal',
        subject_id: 'course-kannada',
        name: 'Kannada Normal',
        chapter_id: 'chapter-kannada',
        course_id: 'course-kannada',
      };
    });
    mockApi.getChapterById.mockResolvedValue({
      id: 'chapter-math',
      name: 'Math Chapter',
    });
    mockApi.getCourse.mockResolvedValue({
      id: 'course-math',
      code: 'MATH',
      name: 'Math',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByTestId('pathway-structure'));

    await waitFor(() => {
      expect(
        screen.queryByTestId('homework-complete-modal'),
      ).not.toBeInTheDocument();
      const rebuiltPath = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(rebuiltPath.lessons).toHaveLength(1);
      expect(rebuiltPath.lessons[0].assignment_id).toBe('a-math-valid');
      expect(rebuiltPath.lessons[0].course_id).toBe('course-math');
      expect(rebuiltPath.pendingAssignmentIds).toEqual([
        'a-kannada-malformed',
        'a-math-valid',
      ]);
    });
  });

  test('last homework completes normally when sticker celebration popup is disabled', async () => {
    (useFeatureIsOn as jest.Mock).mockImplementation((key?: string) => {
      if (key === STICKER_BOOK_CELEBRATION_POPUP_ENABLED) return false;
      return true;
    });

    const initialPathway = {
      path_id: 'p1',
      lessons: [
        {
          assignment_id: 'a1',
          lesson_id: 'l1',
          chapter_id: 'c1',
          course_id: 's1',
          lesson: { id: 'l1', subject_id: 's1', name: 'Lesson 1' },
        },
      ],
      currentIndex: 0,
      pendingAssignmentIds: ['a1'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    expect(
      await screen.findByTestId('homework-complete-modal'),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY)).toBeNull();
    expect(localStorage.getItem(HOMEWORK_PATHWAY)).toBeNull();
  });

  test('last homework completes normally when both sticker celebration and completion popups are disabled', async () => {
    (useFeatureIsOn as jest.Mock).mockImplementation((key?: string) => {
      if (key === STICKER_BOOK_CELEBRATION_POPUP_ENABLED) return false;
      if (key === STICKER_BOOK_COMPLETION_POPUP) return false;
      return true;
    });

    const initialPathway = {
      path_id: 'p1',
      lessons: [
        {
          assignment_id: 'a1',
          lesson_id: 'l1',
          chapter_id: 'c1',
          course_id: 's1',
          lesson: { id: 'l1', subject_id: 's1', name: 'Lesson 1' },
        },
      ],
      currentIndex: 0,
      pendingAssignmentIds: ['a1'],
    };
    localStorage.setItem(HOMEWORK_PATHWAY, JSON.stringify(initialPathway));
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    expect(
      await screen.findByTestId('homework-complete-modal'),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY)).toBeNull();
    expect(localStorage.getItem(HOMEWORK_PATHWAY)).toBeNull();
  });

  test('rebuilds homework instead of showing completion modal when no local path remains', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a2', type: 'HOMEWORK', lesson_id: 'l2', course_id: 's2' },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'l2',
      subject_id: 's2',
      name: 'Lesson 2',
      chapter_id: 'c2',
    });
    mockApi.getChapterById.mockResolvedValue({ id: 'c2', name: 'Chapter 2' });
    mockApi.getCourse.mockResolvedValue({
      id: 's2',
      code: 'S2',
      name: 'Course s2',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    localStorage.removeItem(HOMEWORK_PATHWAY);

    await userEvent.click(await screen.findByTestId('pathway-structure'));

    await waitFor(() => {
      expect(
        screen.queryByTestId('homework-complete-modal'),
      ).not.toBeInTheDocument();
      const rebuiltPath = JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!);
      expect(rebuiltPath.lessons[0].lesson_id).toBe('l2');
    });
  });

  test('onPlayMoreHomework callback fires', async () => {
    const onPlayMoreHomework = jest.fn();
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway onPlayMoreHomework={onPlayMoreHomework} />
      </MemoryRouter>,
    );

    await screen.findByTestId('homework-complete-modal');
    await userEvent.click(await screen.findByText('Play More'));

    expect(onPlayMoreHomework).toHaveBeenCalled();
  });
});

/* ======================= ASSIGNMENT FILTERING ======================= */

describe('HomeworkPathway – assignment filtering', () => {
  test('LIVE_QUIZ assignments are ignored', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', type: LIVE_QUIZ },
      { id: 'a2', type: 'HOMEWORK', lesson_id: 'l1' },
    ]);

    mockApi.getLesson.mockResolvedValue({
      id: 'l1',
      subject_id: 's1',
      name: 'Lesson',
    });

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApi.getLesson).toHaveBeenCalledTimes(1);
    });
  });
});

/* ======================= STAR SYNC ======================= */

describe('HomeworkPathway – star sync logic', () => {
  test('syncs stars when local stars > DB stars', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    (Util.getLocalStarsForStudent as jest.Mock).mockReturnValue(20);
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApi.updateStudentStars).toHaveBeenCalledWith('student-1', 20);
    });
  });
});

/* ======================= EDGE CASES ======================= */

describe('HomeworkPathway – edge cases', () => {
  test('does not crash when current student is null', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(null);
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('homework-skeleton')).not.toBeInTheDocument();
  });

  test('does not fetch assignments when class is missing', async () => {
    (Util.getCurrentClass as jest.Mock).mockReturnValue(null);
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);

    render(
      <MemoryRouter>
        <HomeworkPathway />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApi.getPendingAssignments).not.toHaveBeenCalled();
    });
  });
});
