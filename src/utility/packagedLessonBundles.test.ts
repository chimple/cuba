import { Capacitor, WebView } from '@capacitor/core';
import {
  getPackagedLessonVersion,
  hasPackagedLessonZip,
  usePackagedLessonBundle,
} from './packagedLessonBundles';

jest.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: jest.fn() },
  WebView: { getServerBasePath: jest.fn() },
}));

let source = '';
let nextSource = 0;
const listFiles = jest.fn<Promise<string[]>, []>();

beforeEach(() => {
  source = `asset-root-${++nextSource}`;
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  jest
    .mocked(WebView.getServerBasePath)
    .mockImplementation(async () => ({ path: source }));
  listFiles.mockReset();
  listFiles.mockResolvedValue(['present.zip', 'lesson-bundle-versions.json']);
  global.fetch = jest.fn().mockResolvedValue({ ok: true }) as jest.Mock;
  localStorage.clear();
});

it('reuses a valid list to skip missing ZIP probes', async () => {
  await expect(hasPackagedLessonZip('missing', listFiles)).resolves.toBe(false);
  await expect(hasPackagedLessonZip('other-missing', listFiles)).resolves.toBe(
    false,
  );
  expect(listFiles).toHaveBeenCalledTimes(1);
  expect(global.fetch).not.toHaveBeenCalled();
});

it('checks that a listed ZIP can actually be served', async () => {
  jest.mocked(global.fetch).mockResolvedValue({ ok: false } as Response);
  await expect(hasPackagedLessonZip('present', listFiles)).resolves.toBe(false);
  expect(global.fetch).toHaveBeenCalledWith(
    '/assets/lessonBundles/present.zip',
    {
      method: 'HEAD',
      signal: undefined,
    },
  );
});

it.each([{ names: [] }, { names: ['present.zip', null] }])(
  'uses the original probe when listing is uncertain: $names',
  async ({ names }) => {
    listFiles.mockResolvedValue(names as string[]);
    await expect(hasPackagedLessonZip('missing', listFiles)).resolves.toBe(
      true,
    );
    expect(global.fetch).toHaveBeenCalledTimes(1);
  },
);

it('retries a failed list and does not remember the failure as missing', async () => {
  listFiles.mockRejectedValueOnce(new Error('temporary native failure'));
  await expect(hasPackagedLessonZip('missing', listFiles)).resolves.toBe(true);
  await expect(hasPackagedLessonZip('missing', listFiles)).resolves.toBe(false);
  expect(listFiles).toHaveBeenCalledTimes(2);
});

it('bypasses an incomplete list for final recovery', async () => {
  await expect(hasPackagedLessonZip('missing', listFiles)).resolves.toBe(false);
  await expect(
    hasPackagedLessonZip('missing', listFiles, { forceProbe: true }),
  ).resolves.toBe(true);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

it('refreshes the index after the active asset root changes', async () => {
  await expect(hasPackagedLessonZip('new', listFiles)).resolves.toBe(false);
  source += '-updated';
  listFiles.mockResolvedValue(['new.zip']);
  await expect(hasPackagedLessonZip('new', listFiles)).resolves.toBe(true);
  expect(listFiles).toHaveBeenCalledTimes(2);
});

it('falls back if the asset root changes while the list is being read', async () => {
  listFiles.mockImplementationOnce(async () => {
    source += '-updated';
    return ['unrelated.zip'];
  });
  await expect(hasPackagedLessonZip('present', listFiles)).resolves.toBe(true);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

it('keeps the direct probe when the WebView path API is unavailable', async () => {
  jest
    .mocked(WebView.getServerBasePath)
    .mockRejectedValue(new Error('unsupported'));
  await expect(hasPackagedLessonZip('present', listFiles)).resolves.toBe(true);
  expect(listFiles).not.toHaveBeenCalled();
});

it('does not probe or cancel shared reads for an already aborted caller', async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(
    hasPackagedLessonZip('present', listFiles, {
      signal: controller.signal,
    }),
  ).resolves.toBe(false);
  expect(listFiles).not.toHaveBeenCalled();
  expect(global.fetch).not.toHaveBeenCalled();
});

it('retries failed version reads and refreshes versions after an asset update', async () => {
  jest
    .mocked(global.fetch)
    .mockResolvedValueOnce({ ok: false } as Response)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ present: 2 }),
    } as Response)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ present: 3 }),
    } as Response);
  await expect(getPackagedLessonVersion('present')).resolves.toBe(0);
  await expect(getPackagedLessonVersion('present')).resolves.toBe(2);
  await expect(getPackagedLessonVersion('present')).resolves.toBe(2);
  source += '-updated';
  await expect(getPackagedLessonVersion('present')).resolves.toBe(3);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

it.each([0, 1, Number.NaN])(
  'does not accept an outdated or invalid packaged version: %s',
  async (version) => {
    const readVersion = jest.fn().mockResolvedValue(version);
    await expect(
      usePackagedLessonBundle('present', 2, listFiles, readVersion),
    ).resolves.toBe(false);
    expect(localStorage.length).toBe(0);
  },
);
