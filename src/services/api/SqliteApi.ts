import { ServiceApi } from './ServiceApi';
import { SupabaseApi } from './SupabaseApi';
import { SqliteApiPal } from './sqlite/SqliteApi.pal';

export class SqliteApi extends SqliteApiPal implements ServiceApi {
  public static i: SqliteApi;

  public static getI(): SqliteApi {
    if (!SqliteApi.i) {
      SqliteApi.i = new SqliteApi();
      SqliteApi.i._serverApi = SupabaseApi.getInstance();
    }
    return SqliteApi.i;
  }

  public static async getInstance(): Promise<SqliteApi> {
    if (!SqliteApi.i) {
      SqliteApi.i = new SqliteApi();
      SqliteApi.i._serverApi = SupabaseApi.getInstance();
    }
    await SqliteApi.i.ensureInitialized();
    return SqliteApi.i;
  }

  /**
   * Merge metadata shipped with an offline course package into the local DB.
   * This deliberately reuses the same filtered, batched upsert path used for
   * the app's bundled import.json, so importing the same package twice is safe.
   */
  public async mergeOfflineContentMetadata(
    metadata: Record<string, unknown>,
  ): Promise<string[]> {
    const tableMap: Record<string, string> = {
      courses: 'course',
      chapters: 'chapter',
      chapterLessons: 'chapter_lesson',
      subjectLessons: 'subject_lesson',
      lessons: 'lesson',
      framework: 'framework',
      domains: 'domain',
      competencies: 'competency',
      outcomes: 'outcome',
      skills: 'skill',
      skillLessons: 'skill_lesson',
      skillRelations: 'skill_relation',
    };

    const tables = Object.entries(tableMap).flatMap(([key, name]) => {
      const value = metadata[key];
      const rows = Array.isArray(value)
        ? value.filter(
            (row): row is Record<string, unknown> =>
              !!row && typeof row === 'object' && !Array.isArray(row),
          )
        : [];
      if (rows.length === 0) return [];
      const columns = Array.from(
        new Set(rows.flatMap((row) => Object.keys(row))),
      );
      if (!columns.includes('id')) return [];
      return [
        {
          name,
          schema: columns.map((column) => ({ column })),
          values: rows.map((row) => columns.map((column) => row[column])),
        },
      ];
    });

    if (tables.length === 0) return [];
    const imported = await this.upsertBundledImportTables(tables);
    return Array.isArray(imported) ? imported : [];
  }
}
