// Themed books: their cards on the home page and the page of one book.
import type { Booklet } from '../types/catalog.ts';
import { bindAddButtons, cardMarkup } from './cards.ts';
import { booklets, bookletPages, isPicturePage, pageById, pageId, pages, pageUrl } from './catalog.ts';
import { app, esc, fileName, query, queryAll, toast } from './dom.ts';
import { isDefined } from './guards.ts';
import { bookletName, nameOf, otherName, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { go } from './nav.ts';
import { addBookletToPrintList, bookletInList, printList } from './print-list.ts';
import { downloadPdf } from './printing.ts';
import { bookletSheets } from './sheet.ts';
import type { Page } from './types.ts';

// Makes the add and PDF buttons of themed book cards under `root` work.
export function bindBookletButtons(root: HTMLElement): void {
  queryAll(root, '[data-booklet-add]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const booklet = booklets.find(b => b.id === button.dataset.bookletAdd);
    if (!booklet) return;
    if (bookletInList(booklet)) {
      toast(t('bookletAlready'));
      return;
    }
    toast(t('bookletAdded', { n: addBookletToPrintList(booklet) }));
    button.outerHTML = bookletAddButtonMarkup(booklet);
    query(root, `[data-booklet-add="${booklet.id}"]`, HTMLElement).addEventListener('click', () => toast(t('bookletAlready')));
    query(root, `[data-booklet-add="${booklet.id}"]`, HTMLElement).focus();
  }));
  queryAll(root, '[data-booklet-pdf]', HTMLElement).forEach(button => button.addEventListener('click', async () => {
    const booklet = booklets.find(b => b.id === button.dataset.bookletPdf);
    if (!booklet) return;
    const name = bookletName(booklet);
    downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
  }));
}

// The print list button of a themed book: "+ Add to print list", or "Added (n)" once every page is in.
function bookletAddButtonMarkup(booklet: Booklet): string {
  const name = bookletName(booklet);
  return bookletInList(booklet)
    ? `<button type="button" class="btn btn-green" data-booklet-add="${esc(booklet.id)}" aria-pressed="true">${ICONS.check}${esc(t('bookletIn', { n: bookletPages(booklet).length }))}</button>`
    : `<button type="button" class="btn btn-ghost" data-booklet-add="${esc(booklet.id)}" aria-pressed="false" aria-label="${esc(t('addBookletNamed', { name }))}">${ICONS.plus}${esc(t('addBooklet'))}</button>`;
}

export function bookletCardMarkup(booklet: Booklet): string {
  const previews = booklet.pages.slice(0, 4).map(id => pageById.get(id)).filter(isDefined);
  const name = bookletName(booklet);
  return `<div class="booklet-card">
      <a class="booklet-open" href="#/b/${esc(booklet.id)}" aria-label="${esc(t('openBooklet', { name }))}">
        <span class="booklet-previews">${previews.map(page => `<img src="${esc(pageUrl(page))}" alt="" loading="lazy">`).join('')}</span>
        <strong>${esc(name)}</strong>
        <small>${esc(t('pagesCount', { n: bookletPages(booklet).length }))}</small>
      </a>
      <div class="row">
        ${bookletAddButtonMarkup(booklet)}
        <button type="button" class="btn btn-blue" data-booklet-pdf="${esc(booklet.id)}" title="${esc(t('downloadPdf'))}" aria-label="${esc(`${t('downloadPdf')}: ${name}`)}">${ICONS.download}PDF</button>
      </div>
    </div>`;
}

// ----- themed book page -----

// Pictures from the topics of a book that are not in it, spread over those topics, at most `limit`.
function relatedPages(booklet: Booklet, limit = 12): Page[] {
  const inBooklet = new Set(booklet.pages);
  const topicIds = [...new Set(booklet.pages.map(id => id.split('/')[0]))];
  const byTopic = topicIds.map(topicId => pages.filter(page => page.c === topicId && !inBooklet.has(pageId(page)) && isPicturePage(page)));
  const related: Page[] = [];
  for (let round = 0; related.length < limit && byTopic.some(list => list.length > round); round++) {
    for (const list of byTopic) {
      const page = list[round];
      if (page && related.length < limit) related.push(page);
    }
  }
  return related;
}

