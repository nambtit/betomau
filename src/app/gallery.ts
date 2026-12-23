// ---------- views ----------
// The home page and topic pages: search, age filter, topics, themed books and page cards.
import { modelEntries, modelThumbUrl } from '../three-d/catalog.ts';
import type { Booklet, Category } from '../types/catalog.ts';
import { bindBookletButtons, bookletCardMarkup } from './booklets.ts';
import { bindAddButtons, cardMarkup } from './cards.ts';
import { booklets, bookletPages, categories, categoryById, isPicturePage, MY_CATEGORY, pageById, pageId, pages, pageUrl } from './catalog.ts';
import { announce, app, byId, esc, find, narrowQuery, query, queryAll, toast } from './dom.ts';
import { isDefined } from './guards.ts';
import { bookletName, categoryName, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { go } from './nav.ts';
import { addToPrintList } from './print-list.ts';
import { bookletEntries, categoryEntries, queryWords, type SearchEntry, searchIndex, searchScore } from './search.ts';
import { session } from './storage.ts';
import type { Level, Page } from './types.ts';

/** The age filter of the galleries: 0 for all ages, else a level. */
type GalleryLevel = 0 | Level;
const GALLERY_LEVELS: readonly GalleryLevel[] = [0, 1, 2, 3];
const isGalleryLevel = (value: unknown): value is GalleryLevel => GALLERY_LEVELS.some(level => level === value);

/** The search text, the age filter and how many pages the gallery shows. */
interface GalleryState {
  q: string;
  level: GalleryLevel;
  limit: number;
}

/** A themed book or topic matching a search. */
type Collection = { kind: 'booklet'; item: Booklet } | { kind: 'topic'; item: Category };

// The score of an entry for the query words; 0 without an entry.
const scoreOf = (entry: SearchEntry | undefined, words: string[], minLevel?: number): number => (entry ? searchScore(entry, words, minLevel) : 0);

export const PAGE_SIZE = 120;
// Gallery filters live for this visit only (sessionStorage).
const storedLevel = session.get('level', 0);
export const galleryState: GalleryState = { q: String(session.get('q', '')), level: isGalleryLevel(storedLevel) ? storedLevel : 0, limit: PAGE_SIZE };
const saveGalleryState = (): void => {
  session.set('q', galleryState.q.trim() ? galleryState.q : null);
  session.set('level', galleryState.level || null);
};

// Id of a random picture page of the selected age other than `exceptId`, or null when there is none.
function randomPictureId(exceptId: string | null): string | null {
  const candidates = pages.filter(page => isPicturePage(page) && pageId(page) !== exceptId
    && (!galleryState.level || page.l === galleryState.level));
  if (!candidates.length) return null;
  const page = candidates[Math.floor(Math.random() * candidates.length)];
  return page ? pageId(page) : null;
}

// Opens a random picture and remembers it for this visit, so its editor offers another one.
export function openRandomPicture(exceptId: string | null): void {
  const id = randomPictureId(exceptId);
  if (!id) return;
  session.set('random', id);
  go(`#/p/${id}`);
}

// The pages of a topic (every topic when null) of the chosen age that match the search, best match
// first; catalog order without a search.
function filteredPages(categoryId: string | null | undefined): Page[] {
  const words = queryWords(galleryState.q);
  const candidates = pages.filter(page => (!categoryId || page.c === categoryId) && (!galleryState.level || page.l === galleryState.level));
  if (!words.length) return candidates;
  // Among pages found by their tags, those of the best matching book or topic come first.
  const best = matchingCollections(1)[0];
  const inBest = (page: Page): boolean => (best?.kind === 'booklet' ? best.item.pages.includes(pageId(page)) : best?.item.id === page.c);
  return candidates.map((page, index) => {
    const score = scoreOf(searchIndex.get(page), words);
    return { page, index, score: score && inBest(page) ? score + 2 : score };
  })
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(result => result.page);
}

// Themed books and topics matching every word of the search as a whole word or a word start, books first
// on equal scores, best first, as [{ kind: 'booklet' | 'topic', item }], at most `limit`.
function matchingCollections(limit = 6): Collection[] {
  const words = queryWords(galleryState.q);
  if (!words.length) return [];
  /** A collection with its position (books first) and score. */
  interface RankedCollection {
    collection: Collection;
    index: number;
    score: number;
  }
  const results: RankedCollection[] = [
    ...booklets.map((item, index): RankedCollection => ({ collection: { kind: 'booklet', item }, index, score: scoreOf(bookletEntries.get(item), words, 2) })),
    ...categories.filter(item => categoryEntries.has(item)).map((item, index): RankedCollection => ({ collection: { kind: 'topic', item }, index: 1000 + index, score: scoreOf(categoryEntries.get(item), words, 2) })),
  ];
  return results.filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(result => result.collection);
}

// A small card for a matching themed book (to its page) or topic.
function collectionCardMarkup(collection: Collection): string {
  const { kind, item } = collection;
  const isBooklet = kind === 'booklet';
  const previewIds = collection.kind === 'booklet' ? collection.item.pages : [`${collection.item.id}/${collection.item.cover}`];
  const previewPages = previewIds.slice(0, isBooklet ? 2 : 1).map(id => pageById.get(id)).filter(isDefined);
  const name = collection.kind === 'booklet' ? bookletName(collection.item) : categoryName(collection.item);
  const count = collection.kind === 'booklet' ? bookletPages(collection.item).length : collection.item.count;
  return `<a class="match-card" href="#/${isBooklet ? 'b' : 'c'}/${esc(item.id)}" data-match="${kind}:${esc(item.id)}">
      <span class="match-previews">${previewPages.map(page => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join('')}</span>
      <span class="match-text"><small>${esc(t(isBooklet ? 'bookletKind' : 'topicKind'))}</small><strong>${esc(name)}</strong><small>${esc(t('pagesCount', { n: count }))}</small></span>
    </a>`;
}

// What to show when a search finds nothing: the query, a few searches to try and links to topics.
function emptySearchMarkup(): string {
  const suggestions = t('searchSuggestions').split('|');
  const topicLinks = categories.filter(category => category.id !== MY_CATEGORY).slice(0, 12)
    .map(c => `<a class="chip" href="#/c/${c.id}">${esc(categoryName(c))}</a>`).join('');
  return `<div class="empty-search">
      <p class="empty">${esc(t('searchEmpty', { q: galleryState.q.trim() }))} ${esc(t('searchTry'))} ${suggestions.map(text => `<button type="button" class="link-button" data-suggest="${esc(text)}">${esc(text)}</button>`).join(', ')}...</p>
      <div class="chips">${topicLinks}</div>
    </div>`;
}

export function renderHome(categoryId: string | null | undefined, focusTarget?: string): void {
  const category = categoryId ? categoryById.get(categoryId) : null;
  if (categoryId && !category) {
    go('#/');
    return;
  }
  const searching = galleryState.q.trim() !== '';
  const list = filteredPages(categoryId);
  const shown = list.slice(0, galleryState.limit);
  const collections = category ? [] : matchingCollections();
  const levels = GALLERY_LEVELS.map(level =>
    `<button type="button" class="chip${galleryState.level === level ? ' active' : ''}" data-level="${level}" aria-pressed="${galleryState.level === level}">${esc(level ? t(`level${level}`) : t('allAges'))}</button>`).join('');
  const categoryChips = categories.map(c =>
    `<a class="chip${c.id === categoryId ? ' active' : ''}" href="#/c/${c.id}"${c.id === categoryId ? ' aria-current="page"' : ''}>${esc(categoryName(c))} <small>${c.count}</small></a>`).join('');
  const categoryCards = categories.map(c => {
    const cover = pageById.get(`${c.id}/${c.cover}`) ?? pages.find(page => page.c === c.id);
    return `<a class="category-card" href="#/c/${c.id}"><img src="${esc(cover ? pageUrl(cover) : '')}" alt="" loading="lazy"><strong>${esc(categoryName(c))}</strong><small>${esc(t('pagesCount', { n: c.count }))}</small></a>`;
  }).join('');
  if (category) document.title = `${categoryName(category)} - ${t('brand')}`;

  app.innerHTML = `
      ${category ? `<div class="topic-head">
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a>
        <h1 id="topic-title" tabindex="-1">${esc(categoryName(category))} <small>${esc(t('pagesCount', { n: category.count }))}</small></h1>
        <button type="button" class="btn btn-green" data-action="add-category">${ICONS.plus}${esc(t('addCategory'))}</button>
      </div>
      <nav class="chips topic-chips" aria-label="${esc(t('topics'))}">${categoryChips}</nav>` : `<section class="hero">
        <div><h1>${esc(t('heroTitle'))}</h1><p>${esc(t('heroText', { n: pages.length }))}</p></div>
        <div class="hero-actions">
          <button type="button" class="btn btn-big" data-action="random">${ICONS.dice}${esc(t('random'))}</button>
        </div>
      </section>`}
      <div class="filters">
        <label class="search" for="search">${ICONS.search}<span class="search-label">${esc(t('searchLabel'))}</span><input type="search" id="search" value="${esc(galleryState.q)}" placeholder="${esc(t('search'))}" autocomplete="off"></label>
        <div class="chips" role="group" aria-label="${esc(t('allAges'))}">${levels}</div>
      </div>
      ${collections.length ? `<section class="matches" aria-labelledby="matches-title"><h2 id="matches-title" class="sub-title">${esc(t('matches'))}</h2><div class="match-cards">${collections.map(collectionCardMarkup).join('')}</div></section>` : ''}
      ${!category && !searching ? `<div class="section-head"><h2>${esc(t('topics'))}</h2><a class="beta-link" href="#/photo">${ICONS.camera}${esc(t('makeFromPhoto'))} <span class="beta">${esc(t('beta'))}</span></a></div><div class="categories">${categoryCards}</div>
      <a class="three-d-card" href="#/3d">
        <span class="three-d-previews">${modelEntries.map(modelEntry => `<img src="${esc(modelThumbUrl(modelEntry.id))}" alt="" width="360" height="360" loading="lazy">`).join('')}</span>
        <span class="three-d-text"><strong>${ICONS.cube}${esc(t('threeD'))}</strong><small>${esc(t('threeDCard'))}</small></span>
      </a>` : ''}
      ${!category && !searching && booklets.length ? `<div class="section-head" id="booklets"><h2>${esc(t('booklets'))}</h2></div><div class="booklets">${booklets.map(bookletCardMarkup).join('')}</div>` : ''}
      ${!category || searching ? `<div class="section-head" id="results">
        <h2>${esc(searching ? t('results') : t('allPages'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: list.length }))}</small></h2>
      </div>` : ''}
      ${shown.length ? `<div class="grid">${shown.map(cardMarkup).join('')}</div>` : searching && !collections.length ? emptySearchMarkup() : `<p class="empty">${esc(t('noResults'))}</p>`}
      ${list.length > shown.length ? `<div class="more"><button type="button" class="btn btn-ghost btn-big" data-action="more">${esc(t('showMore'))} (${list.length - shown.length})</button></div>` : ''}
    `;
  if (searching || galleryState.level) announce(t('resultsCount', { n: list.length }));

  // The active topic chip is scrolled into the middle of its row (a single scrolling row on phones).
  const chipRow = find(app, '.topic-chips', HTMLElement);
  const activeChip = chipRow ? find(chipRow, '.active', HTMLElement) : null;
  if (chipRow && activeChip && chipRow.scrollWidth > chipRow.clientWidth) {
    chipRow.scrollLeft = activeChip.offsetLeft - chipRow.offsetLeft - (chipRow.clientWidth - activeChip.offsetWidth) / 2;
  }

  const search = byId('search', HTMLInputElement);
  let timer: number | undefined;
  // The text is kept at once; the results follow after a short pause in typing, unless the view has
  // changed meanwhile.
  search.addEventListener('input', () => {
    galleryState.q = search.value;
    galleryState.limit = PAGE_SIZE;
    saveGalleryState();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (search.isConnected) renderHome(categoryId, '#search');
    }, 180);
  });
  queryAll(app, '[data-suggest]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    galleryState.q = button.dataset.suggest ?? '';
    galleryState.limit = PAGE_SIZE;
    saveGalleryState();
    renderHome(categoryId, '#search');
  }));
  queryAll(app, '[data-level]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const level = Number(button.dataset.level);
    galleryState.level = isGalleryLevel(level) ? level : 0;
    galleryState.limit = PAGE_SIZE;
    saveGalleryState();
    renderHome(categoryId, `[data-level="${button.dataset.level}"]`);
  }));
  app.querySelector('[data-action="more"]')?.addEventListener('click', () => {
    galleryState.limit += PAGE_SIZE;
    const y = window.scrollY;
    renderHome(categoryId);
    window.scrollTo(0, y);
  });
  app.querySelector('[data-action="random"]')?.addEventListener('click', () => openRandomPicture(null));
  app.querySelector('[data-action="add-category"]')?.addEventListener('click', () => {
    toast(t('addedN', { n: addToPrintList(list.map(pageId)) }));
  });
  bindBookletButtons(app);
  bindAddButtons(app);
  if (focusTarget) {
    const element = app.querySelector(focusTarget);
    if (element instanceof HTMLElement) element.focus({ preventScroll: true });
    if (element instanceof HTMLInputElement) element.setSelectionRange(element.value.length, element.value.length);
    // On a phone the results of a search start right under the search box.
    if (focusTarget === '#search' && searching && narrowQuery.matches) query(app, '.filters', HTMLElement).scrollIntoView({ block: 'start' });

  }
}
