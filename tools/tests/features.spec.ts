import type { Page } from '@playwright/test';
import { test, expect, seed, stored, boxOf, viewportOf, stubPrint, downloadBytes, readPdf, areaTarget } from './helpers.ts';

const DRAWING = '#sheet [data-colorable="drawing"] > svg';

const sheet = (page: Page) => page.locator('#sheet > svg');
const FIVE_PAGES = ['pets/kitten', 'vehicles/fire-truck', 'fruits/apple', 'toys/teddy-bear', 'sea-life/whale'];

// Leaves kid mode the way a grown-up does: Escape (repeated, because in full screen the browser takes
// the first one to leave full screen) opens the check, then the named number is tapped.
async function leaveKidMode(page: Page) {
  await expect.poll(async () => {
    if (!(await page.locator('.kid-gate').isVisible())) await page.keyboard.press('Escape');
    return page.locator('.kid-gate').isVisible();
  }).toBe(true);
  await passGate(page);
  await expect(page.locator('.kid-mode')).toHaveCount(0);
}

// The number the grown-up check asks to tap.
async function gateNumber(page: Page): Promise<string> {
  const title = await page.locator('.kid-gate #kid-gate-title').textContent();
  const digit = title?.match(/\d/)?.[0];
  if (digit === undefined) throw new Error(`the grown-up check names no number: ${title}`);
  return digit;
}

// Taps the number the grown-up check asks for.
async function passGate(page: Page) {
  const gate = page.locator('.kid-gate');
  const target = await gateNumber(page);
  await gate.locator(`[data-gate="${target}"]`).click();
}

async function printFrame(page: Page) {
  const frame = await (await page.waitForSelector('#print-frame', { state: 'attached' })).contentFrame();
  if (!frame) throw new Error('the print frame has no document');
  await expect.poll(() => frame.evaluate(() => window.__printCalls)).toBe(1);
  return frame;
}

// The service worker's one-time "saved for offline use" message would hide the messages checked here;
// offline.spec.ts covers the service worker.
test.use({ serviceWorkers: 'block' });

test.describe('themed booklets', () => {
  test('every booklet is listed and adds its pages to the print list', async ({ page }) => {
    await page.goto('./');
    const booklets = await page.evaluate(() => window.CATALOG.booklets.map(b => ({ id: b.id, count: b.pages.length })));
    expect(booklets.length).toBeGreaterThanOrEqual(8);
    await expect(page.locator('.booklet-card')).toHaveCount(booklets.length);
    const [booklet] = booklets;
    if (!booklet) throw new Error('no booklet');
    await page.locator(`[data-booklet-add="${booklet.id}"]`).click();
    await expect(page.locator('#print-count')).toHaveText(String(booklet.count));
  });

  test('a booklet downloads as one PDF with a cover', async ({ page }) => {
    await seed(page, { settings: { cover: true } });
    await page.goto('./');
    const count = await page.evaluate(() => window.CATALOG.booklets.find(b => b.id === 'christmas')?.pages.length);
    if (count === undefined) throw new Error('no christmas booklet');
    const { name, bytes } = await downloadBytes(page, page.locator('[data-booklet-pdf="christmas"]'));
    expect(name).toMatch(/\.pdf$/);
    expect(readPdf(bytes).pages).toBe(count + 1);
  });
});

test.describe('pictures per sheet', () => {
  for (const [perSheet, sheets] of [[1, 6], [2, 4], [4, 3]] as const) {
    test(`${perSheet} per sheet prints ${sheets - 1} sheets after the cover`, async ({ page }) => {
      await stubPrint(page);
      await seed(page, { printList: FIVE_PAGES, settings: { cover: true } });
      await page.goto('./#/print');
      await page.locator(`#per-sheet [data-value="${perSheet}"]`).click();
      await page.locator('[data-action="print-all"]').click();
      const frame = await printFrame(page);
      await expect(frame.locator('.sheet')).toHaveCount(sheets);
      await expect(frame.locator('.sheet').nth(1).locator('[data-colorable="drawing"]')).toHaveCount(perSheet);
    });
  }

  test('the choice is remembered', async ({ page }) => {
    await seed(page, { printList: FIVE_PAGES });
    await page.goto('./#/print');
    await page.locator('#per-sheet [data-value="4"]').click();
    await page.reload();
    await expect(page.locator('#per-sheet [data-value="4"]')).toHaveClass(/active/);
  });
});

