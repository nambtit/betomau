import type { Page } from '@playwright/test';
import { test, expect, seed, boxOf, areaTarget, openOptions, expectPanelFitsScreen } from './helpers.ts';

const DRAWING = '#sheet [data-colorable="drawing"] > svg';

const sheet = (page: Page) => page.locator('#sheet > svg');

// The service worker's one-time "saved for offline use" message would hide the messages checked here;
// offline.spec.ts covers the service worker.
test.use({ serviceWorkers: 'block' });

test.describe('page editor', () => {
  test('draws the sheet with header, drawing, label and footer', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page)).toHaveAttribute('viewBox', '0 0 2100 2970');
    await expect(page.locator('#sheet [data-colorable="drawing"] svg')).toHaveCount(1);
    await expect(page.locator('#sheet [data-colorable="header"]')).not.toHaveCount(0);
    await expect(page.locator('#sheet [data-colorable="label0"]')).toHaveCount(1);
    await expect(page.locator('#sheet [data-colorable="footer"]')).toHaveCount(1);
  });

  test('page options change the sheet and are remembered', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await openOptions(page);

    await page.locator('[data-toggle="header"]').uncheck();
    await expect(page.locator('#sheet [data-colorable="header"]')).toHaveCount(0);

    await page.locator('[data-setting="labelStyle"] [data-value="dotted"]').click();
    await expect(page.locator('#sheet g[data-trace]')).toHaveCount(1);

    await page.locator('[data-setting="labelLang"] [data-value="both"]').click();
    await expect(page.locator('#sheet g[data-trace]')).toHaveCount(2);

    await page.locator('[data-toggle="footer"]').uncheck();
    await expect(page.locator('#sheet [data-colorable="footer"]')).toHaveCount(0);

    await page.reload();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#sheet [data-colorable="header"]')).toHaveCount(0);
    await expect(page.locator('#sheet g[data-trace]')).toHaveCount(2);
    await expect(page.locator('[data-toggle="header"]')).not.toBeChecked();
  });

  test('the child name is drawn into the sheet', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const before = await sheet(page).evaluate(svg => svg.querySelectorAll('path').length);
    await openOptions(page);
    await page.locator('[data-text="childName"]').fill('Su Su');
    await expect.poll(() => sheet(page).evaluate(svg => svg.querySelectorAll('path').length)).toBe(before + 1);
  });

  test('previous and next move through the topic', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const nav = page.locator('.editor-head a[href^="#/p/"]');
    await nav.last().click();
    await expect(page).not.toHaveURL(/kitten$/);
    await expect(sheet(page)).toBeVisible();
    await nav.first().click();
    await expect(page).toHaveURL(/#\/p\/pets\/kitten$/);
  });

  test('tap to color fills an area, undo clears it, colors survive a reload', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-color="#3a86ff"]').click();
    const fills = page.locator('#sheet [data-fill-layer] path');

    let point = await areaTarget(page, DRAWING);
    await page.mouse.click(point.x, point.y);
    await expect(fills).toHaveCount(1);
    await expect(fills.first()).toHaveAttribute('fill', '#3a86ff');

    await page.locator('[data-action="undo"]').click();
    await expect(fills).toHaveCount(0);

    point = await areaTarget(page, DRAWING);
    await page.mouse.click(point.x, point.y);
    await expect(fills).toHaveCount(1);
    await page.reload();
    await expect(sheet(page)).toBeVisible();
    await expect(fills).toHaveCount(1);
    await expect(fills.first()).toHaveAttribute('fill', '#3a86ff');
  });

  test('every topic opens in the editor', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    const firstPages = await page.evaluate(() =>
      window.CATALOG.categories.map(c => `${c.id}/${window.CATALOG.pages.find(p => p.c === c.id)?.s}`));
    for (const id of firstPages) {
      await page.goto(`./#/p/${id}`);
      await expect(page.locator(`#sheet > svg[data-page="${id}"]`)).toBeVisible();
    }
  });

  test('a tap on the sheet while coloring is off turns coloring on', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'false');
    const point = await areaTarget(page, DRAWING);
    await page.mouse.click(point.x, point.y);
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tabpanel-color')).toBeVisible();
    await expect(page.locator('.toast')).toContainText('Đã bật tô màu');
    await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(0);
    await page.mouse.click(point.x, point.y);
    await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(1);
  });

  test('clearing the colors can be undone', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-color="#ff7eb6"]').click();
    const fills = page.locator('#sheet [data-fill-layer] path');
    for (const rank of [0, 1]) {
      const point = await areaTarget(page, DRAWING, rank);
      await page.mouse.click(point.x, point.y);
      await expect(fills).toHaveCount(rank + 1);
    }
    await page.locator('[data-action="clear"]').click();
    await expect(fills).toHaveCount(0);
    await expect(page.locator('.toast')).toContainText('Hoàn tác');
    await page.locator('[data-action="undo"]').click();
    await expect(fills).toHaveCount(2);
    await page.reload();
    await expect(fills).toHaveCount(2);
  });

  test('a name written "A - B" is drawn as two lines, never with a dash', async ({ page }) => {
    await seed(page, { lang: 'vi', settings: { labelLang: 'vi' } });
    await page.goto('./#/p/letters-vi/chu-a-breve');
    await expect(sheet(page)).toBeVisible();
    await openOptions(page);
    await expect(page.locator('#sheet [data-colorable^="label"]')).toHaveCount(2);
    // Both languages: the Vietnamese name on two lines, the English one on one line.
    await page.locator('[data-setting="labelLang"] [data-value="both"]').click();
    await expect(page.locator('#sheet [data-colorable^="label"]')).toHaveCount(3);
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await openOptions(page);
    await expect(page.locator('#sheet [data-colorable^="label"]')).toHaveCount(2);
    await page.locator('[data-setting="labelLang"] [data-value="vi"]').click();
    await expect(page.locator('#sheet [data-colorable^="label"]')).toHaveCount(1);
  });

  test('bubble letters have a thin ring and letter spacing', async ({ page }) => {
    await seed(page, { lang: 'vi', settings: { labelLang: 'vi' } });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const outline = await page.locator('#sheet [data-colorable="label0"]').evaluate((group: SVGGElement) => {
      // One dark ring and one white body per letter piece; the whole word is measured from the group.
      const outer = group.querySelector('path[fill="#222"]');
      const inner = group.querySelector('path[fill="#fff"]');
      const box = group.getBBox();
      return { outer: Number(outer?.getAttribute('stroke-width')), inner: Number(inner?.getAttribute('stroke-width')), height: box.height, width: box.width };
    });
    // About 0.068 em: under a tenth of the drawn letters' height (the earlier 0.12 em was about 0.16).
    expect(outline.outer / outline.height).toBeLessThan(0.1);
    expect(outline.outer - outline.inner).toBeGreaterThanOrEqual(9);
    await openOptions(page);
    await page.locator('[data-setting="labelStyle"] [data-value="solid"]').click();
    const solidWidth = await page.locator('#sheet path[fill="#222"]').evaluateAll((paths: SVGPathElement[]) => {
      const label = paths.filter(path => !path.closest('[data-colorable]') && !path.hasAttribute('data-brand')).sort((a, b) => b.getBBox().height - a.getBBox().height)[0];
      if (!label) throw new Error('the sheet has no solid picture name');
      return label.getBBox().width;
    });
    // The picture name (7 letters) has 6 letter gaps that are 0.05 em wider in bubble letters.
    expect(outline.width).toBeGreaterThan(solidWidth * 1.03);
  });

  test('the child name sits above the dotted line', async ({ page }) => {
    await seed(page, { lang: 'vi', settings: {}, personal: { childName: 'Gia Huy' } });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const gap = await sheet(page).evaluate(svg => {
      const dots = svg.querySelectorAll('path[stroke-dasharray="0.1 22"]');
      const lineY = Number(dots[0]?.getAttribute('d')?.split(' ')[1]);
      const name = dots[1]?.nextElementSibling;
      if (!(name instanceof SVGGraphicsElement)) throw new Error('no drawn child name after the dotted line');
      const box = name.getBBox();
      return lineY - 4.5 - (box.y + box.height);
    });
    expect(gap).toBeGreaterThan(2);
  });

  test('a stars border leaves out the header stars', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#sheet g[data-colorable="header"] polygon')).toHaveCount(2);
    await openOptions(page);
    await page.locator('[data-setting="frame"] [data-value="stars"]').click();
    await expect(page.locator('#sheet g[data-colorable="header"] polygon')).toHaveCount(0);
    await expect(page.locator('#sheet g[data-colorable="frame"] polygon')).toHaveCount(4);
  });

  test('tracing worksheets are titled "Let\'s trace" by default', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/tracing-lines/trace-lines-1-straight');
    await expect(sheet(page)).toBeVisible();
    await openOptions(page);
    const title = page.locator('[data-text="title"]');
    await expect(title).toHaveAttribute('placeholder', 'Bé tập tô');
    const header = page.locator('#sheet [data-colorable="header"] path').first();
    const defaultTitle = await header.getAttribute('d');
    await title.fill('Bé tập tô');
    await expect.poll(() => header.getAttribute('d')).toBe(defaultTitle);
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('[data-text="title"]')).toHaveAttribute('placeholder', 'Bé tô màu');
  });

  test('text fields have visible labels', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await openOptions(page);
    for (const [label, key] of [['Title text', 'title'], ['Child\'s name', 'childName'], ['Praise text', 'footerText']] as const) {
      await expect(page.getByLabel(label, { exact: true })).toHaveAttribute('data-text', key);
      await expect(page.locator('.field-label', { hasText: label })).toBeVisible();
    }
  });

  test('a drawing that cannot load shows a message, a retry button and no actions', async ({ page, pageErrors }) => {
    await seed(page, { lang: 'vi' });
    await page.route('**/data/pets.js', route => route.abort());
    await page.goto('./#/p/pets/kitten');
    const error = page.locator('#sheet .load-error');
    await expect(error).toContainText('Không tải được tranh này');
    await expect(page.locator('[data-action="print"]')).toBeDisabled();
    await expect(page.locator('[data-action="kid-mode"]')).toBeDisabled();
    await expect(page.locator('#tab-color')).toBeDisabled();
    await page.unroute('**/data/pets.js');
    await error.locator('[data-action="retry"]').click();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('[data-action="print"]')).toBeEnabled();
    // The blocked request is reported by the browser as a console error; it is expected here.
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter(message => !/data\/pets\.js|Failed to load resource|ERR_FAILED|NS_ERROR|Load failed/.test(message)));
  });
});

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const MAC_SAFARI_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

