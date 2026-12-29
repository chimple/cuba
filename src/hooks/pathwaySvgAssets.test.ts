import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { loadHalo } from './pathwaySvgAssets';

jest.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: jest.fn(() => true) },
}));
jest.mock('@capacitor/filesystem', () => ({
  Directory: { External: 'EXTERNAL' },
  Filesystem: { readFile: jest.fn() },
}));

test('replaces the animated blur in a downloaded Home halo', async () => {
  const legacyHalo = `<svg xmlns="http://www.w3.org/2000/svg">
    <style>.halo { animation: pulse 1.5s infinite ease-in-out; }</style>
    <defs><filter id="blur"><feGaussianBlur stdDeviation="8" /></filter></defs>
    <circle class="halo" cx="50" cy="50" r="25" fill="#0019d6" filter="url(#blur)" />
  </svg>`;
  (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true);
  (Filesystem.readFile as jest.Mock).mockResolvedValue({
    data: btoa(legacyHalo),
  });

  const halo = await loadHalo();
  expect(typeof halo).not.toBe('string');
  if (typeof halo === 'string') return;

  const circle = halo.querySelector('circle.halo');
  expect(circle?.getAttribute('filter')).toBeNull();
  expect(circle?.getAttribute('fill')).toBe('url(#halo-glow)');
  expect(circle?.getAttribute('r')).toBe('35');
  expect(halo.querySelector('#blur')).toBeNull();
  expect(halo.querySelectorAll('#halo-glow stop')).toHaveLength(5);
  expect(halo.querySelector('style')?.textContent).toContain(
    'animation: pulse',
  );
});
