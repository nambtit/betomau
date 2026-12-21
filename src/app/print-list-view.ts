// The print list page: sheet options, previews of the sheets and the list to reorder.
import { pageById, pageId, pageUrl } from './catalog.ts';
import { app, byId, debounce, esc, fileName, find, findById, query, queryAll, toast } from './dom.ts';
import { isDefined } from './guards.ts';
import { nameOf, type StringKey, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { bindOptions, fieldMarkup, optionsMarkup } from './options.ts';
import { printBooklets, printList, printListCoverIds, printListCoverTitle, printListTitle, savePrintList, setPrintBooklets, setPrintList } from './print-list.ts';
import { downloadPdf, printButtonsMarkup, printSheets, printTipMarkup } from './printing.ts';
import { saveSettings, settings, sheetLayout } from './settings.ts';
import { bookletSheets, buildSheets, type Sheet } from './sheet.ts';
import type { SheetLayout } from './types.ts';

const isSheetLayout = (value: unknown): value is SheetLayout => value === '1' || value === '2' || value === 'a5' || value === '4';

// The hint under the pictures-per-sheet choice, per layout.
const LAYOUT_HINTS: Record<SheetLayout, StringKey> = { '1': 'printListHint1', '2': 'printListHint2', a5: 'printListHintA5', '4': 'printListHint4' };


// Object URLs of the sheet previews on screen; revoked when the previews are replaced.
let previewUrls: string[] = [];
let previewCount = 0;

// Shows small images of the sheets the print list prints (cover and 1, 2, A5 halves or 4 pictures per
// sheet, with the current options) in the preview strip, each captioned with its pictures. A newer call
// wins over one still rendering.
async function renderSheetPreviews(): Promise<void> {
  const count = ++previewCount;
  let sheets: Sheet[];
  try {
    sheets = await buildSheets(printList, printListCoverTitle(), printListCoverIds());
  } catch {
    return;
  }
  const strip = findById('sheet-strip', HTMLElement);
  if (count !== previewCount || !strip) return;
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = sheets.map(sheet => URL.createObjectURL(new Blob([sheet.svg], { type: 'image/svg+xml' })));
  const firstNumber = sheets[0]?.cover ? 0 : 1;
  strip.innerHTML = sheets.map((sheet, i) => {
    const number = sheet.cover ? t('coverSheet') : t('sheetN', { i: i + firstNumber });
    const names = sheet.cover ? (printListCoverTitle() || t('coverTitle')) : sheet.pages.map(page => nameOf(page)).join(', ');
    return `<li class="sheet-thumb${sheet.cover ? ' cover' : ''}"><img src="${previewUrls[i] ?? ''}" alt="${esc(`${number}: ${names}`)}"><span class="sheet-caption"><strong>${esc(number)}</strong> ${esc(names)}</span></li>`;
  }).join('');
  byId('sheet-count', HTMLElement).textContent = t('sheetsPreview', { n: sheets.length });
}


// Moves a print list entry from one position to another and shows the list again.
function movePrintItem(from: number, to: number, focusSelector?: string): void {
  const [moved] = printList.splice(from, 1);
  if (moved !== undefined) printList.splice(to, 0, moved);
  savePrintList();
  renderPrintList(focusSelector);
}

// Lets an entry of the print list be dragged by its numbered handle onto another entry's place, with a
// mouse, a pen or a finger (touching the handle does not scroll the page; dragging near the window's
// top or bottom edge does).
function bindDragReorder(root: HTMLElement): void {
  queryAll(root, '[data-drag]', HTMLElement).forEach(handle => handle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    const from = Number(handle.dataset.drag);
    const item = handle.closest('.print-item');
    if (!item) return;
    let target: Element | null = null;
    handle.setPointerCapture?.(event.pointerId);
    item.classList.add('dragging');
    const move = (moveEvent: PointerEvent): void => {
      // Near the top or bottom of the window the page scrolls, so any place in a long list can be reached.
      if (moveEvent.clientY > window.innerHeight - 60) window.scrollBy(0, 16);
      else if (moveEvent.clientY < 100) window.scrollBy(0, -16);
      const over = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest('.print-item');
      const next = over && over !== item ? over : null;
      if (target !== next) target?.classList.remove('drop-target');
      target = next;
      target?.classList.add('drop-target');
    };
    const end = (endEvent: PointerEvent): void => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      item.classList.remove('dragging');
      target?.classList.remove('drop-target');
      if (endEvent.type === 'pointerup' && target) {
        movePrintItem(from, [...root.querySelectorAll('.print-item')].indexOf(target));
      }
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }));
}

