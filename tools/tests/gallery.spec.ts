import type { Page } from '@playwright/test';
import { test, expect, seed, boxOf } from './helpers.ts';

const catalogCounts = (page: Page) => page.evaluate(() => ({
  categories: window.CATALOG.categories.length,
  pages: window.CATALOG.pages.length,
  fruits: window.CATALOG.pages.filter(p => p.c === 'fruits').length,
}));

// The service worker's one-time "saved for offline use" message would hide the messages checked here;
// offline.spec.ts covers the service worker.
test.use({ serviceWorkers: 'block' });

test.describe('gallery', () => {
  test('shows every topic and the total page count', async ({ page }) => {
    await page.goto('./');
    const counts = await catalogCounts(page);
    expect(counts.pages).toBeGreaterThanOrEqual(500);
    await expect(page.locator('.category-card')).toHaveCount(counts.categories);
    await expect(page.locator('.hero p')).toContainText(String(counts.pages));
  });

  test('topic cover pictures load', async ({ page }) => {
    await page.goto('./');
    const covers = page.locator('.category-card img');
    for (const cover of await covers.all()) {
      await cover.scrollIntoViewIfNeeded();
      await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    }
  });

  test('search ignores Vietnamese accents', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('meo con');
    await expect(page.locator('.card .name').first()).toContainText(/mèo/i);
    await expect(page.locator('.card .name', { hasText: 'Mèo con' }).first()).toBeVisible();
    await page.locator('#search').fill('xyzxyz');
    await expect(page.locator('.empty')).toBeVisible();
  });

  test('age filter keeps only pages of that age', async ({ page }) => {
    await page.goto('./');
    await page.locator('[data-level="1"]').click();
    await expect(page.locator('.card').first()).toBeVisible();
    const levels = await page.locator('.card .level').evaluateAll(els => [...new Set(els.map(el => el.className))]);
    expect(levels).toEqual(['level level-1']);
  });

  test('switches between Vietnamese and English', async ({ page }) => {
    await page.goto('./');
    await page.locator('[data-lang="vi"]').click();
    await expect(page.locator('.brand-title')).toHaveText('Bé Tô Màu');
    await page.locator('[data-lang="en"]').click();
    await expect(page.locator('.brand-title')).toHaveText('Baby Coloring Book');
    await page.reload();
    await expect(page.locator('.brand-title')).toHaveText('Baby Coloring Book');
  });

  test('a topic lists its pages and adds them all to the print list', async ({ page }) => {
    await page.goto('./#/c/fruits');
    const counts = await catalogCounts(page);
    await expect(page.locator('.card')).toHaveCount(counts.fruits);
    await page.locator('[data-action="add-category"]').click();
    await expect(page.locator('#print-count')).toHaveText(String(counts.fruits));
  });

  test('the plus button adds and removes a page from the print list', async ({ page }) => {
    await page.goto('./#/c/pets');
    const add = page.locator('[data-add]').first();
    await add.click();
    await expect(page.locator('#print-count')).toHaveText('1');
    await add.click();
    await expect(page.locator('#print-count')).toHaveText('0');
  });

  test('random page opens a picture of the selected age, and the editor offers another one', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('[data-level="2"]').click();
    const nonPicture = /^(letters-vi|letters-en|numbers|shapes|tracing-[\w-]+|my-pages)\//;
    const opened: string[] = [];
    for (let i = 0; i < 4; i++) {
      if (i === 0) await page.locator('[data-action="random"]').click();
      else await page.locator('[data-action="another"]').click();
      await expect(page.locator('#sheet > svg')).toBeVisible();
      const id = decodeURIComponent(new URL(page.url()).hash.slice('#/p/'.length));
      expect(id).not.toMatch(nonPicture);
      expect(await page.evaluate(pageId => window.CATALOG.pages.find(p => `${p.c}/${p.s}` === pageId)?.l, id)).toBe(2);
      if (opened.length) expect(id).not.toBe(opened.at(-1));
      opened.push(id);
      await expect(page.locator('[data-action="another"]')).toHaveText('Đổi tranh khác');
    }
    // A page opened any other way has no "another one" button.
    await page.locator('.editor-head a[aria-label="Tranh tiếp"]').click();
    await expect(page.locator('#sheet > svg')).toBeVisible();
    await expect(page.locator('[data-action="another"]')).toHaveCount(0);
  });

  test('age badges say from which age a page fits', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/c/pets');
    const badges = await page.locator('.card .level').allTextContents();
    expect(new Set(badges).size).toBeGreaterThan(0);
    for (const badge of badges) expect(badge).toMatch(/^Từ [234] tuổi$/);
    await page.locator('[data-lang="en"]').click();
    for (const badge of await page.locator('.card .level').allTextContents()) expect(badge).toMatch(/^Age [234]\+$/);
  });

  test('search understands Southern and Northern Vietnamese words', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    const names = () => page.locator('.card .name').evaluateAll(els => els.map(el => el.firstChild?.textContent ?? ''));
    for (const [query, expected] of [['heo', 'Con lợn'], ['áo thun', 'Áo phông'], ['trai thom', 'Quả dứa'], ['bap', 'Bắp ngô']] as const) {
      await page.locator('#search').fill(query);
      await expect.poll(() => names()).toContain(expected);
    }
    await page.locator('#search').fill('bap');
    await expect.poll(() => names()).not.toContain('Quả bí ngô');
  });

  test('the result count is announced in a status region, not by re-reading the page', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await expect(page.locator('#app')).not.toHaveAttribute('aria-live', /.*/);
    await page.locator('#search').fill('meo');
    await expect(page.locator('#status[role="status"]')).toHaveText(/^Tìm thấy \d+ tranh$/);
    await expect(page.locator('#search')).toBeFocused();
  });

  test('the search box has a visible label', async ({ page }) => {
    await seed(page, { lang: 'en' });
    await page.goto('./');
    await expect(page.getByLabel('Search')).toHaveAttribute('id', 'search');
    await expect(page.locator('label.search .search-label')).toBeVisible();
  });

  test('the photo page is a small beta link next to the topics, not in the hero', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await expect(page.locator('.hero a[href="#/photo"]')).toHaveCount(0);
    const link = page.locator('.beta-link[href="#/photo"]');
    await expect(link).toBeVisible();
    await expect(link).toContainText('thử nghiệm');
    await link.click();
    await expect(page.locator('.photo-intro')).toContainText('đồ chơi hoặc thú cưng');
    await expect(page.locator('.photo-intro')).toContainText('nền trơn');
    await expect(page.locator('.photo-intro')).not.toContainText('ảnh của bé');
  });

  test('the plus button on a card names its page', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./#/c/pets');
    const add = page.locator('[data-add="pets/kitten"]');
    await expect(add).toHaveAttribute('aria-label', 'Thêm "Mèo con" vào danh sách in');
    await add.click();
    await expect(add).toHaveAttribute('aria-label', 'Bỏ "Mèo con" khỏi danh sách in');
    await expect(add).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('search', () => {
  const names = (page: Page) => page.locator('.grid .card .name').evaluateAll(els => els.map(el => el.firstChild?.textContent ?? ''));

  test('ranks name matches first and head nouns above other uses of a word', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('mèo');
    await expect(page.locator('#results h2')).toContainText('Kết quả tìm kiếm');
    await expect.poll(() => names(page)).toContain('Gấu mèo');
    const found = await names(page);
    for (const name of ['Con mèo', 'Mèo con', 'Mèo ngủ']) expect(found.indexOf(name)).toBeLessThan(found.indexOf('Gấu mèo'));
    // Pages found only through their keywords (pets are tagged "cho meo") come after every name match.
    const nameMatches = found.filter(name => /mèo/i.test(name)).length;
    expect(found.slice(0, nameMatches).every(name => /mèo/i.test(name))).toBe(true);
  });

  test('finds pages by festival and theme keywords, and shows matching books and topics first', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    const ids = () => page.locator('.grid .card [data-add]').evaluateAll((buttons: HTMLElement[]) => buttons.map(button => button.dataset.add));
    for (const [query, booklet, pageId] of [
      ['tết', 'tet', 'food/banh-chung'],
      ['trung thu', 'trung-thu', 'holidays/den-ong-sao'],
      ['noel', 'christmas', 'holidays/santa-claus'],
      ['giáng sinh', 'christmas', 'holidays/reindeer'],
      ['đèn lồng', 'trung-thu', 'holidays/den-ca-chep'],
      ['quê hương', 'vietnam', 'vietnam/nha-san'],
    ] as const) {
      await page.locator('#search').fill(query);
      await expect(page.locator(`.match-card[data-match="booklet:${booklet}"]`)).toBeVisible();
      await expect.poll(ids).toContain(pageId);
    }
    await page.locator('#search').fill('abc');
    await expect(page.locator('.match-card[data-match="topic:letters-vi"]')).toBeVisible();
    await expect(page.locator('.match-card[data-match="topic:letters-en"]')).toBeVisible();
    await page.locator('#search').fill('tập tô');
    await expect(page.locator('.match-card[data-match="topic:tracing-lines"]')).toBeVisible();
    await page.locator('#search').fill('con vật');
    await expect(page.locator('.match-card[data-match="topic:farm-animals"]')).toBeVisible();
    await page.locator('#search').fill('xe');
    await expect(page.locator('.match-card[data-match="topic:vehicles"]')).toBeVisible();
    await page.locator('.match-card[data-match="topic:vehicles"]').click();
    await expect(page).toHaveURL(/#\/c\/vehicles$/);
  });

  test('a one-letter search matches whole words only', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('a');
    await expect(page.locator('#results h2')).toContainText('Kết quả tìm kiếm');
    const found = await names(page);
    // "Ga con" (chick) has an "a" only inside a word.
    expect(found).not.toContain('Gà con');
  });

  test('an empty result suggests searches and topics', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('xyzxyz');
    const empty = page.locator('.empty-search');
    await expect(empty.locator('.empty')).toHaveText('Không tìm thấy "xyzxyz". Thử: Tết, con mèo, xe...');
    await expect(empty.locator('.chip').first()).toHaveAttribute('href', /^#\/c\//);
    await empty.locator('[data-suggest="con mèo"]').click();
    await expect(page.locator('#search')).toHaveValue('con mèo');
    await expect.poll(() => names(page)).toContain('Con mèo');
  });
});

