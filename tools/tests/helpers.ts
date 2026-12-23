import { test as base, expect } from '@playwright/test';
import type { Locator, Page, ViewportSize } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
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

/** Where a drawing shows on screen: its viewBox [x, y, width, height] in drawing units, the client box that
 * viewBox fills, and the part of that box inside every clipping ancestor and the window. */
interface DrawingLayout {
  viewBox: [number, number, number, number];
  box: Box;
  visible: Box;
}

/** An image as 8-bit RGBA pixels, row by row from the top left. */
interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** A color as red, green and blue, each 0-255. */
export type Rgb = [number, number, number];

// Paint of the probe rectangle laid over a drawing's viewBox to find where it shows on screen; a color no
// drawing, palette color or page element uses.
const PROBE_FILL = '#00ff00';
// How far, in CSS pixels, an edge of the probe as it shows on screen may lie from the computed edge
// (anti-aliasing and the scaling of phone screenshots to CSS pixels).
const PROBE_TOLERANCE = 1.5;

// Runs in the page: where the <svg> matching `svgSelector` shows its viewBox, computed with plain
// arithmetic from the CSS boxes of HTML layout and the svg attributes, never from the browser's SVG
// matrices (getScreenCTM). A nested <svg> must sit in a <g> directly inside the outermost <svg>, and no
// element of that chain may carry a transform or preserveAspectRatio attribute, so every viewBox is
// placed as the default "xMidYMid meet" places it; anything else throws. Before measuring, the scrolling
// ancestors of the drawing and then the window (vertically) are scrolled so that `center` (a drawing
// point, or 'middle' for the middle of the viewBox) comes to their middle.
function drawingLayoutInPage({ svgSelector, center }: { svgSelector: string; center: PagePoint | 'middle' }): DrawingLayout {
  const svg = document.querySelector(svgSelector);
  if (!(svg instanceof SVGSVGElement)) throw new Error(`no <svg> matches ${svgSelector}`);
  const viewBoxOf = (element: Element): [number, number, number, number] => {
    const values = (element.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const [x = NaN, y = NaN, width = NaN, height = NaN] = values;
    if (values.length !== 4 || ![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      throw new Error(`<${element.tagName}> has no usable viewBox`);
    }
    return [x, y, width, height];
  };
  const expectPlain = (element: Element): void => {
    for (const name of ['transform', 'preserveAspectRatio']) {
      if (element.hasAttribute(name)) throw new Error(`the drawing layout does not handle ${name} on <${element.tagName}>`);
    }
  };
  const numberAttribute = (element: Element, name: string): number => {
    const value = Number(element.getAttribute(name) ?? NaN);
    if (!Number.isFinite(value)) throw new Error(`<${element.tagName}> has no numeric ${name}`);
    return value;
  };
  // The box a viewBox fills inside a viewport box with preserveAspectRatio "xMidYMid meet".
  const meet = (viewBox: [number, number, number, number], viewport: Box): Box => {
    const scale = Math.min(viewport.width / viewBox[2], viewport.height / viewBox[3]);
    const width = viewBox[2] * scale;
    const height = viewBox[3] * scale;
    return { x: viewport.x + (viewport.width - width) / 2, y: viewport.y + (viewport.height - height) / 2, width, height };
  };
  // An element's content box in client pixels: its border box less borders and padding.
  const contentBox = (element: Element): Box => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const px = (name: string): number => parseFloat(style.getPropertyValue(name)) || 0;
    const left = px('border-left-width') + px('padding-left');
    const top = px('border-top-width') + px('padding-top');
    return {
      x: rect.x + left,
      y: rect.y + top,
      width: rect.width - left - px('border-right-width') - px('padding-right'),
      height: rect.height - top - px('border-bottom-width') - px('padding-bottom'),
    };
  };
  const paddingBox = (element: HTMLElement): Box => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x + element.clientLeft, y: rect.y + element.clientTop, width: element.clientWidth, height: element.clientHeight };
  };
  const intersect = (a: Box, b: Box): Box => {
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) };
  };

  const outer = svg.ownerSVGElement;
  const root = outer ?? svg;
  // HTML ancestors that clip the drawing, innermost first, up to the first fixed one (a fixed box is not
  // clipped by its ancestors); the document element and body clip as the window does.
  const clippers: HTMLElement[] = [];
  for (let element: Element | null = root; element && element !== document.body && element !== document.documentElement; element = element.parentElement) {
    const style = getComputedStyle(element);
    if (element instanceof HTMLElement && (style.overflowX !== 'visible' || style.overflowY !== 'visible')) clippers.push(element);
    if (style.position === 'fixed') break;
  }
  const viewBox = viewBoxOf(svg);
  const measure = (): DrawingLayout => {
    let viewport: Box;
    let clip: Box;
    if (outer) {
      const group = svg.parentElement;
      if (!(group instanceof SVGGElement) || group.parentNode !== outer || outer.ownerSVGElement) {
        throw new Error(`${svgSelector} is not an <svg> in a <g> directly inside the outermost <svg>`);
      }
      [svg, group, outer].forEach(expectPlain);
      const outerViewBox = viewBoxOf(outer);
      const outerBox = contentBox(outer);
      const sheet = meet(outerViewBox, outerBox);
      const scale = sheet.width / outerViewBox[2];
      viewport = {
        x: sheet.x + (numberAttribute(svg, 'x') - outerViewBox[0]) * scale,
        y: sheet.y + (numberAttribute(svg, 'y') - outerViewBox[1]) * scale,
        width: numberAttribute(svg, 'width') * scale,
        height: numberAttribute(svg, 'height') * scale,
      };
      clip = intersect(viewport, outerBox);
    } else {
      expectPlain(svg);
      viewport = contentBox(svg);
      clip = viewport;
    }
    const box = meet(viewBox, viewport);
    let visible = intersect(box, clip);
    for (const clipper of clippers) visible = intersect(visible, paddingBox(clipper));
    visible = intersect(visible, { x: 0, y: 0, width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });
    return { viewBox, box, visible };
  };
  const clientOf = ({ box }: DrawingLayout, point: PagePoint): PagePoint => ({
    x: box.x + ((point.x - viewBox[0]) * box.width) / viewBox[2],
    y: box.y + ((point.y - viewBox[1]) * box.height) / viewBox[3],
  });
  const target = center === 'middle' ? { x: viewBox[0] + viewBox[2] / 2, y: viewBox[1] + viewBox[3] / 2 } : center;
  for (const clipper of clippers) {
    const style = getComputedStyle(clipper);
    if (![style.overflowX, style.overflowY].some(overflow => overflow === 'auto' || overflow === 'scroll')) continue;
    const point = clientOf(measure(), target);
    const area = paddingBox(clipper);
    clipper.scrollBy({ left: point.x - (area.x + area.width / 2), top: point.y - (area.y + area.height / 2), behavior: 'instant' });
  }
  window.scrollBy({ top: clientOf(measure(), target).y - document.documentElement.clientHeight / 2, behavior: 'instant' });
  return measure();
}

