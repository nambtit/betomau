// Counts the colorable areas of drawings with the site's own area detection (assets/regions.js) and checks
// them against the per-level budgets in docs/drawing-guide.md: level 1 (age 2) at most 8 areas, level 2
// at most 20, level 3 at most 35. Areas under 200 square units (eye highlights, dots) are not counted;
// areas under 1500 square units (about 40 units across) are reported as small, since they are hard to
// color with a crayon. Prints one line per page and exits 1 when any page is over its budget.
// Usage: node tools/areas.mjs <dir-or-svg...>
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUDGETS = { 1: 8, 2: 20, 3: 35 };
const COUNTED = 200;
const SMALL = 1500;

const collect = path => (statSync(path).isDirectory()
  ? readdirSync(path).sort().flatMap(name => collect(join(path, name)))
  : path.endsWith('.svg') ? [path] : []);
const files = process.argv.slice(2).flatMap(collect);
if (!files.length) {
  console.error('usage: node tools/areas.mjs <dir-or-svg...>');
  process.exit(1);
}

const drawings = files.map(file => {
  const text = readFileSync(file, 'utf8');
  const tag = text.match(/<svg\b[^>]*>/)[0];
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
  const results = [];
  for (const inner of inners) {
    const map = await window.BCB_REGIONS.mapDrawing(inner);
    const sizes = map.areas().map(area => area.area).filter(size => size >= counted);
    results.push({ areas: sizes.length, small: sizes.filter(size => size < small).length });
  }
  return results;
}, { inners: drawings.map(d => d.inner), counted: COUNTED, small: SMALL });
await browser.close();

let over = 0;
drawings.forEach((drawing, i) => {
  const { areas, small } = counts[i];
  const budget = BUDGETS[drawing.level] ?? 0;
  const flag = areas > budget ? '  OVER BUDGET' : '';
  if (flag) over++;
  console.log(`${String(areas).padStart(3)}/${budget} areas, ${String(small).padStart(2)} small  level ${drawing.level}  ${drawing.slug}${flag}`);
});
console.log(`${drawings.length} page(s), ${over} over budget`);
process.exit(over ? 1 : 0);
