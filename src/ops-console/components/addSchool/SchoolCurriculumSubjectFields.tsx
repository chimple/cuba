import React from 'react';
import { Box, Checkbox, FormLabel, MenuItem, Select } from '@mui/material';
import { t } from 'i18next';

type NamedOption = { id: string; name: string };

type Props = {
  loading: boolean;
  curriculums: NamedOption[];
  selectedCurriculumIds: string[];
  selectedSubjectIds: string[];
  visibleSubjects: NamedOption[];
  onCurriculumChange?: (ids: string[]) => void;
  onSubjectChange?: (ids: string[]) => void;
};

const getSelectedValues = (value: unknown) =>
  typeof value === 'string' ? value.split(',') : (value as string[]);

export const SchoolCurriculumSubjectFields = ({
  loading,
  curriculums,
  selectedCurriculumIds,
  selectedSubjectIds,
  visibleSubjects,
  onCurriculumChange,
  onSubjectChange,
}: Props) => (
  <>
    <Box className="add-school-course-field">
      <FormLabel id="school-curriculums-label" sx={{ color: '#111827' }}>
        {t('Curriculum')} <span className="add-school-requird">*</span>
      </FormLabel>
      <Select
        multiple
        labelId="school-curriculums-label"
        size="small"
        fullWidth
        value={selectedCurriculumIds}
        displayEmpty
        disabled={loading}
        renderValue={(selected) =>
          selected.length
            ? `${selected.length} ${t('Curriculums selected')}`
            : t('Select Curriculum')
        }
        onChange={(event) =>
          onCurriculumChange?.(getSelectedValues(event.target.value))
        }
      >
        {curriculums.map((curriculum) => (
          <MenuItem key={curriculum.id} value={curriculum.id}>
            <Checkbox
              size="small"
              checked={selectedCurriculumIds.includes(curriculum.id)}
            />
            {curriculum.name}
          </MenuItem>
        ))}
      </Select>
    </Box>

    <Box className="add-school-course-field">
      <FormLabel id="school-subjects-label" sx={{ color: '#111827' }}>
        {t('Subject')} <span className="add-school-requird">*</span>
      </FormLabel>
      <Select
        multiple
        labelId="school-subjects-label"
        size="small"
        fullWidth
        value={selectedSubjectIds}
        displayEmpty
        disabled={loading || !selectedCurriculumIds.length}
        renderValue={(selected) =>
          selected.length
            ? `${selected.length} ${t('Subjects selected')}`
            : t('Select Subjects')
        }
        onChange={(event) =>
          onSubjectChange?.(getSelectedValues(event.target.value))
        }
      >
        {visibleSubjects.map((subject) => (
          <MenuItem key={subject.id} value={subject.id}>
            <Checkbox
              size="small"
              checked={selectedSubjectIds.includes(subject.id)}
            />
            {subject.name}
          </MenuItem>
        ))}
      </Select>
    </Box>
  </>
);
