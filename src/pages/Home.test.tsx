import React from 'react';
import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
} from '@testing-library/react';
import Home from './Home';
import { getLearningPathSceneKey } from '../utility/learningPathSceneKey';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import {
  CURRENT_HEADER,
  IS_CONECTED,
  IS_REWARD_FEATURE_ON,
  LANGUAGE,
  LIVE_QUIZ,
  HOME_SUBJECT_BUTTON_ENABLED,
  PAGES,
} from '../common/constants';
import i18n from '../i18n';
import { updateLocalAttributes } from '../growthbook/Growthbook';
import PopupManager from '../components/GenericPopUp/GenericPopUpManager';
import { GENERIC_POP_UP } from '../common/constants';
import { useFeatureIsOn, useFeatureValue } from '@growthbook/growthbook-react';
import { getCachedHomeworkAssignments } from '../components/assignment/homeworkPathwayCacheStore';
import { Capacitor } from '@capacitor/core';
import { prepareActivationLesson } from '../utility/activationLessonPreparation';

const mockLearningPath = JSON.stringify({
  courses: {
    currentCourseIndex: 0,
    courseList: [
      {
        course_id: 'course',
        path_id: 'path',
        path: [{ lesson_id: 'lesson', isPlayed: false }],
      },
    ],
  },
});
const makeReadyLearningSvg = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.dataset.pathwayReady = 'true';
  svg.dataset.pathwaySceneKey = getLearningPathSceneKey(mockLearningPath)!;
  return svg;
};

const mockHistoryReplace = jest.fn();
const mockHistoryPush = jest.fn();
let mockLocationSearch = '';
let mockLocationState: Record<string, unknown> | undefined;
let mockLocationKey = 'initial';

jest.mock('@ionic/react', () => ({
  IonPage: (props: any) => <div>{props.children}</div>,
  IonHeader: (props: any) => <div>{props.children}</div>,
  useIonRouter: () => ({}),
  useIonViewDidEnter: jest.fn(),
}));

jest.mock('react-router', () => ({
  useHistory: () => ({ replace: mockHistoryReplace, push: mockHistoryPush }),
  useLocation: () => ({
    search: mockLocationSearch,
    state: mockLocationState,
    key: mockLocationKey,
  }),
}));

jest.mock('../components/HomeHeader', () => (props: any) => (
  <div>
    <div data-testid="header-assignment-count">
      {String(props.pendingAssignmentCount)}
    </div>
    <div data-testid="header-livequiz-count">
      {String(props.pendingLiveQuizCount)}
    </div>
    <div data-testid="header-current">{String(props.currentHeader)}</div>
    <button onClick={() => props.onHeaderIconClick('HOME')}>go-home</button>
    <button onClick={() => props.onHeaderIconClick('SUBJECTS')}>
      go-subjects
    </button>
    <button onClick={() => props.onHeaderIconClick('ASSIGNMENT')}>
      go-assignment
    </button>
    <button onClick={() => props.onHeaderIconClick('LIVE-QUIZ')}>
      go-livequiz
    </button>
    <button onClick={() => props.onHeaderIconClick('HOME')}>stay-home</button>
  </div>
));
jest.mock(
  '../components/LearningPathway',
  () => (props: { isLessonReturn?: boolean; showUnlockPending?: boolean }) => (
    <div
      data-testid="learning-pathway"
      data-lesson-return={String(props.isLessonReturn)}
      data-unlock-pending={String(props.showUnlockPending)}
    />
  ),
);
jest.mock('./Subjects', () => () => <div data-testid="subjects-tab" />);
jest.mock('./Assignment', () => (props: any) => (
  <div
    data-testid="assignment-tab"
    data-active={String(props.isActive)}
    data-lesson-return={String(props.isLessonReturn)}
    data-unlock-pending={String(props.showUnlockPending)}
  >
    <button onClick={props.onPlayMoreHomework}>play-more-homework</button>
  </div>
));
jest.mock('./LiveQuiz', () => () => <div data-testid="livequiz-tab" />);
jest.mock('./SearchLesson', () => () => <div data-testid="search-tab" />);
jest.mock('../components/SkeltonLoading', () => ({
  __esModule: true,
  default: ({ isLoading }: { isLoading: boolean }) =>
    isLoading ? <div data-testid="skeleton" /> : null,
}));
jest.mock(
  '../components/WinterCampaignPopup/WinterCampaignPopupGating',
  () => () => <div data-testid="winter-campaign-gating" />,
);
jest.mock('../components/GenericPopUp/GenericPopUpManager', () => ({
  __esModule: true,
  default: {
    onAppOpen: jest.fn(),
    onTimeElapsed: jest.fn(),
  },
}));

jest.mock('../utility/util');
jest.mock('../i18n', () => ({
  __esModule: true,
  default: {
    changeLanguage: jest.fn().mockResolvedValue(undefined),
    language: 'en',
  },
}));
jest.mock('../growthbook/Growthbook', () => ({
  updateLocalAttributes: jest.fn(),
  useGbContext: () => ({ setGbUpdated: jest.fn() }),
}));
jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureIsOn: jest.fn(() => false),
  useFeatureValue: jest.fn((_, defaultValue) => defaultValue),
}));
jest.mock('@capacitor/app', () => ({
  App: { addListener: jest.fn() },
}));
jest.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: jest.fn(() => false) },
  registerPlugin: jest.fn(() => ({})),
}));
jest.mock('../utility/activationLessonPreparation', () => ({
  prepareActivationLesson: jest.fn(),
}));

