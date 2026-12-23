// Data types shared by the app's modules.
import type { CatalogPage } from '../types/catalog.ts';

export type Lang = 'vi' | 'en';

/** Age level of a page: 1 (age 2), 2 (age 3) or 3 (age 4). */
export type Level = CatalogPage['l'];

/** A catalog page, or a picture made from a photo, which carries its drawing's inner markup in `svg`;
 * `url` caches the picture's data URL once built. */
export interface Page extends CatalogPage {
  svg?: string;
  url?: string;
}

/** One tap of color on a drawing at drawing point (x, y); a missing or null color erases. */
export interface Fill {
  x: number;
  y: number;
  c?: string | null;
}

/** The colors of one drawing: `t` is the time of the last change in ms, `f` the fills in tap order. */
export interface FillRecord {
  t: number;
  f: Fill[];
}

/** The colors of a 3D model's parts: '#rrggbb' by part key; a part without a color shows its base color. */
export type PartColors = Record<string, string>;

/** The colors of one 3D model: `t` is the time of the last change in ms, `f` the colors by part. */
export interface PartColorRecord {
  t: number;
  f: PartColors;
}

/** A picture made on this device from a photo, as stored: slug, names, level and the inner markup of an
 * 800 x 800 drawing. `en` and `l` are unchecked when read back from storage. */
export interface MyPage {
  s: string;
  vi: string;
  svg: string;
  en?: unknown;
  l?: unknown;
}

export type Paper = 'a4' | 'letter';
export type LabelStyle = 'outline' | 'dotted' | 'solid';
/** The picture-name language: 'auto' follows the site language. */
export type LabelLang = 'auto' | Lang | 'both';
export type Frame = 'none' | 'rounded' | 'double' | 'dashed' | 'stars';

/** Sheet preferences, kept across visits. */
export interface Preferences {
  paper: Paper;
  header: boolean;
  nameLine: boolean;
  label: boolean;
  labelStyle: LabelStyle;
  labelLang: LabelLang;
  upper: boolean;
  footer: boolean;
  stars: boolean;
  frame: Frame;
  cover: boolean;
  perSheet: number;
  /** With perSheet 2: the two pictures are landscape A5 halves with a cut line between them. */
  halves: boolean;
}

/** Personal texts printed on sheets, kept until cleared. */
export interface Personal {
  title: string;
  childName: string;
  footerText: string;
  coverTitle: string;
}

export type Settings = Preferences & Personal;

/** Pictures per sheet: one, two stacked, two landscape A5 halves, or four. */
export type SheetLayout = '1' | '2' | 'a5' | '4';

/** The tabs of the page editor's panel. */
export type PanelTab = 'print' | 'color' | 'custom';
