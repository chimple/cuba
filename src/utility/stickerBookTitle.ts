import i18n from '../i18n';

type TitleTranslations = Record<string, string>;

const parseTitleTranslations = (
  value: unknown,
): TitleTranslations | undefined => {
  if (!value) return undefined;

  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as TitleTranslations;
    }
  } catch {
    // Invalid or legacy values fall through to the existing translations.
  }

  return undefined;
};

export const resolveStickerBookTitle = (
  title: string,
  titleTranslations?: unknown,
  languageCode = i18n.language,
): string => {
  const language = languageCode.toLowerCase().split('-')[0];
  const translations = parseTitleTranslations(titleTranslations);
  const dynamicTitle = translations?.[language];
  const uppercaseTitle = title.toUpperCase();
  const bundledTitle = i18n.exists(title)
    ? i18n.t(title)
    : i18n.exists(uppercaseTitle)
      ? i18n.t(uppercaseTitle)
      : title;

  // Dynamic database value → exact locale key → uppercase legacy locale key → title.
  return dynamicTitle || bundledTitle || title;
};

type CampaignTitleTranslations = Record<
  string,
  { heading?: string; subheading?: string }
>;

const parseCampaignTitleTranslations = (
  value: unknown,
): CampaignTitleTranslations | undefined => {
  if (!value) return undefined;

  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CampaignTitleTranslations;
    }
  } catch {
    // Invalid values use the campaign's original name.
  }

  return undefined;
};

export const resolveCampaignTitle = (
  campaignName: string,
  titleTranslations?: unknown,
  languageCode = 'en',
): string => {
  const translations = parseCampaignTitleTranslations(titleTranslations);
  const language = languageCode.toLowerCase().split('-')[0];

  return (
    translations?.[language]?.heading?.trim() ||
    translations?.en?.heading?.trim() ||
    campaignName
  );
};

export const formatCampaignMonthYear = (
  value?: string | null,
  language = 'en',
): string => {
  if (!value) return '';

  const normalizedLanguage = language.toLowerCase().replace(/_/g, '-');
  const locale =
    normalizedLanguage === 'sl-en'
      ? 'en-SL'
      : normalizedLanguage.split('-')[0] || 'en';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const parts = new Intl.DateTimeFormat(locale, {
    month: locale.startsWith('en') ? 'short' : 'long',
    year: 'numeric',
  }).formatToParts(date);
  const month = parts.find((part) => part.type === 'month')?.value;
  const year = parts.find((part) => part.type === 'year')?.value;

  return month && year ? `${month} ${year}` : value;
};
