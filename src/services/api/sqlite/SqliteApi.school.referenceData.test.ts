import { SqliteApiSchoolReferenceData } from './SqliteApi.school.referenceData';

jest.mock('./SqliteApi.school.profiles', () => ({
  SqliteApiSchoolProfiles: class {},
}));

it('fetches active subjects by ID with a parameterized SQLite query', async () => {
  const api = new SqliteApiSchoolReferenceData();
  const query = jest.fn().mockResolvedValue({
    values: [{ id: 'subject-1', name: 'English' }],
  });
  api.ensureInitialized = jest.fn().mockResolvedValue(undefined);
  api._db = { query };

  await expect(
    api.getSubjectsByIds(['subject-1', 'subject-2']),
  ).resolves.toEqual([{ id: 'subject-1', name: 'English' }]);
  expect(query).toHaveBeenCalledWith(
    expect.stringContaining('WHERE id IN (?,?) AND is_deleted = 0'),
    ['subject-1', 'subject-2'],
  );
});

it('does not query SQLite when no subject IDs are supplied', async () => {
  const api = new SqliteApiSchoolReferenceData();
  const query = jest.fn();
  api.ensureInitialized = jest.fn().mockResolvedValue(undefined);
  api._db = { query };

  await expect(api.getSubjectsByIds([])).resolves.toEqual([]);
  expect(query).not.toHaveBeenCalled();
});
