import { SOURCE, RESULT_STATUS, TABLES, TableTypes } from '../common/constants';
import {
  readFailedPathwayResults,
  saveFailedPathwayResult,
  mergeFailedPathwayResults,
} from './failedPathwayResults';
import { SqliteApiResultsResultUpdates } from '../services/api/sqlite/SqliteApi.results.resultUpdates';
import { SqliteApiResultsProgress } from '../services/api/sqlite/SqliteApi.results.progress';
import { SqliteApiUserLookups } from '../services/api/sqlite/SqliteApi.user.lookups';
import { SqliteApiPal } from '../services/api/sqlite/SqliteApi.pal';

jest.mock('../services/api/sqlite/SqliteApi.course.media', () => ({
  SqliteApiCourseMedia: class {},
}));
jest.mock('../services/api/sqlite/SqliteApi.results.courseSelection', () => ({
  SqliteApiResultsCourseSelection: class {},
}));
jest.mock('../services/api/sqlite/SqliteApi.core.pushSync', () => ({
  SqliteApiCorePushSync: class {},
}));
jest.mock('../services/api/sqlite/SqliteApi.whatsapp', () => ({
  SqliteApiWhatsApp: class {},
}));
jest.mock('./util', () => ({
  Util: { setCurrentStudent: jest.fn(), setLocalStarsForStudent: jest.fn() },
}));
jest.mock('../redux/store', () => ({ store: {} }));
jest.mock('../services/api/SqliteApi', () => ({
  SqliteApi: {
    getInstance: async () => ({
      hydrateCampaignRewards: async () => undefined,
    }),
    getI: () => ({ evaluateCampaignRewardsAfterLesson: async () => undefined }),
  },
}));
jest.mock('./logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const student = { id: 'student-1', stars: 0 } as TableTypes<'user'>;
const result = (
  overrides: Partial<TableTypes<'result'>> = {},
): TableTypes<'result'> =>
  ({
    id: 'result-1',
    student_id: student.id,
    lesson_id: 'lesson-A',
    course_id: 'course-1',
    chapter_id: 'chapter-1',
    assignment_id: 'assignment-1',
    source: SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
    status: RESULT_STATUS.COMPLETED,
    is_deleted: false,
    skill_id: 'skill-1',
    score: 82,
    activities_scores: '[{"outcome":"outcome-1","score":82}]',
    updated_at: '2026-12-09T10:00:00Z',
    created_at: '2026-12-09T10:00:00Z',
    ...overrides,
  }) as TableTypes<'result'>;

const makeWriter = (failInsert: boolean) => {
  const api = new SqliteApiResultsResultUpdates();
  const query = jest.fn(
    async (sql: string): Promise<{ values: Array<{ id: string }> }> => {
      if (failInsert && sql.includes('INSERT INTO result'))
        throw new Error('SQLite insert failed');
      return { values: [] };
    },
  );
  const sync = jest.fn().mockResolvedValue(undefined);
  Object.assign(api, {
    executeQuery: query,
    updatePushChanges: sync,
    getOwnerAuthId: async () => 'auth-user-1',
    getUserByDocId: async () => student,
    getLesson: async () => ({ plugin_type: 'lido' }),
  });
  return { api, query, sync };
};

const complete = (
  api: SqliteApiResultsResultUpdates,
  source = SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
  userId?: string,
) =>
  api.updateResult(
    student,
    'course-1',
    'lesson-A',
    82,
    8,
    2,
    95,
    'assignment-1',
    'chapter-1',
    undefined,
    undefined,
    false,
    false,
    'skill-1',
    0.7,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    '[{"outcome":"outcome-1","score":82}]',
    userId,
    RESULT_STATUS.COMPLETED,
    source,
  );

describe('failed pathway result fallback', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    jest.clearAllMocks();
  });

  it.each([
    SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
    SOURCE.LEARNING_PATHWAY_HOME_PAL,
    SOURCE.LEARNING_PATHWAY_HOMEWORK,
  ])(
    'retains the full failed result and continues completion for %s',
    async (source) => {
      const { api, query, sync } = makeWriter(true);
      const saved = await complete(api, source);
      expect(readFailedPathwayResults(student.id)).toEqual([saved]);
      expect(saved.user_id).toBe('auth-user-1');
      expect(saved.activities_scores).toContain('outcome-1');
      expect(saved.skill_ability).toBe(0.7);
      const resultInsert = query.mock.calls.find(([sql]) =>
        sql.includes('INSERT INTO result'),
      )?.[0];
      expect(resultInsert).toContain('user_id');
      expect(resultInsert).not.toContain('owner_auth_id');
      expect(resultInsert).not.toContain('sync_status');
      expect(sync.mock.calls.some(([table]) => table === TABLES.Result)).toBe(
        false,
      );
    },
  );

  it('does not cache successful inserts', async () => {
    const { api, sync } = makeWriter(false);
    await complete(api);
    expect(readFailedPathwayResults(student.id)).toEqual([]);
    expect(sync.mock.calls.some(([table]) => table === TABLES.Result)).toBe(
      true,
    );
  });

  it('saves a result without waiting for the owner lookup', async () => {
    const { api, query } = makeWriter(false);
    const getOwnerAuthId = jest.fn(() => new Promise<never>(() => {}));
    Object.assign(api, { getOwnerAuthId });

    const saved = await complete(api, undefined, 'user-1');

    expect(saved.user_id).toBe('user-1');
    expect(getOwnerAuthId).not.toHaveBeenCalled();
    expect(query.mock.calls.some(([sql]) => sql.includes('INSERT INTO'))).toBe(
      true,
    );
  });

  it('rethrows if local storage cannot retain a failed insert', async () => {
    const spy = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage full');
      });
    try {
      await expect(complete(makeWriter(true).api)).rejects.toThrow(
        'SQLite insert failed',
      );
    } finally {
      spy.mockRestore();
    }
  });

  it('uses the latest local result in PAL history and keeps ability scores', async () => {
    const local = result();
    saveFailedPathwayResult(local);
    const old = result({ id: 'older', updated_at: '2026-12-08T10:00:00Z' });
    const api = new SqliteApiResultsProgress();
    Object.assign(api, {
      ensureInitialized: async () => undefined,
      _db: { query: async () => ({ values: [old] }) },
    });
    expect((await api.getStudentResultInMap(student.id))['lesson-A']).toEqual(
      local,
    );
    const pal = new SqliteApiPal();
    Object.assign(pal, {
      ensureInitialized: async () => undefined,
      _db: { query: async () => ({ values: [] }) },
    });
    expect(await pal.getResultsBySkillIds(student.id, ['skill-1'])).toEqual([
      local,
    ]);
    expect(await pal.getResultsBySkillIds(student.id, ['other-skill'])).toEqual(
      [],
    );
  });

  it('filters homework by assignment ID so reassigned lessons remain available', async () => {
    saveFailedPathwayResult(
      result({ source: SOURCE.LEARNING_PATHWAY_HOMEWORK }),
    );
    const assignments = [
      { id: 'assignment-1', lesson_id: 'lesson-A' },
      { id: 'assignment-2', lesson_id: 'lesson-A' },
    ];
    const api = new SqliteApiUserLookups();
    Object.assign(api, {
      ensureInitialized: async () => undefined,
      _db: { query: async () => ({ values: assignments }) },
    });
    expect(await api.getPendingAssignments('class-1', student.id)).toEqual([
      assignments[1],
    ]);
    expect(await api.getPendingAssignments('class-1', 'other-student')).toEqual(
      assignments,
    );
  });

  it('merges without duplicating an already persisted result', () => {
    const saved = result();
    saveFailedPathwayResult(saved);
    expect(mergeFailedPathwayResults(student.id, [saved])).toEqual([saved]);
    expect(mergeFailedPathwayResults('other-student', [])).toEqual([]);
  });

  it('restores missing rows once and removes only successfully recovered data', async () => {
    const saved = result();
    saveFailedPathwayResult(saved);
    const { api, query, sync } = makeWriter(false);
    await api.flushFailedPathwayResults(student.id, 'other-course');
    expect(query).not.toHaveBeenCalled();
    await api.flushFailedPathwayResults(student.id, 'course-1');
    expect(
      query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO result')),
    ).toHaveLength(1);
    expect(readFailedPathwayResults(student.id)).toEqual([]);
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('keeps results when recovery fails, without retrying or requesting a sync', async () => {
    saveFailedPathwayResult(result());
    const { api, query, sync } = makeWriter(true);
    await api.flushFailedPathwayResults(student.id);
    expect(readFailedPathwayResults(student.id)).toHaveLength(1);
    expect(
      query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO result')),
    ).toHaveLength(1);
    expect(sync).not.toHaveBeenCalled();
  });

  it('does not insert an existing row twice', async () => {
    saveFailedPathwayResult(result());
    const { api, query } = makeWriter(false);
    query.mockResolvedValue({ values: [{ id: 'result-1' }] });
    await api.flushFailedPathwayResults(student.id);
    expect(
      query.mock.calls.some(([sql]) => sql.includes('INSERT INTO result')),
    ).toBe(false);
    expect(readFailedPathwayResults(student.id)).toEqual([]);
  });
});
