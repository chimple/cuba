import { SupabaseApiSchoolReferenceData } from './SupabaseApi.school.referenceData';

jest.mock('./SupabaseApi.school.profiles', () => ({
  SupabaseApiSchoolProfiles: class {},
}));

function query(data: unknown, error: unknown = null) {
  const response = Promise.resolve({ data, error });
  return {
    select: jest.fn().mockReturnThis(),
    in: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    then: response.then.bind(response),
  };
}

it('fetches active subjects by ID in name order', async () => {
  const subjectQuery = query([{ id: 'subject-1', name: 'English' }]);
  const api = new SupabaseApiSchoolReferenceData();
  api.supabase = {
    from: jest.fn().mockReturnValue(subjectQuery),
  } as unknown as typeof api.supabase;

  await expect(api.getSubjectsByIds(['subject-1'])).resolves.toEqual([
    { id: 'subject-1', name: 'English' },
  ]);
  expect(api.supabase.from).toHaveBeenCalledWith('subject');
  expect(subjectQuery.in).toHaveBeenCalledWith('id', ['subject-1']);
  expect(subjectQuery.eq).toHaveBeenCalledWith('is_deleted', false);
  expect(subjectQuery.order).toHaveBeenCalledWith('name', { ascending: true });
});

it('does not query Supabase when no subject IDs are supplied', async () => {
  const api = new SupabaseApiSchoolReferenceData();
  api.supabase = { from: jest.fn() } as unknown as typeof api.supabase;

  await expect(api.getSubjectsByIds([])).resolves.toEqual([]);
  expect(api.supabase.from).not.toHaveBeenCalled();
});
