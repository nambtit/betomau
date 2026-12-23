// Pixel truth of tap to color: the pixel under the finger turns the chosen color. Taps are aimed from
// layout boxes, never from the app's own coordinate math: 2D points come from helpers.drawingPoint (CSS
// boxes and svg attributes, checked against a probe painted on screen), 3D points from the test hook but
// only once the screen shows the expected part there. Fills are checked by reading the screen pixel at
// the tapped point, not the app's fill layer or saved data.
// 2D editor: the first page of every topic, its three largest areas of at least 2000 square units and taps
// on the open background. 2D kid mode: a few pages at the size that fits and at the largest zoom. 3D
// editor and 3D kid mode: three parts of every model.
import type { Locator, Page } from '@playwright/test';
import { test, expect, seed, drawingPoint, pixelAt } from './helpers.ts';
import type { Rgb } from './helpers.ts';
import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { modelEntries } from '../../src/three-d/catalog.ts';

/** A point in drawing units. */
interface DrawingPoint {
  x: number;
  y: number;
}

/** A point in client pixels. */
interface ScreenPoint {
  x: number;
  y: number;
}

/** Where to tap a drawing: for each chosen area its key and candidate points inside it, best first, and
 * candidate points on its open background. */
interface TapTargets {
  areas: { id: number; points: DrawingPoint[] }[];
  background: DrawingPoint[];
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const catalogWindow: Partial<Pick<Window, 'CATALOG'>> = {};
vm.runInNewContext(readFileSync(join(root, 'catalog.js'), 'utf8'), { window: catalogWindow });
const { CATALOG } = catalogWindow;
if (!CATALOG) throw new Error('catalog.js defines no window.CATALOG');

const DRAWING = '#sheet [data-colorable="drawing"] > svg';
const KID_DRAWING = '.kid-zoom svg';
const WHITE: Rgb = [255, 255, 255];
// One color per tapped area, far from white, from the line color and from each other.
const AREA_COLORS = ['#ff4d4d', '#3a86ff', '#2fbf71'];
// Smallest area tapped, in square units, and how many areas of a drawing are tapped.
const MIN_AREA = 2000;
const AREAS_PER_DRAWING = 3;
// Most open background points tapped per drawing.
const BACKGROUND_TAPS = 2;
// Most candidate points tried per area for one that shows white.
const AREA_CANDIDATES = 6;
// Distance in drawing units that a tap point keeps from the edge of its area, so the 3 x 3 pixels read
// around it lie inside the area at every screen scale.
const CLEARANCE = 6;
// Largest difference per channel between a flat fill on screen and its color.
const FLAT_TOLERANCE = 6;
// 3D parts: the colors that mark the parts to tap (filled by name from the part list) and the color the
// taps fill with; and the largest difference per channel from the chosen color times one cel shading
// band factor (0.82 to 1).
const PART_MARKS = ['#3a86ff', '#2fbf71', '#ffd93d'];
const PART_TAP_COLOR = '#ff4d4d';
const SHADED_TOLERANCE = 10;
const KID_PAGES = ['farm-animals/calf', 'pets/kitten', 'vehicles/airplane'];

const rgbOf = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
// The largest difference per channel between two colors.
const colorDistance = (a: Rgb, b: Rgb): number => Math.max(...a.map((value, i) => Math.abs(value - (b[i] ?? 0))));
// The largest difference per channel between a color on screen and the chosen color times the cel shading
// band factor (0.82 to 1) that fits it best.
function shadedDistance(shown: Rgb, chosen: Rgb): number {
  const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const factor = Math.min(1, Math.max(0.82, dot(shown, chosen) / dot(chosen, chosen)));
  return colorDistance(shown, [chosen[0] * factor, chosen[1] * factor, chosen[2] * factor]);
}

// A tap with a finger on touch screens and with the mouse elsewhere.
async function tap(page: Page, point: ScreenPoint): Promise<void> {
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

// Runs in the page: tap targets of the drawing shown by the <svg> matching `svgSelector`, from the app's
// area detection run on the drawing without its fills. Areas: the `count` largest of at least `minArea`
// square units (the largest one when none is that big), each with up to `candidateCount` points at least
// `clearance` units inside it: the detector's inside point when it is that far in, then such points of a
// grid, nearest to it first and at least 3 clearances apart (a guide line drawn across an area, as on
// tracing pages, can cover one of them).
// Background: the points that belong to no area among those 5 units inside the edges of the viewBox at
// the middle, then a quarter and three quarters along each edge (away from rounded corners), in that order.
async function tapTargetsInPage({ svgSelector, minArea, count, clearance, candidateCount }: { svgSelector: string; minArea: number; count: number; clearance: number; candidateCount: number }): Promise<TapTargets> {
  while (!window.BCB_REGIONS) await new Promise(resolve => setTimeout(resolve, 50));
  const svg = document.querySelector(svgSelector);
  if (!(svg instanceof SVGSVGElement)) throw new Error(`no drawing matches ${svgSelector}`);
  const drawing = svg.cloneNode(true);
  if (!(drawing instanceof SVGSVGElement)) throw new Error(`${svgSelector} did not clone into an <svg>`);
  drawing.querySelector('[data-fill-layer]')?.remove();
  const map = await window.BCB_REGIONS.mapDrawing(drawing.innerHTML);
  const sorted = map.areas().sort((a, b) => b.area - a.area);
  const chosen = sorted.filter(area => area.area >= minArea).slice(0, count);
  const largest = sorted[0];
  if (!chosen.length && largest) chosen.push(largest);
  const isClear = (id: number, x: number, y: number): boolean => {
    if (map.areaAt(x, y) !== id) return false;
    for (const radius of [clearance / 2, clearance]) {
      for (let step = 0; step < 16; step++) {
        const angle = (step * Math.PI) / 8;
        if (map.areaAt(x + radius * Math.cos(angle), y + radius * Math.sin(angle)) !== id) return false;
      }
    }
    return true;
  };
  const areas = chosen.map(({ id, x, y }) => {
    const gridPoints: DrawingPoint[] = [];
    for (let gy = 0; gy <= 800; gy += 2) {
      for (let gx = 0; gx <= 800; gx += 2) if (isClear(id, gx, gy)) gridPoints.push({ x: gx, y: gy });
    }
    gridPoints.sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2));
    const points: DrawingPoint[] = isClear(id, x, y) ? [{ x, y }] : [];
    for (const point of gridPoints) {
      if (points.length === candidateCount) break;
      if (points.every(taken => Math.hypot(taken.x - point.x, taken.y - point.y) >= 3 * clearance)) points.push(point);
    }
    return { id, points: points.length ? points : [{ x, y }] };
  });
  const [vx, vy, vw, vh] = (svg.getAttribute('viewBox') ?? '0 0 800 800').split(/[\s,]+/).map(Number);
  const [left, top, right, bottom] = [(vx ?? 0) + 5, (vy ?? 0) + 5, (vx ?? 0) + (vw ?? 800) - 5, (vy ?? 0) + (vh ?? 800) - 5];
  const candidates: DrawingPoint[] = [];
  for (const share of [0.5, 0.25, 0.75]) {
    const x = left + (right - left) * share;
    const y = top + (bottom - top) * share;
    candidates.push({ x, y: top }, { x: left, y }, { x, y: bottom }, { x: right, y });
  }
  const background = candidates.filter(({ x, y }) => map.areaAt(x, y) === 0);
  return { areas, background };
}

