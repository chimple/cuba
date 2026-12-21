import { loadRouteWithRecovery } from './webChunkRecovery';

jest.mock('./nativeRuntime', () => ({ isNativePlatform: false }));

describe('web route loading', () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses the third attempt when earlier imports fail', async () => {
    const load = jest
      .fn()
      .mockRejectedValueOnce(new Error('network error'))
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValue('page');

    await expect(loadRouteWithRecovery(load)).resolves.toBe('page');
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('stops after three timed-out attempts', async () => {
    sessionStorage.setItem('web_chunk_reloaded', 'true');
    const load = jest.fn(() => new Promise<string>(() => {}));

    const result = loadRouteWithRecovery(load).catch((error: Error) => error);
    await jest.advanceTimersByTimeAsync(24_000);

    await expect(result).resolves.toMatchObject({
      message: 'Route load timed out',
    });
    expect(load).toHaveBeenCalledTimes(3);
  });
});
