// Coloring on screen: the palette, undo/redo steps, area fills of drawings and fills of colorable shapes.
import { esc, loadScript, queryAll } from './dom.ts';
import { readFills, writeFills } from './fills.ts';
import { pageId } from './catalog.ts';
import { ICONS } from './icons.ts';
import { lang, t } from './i18n.ts';
import { session } from './storage.ts';
import { clientToUser } from './svg-geometry.ts';
import type { Fill, Page } from './types.ts';

// Names of the coloring palette colors, Vietnamese then English.
const COLOR_NAMES: Record<string, [string, string]> = {
  '#ff4d4d': ['Đỏ', 'Red'],
  '#a3202a': ['Đỏ đô', 'Dark red'],
  '#ff7f6e': ['Đỏ san hô', 'Coral'],
  '#ffc078': ['Cam nhạt', 'Apricot'],
  '#ff9f1c': ['Cam', 'Orange'],
  '#fff27a': ['Vàng chanh', 'Lemon yellow'],
  '#ffd93d': ['Vàng', 'Yellow'],
  '#e8b100': ['Vàng nghệ', 'Gold'],
  '#c6e94a': ['Xanh nõn chuối', 'Lime'],
  '#8bd346': ['Xanh lá non', 'Light green'],
  '#a8e6cf': ['Xanh bạc hà', 'Mint'],
  '#2fbf71': ['Xanh lá', 'Green'],
  '#8a9a2b': ['Xanh ô liu', 'Olive'],
  '#1d7f48': ['Xanh lá đậm', 'Dark green'],
  '#2ec4b6': ['Xanh ngọc', 'Teal'],
  '#b3e0ff': ['Xanh nhạt', 'Light blue'],
  '#5ecbff': ['Xanh da trời', 'Sky blue'],
  '#3a86ff': ['Xanh dương', 'Blue'],
  '#22408f': ['Xanh tím than', 'Navy'],
  '#c3a6ff': ['Tím nhạt', 'Lavender'],
  '#8e5cf7': ['Tím', 'Purple'],
  '#5b2a86': ['Tím đậm', 'Dark purple'],
  '#ffc4dd': ['Hồng nhạt', 'Light pink'],
  '#ff7eb6': ['Hồng', 'Pink'],
  '#e64fb0': ['Hồng sen', 'Hot pink'],
  '#ffd3b0': ['Màu da', 'Peach'],
  '#e0a96d': ['Nâu nhạt', 'Tan'],
  '#a0522d': ['Nâu', 'Brown'],
  '#5c3a21': ['Nâu đậm', 'Dark brown'],
  '#d3d3d3': ['Xám nhạt', 'Light gray'],
  '#9e9e9e': ['Xám', 'Gray'],
  '#1f1f1f': ['Đen', 'Black'],
};

/** The name of a palette color in the site language; the eraser (and any other value) is named "Eraser". */
export const colorName = (color: string): string => COLOR_NAMES[color]?.[lang === 'vi' ? 0 : 1] ?? t('eraser');

/** The eraser's swatch value: erasing gives a shape back its uncolored look. */
export const ERASER = '#ffffff';
// The editor offers all 32 named colors and the eraser, ordered by color family.
export const PALETTE = [...Object.keys(COLOR_NAMES), ERASER];
// Kid mode offers the 23 colors toddlers reach for most and the eraser, so every swatch fits in four
// rows of big swatches on a phone and still leaves most of the screen to the drawing.
export const KID_PALETTE = ['#ff4d4d', '#ff7f6e', '#ff9f1c', '#ffd93d', '#c6e94a', '#8bd346', '#2fbf71', '#1d7f48',
  '#2ec4b6', '#b3e0ff', '#5ecbff', '#3a86ff', '#22408f', '#c3a6ff', '#8e5cf7', '#ffc4dd', '#ff7eb6', '#e64fb0',
  '#ffd3b0', '#e0a96d', '#a0522d', '#9e9e9e', '#1f1f1f', ERASER];
const FIRST_COLOR = PALETTE[0] ?? ERASER;

const isPaletteColor = (value: unknown): value is string => typeof value === 'string' && PALETTE.includes(value);

