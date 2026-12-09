import { renderHook } from '@testing-library/react';
import { usePathwayReturnHandoff } from './usePathwayReturnHandoff';

test('releases a ready scene immediately when data loading ends', () => {
  const scene = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  scene.setAttribute('data-pathway-scene-key', 'same-lesson');
  const { result, rerender } = renderHook(
    ({ loading }) =>
      usePathwayReturnHandoff({
        hasSvg: true,
        isDataLoading: loading,
        readySceneKey: 'same-lesson',
        returnScene: scene,
        showUnlockPending: true,
      }),
    { initialProps: { loading: true } },
  );
  expect(result.current).toBe(false);
  rerender({ loading: false });
  expect(result.current).toBe(true);
});
