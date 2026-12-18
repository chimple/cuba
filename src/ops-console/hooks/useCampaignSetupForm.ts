import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SelectChangeEvent } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ServiceConfig } from '../../services/ServiceConfig';
import {
  CampaignAssignmentOptions,
  CampaignObjective,
  CampaignOption,
  CampaignSavedAudienceGroup,
} from '../../services/api/ServiceApi';
import logger from '../../utility/logger';
import { CampaignSetupFormState } from '../components/CampaignSetupSections';
import {
  CampaignAssignmentDraft,
  DEFAULT_FREQUENCY,
  createDefaultConfig,
  GradeAssignmentConfig,
  isAlternateWeekEnabled,
} from '../components/campaignSetup/campaignAssignmentUtils';
import {
  buildCampaignAudiencePayload,
  buildSavedGroupNameSet,
  buildCampaignRewardsPayload,
  getCampaignRewardsValidationErrors,
  getCampaignSetupValidationErrors,
  hasDuplicateSavedGroupName,
  initialCampaignSetupForm,
  resetObjectiveFields,
  usesLessonRewardCriteria,
} from './campaignSetupFormHelpers';
import { CAMPAIGN_OBJECTIVE } from '../../common/constants';
import type { CampaignRewardsDraftPayload } from './campaignSetupFormHelpers';
import {
  CampaignSetupMessage,
  useCampaignAudienceSelection,
} from './useCampaignAudienceSelection';

const getAssignmentDraftKey = (draft: CampaignAssignmentDraft) =>
  [
    draft.batchId,
    draft.gradeId,
    draft.courseId,
    draft.chapterId,
    draft.lessonId,
    draft.startsAt,
    draft.setNumber,
    draft.schoolIds.join(','),
  ].join('|');

const buildAssignmentOptionsCacheKey = (
  programId: string,
  schoolIds: string[],
  gradeIds: string[],
) =>
  [
    programId,
    [...schoolIds].sort().join(','),
    [...gradeIds].sort().join(','),
  ].join('|');

