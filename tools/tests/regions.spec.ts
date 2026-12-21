// Area coloring rules, checked on the drawings themselves rather than on fixed images:
// 1. Every enclosed space is its own area, like a paint bucket: filling it colors that space and nothing
//    inside any other area. A line drawn across an object (pumpkin ribs) and an object in front of another
//    (fence rails across a picket) both separate what gets colored.
// 2. The open background around a drawing is never colored.
// 3. Coloring every area keeps the drawing's lines visible.
// 4. A page has no more colorable areas than its age level allows (level 1: 8, level 2: 20, level 3: 35;
//    areas under 200 square units such as eye highlights are not counted), as tools/areas.ts reports.
// Every page is checked in desktop Chromium; the other engines check the first pages of each topic.
import { test, expect, drawingPoint } from './helpers.ts';
import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import type { Level } from '../../src/app/types.ts';

/** A drawing to check: its page id "<topic>/<slug>" and its age level. */
interface DrawingCheck {
  id: string;
  level: Level;
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const catalogWindow: Partial<Pick<Window, 'CATALOG'>> = {};
vm.runInNewContext(readFileSync(join(root, 'catalog.js'), 'utf8'), { window: catalogWindow });
const { CATALOG } = catalogWindow;
if (!CATALOG) throw new Error('catalog.js defines no window.CATALOG');
const DRAWING = '#sheet [data-colorable="drawing"] > svg';

// Runs in the page: colors every area of each drawing with its own color, renders the result at the
// area detector's resolution and reports every rule broken.
async function checkDrawings(drawings: DrawingCheck[]): Promise<string[]> {
  const SIZE = 1200;
  const BUDGETS: Record<Level, number> = { 1: 8, 2: 20, 3: 35 };
  const render = (svgText: string) => new Promise<Uint8ClampedArray>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        reject(new Error('no 2D canvas context'));
        return;
      }
      context.fillStyle = '#fff';
      context.fillRect(0, 0, SIZE, SIZE);
      context.drawImage(image, 0, 0, SIZE, SIZE);
      URL.revokeObjectURL(url);
      resolve(context.getImageData(0, 0, SIZE, SIZE).data);
    };
    image.onerror = reject;
    image.src = url;
  });
  const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="${SIZE}" height="${SIZE}">${body}</svg>`;
  const colorOf = (i: number): [number, number, number] => [30 + ((i * 53) % 200), 30 + Math.floor(i / 200) * 40, 230];
  // Red, green and blue of the RGBA pixel starting at byte p; 0 past the end of the pixels.
  const rgbAt = (pixels: Uint8ClampedArray, p: number): [number, number, number] => [pixels[p] ?? 0, pixels[p + 1] ?? 0, pixels[p + 2] ?? 0];
  const darkCount = (pixels: Uint8ClampedArray) => {
    let count = 0;
    for (let p = 0; p < pixels.length; p += 4) {
      const [r, g, b] = rgbAt(pixels, p);
      if (r + g + b < 3 * 100) count++;
    }
    return count;
  };

  const problems: string[] = [];
  for (const { id, level } of drawings) {
    const inner = window.BCB_DRAWINGS?.[id];
    if (!window.BCB_REGIONS || inner === undefined) {
      problems.push(`${id}: the drawing or the area detection did not load`);
      continue;
    }
    const map = await window.BCB_REGIONS.mapDrawing(inner);
    const areas = map.areas().filter(area => area.area >= 20);
    const counted = areas.filter(area => area.area >= 200).length;
    if (counted > BUDGETS[level]) problems.push(`${id}: ${counted} colorable areas, over the level ${level} budget of ${BUDGETS[level]}`);
    const fills = areas.map((area, i) => `<path d="${map.path(area.id)}" fill="rgb(${colorOf(i).join(',')})" fill-rule="evenodd"/>`).join('');
    const plain = await render(wrap(inner));
    const colored = await render(wrap(inner + fills));
    areas.forEach((area, i) => {
      const expected = colorOf(i);
      for (const piece of area.pieces) {
        const x = Math.floor(piece.x * SIZE / 800);
        const y = Math.floor(piece.y * SIZE / 800);
        const p = (y * SIZE + x) * 4;
        const actual = rgbAt(colored, p);
        const differs = (k: 0 | 1 | 2) => Math.abs(actual[k] - expected[k]) > 3;
        if (differs(0) || differs(1) || differs(2)) {
          problems.push(`${id}: area piece at (${piece.x.toFixed(0)}, ${piece.y.toFixed(0)}) shows rgb(${actual}) instead of its area's color`);
        }
      }
    });
    for (const [x, y] of [[2, 2], [SIZE - 3, 2], [2, SIZE - 3], [SIZE - 3, SIZE - 3]] as const) {
      const p = (y * SIZE + x) * 4;
      const before = rgbAt(plain, p);
      const after = rgbAt(colored, p);
      const wasWhite = before.every(value => value > 250);
      if (wasWhite && after.some(value => value < 250)) {
        problems.push(`${id}: the open background at corner (${x}, ${y}) got colored`);
      }
    }
    const linesBefore = darkCount(plain);
    const linesAfter = darkCount(colored);
    if (linesAfter < linesBefore * 0.6) problems.push(`${id}: only ${linesAfter} of ${linesBefore} line pixels remain visible`);
    if (!areas.length) problems.push(`${id}: no colorable area found`);
    if (areas.some(area => area.pieces.length > 1)) problems.push(`${id}: an area fills several separate pieces at once`);
  }
  return problems;
}

