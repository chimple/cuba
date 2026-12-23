import { Capacitor } from '@capacitor/core';
import { TableTypes } from '../common/constants';
import { ServiceConfig } from '../services/ServiceConfig';
import logger from './logger';
import { Util } from './util';

export const ACTIVATION_CHAPTER_ID = '51468247-e4b9-4d8f-9e01-d46acdc4ffb5';

const selectionKey = (studentId: string) =>
  `activation_lesson_selection_${studentId}`;
const preparationRequests = new Map<
  string,
  Promise<TableTypes<'lesson'> | undefined>
>();

const getStoredLesson = (
  studentId: string,
): TableTypes<'lesson'> | undefined => {
  try {
    const value = localStorage.getItem(selectionKey(studentId));
    return value ? (JSON.parse(value) as TableTypes<'lesson'>) : undefined;
  } catch (error) {
    logger.warn('Could not read stored activation lesson', error);
    return undefined;
  }
};

const storeLesson = (studentId: string, lesson: TableTypes<'lesson'>): void => {
  try {
    localStorage.setItem(selectionKey(studentId), JSON.stringify(lesson));
  } catch (error) {
    logger.warn('Could not store activation lesson', error);
  }
};

const prepare = async (
  studentId: string,
): Promise<TableTypes<'lesson'> | undefined> => {
  const storedLesson = getStoredLesson(studentId);
  const selectedLesson = storedLesson ?? (await selectActivationLesson());
  if (!selectedLesson || !Util.getLessonBundleId(selectedLesson))
    return undefined;

  storeLesson(studentId, selectedLesson);
  if (!Capacitor.isNativePlatform()) return selectedLesson;

  const bundleId = Util.getLessonBundleId(selectedLesson);
  if (await Util.hasExternalLessonBundle(bundleId)) return selectedLesson;
  if (!(await Util.downloadZipBundle([selectedLesson]))) return undefined;
  return (await Util.hasExternalLessonBundle(bundleId))
    ? selectedLesson
    : undefined;
};

const selectActivationLesson = async (): Promise<
  TableTypes<'lesson'> | undefined
> => {
  const lessons = await ServiceConfig.getI().apiHandler.getLessonsForChapter(
    ACTIVATION_CHAPTER_ID,
  );
  const playableLessons = lessons.filter((lesson) =>
    Boolean(Util.getLessonBundleId(lesson)),
  );
  return playableLessons.length
    ? playableLessons[Math.floor(Math.random() * playableLessons.length)]
    : undefined;
};

export const prepareActivationLesson = (
  studentId: string,
): Promise<TableTypes<'lesson'> | undefined> => {
  const existingRequest = preparationRequests.get(studentId);
  if (existingRequest) return existingRequest;

  const request = prepare(studentId).catch((error) => {
    logger.error('Failed to prepare activation lesson', error);
    return undefined;
  });
  preparationRequests.set(studentId, request);
  void request.finally(() => preparationRequests.delete(studentId));
  return request;
};
