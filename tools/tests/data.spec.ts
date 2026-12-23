// Checks the committed site files without a browser: the catalog, the drawing bundles, the offline cache
// list and the drawing rules all agree with the SVG pages.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { modelEntries, modelThumbUrl } from '../../src/three-d/catalog.ts';

/** The globals the site's data scripts define on `window`. */
type ScriptWindow = Partial<Pick<Window, 'CATALOG' | 'BCB_DRAWINGS' | 'BCB_VERSION'>>;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runScript = (file: string, window: ScriptWindow = {}): ScriptWindow => {
  vm.runInNewContext(readFileSync(join(root, file), 'utf8'), { window });
  return window;
};
const { CATALOG } = runScript('catalog.js');
if (!CATALOG) throw new Error('catalog.js defines no window.CATALOG');

// The files the service worker (sw.js) downloads for offline use.
const cachedFiles = (): Set<string> => {
  const worker = readFileSync(join(root, 'sw.js'), 'utf8');
  return new Set<string>(JSON.parse(worker.match(/const FILES = (\[.*\]);/)?.[1] ?? '[]'));
};

test('every page follows the drawing guide', () => {
  execFileSync('node', [join(root, 'tools/validate.ts')], { stdio: 'pipe' });
});

test('every catalog page has its SVG file and its drawing in the topic bundle', () => {
  const window: ScriptWindow = {};
  for (const category of CATALOG.categories) runScript(`data/${category.id}.js`, window);
  const drawings = window.BCB_DRAWINGS ?? {};
  for (const page of CATALOG.pages) {
    const id = `${page.c}/${page.s}`;
    expect(existsSync(join(root, `pages/${id}.svg`)), id).toBe(true);
    expect(drawings[id], id).toContain('<');
  }
  expect(Object.keys(drawings)).toHaveLength(CATALOG.pages.length);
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
  const files = cachedFiles();
  const required = [
    'index.html', 'catalog.js', 'manifest.webmanifest', 'assets/app.js', 'assets/styles.css',
    'assets/font-data.js', 'assets/vendor/opentype.min.js', 'assets/pdf-vector.js', 'assets/regions.js',
    'assets/three-d.js', ...modelEntries.map(modelEntry => modelThumbUrl(modelEntry.id)),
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
    if (!page.b) throw new Error(`${id} has no ink bounding box`);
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
  if (!car?.b) throw new Error('vehicles/car has no ink bounding box');
  expect(car.b[2]).toBeGreaterThan(car.b[3]);
});

test('topics, booklets and festival pages carry search keywords', () => {
  for (const category of CATALOG.categories) expect(category.k?.length, category.id).toBeGreaterThan(0);
  const booklet = (id: string) => CATALOG.booklets.find(b => b.id === id);
  expect(booklet('tet')?.k).toContain('tết');
  expect(booklet('trung-thu')?.k).toContain('đèn lồng');
  expect(booklet('christmas')?.k).toContain('noel');
  expect(CATALOG.pages.find(page => page.s === 'den-ong-sao')?.k).toContain('đèn lồng');
});

test('the themed booklets include the festival, family, school and tracing books', () => {
  const ids = CATALOG.booklets.map(b => b.id);
  for (const id of ['tet', 'trung-thu', 'zodiac', 'vietnam', 'family', 'jobs', 'school', 'tracing-numbers', 'tracing-abc-vi', 'tracing-abc-en', 'handwriting-vi']) expect(ids).toContain(id);
  const pagesOf = (id: string) => CATALOG.booklets.find(b => b.id === id)?.pages;
  for (const id of ['holidays/mam-ngu-qua', 'holidays/cau-doi', 'holidays/cay-neu', 'food/banh-tet', 'fruits/buoi']) expect(pagesOf('tet')).toContain(id);
  for (const id of ['holidays/den-keo-quan', 'holidays/trong-lan', 'family/star-lantern-child', 'family/cuoi-banyan-tree']) expect(pagesOf('trung-thu')).toContain(id);
  expect(pagesOf('zodiac')).toHaveLength(12);
  expect(pagesOf('handwriting-vi')?.every(id => id.startsWith('tracing-handwriting-vi/'))).toBe(true);
});

test('the site version is a real local date-time, yyyymmddHHMM on a 24-hour clock, cached for offline use', () => {
  const script = readFileSync(join(root, 'assets/version.js'), 'utf8');
  expect(script).toMatch(/^\/\/ .*\nwindow\.BCB_VERSION = '\d{12}';\n$/);
  const version = runScript('assets/version.js').BCB_VERSION ?? '';
  expect(version).toMatch(/^\d{12}$/);
  const year = Number(version.slice(0, 4));
  const month = Number(version.slice(4, 6));
  const day = Number(version.slice(6, 8));
  const hour = Number(version.slice(8, 10));
  const minute = Number(version.slice(10, 12));
  expect(month, version).toBeGreaterThanOrEqual(1);
  expect(month, version).toBeLessThanOrEqual(12);
  // Day 0 of the next month is the last day of this one.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  expect(day, version).toBeGreaterThanOrEqual(1);
  expect(day, version).toBeLessThanOrEqual(daysInMonth);
  expect(hour, version).toBeLessThanOrEqual(23);
  expect(minute, version).toBeLessThanOrEqual(59);
  expect(cachedFiles().has('assets/version.js')).toBe(true);
});

test('stamping a malformed version fails and leaves assets/version.js unchanged', () => {
  const versionFile = join(root, 'assets/version.js');
  const before = readFileSync(versionFile, 'utf8');
  // Ten digits: yyyymmddHH without the minutes.
  const result = spawnSync('node', [join(root, 'tools/stamp-version.ts'), '2026010203'], { encoding: 'utf8' });
  expect(result.error).toBeUndefined();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain('yyyymmddHHMM');
  expect(readFileSync(versionFile, 'utf8')).toBe(before);
});
