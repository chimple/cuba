import { GAME_URL } from '../common/constants';

export function setGameUrl(path: string): void {
  localStorage.setItem(GAME_URL, path);
}