test.describe('area coloring rules', () => {
  for (const category of CATALOG.categories) {
    test(`every area of ${category.id} fills on its own, keeps its lines and fits the age budget`, async ({ page }, testInfo) => {
      test.setTimeout(240_000);
      const topicDrawings = CATALOG.pages.filter(p => p.c === category.id).map(p => ({ id: `${p.c}/${p.s}`, level: p.l }));
      const drawings = testInfo.project.name === 'chrome' ? topicDrawings : topicDrawings.slice(0, 2);
      await page.goto('./');
      await page.addScriptTag({ url: 'assets/regions.js' });
      await page.addScriptTag({ url: `data/${category.id}.js` });
      expect(await page.evaluate(checkDrawings, drawings)).toEqual([]);
    });
  }
});

test.describe('area coloring in the editor', () => {
  test('a pumpkin rib line splits the pumpkin into separately colored segments', async ({ page }) => {
    await page.goto('./#/p/farm-animals/scarecrow');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-color="#ff9f1c"]').click();
    // The left pumpkin is an ellipse centered at (140, 680), 160 units wide, with rib lines near x = 100,
    // 140 and 180; (160, 680) lies in the segment right of the middle rib.
    const point = await drawingPoint(page, DRAWING, 160, 680);
    await page.mouse.click(point.x, point.y);
    const fills = page.locator('#sheet [data-fill-layer] path');
    await expect(fills).toHaveCount(1);
    const box = await fills.first().evaluate((path: SVGGraphicsElement) => { const { x, width } = path.getBBox(); return { x, width }; });
    expect(box.width).toBeLessThan(60);
    expect(box.x).toBeGreaterThan(130);

    const neighbour = await drawingPoint(page, DRAWING, 120, 680);
    await page.mouse.click(neighbour.x, neighbour.y);
    await expect(fills).toHaveCount(2);
  });

  test('each piece of a fence picket between the rails colors on its own', async ({ page }) => {
    await page.goto('./#/p/farm-animals/fence-and-chick');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    // Picket 1 spans x 60-120, y 360-700; the rails cover y 450-504 and 590-644, so the picket shows as
    // three pieces: the top (y < 450), the middle and the bottom (y > 644). Tapping the top fills only it.
    const pickTop = await drawingPoint(page, DRAWING, 90, 420);
    await page.mouse.click(pickTop.x, pickTop.y);
    const fills = page.locator('#sheet [data-fill-layer] path');
    await expect(fills).toHaveCount(1);
    const box = await fills.first().evaluate((path: SVGGraphicsElement) => { const { y, height } = path.getBBox(); return { y, height }; });
    expect(box.y + box.height).toBeLessThan(460);
    const pickMiddle = await drawingPoint(page, DRAWING, 90, 547);
    await page.mouse.click(pickMiddle.x, pickMiddle.y);
    await expect(fills).toHaveCount(2);
  });

  test('the open background is not colored, an enclosed gap is', async ({ page }) => {
    await page.goto('./#/p/farm-animals/fence-and-chick');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    const fills = page.locator('#sheet [data-fill-layer] path');
    const sky = await drawingPoint(page, DRAWING, 170, 250);
    await page.mouse.click(sky.x, sky.y);
    await page.waitForTimeout(300);
    await expect(fills).toHaveCount(0);
    // The gap between pickets 1 and 2 and between the two rails is closed on all sides.
    const gap = await drawingPoint(page, DRAWING, 170, 547);
    await page.mouse.click(gap.x, gap.y);
    await expect(fills).toHaveCount(1);
  });

  test('one of three diamonds drawn in a single path colors on its own', async ({ page }) => {
    await page.goto('./#/p/fantasy/magic-lamp');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    // The lamp body carries three diamonds centred at (300, 535), (400, 550) and (500, 535), all in one <path>.
    const middle = await drawingPoint(page, DRAWING, 400, 550);
    await page.mouse.click(middle.x, middle.y);
    const fills = page.locator('#sheet [data-fill-layer] path');
    await expect(fills).toHaveCount(1);
    const box = await fills.first().evaluate((path: SVGGraphicsElement) => { const { x, width } = path.getBBox(); return { x, width }; });
    expect(box.width).toBeLessThan(70);
    expect(box.x).toBeGreaterThan(360);
  });

  test('a tap right on a line colors the area next to it', async ({ page }) => {
    await page.goto('./#/p/farm-animals/scarecrow');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    const onRib = await drawingPoint(page, DRAWING, 140, 690);
    await page.mouse.click(onRib.x, onRib.y);
    await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(1);
  });
});
