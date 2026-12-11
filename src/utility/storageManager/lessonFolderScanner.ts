import { Filesystem } from '@capacitor/filesystem';
import { StorageManagerDirectoryScanner } from './directoryScanner';
import { getStoredDownloadedLessonIds } from './downloadMetadata';
import { StorageCheckPausedError } from './types';

export class StorageManagerLessonFolderScanner extends StorageManagerDirectoryScanner {
  protected static async getLessonFolders(): Promise<string[]> {
    let checkpoint = this.lessonFolderScanCheckpoint;
    if (!checkpoint) {
      checkpoint = {
        files: null,
        index: 0,
        downloadedIds: getStoredDownloadedLessonIds(),
        lessonFolders: [],
      };
      this.lessonFolderScanCheckpoint = checkpoint;
    }

    if (checkpoint.files === null) {
      this.ensureStorageCheckCanContinue();
      const downloadGeneration = this.downloadChangeGeneration;
      const { files } = await Filesystem.readdir({
        path: '',
        directory: this.ROOT_DIRECTORY,
      });
      if (downloadGeneration !== this.downloadChangeGeneration) {
        this.ensureStorageCheckCanContinue();
      }
      checkpoint.files = files.map(({ name, type, size }) => ({
        name,
        type,
        size,
      }));
      this.persistCleanupCheckpoint(true);
      this.ensureStorageCheckCanContinue();
    }

    if (checkpoint === null) throw new StorageCheckPausedError();

    while (checkpoint.index < checkpoint.files.length) {
      this.ensureStorageCheckCanContinue();
      const folder = checkpoint.files[checkpoint.index];
      if (
        folder.type !== 'directory' ||
        !checkpoint.downloadedIds.has(folder.name)
      ) {
        checkpoint.index += 1;
        this.persistCleanupCheckpoint();
        continue;
      }

      let hasLessonConfig = false;
      try {
        await Filesystem.stat({
          path: `${folder.name}/config.json`,
          directory: this.ROOT_DIRECTORY,
        });
        hasLessonConfig = true;
      } catch (error) {
        if (error instanceof StorageCheckPausedError) throw error;
      }
      if (hasLessonConfig) checkpoint.lessonFolders.push(folder.name);
      checkpoint.index += 1;
      this.persistCleanupCheckpoint();
      this.ensureStorageCheckCanContinue();
    }

    const lessonFolders = checkpoint.lessonFolders;
    this.lessonFolderScanCheckpoint = null;
    return lessonFolders;
  }
}
