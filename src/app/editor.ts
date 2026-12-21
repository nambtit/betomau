// ----- page editor -----
// The page of one drawing: its sheet, and a panel with tabs to print, color and customize it.
import { categoryById, loadDrawing, MY_CATEGORY, pageById, pageId, pages } from './catalog.ts';
import { bindPalette, colorAt, coloring, createPainter, createStepHistory, type Painter, PALETTE, paint, paletteMarkup, recordStep, redoStep, setColoring, SHAPES, undoStep } from './coloring.ts';
import { app, byId, download, esc, find, narrowQuery, query, queryAll, serialize, toast } from './dom.ts';
import { type Font, loadLettering } from './fonts.ts';
import { openRandomPicture } from './gallery.ts';
import { categoryName, nameOf, otherName, type StringKey, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { openKidMode } from './kid-mode.ts';
import { deleteMyPages, myPages } from './my-pages.ts';
import { go } from './nav.ts';
import { bindOptions, optionsMarkup, twoLabels } from './options.ts';
import { printList, togglePrintList } from './print-list.ts';
import { downloadPdf, printButtonsMarkup, printSheets, printTipMarkup, svgToPng } from './printing.ts';
import { resetSettings, saveSettings } from './settings.ts';
import { buildSheet } from './sheet.ts';
import { speakName, speechSupported } from './speech.ts';
import { session } from './storage.ts';
import type { PanelTab } from './types.ts';

const isPanelTab = (value: unknown): value is PanelTab => value === 'print' || value === 'color' || value === 'custom';

// The panel's tabs as [tab, icon, label].
const PANEL_TABS: Array<[PanelTab, string, StringKey]> = [['print', ICONS.print, 'tabPrint'], ['color', ICONS.brush, 'tabColor'], ['custom', ICONS.sliders, 'tabCustom']];

// Coloring steps of the open editor.
let editorSteps = createStepHistory();

// Places the editor's parts for the screen width: on narrow screens the child-name field sits under the
// sheet and the print bar outside the tabs (it is fixed to the bottom of the screen, so it must not be
// hidden with the print tab); elsewhere both sit in their tabs.
export function placeEditorParts(): void {
  const narrow = narrowQuery.matches;
  const field = app.querySelector('.editor .name-field');
  const nameSlot = app.querySelector(narrow ? '#quick-name' : '#name-slot');
  if (field && nameSlot && field.parentElement !== nameSlot) nameSlot.append(field);
  const bar = app.querySelector('.editor .action-bar');
  const barSlot = app.querySelector(narrow ? '#sticky-slot' : '#print-slot');
  if (bar && barSlot && bar.parentElement !== barSlot) barSlot.append(bar);
}

// The label of the editor's print list button, long and short.
const listButtonInner = (on: boolean): string => `${on ? ICONS.check : ICONS.plus}${twoLabels(t(on ? 'inList' : 'addToList'), t(on ? 'inListShort' : 'addToListShort'))}`;

export async function renderPage(id: string): Promise<void> {
  const page = pageById.get(id);
  if (!page) {
    go('#/');
    return;
  }
  const category = categoryById.get(page.c);
  const siblings = pages.filter(p => p.c === page.c);
  const index = siblings.indexOf(page);
  const prev = siblings[(index - 1 + siblings.length) % siblings.length];
  const next = siblings[(index + 1) % siblings.length];
  const inList = printList.includes(id);
  const isMine = page.c === MY_CATEGORY;
  const fromRandom = session.get('random', null) === id;
  editorSteps = createStepHistory();
  document.title = `${nameOf(page)} - ${t('brand')}`;

  app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/c/${esc(page.c)}">${ICONS.left}${esc(category ? categoryName(category) : '')}</a>
        <h1>${esc(nameOf(page))}<small>${isMine ? '' : `${esc(otherName(page))} - `}${esc(t('pageOf', { i: index + 1, n: siblings.length }))}</small></h1>
        ${fromRandom ? `<button type="button" class="btn" data-action="another">${ICONS.dice}${esc(t('anotherRandom'))}</button>` : ''}
        ${speechSupported ? `<button type="button" class="btn btn-ghost" data-action="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
        <a class="btn btn-ghost" href="#/p/${esc(pageId(prev ?? page))}" title="${esc(t('prev'))}" aria-label="${esc(t('prev'))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/p/${esc(pageId(next ?? page))}" title="${esc(t('next'))}" aria-label="${esc(t('next'))}">${ICONS.right}</a>
      </div>
      <div class="editor">
        <div class="sheet-col">
          <div class="sheet-wrap"><div class="sheet${coloring ? ' coloring' : ''}" id="sheet"><p class="empty">${esc(t('loading'))}</p></div></div>
          <div class="quick-name box" id="quick-name"></div>
        </div>
        <aside class="panel">
          <div id="sticky-slot"></div>
          <div class="box panel-box">
            <div class="tabs" role="tablist" aria-label="${esc(t('panelTabs'))}">
              ${PANEL_TABS.map(([tab, icon, key]) =>
              `<button type="button" role="tab" id="tab-${tab}" data-tab="${tab}" aria-controls="tabpanel-${tab}" aria-selected="false" tabindex="-1">${icon}<span>${esc(t(key))}</span></button>`).join('')}
            </div>
            <div class="tabpanel actions" role="tabpanel" id="tabpanel-print" aria-labelledby="tab-print" data-panel="print">
              <div id="print-slot">
                <div class="action-bar">
                  ${printButtonsMarkup('print', 'pdf', twoLabels(t('print'), t('printShort')), twoLabels(t('downloadPdf'), t('pdfShort')), [t('print'), t('downloadPdf')])}
                  <button type="button" class="btn ${inList ? 'btn-green' : 'btn-ghost'}" data-action="toggle-list" aria-pressed="${inList}" aria-label="${esc(t(inList ? 'inList' : 'addToList'))}">${listButtonInner(inList)}</button>
                </div>
              </div>
              ${printTipMarkup()}
              <div class="format-links">
                <span>${esc(t('otherFormats'))}:</span>
                <button type="button" class="btn btn-link" data-action="png">${ICONS.image}${esc(t('savePicture'))}</button>
                <button type="button" class="btn btn-link" data-action="svg">${ICONS.download}SVG</button>
              </div>
              ${isMine ? `<div class="row"><button type="button" class="btn btn-ghost" data-action="delete-mine">${ICONS.trash}${esc(t('deletePage'))}</button></div>` : ''}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-color" aria-labelledby="tab-color" data-panel="color" hidden>
              <div class="row"><button type="button" class="btn btn-green btn-big" data-action="kid-mode">${ICONS.expand}${esc(t('kidMode'))}</button></div>
              <p class="hint">${esc(t('colorHint'))}</p>
              <div class="palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(PALETTE)}</div>
              <div class="row color-steps">
                <button type="button" class="btn btn-ghost" data-action="undo">${ICONS.undo}${esc(t('undo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="redo">${ICONS.redo}${esc(t('redo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="clear">${ICONS.trash}${esc(t('clearColors'))}</button>
              </div>
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-custom" aria-labelledby="tab-custom" data-panel="custom" hidden>
              ${optionsMarkup(['title', 'name', 'label', 'praise', 'frame', 'paper'], [page])}
              <div class="opt"><button type="button" class="btn btn-ghost" data-action="reset">${esc(t('resetOptions'))}</button></div>
            </div>
          </div>
        </aside>
      </div>`;
  placeEditorParts();

  app.querySelector('[data-action="another"]')?.addEventListener('click', () => openRandomPicture(id));
  app.querySelector('[data-action="speak"]')?.addEventListener('click', () => speakName(page));

  const sheet = byId('sheet', HTMLElement);
  let font: Font;
  let drawing: string;
  try {
    [font, drawing] = await Promise.all([loadLettering(), loadDrawing(page)]);
  } catch {
    if (location.hash !== `#/p/${id}`) return;
    sheet.innerHTML = `<div class="load-error" role="alert"><p>${esc(t('loadError'))}</p><button type="button" class="btn" data-action="retry">${esc(t('retry'))}</button></div>`;
    queryAll(app, '.panel button, .panel input, .quick-name input', HTMLElement).forEach(control => {
      if (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) control.disabled = true;
    });
    query(sheet, '[data-action="retry"]', HTMLElement).addEventListener('click', () => renderPage(id));
    return;
  }
  if (location.hash !== `#/p/${id}`) return;

  let painter: Painter;
  const drawNow = (): void => {
    sheet.innerHTML = buildSheet(font, page, drawing);
    painter = createPainter(page, query(sheet, '[data-colorable="drawing"] > svg', SVGSVGElement), drawing);
    editorSteps = createStepHistory();
  };
  // Redraws the sheet, after loading the tracing font when labels are dotted; a later call wins.
  let drawCount = 0;
  const draw = async (): Promise<void> => {
    const count = ++drawCount;
    font = await loadLettering();
    if (count === drawCount && sheet.isConnected) drawNow();
  };
  drawNow();
  // The sheet's root <svg>.
  const sheetSvg = (): Element => {
    const element = sheet.firstElementChild;
    if (!element) throw new Error('The sheet is not drawn');
    return element;
  };

  // The panel's tabs (print, color, customize); tapping the sheet colors only while the color tab is
  // open. The open tab lasts for this visit.
  const tabButtons = queryAll(app, '.tabs [role="tab"]', HTMLElement);
  const selectTab = (tab: PanelTab, focus = false): void => {
    for (const button of tabButtons) {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    }
    queryAll(app, '.tabpanel', HTMLElement).forEach(panel => { panel.hidden = panel.dataset.panel !== tab; });
    session.set('panelTab', tab);
    setColoring(tab === 'color');
    sheet.classList.toggle('coloring', tab === 'color');
  };
  tabButtons.forEach((button, i) => {
    button.addEventListener('click', () => {
      if (isPanelTab(button.dataset.tab)) selectTab(button.dataset.tab);
    });
    button.addEventListener('keydown', event => {
      const moves: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabButtons.length - 1 };
      const move = moves[event.key];
      if (move === undefined) return;
      event.preventDefault();
      const tab = tabButtons[(move + tabButtons.length) % tabButtons.length]?.dataset.tab;
      if (isPanelTab(tab)) selectTab(tab, true);
    });
  });
  selectTab(coloring ? 'color' : session.get('panelTab', 'print') === 'custom' ? 'custom' : 'print');
  // A tap on the sheet outside the color tab opens it and says how to color.
  sheet.addEventListener('click', event => {
    if (coloring) {
      colorAt(event, painter, editorSteps);
      return;
    }
    selectTab('color');
    toast(t('coloringOn'));
  });
  bindPalette(query(app, '.palette', HTMLElement));

  // A card above the sheet after kid mode: the colors are saved, with print and download shortcuts.
  const showKidDone = (): void => {
    app.querySelector('.kid-done')?.remove();
    const panel = document.createElement('div');
    panel.className = 'kid-done';
    panel.setAttribute('role', 'status');
    panel.innerHTML = `<strong>${ICONS.check}<span>${esc(t('kidSaved'))}</span></strong>
        <div class="row">
          <button type="button" class="btn" data-done="print">${ICONS.print}${esc(t('printShort'))}</button>
          <button type="button" class="btn btn-blue" data-done="pdf">${ICONS.download}${esc(t('pdfShort'))}</button>
          <button type="button" class="btn btn-ghost" data-done="png">${ICONS.image}${esc(t('savePicture'))}</button>
          <button type="button" class="btn btn-ghost icon-only" data-done="close" title="${esc(t('close'))}" aria-label="${esc(t('close'))}">${ICONS.close}</button>
        </div>`;
    const sheetWrap = query(app, '.sheet-wrap', HTMLElement);
    sheetWrap.prepend(panel);
    queryAll(panel, '[data-done]', HTMLElement).forEach(button => button.addEventListener('click', () => {
      if (button.dataset.done === 'close') {
        panel.remove();
        query(app, '#tab-color', HTMLElement).focus();
      } else {
        actions[button.dataset.done ?? '']?.();
      }
    }));
    sheetWrap.scrollIntoView({ block: 'start' });
    query(panel, '[data-done="print"]', HTMLElement).focus({ preventScroll: true });
  };

  const actions: Record<string, () => unknown> = {
    print: () => printSheets([serialize(sheetSvg())]),
    'toggle-list': () => {
      togglePrintList(id);
      renderPageButtons(id);
    },
    png: async () => {
      const blob = await svgToPng(serialize(sheetSvg()), 300);
      download(blob, `${page.s}.png`);
    },
    svg: () => download(new Blob([serialize(sheetSvg())], { type: 'image/svg+xml' }), `${page.s}.svg`),
    pdf: () => downloadPdf([serialize(sheetSvg())], `${page.s}.pdf`),
    undo: () => undoStep(editorSteps),
    redo: () => redoStep(editorSteps),
    // Clearing is one undoable step that brings back the drawing's colors and the colored letters.
    clear: async () => {
      const paintedShapes = queryAll(sheetSvg(), SHAPES, SVGElement).filter(el => el.style.fill).map((el): [SVGElement, string] => [el, el.style.fill]);
      const clearedPainter = painter;
      const removedFills = await clearedPainter.clear();
      paintedShapes.forEach(([el]) => paint(el, ''));
      if (!removedFills.length && !paintedShapes.length) return;
      recordStep(editorSteps, {
        undo: () => {
          paintedShapes.forEach(([el, color]) => paint(el, color));
          clearedPainter.restore(removedFills);
        },
        redo: () => {
          paintedShapes.forEach(([el]) => paint(el, ''));
          clearedPainter.clear();
        },
      });
      toast(t('cleared'));
    },
    'kid-mode': () => openKidMode(page, drawing, () => {
      drawNow();
      showKidDone();
    }),
    'delete-mine': () => {
      deleteMyPages([page.s]);
      toast(t('deleted'));
      go(myPages.length ? `#/c/${MY_CATEGORY}` : '#/');
    },
    reset: () => {
      resetSettings();
      saveSettings();
      renderPage(id);
    },
  };
  queryAll(app, '.panel [data-action]', HTMLElement).forEach(button => button.addEventListener('click', () => actions[button.dataset.action ?? '']?.()));
  bindOptions(query(app, '.editor', HTMLElement), draw);

  // On a phone the sheet comes back into view once the child's name is entered (Enter or leaving the
  // field), so the name can be seen on it.
  const nameInput = query(app, '.name-field input', HTMLInputElement);
  const showSheet = (): void => {
    if (narrowQuery.matches) app.querySelector('.sheet-wrap')?.scrollIntoView({ block: 'start' });
  };
  nameInput.addEventListener('change', showSheet);
  nameInput.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    nameInput.blur();
    showSheet();
  });
}

function renderPageButtons(id: string): void {
  const button = find(app, '[data-action="toggle-list"]', HTMLElement);

  if (!button) return;
  const on = printList.includes(id);
  button.className = `btn ${on ? 'btn-green' : 'btn-ghost'}`;
  button.setAttribute('aria-pressed', String(on));
  button.setAttribute('aria-label', t(on ? 'inList' : 'addToList'));
  button.innerHTML = listButtonInner(on);
}
