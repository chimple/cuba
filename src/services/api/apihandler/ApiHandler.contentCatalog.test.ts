import { ApiHandlerContentCatalog } from './ApiHandler.contentCatalog';

it('delegates curriculum and subject lookup requests to the service API', async () => {
  const service = {
    getCurriculumsByIds: jest.fn().mockResolvedValue([{ id: 'curriculum-1' }]),
    getSubjectsByIds: jest.fn().mockResolvedValue([{ id: 'subject-1' }]),
  };
  const handler = new ApiHandlerContentCatalog(
    service as never,
  ) as ApiHandlerContentCatalog;

  await expect(handler.getCurriculumsByIds(['curriculum-1'])).resolves.toEqual([
    { id: 'curriculum-1' },
  ]);
  await expect(handler.getSubjectsByIds(['subject-1'])).resolves.toEqual([
    { id: 'subject-1' },
  ]);

  expect(service.getCurriculumsByIds).toHaveBeenCalledWith(['curriculum-1']);
  expect(service.getSubjectsByIds).toHaveBeenCalledWith(['subject-1']);
});

it.each(['getLanguageWithId', 'getLesson'] as const)(
  '%s shares overlapping reads but refreshes after settlement',
  async (method) => {
    let finish!: (value: { id: string }) => void;
    const read = jest.fn(
      () =>
        new Promise<{ id: string }>((resolve) => {
          finish = resolve;
        }),
    );
    const service = { [method]: read };
    const handler = new ApiHandlerContentCatalog(service as never);
    const first = handler[method]('same');
    const second = handler[method]('same');
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
    finish({ id: 'same' });
    await expect(Promise.all([first, second])).resolves.toEqual([
      { id: 'same' },
      { id: 'same' },
    ]);
    read.mockResolvedValueOnce({ id: 'updated' });
    await expect(handler[method]('same')).resolves.toEqual({ id: 'updated' });
    expect(read).toHaveBeenCalledTimes(2);
  },
);

it('keeps profile and language switches separate while earlier reads are pending', async () => {
  const read = jest.fn(async () => ({ id: 'language' }));
  const service = {
    getLanguageWithId: read,
    currentStudent: { id: 'student-a', language_id: 'en' },
  };
  const handler = new ApiHandlerContentCatalog(service as never);
  const first = handler.getLanguageWithId('language');
  service.currentStudent = { id: 'student-b', language_id: 'en' };
  const second = handler.getLanguageWithId('language');
  service.currentStudent = { id: 'student-b', language_id: 'hi' };
  const third = handler.getLanguageWithId('language');
  await Promise.all([first, second, third]);
  expect(read).toHaveBeenCalledTimes(3);
});

it('retries failed and missing catalog reads and isolates handler instances', async () => {
  const read = jest
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(undefined)
    .mockResolvedValue({ id: 'lesson' });
  const service = { getLesson: read };
  const first = new ApiHandlerContentCatalog(service as never);
  const second = new ApiHandlerContentCatalog(service as never);
  await expect(first.getLesson('lesson')).rejects.toThrow('offline');
  await expect(first.getLesson('lesson')).resolves.toBeUndefined();
  await Promise.all([first.getLesson('lesson'), second.getLesson('lesson')]);
  expect(read).toHaveBeenCalledTimes(4);
});

it('gives concurrent callers separate row objects', async () => {
  const service = {
    getLesson: jest.fn().mockResolvedValue({ id: 'lesson', name: 'Original' }),
  };
  const handler = new ApiHandlerContentCatalog(service as never);
  const [first, second] = await Promise.all([
    handler.getLesson('lesson'),
    handler.getLesson('lesson'),
  ]);
  expect(first).not.toBe(second);
  first!.name = 'Changed';
  expect(second!.name).toBe('Original');
});
