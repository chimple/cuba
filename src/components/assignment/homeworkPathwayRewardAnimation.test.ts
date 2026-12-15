import { runHomeworkPathwayRewardAnimation } from './homeworkPathwayRewardAnimation';

jest.mock('../../utility/util', () => ({ Util: {} }));
jest.mock('../../utility/logger', () => ({
  __esModule: true,
  default: { warn: jest.fn() },
}));
jest.mock('../../utility/homeworkStickerFlow', () => ({
  hasPendingHomeworkStickerFlow: jest.fn(),
}));

describe('Homework sticker popup after reward animation failure', () => {
  afterEach(() => document.body.replaceChildren());

  test.each(['missing reward', 'failed lookup', 'missing completed node'])(
    'releases the pending popup for %s',
    async (failure) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      document.body.appendChild(svg);
      const onComplete = jest.fn();
      const getRewardById =
        failure === 'failed lookup'
          ? jest.fn().mockRejectedValue(new Error('offline'))
          : jest
              .fn()
              .mockResolvedValue(failure === 'missing reward' ? null : {});
      await runHomeworkPathwayRewardAnimation({
        api: { getRewardById },
        svg,
        onComplete,
        newRewardId: 'reward',
        lessons: [],
        lessonsToRender: [],
        currentIndex: 5,
        startIndex: 0,
        setHasTodayReward: jest.fn(),
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
    },
  );

  test('does not open a popup for a detached scene', async () => {
    const onComplete = jest.fn();
    await runHomeworkPathwayRewardAnimation({
      svg: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      onComplete,
    });
    expect(onComplete).not.toHaveBeenCalled();
  });
});