test.describe('phone gallery', () => {
  test.use({ viewport: { width: 390, height: 760 } });

  test('search results scroll into view under the search box', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('#search').fill('cá');
    await expect(page.locator('#results h2')).toContainText('Kết quả tìm kiếm');
    await expect(page.locator('.grid .card').first()).toBeInViewport();
    const filters = await boxOf(page.locator('.filters'));
    expect(filters.y).toBeLessThan(140);
  });

  test('a topic page has its name as the heading and one scrolling row of topics with the current one in view', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await page.locator('.category-card[href="#/c/space"]').scrollIntoViewIfNeeded();
    await page.locator('.category-card[href="#/c/space"]').click();
    await expect(page.locator('.topic-head h1')).toContainText('Vũ trụ');
    await expect(page.locator('.topic-head h1')).toBeInViewport();
    await expect(page.locator('.topic-head a[href="#/"]')).toBeVisible();
    const row = page.locator('.topic-chips');
    expect(await row.evaluate(element => getComputedStyle(element).flexWrap)).toBe('nowrap');
    const rowBox = await boxOf(row);
    expect(rowBox.height).toBeLessThan(70);
    await expect(row.locator('.chip.active')).toBeInViewport();
  });

  test('the home hero is compact', async ({ page }) => {
    await page.goto('./');
    const hero = await boxOf(page.locator('.hero'));
    expect(hero.height).toBeLessThan(200);
    await expect(page.locator('#search')).toBeInViewport();
  });
});