// Taps the open background of a drawing (at most BACKGROUND_TAPS white points), then each target area
// with its own color picked in `palette`, at its first candidate point that shows white, and checks the
// screen: a background tap leaves its white pixel white and fills nothing, an area tap turns the pixel
// under it to the picked color and adds exactly one fill to `fills`, and every area keeps its color to
// the end. `label` names the drawing in failure messages.
async function expectTapsFill(page: Page, svgSelector: string, palette: Locator, fills: Locator, label: string): Promise<void> {
  const targets = await page.evaluate(tapTargetsInPage, { svgSelector, minArea: MIN_AREA, count: AREAS_PER_DRAWING, clearance: CLEARANCE, candidateCount: AREA_CANDIDATES });
  expect(targets.areas.length, `${label}: colorable areas`).toBeGreaterThan(0);
  await palette.locator(`[data-color="${AREA_COLORS[0]}"]`).click();
  const whiteBackground: DrawingPoint[] = [];
  for (const target of targets.background) {
    if (whiteBackground.length === BACKGROUND_TAPS) break;
    const point = await drawingPoint(page, svgSelector, target.x, target.y);
    if (colorDistance(await pixelAt(page, point), WHITE) > FLAT_TOLERANCE) continue;
    whiteBackground.push(target);
    await tap(page, point);
  }
  expect(whiteBackground.length, `${label}: white open background points`).toBeGreaterThan(0);
  const tapped: { target: DrawingPoint; color: string }[] = [];
  for (const [i, area] of targets.areas.entries()) {
    const color = AREA_COLORS[i] ?? '#ff4d4d';
    await palette.locator(`[data-color="${color}"]`).click();
    let target: DrawingPoint | null = null;
    for (const candidate of area.points) {
      if (colorDistance(await pixelAt(page, await drawingPoint(page, svgSelector, candidate.x, candidate.y)), WHITE) > FLAT_TOLERANCE) continue;
      target = candidate;
      break;
    }
    if (!target) throw new Error(`${label}: area ${area.id} shows no white pixel at ${JSON.stringify(area.points)}`);
    const point = await drawingPoint(page, svgSelector, target.x, target.y);
    const where = `${label}: area ${area.id} at drawing point (${target.x}, ${target.y}), screen point (${point.x.toFixed(1)}, ${point.y.toFixed(1)})`;
    await tap(page, point);
    await expect(fills, `${where}: one more fill, none from the background taps`).toHaveCount(i + 1);
    await expect.poll(async () => colorDistance(await pixelAt(page, point), rgbOf(color)), { message: `${where} shows ${color} after the tap` }).toBeLessThanOrEqual(FLAT_TOLERANCE);
    tapped.push({ target, color });
  }
  for (const target of whiteBackground) {
    const point = await drawingPoint(page, svgSelector, target.x, target.y);
    expect(colorDistance(await pixelAt(page, point), WHITE), `${label}: open background at (${target.x}, ${target.y}) stays white`).toBeLessThanOrEqual(FLAT_TOLERANCE);
  }
  // Each area still shows its own color once all are filled: no later tap recolored an earlier area.
  for (const { target, color } of tapped) {
    const point = await drawingPoint(page, svgSelector, target.x, target.y);
    expect(colorDistance(await pixelAt(page, point), rgbOf(color)), `${label}: area at (${target.x}, ${target.y}) keeps ${color}`).toBeLessThanOrEqual(FLAT_TOLERANCE);
  }
}

