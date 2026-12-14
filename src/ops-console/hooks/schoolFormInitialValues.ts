import { t } from 'i18next';

export const initialSchoolAddress = {
  state: '',
  district: '',
  block: '',
  cluster: '',
  address: '',
  link: '',
};

export const buildInitialSchoolContacts = () => [
  {
    subheader: t('Contact') + ' 1',
    required: true,
    fields: [
      { label: t('Name'), name: 'name', value: '', required: true },
      { label: t('Phone Number'), name: 'phone', value: '', required: true },
    ],
  },
  {
    subheader: t('Contact') + ' 2',
    fields: [
      { label: t('Name'), name: 'name', value: '' },
      { label: t('Phone Number'), name: 'phone', value: '' },
    ],
  },
];
