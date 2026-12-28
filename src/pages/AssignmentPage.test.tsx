import React from 'react';
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import AssignmentPage from './Assignment';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useFeatureIsOn } from '@growthbook/growthbook-react';
import {
  PAGES,
  LIVE_QUIZ,
  TABLES,
  CURRENT_CLASS,
  HOMEWORK_PATHWAY,
  IS_CONECTED,
} from '../common/constants';

/* ======================================================
   i18n MOCK (CHAINABLE – IMPORTANT)
====================================================== */
jest.mock('i18next', () => {
  const i18n = {
    use: jest.fn().mockReturnThis(),
    init: jest.fn(),
    t: (key: string) => key,
    changeLanguage: jest.fn(),
  };
  return i18n;
});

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

/* ======================================================
   ROUTER / GROWTHBOOK / CONTEXT MOCKS
====================================================== */
const mockHistory = { replace: jest.fn(), push: jest.fn() };

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useHistory: () => mockHistory,
}));
const mockGetFeatureValue = jest.fn();

jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureIsOn: jest.fn(),
  useGrowthBook: () => ({
    setAttributes: jest.fn(),
    getAttributes: jest.fn(() => ({})),
    getFeatureValue: mockGetFeatureValue,
  }),
}));

jest.mock('../growthbook/Growthbook', () => ({
  useGbContext: () => ({
    gbUpdated: false,
    setGbUpdated: jest.fn(),
  }),
}));

/* ======================================================
   UTIL / COMPONENT MOCKS
====================================================== */
jest.mock('../utility/util', () => ({
  Util: {
    getCurrentStudent: jest.fn(),
    setCurrentClass: jest.fn(),
    loadBackgroundImage: jest.fn(),
    getStoredLessonIds: jest.fn(),
    downloadZipBundle: jest.fn(),
  },
}));

jest.mock('../components/SkeltonLoading', () => ({
  __esModule: true,
  HOMEWORK_PATHWAY_SKELETON_HEADER: 'HOMEWORK_PATHWAY',
  default: ({ header }: { header: string }) => (
    <div data-testid="skeleton-loading" data-header={header} />
  ),
}));

jest.mock('../components/assignment/JoinClass', () => ({
  __esModule: true,
  default: ({
    notificationPrompt,
    autoPlayVoiceover,
  }: {
    notificationPrompt?: boolean;
    autoPlayVoiceover?: boolean;
  }) => (
    <div
      data-testid="join-class-form"
      data-notification-prompt={String(Boolean(notificationPrompt))}
      data-auto-play-voiceover={String(Boolean(autoPlayVoiceover))}
    >
      JoinClass Component
    </div>
  ),
}));

jest.mock('../components/LessonSlider', () => ({
  __esModule: true,
  default: ({ lessonData }: any) => (
    <div>LessonSlider {lessonData?.[0]?.name}</div>
  ),
}));

jest.mock('../components/assignment/HomeworkPathway', () => ({
  __esModule: true,
  default: ({
    initiallyNoHomework,
    showInitialSkeleton,
    refreshToken,
  }: {
    initiallyNoHomework?: boolean;
    showInitialSkeleton?: boolean;
    refreshToken?: number;
  }) => (
    <div
      data-initially-no-homework={String(Boolean(initiallyNoHomework))}
      data-show-initial-skeleton={String(Boolean(showInitialSkeleton))}
      data-refresh-token={refreshToken}
    >
      HomeworkPathway Component
    </div>
  ),
}));

jest.mock('../components/assignment/HomeworkCompleteModal', () => ({
  __esModule: true,
  default: ({ text, onPlayMore }: any) => (
    <div>
      {text}
      <button onClick={onPlayMore}>Play More</button>
    </div>
  ),
}));

