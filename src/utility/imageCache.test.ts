import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import MD5 from 'crypto-js/md5';
import { getCachedImageSrc } from './imageCache';

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: jest.fn(),
    convertFileSrc: jest.fn((uri: string) => `converted:${uri}`),
  },
}));

jest.mock('@capacitor/filesystem', () => ({
  Directory: {
    Cache: 'CACHE',
  },
  Filesystem: {
    stat: jest.fn(),
    mkdir: jest.fn(),
    downloadFile: jest.fn(),
  },
}));

describe('imageCache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Capacitor.convertFileSrc as jest.Mock).mockImplementation(
      (uri: string) => `converted:${uri}`,
    );
  });

  it('returns the original URL for local or web-only paths', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);

    await expect(getCachedImageSrc('/assets/local.png')).resolves.toBe(
      '/assets/local.png',
    );
    expect(Filesystem.stat).not.toHaveBeenCalled();
  });

  it('returns a cached file URI when the image already exists', async () => {
    const remoteUrl = 'https://cdn.example.com/photos/cached.png';
    (Filesystem.stat as jest.Mock).mockResolvedValueOnce({
      uri: 'file:///cache/image_cache/existing.img',
    });

    await expect(getCachedImageSrc(remoteUrl)).resolves.toBe(
      'converted:file:///cache/image_cache/existing.img',
    );

    expect(Filesystem.downloadFile).not.toHaveBeenCalled();
    expect(Capacitor.convertFileSrc).toHaveBeenCalledWith(
      'file:///cache/image_cache/existing.img',
    );
  });

  it('downloads and stores a missing image in the cache directory', async () => {
    const remoteUrl = 'https://cdn.example.com/photos/missing.png';
    const cacheFileName = `${MD5(remoteUrl).toString()}.img`;
    (Filesystem.stat as jest.Mock)
      .mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValueOnce({
        uri: `file:///cache/image_cache/${cacheFileName}`,
      });
    (Filesystem.downloadFile as jest.Mock).mockResolvedValueOnce({});

    await expect(getCachedImageSrc(remoteUrl)).resolves.toBe(
      `converted:file:///cache/image_cache/${cacheFileName}`,
    );

    expect(Filesystem.mkdir).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'image_cache',
        directory: Directory.Cache,
        recursive: true,
      }),
    );
    expect(Filesystem.downloadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        url: remoteUrl,
        path: `image_cache/${cacheFileName}`,
        directory: Directory.Cache,
      }),
    );
  });

  it('deduplicates simultaneous requests for the same URL', async () => {
    const remoteUrl = 'https://cdn.example.com/photos/concurrent.png';
    const cacheFileName = `${MD5(remoteUrl).toString()}.img`;

    (Filesystem.stat as jest.Mock)
      .mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValueOnce({
        uri: `file:///cache/image_cache/${cacheFileName}`,
      });
    (Filesystem.downloadFile as jest.Mock).mockResolvedValueOnce({});

    const firstRequest = getCachedImageSrc(remoteUrl);
    const secondRequest = getCachedImageSrc(remoteUrl);

    await expect(firstRequest).resolves.toBe(
      `converted:file:///cache/image_cache/${cacheFileName}`,
    );
    await expect(secondRequest).resolves.toBe(
      `converted:file:///cache/image_cache/${cacheFileName}`,
    );

    expect(Filesystem.stat).toHaveBeenCalledTimes(2);
    expect(Filesystem.downloadFile).toHaveBeenCalledTimes(1);
  });
});
