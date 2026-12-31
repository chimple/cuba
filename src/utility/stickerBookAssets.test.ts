import {
  ensureLocalStickerBookSvgUri,
  fetchStickerBookSvgText,
  getStickerBookSvgUriAndCacheInBackground,
  resolveStickerBookSvgUrl,
} from './stickerBookAssets';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

jest.mock('@capacitor/filesystem', () => ({
  Filesystem: {
    stat: jest.fn(),
    getUri: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    mkdir: jest.fn(),
    downloadFile: jest.fn(),
  },
  Directory: {
    External: 'EXTERNAL',
    Cache: 'CACHE',
  },
  Encoding: {
    UTF8: 'utf8',
  },
}));

const getExpectedCachePath = (url: string) =>
  `stickerBookAssetCache/sb_${hashStickerBookCacheKey(
    resolveStickerBookSvgUrl(url),
  )}.svg`;

function hashStickerBookCacheKey(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

describe('stickerBookAssets', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Capacitor.convertFileSrc as jest.Mock).mockImplementation(
      (uri: string) => uri,
    );
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false);
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  test('normalizes sticker book svg urls', () => {
    expect(resolveStickerBookSvgUrl('')).toBe(
      '/assets/icons/StickerBookBoard.svg',
    );
    expect(resolveStickerBookSvgUrl('books/a.svg')).toBe('/books/a.svg');
    expect(resolveStickerBookSvgUrl('/books/a.svg')).toBe('/books/a.svg');
    expect(resolveStickerBookSvgUrl('https://cdn.example.com/a.svg')).toBe(
      'https://cdn.example.com/a.svg',
    );
  });

  test('returns local uri when native cache exists', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock).mockResolvedValue({
      uri: 'file:///cached-book.svg',
    });

    await expect(ensureLocalStickerBookSvgUri('books/a.svg')).resolves.toBe(
      'file:///cached-book.svg',
    );
    expect(Filesystem.stat).toHaveBeenCalledWith({
      path: getExpectedCachePath('books/a.svg'),
      directory: Directory.External,
    });
    expect(Filesystem.getUri).not.toHaveBeenCalled();
  });

  test('uses getUri when stat provides no uri', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock).mockResolvedValue({});
    (Filesystem.getUri as jest.Mock).mockResolvedValue({
      uri: 'file:///cached-book.svg',
    });

    await expect(ensureLocalStickerBookSvgUri('books/a.svg')).resolves.toBe(
      'file:///cached-book.svg',
    );
    expect(Filesystem.getUri).toHaveBeenCalledTimes(1);
  });

  test('downloads and resolves local uri when native cache misses', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock)
      .mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValue({});
    (Filesystem.mkdir as jest.Mock).mockResolvedValue({});
    (Filesystem.writeFile as jest.Mock).mockResolvedValue({});
    (Filesystem.getUri as jest.Mock).mockResolvedValue({
      uri: 'file:///downloaded-book.svg',
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: jest.fn().mockResolvedValue('<svg>remote</svg>'),
    }) as jest.Mock;

    await expect(ensureLocalStickerBookSvgUri('books/a.svg')).resolves.toBe(
      'file:///downloaded-book.svg',
    );

    expect(global.fetch).toHaveBeenCalledWith('/books/a.svg');
    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: getExpectedCachePath('books/a.svg'),
      data: '<svg>remote</svg>',
      directory: Directory.External,
      encoding: expect.any(String),
      recursive: true,
    });
  });

  test('does not wait for a download that gets no response', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock).mockRejectedValue(new Error('missing'));
    global.fetch = jest.fn(() => new Promise<never>(() => {})) as jest.Mock;

    await expect(
      getStickerBookSvgUriAndCacheInBackground('books/slow.svg'),
    ).resolves.toBe('/books/slow.svg');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(global.fetch).toHaveBeenCalledWith('/books/slow.svg');
  });

  test('uses a short cache filename', () => {
    const path = getExpectedCachePath(
      'https://cdn.example.com/path/to/sticker-book/layout/really/long/name.svg',
    );

    expect(path).toMatch(/^stickerBookAssetCache\/sb_[a-z0-9]+\.svg$/);
    expect(path.length).toBeLessThan(80);
  });

  test('fetches svg content from cached local uri on native', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock).mockResolvedValue({});
    (Filesystem.getUri as jest.Mock).mockResolvedValue({
      uri: 'file:///cached-book.svg',
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: jest.fn().mockResolvedValue('<svg>remote</svg>'),
    }) as jest.Mock;

    await expect(fetchStickerBookSvgText('books/a.svg')).resolves.toBe(
      '<svg>remote</svg>',
    );
    expect(global.fetch).toHaveBeenCalledWith('file:///cached-book.svg');
  });

  test('does not touch native cache helpers on web fetch', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: jest.fn().mockResolvedValue('<svg>web</svg>'),
    }) as jest.Mock;

    await expect(fetchStickerBookSvgText('books/web.svg')).resolves.toBe(
      '<svg>web</svg>',
    );
    expect(Filesystem.readFile).not.toHaveBeenCalled();
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });

  test('caches svg bytes on native without utf8 encoding', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    (Filesystem.stat as jest.Mock)
      .mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValue({});
    (Filesystem.mkdir as jest.Mock).mockResolvedValue({});
    (Filesystem.writeFile as jest.Mock).mockResolvedValue({});
    (Filesystem.getUri as jest.Mock).mockResolvedValue({
      uri: 'file:///downloaded-book.svg',
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: jest.fn().mockResolvedValue('<svg>b</svg>'),
    }) as jest.Mock;

    await ensureLocalStickerBookSvgUri('/books/b.svg');

    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: getExpectedCachePath('/books/b.svg'),
      data: '<svg>b</svg>',
      directory: Directory.External,
      encoding: expect.any(String),
      recursive: true,
    });
  });

  test.each(['http', 'https'])(
    'reuses an existing %s Capacitor file URI without another cache lookup',
    async (scheme) => {
      (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
      Object.defineProperty(window.navigator, 'onLine', {
        configurable: true,
        value: false,
      });
      const uri = `${scheme}://localhost/_capacitor_file_/storage/book.svg`;

      await expect(ensureLocalStickerBookSvgUri(uri)).resolves.toBe(uri);
      expect(Filesystem.stat).not.toHaveBeenCalled();
      expect(Filesystem.writeFile).not.toHaveBeenCalled();
      expect(Capacitor.convertFileSrc).not.toHaveBeenCalled();
    },
  );

  test.each(['http', 'https'])(
    'fetches an existing %s Capacitor file directly without re-caching it',
    async (scheme) => {
      (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
      const uri = `${scheme}://localhost/_capacitor_file_/storage/book.svg`;
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        text: jest.fn().mockResolvedValue('<svg>local</svg>'),
      }) as jest.Mock;

      await expect(fetchStickerBookSvgText(uri)).resolves.toBe(
        '<svg>local</svg>',
      );
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith(uri);
      expect(Filesystem.stat).not.toHaveBeenCalled();
      expect(Filesystem.readFile).not.toHaveBeenCalled();
      expect(Filesystem.writeFile).not.toHaveBeenCalled();
      expect(Capacitor.convertFileSrc).not.toHaveBeenCalled();
    },
  );

  test('propagates a missing local SVG so the popup can use its fallback', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 404 }) as jest.Mock;

    await expect(
      fetchStickerBookSvgText(
        'https://localhost/_capacitor_file_/storage/missing.svg',
      ),
    ).rejects.toThrow('Failed to fetch sticker book svg: 404');
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });
});
