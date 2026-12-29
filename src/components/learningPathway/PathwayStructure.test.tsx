import React from 'react';
import {
  render,
  screen,
  fireEvent,
  act,
  waitFor,
} from '@testing-library/react';
import PathwayStructure from './PathwayStructure';
import { usePathwayData } from '../../hooks/usePathwayData';
import { usePathwaySVG } from '../../hooks/usePathwaySVG';
import { Util } from '../../utility/util';
import { AudioUtil } from '../../utility/AudioUtil';
import {
  AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  COURSE_CHANGED,
  EVENTS,
  PATHWAY_COURSE_CHANGE_STARTED,
  PATHWAY_REWARD_AUDIO_READY_EVENT,
  PATHWAY_REWARD_CELEBRATION_STARTED_EVENT,
  REWARD_LEARNING_PATH,
  STICKER_BOOK_COMPLETION_READY_EVENT,
} from '../../common/constants';

jest.mock('../../hooks/usePathwayData');
jest.mock('../../hooks/usePathwaySVG');
jest.mock('../../utility/AudioUtil', () => ({
  AudioUtil: {
    playAudioOrTts: jest.fn(() => Promise.resolve(true)),
    stopAudioUrlOrTtsPlayback: jest.fn(() => Promise.resolve()),
    getLocalizedAudioUrl: jest.fn(() =>
      Promise.resolve('/assets/audios/dailyReward/en_reward_01.mp3'),
    ),
    getAudioLanguageCode: jest.fn(() => Promise.resolve('en')),
  },
}));
jest.mock('../../utility/util', () => ({
  Util: {
    logEvent: jest.fn(),
    getCurrentStudent: jest.fn(() => ({ id: 'student-1' })),
    getCurrentStudentLanguageCode: jest.fn(() => 'en'),
    getCanShowAvatar: jest.fn(() => Promise.resolve(true)),
  },
}));
jest.mock('react-confetti', () => () => <div data-testid="reward-confetti" />);

jest.mock('./ChimpleRiveMascot', () => () => (
  <div data-testid="chimple-mascot" />
));
jest.mock('./RewardRive', () => () => <div data-testid="reward-rive" />);
jest.mock('./RewardBox', () => (props: any) => (
  <button data-testid="reward-box" onClick={props.onRewardClick}>
    reward-box
  </button>
));
jest.mock('./DailyRewardModal', () => (props: any) => (
  <div data-testid="daily-reward-modal">
    <button onClick={props.onClose}>close</button>
    <button onClick={props.onPlay}>play</button>
  </div>
));
jest.mock(
  './StickerBookPreviewModal',
  () => (props: any) =>
    props.mode === 'completion' ? (
      <div data-testid="sticker-book-completion-popup">
        <div data-testid="sticker-book-completion-title">
          {props.data?.stickerBookTitle}
        </div>
        <button
          data-testid="sticker-book-completion-close"
          onClick={() => props.onClose('close_button')}
        >
          close-sticker-completion
        </button>
        <button
          data-testid="sticker-book-completion-backdrop"
          onClick={() => props.onClose('backdrop')}
        >
          backdrop-sticker-completion
        </button>
      </div>
    ) : (
      <div data-testid="sticker-book-preview-modal">
        <div data-testid="sticker-book-preview-next-id">
          {props.data?.nextStickerId}
        </div>
        <button
          data-testid="sticker-book-preview-close"
          onClick={() => props.onClose('close_button')}
        >
          close-sticker-preview
        </button>
      </div>
    ),
);

