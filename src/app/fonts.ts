// The lettering fonts: Baloo 2 parsed with opentype.js for all sheet text, and the single-stroke font
// for dotted tracing letters.
import { loadScript } from './dom.ts';
import { settings } from './settings.ts';

/** One drawing command of an opentype.js path, in its own coordinates. */
export type PathCommand =
  | { type: 'M' | 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'Z' };

/** The part of an opentype.js Path used here. */
export interface FontPath {
  commands: PathCommand[];
  getBoundingBox(): { x1: number; y1: number; x2: number; y2: number };
  /** SVG path data with numbers rounded to `decimalPlaces`. */
  toPathData(decimalPlaces: number): string;
}

interface RenderOptions {
  /** Extra space after each letter, in em. */
  letterSpacing?: number;
}

/** The part of an opentype.js Font used here. */
export interface Font {
  unitsPerEm: number;
  tables: { os2?: { sCapHeight?: number } };
  getAdvanceWidth(text: string, fontSize: number, options?: RenderOptions): number;
  getPath(text: string, x: number, y: number, fontSize: number, options?: RenderOptions): FontPath;
}

declare global {
  interface Window {
    /** opentype.js (assets/vendor/opentype.min.js). */
    opentype: {
      parse(buffer: ArrayBuffer): Font;
      Path: new () => FontPath;
    };
  }
}

// Resolves to Baloo 2 ExtraBold, loading and parsing it on first use; a failed load is tried again on
// the next call.
let fontPromise: Promise<Font> | null = null;
export function loadFont(): Promise<Font> {
  const promise = fontPromise ?? loadScript('assets/font-data.js').then(() => {
    if (window.BCB_FONT === undefined) throw new Error('font-data.js is not loaded');
    const binary = atob(window.BCB_FONT);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return window.opentype.parse(bytes.buffer);
  });
  fontPromise = promise;
  promise.catch(() => { fontPromise = null; });
  return promise;
}

// Loads the label font, plus the single-stroke font when labels are dotted to trace (a failure to load
// it leaves dotted labels solid). Resolves to the label font.
let strokeFontPromise: Promise<void> | null = null;
export function loadLettering(): Promise<Font> {
  if (settings.labelStyle === 'dotted' && !window.BCB_STROKE_FONT) {
    strokeFontPromise ??= loadScript('assets/stroke-font.js').catch(() => { strokeFontPromise = null; });
  }
  return Promise.all([loadFont(), settings.labelStyle === 'dotted' ? strokeFontPromise : null]).then(([font]) => font);
}
