// Match the transforms in pathwaySvgSceneRenderer for each visible slot.
const flowerNodes = [
  { x: 10.8044, y: 6.6535 },
  { x: 160.833, y: 19.9282 },
  { x: 272.432, y: 40.6051 },
  { x: 385.542, y: 20.6055 },
  { x: 505.627, y: 40.2676 },
];

const pathData = [
  'M70.8044 69.6535C101.195 69.6535 186.388 55.8228 200.836 54.9297',
  'M200.833 54.9282C215.281 54.0351 289.514 86.6065 312.431 86.6065',
  'M312.432 86.6051C335.35 86.6051 398.912 57.6055 420.543 57.6055',
  'M420.542 57.6055C440.969 57.6055 510.718 85.2651 535.628 85.2651',
  'M535.627 85.2676C560.537 85.2676 622.813 52.2534 640.25 55.3763',
];

const PathwayStructureSkeleton = () => {
  const rewardWidth =
    window.innerWidth >= 1024 ? 68 : window.innerWidth >= 768 ? 62 : 57;
  const rewardHeight = Math.round(rewardWidth * 0.767);
  const rewardX = 640.25 - rewardWidth / 2;
  const rewardY = 55.3763 - rewardHeight / 2;

  return (
    <div className="skeleton-pathway-wrapper">
      <svg
        className="skeleton-pathway-svg"
        width="95vw"
        viewBox="0 0 770 250"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <g fill="none" stroke="#bec8cc" strokeWidth="3.5" strokeLinecap="round">
          {pathData.map((path) => (
            <path key={path} d={path} />
          ))}
        </g>
        {flowerNodes.map(({ x, y }, index) => {
          const active = index === 0;
          const width = active ? 116 : 77;
          const height = active ? 115 : 82;
          return (
            <g
              key={index}
              className="skeleton-learning-pathway-flower"
              style={{ animationDelay: `${index * 150}ms` }}
            >
              <image
                href={
                  active
                    ? '/pathwayAssets/English/FlowerActive.svg'
                    : '/pathwayAssets/FlowerInactive.svg'
                }
                x={x}
                y={y}
                width={width}
                height={height}
              />
            </g>
          );
        })}
        <g className="skeleton-learning-pathway-reward">
          <rect
            x={rewardX}
            y={rewardY}
            width={rewardWidth}
            height={rewardHeight}
            rx={Math.round(rewardHeight * 0.24)}
            fill="#FFFDEE"
            stroke="#F55376"
            strokeWidth="3"
          />
          <image
            href="/assets/icons/StickerBook.svg"
            x={rewardX + rewardWidth / 2 - 15}
            y={rewardY + rewardHeight / 2 - 15}
            width="30"
            height="30"
          />
        </g>
      </svg>
    </div>
  );
};

export default PathwayStructureSkeleton;
