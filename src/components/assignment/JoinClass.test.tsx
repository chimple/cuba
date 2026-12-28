import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import JoinClass from './JoinClass';
import { ServiceConfig } from '../../services/ServiceConfig';
import { Util } from '../../utility/util';
import { AudioUtil } from '../../utility/AudioUtil';
import { MemoryRouter, Route } from 'react-router';
import { POST_LESSON_CLASS_ENROLLMENT_PROMPT } from '../../common/constants/rewardsPathway';
import { SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG } from '../../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';

/* ======================= MOCKS ======================= */

jest.mock('i18next', () => {
  const i18n = {
    use: jest.fn().mockReturnThis(), // 🔥 chainable
    init: jest.fn(),
    t: (key: string) => key,
    changeLanguage: jest.fn(),
  };
  return i18n;
});

const mockI18nLanguage = { current: 'en' };
const mockFeatureValues: { current: Record<string, unknown> } = { current: {} };

jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureValue: (key: string, fallback: unknown) =>
    mockFeatureValues.current[key] ?? fallback,
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      changeLanguage: jest.fn(),
      get language() {
        return mockI18nLanguage.current;
      },
    },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: jest.fn(),
  },
}));

jest.mock('../../utility/AudioUtil', () => ({
  AudioUtil: {
    playAudioOrTts: jest.fn().mockResolvedValue(true),
    stopAudioUrlOrTtsPlayback: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../../utility/util');
jest.mock('../../common/onlineOfflineErrorMessageHandler', () => ({
  useOnlineOfflineErrorMessageHandler: () => ({
    online: true,
    presentToast: jest.fn(),
  }),
}));

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: jest.fn(() => false),
  },
  registerPlugin: jest.fn(() => ({})),
}));

jest.mock('@capacitor/keyboard', () => ({
  Keyboard: {
    setScroll: jest.fn(),
    addListener: jest.fn(),
  },
}));

/* ======================= API MOCK ======================= */

const mockApi = {
  getDataByInviteCodeNew: jest.fn(),
  isSyncInProgress: jest.fn(),
  linkStudent: jest.fn(),
  updateStudent: jest.fn(),
  storeJoinClassLookupDataLocally: jest.fn(),
  updateSchoolLastModified: jest.fn(),
  updateClassLastModified: jest.fn(),
  updateUserLastModified: jest.fn(),
};

/* ======================= TEST DATA ======================= */

const mockStudent = {
  id: 'student-1',
  name: 'Rahul',
  age: 10,
  gender: 'M',
  avatar: '',
  image: '',
  curriculum_id: '1',
  grade_id: '5',
  language_id: 'en',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockI18nLanguage.current = 'en';
  mockFeatureValues.current = {
    [POST_LESSON_CLASS_ENROLLMENT_PROMPT]: { voiceoverEnabled: true },
    [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
      global_enable: false,
      voiceoverEnabled: false,
    },
  };
  mockApi.isSyncInProgress.mockReturnValue(false);

  jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
    apiHandler: mockApi,
  } as any);

  (Util.getCurrentStudent as jest.Mock).mockReturnValue(mockStudent);
  (Util.subscribeToClassTopic as jest.Mock).mockImplementation(() => {});
});

/* ======================= BASIC RENDER ======================= */

describe('JoinClass – basic rendering', () => {
  test('renders Join Class screen', async () => {
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        'Join your school by entering your details below',
      ),
    ).toBeInTheDocument();
  });

  test('confirm button is disabled initially', async () => {
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    const confirmBtn = screen.getByText('Join').closest('button');
    expect(confirmBtn).toBeDisabled();
  });

  test('keeps the HW form missing fields highlighted by default', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      ...mockStudent,
      name: '',
    });
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    const fields = screen.getAllByRole('textbox');
    expect(fields[0]).toHaveAttribute('aria-invalid', 'true');
    expect(fields[1]).toHaveAttribute('aria-invalid', 'true');
  });

  test.each([
    ['name', 0],
    ['class code', 1],
  ])(
    'keeps the Homework %s field visible above the keyboard',
    async (_field, index) => {
      (Util.getCurrentStudent as jest.Mock).mockReturnValue({
        ...mockStudent,
        name: '',
      });
      render(
        <MemoryRouter>
          <JoinClass notificationPrompt keyboardOpen onClassJoin={jest.fn()} />
        </MemoryRouter>,
      );

      const input = screen.getAllByRole('textbox')[index as number];
      input.scrollIntoView = jest.fn();
      await userEvent.click(input);
      await waitFor(() =>
        expect(input.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' }),
      );
    },
  );
});

