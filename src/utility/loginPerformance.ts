/** Lightweight timing logs for diagnosing slow login flows on device. */
export async function measureLoginStep<T>(
  label: string,
  operation: () => PromiseLike<T>,
): Promise<T> {
  const startedAt =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  console.info(`[LoginPerf] ${label} started`);
  try {
    const result = await operation();
    const endedAt =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    console.info(
      `[LoginPerf] ${label} completed in ${(endedAt - startedAt).toFixed(0)} ms`,
    );
    return result;
  } catch (error) {
    const endedAt =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    console.info(
      `[LoginPerf] ${label} failed after ${(endedAt - startedAt).toFixed(0)} ms`,
    );
    throw error;
  }
}
