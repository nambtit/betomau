// ---------- storage ----------
//
// Storage policy. Every key starts with "bcb:"; nothing ever leaves the device.
// - Preferences, kept across visits (localStorage): bcb:lang (site language), bcb:settings (paper size,
//   picture-name style/language/uppercase, border, header/name line/footer/stars toggles, pictures per
//   sheet and A5 halves, cover page), bcb:kidTip (the kid-mode tip for grown-ups was read).
// - Personal data, kept until cleared and listed on the "Settings & data" page (localStorage):
//   bcb:personal (child's name, custom title, praise text and cover title), bcb:printList (page ids in
//   print order),
//   bcb:printBooklets (ids of the themed books added to the print list), bcb:myPages (pages made from
//   photos, at most MY_PAGES_LIMIT), bcb:fills:<topic>/<slug> (colors of one drawing),
//   bcb:fills3d:<model> (colors of one 3D model).
// - Colors per drawing are { t: last change in ms, f: [{ x, y, c }] }; at most FILLS_LIMIT drawings keep
//   their colors, and the least recently changed ones are dropped first. Colors per 3D model are
//   { t: last change in ms, f: { <part>: '#rrggbb' } }, capped the same way at FILLS_3D_LIMIT models.
// - This visit only (sessionStorage, gone when the tab closes): search text, age filter, coloring on/off,
//   the open tab of the page editor's panel and of the 3D editor's panel, the active color, the last
//   random page.
// - At start, keys from earlier versions (bcb:colors:*), keys holding null, colors of pages or 3D models
//   that no longer exist and any other unknown bcb:* key are removed, and personal fields found in bcb:settings move to
//   bcb:personal.
// - The service worker keeps one "be-to-mau-<version>" cache with the site's files.
import type { FillRecord, Lang, MyPage, PanelTab, PartColorRecord, Personal, Preferences } from './types.ts';

const KEY_PREFIX = 'bcb:';

/** The value written under each localStorage key (without the prefix). */
interface LocalValues {
  lang: Lang;
  settings: Partial<Preferences>;
  personal: Partial<Personal>;
  printList: string[];
  printBooklets: string[];
  myPages: MyPage[];
  kidTip: boolean;
  [key: `fills:${string}`]: FillRecord;
  [key: `fills3d:${string}`]: PartColorRecord;
}

/** The value written under each sessionStorage key (without the prefix). */
interface SessionValues {
  q: string;
  level: number;
  coloring: boolean;
  panelTab: PanelTab;
  panelTab3d: PanelTab;
  color: string;
  random: string;
}

/** A JSON store over one storage area whose writes are checked against `Values`. Reads return unknown:
 * what is stored may come from any version of the site. */
interface Store<Values> {
  /** The parsed value of `key`; `fallback` when the key is absent or unreadable. */
  get(key: keyof Values & string, fallback: unknown): unknown;
  /** The parsed value of any stored key; null when the key is absent or unreadable. */
  read(key: string): unknown;
  /** Stores a value, or removes the key for null. Returns false when nothing was stored. */
  set<K extends keyof Values & string>(key: K, value: Values[K] | null): boolean;
  /** Removes any stored key. Returns false when storage cannot be reached. */
  remove(key: string): boolean;
  /** Every stored key, without the prefix. */
  keys(): string[];
  /** Approximate bytes a key takes (strings are stored as UTF-16), 0 when absent. */
  bytes(key: string): number;
}

// A JSON key-value store over localStorage or sessionStorage whose methods never throw: reads fall back,
// writes report failure (storage full, blocked or missing).
function createStore<Values>(areaName: 'localStorage' | 'sessionStorage'): Store<Values> {
  const area = (): Storage => window[areaName];
  const read = (key: string, fallback: unknown): unknown => {
    try {
      const value = area().getItem(KEY_PREFIX + key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  };
  const remove = (key: string): boolean => {
    try {
      area().removeItem(KEY_PREFIX + key);
      return true;
    } catch {
      return false;
    }
  };
  return {
    get: read,
    read: key => read(key, null),
    set(key, value) {
      if (value === null) return remove(key);
      try {
        area().setItem(KEY_PREFIX + key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove,
    keys() {
      const keys: string[] = [];
      try {
        for (let i = 0; i < area().length; i++) {
          const key = area().key(i);
          if (key?.startsWith(KEY_PREFIX)) keys.push(key.slice(KEY_PREFIX.length));
        }
      } catch { /* no storage: no keys */ }
      return keys;
    },
    bytes(key) {
      try {
        const value = area().getItem(KEY_PREFIX + key);
        return value === null ? 0 : (KEY_PREFIX.length + key.length + value.length) * 2;
      } catch {
        return 0;
      }
    },
  };
}

export const store = createStore<LocalValues>('localStorage');
export const session = createStore<SessionValues>('sessionStorage');
