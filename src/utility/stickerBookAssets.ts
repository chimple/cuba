import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import logger from './logger';
import { PendingRead } from './pendingRead';
import { runBackgroundWorkerTask } from '../workers/backgroundWorkerClient';

const STICKER_BOOK_CACHE_DIR = 'stickerBookAssetCache';
const STICKER_BOOK_CACHE_PREFIX = 'sb_';
const pendingSvgReads = new PendingRead<string>();
const pendingSvgDownloads = new PendingRead<string>();
const CAPACITOR_FILE_URI_PREFIXES = [
  'http://localhost/_capacitor_file_',
  'https://localhost/_capacitor_file_',
];
const LOCAL_URI_PREFIXES = [
  'file://',
  'content://',
  'capacitor://',
  ...CAPACITOR_FILE_URI_PREFIXES,
];

function toDisplayableLocalStickerBookUri(uri: string): string {
  if (!uri) return uri;
  if (CAPACITOR_FILE_URI_PREFIXES.some((prefix) => uri.startsWith(prefix)))
    return uri;
  return Capacitor.convertFileSrc ? Capacitor.convertFileSrc(uri) : uri;
}

export function resolveStickerBookSvgUrl(url: string): string {
  if (!url) return '/assets/icons/StickerBookBoard.svg';
  if (LOCAL_URI_PREFIXES.some((prefix) => url.startsWith(prefix))) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return url;
  return `/${url}`;
}

function hashStickerBookCacheKey(value: string): string {
  // Keep cache file names short so Android filesystem limits do not break writes.
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function getStickerBookSvgCachePath(url: string): string {
  const normalizedUrl = resolveStickerBookSvgUrl(url);
  const safeName = `${STICKER_BOOK_CACHE_PREFIX}${hashStickerBookCacheKey(
    normalizedUrl,
  )}`;
  return `${STICKER_BOOK_CACHE_DIR}/${safeName}.svg`;
}

async function ensureStickerBookCacheDirectory(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.mkdir({
      path: STICKER_BOOK_CACHE_DIR,
      directory: Directory.External,
      recursive: true,
    });
  } catch {
    // The directory may already exist; ignore cache bootstrap failures.
  }
}

function isLocalStickerBookUri(url: string): boolean {
  return LOCAL_URI_PREFIXES.some((prefix) => url.startsWith(prefix));
}

async function readStickerBookAsset(
  url: string,
  mode: 'uri' | 'text',
): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;

  try {
    const path = getStickerBookSvgCachePath(url);

    if (mode === 'text') {
      const file = await Filesystem.readFile({
        path,
        directory: Directory.External,
        encoding: Encoding.UTF8,
      });
      return typeof file.data === 'string' ? file.data : null;
    }

    const file = await Filesystem.stat({
      path,
      directory: Directory.External,
    });
    const uri =
      file.uri ||
      (
        await Filesystem.getUri({
          path,
          directory: Directory.External,
        })
      ).uri;
    return uri ? toDisplayableLocalStickerBookUri(uri) : null;
  } catch {
    return null;
  }
}

