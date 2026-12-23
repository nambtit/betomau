// Site updates and resetting the site: the notice when a newer version has taken over, the "Version &
// updates" box of the Settings page with "Check for updates" and "Refresh the site", the ?refresh link
// and the footer link to the box. Tests that need a service worker run in Chromium only (Playwright drives
// service workers there). Tests that publish a "new version" start their own site server, which answers
// with `Cache-Control: max-age=600` like GitHub Pages, so other tests never see the new version.
import type { Page } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { siteHandler } from '../site-server.ts';
import { test as base, expect, seed, boxOf, leaveKidMode } from './helpers.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const fileUrl = (hash: string) => `${pathToFileURL(resolve(root, 'index.html')).href}${hash}`;
/** The version in the committed assets/version.js. */
const COMMITTED_VERSION = readFileSync(resolve(root, 'assets/version.js'), 'utf8').match(/'(\d{12})'/)?.[1] ?? 'missing';
/** The version the tests publish as the update. */
const NEW_VERSION = '209912312359';
const WORKER_ONLY = 'Playwright drives service workers in Chromium only';

/** A private site server: its address and the files it serves in place of the real ones. */
interface TestSite {
  url: string;
  replacements: Map<string, string>;
}

const test = base.extend<{ site: TestSite }>({
  site: async ({}, use) => {
    const replacements = new Map<string, string>();
    const server = createServer(siteHandler(root, { replacements, maxAge: 600 }));
    await new Promise<void>(done => server.listen(0, done));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('the test site server has no port');
    await use({ url: `http://localhost:${address.port}/`, replacements });
    server.closeAllConnections();
    await new Promise(done => server.close(done));
  },
});

// Publishes a new version on the site server: assets/version.js says NEW_VERSION and sw.js names another
// cache, as a deploy does.
function publishNewVersion(site: TestSite): void {
  site.replacements.set('assets/version.js', `window.BCB_VERSION = '${NEW_VERSION}';\n`);
  const worker = readFileSync(resolve(root, 'sw.js'), 'utf8');
  site.replacements.set('sw.js', worker.replace(/const CACHE = '[^']+'/, "const CACHE = 'be-to-mau-new'"));
}

// Writes the localStorage entries before the first page script of the test runs, once: a reload keeps
// whatever the site did with them.
async function seedOnce(page: Page, entries: Record<string, unknown>): Promise<void> {
  await page.addInitScript(values => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, JSON.stringify(value));
  }, entries);
}

const SAVED_DATA = {
  'bcb:lang': 'en',
  'bcb:settings': { frame: 'stars' },
  'bcb:printList': ['pets/kitten', 'fruits/apple'],
  'bcb:fills:pets/kitten': { t: 1, f: [{ x: 400, y: 400, c: '#ff4d4d' }] },
};

// The site's localStorage entries ("bcb:" keys) as [key, value], sorted.
const savedEntries = (page: Page) => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith('bcb:')).sort());

const waitForWorker = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });

// Leaves a mark in the site's offline cache and adds a cache of another app on the same origin.
async function markCaches(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const [name] = (await caches.keys()).filter(key => key.startsWith('be-to-mau-'));
    if (name === undefined) throw new Error('no offline cache');
    await (await caches.open(name)).put('mark', new Response('mark'));
    await (await caches.open('another-app')).put('mark', new Response('mark'));
  });
}

// Whether the mark is still in a site cache, and whether the other app's cache is still there.
const cacheMarks = (page: Page) => page.evaluate(async () => {
  const names = await caches.keys();
  let siteMark = false;
  for (const name of names.filter(key => key.startsWith('be-to-mau-'))) if (await (await caches.open(name)).match('mark')) siteMark = true;
  return { siteMark, otherApp: names.includes('another-app') };
});

// True when the current page came from the network rather than from a service worker.
const loadedFromNetwork = (page: Page) => page.evaluate(() => {
  const [navigation] = performance.getEntriesByType('navigation');
  return navigation instanceof PerformanceNavigationTiming && navigation.workerStart === 0;
});

const notice = (page: Page) => page.getByRole('status').filter({ hasText: 'A new version is ready' });
const versionBox = (page: Page) => page.locator('section[aria-labelledby="set-version"]');

