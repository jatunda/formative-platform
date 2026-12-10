// Renders the icon art in scripts/icon-art.js and writes the site and School
// Clock favicons and home-screen icons into web/. Run: npm run make:icons
import { chromium } from 'playwright';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { resolve, dirname } from 'path';
import { deflateSync } from 'zlib';
import { ICONS, packIco, encodePng } from './icon-art.js';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  /** Rasterizes an SVG at its own size; its RGBA pixels. */
  const pixels = (svg) => page.evaluate(async (src) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    return { size: img.width, rgba: [...context.getImageData(0, 0, img.width, img.height).data] };
  }, svg);

  for (const { file, svgs, opaque } of ICONS) {
    const images = [];
    for (const svg of svgs) {
      const { size, rgba } = await pixels(svg);
      images.push({ size, png: encodePng(size, size, Uint8Array.from(rgba), deflateSync, opaque) });
    }
    const out = file.endsWith('.ico') ? packIco(images) : images[0].png;
    writeFileSync(resolve(webDir, file), out);
    console.log(`wrote ${file}`);
  }
} finally {
  await browser.close();
}
