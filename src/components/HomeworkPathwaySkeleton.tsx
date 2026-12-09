// Match Pathway2.svg and the node placement in homeworkPathwaySceneRenderer.
const fruitPositions = [
  { x: -37.25, y: -34.06 },
  { x: 93.75, y: -39.06 },
  { x: 204.75, y: -14.06 },
  { x: 318.75, y: -38.56 },
  { x: 433.25, y: -15.56 },
];

const HomeworkPathwaySkeleton = () => {
  const rewardWidth =
    window.innerWidth >= 1024 ? 68 : window.innerWidth >= 768 ? 62 : 57;
  const rewardHeight = Math.round(rewardWidth * 0.767);
  const rewardX = 559.25 + 6 - rewardWidth / 2;
  const rewardY = 10 - rewardHeight / 2;

  return (
    <div className="skeleton-pathway-wrapper skeleton-homework-pathway-wrapper">
      <svg
        className="skeleton-pathway-svg skeleton-homework-pathway-svg"
        width="95vw"
        viewBox="0 0 770 90"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <image
          className="skeleton-homework-pathway-vine"
          href="/pathwayAssets/English/Pathway2.svg"
          x="0"
          y="0"
          width="770"
          height="90"
        />
        <g className="skeleton-homework-pathway-fruit">
          {fruitPositions.map(({ x, y }, index) => (
            <image
              key={x}
              className="skeleton-homework-pathway-fruit-node"
              href="/pathwayAssets/InactiveFruit.svg"
              x={x}
              y={y}
              width="87"
              height="93"
              style={{ animationDelay: `${index * 150}ms` }}
            />
          ))}
        </g>
        <g className="skeleton-homework-pathway-reward">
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

export default HomeworkPathwaySkeleton;
