import { HOMEWORK_PATHWAY } from '../common/constants';
import { ServiceConfig } from '../services/ServiceConfig';
import { UtilLearningPaths } from './util.learningPaths';

jest.mock('./util.rewards', () => ({
  UtilRewards: class {
    static getCurrentStudent = jest.fn();
    static logEvent = jest.fn();
    static tryAwardStickerForCompletedPathway = jest.fn();
    static seedPathwayStickerRewardSession = jest.fn();
    static clearPathwayStickerRewardSession = jest.fn();
  },
}));

describe('updateHomeworkPath final sticker flow', () => {
  const api = {
    flushFailedPathwayResults: jest.fn().mockResolvedValue(undefined),
    getCurrentStickerBookWithProgress: jest.fn().mockResolvedValue({
      progress: { stickers_collected: ['sticker-1'] },
    }),
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
      apiHandler: api,
    } as unknown as ReturnType<typeof ServiceConfig.getI>);
    jest.spyOn(UtilLearningPaths, 'getCurrentStudent').mockReturnValue({
      id: 'student-1',
    });
    jest.spyOn(UtilLearningPaths, 'logEvent').mockImplementation(() => {});
    jest
      .spyOn(UtilLearningPaths, 'tryAwardStickerForCompletedPathway')
      .mockResolvedValue({
        completed: false,
        stickerBookId: 'book-1',
        awardedStickerId: 'sticker-2',
        payload: null,
      });
    localStorage.setItem(
      HOMEWORK_PATHWAY,
      JSON.stringify({
        path_id: 'homework-path',
        currentIndex: 0,
        lessons: [{ assignment_id: 'assignment-1', lesson_id: 'lesson-1' }],
      }),
    );
  });

  test('keeps the completed path until the sticker popup finishes and does not award twice', async () => {
    await UtilLearningPaths.updateHomeworkPath(0);

    expect(JSON.parse(localStorage.getItem(HOMEWORK_PATHWAY)!)).toMatchObject({
      path_id: 'homework-path',
      currentIndex: 1,
    });
    expect(
      UtilLearningPaths.seedPathwayStickerRewardSession,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'homework_pathway' }),
    );

    await UtilLearningPaths.updateHomeworkPath(0);
    expect(
      UtilLearningPaths.tryAwardStickerForCompletedPathway,
    ).toHaveBeenCalledTimes(1);
  });

  test('removes the completed path when there is no sticker reward', async () => {
    UtilLearningPaths.tryAwardStickerForCompletedPathway.mockResolvedValue({
      completed: false,
      stickerBookId: null,
      awardedStickerId: null,
      payload: null,
    });

    await UtilLearningPaths.updateHomeworkPath(0);

    expect(localStorage.getItem(HOMEWORK_PATHWAY)).toBeNull();
  });
});
