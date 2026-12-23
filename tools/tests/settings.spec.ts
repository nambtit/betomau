// The "Settings & data" page: review and clean up everything the site stores on the device.
import type { Page } from '@playwright/test';
import { test, expect, seed, stored, areaTarget, downloadBytes } from './helpers.ts';
import { writeFile } from 'node:fs/promises';
import type { MyPage } from '../../src/app/types.ts';

const DRAWING = '#sheet [data-colorable="drawing"] > svg';
const SIMPLE_DRAWING = '<circle cx="400" cy="400" r="300" fill="#fff" stroke="#222" stroke-width="12"/>';
const MY_PAGES: MyPage[] = [
  { s: 'pa', vi: 'Gấu bông', en: 'Gấu bông', l: 1, svg: SIMPLE_DRAWING },
  { s: 'pb', vi: 'Xe đỏ', en: 'Xe đỏ', l: 2, svg: SIMPLE_DRAWING },
];

const bcbKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('bcb:')).sort());

// The service worker's "saved for offline use" message would hide the messages checked here.
test.use({ serviceWorkers: 'block' });

test.describe('settings and data', () => {
  test('is linked from the footer and lists the saved preferences, which can be reset', async ({ page }) => {
    await seed(page, { lang: 'en', settings: { paper: 'letter', frame: 'stars', perSheet: 4 } });
    await page.goto('./');
    await page.locator('.footer-links a[href="#/settings"]').click();
    const prefs = page.locator('section[aria-labelledby="set-prefs"]');
    await expect(prefs).toContainText('Letter');
    await expect(prefs).toContainText('Stars');
    await page.locator('[data-act="reset-prefs"]').click();
    await expect(page.locator('.toast')).toHaveText('Preferences reset');
    await expect(prefs).toContainText('A4');
    await expect(prefs).toContainText('Rounded');
    expect((await stored(page, 'settings'))?.paper).toBe('a4');
  });

  test('personal details are shown and can be cleared', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"vi"');
      localStorage.setItem('bcb:personal', JSON.stringify({ childName: 'Su Su', title: '', footerText: 'Giỏi quá' }));
    });
    await page.goto('./#/settings');
    const personal = page.locator('section[aria-labelledby="set-personal"]');
    await expect(personal).toContainText('Su Su');
    await personal.locator('[data-field="childName"]').click();
    await expect(personal).not.toContainText('Su Su');
    await expect(personal).toContainText('Giỏi quá');
    await personal.locator('[data-field="footerText"]').click();
    await expect(personal.locator('[data-act="clear-personal"]')).toHaveCount(0);
    expect(await bcbKeys(page)).not.toContain('bcb:personal');
    await page.reload();
    await expect(personal).not.toContainText('Su Su');
  });

  test('the print list count can be cleared', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"vi"');
      localStorage.setItem('bcb:printList', JSON.stringify(['pets/kitten', 'fruits/apple']));
    });
    await page.goto('./#/settings');
    const section = page.locator('section[aria-labelledby="set-print"]');
    await expect(section).toContainText('2 tranh');
    await section.locator('[data-act="clear-print-list"]').click();
    await expect(section).toContainText('0 tranh');
    await expect(page.locator('#print-count')).toHaveText('0');
  });

  test('colored pages show their colors and can be opened and cleared', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    for (const id of ['pets/kitten', 'farm-animals/cow']) {
      await page.goto(`./#/p/${id}`);
      await expect(page.locator('#sheet > svg')).toBeVisible();
      await page.locator('#tab-color').click();
      await page.locator('[data-color="#3a86ff"]').click();
      const point = await areaTarget(page, DRAWING);
      await page.mouse.click(point.x, point.y);
      await expect(page.locator('#sheet [data-fill-layer] path')).toHaveCount(1);
    }
    await page.goto('./#/settings');
    const tiles = page.locator('#colored-tiles .data-tile');
    await expect(tiles).toHaveCount(2);
    // Most recently colored first, each drawn with its colors.
    await expect(tiles.first()).toHaveAttribute('data-colored', 'farm-animals/cow');
    await expect(tiles.first().locator('svg path[fill="#3a86ff"]')).toHaveCount(1, { timeout: 20_000 });
    await expect(tiles.nth(1).locator('svg path[fill="#3a86ff"]')).toHaveCount(1, { timeout: 20_000 });

    await tiles.nth(1).getByRole('link', { name: 'Mở', exact: true }).click();
    await expect(page).toHaveURL(/#\/p\/pets\/kitten$/);
    await page.goto('./#/settings');
    await page.locator('[data-act="clear-colors"][data-id="pets/kitten"]').click();
    await expect(tiles).toHaveCount(1);
    expect(await bcbKeys(page)).not.toContain('bcb:fills:pets/kitten');
    await page.locator('[data-act="clear-all-colors"]').click();
    await expect(page.locator('section[aria-labelledby="set-colors"]')).toContainText('Chưa có tranh nào được tô màu.');
    expect((await bcbKeys(page)).filter(key => key.startsWith('bcb:fills:'))).toEqual([]);
  });

  test('pictures made from photos can be deleted one by one or all together', async ({ page }) => {
    await page.addInitScript(myPages => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"vi"');
      localStorage.setItem('bcb:myPages', JSON.stringify(myPages));
    }, MY_PAGES);
    await page.goto('./#/settings');
    const section = page.locator('section[aria-labelledby="set-mine"]');
    await expect(section.locator('.data-tile')).toHaveCount(2);
    await section.getByRole('button', { name: 'Xóa tranh "Gấu bông"' }).click();
    await expect(section.locator('.data-tile')).toHaveCount(1);
    await expect(section).toContainText('Xe đỏ');
    await section.locator('[data-act="delete-all-mine"]').click();
    await expect(section).toContainText('Chưa có tranh nào tạo từ ảnh.');
    expect(await bcbKeys(page)).not.toContain('bcb:myPages');
    await page.goto('./');
    await expect(page.locator('.category-card[href="#/c/my-pages"]')).toHaveCount(0);
  });

  test('shows the storage used per group', async ({ page }) => {
    await seed(page, { lang: 'en', printList: ['pets/kitten'], myPages: MY_PAGES });
    await page.goto('./#/settings');
    const rows = page.locator('.data-table tr');
    await expect(rows).toHaveCount(8);
    await expect(rows.filter({ hasText: 'My pictures' }).locator('td')).toHaveText(/^\d+(\.\d)? (B|KB)$/);
    await expect(rows.filter({ hasText: 'My pictures' }).locator('td')).not.toHaveText('0 B');
    await expect(rows.last().locator('td')).not.toHaveText('0 B');
  });

  test('a backup file holds preferences, personal details, the print list and pictures, and can be imported', async ({ page }, testInfo) => {
    await page.addInitScript(myPages => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"en"');
      localStorage.setItem('bcb:settings', JSON.stringify({ frame: 'dashed' }));
      localStorage.setItem('bcb:personal', JSON.stringify({ childName: 'Mai' }));
      localStorage.setItem('bcb:printList', JSON.stringify(['pets/kitten', 'my-pages/pa']));
      localStorage.setItem('bcb:myPages', JSON.stringify(myPages));
    }, MY_PAGES);
    await page.goto('./#/settings');
    const { name, bytes } = await downloadBytes(page, page.locator('[data-act="export"]'));
    expect(name).toMatch(/^be-to-mau-\d{4}-\d\d-\d\d\.json$/);
    const backup: { myPages: MyPage[] } = JSON.parse(bytes.toString('utf8'));
    expect(backup).toMatchObject({ app: 'betomau', lang: 'en', settings: { frame: 'dashed' }, personal: { childName: 'Mai' }, printList: ['pets/kitten', 'my-pages/pa'] });
    expect(backup.myPages.map(myPage => myPage.s)).toEqual(['pa', 'pb']);

    await page.locator('[data-act="clear-all"]').click();
    await page.locator('[data-act="clear-all-yes"]').click();
    await expect(page.locator('#print-count')).toHaveText('0');

    const file = testInfo.outputPath('backup.json');
    await writeFile(file, bytes);
    await page.locator('#import-file').setInputFiles(file);
    await expect(page.locator('.toast')).toHaveText(/imported|Đã nhập/);
    await expect(page.locator('#print-count')).toHaveText('2');
    await expect(page.locator('section[aria-labelledby="set-personal"]')).toContainText('Mai');
    await expect(page.locator('section[aria-labelledby="set-mine"] .data-tile')).toHaveCount(2);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.locator('#import-file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await expect(page.locator('.toast')).toHaveText('This file is not a Baby Coloring Book backup.');
  });

  test('deleting all data asks first, then removes everything', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('bcb:lang', '"vi"');
      localStorage.setItem('bcb:settings', JSON.stringify({ frame: 'dashed' }));
      localStorage.setItem('bcb:printList', JSON.stringify(['pets/kitten']));
      localStorage.setItem('bcb:fills:pets/kitten', JSON.stringify({ t: 1, f: [{ x: 1, y: 1, c: '#ff4d4d' }] }));
    });
    await page.goto('./#/settings');
    await page.locator('[data-act="clear-all"]').click();
    const confirm = page.locator('#clear-all-confirm');
    await expect(confirm).toContainText('Xóa hết dữ liệu?');
    await page.locator('[data-act="clear-all-no"]').click();
    await expect(confirm).toBeHidden();
    expect(await bcbKeys(page)).toContain('bcb:printList');
    await page.locator('[data-act="clear-all"]').click();
    await page.locator('[data-act="clear-all-yes"]').click();
    await expect(page.locator('.toast')).toHaveText(/Đã xóa tất cả dữ liệu|All data deleted/);
    expect(await bcbKeys(page)).toEqual([]);
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('bcb:')))).toEqual([]);
    await expect(page.locator('#print-count')).toHaveText('0');
  });

  test('the cover title and the A5 halves layout are listed too', async ({ page }) => {
    await seed(page, { lang: 'vi', settings: { perSheet: 2, halves: true }, personal: { coverTitle: 'Lớp Lá' } });
    await page.goto('./#/settings');
    await expect(page.locator('section[aria-labelledby="set-prefs"]')).toContainText('2 (A5)');
    const personal = page.locator('section[aria-labelledby="set-personal"]');
    await expect(personal).toContainText('Tên sách (trên trang bìa)');
    await expect(personal).toContainText('Lớp Lá');
    await personal.locator('[data-field="coverTitle"]').click();
    await expect(personal).not.toContainText('Lớp Lá');
  });
});
