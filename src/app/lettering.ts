// Sheet text as vector paths: solid ink, bubble letters to color and dotted letters to trace.
import type { Font, FontPath, PathCommand } from './fonts.ts';
import type { LabelStyle } from './types.ts';

/** A rectangle in sheet units. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Color of all lines and text on sheets. */
export const INK = '#222';

// Extra space after each letter of bubble letters, in em, so their outlines never touch.
const BUBBLE_SPACING = 0.05;

// The font's cap height as a share of its em.
export const capRatio = (font: Font): number => (font.tables.os2?.sCapHeight || font.unitsPerEm * 0.7) / font.unitsPerEm;

/** Text placed by textPath(): its path data, its path and the font size used. */
interface PlacedText {
  d: string;
  path: FontPath;
  size: number;
}

// Returns path data for text centered in box. The size shrinks to fit the box width; the baseline is
// placed from the font's cap height so words with and without accents share one baseline.
// `letterSpacing` (em) is added after every letter.
export function textPath(font: Font, text: string, box: Box, capHeight: number, letterSpacing = 0): PlacedText | null {
  if (!text.trim()) return null;
  const options = { letterSpacing };
  const ratio = capRatio(font);
  let size = capHeight / ratio;
  const width = font.getAdvanceWidth(text, size, options);
  if (width > box.w) size *= box.w / width;
  const path = font.getPath(text, 0, 0, size, options);
  const bb = path.getBoundingBox();
  const x = box.x + (box.w - (bb.x2 - bb.x1)) / 2 - bb.x1;
  const y = box.y + (box.h + size * ratio) / 2;
  const placed = font.getPath(text, x, y, size, options);
  return { d: placed.toPathData(1), path: placed, size };
}

type Point = [number, number];

/** One closed outline of a glyph: its commands, the points they pass through, the holes it owns, its
 * area and the larger contours around it. */
interface Contour {
  commands: PathCommand[];
  points: Point[];
  holes: Contour[];
  area: number;
  parents: Contour[];
}

// True when (x, y) lies inside the polygon through `points` (even-odd rule).
function contains(points: Point[], [x, y]: Point): boolean {
  let inside = false;
  let previous = points[points.length - 1];
  for (const point of points) {
    if (!previous) break;
    const [xi, yi] = point;
    const [xj, yj] = previous;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    previous = point;
  }
  return inside;
}

// Splits text outlines into the pieces a child sees as separate shapes: every outer contour together
// with the holes inside it (the counter of "o"), so each letter body and each accent is a piece of its
// own. Containment is tested on contour points (end and control points), which is exact enough for
// glyph outlines. Returns path data per piece, in reading order.
function textPieces(path: FontPath): string[] {
  const contours: Contour[] = [];
  for (const command of path.commands) {
    if (command.type === 'M') contours.push({ commands: [], points: [], holes: [], area: 0, parents: [] });
    const contour = contours[contours.length - 1];
    if (!contour) continue;
    contour.commands.push(command);
    if ('x' in command) contour.points.push([command.x, command.y]);
    if ('x1' in command) contour.points.push([command.x1, command.y1]);
    if ('x2' in command) contour.points.push([command.x2, command.y2]);
  }
  for (const contour of contours) {
    let area = 0;
    contour.points.forEach(([x, y], i) => {
      const next = contour.points[(i + 1) % contour.points.length];
      if (!next) return;
      const [nx, ny] = next;
      area += x * ny - nx * y;
    });
    contour.area = Math.abs(area / 2);
  }
  for (const contour of contours) {
    const [first] = contour.points;
    contour.parents = contours.filter(other => other !== contour && other.area > contour.area && first !== undefined && contains(other.points, first));
  }
  const outers = contours.filter(contour => contour.parents.length % 2 === 0);
  for (const contour of contours) {
    if (contour.parents.length % 2 === 0) continue;
    const owner = contour.parents.filter(parent => parent.parents.length % 2 === 0).sort((p, q) => p.area - q.area)[0];
    if (owner) owner.holes.push(contour);
  }
  return outers.map(outer => {
    const piece = new window.opentype.Path();
    piece.commands = [outer, ...outer.holes].flatMap(contour => contour.commands);
    return piece.toPathData(1);
  });
}