/* ======================= INVITE CODE LOOKUP ======================= */

describe('JoinClass – invite code lookup', () => {
  test('fetches class info when valid code entered', async () => {
    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'ABC School',
        class_name: '5A',
      },
      classData: { id: 'class-1', school_id: 'school-1', name: '5A' },
      schoolData: { id: 'school-1', name: 'ABC School' },
    });

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123456',
    );

    await waitFor(() => {
      expect(mockApi.getDataByInviteCodeNew).toHaveBeenCalledWith(123456);
    });

    expect(
      await screen.findByText('School: ABC School, Class: 5A'),
    ).toBeInTheDocument();
  });

  test('shows error when invite code is invalid', async () => {
    mockApi.getDataByInviteCodeNew.mockRejectedValue(
      new Error('Invalid inviteCode'),
    );

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '999999',
    );

    await waitFor(() => {
      expect(
        screen.getByText('Invalid Code. Please check & try again!'),
      ).toBeInTheDocument();
    });
  });

  test('does not call API when invite code length < 6', async () => {
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123',
    );

    expect(mockApi.getDataByInviteCodeNew).not.toHaveBeenCalled();
  });

  test('only numeric values are accepted in invite code input', async () => {
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    const input = screen.getByPlaceholderText(
      'Enter class code given by teacher',
    );

    await userEvent.type(input, '12ab34');

    expect(input).toHaveValue('1234');
  });
});

/* ======================= JOIN FLOW ======================= */

