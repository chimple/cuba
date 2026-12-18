import { RoleType } from '../../../interface/modelInterfaces';
import { SupabaseApiProgramCatalog } from './SupabaseApi.program.catalog';

const mockGetCurrentUser = jest.fn();
const mockGetState = jest.fn();

jest.mock('../../ServiceConfig', () => ({
  ServiceConfig: {
    getI: () => ({ authHandler: { getCurrentUser: mockGetCurrentUser } }),
  },
}));
jest.mock('../../../redux/store', () => ({
  store: { getState: () => mockGetState() },
}));
jest.mock('./SupabaseApi.program.foundation', () => ({
  SupabaseApiProgramFoundation: class {},
}));

const updateQuery = () => {
  const query = {
    update: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: null, error: null }).then(resolve),
  };
  return query;
};

const setup = (roles: RoleType[]) => {
  mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
  mockGetState.mockReturnValue({ auth: { roles } });
  const from = jest.fn();
  const api = new SupabaseApiProgramCatalog();
  api.supabase = { from } as unknown as typeof api.supabase;
  return { api, from };
};

describe('updateProgramStudentsCount', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects unauthorized roles and invalid counts before updating', async () => {
    const { api, from } = setup([RoleType.PROGRAM_MANAGER]);

    await expect(api.updateProgramStudentsCount('program-1', 4)).resolves.toBe(
      false,
    );
    await expect(api.updateProgramStudentsCount('program-1', -1)).resolves.toBe(
      false,
    );
    expect(from).not.toHaveBeenCalled();
  });

  it.each([RoleType.OPERATIONAL_DIRECTOR, RoleType.SUPER_ADMIN])(
    'updates only students_count and updated_at for the selected program as %s',
    async (role) => {
      const { api, from } = setup([role]);
      const query = updateQuery();
      from.mockReturnValue(query);

      await expect(
        api.updateProgramStudentsCount('program-1', 0),
      ).resolves.toBe(true);

      expect(query.update).toHaveBeenCalledWith({
        students_count: '0',
        updated_at: expect.any(String),
      });
      expect(query.eq).toHaveBeenCalledWith('id', 'program-1');
      expect(query.eq).toHaveBeenCalledWith('is_deleted', false);
    },
  );
});