const mockApi = {
  hasStudentResult: jest.fn(),
  getLanguageWithId: jest.fn(),
  getStudentResultInMap: jest.fn(),
  isStudentLinked: jest.fn(),
  getStudentClassesAndSchools: jest.fn(),
  getPendingAssignments: jest.fn(),
  getLesson: jest.fn(),
  getLessonsBylessonIds: jest.fn(),
  assignmentListner: jest.fn(),
  assignmentUserListner: jest.fn(),
  authHandler: { getCurrentUser: jest.fn() },
};

describe('Home page (Home tab)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    mockLocationSearch = '';
    mockLocationState = undefined;
    mockLocationKey = 'initial';
    jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
      apiHandler: mockApi,
      authHandler: {
        getCurrentUser: jest.fn().mockResolvedValue({ id: 'parent-1' }),
      },
    } as any);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'stu-1',
      language_id: 'lang-1',
      stars: 2,
    });
    (Util.getLatestLearningPathByUpdatedAt as jest.Mock).mockReturnValue(
      mockLearningPath,
    );
    (Util.logDeviceInfo as jest.Mock).mockResolvedValue({});
    (Util.checkDownloadedLessonsFromLocal as jest.Mock).mockImplementation(
      () => {},
    );
    (Util.loadBackgroundImage as jest.Mock).mockImplementation(() => {});
    (Util.getAllUnlockedRewards as jest.Mock).mockResolvedValue([]);
    (Util.updateSchStdAttb as jest.Mock).mockResolvedValue(undefined);

    mockApi.hasStudentResult.mockResolvedValue(true);
    mockApi.getLanguageWithId.mockResolvedValue({ id: 'lang-1', code: 'en' });
    mockApi.getStudentResultInMap.mockResolvedValue({});
    mockApi.isStudentLinked.mockResolvedValue(true);
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'class-1' }],
      schools: [{ id: 'school-1', name: 'School One' }],
    });
    mockApi.getPendingAssignments.mockResolvedValue([]);
    mockApi.getLesson.mockResolvedValue({ id: 'l-1', subject_id: 'sub-1' });
    mockApi.getLessonsBylessonIds.mockImplementation(
      async (lessonIds: string[]) => {
        const lessons = await Promise.all(
          lessonIds.map((lessonId) => mockApi.getLesson(lessonId)),
        );
        return lessons.filter(Boolean);
      },
    );
    mockApi.assignmentListner.mockResolvedValue(undefined);
    mockApi.assignmentUserListner.mockResolvedValue(undefined);
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    (useFeatureValue as jest.Mock).mockImplementation((_, defaultValue) => {
      return defaultValue;
    });
    window.history.replaceState({}, '', '/');
  });

  // Covers: redirects to select mode when no current student

  test('redirects to select mode when no current student', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(null);
    render(<Home />);
    await waitFor(() => {
      expect(mockHistoryReplace).toHaveBeenCalledWith(PAGES.SELECT_MODE);
    });
  });

  // Covers: shows learning pathway by default on home tab

  test('shows learning pathway by default on home tab', async () => {
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  test('keeps a cached-eligible native student hidden until the prepared lesson is ready', async () => {
    let resolvePreparation: ((lesson: unknown) => void) | undefined;
    const preparation = new Promise((resolve) => {
      resolvePreparation = resolve;
    });
    sessionStorage.setItem('home_activation_eligibility:stu-1', 'true');
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    mockApi.hasStudentResult.mockResolvedValue(false);
    (prepareActivationLesson as jest.Mock).mockReturnValue(preparation);

    render(<Home />);

    await waitFor(() => expect(prepareActivationLesson).toHaveBeenCalled());
    expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument();

    resolvePreparation?.({ id: 'downloaded-activation-lesson' });
  });

  test('does not flash the pathway when exiting an incomplete activation lesson', async () => {
    const preparation = new Promise(() => {});
    mockLocationState = { fromLido: true, isDefaultLesson: true };
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    mockApi.hasStudentResult.mockResolvedValue(false);
    (prepareActivationLesson as jest.Mock).mockReturnValue(preparation);

    render(<Home />);

    await waitFor(() => expect(prepareActivationLesson).toHaveBeenCalled());
    expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument();
  });

  test('keeps the fast return for a regular lesson', async () => {
    mockLocationState = { fromLido: true };

    render(<Home />);

    expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
  });

  test('waits for eligibility after switching to an eligible student', async () => {
    mockLocationState = { fromSwitchProfileReturn: true };
    mockApi.hasStudentResult.mockResolvedValue(false);

    render(<Home />);

    expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument(),
    );
  });

  test('shows the pathway after switching to an ineligible student', async () => {
    mockLocationState = { fromSwitchProfileReturn: true };
    mockApi.hasStudentResult.mockResolvedValue(true);

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  test('returns to Home when the Subjects tab is selected but disabled', async () => {
    localStorage.setItem(CURRENT_HEADER, 'SUBJECTS');
    (useFeatureValue as jest.Mock).mockImplementation((key, defaultValue) =>
      key === HOME_SUBJECT_BUTTON_ENABLED ? false : defaultValue,
    );

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByTestId('header-current')).toHaveTextContent('HOME');
      expect(screen.queryByTestId('subjects-tab')).not.toBeInTheDocument();
      expect(localStorage.getItem(CURRENT_HEADER)).toBe('HOME');
      expect(mockHistoryReplace).toHaveBeenCalledWith({
        pathname: PAGES.HOME,
        search: '?tab=HOME',
      });
    });
  });

  test('shows the eligible pathway while rewards are still loading', async () => {
    (Util.getAllUnlockedRewards as jest.Mock).mockImplementation(
      () => new Promise(() => {}),
    );

    render(<Home />);

    expect(await screen.findByTestId('learning-pathway')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  test('returns to the Homework tab after a homework lesson completes', async () => {
    mockLocationSearch = '?tab=ASSIGNMENT&continue=true';
    mockLocationState = { fromLido: true, isHomework: true };

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument();
    expect(screen.getByTestId('assignment-tab')).toHaveAttribute(
      'data-unlock-pending',
      'false',
    );
    fireEvent.click(screen.getByText('go-home'));
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toHaveAttribute(
        'data-lesson-return',
        'false',
      );
    });
  });

  test.each([false, true])(
    'keeps Continue loading until the live pathway is usable (Homework: %s)',
    async (isHomework) => {
      mockLocationState = {
        fromLido: true,
        isHomework,
        learning_path: !isHomework,
        pathwayUnlockPending: true,
      };
      mockLocationSearch = isHomework ? '?tab=ASSIGNMENT' : '?tab=HOME';
      render(<Home />);
      const screenContent = await screen.findByTestId(
        isHomework ? 'assignment-tab' : 'learning-pathway',
      );
      expect(screen.getByAltText('loading')).toBeInTheDocument();
      const cached = document.createElement('div');
      cached.setAttribute('aria-hidden', 'true');
      cached.innerHTML = '<svg data-pathway-ready="true"></svg>';
      const live = document.createElement('div');
      live.dataset.pathwayKind = isHomework ? 'homework' : 'learning';
      live.dataset.pathwayUsable = 'false';
      live.appendChild(makeReadyLearningSvg());
      await act(async () => {
        screenContent.append(cached, live);
      });
      expect(screen.getByAltText('loading')).toBeInTheDocument();
      await act(async () => {
        live.dataset.pathwayUsable = 'true';
      });
      await waitFor(() =>
        expect(screen.queryByAltText('loading')).not.toBeInTheDocument(),
      );
    },
  );

  test('waits again when a mounted Home receives another lesson return', async () => {
    const view = render(<Home />);
    mockLocationState = {
      fromLido: true,
      learning_path: true,
      pathwayUnlockPending: true,
    };
    view.rerender(<Home />);
    expect(screen.getByAltText('loading')).toBeInTheDocument();

    const pathway = await screen.findByTestId('learning-pathway');
    const live = document.createElement('div');
    live.dataset.pathwayKind = 'learning';
    live.dataset.pathwayUsable = 'true';
    live.appendChild(makeReadyLearningSvg());
    await act(async () => {
      pathway.appendChild(live);
    });
    await waitFor(() =>
      expect(screen.queryByAltText('loading')).not.toBeInTheDocument(),
    );

    mockLocationState = undefined;
    view.rerender(<Home />);
    live.dataset.pathwayUsable = 'false';
    mockLocationState = {
      fromLido: true,
      learning_path: true,
      pathwayUnlockPending: true,
    };
    view.rerender(<Home />);
    expect(screen.getByAltText('loading')).toBeInTheDocument();
  });

  test('shows a later return preview after leaving the first return tab', async () => {
    mockLocationState = {
      fromLido: true,
      learning_path: true,
      pathwayUnlockPending: true,
      pathwayReturnVisitId: 'first-return',
    };
    const view = render(<Home />);
    const pathway = await screen.findByTestId('learning-pathway');
    expect(pathway).toHaveAttribute('data-unlock-pending', 'true');

    fireEvent.click(screen.getByText('go-subjects'));
    await screen.findByTestId('subjects-tab');
    expect(pathway).toBeInTheDocument();
    expect(pathway.parentElement).toHaveStyle({ display: 'none' });
    mockLocationKey = 'tab-replace';
    mockLocationState = { ...mockLocationState };
    view.rerender(<Home />);
    expect(screen.getByTestId('learning-pathway')).toBe(pathway);
    expect(pathway).toHaveAttribute('data-unlock-pending', 'false');
    expect(screen.queryByAltText('loading')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('go-home'));
    mockLocationState = {
      fromLido: true,
      learning_path: true,
      pathwayUnlockPending: true,
      pathwayReturnVisitId: 'second-return',
    };
    view.rerender(<Home />);

    expect(screen.getByTestId('learning-pathway')).toHaveAttribute(
      'data-unlock-pending',
      'true',
    );
    expect(screen.getByAltText('loading')).toBeInTheDocument();
  });

  test('reveals the Homework completion banner after Continue when no next node exists', async () => {
    mockLocationState = {
      fromLido: true,
      isHomework: true,
      pathwayUnlockPending: true,
    };
    mockLocationSearch = '?tab=ASSIGNMENT';
    render(<Home />);
    const homework = await screen.findByTestId('assignment-tab');
    expect(screen.getByAltText('loading')).toBeInTheDocument();
    const banner = document.createElement('div');
    banner.className = 'homework-completed-banner';
    await act(async () => {
      homework.appendChild(banner);
    });
    await waitFor(() =>
      expect(screen.queryByAltText('loading')).not.toBeInTheDocument(),
    );
  });

  test('keeps the game return state when syncing the Homework tab URL', async () => {
    mockLocationSearch = '?continue=true';
    mockLocationState = {
      fromLido: true,
      isHomework: true,
      pathwayUnlockPending: true,
    };

    render(<Home />);

    await waitFor(() => {
      expect(mockHistoryReplace).toHaveBeenCalledWith(
        expect.objectContaining({
          state: mockLocationState,
          search: '?continue=true&tab=ASSIGNMENT',
        }),
      );
    });
    expect(screen.getByTestId('assignment-tab')).toHaveAttribute(
      'data-lesson-return',
      'true',
    );
    expect(screen.getByTestId('assignment-tab')).toHaveAttribute(
      'data-unlock-pending',
      'true',
    );
  });

  test('reuses the pathway scene after exiting a quiz node', async () => {
    mockLocationState = { fromLiveQuiz: true, learning_path: true };

    render(<Home />);

    expect(await screen.findByTestId('learning-pathway')).toHaveAttribute(
      'data-lesson-return',
      'true',
    );
  });

  test('keeps the cached pathway visible while refreshing eligibility after lesson return', () => {
    mockLocationState = { fromLido: true, learning_path: true };
    sessionStorage.setItem('home_activation_eligibility:stu-1', 'false');
    mockApi.hasStudentResult.mockReturnValue(new Promise<boolean>(() => {}));

    render(<Home />);

    expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  test('mounts Homework immediately when opening directly on its tab', () => {
    mockLocationSearch = '?tab=ASSIGNMENT';

    render(<Home />);

    expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
  });

  test('does not start hidden Homework loading during cold Home launch', async () => {
    render(<Home />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 650));
    });
    expect(screen.queryByTestId('assignment-tab')).not.toBeInTheDocument();
  });

  test('shows the Home pathway without a return skeleton', () => {
    mockLocationState = { fromLido: true };

    render(<Home />);

    expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  test('keeps Homework visible while reward data refreshes after a lesson', async () => {
    mockLocationSearch = '?tab=ASSIGNMENT&continue=true';
    mockLocationState = { fromLido: true, isHomework: true };
    let finishRewardLookup = () => {};
    const rewardLookup = new Promise<[]>((resolve) => {
      finishRewardLookup = () => resolve([]);
    });
    (Util.getAllUnlockedRewards as jest.Mock).mockReturnValue(rewardLookup);

    render(<Home />);

    expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
    await act(async () => {
      finishRewardLookup();
      await rewardLookup;
    });
  });

  test('keeps Homework visible when the reward refresh fails', async () => {
    mockLocationSearch = '?tab=ASSIGNMENT&continue=true';
    mockLocationState = { fromLido: true, isHomework: true };
    (Util.getAllUnlockedRewards as jest.Mock).mockRejectedValueOnce(
      new Error('Reward lookup failed'),
    );

    render(<Home />);

    await waitFor(() => {
      expect(Util.getAllUnlockedRewards).toHaveBeenCalled();
    });
    expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });

  test('refreshes the Homework badge after returning from a Home lesson', async () => {
    mockLocationState = { fromLido: true, learning_path: true };
    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'homework-1',
        type: 'HOMEWORK',
        lesson_id: 'lesson-1',
        course_id: 'course-1',
      },
    ]);
    mockApi.getLesson.mockResolvedValue({
      id: 'lesson-1',
      subject_id: 'course-1',
    });

    render(<Home />);

    expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('header-assignment-count')).toHaveTextContent(
        '1',
      ),
    );
  });

  // Covers: navigates to subjects tab from header icon

  test('navigates to subjects tab from header icon', async () => {
    render(<Home />);
    await screen.findByTestId('learning-pathway');
    fireEvent.click(screen.getByText('go-subjects'));
    await waitFor(() => {
      expect(screen.getByTestId('subjects-tab')).toBeInTheDocument();
    });
  });

  // Covers: navigates to assignment tab and back to home via callback

  test('navigates to assignment tab and back to home via callback', async () => {
    render(<Home />);
    const pathway = await screen.findByTestId('learning-pathway');
    fireEvent.click(screen.getByText('go-assignment'));
    await screen.findByTestId('assignment-tab');
    expect(pathway).toBeInTheDocument();
    expect(pathway.parentElement).toHaveStyle({ display: 'none' });

    fireEvent.click(screen.getByText('play-more-homework'));
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBe(pathway);
    });
  });

  test('keeps Homework mounted but inactive while another tab is selected', async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText('go-assignment'));
    const homework = await screen.findByTestId('assignment-tab');
    expect(homework).toHaveAttribute('data-active', 'true');

    fireEvent.click(screen.getByText('go-subjects'));
    await screen.findByTestId('subjects-tab');
    expect(homework).toBeInTheDocument();
    expect(homework).toHaveAttribute('data-active', 'false');
    expect(homework.parentElement).toHaveStyle({ display: 'none' });

    fireEvent.click(screen.getByText('go-assignment'));
    const returnedHomework = await screen.findByTestId('assignment-tab');
    expect(returnedHomework).toBe(homework);
    expect(returnedHomework).toHaveAttribute('data-active', 'true');
  });

  test('does not advance the Homework preview twice after switching tabs', async () => {
    mockLocationSearch = '?tab=ASSIGNMENT&continue=true';
    mockLocationState = {
      fromLido: true,
      isHomework: true,
      pathwayUnlockPending: true,
    };
    render(<Home />);
    expect(await screen.findByTestId('assignment-tab')).toHaveAttribute(
      'data-unlock-pending',
      'true',
    );
    fireEvent.click(screen.getByText('go-subjects'));
    await screen.findByTestId('subjects-tab');
    fireEvent.click(screen.getByText('go-assignment'));
    expect(await screen.findByTestId('assignment-tab')).toHaveAttribute(
      'data-unlock-pending',
      'false',
    );
  });

  test('shows the immediate Learning preview once per completed lesson return', async () => {
    mockLocationState = {
      fromLido: true,
      learning_path: true,
      pathwayUnlockPending: true,
    };
    render(<Home />);
    const pathway = await screen.findByTestId('learning-pathway');
    expect(pathway).toHaveAttribute('data-unlock-pending', 'true');
    expect(screen.queryByTestId('assignment-tab')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('go-subjects'));
    await screen.findByTestId('subjects-tab');
    fireEvent.click(screen.getByText('go-home'));
    expect(screen.getByTestId('learning-pathway')).toBe(pathway);
    expect(pathway).toHaveAttribute('data-unlock-pending', 'false');
    expect(screen.queryByAltText('loading')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('go-assignment'));
    await screen.findByTestId('assignment-tab');
    fireEvent.click(screen.getByText('go-home'));
    expect(screen.getByTestId('learning-pathway')).toBe(pathway);
    expect(screen.queryByAltText('loading')).not.toBeInTheDocument();
  });

  test('does not refetch rewards when switching tabs', async () => {
    render(<Home />);
    await screen.findByTestId('learning-pathway');
    await waitFor(() => {
      expect(Util.getAllUnlockedRewards).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByText('go-subjects'));
    await screen.findByTestId('subjects-tab');
    fireEvent.click(screen.getByText('go-home'));
    expect(Util.getAllUnlockedRewards).toHaveBeenCalledTimes(1);
  });

  // Covers: navigates to live quiz tab from header icon

  test('navigates to live quiz tab from header icon', async () => {
    render(<Home />);
    await screen.findByTestId('learning-pathway');
    fireEvent.click(screen.getByText('go-livequiz'));
    await waitFor(() => {
      expect(screen.getByTestId('livequiz-tab')).toBeInTheDocument();
    });
  });

  // Covers: renders winter campaign gating component

  test('renders winter campaign gating component', async () => {
    render(<Home />);
    expect(
      await screen.findByTestId('winter-campaign-gating'),
    ).toBeInTheDocument();
  });

  test('waits for activation eligibility before mounting the pathway', async () => {
    let resolveEligibility!: (eligible: boolean) => void;
    mockApi.hasStudentResult.mockReturnValue(
      new Promise<boolean>((resolve) => {
        resolveEligibility = resolve;
      }),
    );
    render(<Home />);
    await waitFor(() => expect(mockApi.hasStudentResult).toHaveBeenCalled());
    expect(screen.queryByTestId('learning-pathway')).not.toBeInTheDocument();
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    await act(async () => {
      resolveEligibility(true);
    });
    expect(await screen.findByTestId('learning-pathway')).toBeInTheDocument();
  });

  // Covers: applies the language resolved by school sync without another lookup

  test('applies the resolved language without a duplicate language lookup', async () => {
    (Util.updateSchStdAttb as jest.Mock).mockImplementationOnce(async () => {
      localStorage.setItem(LANGUAGE, 'kn');
    });
    render(<Home />);
    await waitFor(() => {
      expect(i18n.changeLanguage).toHaveBeenCalledWith('kn');
    });
    expect(mockApi.getLanguageWithId).not.toHaveBeenCalled();
  });

  // Covers: calls downloaded-lesson and background initialization helpers

  test('calls downloaded-lesson and background initialization helpers', async () => {
    render(<Home />);
    await waitFor(() => {
      expect(Util.checkDownloadedLessonsFromLocal).toHaveBeenCalled();
      expect(Util.loadBackgroundImage).toHaveBeenCalled();
    });
  });

  // Covers: calls assignment listeners for linked class and student after join-class event

  test('calls assignment listeners for linked class and student after join-class event', async () => {
    render(<Home />);
    window.dispatchEvent(new Event('JoinClassListner'));
    await waitFor(() => {
      expect(mockApi.assignmentListner).toHaveBeenCalledWith(
        'class-1',
        expect.any(Function),
      );
      expect(mockApi.assignmentUserListner).toHaveBeenCalledWith(
        'stu-1',
        expect.any(Function),
      );
    });
  });

  // Covers: invokes updateLocalAttributes during assignment fetch

  test('invokes updateLocalAttributes during assignment fetch', async () => {
    render(<Home />);
    await waitFor(() => {
      expect(updateLocalAttributes).toHaveBeenCalled();
    });
  });

  // Covers: handles missing language document without crashing

  test('handles missing language document without crashing', async () => {
    mockApi.getLanguageWithId.mockResolvedValue(null);
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  // Covers: handles missing class-school data gracefully

  test('handles missing class-school data gracefully', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue(null);
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  // Covers: returns to home view when home icon clicked from subjects

  test('returns to home view when home icon clicked from subjects', async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText('go-subjects'));
    expect(await screen.findByTestId('subjects-tab')).toBeInTheDocument();
    fireEvent.click(screen.getByText('go-home'));
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  // Covers: stays on home when home icon clicked while already on home

  test('stays on home when home icon clicked while already on home', async () => {
    render(<Home />);
    expect(await screen.findByTestId('learning-pathway')).toBeInTheDocument();
    fireEvent.click(screen.getByText('stay-home'));
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  // Covers: supports sequence of tab transitions

  test('supports sequence of tab transitions', async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText('go-subjects'));
    expect(await screen.findByTestId('subjects-tab')).toBeInTheDocument();

    fireEvent.click(screen.getByText('go-assignment'));
    expect(await screen.findByTestId('assignment-tab')).toBeInTheDocument();

    fireEvent.click(screen.getByText('go-livequiz'));
    expect(await screen.findByTestId('livequiz-tab')).toBeInTheDocument();
  });

  // Covers: reads tab query param on mount when provided

  test('reads tab query param on mount when provided', async () => {
    mockLocationSearch = '?tab=SUBJECTS';
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('subjects-tab')).toBeInTheDocument();
    });
  });

  // Covers: falls back to home tab for unknown tab query value

  test('falls back to home tab for unknown tab query value', async () => {
    mockLocationSearch = '?tab=UNKNOWN_TAB';
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
  });

  // Covers: does not request pending assignments when linked classes are empty

  test('does not request pending assignments when linked classes are empty', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [],
      schools: [{ id: 'school-1', name: 'School One' }],
    });
    mockApi.getPendingAssignments.mockRejectedValue(
      new Error('assignments-failed'),
    );
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('learning-pathway')).toBeInTheDocument();
    });
    expect(mockApi.getPendingAssignments).not.toHaveBeenCalled();
  });

  // Covers: uses history replace for redirect path only when student missing

  test('uses history replace for redirect path only when student missing', async () => {
    render(<Home />);
    await waitFor(() => {
      expect(mockHistoryReplace).not.toHaveBeenCalledWith(PAGES.SELECT_MODE);
    });
  });

  // Covers: stores reward feature flag true in localStorage when enabled

  test('stores reward feature flag true in localStorage when enabled', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(true);
    render(<Home />);
    await waitFor(() => {
      expect(localStorage.getItem(IS_REWARD_FEATURE_ON)).toBe('true');
    });
  });

  // Covers: stores reward feature flag false in localStorage when disabled

  test('stores reward feature flag false in localStorage when disabled', async () => {
    (useFeatureIsOn as jest.Mock).mockReturnValue(false);
    render(<Home />);
    await waitFor(() => {
      expect(localStorage.getItem(IS_REWARD_FEATURE_ON)).toBe('false');
    });
  });

  // Covers: aggregates pending assignment and active live-quiz counts across linked classes

  test('aggregates pending assignment and active live-quiz counts across linked classes', async () => {
    const now = Date.now();
    const past = new Date(now - 60_000).toISOString();
    const future = new Date(now + 60_000).toISOString();
    const expired = new Date(now - 1_000).toISOString();
    const farPast = new Date(now - 120_000).toISOString();

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'class-1' }, { id: 'class-2' }],
      schools: [{ id: 'school-1', name: 'School One' }],
    });
    mockApi.getPendingAssignments.mockImplementation((classId: string) => {
      if (classId === 'class-1') {
        return Promise.resolve([
          { id: 'a1', type: 'HOMEWORK', lesson_id: 'l-1', course_id: 'c-1' },
          {
            id: 'lq-active',
            type: LIVE_QUIZ,
            lesson_id: 'l-2',
            course_id: 'c-1',
            starts_at: past,
            ends_at: future,
          },
        ]);
      }
      return Promise.resolve([
        { id: 'a2', type: 'HOMEWORK', lesson_id: 'l-3', course_id: 'c-2' },
        {
          id: 'lq-expired',
          type: LIVE_QUIZ,
          lesson_id: 'l-4',
          course_id: 'c-2',
          starts_at: farPast,
          ends_at: expired,
        },
      ]);
    });
    mockApi.getLesson.mockImplementation((lessonId: string) =>
      Promise.resolve({
        id: lessonId,
        subject_id: lessonId === 'l-3' ? 'sub-2' : 'sub-1',
      }),
    );

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByTestId('header-assignment-count')).toHaveTextContent(
        '2',
      );
      expect(screen.getByTestId('header-livequiz-count')).toHaveTextContent(
        '1',
      );
      expect(mockApi.getPendingAssignments).toHaveBeenCalledWith(
        'class-1',
        'stu-1',
      );
      expect(mockApi.getPendingAssignments).toHaveBeenCalledWith(
        'class-2',
        'stu-1',
      );
    });
  });

  test('does not let an older Home fetch overwrite newer cached homework', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'home-cache-race-student',
      language_id: 'lang-1',
      stars: 2,
    });
    let finishOlderFetch!: (assignments: Record<string, unknown>[]) => void;
    mockApi.getPendingAssignments
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishOlderFetch = resolve;
          }),
      )
      .mockResolvedValueOnce([
        {
          id: 'new-assignment',
          type: 'HOMEWORK',
          lesson_id: 'new-lesson',
          course_id: 'course-1',
        },
      ]);
    mockApi.getLesson.mockImplementation(async (lessonId: string) => ({
      id: lessonId,
      subject_id: 'course-1',
    }));

    render(<Home />);
    await waitFor(() =>
      expect(mockApi.getPendingAssignments).toHaveBeenCalledTimes(1),
    );
    act(() => mockApi.assignmentListner.mock.calls[0][1]());
    await waitFor(() =>
      expect(
        getCachedHomeworkAssignments('home-cache-race-student', 'class-1')?.[0]
          ?.id,
      ).toBe('new-assignment'),
    );

    await act(async () =>
      finishOlderFetch([
        {
          id: 'old-assignment',
          type: 'HOMEWORK',
          lesson_id: 'old-lesson',
          course_id: 'course-1',
        },
      ]),
    );
    expect(
      getCachedHomeworkAssignments('home-cache-race-student', 'class-1')?.[0]
        ?.id,
    ).toBe('new-assignment');
  });

  test('excludes stale homework assignments from the header assignment count', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'class-1' }],
      schools: [{ id: 'school-1', name: 'School One' }],
    });
    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a-valid',
        type: 'HOMEWORK',
        lesson_id: 'l-valid',
        course_id: 'c-1',
      },
      {
        id: 'a-stale',
        type: 'HOMEWORK',
        lesson_id: 'l-stale',
        course_id: 'c-1',
      },
    ]);
    mockApi.getLesson.mockImplementation((lessonId: string) => {
      if (lessonId === 'l-stale') return Promise.resolve(undefined);
      return Promise.resolve({
        id: 'l-valid',
        subject_id: 'sub-1',
      });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByTestId('header-assignment-count')).toHaveTextContent(
        '1',
      );
    });
  });

  // Covers: keeps no-homework state visible with zero assignment count

  test('keeps no-homework state visible with zero assignment count', async () => {
    mockApi.getPendingAssignments.mockResolvedValue([]);
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('header-assignment-count')).toHaveTextContent(
        '0',
      );
    });
  });

  // Covers: does not register class listener when class id is missing on join-class event

  test('does not register class listener when class id is missing on join-class event', async () => {
    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{}],
      schools: [{ id: 'school-1', name: 'School One' }],
    });
    render(<Home />);
    window.dispatchEvent(new Event('JoinClassListner'));

    await waitFor(() => {
      expect(mockApi.assignmentListner).not.toHaveBeenCalled();
      expect(mockApi.assignmentUserListner).toHaveBeenCalledWith(
        'stu-1',
        expect.any(Function),
      );
    });
  });

  // Covers: routes to assignment page for LIVE_QUIZ url page when student is not linked

  test('routes to assignment page for LIVE_QUIZ url page when student is not linked', async () => {
    mockLocationSearch = `?page=${PAGES.LIVE_QUIZ}`;
    window.history.replaceState({}, '', `/?page=${PAGES.LIVE_QUIZ}`);
    mockApi.isStudentLinked.mockResolvedValue(false);

    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
    });
  });

  // Covers: routes to assignment page for JOIN_CLASS url page

  test('routes to assignment page for JOIN_CLASS url page', async () => {
    jest.useFakeTimers();
    mockLocationSearch = `?page=${PAGES.JOIN_CLASS}`;
    window.history.replaceState({}, '', `/?page=${PAGES.JOIN_CLASS}`);

    render(<Home />);
    act(() => {
      jest.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
    });
    jest.useRealTimers();
  });

  // Covers: starts on assignment tab from url tab param

  test('starts on assignment tab from url tab param', async () => {
    mockLocationSearch = '?tab=ASSIGNMENT';
    render(<Home />);
    await waitFor(() => {
      expect(screen.getByTestId('assignment-tab')).toBeInTheDocument();
      expect(screen.getByTestId('header-current')).toHaveTextContent(
        'ASSIGNMENT',
      );
    });
  });

  // Covers: isLinked cache still refreshes from API and rewrites cache

  test('isLinked cache still refreshes from API and rewrites cache', async () => {
    localStorage.setItem(IS_CONECTED, JSON.stringify({ 'stu-1': false }));
    mockApi.isStudentLinked.mockResolvedValue(true);

    render(<Home />);
    await waitFor(() => {
      expect(mockApi.isStudentLinked).toHaveBeenCalledWith('stu-1');
      const parsed = JSON.parse(localStorage.getItem(IS_CONECTED) || '{}');
      expect(parsed['stu-1']).toBe(true);
    });
  });

  // Covers: isLinked writes API value to cache when empty

  test('isLinked writes API value to cache when empty', async () => {
    localStorage.removeItem(IS_CONECTED);
    mockApi.isStudentLinked.mockResolvedValue(false);

    render(<Home />);
    await waitFor(() => {
      const parsed = JSON.parse(localStorage.getItem(IS_CONECTED) || '{}');
      expect(parsed['stu-1']).toBe(false);
    });
  });

  const createFullPopupConfig = (overrides: any = {}) => ({
    id: 'gb-popup-full-1',
    isActive: true,
    priority: 1,
    screen_name: 'home',
    triggers: { type: 'APP_OPEN', value: 1 },
    schedule: {
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      maxViewsPerDay: 3,
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2026-12-31T23:59:59.000Z',
    },
    content: {
      en: {
        thumbnailImageUrl: '/thumb.png',
        backgroundImageUrl: '/bg.png',
        heading: 'Popup heading',
        subHeading: 'Popup sub heading',
        details: ['A', 'B'],
        buttonText: 'Continue',
      },
      es: {
        thumbnailImageUrl: '/thumb-es.png',
        heading: 'Encabezado',
        buttonText: 'Seguir',
      },
    },
    action: { type: 'DEEP_LINK', target: 'SUBJECTS' },
    ...overrides,
  });

  const fullPopupConfigVariations = [
    {
      name: 'app_open + full content + internal tab action',
      config: createFullPopupConfig(),
    },
    {
      name: 'game_complete trigger variation',
      config: createFullPopupConfig({
        id: 'gb-popup-game-complete',
        triggers: { type: 'GAME_COMPLETE', value: 2 },
      }),
    },
    {
      name: 'time_elapsed trigger variation',
      config: createFullPopupConfig({
        id: 'gb-popup-time-elapsed',
        triggers: { type: 'TIME_ELAPSED', value: 30 },
      }),
    },
    {
      name: 'app_close-like trigger variation',
      config: createFullPopupConfig({
        id: 'gb-popup-app-close-like',
        triggers: { type: 'APP_CLOSE', value: 1 },
      }),
    },
    {
      name: 'uppercase screen_name variation',
      config: createFullPopupConfig({
        id: 'gb-popup-uppercase-screen',
        screen_name: 'HOME',
      }),
    },
    {
      name: 'minimal optional content variation',
      config: createFullPopupConfig({
        id: 'gb-popup-minimal-content',
        content: {
          en: {
            thumbnailImageUrl: '/thumb-min.png',
            heading: 'Minimal heading',
            buttonText: 'Go',
          },
        },
      }),
    },
    {
      name: 'path-based deep-link action variation',
      config: createFullPopupConfig({
        id: 'gb-popup-path-action',
        action: { type: 'DEEP_LINK', target: '/profile' },
      }),
    },
    {
      name: 'external deep-link action variation',
      config: createFullPopupConfig({
        id: 'gb-popup-external-action',
        action: { type: 'DEEP_LINK', target: 'https://example.com/promo' },
      }),
    },
    {
      name: 'no action variation',
      config: createFullPopupConfig({
        id: 'gb-popup-no-action',
        action: undefined,
      }),
    },
  ];

  // Covers: positive matrix for full popup config variations (trigger/screen/content/action payloads) that should trigger popup hooks.
  test.each(fullPopupConfigVariations)(
    'triggers generic popup handlers for fullPopupConfig variation: $name',
    async ({ config }) => {
      (useFeatureValue as jest.Mock).mockImplementation((key, defaultValue) =>
        key === GENERIC_POP_UP ? config : defaultValue,
      );

      render(<Home />);

      await waitFor(() =>
        expect(PopupManager.onAppOpen).toHaveBeenCalledWith(config),
      );
      await waitFor(() =>
        expect(PopupManager.onTimeElapsed).toHaveBeenCalledWith(config),
      );
    },
  );

  // Covers: does NOT trigger generic popup handlers when growthbook returns null

  test('does NOT trigger generic popup handlers when growthbook returns null', async () => {
    (useFeatureValue as jest.Mock).mockImplementation((_, defaultValue) => {
      return defaultValue;
    });

    render(<Home />);

    // allow effects to run
    await new Promise((r) => setTimeout(r, 100));

    expect(PopupManager.onAppOpen).not.toHaveBeenCalled();
    expect(PopupManager.onTimeElapsed).not.toHaveBeenCalled();
  });

  // Covers: false-positive prevention where popup must not trigger until header/screen_name match.
  test.each([
    {
      name: 'screen_name mismatch then match on subjects navigation',
      config: createFullPopupConfig({
        id: 'gb-popup-false-positive-subjects',
        screen_name: 'subjects',
      }),
      clickButtonText: 'go-subjects',
    },
    {
      name: 'screen_name mismatch then match on assignment navigation',
      config: createFullPopupConfig({
        id: 'gb-popup-false-positive-assignment',
        screen_name: 'assignment',
      }),
      clickButtonText: 'go-assignment',
    },
  ])(
    'false-positive prevention: $name',
    async ({ config, clickButtonText }) => {
      (useFeatureValue as jest.Mock).mockImplementation((key, defaultValue) =>
        key === GENERIC_POP_UP ? config : defaultValue,
      );

      render(<Home />);

      await waitFor(() =>
        expect(PopupManager.onAppOpen).not.toHaveBeenCalled(),
      );
      await waitFor(() =>
        expect(PopupManager.onTimeElapsed).not.toHaveBeenCalled(),
      );

      fireEvent.click(await screen.findByText(clickButtonText));

      await waitFor(() =>
        expect(PopupManager.onAppOpen).toHaveBeenCalledWith(config),
      );
      await waitFor(() =>
        expect(PopupManager.onTimeElapsed).toHaveBeenCalledWith(config),
      );
    },
  );

  // Covers: negative payload variants that must never trigger popup hooks.
  test.each([
    {
      name: 'missing screen_name',
      config: { id: 'gb-popup-malformed-no-screen' },
    },
    {
      name: 'empty screen_name',
      config: createFullPopupConfig({ screen_name: '' }),
    },
    { name: 'null popup payload', config: null },
  ])(
    'negative payload: does NOT trigger popup handlers when growthbook payload is $name',
    async ({ config }) => {
      (useFeatureValue as jest.Mock).mockImplementation((key, defaultValue) =>
        key === GENERIC_POP_UP ? config : defaultValue,
      );

      render(<Home />);

      await new Promise((r) => setTimeout(r, 100));

      expect(PopupManager.onAppOpen).not.toHaveBeenCalled();
      expect(PopupManager.onTimeElapsed).not.toHaveBeenCalled();
    },
  );

  // Covers: persist current header in localStorage after navigation click

  test('persist current header in localStorage after navigation click', async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText('go-assignment'));
    await waitFor(() => {
      expect(localStorage.getItem(CURRENT_HEADER)).toBe('ASSIGNMENT');
    });
  });
});
