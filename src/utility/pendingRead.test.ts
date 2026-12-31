import { PendingRead } from './pendingRead';

it('shares overlapping reads, then reads fresh after success', async () => {
  const pending = new PendingRead<string>();
  let finish!: (value: string) => void;
  const read = jest.fn(
    () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
  );
  const first = pending.run('lesson', read);
  const second = pending.run('lesson', read);
  await Promise.resolve();
  expect(read).toHaveBeenCalledTimes(1);
  finish('old');
  await expect(Promise.all([first, second])).resolves.toEqual(['old', 'old']);
  await expect(pending.run('lesson', async () => 'updated')).resolves.toBe(
    'updated',
  );
});

it('releases failed reads for retry and keeps different keys separate', async () => {
  const pending = new PendingRead<string>();
  const failure = new Error('offline');
  const first = pending.run('a', async () => {
    throw failure;
  });
  const second = pending.run('a', async () => 'must not run');
  await expect(pending.run('b', async () => 'other')).resolves.toBe('other');
  await expect(first).rejects.toBe(failure);
  await expect(second).rejects.toBe(failure);
  await expect(pending.run('a', async () => 'online')).resolves.toBe('online');
});

it('releases synchronous failures too', async () => {
  const pending = new PendingRead<string>();
  await expect(
    pending.run('a', () => {
      throw new Error('failed');
    }),
  ).rejects.toThrow('failed');
  await expect(pending.run('a', async () => 'retry')).resolves.toBe('retry');
});
