// 3D coloring: the home card and gallery, tap-to-fill on the turning model (taps fill, drags and pinches
// turn and zoom), eyes, undo and redo, saved colors, area budgets, kid mode, printing, offline use, the
// idle turn and reduced motion, and the 3D colors in the storage policy and on the Settings page.
// Parts are found on screen through the editor's test hook window.BCB_3D_TEST.
import type { Page } from '@playwright/test';
import { test, expect, seed, boxOf, viewportOf, stubPrint, downloadBytes, readPngSize, expectPanelFitsScreen } from './helpers.ts';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { modelEntries } from '../../src/three-d/catalog.ts';
import type { PartInfo } from '../../src/three-d/api.ts';

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fileUrl = (hash: string) => `${pathToFileURL(resolve(siteRoot, 'index.html')).href}${hash}`;

/** A part's saved colors: '#rrggbb' by part key. */
type PartColors = Record<string, string>;

// Opens the 3D editor of a model and waits until its stage shows the model.
async function openModel(page: Page, id: string, url = `./#/3d/${id}`): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
}

// A client point well inside a part as it shows now; fails the test when the part does not show.
async function partPoint(page: Page, key: string): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(partKey => window.BCB_3D_TEST?.partPoint(partKey) ?? null, key);
  if (!point) throw new Error(`the part ${key} does not show`);
  return point;
}

const shownParts = (page: Page): Promise<PartInfo[]> => page.evaluate(() => window.BCB_3D_TEST?.parts() ?? []);
const orbit = (page: Page) => page.evaluate(() => window.BCB_3D_TEST?.orbit() ?? { yaw: NaN, pitch: NaN, zoom: NaN });

// The saved colors of a model ("bcb:fills3d:<id>"), {} when none.
const savedColors = (page: Page, id: string): Promise<PartColors> => page.evaluate(modelId =>
  JSON.parse(localStorage.getItem(`bcb:fills3d:${modelId}`) ?? 'null')?.f ?? {}, id);

const pickColor = (page: Page, color: string) => page.locator(`.three-d-editor .palette [data-color="${color}"]`).click();

// Picks a color, then taps the middle of a part with the mouse, with the whole stage in view and the page
// no longer moving (picking a swatch may scroll it).
async function fill(page: Page, key: string, color: string): Promise<void> {
  await pickColor(page, color);
  await page.locator('#stage3d').scrollIntoViewIfNeeded();
  let point = await partPoint(page, key);
  await expect.poll(async () => {
    const previous = point;
    await page.waitForTimeout(50);
    point = await partPoint(page, key);
    return previous.x === point.x && previous.y === point.y;
  }).toBe(true);
  await page.mouse.click(point.x, point.y);
}

// Leaves kid mode the way a grown-up does: Escape opens the check (repeated, because in full screen the
// browser takes the first one), then the named number is tapped.
async function leaveKidMode(page: Page): Promise<void> {
  await expect.poll(async () => {
    if (!(await page.locator('.kid-gate').isVisible())) await page.keyboard.press('Escape');
    return page.locator('.kid-gate').isVisible();
  }).toBe(true);
  const title = await page.locator('#kid-gate-title').textContent();
  await page.locator(`.kid-gate [data-gate="${title?.match(/\d/)?.[0]}"]`).click();
  await expect(page.locator('.kid-mode')).toHaveCount(0);
}

