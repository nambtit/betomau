import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// `test` with one automatic check: any uncaught exception or console error on the page fails the test.
export const test = base.extend({
  pageErrors: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await use(errors);
    expect(errors, 'JavaScript errors on the page').toEqual([]);
  }, { auto: true }],
});
export { expect };

// Replaces window.print with a counter, so a test can print without a dialog blocking the browser.
export async function stubPrint(page) {
  await page.addInitScript(() => {
    window.__printCalls = 0;
    window.print = () => { window.__printCalls += 1; };
  });
}

// Writes values into the site's localStorage keys ("bcb:<key>") before any page script runs.
export async function seed(page, values) {
  await page.addInitScript(entries => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(`bcb:${key}`, JSON.stringify(value));
  }, values);
}

// Clicks a control and returns the bytes of the file it downloads.
export async function downloadBytes(page, control) {
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

// Reads the page count, page sizes (points) and embedded image sizes (pixels) of a PDF.
export function readPdf(bytes) {
  const text = bytes.toString('latin1');
  return {
    header: text.slice(0, 5),
    pages: (text.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length,
    mediaBoxes: [...text.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map(m => [Number(m[1]), Number(m[2])]),
    images: [...text.matchAll(/\/Width (\d+) \/Height (\d+)/g)].map(m => [Number(m[1]), Number(m[2])]),
  };
}

// Reads width and height from a PNG's IHDR chunk.
export function readPngSize(bytes) {
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

// Finds the `rank`-th largest colorable area (0 = largest) of the drawing shown by the
// <svg viewBox="0 0 800 800"> matching `svgSelector`, scrolls it into view and returns its inside point
// in page pixels. Areas come from the app's own area detection (assets/regions.js).
export async function areaTarget(page, svgSelector, rank = 0) {
  return page.evaluate(async ({ svgSelector, rank }) => {
    while (!window.BCB_REGIONS) await new Promise(resolve => setTimeout(resolve, 50));
    const svg = document.querySelector(svgSelector);
    const drawing = svg.cloneNode(true);
    drawing.querySelector('[data-fill-layer]')?.remove();
    const map = await window.BCB_REGIONS.mapDrawing(drawing.innerHTML);
    const area = map.areas().sort((a, b) => b.area - a.area)[rank];
    return drawingPointToPage(svg, area.x, area.y);

    function drawingPointToPage(target, x, y) {
      const toPage = () => new DOMPoint(x, y).matrixTransform(target.getScreenCTM());
      let point = toPage();
      window.scrollBy(0, point.y - window.innerHeight / 2);
      point = toPage();
      return { x: point.x, y: point.y };
    }
  }, { svgSelector, rank });
}

// Scrolls a drawing point into view and returns it in page pixels.
export async function drawingPoint(page, svgSelector, x, y) {
  return page.evaluate(({ svgSelector, x, y }) => {
    const svg = document.querySelector(svgSelector);
    const toPage = () => new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    window.scrollBy(0, toPage().y - window.innerHeight / 2);
    const point = toPage();
    return { x: point.x, y: point.y };
  }, { svgSelector, x, y });
}

// Opens a <details> section (by selector) when it is closed, so the controls inside can be used.
async function openDetails(page, selector) {
  const details = page.locator(selector);
  if (!(await details.evaluate(element => element.open))) await details.locator('> summary').click();
}

// Opens the given tab of the page editor's panel ('print', 'color' or 'custom').
export const openTab = (page, tab) => page.locator(`#tab-${tab}`).click();

// Opens the editor's page options (the "Customize" tab).
export const openOptions = page => openTab(page, 'custom');

// Opens the editor's print tab, which holds the PNG and SVG downloads.
export const openOtherFormats = page => openTab(page, 'print');

// Opens the print list's page options.
export const openPrintOptions = page => openDetails(page, '#print-options');
