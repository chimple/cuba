import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { getTodayDateValue } from '../hooks/campaignSetupFormHelpers';
import CampaignSetupPage from './CampaignSetupPage';
import { buildCampaignRewardsPayload } from '../hooks/campaignSetupFormHelpers';
import { CAMPAIGN_OBJECTIVE } from '../../common/constants';

const mockGoBack = jest.fn();
const mockTranslate = (
  key: string,
  options?: Record<string, string | number>,
): string =>
  options
    ? key.replace(/{{(\w+)}}/g, (_match, token: string) =>
        String(options[token] ?? ''),
      )
    : key;

jest.setTimeout(30000);

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: mockTranslate,
  }),
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useHistory: () => ({
    goBack: mockGoBack,
  }),
  useLocation: () => ({
    search: '',
  }),
}));

const mockApiHandler = {
  getCampaignSetupOptions: jest.fn(),
  getAllLanguages: jest.fn(),
  getCampaignAudienceOptions: jest.fn(),
  getCampaignGradesForSchools: jest.fn(),
  getCampaignAudienceSummary: jest.fn(),
  createCampaignAudienceGroup: jest.fn(),
  createCampaignSetup: jest.fn(),
  launchCampaign: jest.fn(),
  getCampaignAssignmentOptions: jest.fn(),
  getParentWhatsappClassesBySchoolId: jest.fn(),
  getCampaignParentsInGroupBySchoolIds: jest.fn(),
  getParentWhatsappParentPhonesByClassId: jest.fn(),
};
const mockAuthHandler = {
  getCurrentUser: jest.fn(),
};

let mockAssignmentComplete = false;

jest.mock('../../services/ServiceConfig', () => ({
  ServiceConfig: {
    getI: () => ({
      apiHandler: mockApiHandler,
      authHandler: mockAuthHandler,
    }),
  },
}));

jest.mock('../components/CampaignSetupSections', () => {
  const React = jest.requireActual('react');
  const actual = jest.requireActual('../components/CampaignSetupSections');

  return {
    ...actual,
    CampaignAssignmentStep: ({
      onAssignmentsChange,
      onCompletionChange,
    }: {
      onAssignmentsChange: (assignments: unknown[]) => void;
      onCompletionChange: (isComplete: boolean) => void;
    }) => {
      React.useEffect(() => {
        onAssignmentsChange(
          mockAssignmentComplete
            ? [
                {
                  batchId: 'campaign-1',
                  gradeId: 'grade-1',
                  schoolIds: ['school-1'],
                  courseId: 'course-1',
                  chapterId: 'chapter-1',
                  lessonId: 'lesson-1',
                  lessonName: 'Lesson 1',
                  subjectName: 'Math',
                  startsAt: '2099-05-01',
                  endsAt: null,
                  type: 'assignment',
                  source: 'campaign',
                  setNumber: 1,
                },
              ]
            : [],
        );
        onCompletionChange(mockAssignmentComplete);
      }, [onAssignmentsChange, onCompletionChange]);

      return <div>Assignment Configuration</div>;
    },
  };
});

const setupApiMocks = () => {
  mockApiHandler.getAllLanguages.mockResolvedValue([
    { id: 'lang-en', code: 'en', name: 'English', sort_index: 1 },
    { id: 'lang-ta', code: 'ta', name: 'Tamil', sort_index: 2 },
  ]);
  mockApiHandler.getCampaignSetupOptions.mockResolvedValue({
    programs: [{ id: 'program-1', name: 'Early Learning' }],
    managers: [{ id: 'manager-1', name: 'Raj Patel' }],
    savedGroups: [],
  });
  mockApiHandler.getCampaignAudienceOptions.mockResolvedValue({
    blocks: ['Block A'],
    schools: [{ id: 'school-1', name: 'School One', block: 'Block A' }],
    grades: [{ id: 'grade-1', name: 'Grade 1' }],
  });
  mockApiHandler.getCampaignGradesForSchools.mockResolvedValue([
    { id: 'grade-1', name: 'Grade 1' },
  ]);
  mockApiHandler.getCampaignAudienceSummary.mockResolvedValue({
    totalStudents: 10,
    grades: [{ gradeId: 'grade-1', gradeName: 'Grade 1', studentCount: 10 }],
  });
  mockApiHandler.createCampaignAudienceGroup.mockResolvedValue({
    id: 'audience-1',
    name: 'Reusable Group',
    programId: 'program-1',
    isAllSchools: true,
    isAllGrades: true,
    schoolIds: [],
    gradeIds: [],
  });
  mockApiHandler.createCampaignSetup.mockResolvedValue({
    campaignId: 'campaign-1',
    targetAudienceId: 'audience-1',
  });
  mockApiHandler.launchCampaign.mockResolvedValue(undefined);
  mockAuthHandler.getCurrentUser.mockResolvedValue({ id: 'user-1' });
  mockApiHandler.getCampaignAssignmentOptions.mockResolvedValue({
    grades: [
      {
        gradeId: 'grade-1',
        subjects: [],
      },
    ],
  });
  mockApiHandler.getParentWhatsappClassesBySchoolId.mockResolvedValue([]);
  mockApiHandler.getCampaignParentsInGroupBySchoolIds.mockResolvedValue(0);
  mockApiHandler.getParentWhatsappParentPhonesByClassId.mockResolvedValue([]);
};