describe('JoinClass – join flow', () => {
  test('existing GrowthBook configurations stay silent until voiceover is enabled', () => {
    mockFeatureValues.current = {
      [POST_LESSON_CLASS_ENROLLMENT_PROMPT]: {
        enabled: true,
        maxDisplays: 7,
        frequencyDays: 1,
      },
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
      },
    };

    render(
      <MemoryRouter>
        <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Replay audio' })).toBeNull();
  });

  test('does not narrate or show the speaker in either flow when voiceover is off', () => {
    mockFeatureValues.current = {
      [POST_LESSON_CLASS_ENROLLMENT_PROMPT]: { voiceoverEnabled: false },
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: false,
      },
    };

    const { rerender } = render(
      <MemoryRouter>
        <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );
    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Replay audio' })).toBeNull();
    expect(
      screen.getByText(
        'Join your school: Ask your teacher for the class code and enter it below.',
      ),
    ).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <JoinClass notificationPrompt onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );
    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Replay audio' })).toBeNull();
  });

  test('stops narration when GrowthBook turns off the post-lesson voiceover', async () => {
    const { rerender } = render(
      <MemoryRouter>
        <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(1),
    );

    mockFeatureValues.current = {
      ...mockFeatureValues.current,
      [POST_LESSON_CLASS_ENROLLMENT_PROMPT]: { voiceoverEnabled: false },
    };
    rerender(
      <MemoryRouter>
        <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    expect(AudioUtil.stopAudioUrlOrTtsPlayback).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Replay audio' })).toBeNull();
  });

  test('the Homework configuration enables voiceover even with notifications disabled', async () => {
    mockFeatureValues.current = {
      [POST_LESSON_CLASS_ENROLLMENT_PROMPT]: { voiceoverEnabled: false },
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: true,
      },
    };

    render(
      <MemoryRouter>
        <JoinClass notificationPrompt onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(1),
    );
    expect(
      screen.getByRole('button', { name: 'Replay audio' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Replay audio' }).parentElement,
    ).toHaveClass('join-class-parent-container--notification');
  });

  test('the regular Homework form plays audio only when its speaker is tapped', async () => {
    mockFeatureValues.current = {
      ...mockFeatureValues.current,
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: true,
      },
    };
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();
    const heading = screen.getByText(
      'Join your school: Ask your teacher for the class code and enter it below.',
    );
    const speaker = screen.getByRole('button', { name: 'Play audio' });
    expect(heading.parentElement).toContainElement(speaker);
    await userEvent.click(speaker);
    await waitFor(() =>
      expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(1),
    );
  });

  test('the Homework overlay waits for a tap on a normal tab visit', async () => {
    mockFeatureValues.current = {
      ...mockFeatureValues.current,
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: true,
      },
    };
    render(
      <MemoryRouter>
        <JoinClass
          notificationPrompt
          autoPlayVoiceover={false}
          onClassJoin={jest.fn()}
        />
      </MemoryRouter>,
    );

    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();
    const speaker = screen.getByRole('button', { name: 'Play audio' });
    await userEvent.click(speaker);
    expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(1);
  });

  test('narrates the notification card only while that enrollment flow is active', async () => {
    const onClassJoin = jest.fn();
    const { rerender } = render(
      <MemoryRouter>
        <JoinClass onClassJoin={onClassJoin} />
      </MemoryRouter>,
    );
    expect(AudioUtil.playAudioOrTts).not.toHaveBeenCalled();

    mockFeatureValues.current = {
      ...mockFeatureValues.current,
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: true,
      },
    };
    rerender(
      <MemoryRouter>
        <JoinClass notificationPrompt onClassJoin={onClassJoin} />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(1),
    );
    expect(screen.queryByText('Add your school!')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Replay audio' }),
    ).toBeInTheDocument();

    mockFeatureValues.current = {
      ...mockFeatureValues.current,
      [SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG]: {
        global_enable: false,
        voiceoverEnabled: false,
      },
    };
    rerender(
      <MemoryRouter>
        <JoinClass onClassJoin={onClassJoin} />
      </MemoryRouter>,
    );
    expect(AudioUtil.stopAudioUrlOrTtsPlayback).toHaveBeenCalled();
  });

  test.each([
    ['en', 'join_school_en_v3.mp3'],
    ['hi', 'join_school_hi_v2.mp3'],
    ['kn', 'join_school_kn_final_v1.mp3'],
    ['mr', 'join_school_mr_v3.mp3'],
    ['pt', 'join_school_pt_african_v2.mp3'],
  ])(
    'plays the %s enrollment voiceover and replays it on tap',
    async (language, file) => {
      mockI18nLanguage.current = language;
      render(
        <MemoryRouter>
          <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
        </MemoryRouter>,
      );

      const audioUrl = `/assets/audios/classEnrollment/${file}`;
      await waitFor(() =>
        expect(AudioUtil.playAudioOrTts).toHaveBeenCalledWith(
          expect.objectContaining({ audioUrl, languageCode: language }),
        ),
      );
      expect(
        screen.getByText(
          'Join your school: Ask your teacher for the class code and enter it below.',
        ),
      ).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole('button', { name: 'Replay audio' }),
      );
      expect(AudioUtil.playAudioOrTts).toHaveBeenCalledTimes(2);
    },
  );

  test('prompt requires a missing child name and allows correction of an invalid code', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      ...mockStudent,
      name: '',
    });
    mockApi.getDataByInviteCodeNew
      .mockRejectedValueOnce(new Error('Invalid inviteCode'))
      .mockResolvedValueOnce({
        inviteData: {
          class_id: 'class-1',
          school_id: 'school-1',
          school_name: 'ABC School',
          class_name: '5A',
        },
        classData: { id: 'class-1', school_id: 'school-1', name: '5A' },
        schoolData: { id: 'school-1', name: 'ABC School' },
      });
    render(
      <MemoryRouter>
        <JoinClass prompt onClose={jest.fn()} onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );
    const code = screen.getByPlaceholderText(
      'Enter class code given by teacher',
    );
    const name = screen.getByPlaceholderText('Enter the child’s full name');
    const join = screen.getByRole('button', { name: 'JOIN' });
    expect(screen.getByText('Add your school!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(code).toHaveAttribute('aria-invalid', 'false');
    expect(join).toBeDisabled();
    await userEvent.type(code, '999999');
    expect(
      await screen.findByText('Invalid Code. Please check & try again!'),
    ).toBeInTheDocument();
    expect(code).toHaveAttribute('aria-invalid', 'true');
    await userEvent.clear(code);
    await userEvent.type(code, '123456');
    await waitFor(() =>
      expect(
        screen.queryByText('Invalid Code. Please check & try again!'),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('ABC School, 5A')).toBeInTheDocument();
    expect(join).toBeDisabled();
    await userEvent.type(name, 'Rahul');
    await waitFor(() => expect(join).not.toBeDisabled());
  });
  test('join class calls linkStudent and callbacks', async () => {
    const onClassJoin = jest.fn();
    const classData = { id: 'class-1', school_id: 'school-1', name: '5A' };
    const schoolData = { id: 'school-1', name: 'ABC School' };

    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'ABC School',
        class_name: '5A',
      },
      classData,
      schoolData,
    });

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={onClassJoin} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123456',
    );

    const confirmBtn = screen.getByRole('button', { name: /join/i });

    await waitFor(() => expect(confirmBtn).not.toBeDisabled());
    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockApi.linkStudent).toHaveBeenCalledWith(123456, 'student-1');
      expect(mockApi.storeJoinClassLookupDataLocally).toHaveBeenCalledWith(
        classData,
        schoolData,
      );
      expect(onClassJoin).toHaveBeenCalled();
    });
  });

  test('updates student name when missing before joining', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      ...mockStudent,
      name: '',
    });

    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'ABC School',
        class_name: '5A',
      },
      classData: { id: 'class-1', school_id: 'school-1', name: '5A' },
      schoolData: { id: 'school-1', name: 'ABC School' },
    });

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter the child’s full name'),
      'Rahul',
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123456',
    );

    await userEvent.click(screen.getByText('Join'));

    await waitFor(() => {
      expect(mockApi.updateStudent).toHaveBeenCalled();
    });
  });

  test('shows a generic UI error while keeping join failure details in logs', async () => {
    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'ABC School',
        class_name: '5A',
      },
      classData: { id: 'class-1', school_id: 'school-1', name: '5A' },
      schoolData: { id: 'school-1', name: 'ABC School' },
    });
    mockApi.linkStudent.mockRejectedValue(
      new Error('Student is already linked to this class.'),
    );

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123456',
    );

    const confirmBtn = screen.getByRole('button', { name: /join/i });
    await waitFor(() => expect(confirmBtn).not.toBeDisabled());
    await userEvent.click(confirmBtn);

    expect(
      await screen.findByText('Something went wrong. Please try again.'),
    ).toBeInTheDocument();
  });

  test('confirm stays enabled while background sync is running and waits for sync after join', async () => {
    const onClassJoin = jest.fn();
    let syncInProgress = true;

    mockApi.isSyncInProgress.mockImplementation(() => syncInProgress);
    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'ABC School',
        class_name: '5A',
      },
      classData: { id: 'class-1', school_id: 'school-1', name: '5A' },
      schoolData: { id: 'school-1', name: 'ABC School' },
    });
    mockApi.linkStudent.mockImplementation(async () => {
      window.setTimeout(() => {
        syncInProgress = false;
      }, 50);
    });

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={onClassJoin} />
      </MemoryRouter>,
    );

    await userEvent.type(
      screen.getByPlaceholderText('Enter class code given by teacher'),
      '123456',
    );

    const confirmBtn = await screen.findByRole('button', { name: /join/i });
    expect(confirmBtn).not.toBeDisabled();

    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockApi.linkStudent).toHaveBeenCalledWith(123456, 'student-1');
      expect(onClassJoin).toHaveBeenCalled();
    });
  });
});

