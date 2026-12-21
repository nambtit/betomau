// ---------- settings ----------
// Sheet preferences and personal texts, held as one settings object and saved as two keys.
import { isRecord } from './guards.ts';
import { store } from './storage.ts';
import type { Frame, LabelLang, LabelStyle, Paper, Personal, Preferences, Settings, SheetLayout } from './types.ts';

const DEFAULT_PREFERENCES: Preferences = {
  paper: 'a4',
  header: true,
  nameLine: true,
  label: true,
  labelStyle: 'outline',
  labelLang: 'auto',
  upper: false,
  footer: true,
  stars: true,
  frame: 'rounded',
  cover: true,
  perSheet: 1,
  // With perSheet 2: the two pictures are landscape A5 halves with a cut line between them.
  halves: false,
};
const DEFAULT_PERSONAL: Personal = { title: '', childName: '', footerText: '', coverTitle: '' };

/** A check per field of `T` that a stored value can be used as that field. */
type FieldChecks<T> = { [K in keyof T]: (value: unknown) => value is T[K] };

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isNumber = (value: unknown): value is number => typeof value === 'number';
const isText = (value: unknown): value is string => typeof value === 'string';
const oneOf = <T extends string>(values: readonly T[]) => (value: unknown): value is T => values.some(known => known === value);

const PAPERS: readonly Paper[] = ['a4', 'letter'];
const LABEL_STYLES: readonly LabelStyle[] = ['outline', 'dotted', 'solid'];
const LABEL_LANGS: readonly LabelLang[] = ['auto', 'vi', 'en', 'both'];
const FRAMES: readonly Frame[] = ['none', 'rounded', 'double', 'dashed', 'stars'];
const isPaper = oneOf(PAPERS);
const isLabelStyle = oneOf(LABEL_STYLES);
const isLabelLang = oneOf(LABEL_LANGS);
const isFrame = oneOf(FRAMES);

// Field order is the order of the saved JSON.
const PREFERENCE_CHECKS: FieldChecks<Preferences> = {
  paper: isPaper,
  header: isBoolean,
  nameLine: isBoolean,
  label: isBoolean,
  labelStyle: isLabelStyle,
  labelLang: isLabelLang,
  upper: isBoolean,
  footer: isBoolean,
  stars: isBoolean,
  frame: isFrame,
  cover: isBoolean,
  perSheet: isNumber,
  halves: isBoolean,
};
const PERSONAL_CHECKS: FieldChecks<Personal> = { title: isText, childName: isText, footerText: isText, coverTitle: isText };

// The fields of `source` that pass their check (the default's type, and a known value for choices), so
// stored values from any version can never break a layout.
function pickFields<T>(source: unknown, checks: FieldChecks<T>): Partial<T> {
  const picked: Partial<T> = {};
  if (!isRecord(source)) return picked;
  for (const key in checks) {
    const value = source[key];
    if (checks[key](value)) picked[key] = value;
  }
  return picked;
}

/** The preference fields of a stored object that can be used. */
export const pickPreferences = (source: unknown): Partial<Preferences> => pickFields(source, PREFERENCE_CHECKS);
/** The personal fields of a stored object that can be used. */
export const pickPersonal = (source: unknown): Partial<Personal> => pickFields(source, PERSONAL_CHECKS);

const defaultSettings = (): Settings => ({ ...DEFAULT_PREFERENCES, ...DEFAULT_PERSONAL });

/** The current preferences and personal texts. */
export let settings: Settings = defaultSettings();

// Preferences and personal text in one object; saved as two keys (bcb:settings, bcb:personal).
export function loadSettings(): void {
  settings = {
    ...DEFAULT_PREFERENCES,
    ...pickPreferences(store.get('settings', null)),
    ...DEFAULT_PERSONAL,
    ...pickPersonal(store.get('personal', null)),
  };
}

export function saveSettings(): void {
  store.set('settings', pickPreferences(settings));
  const personal = pickPersonal(settings);
  store.set('personal', Object.values(personal).some(value => value?.trim()) ? personal : null);
}

/** Replaces all settings with the defaults (not saved). */
export function resetSettings(): void {
  settings = defaultSettings();
}

/** Sets the preferences back to the defaults, keeping the personal texts (not saved). */
export function resetPreferences(): void {
  Object.assign(settings, DEFAULT_PREFERENCES);
}

/** Preferences that are on/off switches. */
type ToggleKey = 'header' | 'nameLine' | 'label' | 'upper' | 'footer' | 'stars' | 'cover' | 'halves';
const TOGGLE_KEYS: readonly ToggleKey[] = ['header', 'nameLine', 'label', 'upper', 'footer', 'stars', 'cover', 'halves'];
/** Preferences chosen from a fixed set of values. */
export type ChoiceKey = 'paper' | 'labelStyle' | 'labelLang' | 'frame';
/** Personal texts typed in. */
export type TextKey = keyof Personal;
const TEXT_KEYS: readonly TextKey[] = ['title', 'childName', 'footerText', 'coverTitle'];

/** Sets an on/off preference by name; an unknown name changes nothing. */
export function setToggle(key: string, on: boolean): void {
  const toggleKey = TOGGLE_KEYS.find(known => known === key);
  if (toggleKey) settings[toggleKey] = on;
}

/** Sets a personal text by name; an unknown name changes nothing. */
export function setText(key: string, text: string): void {
  const textKey = TEXT_KEYS.find(known => known === key);
  if (textKey) settings[textKey] = text;
}

/** Sets a choice preference by name; an unknown name or value changes nothing. */
export function setChoice(key: string, value: string): void {
  if (key === 'paper' && isPaper(value)) settings.paper = value;
  else if (key === 'labelStyle' && isLabelStyle(value)) settings.labelStyle = value;
  else if (key === 'labelLang' && isLabelLang(value)) settings.labelLang = value;
  else if (key === 'frame' && isFrame(value)) settings.frame = value;
}

// The sheet layout chosen for lists: '1', '2', 'a5' (two A5 halves) or '4' pictures per sheet.
export function sheetLayout(): SheetLayout {
  const perSheet = Number(settings.perSheet);
  if (perSheet === 2) return settings.halves ? 'a5' : '2';
  return perSheet === 4 ? '4' : '1';
}
