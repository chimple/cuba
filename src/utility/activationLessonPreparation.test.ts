import { Capacitor } from '@capacitor/core';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from './util';
import { prepareActivationLesson } from './activationLessonPreparation';

jest.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: jest.fn() },
}));

jest.mock('./util', () => ({
  Util: {
    getLessonBundleId: jest.fn(
      (lesson: { lido_lesson_id?: string }) => lesson.lido_lesson_id ?? null,
    ),
    hasExternalLessonBundle: jest.fn(),
    downloadZipBundle: jest.fn(),
  },
}));

const lesson = { id: 'lesson-1', lido_lesson_id: 'bundle-1' } as never;

describe('prepareActivationLesson', () => {
  const getLessonsForChapter = jest.fn();

  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
      apiHandler: { getLessonsForChapter },
    } as unknown as ReturnType<typeof ServiceConfig.getI>);
    getLessonsForChapter.mockResolvedValue([lesson]);
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);
    (Util.hasExternalLessonBundle as jest.Mock).mockResolvedValue(true);
    (Util.downloadZipBundle as jest.Mock).mockResolvedValue(true);
  });

  test('does not expose the lesson when the download fails', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Util.downloadZipBundle as jest.Mock).mockResolvedValue(false);

    await expect(prepareActivationLesson('student-2')).resolves.toBeUndefined();
  });
});