// Renders the print list; `focusSelector` names the control to focus afterwards (after a move).
export function renderPrintList(focusSelector?: string): void {
  document.title = `${t('printList')} - ${t('brand')}`;
  const items = printList.map(id => pageById.get(id)).filter(isDefined);
  if (!items.length) {
    app.innerHTML = `
        <div class="section-head"><h2>${esc(t('printList'))}</h2></div>
        <div class="empty-list box">
          <p><strong>${esc(t('emptyList'))}</strong> ${esc(t('emptyListHelp'))}</p>
          <div class="row">
            <a class="btn" href="#/booklets">${ICONS.book}${esc(t('toBooklets'))}</a>
            <a class="btn btn-ghost" href="#/">${ICONS.search}${esc(t('toHome'))}</a>
          </div>
        </div>`;
    return;
  }
  const layout = sheetLayout();
  const layouts: Array<[SheetLayout, string]> = [['1', '1'], ['2', '2'], ['a5', t('perSheetA5')], ['4', '4']];
  const hintKey = LAYOUT_HINTS[layout];
  app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t('printList'))} <small style="font-size:16px;color:var(--muted)">${esc(t('pagesCount', { n: items.length }))}</small></h2>
        <div class="print-controls">${printButtonsMarkup('print-all', 'pdf-all', esc(t('printAll')), esc(t('downloadPdf')))}</div>
      </div>
      ${printTipMarkup()}
      <div class="print-layout">
        <section class="box print-setup" aria-label="${esc(t('pageOptions'))}">
          <div class="opt">
            <label class="check"><input type="checkbox" id="cover-toggle"${settings.cover ? ' checked' : ''}> ${esc(t('cover'))}</label>
            ${fieldMarkup('coverTitle', t('coverTitleLabel'), printListTitle() || t('coverTitle'), 40)}
          </div>
          <div class="opt">
            <div class="opt-title" id="per-sheet-label">${esc(t('perSheet'))}</div>
            <div class="seg" id="per-sheet" role="group" aria-labelledby="per-sheet-label">${layouts.map(([value, label]) => `<button type="button" data-value="${value}" class="${layout === value ? 'active' : ''}" aria-pressed="${layout === value}">${esc(label)}</button>`).join('')}</div>
            <p class="hint" id="print-list-hint">${esc(t(hintKey))}</p>
          </div>
          <details class="print-options" id="print-options">
            <summary>${esc(t('pageOptions'))}</summary>
            ${optionsMarkup(['title', 'name', 'praise', 'frame', 'paper'], items)}
          </details>
          <div class="opt"><button type="button" class="btn btn-ghost" data-action="clear-list">${ICONS.trash}${esc(t('clearList'))}</button></div>
        </section>
        <section class="sheet-preview" aria-labelledby="sheet-count">
          <h3 id="sheet-count">${esc(t('preparing'))}</h3>
          <ol class="sheet-strip" id="sheet-strip"></ol>
        </section>
      </div>
      <p class="hint drag-hint">${esc(t('dragHint'))}</p>
      <ol class="print-list">${items.map((page, i) => {
      const name = nameOf(page);
      return `<li class="print-item">
          <span class="drag-handle" data-drag="${i}" title="${esc(t('dragHandle', { name }))}" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>${i + 1}</span>
          <a href="#/p/${esc(pageId(page))}" draggable="false"><img src="${esc(pageUrl(page))}" alt="${esc(name)}" loading="lazy" draggable="false"></a>
          <span class="print-name">${esc(name)}</span>
          <div class="row">
            <button type="button" class="icon-button" data-move="${i}" data-dir="-1" title="${esc(t('moveUp'))}" aria-label="${esc(`${t('moveUp')}: ${name}`)}"${i === 0 ? ' disabled' : ''}>${ICONS.left}</button>
            <button type="button" class="icon-button" data-remove="${i}" title="${esc(t('remove'))}" aria-label="${esc(`${t('remove')}: ${name}`)}">${ICONS.close}</button>
            <button type="button" class="icon-button" data-move="${i}" data-dir="1" title="${esc(t('moveDown'))}" aria-label="${esc(`${t('moveDown')}: ${name}`)}"${i === items.length - 1 ? ' disabled' : ''}>${ICONS.right}</button>
          </div>
        </li>`;
    }).join('')}</ol>
    `;
  const refreshPreviews = debounce(renderSheetPreviews, 300);
  const coverToggle = query(app, '#cover-toggle', HTMLInputElement);
  coverToggle.addEventListener('change', () => {
    settings.cover = coverToggle.checked;
    saveSettings();
    renderSheetPreviews();
  });
  queryAll(app, '#per-sheet button', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const value = button.dataset.value;
    if (!isSheetLayout(value)) return;
    settings.perSheet = value === 'a5' ? 2 : Number(value);
    settings.halves = value === 'a5';
    saveSettings();
    app.querySelectorAll('#per-sheet button').forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
    byId('print-list-hint', HTMLElement).textContent = t(LAYOUT_HINTS[value]);
    renderSheetPreviews();
  }));
  bindOptions(query(app, '.print-setup', HTMLElement), key => (['title', 'childName', 'footerText', 'coverTitle'].includes(key) ? refreshPreviews() : renderSheetPreviews()));
  query(app, '[data-action="print-all"]', HTMLElement).addEventListener('click', async () => {
    toast(t('preparing'));
    printSheets(await bookletSheets(printList, printListCoverTitle(), printListCoverIds()));
  });
  query(app, '[data-action="pdf-all"]', HTMLElement).addEventListener('click', async () => {
    const title = printListCoverTitle();
    downloadPdf(await bookletSheets(printList, title, printListCoverIds()), `${fileName(title || `${t('coverTitle')} (${printList.length})`)}.pdf`);
  });
  // Clearing can be undone from the message that confirms it.
  query(app, '[data-action="clear-list"]', HTMLElement).addEventListener('click', () => {
    const savedList = [...printList];
    const savedBooklets = [...printBooklets];
    setPrintList([]);
    savePrintList();
    renderPrintList();
    toast(t('listCleared'), {
      label: t('undo'),
      run: () => {
        setPrintList(savedList);
        setPrintBooklets(savedBooklets);
        savePrintList();
        if (location.hash === '#/print') renderPrintList();
      },
    });
  });
  queryAll(app, '[data-move]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const i = Number(button.dataset.move);
    const dir = Number(button.dataset.dir);
    const j = i + dir;
    const atEnd = j === 0 || j === printList.length - 1;
    movePrintItem(i, j, `[data-move="${j}"][data-dir="${atEnd ? -dir : dir}"]`);
  }));
  queryAll(app, '[data-remove]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const i = Number(button.dataset.remove);
    printList.splice(i, 1);
    savePrintList();
    renderPrintList(`[data-remove="${Math.min(i, printList.length - 1)}"]`);
  }));
  bindDragReorder(app);
  if (focusSelector) find(app, focusSelector, HTMLElement)?.focus();

  renderSheetPreviews();
}