// A client point of a drawing point in a layout.
const clientPoint = ({ viewBox, box }: DrawingLayout, x: number, y: number): PagePoint => ({
  x: box.x + ((x - viewBox[0]) * box.width) / viewBox[2],
  y: box.y + ((y - viewBox[1]) * box.height) / viewBox[3],
});

// Decodes a non-interlaced 8-bit RGB or RGBA PNG (what Playwright screenshots are) into RGBA pixels;
// throws on any other PNG.
function decodePng(bytes: Buffer): RgbaImage {
  if (bytes.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];
  for (let offset = 8; offset < bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    const chunk = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      const [depth, colorType, , , interlace] = [chunk[8], chunk[9], chunk[10], chunk[11], chunk[12]];
      if (depth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) throw new Error(`unsupported PNG (depth ${depth}, color type ${colorType}, interlace ${interlace})`);
      channels = colorType === 6 ? 4 : 3;
    } else if (type === 'IDAT') idat.push(chunk);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const rows = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    for (let i = 0; i < stride; i++) {
      const value = raw[y * (stride + 1) + 1 + i] ?? 0;
      const left = i >= channels ? rows[y * stride + i - channels] ?? 0 : 0;
      const up = y > 0 ? rows[(y - 1) * stride + i] ?? 0 : 0;
      const upLeft = y > 0 && i >= channels ? rows[(y - 1) * stride + i - channels] ?? 0 : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const estimate = left + up - upLeft;
        const [toLeft, toUp, toUpLeft] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - upLeft)];
        predicted = toLeft <= toUp && toLeft <= toUpLeft ? left : toUp <= toUpLeft ? up : upLeft;
      }
      rows[y * stride + i] = (value + predicted) & 0xff;
    }
  }
  if (channels === 4) return { width, height, data: rows };
  const data = new Uint8Array(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    data.set(rows.subarray(p * 3, p * 3 + 3), p * 4);
    data[p * 4 + 3] = 255;
  }
  return { width, height, data };
}