export const useCampaignSetupForm = () => {
  const { t } = useTranslation();
  const api = ServiceConfig.getI().apiHandler;

  const [form, setForm] = useState<CampaignSetupFormState>(
    initialCampaignSetupForm,
  );
  const [programs, setPrograms] = useState<CampaignOption[]>([]);
  const [managers, setManagers] = useState<CampaignOption[]>([]);
  const [languages, setLanguages] = useState<CampaignOption[]>([]);
  const [loadingLanguages, setLoadingLanguages] = useState(true);
  const [languageLoadError, setLanguageLoadError] = useState('');
  const [savedGroups, setSavedGroups] = useState<CampaignSavedAudienceGroup[]>(
    [],
  );
  const [saveGroup, setSaveGroup] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [savingGroup, setSavingGroup] = useState(false);
  const [submitting] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [createdCampaignId, setCreatedCampaignId] = useState('');
  const [campaignRewards, setCampaignRewards] =
    useState<CampaignRewardsDraftPayload | null>(null);
  const [assignmentDrafts, setAssignmentDrafts] = useState<
    CampaignAssignmentDraft[]
  >([]);
  const [assignmentConfigs, setAssignmentConfigs] = useState<
    Record<string, GradeAssignmentConfig>
  >({});
  const [assignmentOptionsCache, setAssignmentOptionsCache] = useState<
    Record<string, CampaignAssignmentOptions>
  >({});
  const assignmentOptionsCacheRef = useRef(assignmentOptionsCache);
  const [loadingAssignmentOptions, setLoadingAssignmentOptions] =
    useState(false);
  const [activeAssignmentGradeId, setActiveAssignmentGradeId] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [rewardSubmitAttempted, setRewardSubmitAttempted] = useState(false);
  const [message, setMessage] = useState<CampaignSetupMessage>(null);
  const assignmentFrequency = useMemo(
    () =>
      assignmentConfigs[activeAssignmentGradeId]?.frequency ??
      Object.values(assignmentConfigs)[0]?.frequency ??
      DEFAULT_FREQUENCY,
    [activeAssignmentGradeId, assignmentConfigs],
  );

  const audience = useCampaignAudienceSelection({
    api,
    form,
    programs,
    savedGroups,
    setForm,
    setMessage,
    setSaveGroup,
  });

  const selectedAssignmentSchoolIds = useMemo(
    () =>
      audience.isAllSchools
        ? audience.audienceOptions.schools.map((school) => school.id)
        : audience.selectedSchools.map((school) => school.id),
    [
      audience.audienceOptions.schools,
      audience.isAllSchools,
      audience.selectedSchools,
    ],
  );

  const assignmentOptionsCacheKey = useMemo(
    () =>
      buildAssignmentOptionsCacheKey(
        form.programId,
        selectedAssignmentSchoolIds,
        audience.selectedGrades.map((grade) => grade.id),
      ),
    [audience.selectedGrades, form.programId, selectedAssignmentSchoolIds],
  );

  const assignmentOptions = assignmentOptionsCache[
    assignmentOptionsCacheKey
  ] ?? { grades: [] };

  useEffect(() => {
    assignmentOptionsCacheRef.current = assignmentOptionsCache;
  }, [assignmentOptionsCache]);

  useEffect(() => {
    const selectedGrades = audience.selectedGrades;

    setActiveAssignmentGradeId((current) =>
      selectedGrades.some((grade) => grade.id === current)
        ? current
        : selectedGrades[0]?.id || '',
    );
    setAssignmentConfigs((current) => {
      const next = { ...current };
      let changed = false;
      const sharedFrequency =
        Object.values(current)[0]?.frequency ?? createDefaultConfig().frequency;

      selectedGrades.forEach((grade) => {
        if (!next[grade.id]) {
          changed = true;
          next[grade.id] = {
            ...createDefaultConfig(),
            frequency: sharedFrequency,
          };
        }
      });

      return changed ? next : current;
    });
  }, [audience.selectedGrades]);

  useEffect(() => {
    if (isAlternateWeekEnabled(form.startDate, form.endDate)) return;

    setAssignmentConfigs((current) => {
      let changed = false;
      const next = { ...current };

      Object.entries(current).forEach(([gradeId, config]) => {
        if (config.frequency === 'alternate_week') {
          changed = true;
          next[gradeId] = {
            ...config,
            frequency: DEFAULT_FREQUENCY,
          };
        }
      });

      return changed ? next : current;
    });
  }, [form.endDate, form.startDate]);

  useEffect(() => {
    const fetchSetupOptions = async () => {
      setLoadingInitial(true);
      try {
        const setupOptions = await api.getCampaignSetupOptions();
        setPrograms(setupOptions.programs);
        setManagers(setupOptions.managers);
        setSavedGroups(setupOptions.savedGroups);
      } catch (error) {
        logger.error('Failed to load campaign setup options:', error);
        setMessage({
          type: 'error',
          text: t('Unable to load campaign setup options.'),
        });
      } finally {
        setLoadingInitial(false);
      }
    };

    void fetchSetupOptions();
  }, [api, t]);

  useEffect(() => {
    let isMounted = true;

    const loadLanguages = async () => {
      setLoadingLanguages(true);
      setLanguageLoadError('');
      try {
        const fetchedLanguages = await api.getAllLanguages();
        const options = fetchedLanguages
          .filter(
            (language) =>
              Boolean(language.id) &&
              Boolean(language.code?.trim()) &&
              Boolean(language.name?.trim()),
          )
          .map((language) => ({
            id: language.code!.trim().toLowerCase(),
            name: language.name!.trim(),
          }))
          .sort((left, right) => left.name.localeCompare(right.name));

        if (!isMounted) return;
        setLanguages(options);
        setForm((current) => ({
          ...current,
          campaignNameLanguage: (options.find(
            (option) => option.id === current.campaignNameLanguage,
          )?.id ??
            options[0]?.id ??
            current.campaignNameLanguage ??
            'en') as CampaignSetupFormState['campaignNameLanguage'],
        }));
      } catch (error) {
        logger.error('Failed to load campaign languages:', error);
        if (!isMounted) return;
        setLanguageLoadError(String(t('Unable to load languages.')));
        setLanguages([]);
      } finally {
        if (isMounted) setLoadingLanguages(false);
      }
    };

    void loadLanguages();
    return () => {
      isMounted = false;
    };
  }, [api, t]);

  useEffect(() => {
    let isMounted = true;

    const loadAssignmentOptions = async () => {
      if (
        activeStep !== 1 ||
        form.objective === CAMPAIGN_OBJECTIVE.HOMEPAGE_LEARNING_PATHWAY ||
        !form.programId ||
        selectedAssignmentSchoolIds.length === 0 ||
        audience.selectedGrades.length === 0 ||
        assignmentOptionsCacheRef.current[assignmentOptionsCacheKey]
      ) {
        setLoadingAssignmentOptions(false);
        return;
      }

      setLoadingAssignmentOptions(true);
      try {
        const options = await api.getCampaignAssignmentOptions({
          programId: form.programId,
          schoolIds: selectedAssignmentSchoolIds,
          gradeIds: audience.selectedGrades.map((grade) => grade.id),
        });

        if (!isMounted) return;

        setAssignmentOptionsCache((current) => ({
          ...current,
          [assignmentOptionsCacheKey]: options,
        }));
      } catch (error) {
        logger.error('Failed to load campaign assignment options:', error);
      } finally {
        if (isMounted) setLoadingAssignmentOptions(false);
      }
    };

    void loadAssignmentOptions();

    return () => {
      isMounted = false;
    };
  }, [
    api,
    activeStep,
    assignmentOptionsCacheKey,
    audience.selectedGrades,
    form.objective,
    form.programId,
    selectedAssignmentSchoolIds,
  ]);

  const updateForm =
    (field: keyof CampaignSetupFormState) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };

  const updateCertificateTitleTranslation =
    (language: string, field: 'heading' | 'subheading') =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setForm((current) => {
        const translations = current.titleTranslations ?? {};
        return {
          ...current,
          titleTranslations: {
            ...translations,
            [language]: {
              ...translations[language],
              heading: translations[language]?.heading ?? '',
              subheading: translations[language]?.subheading ?? '',
              [field]: value,
            },
          },
        };
      });
    };

  const updateNumericForm =
    (
      field: keyof Pick<
        CampaignSetupFormState,
        'targetValue' | 'learningPathCount'
      >,
    ) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const max = field === 'targetValue' ? 100 : undefined;
      const rawValue = event.target.value;
      const nextValue = max && Number(rawValue) > max ? String(max) : rawValue;
      setForm((current) => ({ ...current, [field]: nextValue }));
    };

  const updateRewardRank =
    (index: number, field: 'criteriaValue' | 'reward') =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const rawValue = event.target.value;
      setForm((current) => {
        const nextValue =
          field === 'criteriaValue' ? rawValue.replace(/\D/g, '') : rawValue;
        const clampedValue =
          field === 'criteriaValue' &&
          !usesLessonRewardCriteria(current) &&
          Number(nextValue) > 100
            ? '100'
            : nextValue;

        return {
          ...current,
          rewardRanks: current.rewardRanks.map((rank, rankIndex) =>
            rankIndex === index ? { ...rank, [field]: clampedValue } : rank,
          ),
        };
      });
    };

  const handleSelectChange =
    (field: keyof CampaignSetupFormState) =>
    (event: SelectChangeEvent<string>) => {
      const value = event.target.value;
      if (field === 'objective') {
        setForm((current) =>
          resetObjectiveFields(current, value as CampaignObjective),
        );
        return;
      }

      setForm((current) => ({
        ...current,
        [field]: value,
      }));
    };

  const handleObjectiveChange = (objective: CampaignObjective) => {
    setForm((current) => resetObjectiveFields(current, objective));
  };

  const handleAssignmentDraftsChange = useCallback(
    (drafts: CampaignAssignmentDraft[]) => {
      setAssignmentDrafts((current) => {
        const currentKeys = current.map(getAssignmentDraftKey);
        const nextKeys = drafts.map(getAssignmentDraftKey);

        if (
          currentKeys.length === nextKeys.length &&
          currentKeys.every((key, index) => key === nextKeys[index])
        ) {
          return current;
        }

        return drafts;
      });
    },
    [],
  );

  const savedGroupNameSet = useMemo(
    () => buildSavedGroupNameSet(savedGroups),
    [savedGroups],
  );

  const validationErrors = useMemo(
    () => getCampaignSetupValidationErrors(form, saveGroup, savedGroupNameSet),
    [form, saveGroup, savedGroupNameSet],
  );

  const rewardValidationErrors = useMemo(
    () => getCampaignRewardsValidationErrors(form),
    [form],
  );
  const canSaveGroup =
    saveGroup &&
    form.programId.trim().length > 0 &&
    form.groupName.trim().length > 0;

  const isFormValid = Object.keys(validationErrors).length === 0;
  const areRewardsValid = Object.keys(rewardValidationErrors).length === 0;

  const buildAudiencePayload = () =>
    buildCampaignAudiencePayload(form, saveGroup, {
      isAllSchools: audience.isAllSchools,
      isAllGrades: audience.isAllGrades,
      selectedSchoolIds: audience.selectedSchoolIds,
      selectedGradeIds: audience.selectedGradeIds,
    });

  const handleSaveGroup = async () => {
    setSubmitAttempted(true);
    if (!form.programId || !form.groupName.trim()) return;

    if (hasDuplicateSavedGroupName(form.groupName, savedGroupNameSet)) {
      setMessage({
        type: 'error',
        text: t('A saved group with this name already exists.'),
      });
      return;
    }

    setSavingGroup(true);
    setMessage(null);
    try {
      const savedGroup = await api.createCampaignAudienceGroup({
        ...buildAudiencePayload(),
        isSaved: true,
        name: form.groupName.trim(),
      });
      setSavedGroups((current) => [savedGroup, ...current]);
      audience.setSelectedSavedGroupId(savedGroup.id);
      setSaveGroup(false);
      setMessage({ type: 'success', text: t('Audience group saved.') });
    } catch (error) {
      logger.error('Failed to save campaign audience group:', error);
      setMessage({
        type: 'error',
        text: t('Unable to save audience group.'),
      });
    } finally {
      setSavingGroup(false);
    }
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSubmitAttempted(true);
    setMessage(null);

    if (!isFormValid) return;

    setActiveStep(
      form.objective === CAMPAIGN_OBJECTIVE.HOMEPAGE_LEARNING_PATHWAY ? 2 : 1,
    );
  };

  const handleRewardsSubmit = () => {
    setRewardSubmitAttempted(true);
    setMessage(null);

    if (!areRewardsValid) return;

    setCampaignRewards(buildCampaignRewardsPayload(form));
    setActiveStep(3);
  };

  // Show title limits immediately because invalid input disables Next.
  const fieldError = (key: string) =>
    submitAttempted ||
    key.startsWith('titleTranslations.') ||
    (key === 'campaignName' && form.campaignName.trim())
      ? validationErrors[key]
        ? t(validationErrors[key])
        : undefined
      : undefined;

  const rewardFieldError = (key: string) =>
    rewardSubmitAttempted ? rewardValidationErrors[key] : undefined;

  return {
    activeStep,
    activeAssignmentGradeId,
    assignmentOptions,
    areRewardsValid,
    assignmentConfigs,
    assignmentFrequency,
    assignmentDrafts,
    campaignRewards,
    createdCampaignId,
    fieldError,
    form,
    handleObjectiveChange,
    handleAssignmentDraftsChange,
    handleRewardsSubmit,
    handleSaveGroup,
    handleSelectChange,
    handleSubmit,
    isFormValid,
    loadingInitial,
    loadingLanguages,
    languageLoadError,
    languages,
    loadingAssignmentOptions,
    managers,
    message,
    programs,
    saveGroup,
    savedGroups,
    selectedAssignmentSchoolIds,
    savingGroup,
    setForm,
    setActiveStep,
    setActiveAssignmentGradeId,
    setAssignmentConfigs,
    setCreatedCampaignId,
    setSaveGroup,
    submitting,
    updateForm,
    updateCertificateTitleTranslation,
    updateNumericForm,
    updateRewardRank,
    rewardFieldError,
    ...audience,
    canSaveGroup,
  };
};
