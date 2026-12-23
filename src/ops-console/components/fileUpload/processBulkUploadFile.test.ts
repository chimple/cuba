import { curriculumMap } from './processBulkUploadFile';

describe('bulk-upload curriculum mapping', () => {
  test.each([
    ['Karnataka', 'Karnataka'],
    ['Karnataka State Board', 'Karnataka'],
  ])('maps %s to the canonical curriculum name', (input, expected) => {
    expect(curriculumMap[input]).toBe(expected);
  });
});