test.describe('coloring', () => {
  test('redo brings back an undone fill', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-color="#2fbf71"]').click();
    const point = await areaTarget(page, DRAWING);
    await page.mouse.click(point.x, point.y);
    const fills = page.locator('#sheet [data-fill-layer] path');
    await expect(fills).toHaveCount(1);
    await page.locator('[data-action="undo"]').click();
    await expect(fills).toHaveCount(0);
    await page.locator('[data-action="redo"]').click();
    await expect(fills).toHaveCount(1);
    await expect(fills.first()).toHaveAttribute('fill', '#2fbf71');
  });

  test('kid mode colors the drawing full screen and keeps the colors', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/p/farm-animals/cow');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    const overlay = page.locator('.kid-mode');
    await expect(overlay).toBeVisible();
    await overlay.locator('[data-color="#ff9f1c"]').click();
    await expect(overlay.locator('[data-color="#ff9f1c"]')).toHaveAttribute('aria-pressed', 'true');
    const point = await areaTarget(page, '.kid-zoom svg');
    await page.mouse.click(point.x, point.y);
    await expect(overlay.locator('[data-fill-layer] path')).toHaveCount(1);
    await overlay.locator('[data-kid="undo"]').click();
    await expect(overlay.locator('[data-fill-layer] path')).toHaveCount(0);
    await overlay.locator('[data-kid="redo"]').click();
    await expect(overlay.locator('[data-fill-layer] path')).toHaveCount(1);
    await leaveKidMode(page);
    await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(1);
  });

  test('kid mode shows every color and the eraser, and zoom buttons', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    const swatches = page.locator('.kid-palette .swatch');
    await expect(swatches).toHaveCount(24);
    for (const swatch of await swatches.all()) await expect(swatch).toBeInViewport({ ratio: 0.95 });
    await expect(page.locator('.kid-palette .eraser')).toHaveAttribute('aria-label', 'Tẩy');
    await expect(page.locator('.kid-palette [data-color="#ff4d4d"]')).toHaveAttribute('aria-label', 'Đỏ');
    expect(await page.locator('.kid-actions [data-kid-tool]').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))).toEqual(['Thu nhỏ', 'Phóng to']);
  });

  test('kid mode zooms the drawing within its frame, from the size that fits up to 3 times, clear of the bar', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    const frame = page.locator('.kid-zoom');
    const tools = page.locator('.kid-tools');
    const zoomIn = tools.locator('[data-kid-tool="in"]');
    const zoomOut = tools.locator('[data-kid-tool="out"]');
    // The drawing's size as a multiple of its frame's.
    const scale = async () => {
      const frameBox = await boxOf(frame);
      return Math.round(((await boxOf(frame.locator('svg'))).width / frameBox.width) * 1000) / 1000;
    };
    const frameBefore = await boxOf(frame);
    expect(await scale()).toBe(1);
    await zoomOut.click();
    expect(await scale()).toBe(1);
    await zoomIn.click();
    expect(await scale()).toBe(1.25);
    for (let i = 0; i < 8; i++) await zoomIn.click();
    expect(await scale()).toBe(3);
    // Zoomed in, the drawing scrolls inside its frame: the frame keeps its place, clear of the buttons.
    expect(await boxOf(frame)).toEqual(frameBefore);
    expect(await frame.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    const toolsBox = await boxOf(tools);
    const stageBox = await boxOf(page.locator('.kid-stage'));
    expect(toolsBox.y >= stageBox.y + stageBox.height || toolsBox.x >= stageBox.x + stageBox.width).toBe(true);
    // A tap on the zoomed drawing still fills the area under it, once scrolled into the frame.
    await page.locator('.kid-palette [data-color="#ff9f1c"]').click();
    const target = await areaTarget(page, '.kid-zoom svg');
    await frame.evaluate((element, point) => {
      const box = element.getBoundingClientRect();
      element.scrollBy(point.x - (box.x + box.width / 2), point.y - (box.y + box.height / 2));
    }, target);
    const point = await areaTarget(page, '.kid-zoom svg');
    expect(point.x).toBeGreaterThan(frameBefore.x);
    expect(point.x).toBeLessThan(frameBefore.x + frameBefore.width);
    expect(point.y).toBeGreaterThan(frameBefore.y);
    expect(point.y).toBeLessThan(frameBefore.y + frameBefore.height);
    await page.mouse.click(point.x, point.y);
    await expect(page.locator('.kid-zoom [data-fill-layer] path')).toHaveCount(1);
    await zoomOut.focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press('Enter');
    expect(await scale()).toBe(1);
  });

  test('a tap on the exit control says how to leave; a 2 second hold opens the grown-up check', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    const exit = page.locator('.kid-exit');
    const exitBox = await boxOf(exit);
    const viewport = viewportOf(page);
    expect(exitBox.y).toBeLessThan(20);
    expect(exitBox.x + exitBox.width).toBeGreaterThan(viewport.width - 20);
    await exit.dispatchEvent('pointerdown');
    await exit.dispatchEvent('pointerup');
    await expect(page.locator('.kid-exit-hint')).toHaveText('Bố mẹ: giữ 2 giây để thoát');
    await page.waitForTimeout(2300);
    await expect(page.locator('.kid-gate')).toBeHidden();

    await exit.dispatchEvent('pointerdown');
    await page.waitForTimeout(1200);
    await expect(page.locator('.kid-gate')).toBeHidden();
    const gate = page.locator('.kid-gate');
    await expect(gate).toBeVisible({ timeout: 3000 });
    await expect(gate.locator('[data-gate]:not([data-gate="cancel"])')).toHaveCount(3);
    // A wrong number goes back to coloring.
    const target = await gateNumber(page);
    await gate.locator(`[data-gate]:not([data-gate="cancel"]):not([data-gate="${target}"])`).first().click();
    await expect(gate).toBeHidden();
    await expect(page.locator('.kid-mode')).toBeVisible();

    // Enter on the exit control also goes through the check.
    await exit.focus();
    await page.keyboard.press('Enter');
    await expect(gate).toBeVisible();
    await passGate(page);
    await expect(page.locator('.kid-mode')).toHaveCount(0);
  });

  test('the back gesture does not leave kid mode', async ({ page }) => {
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/c/pets');
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    await expect(page.locator('.kid-mode')).toBeVisible();
    await page.evaluate(() => history.back());
    await page.waitForTimeout(500);
    await expect(page.locator('.kid-mode')).toBeVisible();
    await expect(page.locator('.kid-exit-hint')).toBeVisible();
    await expect(page).toHaveURL(/#\/p\/pets\/kitten$/);
    await page.evaluate(() => history.back());
    await page.waitForTimeout(300);
    await expect(page.locator('.kid-mode')).toBeVisible();
    await leaveKidMode(page);
    await expect(page).toHaveURL(/#\/p\/pets\/kitten$/);
    // Leaving removes the extra history entry: back goes to the previous page.
    await page.waitForTimeout(300);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/#\/c\/pets$/);
  });

  test('after kid mode the sheet is in view with print and save shortcuts', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi', kidTip: true });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    await leaveKidMode(page);
    const done = page.locator('.kid-done');
    await expect(done).toContainText('Đã lưu tranh bé tô');
    await expect(done).toBeInViewport();
    await expect(done.locator('[data-done="print"]')).toHaveText('In');
    await expect(done.locator('[data-done="pdf"]')).toHaveText('Tải PDF');
    await expect(done.locator('[data-done="png"]')).toHaveText('Lưu ảnh');
    await done.locator('[data-done="print"]').click();
    await printFrame(page);
    const { name } = await downloadBytes(page, done.locator('[data-done="pdf"]'));
    expect(name).toBe('kitten.pdf');
    await done.locator('[data-done="close"]').click();
    await expect(done).toHaveCount(0);
  });

  test('the tip for grown-ups shows the first time only', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    const tip = page.locator('.kid-tip');
    await expect(tip).toContainText('Guided Access');
    await expect(tip).toContainText('pinning');
    await tip.locator('[data-kid="tip-ok"]').click();
    await expect(tip).toHaveCount(0);
    await leaveKidMode(page);
    await page.reload();
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    await expect(page.locator('.kid-mode')).toBeVisible();
    await expect(tip).toHaveCount(0);
  });
});

