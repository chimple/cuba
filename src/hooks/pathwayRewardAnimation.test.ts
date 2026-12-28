import { ServiceConfig } from '../services/ServiceConfig';
import { runPathwayRewardAnimation } from './pathwayRewardAnimation';
import logger from '../utility/logger';

describe('Home pathway reward animation fallback', () => {
  const getRewardById = jest.fn();
  const onComplete = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
      apiHandler: { getRewardById },
    } as unknown as ReturnType<typeof ServiceConfig.getI>);
    jest.spyOn(logger, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const runAnimation = (
    overrides: Partial<Parameters<typeof runPathwayRewardAnimation>[0]> = {},
  ) =>
    runPathwayRewardAnimation({
      newRewardId: 'reward-1',
      lessons: [],
      startIndex: 0,
      currentIndex: 0,
      svg: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      startPoint: { y: 0 } as DOMPoint,
      xValues: [],
      chimple: document.createElementNS(
        'http://www.w3.org/2000/svg',
        'foreignObject',
      ),
      pathEndIndex: 0,
      completedLessonGlobalIndex: 0,
      shouldSkipMascotMovement: false,
      shouldPlayFinalRewardAudioBeforeComplete: false,
      invokeMascotCelebration: jest.fn(),
      onComplete,
      setHasTodayReward: jest.fn(),
      setIsRewardPathLoaded: jest.fn(),
      setRewardRiveContainer: jest.fn(),
      setRewardRiveState: jest.fn(),
      updateMascotToNormalState: jest.fn(),
      ...overrides,
    });

  test('continues to the sticker flow if the reward lookup fails', async () => {
    getRewardById.mockRejectedValue(new Error('offline'));

    await runAnimation();

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test('continues to the sticker flow if the reward record is missing', async () => {
    getRewardById.mockResolvedValue(null);

    await runAnimation();

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  test('continues to the sticker flow if mascot celebration fails', async () => {
    jest.useFakeTimers();
    getRewardById.mockResolvedValue({ state_number_input: 1 });
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        callback(performance.now() + 5000);
        return 1;
      });

    try {
      await runAnimation({
        invokeMascotCelebration: jest
          .fn()
          .mockRejectedValue(new Error('mascot unavailable')),
      });
      await jest.advanceTimersByTimeAsync(2000);

      expect(onComplete).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
