import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DisplayStudents from './DisplayStudents';
import { MODES, PAGES } from '../common/constants';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import { schoolUtil } from '../utility/schoolUtil';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { updateLocalAttributes, useGbContext } from '../growthbook/Growthbook';
import { useOnlineOfflineErrorMessageHandler } from '../common/onlineOfflineErrorMessageHandler';
import logger from '../utility/logger';

const mockHistoryReplace = jest.fn();
const mockSetGbUpdated = jest.fn();
const mockPresentToast = jest.fn();
const mockLocation = {
  pathname: '/display-students',
  search: '',
  state: undefined,
};

const mockApi = {
  getParentStudentProfiles: jest.fn(),
  getStudentClassesAndSchools: jest.fn(),
  getClassById: jest.fn(),
};

interface StudentFixture {
  id: string;
  name: string;
  avatar: string;
  image?: string;
  language_id: string;
  grade_id: string;
  age: number;
}

interface ChimpleLogoProps {
  header: string;
  msg?: string[];
}

interface SkeltonLoadingProps {
  header: boolean;
}

interface ParentalLockProps {
  handleClose: React.MouseEventHandler<HTMLButtonElement>;
  onHandleClose: React.MouseEventHandler<HTMLButtonElement>;
}

jest.mock('../utility/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

jest.mock('@ionic/react', () => ({
  IonPage: (props: React.HTMLAttributes<HTMLDivElement>) => (
    <div data-testid="ion-page" {...props} />
  ),
  IonContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  useIonToast: () => [jest.fn()],
}));

jest.mock('react-router', () => ({
  useHistory: () => ({
    replace: mockHistoryReplace,
    location: { pathname: '/display-students' },
  }),
  useLocation: () => mockLocation,
}));

jest.mock('i18next', () => ({
  t: (k: string) => k,
}));

jest.mock('./assets/brandLogoIcon.svg', () => ({
  ReactComponent: (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

jest.mock('../i18n', () => ({
  __esModule: true,
  default: {
    changeLanguage: jest.fn().mockResolvedValue(undefined),
    language: 'en',
  },
}));

jest.mock('../components/ChimpleLogo', () => (props: ChimpleLogoProps) => (
  <div data-testid="chimple-logo">
    <div>{props.header}</div>
    {props.msg?.map((m: string) => (
      <span key={m}>{m}</span>
    ))}
  </div>
));

jest.mock('../components/Loading', () => () => <div data-testid="loading" />);

jest.mock(
  '../components/SkeltonLoading',
  () => (props: SkeltonLoadingProps) => (
    <div data-testid="skeleton-loading">{String(props.header)}</div>
  ),
);

jest.mock(
  '../components/parent/ParentalLock',
  () => (props: ParentalLockProps) => (
    <div data-testid="parental-lock">
      <button type="button" onClick={props.handleClose}>
        keep-open
      </button>
      <button type="button" onClick={props.onHandleClose}>
        close-lock
      </button>
    </div>
  ),
);

jest.mock('../utility/util');

jest.mock('../utility/schoolUtil', () => ({
  schoolUtil: {
    getCurrMode: jest.fn(),
    setCurrMode: jest.fn(),
    setCurrentClass: jest.fn(),
  },
}));

jest.mock('../growthbook/Growthbook', () => ({
  useGbContext: jest.fn(),
  updateLocalAttributes: jest.fn(),
}));

jest.mock('../common/onlineOfflineErrorMessageHandler', () => ({
  useOnlineOfflineErrorMessageHandler: jest.fn(),
}));

jest.mock('../services/ServiceConfig', () => ({
  ServiceConfig: {
    getI: jest.fn(),
  },
}));

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    getPlatform: jest.fn(),
    isNativePlatform: jest.fn(),
  },
  registerPlugin: jest.fn(() => ({})),
}));

jest.mock('@capacitor/screen-orientation', () => ({
  ScreenOrientation: {
    lock: jest.fn(),
  },
}));

describe('DisplayStudents', () => {
  const students = [
    {
      id: 'stu-1',
      name: 'Student One',
      avatar: 'fox',
      image: 'https://cdn/stu-1.png',
      language_id: 'lang-1',
      grade_id: 'grade-1',
      age: 7,
    },
    {
      id: 'stu-2',
      name: '',
      avatar: 'lion',
      language_id: 'lang-2',
      grade_id: 'grade-2',
      age: 8,
    },
  ] satisfies StudentFixture[];

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();

    (ServiceConfig.getI as jest.Mock).mockReturnValue({
      apiHandler: mockApi,
    });

    (useGbContext as jest.Mock).mockReturnValue({
      setGbUpdated: mockSetGbUpdated,
    });

    (useOnlineOfflineErrorMessageHandler as jest.Mock).mockReturnValue({
      online: true,
      presentToast: mockPresentToast,
    });

    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);
    (Capacitor.getPlatform as jest.Mock).mockReturnValue('web');

    (schoolUtil.getCurrMode as jest.Mock).mockResolvedValue(MODES.PARENT);

    (Util.loadBackgroundImage as jest.Mock).mockImplementation(() => {});
    (Util.mergeStudentsByUpdatedAt as jest.Mock).mockImplementation((s) => s);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(undefined);
    (Util.setCurrentStudent as jest.Mock).mockResolvedValue(undefined);
    (Util.ensureLidoCommonAudioForStudent as jest.Mock).mockResolvedValue(
      undefined,
    );

    mockApi.getParentStudentProfiles.mockResolvedValue(students);

    mockApi.getStudentClassesAndSchools.mockResolvedValue({
      classes: [{ id: 'class-1' }],
      schools: [{ id: 'school-1' }],
    });

    mockApi.getClassById.mockResolvedValue({ id: 'class-1', name: 'Class 1' });
  });

  const clickStudentOnePlayButton = async (): Promise<void> => {
    await screen.findByText('Student One');
    const playButton = document.getElementById('display-students-play-button');
    expect(playButton).not.toBeNull();

    await act(async () => {
      fireEvent.click(playButton as HTMLElement);
    });
  };

  test('loads background image and fetches student profiles on mount', async () => {
    render(<DisplayStudents />);

    await waitFor(() => {
      expect(Util.loadBackgroundImage).toHaveBeenCalled();
      expect(mockApi.getParentStudentProfiles).toHaveBeenCalled();
    });
  });

  test('renders welcome copy and student cards after loading', async () => {
    render(<DisplayStudents />);

    expect(await screen.findByText('Welcome to Chimple!')).toBeInTheDocument();
    expect(screen.getByText("Select the child's profile")).toBeInTheDocument();
    expect(await screen.findByText('Student One')).toBeInTheDocument();
  });

  test('marks the page for web-only display styling on web platform', async () => {
    render(<DisplayStudents />);

    expect(await screen.findByTestId('ion-page')).toHaveClass(
      'display-students-web',
    );
  });

  test('does not mark the page for web-only display styling on native platform', async () => {
    (Capacitor.getPlatform as jest.Mock).mockReturnValue('android');

    render(<DisplayStudents />);

    expect(await screen.findByTestId('ion-page')).not.toHaveClass(
      'display-students-web',
    );
  });

  test('updates growthbook child-count attributes when students are loaded', async () => {
    render(<DisplayStudents />);

    await waitFor(() => {
      expect(updateLocalAttributes).toHaveBeenCalledWith({
        count_of_children: 2,
      });
      expect(mockSetGbUpdated).toHaveBeenCalledWith(true);
    });
  });

  test('locks orientation when running on native platform', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);

    render(<DisplayStudents />);

    await waitFor(() => {
      expect(ScreenOrientation.lock).toHaveBeenCalledWith({
        orientation: 'landscape',
      });
    });
  });

  test('opens parental lock popup when Parent button is clicked', async () => {
    render(<DisplayStudents />);

    fireEvent.click(await screen.findByRole('button', { name: 'Parent' }));

    expect(screen.getByTestId('parental-lock')).toBeInTheDocument();
  });

  test('sets current class undefined when linked class list is empty', async () => {
    const warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {});

    mockApi.getStudentClassesAndSchools.mockResolvedValueOnce({
      classes: [],
      schools: [],
    });

    render(<DisplayStudents />);

    await clickStudentOnePlayButton();

    await waitFor(
      () => {
        expect(schoolUtil.setCurrentClass).toHaveBeenCalledWith(undefined);
        expect(warnSpy).toHaveBeenCalledWith(
          'No classes found for the student.',
        );
      },
      { timeout: 3000 },
    );

    warnSpy.mockRestore();
  });

  test('ensures lido common audio when student profile is selected', async () => {
    render(<DisplayStudents />);

    await clickStudentOnePlayButton();

    await waitFor(() => {
      expect(Util.ensureLidoCommonAudioForStudent).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'stu-1' }),
      );
    });
  });

  test('navigates to home when profile is complete', async () => {
    window.history.replaceState(
      {},
      '',
      '/display-students?tab=ASSIGNMENT&page=/join-class',
    );

    render(<DisplayStudents />);

    await clickStudentOnePlayButton();

    await waitFor(() => {
      expect(mockHistoryReplace).toHaveBeenCalledWith({
        pathname: PAGES.HOME,
        search: '',
        hash: '',
        state: undefined,
      });
    });
  });
});
