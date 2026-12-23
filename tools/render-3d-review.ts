// Review sheets for 3D models: for each model, eight views around it (every 45 degrees from the starting
// view) as line art on the top row and as a part map (every part in its own flat color) below, saved as
// <out>/<id>.png. From the part maps it reports, per model, the number of areas (details not counted)
// against the 20-35 budget, parts that no view shows (hidden inside other parts) and parts that show as
// two or more separate pieces in some view (a tap on one piece fills them all). Exits 1 when a model is
// outside the budget or has a hidden part; split parts are reported for a human to judge.
// Uses headless Chromium and the built assets/three-d.js, so run `npm --prefix tools run build:assets`
// first.
// Usage: node tools/render-3d-review.ts [model-id ...] [--out=/tmp/betomau-3d-review]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { modelEntries } from '../src/three-d/catalog.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VIEWS = 8;
const VIEW_SIZE = 320;
/** A part piece smaller than this share of the part's pixels in a view is ignored (outline slivers). */
const MIN_PIECE_SHARE = 0.08;
const MIN_AREAS = 20;
const MAX_AREAS = 35;

const args = process.argv.slice(2);
const outDir = args.find(arg => arg.startsWith('--out='))?.slice('--out='.length) ?? '/tmp/betomau-3d-review';
const requestedIds = args.filter(arg => !arg.startsWith('--'));
const unknownIds = requestedIds.filter(id => !modelEntries.some(modelEntry => modelEntry.id === id));
if (unknownIds.length) {
  console.error(`unknown model ids: ${unknownIds.join(', ')}; known: ${modelEntries.map(modelEntry => modelEntry.id).join(', ')}`);
  process.exit(1);
}
const modelIds = requestedIds.length ? requestedIds : modelEntries.map(modelEntry => modelEntry.id);
mkdirSync(outDir, { recursive: true });

