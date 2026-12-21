// Counts the colorable areas of drawings with the site's own area detection (assets/regions.js) and checks
// them against the per-level budgets in docs/drawing-guide.md: level 1 (age 2) at most 8 areas, level 2
// at most 20, level 3 at most 35. Areas under 200 square units (eye highlights, dots) are not counted;
// areas under 1500 square units (about 40 units across) are reported as small, since they are hard to
// color with a crayon. Prints one line per page and exits 1 when any page is over its budget.
// Usage: node tools/areas.ts <dir-or-svg...>
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUDGETS: Record<number, number> = { 1: 8, 2: 20, 3: 35 };
const COUNTED = 200;
const SMALL = 1500;

const collect = (path: string): string[] => (statSync(path).isDirectory()
  ? readdirSync(path).sort().flatMap(name => collect(join(path, name)))
  : path.endsWith('.svg') ? [path] : []);
const files = process.argv.slice(2).flatMap(collect);
if (!files.length) {
  console.error('usage: node tools/areas.ts <dir-or-svg...>');
  process.exit(1);
}

/** A page to measure: its file, slug, age level (0 when missing) and the markup inside its root <svg>. */
interface Drawing {
  file: string;
  slug: string;
  level: number;
  inner: string;
}

/** Counted areas of one drawing and how many of them are small. */
interface AreaCount {
  areas: number;
  small: number;
}

const drawings = files.map((file): Drawing => {
  const text = readFileSync(file, 'utf8');
  const tag = text.match(/<svg\b[^>]*>/)?.[0];
  if (!tag) throw new Error(`${file}: no <svg> root element`);
  return {
    file,
    slug: basename(file, '.svg'),
    level: Number(tag.match(/data-level="(\d)"/)?.[1] ?? 0),
    inner: text.slice(text.indexOf(tag) + tag.length, text.lastIndexOf('</svg>')),
  };
});

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>areas</title>');
await page.addScriptTag({ path: join(root, 'assets/regions.js') });
const counts = await page.evaluate(async ({ inners, counted, small }) => {
  const regions = window.BCB_REGIONS;
  if (!regions) throw new Error('assets/regions.js did not define BCB_REGIONS');
  const results: AreaCount[] = [];
  for (const inner of inners) {
    const map = await regions.mapDrawing(inner);
    const sizes = map.areas().map((area: { area: number }) => area.area).filter((size: number) => size >= counted);
    results.push({ areas: sizes.length, small: sizes.filter((size: number) => size < small).length });
  }
  return results;
}, { inners: drawings.map(d => d.inner), counted: COUNTED, small: SMALL });
await browser.close();

let over = 0;
drawings.forEach((drawing, i) => {
  const count = counts[i];
  if (!count) throw new Error(`${drawing.file}: no area count`);
  const { areas, small } = count;
  const budget = BUDGETS[drawing.level] ?? 0;
  const flag = areas > budget ? '  OVER BUDGET' : '';
  if (flag) over++;
  console.log(`${String(areas).padStart(3)}/${budget} areas, ${String(small).padStart(2)} small  level ${drawing.level}  ${drawing.slug}${flag}`);
});
console.log(`${drawings.length} page(s), ${over} over budget`);
process.exit(over ? 1 : 0);