// The service worker's one-time "saved for offline use" message is not wanted here; offline use through
// the service worker has its own test below.
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.describe('3D coloring', () => {
  test('the home card opens the 3D gallery, which lists every model with its picture', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    const card = page.locator('.three-d-card');
    await expect(card).toContainText('Tô màu 3D');
    await card.click();
    await expect(page).toHaveURL(/#\/3d$/);
    const cards = page.locator('.model-card');
    await expect(cards).toHaveCount(modelEntries.length);
    await expect(cards.first()).toContainText('Con bò');
    for (const image of await cards.locator('img').all()) {
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth === 360)).toBe(true);
    }
    await cards.filter({ hasText: 'Ngôi nhà' }).click();
    await expect(page).toHaveURL(/#\/3d\/house$/);
    await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
    await expect(page.locator('.editor-head h1')).toContainText('Ngôi nhà');
  });

  test('the 3D script loads on a 3D model only, not on the other pages or the 3D gallery', async ({ page }) => {
    const threeDScript = () => page.evaluate(() => [...document.scripts].some(script => script.src.endsWith('assets/three-d.js')));
    await page.goto('./');
    await expect(page.locator('.three-d-card')).toBeVisible();
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.goto('./#/3d');
    await expect(page.locator('.model-card')).toHaveCount(modelEntries.length);
    expect(await threeDScript()).toBe(false);
    expect(await page.evaluate(() => window.BCB_3D)).toBeUndefined();
    await openModel(page, 'cow');
    expect(await threeDScript()).toBe(true);
  });

  test('an unknown model opens the 3D gallery', async ({ page }) => {
    await page.goto('./#/3d/dragon');
    await expect(page).toHaveURL(/#\/3d$/);
    await expect(page.locator('.model-card')).toHaveCount(modelEntries.length);
  });

  test('a tap fills the part under it, and the colors are saved and shown again', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await openModel(page, 'cow');
    await fill(page, 'head', '#ff4d4d');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ head: '#ff4d4d' });
    await expect(page.locator('#status')).toHaveText('Head colored Red');
    await fill(page, 'body', '#3a86ff');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ head: '#ff4d4d', body: '#3a86ff' });

    await page.reload();
    await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
    await page.locator('.part-list > summary').click();
    await expect(page.locator('[data-part="head"] .dot')).toHaveCSS('background-color', 'rgb(255, 77, 77)');
    await expect(page.locator('[data-part="body"] .dot')).toHaveCSS('background-color', 'rgb(58, 134, 255)');
    // Colors are kept per model.
    await openModel(page, 'cat');
    expect(await savedColors(page, 'cat')).toEqual({});
    // Switching the language redraws the editor with the same colors.
    await openModel(page, 'cow');
    await page.locator('[data-lang="vi"]').click();
    await page.waitForFunction(() => window.BCB_3D_TEST !== undefined);
    await expect(page.locator('.editor-head h1')).toContainText('Con bò');
    await page.locator('.part-list > summary').click();
    await expect(page.locator('[data-part="head"]')).toContainText('Đầu');
    await expect(page.locator('[data-part="head"] .dot')).toHaveCSS('background-color', 'rgb(255, 77, 77)');
  });

  test('the eyeball, the dark pupil and the white shine each fill only themselves', async ({ page }) => {
    await openModel(page, 'cow');
    // Closer, so the small shine is easy to hit.
    await page.locator('[data-turn="in"]').click();
    await page.locator('[data-turn="in"]').click();
    const parts = await shownParts(page);
    expect(parts.find(part => part.key === 'pupil-r')?.base).toBe('#222222');
    expect(parts.find(part => part.key === 'shine-r')).toMatchObject({ base: '#ffffff', detail: true });
    expect(parts.find(part => part.key === 'eye-r')).toMatchObject({ base: '#ffffff', detail: false });

    await fill(page, 'eye-r', '#2fbf71');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ 'eye-r': '#2fbf71' });
    await fill(page, 'pupil-r', '#8e5cf7');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ 'eye-r': '#2fbf71', 'pupil-r': '#8e5cf7' });
    await fill(page, 'shine-r', '#ffd93d');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ 'eye-r': '#2fbf71', 'pupil-r': '#8e5cf7', 'shine-r': '#ffd93d' });
    // The eraser gives the pupil back its dark base color.
    await fill(page, 'pupil-r', '#ffffff');
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ 'eye-r': '#2fbf71', 'shine-r': '#ffd93d' });
    await page.locator('.part-list > summary').click();
    await expect(page.locator('[data-part="pupil-r"] .dot')).toHaveCSS('background-color', 'rgb(34, 34, 34)');
  });

  test('a drag turns the model and does not fill; a tap with a tiny wobble still fills', async ({ page }) => {
    await openModel(page, 'cow');
    await pickColor(page, '#3a86ff');
    await page.locator('#stage3d').scrollIntoViewIfNeeded();
    const body = await partPoint(page, 'body');
    const yawBefore = (await orbit(page)).yaw;
    await page.mouse.move(body.x - 120, body.y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(body.x - 120 + i * 10, body.y);
    await page.mouse.up();
    const yawAfter = (await orbit(page)).yaw;
    expect(Math.abs(yawAfter - yawBefore)).toBeGreaterThan(0.2);
    await page.waitForTimeout(200);
    expect(await savedColors(page, 'cow')).toEqual({});

    const point = await partPoint(page, 'body');
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.mouse.move(point.x + 3, point.y + 2);
    await page.mouse.up();
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ body: '#3a86ff' });
  });

  test('a two-finger pinch zooms and does not fill', async ({ page }) => {
    await openModel(page, 'cow');
    await pickColor(page, '#ff9f1c');
    const muzzle = await partPoint(page, 'muzzle');
    const zoomBefore = (await orbit(page)).zoom;
    await page.evaluate(({ x, y }) => {
      const canvas = document.getElementById('view3d');
      if (!canvas) throw new Error('no 3D canvas');
      const fire = (type: string, pointerId: number, clientX: number) => canvas.dispatchEvent(new PointerEvent(type,
        { pointerId, pointerType: 'touch', clientX, clientY: y, bubbles: true, isPrimary: pointerId === 21 }));
      fire('pointerdown', 21, x - 20);
      fire('pointerdown', 22, x + 20);
      for (let i = 1; i <= 10; i++) {
        fire('pointermove', 21, x - 20 - i * 6);
        fire('pointermove', 22, x + 20 + i * 6);
      }
      fire('pointerup', 22, x + 80);
      fire('pointerup', 21, x - 80);
    }, muzzle);
    expect((await orbit(page)).zoom).toBeGreaterThan(zoomBefore * 1.5);
    await page.waitForTimeout(200);
    expect(await savedColors(page, 'cow')).toEqual({});
  });

  test('undo and redo step through the fills; clearing can be undone', async ({ page }) => {
    await openModel(page, 'car');
    await fill(page, 'body', '#ff4d4d');
    await expect.poll(() => savedColors(page, 'car')).toEqual({ body: '#ff4d4d' });
    await fill(page, 'cabin', '#ffd93d');
    await expect.poll(() => savedColors(page, 'car')).toEqual({ body: '#ff4d4d', cabin: '#ffd93d' });
    await page.locator('[data-action="undo"]').click();
    await expect.poll(() => savedColors(page, 'car')).toEqual({ body: '#ff4d4d' });
    await page.locator('[data-action="redo"]').click();
    await expect.poll(() => savedColors(page, 'car')).toEqual({ body: '#ff4d4d', cabin: '#ffd93d' });
    await page.locator('[data-action="clear"]').click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('bcb:fills3d:car'))).toBeNull();
    await page.locator('[data-action="undo"]').click();
    await expect.poll(() => savedColors(page, 'car')).toEqual({ body: '#ff4d4d', cabin: '#ffd93d' });
  });

  test('the arrow keys and the buttons turn and zoom the model; the part list fills without pointing', async ({ page }) => {
    await openModel(page, 'house');
    const start = await orbit(page);
    await page.locator('#view3d').focus();
    await page.keyboard.press('ArrowRight');
    expect((await orbit(page)).yaw).toBeCloseTo(start.yaw + Math.PI / 12, 5);
    await page.keyboard.press('+');
    expect((await orbit(page)).zoom).toBeCloseTo(start.zoom * 1.15, 5);
    await page.locator('[data-turn="left"]').click();
    expect((await orbit(page)).yaw).toBeCloseTo(start.yaw + Math.PI / 12 - Math.PI / 6, 5);
    await page.locator('[data-turn="out"]').click();
    expect((await orbit(page)).zoom).toBeCloseTo((start.zoom * 1.15) / 1.2, 5);

    await pickColor(page, '#8bd346');
    await page.locator('.part-list > summary').click();
    await page.locator('[data-part="grass"]').click();
    await expect.poll(() => savedColors(page, 'house')).toEqual({ grass: '#8bd346' });
  });

  test('every model uses its detailed parts within the age-4 budget of 35 areas, each part named', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    for (const modelEntry of modelEntries) {
      await openModel(page, modelEntry.id);
      const parts = await shownParts(page);
      const areas = parts.filter(part => !part.detail).length;
      expect(areas, modelEntry.id).toBeLessThanOrEqual(35);
      expect(areas, modelEntry.id).toBeGreaterThanOrEqual(20);
      for (const part of parts) {
        expect(part.vi, `${modelEntry.id} ${part.key}`).not.toBe(part.key);
        expect(part.en, `${modelEntry.id} ${part.key}`).not.toBe(part.key);
      }
      // One level only: no level or detail choice.
      await expect(page.locator('.three-d-editor [data-level]')).toHaveCount(0);
      // Every eye has a white eyeball, a dark pupil and a white shine that is a detail.
      for (const part of parts.filter(partInfo => partInfo.key.startsWith('pupil-'))) {
        expect(part.base, `${modelEntry.id} ${part.key}`).toBe('#222222');
        const shine = parts.find(partInfo => partInfo.key === part.key.replace('pupil-', 'shine-'));
        expect(shine, `${modelEntry.id} ${part.key}`).toMatchObject({ detail: true, base: '#ffffff' });
      }
    }
  });

  test('kid mode shows the whole stage and the palette, colors the model and keeps the colors', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await openModel(page, 'cat');
    await page.locator('[data-action="kid-mode"]').click();
    const overlay = page.locator('.kid-mode');
    await expect(overlay).toBeVisible();
    await expect(overlay.locator('#stage3d')).toBeVisible();
    await expect(overlay.locator('.stage-tools')).toBeHidden();
    const viewport = viewportOf(page);
    await expect.poll(async () => (await boxOf(overlay.locator('#stage3d'))).width).toBeGreaterThan(150);
    const stage = await boxOf(overlay.locator('#stage3d'));
    const bar = await boxOf(overlay.locator('.kid-bar'));
    expect(stage.x).toBeGreaterThanOrEqual(0);
    expect(stage.y).toBeGreaterThanOrEqual(0);
    expect(stage.x + stage.width).toBeLessThanOrEqual(viewport.width + 0.5);
    expect(stage.y + stage.height).toBeLessThanOrEqual(bar.y + 0.5);
    const swatches = overlay.locator('.kid-palette .swatch');
    await expect(swatches).toHaveCount(24);
    for (const swatch of await swatches.all()) await expect(swatch).toBeInViewport({ ratio: 0.95 });

    await overlay.locator('[data-color="#ff9f1c"]').click();
    const head = await partPoint(page, 'head');
    await page.mouse.click(head.x, head.y);
    await expect.poll(() => savedColors(page, 'cat')).toEqual({ head: '#ff9f1c' });
    await overlay.locator('[data-kid="undo"]').click();
    await expect.poll(() => savedColors(page, 'cat')).toEqual({});
    await overlay.locator('[data-kid="redo"]').click();
    await expect.poll(() => savedColors(page, 'cat')).toEqual({ head: '#ff9f1c' });
    await leaveKidMode(page);
    await expect(page.locator('.three-d-editor #stage3d')).toBeVisible();
    // The editor's palette shows the color picked in kid mode, and taps still fill.
    await expect(page.locator('.three-d-editor .palette [data-color="#ff9f1c"]')).toHaveAttribute('aria-pressed', 'true');
    await fill(page, 'body', '#3a86ff');
    await expect.poll(() => savedColors(page, 'cat')).toEqual({ head: '#ff9f1c', body: '#3a86ff' });
  });

  test('printing sends an A4 sheet with the line drawing; the sheet PNG is A4 or Letter at 300 dpi', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi' });
    await openModel(page, 'cow');
    await page.locator('#tab-print').click();
    await page.locator('[data-action="print"]').click();
    const frame = await (await page.waitForSelector('#print-frame', { state: 'attached' })).contentFrame();
    if (!frame) throw new Error('the print frame has no document');
    await expect.poll(() => frame.evaluate(() => window.__printCalls)).toBe(1);
    const sheet = await frame.evaluate(() => {
      const svg = document.querySelector('.sheet > svg');
      return { viewBox: svg?.getAttribute('viewBox'), page: svg?.getAttribute('data-page'), image: svg?.querySelector('[data-colorable="drawing"] image')?.getAttribute('href')?.slice(0, 22) };
    });
    expect(sheet).toEqual({ viewBox: '0 0 2100 2970', page: '3d/cow', image: 'data:image/png;base64,' });

    const sheetPng = await downloadBytes(page, page.locator('[data-action="png"]'));
    expect(sheetPng.name).toBe('cow-3d.png');
    expect(readPngSize(sheetPng.bytes)).toEqual([2480, 3508]);
    const colored = await downloadBytes(page, page.locator('[data-action="colored"]'));
    expect(colored.name).toBe('cow-3d-colored.png');
    expect(readPngSize(colored.bytes)).toEqual([2048, 2048]);

    await page.locator('#tab-custom').click();
    await page.locator('#tabpanel-custom [data-setting="paper"] [data-value="letter"]').click();
    await page.locator('#tab-print').click();
    const letterPng = await downloadBytes(page, page.locator('[data-action="png"]'));
    expect(readPngSize(letterPng.bytes)).toEqual([2550, 3300]);
  });

  test('works opened straight from disk', async ({ page }) => {
    await openModel(page, 'cat', fileUrl('#/3d/cat'));
    await fill(page, 'body', '#ff7eb6');
    await expect.poll(() => savedColors(page, 'cat')).toEqual({ body: '#ff7eb6' });
    await page.goto(fileUrl('#/3d'));
    for (const image of await page.locator('.model-card img').all()) {
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
  });

  test('moving between models many times keeps working (each editor frees its WebGL context)', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await openModel(page, 'cow');
    for (let i = 0; i < 18; i++) {
      await page.locator('.editor-head a[aria-label="Next model"]').click();
      await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
    }
    await expect(page).toHaveURL(/#\/3d\/house$/);
    await fill(page, 'roof', '#ff4d4d');
    await expect.poll(() => savedColors(page, 'house')).toEqual({ roof: '#ff4d4d' });
  });

  test('the canvas shows keyboard focus, and controls are at least 44 px', async ({ page, browserName }) => {
    await openModel(page, 'cow');
    if (browserName !== 'webkit') {
      // WebKit only shows keyboard focus on controls reached with the Tab key.
      await page.keyboard.press('Shift');
      await page.locator('#view3d').focus();
      await expect.poll(() => page.locator('#view3d').evaluate(element => getComputedStyle(element).outlineStyle)).toBe('solid');
    }
    await page.locator('.part-list > summary').click();
    const tabSelectors: Array<[string, string[]]> = [
      ['color', ['.stage-tools button', '.tabs [role="tab"]', '.three-d-editor .palette .swatch', '.color-steps .btn', '.view-options .switch-row', '.part-button']],
      ['print', ['.action-bar .btn', '.format-links .btn-link']],
      ['custom', ['#tabpanel-custom .switch-row', '#tabpanel-custom .seg button']],
    ];
    for (const [tab, selectors] of tabSelectors) {
      await page.locator(`#tab-${tab}`).click();
      for (const selector of selectors) {
        const elements = (await page.locator(selector).all()).slice(0, 6);
        expect(elements.length, selector).toBeGreaterThan(0);
        for (const element of elements) {
          const box = await boxOf(element);
          expect(Math.round(box.height), selector).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });

  test('with reduced motion the model never turns by itself, and the idle turn cannot be switched on', async ({ page }) => {
    await openModel(page, 'car');
    const start = await orbit(page);
    await page.waitForTimeout(6500);
    expect((await orbit(page)).yaw).toBe(start.yaw);
    await expect(page.locator('[data-view-option="auto-turn"]')).toBeDisabled();
    await expect(page.locator('[data-view-option="auto-turn"]')).not.toBeChecked();
  });
});

// The tabs of the open editor's panel: id, controlled panel, label and number of icons of each.
const panelTabs = (page: Page) => page.locator('.panel-box [role="tablist"] [role="tab"]').evaluateAll(tabs => tabs.map(tab =>
  ({ id: tab.id, controls: tab.getAttribute('aria-controls'), label: tab.textContent?.trim(), icons: tab.querySelectorAll('svg').length })));

// The class names of the direct children of an element, in order.
const childClasses = (page: Page, selector: string) => page.locator(selector).evaluate(element => [...element.children].map(child => child.className));

// The sheet option controls of the open editor's customize tab, as [attribute, value] in order.
const sheetOptionControls = (page: Page) => page.locator('#tabpanel-custom').locator('[data-toggle], [data-text], [data-setting]').evaluateAll(elements => elements.map(element => {
  const name = ['data-toggle', 'data-text', 'data-setting'].find(attribute => element.hasAttribute(attribute)) ?? '';
  return [name, element.getAttribute(name)];
}));

// Opens the 2D editor of the cow drawing and waits for its sheet.
async function openCowPage(page: Page): Promise<void> {
  await page.goto('./#/p/farm-animals/cow');
  await expect(page.locator('#sheet > svg')).toBeVisible();
}

test.describe('3D editor panel, the same as the 2D editor panel', () => {
  test('has the tabs of the 2D editor, opening on the color tab', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await openCowPage(page);
    const pageTabs = await panelTabs(page);
    expect(pageTabs).toEqual([
      { id: 'tab-print', controls: 'tabpanel-print', label: 'In', icons: 1 },
      { id: 'tab-color', controls: 'tabpanel-color', label: 'Tô màu', icons: 1 },
      { id: 'tab-custom', controls: 'tabpanel-custom', label: 'Tùy chỉnh', icons: 1 },
    ]);
    await openModel(page, 'cow');
    expect(await panelTabs(page)).toEqual(pageTabs);
    await expect(page.locator('.panel > .box')).toHaveCount(1);
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tabpanel-color')).toBeVisible();
    await expect(page.locator('#tabpanel-print')).toBeHidden();
    await expect(page.locator('#tabpanel-custom')).toBeHidden();
    // The open tab lasts for this visit.
    await page.locator('#tab-custom').click();
    await page.reload();
    await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
    await expect(page.locator('#tab-custom')).toHaveAttribute('aria-selected', 'true');
    // A fill on the model opens the color tab, as a tap on the 2D sheet does.
    await page.locator('#stage3d').scrollIntoViewIfNeeded();
    const head = await partPoint(page, 'head');
    await page.mouse.click(head.x, head.y);
    await expect.poll(() => savedColors(page, 'cow')).toEqual({ head: '#ff4d4d' });
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'true');
  });

  test('holds the components of the 2D panel in the same tabs', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await openCowPage(page);
    const pageColorParts = await childClasses(page, '#tabpanel-color');
    const pageKidButton = await page.locator('#tabpanel-color [data-action="kid-mode"]').getAttribute('class');
    await page.locator('#tab-custom').click();
    const pageOptions = await sheetOptionControls(page);

    await openModel(page, 'cow');
    // Color: kid mode, hint, palette and coloring steps as on the 2D panel, then the view switches and the
    // closed part list.
    expect(pageColorParts).toEqual(['row', 'hint', 'palette', 'row color-steps']);
    expect(await childClasses(page, '#tabpanel-color')).toEqual([...pageColorParts, 'opt view-options', 'part-list']);
    await expect(page.locator('#tabpanel-color [data-action="kid-mode"]')).toHaveAttribute('class', pageKidButton ?? '');
    expect(await page.locator('#tabpanel-color .color-steps [data-action]').evaluateAll(buttons => buttons.map(button => button.getAttribute('data-action')))).toEqual(['undo', 'redo', 'clear']);
    await expect(page.locator('#tabpanel-color .palette .swatch')).toHaveCount(33);
    await expect(page.locator('#tabpanel-color .view-options .opt-title .switch-row [role="switch"]')).toHaveCount(2);
    expect(await page.locator('#tabpanel-color .part-list').evaluate((details: HTMLDetailsElement) => details.open)).toBe(false);

    // Print: the print bar with the one big print button, and the downloads as format links, no hints.
    await page.locator('#tab-print').click();
    expect(await childClasses(page, '#tabpanel-print')).toEqual(['', 'format-links']);
    await expect(page.locator('#tabpanel-print > #print-slot > .action-bar > [data-action="print"].btn-big')).toBeVisible();
    await expect(page.locator('#tabpanel-print .format-links > span')).toHaveText('Định dạng khác:');
    expect(await page.locator('#tabpanel-print .format-links .btn-link').evaluateAll(links => links.map(link => link.getAttribute('data-action')))).toEqual(['png', 'colored']);

    // Customize: the sheet options of the 2D editor, with the child's name field.
    await page.locator('#tab-custom').click();
    expect(await sheetOptionControls(page)).toEqual(pageOptions);
    await expect(page.locator('#tabpanel-custom #name-slot [data-text="childName"]')).toBeVisible();
    await expect(page.locator('#tabpanel-custom [data-action="reset"]')).toBeVisible();
  });

  test('arrow keys move between tabs and do not change the model', async ({ page }) => {
    await openModel(page, 'cow');
    const start = await orbit(page);
    await page.locator('#tab-color').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-custom')).toBeFocused();
    await expect(page.locator('#tab-custom')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-print')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#tab-custom')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(page.locator('#tab-print')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.locator('#tab-custom')).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/#\/3d\/cow$/);
    expect(await orbit(page)).toEqual(start);
  });

  test('the panel box has the width and position of the 2D panel box', async ({ page }) => {
    for (const width of [1280, 900]) {
      await page.setViewportSize({ width, height: 900 });
      await openCowPage(page);
      const pageBox = await boxOf(page.locator('.panel-box'));
      await openModel(page, 'cow');
      const modelBox = await boxOf(page.locator('.panel-box'));
      const stage = await boxOf(page.locator('#stage3d'));
      expect(Math.abs(modelBox.x - pageBox.x), `x at ${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(modelBox.width - pageBox.width), `width at ${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(modelBox.y - pageBox.y), `y at ${width}`).toBeLessThanOrEqual(1);
      expect(modelBox.x).toBeGreaterThanOrEqual(stage.x + stage.width);
    }
  });
});

