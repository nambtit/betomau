// ---------- my pictures (made on this device from photos) ----------
import type { Category } from '../types/catalog.ts';
import { categories, categoryById, isLevel, MY_CATEGORY, pageById, pageId, pages } from './catalog.ts';
import { writeFills } from './fills.ts';
import { isRecord } from './guards.ts';
import { STRINGS } from './i18n.ts';
import { printList, savePrintList, setPrintList } from './print-list.ts';
import { searchEntry, searchIndex } from './search.ts';
import { store } from './storage.ts';
import type { Level, MyPage, Page } from './types.ts';

export const MY_PAGES_LIMIT = 30;
// Saved pictures, newest first: { s: slug, vi, en, l: level, svg: inner markup of an 800x800 drawing }.
export let myPages: MyPage[] = [];
export const isMyPage = (value: unknown): value is MyPage => isRecord(value) && typeof value.s === 'string' && typeof value.svg === 'string' && typeof value.vi === 'string';

// Rebuilds the "My pictures" topic from myPages: listed first among topics, absent when there are none.
function syncMyPages(): void {
  for (let i = pages.length - 1; i >= 0; i--) {
    const page = pages[i];
    if (!page || page.c !== MY_CATEGORY) continue;
    pageById.delete(pageId(page));
    searchIndex.delete(page);
    pages.splice(i, 1);
  }
  const categoryIndex = categories.findIndex(category => category.id === MY_CATEGORY);
  if (categoryIndex >= 0) categories.splice(categoryIndex, 1);
  categoryById.delete(MY_CATEGORY);
  const [newest] = myPages;
  if (!newest) return;
  const category: Category = { id: MY_CATEGORY, vi: STRINGS.vi.myPages, en: STRINGS.en.myPages, count: myPages.length, cover: newest.s };
  categories.unshift(category);
  categoryById.set(MY_CATEGORY, category);
  const myCatalogPages: Page[] = myPages.map(myPage => ({
    c: MY_CATEGORY,
    s: myPage.s,
    vi: myPage.vi,
    en: typeof myPage.en === 'string' ? myPage.en : myPage.vi,
    l: isLevel(myPage.l) ? myPage.l : 2,
    svg: myPage.svg,
  }));
  pages.unshift(...myCatalogPages);
  for (const page of myCatalogPages) {
    pageById.set(pageId(page), page);
    searchIndex.set(page, searchEntry([page.vi, page.en], [STRINGS.vi.myPages, STRINGS.en.myPages]));
  }
}

// Reads the stored pictures, keeping those of the right shape, into the catalog.
export function loadMyPages(): void {
  const storedPages = store.get('myPages', []);
  myPages = Array.isArray(storedPages) ? storedPages.filter(isMyPage) : [];
  syncMyPages();
}

// Stores a new picture and returns its catalog page, or null when storage is full.
export function saveMyPage(name: string, level: Level, svg: string): Page | null {
  const myPage: MyPage = { s: `p${Date.now().toString(36)}`, vi: name, en: name, l: level, svg };
  const next = [myPage, ...myPages].slice(0, MY_PAGES_LIMIT);
  if (!store.set('myPages', next)) return null;
  myPages = next;
  syncMyPages();
  return pageById.get(`${MY_CATEGORY}/${myPage.s}`) ?? null;
}

// Deletes pictures made from photos (all of them when `slugs` is null), with their colors and print
// list entries.
export function deleteMyPages(slugs: string[] | null): void {
  const removed = myPages.filter(myPage => !slugs || slugs.includes(myPage.s));
  myPages = myPages.filter(myPage => !removed.includes(myPage));
  store.set('myPages', myPages.length ? myPages : null);
  const removedIds = removed.map(myPage => `${MY_CATEGORY}/${myPage.s}`);
  removedIds.forEach(id => writeFills(id, []));
  setPrintList(printList.filter(id => !removedIds.includes(id)));
  syncMyPages();
  savePrintList();
}
