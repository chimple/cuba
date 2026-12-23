import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { SchoolCurriculumSubjectFields } from './SchoolCurriculumSubjectFields';

jest.mock('i18next', () => ({ t: (key: string) => key }));

const renderFields = (
  overrides: Partial<
    React.ComponentProps<typeof SchoolCurriculumSubjectFields>
  > = {},
) =>
  render(
    <SchoolCurriculumSubjectFields
      loading={false}
      curriculums={[
        { id: 'ncert', name: 'NCERT' },
        { id: 'state', name: 'State Board' },
      ]}
      selectedCurriculumIds={[]}
      selectedSubjectIds={[]}
      visibleSubjects={[
        { id: 'english', name: 'English' },
        { id: 'maths', name: 'Maths' },
      ]}
      {...overrides}
    />,
  );

it('keeps Subject disabled until a Curriculum is selected', () => {
  renderFields();

  expect(screen.getByRole('combobox', { name: /Subject/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(
    screen.getByRole('combobox', { name: /Curriculum/ }),
  ).not.toHaveAttribute('aria-disabled');
});

it('renders only subjects supplied by the curriculum filter', () => {
  renderFields({
    selectedCurriculumIds: ['ncert'],
    visibleSubjects: [{ id: 'english', name: 'English' }],
  });

  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Subject/ }));

  expect(screen.getByRole('option', { name: /English/ })).toBeInTheDocument();
  expect(
    screen.queryByRole('option', { name: /Maths/ }),
  ).not.toBeInTheDocument();
});

it('forwards curriculum and subject selections to the parent', () => {
  const onCurriculumChange = jest.fn();
  const onSubjectChange = jest.fn();
  renderFields({
    selectedCurriculumIds: ['ncert'],
    onCurriculumChange,
    onSubjectChange,
  });

  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Curriculum/ }));
  fireEvent.click(screen.getByRole('option', { name: /State Board/ }));
  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Subject/ }));
  fireEvent.click(screen.getByRole('option', { name: /English/ }));

  expect(onCurriculumChange).toHaveBeenCalledWith(['ncert', 'state']);
  expect(onSubjectChange).toHaveBeenCalledWith(['english']);
});

it('disables both selectors while data is loading', () => {
  renderFields({ loading: true, selectedCurriculumIds: ['ncert'] });

  expect(screen.getByRole('combobox', { name: /Curriculum/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(screen.getByRole('combobox', { name: /Subject/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});
