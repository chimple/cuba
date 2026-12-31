import { RefObject, useLayoutEffect, useRef, useState } from 'react';

export function usePathwayReturnLoading(
  contentRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  isHomework: boolean,
  previousSceneKey: string | null,
  visitKey?: unknown,
  expectedSceneKey?: string | null,
) {
  const baselineRef = useRef<{
    captured: boolean;
    key: string | null;
    visit: unknown;
  }>({
    captured: false,
    key: null,
    visit: undefined,
  });
  if (!enabled)
    baselineRef.current = { captured: false, key: null, visit: undefined };
  else if (baselineRef.current.visit !== visitKey)
    baselineRef.current = {
      captured: true,
      key: previousSceneKey,
      visit: visitKey,
    };
  else if (!baselineRef.current.captured) {
    baselineRef.current = {
      captured: true,
      key: previousSceneKey,
      visit: visitKey,
    };
  }
  const baselineKey = baselineRef.current.key;
  const [finished, setFinished] = useState<{ visit: unknown; done: boolean }>({
    visit: undefined,
    done: false,
  });
  const waiting = enabled && !(finished.visit === visitKey && finished.done);

  useLayoutEffect(() => {
    if (!enabled) setFinished({ visit: undefined, done: false });
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled) return;
    if (!waiting || !contentRef.current) return;
    const content = contentRef.current;

    let frameId = 0;
    const readySelector = `[data-pathway-kind="${isHomework ? 'homework' : 'learning'}"][data-pathway-usable="true"]`;
    const isReady = () => {
      if (isHomework && content.querySelector('.homework-completed-banner'))
        return true;
      const live = content.querySelector(readySelector);
      if (!live) return false;
      const sceneKey = live
        .querySelector('svg[data-pathway-ready="true"]')
        ?.getAttribute('data-pathway-scene-key');
      if (!isHomework && expectedSceneKey !== undefined) {
        return Boolean(expectedSceneKey) && sceneKey === expectedSceneKey;
      }
      return (
        !baselineKey ||
        (Boolean(sceneKey) && sceneKey !== baselineKey) ||
        live.getAttribute('data-pathway-refresh-complete') === 'true'
      );
    };
    const checkReady = () => {
      if (frameId || !isReady()) return;
      // Let the live scene commit and paint before revealing it.
      frameId = window.requestAnimationFrame(() => {
        frameId = window.requestAnimationFrame(() => {
          frameId = 0;
          if (isReady()) {
            setFinished({ visit: visitKey, done: true });
          }
        });
      });
    };
    const observer = new MutationObserver(checkReady);
    observer.observe(content, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-pathway-usable',
        'data-pathway-scene-key',
        'data-pathway-refresh-complete',
      ],
    });
    checkReady();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frameId);
    };
  }, [
    contentRef,
    enabled,
    isHomework,
    baselineKey,
    expectedSceneKey,
    waiting,
    visitKey,
  ]);

  return waiting;
}
