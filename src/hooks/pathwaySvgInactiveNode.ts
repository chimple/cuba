import { t } from 'i18next';
import { createSVGImage, placeElement } from './pathwaySvgAssets';

type InactivePathwayNodeParams = {
  index: number;
  flowerX: number;
  flowerY: number;
  flowerInactive: SVGGElement | SVGSVGElement;
  setModalOpen: (open: boolean) => void;
  setModalText: (text: string) => void;
};

export const buildInactivePathwayNode = ({
  index,
  flowerX,
  flowerY,
  flowerInactive,
  setModalOpen,
  setModalText,
}: InactivePathwayNodeParams) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  node.setAttribute('data-pathway-locked-lesson', 'true');
  const positionMappings = {
    x: [flowerX - 20, flowerX, flowerX, flowerX + 5, flowerX + 10],
    y: [flowerY - 20, flowerY + 5, flowerY - 6, flowerY + 3, flowerY - 5],
  };
  const lessonImage = createSVGImage(
    'assets/icons/NextNodeIcon.svg',
    30,
    30,
    21,
    23,
  );
  node.appendChild(flowerInactive.cloneNode(true));
  node.appendChild(lessonImage);
  node.addEventListener('click', () => {
    setModalOpen(true);
    setModalText(t('This lesson is locked. Play the current active lesson.'));
  });
  node.setAttribute(
    'style',
    'cursor: pointer; -webkit-filter: grayscale(100%); filter:grayscale(100%);',
  );
  placeElement(
    node,
    positionMappings.x[index] ?? flowerX - 20,
    positionMappings.y[index] ?? flowerY - 20,
  );
  return node;
};