test.describe('3D editor panel on phones', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('sits below the stage with the print bar fixed to the bottom, as on the 2D editor', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await openCowPage(page);
    const pageBar = page.locator('#sticky-slot > .action-bar');
    await expect(pageBar).toHaveCount(1);
    const pageBarBox = await boxOf(pageBar);

    await openModel(page, 'cow');
    const stage = await boxOf(page.locator('#stage3d'));
    const panel = await boxOf(page.locator('.panel-box'));
    expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height);
    expect(Math.abs(panel.x - stage.x)).toBeLessThanOrEqual(stage.width);
    // The child's name field sits under the stage, as under the 2D sheet.
    await expect(page.locator('#quick-name [data-text="childName"]')).toHaveCount(1);

    const bar = page.locator('#sticky-slot > .action-bar');
    await expect(bar).toHaveCount(1);
    expect(await bar.evaluate(element => getComputedStyle(element).position)).toBe('fixed');
    const barBox = await boxOf(bar);
    expect(Math.abs(barBox.y + barBox.height - (pageBarBox.y + pageBarBox.height))).toBeLessThanOrEqual(1);
    expect(Math.abs(barBox.x - pageBarBox.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(barBox.width - pageBarBox.width)).toBeLessThanOrEqual(1);
    // The print bar stays on screen whichever tab is open.
    for (const tab of ['print', 'color', 'custom']) {
      await page.locator(`#tab-${tab}`).click();
      await expect(bar.locator('[data-action="print"]')).toBeInViewport();
    }
  });

  test('the whole palette is on the screen', async ({ page }) => {
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await openModel(page, 'cow');
      const swatches = page.locator('#tabpanel-color .palette .swatch');
      await expect(swatches).toHaveCount(33);
      await swatches.first().scrollIntoViewIfNeeded();
      for (const swatch of await swatches.all()) {
        const box = await boxOf(swatch);
        expect(box.x, `width ${width}`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `width ${width}`).toBeLessThanOrEqual(width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
});

test.describe('3D coloring without reduced motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the model turns by itself after a few idle seconds, unless the idle turn is switched off', async ({ page }) => {
    await openModel(page, 'car');
    const start = await orbit(page);
    await expect.poll(async () => (await orbit(page)).yaw, { timeout: 15_000 }).toBeGreaterThan(start.yaw + 0.05);
    await page.locator('.view-options .switch-row').filter({ has: page.locator('[data-view-option="auto-turn"]') }).click();
    await expect(page.locator('[data-view-option="auto-turn"]')).not.toBeChecked();
    const stopped = await orbit(page);
    await page.waitForTimeout(6500);
    expect((await orbit(page)).yaw).toBe(stopped.yaw);
  });
});

