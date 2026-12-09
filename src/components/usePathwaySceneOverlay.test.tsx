import React, { useRef } from 'react';
import { act, render, screen } from '@testing-library/react';
import { usePathwaySceneOverlay } from './usePathwaySceneOverlay';

function Scene({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const overlay = usePathwaySceneOverlay(ready, true, ref);
  return (
    <>
      <div data-testid="live" style={{ opacity: ready ? 1 : 0 }} />
      {overlay && <div ref={ref} data-testid="cached" />}
    </>
  );
}

test('keeps the ready scene opaque while fading the cached copy', async () => {
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const cancel = jest.fn();
  const animate = jest.fn(() => ({ finished, cancel }));
  const original = HTMLElement.prototype.animate;
  HTMLElement.prototype.animate =
    animate as unknown as typeof HTMLElement.prototype.animate;
  try {
    const view = render(<Scene ready={false} />);
    view.rerender(<Scene ready />);
    expect(screen.getByTestId('live')).toHaveStyle({ opacity: '1' });
    expect(screen.getByTestId('cached')).toBeInTheDocument();
    expect(animate).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
      await finished;
    });
    expect(screen.queryByTestId('cached')).not.toBeInTheDocument();
    expect(screen.getByTestId('live')).toHaveStyle({ opacity: '1' });
  } finally {
    HTMLElement.prototype.animate = original;
  }
});