test.describe('site updates with the service worker', () => {
  test('a new version shows a notice whose Reload button opens it; the first visit shows none', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seed(page, { lang: 'en' });
    await page.goto(site.url);
    // The first install says the site works offline, and offers no update.
    await expect(page.locator('#toast')).toHaveText('All pages saved, the site now works without internet', { timeout: 30_000 });
    await expect(notice(page)).toHaveCount(0);
    await expect(page.locator('.site-version')).toHaveText(`Version ${COMMITTED_VERSION}`);

    publishNewVersion(site);
    await page.reload();
    await expect(notice(page)).toBeVisible({ timeout: 30_000 });
    await expect(notice(page)).toContainText(NEW_VERSION);
    // Until the reload, the page keeps running the version it started with.
    await expect(page.locator('.site-version')).toHaveText(`Version ${COMMITTED_VERSION}`);
    await notice(page).getByRole('button', { name: 'Reload' }).click();
    await expect(page.locator('.site-version')).toHaveText(`Version ${NEW_VERSION}`);
    await expect(notice(page)).toHaveCount(0);
  });

  test('the update notice waits until kid mode is closed', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seed(page, { lang: 'en', kidTip: true });
    await page.goto(`${site.url}#/p/pets/kitten`);
    await waitForWorker(page);
    await page.locator('#tab-color').click();
    await page.locator('[data-action="kid-mode"]').click();
    await expect(page.locator('.kid-mode')).toBeVisible();

    publishNewVersion(site);
    // The browser looks for a new version by itself too; here it does so right away.
    const taken = page.evaluate(() => new Promise<void>(done => navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true })));
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); });
    await taken;
    await page.waitForTimeout(1000);
    await expect(notice(page)).toHaveCount(0);
    await expect(page.locator('.kid-mode')).toBeVisible();

    await leaveKidMode(page);
    await expect(notice(page)).toBeVisible();
    await expect(notice(page)).toContainText(NEW_VERSION);
  });

  test('"Check for updates" reports the latest version, then a newer one, which Reload opens', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seed(page, { lang: 'en' });
    await page.goto(`${site.url}#/settings`);
    await waitForWorker(page);
    const box = versionBox(page);
    await expect(box.locator('#version-running')).toHaveText(COMMITTED_VERSION);
    await expect(box.locator('#version-server')).toHaveText(COMMITTED_VERSION);
    await box.getByRole('button', { name: 'Check for updates' }).click();
    await expect(box.getByRole('status')).toHaveText('You have the latest version.');

    publishNewVersion(site);
    await box.getByRole('button', { name: 'Check for updates' }).click();
    await expect(box.getByRole('status')).toHaveText(`A new version is available: ${NEW_VERSION}.`);
    await expect(box.locator('#version-server')).toHaveText(NEW_VERSION);
    await expect(notice(page)).toBeVisible({ timeout: 30_000 });
    await notice(page).getByRole('button', { name: 'Reload' }).click();
    await expect(box.locator('#version-running')).toHaveText(NEW_VERSION);
    await expect(page.locator('.site-version')).toHaveText(`Version ${NEW_VERSION}`);
  });

  test('after "Later", "Check for updates" offers the waiting new version again', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seed(page, { lang: 'en' });
    await page.goto(site.url);
    await waitForWorker(page);
    publishNewVersion(site);
    await page.reload();
    await expect(notice(page)).toBeVisible({ timeout: 30_000 });
    await notice(page).getByRole('button', { name: 'Later' }).click();
    await expect(notice(page)).toHaveCount(0);

    await page.getByRole('link', { name: `Version ${COMMITTED_VERSION}` }).click();
    const box = versionBox(page);
    await box.getByRole('button', { name: 'Check for updates' }).click();
    await expect(box.getByRole('status')).toHaveText(`A new version is available: ${NEW_VERSION}.`);
    await expect(notice(page)).toBeVisible();
    await notice(page).getByRole('button', { name: 'Reload' }).click();
    await expect(box.locator('#version-running')).toHaveText(NEW_VERSION);
  });

  test('"Refresh the site" removes the offline copy and keeps colors, settings and the print list', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seedOnce(page, SAVED_DATA);
    await page.goto(`${site.url}#/settings`);
    await waitForWorker(page);
    await markCaches(page);
    const saved = await savedEntries(page);
    expect(saved.length).toBe(4);

    const reloaded = page.waitForEvent('load');
    await versionBox(page).getByRole('button', { name: 'Refresh the site' }).click();
    await reloaded;
    await expect(versionBox(page)).toBeVisible();
    expect(await loadedFromNetwork(page)).toBe(true);
    expect(await cacheMarks(page)).toEqual({ siteMark: false, otherApp: true });
    expect(await savedEntries(page)).toEqual(saved);
    await expect(page.locator('#print-count')).toHaveText('2');
  });

  test('the ?refresh link removes the offline copy, keeps the saved data and drops the parameter', async ({ page, site, browserName }) => {
    test.skip(browserName !== 'chromium', WORKER_ONLY);
    await seedOnce(page, SAVED_DATA);
    await page.goto(`${site.url}#/print`);
    await waitForWorker(page);
    await markCaches(page);
    const saved = await savedEntries(page);

    await page.goto(`${site.url}?refresh#/print`);
    await expect(page).toHaveURL(`${site.url}#/print`);
    await expect(page.locator('.print-item')).toHaveCount(2);
    expect(await loadedFromNetwork(page)).toBe(true);
    expect(await cacheMarks(page)).toEqual({ siteMark: false, otherApp: true });
    expect(await savedEntries(page)).toEqual(saved);
  });
});