// Opens a page in the editor with the color tab open.
async function openEditor(page: Page, id: string): Promise<void> {
  await page.goto(`./#/p/${id}`);
  await expect(page.locator(`#sheet > svg[data-page="${id}"]`)).toBeVisible();
  await page.locator('#tab-color').click();
}

test.describe.configure({ mode: 'parallel' });
// No "saved for offline use" message over the drawing.
test.use({ serviceWorkers: 'block' });

test.describe('2D editor: a tap fills the area under the finger', () => {
  for (const category of CATALOG.categories) {
    const firstPage = CATALOG.pages.find(catalogPage => catalogPage.c === category.id);
    if (!firstPage) continue;
    const id = `${firstPage.c}/${firstPage.s}`;
    test(`${id}: the pixel under the finger turns the chosen color, the open background stays white`, async ({ page }) => {
      await seed(page, { lang: 'vi' });
      await openEditor(page, id);
      await expectTapsFill(page, DRAWING, page.locator('#tabpanel-color'), page.locator('#sheet [data-fill-layer] path'), id);
    });
  }
});

test.describe('2D kid mode: a tap fills the area under the finger', () => {
  for (const id of KID_PAGES) {
    for (const zoomed of [false, true]) {
      test(`${id}, ${zoomed ? 'zoomed in 3 times' : 'at the size that fits'}: the pixel under the finger turns the chosen color`, async ({ page }) => {
        await seed(page, { lang: 'vi', kidTip: true });
        await openEditor(page, id);
        await page.locator('[data-action="kid-mode"]').click();
        const overlay = page.locator('.kid-mode');
        await expect(overlay).toBeVisible();
        const frame = overlay.locator('.kid-zoom');
        // The drawing's width as a multiple of its frame's.
        const scale = () => frame.evaluate(element => (element.querySelector('svg')?.getBoundingClientRect().width ?? 0) / element.clientWidth);
        if (zoomed) {
          const zoomIn = overlay.locator('[data-kid-tool="in"]');
          for (let i = 0; i < 6; i++) await zoomIn.click();
          await expect.poll(scale).toBeCloseTo(3, 2);
        } else {
          await expect.poll(scale).toBeCloseTo(1, 2);
        }
        await expectTapsFill(page, KID_DRAWING, overlay.locator('.kid-palette'), overlay.locator('[data-fill-layer] path'), `${id} in kid mode`);
      });
    }
  }
});