test.describe('sheet design', () => {
  test('dotted labels are single-stroke letters to trace, grey with darker start dots', async ({ page }) => {
    await seed(page, { lang: 'vi', settings: { labelStyle: 'dotted', labelLang: 'vi' } });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const trace = page.locator('#sheet g[data-trace="label0"]');
    await expect(trace).toHaveCount(1);
    const info = await trace.evaluate((group: SVGGElement) => {
      const lines = group.querySelector('g[stroke]');
      if (!lines) throw new Error('the trace has no stroked lines');
      const dashes = [...lines.querySelectorAll('path[stroke-dasharray]')];
      return {
        stroke: lines.getAttribute('stroke'),
        cap: lines.getAttribute('stroke-linecap'),
        fill: lines.getAttribute('fill'),
        dashes: dashes.length,
        starts: group.querySelectorAll('circle').length,
        startFill: group.querySelector('circle')?.closest('g')?.getAttribute('fill'),
        height: group.getBBox().height,
      };
    });
    expect(info).toMatchObject({ stroke: '#8c8c8c', cap: 'round', fill: 'none', startFill: '#4a4a4a' });
    // "Meo con" with its grave accent: M, e (letter and accent), o, c, o, n give at least 7 strokes, each with its start dot.
    expect(info.dashes).toBeGreaterThanOrEqual(7);
    expect(info.starts).toBeGreaterThanOrEqual(7);
    expect(info.height).toBeGreaterThan(100);
    await expect(page.locator('#sheet [data-colorable="label0"]')).toHaveCount(0);
  });

  test('a name the tracing font cannot write falls back to solid letters', async ({ page }) => {
    const drawing = '<circle cx="400" cy="400" r="300" fill="#fff" stroke="#222" stroke-width="12"/>';
    await seed(page, { lang: 'vi', settings: { labelStyle: 'dotted', labelLang: 'vi' }, myPages: [{ s: 'pstar', vi: 'Sao ★', en: 'Sao ★', l: 1, svg: drawing }] });
    await page.goto('./#/p/my-pages/pstar');
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#sheet g[data-trace]')).toHaveCount(0);
    expect(await sheet(page).evaluate(svg => [...svg.querySelectorAll(':scope > path[fill="#222"]')].length)).toBeGreaterThan(0);
  });

  test('sheets carry no brand line', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/vehicles/car');
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#sheet path[data-brand]')).toHaveCount(0);
    expect(await sheet(page).evaluate(svg => svg.outerHTML.includes('#9a9a9a'))).toBe(false);
  });

  test('tapping one letter of the bubble title colors only that letter', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/dinosaurs/dino-volcano');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-color').click();
    const label = page.locator('#sheet [data-colorable="label0"]');
    const whitePieces = label.locator('path[fill="#fff"]');
    expect(await whitePieces.count()).toBeGreaterThan(10);
    // Tap the middle of the first letter body that is not covered by anything else.
    const point = await label.evaluate(group => {
      for (const piece of group.querySelectorAll('path[fill="#fff"]')) {
        piece.scrollIntoView({ block: 'center' });
        const r = piece.getBoundingClientRect();
        for (const [fx, fy] of [[0.5, 0.5], [0.3, 0.5], [0.5, 0.7], [0.2, 0.3]] as const) {
          const x = r.x + r.width * fx;
          const y = r.y + r.height * fy;
          if (document.elementFromPoint(x, y) === piece) return { x, y };
        }
      }
      return null;
    });
    expect(point).not.toBeNull();
    if (!point) throw new Error('no letter body is uncovered');
    await page.mouse.click(point.x, point.y);
    await expect.poll(() => whitePieces.evaluateAll((paths: SVGPathElement[]) => paths.filter(path => path.style.fill).length)).toBe(1);
  });

  test('drawings are sized to their ink, so wide pictures use the whole width', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    for (const id of ['vehicles/car', 'pets/kitten', 'food/banh-mi']) {
      await page.goto(`./#/p/${id}`);
      await expect(sheet(page)).toBeVisible();
      const placed = await page.evaluate(pageId => {
        const bounds = window.CATALOG.pages.find(p => `${p.c}/${p.s}` === pageId)?.b;
        const svg = document.querySelector('#sheet [data-colorable="drawing"] > svg');
        if (!bounds || !svg) throw new Error(`${pageId}: no ink bounding box or no drawing on the sheet`);
        return { bounds, viewBox: (svg.getAttribute('viewBox') ?? '').split(' ').map(Number), width: Number(svg.getAttribute('width')), height: Number(svg.getAttribute('height')) };
      }, id);
      expect(placed.viewBox).toEqual([placed.bounds[0] - 10, placed.bounds[1] - 10, placed.bounds[2] + 20, placed.bounds[3] + 20]);
      // The ink keeps its proportions and fills the free width or height of the sheet.
      expect(placed.width / placed.height).toBeCloseTo((placed.viewBox[2] ?? NaN) / (placed.viewBox[3] ?? NaN), 2);
      expect(Math.max(placed.width / 1720, placed.height / 1700)).toBeGreaterThan(0.95);
    }
  });
});