const openSelectAndChoose = async (triggerText: string, optionText: string) => {
  fireEvent.mouseDown(screen.getByText(triggerText));
  fireEvent.click(await screen.findByRole('option', { name: optionText }));
};

const enableSaveGroupReuse = () => {
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Save this group for reuse' }),
  );
};

const getDateValueDaysFromToday = (daysFromToday: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return getTodayDateValue(date);
};

const getCampaignStepper = () => screen.getByLabelText('Campaign steps');

beforeEach(() => {
  jest.clearAllMocks();
  mockAssignmentComplete = false;
  setupApiMocks();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
});

const completeSetupStep = async () => {
  fireEvent.change(screen.getByLabelText('Target Value'), {
    target: { value: '90' },
  });
  fireEvent.change(screen.getByLabelText('Campaign Name'), {
    target: { value: 'ABCD' },
  });
  await openSelectAndChoose('Select Campaign Manager', 'Raj Patel');

  fireEvent.change(screen.getByLabelText('Start Date'), {
    target: { value: getDateValueDaysFromToday(1) },
  });
  fireEvent.change(screen.getByLabelText('End Date'), {
    target: { value: getDateValueDaysFromToday(30) },
  });

  await openSelectAndChoose('Select Program', 'Early Learning');
  await waitFor(() =>
    expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledWith(
      'program-1',
    ),
  );

  expect(await screen.findByText('Students:')).toBeInTheDocument();
  expect(await screen.findByText(/Grade 1/)).toBeInTheDocument();

  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('Assignment Configuration');
};

