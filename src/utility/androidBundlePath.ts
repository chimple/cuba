import { PendingRead } from './pendingRead';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import logger from './logger';

const pendingBundlePaths = new PendingRead<string>();

export function getAndroidBundlePath(): Promise<string> {
  return pendingBundlePaths.run('external', resolveAndroidBundlePath);
}

async function resolveAndroidBundlePath(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const path = await Filesystem.getUri({
        directory: Directory.External,
        path: '',
      });

      if (path?.uri) {
        const uri = Capacitor.convertFileSrc(path.uri);
        return `${uri.replace(/\/+$/, '')}/`;
      }
    } catch (error) {
      logger.error('path error', error);
    }
    throw new Error('Failed to retrieve Android bundle path.');
  }
  throw new Error('Not running on a native platform.');
}