test.describe('phone editor', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('has the child name under the sheet, a bottom action bar and closed extra options', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const nameInput = page.locator('#quick-name [data-text="childName"]');
    await expect(nameInput).toHaveCount(1);
    await expect(page.locator('#quick-name .field-label')).toHaveText('Tên bé');
    const sheetBox = await boxOf(page.locator('.sheet-wrap'));
    const nameBox = await boxOf(nameInput);
    expect(nameBox.y).toBeGreaterThan(sheetBox.y + sheetBox.height);

    const bar = page.locator('.action-bar');
    const barBox = await boxOf(bar);
    expect(barBox.y + barBox.height).toBeCloseTo(800, -1);
    expect(await bar.evaluate(element => getComputedStyle(element).position)).toBe('fixed');
    for (const action of ['print', 'pdf', 'toggle-list']) await expect(bar.locator(`[data-action="${action}"]`)).toBeInViewport();
    await expect(bar.locator('[data-action="print"]')).toHaveAttribute('aria-label', 'In tranh này');
    await expect(bar.locator('[data-action="toggle-list"] .label-short')).toBeVisible();

    await expect(page.locator('#tab-custom')).toHaveText('Tùy chỉnh');
    await expect(page.locator('[data-toggle="header"]')).toBeHidden();
    await page.locator('#tab-custom').click();
    await expect(page.locator('[data-toggle="header"]')).toBeAttached();
    await expect(page.locator('[data-setting="paper"]')).toBeVisible();
    // The print bar stays on screen whichever tab is open.
    for (const action of ['print', 'pdf', 'toggle-list']) await expect(bar.locator(`[data-action="${action}"]`)).toBeInViewport();
  });

  test('entering the name brings the sheet back into view, with the name drawn on it', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const before = await sheet(page).evaluate(svg => svg.querySelectorAll('path').length);
    const nameInput = page.locator('#quick-name [data-text="childName"]');
    await nameInput.fill('Su Su');
    await nameInput.press('Enter');
    await expect(page.locator('.sheet-wrap')).toBeInViewport({ ratio: 0.3 });
    await expect.poll(() => sheet(page).evaluate(svg => svg.querySelectorAll('path').length)).toBe(before + 1);
  });

  test('the name field moves into the options on a wide screen', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.setViewportSize({ width: 1200, height: 900 });
    await expect(page.locator('#name-slot [data-text="childName"]')).toHaveCount(1);
    await expect(page.locator('#quick-name')).toBeHidden();
    expect(await page.locator('.action-bar').evaluate(element => getComputedStyle(element).position)).not.toBe('fixed');
    await expect(page.locator('#tabpanel-print .action-bar')).toHaveCount(1);
  });
});

