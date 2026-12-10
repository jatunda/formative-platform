import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { resolve, dirname } from 'path';

// jsdom's URL isn't Node's, so derive the folder from the file path instead.
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Width, height and colour type of a PNG file. */
function pngHeader(png) {
  expect(png.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  expect(png.toString('ascii', 12, 16)).toBe('IHDR');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20), colourType: png[25] };
}

// iOS uses an apple-touch-icon (not favicon.ico) for home-screen shortcuts.
// Colour type 2 is RGB with no alpha: iOS would fill transparency with black.
describe('home-screen icons', () => {
  // build.js copies web/ to the hosting root, where static files win over the
  // `**` rewrite, so the root icon covers every page without a <link>.
  it.each(['apple-touch-icon.png', 'clock/apple-touch-icon.png'])('%s is a 180x180 opaque PNG', (file) => {
    const path = resolve(webDir, file);
    expect(existsSync(path)).toBe(true);
    expect(pngHeader(readFileSync(path))).toEqual({ width: 180, height: 180, colourType: 2 });
  });
});

describe('School Clock icons', () => {
  const html = readFileSync(resolve(webDir, 'clock/index.html'), 'utf8');

  it('links its own favicon and home-screen icon by absolute path', () => {
    expect(html).toContain('<link rel="icon" href="/clock/favicon.ico" sizes="16x16 32x32" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/clock/apple-touch-icon.png" />');
  });
});

/** Width and height of each PNG image in an ICO file. */
function icoSizes(ico) {
  expect(ico.readUInt16LE(0)).toBe(0);
  expect(ico.readUInt16LE(2)).toBe(1);
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + i * 16;
    const offset = ico.readUInt32LE(entry + 12);
    const { width, height } = pngHeader(ico.subarray(offset, offset + ico.readUInt32LE(entry + 8)));
    return [width, height];
  });
}

describe('favicons', () => {
  it.each(['favicon.ico', 'clock/favicon.ico'])('%s has 16 and 32 px PNG images', (file) => {
    expect(icoSizes(readFileSync(resolve(webDir, file)))).toEqual([[16, 16], [32, 32]]);
  });
});
