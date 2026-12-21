import type { Browser, Page } from '@playwright/test';
import { test, expect, seed, stored, boxOf, stubPrint, downloadBytes, readPdf, readPngSize, openOtherFormats, openPrintOptions } from './helpers.ts';
import type { Preferences } from '../../src/app/types.ts';

const A4_POINTS: [number, number] = [595.28, 841.89];
const LETTER_POINTS: [number, number] = [612, 792.06];
const BOOKLET = ['pets/kitten', 'vehicles/fire-truck', 'letters-vi/chu-a-breve'];

async function openEditor(page: Page, settings: Partial<Preferences> = {}) {
  await stubPrint(page);
  await seed(page, { settings });
  await page.goto('./#/p/pets/kitten');
  await expect(page.locator('#sheet > svg')).toBeVisible();
}

// Returns the hidden print frame once the app has called print() inside it.
async function printFrame(page: Page) {
  const frame = await (await page.waitForSelector('#print-frame', { state: 'attached' })).contentFrame();
  if (!frame) throw new Error('the print frame has no document');
  await expect.poll(() => frame.evaluate(() => window.__printCalls)).toBe(1);
  return frame;
}

// Prints the frame's document with Chromium's real print engine and reads the resulting PDF.
async function printToPdf(browser: Browser, html: string) {
  const printPage = await browser.newPage();
  await printPage.setContent(html);
  const pdf = readPdf(await printPage.pdf({ preferCSSPageSize: true }));
  await printPage.close();
  return pdf;
}

// The service worker's one-time "saved for offline use" message would hide the messages checked here;
// offline.spec.ts covers the service worker.
test.use({ serviceWorkers: 'block' });

