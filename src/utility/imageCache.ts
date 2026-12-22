import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import MD5 from 'crypto-js/md5';
import logger from './logger';

const IMAGE_CACHE_DIRECTORY = 'image_cache';
const PERSISTENT_ICON_CACHE_DIRECTORY = 'assets/courses/icon_cache';
const MAX_PERSISTENT_ICON_MEMORY_ENTRIES = 256;
const inflightDownloads = new Map<string, Promise<string>>();
const persistentIconSources = new Map<string, string>();

const rememberPersistentIcon = (url: string, src: string): void => {
  persistentIconSources.delete(url);
  persistentIconSources.set(url, src);
  if (persistentIconSources.size > MAX_PERSISTENT_ICON_MEMORY_ENTRIES) {
    const oldestUrl = persistentIconSources.keys().next().value;
    if (oldestUrl) persistentIconSources.delete(oldestUrl);
  }
};

const getRemoteImageCacheDirectory = (
  url: string,
): {
  directory: Directory;
  path: string;
} => {
  let pathname = url;
  let hostname = '';
  try {
    const parsedUrl = new URL(url);
    pathname = decodeURIComponent(parsedUrl.pathname);
    hostname = parsedUrl.hostname;
  } catch {
    // Keep the raw URL for malformed or relative input.
  }

  const isOfflineIcon =
    /(?:^|\/)[^/]*(?:lesson|chapter|course)[^/]*(?:icon|image|cover|thumbnail)[^/]*(?:\/|$)/i.test(
      pathname,
    ) ||
    /(?:^|\/)[^/]*(?:icon|image|cover|thumbnail)[^/]*(?:lesson|chapter|course)[^/]*(?:\/|$)/i.test(
      pathname,
    ) ||
    /(?:^|\/)[^/]*icons?(?:\/|$)/i.test(pathname) ||
    /(?:^|\/)[^/]*(?:lesson|chapter|course|haryana|curriculum)[^/]*(?:\/|$)/i.test(
      pathname,
    ) ||
    (hostname.endsWith('.r2.dev') &&
      pathname.split('/').filter(Boolean).length === 1) ||
    /(?:^|\/)curriculum[_ -]?icons?(?:\/|$)/i.test(pathname);

  return isOfflineIcon
    ? { directory: Directory.Data, path: PERSISTENT_ICON_CACHE_DIRECTORY }
    : { directory: Directory.Cache, path: IMAGE_CACHE_DIRECTORY };
};

export const isLocalImageUrl = (url: string): boolean => {
  return (
    url.startsWith('file:') ||
    url.startsWith('capacitor:') ||
    url.startsWith('/assets/') ||
    url.includes('/_capacitor_file_/')
  );
};

const isRemoteImageUrl = (url: string): boolean =>
  /^https?:\/\//i.test(url) && !isLocalImageUrl(url);

const getCacheFileName = (url: string): string => `${MD5(url).toString()}.img`;

const ensureCacheDirectory = async (
  directory: Directory,
  path: string,
): Promise<void> => {
  try {
    await Filesystem.mkdir({
      path,
      directory,
      recursive: true,
    });
  } catch {
    // The directory may already exist.
  }
};

const resolveCachedRemoteImage = async (
  url: string,
  cache: ReturnType<typeof getRemoteImageCacheDirectory>,
): Promise<string> => {
  const filePath = `${cache.path}/${getCacheFileName(url)}`;
  const legacyCachePath = `${IMAGE_CACHE_DIRECTORY}/${getCacheFileName(url)}`;

  try {
    const stat = await Filesystem.stat({
      path: filePath,
      directory: cache.directory,
    });

    const src = Capacitor.convertFileSrc(stat.uri);
    if (cache.directory === Directory.Data) rememberPersistentIcon(url, src);
    return src;
  } catch {
    if (cache.directory === Directory.Data) {
      try {
        const legacyStat = await Filesystem.stat({
          path: legacyCachePath,
          directory: Directory.Cache,
        });

        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          try {
            await ensureCacheDirectory(cache.directory, cache.path);
            await Filesystem.copy({
              from: legacyCachePath,
              to: filePath,
              directory: Directory.Cache,
              toDirectory: Directory.Data,
            });
          } catch (error) {
            logger.warn('[imageCache] failed to persist existing icon', {
              filePath,
              error,
            });
          }
        }

        return Capacitor.convertFileSrc(legacyStat.uri);
      } catch {
        // Continue to download when neither the persistent nor old cache exists.
      }
    }

    await ensureCacheDirectory(cache.directory, cache.path);

    await Filesystem.downloadFile({
      url,
      path: filePath,
      directory: cache.directory,
    });

    const stat = await Filesystem.stat({
      path: filePath,
      directory: cache.directory,
    });

    const src = Capacitor.convertFileSrc(stat.uri);
    if (cache.directory === Directory.Data) rememberPersistentIcon(url, src);
    return src;
  }
};

export const getCachedImageSrc = async (url: string): Promise<string> => {
  if (
    !url ||
    !Capacitor.isNativePlatform() ||
    isLocalImageUrl(url) ||
    !isRemoteImageUrl(url)
  ) {
    return url;
  }

  const inflight = inflightDownloads.get(url);
  if (inflight) {
    return inflight;
  }

  const cache = getRemoteImageCacheDirectory(url);
  if (cache.directory === Directory.Data) {
    const rememberedSrc = persistentIconSources.get(url);
    if (rememberedSrc) {
      rememberPersistentIcon(url, rememberedSrc);
      return rememberedSrc;
    }
  }

  const trackedRequest = (async () => {
    try {
      return await resolveCachedRemoteImage(url, cache);
    } catch (error) {
      logger.warn('[imageCache] Falling back to remote image URL', error);
      return url;
    } finally {
      inflightDownloads.delete(url);
    }
  })();

  inflightDownloads.set(url, trackedRequest);
  return trackedRequest;
};
const localSvgCacheKey = (url: string) =>
  `cached_local_svg:${encodeURIComponent(url)}`;

export const cacheLocalSvgAsset = async (url: string): Promise<void> => {
  if (typeof localStorage === 'undefined') return;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Unable to cache SVG asset: ${response.status}`);
    }
    const svg = await response.text();
    localStorage.setItem(
      localSvgCacheKey(url),
      `data:image/svg+xml,${encodeURIComponent(svg)}`,
    );
  } catch (error) {
    logger.warn('[imageCache] Failed to cache local SVG asset', {
      url,
      error,
    });
  }
};

export const getCachedLocalSvgSrc = (url: string): string => {
  if (typeof localStorage === 'undefined') return url;

  try {
    return localStorage.getItem(localSvgCacheKey(url)) ?? url;
  } catch {
    return url;
  }
};