// A screenshot of a part of the viewport (whole CSS pixels, trimmed to the viewport) as RGBA pixels at one
// pixel per CSS pixel, with the client position of its top left pixel.
async function screenPixels(page: Page, area: Box): Promise<{ image: RgbaImage; x: number; y: number }> {
  const viewport = viewportOf(page);
  const x = Math.max(0, Math.floor(area.x));
  const y = Math.max(0, Math.floor(area.y));
  const clip = { x, y, width: Math.min(viewport.width, Math.ceil(area.x + area.width)) - x, height: Math.min(viewport.height, Math.ceil(area.y + area.height)) - y };
  if (clip.width <= 0 || clip.height <= 0) throw new Error(`the area ${JSON.stringify(area)} is outside the viewport`);
  return { image: decodePng(await page.screenshot({ clip, scale: 'css' })), x, y };
}

// The color on screen at a client point: the per-channel median of the 3 x 3 CSS pixels around it.
export async function pixelAt(page: Page, point: PagePoint): Promise<Rgb> {
  const { image } = await screenPixels(page, { x: Math.floor(point.x) - 1, y: Math.floor(point.y) - 1, width: 3, height: 3 });
  const median = (channel: number): number => {
    const values: number[] = [];
    for (let p = 0; p < image.width * image.height; p++) values.push(image.data[p * 4 + channel] ?? 0);
    values.sort((a, b) => a - b);
    return values[values.length >> 1] ?? 0;
  };
  return [median(0), median(1), median(2)];
}

// Where the drawing <svg> matching `svgSelector` shows, scrolled so the middle of its viewBox is in the
// middle of view. The computed box is checked against the screen: a rectangle painted over the whole
// viewBox for one screenshot must show exactly on the visible part of the box, so a wrong layout fails
// the test instead of aiming taps elsewhere. During that screenshot, fixed and sticky elements outside
// the drawing (a top bar, a toast) are hidden, without changing the layout.
async function checkedDrawingLayout(page: Page, svgSelector: string): Promise<DrawingLayout> {
  const middle: Parameters<typeof drawingLayoutInPage>[0] = { svgSelector, center: 'middle' };
  const layout = await page.evaluate(drawingLayoutInPage, middle);
  const { visible } = layout;
  if (visible.width < 4 || visible.height < 4) throw new Error(`the drawing ${svgSelector} is not on screen: ${JSON.stringify(layout)}`);
  await page.evaluate(async ({ svgSelector, viewBox, fill }) => {
    const svg = document.querySelector(svgSelector);
    if (!svg) throw new Error(`no drawing matches ${svgSelector}`);
    for (const element of document.querySelectorAll<HTMLElement>('body *')) {
      const { position } = getComputedStyle(element);
      if ((position !== 'fixed' && position !== 'sticky') || element.contains(svg)) continue;
      element.dataset.testVisibility = element.style.visibility;
      element.style.visibility = 'hidden';
    }
    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    probe.setAttribute('data-test-probe', '');
    ['x', 'y', 'width', 'height'].forEach((name, i) => probe.setAttribute(name, String(viewBox[i])));
    probe.setAttribute('fill', fill);
    svg.append(probe);
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
  }, { svgSelector, viewBox: layout.viewBox, fill: PROBE_FILL });
  let shot: Awaited<ReturnType<typeof screenPixels>>;
  try {
    shot = await screenPixels(page, { x: visible.x - 4, y: visible.y - 4, width: visible.width + 8, height: visible.height + 8 });
  } finally {
    await page.evaluate(selector => {
      document.querySelector(selector)?.querySelector(':scope > [data-test-probe]')?.remove();
      for (const element of document.querySelectorAll<HTMLElement>('[data-test-visibility]')) {
        element.style.visibility = element.dataset.testVisibility ?? '';
        delete element.dataset.testVisibility;
      }
    }, svgSelector);
  }
  const { image } = shot;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const p = (y * image.width + x) * 4;
      if ((image.data[p] ?? 255) > 90 || (image.data[p + 1] ?? 0) < 165 || (image.data[p + 2] ?? 255) > 90) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  const shown = { left: shot.x + left, top: shot.y + top, right: shot.x + right, bottom: shot.y + bottom };
  const computed = { left: visible.x, top: visible.y, right: visible.x + visible.width, bottom: visible.y + visible.height };
  for (const edge of ['left', 'top', 'right', 'bottom'] as const) {
    expect(Math.abs(shown[edge] - computed[edge]), `${edge} edge of ${svgSelector} on screen ${JSON.stringify(shown)} against its layout ${JSON.stringify(computed)}`).toBeLessThanOrEqual(PROBE_TOLERANCE);
  }
  return layout;
}

