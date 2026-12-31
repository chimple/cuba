// Share concurrent reads only. Settled results and failures are never cached.
export class PendingRead<T> {
  private requests = new Map<string, Promise<T>>();

  run(key: string, read: () => Promise<T>): Promise<T> {
    const existing = this.requests.get(key);
    if (existing) return existing;

    const request = Promise.resolve().then(read);
    this.requests.set(key, request);
    const release = () => {
      if (this.requests.get(key) === request) this.requests.delete(key);
    };
    // Handle both branches without leaving a rejected cleanup promise behind.
    void request.then(release, release);
    return request;
  }
}
