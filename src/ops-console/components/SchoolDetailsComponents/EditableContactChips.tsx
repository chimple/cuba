import React, { useEffect, useState } from 'react';
import CancelIcon from '@mui/icons-material/Cancel';
import { t } from 'i18next';
import type { FieldConfig } from './FormCard';

const normalizeStudentPhone = (raw: string): string | null => {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.length === 10 ? digits : null;
};

const formatStudentPhone = (digits: string): string => `+91 ${digits}`;
const isPhoneChip = (value: string): boolean =>
  Boolean(normalizeStudentPhone(value));
const parseContactChips = (value: string): string[] =>
  value
    .split('/')
    .map((chip) => chip.trim())
    .filter(Boolean);

type Props = {
  field: FieldConfig;
  value: string;
  handleChange: (name: string, value: string) => void;
  onRequestPhoneRemoval?: (phone: string, onConfirm: () => void) => void;
};

const EditableContactChips = ({
  field,
  value,
  handleChange,
  onRequestPhoneRemoval,
}: Props) => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const chips = parseContactChips(value);

  useEffect(() => {
    setDraft('');
    setError('');
  }, [value]);

  const commitPhone = () => {
    const input = draft.trim();
    if (!input) return;
    const normalized = normalizeStudentPhone(input);
    if (!normalized) {
      setError('Enter a valid phone number.');
      return;
    }
    if (chips.some((chip) => normalizeStudentPhone(chip) === normalized)) {
      setError('Phone number already exists.');
      return;
    }
    handleChange(
      field.name,
      [...chips, formatStudentPhone(normalized)].join(' / '),
    );
    setDraft('');
    setError('');
  };

  const removePhone = (chip: string) => {
    if (chips.filter(isPhoneChip).length <= 1) {
      setError(
        'At least one parent phone number must remain connected to the student.',
      );
      return;
    }
    const confirmRemoval = () => {
      handleChange(
        field.name,
        chips.filter((currentChip) => currentChip !== chip).join(' / '),
      );
      setError('');
    };
    if (onRequestPhoneRemoval) {
      onRequestPhoneRemoval(chip, confirmRemoval);
    } else if (window.confirm('Remove this phone number?')) {
      confirmRemoval();
    }
  };

  return (
    <div className="formcard-chip-editor">
      <div className="formcard-chip-list" id={field.name}>
        {chips.map((chip, index) => (
          <span
            key={`${chip}-${index}`}
            className="formcard-value-chip"
            title={chip}
          >
            <span>{chip}</span>
            {isPhoneChip(chip) && (
              <button
                type="button"
                id="formcard-chip-remove"
                className="formcard-chip-remove"
                data-trackable-id="formcard-chip-remove"
                aria-label={`Remove phone number ${chip}`}
                onClick={() => removePhone(chip)}
              >
                <CancelIcon fontSize="inherit" />
              </button>
            )}
          </span>
        ))}
        <input
          className="formcard-chip-input"
          value={draft}
          placeholder={chips.length === 0 ? field.placeholder : undefined}
          aria-label={field.label}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError('');
          }}
          onKeyDown={(event) => {
            if (
              event.key === ',' ||
              event.key === ' ' ||
              event.key === 'Enter'
            ) {
              event.preventDefault();
              commitPhone();
              event.currentTarget.focus();
            }
          }}
        />
      </div>
      {error && (
        <div className="formcard-chip-error" role="alert">
          {t(error)}
        </div>
      )}
    </div>
  );
};

export default EditableContactChips;