test.describe('printing and downloads', () => {
  test('Print sends only the sheet to an isolated A4 page with no margin', async ({ page }) => {
    await openEditor(page, { paper: 'a4' });
    await page.locator('[data-action="print"]').click();
    const frame = await printFrame(page);
    await expect(frame.locator('.sheet > svg')).toHaveCount(1);
    const css = await frame.locator('style').textContent();
    expect(css).toContain('@page { size: A4 portrait; margin: 0; }');
    expect(await page.evaluate(() => window.__printCalls ?? 0)).toBe(0);
  });

  test('a printed A4 sheet fills exactly one A4 page', async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium prints to PDF under Playwright');
    await openEditor(page, { paper: 'a4' });
    await page.locator('[data-action="print"]').click();
    const pdf = await printToPdf(browser, await (await printFrame(page)).content());
    expect(pdf.pages).toBe(1);
    expect(pdf.mediaBoxes[0]?.[0]).toBeCloseTo(A4_POINTS[0], 0);
    expect(pdf.mediaBoxes[0]?.[1]).toBeCloseTo(A4_POINTS[1], 0);
  });

  test('a printed sheet still fits on one page when the browser forces margins', async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium prints to PDF under Playwright');
    await openEditor(page, { paper: 'a4' });
    await page.locator('[data-action="print"]').click();
    const html = await (await printFrame(page)).content();
    const forcedMargins = await printToPdf(browser, html.replace('margin: 0; }', 'margin: 20mm 15mm; }'));
    expect(forcedMargins.pages).toBe(1);
  });

  test('a printed Letter sheet fills exactly one Letter page', async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium prints to PDF under Playwright');
    await openEditor(page, { paper: 'letter' });
    await page.locator('[data-action="print"]').click();
    const frame = await printFrame(page);
    expect(await frame.locator('style').textContent()).toContain('size: letter portrait');
    const pdf = await printToPdf(browser, await frame.content());
    expect(pdf.pages).toBe(1);
    expect(pdf.mediaBoxes[0]?.[0]).toBeCloseTo(LETTER_POINTS[0], 0);
    expect(pdf.mediaBoxes[0]?.[1]).toBeCloseTo(LETTER_POINTS[1], 0);
  });

  test('Cmd+P in the editor prints just the current sheet', async ({ page }) => {
    await openEditor(page);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-root .print-sheet > svg')).toBeVisible();
    await expect(page.locator('.topbar')).toBeHidden();
    await expect(page.locator('#app')).toBeHidden();
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.emulateMedia({ media: 'screen' });
    await expect(page.locator('#print-root .print-sheet')).toHaveCount(0);
    await expect(page.locator('.topbar')).toBeVisible();
  });

  test('PDF of one page is an exact A4 vector page', async ({ page }) => {
    await openEditor(page, { paper: 'a4' });
    const { name, bytes } = await downloadBytes(page, page.locator('[data-action="pdf"]'));
    expect(name).toBe('kitten.pdf');
    const pdf = readPdf(bytes);
    expect(pdf.header).toBe('%PDF-');
    expect(pdf.pages).toBe(1);
    expect(pdf.mediaBoxes[0]?.[0]).toBeCloseTo(A4_POINTS[0], 1);
    expect(pdf.mediaBoxes[0]?.[1]).toBeCloseTo(A4_POINTS[1], 1);
    expect(pdf.images).toEqual([]);
    expect(bytes.length).toBeLessThan(60_000);
  });

  test('PDF on Letter paper is exactly Letter', async ({ page }) => {
    await openEditor(page, { paper: 'letter' });
    const { bytes } = await downloadBytes(page, page.locator('[data-action="pdf"]'));
    const pdf = readPdf(bytes);
    expect(pdf.mediaBoxes[0]?.[0]).toBeCloseTo(LETTER_POINTS[0], 0);
    expect(pdf.mediaBoxes[0]?.[1]).toBeCloseTo(LETTER_POINTS[1], 0);
  });

  test('PNG download is A4 at 300 dpi', async ({ page }) => {
    await openEditor(page);
    await openOtherFormats(page);
    const { name, bytes } = await downloadBytes(page, page.locator('[data-action="png"]'));
    expect(name).toBe('kitten.png');
    expect(readPngSize(bytes)).toEqual([2480, 3508]);
  });

  test('SVG download is the whole sheet', async ({ page }) => {
    await openEditor(page);
    await openOtherFormats(page);
    const { bytes } = await downloadBytes(page, page.locator('[data-action="svg"]'));
    const svg = bytes.toString('utf8');
    expect(svg).toMatch(/^<svg[^>]*viewBox="0 0 2100 2970"/);
    expect(svg).toContain('data-colorable="drawing"');
  });

  test('print list prints a booklet with a cover and can be reordered', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { printList: BOOKLET, settings: { cover: true } });
    await page.goto('./#/print');
    const items = page.locator('.print-item img');
    await expect(items).toHaveCount(3);
    await expect(items.first()).toHaveAttribute('src', 'pages/pets/kitten.svg');

    await page.locator('[data-move="0"][data-dir="1"]').click();
    await expect(items.first()).toHaveAttribute('src', 'pages/vehicles/fire-truck.svg');

    await page.locator('[data-action="print-all"]').click();
    const frame = await printFrame(page);
    await expect(frame.locator('.sheet')).toHaveCount(4);

    await page.locator('[data-remove="0"]').click();
    await expect(items).toHaveCount(2);
    await expect(page.locator('#print-count')).toHaveText('2');
  });

  test('a printed booklet has one page per sheet and no blank pages', async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium prints to PDF under Playwright');
    await stubPrint(page);
    await seed(page, { printList: BOOKLET, settings: { cover: true, paper: 'a4' } });
    await page.goto('./#/print');
    await page.locator('[data-action="print-all"]').click();
    const pdf = await printToPdf(browser, await (await printFrame(page)).content());
    expect(pdf.pages).toBe(4);
  });

  test('PDF of the print list has one page per sheet plus the cover', async ({ page }) => {
    await seed(page, { printList: BOOKLET, settings: { cover: true, paper: 'a4' } });
    await page.goto('./#/print');
    const { bytes } = await downloadBytes(page, page.locator('[data-action="pdf-all"]'));
    const pdf = readPdf(bytes);
    expect(pdf.pages).toBe(4);
  });

  test('print tips follow the device: PDF tip on iPhone, folded Safari tip on a Mac, none elsewhere', async ({ page, browserName }, testInfo) => {
    await openEditor(page);
    const iPhone = testInfo.project.name === 'mobile-safari';
    await expect(page.locator('.safari-hint')).toHaveCount(browserName === 'webkit' && !iPhone ? 1 : 0);
    await expect(page.locator('.ios-tip')).toHaveCount(iPhone ? 1 : 0);
  });

  test('an empty print list leads to books and pages, without disabled controls', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/print');
    await expect(page.locator('.empty-list')).toContainText('Danh sách in đang trống.');
    for (const action of ['print-all', 'pdf-all', 'clear-list']) await expect(page.locator(`[data-action="${action}"]`)).toHaveCount(0);
    await expect(page.locator('#per-sheet')).toHaveCount(0);
    await expect(page.locator('.safari-hint')).toHaveCount(0);
    await page.locator('.empty-list a[href="#/booklets"]').click();
    await expect(page.locator('#booklets')).toBeInViewport();
    await expect(page.locator('[data-booklet-add]').first()).toBeFocused();
  });

  test('the print list hint follows the pictures per sheet', async ({ page }) => {
    await seed(page, { lang: 'en', printList: BOOKLET });
    await page.goto('./#/print');
    const hint = page.locator('#print-list-hint');
    await expect(hint).toContainText('one per sheet');
    await page.locator('#per-sheet [data-value="4"]').click();
    await expect(hint).toContainText('4 per sheet');
    await expect(page.locator('#per-sheet [data-value="4"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('reorder and remove are 44 px icon buttons named with the page', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: BOOKLET });
    await page.goto('./#/print');
    const first = page.locator('.print-item').first();
    await expect(first.locator('[data-dir="-1"]')).toHaveAttribute('aria-label', 'Trước: Mèo con');
    await expect(first.locator('[data-dir="1"]')).toHaveAttribute('aria-label', 'Sau: Mèo con');
    await expect(first.locator('[data-remove]')).toHaveAttribute('aria-label', 'Bỏ: Mèo con');
    for (const button of await page.locator('.print-item button').all()) {
      const box = await boxOf(button);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await first.locator('[data-dir="1"]').click();
    await expect(page.locator('.print-item').nth(1).locator('[data-dir="1"]')).toBeFocused();
  });

  test('the cover title is the last added book, and can be typed in', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi', settings: { cover: true } });
    await page.goto('./');
    await page.locator('[data-booklet-add="farm"]').click();
    await page.goto('./#/print');
    const titleField = page.locator('[data-text="coverTitle"]');
    await expect(titleField).toHaveAttribute('placeholder', 'Nông trại vui vẻ');
    const { name } = await downloadBytes(page, page.locator('[data-action="pdf-all"]'));
    expect(name.normalize('NFC')).toBe('Nông trại vui vẻ.pdf');
    await page.locator('[data-action="print-all"]').click();
    const coverTitle = await (await printFrame(page)).locator('.sheet').first().locator('[data-colorable="header"] path').first().getAttribute('d');

    // A page from elsewhere keeps the book's name; a typed title replaces it everywhere.
    await page.goto('./#/c/pets');
    await page.locator('[data-add="pets/kitten"]').click();
    await page.goto('./#/print');
    await expect(titleField).toHaveAttribute('placeholder', 'Nông trại vui vẻ');
    await titleField.fill('Lớp Chồi 2');
    await expect(page.locator('.sheet-thumb.cover .sheet-caption')).toContainText('Lớp Chồi 2');
    const other = await downloadBytes(page, page.locator('[data-action="pdf-all"]'));
    expect(other.name.normalize('NFC')).toBe('Lớp Chồi 2.pdf');
    await page.evaluate(() => {
      const element = document.getElementById('print-frame');
      if (!element) throw new Error('no print frame');
      element.remove();
    });
    await page.locator('[data-action="print-all"]').click();
    const frame = await (await page.waitForSelector('#print-frame', { state: 'attached' })).contentFrame();
    if (!frame) throw new Error('the print frame has no document');
    await expect.poll(() => frame.evaluate(() => window.__printCalls)).toBe(1);
    expect(await frame.locator('.sheet').first().locator('[data-colorable="header"] path').first().getAttribute('d')).not.toBe(coverTitle);
    expect((await stored(page, 'personal'))?.coverTitle).toBe('Lớp Chồi 2');
  });

  test('the print list shows the real sheets, small, and updates them with the settings', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: [...BOOKLET, 'fruits/apple', 'toys/teddy-bear'], settings: { cover: true, perSheet: 1 } });
    await page.goto('./#/print');
    const thumbs = page.locator('#sheet-strip .sheet-thumb');
    await expect(thumbs).toHaveCount(6);
    await expect(page.locator('#sheet-count')).toHaveText('Xem trước: 6 tờ in');
    await expect(thumbs.first()).toHaveClass(/cover/);
    await expect(thumbs.nth(1).locator('.sheet-caption')).toHaveText('Tờ 1 Mèo con');
    for (const img of await thumbs.locator('img').all()) {
      await expect.poll(() => img.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
    await page.locator('#per-sheet [data-value="4"]').click();
    await expect(thumbs).toHaveCount(3);
    await expect(thumbs.nth(1).locator('.sheet-caption')).toContainText('Mèo con, Xe cứu hỏa');
    await page.locator('#cover-toggle').uncheck();
    await expect(thumbs).toHaveCount(2);
    await expect(thumbs.first()).not.toHaveClass(/cover/);
  });

  test('the print list has its own page options', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi', printList: BOOKLET, settings: { cover: false } });
    await page.goto('./#/print');
    await openPrintOptions(page);
    const options = page.locator('#print-options');
    for (const control of ['[data-toggle="header"]', '[data-text="title"]', '[data-text="childName"]', '[data-toggle="footer"]', '[data-text="footerText"]', '[data-setting="frame"]', '[data-setting="paper"]']) {
      await expect(options.locator(control)).toHaveCount(1);
    }
    await options.locator('[data-toggle="footer"]').uncheck();
    await options.locator('[data-setting="frame"] [data-value="none"]').click();
    await options.locator('[data-text="childName"]').fill('Bin');
    await options.locator('[data-setting="paper"] [data-value="letter"]').click();
    await page.locator('[data-action="print-all"]').click();
    const frame = await printFrame(page);
    const first = frame.locator('.sheet').first();
    await expect(first.locator('[data-colorable="footer"]')).toHaveCount(0);
    await expect(first.locator('svg > rect[rx]')).toHaveCount(0);
    expect(await frame.locator('style').textContent()).toContain('size: letter portrait');
    expect((await stored(page, 'personal'))?.childName).toBe('Bin');
  });

  test('clearing the list can be undone from the message', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: BOOKLET, printBooklets: ['farm'] });
    await page.goto('./#/print');
    await page.locator('[data-action="clear-list"]').click();
    await expect(page.locator('.empty-list')).toBeVisible();
    await expect(page.locator('#print-count')).toHaveText('0');
    const undo = page.locator('.toast .toast-action');
    await expect(page.locator('.toast')).toContainText('Đã xóa danh sách in');
    await expect(undo).toHaveText('Hoàn tác');
    await undo.click();
    await expect(page.locator('.print-item')).toHaveCount(3);
    await expect(page.locator('#print-count')).toHaveText('3');
    expect(await stored(page, 'printList')).toEqual(BOOKLET);
  });

  test('pictures can be reordered by dragging their number', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: BOOKLET });
    await page.goto('./#/print');
    const handle = page.locator('[data-drag="0"]');
    await expect(handle).toHaveCSS('touch-action', 'none');
    await handle.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().top - 110));
    const from = await boxOf(handle);
    const target = await boxOf(page.locator('.print-item').nth(2));
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('.print-item img').last()).toHaveAttribute('src', 'pages/pets/kitten.svg');
    expect(await stored(page, 'printList')).toEqual(['vehicles/fire-truck', 'letters-vi/chu-a-breve', 'pets/kitten']);
    await expect(page.locator('.print-item .print-name').first()).toHaveText('Xe cứu hỏa');
  });

  test('two A5 halves per sheet, each with its own name line, and a cut line', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi', printList: [...BOOKLET, 'vehicles/car', 'food/banh-mi'], settings: { cover: true } });
    await page.goto('./#/print');
    await page.locator('#per-sheet [data-value="a5"]').click();
    await expect(page.locator('#per-sheet [data-value="a5"]')).toHaveText('2 (A5)');
    await expect(page.locator('#print-list-hint')).toContainText('A5');
    expect(await stored(page, 'settings')).toMatchObject({ perSheet: 2, halves: true });
    await expect(page.locator('#sheet-strip .sheet-thumb')).toHaveCount(4);
    await page.locator('[data-action="print-all"]').click();
    const frame = await printFrame(page);
    await expect(frame.locator('.sheet')).toHaveCount(4);
    const sheet = frame.locator('.sheet').nth(1);
    await expect(sheet.locator('[data-colorable="drawing"]')).toHaveCount(2);
    await expect(sheet.locator('path[data-cut]')).toHaveCount(1);
    // Two name lines (name and date dots), one per half, and no brand line.
    await expect(sheet.locator('path[stroke-dasharray="0.1 22"]')).toHaveCount(4);
    await expect(sheet.locator('path[data-brand]')).toHaveCount(0);
    // A wide drawing in a landscape half is much wider than the half's free height (about 850 units).
    const last = frame.locator('.sheet').nth(3);
    const width = Number(await last.locator('[data-colorable="drawing"] > svg').first().getAttribute('width'));
    expect(width).toBeGreaterThan(1300);
  });

  test('wide pictures fill the width of a 2-per-sheet cell', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { printList: ['vehicles/car', 'food/banh-mi'], settings: { cover: false, perSheet: 2 } });
    await page.goto('./#/print');
    await page.locator('[data-action="print-all"]').click();
    const frame = await printFrame(page);
    // A square drawing area would be about 820 units wide here (the cell's height less the name).
    for (const svg of await frame.locator('[data-colorable="drawing"] > svg').all()) {
      expect(Number(await svg.getAttribute('width'))).toBeGreaterThan(1050);
    }
  });

  test('the cover has the title, one large drawing, the name on a ribbon and the brand', async ({ page }) => {
    await stubPrint(page);
    await seed(page, { lang: 'vi', printList: ['letters-vi/chu-a-breve', 'pets/kitten', 'vehicles/fire-truck'], settings: { cover: true }, personal: { childName: 'Su Su' } });
    await page.goto('./#/print');
    await page.locator('[data-action="print-all"]').click();
    const cover = (await printFrame(page)).locator('.sheet').first();
    await expect(cover.locator('[data-colorable="header"]')).toHaveCount(1);
    const drawing = cover.locator('[data-colorable="drawing"] > svg');
    await expect(drawing).toHaveCount(1);
    // The hero is the first picture, not the letter page.
    const kittenBox = await page.evaluate(() => window.CATALOG.pages.find(p => p.s === 'kitten')?.b);
    if (!kittenBox) throw new Error('pets/kitten has no ink bounding box');
    expect(await drawing.getAttribute('viewBox')).toBe([kittenBox[0] - 10, kittenBox[1] - 10, kittenBox[2] + 20, kittenBox[3] + 20].join(' '));
    expect(Number(await drawing.getAttribute('height'))).toBeGreaterThan(1200);
    await expect(cover.locator('[data-colorable="ribbon"]')).toHaveCount(1);
    await expect(cover.locator('[data-colorable="label0"]')).toHaveCount(1);
    await expect(cover.locator('path[data-brand]')).toHaveCount(0);
  });
});
