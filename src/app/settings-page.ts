// ----- settings and data -----
// The "Settings & data" page: what the site stored on this device, with ways to review, back up and
// delete it.
import { MY_CATEGORY, loadDrawing, pageById, pageId, pageUrl } from './catalog.ts';
import { fillLayerMarkup, regionMapFor, resetColoringState } from './coloring.ts';
import { app, byId, download, esc, findById, query, queryAll, toast } from './dom.ts';
import { modelEntryById, modelThumbUrl } from '../three-d/catalog.ts';
import { type ColoredDrawing, coloredDrawings, FILLS_LIMIT, FILLS_PREFIX, writeFills } from './fills.ts';
import { coloredModels, FILLS_3D_LIMIT, FILLS_3D_PREFIX, writeFills3d } from './fills-3d.ts';
import { galleryState } from './gallery.ts';
import { isRecord, isString } from './guards.ts';
import { applyLanguage, isLang, lang, nameOf, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { deleteMyPages, isMyPage, MY_PAGES_LIMIT, myPages } from './my-pages.ts';
import { type OfflineStatus, offlineStatus, refreshOffline } from './offline.ts';
import { printBooklets, printList, printListTitle, savePrintList, setPrintList } from './print-list.ts';
import { pickPersonal, pickPreferences, resetPreferences, saveSettings, setText, settings, sheetLayout, type TextKey } from './settings.ts';
import { loadState } from './state.ts';
import { removeOfflineCopy, resetSite } from './site-reset.ts';
import { session, store } from './storage.ts';
import type { Frame, LabelStyle, Page } from './types.ts';
import { checkForUpdate, isHosted, runningVersion } from './updates.ts';

// True while the Settings page is shown (#/settings, or #/settings/updates with the version box focused).
const onSettingsPage = (): boolean => location.hash === '#/settings' || location.hash.startsWith('#/settings/');

const formatBytes = (bytes: number): string => {
  const number = (value: number): string => value.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${number(bytes / 1024)} KB`;
  return `${number(bytes / 1024 / 1024)} MB`;
};

// Approximate bytes stored per group of the storage policy, as [[label, bytes]].
function storageUse(): Array<[string, number]> {
  const keys = store.keys();
  const sum = (test: (key: string) => boolean): number => keys.filter(test).reduce((total, key) => total + store.bytes(key), 0);
  return [
    [t('prefsTitle'), sum(key => ['lang', 'settings', 'kidTip'].includes(key))],
    [t('personalTitle'), sum(key => key === 'personal')],
    [t('printList'), sum(key => key === 'printList' || key === 'printBooklets')],
    [t('coloredTitle'), sum(key => key.startsWith(FILLS_PREFIX))],
    [t('colored3dTitle'), sum(key => key.startsWith(FILLS_3D_PREFIX))],
    [t('myPages'), sum(key => key === 'myPages')],
    [t('sessionTitle'), session.keys().reduce((total, key) => total + session.bytes(key), 0)],
  ];
}

// Everything a backup file holds: preferences, personal details, the print list and pictures made from
// photos (colors of drawings and 3D models stay on the device).
const backupData = () => ({
  app: 'betomau',
  version: 1,
  exported: new Date().toISOString(),
  lang,
  settings: pickPreferences(settings),
  personal: pickPersonal(settings),
  printList,
  printBooklets,
  myPages,
});

// Applies a backup: preferences, personal details and the print list replace the current ones; its
// pictures are added to the current ones (same picture once). Returns false when `data` is no backup or
// the pictures do not fit in storage.
function importBackup(data: unknown): boolean {
  if (!isRecord(data) || data.app !== 'betomau') return false;
  if (isLang(data.lang)) store.set('lang', data.lang);
  store.set('settings', pickPreferences(data.settings));
  store.set('personal', pickPersonal(data.personal));
  if (Array.isArray(data.printList)) store.set('printList', data.printList.filter(isString));
  if (Array.isArray(data.printBooklets)) store.set('printBooklets', data.printBooklets.filter(isString));
  let stored = true;
  if (Array.isArray(data.myPages)) {
    const importedPages = data.myPages.filter(isMyPage);
    const slugs = new Set(importedPages.map(myPage => myPage.s));
    stored = store.set('myPages', [...importedPages, ...myPages.filter(myPage => !slugs.has(myPage.s))].slice(0, MY_PAGES_LIMIT));
  }
  loadState();
  applyLanguage();
  savePrintList();
  return stored;
}

// Deletes everything the site stored on this device: both storages and the offline copy.
async function clearAllData(): Promise<void> {
  store.keys().forEach(key => store.remove(key));
  session.keys().forEach(key => session.remove(key));
  await removeOfflineCopy().catch(() => {});
  galleryState.q = '';
  galleryState.level = 0;
  resetColoringState();
  loadState();
  applyLanguage();
  savePrintList();
}

// Readable values of the saved preferences, as [[label, value]].
function preferenceRows(): Array<[string, string]> {
  const onOff = (value: boolean): string => t(value ? 'on' : 'off');
  const languageNames: Record<string, string> = { vi: t('langVi'), en: t('langEn'), both: t('langBoth') };
  const languageName = (code: string): string => languageNames[code] ?? code;
  const styleName: Record<LabelStyle, string> = { outline: t('styleOutline'), dotted: t('styleDotted'), solid: t('styleSolid') };
  const frameName: Record<Frame, string> = { none: t('frameNone'), rounded: t('frameRounded'), double: t('frameDouble'), dashed: t('frameDashed'), stars: t('frameStars') };
  return [
    [t('language'), languageName(lang)],
    [t('paper'), settings.paper === 'letter' ? 'Letter' : 'A4'],
    [t('header'), onOff(settings.header)],
    [t('nameLine'), onOff(settings.nameLine)],
    [t('label'), settings.label ? `${styleName[settings.labelStyle]}, ${settings.labelLang === 'auto' ? t('labelLangAuto') : languageName(settings.labelLang)}${settings.upper ? `, ${t('upper')}` : ''}` : onOff(false)],
    [t('footer'), `${onOff(settings.footer)}${settings.footer ? `, ${t('stars')}: ${onOff(settings.stars)}` : ''}`],
    [t('frame'), frameName[settings.frame]],
    [t('perSheet'), sheetLayout() === 'a5' ? t('perSheetA5') : sheetLayout()],
    [t('cover'), onOff(settings.cover)],
  ];
}

export function renderSettings(): void {
  document.title = `${t('settings')} - ${t('brand')}`;
  const records = coloredDrawings().filter(record => pageById.has(record.id));
  const coloredModelList = coloredModels();
  const personalRows: Array<[TextKey, string]> = [['childName', t('childNameLabel')], ['title', t('titleText')], ['footerText', t('footerTextLabel')], ['coverTitle', t('coverTitleLabel')]];
  const uses = storageUse();
  const hosted = isHosted();
  const total = uses.reduce((sum, [, bytes]) => sum + bytes, 0);
  const tile = (page: Page, actions: string): string => `<li class="data-tile">
        <a class="data-thumb" href="#/p/${esc(pageId(page))}" aria-label="${esc(`${t('open')}: ${nameOf(page)}`)}"><img src="${esc(pageUrl(page))}" alt="" loading="lazy"></a>
        <span class="data-name">${esc(nameOf(page))}</span>
        <div class="row">${actions}</div>
      </li>`;
  app.innerHTML = `
      <div class="section-head"><h2>${esc(t('settings'))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a></div>
      <p class="hint settings-intro">${esc(t('settingsIntro'))}</p>
      <div class="settings">
        <section class="box" aria-labelledby="set-prefs">
          <h3 tabindex="-1" id="set-prefs">${esc(t('prefsTitle'))}</h3>
          <p class="hint">${esc(t('prefsHelp'))}</p>
          <dl class="data-list">${preferenceRows().map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="reset-prefs">${esc(t('resetPrefs'))}</button></div>
        </section>
        <section class="box" aria-labelledby="set-personal">
          <h3 tabindex="-1" id="set-personal">${esc(t('personalTitle'))}</h3>
          <p class="hint">${esc(t('personalHelp'))}</p>
          <dl class="data-list">${personalRows.map(([key, label]) => `<div><dt>${esc(label)}</dt><dd>${settings[key].trim() ? esc(settings[key]) : `<span class="muted">${esc(t('empty'))}</span>`}${settings[key].trim() ? ` <button type="button" class="btn btn-ghost btn-small" data-act="clear-personal" data-field="${key}" aria-label="${esc(`${t('clear')}: ${label}`)}">${esc(t('clear'))}</button>` : ''}</dd></div>`).join('')}</dl>
        </section>
        <section class="box" aria-labelledby="set-print">
          <h3 tabindex="-1" id="set-print">${esc(t('printList'))}</h3>
          <p>${esc(t('pagesCount', { n: printList.length }))}${printListTitle() ? ` - ${esc(printListTitle())}` : ''}</p>
          <div class="row">
            <a class="btn btn-ghost" href="#/print">${ICONS.print}${esc(t('openList'))}</a>
            ${printList.length ? `<button type="button" class="btn btn-ghost" data-act="clear-print-list">${ICONS.trash}${esc(t('clearList'))}</button>` : ''}
          </div>
        </section>
        <section class="box wide" aria-labelledby="set-colors">
          <h3 tabindex="-1" id="set-colors">${esc(t('coloredTitle'))} <small>${records.length}/${FILLS_LIMIT}</small></h3>
          <p class="hint">${esc(t('coloredHelp', { n: FILLS_LIMIT }))}</p>
          ${records.length ? `<ul class="data-tiles" id="colored-tiles">${records.map(record => {
          const page = pageById.get(record.id);
          if (!page) return '';
          return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(record.id)}">${esc(t('open'))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="clear-colors" data-id="${esc(record.id)}" title="${esc(t('clear'))}" aria-label="${esc(t('clearColorsOf', { name: nameOf(page) }))}">${ICONS.trash}</button>`).replace('<li class="data-tile">', `<li class="data-tile" data-colored="${esc(record.id)}">`);
        }).join('')}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="clear-all-colors">${ICONS.trash}${esc(t('clearAllColors'))}</button></div>` : `<p class="muted">${esc(t('noColored'))}</p>`}
        </section>
        <section class="box wide" aria-labelledby="set-colors3d">
          <h3 tabindex="-1" id="set-colors3d">${esc(t('colored3dTitle'))} <small>${coloredModelList.length}/${FILLS_3D_LIMIT}</small></h3>
          <p class="hint">${esc(t('colored3dHelp', { n: FILLS_3D_LIMIT }))}</p>
          ${coloredModelList.length ? `<ul class="data-tiles" id="colored3d-tiles">${coloredModelList.map(coloredModel => {
          const modelEntry = modelEntryById(coloredModel.id);
          if (!modelEntry) return '';
          const name = lang === 'vi' ? modelEntry.vi : modelEntry.en;
          return `<li class="data-tile" data-colored3d="${esc(coloredModel.id)}">
            <a class="data-thumb" href="#/3d/${esc(coloredModel.id)}" aria-label="${esc(`${t('open')}: ${name}`)}"><img src="${esc(modelThumbUrl(coloredModel.id))}" alt="" loading="lazy"></a>
            <span class="data-name">${esc(name)} <small class="muted">${Object.keys(coloredModel.f).length}</small></span>
            <div class="row"><a class="btn btn-ghost btn-small" href="#/3d/${esc(coloredModel.id)}">${esc(t('open'))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="clear-colors3d" data-id="${esc(coloredModel.id)}" title="${esc(t('clear'))}" aria-label="${esc(t('clearColorsOf', { name }))}">${ICONS.trash}</button></div>
          </li>`;
        }).join('')}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="clear-all-colors3d">${ICONS.trash}${esc(t('clearAll3d'))}</button></div>` : `<p class="muted">${esc(t('noColored3d'))}</p>`}
        </section>
        <section class="box wide" aria-labelledby="set-mine">
          <h3 tabindex="-1" id="set-mine">${esc(t('myPages'))} <small>${myPages.length}/${MY_PAGES_LIMIT}</small></h3>
          <p class="hint">${esc(t('myPagesHelp', { n: MY_PAGES_LIMIT }))}</p>
          ${myPages.length ? `<ul class="data-tiles">${myPages.map(myPage => {
          const page = pageById.get(`${MY_CATEGORY}/${myPage.s}`);
          if (!page) return '';
          return tile(page, `<a class="btn btn-ghost btn-small" href="#/p/${esc(pageId(page))}">${esc(t('open'))}</a><button type="button" class="btn btn-ghost btn-small icon-only" data-act="delete-mine" data-slug="${esc(myPage.s)}" title="${esc(t('deletePage'))}" aria-label="${esc(t('deleteNamed', { name: nameOf(page) }))}">${ICONS.trash}</button>`);
        }).join('')}</ul>
          <div class="row"><button type="button" class="btn btn-ghost" data-act="delete-all-mine">${ICONS.trash}${esc(t('deleteAllMine'))}</button></div>` : `<p class="muted">${esc(t('noMyPages'))}</p>`}
        </section>
        <section class="box" aria-labelledby="set-storage">
          <h3 tabindex="-1" id="set-storage">${esc(t('storageTitle'))}</h3>
          <table class="data-table"><tbody>${uses.map(([label, bytes]) => `<tr><th scope="row">${esc(label)}</th><td>${esc(formatBytes(bytes))}</td></tr>`).join('')}
            <tr class="total"><th scope="row">${esc(t('storageTotal'))}</th><td>${esc(formatBytes(total))}</td></tr></tbody></table>
          <p class="hint">${esc(t('sessionHelp'))}</p>
        </section>
        <section class="box" aria-labelledby="set-version">
          <h3 tabindex="-1" id="set-version">${esc(t('updatesTitle'))}</h3>
          <dl class="data-list">
            <div><dt>${esc(t('versionRunning'))}</dt><dd id="version-running">${esc(runningVersion() || '-')}</dd></div>
            ${hosted ? `<div><dt>${esc(t('versionServer'))}</dt><dd id="version-server">${esc(t('loading'))}</dd></div>` : ''}
          </dl>
          <p class="update-status" id="update-status" role="status"></p>
          <div class="row">
            <button type="button" class="btn btn-ghost" data-act="check-update"${hosted ? '' : ' disabled'}>${ICONS.search}${esc(t('checkUpdates'))}</button>
            <button type="button" class="btn btn-ghost" data-act="refresh-site"${hosted ? '' : ' disabled'}>${ICONS.rotateRight}${esc(t('refreshSite'))}</button>
          </div>
          <p class="hint">${esc(t(hosted ? 'refreshSiteHelp' : 'versionFile'))}</p>
        </section>
        <section class="box" aria-labelledby="set-offline">
          <h3 tabindex="-1" id="set-offline">${esc(t('offlineTitle'))}</h3>
          <p id="offline-status">${esc(t('loading'))}</p>
          <div class="row" id="offline-actions" hidden>
            <button type="button" class="btn btn-ghost" data-act="offline-refresh">${ICONS.download}${esc(t('offlineRefresh'))}</button>
            <button type="button" class="btn btn-ghost" data-act="offline-delete">${ICONS.trash}${esc(t('offlineDelete'))}</button>
          </div>
        </section>
        <section class="box" aria-labelledby="set-backup">
          <h3 tabindex="-1" id="set-backup">${esc(t('backupTitle'))}</h3>
          <p class="hint">${esc(t('backupHelp'))}</p>
          <div class="row">
            <button type="button" class="btn btn-ghost" data-act="export">${ICONS.download}${esc(t('exportData'))}</button>
            <label class="btn btn-ghost file-button">${ICONS.upload}${esc(t('importData'))}<input type="file" id="import-file" accept="application/json,.json"></label>
          </div>
        </section>
        <section class="box danger" aria-labelledby="set-danger">
          <h3 tabindex="-1" id="set-danger">${esc(t('dangerTitle'))}</h3>
          <p class="hint">${esc(t('dangerHelp'))}</p>
          <div class="row" id="clear-all-row"><button type="button" class="btn btn-danger" data-act="clear-all">${ICONS.trash}${esc(t('clearAll'))}</button></div>
          <div class="confirm" id="clear-all-confirm" role="alertdialog" aria-labelledby="clear-all-question" hidden>
            <p id="clear-all-question"><strong>${esc(t('clearAllConfirm'))}</strong></p>
            <div class="row">
              <button type="button" class="btn btn-danger" data-act="clear-all-yes">${esc(t('clearAllYes'))}</button>
              <button type="button" class="btn btn-ghost" data-act="clear-all-no">${esc(t('cancel'))}</button>
            </div>
          </div>
        </section>
      </div>`;

  // Re-renders and keeps the keyboard focus on a control of the same kind when it still exists.
  const refresh = (message: string, focusSelector: string): void => {
    if (message) toast(message);
    renderSettings();
    const target = app.querySelector(focusSelector) ?? app.querySelector('h2');
    if (target instanceof HTMLElement) target.focus();
  };
  const actions: Record<string, (button: HTMLButtonElement) => unknown> = {
    'reset-prefs': () => {
      resetPreferences();
      saveSettings();
      store.set('kidTip', null);
      refresh(t('prefsReset'), '[data-act="reset-prefs"]');
    },
    'clear-personal': button => {
      setText(button.dataset.field ?? '', '');
      saveSettings();
      refresh(t('clearedItem'), '[data-act="clear-personal"]');
    },
    'clear-print-list': () => {
      setPrintList([]);
      savePrintList();
      refresh(t('clearedItem'), '#set-print');
    },
    'clear-colors': button => {
      writeFills(button.dataset.id ?? '', []);
      refresh(t('clearedItem'), '[data-act="clear-colors"]');
    },
    'clear-all-colors': () => {
      coloredDrawings().forEach(record => writeFills(record.id, []));
      refresh(t('clearedItem'), '#set-colors');
    },
    'clear-colors3d': button => {
      writeFills3d(button.dataset.id ?? '', {});
      refresh(t('clearedItem'), '[data-act="clear-colors3d"]');
    },
    'clear-all-colors3d': () => {
      coloredModels().forEach(coloredModel => writeFills3d(coloredModel.id, {}));
      refresh(t('clearedItem'), '#set-colors3d');
    },
    'delete-mine': button => {
      deleteMyPages([button.dataset.slug ?? '']);
      refresh(t('deleted'), '[data-act="delete-mine"]');
    },
    'delete-all-mine': () => {
      deleteMyPages(null);
      refresh(t('deleted'), '#set-mine');
    },
    'offline-refresh': async button => {
      const status = byId('offline-status', HTMLElement);
      button.disabled = true;
      try {
        await refreshOffline((done, count) => { status.textContent = t('offlineRefreshing', { i: done, n: count }); });
        toast(t('offlineRefreshed'));
      } catch {
        toast(t('offlineRefreshError'));
      }
      if (onSettingsPage()) showOfflineStatus();
    },
    'check-update': async button => {
      const statusElement = byId('update-status', HTMLElement);
      button.disabled = true;
      statusElement.textContent = t('versionChecking');
      try {
        const updateCheck = await checkForUpdate();
        const serverElement = findById('version-server', HTMLElement);
        if (serverElement) serverElement.textContent = updateCheck.server;
        statusElement.textContent = updateCheck.newer ? t('updateFound', { v: updateCheck.server }) : t('upToDate');
      } catch {
        statusElement.textContent = t('checkError');
      }
      button.disabled = false;
    },
    'refresh-site': async button => {
      button.disabled = true;
      byId('update-status', HTMLElement).textContent = t('refreshing');
      await resetSite();
      location.reload();
    },
    'offline-delete': async () => {
      await removeOfflineCopy().catch(() => {});
      toast(t('offlineDeleted'));
      if (onSettingsPage()) showOfflineStatus();
    },
    export: () => {
      const date = new Date().toISOString().slice(0, 10);
      download(new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' }), `be-to-mau-${date}.json`);
    },
    'clear-all': () => {
      byId('clear-all-row', HTMLElement).hidden = true;
      byId('clear-all-confirm', HTMLElement).hidden = false;
      query(app, '[data-act="clear-all-no"]', HTMLElement).focus();
    },
    'clear-all-no': () => {
      byId('clear-all-confirm', HTMLElement).hidden = true;
      byId('clear-all-row', HTMLElement).hidden = false;
      query(app, '[data-act="clear-all"]', HTMLElement).focus();
    },
    'clear-all-yes': async () => {
      await clearAllData();
      refresh(t('allCleared'), '[data-act="clear-all"]');
    },
  };
  queryAll(app, '[data-act]', HTMLButtonElement).forEach(button => button.addEventListener('click', () => actions[button.dataset.act ?? '']?.(button)));
  const importInput = byId('import-file', HTMLInputElement);
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    let data: unknown = null;
    try {
      data = JSON.parse(await file.text());
    } catch { /* not JSON: reported below */ }
    if (!isRecord(data) || data.app !== 'betomau') {
      toast(t('importError'));
      return;
    }
    refresh(importBackup(data) ? t('imported') : t('storageFull'), '#import-file');
  });

  // Fills in the offline copy status once known.
  async function showOfflineStatus(): Promise<void> {
    const status = await offlineStatus().catch((): OfflineStatus => ({ kind: 'unsupported', files: 0, bytes: 0 }));
    if (!onSettingsPage()) return;
    const element = byId('offline-status', HTMLElement);
    const messages: Record<OfflineStatus['kind'], string> = { file: t('offlineFile'), unsupported: t('offlineUnsupported'), none: t('offlineNone'), on: t('offlineOn', { n: status.files }) };
    element.textContent = `${messages[status.kind]}${status.bytes ? ` ${t('offlineSize', { size: formatBytes(status.bytes) })}` : ''}`;
    const buttons = byId('offline-actions', HTMLElement);
    buttons.hidden = status.kind === 'file' || status.kind === 'unsupported';
    query(buttons, '[data-act="offline-refresh"]', HTMLButtonElement).disabled = false;
    query(buttons, '[data-act="offline-delete"]', HTMLElement).hidden = status.kind !== 'on';
  }
  // Fills in the version on the server once known; a newer one is downloaded and announced at once.
  async function showServerVersion(): Promise<void> {
    if (!hosted) return;
    const text = await checkForUpdate().then(updateCheck => updateCheck.server, () => t('versionUnknown'));
    const serverElement = findById('version-server', HTMLElement);
    if (serverElement) serverElement.textContent = text;
  }
  showOfflineStatus();
  showServerVersion();
  paintColoredTiles(records);
}

// Replaces each colored-page thumbnail with the drawing and its colors, one after another, while the
// settings page stays open. Thumbnails whose drawing cannot be loaded keep the plain picture.
async function paintColoredTiles(records: ColoredDrawing[]): Promise<void> {
  for (const record of records) {
    if (!onSettingsPage()) return;
    const thumb = app.querySelector(`[data-colored="${CSS.escape(record.id)}"] .data-thumb`);
    if (!thumb) continue;
    try {
      const page = pageById.get(record.id);
      if (!page) continue;
      const drawing = await loadDrawing(page);

      const map = await regionMapFor(drawing);
      if (!thumb.isConnected) continue;
      thumb.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" aria-hidden="true">${drawing}<g>${fillLayerMarkup(map, record.f)}</g></svg>`;
    } catch { /* keep the plain thumbnail */ }
  }
}