test.describe('tablet editor', () => {
  test.use({ viewport: { width: 810, height: 1080 } });

  test('shows the sheet and the options side by side in portrait', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const sheetBox = await boxOf(page.locator('.sheet-wrap'));
    const panelBox = await boxOf(page.locator('.panel'));
    expect(panelBox.x).toBeGreaterThanOrEqual(sheetBox.x + sheetBox.width);
    expect(Math.abs(panelBox.y - sheetBox.y)).toBeLessThan(20);
    expect(sheetBox.width).toBeGreaterThan(400);
  });
});

test.describe('print guidance on iPhone and iPad', () => {
  test.use({ userAgent: IPHONE_UA });

  test('the PDF is the main action, with a one-line tip', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const buttons = page.locator('.action-bar [data-action]');
    await expect(buttons.first()).toHaveAttribute('data-action', 'pdf');
    await expect(buttons.first()).toHaveClass(/btn-big/);
    await expect(page.locator('.ios-tip')).toHaveText('Mở PDF > Chia sẻ > In');
    await expect(page.locator('.safari-hint')).toHaveCount(0);
  });
});

test.describe('print guidance in desktop Safari', () => {
  test.use({ userAgent: MAC_SAFARI_UA });

  test('the small-print explanation is folded behind a question', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith('mobile'), 'a touch screen with a Mac user agent is an iPad');
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const hint = page.locator('details.safari-hint');
    await expect(hint.locator('summary')).toHaveText('Tranh in bị nhỏ?');
    await expect(hint.locator('p')).toBeHidden();
    await hint.locator('summary').click();
    await expect(hint.locator('p')).toContainText('Print headers and footers');
    await expect(page.locator('.ios-tip')).toHaveCount(0);
    await expect(page.locator('.action-bar [data-action]').first()).toHaveAttribute('data-action', 'print');
  });
});

