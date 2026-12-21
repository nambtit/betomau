// Page cards of the galleries: thumbnail, names, age badge and a print list button.
import { pageById, pageId, pageUrl } from './catalog.ts';
import { esc, queryAll } from './dom.ts';
import { ICONS } from './icons.ts';
import { nameOf, otherName, t } from './i18n.ts';
import { printList, togglePrintList } from './print-list.ts';
import type { Page } from './types.ts';

// Labels of a card's print list button, naming the page.
const addButtonLabel = (page: Page, on: boolean): string => t(on ? 'removeNamed' : 'addNamed', { name: nameOf(page) });

export function cardMarkup(page: Page): string {
  const id = pageId(page);
  const on = printList.includes(id);
  const label = addButtonLabel(page, on);
  return `<div class="card">
      <span class="level level-${page.l}">${esc(t(`badge${page.l}`))}</span>
      <a class="thumb" href="#/p/${esc(id)}"><img src="${esc(pageUrl(page))}" alt="${esc(nameOf(page))}" loading="lazy" decoding="async"></a>
      <div class="meta">
        <span class="name">${esc(nameOf(page))}<small>${esc(otherName(page))}</small></span>
        <button type="button" class="add${on ? ' on' : ''}" data-add="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${on}">${on ? ICONS.check : ICONS.plus}</button>
      </div>
    </div>`;
}

// Makes the print list buttons of the cards under `root` add or remove their page.
export function bindAddButtons(root: ParentNode): void {
  queryAll(root, '[data-add]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.add ?? '';
    const page = pageById.get(id);
    const on = togglePrintList(id);
    button.classList.toggle('on', on);
    button.innerHTML = on ? ICONS.check : ICONS.plus;
    if (!page) return;
    const label = addButtonLabel(page, on);
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(on));
  }));
}
