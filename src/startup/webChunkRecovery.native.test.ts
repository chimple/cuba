import { loadRouteWithRecovery } from './webChunkRecovery';

jest.mock('./nativeRuntime', () => ({ isNativePlatform: true }));

it('lets a native route load once without the web timeout', async () => {
  jest.useFakeTimers();
  try {
    const load = jest.fn(
      () =>
        new Promise<string>((resolve) => {
          setTimeout(() => resolve('page'), 9_000);
        }),
    );

    const result = loadRouteWithRecovery(load);
    await jest.advanceTimersByTimeAsync(9_000);

    await expect(result).resolves.toBe('page');
    expect(load).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