test.describe('themed booklet buttons', () => {
  test('show "Added (n)" once added and say so when tapped again', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    const count = await page.evaluate(() => window.CATALOG.booklets.find(b => b.id === 'farm')?.pages.length);
    if (count === undefined) throw new Error('no farm booklet');
    const button = page.locator('[data-booklet-add="farm"]');
    await expect(button).toHaveText('Thêm vào danh sách in');
    await button.click();
    await expect(page.locator('#print-count')).toHaveText(String(count));
    await expect(button).toHaveText(`Đã thêm (${count})`);
    await expect(button).toBeFocused();
    await button.click();
    await expect(page.locator('.toast')).toHaveText('Sách này đã có trong danh sách in');
    await expect(page.locator('#print-count')).toHaveText(String(count));
    await page.reload();
    await expect(page.locator('[data-booklet-add="farm"]')).toHaveText(`Đã thêm (${count})`);
  });
});

test.describe('site version', () => {
  test('the footer shows the site version in the site language', async ({ page }) => {
    await seed(page, { lang: 'vi' });
    await page.goto('./');
    await expect(page.locator('.category-card').first()).toBeVisible();
    const version = await page.evaluate(() => window.BCB_VERSION);
    expect(version).toMatch(/^\d{12}$/);
    const line = page.locator('footer.site-footer .site-version');
    await expect(line).toHaveText(`Phiên bản ${version}`);
    await page.locator('[data-lang="en"]').click();
    await expect(line).toHaveText(`Version ${version}`);
  });

  test('without the version script the footer has no version line', async ({ page, pageErrors }) => {
    await page.route('**/assets/version.js', route => route.abort());
    await page.goto('./');
    await expect(page.locator('.category-card').first()).toBeVisible();
    await expect(page.locator('footer.site-footer')).toBeAttached();
    await expect(page.locator('.site-version')).toHaveCount(0);
    // The blocked request is reported by the browser as a console error; it is expected here.
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter(message => !/version\.js|Failed to load resource|ERR_FAILED|NS_ERROR|Load failed/.test(message)));
  });
});
