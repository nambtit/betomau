// Loading what is stored into the app's state, and applying the storage policy to it.
import { pageById } from './catalog.ts';
import { modelEntryById } from '../three-d/catalog.ts';
import { FILLS_LIMIT, FILLS_PREFIX, trimFills } from './fills.ts';
import { FILLS_3D_LIMIT, FILLS_3D_PREFIX, trimFills3d } from './fills-3d.ts';
import { detectLang, isLang, setLang } from './i18n.ts';
import { loadMyPages } from './my-pages.ts';
import { loadPrintList } from './print-list.ts';
import { loadSettings, pickPersonal, pickPreferences } from './settings.ts';
import { store } from './storage.ts';

// Applies the storage policy to what is stored now: migrates and removes legacy or unknown keys,
// drops colors of pages and 3D models that no longer exist and caps the colored drawings and models.
// Never throws.
function cleanStorage(): void {
  const storedSettings = store.get('settings', null);
  const legacyPersonal = pickPersonal(storedSettings);
  if (Object.keys(legacyPersonal).length) {
    store.set('personal', { ...pickPersonal(store.get('personal', null)), ...legacyPersonal });
  }
  if (storedSettings !== null) store.set('settings', pickPreferences(storedSettings));
  const known = new Set(['lang', 'settings', 'personal', 'printList', 'printBooklets', 'myPages', 'kidTip']);
  for (const key of store.keys()) {
    const value = store.read(key);
    const isFills = key.startsWith(FILLS_PREFIX);
    const isFills3d = key.startsWith(FILLS_3D_PREFIX);
    if (value === null || (!known.has(key) && !isFills && !isFills3d) || (isFills && !pageById.has(key.slice(FILLS_PREFIX.length)))
      || (isFills3d && !modelEntryById(key.slice(FILLS_3D_PREFIX.length)))) {
      store.remove(key);
    }
  }
  trimFills(FILLS_LIMIT);
  trimFills3d(FILLS_3D_LIMIT);
}

// Reads everything stored into the app's state; used at start and after a backup import or a reset.
export function loadState(): void {
  const storedLang = store.get('lang', null);
  setLang(isLang(storedLang) ? storedLang : detectLang());
  loadMyPages();
  cleanStorage();
  loadSettings();
  loadPrintList();
}
