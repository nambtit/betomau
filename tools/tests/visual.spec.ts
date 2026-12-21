// Visual regression: every drawing, grouped per topic into one image, and a few complete sheets are
// compared with approved reference images in visual.spec.ts-snapshots/. Runs in desktop Chromium only,
// so the references stay stable. After an intended change, review the new look and approve it with:
//   npx --prefix tools playwright test visual --update-snapshots
import { test, expect } from './helpers.ts';
import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

/** The globals the site's data scripts define on `window`. */
type ScriptWindow = Partial<Pick<Window, 'CATALOG' | 'BCB_DRAWINGS'>>;

/** A sheet to compare: its page id and the localStorage values it is drawn with, by key without the "bcb:" prefix. */
type SheetCase = [id: string, storage: Record<string, unknown>];

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const window: ScriptWindow = {};
vm.runInNewContext(readFileSync(join(root, 'catalog.js'), 'utf8'), { window });
const { CATALOG } = window;
if (!CATALOG) throw new Error('catalog.js defines no window.CATALOG');

test.use({ serviceWorkers: 'block' });

test.describe('visual regression', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chrome', 'reference images are made with desktop Chromium');
  });

  for (const category of CATALOG.categories) {
    test(`drawings: ${category.id}`, async ({ page }) => {
      const bundleWindow: ScriptWindow = {};
      vm.runInNewContext(readFileSync(join(root, `data/${category.id}.js`), 'utf8'), { window: bundleWindow });
      const drawings = bundleWindow.BCB_DRAWINGS ?? {};
      const tiles = CATALOG.pages.filter(p => p.c === category.id).map(p =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="120" height="120">${drawings[`${p.c}/${p.s}`]}</svg>`);
      await page.setViewportSize({ width: 1340, height: 400 });
      await page.setContent(`<body style="margin:0;background:#fff;display:flex;flex-wrap:wrap;gap:12px;padding:12px">${tiles.join('')}</body>`);
      await expect(page).toHaveScreenshot(`${category.id}.png`, { fullPage: true, maxDiffPixels: 30 });
    });
  }

  const sheetCases: SheetCase[] = [
    ['pets/kitten', { lang: 'vi' }],
    ['letters-vi/chu-a-breve', { lang: 'vi', settings: { labelLang: 'both', frame: 'stars', childName: 'Su Su' } }],
    ['numbers/number-5', { lang: 'en', settings: { labelStyle: 'dotted', frame: 'dashed' } }],
  ];
  for (const [id, settings] of sheetCases) {
    test(`sheet: ${id}`, async ({ page }) => {
      await page.addInitScript(values => {
        for (const [key, value] of Object.entries(values)) localStorage.setItem(`bcb:${key}`, JSON.stringify(value));
      }, settings);
      await page.setViewportSize({ width: 1400, height: 1000 });
      await page.goto(`./#/p/${id}`);
      await page.addStyleTag({ content: '.topbar, .toast { display: none !important; }' });
      const sheet = page.locator('#sheet > svg');
      await expect(sheet).toBeVisible();
      await expect(sheet).toHaveScreenshot(`sheet-${id.replace('/', '-')}.png`, { maxDiffPixels: 30 });
    });
  }
});
