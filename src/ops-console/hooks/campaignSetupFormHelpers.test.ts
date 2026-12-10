import {
  countCampaignCharacters,
  getCampaignSetupValidationErrors,
  initialCampaignSetupForm,
} from './campaignSetupFormHelpers';

it.each([
  ['ಕಾ', 2],
  ['कि', 2],
  ['की', 2],
  ['á', 1],
  ['a\u0301', 2],
  ['😀', 1],
] as const)('counts Unicode code points in %s', (letter, count) => {
  expect(countCampaignCharacters(letter)).toBe(count);
});

it('includes vowel signs in the campaign name and translation limits', () => {
  const form = {
    ...initialCampaignSetupForm,
    campaignName: 'ಕಾ'.repeat(15) + 'ಕ',
    titleTranslations: {
      ...initialCampaignSetupForm.titleTranslations,
      kn: { heading: 'ಕಾ'.repeat(15) + 'ಕ', subheading: 'ಕಿ'.repeat(13) + 'ಕ' },
    },
  };
  let errors = getCampaignSetupValidationErrors(form, false);
  expect(errors.campaignName).toBeUndefined();
  expect(errors['titleTranslations.kn.heading']).toBeUndefined();
  expect(errors['titleTranslations.kn.subheading']).toBeUndefined();

  form.campaignName += 'ಕಾ';
  form.titleTranslations.kn.heading += 'ಕಾ';
  form.titleTranslations.kn.subheading += 'ಕಿ';
  errors = getCampaignSetupValidationErrors(form, false);
  expect(errors.campaignName).toBeDefined();
  expect(errors['titleTranslations.kn.heading']).toBeDefined();
  expect(errors['titleTranslations.kn.subheading']).toBeDefined();
});