test.describe('site updates without a service worker', () => {
  test.use({ serviceWorkers: 'block' });

  test('the footer version leads to the "Version & updates" box, by keyboard too', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./');
    await page.getByRole('link', { name: `Version ${COMMITTED_VERSION}` }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/settings\/updates$/);
    const heading = page.getByRole('heading', { name: 'Version & updates' });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    // Not hidden under the sticky top bar.
    const topbar = await boxOf(page.locator('.topbar'));
    expect((await boxOf(heading)).y).toBeGreaterThanOrEqual(topbar.y + topbar.height);
    const box = versionBox(page);
    await expect(box.locator('#version-running')).toHaveText(COMMITTED_VERSION);
    await expect(box.locator('#version-server')).toHaveText(COMMITTED_VERSION);
    await expect(box).toContainText('Colors, settings, the print list and your pictures are kept.');
    await box.getByRole('button', { name: 'Check for updates' }).click();
    await expect(box.getByRole('status')).toHaveText('You have the latest version.');
  });

  test('opened from a file, the version box says there is nothing to update and its buttons are off', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('bcb:lang', '"vi"'));
    await page.goto(fileUrl('#/settings'));
    const box = versionBox(page);
    await expect(box.getByRole('heading')).toHaveText('Phiên bản & cập nhật');
    await expect(box.locator('#version-running')).toHaveText(COMMITTED_VERSION);
    await expect(box).toContainText('Trang đang mở từ tệp trên máy nên không có gì để cập nhật hay làm mới.');
    await expect(box.getByRole('button', { name: 'Kiểm tra cập nhật' })).toBeDisabled();
    await expect(box.getByRole('button', { name: 'Làm mới trang web' })).toBeDisabled();
    await expect(page.locator('.site-version')).toHaveText(`Phiên bản ${COMMITTED_VERSION}`);
  });

  test('the ?refresh link keeps the saved data and drops the parameter', async ({ page }) => {
    await seedOnce(page, SAVED_DATA);
    await page.goto('./?refresh#/print');
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/#\/print$/);
    await expect(page.locator('.print-item')).toHaveCount(2);
    expect(await savedEntries(page)).toEqual(Object.entries(SAVED_DATA).map(([key, value]) => [key, JSON.stringify(value)]).sort());
  });

  test('a newer version is announced, and Reload loads it past the browser cache', async ({ page, site }) => {
    await seed(page, { lang: 'en' });
    await page.goto(`${site.url}#/settings`);
    const box = versionBox(page);
    await expect(box.locator('#version-server')).toHaveText(COMMITTED_VERSION);
    site.replacements.set('assets/version.js', `window.BCB_VERSION = '${NEW_VERSION}';\n`);
    await box.getByRole('button', { name: 'Check for updates' }).click();
    await expect(box.getByRole('status')).toHaveText(`A new version is available: ${NEW_VERSION}.`);
    await expect(notice(page)).toContainText(NEW_VERSION);
    await notice(page).getByRole('button', { name: 'Reload' }).click();
    await expect(page.locator('.site-version')).toHaveText(`Version ${NEW_VERSION}`);
  });

  test('"Refresh the site" loads the newest files past the browser cache and keeps the saved data', async ({ page, site }) => {
    await seedOnce(page, SAVED_DATA);
    await page.goto(`${site.url}#/settings`);
    await expect(versionBox(page).locator('#version-running')).toHaveText(COMMITTED_VERSION);
    const saved = await savedEntries(page);
    site.replacements.set('assets/version.js', `window.BCB_VERSION = '${NEW_VERSION}';\n`);
    await versionBox(page).getByRole('button', { name: 'Refresh the site' }).click();
    await expect(page.locator('.site-version')).toHaveText(`Version ${NEW_VERSION}`);
    await expect(versionBox(page).locator('#version-running')).toHaveText(NEW_VERSION);
    expect(await savedEntries(page)).toEqual(saved);
  });
});
