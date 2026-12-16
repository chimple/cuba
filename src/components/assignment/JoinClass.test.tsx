import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import JoinClass from './JoinClass';
import { ServiceConfig } from '../../services/ServiceConfig';
import { Util } from '../../utility/util';
import { MemoryRouter, Route } from 'react-router';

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

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      changeLanguage: jest.fn(),
    },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: jest.fn(),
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
      await screen.findByText('Join your school by entering your details below'),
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

    const input = screen.getByPlaceholderText('Enter class code given by teacher');

    await userEvent.type(input, '12ab34');

    expect(input).toHaveValue('1234');
  });
});

/* ======================= JOIN FLOW ======================= */

describe('JoinClass – join flow', () => {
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
      await screen.findByText('Join your school by entering your details below'),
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