// A themed book with every page to pick from (add the picked ones or the whole book to the print list,
// or download it as a PDF), followed by related pages from the same topics.
export function renderBooklet(id: string | undefined): void {
  const booklet = booklets.find(b => b.id === id);
  if (!booklet) {
    go('#/');
    return;
  }
  const name = bookletName(booklet);
  document.title = `${name} - ${t('brand')}`;
  const list = bookletPages(booklet).map(pageIdText => pageById.get(pageIdText)).filter(isDefined);
  const related = relatedPages(booklet);
  const picked = new Set<string>();
  app.innerHTML = `
      <div class="topic-head">
        <a class="btn btn-ghost" href="#/booklets">${ICONS.left}${esc(t('back'))}</a>
        <h1 id="booklet-title" tabindex="-1">${esc(name)} <small>${esc(t('pagesCount', { n: list.length }))}</small></h1>
      </div>
      <div class="booklet-actions">
        <button type="button" class="btn btn-ghost" data-action="pick-all" aria-pressed="false">${ICONS.check}<span>${esc(t('selectAll'))}</span></button>
        <button type="button" class="btn btn-green" data-action="add-picked">${ICONS.plus}<span>${esc(t('addSelected', { n: 0 }))}</span></button>
        <button type="button" class="btn btn-ghost" data-action="add-all">${ICONS.plus}<span>${esc(t('addAll', { n: list.length }))}</span></button>
        <button type="button" class="btn btn-blue" data-action="booklet-pdf">${ICONS.download}<span>${esc(t('pdfShort'))}</span></button>
      </div>
      <ul class="grid pick-grid">${list.map(page => {
      const pageIdText = pageId(page);
      return `<li class="card pick-card${printList.includes(pageIdText) ? ' in-list' : ''}" data-page-card="${esc(pageIdText)}">
          <label class="pick"><input type="checkbox" data-pick="${esc(pageIdText)}"><span class="visually-hidden">${esc(t('selectPage', { name: nameOf(page) }))}</span></label>
          <span class="in-list-badge" title="${esc(t('inListBadge'))}">${ICONS.check}<span class="visually-hidden">${esc(t('inListBadge'))}</span></span>
          <a class="thumb" href="#/p/${esc(pageIdText)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
          <div class="meta"><span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span></div>
        </li>`;
    }).join('')}</ul>
      ${related.length ? `<div class="section-head"><h2>${esc(t('related'))}</h2></div><div class="grid related">${related.map(cardMarkup).join('')}</div>` : ''}`;

  const addPicked = query(app, '[data-action="add-picked"]', HTMLElement);
  const pickAll = query(app, '[data-action="pick-all"]', HTMLElement);
  const showPicked = (): void => {
    query(addPicked, 'span', HTMLElement).textContent = t('addSelected', { n: picked.size });
    const all = picked.size === list.length;
    query(pickAll, 'span', HTMLElement).textContent = t(all ? 'selectNone' : 'selectAll');
    pickAll.setAttribute('aria-pressed', String(all));
    queryAll(app, '[data-pick]', HTMLInputElement).forEach(box => {
      box.checked = picked.has(box.dataset.pick ?? '');
      box.closest('.pick-card')?.classList.toggle('picked', box.checked);
    });
  };
  const markInList = (): void => queryAll(app, '[data-page-card]', HTMLElement).forEach(card => card.classList.toggle('in-list', printList.includes(card.dataset.pageCard ?? '')));
  queryAll(app, '[data-pick]', HTMLInputElement).forEach(box => box.addEventListener('change', () => {
    if (box.checked) picked.add(box.dataset.pick ?? '');
    else picked.delete(box.dataset.pick ?? '');
    showPicked();
  }));
  pickAll.addEventListener('click', () => {
    if (picked.size === list.length) picked.clear();
    else list.forEach(page => picked.add(pageId(page)));
    showPicked();
  });
  addPicked.addEventListener('click', () => {
    if (!picked.size) {
      toast(t('noneSelected'));
      return;
    }
    const ids = list.map(pageId).filter(pageIdText => picked.has(pageIdText));
    toast(t('addedN', { n: addBookletToPrintList(booklet, ids) }));
    picked.clear();
    showPicked();
    markInList();
  });
  query(app, '[data-action="add-all"]', HTMLElement).addEventListener('click', () => {
    toast(bookletInList(booklet) ? t('bookletAlready') : t('bookletAdded', { n: addBookletToPrintList(booklet) }));
    markInList();
  });
  query(app, '[data-action="booklet-pdf"]', HTMLElement).addEventListener('click', async () => {

    downloadPdf(await bookletSheets(bookletPages(booklet), name), `${fileName(name)}.pdf`);
  });
  bindAddButtons(app);
}
