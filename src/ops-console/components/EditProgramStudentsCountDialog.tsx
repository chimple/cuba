import { useEffect, useMemo, useState } from 'react';
import { t } from 'i18next';
import FormCard, {
  type FieldConfig,
  type MessageConfig,
} from './SchoolDetailsComponents/FormCard';
import { ServiceConfig } from '../../services/ServiceConfig';
import logger from '../../utility/logger';
import { getTrackableProps, TRACKABLE_IDS } from '../../analytics/trackable';

type ProgramDetail = { id: string; label: string; value: string };

type Props = {
  open: boolean;
  programId: string;
  programDetails: ProgramDetail[];
  onClose: () => void;
  onSaved?: () => void | Promise<void>;
};

const isValidCount = (value: string) =>
  /^\d+$/.test(value) && Number.isSafeInteger(Number(value));

const getDetailValue = (details: ProgramDetail[], id: string) =>
  details.find((detail) => detail.id === id)?.value ?? '';

const EditProgramStudentsCountDialog = ({
  open,
  programId,
  programDetails,
  onClose,
  onSaved,
}: Props) => {
  const api = ServiceConfig.getI().apiHandler;
  const [message, setMessage] = useState<MessageConfig>();
  const [isSaving, setIsSaving] = useState(false);
  const [isCountValid, setIsCountValid] = useState(false);

  const fields = useMemo<FieldConfig[]>(
    () => [
      {
        name: 'program_name',
        label: 'Program Name',
        kind: 'text',
        column: 2,
        disabled: true,
      },
      {
        name: 'program_type',
        label: 'Program Type',
        kind: 'text',
        column: 2,
        disabled: true,
      },
      {
        name: 'program_model',
        label: 'Program Model',
        kind: 'text',
        column: 2,
        disabled: true,
      },
      {
        name: 'program_date',
        label: 'Program Date',
        kind: 'text',
        column: 2,
        disabled: true,
      },
      {
        name: 'students_count',
        label: 'Enrolled Student Count',
        kind: 'text',
        column: 2,
      },
    ],
    [],
  );

  const initialValues = useMemo(
    () => ({
      program_name: getDetailValue(programDetails, 'program_name'),
      program_type: getDetailValue(programDetails, 'program_type'),
      program_model: getDetailValue(programDetails, 'program_model'),
      program_date: getDetailValue(programDetails, 'program_date'),
      students_count: getDetailValue(programDetails, 'students_count'),
    }),
    [programDetails],
  );

  useEffect(() => {
    if (open) setIsCountValid(isValidCount(initialValues.students_count));
  }, [initialValues, open]);

  const handleSubmit = async (values: Record<string, string>) => {
    const value = values.students_count ?? '';
    if (!isValidCount(value)) return;

    setIsSaving(true);
    setMessage(undefined);
    try {
      const saved = await api.updateProgramStudentsCount(
        programId,
        Number(value),
      );
      if (!saved) {
        setMessage({
          text: 'Unable to update Enrolled Student Count',
          type: 'error',
        });
        return;
      }
      await onSaved?.();
      onClose();
    } catch (error) {
      logger.error('Error updating enrolled student count:', error);
      setMessage({
        text: 'Unable to update Enrolled Student Count',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FormCard
      open={open}
      id="ops-program-details-edit-card"
      className="ops-program-details-edit-card"
      {...getTrackableProps(TRACKABLE_IDS.OPS_PROGRAM_DETAILS_EDIT_CARD)}
      title={t('Edit Program Details')}
      submitLabel={isSaving ? t('Saving...') : t('Save')}
      fields={fields}
      initialValues={initialValues}
      onClose={onClose}
      onSubmit={handleSubmit}
      message={message}
      disabled={isSaving || !isCountValid}
      onFieldChange={(name, value) => {
        if (name === 'students_count') {
          setIsCountValid(isValidCount(value));
          setMessage(undefined);
        }
      }}
    />
  );
};

export default EditProgramStudentsCountDialog;