test.describe('read aloud', () => {
  test('says the picture name in the label languages', async ({ page }) => {
    await page.addInitScript(() => {
      window.__spoken = [];
      Object.assign(window, { SpeechSynthesisUtterance: class { text: string; constructor(text: string) { this.text = text; } } });
      const voices = [{ lang: 'vi-VN', name: 'Linh' }, { lang: 'en-US', name: 'Samantha' }];
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          getVoices: () => voices,
          cancel() {},
          speak: (utterance: SpeechSynthesisUtterance) => window.__spoken?.push([utterance.lang, utterance.text]),
          addEventListener() {},
        },
      });
    });
    await seed(page, { settings: { labelLang: 'both' } });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('.editor-head [data-action="speak"]').click();
    await expect.poll(() => page.evaluate(() => window.__spoken)).toEqual([['vi-VN', 'Mèo con'], ['en-US', 'Kitten']]);
  });

  test('explains when the device has no voice for the language', async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, { SpeechSynthesisUtterance: class { text: string; constructor(text: string) { this.text = text; } } });
      Object.defineProperty(window, 'speechSynthesis', {
        value: { getVoices: () => [{ lang: 'en-US' }], cancel() {}, speak() {}, addEventListener() {} },
      });
    });
    await seed(page, { lang: 'vi', settings: { labelLang: 'vi' } });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('.editor-head [data-action="speak"]').click();
    await expect(page.locator('.toast')).toContainText('Tiếng Việt');
  });
});

