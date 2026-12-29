import {
  PENDING_PATHWAY_STICKER_REWARD_KEY,
  REWARD_LEARNING_PATH,
} from '../common/constants';
import type { LearningPath } from './useLearningPath.helpers';
import { parsePathwayStickerSession } from '../utility/pathwayStickerSession';

// Completed artwork identifies the reward sequence, never the playable scene.
export function hasCompletedPathwayRewardContext(studentId: string): boolean {
  const pending = parsePathwayStickerSession<{
    studentId: string;
    awardedStickerId?: string;
  }>(
    sessionStorage.getItem(PENDING_PATHWAY_STICKER_REWARD_KEY),
    'learning_pathway',
  );
  if (!pending || pending.studentId !== studentId || !pending.awardedStickerId)
    return false;
  try {
    const raw = sessionStorage.getItem(REWARD_LEARNING_PATH);
    if (!raw) return false;
    const snapshot = JSON.parse(raw) as LearningPath;
    const courses = snapshot?.courses;
    if (!Number.isInteger(courses?.currentCourseIndex)) return false;
    const path = courses.courseList?.[courses.currentCourseIndex]?.path;
    return (
      Array.isArray(path) &&
      path.length >= 5 &&
      path.every((node) => Boolean(node?.lesson_id) && node.isPlayed === true)
    );
  } catch {
    return false;
  }
}
