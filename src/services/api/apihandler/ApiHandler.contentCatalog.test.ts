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