test.describe('about and offline download', () => {
  test('the about page shows privacy and licenses, with the offline ZIP link', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./#/about');
    await expect(page.locator('.about')).toContainText('CC BY 4.0');
    await expect(page.locator('.about')).toContainText('never uploaded');
    await expect(page.locator('.about a[href$="main.zip"]')).toBeVisible();
    await expect(page.locator('.footer-links a[href="#/about"]')).toBeVisible();
    await expect(page.locator('.footer-links a[href$="main.zip"]')).toBeVisible();
  });
});

test.describe('photo to coloring page', () => {
  // A rendered drawing stands in for a photo: a real raster image with clear shapes, here placed off
  // centre on a larger plain background so the subject box matters.
  async function photoOfKitten(page: Page) {
    const imagePage = await page.context().newPage();
    await imagePage.setViewportSize({ width: 900, height: 600 });
    await imagePage.setContent(`<body style="margin:0;background:#cfe3f2"><img src="${new URL('./pages/pets/kitten.svg', page.url()).href}" style="position:absolute;left:330px;top:80px;width:460px;height:460px"></body>`);
    await imagePage.waitForLoadState('load');
    const photo = await imagePage.screenshot({ type: 'png' });
    await imagePage.close();
    return photo;
  }

  test('a box is drawn around the subject before the page is made, then saved, reloaded and deleted', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/photo');
    await expect(page.locator('.photo-tips li')).toHaveCount(3);
    const photo = await photoOfKitten(page);
    await page.locator('#photo-input').setInputFiles({ name: 'kitten.png', mimeType: 'image/png', buffer: photo });
    const box = page.locator('.subject-box');
    await expect(box).toBeVisible();
    await expect(page.locator('#photo-step')).toContainText('Vẽ tranh');
    await expect(page.locator('#photo-save')).toBeDisabled();
    // Nothing is drawn until asked; the box starts on the middle 70%.
    await expect(page.locator('#photo-preview svg.photo-result')).toHaveCount(0);

    // Drag the box onto the kitten and resize it with its corner handle.
    const stage = await boxOf(page.locator('#photo-stage'));
    const start = await boxOf(box);
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(start.x + start.width / 2 + stage.width * 0.1, start.y + start.height / 2, { steps: 5 });
    await page.mouse.up();
    const moved = await box.evaluate(element => parseFloat(element.style.left));
    expect(moved).toBeCloseTo(25, 0);
    const corner = await boxOf(page.locator('.corner-nw'));
    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
    await page.mouse.down();
    await page.mouse.move(corner.x + corner.width / 2 + stage.width * 0.1, corner.y + corner.height / 2 + stage.height * 0.05, { steps: 5 });
    await page.mouse.up();
    const resized = await box.evaluate(element => ({ left: parseFloat(element.style.left), width: parseFloat(element.style.width) }));
    expect(resized.left).toBeCloseTo(35, 0);
    expect(resized.width).toBeCloseTo(60, 0);

    await page.locator('#photo-draw').click();
    const result = page.locator('#photo-preview svg.photo-result');
    await expect(result).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#photo-save')).toBeEnabled();
    expect(await result.locator('[fill="#fff"]').count()).toBeGreaterThan(0);
    expect(await result.locator('[fill="#222"], [stroke="#222"]').count()).toBeGreaterThan(0);

    // A new detail level redraws with the same box.
    await page.locator('#photo-detail [data-value="1"]').click();
    await expect(result).toBeVisible({ timeout: 30_000 });
    expect(await box.evaluate(element => parseFloat(element.style.left))).toBeCloseTo(35, 0);
    await page.locator('#photo-name').fill('Mèo của bé');
    await page.locator('#photo-save').click();
    await expect(page).toHaveURL(/#\/p\/my-pages\//);
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('.editor-head h1')).toContainText('Mèo của bé');

    await page.reload();
    await expect(sheet(page)).toBeVisible();
    await page.goto('./');
    await expect(page.locator('.category-card[href="#/c/my-pages"]')).toBeVisible();

    await page.goto('./#/c/my-pages');
    await page.locator('.card a.thumb').first().click();
    await page.locator('[data-action="delete-mine"]').click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('.category-card[href="#/c/my-pages"]')).toHaveCount(0);
  });

  test('"Use the whole photo" draws the whole scene; the result is shown next to the photo or below it', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./#/photo');
    const photo = await photoOfKitten(page);
    await page.locator('#photo-input').setInputFiles({ name: 'kitten.png', mimeType: 'image/png', buffer: photo });
    await expect(page.locator('#photo-whole')).toHaveText('Use the whole photo');
    await page.locator('#photo-whole').click();
    const result = page.locator('#photo-preview svg.photo-result');
    await expect(result).toBeVisible({ timeout: 30_000 });
    await expect(result).toHaveAttribute('aria-label', 'Coloring page drawn from the photo');
    await expect(result).toBeInViewport({ ratio: 0.3 });
    const stage = await boxOf(page.locator('#photo-stage'));
    const preview = await boxOf(page.locator('#photo-preview'));
    const viewport = viewportOf(page);
    if (viewport.width > 980) expect(preview.x).toBeGreaterThan(stage.x + stage.width - 1);
    else expect(preview.y).toBeGreaterThan(stage.y + stage.height - 1);
  });

  test('a page with very few areas gets a hint', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/photo');
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2D canvas context');
      context.fillStyle = '#ddd';
      context.fillRect(0, 0, 300, 300);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    });
    await page.locator('#photo-input').setInputFiles({ name: 'plain.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.locator('#photo-draw').click();
    await expect(page.locator('#photo-preview svg.photo-result, #photo-preview .empty')).toBeVisible({ timeout: 30_000 });
    if (await page.locator('#photo-preview svg.photo-result').count()) await expect(page.locator('#photo-quality')).toContainText('rất ít vùng');
  });
});

