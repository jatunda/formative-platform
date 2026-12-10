import { describe, it, expect } from 'vitest';
import { gemPoints, packIco, encodePng, siteArt, clockArt, iconSvg, homeScreenSvg, ICONS } from '../../scripts/icon-art.js';

describe('gemPoints', () => {
  const pts = gemPoints(3, 1.5, 1);

  it('is a hexagon centred on the 16-unit grid', () => {
    expect(pts).toHaveLength(6);
    const cx = pts.reduce((s, [x]) => s + x, 0) / 6;
    const cy = pts.reduce((s, [, y]) => s + y, 0) / 6;
    expect(cx).toBeCloseTo(8);
    expect(cy).toBeCloseTo(8);
  });

  it('points its long axis from top left to bottom right', () => {
    expect(pts[0][0]).toBeCloseTo(pts[0][1]);
    expect(pts[3][0]).toBeCloseTo(pts[3][1]);
    expect(pts[0][0]).toBeLessThan(8);
    expect(pts[3][0]).toBeGreaterThan(8);
  });
});

describe('packIco', () => {
  const a = Buffer.from([1, 2, 3]);
  const b = Buffer.from([4, 5]);
  const ico = packIco([{ size: 16, png: a }, { size: 256, png: b }]);

  it('writes an icon header and one directory entry per image', () => {
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 2]);
    expect([ico[6], ico[7]]).toEqual([16, 16]);
    expect([ico[22], ico[23]]).toEqual([0, 0]); // 256 is stored as 0
    expect(ico.readUInt16LE(6 + 6)).toBe(32);
  });

  it('points each entry at its image bytes', () => {
    for (const [i, png] of [a, b].entries()) {
      const entry = 6 + i * 16;
      const offset = ico.readUInt32LE(entry + 12);
      expect(ico.readUInt32LE(entry + 8)).toBe(png.length);
      expect(ico.subarray(offset, offset + png.length)).toEqual(png);
    }
    expect(ico.length).toBe(6 + 32 + a.length + b.length);
  });
});

describe('icon SVGs', () => {
  it('draws the site art in the two brand colours', () => {
    expect(siteArt).toContain('#00bfff');
    expect(siteArt).toContain('#00ffea');
    expect(clockArt).toContain('<circle');
  });

  it('wraps art at a pixel size on the 16-unit grid', () => {
    expect(iconSvg(siteArt, 32)).toMatch(/^<svg [^>]*width="32" height="32" viewBox="0 0 16 16"/);
  });

  it('puts home-screen art on an opaque background with an 18 px margin', () => {
    const svg = homeScreenSvg(clockArt, '#1e2836');
    expect(svg).toContain('viewBox="0 0 180 180"');
    expect(svg).toContain('<rect width="180" height="180" fill="#1e2836"/>');
    expect(svg).toContain('translate(18 18) scale(9)');
  });

  it('lists the four files to write', () => {
    expect(ICONS.map((i) => i.file)).toEqual(['favicon.ico', 'apple-touch-icon.png', 'clock/favicon.ico', 'clock/apple-touch-icon.png']);
  });
});

describe('encodePng', () => {
  const rgba = Uint8Array.from([255, 0, 0, 255, 0, 255, 0, 128]); // 2x1: red, half-clear green
  const raw = [];
  const capture = (bytes) => { raw.push(bytes); return Buffer.from('z'); };

  it('writes RGBA by default and RGB when opaque', () => {
    const rgbaPng = encodePng(2, 1, rgba, capture);
    const rgbPng = encodePng(2, 1, rgba, capture, true);
    expect(rgbaPng.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect([rgbaPng.readUInt32BE(16), rgbaPng.readUInt32BE(20), rgbaPng[25]]).toEqual([2, 1, 6]);
    expect(rgbPng[25]).toBe(2);
    expect([...raw[0]]).toEqual([0, 255, 0, 0, 255, 0, 255, 0, 128]);
    expect([...raw[1]]).toEqual([0, 255, 0, 0, 0, 255, 0]);
  });

  it('closes each chunk with its CRC-32', () => {
    const png = encodePng(2, 1, rgba, capture);
    expect(png.subarray(-12)).toEqual(Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]));
  });
});
