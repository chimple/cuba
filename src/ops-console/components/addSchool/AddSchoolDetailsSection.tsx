import React from 'react';
import {
  Box,
  Checkbox,
  FormControlLabel,
  FormLabel,
  Grid,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import { t } from 'i18next';
import type { EnumType } from '../../../common/constants';
import DropdownField from '../DropdownField';

const SCHOOL_LOGIN_TYPE_OPTIONS: {
  label: string;
  value: EnumType<'login_type'>;
}[] = [
  { label: t('Parent Phone Number'), value: 'parent_phone_number' },
  { label: t('Student ID'), value: 'student_id' },
];

export const AddSchoolDetailsSection = ({
  errorMessage,
  handleUdiseChange,
  isLanguageLoading,
  language,
  languages,
  isWhatsAppEnabled,
  schoolLoginType,
  schoolModelDisabled,
  schoolModelOptions,
  schoolModel,
  schoolName,
  setLanguage,
  setIsWhatsAppEnabled,
  setSchoolLoginType,
  setSchoolModel,
  setSchoolName,
  setWhatsAppBotNumber,
  showSchoolLoginType,
  udise,
  whatsAppBotNumber,
}: {
  errorMessage: string;
  handleUdiseChange: (value: string) => void;
  isLanguageLoading: boolean;
  language: string;
  languages: { id: string; name: string }[];
  isWhatsAppEnabled: boolean;
  schoolLoginType: EnumType<'login_type'> | '';
  schoolModelDisabled: boolean;
  schoolModelOptions: { label: string; value: string }[];
  schoolModel: string;
  schoolName: string;
  setLanguage: (value: string) => void;
  setIsWhatsAppEnabled: (value: boolean) => void;
  setSchoolLoginType: (value: EnumType<'login_type'>) => void;
  setSchoolModel: (value: string) => void;
  setSchoolName: (value: string) => void;
  setWhatsAppBotNumber: (value: string) => void;
  showSchoolLoginType: boolean;
  udise: string;
  whatsAppBotNumber: string;
}) => {
  const handleSchoolLoginTypeChange = (value: string): void => {
    const loginType = SCHOOL_LOGIN_TYPE_OPTIONS.find(
      (option) => option.value === value,
    )?.value;
    if (loginType) setSchoolLoginType(loginType);
  };

  return (
    <Box className="add-school-section-box">
      <Typography
        variant="subtitle2"
        fontWeight="bold"
        sx={{ marginBottom: '16px', fontSize: '1rem', color: '#111827' }}
      >
        {t('School Details')}
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4.5 }}>
          <FormLabel sx={{ color: '#111827' }}>
            {t('School Name')} <span className="add-school-requird">*</span>
          </FormLabel>
          <TextField
            fullWidth
            size="small"
            value={schoolName}
            placeholder={t('School Name') ?? ''}
            onChange={(event) => setSchoolName(event.target.value)}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 4.5 }}>
          <FormLabel sx={{ color: '#111827' }}>
            {t('School ID (UDISE)')}{' '}
            <span className="add-school-requird">*</span>
          </FormLabel>
          <TextField
            fullWidth
            size="small"
            value={udise}
            inputProps={{
              maxLength: 11,
              inputMode: 'numeric',
              pattern: '[0-9]*',
            }}
            placeholder={t('Enter 11 digit UDISE code') ?? ''}
            onChange={(event) => handleUdiseChange(event.target.value)}
          />
          {errorMessage && (
            <div className="class-form-error">{errorMessage}</div>
          )}
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <DropdownField
            label={t('School') + ' ' + t('Model')}
            required
            value={schoolModel}
            onChange={setSchoolModel}
            placeholder={t('Select Model') ?? ''}
            options={schoolModelOptions}
            disabled={schoolModelDisabled}
            openDirection="down"
          />
        </Grid>

        {showSchoolLoginType && (
          <Grid size={{ xs: 12, md: 4.5 }}>
            <DropdownField
              label={t('School Login Type')}
              required
              value={schoolLoginType}
              onChange={handleSchoolLoginTypeChange}
              placeholder={t('Select School Login Type') ?? ''}
              options={SCHOOL_LOGIN_TYPE_OPTIONS}
            />
          </Grid>
        )}

        {!isLanguageLoading && (
          <Grid size={{ xs: 12, md: 4.5 }}>
            <DropdownField
              label={t('Language')}
              value={language}
              onChange={setLanguage}
              options={languages.map((item) => ({
                label: item.name,
                value: item.id,
              }))}
              placeholder={t('Select Language') ?? ''}
              openDirection="down"
            />
          </Grid>
        )}

        <Grid size={{ xs: 12, md: 4.5 }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={isWhatsAppEnabled}
                onChange={(event) => setIsWhatsAppEnabled(event.target.checked)}
              />
            }
            label={t('WhatsApp enabled')}
            sx={{ color: '#111827', marginTop: '18px' }}
          />
        </Grid>

        {isWhatsAppEnabled && (
          <Grid size={{ xs: 12, md: 4.5 }}>
            <FormLabel sx={{ color: '#111827' }}>
              {t('WhatsApp bot number')}{' '}
              <span className="add-school-requird">*</span>
            </FormLabel>
            <TextField
              fullWidth
              size="small"
              value={whatsAppBotNumber}
              inputProps={{
                maxLength: 10,
                inputMode: 'numeric',
                pattern: '[0-9]*',
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">+91</InputAdornment>
                  ),
                },
              }}
              placeholder={t('Enter 10 digit bot number') ?? ''}
              onChange={(event) => setWhatsAppBotNumber(event.target.value)}
              error={
                whatsAppBotNumber.length > 0 && whatsAppBotNumber.length !== 10
              }
              helperText={
                whatsAppBotNumber.length > 0 && whatsAppBotNumber.length !== 10
                  ? t('Enter a valid 10 digit number')
                  : ' '
              }
            />
          </Grid>
        )}
      </Grid>
    </Box>
  );
};
