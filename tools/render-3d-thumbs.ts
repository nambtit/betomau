// Renders the thumbnail of every 3D model (assets/three-d/<id>.png): its line drawing from the starting
// view, cropped to the ink and centered on a white 360 x 360 square, saved as an 8-bit grayscale PNG.
// Uses headless Chromium and the built assets/three-d.js, so run `npm --prefix tools run build:assets`
// first. Rendering runs on the CPU (SwiftShader), so the same sources give the same images.
// Usage: node tools/render-3d-thumbs.ts
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { modelEntries } from '../src/three-d/catalog.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = 360;
const outDir = join(root, 'assets/three-d');

// A PNG chunk: length, type, data and the CRC of type and data.
function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// An 8-bit grayscale PNG of `gray` (one byte per pixel, rows top to bottom).
function grayPng(gray: Uint8Array, width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) rows.set(gray.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
await page.goto(pathToFileURL(join(root, 'index.html')).href + '#/about');
await page.addScriptTag({ path: join(root, 'assets/three-d.js') });
for (const modelEntry of modelEntries) {
  const gray = await page.evaluate(({ id, size }) => {
    const library = window.BCB_3D;
    if (!library) throw new Error('three-d.js is not loaded');
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px`;
    document.body.appendChild(canvas);
    const stage = library.createStage(canvas, { onTap: () => {} });
    stage.show(id);
    const drawing = stage.snapshot(size * 2, true);
    stage.dispose();
    canvas.remove();
    const context = drawing.getContext('2d');
    if (!context) throw new Error('no 2D canvas');
    const { data, width, height } = context.getImageData(0, 0, drawing.width, drawing.height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if ((data[(y * width + x) * 4] ?? 255) < 245) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    const thumb = document.createElement('canvas');
    thumb.width = size;
    thumb.height = size;
    const thumbContext = thumb.getContext('2d');
    if (!thumbContext) throw new Error('no 2D canvas');
    thumbContext.fillStyle = '#ffffff';
    thumbContext.fillRect(0, 0, size, size);
    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    const scale = (size * 0.92) / Math.max(boxWidth, boxHeight);
    thumbContext.imageSmoothingQuality = 'high';
    thumbContext.drawImage(drawing, minX, minY, boxWidth, boxHeight,
      (size - boxWidth * scale) / 2, (size - boxHeight * scale) / 2, boxWidth * scale, boxHeight * scale);
    const pixels = thumbContext.getImageData(0, 0, size, size).data;
    return Array.from({ length: size * size }, (_, i) => pixels[i * 4] ?? 255);
  }, { id: modelEntry.id, size: SIZE });
  const file = join(outDir, `${modelEntry.id}.png`);
  writeFileSync(file, grayPng(Uint8Array.from(gray), SIZE, SIZE));
  console.log(`render-3d-thumbs: ${file.slice(root.length + 1)}`);
}
await browser.close();
