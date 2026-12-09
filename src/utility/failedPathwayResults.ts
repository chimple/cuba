import { SOURCE, TableTypes } from '../common/constants';
import logger from './logger';

type Result = TableTypes<'result'>;
const storageKey = (studentId: string) => `pathway_failed_results_${studentId}`;
const pathwaySources = new Set<string>([
  SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
  SOURCE.LEARNING_PATHWAY_HOME_PAL,
  SOURCE.LEARNING_PATHWAY_HOMEWORK,
  SOURCE.INITIAL_ASSESSMENT,
]);

export const readFailedPathwayResults = (studentId: string): Result[] => {
  try {
    const saved: Result[] = JSON.parse(
      localStorage.getItem(storageKey(studentId)) ?? '[]',
    );
    return saved.filter(
      (result) => result.student_id === studentId && !result.is_deleted,
    );
  } catch (error) {
    logger.warn('Unable to read failed pathway results', error);
    return [];
  }
};

export const saveFailedPathwayResult = (result: Result): boolean => {
  if (!result.source || !pathwaySources.has(result.source)) return false;
  try {
    // Do not overwrite unreadable data or report success if storage is full.
    const key = storageKey(result.student_id);
    const saved: Result[] = JSON.parse(localStorage.getItem(key) ?? '[]');
    const results = saved.filter((entry) => entry.id !== result.id);
    localStorage.setItem(key, JSON.stringify([...results, result]));
    return true;
  } catch (error) {
    logger.error('Unable to retain failed pathway result', error);
    return false;
  }
};

export const removeFailedPathwayResult = (
  studentId: string,
  resultId: string,
): void => {
  const key = storageKey(studentId);
  const saved: Result[] = JSON.parse(localStorage.getItem(key) ?? '[]');
  const remaining = saved.filter((result) => result.id !== resultId);
  if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
  else localStorage.removeItem(key);
};

export const mergeFailedPathwayResults = (
  studentId: string,
  rows: Result[],
): Result[] => {
  const merged = new Map(rows.map((result) => [result.id, result]));
  for (const result of readFailedPathwayResults(studentId)) {
    if (!merged.has(result.id)) merged.set(result.id, result);
  }
  return [...merged.values()];
};

export const filterFailedPathwayAssignments = (
  studentId: string,
  assignments: TableTypes<'assignment'>[],
): TableTypes<'assignment'>[] => {
  const completedIds = new Set(
    readFailedPathwayResults(studentId).map((result) => result.assignment_id),
  );
  return assignments.filter((assignment) => !completedIds.has(assignment.id));
};
