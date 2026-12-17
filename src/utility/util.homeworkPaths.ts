import {
  REWARD_LEARNING_PATH,
  AUTO_OPEN_STICKER_PREVIEW_KEY,
  AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
  PENDING_PATHWAY_STICKER_REWARD_KEY,
} from '../common/constants';
import { UtilPathwayUpdates } from './util.pathwayUpdates';
import { clearPathwayStickerSessionForSource } from './pathwayStickerSession';

declare global {
  interface Window {
    __LIDO_COMMON_AUDIO_PATH__?: string;
  }
}

export interface HotUpdateState {
  status: string;
  progress: number;
  channel: string;
  lastChecked: string;
  lastUpdated: string;
  error: string;
  isAuto: boolean;
}
export class UtilHomeworkPaths extends UtilPathwayUpdates {
  static [key: string]: any;
  protected static clearPathwayStickerRewardSession() {
    sessionStorage.removeItem(REWARD_LEARNING_PATH);
    clearPathwayStickerSessionForSource(
      AUTO_OPEN_STICKER_PREVIEW_KEY,
      'learning_pathway',
    );
    clearPathwayStickerSessionForSource(
      AUTO_OPEN_STICKER_COMPLETION_POPUP_KEY,
      'learning_pathway',
    );
    clearPathwayStickerSessionForSource(
      PENDING_PATHWAY_STICKER_REWARD_KEY,
      'learning_pathway',
    );
  }
}
