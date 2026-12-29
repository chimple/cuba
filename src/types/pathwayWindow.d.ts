import type { loadPathwaySceneMetadata } from '../hooks/pathwaySceneMetadata';

type PathwaySceneMetadata = Awaited<
  ReturnType<typeof loadPathwaySceneMetadata>
>;

declare global {
  interface Window {
    __triggerPathwayReload__?: () => void | Promise<void>;
    __currentCourseForPathway__?: PathwaySceneMetadata[0];
    __currentChapterForPathway__?: PathwaySceneMetadata[1];
  }
}
