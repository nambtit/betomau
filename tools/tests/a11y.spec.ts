// Accessibility checks: text contrast on colored controls, visible keyboard focus, names of controls,
// touch target sizes, status messages and reduced motion.
import type { Locator } from '@playwright/test';
import { test, expect, seed, boxOf, openOptions } from './helpers.ts';

test.use({ serviceWorkers: 'block' });

// Contrast ratio (WCAG) between an element's text color and the background behind it: the element's own
// background color, or when that is fully transparent, the nearest ancestor's non-transparent one.
function contrastOf(locator: Locator): Promise<number> {
  return locator.evaluate(element => {
    const channels = (color: string) => {
      const [r, g, b, alpha] = (color.match(/[\d.]+/g) ?? []).map(Number);
      if (r === undefined || g === undefined || b === undefined) throw new Error(`unreadable color ${color}`);
      return { r, g, b, alpha: alpha ?? 1 };
    };
    const linear = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (color: string) => {
      const { r, g, b } = channels(color);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    let backdrop: Element | null = element;
    while (backdrop && channels(getComputedStyle(backdrop).backgroundColor).alpha === 0) backdrop = backdrop.parentElement;
    const background = backdrop ? getComputedStyle(backdrop).backgroundColor : 'rgb(255, 255, 255)';
    const text = luminance(getComputedStyle(element).color);
    const back = luminance(background);
    return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
  });
}

test.describe('accessibility', () => {
  test('text on colored buttons and badges has a contrast of at least 4.5:1', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: ['pets/kitten'] });
    await page.goto('./#/c/pets');
    const targets = [
      page.locator('.badge#print-count'),
      page.locator('.lang-switch button.active'),
      page.locator('.chip.active').first(),
      page.locator('.level-1').first(),
      page.locator('.level-2').first(),
      page.locator('[data-action="add-category"]'),
      page.locator('.site-version'),
    ];
    for (const target of targets) expect(await contrastOf(target)).toBeGreaterThanOrEqual(4.5);
    await page.goto('./#/c/wild-animals');
    expect(await contrastOf(page.locator('.level-3').first())).toBeGreaterThanOrEqual(4.5);

    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    for (const action of ['print', 'pdf', 'kid-mode']) {
      expect(await contrastOf(page.locator(`[data-action="${action}"]`))).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('keyboard focus is visible on buttons, switches and the search box', async ({ page, browserName }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    // A key press first, so the browser treats the following focus changes as keyboard focus.
    await page.keyboard.press('Shift');
    await page.locator('#search').focus();
    await expect.poll(() => page.locator('label.search').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');

    await page.locator('[data-level="1"]').focus();
    await page.keyboard.press('Shift');
    await expect.poll(() => page.locator('[data-level="1"]').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');

    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    test.skip(browserName === 'webkit', 'WebKit only shows keyboard focus on controls reached with the Tab key');
    await page.locator('#tab-print').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-color')).toBeFocused();
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => page.locator('#tab-color').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  });

  test('colors and the eraser are named in the site language', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    await expect(page.getByRole('button', { name: 'Đỏ', exact: true })).toHaveAttribute('data-color', '#ff4d4d');
    await expect(page.getByRole('button', { name: 'Tẩy', exact: true })).toHaveAttribute('data-color', '#ffffff');
    await page.locator('[data-lang="en"]').click();
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute('data-color', '#ff4d4d');
    await expect(page.getByRole('button', { name: 'Eraser', exact: true })).toHaveAttribute('data-color', '#ffffff');
    await expect(page.getByRole('button', { name: 'Sky blue', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });

  test('touch targets are at least 44 px', async ({ page }) => {
    await seed(page, { lang: 'vi', printList: ['pets/kitten', 'fruits/apple'] });
    // Checks the first few elements matching each selector on the current view.
    const checkSizes = async (selectors: string[], { widthToo = true } = {}) => {
      for (const selector of selectors) {
        const elements = (await page.locator(selector).all()).slice(0, 6);
        expect(elements.length, selector).toBeGreaterThan(0);
        for (const element of elements) {
          const box = await boxOf(element);
          // Rounded, as engines lay out fractional pixels slightly differently.
          expect(Math.round(box.height), selector).toBeGreaterThanOrEqual(44);
          if (widthToo) expect(Math.round(box.width), selector).toBeGreaterThanOrEqual(44);
        }
      }
    };
    await page.goto('./#/c/pets');
    await checkSizes(['.lang-switch button', '[data-level]', '.card .add', '.chips a.chip']);
    await page.goto('./');
    await checkSizes(['[data-booklet-add]', '[data-booklet-pdf]', '.beta-link', '.footer-links a']);
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await checkSizes(['.tabs [role="tab"]', '.action-bar .btn', '.format-links .btn-link']);
    await openOptions(page);
    await checkSizes(['.seg button', '.switch-row', '.check']);
    await page.locator('#tab-color').click();
    await checkSizes(['.palette .swatch', '.color-steps .btn']);
    await page.goto('./#/print');
    await checkSizes(['#per-sheet button', '.print-item button', '.drag-handle', '#print-options > summary']);
    await page.goto('./#/b/tet');
    await checkSizes(['.pick', '.booklet-actions .btn']);
    await page.goto('./');
    await page.locator('#search').fill('tet');
    await expect(page.locator('.match-card').first()).toBeVisible();
    await checkSizes(['.match-card'], { widthToo: false });
    await page.locator('#search').fill('xyzxyz');
    await expect(page.locator('.link-button').first()).toBeVisible();
    await checkSizes(['.link-button', '.empty-search .chip'], { widthToo: false });
  });

  test('messages go to status regions', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/c/pets');
    await page.locator('[data-add="pets/kitten"]').click();
    const toast = page.locator('.toast');
    await expect(toast).toHaveAttribute('role', 'status');
    await expect(toast).toHaveText('Đã thêm vào danh sách in');
    await expect(toast).toBeHidden({ timeout: 5000 });
  });

  test('animations and transitions stop when reduced motion is asked for', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const duration = await page.locator('.category-card').first().evaluate(el => getComputedStyle(el).transitionDuration);
    expect(duration.split(',').every(value => parseFloat(value) === 0)).toBe(true);
  });

  test('the photo box can be moved and resized with the keyboard, and its handles are 44 px', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/photo');
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 300;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2D canvas context');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 400, 300);
      context.fillStyle = '#e33';
      context.fillRect(150, 100, 100, 100);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    });
    await page.locator('#photo-input').setInputFiles({ name: 'square.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    const box = page.locator('.subject-box');
    await expect(box).toBeVisible();
    await expect(box).toHaveAttribute('aria-label', /phím mũi tên/);
    for (const corner of await page.locator('.corner').all()) {
      const size = await boxOf(corner);
      expect(size.width).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeGreaterThanOrEqual(44);
    }
    const style = () => box.evaluate(element => ({ left: parseFloat(element.style.left), top: parseFloat(element.style.top), width: parseFloat(element.style.width), height: parseFloat(element.style.height) }));
    expect(await style()).toEqual({ left: 15, top: 15, width: 70, height: 70 });
    await box.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    expect(await style()).toEqual({ left: 17, top: 17, width: 70, height: 70 });
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+ArrowUp');
    expect(await style()).toEqual({ left: 17, top: 17, width: 68, height: 68 });
  });
});
