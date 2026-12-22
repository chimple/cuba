import { useEffect, useRef, useState, type RefObject } from 'react';

const LIDO_HOME_TAG = 'lido-home';

interface UseLidoPlayerLoadingParams {
  basePath?: string;
  handlePlayerLoadError: (detail?: unknown) => Promise<void>;
  isReady: boolean;
  onFirstActivityPresented: (totalActivities: number) => void;
  playerRef: RefObject<HTMLElement | null>;
  showDialogBox: boolean;
  showEnrollmentPrompt: boolean;
  xmlPath?: string;
  zipUrl?: string;
}

export const useLidoPlayerLoading = ({
  basePath,
  handlePlayerLoadError,
  isReady,
  onFirstActivityPresented,
  playerRef,
  showDialogBox,
  showEnrollmentPrompt,
  xmlPath,
  zipUrl,
}: UseLidoPlayerLoadingParams) => {
  const handlePlayerLoadErrorRef = useRef(handlePlayerLoadError);
  handlePlayerLoadErrorRef.current = handlePlayerLoadError;
  const onFirstActivityPresentedRef = useRef(onFirstActivityPresented);
  onFirstActivityPresentedRef.current = onFirstActivityPresented;
  const [isPlayerLoaded, setIsPlayerLoaded] = useState(false);

  useEffect(() => {
    if (!isReady || showDialogBox || showEnrollmentPrompt) {
      setIsPlayerLoaded(false);
      return;
    }
    const player = playerRef.current as
      | (HTMLElement & {
          componentOnReady?: () => Promise<HTMLElement>;
        })
      | null;
    if (!player) return;
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let elementObserver: MutationObserver | undefined;
    const waitForElement = (selector: string) =>
      new Promise<HTMLElement>((resolve, reject) => {
        const existing = player.querySelector<HTMLElement>(selector);
        if (existing) {
          resolve(existing);
          return;
        }
        elementObserver = new MutationObserver(() => {
          const element = player.querySelector<HTMLElement>(selector);
          if (!element) return;
          elementObserver?.disconnect();
          elementObserver = undefined;
          if (timeoutId) clearTimeout(timeoutId);
          resolve(element);
        });
        elementObserver.observe(player, { childList: true, subtree: true });
        timeoutId = setTimeout(() => {
          elementObserver?.disconnect();
          elementObserver = undefined;
          reject(new Error(`${selector} did not render`));
        }, 15000);
      });
    const waitForPlayer = async () => {
      try {
        if (player.componentOnReady) {
          await Promise.race([
            player.componentOnReady(),
            new Promise<never>((_, reject) => {
              timeoutId = setTimeout(
                () => reject(new Error('Lido player did not initialize')),
                15000,
              );
            }),
          ]);
          if (timeoutId) clearTimeout(timeoutId);
        }
        if (cancelled) return;
        await Promise.race([
          customElements.whenDefined(LIDO_HOME_TAG),
          new Promise<never>((_, reject) => {
            timeoutId = setTimeout(
              () => reject(new Error('Lido home did not register')),
              15000,
            );
          }),
        ]);
        if (timeoutId) clearTimeout(timeoutId);
        if (cancelled) return;
        const game = (await waitForElement(LIDO_HOME_TAG)) as HTMLElement & {
          componentOnReady?: () => Promise<HTMLElement>;
          totalIndex?: number | string;
        };
        if (game.componentOnReady) {
          await Promise.race([
            game.componentOnReady(),
            new Promise<never>((_, reject) => {
              timeoutId = setTimeout(
                () => reject(new Error('Lido lesson did not finish loading')),
                15000,
              );
            }),
          ]);
          if (timeoutId) clearTimeout(timeoutId);
        }
        if (cancelled) return;
        const totalActivities = Number(
          game.totalIndex ?? game.getAttribute('totalIndex'),
        );
        if (
          !player.querySelector('lido-container') ||
          !Number.isInteger(totalActivities) ||
          totalActivities <= 0
        ) {
          throw new Error('Lido lesson has no activities');
        }
        onFirstActivityPresentedRef.current(totalActivities);
      } catch {
        if (cancelled) return;
        void handlePlayerLoadErrorRef.current();
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (!cancelled) setIsPlayerLoaded(true);
      }
    };
    void waitForPlayer();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      elementObserver?.disconnect();
      elementObserver = undefined;
    };
  }, [
    isReady,
    showDialogBox,
    showEnrollmentPrompt,
    xmlPath,
    basePath,
    zipUrl,
    playerRef,
  ]);

  return isPlayerLoaded;
};
