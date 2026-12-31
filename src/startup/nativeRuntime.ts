import { Capacitor, registerPlugin } from '@capacitor/core';
import { LiveUpdate } from '@capawesome/capacitor-live-update';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { CURRENT_MODE, MODES, VERSION_KEY } from '../common/constants';
import { ScreenOrientation } from '../utility/screenOrientation';
import { ensureSocialLoginInitialized } from '../services/auth/SocialLoginInit';
import logger from '../utility/logger';

export const isNativePlatform = Capacitor.isNativePlatform();

interface RespectLaunchPlugin {
  sendLaunchData(): Promise<{ lessonId?: string }>;
}

const respectLaunchPlugin = registerPlugin<RespectLaunchPlugin>('Port');

export const initializeNativeRuntime = () => {
  if (!isNativePlatform) return;

  void startNativeInit();
  void ensureSocialLoginInitialized().catch((error) => {
    logger.error('SocialLogin initialize failed', error);
  });
};

export const hideNativeSplashScreen = (): void => {
  if (!isNativePlatform) return;
  // Android extends this plugin to dismiss MainActivity's startup artwork.
  void SplashScreen.hide().catch((error) => {
    logger.error('Native startup splash hide failed', error);
  });
};

export const finalizeFirstRenderNativeRuntime = (): void => {
  void finalizeFirstRender();
};

const finalizeFirstRender = async (): Promise<void> => {
  if (!isNativePlatform) return;
  // RESPECT has its own splash handoff. Preserve its original landscape lock
  // and do not run the normal-app startup finalization below.
  if (await isRespectLessonLaunchPending()) {
    await ScreenOrientation.lock({ orientation: 'landscape' });
    return;
  }
  // JavaScript's saved mode overrides the native startup cache and seeds upgrades.
  const mode = localStorage.getItem(CURRENT_MODE);
  const saveMode = mode
    ? Preferences.set({ key: 'startupMode', value: mode })
    : Preferences.remove({ key: 'startupMode' });
  void saveMode.catch((error) =>
    logger.warn('Unable to save startup mode', error),
  );

  if (mode === MODES.OPS_CONSOLE) {
    await ScreenOrientation.unlock();
  } else {
    const isKidsMode =
      mode === MODES.PARENT ||
      mode === MODES.SCHOOL ||
      mode === MODES.TEACHER_HOME ||
      mode === MODES.TEACHER_SCHOOL;
    await ScreenOrientation.lock({
      orientation: isKidsMode ? 'landscape' : 'portrait',
    });
  }
};

const isRespectLessonLaunchPending = async (): Promise<boolean> => {
  try {
    const launchData = await respectLaunchPlugin.sendLaunchData();
    return Boolean(launchData.lessonId);
  } catch {
    return false;
  }
};

const startNativeInit = async () => {
  try {
    await checkNativeVersionAndReset();
  } catch (error) {
    logger.error('Error in checkNativeVersionAndReset()', error);
  }
  try {
    await LiveUpdate.ready();
  } catch (error) {
    logger.error('Error in LiveUpdate.ready()', error);
  }
};

const checkNativeVersionAndReset = async () => {
  const { versionName } = await LiveUpdate.getVersionName();
  const { value: storedVersion } = await Preferences.get({
    key: VERSION_KEY,
  });
  if (versionName !== storedVersion) {
    await LiveUpdate.reset();
    await Preferences.set({ key: VERSION_KEY, value: versionName });
  }
};