// The colorable areas of the drawing shown by the <svg> matching `svgSelector`, largest first, each with
// its key, size in square units and a point well inside it (drawing units), from the app's own area
// detection (assets/regions.js) run on the drawing without its fills.
async function drawingAreas(page: Page, svgSelector: string): Promise<{ id: number; area: number; x: number; y: number }[]> {
  return page.evaluate(async svgSelector => {
    while (!window.BCB_REGIONS) await new Promise(resolve => setTimeout(resolve, 50));
    const svg = document.querySelector(svgSelector);
    if (!(svg instanceof SVGSVGElement)) throw new Error(`no drawing matches ${svgSelector}`);
    const drawing = svg.cloneNode(true);
    if (!(drawing instanceof SVGSVGElement)) throw new Error(`${svgSelector} did not clone into an <svg>`);
    drawing.querySelector('[data-fill-layer]')?.remove();
    const map = await window.BCB_REGIONS.mapDrawing(drawing.innerHTML);
    return map.areas().sort((a, b) => b.area - a.area).map(({ id, area, x, y }) => ({ id, area, x, y }));
  }, svgSelector);
}

// Finds the `rank`-th largest colorable area (0 = largest) of the drawing shown by the <svg> matching
// `svgSelector`, scrolls it into view and returns its inside point in client pixels (see drawingPoint).
export async function areaTarget(page: Page, svgSelector: string, rank = 0): Promise<PagePoint> {
  const area = (await drawingAreas(page, svgSelector))[rank];
  if (!area) throw new Error(`the drawing has no colorable area of rank ${rank}`);
  return drawingPoint(page, svgSelector, area.x, area.y);
}

// Scrolls a drawing point (drawing units) of the <svg> matching `svgSelector` into the middle of view and
// returns it in client pixels, computed from layout boxes alone and checked against the screen (see
// checkedDrawingLayout). Fails when the point does not show, or when another element covers it.
export async function drawingPoint(page: Page, svgSelector: string, x: number, y: number): Promise<PagePoint> {
  await checkedDrawingLayout(page, svgSelector);
  const layout = await page.evaluate(drawingLayoutInPage, { svgSelector, center: { x, y } });
  const point = clientPoint(layout, x, y);
  const { visible } = layout;
  if (point.x < visible.x + 1 || point.y < visible.y + 1 || point.x > visible.x + visible.width - 1 || point.y > visible.y + visible.height - 1) {
    throw new Error(`the drawing point (${x}, ${y}) of ${svgSelector} does not show: ${JSON.stringify({ point, visible })}`);
  }
  const onDrawing = await page.evaluate(({ svgSelector, point }) => {
    const svg = document.querySelector(svgSelector);
    const hit = document.elementFromPoint(point.x, point.y);
    return svg instanceof SVGSVGElement && hit !== null && (svg.ownerSVGElement ?? svg).contains(hit);
  }, { svgSelector, point });
  if (!onDrawing) throw new Error(`another element covers the drawing point (${x}, ${y}) of ${svgSelector}`);
  return point;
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

// Checks the open editor's panel with the page scrolled to its top: the panel box ends above the bottom of
// the viewport, and the last button of the open tab comes fully into view by scrolling inside the panel,
// without the page scrolling and with the tabs still in view. `label` names the case in failure messages.
export async function expectPanelFitsScreen(page: Page, label: string): Promise<void> {
  const viewport = viewportOf(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const panelBox = await boxOf(page.locator('.panel-box'));
  expect(panelBox.y + panelBox.height, `${label}: panel box bottom`).toBeLessThanOrEqual(viewport.height);
  const lastControl = page.locator('.panel-box .tabpanel:not([hidden])').locator('button, summary').filter({ visible: true }).last();
  await lastControl.evaluate(control => {
    for (let element = control.parentElement; element && !element.classList.contains('editor'); element = element.parentElement) element.scrollTop = element.scrollHeight;
  });
  expect(await page.evaluate(() => window.scrollY), `${label}: page scroll`).toBe(0);
  await expect(lastControl, `${label}: last control`).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.panel-box [role="tablist"]'), `${label}: tabs`).toBeInViewport({ ratio: 1 });
}

// The number the grown-up check of kid mode asks to tap.
export async function gateNumber(page: Page): Promise<string> {
  const title = await page.locator('.kid-gate #kid-gate-title').textContent();
  const digit = title?.match(/\d/)?.[0];
  if (digit === undefined) throw new Error(`the grown-up check names no number: ${title}`);
  return digit;
}

// Taps the number the grown-up check of kid mode asks for.
export async function passGate(page: Page): Promise<void> {
  await page.locator(`.kid-gate [data-gate="${await gateNumber(page)}"]`).click();
}

// Leaves kid mode the way a grown-up does: Escape (repeated, because in full screen the browser takes
// the first one to leave full screen) opens the check, then the named number is tapped.
export async function leaveKidMode(page: Page): Promise<void> {
  await expect.poll(async () => {
    if (!(await page.locator('.kid-gate').isVisible())) await page.keyboard.press('Escape');
    return page.locator('.kid-gate').isVisible();
  }).toBe(true);
  await passGate(page);
  await expect(page.locator('.kid-mode')).toHaveCount(0);
}
