import { toPng } from 'html-to-image';

export const dataUrlToFile = (dataUrl: string, milestone: number): File => {
  const [header, encoded] = dataUrl.split(',');
  const mime = header.match(/:(.*?);/)?.[1] ?? 'image/png';
  const binary = window.atob(encoded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new File([bytes], `chimple-badge-${milestone}.png`, { type: mime });
};

export const createShareFile = async (
  captureElement: HTMLDivElement,
  milestone: number,
) => {
  const dataUrl = await toPng(captureElement, {
    cacheBust: true,
    pixelRatio: 2,
    style: {
      scale: '1',
      transform: 'none',
    },
  });
  return dataUrlToFile(dataUrl, milestone);
};
