import React from 'react';
import { SelectChangeEvent } from '@mui/material';
import {
  CampaignAudienceOptions,
  CampaignAudienceSummary,
  CampaignOption,
  CampaignSavedAudienceGroup,
  CampaignSchoolOption,
  CampaignObjective,
  CampaignRewardType,
  CampaignTargetType,
} from '../../../services/api/ServiceApi';

export type CampaignRewardRankFormState = {
  rank: 1 | 2 | 3;
  criteriaValue: string;
  reward: string;
};

export type CertificateTitleTranslation = {
  heading: string;
  subheading: string;
};

export type CertificateTitleTranslations = Record<
  string,
  CertificateTitleTranslation
>;

export type CampaignSetupFormState = {
  objective: CampaignObjective | '';
  targetType: CampaignTargetType | '';
  targetValue: string;
  learningPathCount: string;
  campaignName: string;
  campaignNameLanguage?: string;
  titleTranslations?: CertificateTitleTranslations;
  managerId: string;
  startDate: string;
  endDate: string;
  programId: string;
  groupName: string;
  rewardType: CampaignRewardType | '';
  rewardRanks: CampaignRewardRankFormState[];
};

export type CampaignSetupFormField = keyof CampaignSetupFormState;

export type CampaignSetupTextChangeHandler = (
  event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
) => void;

export type CampaignSetupFieldError = (key: string) => string | undefined;

export type CampaignSetupSelectChange = (
  field: CampaignSetupFormField,
) => (event: SelectChangeEvent<string>) => void;

export type ObjectiveGoalSectionProps = {
  form: CampaignSetupFormState;
  onObjectiveChange: (objective: CampaignObjective) => void;
  onSelectChange: CampaignSetupSelectChange;
  onNumericChange: (
    field: keyof Pick<
      CampaignSetupFormState,
      'targetValue' | 'learningPathCount'
    >,
  ) => CampaignSetupTextChangeHandler;
  fieldError: CampaignSetupFieldError;
};

export type CampaignDetailsSectionProps = {
  form: CampaignSetupFormState;
  managers: CampaignOption[];
  languages: CampaignOption[];
  loadingLanguages: boolean;
  languageLoadError?: string;
  onTextChange: (
    field: CampaignSetupFormField,
  ) => CampaignSetupTextChangeHandler;
  onCertificateTitleTranslationChange: (
    language: string,
    field: keyof CertificateTitleTranslation,
  ) => CampaignSetupTextChangeHandler;
  onSelectChange: CampaignSetupSelectChange;
  fieldError: CampaignSetupFieldError;
};

export type TargetAudienceSectionProps = {
  form: CampaignSetupFormState;
  programs: CampaignOption[];
  savedGroups: CampaignSavedAudienceGroup[];
  selectedSavedGroupId: string;
  audienceOptions: CampaignAudienceOptions;
  availableGrades: CampaignOption[];
  selectedBlocks: string[];
  selectedSchools: CampaignSchoolOption[];
  selectedGrades: CampaignOption[];
  hasCustomBlockSelection: boolean;
  hasCustomSchoolSelection: boolean;
  hasCustomGradeSelection: boolean;
  schoolsForSelectedBlocks: CampaignSchoolOption[];
  loadingAudience: boolean;
  loadingGrades: boolean;
  selectedProgramName: string;
  summaryBlockCount: number;
  summarySchoolCount: number;
  loadingAudienceSummary: boolean;
  audienceSummary: CampaignAudienceSummary;
  saveGroup: boolean;
  savingGroup: boolean;
  canSaveGroup: boolean;
  onSavedGroupChange: (event: SelectChangeEvent<string>) => void;
  onProgramChange: (event: SelectChangeEvent<string>) => void;
  onBlocksChange: (blocks: string[]) => void;
  onSchoolsChange: (schools: CampaignSchoolOption[]) => void;
  onGradesChange: (grades: CampaignOption[]) => void;
  onSaveGroupChange: (saveGroup: boolean) => void;
  onGroupNameChange: CampaignSetupTextChangeHandler;
  onSaveGroup: () => void;
  onCancelSaveGroup: () => void;
  fieldError: CampaignSetupFieldError;
};

export type RewardsConfigurationSectionProps = {
  form: CampaignSetupFormState;
  onSelectChange: CampaignSetupSelectChange;
  onRewardRankChange: (
    index: number,
    field: keyof Pick<CampaignRewardRankFormState, 'criteriaValue' | 'reward'>,
  ) => CampaignSetupTextChangeHandler;
  fieldError: CampaignSetupFieldError;
};