describe('PathwayStructure', () => {
  const setModalOpen = jest.fn();
  const setModalText = jest.fn();
  const handleRewardBoxOpen = jest.fn();
  const handleRewardModalClose = jest.fn();
  const handleRewardModalPlay = jest.fn();
  const buildCompletionData = () => ({
    source: 'learning_pathway' as const,
    stickerBookId: 'book-6',
    stickerBookTitle: 'Final Sticker Page',
    stickerBookSvgUrl: 'https://example.com/final.svg',
    collectedStickerIds: ['s1', 's2', 's3', 's4', 's5', 's6'],
    totalStickerCount: 6,
  });

  const buildHookData = (override: Partial<any> = {}) => {
    const riveHost = document.createElement('div');
    const rewardHost = document.createElement('div');
    document.body.appendChild(riveHost);
    document.body.appendChild(rewardHost);

    return {
      containerRef: { current: null },
      modalOpen: false,
      modalText: '',
      setModalOpen,
      setModalText,
      shouldAnimate: false,
      riveContainer: riveHost,
      rewardRiveContainer: rewardHost,
      mascotProps: {
        stateMachine: 'State Machine',
        inputName: 'Number 1',
        stateValue: 1,
        animationName: 'id',
      },
      mascotKey: 1,
      rewardRiveState: 1,
      hasTodayReward: false,
      isRewardFeatureOn: false,
      rewardModalOpen: false,
      isCampaignFinished: true,
      handleRewardBoxOpen,
      handleRewardModalClose,
      handleRewardModalPlay,
      getCachedLesson: jest.fn(),
      updateMascotToNormalState: jest.fn(),
      invokeMascotCelebration: jest.fn(),
      playMascotAudioFromLocalPath: jest.fn(),
      setRewardRiveState: jest.fn(),
      setRiveContainer: jest.fn(),
      setRewardRiveContainer: jest.fn(),
      setHasTodayReward: jest.fn(),
      setCurrentCourse: jest.fn(),
      setCurrentChapter: jest.fn(),
      setIsRewardPathLoaded: jest.fn(),
      isRewardPathLoaded: false,
      checkAndUpdateReward: jest.fn(),
      ...override,
    };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorage.clear();
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 'student-1' });
    (usePathwaySVG as jest.Mock).mockImplementation(() => null);
    (usePathwayData as jest.Mock).mockReturnValue(buildHookData());
  });

  test('renders base pathway container', () => {
    const { container } = render(<PathwayStructure />);
    expect(
      container.querySelector('.PathwayStructure-div'),
    ).toBeInTheDocument();
  });

  test('blocks clicks on the previous pathway when a course change starts', async () => {
    const { container } = render(<PathwayStructure />);
    const pathway = container.querySelector('.PathwayStructure-div')!;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    act(() => pathway.appendChild(svg));
    await waitFor(() => expect(pathway).toHaveStyle({ pointerEvents: 'auto' }));

    act(() => window.dispatchEvent(new Event(PATHWAY_COURSE_CHANGE_STARTED)));
    expect(pathway).toHaveStyle({ pointerEvents: 'none' });
    expect(pathway.querySelector('svg')).toBeNull();
  });

  test('shows only the pathway skeleton while mascot and reward stay visible', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ hasTodayReward: true, isRewardFeatureOn: true }),
    );

    const { container } = render(<PathwayStructure showPathwaySkeleton />);

    expect(
      container.querySelector('.skeleton-pathway-svg'),
    ).toBeInTheDocument();
    expect(container.querySelector('.PathwayStructure-div')).toHaveStyle({
      opacity: '0',
      pointerEvents: 'none',
    });
    expect(screen.getByTestId('chimple-mascot')).toBeInTheDocument();
    expect(screen.getByTestId('reward-box')).toBeInTheDocument();
  });

  test('keeps the skeleton mounted and hides it after the SVG handoff', async () => {
    const view = render(<PathwayStructure showPathwaySkeleton />);
    const pathway = view.container.querySelector('.PathwayStructure-div');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    act(() => pathway?.appendChild(svg));

    view.rerender(<PathwayStructure showPathwaySkeleton={false} />);
    await waitFor(() => {
      expect(pathway).toHaveStyle({ opacity: '1' });
    });
    await waitFor(() => {
      expect(
        view.container.querySelector('.skeleton-pathway-svg'),
      ).not.toBeVisible();
    });
  });

  test('keeps the previous flowers visible while returning from a lesson', async () => {
    const first = render(<PathwayStructure />);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    svg.setAttribute('data-testid', 'previous-flowers');
    act(() =>
      first.container.querySelector('.PathwayStructure-div')?.appendChild(svg),
    );
    await waitFor(() =>
      expect(
        first.container.querySelector('.PathwayStructure-div'),
      ).toHaveStyle({ opacity: '1' }),
    );
    first.unmount();

    const returning = render(
      <PathwayStructure showPathwaySkeleton isLessonReturn />,
    );
    expect(
      returning.container.querySelector('[data-testid="previous-flowers"]'),
    ).toBeInTheDocument();
    expect(
      returning.container.querySelector('.pathway-unlock-indicator'),
    ).not.toBeInTheDocument();
    expect(
      returning.container.querySelector('.skeleton-pathway-wrapper'),
    ).not.toBeVisible();

    const refreshedSvg = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'svg',
    );
    refreshedSvg.setAttribute('data-pathway-ready', 'true');
    refreshedSvg.setAttribute('data-testid', 'refreshed-flowers');
    act(() =>
      returning.container
        .querySelector('.PathwayStructure-div')
        ?.appendChild(refreshedSvg),
    );
    expect(
      returning.container.querySelector('.PathwayStructure-div'),
    ).toHaveStyle({ opacity: '0' });
    returning.rerender(<PathwayStructure isLessonReturn />);
    await waitFor(() => {
      expect(
        returning.container.querySelector('.PathwayStructure-div'),
      ).toHaveStyle({
        opacity: '1',
      });
      expect(
        returning.container.querySelector('[data-testid="previous-flowers"]'),
      ).not.toBeInTheDocument();
    });
  });

  test('marks a same-scene return ready only after its refresh settles', async () => {
    const view = render(
      <PathwayStructure showPathwaySkeleton isLessonReturn showUnlockPending />,
    );
    const pathway = view.container.querySelector(
      '[data-pathway-kind="learning"]',
    );
    expect(pathway).toHaveAttribute('data-pathway-refresh-complete', 'false');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    svg.setAttribute('data-pathway-scene-key', 'same-lesson');
    act(() => pathway?.appendChild(svg));
    view.rerender(<PathwayStructure isLessonReturn showUnlockPending />);

    await waitFor(() =>
      expect(pathway).toHaveAttribute('data-pathway-refresh-complete', 'true'),
    );
  });

  test('shows the next flower as active after lesson completion', async () => {
    const first = render(<PathwayStructure />);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    const activeFlower = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'g',
    );
    activeFlower.setAttribute('data-pathway-active-lesson', 'true');
    activeFlower.appendChild(
      document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    );
    const lockedFlower = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'g',
    );
    lockedFlower.setAttribute('data-pathway-locked-lesson', 'true');
    lockedFlower.setAttribute('transform', 'translate(120, 80)');
    lockedFlower.appendChild(
      document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    );
    svg.append(activeFlower, lockedFlower);
    act(() =>
      first.container.querySelector('.PathwayStructure-div')?.appendChild(svg),
    );
    await waitFor(() =>
      expect(
        first.container.querySelector('.PathwayStructure-div'),
      ).toHaveStyle({ opacity: '1' }),
    );
    first.unmount();

    const returning = render(
      <PathwayStructure showPathwaySkeleton isLessonReturn showUnlockPending />,
    );
    const displayedNext = returning.container.querySelector(
      '[aria-hidden="true"] [data-pathway-locked-lesson="true"]',
    );
    expect(displayedNext).toBeInTheDocument();
    expect(displayedNext).toHaveStyle({ filter: 'none' });
    expect(displayedNext).not.toHaveClass('pathway-node-arriving');
    expect(returning.container.querySelector('.pathway-node-bloom')).toBeNull();
    expect(
      returning.container.querySelector('.pathway-node-completing'),
    ).toBeNull();
    expect(
      returning.container.querySelector('.skeleton-pathway-wrapper'),
    ).not.toBeVisible();
  });

  test('uses the current slot when the next lesson is not in the old SVG yet', async () => {
    const first = render(<PathwayStructure />);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-pathway-ready', 'true');
    const activeFlower = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'g',
    );
    activeFlower.setAttribute('data-pathway-active-lesson', 'true');
    activeFlower.setAttribute('transform', 'translate(200, 90)');
    svg.appendChild(activeFlower);
    act(() =>
      first.container.querySelector('.PathwayStructure-div')?.appendChild(svg),
    );
    await waitFor(() =>
      expect(
        first.container.querySelector('.PathwayStructure-div'),
      ).toHaveStyle({ opacity: '1' }),
    );
    first.unmount();

    const returning = render(
      <PathwayStructure showPathwaySkeleton isLessonReturn showUnlockPending />,
    );
    expect(
      returning.container.querySelector('.pathway-unlock-indicator'),
    ).not.toBeInTheDocument();
  });

  test('keeps the completed visual through an old redraw until the next node is ready', async () => {
    const first = render(<PathwayStructure />);
    const oldSvg = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'svg',
    );
    oldSvg.setAttribute('data-pathway-ready', 'true');
    oldSvg.setAttribute('data-pathway-scene-key', 'lesson-1');
    const nextFlower = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'g',
    );
    nextFlower.setAttribute('data-pathway-locked-lesson', 'true');
    oldSvg.appendChild(nextFlower);
    act(() =>
      first.container
        .querySelector('.PathwayStructure-div')
        ?.appendChild(oldSvg),
    );
    await waitFor(() =>
      expect(
        first.container.querySelector('.PathwayStructure-div'),
      ).toHaveStyle({ opacity: '1' }),
    );
    first.unmount();

    const returning = render(
      <PathwayStructure showPathwaySkeleton isLessonReturn showUnlockPending />,
    );
    const liveContainer = returning.container.querySelector(
      '.PathwayStructure-div',
    );
    const staleSvg = oldSvg.cloneNode(true) as SVGSVGElement;
    act(() => liveContainer?.appendChild(staleSvg));
    returning.rerender(
      <PathwayStructure showPathwaySkeleton isLessonReturn showUnlockPending />,
    );
    expect(
      returning.container.querySelector(
        '[aria-hidden="true"] [data-pathway-locked-lesson="true"]',
      ),
    ).toBeInTheDocument();
    expect(liveContainer).toHaveStyle({ opacity: '0' });

    const freshSvg = oldSvg.cloneNode(true) as SVGSVGElement;
    freshSvg.setAttribute('data-pathway-scene-key', 'lesson-2');
    act(() => liveContainer?.replaceChildren(freshSvg));
    expect(liveContainer).toHaveStyle({ opacity: '0' });
    returning.rerender(<PathwayStructure isLessonReturn showUnlockPending />);
    await waitFor(() => {
      expect(liveContainer).toHaveStyle({ opacity: '1' });
      expect(
        returning.container.querySelector(
          '[aria-hidden="true"] [data-pathway-locked-lesson="true"]',
        ),
      ).not.toBeInTheDocument();
    });
  });

  test('renders inactive-assessment popup and handles close/confirm', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        modalOpen: true,
        modalText: 'This lesson is locked. Play the current active lesson.',
      }),
    );
    render(<PathwayStructure />);

    expect(
      screen.getByText(
        'This lesson is locked. Play the current active lesson.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByAltText('close-icon'));
    expect(setModalOpen).toHaveBeenCalledWith(false);
    const okButton = document.querySelector('.learning-pathway-OK-button');
    expect(okButton).toBeTruthy();
    if (okButton) fireEvent.click(okButton);
    expect(setModalOpen).toHaveBeenCalledWith(false);
  });

  test('clears reward learning path and refreshes course after reward modal closes', () => {
    jest.useFakeTimers();
    sessionStorage.setItem(
      REWARD_LEARNING_PATH,
      JSON.stringify({ courses: { courseList: [], currentCourseIndex: 0 } }),
    );
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent');

    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        modalOpen: true,
        modalText: 'Complete these 5 lessons to earn rewards',
      }),
    );

    render(<PathwayStructure />);

    fireEvent.click(screen.getByAltText('close-icon'));
    act(() => {
      jest.runAllTimers();
    });

    expect(sessionStorage.getItem(REWARD_LEARNING_PATH)).toBeNull();
    expect(dispatchSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    expect(
      dispatchSpy.mock.calls.some(
        ([event]) => (event as CustomEvent).type === COURSE_CHANGED,
      ),
    ).toBe(true);

    dispatchSpy.mockRestore();
    jest.useRealTimers();
  });

  test('renders reward box when reward is available and feature is on', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ hasTodayReward: true, isRewardFeatureOn: true }),
    );
    render(<PathwayStructure />);
    fireEvent.click(screen.getByTestId('reward-box'));
    expect(handleRewardBoxOpen).toHaveBeenCalled();
  });

  test('hides reward box when feature is off', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ hasTodayReward: true, isRewardFeatureOn: false }),
    );
    render(<PathwayStructure />);
    expect(screen.queryByTestId('reward-box')).not.toBeInTheDocument();
  });

  test('renders daily reward modal and handles close/play', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ rewardModalOpen: true, isRewardFeatureOn: true }),
    );
    render(<PathwayStructure />);

    fireEvent.click(screen.getByText('close'));
    fireEvent.click(screen.getByText('play'));
    expect(handleRewardModalClose).toHaveBeenCalled();
    expect(handleRewardModalPlay).toHaveBeenCalled();
  });

  test('does not render daily reward modal when reward feature is disabled', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ rewardModalOpen: true, isRewardFeatureOn: false }),
    );
    render(<PathwayStructure />);
    expect(screen.queryByTestId('daily-reward-modal')).not.toBeInTheDocument();
  });

  test('loads reward audio only after crowd cheer completes', async () => {
    let crowdCheerOnComplete: (() => void) | undefined;

    (AudioUtil.playAudioOrTts as jest.Mock).mockImplementation(
      ({ onComplete }) => {
        crowdCheerOnComplete = onComplete;
        return Promise.resolve(true);
      },
    );
    (usePathwayData as jest.Mock).mockReturnValue(buildHookData());

    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_CELEBRATION_STARTED_EVENT, {
          detail: { rewardId: 'reward-1' },
        }),
      );
    });

    expect(AudioUtil.playAudioOrTts).toHaveBeenCalledWith(
      expect.objectContaining({
        audioUrl: '/assets/audios/common/crowd_cheer.mp3',
      }),
    );
    expect(crowdCheerOnComplete).toBeDefined();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_AUDIO_READY_EVENT, {
          detail: { rewardId: 'reward-1' },
        }),
      );
    });

    expect(AudioUtil.getLocalizedAudioUrl).not.toHaveBeenCalled();

    await act(async () => {
      crowdCheerOnComplete?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(AudioUtil.getLocalizedAudioUrl).toHaveBeenCalledWith(
        'dailyReward',
        'reward_01',
      );
    });
  });

  test('skips reward audio when stickerbook preview is pending', () => {
    const playMascotAudioFromLocalPath = jest.fn();
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ playMascotAudioFromLocalPath }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'learning_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_CELEBRATION_STARTED_EVENT, {
          detail: { rewardId: 'reward-1' },
        }),
      );
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_AUDIO_READY_EVENT, {
          detail: { rewardId: 'reward-1' },
        }),
      );
    });

    expect(AudioUtil.getLocalizedAudioUrl).not.toHaveBeenCalled();
    expect(playMascotAudioFromLocalPath).not.toHaveBeenCalled();
  });

  test('forced final-node reward audio uses normal daily reward flow before continuing', async () => {
    let crowdCheerOnComplete: (() => void) | undefined;
    let rewardAudioComplete: (() => void) | undefined;
    const onRewardAudioComplete = jest.fn();
    const playMascotAudioFromLocalPath = jest.fn(
      (
        _localAudioPath: string,
        _stateConfig: unknown,
        playbackOptions?: { onPlaybackStop?: () => void },
      ) => {
        rewardAudioComplete = playbackOptions?.onPlaybackStop;
        return Promise.resolve(true);
      },
    );

    (AudioUtil.getLocalizedAudioUrl as jest.Mock).mockResolvedValue(
      '/assets/audios/dailyReward/en_reward_02.mp3',
    );
    (AudioUtil.playAudioOrTts as jest.Mock).mockImplementation(
      ({
        audioUrl,
        onComplete,
      }: {
        audioUrl?: string;
        onComplete?: () => void;
      }) => {
        if (audioUrl !== '/assets/audios/common/crowd_cheer.mp3') {
          return Promise.resolve(true);
        }
        crowdCheerOnComplete = onComplete;
        return Promise.resolve(true);
      },
    );
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ playMascotAudioFromLocalPath }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'learning_pathway',
        awardedStickerId: 'sticker-1',
      }),
    );

    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_CELEBRATION_STARTED_EVENT, {
          detail: {
            rewardId: 'reward-1',
            stateValue: 3,
            forceRewardAudio: true,
            dailyRewardAudioClipName: 'reward_02',
          },
        }),
      );
      window.dispatchEvent(
        new CustomEvent(PATHWAY_REWARD_AUDIO_READY_EVENT, {
          detail: {
            rewardId: 'reward-1',
            stateValue: 3,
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
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(AudioUtil.getLocalizedAudioUrl).toHaveBeenCalledWith(
        'dailyReward',
        'reward_02',
      );
    });
    await waitFor(() => {
      expect(playMascotAudioFromLocalPath).toHaveBeenCalled();
    });
    expect(playMascotAudioFromLocalPath).toHaveBeenCalledWith(
      '/assets/audios/dailyReward/en_reward_02.mp3',
      expect.objectContaining({ stateValue: 3 }),
      expect.objectContaining({ onPlaybackStop: expect.any(Function) }),
    );
    expect(onRewardAudioComplete).not.toHaveBeenCalled();

    act(() => {
      rewardAudioComplete?.();
    });

    expect(onRewardAudioComplete).toHaveBeenCalledTimes(1);
  });

  test('calls usePathwaySVG with required callbacks and refs', () => {
    const data = buildHookData();
    (usePathwayData as jest.Mock).mockReturnValue(data);
    render(<PathwayStructure />);

    expect(usePathwaySVG).toHaveBeenCalledWith(
      expect.objectContaining({
        containerRef: data.containerRef,
        setModalOpen: data.setModalOpen,
        setModalText: data.setModalText,
        getCachedLesson: data.getCachedLesson,
      }),
    );
  });

  test('does not render inactive modal when modalOpen is false', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ modalOpen: false }),
    );
    render(<PathwayStructure />);
    expect(
      screen.queryByText(
        'This lesson is locked. Play the current active lesson.',
      ),
    ).not.toBeInTheDocument();
  });

  test('passes animate=true to modal when shouldAnimate is true', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        modalOpen: true,
        modalText: 'Complete these 5 lessons to earn rewards',
        shouldAnimate: true,
      }),
    );
    const { container } = render(<PathwayStructure />);
    expect(
      container.querySelector('.PathwayModal-content'),
    ).toBeInTheDocument();
  });

  test('renders mascot portal only when riveContainer exists', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ riveContainer: null }),
    );
    render(<PathwayStructure />);
    expect(screen.queryByTestId('chimple-mascot')).not.toBeInTheDocument();
  });

  test('renders reward rive portal only when rewardRiveContainer exists', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({ rewardRiveContainer: null }),
    );
    render(<PathwayStructure />);
    expect(screen.queryByTestId('reward-rive')).not.toBeInTheDocument();
  });

  test('renders both portals when both hosts exist', () => {
    render(<PathwayStructure />);
    expect(screen.getByTestId('chimple-mascot')).toBeInTheDocument();
    expect(screen.getByTestId('reward-rive')).toBeInTheDocument();
  });

  test.each([
    { hasTodayReward: false, isRewardFeatureOn: false, visible: false },
    { hasTodayReward: false, isRewardFeatureOn: true, visible: false },
    { hasTodayReward: true, isRewardFeatureOn: false, visible: false },
    { hasTodayReward: true, isRewardFeatureOn: true, visible: true },
  ])(
    'reward box visibility matrix hasTodayReward=$hasTodayReward feature=$isRewardFeatureOn',
    ({ hasTodayReward, isRewardFeatureOn, visible }) => {
      (usePathwayData as jest.Mock).mockReturnValue(
        buildHookData({ hasTodayReward, isRewardFeatureOn }),
      );
      render(<PathwayStructure />);
      if (visible) {
        expect(screen.getByTestId('reward-box')).toBeInTheDocument();
      } else {
        expect(screen.queryByTestId('reward-box')).not.toBeInTheDocument();
      }
    },
  );

  test.each([
    { rewardModalOpen: false, isRewardFeatureOn: false, visible: false },
    { rewardModalOpen: false, isRewardFeatureOn: true, visible: false },
    { rewardModalOpen: true, isRewardFeatureOn: false, visible: false },
    { rewardModalOpen: true, isRewardFeatureOn: true, visible: true },
  ])(
    'daily reward modal matrix rewardModalOpen=$rewardModalOpen feature=$isRewardFeatureOn',
    ({ rewardModalOpen, isRewardFeatureOn, visible }) => {
      (usePathwayData as jest.Mock).mockReturnValue(
        buildHookData({ rewardModalOpen, isRewardFeatureOn }),
      );
      render(<PathwayStructure />);
      if (visible) {
        expect(screen.getByTestId('daily-reward-modal')).toBeInTheDocument();
      } else {
        expect(
          screen.queryByTestId('daily-reward-modal'),
        ).not.toBeInTheDocument();
      }
    },
  );

  test('reward box click uses hook callback exactly once', () => {
    const openCb = jest.fn();
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        hasTodayReward: true,
        isRewardFeatureOn: true,
        handleRewardBoxOpen: openCb,
      }),
    );
    render(<PathwayStructure />);
    fireEvent.click(screen.getByTestId('reward-box'));
    expect(openCb).toHaveBeenCalledTimes(1);
  });

  test('daily reward modal close/play call hook callbacks once each', () => {
    const closeCb = jest.fn();
    const playCb = jest.fn();
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        rewardModalOpen: true,
        isRewardFeatureOn: true,
        handleRewardModalClose: closeCb,
        handleRewardModalPlay: playCb,
      }),
    );
    render(<PathwayStructure />);
    fireEvent.click(screen.getByText('close'));
    fireEvent.click(screen.getByText('play'));
    expect(closeCb).toHaveBeenCalledTimes(1);
    expect(playCb).toHaveBeenCalledTimes(1);
  });

  test('usePathwaySVG receives the reward-path loading setter', () => {
    const data = buildHookData();
    (usePathwayData as jest.Mock).mockReturnValue(data);
    render(<PathwayStructure />);
    expect(usePathwaySVG).toHaveBeenCalledWith(
      expect.objectContaining({
        setIsRewardPathLoaded: data.setIsRewardPathLoaded,
      }),
    );
  });

  test('renders modal text from hook as-is', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        modalOpen: true,
        modalText: 'Custom locked lesson message',
      }),
    );
    render(<PathwayStructure />);
    expect(
      screen.getByText('Custom locked lesson message'),
    ).toBeInTheDocument();
  });

  test('modal close icon remains available when modal is open', () => {
    (usePathwayData as jest.Mock).mockReturnValue(
      buildHookData({
        modalOpen: true,
        modalText: 'Locked',
      }),
    );
    render(<PathwayStructure />);
    expect(screen.getByAltText('close-icon')).toBeInTheDocument();
  });

  test('pathway root div renders exactly once', () => {
    const { container } = render(<PathwayStructure />);
    expect(container.querySelectorAll('.PathwayStructure-div')).toHaveLength(1);
  });

  test('opens sticker preview modal when usePathwaySVG triggers onStickerPreviewReady', () => {
    render(<PathwayStructure />);

    const args = (usePathwaySVG as jest.Mock).mock.calls[0][0];
    act(() => {
      args.onStickerPreviewReady({
        source: 'learning_pathway',
        stickerBookId: 'book-1',
        stickerBookTitle: 'Book 1',
        stickerBookSvgUrl: 'https://example.com/book.svg',
        collectedStickerIds: ['slot-1'],
        nextStickerId: 'slot-2',
        nextStickerName: 'Star',
        nextStickerImage: 'https://example.com/star.png',
      });
    });

    expect(
      screen.getByTestId('sticker-book-preview-modal'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('sticker-book-preview-next-id'),
    ).toHaveTextContent('slot-2');
  });

  test('closes sticker preview modal and logs close event', () => {
    render(<PathwayStructure />);

    const args = (usePathwaySVG as jest.Mock).mock.calls[0][0];
    act(() => {
      args.onStickerPreviewReady({
        source: 'learning_pathway',
        stickerBookId: 'book-2',
        stickerBookTitle: 'Book 2',
        stickerBookSvgUrl: 'https://example.com/book-2.svg',
        collectedStickerIds: [],
        nextStickerId: 'slot-9',
        nextStickerName: 'Moon',
      });
    });

    fireEvent.click(screen.getByTestId('sticker-book-preview-close'));
    expect(
      screen.queryByTestId('sticker-book-preview-modal'),
    ).not.toBeInTheDocument();
    expect(
      (Util.logEvent as jest.Mock).mock.calls.length,
    ).toBeGreaterThanOrEqual(2);
  });

  test('opens sticker completion modal when usePathwaySVG triggers onStickerCompletionReady', () => {
    render(<PathwayStructure />);

    const args = (usePathwaySVG as jest.Mock).mock.calls[0][0];
    act(() => {
      args.onStickerCompletionReady(buildCompletionData());
    });

    expect(
      screen.getByTestId('sticker-book-completion-popup'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('sticker-book-completion-title'),
    ).toHaveTextContent('Final Sticker Page');
    expect(Util.logEvent).toHaveBeenCalledWith(
      EVENTS.STICKER_BOOK_COMPLETION_POPUP_OPEN,
      expect.objectContaining({
        user_id: 'student-1',
        sticker_book_id: 'book-6',
        collected_count: 6,
        total_stickers: 6,
      }),
    );
  });

  test('close button closes sticker completion modal and logs close analytics', () => {
    render(<PathwayStructure />);

    const args = (usePathwaySVG as jest.Mock).mock.calls[0][0];
    act(() => {
      args.onStickerCompletionReady(buildCompletionData());
    });

    fireEvent.click(screen.getByTestId('sticker-book-completion-close'));
    expect(
      screen.queryByTestId('sticker-book-completion-popup'),
    ).not.toBeInTheDocument();
    expect(Util.logEvent).toHaveBeenCalledWith(
      EVENTS.STICKER_BOOK_COMPLETION_POPUP_CLOSE,
      expect.objectContaining({
        sticker_book_id: 'book-6',
        collected_count: 6,
      }),
    );
  });

  test('shows drag popup before deferred sticker completion popup for final sticker flow', async () => {
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'learning_pathway',
        awardedStickerId: 's6',
        stickerBookId: 'book-6',
      }),
    );
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({
        studentId: 'student-1',
        source: 'learning_pathway',
        payload: buildCompletionData(),
      }),
    );

    render(<PathwayStructure />);

    const args = (usePathwaySVG as jest.Mock).mock.calls[0][0];
    act(() => {
      args.onStickerPreviewReady(
        {
          source: 'learning_pathway',
          stickerBookId: 'book-6',
          stickerBookTitle: 'Final Sticker Page',
          stickerBookSvgUrl: 'https://example.com/final.svg',
          collectedStickerIds: ['s1', 's2', 's3', 's4', 's5'],
          nextStickerId: 's6',
          nextStickerName: 'Sticker 6',
        },
        'pathway_completion_auto',
      );
    });

    expect(
      screen.getByTestId('sticker-book-preview-modal'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('sticker-book-preview-close'));

    expect(
      await screen.findByTestId('sticker-book-completion-popup'),
    ).toBeInTheDocument();
  });

  test('opens sticker completion modal from completion-ready window event and clears session key', async () => {
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({ studentId: 'student-1', source: 'learning_pathway' }),
    );
    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(STICKER_BOOK_COMPLETION_READY_EVENT, {
          detail: buildCompletionData(),
        }),
      );
    });

    expect(
      await screen.findByTestId('sticker-book-completion-popup'),
    ).toBeInTheDocument();
    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).toBeNull();
  });

  test('ignores homework sticker completion events', async () => {
    sessionStorage.setItem(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      JSON.stringify({ studentId: 'student-1', source: 'learning_pathway' }),
    );
    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(STICKER_BOOK_COMPLETION_READY_EVENT, {
          detail: { ...buildCompletionData(), source: 'homework_pathway' },
        }),
      );
    });

    expect(
      screen.queryByTestId('sticker-book-completion-popup'),
    ).not.toBeInTheDocument();
    expect(
      sessionStorage.getItem(AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY),
    ).not.toBeNull();
  });

  test('ignores invalid sticker completion ready events', async () => {
    render(<PathwayStructure />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(STICKER_BOOK_COMPLETION_READY_EVENT, {
          detail: { ...buildCompletionData(), stickerBookId: '' },
        }),
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByTestId('sticker-book-completion-popup'),
      ).not.toBeInTheDocument();
    });
  });

  test('removes sticker completion ready listener on unmount', () => {
    const addSpy = jest.spyOn(window, 'addEventListener');
    const removeSpy = jest.spyOn(window, 'removeEventListener');

    const { unmount } = render(<PathwayStructure />);
    const handler = addSpy.mock.calls.find(
      (call) => String(call[0]) === STICKER_BOOK_COMPLETION_READY_EVENT,
    )?.[1] as EventListener;

    unmount();

    expect(removeSpy).toHaveBeenCalledWith(
      STICKER_BOOK_COMPLETION_READY_EVENT,
      handler,
    );
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
