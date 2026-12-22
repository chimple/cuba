import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from 'i18next';
import { useHistory, useLocation } from 'react-router-dom';
import { PAGES } from '../../common/constants';
import type { EnumType } from '../../common/constants';
import { RoleType } from '../../interface/modelInterfaces';
import { ServiceConfig } from '../../services/ServiceConfig';
import logger from '../../utility/logger';
import { SchoolCourseRemovalError } from '../../utility/schoolCourseRemoval';
import { useSchoolCourseSelection } from './useSchoolCourseSelection';
import { useSchoolFormChanges } from './useSchoolFormChanges';
import {
  getSchoolModelOptionsForProgram,
  isSchoolModelAllowedForProgram,
} from './schoolModelOptions';
import {
  buildInitialSchoolContacts,
  initialSchoolAddress,
} from './schoolFormInitialValues';
const DEFAULT_COUNTRY = 'INDIA';
const UDISE_LENGTH = 11;
const WHATSAPP_BOT_NUMBER_LENGTH = 10;
const INVALID_UDISE_MESSAGE = t(
  'Please enter a valid 11-digit UDISE code (use leading zeros if required).',
);
export const useAddSchoolPage = () => {
  const history = useHistory();
  const location = useLocation();
  const editData: any = location.state;
  const api = ServiceConfig.getI().apiHandler;
  const {
    courseLoadError,
    courseRemovalError,
    courseRemovalWarning,
    setCourseRemovalError,
    courses,
    grades,
    initialSelectedCourseIds,
    isCoursesLoading,
    selectedCourseIds,
    selectedGradeIds,
    curriculums,
    subjects,
    selectedCurriculumIds,
    selectedSubjectIds,
    setSelectedCurriculumIds,
    setSelectedSubjectIds,
    setSelectedGradeIds,
    toggleCourse,
  } = useSchoolCourseSelection({ api, editData });
  const latestUdiseValue = useRef('');
  const [loading, setLoading] = useState(true);
  const [schoolName, setSchoolName] = useState('');
  const [isWhatsAppEnabled, setIsWhatsAppEnabled] = useState(false);
  const [whatsAppBotNumber, setWhatsAppBotNumber] = useState('');
  const [udise, setUdise] = useState('');
  const [studentLoginType, setStudentLoginType] = useState<
    EnumType<'login_type'> | ''
  >('');
  const [schoolModel, setSchoolModel] = useState('');
  const [language, setLanguage] = useState('');
  const [languages, setLanguages] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [program, setProgram] = useState<any>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [fieldCoordinator, setFieldCoordinator] = useState<any>(null);
  const [fieldCoordinators, setFieldCoordinators] = useState<any[]>([]);
  const [isFieldCoordinatorReady, setIsFieldCoordinatorReady] =
    useState(!editData);
  const [errorMessage, setErrorMessage] = useState('');
  const [lockDropdowns, setLockDropdowns] = useState(false);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [isStatesLoading, setStatesLoading] = useState(false);
  const [isDistrictsLoading, setDistrictsLoading] = useState(false);
  const [isBlocksLoading, setBlocksLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [address, setAddress] = useState(initialSchoolAddress);
  const [contacts, setContacts] = useState(buildInitialSchoolContacts);
  const { hasChanges } = useSchoolFormChanges({
    editData,
    program,
    fieldCoordinator,
    contacts,
    schoolName,
    isWhatsAppEnabled,
    whatsAppBotNumber,
    udise,
    schoolModel,
    language,
    address,
    selectedCourseIds,
    initialSelectedCourseIds,
    isFieldCoordinatorReady,
  });
  const schoolModelOptions = useMemo(
    () => getSchoolModelOptionsForProgram(program?.model),
    [program?.model],
  );
  useEffect(() => {
    if (!editData) return;
    const school = editData.schoolData;
    setSchoolName(school?.name || '');
    setUdise(school?.udise || '');
    setSchoolModel(school?.model || '');
    setLanguage(school?.language || '');
    const storedWhatsAppBotNumber = String(
      school?.whatsapp_bot_number || '',
    ).replace(/\D/g, '');
    setIsWhatsAppEnabled(Boolean(storedWhatsAppBotNumber));
    setWhatsAppBotNumber(
      storedWhatsAppBotNumber.startsWith('91') &&
        storedWhatsAppBotNumber.length === WHATSAPP_BOT_NUMBER_LENGTH + 2
        ? storedWhatsAppBotNumber.slice(2)
        : storedWhatsAppBotNumber.slice(-WHATSAPP_BOT_NUMBER_LENGTH),
    );
    setAddress({
      state: school?.group1 || '',
      district: school?.group2 || '',
      block: school?.group3 || '',
      cluster: school?.group4 || '',
      address: school?.address || '',
      link: school?.location_link || '',
    });
    const rawKeyContacts = school?.key_contacts;
    let parsedKeyContacts = [];
    if (rawKeyContacts) {
      try {
        parsedKeyContacts =
          typeof rawKeyContacts === 'string'
            ? JSON.parse(rawKeyContacts)
            : rawKeyContacts;
        if (!Array.isArray(parsedKeyContacts)) parsedKeyContacts = [];
      } catch {
        parsedKeyContacts = [];
      }
    }
    if (parsedKeyContacts.length) {
      setContacts(
        [parsedKeyContacts[0] || {}, parsedKeyContacts[1] || {}].map(
          (contact: any, index: number) => ({
            subheader: `Contact ${index + 1}`,
            required: index === 0,
            fields: [
              {
                label: t('Name'),
                name: 'name',
                value: contact.name || '',
                required: index === 0,
              },
              {
                label: t('Phone Number'),
                name: 'phone',
                value: contact.phone || '',
                required: index === 0,
              },
            ],
          }),
        ),
      );
    }
    setProgram(editData.programData);
    async function fetch() {
      // A completed lookup with no FC is valid initial state and differs from
      // an FC lookup that is still in flight.
      setIsFieldCoordinatorReady(false);
      try {
        const fcs = await api.getFieldCoordinatorsForSchools([school.id]);
        const fc = fcs[0]?.users[0] || null;
        setFieldCoordinator(fc);
        setLockDropdowns(Boolean(editData.programData && fc));
      } catch {
        setFieldCoordinator(null);
        setLockDropdowns(false);
      } finally {
        setIsFieldCoordinatorReady(true);
      }
    }
    void fetch();
  }, [editData, api]);
  useEffect(() => {
    if (!program || !schoolModel) {
      return;
    }

    if (!isSchoolModelAllowedForProgram(program?.model, schoolModel)) {
      setSchoolModel('');
    }
  }, [program, schoolModel, schoolModelOptions]);

  const handleAddressChange = (name: string, value: string) => {
    setAddress((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'state') {
        updated.district = '';
        updated.block = '';
        updated.cluster = '';
      }
      if (name === 'district') {
        updated.block = '';
        updated.cluster = '';
      }
      if (name === 'block') {
        updated.cluster = '';
      }
      return updated;
    });
  };

  const handleContactChange = (
    contactIndex: number,
    fieldName: string,
    value: string,
  ) => {
    setContacts((prev) => {
      const updated = [...prev];
      updated[contactIndex].fields = updated[contactIndex].fields.map(
        (field) => (field.name === fieldName ? { ...field, value } : field),
      );
      return updated;
    });
  };

  const isSaveDisabled = () => {
    const isFormValid =
      !!schoolName &&
      udise.length === UDISE_LENGTH &&
      !!schoolModel &&
      isSchoolModelAllowedForProgram(program?.model, schoolModel) &&
      (Boolean(editData) || Boolean(studentLoginType)) &&
      !!address.state &&
      !!address.district &&
      !!address.block.trim() &&
      !!program &&
      !!fieldCoordinator &&
      !!contacts[0].fields[0].value &&
      !!contacts[0].fields[1].value &&
      contacts[0].fields[1].value?.length === 10 &&
      (contacts[1].fields[1].value?.length === 0 ||
        contacts[1].fields[1].value?.length === 10) &&
      selectedGradeIds.length > 0 &&
      (!courses.some((course) => Boolean(course.curriculum_id)) ||
        selectedCurriculumIds.length > 0) &&
      (!courses.some((course) => Boolean(course.subject_id)) ||
        selectedSubjectIds.length > 0) &&
      selectedCourseIds.length > 0 &&
      (!isWhatsAppEnabled ||
        whatsAppBotNumber.length === WHATSAPP_BOT_NUMBER_LENGTH) &&
      !isCoursesLoading &&
      !courseLoadError &&
      !courseRemovalError &&
      !errorMessage;

    return editData ? !isFormValid || !hasChanges() : !isFormValid;
  };

  const handleUdiseChange = async (value: string) => {
    const nextValue = value.replace(/\D/g, '').slice(0, UDISE_LENGTH);
    latestUdiseValue.current = nextValue;
    setUdise(nextValue);

    if (nextValue && nextValue.length < UDISE_LENGTH) {
      setErrorMessage(INVALID_UDISE_MESSAGE);
      return;
    }

    setErrorMessage('');
    if (nextValue.length !== UDISE_LENGTH) return;

    try {
      const exist = await api.getSchoolDetailsByUdise(nextValue);
      if (latestUdiseValue.current !== nextValue) return;
      if (exist && (!editData || editData.schoolData.udise !== nextValue)) {
        setErrorMessage('A school with this UDISE code already exists.');
        return;
      }
      const res = await api.getSchoolDataByUdise(nextValue);
      if (latestUdiseValue.current !== nextValue) return;

      if (res) {
        if (res.school_name) setSchoolName(res.school_name);
        setAddress((prev) => ({
          ...prev,
          state: res.state || prev.state,
          district: res.district || prev.district,
          block: res.block || prev.block,
          cluster: res.cluster || prev.cluster,
        }));
      }
    } catch (err) {
      logger.error('UDISE fetch error:', err);
    }
  };

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        setStatesLoading(true);
        const data = await api.getGeoData({ p_country: DEFAULT_COUNTRY });
        setStates(Array.isArray(data) ? data : []);
      } catch {
        setStates([]);
      } finally {
        setStatesLoading(false);
      }
      try {
        const { data } = await api.getProgramsByRole();
        setPrograms(data || []);
        if (data?.length === 1) setProgram(data[0]);
      } catch {
        setPrograms([]);
      }
      try {
        const data = await api.getAllLanguages();
        setLanguages(
          Array.isArray(data)
            ? data.map((item) => ({ id: item.id, name: item.name }))
            : [],
        );
      } catch {
        setLanguages([]);
      }
      setLoading(false);
    }
    init();
  }, [api]);

  useEffect(() => {
    if (!address.state) {
      setDistricts([]);
      return;
    }
    async function loadDistricts() {
      try {
        setDistrictsLoading(true);
        const data = await api.getGeoData({
          p_country: DEFAULT_COUNTRY,
          p_state: address.state,
        });
        setDistricts(Array.isArray(data) ? data : []);
      } catch {
        setDistricts([]);
      } finally {
        setDistrictsLoading(false);
      }
    }
    loadDistricts();
  }, [api, address.state]);

  useEffect(() => {
    if (!address.district) {
      setBlocks([]);
      return;
    }
    async function loadBlocks() {
      try {
        setBlocksLoading(true);
        const data = await api.getGeoData({
          p_country: DEFAULT_COUNTRY,
          p_state: address.state,
          p_district: address.district,
        });
        setBlocks(Array.isArray(data) ? data : []);
      } catch {
        setBlocks([]);
      } finally {
        setBlocksLoading(false);
      }
    }
    loadBlocks();
  }, [api, address.district, address.state]);

  useEffect(() => {
    if (!program?.id) {
      setFieldCoordinators([]);
      setFieldCoordinator(null);
      return;
    }
    async function loadCoordinators() {
      try {
        const fc = await api.getFieldCoordinatorsByProgram(program.id);
        setFieldCoordinators(fc.data || []);
      } catch {
        setFieldCoordinators([]);
      } finally {
        if (!editData) setFieldCoordinator(null);
      }
    }
    loadCoordinators();
  }, [api, editData, program]);

  async function handleApprove() {
    if ((!editData && !studentLoginType) || !address.block.trim()) return;

    if (
      isWhatsAppEnabled &&
      whatsAppBotNumber.length !== WHATSAPP_BOT_NUMBER_LENGTH
    ) {
      return;
    }

    if (
      isCoursesLoading ||
      courseLoadError ||
      selectedGradeIds.length === 0 ||
      selectedCourseIds.length === 0
    ) {
      return;
    }

    if (udise.length !== UDISE_LENGTH) {
      setErrorMessage(INVALID_UDISE_MESSAGE);
      return;
    }

    const keyContacts = contacts
      .map((contact) => {
        const obj: any = {};
        contact.fields.forEach((field) => {
          obj[field.name] = field.value?.trim() || null;
        });
        return obj;
      })
      .filter((contact) => Object.values(contact).some((value) => value));
    const persistedWhatsAppBotNumber = isWhatsAppEnabled
      ? `91${whatsAppBotNumber}`
      : null;

    try {
      setIsSaving(true);
      if (editData) {
        logger.info('Saving school course selection', {
          schoolId: editData.schoolData.id,
          selectedCourseIds,
          selectedCourseCount: selectedCourseIds.length,
        });
        await api.updateSchoolCourseSelection(
          editData.schoolData.id,
          selectedCourseIds,
        );
        await api.updateSchoolProfile(
          editData.schoolData,
          schoolName,
          address.state,
          address.district,
          address.block,
          null,
          address.cluster,
          program.id,
          udise,
          address.address,
          language || null,
          persistedWhatsAppBotNumber,
        );
        await api.insertSchoolDetails(
          editData.schoolData.id,
          schoolModel,
          address.link,
          keyContacts,
        );
        if (schoolModel === 'at_school' || schoolModel === 'hybrid') {
          await api.createAtSchoolUser(
            editData.schoolData.id,
            schoolName,
            udise,
            RoleType.AUTOUSER,
            true,
          );
        }
        if (!lockDropdowns && schoolModel !== 'at_school') {
          await api.addUserToSchool(
            editData.schoolData.id,
            fieldCoordinator,
            RoleType.FIELD_COORDINATOR,
          );
        }
        await api.computeSchoolMetricsForSchool(editData.schoolData.id);
      } else {
        const school = await api.createSchool(
          schoolName,
          address.state,
          address.district,
          address.block,
          address.cluster,
          null,
          null,
          program.id,
          udise,
          address.address,
          DEFAULT_COUNTRY,
          true,
          false,
          language || null,
          studentLoginType || null,
          persistedWhatsAppBotNumber,
        );
        await api.insertSchoolDetails(
          school.id,
          schoolModel,
          address.link,
          keyContacts,
        );
        await api.updateSchoolCourseSelection(school.id, selectedCourseIds);
        if (schoolModel === 'at_school' || schoolModel === 'hybrid') {
          await api.createAtSchoolUser(
            school.id,
            schoolName,
            udise,
            RoleType.AUTOUSER,
            true,
          );
        }
        if (schoolModel !== 'at_school') {
          await api.addUserToSchool(
            school.id,
            fieldCoordinator,
            RoleType.FIELD_COORDINATOR,
          );
        }
      }
      history.push(`${PAGES.SIDEBAR_PAGE}${PAGES.SCHOOL_LIST}`);
    } catch (err) {
      if (err instanceof SchoolCourseRemovalError) {
        setCourseRemovalError(
          t(
            'Cannot remove these courses because the following classes would have no courses: {{classes}}. Add another course to these classes first.',
            { classes: err.classNames.join(', ') },
          ) ?? '',
        );
      }
      logger.error('Save error:', err);
    } finally {
      setIsSaving(false);
    }
  }

  return {
    address,
    blocks,
    courses,
    courseRemovalError: courseRemovalWarning || courseRemovalError,
    contacts,
    districts,
    editData,
    errorMessage,
    fieldCoordinator,
    fieldCoordinators,
    handleAddressChange,
    handleApprove,
    handleContactChange,
    handleUdiseChange,
    history,
    isBlocksLoading,
    isCoursesLoading,
    isDistrictsLoading,
    isFieldCoordinatorReady,
    isWhatsAppEnabled,
    isSaveDisabled,
    isSaving,
    isStatesLoading,
    loading,
    language,
    languages,
    lockDropdowns,
    program,
    programs,
    schoolModel,
    schoolModelOptions,
    schoolName,
    studentLoginType,
    setStudentLoginType,
    setIsWhatsAppEnabled,
    setWhatsAppBotNumber: (value: string) =>
      setWhatsAppBotNumber(
        value.replace(/\D/g, '').slice(0, WHATSAPP_BOT_NUMBER_LENGTH),
      ),
    grades,
    selectedCourseIds,
    selectedGradeIds,
    curriculums,
    subjects,
    selectedCurriculumIds,
    selectedSubjectIds,
    setSelectedCurriculumIds,
    setSelectedSubjectIds,
    setFieldCoordinator,
    setProgram,
    setSchoolModel,
    setLanguage,
    setSchoolName,
    states,
    setSelectedGradeIds,
    toggleCourse,
    udise,
    whatsAppBotNumber,
  };
};
