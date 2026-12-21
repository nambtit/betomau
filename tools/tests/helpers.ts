import { test as base, expect } from '@playwright/test';
import type { Locator, Page, ViewportSize } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Lang, MyPage, PanelTab, Personal, Preferences } from '../../src/app/types.ts';

declare global {
  interface Window {
    /** Number of window.print() calls since the page loaded, once stubPrint has replaced window.print. */
    __printCalls?: number;
    /** [lang, text] of every utterance a stubbed speechSynthesis was asked to speak. */
    __spoken?: [string, string][];
  }
}

// `test` with one automatic check: any uncaught exception or console error on the page fails the test.
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await use(errors);
    expect(errors, 'JavaScript errors on the page').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** The values the site keeps under its localStorage keys "bcb:<key>". */
export interface StoredValues {
  lang?: Lang;
  settings?: Partial<Preferences>;
  personal?: Partial<Personal>;
  printList?: string[];
  printBooklets?: string[];
  myPages?: MyPage[];
  kidTip?: boolean;
}

/** A point in page pixels. */
interface PagePoint {
  x: number;
  y: number;
}

/** Position and size of an element in page pixels. */
type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>;

/** A PDF's header, page count, page sizes [width, height] in points and embedded image sizes in pixels. */
interface PdfSummary {
  header: string;
  pages: number;
  mediaBoxes: [number, number][];
  images: [number, number][];
}

// Replaces window.print with a counter, so a test can print without a dialog blocking the browser.
export async function stubPrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__printCalls = 0;
    window.print = () => { window.__printCalls = (window.__printCalls ?? 0) + 1; };
  });
}

// Writes values into the site's localStorage keys ("bcb:<key>") before any page script runs.
export async function seed(page: Page, values: StoredValues): Promise<void> {
  await page.addInitScript(entries => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(`bcb:${key}`, JSON.stringify(value));
  }, values);
}

// The parsed value of the site's localStorage key "bcb:<key>"; null when the key is absent.
export function stored<K extends keyof StoredValues>(page: Page, key: K): Promise<StoredValues[K] | null> {
  return page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey) ?? 'null'), `bcb:${key}`);
}

// The bounding box of a visible element; fails the test when the element has none.
export async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} has no bounding box`);
  return box;
}

// The size of the page's viewport; fails the test when the page has no fixed viewport.
export function viewportOf(page: Page): ViewportSize {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('the page has no fixed viewport');
  return viewport;
}

// Clicks a control and returns the bytes of the file it downloads.
export async function downloadBytes(page: Page, control: Locator): Promise<{ name: string; bytes: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent('download'), control.click()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

// Reads the page count, page sizes (points) and embedded image sizes (pixels) of a PDF.
export function readPdf(bytes: Buffer): PdfSummary {
  const text = bytes.toString('latin1');
  return {
    header: text.slice(0, 5),
    pages: (text.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length,
    mediaBoxes: [...text.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map(m => [Number(m[1]), Number(m[2])]),
    images: [...text.matchAll(/\/Width (\d+) \/Height (\d+)/g)].map(m => [Number(m[1]), Number(m[2])]),
  };
}

// Reads width and height from a PNG's IHDR chunk.
export function readPngSize(bytes: Buffer): [number, number] {
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

// Finds the `rank`-th largest colorable area (0 = largest) of the drawing shown by the
// <svg viewBox="0 0 800 800"> matching `svgSelector`, scrolls it into view and returns its inside point
// in page pixels. Areas come from the app's own area detection (assets/regions.js).
export async function areaTarget(page: Page, svgSelector: string, rank = 0): Promise<PagePoint> {
  return page.evaluate(async ({ svgSelector, rank }) => {
    while (!window.BCB_REGIONS) await new Promise(resolve => setTimeout(resolve, 50));
    const svg = document.querySelector<SVGSVGElement>(svgSelector);
    if (!svg) throw new Error(`no drawing matches ${svgSelector}`);
    const drawing = svg.cloneNode(true);
    if (!(drawing instanceof SVGSVGElement)) throw new Error(`${svgSelector} did not clone into an <svg>`);
    drawing.querySelector('[data-fill-layer]')?.remove();
    const map = await window.BCB_REGIONS.mapDrawing(drawing.innerHTML);
    const area = map.areas().sort((a, b) => b.area - a.area)[rank];
    if (!area) throw new Error(`the drawing has no colorable area of rank ${rank}`);
    return drawingPointToPage(svg, area.x, area.y);

    function drawingPointToPage(target: SVGSVGElement, x: number, y: number) {
      const toPage = () => new DOMPoint(x, y).matrixTransform(target.getScreenCTM() ?? undefined);
      let point = toPage();
      window.scrollBy(0, point.y - window.innerHeight / 2);
      point = toPage();
      return { x: point.x, y: point.y };
    }
  }, { svgSelector, rank });
}

// Scrolls a drawing point into view and returns it in page pixels.
export async function drawingPoint(page: Page, svgSelector: string, x: number, y: number): Promise<PagePoint> {
  return page.evaluate(({ svgSelector, x, y }) => {
    const svg = document.querySelector<SVGSVGElement>(svgSelector);
    if (!svg) throw new Error(`no drawing matches ${svgSelector}`);
    const toPage = () => new DOMPoint(x, y).matrixTransform(svg.getScreenCTM() ?? undefined);
    window.scrollBy(0, toPage().y - window.innerHeight / 2);
    const point = toPage();
    return { x: point.x, y: point.y };
  }, { svgSelector, x, y });
}

// Opens a <details> section (by selector) when it is closed, so the controls inside can be used.
async function openDetails(page: Page, selector: string): Promise<void> {
  const details = page.locator(selector);
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) await details.locator('> summary').click();
}

// Opens the given tab of the page editor's panel ('print', 'color' or 'custom').
export const openTab = (page: Page, tab: PanelTab): Promise<void> => page.locator(`#tab-${tab}`).click();

// Opens the editor's page options (the "Customize" tab).
export const openOptions = (page: Page): Promise<void> => openTab(page, 'custom');

// Opens the editor's print tab, which holds the PNG and SVG downloads.
export const openOtherFormats = (page: Page): Promise<void> => openTab(page, 'print');

// Opens the print list's page options.
export const openPrintOptions = (page: Page): Promise<void> => openDetails(page, '#print-options');
