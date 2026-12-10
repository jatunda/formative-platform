// @ts-check
// Art for the site and School Clock icons (favicons and iOS home-screen icons),
// drawn on a 16-unit grid so 16 and 32 px land on whole pixels.
// `npm run make:icons` renders it and writes the files (scripts/make-icons.mjs).

const BLUE = '#00bfff';
const CYAN = '#00ffea';
/** Site background (`--bg-dark`) and School Clock background (clock/tokens.css `--bg`). */
export const SITE_BG = '#1a202c';
export const CLOCK_BG = '#1e2836';

/** @param {number} n */
const num = (n) => +n.toFixed(3);

/** Square from a to b with its top-right and bottom-left corners cut by c. */
function chamfered(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) {
  return `M${a} ${a}H${b - c}L${b} ${a + c}V${b}H${a + c}L${a} ${b - c}Z`;
}

/** A 1-unit blue line around a chamfered square. */
function frame(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) {
  return `<path d="${chamfered(a, b, c)}" fill="none" stroke="${BLUE}" stroke-width="1"/>`;
}

/**
 * Corners of a long hexagon (a cut gem) centred on the grid, its long axis on
 * the top-left to bottom-right diagonal, starting at the top-left point.
 * @param {number} length half the point-to-point length
 * @param {number} width half the width across the flat sides
 * @param {number} cut how far each point's slopes run along the axis
 * @returns {[number, number][]}
 */
export function gemPoints(length, width, cut) {
  /** @type {[number, number][]} */
  const local = [[-length, 0], [-length + cut, -width], [length - cut, -width], [length, 0], [length - cut, width], [-length + cut, width]];
  return local.map(([u, v]) => [8 + (u - v) * Math.SQRT1_2, 8 + (u + v) * Math.SQRT1_2]);
}

const gem = 'M' + gemPoints(3.1, 1.45, 1.25).map(([x, y]) => `${num(x)} ${num(y)}`).join('L') + 'Z';
const outerFrame = frame(0.5, 15.5, 3.5);

/** Three nested frames around a gem. */
export const siteArt = outerFrame + frame(2.5, 13.5, 2.5) + frame(4.5, 11.5, 1.5) + `<path d="${gem}" fill="${CYAN}"/>`;

/** The outer frame around a clock face showing three o'clock. */
export const clockArt = outerFrame +
  `<circle cx="8" cy="8" r="4.5" fill="none" stroke="${CYAN}" stroke-width="1"/>` +
  `<path d="M8 ${num(8 - 4.5 * 0.58)}V8H${num(8 + 4.5 * 0.45)}" fill="none" stroke="${CYAN}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Art as an SVG of the given pixel size, transparent. */
export function iconSvg(/** @type {string} */ art, /** @type {number} */ size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16">${art}</svg>`;
}

/**
 * Art as a 180 px iOS home-screen icon: opaque (iOS fills transparency with
 * black), scaled 9x with an 18 px margin so the rounded corners don't clip it.
 */
export function homeScreenSvg(/** @type {string} */ art, /** @type {string} */ background) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">` +
    `<rect width="180" height="180" fill="${background}"/><g transform="translate(18 18) scale(9)">${art}</g></svg>`;
}

/**
 * The files to write, relative to web/: favicons hold 16 and 32 px images.
 * Home-screen icons are opaque.
 * @type {{ file: string, svgs: string[], opaque?: boolean }[]}
 */
export const ICONS = [
  { file: 'favicon.ico', svgs: [iconSvg(siteArt, 16), iconSvg(siteArt, 32)] },
  { file: 'apple-touch-icon.png', svgs: [homeScreenSvg(siteArt, SITE_BG)], opaque: true },
  { file: 'clock/favicon.ico', svgs: [iconSvg(clockArt, 16), iconSvg(clockArt, 32)] },
  { file: 'clock/apple-touch-icon.png', svgs: [homeScreenSvg(clockArt, CLOCK_BG)], opaque: true },
];

/** CRC-32 of a byte run, as PNG chunks use it. */
function crc32(/** @type {Buffer} */ bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

/** One PNG chunk: length, type, data, CRC. */
function chunk(/** @type {string} */ type, /** @type {Buffer} */ data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/**
 * A PNG of RGBA pixels. With `opaque`, the alpha channel is dropped (colour
 * type 2), which iOS home-screen icons need.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgba width * height * 4 bytes, row by row
 * @param {(raw: Buffer) => Buffer} deflate zlib deflate, passed in to keep this module free of Node imports
 * @param {boolean} [opaque]
 */
export function encodePng(width, height, rgba, deflate, opaque = false) {
  const channels = opaque ? 3 : 4;
  const raw = Buffer.alloc(height * (1 + width * channels));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * channels); // each row starts with filter type 0
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < channels; c++) raw[row + 1 + x * channels + c] = rgba[(y * width + x) * 4 + c];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = opaque ? 2 : 6; // RGB or RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflate(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * An ICO file holding the given PNG images.
 * @param {{ size: number, png: Buffer }[]} images
 */
export function packIco(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    header[entry] = header[entry + 1] = size % 256; // 256 is stored as 0
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}
