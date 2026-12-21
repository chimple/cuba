import { isNativePlatform } from './nativeRuntime';

const RELOAD_KEY = 'web_chunk_reloaded';
const MAX_ROUTE_LOAD_ATTEMPTS = 3;
const ROUTE_LOAD_TIMEOUT_MS = 8_000;

const reloadOnce = () => {
  try {
    if (sessionStorage.getItem(RELOAD_KEY) === 'true') return false;
    sessionStorage.setItem(RELOAD_KEY, 'true');
  } catch {
    // Without persistent state, reloading could create an infinite loop.
    return false;
  }

  window.location.reload();
  return true;
};

export const recoverRouteChunkFailure = () => {
  if (isNativePlatform) return;

  if (!navigator.onLine) {
    window.addEventListener('online', reloadOnce, { once: true });
    return;
  }

  reloadOnce();
};

const loadWithTimeout = <T>(load: () => Promise<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error('Route load timed out')),
      ROUTE_LOAD_TIMEOUT_MS,
    );

    Promise.resolve()
      .then(load)
      .then(
        (value) => {
          window.clearTimeout(timeout);
          resolve(value);
        },
        (error) => {
          window.clearTimeout(timeout);
          reject(error);
        },
      );
  });

export const loadRouteWithRecovery = async <T>(
  load: () => Promise<T>,
): Promise<T> => {
  if (isNativePlatform) return load();

  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_ROUTE_LOAD_ATTEMPTS; attempt += 1) {
    try {
      return await loadWithTimeout(load);
    } catch (error) {
      lastError = error;
    }
  }

  recoverRouteChunkFailure();
  throw lastError;
};
