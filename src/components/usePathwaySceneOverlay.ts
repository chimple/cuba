import { RefObject, useLayoutEffect, useState } from 'react';

// The live scene is already fully visible and interactive during this fade.
// Fade only the cached copy so there is never a transparent gap between them.
export function usePathwaySceneOverlay(
  ready: boolean,
  hasScene: boolean,
  overlayRef: RefObject<HTMLDivElement | null>,
  skipFade = false,
) {
  const [retained, setRetained] = useState(hasScene);
  const visible = hasScene && (!ready || retained);

  useLayoutEffect(() => {
    if (!ready) {
      setRetained(hasScene);
      return;
    }
    if (!visible) return;
    const overlay = overlayRef.current;
    if (
      skipFade ||
      !overlay?.animate ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      setRetained(false);
      return;
    }
    let cancelled = false;
    const animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 120,
      easing: 'ease-out',
      fill: 'forwards',
    });
    animation.finished
      .then(() => {
        if (!cancelled) setRetained(false);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      animation.cancel();
    };
  }, [ready, hasScene, visible, overlayRef, skipFade]);

  return visible;
}
