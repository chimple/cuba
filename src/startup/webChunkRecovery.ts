import { isNativePlatform } from './nativeRuntime';

const RELOAD_TIME_KEY = 'web_chunk_reload_time';
const RELOAD_COOLDOWN_MS = 30_000;

const reloadOnce = () => {
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_TIME_KEY));
    if (Date.now() - lastReload < RELOAD_COOLDOWN_MS) return false;
    sessionStorage.setItem(RELOAD_TIME_KEY, String(Date.now()));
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
