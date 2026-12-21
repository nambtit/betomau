// What the site stores on the device and for how long: preferences, personal data, colors per drawing
// (capped, least recently changed dropped first), state kept for the visit only, and the clean-up of keys
// from earlier versions.
import type { Page } from '@playwright/test';
import { test, expect, seed, areaTarget, openOptions } from './helpers.ts';
import type { FillRecord, Preferences } from '../../src/app/types.ts';
import type { StoredValues } from './helpers.ts';

const DRAWING = '#sheet [data-colorable="drawing"] > svg';

/** Every "bcb:" localStorage entry, parsed, keyed without the prefix; stored settings may hold keys of any
 * earlier version. */
type StoredEntries = Omit<StoredValues, 'settings'> & {
  settings?: Partial<Preferences> & Record<string, unknown>;
  [key: `fills:${string}`]: FillRecord | undefined;
  [key: string]: unknown;
};

// Every "bcb:" localStorage entry, parsed, keyed without the prefix.
const storedEntries = (page: Page): Promise<StoredEntries> => page.evaluate(() => Object.fromEntries(Object.keys(localStorage)
  .filter(key => key.startsWith('bcb:')).map(key => [key.slice(4), JSON.parse(localStorage.getItem(key) ?? 'null')])));

// Ids of `count` picture pages other than pets/kitten.
const otherPageIds = (page: Page, count: number) => page.evaluate(n => window.CATALOG.pages
  .filter(p => p.c === 'wild-animals' || p.c === 'vehicles' || p.c === 'sea-life')
  .slice(0, n).map(p => `${p.c}/${p.s}`), count);

test.use({ serviceWorkers: 'block' });

test.describe('storage policy', () => {
  test('colors carry their last change time, and at most 60 drawings keep them', async ({ page }) => {
    await page.goto('./');
    const ids = await otherPageIds(page, 60);
    await page.evaluate(pageIds => pageIds.forEach((id, i) =>
      localStorage.setItem(`bcb:fills:${id}`, JSON.stringify({ t: 1000 + i, f: [{ x: 400, y: 400, c: '#ff4d4d' }] }))), ids);

    // Only looking at a colored drawing does not count as a change.
    await page.goto(`./#/p/${ids[0]}`);
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.waitForTimeout(500);
    expect((await storedEntries(page))[`fills:${ids[0]}`]?.t).toBe(1000);

    const before = Date.now();
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    const point = await areaTarget(page, DRAWING);
    await page.mouse.click(point.x, point.y);
    await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(1);

    const entries = await storedEntries(page);
    const fillKeys = Object.keys(entries).filter(key => key.startsWith('fills:'));
    expect(fillKeys).toHaveLength(60);
    expect(entries['fills:pets/kitten']?.t).toBeGreaterThanOrEqual(before);
    expect(entries['fills:pets/kitten']?.f).toHaveLength(1);
    expect(entries[`fills:${ids[0]}`]).toBeUndefined();
    expect(entries[`fills:${ids[1]}`]).toBeDefined();
  });

  test('at start, keys from earlier versions and unknown keys are removed, and colors capped', async ({ page }) => {
    await page.goto('./');
    const ids = await otherPageIds(page, 63);
    await page.evaluate(pageIds => {
      localStorage.clear();
      pageIds.forEach((id, i) => localStorage.setItem(`bcb:fills:${id}`, JSON.stringify({ t: 5000 + i, f: [{ x: 1, y: 1, c: '#ff4d4d' }] })));
      localStorage.setItem('bcb:fills:pets/kitten', JSON.stringify([{ x: 400, y: 400, c: '#3a86ff' }]));
      localStorage.setItem('bcb:fills:pets/no-such-page', JSON.stringify({ t: 9999999999999, f: [{ x: 1, y: 1, c: '#000' }] }));
      localStorage.setItem('bcb:fills:pets/puppy', 'null');
      localStorage.setItem('bcb:colors:pets/kitten', JSON.stringify({ 3: '#ff0000' }));
      localStorage.setItem('bcb:something-old', '1');
      localStorage.setItem('bcb:settings', JSON.stringify({ frame: 'stars', childName: 'Su Su', title: 'Lớp Mầm', perSheet: 'oops' }));
      localStorage.setItem('other-site-key', '"kept"');
    }, ids);
    await page.reload();
    await expect(page.locator('.category-card').first()).toBeVisible();
    const entries = await storedEntries(page);
    expect(entries['colors:pets/kitten']).toBeUndefined();
    expect(entries['something-old']).toBeUndefined();
    expect(entries['fills:pets/no-such-page']).toBeUndefined();
    expect('fills:pets/puppy' in entries).toBe(false);
    expect(entries.settings).toEqual({ frame: 'stars' });
    expect(entries.personal).toEqual({ childName: 'Su Su', title: 'Lớp Mầm' });
    const fillKeys = Object.keys(entries).filter(key => key.startsWith('fills:'));
    expect(fillKeys).toHaveLength(60);
    // The bare-array colors of an earlier version count as the oldest, so they went first.
    expect(entries['fills:pets/kitten']).toBeUndefined();
    expect(entries[`fills:${ids[0]}`]).toBeUndefined();
    expect(entries[`fills:${ids[3]}`]).toBeDefined();
    expect(await page.evaluate(() => localStorage.getItem('other-site-key'))).toBe('"kept"');
  });

  test('preferences and personal details are kept under separate keys', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await openOptions(page);
    await page.locator('[data-setting="labelStyle"] [data-value="dotted"]').click();
    await page.locator('[data-text="childName"]').fill('Bông');
    await expect.poll(async () => (await storedEntries(page)).personal).toEqual({ title: '', childName: 'Bông', footerText: '', coverTitle: '' });
    const entries = await storedEntries(page);
    expect(entries.settings?.labelStyle).toBe('dotted');
    expect(entries.settings?.childName).toBeUndefined();
    await page.locator('[data-text="childName"]').fill('');
    await expect.poll(async () => (await storedEntries(page)).personal).toBeUndefined();
  });

  test('search, age filter, coloring and the chosen color last for this visit only', async ({ page, context }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('meo');
    await page.locator('[data-level="1"]').click();
    await expect(page.locator('[data-level="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('./#/p/pets/kitten');
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await page.locator('#tab-color').click();
    await page.locator('[data-color="#8e5cf7"]').click();

    await page.reload();
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await expect(page.locator('#tab-color')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-color="#8e5cf7"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('./');
    await expect(page.locator('#search')).toHaveValue('meo');
    await expect(page.locator('[data-level="1"]')).toHaveAttribute('aria-pressed', 'true');
    const localKeys = Object.keys(await storedEntries(page));
    for (const key of ['q', 'level', 'coloring', 'color', 'random']) expect(localKeys).not.toContain(key);

    // A new tab starts a new visit.
    const tab = await context.newPage();
    await tab.goto('./');
    await expect(tab.locator('#search')).toHaveValue('');
    await expect(tab.locator('[data-level="0"]')).toHaveAttribute('aria-pressed', 'true');
    await tab.goto('./#/p/pets/kitten');
    await expect(tab.locator('#sheet > svg')).toBeVisible();
    await expect(tab.locator('#tab-color')).toHaveAttribute('aria-selected', 'false');
    await tab.close();
  });
});
