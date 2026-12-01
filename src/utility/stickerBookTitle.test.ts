import i18n from '../i18n';
import {
  resolveCampaignTitle,
  resolveStickerBookTitle,
} from './stickerBookTitle';

jest.mock('../i18n', () => ({
  __esModule: true,
  default: {
    language: 'hi',
    exists: jest.fn((key: string) => key === 'Existing Book'),
    t: jest.fn((key: string) =>
      key === 'Existing Book' ? 'पुरानी पुस्तक' : key,
    ),
  },
}));

describe('resolveStickerBookTitle', () => {
  beforeEach(() => {
    (i18n.exists as jest.Mock).mockImplementation(
      (key: string) => key === 'Existing Book',
    );
    (i18n.t as jest.Mock).mockImplementation((key: string) =>
      key === 'Existing Book' ? 'पुरानी पुस्तक' : key,
    );
  });

  it('uses the database translation for the active language', () => {
    expect(resolveStickerBookTitle('Book 3', '{"hi":"बुक 3"}', 'hi-IN')).toBe(
      'बुक 3',
    );
  });

  it('normalizes regional language codes for database translations', () => {
    expect(
      resolveStickerBookTitle('Tiny Friends', '{"pt":"Amiguinhos"}', 'pt-BR'),
    ).toBe('Amiguinhos');
  });

  it('falls back to the bundled translation when the database value is absent', () => {
    expect(resolveStickerBookTitle('Existing Book', null, 'hi')).toBe(
      'पुरानी पुस्तक',
    );
  });

  it('uses an uppercase legacy locale key for a title-case database title', () => {
    (i18n.exists as jest.Mock).mockImplementation(
      (key: string) => key === 'CHIRPY BUDS',
    );
    (i18n.t as jest.Mock).mockImplementation((key: string) =>
      key === 'CHIRPY BUDS' ? 'चहचहाती कलियाँ' : key,
    );

    expect(resolveStickerBookTitle('Chirpy Buds', null, 'hi')).toBe(
      'चहचहाती कलियाँ',
    );
  });

  it('falls back to the English title for missing or invalid translations', () => {
    expect(resolveStickerBookTitle('Book 4', '{invalid}', 'hi')).toBe('Book 4');
  });
});

describe('resolveCampaignTitle', () => {
  const translations = {
    en: { heading: 'English Campaign' },
    kn: { heading: 'Kannada Campaign' },
  };

  it('uses the child language title when available', () => {
    expect(resolveCampaignTitle('Campaign', translations, 'kn-IN')).toBe(
      'Kannada Campaign',
    );
  });

  it('falls back to English when the child language title is unavailable', () => {
    expect(resolveCampaignTitle('Campaign', translations, 'mr')).toBe(
      'English Campaign',
    );
  });

  it('falls back to the original campaign name when no translations exist', () => {
    expect(resolveCampaignTitle('Campaign', null, 'kn')).toBe('Campaign');
  });
});