/** What the review found for one model. */
interface ModelReview {
  areas: number;
  details: number;
  hidden: string[];
  /** Part key and the view numbers (0-7) where it shows as several pieces. */
  split: Array<[string, number[]]>;
  /** The review sheet as a PNG data URL. */
  png: string;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
await page.goto(pathToFileURL(join(root, 'index.html')).href + '#/about');
await page.addScriptTag({ path: join(root, 'assets/three-d.js') });

let failed = false;
for (const id of modelIds) {
  const review: ModelReview = await page.evaluate(({ id, views, size, minPieceShare }) => {
    const library = window.BCB_3D;
    if (!library) throw new Error('three-d.js is not loaded');
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px`;
    document.body.appendChild(canvas);
    const stage = library.createStage(canvas, { onTap: () => {} });
    const partInfos = stage.show(id);
    stage.setShading('flat');
    // Evenly spread, saturated colors, one per part, as [r, g, b].
    const partColors = partInfos.map((_, index) => {
      const hue = (index * 137.508) % 360;
      const lightness = index % 2 ? 0.45 : 0.62;
      const chroma = (1 - Math.abs(2 * lightness - 1)) * 0.85;
      const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
      const [r, g, b] = hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x]
        : hue < 240 ? [0, x, chroma] : hue < 300 ? [x, 0, chroma] : [chroma, 0, x];
      const m = lightness - chroma / 2;
      return [r, g, b].map(channel => Math.round((channel + m) * 255));
    });
    const hex = (rgb: number[]): string => `#${rgb.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
    partInfos.forEach((partInfo, index) => stage.setColor(partInfo.key, hex(partColors[index] ?? [255, 255, 255]), false));

    const sheet = document.createElement('canvas');
    sheet.width = size * views;
    sheet.height = size * 2 + 28;
    const sheetContext = sheet.getContext('2d');
    if (!sheetContext) throw new Error('no 2D canvas');
    sheetContext.fillStyle = '#ffffff';
    sheetContext.fillRect(0, 0, sheet.width, sheet.height);
    sheetContext.fillStyle = '#222222';
    sheetContext.font = '16px sans-serif';
    sheetContext.fillText(`${id}: line art (top) and part map (bottom), 45 degrees apart from the starting view`, 8, 19);

    const seen = new Set<string>();
    const splitViews = new Map<string, number[]>();
    for (let view = 0; view < views; view++) {
      if (view > 0) stage.rotateBy((Math.PI * 2) / views, 0);
      sheetContext.drawImage(stage.snapshot(size, true), view * size, 28);
      const colored = stage.snapshot(size, false);
      sheetContext.drawImage(colored, view * size, 28 + size);
      const context = colored.getContext('2d');
      if (!context) throw new Error('no 2D canvas');
      const { data, width, height } = context.getImageData(0, 0, colored.width, colored.height);
      // The part of every pixel whose color is exactly a part color (cel bands are off, so fills are flat).
      const partOf = new Int32Array(width * height).fill(-1);
      for (let i = 0; i < width * height; i++) {
        const r = data[i * 4] ?? 0;
        const g = data[i * 4 + 1] ?? 0;
        const b = data[i * 4 + 2] ?? 0;
        const index = partColors.findIndex(([pr, pg, pb]) => Math.abs(r - (pr ?? 0)) <= 2 && Math.abs(g - (pg ?? 0)) <= 2 && Math.abs(b - (pb ?? 0)) <= 2);
        partOf[i] = index;
      }
      // Connected pieces per part (4-neighbour flood fill).
      const pieceSizes = new Map<number, number[]>();
      const visited = new Uint8Array(width * height);
      for (let start = 0; start < width * height; start++) {
        const part = partOf[start] ?? -1;
        if (part < 0 || visited[start]) continue;
        let count = 0;
        const stack = [start];
        visited[start] = 1;
        while (stack.length) {
          const pixel = stack.pop() ?? 0;
          count++;
          const x = pixel % width;
          const neighbours = [x > 0 ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, pixel - width, pixel + width];
          for (const next of neighbours) {
            if (next < 0 || next >= width * height || visited[next] || partOf[next] !== part) continue;
            visited[next] = 1;
            stack.push(next);
          }
        }
        pieceSizes.set(part, [...(pieceSizes.get(part) ?? []), count]);
      }
      for (const [part, sizes] of pieceSizes) {
        const key = partInfos[part]?.key;
        if (!key) continue;
        seen.add(key);
        const total = sizes.reduce((sum, value) => sum + value, 0);
        const pieces = sizes.filter(value => value >= total * minPieceShare && value >= 30).length;
        if (pieces > 1) splitViews.set(key, [...(splitViews.get(key) ?? []), view]);
      }
    }
    stage.dispose();
    canvas.remove();
    return {
      areas: partInfos.filter(partInfo => !partInfo.detail).length,
      details: partInfos.filter(partInfo => partInfo.detail).length,
      hidden: partInfos.map(partInfo => partInfo.key).filter(key => !seen.has(key)),
      split: [...splitViews],
      png: sheet.toDataURL('image/png'),
    };
  }, { id, views: VIEWS, size: VIEW_SIZE, minPieceShare: MIN_PIECE_SHARE });

  const file = join(outDir, `${id}.png`);
  writeFileSync(file, Buffer.from(review.png.slice(review.png.indexOf(',') + 1), 'base64'));
  const budgetOk = review.areas >= MIN_AREAS && review.areas <= MAX_AREAS;
  if (!budgetOk || review.hidden.length) failed = true;
  console.log(`${id}: ${review.areas} areas (${MIN_AREAS}-${MAX_AREAS}${budgetOk ? ', ok' : ', OUT OF BUDGET'}), ${review.details} details; sheet ${file}`);
  if (review.hidden.length) console.log(`  hidden from every view (fix: move it out or remove it): ${review.hidden.join(', ')}`);
  for (const [key, views] of review.split) console.log(`  shows as separate pieces in views ${views.join(', ')}: ${key} (a tap on one piece fills all; split the part if that would surprise a child)`);
}
await browser.close();
process.exit(failed ? 1 : 0);
