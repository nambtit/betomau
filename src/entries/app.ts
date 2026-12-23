// The single-page app (assets/app.js): loads what is stored, wires the page-wide controls and shows the
// view of the location hash. It does not start while a ?refresh link resets the site
// (window.BCB_REFRESHING); the page then reloads.
import { app, find, narrowQuery, queryAll } from '../app/dom.ts';
import { placeEditorParts } from '../app/editor-panel.ts';
import { loadFont } from '../app/fonts.ts';
import { applyLanguage, isLang, lang, setLang } from '../app/i18n.ts';
import { setViewHandler } from '../app/nav.ts';
import { installOffline } from '../app/offline.ts';
import { savePrintList } from '../app/print-list.ts';
import { installPrintShortcut } from '../app/printing.ts';
import { route } from '../app/router.ts';
import { loadState } from '../app/state.ts';
import { store } from '../app/storage.ts';
import { showVersion } from '../app/version.ts';

function start(): void {
  loadState();
  installPrintShortcut();
  narrowQuery.addEventListener?.('change', placeEditorParts);
  setViewHandler(route);
  showVersion();

  queryAll(document, '[data-lang]', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const value = button.dataset.lang;
    if (isLang(value)) setLang(value);
    store.set('lang', lang);
    applyLanguage();
    route();
  }));

  // Arrow keys on the page editor go to the previous or next picture, except in fields, in the panel's
  // tabs and in kid mode.
  document.addEventListener('keydown', event => {
    const target = event.target;
    if ((target instanceof Element && target.closest('input, textarea, [role="tablist"]')) || document.body.classList.contains('kid-open')) return;
    const hash = location.hash;
    if (!hash.startsWith('#/p/')) return;
    if (event.key === 'ArrowLeft') find(app, '.editor-head a[href^="#/p/"]', HTMLElement)?.click();
    if (event.key === 'ArrowRight') queryAll(app, '.editor-head a[href^="#/p/"]', HTMLElement).pop()?.click();
  });

  installOffline();
  window.addEventListener('hashchange', route);
  applyLanguage();
  savePrintList();
  route();
  loadFont();
}

if (!window.BCB_REFRESHING) start();
