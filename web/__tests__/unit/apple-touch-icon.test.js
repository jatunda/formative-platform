import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { resolve, dirname } from 'path';

// jsdom's URL isn't Node's, so derive the folder from the file path instead.
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const iconPath = resolve(webDir, 'apple-touch-icon.png');

// iOS uses /apple-touch-icon.png (not favicon.ico) for home-screen shortcuts.
// build.js copies web/ to the hosting root, where static files win over the
// `**` rewrite, so this one file covers every page.
describe('home-screen icon', () => {
  it('is a 180x180 opaque PNG at the site root', () => {
    expect(existsSync(iconPath)).toBe(true);
    const png = readFileSync(iconPath);
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(png.toString('ascii', 12, 16)).toBe('IHDR');
    expect(png.readUInt32BE(16)).toBe(180);
    expect(png.readUInt32BE(20)).toBe(180);
    // Colour type 2 is RGB with no alpha: iOS would fill transparency with black.
    expect(png[25]).toBe(2);
  });
});