test.describe('themed book pages', () => {
  test('a book card opens its page with every page to pick from', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('.booklet-open[href="#/b/tet"]').click();
    await expect(page).toHaveURL(/#\/b\/tet$/);
    const pageIds = await page.evaluate(() => window.CATALOG.booklets.find(b => b.id === 'tet')?.pages);
    if (!pageIds) throw new Error('no tet booklet');
    await expect(page.locator('h1')).toContainText('Tết Nguyên Đán');
    await expect(page.locator('.pick-card')).toHaveCount(pageIds.length);
    await expect(page.locator('[data-pick]')).toHaveCount(pageIds.length);

    await page.locator(`[data-pick="${pageIds[0]}"]`).check();
    await page.locator(`[data-pick="${pageIds[2]}"]`).check();
    await expect(page.locator('[data-action="add-picked"]')).toHaveText('Thêm tranh đã chọn (2)');
    await page.locator('[data-action="add-picked"]').click();
    await expect(page.locator('#print-count')).toHaveText('2');
    await expect(page.locator('.pick-card.in-list')).toHaveCount(2);
    expect(await stored(page, 'printBooklets')).toEqual(['tet']);

    await page.locator('[data-action="pick-all"]').click();
    await expect(page.locator('[data-pick]:checked')).toHaveCount(pageIds.length);
    await page.locator('[data-action="pick-all"]').click();
    await expect(page.locator('[data-pick]:checked')).toHaveCount(0);
    await page.locator('[data-action="add-picked"]').click();
    await expect(page.locator('.toast')).toHaveText('Hãy chọn ít nhất một tranh.');

    await page.locator('[data-action="add-all"]').click();
    await expect(page.locator('#print-count')).toHaveText(String(pageIds.length));
  });

  test('suggests related pages from the same topics', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/b/farm');
    const pageIds = await page.evaluate(() => window.CATALOG.booklets.find(b => b.id === 'farm')?.pages);
    if (!pageIds) throw new Error('no farm booklet');
    await expect(page.locator('.section-head h2')).toHaveText('Gợi ý thêm');
    const related = await page.locator('.related [data-add]').evaluateAll((buttons: HTMLElement[]) => buttons.map(button => button.dataset.add ?? ''));
    expect(related.length).toBeGreaterThan(3);
    const topics = new Set(pageIds.map(id => id.split('/')[0]));
    for (const id of related) {
      expect(pageIds).not.toContain(id);
      expect(topics.has(id.split('/')[0])).toBe(true);
    }
    await page.locator(`.related [data-add="${related[0]}"]`).click();
    await expect(page.locator('#print-count')).toHaveText('1');
  });

  test('a book downloads from its page as one PDF with a cover', async ({ page }) => {
    await seed(page, { settings: { cover: true } });
    await page.goto('./#/b/zodiac');
    const { name, bytes } = await downloadBytes(page, page.locator('[data-action="booklet-pdf"]'));
    expect(name).toMatch(/\.pdf$/);
    expect(readPdf(bytes).pages).toBe(13);
  });
});