test.describe('3D: a tap fills the part under the finger', () => {
  // No idle turn.
  test.use({ reducedMotion: 'reduce' });
  for (const { id } of modelEntries) {
    for (const kidMode of [false, true]) {
      test(`${id}${kidMode ? ' in kid mode' : ''}: the pixel under the finger turns the chosen color`, async ({ page }) => {
        test.setTimeout(120_000);
        await seed(page, { lang: 'vi', kidTip: true });
        await page.goto(`./#/3d/${id}`);
        await page.waitForFunction(() => window.BCB_3D_TEST !== undefined, null, { timeout: 30_000 });
        await page.locator('#stage3d').scrollIntoViewIfNeeded();
        // The first three white, non-detail parts that show from the starting view.
        const keys = await page.evaluate(count => {
          const hook = window.BCB_3D_TEST;
          if (!hook) throw new Error('no 3D editor is open');
          return hook.parts().filter(part => !part.detail && part.base === '#ffffff' && hook.partPoint(part.key)).slice(0, count).map(part => part.key);
        }, PART_MARKS.length);
        expect(keys, 'parts that show').toHaveLength(PART_MARKS.length);
        // Each part gets its own mark color by name, through the part list, so the screen tells which
        // pixels show which part.
        await page.locator('.part-list > summary').click();
        for (const [i, key] of keys.entries()) {
          await page.locator(`.three-d-editor .palette [data-color="${PART_MARKS[i]}"]`).click();
          await page.locator(`[data-part="${key}"]`).click();
        }
        let palette = page.locator('.three-d-editor .palette');
        if (kidMode) {
          await page.locator('[data-action="kid-mode"]').click();
          await expect(page.locator('.kid-mode #stage3d')).toBeVisible();
          palette = page.locator('.kid-mode .kid-palette');
        }
        await palette.locator(`[data-color="${PART_TAP_COLOR}"]`).click();
        await page.locator('#stage3d').scrollIntoViewIfNeeded();
        for (const [i, key] of keys.entries()) {
          const mark = PART_MARKS[i] ?? '';
          // A candidate point from the test hook, once the stage has settled.
          const partPoint = () => page.evaluate(partKey => window.BCB_3D_TEST?.partPoint(partKey) ?? null, key);
          let point = await partPoint();
          await expect.poll(async () => {
            const previous = point;
            await page.waitForTimeout(50);
            point = await partPoint();
            return previous !== null && point !== null && previous.x === point.x && previous.y === point.y;
          }, { message: `${id}: ${key} shows at a settled point` }).toBe(true);
          if (!point) throw new Error(`${id}: ${key} does not show`);
          const where = `${id}${kidMode ? ' in kid mode' : ''}: ${key} at screen point (${point.x.toFixed(1)}, ${point.y.toFixed(1)})`;
          const onCanvas = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id === 'view3d', point);
          expect(onCanvas, `${where} is on the 3D canvas`).toBe(true);
          expect(shadedDistance(await pixelAt(page, point), rgbOf(mark)), `${where} shows the part's mark ${mark} before the tap`).toBeLessThanOrEqual(SHADED_TOLERANCE);
          await tap(page, point);
          const tapped = point;
          await expect.poll(async () => shadedDistance(await pixelAt(page, tapped), rgbOf(PART_TAP_COLOR)), { message: `${where} shows ${PART_TAP_COLOR} after the tap` }).toBeLessThanOrEqual(SHADED_TOLERANCE);
        }
      });
    }
  }
});
