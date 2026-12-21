// The catalog of topics, pages and themed books, with lookups and drawing loading.
import type { Booklet, Category } from '../types/catalog.ts';
import { loadScript } from './dom.ts';
import type { Level, Page } from './types.ts';

/** Topics in display order; the "My pictures" topic is first when there is one. */
export const categories: Category[] = [...window.CATALOG.categories];
/** Pages in catalog order; pictures made from photos come first. */
export const pages: Page[] = [...window.CATALOG.pages];
export const booklets: Booklet[] = window.CATALOG.booklets;

/** The id of a page: "<topic>/<slug>". */
export function pageId(page: Page): string {
  return `${page.c}/${page.s}`;
}

export const pageById = new Map<string, Page>(pages.map(page => [pageId(page), page]));
export const categoryById = new Map<string, Category>(categories.map(category => [category.id, category]));

/** The topic holding pictures made on this device from photos. */
export const MY_CATEGORY = 'my-pages';

export const isLevel = (value: unknown): value is Level => value === 1 || value === 2 || value === 3;

const svgDataUrl = (inner: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${inner}</svg>`)}`;

/** The image URL of a page: its SVG file, or a data URL (built once) for a picture made from a photo. */
export const pageUrl = (page: Page): string => (page.svg !== undefined ? (page.url ??= svgDataUrl(page.svg)) : `pages/${page.c}/${page.s}.svg`);

// Topics whose pages are not pictures: letters, numbers, shapes, tracing worksheets, own photos.
const NON_PICTURE_CATEGORIES = new Set(['letters-vi', 'letters-en', 'numbers', 'shapes', MY_CATEGORY]);
export const isPicturePage = (page: Page): boolean => !NON_PICTURE_CATEGORIES.has(page.c) && !page.c.startsWith('tracing-');

// The pages of a themed book that exist in the catalog.
export const bookletPages = (booklet: Booklet): string[] => booklet.pages.filter(id => pageById.has(id));

// Resolves to the inner markup of a page's root <svg>, from its topic's drawing bundle.
export async function loadDrawing(page: Page): Promise<string> {
  if (page.svg !== undefined) return page.svg;
  const id = pageId(page);
  if (!window.BCB_DRAWINGS?.[id]) await loadScript(`data/${page.c}.js`);
  const drawing = window.BCB_DRAWINGS?.[id];
  if (drawing === undefined) throw new Error(`Missing drawing ${id}`);
  return drawing;
}
