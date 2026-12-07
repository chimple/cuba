// Keep only a visual copy. The live pathway rebuilds its own handlers and data.
const scenes = new Map<string, SVGSVGElement>();

export const savePathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId: string,
  svg: SVGSVGElement,
) => {
  scenes.set(`${kind}:${studentId}`, svg.cloneNode(true) as SVGSVGElement);
};

export const getPathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId?: string,
) => (studentId ? scenes.get(`${kind}:${studentId}`) : undefined);

// Decorate only the displayed clone. The cached scene stays unchanged for a
// normal game exit and for later returns.
const animateNodeArrival = (node: SVGGElement) => {
  node.classList.add('pathway-node-arriving');
  // Bloom only the flower art so the node's path position stays fixed.
  Array.from(node.children)
    .filter((child) => child.localName === 'svg')
    .at(-1)
    ?.classList.add('pathway-node-bloom');
};

export const showOptimisticPathwayCompletion = (
  svg: SVGSVGElement,
  kind: 'learning' | 'homework',
) => {
  const active = svg.querySelector<SVGGElement>(
    'g[data-pathway-active-lesson="true"]',
  );
  if (!active) return;
  const next = svg.querySelector<SVGGElement>(
    'g[data-pathway-locked-lesson="true"]',
  );

  if (next) {
    active.style.opacity = '0.55';
    active.classList.add('pathway-node-completing');
    const activeFlower = Array.from(active.children)
      .filter((child) => child.localName === 'svg')
      .at(-1);
    const inactiveFlower = Array.from(next.children).find(
      (child) => child.localName === 'svg',
    );
    if (activeFlower && inactiveFlower) {
      const unlockedFlower = activeFlower.cloneNode(true) as SVGSVGElement;
      unlockedFlower.setAttribute('x', kind === 'learning' ? '-20' : '-13');
      unlockedFlower.setAttribute('y', kind === 'learning' ? '-17' : '-11');
      inactiveFlower.replaceWith(unlockedFlower);
    }
    next.style.filter = 'none';
    animateNodeArrival(next);
    return;
  }

  // The last slot stays active while the visible window shifts one lesson.
  // Advance all played icons now so the later data refresh does not move them.
  const played = Array.from(
    svg.querySelectorAll<SVGGElement>('g[data-pathway-played-lesson="true"]'),
  );
  const activeIcon = Array.from(active.children).find(
    (child) => child.localName === 'image' && child.getAttribute('x') === '40',
  ) as SVGImageElement | undefined;
  if (!played.length || !activeIcon) return;
  const playedIcons = played.map(
    (group) =>
      Array.from(group.children).find(
        (child) =>
          child.localName === 'image' && child.getAttribute('x') === '28',
      ) as SVGImageElement | undefined,
  );
  const shiftedSources = [
    ...playedIcons.slice(1).map((icon) => icon?.getAttribute('href') ?? null),
    activeIcon.getAttribute('href'),
  ];
  played.forEach((group, index) => {
    const source = shiftedSources[index];
    const oldIcon = playedIcons[index];
    if (!source) {
      oldIcon?.remove();
      return;
    }
    const icon =
      oldIcon ??
      document.createElementNS('http://www.w3.org/2000/svg', 'image');
    if (!oldIcon) {
      icon.setAttribute('x', '28');
      icon.setAttribute('y', '30');
      icon.setAttribute('width', '30');
      icon.setAttribute('height', '30');
      group.appendChild(icon);
    }
    icon.setAttribute('href', source);
    icon.classList.add('pathway-node-bloom');
  });
  activeIcon.style.opacity = '0';
  animateNodeArrival(active);
};