test.describe('3D colors in the storage policy', () => {
  test('start-up keeps the colors of 3D models and drops those of unknown models', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"en"');
      localStorage.setItem('bcb:fills3d:cow', JSON.stringify({ t: 2000, f: { head: '#ff4d4d', body: 'not-a-color' } }));
      localStorage.setItem('bcb:fills3d:house', JSON.stringify({ t: 1000, f: { roof: '#a3202a' } }));
      localStorage.setItem('bcb:fills3d:dragon', JSON.stringify({ t: 3000, f: { wing: '#ff4d4d' } }));
      localStorage.setItem('bcb:fills3d:cat', 'null');
    });
    await page.goto('./#/settings');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('bcb:fills3d:')).sort());
    expect(keys).toEqual(['bcb:fills3d:cow', 'bcb:fills3d:house']);

    const section = page.locator('section[aria-labelledby="set-colors3d"]');
    await expect(section.locator('h3')).toContainText('Colored 3D models');
    const tiles = section.locator('.data-tile');
    await expect(tiles).toHaveCount(2);
    await expect(tiles.first()).toHaveAttribute('data-colored3d', 'cow');
    await expect(page.locator('.data-table tr').filter({ hasText: 'Colored 3D models' }).locator('td')).not.toHaveText('0 B');
    await tiles.first().getByRole('link', { name: 'Open', exact: true }).click();
    await expect(page).toHaveURL(/#\/3d\/cow$/);
    await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
    // A stored value that is not a palette color is not shown.
    await page.locator('.part-list > summary').click();
    await expect(page.locator('[data-part="body"] .dot')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    await page.goto('./#/settings');
    await page.locator('[data-act="clear-colors3d"][data-id="house"]').click();
    await expect(tiles).toHaveCount(1);
    await page.locator('[data-act="clear-all-colors3d"]').click();
    await expect(section).toContainText('No 3D model has been colored yet.');
    expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('bcb:fills3d:')))).toEqual([]);
  });
});

