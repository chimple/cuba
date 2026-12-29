import { act, renderHook } from '@testing-library/react';
import { useStickerPreviewRecovery } from './useStickerPreviewRecovery';
import { AUTO_OPEN_STICKER_PREVIEW_KEY } from '../common/constants';
import { Util } from '../utility/util';
import type { StickerBookModalData } from '../components/learningPathway/StickerBookPreviewModal.types';

jest.mock('../utility/util', () => ({
  Util: { getCurrentStudent: jest.fn() },
}));

const data: StickerBookModalData = {
  source: 'learning_pathway',
  stickerBookId: 'book',
  stickerBookTitle: 'Book',
  stickerBookSvgUrl: '/book.svg',
  collectedStickerIds: [],
  nextStickerId: 'sticker',
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest
    .mocked(Util.getCurrentStudent)
    .mockReturnValue({ id: 'student' } as never);
  sessionStorage.setItem(
    AUTO_OPEN_STICKER_PREVIEW_KEY,
    JSON.stringify({
      source: 'learning_pathway',
      studentId: 'student',
      awardedStickerId: 'sticker',
      stickerBookId: 'book',
      createdAt: 'reward-instance',
    }),
  );
});

afterEach(() => {
  sessionStorage.clear();
  jest.useRealTimers();
});

it('retries once at four seconds and expires at the original eight seconds', () => {
  const onRetry = jest.fn();
  const onExpire = jest.fn();
  const { result } = renderHook(() =>
    useStickerPreviewRecovery({ isOpen: true, onRetry, onExpire }),
  );
  act(() => {
    result.current.start();
    result.current.allowOpen(data);
  });
  const previousVisible = result.current.visible;
  act(() => jest.advanceTimersByTime(4000));
  expect(onRetry).toHaveBeenCalledTimes(1);
  act(() => {
    result.current.start();
    previousVisible();
  });
  act(() => jest.advanceTimersByTime(4000));
  expect(onExpire).toHaveBeenCalledTimes(1);
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(result.current.allowOpen(data)).toBe(false);
});

it('retries an early SVG failure without restarting the deadline', () => {
  const onRetry = jest.fn();
  const onExpire = jest.fn();
  const { result } = renderHook(() =>
    useStickerPreviewRecovery({ isOpen: true, onRetry, onExpire }),
  );
  act(() => {
    result.current.start();
    result.current.allowOpen(data);
  });
  act(() => jest.advanceTimersByTime(1000));
  act(() => result.current.onLoadStatus('svg_load_failed'));
  expect(onRetry).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(7000));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(onExpire).toHaveBeenCalledTimes(1);
});

it('stops recovery when the sticker is revealed', () => {
  const onRetry = jest.fn();
  const onExpire = jest.fn();
  const { result } = renderHook(() =>
    useStickerPreviewRecovery({ isOpen: true, onRetry, onExpire }),
  );
  act(() => {
    result.current.start();
    result.current.allowOpen(data);
  });
  act(() => result.current.visible());
  act(() => jest.advanceTimersByTime(9000));
  expect(onRetry).not.toHaveBeenCalled();
  expect(onExpire).not.toHaveBeenCalled();
});

it('does not reopen a dismissed popup or retry for another student', () => {
  let isOpen = true;
  const onRetry = jest.fn();
  const onExpire = jest.fn();
  const { result, rerender } = renderHook(() =>
    useStickerPreviewRecovery({ isOpen, onRetry, onExpire }),
  );
  act(() => {
    result.current.start();
    result.current.allowOpen(data);
  });
  isOpen = false;
  rerender();
  expect(result.current.allowOpen(data)).toBe(false);
  jest
    .mocked(Util.getCurrentStudent)
    .mockReturnValue({ id: 'other-student' } as never);
  act(() => jest.advanceTimersByTime(9000));
  expect(onRetry).not.toHaveBeenCalled();
  expect(onExpire).not.toHaveBeenCalled();
});
