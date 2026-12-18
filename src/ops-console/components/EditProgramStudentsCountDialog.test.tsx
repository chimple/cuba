import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EditProgramStudentsCountDialog from './EditProgramStudentsCountDialog';

const mockUpdateProgramStudentsCount = jest.fn();
const mockOnClose = jest.fn();
const mockOnSaved = jest.fn();

jest.mock('i18next', () => ({ t: (key: string) => key }));
jest.mock('../../services/ServiceConfig', () => ({
  ServiceConfig: {
    getI: () => ({
      apiHandler: {
        updateProgramStudentsCount: mockUpdateProgramStudentsCount,
      },
    }),
  },
}));

const programDetails = [
  { id: 'program_name', label: 'Program Name', value: 'Program A' },
  { id: 'program_type', label: 'Program Type', value: 'Government' },
  { id: 'program_model', label: 'Program Model', value: 'At Home' },
  {
    id: 'program_date',
    label: 'Program Date',
    value: 'January 1 - December 31',
  },
  { id: 'students_count', label: 'Enrolled Student Count', value: '12' },
];

describe('EditProgramStudentsCountDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateProgramStudentsCount.mockResolvedValue(true);
  });

  it('renders the five fields in order and prepopulates the existing count', () => {
    render(
      <EditProgramStudentsCountDialog
        open
        programId="program-1"
        programDetails={programDetails}
        onClose={mockOnClose}
        onSaved={mockOnSaved}
      />,
    );

    expect(screen.getByLabelText('Program Name')).toBeDisabled();
    expect(screen.getByLabelText('Program Type')).toBeDisabled();
    expect(screen.getByLabelText('Program Model')).toBeDisabled();
    expect(screen.getByLabelText('Program Date')).toBeDisabled();
    expect(
      (screen.getByLabelText('Enrolled Student Count') as HTMLInputElement)
        .value,
    ).toBe('12');
  });

  it('disables Save for invalid values and enables it for zero', async () => {
    const user = userEvent.setup();
    render(
      <EditProgramStudentsCountDialog
        open
        programId="program-1"
        programDetails={programDetails}
        onClose={mockOnClose}
        onSaved={mockOnSaved}
      />,
    );

    const countInput = screen.getByLabelText('Enrolled Student Count');
    const saveButton = screen.getByRole('button', { name: 'Save' });
    for (const value of ['', '-1', '1.5', 'abc']) {
      fireEvent.change(countInput, { target: { value } });
      expect(saveButton).toBeDisabled();
    }

    fireEvent.change(countInput, { target: { value: '0' } });
    expect(saveButton).toBeEnabled();
    expect(mockUpdateProgramStudentsCount).not.toHaveBeenCalled();

    await user.click(saveButton);

    await waitFor(() =>
      expect(mockUpdateProgramStudentsCount).toHaveBeenCalledWith(
        'program-1',
        0,
      ),
    );
    expect(mockOnSaved).toHaveBeenCalledTimes(1);
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });
});