// The active color and whether tapping the sheet colors it last for this visit only (sessionStorage).
const storedColor = session.get('color', '');
export let activeColor = isPaletteColor(storedColor) ? storedColor : FIRST_COLOR;
export let coloring = session.get('coloring', false) === true;
export const setActiveColor = (color: string): void => {
  activeColor = color;
  session.set('color', color);
};
export const setColoring = (on: boolean): void => {
  coloring = on;
  session.set('coloring', on || null);
};
/** Coloring off and the first color active, without touching storage. */
export const resetColoringState = (): void => {
  coloring = false;
  activeColor = FIRST_COLOR;
};

/** One undoable coloring change. */
interface Step {
  undo(): void;
  redo(): void;
}

/** Coloring steps on one view: those that can be undone, newest last, and those that can be redone. */
interface StepHistory {
  undo: Step[];
  redo: Step[];
}

// Coloring steps on one view, each { undo(), redo() }; recording a new step clears the redo steps.
export const createStepHistory = (): StepHistory => ({ undo: [], redo: [] });

export function recordStep(stepHistory: StepHistory, step: Step): void {
  stepHistory.undo.push(step);
  stepHistory.redo = [];
}

// Each returns false when there is nothing to undo or redo.
export function undoStep(stepHistory: StepHistory): boolean {
  const step = stepHistory.undo.pop();
  if (!step) return false;
  step.undo();
  stepHistory.redo.push(step);
  return true;
}

export function redoStep(stepHistory: StepHistory): boolean {
  const step = stepHistory.redo.pop();
  if (!step) return false;
  step.redo();
  stepHistory.undo.push(step);
  return true;
}

// Fills a whole shape outside the drawing (bubble letters, reward stars); not saved.
function fillShape(stepHistory: StepHistory, el: SVGElement, color: string): void {
  const before = el.style.fill;
  paint(el, color);
  recordStep(stepHistory, { undo: () => paint(el, before), redo: () => paint(el, color) });
}

// ----- area coloring of drawings -----

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The colorable areas of one drawing. */
type AreaMap = Awaited<ReturnType<NonNullable<Window['BCB_REGIONS']>['mapDrawing']>>;
/** The key of one area of an AreaMap. */
type AreaKey = ReturnType<AreaMap['areaAt']>;

// Area maps of recently used drawings, keyed by drawing markup.
const regionMaps = new Map<string, Promise<AreaMap>>();
export function regionMapFor(drawing: string): Promise<AreaMap> {
  let mapPromise = regionMaps.get(drawing);
  if (!mapPromise) {
    mapPromise = loadScript('assets/regions.js').then(() => {
      if (!window.BCB_REGIONS) throw new Error('regions.js is not loaded');
      return window.BCB_REGIONS.mapDrawing(drawing);
    });
    regionMaps.set(drawing, mapPromise);
    if (regionMaps.size > 6) {
      const oldest = regionMaps.keys().next();
      if (!oldest.done) regionMaps.delete(oldest.value);
    }
  }
  return mapPromise;
}

// The newest fill of every area that has one, in area order, as a Map of area id to fill.
function latestFills(map: AreaMap, fills: Fill[]): Map<AreaKey, Fill> {
  const fillByArea = new Map<AreaKey, Fill>();
  for (const fill of fills) {
    const id = map.areaAt(fill.x, fill.y);
    if (!id) continue;
    fillByArea.delete(id);
    fillByArea.set(id, fill);
  }
  return fillByArea;
}

// SVG paths painting the colored areas of a drawing.
export const fillLayerMarkup = (map: AreaMap, fills: Fill[]): string => [...latestFills(map, fills)]
  .map(([id, fill]) => (fill.c ? `<path d="${map.path(id)}" fill="${esc(fill.c)}" fill-rule="evenodd"/>` : '')).join('');

/** Colors the areas of one drawing; see createPainter(). */
export interface Painter {
  ready: Promise<void>;
  pointFrom(event: MouseEvent): DOMPoint | null;
  fillAt(point: DOMPoint, color: string): Promise<Fill | null>;
  add(fill: Fill): Promise<void>;
  remove(fill: Fill): Promise<void>;
  clear(): Promise<Fill[]>;
  restore(saved: Fill[]): Promise<void>;
}

