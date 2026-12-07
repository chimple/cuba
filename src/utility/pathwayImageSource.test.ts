import { getCachedImageSrc } from './imageCache';
import { getPathwayImageSrc } from './pathwayImageSource';

jest.mock('./imageCache', () => ({ getCachedImageSrc: jest.fn() }));

afterEach(() => jest.useRealTimers());

test('releases the pathway when a native image download never settles', async () => {
  jest.useFakeTimers();
  (getCachedImageSrc as jest.Mock).mockReturnValue(new Promise(() => {}));
  const source = getPathwayImageSrc('https://example.com/lesson.png');
  jest.advanceTimersByTime(250);
  await expect(source).resolves.toBe('https://example.com/lesson.png');
});

test('uses an image already available in cache', async () => {
  (getCachedImageSrc as jest.Mock).mockResolvedValue('capacitor://cached.png');
  await expect(
    getPathwayImageSrc('https://example.com/lesson.png'),
  ).resolves.toBe('capacitor://cached.png');
});
