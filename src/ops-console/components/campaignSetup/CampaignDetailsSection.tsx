import React, { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  FormControl,
  FormHelperText,
  InputAdornment,
  IconButton,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { CalendarToday } from '@mui/icons-material';
import {
  countCampaignCharacters,
  formatCampaignDateDisplay,
  getTodayDateValue,
  openCampaignDatePicker,
} from '../../hooks/campaignSetupFormHelpers';
import { CampaignSelectPlaceholder } from './CampaignPlaceholder';
import { requiredLabel } from './constants';
import { CampaignDetailsSectionProps } from './types';
import './CampaignDetailsSection.css';

export const CampaignDetailsSection: React.FC<CampaignDetailsSectionProps> = ({
  form,
  managers,
  languages,
  loadingLanguages,
  languageLoadError,
  onTextChange,
  onCertificateTitleTranslationChange,
  onSelectChange,
  fieldError,
}) => {
  const { t } = useTranslation();
  const startDateInputRef = useRef<HTMLInputElement | null>(null);
  const endDateInputRef = useRef<HTMLInputElement | null>(null);
  const today = getTodayDateValue();
  const endDateMin =
    form.startDate && form.startDate > today ? form.startDate : today;
  const managerNameById = useMemo(
    () => new Map(managers.map((manager) => [manager.id, manager.name])),
    [managers],
  );
  const selectedLanguage = form.campaignNameLanguage ?? 'en';
  const selectedLanguageName =
    languages.find((language) => language.id === selectedLanguage)?.name ??
    selectedLanguage;
  const { heading = '', subheading = '' } =
    form.titleTranslations?.[selectedLanguage] ?? {};
  const error = (field: 'heading' | 'subheading') =>
    fieldError(`titleTranslations.${selectedLanguage}.${field}`);
  return (
    <Box className="campaign-setup-section">
      <Typography variant="h6" className="campaign-setup-section-title">
        Campaign Details
      </Typography>
      <Typography className="campaign-setup-section-copy">
        Provide the campaign name, assign a manager, and set the timeline.
      </Typography>
      <Box className="campaign-setup-grid campaign-details-section-grid">
        <Box className="campaign-setup-field campaign-setup-full-width">
          <Typography className="campaign-setup-label">
            {requiredLabel('Campaign Name')}
          </Typography>
          <TextField
            value={form.campaignName}
            onChange={onTextChange('campaignName')}
            error={!!fieldError('campaignName')}
            helperText={
              fieldError('campaignName') ??
              `${countCampaignCharacters(form.campaignName)}/31`
            }
            inputProps={{ 'aria-label': 'Campaign Name' }}
            size="small"
          />
        </Box>
        <Box className="campaign-setup-field campaign-details-section-half-width">
          <Typography className="campaign-setup-label">
            {requiredLabel(t('Campaign Name Language'))}
          </Typography>
          <FormControl fullWidth>
            <Select
              value={form.campaignNameLanguage ?? 'en'}
              onChange={onSelectChange('campaignNameLanguage')}
              size="small"
              displayEmpty
              disabled={loadingLanguages || languages.length === 0}
              inputProps={{ 'aria-label': 'Campaign Name Language' }}
            >
              {loadingLanguages && (
                <MenuItem value="" disabled>
                  Loading languages...
                </MenuItem>
              )}
              {!loadingLanguages && languages.length === 0 && (
                <MenuItem value="" disabled>
                  {languageLoadError || 'No languages available'}
                </MenuItem>
              )}
              {languages.map((language) => (
                <MenuItem key={language.id} value={language.id}>
                  {language.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Box className="campaign-setup-field campaign-setup-full-width">
          <Typography className="campaign-setup-label">
            {t('Certificate title translations')}
          </Typography>
          <Typography className="campaign-setup-section-copy">
            {t(
              'Campaign Name is used as the certificate heading for the selected language. Add a heading and optional subheading for the selected language.',
            )}
          </Typography>
          <Box className="campaign-setup-grid campaign-details-section-grid">
            <Box className="campaign-setup-field">
              <Typography className="campaign-setup-label">
                {`${selectedLanguageName} ${t('Heading')}`}
              </Typography>
              <TextField
                value={heading}
                onChange={onCertificateTitleTranslationChange(
                  selectedLanguage,
                  'heading',
                )}
                error={!!error('heading')}
                inputProps={{
                  'aria-label': `${selectedLanguageName} certificate heading`,
                }}
                helperText={
                  error('heading') ?? `${countCampaignCharacters(heading)}/31`
                }
                size="small"
              />
            </Box>
            <Box className="campaign-setup-field">
              <Typography className="campaign-setup-label">
                {`${selectedLanguageName} ${t('Subheading')} (${t('Optional')})`}
              </Typography>
              <TextField
                value={subheading}
                onChange={onCertificateTitleTranslationChange(
                  selectedLanguage,
                  'subheading',
                )}
                error={!!error('subheading')}
                inputProps={{
                  'aria-label': `${selectedLanguageName} certificate subheading`,
                }}
                helperText={
                  error('subheading') ??
                  `${countCampaignCharacters(subheading)}/27`
                }
                size="small"
              />
            </Box>
          </Box>
        </Box>
        <Box className="campaign-setup-field campaign-details-section-half-width">
          <Typography className="campaign-setup-label">
            {requiredLabel('Campaign Manager')}
          </Typography>
          <FormControl fullWidth error={!!fieldError('managerId')}>
            <Select
              value={form.managerId}
              onChange={onSelectChange('managerId')}
              displayEmpty
              renderValue={(value) =>
                CampaignSelectPlaceholder(
                  value,
                  'Select Campaign Manager',
                  managerNameById.get(value),
                )
              }
              size="small"
              MenuProps={{
                PaperProps: { className: 'campaign-setup-dropdown-menu' },
              }}
            >
              <MenuItem value="" disabled>
                Select Campaign Manager
              </MenuItem>
              {managers.map((manager) => (
                <MenuItem key={manager.id} value={manager.id}>
                  {manager.name}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>{fieldError('managerId')}</FormHelperText>
          </FormControl>
        </Box>
        <Box className="campaign-setup-field campaign-details-section-start-date-field">
          <Typography className="campaign-setup-label">
            {requiredLabel('Start Date')}
          </Typography>
          <Box className="campaign-details-section-date-field-wrap">
            <TextField
              className={`campaign-details-section-date-input ${
                form.startDate
                  ? 'campaign-details-section-date-input-has-value'
                  : ''
              }`}
              fullWidth
              type="date"
              value={form.startDate}
              onChange={onTextChange('startDate')}
              error={!!fieldError('startDate')}
              helperText={fieldError('startDate')}
              inputRef={startDateInputRef}
              inputProps={{ 'aria-label': 'Start Date', min: today }}
              InputProps={{
                endAdornment: (
                  <InputAdornment
                    position="end"
                    className="campaign-setup-date-adornment"
                  >
                    <IconButton
                      type="button"
                      aria-label="Open start date picker"
                      id="campaign-setup-start-date-button"
                      className="campaign-setup-start-date-button"
                      onClick={() =>
                        openCampaignDatePicker(startDateInputRef.current)
                      }
                      edge="end"
                      size="small"
                    >
                      <CalendarToday className="campaign-setup-date-icon" />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              size="small"
            />
            {form.startDate && (
              <Typography className="campaign-details-section-date-display">
                {formatCampaignDateDisplay(form.startDate)}
              </Typography>
            )}
          </Box>
        </Box>
        <Box className="campaign-setup-field campaign-details-section-end-date-field">
          <Typography className="campaign-setup-label">
            {requiredLabel('End Date')}
          </Typography>
          <Box className="campaign-details-section-date-field-wrap">
            <TextField
              className={`campaign-details-section-date-input ${
                form.endDate
                  ? 'campaign-details-section-date-input-has-value'
                  : ''
              }`}
              fullWidth
              type="date"
              value={form.endDate}
              onChange={onTextChange('endDate')}
              error={!!fieldError('endDate')}
              helperText={fieldError('endDate')}
              inputRef={endDateInputRef}
              inputProps={{ 'aria-label': 'End Date', min: endDateMin }}
              InputProps={{
                endAdornment: (
                  <InputAdornment
                    position="end"
                    className="campaign-setup-date-adornment"
                  >
                    <IconButton
                      type="button"
                      aria-label="Open end date picker"
                      id="campaign-setup-end-date-button"
                      className="campaign-setup-end-date-button"
                      onClick={() =>
                        openCampaignDatePicker(endDateInputRef.current)
                      }
                      edge="end"
                      size="small"
                    >
                      <CalendarToday className="campaign-setup-date-icon" />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              size="small"
            />
            {form.endDate && (
              <Typography className="campaign-details-section-date-display">
                {formatCampaignDateDisplay(form.endDate)}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};
