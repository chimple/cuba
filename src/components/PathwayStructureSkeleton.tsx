import './SkeltonLoading.css';

const PATHWAY_SKELETON_IMAGE = '/pathwayAssets/PathwaySkeleton.svg';

// Start the single scene image request when the Home pathway code loads so the
// whole skeleton is available by the time the loading state needs to display.
const pathwaySkeletonImageWarmup =
  typeof Image === 'undefined' ? null : new Image();
if (pathwaySkeletonImageWarmup)
  pathwaySkeletonImageWarmup.src = PATHWAY_SKELETON_IMAGE;

const PathwayStructureSkeleton = ({
  visible = true,
}: {
  visible?: boolean;
}) => {
  return (
    <div
      className="skeleton-pathway-wrapper"
      aria-hidden="true"
      style={{ visibility: visible ? 'visible' : 'hidden' }}
    >
      <img
        className="skeleton-pathway-svg"
        src={PATHWAY_SKELETON_IMAGE}
        width="770"
        height="250"
        aria-hidden="true"
        alt=""
      />
    </div>
  );
};

export default PathwayStructureSkeleton;
