import { act, renderHook } from '@testing-library/react';
import { useHomeworkSticker } from './useHomeworkSticker';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import { AudioUtil } from '../utility/AudioUtil';
import { useFeatureIsOn } from '@growthbook/growthbook-react';
import {
  AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  PATHWAY_REWARD_AUDIO_READY_EVENT,
  PATHWAY_REWARD_CELEBRATION_STARTED_EVENT,
  PENDING_PATHWAY_STICKER_REWARD_KEY,
  REWARD_LEARNING_PATH,
  STICKER_BOOK_CELEBRATION_POPUP_ENABLED,
  STICKER_BOOK_COMPLETION_POPUP,
  STICKER_BOOK_COMPLETION_READY_EVENT,
  STICKER_BOOK_PREVIEW_ENABLED,
} from '../common/constants';
import {
  hasPendingHomeworkStickerFlow,
  hasPendingFinalHomeworkStickerFlow,
  setPendingFinalHomeworkStickerFlow,
} from '../utility/homeworkStickerFlow';

jest.mock('../services/ServiceConfig');
jest.mock('../utility/util');
jest.mock('../utility/AudioUtil', () => ({
  AudioUtil: {
    getAudioLanguageCode: jest.fn(),
    playAudioOrTts: jest.fn(),
  },
}));
jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureIsOn: jest.fn(() => false),
  useFeatureValue: jest.fn((_key: string, fallback: string) => fallback),
}));
jest.mock('../growthbook/Growthbook', () => ({
  setCachedGrowthBookFeatureValue: jest.fn(),
}));
jest.mock('../redux/hooks', () => ({
  useAppSelector: jest.fn(() => ({})),
}));
jest.mock('../utility/logger', () => ({
  __esModule: true,
  default: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

describe('useHomeworkSticker', () => {
  const mockApi = {
    getCurrentStickerBookWithProgress: jest.fn(),
    getStickersByIds: jest.fn(),
  };
  const originalRequestAnimationFrame = window.requestAnimationFrame;
  const originalCancelAnimationFrame = window.cancelAnimationFrame;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();

    (useFeatureIsOn as jest.Mock).mockImplementation((key: string) => {
      if (key === STICKER_BOOK_PREVIEW_ENABLED) return true;
      if (key === STICKER_BOOK_COMPLETION_POPUP) return true;
      if (key === STICKER_BOOK_CELEBRATION_POPUP_ENABLED) return true;
      return false;
    });

    jest.spyOn(ServiceConfig, 'getI').mockReturnValue({
      apiHandler: mockApi,
    } as unknown as ReturnType<typeof ServiceConfig.getI>);

    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 'student-1' });
    (Util.logEvent as jest.Mock).mockImplementation(() => {});
    (AudioUtil.getAudioLanguageCode as jest.Mock).mockResolvedValue('en');

    window.requestAnimationFrame = jest.fn((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    }) as typeof window.requestAnimationFrame;
    window.cancelAnimationFrame =
      jest.fn() as typeof window.cancelAnimationFrame;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    window.requestAnimationFrame = originalRequestAnimationFrame;
    window.cancelAnimationFrame = originalCancelAnimationFrame;
  });

  test('builds the final sticker preview from saved book context after the book is no longer current', async () => {
    const container = document.createElement('div');
    mockApi.getCurrentStickerBookWithProgress.mockResolvedValue(null);
    mockApi.getStickersByIds.mockResolvedValue([
      { image: 'sticker.png', name: 'Final sticker' },
    ]);

    const { result } = renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: null,
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    let preview: Awaited<
      ReturnType<typeof result.current.getStickerPreviewPayload>
    > = null;
    await act(async () => {
      preview = await result.current.getStickerPreviewPayload(
        'sticker-5',
        ['sticker-1', 'sticker-2'],
        { stickerBookId: 'book-1', stickerBookSvgUrl: '' },
      );
    });

    expect(preview).toMatchObject({
      stickerBookId: 'book-1',
      nextStickerId: 'sticker-5',
      nextStickerName: 'Final sticker',
    });
    expect(mockApi.getCurrentStickerBookWithProgress).not.toHaveBeenCalled();
  });

  test('keeps the saved final sticker preview when sticker details cannot load', async () => {
    mockApi.getStickersByIds.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: document.createElement('div') },
        riveContainer: null,
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    let preview: Awaited<
      ReturnType<typeof result.current.getStickerPreviewPayload>
    > = null;
    await act(async () => {
      preview = await result.current.getStickerPreviewPayload('sticker-5', [], {
        stickerBookId: 'book-1',
        stickerBookSvgUrl: '',
      });
    });

    expect(preview).toMatchObject({
      stickerBookId: 'book-1',
      nextStickerId: 'sticker-5',
      nextStickerName: 'Sticker',
    });
  });

  test('ignores learning pathway sticker completion events', () => {
    const container = document.createElement('div');
    renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({ studentId: 'student-1', source: 'learning_pathway' }),
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent(STICKER_BOOK_COMPLETION_READY_EVENT, {
          detail: {
            source: 'learning_pathway',
            stickerBookId: 'book-1',
            stickerBookTitle: 'Sticker Book',
            stickerBookSvgUrl: '',
            collectedStickerIds: ['sticker-1'],
          },
        }),
      );
    });

    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).not.toBeNull();
  });

  test('waits for sticker audio stop before completing final homework flow', async () => {
    const container = document.createElement('div');
    const reloadHomeworkPathway = jest.fn();
    const onHomeworkStickerFlowComplete = jest.fn();
    let capturedPlaybackStop: (() => void) | undefined;

    const playMascotAudioFromLocalPath = jest.fn(
      async (
        _localAudioPath: string,
        _stateConfig?: {
          stateMachine?: string;
          inputName?: string;
          stateValue?: number;
          animationName?: string;
        },
        playbackOptions?: {
          onPlaybackStop?: () => void;
        },
      ) => {
        capturedPlaybackStop = playbackOptions?.onPlaybackStop;
        return true;
      },
    );

    const { result } = renderHook(
      ({ riveContainer }: { riveContainer: HTMLDivElement | null }) =>
        useHomeworkSticker({
          containerRef: { current: container },
          riveContainer,
          currentMascotStateValue: 1,
          reloadHomeworkPathway,
          onHomeworkStickerFlowComplete,
          playMascotAudioFromLocalPath,
          playRewardAudio: jest.fn().mockResolvedValue(undefined),
        }),
      {
        initialProps: { riveContainer: document.createElement('div') },
      },
    );

    act(() => {
      result.current.openStickerCompletion({
        source: 'homework_pathway',
        stickerBookId: 'book-1',
        stickerBookTitle: 'Sticker Book',
        stickerBookSvgUrl: '',
        collectedStickerIds: ['sticker-1'],
        totalStickerCount: 1,
      });
      setPendingFinalHomeworkStickerFlow('student-1');
      result.current.closeStickerCompletion('close_button');
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(reloadHomeworkPathway).not.toHaveBeenCalled();
    expect(playMascotAudioFromLocalPath).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(onHomeworkStickerFlowComplete).not.toHaveBeenCalled();

    act(() => {
      capturedPlaybackStop?.();
    });

    expect(onHomeworkStickerFlowComplete).toHaveBeenCalledTimes(1);
  });

  test('acknowledging completion refreshes homework without audio and clears pending sticker flow state', async () => {
    const container = document.createElement('div');
    const reloadHomeworkPathway = jest.fn();
    const onHomeworkStickerFlowComplete = jest.fn();
    const playMascotAudioFromLocalPath = jest.fn().mockResolvedValue(true);

    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        payload: {
          stickerBookId: 'book-1',
          collectedStickerIds: ['sticker-1'],
        },
      }),
    );
    sessionStorage.setItem(
      PENDING_PATHWAY_STICKER_REWARD_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    const { result } = renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway,
        onHomeworkStickerFlowComplete,
        playMascotAudioFromLocalPath,
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    act(() => {
      result.current.openStickerCompletion({
        source: 'homework_pathway',
        stickerBookId: 'book-1',
        stickerBookTitle: 'Sticker Book',
        stickerBookSvgUrl: '',
        collectedStickerIds: ['sticker-1'],
        totalStickerCount: 1,
      });
      setPendingFinalHomeworkStickerFlow('student-1');
      result.current.closeStickerCompletion('acknowledge_button');
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(playMascotAudioFromLocalPath).not.toHaveBeenCalled();
    expect(reloadHomeworkPathway).not.toHaveBeenCalled();
    expect(onHomeworkStickerFlowComplete).toHaveBeenCalledTimes(1);
    expect(result.current.isStickerCompletionOpen).toBe(false);
    expect(sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY)).toBeNull();
    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).toBeNull();
    expect(
      sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
    ).toBeNull();
    expect(hasPendingFinalHomeworkStickerFlow()).toBe(false);
  });

  test('forced final homework reward audio bypasses sticker suppression and waits before continuing', async () => {
    const container = document.createElement('div');
    const reloadHomeworkPathway = jest.fn();
    const onRewardAudioComplete = jest.fn();
    let crowdCheerOnComplete: (() => void) | undefined;
    let rewardPlaybackStop: (() => void) | undefined;

    const playRewardAudio = jest.fn(
      async (
        _stateValue?: number,
        playbackOptions?: { onPlaybackStop?: () => void },
        _clipName?: string,
      ) => {
        rewardPlaybackStop = playbackOptions?.onPlaybackStop;
        return true;
      },
    );

    (AudioUtil.playAudioOrTts as jest.Mock).mockImplementation(
      ({
        audioUrl,
        onComplete,
      }: {
        audioUrl?: string;
        onComplete?: () => void;
      }) => {
        if (audioUrl === '/assets/audios/common/crowd_cheer.mp3') {
          crowdCheerOnComplete = onComplete;
        }
        return Promise.resolve(true);
      },
    );

    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 2,
        reloadHomeworkPathway,
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio,
      }),
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_CELEBRATION_STARTED_EVENT, {
          detail: {
            rewardId: 'reward-1',
            stateValue: 4,
            forceRewardAudio: true,
            dailyRewardAudioClipName: 'reward_02',
          },
        }),
      );
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_AUDIO_READY_EVENT, {
          detail: {
            rewardId: 'reward-1',
            stateValue: 4,
            forceRewardAudio: true,
            dailyRewardAudioClipName: 'reward_02',
            onRewardAudioComplete,
          },
        }),
      );
    });

    expect(onRewardAudioComplete).not.toHaveBeenCalled();

    await act(async () => {
      crowdCheerOnComplete?.();
      await Promise.resolve();
    });

    expect(playRewardAudio).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ onPlaybackStop: expect.any(Function) }),
      'reward_02',
    );
    expect(onRewardAudioComplete).not.toHaveBeenCalled();

    act(() => {
      rewardPlaybackStop?.();
    });

    expect(onRewardAudioComplete).toHaveBeenCalledTimes(1);
  });

  test('finishes final homework after collecting the sticker preview without pathway reload', async () => {
    const container = document.createElement('div');
    const reloadHomeworkPathway = jest.fn();
    const onHomeworkStickerFlowComplete = jest.fn();
    let capturedPlaybackStop: (() => void) | undefined;

    const playMascotAudioFromLocalPath = jest.fn(
      async (
        _localAudioPath: string,
        _stateConfig?: {
          stateMachine?: string;
          inputName?: string;
          stateValue?: number;
          animationName?: string;
        },
        playbackOptions?: {
          onPlaybackStop?: () => void;
        },
      ) => {
        capturedPlaybackStop = playbackOptions?.onPlaybackStop;
        return true;
      },
    );

    const { result } = renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway,
        onHomeworkStickerFlowComplete,
        playMascotAudioFromLocalPath,
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    act(() => {
      setPendingFinalHomeworkStickerFlow('student-1');
      result.current.handleStickerPreviewReady(
        {
          source: 'homework_pathway',
          stickerBookId: 'book-1',
          stickerBookTitle: 'Sticker Book',
          stickerBookSvgUrl: '',
          collectedStickerIds: [],
          nextStickerId: 'sticker-1',
          nextStickerName: 'Sticker 1',
          nextStickerImage: 'sticker.png',
        },
        'pathway_completion_auto',
      );
    });

    act(() => {
      result.current.closeStickerPreview('acknowledge_button');
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(reloadHomeworkPathway).not.toHaveBeenCalled();
    expect(playMascotAudioFromLocalPath).toHaveBeenCalledTimes(1);
    expect(onHomeworkStickerFlowComplete).not.toHaveBeenCalled();

    act(() => {
      capturedPlaybackStop?.();
    });

    expect(onHomeworkStickerFlowComplete).toHaveBeenCalledTimes(1);
  });

  test('guards final homework sticker finish against duplicate triggers', async () => {
    const container = document.createElement('div');
    const onHomeworkStickerFlowComplete = jest.fn();
    let capturedPlaybackStop: (() => void) | undefined;

    const playMascotAudioFromLocalPath = jest.fn(
      async (
        _localAudioPath: string,
        _stateConfig?: {
          stateMachine?: string;
          inputName?: string;
          stateValue?: number;
          animationName?: string;
        },
        playbackOptions?: {
          onPlaybackStop?: () => void;
        },
      ) => {
        capturedPlaybackStop = playbackOptions?.onPlaybackStop;
        return true;
      },
    );

    const { result } = renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete,
        playMascotAudioFromLocalPath,
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    act(() => {
      setPendingFinalHomeworkStickerFlow('student-1');
      result.current.finishFinalHomeworkStickerFlow();
      result.current.finishFinalHomeworkStickerFlow();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(hasPendingFinalHomeworkStickerFlow()).toBe(false);
    expect(playMascotAudioFromLocalPath).toHaveBeenCalledTimes(1);
    expect(onHomeworkStickerFlowComplete).not.toHaveBeenCalled();

    act(() => {
      capturedPlaybackStop?.();
    });

    expect(onHomeworkStickerFlowComplete).toHaveBeenCalledTimes(1);
  });

  test('keeps completion popup state when celebration popup is disabled but completion popup is enabled', async () => {
    const container = document.createElement('div');
    (useFeatureIsOn as jest.Mock).mockImplementation((key: string) => {
      if (key === STICKER_BOOK_PREVIEW_ENABLED) return true;
      if (key === STICKER_BOOK_COMPLETION_POPUP) return true;
      if (key === STICKER_BOOK_CELEBRATION_POPUP_ENABLED) return false;
      return false;
    });

    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        payload: {
          stickerBookId: 'book-1',
          collectedStickerIds: ['sticker-1'],
        },
      }),
    );
    sessionStorage.setItem(
      PENDING_PATHWAY_STICKER_REWARD_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );
    sessionStorage.setItem(REWARD_LEARNING_PATH, '{"courses":{}}');
    setPendingFinalHomeworkStickerFlow('student-1');

    renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY)).toBeNull();
    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).not.toBeNull();
    expect(
      sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
    ).not.toBeNull();
    expect(sessionStorage.getItem(REWARD_LEARNING_PATH)).toBe(
      JSON.stringify({ courses: {} }),
    );
    expect(hasPendingFinalHomeworkStickerFlow()).toBe(true);
    expect(hasPendingHomeworkStickerFlow()).toBe(true);
  });

  test('clears all pending homework sticker flow when both celebration and completion popups are disabled', async () => {
    const container = document.createElement('div');
    (useFeatureIsOn as jest.Mock).mockImplementation((key: string) => {
      if (key === STICKER_BOOK_PREVIEW_ENABLED) return true;
      if (key === STICKER_BOOK_COMPLETION_POPUP) return false;
      if (key === STICKER_BOOK_CELEBRATION_POPUP_ENABLED) return false;
      return false;
    });

    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        payload: {
          stickerBookId: 'book-1',
          collectedStickerIds: ['sticker-1'],
        },
      }),
    );
    sessionStorage.setItem(
      PENDING_PATHWAY_STICKER_REWARD_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'homework_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );
    sessionStorage.setItem(REWARD_LEARNING_PATH, '{"courses":{}}');
    setPendingFinalHomeworkStickerFlow('student-1');

    renderHook(() =>
      useHomeworkSticker({
        containerRef: { current: container },
        riveContainer: document.createElement('div'),
        currentMascotStateValue: 1,
        reloadHomeworkPathway: jest.fn(),
        onHomeworkStickerFlowComplete: jest.fn(),
        playMascotAudioFromLocalPath: jest.fn().mockResolvedValue(true),
        playRewardAudio: jest.fn().mockResolvedValue(undefined),
      }),
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY)).toBeNull();
    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).toBeNull();
    expect(
      sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
    ).toBeNull();
    expect(sessionStorage.getItem(REWARD_LEARNING_PATH)).toBe(
      JSON.stringify({ courses: {} }),
    );
    expect(hasPendingFinalHomeworkStickerFlow()).toBe(false);
    expect(hasPendingHomeworkStickerFlow()).toBe(false);
  });
});