// Text in one of the label styles: "solid" ink, "dotted" single-stroke letters to trace (traceMarkup;
// solid when the stroke font is not loaded or cannot draw a character), or "outline" bubble letters to
// color (a white glyph inside a dark ring that lies outside the glyph, about 0.03 em wide, so accents
// stay apart from their letters and small counters stay open). Bubble letters are colorable as `group`,
// one piece (letter body or accent) at a time.
export function textMarkup(font: Font, text: string, box: Box, capHeight: number, labelStyle: LabelStyle, group: string): string {
  let style = labelStyle;
  if (style === 'dotted') {
    const trace = traceMarkup(text, box, capHeight, group);
    if (trace !== null) return trace;
    style = 'solid';
  }
  const outline = style !== 'solid';
  const result = textPath(font, text, box, capHeight, outline ? BUBBLE_SPACING : 0);
  if (!result) return '';
  const { d, path, size } = result;
  if (style === 'solid') return `<path d="${d}" fill="${INK}"/>`;
  const ring = Math.max(4.5, size * 0.032);
  const outer = Math.max(2 * ring + 1, size * 0.068);
  // Every visible piece (letter body, accent) is its own white shape, so a tap colors just that piece;
  // all dark rings come first so no ring covers a neighbouring piece.
  const pieces = textPieces(path);
  return `<g data-colorable="${group}" stroke-linejoin="round">`
    + pieces.map(piece => `<path d="${piece}" fill="${INK}" stroke="${INK}" stroke-width="${outer.toFixed(1)}"/>`).join('')
    + pieces.map(piece => `<path d="${piece}" fill="#fff" stroke="#fff" stroke-width="${(outer - 2 * ring).toFixed(1)}"/>`).join('')
    + '</g>';
}

// Tracing dots are medium grey, so a child's own pencil line shows on top of them; start dots are darker.
const TRACE_GREY = '#8c8c8c';
const TRACE_START = '#4a4a4a';

// Single-stroke letters (assets/stroke-font.js) drawn as dots to trace in `box`: dots sit evenly along
// every stroke piece, with one on each corner and end, and a larger dark dot marks where each stroke
// starts. The size follows the font's full metrics, so lines of one cap height match whatever their
// letters. Returns '' for blank text, null when the stroke font is not loaded or lacks a character.
function traceMarkup(text: string, box: Box, capHeight: number, group: string): string | null {
  if (!text.trim()) return '';
  const strokeFont = window.BCB_STROKE_FONT;
  if (!strokeFont || !strokeFont.covers(text, 'print')) return null;
  const dot = Math.max(6, capHeight * 0.06);
  const layout = strokeFont.layout(text, { x: box.x, y: box.y, width: box.w, height: box.h, metrics: 'full', strokeWidth: dot * 2, scale: capHeight / 100 });
  const gap = dot * 1.9;
  const dashes = layout.strokes.flatMap(stroke => (stroke.dot ? [] : stroke.pieces)).filter(piece => piece.length > 0).map(piece => {
    const period = (piece.length / Math.max(1, Math.round(piece.length / gap))) * 0.9999;
    return `<path d="${piece.d}" stroke-dasharray="0.1 ${(period - 0.1).toFixed(2)}"/>`;
  }).join('');
  const dots = layout.strokes.filter(stroke => stroke.dot).map(stroke => `<path d="${stroke.d}"/>`).join('');
  const starts = layout.starts.map(start => `<circle cx="${start.x}" cy="${start.y}" r="${(dot * 0.8).toFixed(1)}"/>`).join('');
  return `<g data-trace="${group}"><g fill="none" stroke="${TRACE_GREY}" stroke-width="${dot.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round">${dashes}${dots}</g><g fill="${TRACE_START}">${starts}</g></g>`;
}
