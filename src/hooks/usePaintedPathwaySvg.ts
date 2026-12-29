import React from 'react';

export function usePaintedPathwaySvg(
  pathwayReady: boolean,
  readySvg: SVGSVGElement | null,
) {
  const [paintedSvg, setPaintedSvg] = React.useState<SVGSVGElement | null>(
    null,
  );
  React.useLayoutEffect(() => {
    if (!pathwayReady || !readySvg) {
      setPaintedSvg(null);
      return;
    }
    // Render the live pathway underneath the skeleton before removing it.
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        if (readySvg.isConnected) setPaintedSvg(readySvg);
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathwayReady, readySvg]);
  return paintedSvg;
}