async function cacheStickerBookSvg(
  url: string,
  svgText: string,
): Promise<void> {
  if (!Capacitor.isNativePlatform() || !svgText) return;

  try {
    await ensureStickerBookCacheDirectory();
    await Filesystem.writeFile({
      path: getStickerBookSvgCachePath(url),
      data: svgText,
      directory: Directory.External,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch (error) {
    logger.warn(
      '[StickerBook] Failed to cache sticker book svg locally',
      error,
    );
  }
}

async function downloadStickerBookSvgText(url: string): Promise<string> {
  try {
    const result = await runBackgroundWorkerTask('DOWNLOAD_STICKER_BOOK_SVG', {
      url,
    });
    if (result?.svgText) {
      return result.svgText;
    }
  } catch (error) {
    logger.warn(
      '[StickerBook] Worker download failed, falling back to main thread fetch',
      error,
    );
  }

  const response = await fetch(url);
  if (response.ok === false) {
    throw new Error(`Failed to download sticker book svg: ${response.status}`);
  }
  return await response.text();
}

export async function ensureLocalStickerBookSvgUri(
  url: string,
): Promise<string> {
  const resolvedUrl = resolveStickerBookSvgUrl(url);
  if (!Capacitor.isNativePlatform()) return resolvedUrl;
  if (isLocalStickerBookUri(resolvedUrl)) return resolvedUrl;

  const cachedUri = await readStickerBookAsset(url, 'uri');
  if (cachedUri) return cachedUri;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    logger.warn(
      '[StickerBook] Sticker book svg is not cached locally and device is offline',
      { url: resolvedUrl },
    );
    return resolvedUrl;
  }

  return pendingSvgDownloads.run(resolvedUrl, async () => {
    const svgText = await downloadStickerBookSvgText(resolvedUrl);
    await cacheStickerBookSvg(url, svgText);

    const localUri = await readStickerBookAsset(url, 'uri');
    return localUri ?? resolvedUrl;
  });
}

export async function getStickerBookSvgUriAndCacheInBackground(
  url: string,
): Promise<string> {
  const resolvedUrl = resolveStickerBookSvgUrl(url);
  if (!Capacitor.isNativePlatform()) return resolvedUrl;
  if (isLocalStickerBookUri(resolvedUrl)) return resolvedUrl;

  const cachedUri = await readStickerBookAsset(url, 'uri');
  if (cachedUri) return cachedUri;

  void ensureLocalStickerBookSvgUri(url).catch((error: unknown) =>
    logger.warn('[StickerBook] Failed to cache sticker book svg', {
      url: resolvedUrl,
      error,
    }),
  );
  return resolvedUrl;
}

// Popup attempts own their request so cancelling one never aborts a shared read.
// Native file reads cannot be aborted, but the caller can stop waiting for them.
export async function fetchStickerBookPopupSvgText(
  url: string,
  signal: AbortSignal,
): Promise<string> {
  const resolvedUrl = resolveStickerBookSvgUrl(url);
  const read = async () => {
    if (!isLocalStickerBookUri(resolvedUrl)) {
      const cached = await readStickerBookAsset(resolvedUrl, 'text');
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (cached) return cached;
    }
    const fetchUrl = isLocalStickerBookUri(resolvedUrl)
      ? toDisplayableLocalStickerBookUri(resolvedUrl)
      : resolvedUrl;
    const response = await fetch(fetchUrl, { signal });
    if (!response.ok)
      throw new Error(`Failed to fetch sticker book svg: ${response.status}`);
    return response.text();
  };
  let onAbort: () => void = () => {};
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    if (signal.aborted) return await aborted;
    return await Promise.race([read(), aborted]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

export function fetchStickerBookSvgText(url: string): Promise<string> {
  const resolvedUrl = resolveStickerBookSvgUrl(url);
  // Raw artwork is independent of student progress. Share only pending reads;
  // later requests, including retries after a failure, always read fresh.
  return pendingSvgReads.run(resolvedUrl, () =>
    readStickerBookSvgText(resolvedUrl),
  );
}

async function readStickerBookSvgText(resolvedUrl: string): Promise<string> {
  let fetchUrl = resolvedUrl;

  if (Capacitor.isNativePlatform() && !isLocalStickerBookUri(resolvedUrl)) {
    fetchUrl = await ensureLocalStickerBookSvgUri(resolvedUrl);
  }
  // An already local URI points at the cached SVG itself. Do not hash it
  // again or look for another cache entry under a different filename.

  fetchUrl = isLocalStickerBookUri(fetchUrl)
    ? toDisplayableLocalStickerBookUri(fetchUrl)
    : fetchUrl;
  const response = await fetch(fetchUrl);
  if (response.ok === false) {
    throw new Error(`Failed to fetch sticker book svg: ${response.status}`);
  }

  return await response.text();
}
