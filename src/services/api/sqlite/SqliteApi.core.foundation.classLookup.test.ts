import { SqliteApiCoreFoundation } from './SqliteApi.core.foundation';

jest.mock('../SupabaseApi', () => ({ SupabaseApi: class {} }));

describe('getStudentClassesAndSchools', () => {
  it('shares a pending query for one student and queries again later', async () => {
    let resolveQuery!: (value: unknown) => void;
    const result = {
      values: [{ id: 'class-1', school: JSON.stringify({ id: 'school-1' }) }],
    };
    const query = jest
      .fn()
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveQuery = resolve)),
      )
      .mockResolvedValue(result);
    const api = Object.create(SqliteApiCoreFoundation.prototype);
    Object.assign(api, {
      classLookupRequests: new Map(),
      ensureInitialized: jest.fn().mockResolvedValue(undefined),
      _db: { query },
    });

    const first = api.getStudentClassesAndSchools('student-1');
    const second = api.getStudentClassesAndSchools('student-1');
    await Promise.resolve();
    expect(query).toHaveBeenCalledTimes(1);
    resolveQuery(result);
    expect(await first).toEqual(await second);
    expect(await api.getStudentClassesAndSchools('student-1')).toEqual({
      classes: result.values,
      schools: [{ id: 'school-1' }],
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('does not reuse a failed query or a query for another student', async () => {
    const query = jest
      .fn()
      .mockRejectedValueOnce(new Error('database busy'))
      .mockResolvedValue({ values: [] });
    const api = Object.create(SqliteApiCoreFoundation.prototype);
    Object.assign(api, {
      classLookupRequests: new Map(),
      ensureInitialized: jest.fn().mockResolvedValue(undefined),
      _db: { query },
    });

    await expect(api.getStudentClassesAndSchools('student-1')).rejects.toThrow(
      'database busy',
    );
    await expect(api.getStudentClassesAndSchools('student-1')).resolves.toEqual(
      { classes: [], schools: [] },
    );
    await api.getStudentClassesAndSchools('student-2');
    expect(query).toHaveBeenCalledTimes(3);
  });
});
