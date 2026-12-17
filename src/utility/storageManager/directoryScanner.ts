import { Filesystem } from '@capacitor/filesystem';
import logger from '../logger';
import { StorageManagerCheckpointPersistence } from './checkpointPersistence';
import { StorageCheckPausedError } from './types';

export class StorageManagerDirectoryScanner extends StorageManagerCheckpointPersistence {
  protected static async getDirectorySize(path: string): Promise<number> {
    let checkpoint = this.directorySizeCheckpoints.get(path);
    if (!checkpoint || checkpoint.rootPath !== path) {
      checkpoint = {
        rootPath: path,
        frames: [
          {
            path,
            files: null,
            nextIndex: 0,
            topLevelName: null,
          },
        ],
        totalSize: 0,
        topLevelSizes: new Map(),
      };
      this.directorySizeCheckpoints.set(path, checkpoint);
    }

    while (checkpoint.frames.length > 0) {
      this.ensureStorageCheckCanContinue();
      const frame = checkpoint.frames[checkpoint.frames.length - 1];

      if (frame.files === null) {
        try {
          const { files } = await Filesystem.readdir({
            path: frame.path,
            directory: this.ROOT_DIRECTORY,
          });
          frame.files = files.map(({ name, type, size }) => ({
            name,
            type,
            size,
          }));
          this.persistCleanupCheckpoint();
          this.ensureStorageCheckCanContinue();
        } catch (error) {
          if (error instanceof StorageCheckPausedError) throw error;
          logger.warn('[StorageManager] Failed to read directory', {
            path: frame.path,
            error,
          });
          frame.files = [];
        }
      }

      if (frame.nextIndex >= frame.files.length) {
        checkpoint.frames.pop();
        this.persistCleanupCheckpoint();
        continue;
      }

      const file = frame.files[frame.nextIndex];
      frame.nextIndex += 1;
      const topLevelName = frame.path ? frame.topLevelName : file.name;
      const childPath = frame.path ? `${frame.path}/${file.name}` : file.name;

      if (file.type === 'directory') {
        checkpoint.frames.push({
          path: childPath,
          files: null,
          nextIndex: 0,
          topLevelName,
        });
        this.persistCleanupCheckpoint();
        continue;
      }

      checkpoint.totalSize += file.size;
      if (path === '' && topLevelName) {
        checkpoint.topLevelSizes.set(
          topLevelName,
          (checkpoint.topLevelSizes.get(topLevelName) ?? 0) + file.size,
        );
      }
      this.persistCleanupCheckpoint();
    }

    const totalSize = checkpoint.totalSize;
    if (path === '' && this.cleanupCheckpoint) {
      this.cleanupCheckpoint.topLevelSizes = new Map(checkpoint.topLevelSizes);
    }
    if (this.directorySizeCheckpoints.get(path) === checkpoint) {
      this.directorySizeCheckpoints.delete(path);
    }
    return totalSize;
  }
}
