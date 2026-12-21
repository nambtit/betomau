// Checks the committed site files without a browser: the catalog, the drawing bundles, the offline cache
// list and the drawing rules all agree with the SVG pages.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runScript = (file, window = {}) => {
  vm.runInNewContext(readFileSync(join(root, file), 'utf8'), { window });
  return window;
};
const { CATALOG } = runScript('catalog.js');

test('every page follows the drawing guide', () => {
  execFileSync('node', [join(root, 'tools/validate.mjs')], { stdio: 'pipe' });
});

test('every catalog page has its SVG file and its drawing in the topic bundle', () => {
  const window = {};
  for (const category of CATALOG.categories) runScript(`data/${category.id}.js`, window);
  for (const page of CATALOG.pages) {
    const id = `${page.c}/${page.s}`;
    expect(existsSync(join(root, `pages/${id}.svg`)), id).toBe(true);
    expect(window.BCB_DRAWINGS[id], id).toContain('<');
  }
  expect(Object.keys(window.BCB_DRAWINGS)).toHaveLength(CATALOG.pages.length);
});

test('topics, slugs, names and levels are consistent', () => {
  const svgCount = CATALOG.categories.reduce((sum, c) => sum + readdirSync(join(root, 'pages', c.id)).filter(f => f.endsWith('.svg')).length, 0);
  expect(CATALOG.pages).toHaveLength(svgCount);
  for (const category of CATALOG.categories) {
    expect(CATALOG.pages.filter(p => p.c === category.id), category.id).toHaveLength(category.count);
    expect(CATALOG.pages.some(p => p.c === category.id && p.s === category.cover), `${category.id} cover`).toBe(true);
  }
  const slugs = CATALOG.pages.map(p => p.s);
  expect(new Set(slugs).size).toBe(slugs.length);
  for (const page of CATALOG.pages) {
    expect(page.en.trim(), page.s).not.toBe('');
    expect(page.vi.trim(), page.s).not.toBe('');
    expect([1, 2, 3], page.s).toContain(page.l);
  }
});

test('the offline cache lists every file the site needs', () => {
  const worker = readFileSync(join(root, 'sw.js'), 'utf8');
  const files = new Set(JSON.parse(worker.match(/const FILES = (\[.*\]);/)[1]));
  const required = [
    'index.html', 'catalog.js', 'manifest.webmanifest', 'assets/app.js', 'assets/styles.css',
    'assets/font-data.js', 'assets/vendor/opentype.min.js', 'assets/pdf-vector.js', 'assets/regions.js',
    ...CATALOG.categories.map(c => `data/${c.id}.js`),
    ...CATALOG.pages.map(p => `pages/${p.c}/${p.s}.svg`),
  ];
  for (const file of required) expect(files.has(file), file).toBe(true);
  for (const file of files) if (file !== './') expect(existsSync(join(root, file)), file).toBe(true);
});

test('every page has an ink bounding box inside the canvas', () => {
  for (const page of CATALOG.pages) {
    const id = `${page.c}/${page.s}`;
    expect(page.b, id).toHaveLength(4);
    const [x, y, width, height] = page.b;
    expect(x, id).toBeGreaterThanOrEqual(0);
    expect(y, id).toBeGreaterThanOrEqual(0);
    expect(width, id).toBeGreaterThan(100);
    expect(height, id).toBeGreaterThan(100);
    expect(x + width, id).toBeLessThanOrEqual(800);
    expect(y + height, id).toBeLessThanOrEqual(800);
  }
  // A wide subject is wider than tall.
  const car = CATALOG.pages.find(page => page.c === 'vehicles' && page.s === 'car');
  expect(car.b[2]).toBeGreaterThan(car.b[3]);
});

test('topics, booklets and festival pages carry search keywords', () => {
  for (const category of CATALOG.categories) expect(category.k.length, category.id).toBeGreaterThan(0);
  const booklet = id => CATALOG.booklets.find(b => b.id === id);
  expect(booklet('tet').k).toContain('tết');
  expect(booklet('trung-thu').k).toContain('đèn lồng');
  expect(booklet('christmas').k).toContain('noel');
  expect(CATALOG.pages.find(page => page.s === 'den-ong-sao').k).toContain('đèn lồng');
});

test('the themed booklets include the festival, family, school and tracing books', () => {
  const ids = CATALOG.booklets.map(b => b.id);
  for (const id of ['tet', 'trung-thu', 'zodiac', 'vietnam', 'family', 'jobs', 'school', 'tracing-numbers', 'tracing-abc-vi', 'tracing-abc-en', 'handwriting-vi']) expect(ids).toContain(id);
  const pagesOf = id => CATALOG.booklets.find(b => b.id === id).pages;
  for (const id of ['holidays/mam-ngu-qua', 'holidays/cau-doi', 'holidays/cay-neu', 'food/banh-tet', 'fruits/buoi']) expect(pagesOf('tet')).toContain(id);
  for (const id of ['holidays/den-keo-quan', 'holidays/trong-lan', 'family/star-lantern-child', 'family/cuoi-banyan-tree']) expect(pagesOf('trung-thu')).toContain(id);
  expect(pagesOf('zodiac')).toHaveLength(12);
  expect(pagesOf('handwriting-vi').every(id => id.startsWith('tracing-handwriting-vi/'))).toBe(true);
});