jest.mock('@ionic/react', () => ({
  IonButton: ({ children, onClick, disabled }: any) => (
    <button disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

const mockPresentToast = jest.fn();
jest.mock('../common/onlineOfflineErrorMessageHandler', () => ({
  useOnlineOfflineErrorMessageHandler: () => ({
    online: true,
    presentToast: mockPresentToast,
  }),
}));

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: jest.fn(),
  },
}));

jest.mock('@capacitor/app', () => ({
  App: {
    addListener: jest.fn((event: string, cb: (payload: any) => void) => {
      return Promise.resolve({ remove: jest.fn() });
    }),
  },
}));

jest.mock('@capacitor/keyboard', () => ({
  Keyboard: {
    addListener: jest.fn(),
    removeAllListeners: jest.fn(),
  },
}));

/* ======================================================
   API MOCK
====================================================== */
const mockApi = {
  getStudentClassesAndSchools: jest.fn(),
  getPendingAssignments: jest.fn(),
  getLesson: jest.fn(),
  getLessonsBylessonIds: jest.fn(),
  getChaptersByIds: jest.fn(),
  syncDB: jest.fn(),
  removeAssignmentChannel: jest.fn(),
  assignmentListner: jest.fn(),
  assignmentUserListner: jest.fn(),
  getAssignmentById: jest.fn(),
};

const assignmentCount = jest.fn();
const onPlayMoreHomework = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockGetFeatureValue.mockReturnValue(false);

  jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
    apiHandler: mockApi,
  } as any);

  mockApi.syncDB.mockResolvedValue(true);
  mockApi.getChaptersByIds.mockResolvedValue([]);
  mockApi.getLessonsBylessonIds.mockImplementation(
    async (lessonIds: string[]) => {
      const lessons = await Promise.all(
        lessonIds.map((lessonId) => mockApi.getLesson(lessonId)),
      );
      return lessons.filter(Boolean);
    },
  );
  (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);
  (Util.getStoredLessonIds as jest.Mock).mockReturnValue([]);
});

const flush = () => new Promise((r) => setTimeout(r, 0));

