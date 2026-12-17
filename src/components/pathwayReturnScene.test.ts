import {
  getPathwayReturnScene,
  preparePathwayReturnScene,
  savePathwayReturnScene,
  showOptimisticPathwayCompletion,
} from './pathwayReturnScene';

const svgNode = <T extends keyof SVGElementTagNameMap>(tag: T) =>
  document.createElementNS('http://www.w3.org/2000/svg', tag);

test.each(['learning', 'homework'] as const)(
  'prepares the %s preview before navigation and advances it only once',
  (kind) => {
    const svg = svgNode('svg');
    const played = svgNode('g');
    played.setAttribute('data-pathway-played-lesson', 'true');
    const playedIcon = svgNode('image');
    playedIcon.setAttribute('x', '28');
    playedIcon.setAttribute('href', 'old.svg');
    played.appendChild(playedIcon);
    const active = svgNode('g');
    active.setAttribute('data-pathway-active-lesson', 'true');
    const activeIcon = svgNode('image');
    activeIcon.setAttribute('x', '40');
    activeIcon.setAttribute('href', 'completed.svg');
    active.appendChild(activeIcon);
    svg.append(played, active);
    savePathwayReturnScene(kind, 'prepared-preview-student', svg);

    preparePathwayReturnScene(kind, 'prepared-preview-student');
    const prepared = getPathwayReturnScene(kind, 'prepared-preview-student')!;
    expect(prepared.querySelector('image[x="28"]')).toHaveAttribute(
      'href',
      'completed.svg',
    );
    expect(prepared.querySelector('image[x="40"]')).toHaveStyle({
      opacity: '0',
    });
    const beforeMount = prepared.outerHTML;
    const displayed = prepared.cloneNode(true) as SVGSVGElement;
    showOptimisticPathwayCompletion(displayed, kind);
    expect(displayed.outerHTML).toBe(beforeMount);
    expect(playedIcon).toHaveAttribute('href', 'old.svg');
  },
);

test('shows the completed lesson in the faded slot before the new path arrives', () => {
  const svg = svgNode('svg');
  const played = svgNode('g');
  played.setAttribute('data-pathway-played-lesson', 'true');
  const playedIcon = svgNode('image');
  playedIcon.setAttribute('x', '28');
  playedIcon.setAttribute('y', '30');
  playedIcon.setAttribute('href', 'old-lesson.svg');
  played.appendChild(playedIcon);

  const active = svgNode('g');
  active.setAttribute('data-pathway-active-lesson', 'true');
  const activeIcon = svgNode('image');
  activeIcon.setAttribute('x', '40');
  activeIcon.setAttribute('y', '40');
  activeIcon.setAttribute('href', 'completed-lesson.svg');
  active.appendChild(activeIcon);
  svg.append(played, active);

  showOptimisticPathwayCompletion(svg, 'learning');

  expect(playedIcon).toHaveAttribute('href', 'completed-lesson.svg');
  expect(activeIcon).toHaveStyle({ opacity: '0' });
});

test('fills a Homework placeholder with the completed fruit icon', () => {
  const svg = svgNode('svg');
  const placeholder = svgNode('g');
  placeholder.setAttribute('data-pathway-played-lesson', 'true');
  const active = svgNode('g');
  active.setAttribute('data-pathway-active-lesson', 'true');
  const activeIcon = svgNode('image');
  activeIcon.setAttribute('x', '40');
  activeIcon.setAttribute('y', '40');
  activeIcon.setAttribute('href', 'completed-homework.svg');
  active.appendChild(activeIcon);
  svg.append(placeholder, active);

  showOptimisticPathwayCompletion(svg, 'homework');

  expect(placeholder.querySelector('image')).toHaveAttribute(
    'href',
    'completed-homework.svg',
  );
  expect(activeIcon).toHaveStyle({ opacity: '0' });
});

test('keeps the painted mascot in a Homework return snapshot', () => {
  const svg = svgNode('svg');
  const foreignObject = svgNode('foreignObject');
  const wrapper = document.createElement('div');
  const canvas = document.createElement('canvas');
  jest.spyOn(canvas, 'toDataURL').mockReturnValue('data:image/png;base64,AA==');
  wrapper.appendChild(canvas);
  foreignObject.appendChild(wrapper);
  svg.appendChild(foreignObject);

  savePathwayReturnScene('homework', 'painted-mascot-student', svg);

  const snapshot = getPathwayReturnScene('homework', 'painted-mascot-student');
  expect(snapshot?.querySelector('canvas')).toBeNull();
  expect(snapshot?.querySelector('img')).toHaveAttribute(
    'src',
    'data:image/png;base64,AA==',
  );
});

test('shifts every visible played icon to the next lesson immediately', () => {
  const svg = svgNode('svg');
  const icons = ['first.svg', 'second.svg', 'third.svg'].map((href) => {
    const group = svgNode('g');
    group.setAttribute('data-pathway-played-lesson', 'true');
    const icon = svgNode('image');
    icon.setAttribute('x', '28');
    icon.setAttribute('href', href);
    group.appendChild(icon);
    svg.appendChild(group);
    return icon;
  });
  const active = svgNode('g');
  active.setAttribute('data-pathway-active-lesson', 'true');
  const activeIcon = svgNode('image');
  activeIcon.setAttribute('x', '40');
  activeIcon.setAttribute('href', 'completed.svg');
  active.appendChild(activeIcon);
  svg.appendChild(active);

  showOptimisticPathwayCompletion(svg, 'learning');

  expect(icons.map((icon) => icon.getAttribute('href'))).toEqual([
    'second.svg',
    'third.svg',
    'completed.svg',
  ]);
});
