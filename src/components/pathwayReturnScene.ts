// Keep only a visual copy. The live pathway rebuilds its own handlers and data.
const scenes = new Map<string, SVGSVGElement>();

const sceneKey = (
  kind: 'learning' | 'homework',
  studentId: string,
  courseId?: string | null,
) => `${kind}:${studentId}${courseId ? `:${courseId}` : ''}`;

const cloneScene = (svg: SVGSVGElement): SVGSVGElement => {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const canvases = svg.querySelectorAll('canvas');
  const copiedCanvases = copy.querySelectorAll('canvas');
  canvases.forEach((canvas, index) => {
    const copiedCanvas = copiedCanvases[index];
    if (!copiedCanvas) return;
    try {
      const frame = canvas.toDataURL('image/png');
      if (frame === 'data:,') return;
      const image = document.createElement('img');
      image.src = frame;
      image.style.cssText = canvas.style.cssText;
      image.style.width = image.style.width || '100%';
      image.style.height = image.style.height || '100%';
      copiedCanvas.replaceWith(image);
    } catch {
      // Keep the cloned scene if this canvas cannot be captured.
    }
  });
  return copy;
};

export const savePathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId: string,
  svg: SVGSVGElement,
) => {
  const snapshot = cloneScene(svg);
  scenes.set(sceneKey(kind, studentId), snapshot);
  const courseId = svg.getAttribute('data-homework-course-id');
  if (kind === 'homework' && courseId) {
    scenes.set(sceneKey(kind, studentId, courseId), snapshot);
  }
};

export const getPathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId?: string,
  courseId?: string | null,
) => (studentId ? scenes.get(sceneKey(kind, studentId, courseId)) : undefined);

export const clearPathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId: string,
  courseId: string,
) => {
  scenes.delete(sceneKey(kind, studentId, courseId));
};

export const showOptimisticPathwayCompletion = (
  svg: SVGSVGElement,
  kind: 'learning' | 'homework',
) => {
  if (svg.getAttribute('data-pathway-completion-preview') === 'true') return;
  const active = svg.querySelector<SVGGElement>(
    'g[data-pathway-active-lesson="true"]',
  );
  if (!active) return;
  svg.setAttribute('data-pathway-completion-preview', 'true');
  const next = svg.querySelector<SVGGElement>(
    'g[data-pathway-locked-lesson="true"]',
  );

  if (next) {
    active.style.opacity = '0.55';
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
  });
  activeIcon.style.opacity = '0';
};

// Prepare the visual synchronously while Continue still covers the player.
// The screen can use it on its first render; its live SVG owns all click handlers.
export const preparePathwayReturnScene = (
  kind: 'learning' | 'homework',
  studentId?: string,
) => {
  const cachedScene = getPathwayReturnScene(kind, studentId);
  if (
    !cachedScene ||
    !studentId ||
    cachedScene.getAttribute('data-pathway-completion-preview') === 'true'
  )
    return;
  const preparedScene = cachedScene.cloneNode(true) as SVGSVGElement;
  showOptimisticPathwayCompletion(preparedScene, kind);
  scenes.set(`${kind}:${studentId}`, preparedScene);
};
