import { Util } from '../utility/util';
import { getStickerImageFallbackFromBookSvg } from './pathwaySvgAssets';
import { getPathwayStickerPreviewPayload } from './pathwayStickerPayloads';
import logger from '../utility/logger';

jest.mock('../utility/util', () => ({
  Util: { getCurrentStudent: jest.fn() },
}));
jest.mock('./pathwaySvgAssets', () => ({
  getStickerImageFallbackFromBookSvg: jest.fn(),
}));

test('uses the book SVG when sticker detail lookup fails', async () => {
  (Util.getCurrentStudent as jest.Mock).mockReturnValue({ id: 'student-1' });
  (getStickerImageFallbackFromBookSvg as jest.Mock).mockResolvedValue(
    'data:image/svg+xml,sticker',
  );
  const warn = jest.spyOn(logger, 'warn').mockImplementation(() => {});
  const getStickersByIds = jest.fn().mockRejectedValue(new Error('offline'));

  const payload = await getPathwayStickerPreviewPayload(
    {
      getCurrentStickerBookWithProgress: jest.fn(),
      getNextWinnableSticker: jest.fn(),
      getStickersByIds,
    },
    'sticker-1',
    [],
    {
      stickerBookId: 'book-1',
      stickerBookTitle: 'Book',
      stickerBookSvgUrl: 'book.svg',
    },
  );

  expect(payload?.nextStickerId).toBe('sticker-1');
  expect(payload?.nextStickerImage).toBe('data:image/svg+xml,sticker');
  expect(getStickerImageFallbackFromBookSvg).toHaveBeenCalledWith(
    'book.svg',
    'sticker-1',
  );
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});