/* ======================= URL PARAM HANDLING ======================= */

describe('JoinClass – URL params', () => {
  test('auto-fetches class when classCode param exists', async () => {
    mockApi.getDataByInviteCodeNew.mockResolvedValue({
      inviteData: {
        class_id: 'class-1',
        school_id: 'school-1',
        school_name: 'Auto School',
        class_name: 'Auto Class',
      },
      classData: { id: 'class-1', school_id: 'school-1', name: 'Auto Class' },
      schoolData: { id: 'school-1', name: 'Auto School' },
    });

    render(
      <MemoryRouter initialEntries={['/join?classCode=123456']}>
        <Route path="/join">
          <JoinClass onClassJoin={jest.fn()} />
        </Route>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApi.getDataByInviteCodeNew).toHaveBeenCalledWith(123456);
    });

    expect(
      await screen.findByText('School: Auto School, Class: Auto Class'),
    ).toBeInTheDocument();
  });

  test('ignores invalid classCode param', async () => {
    render(
      <MemoryRouter initialEntries={['/join?classCode=abc']}>
        <Route path="/join">
          <JoinClass onClassJoin={jest.fn()} />
        </Route>
      </MemoryRouter>,
    );

    expect(mockApi.getDataByInviteCodeNew).not.toHaveBeenCalled();
  });
});

/* ======================= EDGE CASES ======================= */

describe('JoinClass – edge cases', () => {
  test('does not crash when student is null', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(null);

    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        'Join your school by entering your details below',
      ),
    ).toBeInTheDocument();
  });

  test('confirm button remains disabled when form is invalid', async () => {
    render(
      <MemoryRouter>
        <JoinClass onClassJoin={jest.fn()} />
      </MemoryRouter>,
    );

    const confirmBtn = screen.getByText('Join').closest('button');
    expect(confirmBtn).toBeDisabled();
  });
});