// Colors the areas a child sees in one drawing, shown by `drawingSvg` (an <svg viewBox="0 0 800 800">
// holding the drawing). Fills are kept as tap points with a color ({ x, y, c }; c null erases) and
// saved per page; each colored area is drawn as one path on top of the white shapes, tucked half a
// unit under its lines. A later fill of the same area wins. Only changes are saved, so looking at a
// drawing never changes when it was last colored.
export function createPainter(page: Page, drawingSvg: SVGSVGElement, drawing: string): Painter {
  const id = pageId(page);
  let fills = readFills(id);
  const layer = document.createElementNS(SVG_NS, 'g');
  layer.setAttribute('data-fill-layer', '');
  drawingSvg.appendChild(layer);
  const mapPromise = regionMapFor(drawing);

  const update = async (save: boolean): Promise<void> => {
    const map = await mapPromise;
    layer.innerHTML = fillLayerMarkup(map, fills);
    // Saved: only the newest color of each area, so the list never grows beyond the number of areas.
    if (save) writeFills(id, [...latestFills(map, fills).values()].filter(fill => fill.c));
  };
  const ready = update(false).catch(() => { /* coloring is unavailable without the area map */ });

  return {
    ready,
    // The drawing point under a click, or null when the click is outside the drawing.
    pointFrom(event) {
      const point = clientToUser(drawingSvg, event.clientX, event.clientY);
      if (!point) return null;
      return point.x < 0 || point.y < 0 || point.x > 800 || point.y > 800 ? null : point;
    },
    // Fills the area at a drawing point and returns the fill, or null when no area is there.
    async fillAt(point, color) {
      const map = await mapPromise;
      if (!map.areaAt(point.x, point.y)) return null;
      const fill = { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10, c: color || null };
      fills.push(fill);
      await update(true);
      return fill;
    },
    async add(fill) {
      fills.push(fill);
      await update(true);
    },
    async remove(fill) {
      const index = fills.lastIndexOf(fill);
      if (index >= 0) fills.splice(index, 1);
      await update(true);
    },
    // Removes every fill and resolves to the removed fills, for restore().
    async clear() {
      const removed = fills;
      fills = [];
      await update(true);
      return removed;
    },
    async restore(saved) {
      fills = [...saved];
      await update(true);
    },
  };
}

// Handles a coloring click: inside the drawing it fills the area under the pointer, elsewhere it fills
// a colorable shape (bubble letters, stars).
export async function colorAt(event: MouseEvent, painter: Painter, stepHistory: StepHistory): Promise<void> {
  const color = activeColor === ERASER ? '' : activeColor;
  const point = painter.pointFrom(event);
  if (point) {
    const fill = await painter.fillAt(point, color);
    if (fill) recordStep(stepHistory, { undo: () => painter.remove(fill), redo: () => painter.add(fill) });
    return;
  }
  if (isPaintable(event.target)) fillShape(stepHistory, event.target, color);
}

// Color buttons named in the site language; the eraser shows an icon.
export const paletteMarkup = (colors: string[]): string => colors.map(color => {
  const name = esc(colorName(color));
  const active = activeColor === color;
  return color === ERASER
    ? `<button type="button" class="swatch eraser${active ? ' active' : ''}" data-color="${color}" title="${name}" aria-label="${name}" aria-pressed="${active}">${ICONS.eraser}</button>`
    : `<button type="button" class="swatch${active ? ' active' : ''}" data-color="${color}" style="background:${color}" title="${name}" aria-label="${name}" aria-pressed="${active}"></button>`;
}).join('');

// Makes the color buttons under `root` select their color.
export function bindPalette(root: ParentNode): void {
  const buttons = queryAll(root, '[data-color]', HTMLElement);
  buttons.forEach(button => button.addEventListener('click', () => {
    setActiveColor(button.dataset.color ?? '');
    buttons.forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
  }));
}

const WHITE = 'rgb(255, 255, 255)';
export const SHAPES = 'path,circle,ellipse,rect,polygon,polyline';

// Fills a shape; a shape whose stroke is white (bubble letters) gets the color on its stroke too.
export function paint(el: SVGElement, color: string): void {
  if (el.dataset.whiteStroke === undefined) {
    el.dataset.whiteStroke = getComputedStyle(el).stroke === WHITE ? '1' : '0';
  }
  el.style.fill = color || '';
  if (el.dataset.whiteStroke === '1') el.style.stroke = color || '';
}

// True for a colorable shape outside the drawings (bubble letters, stars); drawings are colored by area.
function isPaintable(el: EventTarget | null): el is SVGElement {
  if (!(el instanceof SVGElement) || !el.matches(SHAPES) || !el.closest('[data-colorable]') || el.closest('[data-colorable="drawing"]')) return false;
  if (el.style.fill) return true;
  return getComputedStyle(el).fill === WHITE;
}
