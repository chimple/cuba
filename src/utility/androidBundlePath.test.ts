import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { getAndroidBundlePath } from './androidBundlePath';

jest.mock('./logger', () => ({
  __esModule: true,
  default: { error: jest.fn() },
}));

beforeEach(() => {
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  jest.mocked(Capacitor.convertFileSrc).mockImplementation((uri) => uri);
});

it('shares concurrent root URI reads and resolves the path fresh on the next call', async () => {
  jest.mocked(Filesystem.getUri).mockResolvedValue({ uri: 'file:///lessons/' });
  await expect(
    Promise.all([getAndroidBundlePath(), getAndroidBundlePath()]),
  ).resolves.toEqual(['file:///lessons/', 'file:///lessons/']);
  expect(Filesystem.getUri).toHaveBeenCalledTimes(1);
  jest.mocked(Filesystem.getUri).mockResolvedValue({ uri: 'file:///updated/' });
  await expect(getAndroidBundlePath()).resolves.toBe('file:///updated/');
  expect(Filesystem.getUri).toHaveBeenCalledTimes(2);
});

it('retries after native errors rather than retaining a rejected request', async () => {
  jest
    .mocked(Filesystem.getUri)
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue({ uri: 'file:///lessons' });
  await expect(getAndroidBundlePath()).rejects.toThrow(
    'Failed to retrieve Android bundle path.',
  );
  await expect(getAndroidBundlePath()).resolves.toBe('file:///lessons/');
});

it('keeps web calls unsupported without accessing the filesystem', async () => {
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  await expect(getAndroidBundlePath()).rejects.toThrow(
    'Not running on a native platform.',
  );
  expect(Filesystem.getUri).not.toHaveBeenCalled();
});