describe('CampaignSetupPage', () => {
  it('renders setup sections and keeps next disabled until mandatory fields are complete', async () => {
    render(<CampaignSetupPage />);

    expect(
      await screen.findByRole('heading', { name: 'New Campaign' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Objective & Goal')).toBeInTheDocument();
    expect(screen.getByText('Campaign Details')).toBeInTheDocument();
    expect(screen.getByText('Target Audience')).toBeInTheDocument();
    expect(screen.getByText('Save this group for reuse')).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Save this group for reuse' }),
    ).not.toBeChecked();
    expect(
      within(getCampaignStepper()).getByText('Assignments'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('loads campaign name languages from the language API and uses language codes', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    const languageSelect = await screen.findByText('English');
    fireEvent.mouseDown(languageSelect);
    expect(
      await screen.findByRole('option', { name: 'Tamil' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Tamil' }));
    expect(
      screen.getByRole('combobox', { name: 'Campaign Name Language' }),
    ).toHaveTextContent('Tamil');
    expect(
      screen.queryByRole('option', { name: 'Portuguese' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'No languages available' }),
    ).not.toBeInTheDocument();
    expect(mockApiHandler.getAllLanguages).toHaveBeenCalledTimes(1);
  });

  it('shows one translation pair and preserves values when switching languages', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    const languageSelect = screen.getByRole('combobox', {
      name: 'Campaign Name Language',
    });
    const englishHeading = await screen.findByLabelText(
      'English certificate heading',
    );
    const englishSubheading = screen.getByLabelText(
      'English certificate subheading',
    );

    expect(screen.getAllByLabelText(/certificate heading/)).toHaveLength(1);
    expect(screen.getAllByLabelText(/certificate subheading/)).toHaveLength(1);
    fireEvent.change(englishHeading, { target: { value: 'English heading' } });
    fireEvent.change(englishSubheading, {
      target: { value: 'English subheading' },
    });

    fireEvent.mouseDown(languageSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'Tamil' }));
    expect(screen.getByLabelText('Tamil certificate heading')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Tamil certificate heading'), {
      target: { value: 'Tamil heading' },
    });
    fireEvent.change(screen.getByLabelText('Tamil certificate subheading'), {
      target: { value: 'Tamil subheading' },
    });

    fireEvent.mouseDown(languageSelect);
    fireEvent.click(await screen.findByRole('option', { name: 'English' }));
    expect(screen.getByLabelText('English certificate heading')).toHaveValue(
      'English heading',
    );
    expect(screen.getByLabelText('English certificate subheading')).toHaveValue(
      'English subheading',
    );
  });

  it('blocks campaign setup when selected target audience has no students', async () => {
    mockApiHandler.getCampaignAudienceSummary.mockResolvedValue({
      totalStudents: 0,
      grades: [{ gradeId: 'grade-1', gradeName: 'Grade 1', studentCount: 0 }],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    fireEvent.change(screen.getByLabelText('Target Value'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Campaign Name'), {
      target: { value: 'ABCD' },
    });
    await openSelectAndChoose('Select Campaign Manager', 'Raj Patel');
    fireEvent.change(screen.getByLabelText('Start Date'), {
      target: { value: getDateValueDaysFromToday(1) },
    });
    fireEvent.change(screen.getByLabelText('End Date'), {
      target: { value: getDateValueDaysFromToday(30) },
    });
    await openSelectAndChoose('Select Program', 'Early Learning');

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceSummary).toHaveBeenCalled(),
    );
    expect(
      await screen.findByText(
        'Unable to proceed. The selected Target Audience has 0 students.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shows 0 instead of loading when the selected program has no grades', async () => {
    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A'],
      schools: [{ id: 'school-1', name: 'School One', block: 'Block A' }],
      grades: [],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledWith(
        'program-1',
      ),
    );

    expect(await screen.findByText('Blocks:')).toBeInTheDocument();
    expect(screen.getByText('Schools:')).toBeInTheDocument();
    expect(screen.getByText('Students:')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(mockApiHandler.getCampaignAudienceSummary).not.toHaveBeenCalled();
  });

  it('preselects schools after choosing a program', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledWith(
        'program-1',
      ),
    );

    expect(screen.queryByText('Select Blocks')).not.toBeInTheDocument();
    expect(screen.queryByText('Select Schools')).not.toBeInTheDocument();
    expect(screen.queryByText('Select Grade')).not.toBeInTheDocument();

    const schoolField = screen
      .getByText('School')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const schoolSelect = schoolField
      ? within(schoolField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(schoolSelect as HTMLElement);

    const schoolOption = await screen.findByRole('option', {
      name: 'School One',
    });
    expect(within(schoolOption).getByRole('checkbox')).toBeChecked();
  });

  it('refreshes grade options after narrowing the selected schools', async () => {
    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A'],
      schools: [
        { id: 'school-1', name: 'School One', block: 'Block A' },
        { id: 'school-2', name: 'School Two', block: 'Block A' },
      ],
      grades: [
        { id: 'grade-1', name: 'Grade 1' },
        { id: 'grade-2', name: 'Grade 2' },
      ],
    });
    mockApiHandler.getCampaignGradesForSchools.mockImplementation(
      (schoolIds: string[]) =>
        Promise.resolve(
          schoolIds.includes('school-2')
            ? [{ id: 'grade-1', name: 'Grade 1' }]
            : [
                { id: 'grade-1', name: 'Grade 1' },
                { id: 'grade-2', name: 'Grade 2' },
              ],
        ),
    );

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');

    const schoolField = screen
      .getByText('School')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const schoolSelect = schoolField
      ? within(schoolField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(schoolSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'School One' }));
    fireEvent.keyDown(screen.getByRole('listbox'), {
      key: 'Escape',
      code: 'Escape',
    });

    await waitFor(() =>
      expect(mockApiHandler.getCampaignGradesForSchools).toHaveBeenCalledWith([
        'school-2',
      ]),
    );

    const gradeField = screen
      .getByText('Grade')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const gradeSelect = gradeField
      ? within(gradeField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(gradeSelect as HTMLElement);

    const gradeOneOption = await screen.findByRole('option', {
      name: 'Grade 1',
    });
    expect(within(gradeOneOption).getByRole('checkbox')).toBeChecked();
    expect(
      screen.queryByRole('option', { name: 'Grade 2' }),
    ).not.toBeInTheDocument();
  });

  it('preserves selected grades that remain available after a school refresh', async () => {
    let resolveGrades:
      | ((grades: Array<{ id: string; name: string }>) => void)
      | undefined;

    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A'],
      schools: [
        { id: 'school-1', name: 'School One', block: 'Block A' },
        { id: 'school-2', name: 'School Two', block: 'Block A' },
      ],
      grades: [
        { id: 'grade-1', name: 'Grade 1' },
        { id: 'grade-2', name: 'Grade 2' },
      ],
    });
    mockApiHandler.getCampaignGradesForSchools.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGrades = resolve;
        }),
    );

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');
    expect(await screen.findByText(/Grade 1/)).toBeInTheDocument();

    const gradeField = screen
      .getByText('Grade')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const gradeSelect = gradeField
      ? within(gradeField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(gradeSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'Grade 2' }));
    fireEvent.keyDown(screen.getByRole('listbox'), {
      key: 'Escape',
      code: 'Escape',
    });

    const schoolField = screen
      .getByText('School')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const schoolSelect = schoolField
      ? within(schoolField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(schoolSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'School One' }));

    await waitFor(() =>
      expect(mockApiHandler.getCampaignGradesForSchools).toHaveBeenCalledWith([
        'school-2',
      ]),
    );

    await act(async () => {
      resolveGrades?.([{ id: 'grade-1', name: 'Grade 1' }]);
    });

    const refreshedGradeField = screen
      .getByText('Grade')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const refreshedGradeSelect = refreshedGradeField
      ? within(refreshedGradeField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(refreshedGradeSelect as HTMLElement);

    const gradeOneOption = await screen.findByRole('option', {
      name: 'Grade 1',
    });
    expect(within(gradeOneOption).getByRole('checkbox')).toBeChecked();
  });

  it('closes the grade dropdown after all grades are manually unchecked', async () => {
    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A'],
      schools: [{ id: 'school-1', name: 'School One', block: 'Block A' }],
      grades: [
        { id: 'grade-1', name: 'Grade 1' },
        { id: 'grade-2', name: 'Grade 2' },
      ],
    });
    mockApiHandler.getCampaignAudienceSummary.mockResolvedValue({
      totalStudents: 20,
      grades: [
        { gradeId: 'grade-1', gradeName: 'Grade 1', studentCount: 10 },
        { gradeId: 'grade-2', gradeName: 'Grade 2', studentCount: 10 },
      ],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');
    expect(await screen.findByText(/Grade 1/)).toBeInTheDocument();

    const gradeField = screen
      .getByText('Grade')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const gradeSelect = gradeField
      ? within(gradeField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(gradeSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'Grade 1' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Grade 2' }));
    fireEvent.mouseDown(document.body);
    fireEvent.click(document.body);

    await waitFor(() =>
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
    );
    expect(screen.queryByText(/Grade 1 -/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Grade 2 -/)).not.toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('switches dynamic objective fields when homepage pathway campaign is selected', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    expect(screen.getByText('Target Type')).toBeInTheDocument();
    expect(
      within(getCampaignStepper()).getByText('Assignments'),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Homepage Learning Pathway Campaign/i,
      }),
    );

    expect(screen.getByText('Number of Learning Paths')).toBeInTheDocument();
    expect(screen.queryByText('Target Type')).not.toBeInTheDocument();
    expect(
      within(getCampaignStepper()).queryByText('Assignments'),
    ).not.toBeInTheDocument();
    expect(
      within(getCampaignStepper()).getByText('Rewards'),
    ).toBeInTheDocument();
  });

  it('opens date pickers and restricts campaign dates to today onward', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });

    const startDateInput = screen.getByLabelText(
      'Start Date',
    ) as HTMLInputElement;
    const endDateInput = screen.getByLabelText('End Date') as HTMLInputElement;
    const startDatePicker = jest.fn();
    const endDatePicker = jest.fn();

    startDateInput.showPicker = startDatePicker;
    endDateInput.showPicker = endDatePicker;

    expect(startDateInput).toHaveAttribute('min', getTodayDateValue());
    expect(endDateInput).toHaveAttribute('min', getTodayDateValue());

    fireEvent.click(screen.getByLabelText('Open start date picker'));
    fireEvent.click(screen.getByLabelText('Open end date picker'));

    expect(startDatePicker).toHaveBeenCalledTimes(1);
    expect(endDatePicker).toHaveBeenCalledTimes(1);

    fireEvent.change(startDateInput, {
      target: { value: '2099-05-01' },
    });

    expect(endDateInput).toHaveAttribute('min', '2099-05-01');
  });

  it('does not save duplicate audience group names', async () => {
    mockApiHandler.getCampaignSetupOptions.mockResolvedValueOnce({
      programs: [{ id: 'program-1', name: 'Early Learning' }],
      managers: [{ id: 'manager-1', name: 'Raj Patel' }],
      savedGroups: [
        {
          id: 'audience-1',
          name: 'Reusable Group',
          programId: 'program-1',
          isAllSchools: true,
          isAllGrades: true,
          schoolIds: [],
          gradeIds: [],
        },
      ],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');
    enableSaveGroupReuse();
    fireEvent.change(screen.getByPlaceholderText('Enter group name'), {
      target: { value: ' reusable   group ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findAllByText(
        'A saved group with this name already exists.',
      ),
    ).toHaveLength(2);
    expect(mockApiHandler.createCampaignAudienceGroup).not.toHaveBeenCalled();
  });

  it('keeps setup next local-only and advances to assignments', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });

    fireEvent.change(screen.getByLabelText('Target Value'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Campaign Name'), {
      target: { value: 'ABCD' },
    });
    await openSelectAndChoose('Select Campaign Manager', 'Raj Patel');

    fireEvent.change(screen.getByLabelText('Start Date'), {
      target: { value: '2099-05-01' },
    });
    fireEvent.change(screen.getByLabelText('End Date'), {
      target: { value: '2099-05-31' },
    });

    await openSelectAndChoose('Select Program', 'Early Learning');
    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledWith(
        'program-1',
      ),
    );

    expect(await screen.findByText('Students:')).toBeInTheDocument();
    expect(await screen.findByText(/Grade 1/)).toBeInTheDocument();
    expect(mockApiHandler.getCampaignAssignmentOptions).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText('Assignment Configuration'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(mockApiHandler.getCampaignAssignmentOptions).toHaveBeenCalledWith({
        programId: 'program-1',
        schoolIds: ['school-1'],
        gradeIds: ['grade-1'],
      }),
    );
    expect(mockApiHandler.createCampaignSetup).not.toHaveBeenCalled();
    expect(screen.queryByText('Campaign setup saved.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('renders rewards configuration and validates mandatory rank fields', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Rewards Configuration')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Completion is calculated based on assignments completed.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('Minimum Completion (%)').length,
    ).toBeGreaterThan(0);
    fireEvent.mouseDown(screen.getByText('Select Reward Type'));
    expect(
      await screen.findByRole('option', { name: 'Digital Rewards' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Physical Rewards' }),
    ).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('listbox'), {
      key: 'Escape',
      code: 'Escape',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText('Reward type is required.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Minimum completion is required.')).toHaveLength(
      3,
    );
    expect(screen.getAllByText('Reward is required.')).toHaveLength(3);
  });

  it('prevents overlapping reward ranking ranges', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();
    expect(
      mockApiHandler.getParentWhatsappClassesBySchoolId,
    ).not.toHaveBeenCalled();
    expect(
      mockApiHandler.getCampaignParentsInGroupBySchoolIds,
    ).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await openSelectAndChoose('Select Reward Type', 'Digital Rewards');
    fireEvent.change(screen.getByLabelText('Gold Minimum Completion (%)'), {
      target: { value: '70' },
    });
    fireEvent.change(screen.getByLabelText('Silver Minimum Completion (%)'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Minimum Completion (%)'), {
      target: { value: '50' },
    });
    fireEvent.change(screen.getByLabelText('Gold Reward'), {
      target: { value: 'Gold' },
    });
    fireEvent.change(screen.getByLabelText('Silver Reward'), {
      target: { value: 'Silver' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Reward'), {
      target: { value: 'Bronze' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByText(
        'Ranking criteria must be highest for Gold rank, then decrease for each rank.',
      ),
    ).toBeInTheDocument();
  });

  it('builds rewards payload locally and advances to campaign communication timeline', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await openSelectAndChoose('Select Reward Type', 'Digital Rewards');

    fireEvent.change(screen.getByLabelText('Gold Minimum Completion (%)'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Silver Minimum Completion (%)'), {
      target: { value: '70' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Minimum Completion (%)'), {
      target: { value: '50' },
    });
    fireEvent.change(screen.getByLabelText('Gold Reward'), {
      target: { value: 'Certificate of Excellence' },
    });
    fireEvent.change(screen.getByLabelText('Silver Reward'), {
      target: { value: 'Certificate of Merit' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Reward'), {
      target: { value: 'Certificate of Achievement' },
    });

    expect(
      screen.getByText('Students with >=90% completion qualify for Gold rank'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Students with 70% - 89% completion qualify for Silver rank',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByRole('heading', { name: 'Campaign Communication Timeline' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        mockApiHandler.getParentWhatsappClassesBySchoolId,
      ).toHaveBeenCalledTimes(1),
    );
    expect(
      mockApiHandler.getCampaignParentsInGroupBySchoolIds,
    ).toHaveBeenCalledTimes(1);
  });

  it('requires at least one configured communication day before proceeding to summary', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await openSelectAndChoose('Select Reward Type', 'Digital Rewards');

    fireEvent.change(screen.getByLabelText('Gold Minimum Completion (%)'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Silver Minimum Completion (%)'), {
      target: { value: '70' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Minimum Completion (%)'), {
      target: { value: '50' },
    });
    fireEvent.change(screen.getByLabelText('Gold Reward'), {
      target: { value: 'Gold Reward' },
    });
    fireEvent.change(screen.getByLabelText('Silver Reward'), {
      target: { value: 'Silver Reward' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Reward'), {
      target: { value: 'Bronze Reward' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      screen.getByRole('heading', { name: 'Campaign Communication Timeline' }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Continue to Summary' }),
    );

    expect(
      await screen.findAllByText(
        'Configure at least one day to continue to the Summary.',
      ),
    ).toHaveLength(1);
  });

  it('uses lesson criteria for homepage learning pathway rewards', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    fireEvent.click(
      screen.getByRole('button', {
        name: /Homepage Learning Pathway Campaign/i,
      }),
    );
    fireEvent.change(screen.getByLabelText('Number of Learning Paths'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Campaign Name'), {
      target: { value: 'Pathway Campaign' },
    });
    await openSelectAndChoose('Select Campaign Manager', 'Raj Patel');
    fireEvent.change(screen.getByLabelText('Start Date'), {
      target: { value: getDateValueDaysFromToday(1) },
    });
    fireEvent.change(screen.getByLabelText('End Date'), {
      target: { value: getDateValueDaysFromToday(30) },
    });
    await openSelectAndChoose('Select Program', 'Early Learning');
    expect(await screen.findByText('Students:')).toBeInTheDocument();
    expect(mockApiHandler.getCampaignAssignmentOptions).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Rewards Configuration');

    expect(
      within(getCampaignStepper()).queryByText('Assignments'),
    ).not.toBeInTheDocument();
    expect(
      within(getCampaignStepper()).getByText('Rewards'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Number of Lessons').length).toBeGreaterThan(0);

    await openSelectAndChoose('Select Reward Type', 'Digital Rewards');
    fireEvent.change(screen.getByLabelText('Gold Number of Lessons'), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByLabelText('Silver Number of Lessons'), {
      target: { value: '7' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Number of Lessons'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Gold Reward'), {
      target: { value: 'Gold Reward' },
    });
    fireEvent.change(screen.getByLabelText('Silver Reward'), {
      target: { value: 'Silver Reward' },
    });
    fireEvent.change(screen.getByLabelText('Bronze Reward'), {
      target: { value: 'Bronze Reward' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      screen.getByRole('heading', { name: 'Campaign Communication Timeline' }),
    ).toBeInTheDocument();
    expect(mockApiHandler.getCampaignAssignmentOptions).not.toHaveBeenCalled();
    expect(
      screen.queryByText(
        'No campaign days are available yet. Complete assignment setup to generate the communication schedule.',
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByPlaceholderText('Enter daily campaign message...').length,
    ).toBeGreaterThan(0);
  });

  it('hides save-group controls when an existing saved group is selected and restores them when cleared', async () => {
    mockApiHandler.getCampaignSetupOptions.mockResolvedValueOnce({
      programs: [{ id: 'program-1', name: 'Early Learning' }],
      managers: [{ id: 'manager-1', name: 'Raj Patel' }],
      savedGroups: [
        {
          id: 'audience-1',
          name: 'Reusable Group',
          programId: 'program-1',
          isAllSchools: true,
          isAllGrades: true,
          schoolIds: [],
          gradeIds: [],
        },
      ],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    expect(screen.getByText('Save this group for reuse')).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Enter group name'),
    ).not.toBeInTheDocument();

    await openSelectAndChoose('Select a saved group', 'Reusable Group');

    await waitFor(() =>
      expect(
        screen.queryByText('Save this group for reuse'),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByPlaceholderText('Enter group name'),
    ).not.toBeInTheDocument();

    const savedGroupSelect = screen
      .getAllByRole('combobox')
      .find((element) => element.textContent === 'Reusable Group');
    fireEvent.mouseDown(savedGroupSelect as HTMLElement);
    fireEvent.click(
      await screen.findByRole('option', { name: 'Select a saved group' }),
    );

    expect(
      await screen.findByText('Save this group for reuse'),
    ).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Enter group name'),
    ).not.toBeInTheDocument();
    expect(await screen.findByText('Select Program')).toBeInTheDocument();
  });

  it('hides audience helper copy after manual selection', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');

    expect(
      await screen.findByText(
        'all blocks under selected program are included.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('all schools under selected blocks are included.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('all grades under selected schools are included.'),
    ).toBeInTheDocument();

    const blockField = screen
      .getByText('Block')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const blockSelect = blockField
      ? within(blockField).getByRole('combobox')
      : null;
    fireEvent.mouseDown(blockSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'Block A' }));
    fireEvent.keyDown(screen.getByRole('listbox'), {
      key: 'Escape',
      code: 'Escape',
    });

    await waitFor(() =>
      expect(
        screen.queryByText('all blocks under selected program are included.'),
      ).not.toBeInTheDocument(),
    );
  });

  it('restores all target audience options with Select All', async () => {
    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A', 'Block B'],
      schools: [
        { id: 'school-1', name: 'School One', block: 'Block A' },
        { id: 'school-2', name: 'School Two', block: 'Block B' },
      ],
      grades: [{ id: 'grade-1', name: 'Grade 1' }],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select Program', 'Early Learning');

    const blockField = screen
      .getByText('Block')
      .closest('.campaign-setup-field') as HTMLElement;
    fireEvent.mouseDown(within(blockField).getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Block A' }));
    expect(
      await screen.findByRole('option', { name: 'Select All' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Select All' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('option', { name: 'Select All' }),
      ).not.toBeInTheDocument(),
    );

    const schoolField = screen
      .getByText('School')
      .closest('.campaign-setup-field') as HTMLElement;
    fireEvent.mouseDown(within(schoolField).getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'School One' }));
    expect(
      await screen.findByRole('option', { name: 'Select All' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Select All' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('option', { name: 'Select All' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('does not show audience helper copy before a program is selected', async () => {
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });

    expect(
      screen.queryByText('all blocks under selected program are included.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('all schools under selected blocks are included.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('all grades under selected schools are included.'),
    ).not.toBeInTheDocument();
  });

  it('does not show all-included helper copy for partially selected saved groups', async () => {
    mockApiHandler.getCampaignSetupOptions.mockResolvedValueOnce({
      programs: [{ id: 'program-1', name: 'Early Learning' }],
      managers: [{ id: 'manager-1', name: 'Raj Patel' }],
      savedGroups: [
        {
          id: 'audience-1',
          name: 'Partial Group',
          programId: 'program-1',
          isAllSchools: false,
          isAllGrades: false,
          schoolIds: ['school-1'],
          gradeIds: ['grade-1'],
        },
      ],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select a saved group', 'Partial Group');

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledWith(
        'program-1',
      ),
    );

    expect(
      screen.queryByText('all blocks under selected program are included.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('all schools under selected blocks are included.'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('all grades under selected schools are included.'),
    ).not.toBeInTheDocument();
  });

  it('preserves manual audience edits after clearing a saved group selection', async () => {
    mockApiHandler.getCampaignSetupOptions.mockResolvedValueOnce({
      programs: [{ id: 'program-1', name: 'Early Learning' }],
      managers: [{ id: 'manager-1', name: 'Raj Patel' }],
      savedGroups: [
        {
          id: 'audience-1',
          name: 'Partial Group',
          programId: 'program-1',
          isAllSchools: false,
          isAllGrades: false,
          schoolIds: ['school-1'],
          gradeIds: ['grade-1'],
        },
      ],
    });
    mockApiHandler.getCampaignAudienceOptions.mockResolvedValueOnce({
      blocks: ['Block A'],
      schools: [
        { id: 'school-1', name: 'School One', block: 'Block A' },
        { id: 'school-2', name: 'School Two', block: 'Block A' },
      ],
      grades: [
        { id: 'grade-1', name: 'Grade 1' },
        { id: 'grade-2', name: 'Grade 2' },
      ],
    });

    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await openSelectAndChoose('Select a saved group', 'Partial Group');

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledTimes(
        1,
      ),
    );

    const schoolField = screen
      .getByText('School')
      .closest('.campaign-setup-field') as HTMLElement | null;
    const schoolSelect = schoolField
      ? within(schoolField).getByRole('combobox')
      : null;

    fireEvent.mouseDown(schoolSelect as HTMLElement);
    fireEvent.click(await screen.findByRole('option', { name: 'School Two' }));
    fireEvent.keyDown(screen.getByRole('listbox'), {
      key: 'Escape',
      code: 'Escape',
    });

    await waitFor(() =>
      expect(mockApiHandler.getCampaignAudienceOptions).toHaveBeenCalledTimes(
        1,
      ),
    );

    expect(
      screen.queryByText('School One, School Two'),
    ).not.toBeInTheDocument();
  });

  it('uses the header back button to move to the previous step before leaving the page', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();
    expect(screen.getByText('Assignment Configuration')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Back'));

    expect(await screen.findByText('Objective & Goal')).toBeInTheDocument();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('navigates backward through completed step headers only', async () => {
    mockAssignmentComplete = true;
    render(<CampaignSetupPage />);

    await screen.findByRole('heading', { name: 'New Campaign' });
    await completeSetupStep();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Rewards Configuration');

    const stepper = getCampaignStepper();
    const [setupStep, assignmentsStep, rewardsStep, messagingStep] =
      within(stepper).getAllByRole('button');
    expect(setupStep).toBeEnabled();
    expect(assignmentsStep).toBeEnabled();
    expect(rewardsStep).toBeDisabled();
    expect(messagingStep).toBeDisabled();

    fireEvent.click(screen.getByText('Back'));
    expect(
      await screen.findByText('Assignment Configuration'),
    ).toBeInTheDocument();

    fireEvent.click(setupStep);
    expect(await screen.findByText('Objective & Goal')).toBeInTheDocument();
  });

  it('builds rewards payload in the next-step format', () => {
    expect(
      buildCampaignRewardsPayload({
        objective: CAMPAIGN_OBJECTIVE.HOMEWORK,
        targetType: 'percentage_completion',
        targetValue: '90',
        learningPathCount: '',
        campaignName: 'Campaign',
        managerId: 'manager-1',
        startDate: '2026-05-01',
        endDate: '2026-05-31',
        programId: 'program-1',
        groupName: 'Group A',
        rewardType: 'digital_rewards',
        rewardRanks: [
          {
            rank: 1,
            criteriaValue: '90',
            reward: 'Certificate of Excellence',
          },
          { rank: 2, criteriaValue: '70', reward: 'Certificate of Merit' },
          {
            rank: 3,
            criteriaValue: '50',
            reward: 'Certificate of Achievement',
          },
        ],
      }),
    ).toEqual({
      type: 'digital_rewards',
      rules: [
        { rank: 1, min: 90, reward: 'Certificate of Excellence' },
        { rank: 2, min: 70, reward: 'Certificate of Merit' },
        { rank: 3, min: 50, reward: 'Certificate of Achievement' },
      ],
    });
  });
});