test.describe('print guidance elsewhere', () => {
  test.use({ userAgent: CHROME_UA });

  test('no tip, print first, and other formats as small links with PNG named "Save image"', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('.ios-tip, .safari-hint')).toHaveCount(0);
    await expect(page.locator('.action-bar [data-action]').first()).toHaveAttribute('data-action', 'print');
    await expect(page.locator('.format-links')).toContainText('Định dạng khác');
    await expect(page.locator('[data-action="png"]')).toHaveText('Lưu ảnh');
    await expect(page.locator('[data-action="svg"]')).toBeVisible();
  });
});

test.describe('editor panel tabs', () => {
  test('print, color and customize are tabs; only the color tab colors the sheet', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.setViewportSize({ width: 1300, height: 900 });
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    const tabs = page.locator('.tabs [role="tab"]');
    await expect(tabs).toHaveText(['In', 'Tô màu', 'Tùy chỉnh']);
    await expect(page.locator('#tab-print')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tabpanel-print [data-action="print"]')).toBeVisible();
    await expect(page.locator('#tabpanel-color')).toBeHidden();
    await expect(page.locator('#tabpanel-custom')).toBeHidden();
    // One primary action (print, or the PDF on iPhone and iPad); the rest are quiet outline buttons.
    await expect(page.locator('#tabpanel-print .btn-big')).toHaveCount(1);
    await expect(page.locator('#tabpanel-print [data-action="toggle-list"]')).toHaveClass(/btn-ghost/);

    await page.locator('#tab-custom').click();
    await expect(page.locator('#tabpanel-custom [data-setting="frame"]')).toBeVisible();
    await expect(page.locator('#tabpanel-print')).toBeHidden();
    await expect(sheet(page)).not.toHaveClass(/coloring/);

    await page.locator('#tab-color').click();
    await expect(page.locator('#tabpanel-color .palette')).toBeVisible();
    await expect(page.locator('#sheet')).toHaveClass(/coloring/);

    // The open tab lasts for this visit.
    await page.locator('#tab-custom').click();
    await page.reload();
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('#tab-custom')).toHaveAttribute('aria-selected', 'true');
  });

  test('arrow keys move between tabs', async ({ page }) => {
    await page.goto('./#/p/pets/kitten');
    await expect(sheet(page)).toBeVisible();
    await page.locator('#tab-print').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#tab-custom')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(page.locator('#tab-print')).toHaveAttribute('aria-selected', 'true');
    // The editor's own arrow-key shortcut (previous / next picture) must not fire from the tab bar.
    await expect(page).toHaveURL(/#\/p\/pets\/kitten$/);
  });
});

test.describe('editor panel on the screen', () => {
  test('on a 1280 x 720 laptop every tab of the panel fits the screen and scrolls inside', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('./#/p/farm-animals/cow');
    await expect(sheet(page)).toBeVisible();
    for (const tab of ['color', 'print', 'custom'] as const) {
      await page.locator(`#tab-${tab}`).click();
      await expectPanelFitsScreen(page, tab);
    }
  });
});
