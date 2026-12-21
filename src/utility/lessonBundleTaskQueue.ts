type DownloadPriority = 'requested' | 'predictive';

const DOWNLOAD_PRIORITY_ORDER: Readonly<Record<DownloadPriority, number>> = {
  predictive: 0,
  requested: 1,
};

type QueuedDownload = {
  priority: DownloadPriority;
  order: number;
  run: () => Promise<void>;
};

export class LessonBundleTaskQueue {
  private static downloads: QueuedDownload[] = [];
  private static cleanup: (() => Promise<void>) | null = null;
  private static running = false;
  private static order = 0;

  public static enqueueDownload<T>(
    task: () => Promise<T>,
    priority: DownloadPriority,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.downloads.push({
        priority,
        order: this.order++,
        run: () => Promise.resolve().then(task).then(resolve, reject),
      });
      this.downloads.sort(
        (first, second) =>
          DOWNLOAD_PRIORITY_ORDER[first.priority] -
            DOWNLOAD_PRIORITY_ORDER[second.priority] ||
          first.order - second.order,
      );
      this.processNext();
    });
  }

  public static enqueueCleanup(task: () => Promise<void>): void {
    this.cleanup = task;
    this.processNext();
  }

  public static cancelCleanup(): void {
    this.cleanup = null;
  }

  public static isBusy(): boolean {
    return this.running || this.downloads.length > 0;
  }

  public static hasPendingDownloads(): boolean {
    return this.downloads.length > 0;
  }

  private static processNext(): void {
    if (this.running) return;

    const download = this.downloads.shift();
    if (download) {
      this.running = true;
      void download.run().finally(() => {
        this.running = false;
        this.processNext();
      });
      return;
    }

    const cleanup = this.cleanup;
    if (!cleanup) return;
    this.cleanup = null;
    this.running = true;
    // Keep cleanup behind downloads so it cannot delay requested lesson content.
    void Promise.resolve()
      .then(cleanup)
      .catch(() => undefined)
      .finally(() => {
        this.running = false;
        this.processNext();
      });
  }
}
