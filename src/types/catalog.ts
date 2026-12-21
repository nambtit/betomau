// Shape of window.CATALOG (catalog.js): topics, pages and themed booklets.

export interface Category {
  id: string;
  en: string;
  vi: string;
  /** Number of pages in the topic. */
  count: number;
  /** Slug of the topic's cover page. */
  cover: string;
  /** Search keywords for the topic. */
  k?: string[];
}

export interface CatalogPage {
  /** Topic (category) id. */
  c: string;
  /** Slug, unique across all pages. */
  s: string;
  en: string;
  vi: string;
  /** Age level: 1 (age 2), 2 (age 3) or 3 (age 4). */
  l: 1 | 2 | 3;
  /** Ink bounding box [x, y, width, height] in drawing units (800 x 800); the whole canvas when absent. */
  b?: [number, number, number, number];
  /** Extra search keywords. */
  k?: string[];
}

export interface Booklet {
  id: string;
  en: string;
  vi: string;
  /** Page ids ("<topic>/<slug>") in book order. */
  pages: string[];
  /** Search keywords for the book. */
  k?: string[];
}

export interface Catalog {
  categories: Category[];
  pages: CatalogPage[];
  booklets: Booklet[];
}
