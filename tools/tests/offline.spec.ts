import { test, expect } from './helpers.ts';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fileUrl = (hash: string) => `${pathToFileURL(resolve(siteRoot, 'index.html')).href}${hash}`;

test.describe('offline use', () => {
  test('works when opened straight from disk', async ({ page }) => {
    await page.goto(fileUrl('#/'));
    const categories = await page.evaluate(() => window.CATALOG.categories.length);
    await expect(page.locator('.category-card')).toHaveCount(categories);

    await page.goto(fileUrl('#/p/holidays/den-ong-sao'));
    await page.reload();
    await expect(page.locator('#sheet > svg[data-page="holidays/den-ong-sao"]')).toBeVisible();
    await expect(page.locator('#sheet [data-colorable="label0"]')).toHaveCount(1);
  });

  test('keeps working without internet after the first visit', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only');
    await page.goto('./');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
    const cached = await page.evaluate(async () => {
      const [name] = await caches.keys();
      if (name === undefined) throw new Error('no offline cache');
      return (await (await caches.open(name)).keys()).length;
    });
    const expected = await page.evaluate(() => window.CATALOG.pages.length);
    expect(cached).toBeGreaterThan(expected);

    await context.setOffline(true);
    await page.goto('./#/p/music/dan-bau');
    await page.reload();
    await expect(page.locator('#sheet > svg[data-page="music/dan-bau"]')).toBeVisible();
    await page.goto('./#/c/space');
    const thumbnails = page.locator('.card img');
    await expect(thumbnails.first()).toBeVisible();
    for (const img of await thumbnails.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    }
  });

  test('opened from disk, the settings page says the site already works offline', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('bcb:lang', '"en"'));
    await page.goto(fileUrl('#/settings'));
    await expect(page.locator('#offline-status')).toHaveText('The site is opened from a file on this device and already works offline.');
    await expect(page.locator('#offline-actions')).toBeHidden();
  });

  test('the settings page shows, refreshes and deletes the offline copy', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only');
    await page.addInitScript(() => localStorage.setItem('bcb:lang', '"en"'));
    await page.goto('./');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
    const cached = await page.evaluate(async () => {
      const [name] = await caches.keys();
      if (name === undefined) throw new Error('no offline cache');
      return (await (await caches.open(name)).keys()).length;
    });
    await page.goto('./#/settings');
    const status = page.locator('#offline-status');
    await expect(status).toContainText(`${cached} files saved on this device.`);
    await page.locator('[data-act="offline-refresh"]').click();
    await expect(page.locator('.toast')).toHaveText('Offline copy refreshed', { timeout: 30_000 });
    await expect(status).toContainText(`${cached} files saved`);
    await page.locator('[data-act="offline-delete"]').click();
    await expect(status).toHaveText(/^No offline copy on this device yet\./);
    expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(0);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
    // Refreshing without a copy installs it again.
    await page.locator('[data-act="offline-refresh"]').click();
    await expect(status).toContainText('files saved on this device.', { timeout: 30_000 });
  });
});
