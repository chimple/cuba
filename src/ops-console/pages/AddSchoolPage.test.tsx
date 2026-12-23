import React from 'react';
import { render } from '@testing-library/react';
import AddSchoolPage from './AddSchoolPage';

const mockSchoolCourseSelector = jest.fn(() => null);

jest.mock('../hooks/useAddSchoolPage', () => ({
  useAddSchoolPage: () => ({
    history: { push: jest.fn(), goBack: jest.fn() },
    editData: undefined,
    schoolName: 'Test school',
    fieldCoordinator: null,
    fieldCoordinators: [],
    lockDropdowns: false,
    program: null,
    programs: [],
    setFieldCoordinator: jest.fn(),
    setProgram: jest.fn(),
    errorMessage: '',
    handleUdiseChange: jest.fn(),
    schoolModelOptions: [],
    schoolModel: '',
    language: '',
    languages: [],
    loading: false,
    isWhatsAppEnabled: false,
    setStudentLoginType: jest.fn(),
    studentLoginType: '',
    setSchoolModel: jest.fn(),
    setLanguage: jest.fn(),
    setIsWhatsAppEnabled: jest.fn(),
    setSchoolName: jest.fn(),
    setWhatsAppBotNumber: jest.fn(),
    udise: '',
    whatsAppBotNumber: '',
    courses: [],
    courseRemovalError: '',
    grades: [],
    isCoursesLoading: false,
    selectedCourseIds: ['course-1'],
    selectedGradeIds: ['grade-1'],
    onGradeChange: jest.fn(),
    toggleCourse: jest.fn(),
    curriculums: [{ id: 'curriculum-1', name: 'NCERT' }],
    subjects: [{ id: 'subject-1', name: 'English' }],
    selectedCurriculumIds: ['curriculum-1'],
    selectedSubjectIds: ['subject-1'],
    setSelectedGradeIds: jest.fn(),
    setSelectedCurriculumIds: jest.fn(),
    setSelectedSubjectIds: jest.fn(),
    isSaveDisabled: jest.fn(() => false),
    handleApprove: jest.fn(),
    isSaving: false,
    address: {},
    blocks: [],
    districts: [],
    states: [],
    handleAddressChange: jest.fn(),
    isBlocksLoading: false,
    isDistrictsLoading: false,
    isStatesLoading: false,
    contacts: [],
    handleContactChange: jest.fn(),
  }),
}));

jest.mock('../components/addSchool/SchoolCourseSelector', () => ({
  SchoolCourseSelector: (props: unknown) => {
    mockSchoolCourseSelector(props);
    return null;
  },
}));
jest.mock('../components/Breadcrumb', () => () => null);
jest.mock(
  '../components/SchoolRequestComponents/ContactFormSection',
  () => () => null,
);
jest.mock('../components/addSchool/AddSchoolDetailsSection', () => ({
  AddSchoolDetailsSection: () => null,
}));
jest.mock('../components/addSchool/AddSchoolFormSections', () => ({
  AddSchoolAddressSection: () => null,
  AddSchoolProgramSection: () => null,
}));

it('passes curriculum and subject selections to the course selector', () => {
  render(<AddSchoolPage />);

  expect(mockSchoolCourseSelector).toHaveBeenCalledWith(
    expect.objectContaining({
      curriculums: [{ id: 'curriculum-1', name: 'NCERT' }],
      subjects: [{ id: 'subject-1', name: 'English' }],
      selectedCurriculumIds: ['curriculum-1'],
      selectedSubjectIds: ['subject-1'],
      onCurriculumChange: expect.any(Function),
      onSubjectChange: expect.any(Function),
    }),
  );
});
