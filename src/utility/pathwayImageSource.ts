import { getCachedImageSrc } from './imageCache';

// A slow native download must not prevent the pathway SVG from being drawn.
// The original URL can load in the SVG while the shared cache finishes saving.
export async function getPathwayImageSrc(url: string): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      getCachedImageSrc(url).catch(() => url),
      new Promise<string>((resolve) => {
        timer = setTimeout(() => resolve(url), 250);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