/* ======================================================
   TESTS
====================================================== */
describe('AssignmentPage', () => {
  test('shows skeleton loader initially', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('skeleton-loading')).toBeInTheDocument();
    await flush();
  });

  test('redirects to SELECT_MODE when no student', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(null);

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    await flush();
    expect(mockHistory.replace).toHaveBeenCalledWith(PAGES.SELECT_MODE);
  });

  test('renders JoinClass when student not linked', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(await screen.findByText('JoinClass Component')).toBeInTheDocument();
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-notification-prompt',
      'true',
    );
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'false',
    );
    expect(
      document.querySelector('.assignment-enrollment-overlay'),
    ).toBeInTheDocument();
  });

  test('restores the normal Homework overlay when the keyboard closes or the viewport rotates', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });
    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} isActive />
      </MemoryRouter>,
    );

    const form = await screen.findByTestId('join-class-form');
    const overlay = form.closest('.assignment-enrollment-overlay');
    const originalHeight = window.innerHeight;
    const originalWidth = window.innerWidth;
    expect(overlay).not.toHaveClass('assignment-enrollment-overlay--keyboard');
    try {
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: originalHeight - 200,
      });
      fireEvent.resize(window);
      expect(overlay).toHaveClass('assignment-enrollment-overlay--keyboard');

      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: originalHeight,
      });
      fireEvent.resize(window);
      expect(overlay).not.toHaveClass(
        'assignment-enrollment-overlay--keyboard',
      );

      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: originalWidth - 100,
      });
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: originalHeight - 200,
      });
      fireEvent.resize(window);
      expect(overlay).not.toHaveClass(
        'assignment-enrollment-overlay--keyboard',
      );
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        value: originalWidth,
      });
      Object.defineProperty(window, 'innerHeight', {
        configurable: true,
        value: originalHeight,
      });
    }
  });

  test('shows the narrated card for a matching school enrollment notification', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    render(
      <MemoryRouter>
        <AssignmentPage
          assignmentCount={assignmentCount}
          isActive
          notificationEnrollmentVisit={{ clickId: 'click-1', studentId: 's1' }}
        />
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('join-class-form')).toHaveAttribute(
      'data-notification-prompt',
      'true',
    );
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'true',
    );
    expect(
      document.querySelector('.assignment-enrollment-overlay'),
    ).toBeInTheDocument();
  });

  test('plays the enrollment voiceover once after switching profiles', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    const renderPage = (isActive: boolean) => (
      <MemoryRouter>
        <AssignmentPage
          assignmentCount={assignmentCount}
          isActive={isActive}
          isProfileSwitchReturn
        />
      </MemoryRouter>
    );
    const { rerender } = render(renderPage(false));
    expect(await screen.findByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'false',
    );

    rerender(renderPage(true));
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'true',
    );

    rerender(renderPage(true));
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'true',
    );

    rerender(renderPage(false));
    rerender(renderPage(true));
    expect(screen.getByTestId('join-class-form')).toHaveAttribute(
      'data-auto-play-voiceover',
      'false',
    );
  });

  test('shows JoinClass after class lookup when pathway mode is enabled', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'unlinked-pathway',
    });
    localStorage.setItem(
      CURRENT_CLASS,
      JSON.stringify({ id: 'stale-class', school_id: 'school-1' }),
    );
    localStorage.setItem(
      IS_CONECTED,
      JSON.stringify({ 'unlinked-pathway': false }),
    );
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [],
    });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('skeleton-loading')).toHaveAttribute(
      'data-header',
      'ASSIGNMENT',
    );
    expect(await screen.findByText('JoinClass Component')).toBeInTheDocument();
    expect(
      screen.queryByText('HomeworkPathway Component'),
    ).not.toBeInTheDocument();
  });

  test('waits for assignment data before showing a Homework pathway skeleton', () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'cached-class',
    });
    localStorage.setItem(
      CURRENT_CLASS,
      JSON.stringify({ id: 'class-1', school_id: 'school-1' }),
    );
    localStorage.setItem(IS_CONECTED, JSON.stringify({ 'cached-class': true }));
    mockApi.getStudentClassesAndSchools.mockReturnValue(new Promise(() => {}));

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('skeleton-loading')).not.toBeInTheDocument();
  });

  test('does not show a skeleton before resolving an empty Homework pathway', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    mockApi.syncDB.mockReturnValue(new Promise(() => {}));
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'empty-pathway-student',
    });
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        lessons: [{ lesson_id: 'completed-lesson' }],
        currentIndex: 1,
      }),
    );
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'empty-pathway-class', school_id: 'school-1' }],
      schools: [{ id: 'school-1', name: 'School' }],
    });
    let resolveAssignments!: (assignments: unknown[]) => void;
    mockApi.getPendingAssignments.mockReturnValue(
      new Promise<unknown[]>((resolve) => {
        resolveAssignments = resolve;
      }),
    );

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApi.getPendingAssignments).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('skeleton-loading')).not.toBeInTheDocument();

    await act(async () => {
      resolveAssignments([]);
    });

    await waitFor(() => {
      expect(screen.getByText('HomeworkPathway Component')).toHaveAttribute(
        'data-initially-no-homework',
        'true',
      );
    });
    expect(screen.getByText('HomeworkPathway Component')).toHaveAttribute(
      'data-show-initial-skeleton',
      'false',
    );
  });

  test('renders LessonSlider when homework pathway OFF', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1', name: 'Class A' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', lesson_id: 'l1', type: 'HOMEWORK' },
    ]);

    mockApi.getLesson.mockResolvedValue({ id: 'l1', name: 'Math' });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(await screen.findByText('LessonSlider Math')).toBeInTheDocument();
    expect(assignmentCount).toHaveBeenCalledWith(1);
  });

  test('keeps homework visible while checking for new assignments on return', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });
    const classDoc = { id: 'c1', school_id: 'sch1', name: 'Class A' };
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [classDoc],
      schools: [{ id: 'sch1', name: 'My School' }],
    });
    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', lesson_id: 'l1', type: 'HOMEWORK' },
    ]);
    mockApi.getLesson.mockResolvedValue({ id: 'l1', name: 'Math' });

    const page = render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} isActive={true} />
      </MemoryRouter>,
    );
    await screen.findByText('LessonSlider Math');
    page.rerender(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} isActive={false} />
      </MemoryRouter>,
    );
    let finishRefresh!: (assignments: Record<string, unknown>[]) => void;
    mockApi.getPendingAssignments.mockReturnValue(
      new Promise<Record<string, unknown>[]>((resolve) => {
        finishRefresh = resolve;
      }),
    );
    page.rerender(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} isActive={true} />
      </MemoryRouter>,
    );
    expect(screen.getByText('LessonSlider Math')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton-loading')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mockApi.getPendingAssignments).toHaveBeenCalled();
    });
    finishRefresh([]);
    await waitFor(() => {
      expect(screen.queryByText('LessonSlider Math')).not.toBeInTheDocument();
    });
    page.unmount();
  });

  test('excludes stale homework assignments from assignmentCount', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1', name: 'Class A' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', lesson_id: 'l1', type: 'HOMEWORK' },
      { id: 'a-stale', lesson_id: 'l-stale', type: 'HOMEWORK' },
    ]);

    mockApi.getLesson.mockImplementation((lessonId: string) => {
      if (lessonId === 'l-stale') {
        return Promise.resolve(undefined);
      }

      return Promise.resolve({ id: 'l1', name: 'Math' });
    });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(await screen.findByText('LessonSlider Math')).toBeInTheDocument();
    expect(assignmentCount).toHaveBeenCalledWith(1);
  });

  test('renders HomeworkPathway when flag ON', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', lesson_id: 'l1', type: 'HOMEWORK' },
    ]);

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('HomeworkPathway Component'),
    ).toBeInTheDocument();
  });

  test('builds the pathway when homework arrives after the empty banner', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'new-homework-student',
    });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'new-homework-class', school_id: 'school-1' }],
      schools: [{ id: 'school-1', name: 'School' }],
    });
    let pendingAssignments: Array<Record<string, string>> = [];
    mockApi.getPendingAssignments.mockImplementation(
      async () => pendingAssignments,
    );
    mockApi.getLesson.mockResolvedValue({
      id: 'lesson-1',
      subject_id: 'math',
    });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    const pathway = await screen.findByText('HomeworkPathway Component');
    await waitFor(() => {
      expect(pathway).toHaveAttribute('data-initially-no-homework', 'true');
    });
    const previousToken = Number(pathway.getAttribute('data-refresh-token'));
    pendingAssignments = [
      {
        id: 'new-assignment',
        lesson_id: 'lesson-1',
        course_id: 'math',
        type: 'HOMEWORK',
      },
    ];

    await act(async () => {
      const onAssignment = mockApi.assignmentListner.mock.lastCall?.[1];
      await onAssignment(pendingAssignments[0]);
    });

    await waitFor(() => {
      expect(pathway).toHaveAttribute('data-initially-no-homework', 'false');
      expect(
        Number(pathway.getAttribute('data-refresh-token')),
      ).toBeGreaterThan(previousToken);
    });
  });

  test('shows the pathway immediately while assignments are still loading', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'pathway-first-load',
    });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'pathway-class', school_id: 'pathway-school' }],
      schools: [{ id: 'pathway-school', name: 'School' }],
    });
    let finishAssignments!: (assignments: Record<string, unknown>[]) => void;
    mockApi.getPendingAssignments.mockReturnValue(
      new Promise<Record<string, unknown>[]>((resolve) => {
        finishAssignments = resolve;
      }),
    );

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('HomeworkPathway Component'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton-loading')).not.toBeInTheDocument();
    expect(screen.queryByText(/LessonSlider/)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(mockApi.getPendingAssignments).toHaveBeenCalled();
    });
    finishAssignments([]);
    await waitFor(() => {
      expect(assignmentCount).toHaveBeenCalledWith(0);
    });
  });

  test('keeps a neutral loader visible until the initial class lookup resolves', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'pathway-awaiting-class',
    });
    let resolveClasses!: (value: {
      classes: { id: string; school_id: string }[];
      schools: { id: string; name: string }[];
    }) => void;
    mockApi.getStudentClassesAndSchools.mockReturnValue(
      new Promise((resolve) => {
        resolveClasses = resolve;
      }),
    );

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('skeleton-loading')).toHaveAttribute(
      'data-header',
      'ASSIGNMENT',
    );
    expect(
      screen.queryByText('HomeworkPathway Component'),
    ).not.toBeInTheDocument();

    resolveClasses({
      classes: [{ id: 'pathway-class', school_id: 'pathway-school' }],
      schools: [{ id: 'pathway-school', name: 'School' }],
    });
    mockApi.getPendingAssignments.mockResolvedValue([]);

    expect(
      await screen.findByText('HomeworkPathway Component'),
    ).toBeInTheDocument();
  });

  test('switches to pathway loading when student targeting enables the flag', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'targeted-pathway',
    });
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'targeted-class', school_id: 'targeted-school' }],
      schools: [{ id: 'targeted-school', name: 'School' }],
    });
    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('HomeworkPathway Component'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/LessonSlider/)).not.toBeInTheDocument();
  });

  test('renders HomeworkPathway even when assignments are empty in pathway mode', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    mockGetFeatureValue.mockReturnValue(true);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('HomeworkPathway Component'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Yay!! You have completed all the Homework!!'),
    ).not.toBeInTheDocument();
  });

  test('shows HomeworkCompleteModal when no assignments', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([]);

    render(
      <MemoryRouter>
        <AssignmentPage
          assignmentCount={assignmentCount}
          onPlayMoreHomework={onPlayMoreHomework}
        />
      </MemoryRouter>,
    );

    const text = await screen.findByText(
      'Yay!! You have completed all the Homework!!',
    );
    expect(text).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /play more/i }));
    expect(onPlayMoreHomework).toHaveBeenCalled();
  });

  test('ignores LIVE_QUIZ assignments', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', type: LIVE_QUIZ },
    ]);

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    await flush();
    expect(assignmentCount).toHaveBeenCalledWith(0);
  });

  test('cleans up listeners on unmount', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    const { unmount } = render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    await flush();
    unmount();

    expect(mockApi.removeAssignmentChannel).toHaveBeenCalled();
  });

  test('resyncs assignments when the native app resumes', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 's1' });

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'c1', school_id: 'sch1', name: 'Class A' }],
      schools: [{ id: 'sch1', name: 'My School' }],
    });

    mockApi.getPendingAssignments.mockResolvedValue([
      { id: 'a1', lesson_id: 'l1', type: 'HOMEWORK', course_id: 'math' },
    ]);
    mockApi.getLesson.mockResolvedValue({ id: 'l1', name: 'Math' });

    render(
      <MemoryRouter>
        <AssignmentPage assignmentCount={assignmentCount} />
      </MemoryRouter>,
    );

    await flush();
    mockApi.syncDB.mockClear();
    mockApi.getPendingAssignments.mockClear();

    await waitFor(() =>
      expect((App.addListener as jest.Mock).mock.calls.length).toBeGreaterThan(
        0,
      ),
    );
    const appStateChangeCallback = (
      App.addListener as jest.Mock
    ).mock.calls.find(([event]) => event === 'appStateChange')?.[1];
    expect(appStateChangeCallback).toEqual(expect.any(Function));

    await act(async () => {
      appStateChangeCallback({ isActive: true });
      await flush();
    });

    expect(mockApi.syncDB).toHaveBeenCalledWith([TABLES.Assignment]);
    expect(mockApi.getPendingAssignments).toHaveBeenCalled();
  });
});
