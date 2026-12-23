// ----- editor panel -----
// The side panel of the page and 3D editors: one box with three tabs (print, color, customize) over their
// tab panels, a slot for the print bar that is fixed to the bottom of phone screens, the tab behavior
// (click, arrow keys, the open tab kept for the visit) and the placement of the print bar and the child's
// name field for the screen width.
import { PALETTE, paletteMarkup } from './coloring.ts';
import { app, esc, narrowQuery, queryAll } from './dom.ts';
import { type StringKey, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { optionsMarkup } from './options.ts';
import { session } from './storage.ts';
import type { Page, PanelTab } from './types.ts';

const isPanelTab = (value: unknown): value is PanelTab => value === 'print' || value === 'color' || value === 'custom';

// The panel's tabs as [tab, icon, label].
const PANEL_TABS: Array<[PanelTab, string, StringKey]> = [['print', ICONS.print, 'tabPrint'], ['color', ICONS.brush, 'tabColor'], ['custom', ICONS.sliders, 'tabCustom']];

/** The session key that keeps an editor's open tab for the visit. */
type PanelTabKey = 'panelTab' | 'panelTab3d';

/** What the panel's tab panels hold, as markup. */
interface PanelContent {
  /** The buttons of the print bar, the main action first. */
  actionBar: string;
  /** The rest of the print tab, under the print bar. */
  print: string;
  color: string;
  custom: string;
}

/** The panel as markup: the tab list and the three tab panels, all panels hidden but the print panel and
 * no tab selected until `bindPanelTabs` selects one. */
export const panelMarkup = (content: PanelContent): string => `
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
                  ${content.actionBar}
                </div>
              </div>
              ${content.print}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-color" aria-labelledby="tab-color" data-panel="color" hidden>
              ${content.color}
            </div>
            <div class="tabpanel" role="tabpanel" id="tabpanel-custom" aria-labelledby="tab-custom" data-panel="custom" hidden>
              ${content.custom}
            </div>
          </div>
        </aside>`;

/** The color tab's tools: the kid mode button, `hint`, the palette, and undo, redo and clear, with the
 * actions "kid-mode", "undo", "redo" and "clear". */
export const colorToolsMarkup = (hint: string): string => `<div class="row"><button type="button" class="btn btn-green btn-big" data-action="kid-mode">${ICONS.expand}${esc(t('kidMode'))}</button></div>
              <p class="hint">${esc(hint)}</p>
              <div class="palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(PALETTE)}</div>
              <div class="row color-steps">
                <button type="button" class="btn btn-ghost" data-action="undo">${ICONS.undo}${esc(t('undo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="redo">${ICONS.redo}${esc(t('redo'))}</button>
                <button type="button" class="btn btn-ghost" data-action="clear">${ICONS.trash}${esc(t('clearColors'))}</button>
              </div>`;

/** The print tab's row of small download links (`links`, markup of .btn-link buttons) after "Other formats:". */
export const formatLinksMarkup = (links: string): string => `<div class="format-links">
                <span>${esc(t('otherFormats'))}:</span>
                ${links}
              </div>`;

/** The customize tab: every sheet option for a sheet of `page`, with the child's name field, and the reset
 * button (action "reset"). */
export const sheetOptionsMarkup = (page: Page): string => `${optionsMarkup(['title', 'name', 'label', 'praise', 'frame', 'paper'], [page])}
              <div class="opt"><button type="button" class="btn btn-ghost" data-action="reset">${esc(t('resetOptions'))}</button></div>`;

/** The tab kept under `key` for this visit, or null when none (or an unknown value) is kept. */
export function storedPanelTab(key: PanelTabKey): PanelTab | null {
  const tab = session.get(key, null);
  return isPanelTab(tab) ? tab : null;
}

/** Makes the panel's tabs under `root` work: a click selects a tab; ArrowLeft and ArrowRight (wrapping),
 * Home and End select and focus another tab without letting the key reach the page. Selecting shows only
 * that tab's panel, keeps the tab under `key` for this visit and then calls `selected(tab)`. Returns the
 * function that selects a tab (and focuses it when `focus` is true). */
export function bindPanelTabs(root: ParentNode, key: PanelTabKey, selected: (tab: PanelTab) => void): (tab: PanelTab, focus?: boolean) => void {
  const tabButtons = queryAll(root, '.tabs [role="tab"]', HTMLElement);
  const selectTab = (tab: PanelTab, focus = false): void => {
    for (const button of tabButtons) {
      const isSelected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(isSelected));
      button.tabIndex = isSelected ? 0 : -1;
      if (isSelected && focus) button.focus();
    }
    queryAll(root, '.tabpanel', HTMLElement).forEach(panel => { panel.hidden = panel.dataset.panel !== tab; });
    session.set(key, tab);
    selected(tab);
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
  return selectTab;
}

/** Keeps the custom property --editor-top of the open editor (`.editor`) equal to the editor's distance in
 * CSS pixels from the top of the document, that is its top on screen while the page is not scrolled. The
 * value is updated when the window or an element above the editor changes size, and the updates stop
 * once the editor leaves the page. Does nothing when no editor is open. */
export function fitEditorToScreen(): void {
  const editor = app.querySelector('.editor');
  if (!(editor instanceof HTMLElement)) return;
  const update = (): void => {
    if (!editor.isConnected) {
      observer.disconnect();
      window.removeEventListener('resize', update);
      return;
    }
    editor.style.setProperty('--editor-top', `${Math.round(editor.getBoundingClientRect().top + window.scrollY)}px`);
  };
  const observer = new ResizeObserver(update);
  // The elements above the editor: the earlier siblings of the editor and of each of its ancestors.
  for (let element: Element | null = editor; element && element !== document.body; element = element.parentElement) {
    for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) observer.observe(sibling);
  }
  window.addEventListener('resize', update);
  update();
}

// Places the open editor's parts for the screen width: on narrow screens the child-name field sits in
// #quick-name (under the sheet or stage) and the print bar in #sticky-slot outside the tabs (it is fixed
// to the bottom of the screen, so it must not be hidden with the print tab); elsewhere both sit in their
// tabs. Does nothing when no editor is open.
export function placeEditorParts(): void {
  const narrow = narrowQuery.matches;
  const field = app.querySelector('.editor .name-field');
  const nameSlot = app.querySelector(narrow ? '#quick-name' : '#name-slot');
  if (field && nameSlot && field.parentElement !== nameSlot) nameSlot.append(field);
  const bar = app.querySelector('.editor .action-bar');
  const barSlot = app.querySelector(narrow ? '#sticky-slot' : '#print-slot');
  if (bar && barSlot && bar.parentElement !== barSlot) barSlot.append(bar);
}
