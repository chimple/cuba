import { PROGRAM_TAB } from '../../common/constants';
import { buildProgramMetricExportRows } from './ProgramPageExport';

describe('Program export enrollment column', () => {
  it('adds one Enrolled Students column from the existing students_count row value', () => {
    const rows = buildProgramMetricExportRows(
      [
        {
          program_id: 'program-1',
          program_name: 'Program A',
          students_count: 42,
          total_schools: 1,
        },
      ],
      {},
      'all_time',
      PROGRAM_TAB.ALL,
    );

    const header = rows.find((row) => row.includes('Enrolled Students'))!;
    const dataRow = rows[rows.length - 1];

    expect(header.filter((cell) => cell === 'Enrolled Students')).toHaveLength(
      1,
    );
    expect(dataRow[header.indexOf('Enrolled Students')]).toBe(42);
  });
});
