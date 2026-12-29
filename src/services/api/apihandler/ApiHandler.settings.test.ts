import logger from '../../../utility/logger';
import { ApiHandlerUserSettings } from './ApiHandler.settings';

jest.mock('../../../utility/logger', () => ({ error: jest.fn() }));

class TestHandler extends ApiHandlerUserSettings {
  constructor(service: { updateFcmToken: jest.Mock }) {
    super(service as never);
  }
}

it('waits for the FCM token update before continuing login', async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const service = { updateFcmToken: jest.fn().mockReturnValue(pending) };
  const handler = new TestHandler(service);
  const continueLogin = jest.fn();
  const result = handler.updateFcmToken('user-1').then(continueLogin);

  await Promise.resolve();
  expect(service.updateFcmToken).toHaveBeenCalledWith('user-1');
  expect(continueLogin).not.toHaveBeenCalled();
  finish();
  await result;
  expect(continueLogin).toHaveBeenCalledTimes(1);
  expect(logger.error).not.toHaveBeenCalled();
});

it('silently lets login continue after an FCM failure', async () => {
  const error = new Error('FCM unavailable');
  const service = { updateFcmToken: jest.fn().mockRejectedValue(error) };
  const handler = new TestHandler(service);

  await expect(handler.updateFcmToken('user-1')).resolves.toBeUndefined();
  expect(logger.error).not.toHaveBeenCalled();
});
