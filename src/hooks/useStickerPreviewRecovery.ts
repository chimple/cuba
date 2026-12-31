import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  PENDING_PATHWAY_STICKER_REWARD_KEY,
} from '../common/constants';
import type { StickerBookModalData } from '../components/learningPathway/StickerBookPreviewModal.types';
import { parsePathwayStickerSession } from '../utility/pathwayStickerSession';
import { Util } from '../utility/util';

export type StickerPopupLoadReporter = (
  stage: string,
  details?: Record<string, string | number | boolean>,
) => void;

type Intent = {
  studentId: string;
  awardedStickerId: string;
  stickerBookId?: string;
  createdAt?: string;
};
type Attempt = {
  key: string;
  started: number;
  retried: boolean;
  finished: boolean;
  openRequested: boolean;
  stickerId: string;
  bookId?: string;
};

function currentIntent() {
  const raw = sessionStorage.getItem(AUTO_OPEN_STICKER_PREVIEW_KEY);
  const intent = parsePathwayStickerSession<Intent>(raw, 'learning_pathway');
  if (
    !raw ||
    !intent?.awardedStickerId ||
    intent.studentId !== Util.getCurrentStudent()?.id
  )
    return null;
  const reward = parsePathwayStickerSession<Intent>(
    sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
    'learning_pathway',
  );
  return {
    key: raw,
    stickerId: intent.awardedStickerId,
    bookId:
      intent.stickerBookId ??
      (reward?.studentId === intent.studentId &&
      reward.awardedStickerId === intent.awardedStickerId &&
      reward.createdAt === intent.createdAt
        ? reward.stickerBookId
        : undefined),
  };
}

export function useStickerPreviewRecovery({
  isOpen,
  onRetry,
  onExpire,
  onCancel,
}: {
  isOpen: boolean;
  onRetry: () => void;
  onExpire: () => void;
  onCancel?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const session = useRef<Attempt | null>(null);
  const mounted = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const callbacks = useRef({ onRetry, onExpire, onCancel });
  callbacks.current = { onRetry, onExpire, onCancel };

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  const isCurrent = useCallback(
    () => mounted.current && session.current?.key === currentIntent()?.key,
    [],
  );
  const expire = useCallback(() => {
    const value = session.current;
    if (!value || value.finished || !mounted.current) return;
    value.finished = true;
    clearTimers();
    if (!isCurrent()) {
      callbacks.current.onCancel?.();
      return;
    }

    callbacks.current.onExpire();
  }, [clearTimers, isCurrent]);
  const retry = useCallback(() => {
    const value = session.current;
    if (!value || value.finished || value.retried || !isCurrent()) return;
    if (performance.now() - value.started >= 8000) {
      expire();
      return;
    }
    value.retried = true;

    generation.current += 1;
    setAttempt(generation.current);
    callbacks.current.onRetry();
  }, [expire, isCurrent]);
  const start = useCallback(() => {
    if (!mounted.current) return false;
    const intent = currentIntent();
    if (!intent) return false;
    if (session.current?.key === intent.key) {
      if (performance.now() - session.current.started >= 8000) expire();
      return !session.current.finished;
    }
    clearTimers();
    session.current = {
      ...intent,
      started: performance.now(),
      retried: false,
      finished: false,
      openRequested: false,
    };

    timers.current = [
      setTimeout(() => retry(), 4000),
      setTimeout(expire, 8000),
    ];
    return true;
  }, [clearTimers, expire, retry]);
  const allowOpen = useCallback(
    (data: StickerBookModalData) => {
      if (!start()) return false;
      const value = session.current!;
      if (
        data.source !== 'learning_pathway' ||
        data.nextStickerId !== value.stickerId ||
        (value.bookId && data.stickerBookId !== value.bookId)
      ) {
        return false;
      }
      if (value.openRequested) return false;
      value.openRequested = true;

      return true;
    },
    [start],
  );
  const visible = useCallback(() => {
    if (attempt !== generation.current) return;
    if (!isCurrent() || !session.current || session.current.finished) return;
    if (performance.now() - session.current.started >= 8000) {
      expire();
      return;
    }
    session.current.finished = true;
    clearTimers();
  }, [attempt, clearTimers, expire, isCurrent]);
  const pause = useCallback(() => {
    // Waiting for a daily-reward animation is outside the popup's load budget.
    // An already requested popup must never get a fresh eight seconds.
    if (session.current?.openRequested) return;
    clearTimers();

    session.current = null;
  }, [clearTimers]);
  const onLoadStatus = useCallback<StickerPopupLoadReporter>(
    (stage) => {
      if (!isCurrent()) return;

      if (stage === 'svg_load_failed' || stage === 'svg_parse_failed') retry();
    },
    [isCurrent, retry],
  );
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current && !isOpen) {
      if (session.current) session.current.finished = true;
      clearTimers();
    }
    wasOpen.current = isOpen;
  }, [clearTimers, isOpen]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;

      clearTimers();
    };
  }, [clearTimers]);
  return { attempt, start, pause, allowOpen, visible, onLoadStatus };
}