test.describe('3D coloring offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('a 3D model opens without internet after the first visit', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only');
    await page.goto('./');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
    await context.setOffline(true);
    await openModel(page, 'house');
    await fill(page, 'roof', '#ff4d4d');
    await expect.poll(() => savedColors(page, 'house')).toEqual({ roof: '#ff4d4d' });
  });
});

/** Position and size of an element in page pixels. */
type Box = Awaited<ReturnType<typeof boxOf>>;

// Whether two boxes share any area.
const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// Where the turn and zoom buttons sit: in a column at the stage's right, or in a row under it.
type ToolsPlace = 'side' | 'below';

// Checks the 3D stage with the page at its top: the stage and its turn and zoom buttons are inside the
// viewport and end above `bottom`; the buttons sit at `place`, centered on the stage (within 8 px) and
// clear of the canvas; the stage uses at least 85% of its column's width or of the height left for it.
async function expectStageFits(page: Page, bottom: number, place: ToolsPlace, label: string): Promise<void> {
  const viewport = viewportOf(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const stage = await boxOf(page.locator('#stage3d'));
  const canvas = await boxOf(page.locator('#view3d'));
  const tools = await boxOf(page.locator('.stage-tools'));
  const column = await boxOf(page.locator('.stage-col'));
  for (const [name, box] of [['stage', stage], ['tools', tools]] as const) {
    expect(box.x, `${label}: ${name} left`).toBeGreaterThanOrEqual(0);
    expect(box.y, `${label}: ${name} top`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${label}: ${name} right`).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height, `${label}: ${name} bottom`).toBeLessThanOrEqual(bottom);
  }
  expect(overlaps(tools, canvas), `${label}: tools over the canvas`).toBe(false);
  if (place === 'side') {
    expect(tools.x, `${label}: tools at the right`).toBeGreaterThanOrEqual(stage.x + stage.width);
    expect(Math.abs(tools.y + tools.height / 2 - (stage.y + stage.height / 2)), `${label}: tools centered`).toBeLessThanOrEqual(8);
    expect(tools.height, `${label}: tools in a column`).toBeGreaterThan(tools.width);
  } else {
    expect(tools.y, `${label}: tools below`).toBeGreaterThanOrEqual(stage.y + stage.height);
    expect(Math.abs(tools.x + tools.width / 2 - (stage.x + stage.width / 2)), `${label}: tools centered`).toBeLessThanOrEqual(8);
    expect(tools.width, `${label}: tools in a row`).toBeGreaterThan(tools.height);
  }
  const heightRoom = bottom - stage.y - (place === 'below' ? tools.height : 0);
  expect(Math.max(stage.width / column.width, stage.height / heightRoom), `${label}: stage size`).toBeGreaterThanOrEqual(0.85);
}

// Zooms the model in with `zoomIn` until the zoom stops growing; returns the final zoom.
async function zoomInFully(page: Page, zoomIn: () => Promise<void>): Promise<number> {
  let zoom = (await orbit(page)).zoom;
  for (let i = 0; i < 20; i++) {
    await zoomIn();
    const next = (await orbit(page)).zoom;
    if (next === zoom) break;
    zoom = next;
  }
  return zoom;
}

test.describe('3D editor on the screen', () => {
  test('on desktops and tablets the stage, its buttons and the panel fit the screen, the panel scrolls inside', async ({ page }) => {
    const cases: Array<[{ width: number; height: number }, ToolsPlace]> = [
      [{ width: 1280, height: 720 }, 'side'],
      [{ width: 1440, height: 900 }, 'side'],
      // A landscape tablet: under the browser's bars the column is wider than tall; without them it is not.
      [{ width: 1024, height: 690 }, 'side'],
      [{ width: 1024, height: 768 }, 'below'],
      [{ width: 768, height: 1024 }, 'below'],
    ];
    for (const [viewport, place] of cases) {
      const label = `${viewport.width}x${viewport.height}`;
      await page.setViewportSize(viewport);
      await openModel(page, 'cow');
      await expectStageFits(page, viewport.height, place, label);
      for (const tab of ['color', 'print', 'custom'] as const) {
        await page.locator(`#tab-${tab}`).click();
        await expectPanelFitsScreen(page, `${label} ${tab}`);
      }
      await page.locator('#tab-color').click();
    }
    // A smaller window keeps everything on the screen without reloading.
    await page.setViewportSize({ width: 1100, height: 640 });
    await expect.poll(async () => {
      const panelBox = await boxOf(page.locator('.panel-box'));
      return panelBox.y + panelBox.height;
    }).toBeLessThanOrEqual(640);
    await expectStageFits(page, 640, 'side', '1100x640 after resizing');
    await expectPanelFitsScreen(page, '1100x640 after resizing');
    // Zoomed in as far as it goes, the model is still drawn only in the canvas, clear of the buttons.
    const canvasBefore = await boxOf(page.locator('#view3d'));
    expect(await zoomInFully(page, () => page.locator('.stage-tools [data-turn="in"]').click())).toBeCloseTo(2.6, 5);
    expect(await boxOf(page.locator('#view3d'))).toEqual(canvasBefore);
    await expectStageFits(page, 640, 'side', '1100x640 zoomed in');
  });

  test('on phones the stage and its buttons fit above the print bar, the buttons in a row below the drawing', async ({ page }) => {
    for (const viewport of [{ width: 390, height: 664 }, { width: 412, height: 839 }]) {
      const label = `${viewport.width}x${viewport.height}`;
      await page.setViewportSize(viewport);
      await openModel(page, 'cow');
      const bar = await boxOf(page.locator('#sticky-slot > .action-bar'));
      await expectStageFits(page, bar.y, 'below', label);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), label).toBeLessThanOrEqual(viewport.width);
    }
    expect(await zoomInFully(page, () => page.locator('.stage-tools [data-turn="in"]').click())).toBeCloseTo(2.6, 5);
    const bar = await boxOf(page.locator('#sticky-slot > .action-bar'));
    await expectStageFits(page, bar.y, 'below', 'zoomed in');
  });

  test('the turn and zoom buttons keep their order and names, and in kid mode sit in the bar, clear of the model', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await openModel(page, 'cow');
    const names = ['Xoay trái', 'Xoay phải', 'Thu nhỏ', 'Phóng to'];
    const toolNames = (selector: string) => page.locator(selector).evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
    expect(await toolNames('.stage-tools button')).toEqual(names);
    await page.locator('[data-action="kid-mode"]').click();
    const overlay = page.locator('.kid-mode');
    await expect(overlay).toBeVisible();
    expect(await toolNames('.kid-mode .kid-actions [data-kid-tool]')).toEqual(names);
    const kidStage = overlay.locator('.kid-stage');
    const tools = overlay.locator('.kid-tools');
    expect(overlaps(await boxOf(tools), await boxOf(kidStage))).toBe(false);
    for (const button of await tools.locator('button').all()) expect(Math.round((await boxOf(button)).height)).toBeGreaterThanOrEqual(44);
    const start = await orbit(page);
    await tools.locator('[data-kid-tool="right"]').click();
    expect((await orbit(page)).yaw).toBeCloseTo(start.yaw + Math.PI / 6, 5);
    // Zoomed in as far as it goes, the model stays inside the stage, which stays clear of the bar.
    const stageBefore = await boxOf(overlay.locator('#stage3d'));
    expect(await zoomInFully(page, () => tools.locator('[data-kid-tool="in"]').click())).toBeCloseTo(2.6, 5);
    expect(await boxOf(overlay.locator('#stage3d'))).toEqual(stageBefore);
    expect(overlaps(await boxOf(tools), await boxOf(kidStage))).toBe(false);
    expect(overlaps(await boxOf(tools), stageBefore)).toBe(false);
    await tools.locator('[data-kid-tool="out"]').click();
    expect((await orbit(page)).zoom).toBeCloseTo(2.6 / 1.2, 5);
    // Back in the editor, the stage is in its place before its buttons.
    await leaveKidMode(page);
    expect(await page.locator('.stage-home').evaluate(home => [...home.children].map(child => child.className))).toEqual(['stage3d', 'stage-tools']);
  });
});
