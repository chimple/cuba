import { ServiceConfig } from '../../services/ServiceConfig';
import { Util } from '../../utility/util';
import logger from '../../utility/logger';
import type { StickerBookModalData } from './StickerBookPreviewModal.types';

export const persistDraggedStickerWin = async (
  data: StickerBookModalData,
): Promise<void> => {
  const studentId = Util.getCurrentStudent()?.id;
  const stickerBookId = data.stickerBookId;
  const stickerId = data.nextStickerId;
  const api = ServiceConfig.getI().apiHandler as {
    updateStickerWon?: (
      stickerBookId: string,
      stickerId: string,
      userId: string,
    ) => Promise<void>;
  };
  if (!studentId || !stickerBookId || !stickerId) return;
  if (typeof api.updateStickerWon !== 'function') return;
  try {
    await api.updateStickerWon(stickerBookId, stickerId, studentId);
  } catch (error) {
    logger.error('Failed to persist dragged sticker as won:', error);
  }
};
