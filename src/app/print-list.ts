// ---------- print list ----------
// The pages to print, in order, and the themed books they were added from.
import type { Booklet } from '../types/catalog.ts';
import { booklets, bookletPages, pageById } from './catalog.ts';
import { byId, toast } from './dom.ts';
import { isString } from './guards.ts';
import { bookletName, t } from './i18n.ts';
import { settings } from './settings.ts';
import { store } from './storage.ts';

/** Page ids in print order. */
export let printList: string[] = [];
// Ids of the themed books added to the print list, oldest first; emptied with the list.
export let printBooklets: string[] = [];

export const setPrintList = (ids: string[]): void => {
  printList = ids;
};
export const setPrintBooklets = (ids: string[]): void => {
  printBooklets = ids;
};

// Reads the stored print list, keeping each page that exists once, and the stored books that exist.
export function loadPrintList(): void {
  const storedList = store.get('printList', []);
  printList = Array.isArray(storedList) ? [...new Set(storedList.filter(isString))].filter(id => pageById.has(id)) : [];
  const storedBooklets = store.get('printBooklets', []);
  printBooklets = Array.isArray(storedBooklets) ? storedBooklets.filter(isString).filter(id => booklets.some(b => b.id === id)) : [];
}

// Saves the list (an empty list forgets its books too) and shows its length in the top bar.
export const savePrintList = (): void => {
  if (!printList.length) printBooklets = [];
  store.set('printList', printList.length ? printList : null);
  store.set('printBooklets', printBooklets.length ? printBooklets : null);
  byId('print-count', HTMLElement).textContent = String(printList.length);
};

// Adds the page `id` when it is not in the list, else removes it; says so in a message. Returns true when
// the page was added.
export function togglePrintList(id: string): boolean {
  const index = printList.indexOf(id);
  if (index >= 0) {
    printList.splice(index, 1);
    toast(t('removed'));
  } else {
    printList.push(id);
    toast(t('added'));
  }
  savePrintList();
  return index < 0;
}

// Adds the existing pages among `ids` that are not in the list yet; returns how many were added.
export function addToPrintList(ids: string[]): number {
  const added = ids.filter(id => pageById.has(id) && !printList.includes(id));
  printList.push(...added);
  savePrintList();
  return added.length;
}

export const bookletInList = (booklet: Booklet): boolean => bookletPages(booklet).every(id => printList.includes(id));

// Adds pages of a themed book (all of them unless `ids` says which) to the print list and remembers the
// book for the cover title. Returns the number of pages added, 0 when all of them were there already.
export function addBookletToPrintList(booklet: Booklet, ids: string[] = bookletPages(booklet)): number {
  const added = addToPrintList(ids);
  if (added) {
    printBooklets = [...printBooklets.filter(id => id !== booklet.id), booklet.id];
    savePrintList();
  }
  return added;
}

// The most recently added themed book that still has a page in the print list, or null.
function printListBooklet(): Booklet | null {
  for (const id of [...printBooklets].reverse()) {
    const booklet = booklets.find(b => b.id === id);
    if (booklet && printList.some(pageInList => booklet.pages.includes(pageInList))) return booklet;
  }
  return null;
}

// The name of printListBooklet(), or ''.
export const printListTitle = (): string => {
  const booklet = printListBooklet();
  return booklet ? bookletName(booklet) : '';
};

// The pages the print list's cover picture is preferably taken from: those of printListBooklet().
export const printListCoverIds = (): string[] => printListBooklet()?.pages ?? [];

// The cover title of the print list: the one typed in, else the last added book's name, else ''.
export const printListCoverTitle = (): string => settings.coverTitle.trim() || printListTitle();
