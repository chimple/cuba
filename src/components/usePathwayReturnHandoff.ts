import { useRef } from 'react';

// A pathway can draw its old node before the refreshed lesson data arrives.
// Keep the visual return scene until the active node changes. If completion
// did not advance the path, release it once loading settles.
export function usePathwayReturnHandoff({
  hasSvg,
  isDataLoading,
  isSvgLoading = false,
  readySceneKey,
  returnScene,
  showUnlockPending,
}: {
  hasSvg: boolean;
  isDataLoading: boolean;
  isSvgLoading?: boolean;
  readySceneKey: string | null;
  returnScene?: SVGSVGElement;
  showUnlockPending: boolean;
}) {
  const initialSceneKeyRef = useRef<string | null>(null);

  if (!showUnlockPending) {
    initialSceneKeyRef.current = null;
  } else if (initialSceneKeyRef.current === null) {
    initialSceneKeyRef.current =
      returnScene?.getAttribute('data-pathway-scene-key') ?? null;
  }

  const initialSceneKey = initialSceneKeyRef.current;
  const hasReturnScene = Boolean(returnScene);
  const hasAdvanced = Boolean(
    initialSceneKey && readySceneKey && readySceneKey !== initialSceneKey,
  );

  return (
    !showUnlockPending ||
    !hasReturnScene ||
    hasAdvanced ||
    (!isDataLoading && !isSvgLoading && hasSvg)
  );
}
