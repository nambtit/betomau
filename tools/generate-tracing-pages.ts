// Generates the tracing worksheets: pencil-control line drills, numbers 0-10, the Vietnamese and English
// alphabets in print letters, and the Vietnamese school handwriting ("chu viet thuong") letters and joined
// syllables. Letters and digits come from the single-stroke font in src/stroke-font.ts.
// A letter or number worksheet has a header with a big hollow model (start dots, stroke-order numbers and
// direction arrows) beside a picture, then practice rows on light guide lines: the first item of each row
// is solid with start dots and stroke-order numbers, the rest are dashed with start dots. Guide lines are
// light grey (#bbb, marked data-guide); they are not walls for the site's area detection, so only pictures
// and model letters make colorable areas.
// Usage: node tools/generate-tracing-pages.ts   (rewrites pages/tracing-lines, tracing-numbers,
// tracing-letters-vi, tracing-letters-en, tracing-handwriting-vi)
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import { layout } from '../src/stroke-font.ts';
import type { StrokeLayout, StrokeStyle } from '../src/stroke-font.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDir = join(root, 'pages');
const generatedFolders = ['tracing-lines', 'tracing-numbers', 'tracing-letters-vi', 'tracing-letters-en', 'tracing-handwriting-vi'];

/** Drawn page file per slug, outside the generated folders. */
const pictureFiles = new Map<string, string>();
for (const folder of readdirSync(pagesDir)) {
  const dir = join(pagesDir, folder);
  if (generatedFolders.includes(folder) || !statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir)) if (file.endsWith('.svg')) pictureFiles.set(basename(file, '.svg'), join(dir, file));
}

const numberFont = opentype.loadSync(join(root, 'assets/fonts/Baloo2-ExtraBold.ttf'));

type Point = [x: number, y: number];

/** A cubic Bezier segment; line marks a straight segment that prints as L. */
interface Segment {
  p0: Point;
  c1: Point;
  c2: Point;
  p1: Point;
  line?: boolean;
}

/** A rectangle in page units. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A generated page: file slug, names, age level and the markup inside the page's style group. */
interface PageSpec {
  slug: string;
  en: string;
  vi: string;
  level: number;
  body: string;
}

type LaidOutStroke = StrokeLayout['strokes'][number];
type StrokePiece = LaidOutStroke['pieces'][number];
type GuideLines = StrokeLayout['lines'];

const r1 = (n: number) => Math.round(n * 10) / 10;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const rad = (deg: number) => (deg * Math.PI) / 180;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

const GUIDE = '#bbb';
const LEFT = 40, RIGHT = 760;

function page({ en, vi, level, body }: PageSpec): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-en="${esc(en)}" data-vi="${esc(vi)}" data-level="${level}">
  <g fill="#fff" stroke="#222" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">
${body}
  </g>
</svg>
`;
}

const hasPicture = (slugs: string | string[] | undefined) => [slugs].flat().some(s => s && pictureFiles.has(s));

// Embeds an existing drawing scaled into the box, optionally mirrored left to right. With crop, the
// drawing's 40 unit page margin is cut away so the subject fills more of the box. Returns '' when no
// candidate slug exists.
function picture(slugs: string | string[], box: Box, { mirror = false, crop = false } = {}): string {
  const slug = [slugs].flat().find(s => pictureFiles.has(s));
  const file = slug === undefined ? undefined : pictureFiles.get(slug);
  if (!file) return '';
  const text = readFileSync(file, 'utf8');
  const open = text.match(/<svg\b[^>]*>/);
  if (!open || open.index === undefined) throw new Error(`${file}: no <svg> root element`);
  const inner = text.slice(open.index + open[0].length, text.lastIndexOf('</svg>')).replace(/>\s+</g, '><').trim();
  const viewBox = crop ? '40 40 720 720' : '0 0 800 800';
  const svg = `<svg x="${r1(box.x)}" y="${r1(box.y)}" width="${r1(box.w)}" height="${r1(box.h)}" viewBox="${viewBox}">${inner}</svg>`;
  return mirror ? `    <g transform="matrix(-1 0 0 1 ${r1(2 * box.x + box.w)} 0)">${svg}</g>` : `    ${svg}`;
}

function writePages(folder: string, pages: PageSpec[]): number {
  const dir = join(pagesDir, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const p of pages) writeFileSync(join(dir, `${p.slug}.svg`), page(p));
  return pages.length;
}

// ---------- stroke geometry ----------
// A stroke is { segs: [{ p0, c1, c2, p1, line }] } made of cubic Beziers (lines are flagged so they print as
// L). Line drills build strokes with S(); letters come as pieces from the stroke font.

function bezierPoint(seg: Segment, t: number): Point {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * seg.p0[0] + b * seg.c1[0] + c * seg.c2[0] + d * seg.p1[0],
    a * seg.p0[1] + b * seg.c1[1] + c * seg.c2[1] + d * seg.p1[1]];
}

// Chainable stroke builder: S(x, y).L(x, y).H(x).V(y).C(...).A(cx, cy, rx, ry, fromDeg, toDeg). A() draws an
// elliptic arc with angles measured clockwise on screen (y down); it joins the current point with a line
// when the arc does not start there.
interface StrokeBuilder {
  segs: Segment[];
  L(px: number, py: number): StrokeBuilder;
  H(px: number): StrokeBuilder;
  V(py: number): StrokeBuilder;
  C(x1: number, y1: number, x2: number, y2: number, px: number, py: number): StrokeBuilder;
  A(cx: number, cy: number, rx: number, ry: number, from: number, to: number): StrokeBuilder;
}

function S(x: number, y: number): StrokeBuilder {
  const segs: Segment[] = [];
  let cur: Point = [x, y];
  const api: StrokeBuilder = {
    segs,
    L(px, py) { segs.push({ p0: cur, c1: cur, c2: [px, py], p1: [px, py], line: true }); cur = [px, py]; return api; },
    H(px) { return api.L(px, cur[1]); },
    V(py) { return api.L(cur[0], py); },
    C(x1, y1, x2, y2, px, py) { segs.push({ p0: cur, c1: [x1, y1], c2: [x2, y2], p1: [px, py] }); cur = [px, py]; return api; },
    A(cx, cy, rx, ry, from, to) {
      const at = (deg: number): Point => [cx + rx * Math.cos(rad(deg)), cy + ry * Math.sin(rad(deg))];
      const tangent = (deg: number): Point => [-rx * Math.sin(rad(deg)), ry * Math.cos(rad(deg))];
      const start = at(from);
      if (Math.hypot(start[0] - cur[0], start[1] - cur[1]) > 0.01) api.L(...start);
      const count = Math.ceil(Math.abs(to - from) / 90);
      for (let i = 0; i < count; i++) {
        const a = from + ((to - from) * i) / count, b = from + ((to - from) * (i + 1)) / count;
        const k = (4 / 3) * Math.tan(rad(b - a) / 4);
        const p0 = at(a), p1 = at(b), t0 = tangent(a), t1 = tangent(b);
        segs.push({ p0, c1: [p0[0] + k * t0[0], p0[1] + k * t0[1]], c2: [p1[0] - k * t1[0], p1[1] - k * t1[1]], p1 });
      }
      cur = at(to);
      return api;
    },
  };
  return api;
}
const SA = (cx: number, cy: number, rx: number, ry: number, from: number, to: number) => S(cx + rx * Math.cos(rad(from)), cy + ry * Math.sin(rad(from))).A(cx, cy, rx, ry, from, to);

// Smooth stroke through the points (Catmull-Rom spline converted to cubic Beziers).
function smooth(points: Point[]): StrokeBuilder {
  const stroke = S(...points[0]!);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!, p1 = points[i]!, p2 = points[i + 1]!, p3 = points[Math.min(points.length - 1, i + 2)]!;
    stroke.C(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  return stroke;
}

function samples(segs: Segment[], perSeg = 24): Point[] {
  const pts: Point[] = [];
  segs.forEach((seg, i) => {
    for (let k = i ? 1 : 0; k <= perSeg; k++) pts.push(bezierPoint(seg, k / perSeg));
  });
  return pts;
}

function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return len;
}

function direction(a: Point, b: Point): Point {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
}

function startTangent(seg: Segment): Point {
  for (const p of [seg.c1, seg.c2, seg.p1]) if (Math.hypot(p[0] - seg.p0[0], p[1] - seg.p0[1]) > 1e-6) return direction(seg.p0, p);
  return [1, 0];
}
function endTangent(seg: Segment): Point {
  for (const p of [seg.c2, seg.c1, seg.p0]) if (Math.hypot(p[0] - seg.p1[0], p[1] - seg.p1[1]) > 1e-6) return direction(p, seg.p1);
  return [1, 0];
}

// Splits a stroke's segments into smooth pieces at corners sharper than 30 degrees.
function pieces(segs: Segment[]): Segment[][] {
  const out = [[segs[0]!]];
  for (let i = 1; i < segs.length; i++) {
    const a = endTangent(segs[i - 1]!), b = startTangent(segs[i]!);
    if (a[0] * b[0] + a[1] * b[1] < Math.cos(rad(30))) out.push([]);
    out[out.length - 1]!.push(segs[i]!);
  }
  return out;
}

const same = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3;
function pathData(segs: Segment[]): string {
  let d = `M${r1(segs[0]!.p0[0])} ${r1(segs[0]!.p0[1])}`;
  for (const seg of segs) {
    d += seg.line || (same(seg.c1, seg.p0) && same(seg.c2, seg.p1)) ? ` L${r1(seg.p1[0])} ${r1(seg.p1[1])}`
      : ` C${r1(seg.c1[0])} ${r1(seg.c1[1])} ${r1(seg.c2[0])} ${r1(seg.c2[1])} ${r1(seg.p1[0])} ${r1(seg.p1[1])}`;
  }
  return d;
}

// Dashed path whose dash pattern is stretched so it starts and ends with a full dash. Pieces too short for
// two dashes are drawn solid.
function dashedPiece(segs: Segment[], width: number, dash: number, spacing: number, len = polylineLength(samples(segs))): string {
  const n = Math.max(1, Math.round((len + spacing - dash) / spacing));
  const gap = n > 1 ? (len - n * dash) / (n - 1) : len;
  if (n < 2 || gap < 4) return `<path d="${pathData(segs)}" fill="none" stroke-width="${width}"/>`;
  return `<path d="${pathData(segs)}" fill="none" stroke-width="${width}" stroke-dasharray="${dash} ${r1(gap)}"/>`;
}

// Dotted path whose dot spacing is stretched so the first and last dot sit exactly on the piece's ends.
function dottedPiece(segs: Segment[], width: number, spacing: number, len = polylineLength(samples(segs))): string {
  const n = Math.max(1, Math.round(len / spacing));
  return `<path d="${pathData(segs)}" fill="none" stroke-width="${width}" stroke-dasharray="0 ${r1((len / n) * 100) / 100}"/>`;
}

// Point and unit tangent at distance `at` along a sampled polyline.
function pointAlong(pts: Point[], at: number): { p: Point; dir: Point } {
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (walked + step >= at || i === pts.length - 1) {
      const t = step ? Math.min(1, (at - walked) / step) : 0;
      return { p: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])],
        dir: direction(a, b) };
    }
    walked += step;
  }
  return { p: pts[0]!, dir: [1, 0] };
}

// A curved arrow running beside the polyline from distance `from` to `to`, offset sideways by `offset`
// (positive is to the right of travel on screen), with a solid triangular head.
function arrowAlong(pts: Point[], from: number, to: number, offset: number): { points: Point[]; markup: string } {
  const steps = Math.max(2, Math.round((to - from) / 6));
  const line: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const { p, dir } = pointAlong(pts, from + ((to - from) * i) / steps);
    line.push([p[0] - dir[1] * offset, p[1] + dir[0] * offset]);
  }
  const tipDir = direction(line[line.length - 2]!, line[line.length - 1]!);
  const end = line[line.length - 1]!;
  const head = 11;
  const base: Point = [end[0] - tipDir[0] * head, end[1] - tipDir[1] * head];
  const side: Point = [-tipDir[1] * head * 0.8, tipDir[0] * head * 0.8];
  const shaft = line.filter(p => (p[0] - base[0]) * tipDir[0] + (p[1] - base[1]) * tipDir[1] < 0);
  shaft.push(base);
  const tip: Point = [end[0] + tipDir[0] * 4, end[1] + tipDir[1] * 4];
  return {
    points: line,
    markup: `<path d="M${shaft.map(p => `${r1(p[0])} ${r1(p[1])}`).join(' L')}" fill="none" stroke-width="7"/>`
      + `<polygon points="${([tip, [base[0] + side[0], base[1] + side[1]], [base[0] - side[0], base[1] - side[1]]] satisfies Point[]).map(p => `${r1(p[0])},${r1(p[1])}`).join(' ')}" fill="#222" stroke-width="7"/>`,
  };
}

function minDistance(points: Point[], others: Point[]): number {
  let best = Infinity;
  for (const p of points) for (const q of others) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
  return best;
}

// ---------- lettering from the stroke font ----------

// Cubic segments of a stroke-font piece.
const pieceSegs = (piece: StrokePiece): Segment[] => piece.segments.map(([x0 = NaN, y0 = NaN, x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN, x3 = NaN, y3 = NaN]) => ({ p0: [x0, y0], c1: [x1, y1], c2: [x2, y2], p1: [x3, y3] }));
const strokeSegs = (stroke: LaidOutStroke) => stroke.pieces.flatMap(pieceSegs);

// Sample points along every stroke of a layout.
const layoutPoints = (text: StrokeLayout, perSeg = 10): Point[] => text.strokes.flatMap(stroke => (stroke.dot ? [stroke.start] : samples(strokeSegs(stroke), perSeg)));

// Size and extent of a text in glyph units (scale 1, baseline at y=100, left edge at x=0).
const probe = (text: string, style: StrokeStyle) => layout(text, { x: 0, y: 0, width: 1e5, height: 1e5, scale: 1, baseline: 100, align: 'left', style });

// Lays out text with its left ink edge at x and its baseline at baseline, scale page units per glyph unit.
const setText = (text: string, style: StrokeStyle, x: number, baseline: number, scale: number) => layout(text, { x, y: 0, width: 1e5, height: 1e5, scale, baseline, align: 'left', style });

const dotCircle = (p: Point, r: number) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(r)}" fill="#222" stroke="none"/>`;

function solidText(text: StrokeLayout, width: number): string {
  const d = text.strokes.filter(s => !s.dot).map(s => pathData(strokeSegs(s))).join(' ');
  const dots = text.strokes.filter(s => s.dot).map(s => dotCircle(s.start, width * 0.85)).join('');
  return `    <path d="${d}" fill="none" stroke-width="${width}"/>${dots}`;
}

// Dashed copy for tracing: stroke pieces dashed end to end; diacritics are dotted so their small shapes
// stay readable.
function dashedText(text: StrokeLayout, { width, dash, spacing }: { width: number; dash: number; spacing: number }): string {
  const parts: string[] = [];
  for (const stroke of text.strokes) {
    if (stroke.dot) { parts.push(dotCircle(stroke.start, width * 0.85)); continue; }
    for (const piece of stroke.pieces) {
      parts.push(stroke.mark ? dottedPiece(pieceSegs(piece), width, width + 4, piece.length)
        : dashedPiece(pieceSegs(piece), width, dash, spacing, piece.length));
    }
  }
  return `    <g>${parts.join('')}</g>`;
}

// Filled start dots, one per distinct stroke start; diacritics get smaller dots.
function startDots(text: StrokeLayout, r: number): string {
  const seen: Point[] = [];
  let out = '';
  for (const start of text.starts) {
    const stroke = text.strokes.find(s => s.glyph === start.glyph && s.order === start.order)!;
    if (stroke.dot) continue;
    const p: Point = [start.x, start.y];
    if (seen.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < r)) continue;
    seen.push(p);
    out += dotCircle(p, stroke.mark ? r * 0.75 : r);
  }
  return out ? `    ${out}` : '';
}

// A stroke-order digit as a filled Baloo glyph centered on c, size units tall.
const digitHeight = (() => {
  const bb = numberFont.getPath('1', 0, 0, 100).getBoundingBox();
  return (bb.y2 - bb.y1) / 100;
})();
function digit(n: number, c: Point, size: number): string {
  const fontSize = size / digitHeight;
  const bb = numberFont.getPath(String(n), 0, 0, fontSize).getBoundingBox();
  const x = c[0] - (bb.x1 + bb.x2) / 2, y = c[1] - (bb.y1 + bb.y2) / 2;
  return `<path d="${numberFont.getPath(String(n), x, y, fontSize).toPathData(1)}" fill="#222" stroke="none"/>`;
}

// Stroke-order numbers beside the start of every stroke. Each number goes where it keeps clear of the
// letter's strokes and of the other numbers, preferring the side behind the stroke's direction of travel.
// clear is the distance from a stroke centerline that a number center keeps; no number reaches above minY.
// Numbers restart for every glyph, or with sequential run on through the whole text (joined handwriting).
// Returns { markup, centers }.
/** Size and placement rules of stroke-order numbers; avoid lists points the numbers keep clear of. */
interface NumberOptions {
  size: number;
  clear: number;
  avoid?: Point[];
  minY?: number;
  sequential?: boolean;
}

function strokeNumbers(text: StrokeLayout, { size, clear, avoid = [], minY = -Infinity, sequential = false }: NumberOptions): { markup: string; centers: Point[] } {
  const pts = layoutPoints(text, 12);
  const taken: Point[] = [];
  let markup = '';
  text.starts.forEach((start, index) => {
    const options: Array<{ c: Point; free: number; score: number }> = [];
    for (let a = 0; a < 360; a += 15) {
      const v: Point = [Math.cos(rad(a)), Math.sin(rad(a))];
      for (const dist of [clear, clear + size * 0.35, clear + size * 0.7]) {
        const c: Point = [start.x + v[0] * dist, start.y + v[1] * dist];
        if (c[1] - size / 2 < minY) continue;
        const free = Math.min(minDistance([c], pts) - clear, ...taken.map(t => Math.hypot(c[0] - t[0], c[1] - t[1]) - size * 1.1),
          ...avoid.map(t => Math.hypot(c[0] - t[0], c[1] - t[1]) - size));
        const behind = -(v[0] * start.dir[0] + v[1] * start.dir[1]);
        options.push({ c, free, score: behind * 3 - (dist - clear) * 0.15 - Math.abs(v[1]) * 0.5 });
      }
    }
    const ok = options.filter(o => o.free >= -0.5).sort((a, b) => b.score - a.score);
    const best = ok[0] ?? options.sort((a, b) => b.free - a.free)[0]!;
    taken.push(best.c);
    markup += digit(sequential ? index + 1 : start.order, best.c, size);
  });
  return { markup: markup ? `    ${markup}` : '', centers: taken };
}

// Hollow model of a layout: a dark wide road under a white narrower one, a filled start dot inside the road
// at each stroke start, stroke-order numbers beside the starts and a direction arrow beside every smooth
// piece long enough to hold one.
/** Road width and ring (outline) width of a hollow model, arrow and number sizes, number placement. */
interface HollowOptions {
  road?: number;
  ring?: number;
  arrowMin?: number;
  numberSize?: number;
  minY?: number;
  sequential?: boolean;
}

function hollowModel(text: StrokeLayout, { road = 30, ring = 7, arrowMin = 70, numberSize = 30, minY, sequential = false }: HollowOptions = {}): string {
  const inner = road - 2 * ring;
  const lines = text.strokes.filter(s => !s.dot);
  const dots = text.strokes.filter(s => s.dot);
  const d = lines.map(s => pathData(strokeSegs(s))).join(' ');
  let out = `    <path d="${d}" fill="none" stroke-width="${road}"/>\n`;
  out += dots.map(s => `    ${dotCircle(s.start, road / 2)}\n`).join('');
  out += `    <path d="${d}" fill="none" stroke="#fff" stroke-width="${inner}"/>\n`;
  out += dots.map(s => `    <circle cx="${r1(s.start[0])}" cy="${r1(s.start[1])}" r="${r1(inner / 2)}" stroke="none"/>\n`).join('');
  out += `${startDots(text, inner / 2 - 1)}\n`;
  const numbers = strokeNumbers(text, { size: numberSize, clear: road / 2 + numberSize * 0.75, minY, sequential });
  out += `${numbers.markup}\n`;
  const allPts = layoutPoints(text, 16);
  const xs = allPts.map(p => p[0]), ys = allPts.map(p => p[1]);
  const center: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const arrows: string[] = [];
  const placed = [...lines.map(s => s.start), ...numbers.centers];
  const offset = road / 2 + 15;
  for (const stroke of lines) {
    if (stroke.mark || stroke.join) continue;
    for (const piece of stroke.pieces) {
      const pts = samples(pieceSegs(piece), 32);
      const len = polylineLength(pts);
      if (len < arrowMin) continue;
      const span = Math.min(50, len * 0.42);
      const mids = (len > 220 ? [Math.min(len * 0.3, 110), len * 0.2, len * 0.5, len * 0.7] : [0.5, 0.4, 0.3, 0.6, 0.7].map(f => len * f))
        .map(m => Math.max(span / 2 + 4, Math.min(len - span / 2 - 4, m)));
      // Prefers the side facing away from the glyph's center, then the earliest position along the piece.
      const options = mids.flatMap((mid, rank) => {
        const pair = [1, -1].map(side => {
          const arrow = arrowAlong(pts, mid - span / 2, mid + span / 2, side * offset);
          const m = arrow.points[Math.floor(arrow.points.length / 2)]!;
          const clear = Math.min(minDistance(arrow.points, allPts), minDistance(arrow.points, placed) - 10);
          return { ...arrow, clear, rank, out: Math.hypot(m[0] - center[0], m[1] - center[1]) };
        });
        return pair.map(o => ({ ...o, inside: o.out < Math.max(pair[0]!.out, pair[1]!.out) ? 1 : 0 }));
      });
      const good = options.filter(o => o.clear >= offset - 6).sort((a, b) => a.inside - b.inside || a.rank - b.rank);
      const best = good[0] ?? options.sort((a, b) => b.clear - a.clear)[0]!;
      if (best.clear < road / 2 + 8) continue;
      placed.push(...best.points);
      arrows.push(best.markup);
    }
  }
  return `${out}    <g>${arrows.join('')}</g>`;
}

// ---------- guide lines ----------

const guideLine = (y: number, x0: number, x1: number, { width = 3, dashed = false } = {}) => `<path data-guide="line" d="M${r1(x0)} ${r1(y)} H${r1(x1)}" fill="none" stroke="${GUIDE}" stroke-width="${width}"${dashed ? ' stroke-dasharray="10 12"' : ''}/>`;

// Print ruling: top line, dashed middle line, baseline and, when asked, a dashed descender line.
function printGuides(lines: GuideLines, { desc }: { desc: boolean | undefined }): string {
  const out = [guideLine(lines.cap, LEFT, RIGHT), guideLine(lines.x, LEFT, RIGHT, { dashed: true }), guideLine(lines.base, LEFT, RIGHT, { width: 5 })];
  if (desc) out.push(guideLine(lines.desc, LEFT, RIGHT, { dashed: true }));
  return `    ${out.join('')}`;
}

// "O li" ruling of Vietnamese school notebooks: a line every li from top to bottom (page y), the baseline
// stronger, and a vertical line every four li.
function oliGuides(lines: GuideLines, top: number, bottom: number): string {
  const li = lines.li ?? NaN;
  const out: string[] = [];
  for (let y = top; y <= bottom + 0.5; y += li) out.push(guideLine(y, LEFT, RIGHT, { width: Math.abs(y - lines.base) < 0.5 ? 5 : 3 }));
  const cols = Math.floor((RIGHT - LEFT) / (li * 4));
  const x0 = (800 - cols * li * 4) / 2;
  for (let i = 0; i <= cols; i++) out.push(`<path data-guide="line" d="M${r1(x0 + i * li * 4)} ${r1(top)} V${r1(bottom)}" fill="none" stroke="${GUIDE}" stroke-width="3"/>`);
  return `    ${out.join('')}`;
}

// ---------- worksheets ----------

// Header band: hollow models of the texts side by side, then a picture or a counting grid. Returns markup.
/** Header band: model texts, their style, picture slug candidates or a counting grid, band position. */
interface HeaderSpec {
  texts: string[];
  style: StrokeStyle;
  pictureSlugs?: string[];
  counting?: ((box: Box) => string) | null;
  top: number;
  height: number;
  road?: number;
}

function header({ texts, style, pictureSlugs, counting, top, height, road = 30 }: HeaderSpec): string {
  const probes = texts.map(t => probe(t, style));
  // Print models keep the cap line to baseline band so upper and lower case compare; a cursive model fills
  // the header with its own ink.
  const band: [number, number] = style === 'cursive' ? [Infinity, -Infinity] : [0, 100];
  const y0 = Math.min(band[0], ...probes.map(p => p.bounds.y)), y1 = Math.max(band[1], ...probes.map(p => p.bounds.y + p.bounds.height));
  const gap = 70;
  const withPicture = hasPicture(pictureSlugs);
  const sideW = withPicture ? height : counting ? 380 : 0;
  const sideGap = sideW ? 50 : 0;
  const widths = probes.map(p => p.bounds.width);
  const pad = 60;
  const scale = Math.min((height - pad) / (y1 - y0), (RIGHT - LEFT - sideW - sideGap - gap * (texts.length - 1) - 60) / sum(widths), style === 'cursive' ? 3.2 : 1.9);
  const groupW = sum(widths) * scale + gap * (texts.length - 1) + sideGap + sideW;
  let x = (800 - groupW) / 2;
  const baseline = top + pad / 2 + (100 - y0) * scale + (height - pad - (y1 - y0) * scale) / 2;
  let body = '';
  texts.forEach((t, i) => {
    body += `${hollowModel(setText(t, style, x, baseline, scale), { minY: top + 2, road, ring: road > 26 ? 7 : 6, sequential: style === 'cursive' })}\n`;
    x += widths[i]! * scale + gap;
  });
  const sideX = x - gap + sideGap;
  if (withPicture && pictureSlugs) body += `${picture(pictureSlugs, { x: sideX, y: top + (height - sideW) / 2, w: sideW, h: sideW })}\n`;
  if (counting) body += `${counting({ x: sideX, y: top, w: sideW, h: height })}\n`;
  return body;
}

// Practice rows between top and bottom: each row repeats one text `count` times in equal cells, the first
// solid with stroke numbers, the rest dashed. All rows share one scale so letter sizes compare.
// ruling: 'print' (with a descender line when a row needs one) or 'oli'.
/** Practice rows: texts and repeat counts, style, band from top to bottom, ruling, size and dash limits. */
interface RowsSpec {
  rows: Array<{ text: string; count: number }>;
  style: StrokeStyle;
  top: number;
  bottom: number;
  ruling: 'print' | 'oli';
  maxScale?: number;
  dash?: number;
  spacing?: number;
}

/** Vertical extent of a row in glyph units, whether it needs a descender line, its width and ink top. */
interface RowExtent {
  top: number;
  bottom: number;
  desc?: boolean;
  width: number;
  inkTop: number;
}

function practiceRows({ rows, style, top, bottom, ruling, maxScale = 1.35, dash = 9, spacing = 25 }: RowsSpec): string {
  const rowGap = 26;
  const band = (bottom - top - rowGap * (rows.length - 1)) / rows.length;
  const extents = rows.map(({ text }): RowExtent => {
    const p = probe(text, style);
    const inkTop = p.bounds.y, inkBottom = p.bounds.y + p.bounds.height;
    if (ruling === 'oli') {
      return { top: Math.min(20, Math.floor((inkTop - 4) / 20) * 20), bottom: Math.max(120, Math.ceil((inkBottom + 4) / 20) * 20), width: p.bounds.width, inkTop };
    }
    const desc = inkBottom > 106;
    return { top: Math.min(0, inkTop - 6), bottom: desc ? 150 : 100, desc, width: p.bounds.width, inkTop };
  });
  const pad = 10;
  const scale = Math.min(maxScale, ...extents.map(e => (band - 2 * pad) / (e.bottom - e.top)));
  let body = '';
  rows.forEach(({ text, count }, i) => {
    const e = extents[i]!;
    const bandTop = top + i * (band + rowGap);
    const baseline = bandTop + (band - (e.bottom - e.top) * scale) / 2 + (100 - e.top) * scale;
    const w = e.width * scale;
    let n = count;
    while (n > 2 && n * w + (n - 1) * Math.max(50, w * 0.4) > RIGHT - LEFT - 20) n--;
    const cell = (RIGHT - LEFT) / n;
    const first = setText(text, style, LEFT + cell / 2 - w / 2, baseline, scale);
    if (ruling === 'oli') body += `${oliGuides(first.lines, baseline + (e.top - 100) * scale, baseline + (e.bottom - 100) * scale)}\n`;
    else body += `${printGuides(first.lines, { desc: e.desc })}\n`;
    const width = scale < 1 ? 8 : 9;
    for (let k = 0; k < n; k++) {
      const item = k ? setText(text, style, LEFT + cell * (k + 0.5) - w / 2, baseline, scale) : first;
      if (k === 0) {
        body += `${solidText(item, width + 2)}\n${startDots(item, 8)}\n${strokeNumbers(item, { size: 20, clear: 8 + 20 * 0.6, minY: bandTop - 6, sequential: style === 'cursive' }).markup}\n`;
      } else {
        body += `${dashedText(item, { width, dash, spacing })}\n${startDots(item, 7)}\n`;
      }
    }
  });
  return body.trimEnd();
}

// ---------- letter and number worksheets ----------

const englishLetters: Array<[upper: string, word: string, viWord: string, slugs: string[]]> = [
  ['A', 'Apple', 'Quả táo', ['apple']],
  ['B', 'Ball', 'Quả bóng', ['ball', 'beach-ball']],
  ['C', 'Cat', 'Con mèo', ['cat-face', 'kitten', 'cat']],
  ['D', 'Dog', 'Con chó', ['puppy', 'dog', 'puppy-face']],
  ['E', 'Elephant', 'Con voi', ['elephant', 'baby-elephant', 'elephant-face']],
  ['F', 'Fish', 'Con cá', ['fish', 'tropical-fish', 'clownfish']],
  ['G', 'Grapes', 'Chùm nho', ['grapes']],
  ['H', 'House', 'Ngôi nhà', ['house', 'cottage']],
  ['I', 'Ice Cream', 'Kem', ['ice-cream-cone', 'ice-cream']],
  ['J', 'Jellyfish', 'Con sứa', ['jellyfish']],
  ['K', 'Kite', 'Con diều', ['kite']],
  ['L', 'Lion', 'Sư tử', ['lion', 'lion-face']],
  ['M', 'Monkey', 'Con khỉ', ['monkey', 'monkey-with-banana']],
  ['N', 'Nest', 'Tổ chim', ['bird-nest', 'bird-in-nest', 'nest']],
  ['O', 'Owl', 'Con cú', ['owl', 'owl-on-branch']],
  ['P', 'Pig', 'Con lợn', ['pig', 'pig-face']],
  ['Q', 'Queen\'s Crown', 'Vương miện', ['crown']],
  ['R', 'Rabbit', 'Con thỏ', ['bunny', 'rabbit']],
  ['S', 'Sun', 'Ông mặt trời', ['sun', 'smiling-sun']],
  ['T', 'Tiger', 'Con hổ', ['tiger', 'tiger-face']],
  ['U', 'Umbrella', 'Cái ô', ['umbrella']],
  ['V', 'Violin', 'Đàn vi-ô-lông', ['violin']],
  ['W', 'Whale', 'Cá voi', ['whale']],
  ['X', 'Xylophone', 'Đàn mộc cầm', ['xylophone']],
  ['Y', 'Yo-yo', 'Cái yo-yo', ['yo-yo', 'yoyo']],
  ['Z', 'Zebra', 'Ngựa vằn', ['zebra']],
];

// Vietnamese letters with a word that has the letter and a picture of that word.
const vietnameseLetters: Array<[upper: string, lower: string, slugs: string[]]> = [
  ['A', 'a', ['t-shirt']],
  ['Ă', 'ă', ['crescent-moon', 'moon']],
  ['Â', 'â', ['teapot']],
  ['B', 'b', ['balloons', 'bunch-of-balloons', 'balloon']],
  ['C', 'c', ['fish', 'tropical-fish', 'clownfish']],
  ['D', 'd', ['goat', 'goat-on-rock']],
  ['Đ', 'đ', ['den-ong-sao', 'star-lantern']],
  ['E', 'e', ['wrapped-candy', 'candy']],
  ['Ê', 'ê', ['frog', 'frog-on-lily-pad']],
  ['G', 'g', ['hen', 'rooster']],
  ['H', 'h', ['tulip', 'daisy']],
  ['I', 'i', ['pumpkin']],
  ['K', 'k', ['ice-cream-cone', 'ice-cream']],
  ['L', 'l', ['leaf', 'maple-leaf']],
  ['M', 'm', ['cat-face', 'kitten', 'cat']],
  ['N', 'n', ['non-la', 'conical-hat']],
  ['O', 'o', ['bee', 'bee-on-flower']],
  ['Ô', 'ô', ['umbrella']],
  ['Ơ', 'ơ', ['chili-pepper', 'chili']],
  ['P', 'p', ['piano']],
  ['Q', 'q', ['gift-box', 'gift', 'gift-with-bow']],
  ['R', 'r', ['tortoise', 'pet-turtle', 'sea-turtle', 'turtle']],
  ['S', 's', ['lion', 'lion-face']],
  ['T', 't', ['apple']],
  ['U', 'u', ['papaya']],
  ['Ư', 'ư', ['watermelon', 'watermelon-slice']],
  ['V', 'v', ['elephant', 'baby-elephant', 'elephant-face']],
  ['X', 'x', ['car', 'round-car', 'small-car']],
  ['Y', 'y', ['bib']],
];

const vietnameseSlug: Record<string, string> = {
  'Ă': 'a-breve', 'Â': 'a-circumflex', 'Đ': 'd-stroke', 'Ê': 'e-circumflex', 'Ô': 'o-circumflex',
  'Ơ': 'o-horn', 'Ư': 'u-horn',
};
const hardLetters = new Set(['Ă', 'Â', 'Đ', 'Ê', 'Ô', 'Ơ', 'Ư', 'G', 'K', 'M', 'Q', 'R', 'S', 'W', 'X', 'Y']);

function letterSheet(upper: string, lower: string, pictureSlugs: string[]): string {
  return `${header({ texts: [upper, lower], style: 'print', pictureSlugs, top: 12, height: 216 })}\n${practiceRows({
    rows: [{ text: upper, count: 4 }, { text: lower, count: 4 }, { text: upper + lower, count: 3 }],
    style: 'print', top: 236, bottom: 788, ruling: 'print', maxScale: 1.5,
  })}`;
}

const vietnamesePages = vietnameseLetters.map(([upper, lower, slugs]): PageSpec => ({
  slug: `trace-chu-${vietnameseSlug[upper] ?? upper.toLowerCase()}`,
  vi: `Tập tô chữ ${upper}`, en: `Trace the letter ${upper}`, level: hardLetters.has(upper) || upper === 'P' ? 3 : 2,
  body: letterSheet(upper, lower, slugs),
}));

const englishPages = englishLetters.map(([upper, , , slugs]): PageSpec => ({
  slug: `trace-letter-${upper.toLowerCase()}`,
  vi: `Tập tô chữ ${upper}`, en: `Trace the letter ${upper}`, level: hardLetters.has(upper) ? 3 : 2,
  body: letterSheet(upper, upper.toLowerCase(), slugs),
}));

// Counting pictures for the number sheets: drawings with few, large areas, n copies in a centered grid.
const countingPictures: Array<string | null> = [null, 'sun', 'apple', 'strawberry', 'orange', 'leaf', 'banana', 'pear', 'lemon', 'acorn', 'apple'];

function countingGrid(n: number, slug: string): (box: Box) => string {
  return box => {
    const cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5;
    const rowCount = Math.ceil(n / cols);
    const cell = Math.min(box.w / cols, box.h / rowCount, 190);
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols), inRow = row === rowCount - 1 ? n - cols * row : cols;
      const col = i - cols * row;
      const x = box.x + (box.w - inRow * cell) / 2 + col * cell;
      const y = box.y + (box.h - rowCount * cell) / 2 + row * cell;
      out.push(picture(slug, { x: x + cell * 0.06, y: y + cell * 0.06, w: cell * 0.88, h: cell * 0.88 }, { crop: true }));
    }
    return out.join('\n');
  };
}

const numberWords = [
  ['không', 'Zero'], ['một', 'One'], ['hai', 'Two'], ['ba', 'Three'], ['bốn', 'Four'], ['năm', 'Five'],
  ['sáu', 'Six'], ['bảy', 'Seven'], ['tám', 'Eight'], ['chín', 'Nine'], ['mười', 'Ten'],
];

const numberPages = numberWords.map((_, n): PageSpec => {
  const text = String(n);
  const countingSlug = countingPictures[n];
  return {
    slug: `trace-number-${n}`, vi: `Tập tô số ${n}`, en: `Trace the number ${n}`, level: n >= 8 ? 3 : 2,
    body: `${header({ texts: [text], style: 'print', counting: n && countingSlug ? countingGrid(n, countingSlug) : null, top: 24, height: 200 })}\n${practiceRows({
      rows: [{ text, count: n === 10 ? 3 : 4 }, { text, count: n === 10 ? 3 : 4 }, { text, count: n === 10 ? 3 : 4 }],
      style: 'print', top: 246, bottom: 788, ruling: 'print', maxScale: 1.5,
    })}`,
  };
});

// ---------- Vietnamese school handwriting ----------

const handwritingSlug: Record<string, string> = { 'ă': 'a-breve', 'â': 'a-circumflex', 'đ': 'd-stroke', 'ê': 'e-circumflex', 'ô': 'o-circumflex', 'ơ': 'o-horn', 'ư': 'u-horn' };

function handwritingSheet(text: string, pictureSlugs: string[], count: number): string {
  return `${header({ texts: [text], style: 'cursive', pictureSlugs, top: 14, height: 290, road: 24 })}\n${practiceRows({
    rows: [{ text, count }, { text, count }], style: 'cursive', top: 330, bottom: 788, ruling: 'oli', maxScale: 1.7, dash: 7, spacing: 17,
  })}`;
}

const handwritingLetterPages = vietnameseLetters.map(([, lower, slugs]): PageSpec => ({
  slug: `viet-chu-${handwritingSlug[lower] ?? lower}`,
  vi: `Tập viết chữ ${lower}`, en: `Handwriting: letter ${lower}`, level: 3,
  body: handwritingSheet(lower, slugs, 4),
}));

const handwritingWords: Array<[word: string, en: string, slugs: string[]]> = [
  ['bé', 'baby', ['baby']],
  ['bà', 'grandma', ['grandma']],
  ['mẹ', 'mom', ['mom']],
  ['bố', 'dad', ['dad']],
  ['cá', 'fish', ['fish']],
  ['gà', 'hen', ['hen']],
  ['lá', 'leaf', ['leaf']],
];
const wordSlug = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd');

const handwritingWordPages = handwritingWords.map(([word, en, slugs]): PageSpec => ({
  slug: `viet-tu-${wordSlug(word)}`,
  vi: `Tập viết: ${word}`, en: `Handwriting: ${word} (${en})`, level: 3,
  body: handwritingSheet(word, slugs, 3),
}));

// ---------- line drills ----------
// Each drill page draws dashed single-stroke tracks with a start dot and a direction arrow at the start of
// each track, plus small drawings at the start and the end of the tracks.

const squareAt = (cx: number, cy: number, size: number): Box => ({ x: cx - size / 2, y: cy - size / 2, w: size, h: size });

// Dashed track for the stroke (page coordinates) with a filled start dot and an arrow beside its first
// smooth piece. Candidate arrows slide along that piece on both sides; the first one that keeps its full
// length and stays clear of the rest of the track and of the boxes to avoid wins (else the clearest one).
function track(stroke: { segs: Segment[] }, avoid: Box[] = []): string {
  const parts = pieces(stroke.segs).map(piece => dashedPiece(piece, 9, 16, 32));
  const first = samples(pieces(stroke.segs)[0]!, 48);
  const firstLen = polylineLength(first);
  const all = samples(stroke.segs, 32);
  let walked = 0;
  const far = all.filter((p, i) => (walked += i ? Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) : 0) > 150);
  // Pictures keep some white margin inside their boxes, so the boxes are shrunk a little before measuring.
  const boxDistance = (p: Point, b: Box) => Math.hypot(Math.max(b.x + 14 - p[0], 0, p[0] - b.x - b.w + 14), Math.max(b.y + 14 - p[1], 0, p[1] - b.y - b.h + 14));
  const span = Math.min(56, firstLen - 14);
  const windows = [22, 34, 46, 58, 70, 82, 94].map(start => Math.max(6, Math.min(start, firstLen - span - 6))).filter((v, i, list) => list.indexOf(v) === i);
  const options = windows.flatMap(start => [-1, 1].map(side => {
    const arrow = arrowAlong(first, start, start + span, side * 30);
    const clear = Math.min(far.length ? minDistance(arrow.points, far) : Infinity,
      ...avoid.map(b => Math.min(...arrow.points.map(p => boxDistance(p, b)))));
    return { ...arrow, clear, full: polylineLength(arrow.points) >= span * 0.8 };
  }));
  const arrow = options.find(o => o.full && o.clear >= 22) ?? options.sort((x, y) => y.clear - x.clear)[0]!;
  const [x, y] = stroke.segs[0]!.p0;
  return `    <g stroke-linecap="round">${parts.join('')}<circle cx="${r1(x)}" cy="${r1(y)}" r="12" fill="#222" stroke="none"/>${arrow.markup}</g>`;
}

// Points along y = f(x) from x0 to x1, every step units.
function curvePoints(x0: number, x1: number, step: number, f: (x: number, t: number) => number): Point[] {
  const n = Math.max(2, Math.round((x1 - x0) / step));
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const x = x0 + ((x1 - x0) * i) / n;
    return [x, f(x, i / n)];
  });
}

const pathMakers = {
  straight: (x0: number, x1: number, y: number) => S(x0, y).H(x1),
  wave: (x0: number, x1: number, y: number, amp = 34, waves = 3) => smooth(curvePoints(x0, x1, (x1 - x0) / (waves * 8), x => y - amp * Math.sin(((x - x0) / (x1 - x0)) * waves * 2 * Math.PI))),
  zigzag: (x0: number, x1: number, y: number, amp = 34, teeth = 5) => {
    const stroke = S(x0, y);
    const w = (x1 - x0) / (teeth * 2);
    for (let i = 1; i <= teeth * 2; i++) stroke.L(x0 + w * i, i % 2 ? y - amp : y + amp);
    return stroke;
  },
  bumps: (x0: number, x1: number, y: number, height = 60, count = 4) => {
    const stroke = S(x0, y);
    const r = (x1 - x0) / (count * 2);
    for (let i = 0; i < count; i++) stroke.A(x0 + r * (2 * i + 1), y, r, height, 180, 360);
    return stroke;
  },
  cups: (x0: number, x1: number, y: number, depth = 60, count = 4) => {
    const stroke = S(x0, y);
    const r = (x1 - x0) / (count * 2);
    for (let i = 0; i < count; i++) stroke.A(x0 + r * (2 * i + 1), y, r, depth, 180, 0);
    return stroke;
  },
  loops: (x0: number, x1: number, y: number, size = 42, count = 5) => {
    // Prolate cycloid (rolling circle radius rr, pen at distance size > rr): one loop per turn. It starts and
    // ends where the pen moves straight up or down, then is stretched to span x0..x1.
    const rr = (x1 - x0) / (count * 2 * Math.PI), d = size;
    const t0 = Math.acos(rr / d), t1 = count * 2 * Math.PI - t0;
    const raw = Array.from({ length: count * 16 + 1 }, (_, i): Point => {
      const t = t0 + ((t1 - t0) * i) / (count * 16);
      return [rr * t - d * Math.sin(t), d * Math.cos(t) - d];
    });
    const lo = raw[0]![0], hi = raw[raw.length - 1]![0];
    return smooth(raw.map(([px, py]): Point => [x0 + ((px - lo) / (hi - lo)) * (x1 - x0), y + py]));
  },
  mountains: (x0: number, x1: number, y: number, height = 110, peaks = 3) => {
    const stroke = S(x0, y);
    const w = (x1 - x0) / peaks;
    for (let i = 0; i < peaks; i++) stroke.L(x0 + w * (i + 0.5), y - height).L(x0 + w * (i + 1), y);
    return stroke;
  },
};

// A page of parallel horizontal tracks, each from a start picture on the left to an end picture on the right.
/** Track rows: row centers, track maker, start and end picture slugs, picture size and mirroring. */
interface TrackPageSpec {
  ys: number[];
  make: (x0: number, x1: number, y: number) => StrokeBuilder;
  from: string;
  to: string;
  size?: number;
  mirrorFrom?: boolean;
  mirrorTo?: boolean;
}

function trackPage({ ys, make, from, to, size = 150, mirrorFrom = false, mirrorTo = false }: TrackPageSpec): string {
  const out: string[] = [];
  for (const y of ys) {
    const fromBox = squareAt(36 + size / 2, y, size), toBox = squareAt(764 - size / 2, y, size);
    out.push(picture(from, fromBox, { mirror: mirrorFrom, crop: true }));
    out.push(picture(to, toBox, { mirror: mirrorTo, crop: true }));
    out.push(track(make(36 + size + 22, 764 - size - 22, y), [fromBox, toBox]));
  }
  return out.join('\n');
}

function rainPage() {
  const out: string[] = [];
  for (const cx of [130, 310, 490, 670]) {
    out.push(picture('cloud', squareAt(cx, 110, 190), { crop: true }));
    out.push(picture('tree', squareAt(cx, 680, 170), { crop: true }));
    out.push(track(S(cx, 190).V(585)));
  }
  return out.join('\n');
}

function diagonalPage() {
  const out: string[] = [];
  for (const y of [120, 320, 520]) {
    const fromBox = squareAt(110, y, 150), toBox = squareAt(680, y + 150, 170);
    out.push(picture('sparrow', fromBox, { mirror: true, crop: true }));
    out.push(picture('tree', toBox, { crop: true }));
    out.push(track(S(200, y + 10).L(590, y + 140), [fromBox, toBox]));
  }
  return out.join('\n');
}

function circlesPage() {
  const out: string[] = [];
  ([[150, 220], [400, 220], [650, 220], [150, 580], [400, 580], [650, 580]] satisfies Point[]).forEach(([cx, cy], i) => {
    const fruitBox = squareAt(cx, cy, 130);
    out.push(picture(i % 2 ? 'apple' : 'orange', fruitBox, { crop: true }));
    out.push(track(SA(cx, cy, 105, 105, -90, -450), [fruitBox]));
  });
  return out.join('\n');
}

function spiralPage() {
  const out: string[] = [];
  // Archimedean spiral from the outer end inward, turning counterclockwise on screen.
  const spiral = (cx: number, cy: number, r: number, turns: number) => {
    const steps = turns * 24;
    return smooth(Array.from({ length: steps + 1 }, (_, i): Point => {
      const t = i / steps;
      const a = -Math.PI / 2 - t * turns * 2 * Math.PI;
      const rr = r * (1 - t * 0.88);
      return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    }));
  };
  for (const [cy, flip] of [[210, false], [590, true]] satisfies Array<[number, boolean]>) {
    const snailBox = squareAt(flip ? 640 : 160, cy, 230);
    out.push(picture('snail', snailBox, { mirror: flip, crop: true }));
    out.push(track(spiral(flip ? 300 : 500, cy, 150, 2.5), [snailBox]));
  }
  return out.join('\n');
}

function stepsPage() {
  const out: string[] = [];
  for (const y of [360, 740]) {
    const x0 = 180, x1 = 620, steps = 4, rise = 52;
    const w = (x1 - x0) / steps;
    const stroke = S(x0, y);
    for (let i = 0; i < steps; i++) stroke.H(x0 + w * i + w * 0.5).V(y - rise * (i + 1));
    stroke.H(x1);
    const fromBox = squareAt(100, y - 60, 140), toBox = squareAt(700, y - rise * steps - 60, 150);
    out.push(picture('puppy', fromBox, { crop: true }));
    out.push(picture('dog-house', toBox, { crop: true }));
    out.push(track(stroke, [fromBox, toBox]));
  }
  return out.join('\n');
}

function roadPage() {
  const out: string[] = [];
  for (const y of [160, 410, 660]) {
    const fromBox = squareAt(36 + 75, y, 150), toBox = squareAt(764 - 75, y, 150);
    out.push(picture('car', fromBox, { crop: true }));
    out.push(picture('house', toBox, { crop: true }));
    const x0 = 36 + 150 + 22, x1 = 764 - 150 - 22;
    out.push(track(smooth(curvePoints(x0, x1, (x1 - x0) / 16, (_x, t) => y + 80 * Math.sin(t * 2 * Math.PI) * Math.sin(t * Math.PI))), [fromBox, toBox]));
  }
  return out.join('\n');
}

function mixedPage() {
  const out: string[] = [];
  const makers: Array<(a: number, b: number, y: number) => StrokeBuilder> = [(a, b, y) => pathMakers.wave(a, b, y, 30, 3), (a, b, y) => pathMakers.zigzag(a, b, y, 40, 3),
    (a, b, y) => pathMakers.bumps(a, b, y + 30, 64, 4)];
  [150, 400, 650].forEach((y, i) => {
    const fromBox = squareAt(36 + 75, y, 150), toBox = squareAt(764 - 75, y, 150);
    out.push(picture('ladybug', fromBox, { crop: true }));
    out.push(picture('leaf', toBox, { crop: true }));
    out.push(track(makers[i]!(36 + 150 + 22, 764 - 150 - 22, y), [fromBox, toBox]));
  });
  return out.join('\n');
}

const linePages = ([
  ['straight', 'gà con tìm mẹ', 'chick to hen', 2,
    () => trackPage({ ys: [150, 400, 650], make: pathMakers.straight, from: 'chick', to: 'hen' })],
  ['rain', 'mưa tưới cây', 'rain on the trees', 2, rainPage],
  ['diagonal', 'chim bay về cây', 'bird to tree', 2, diagonalPage],
  ['waves', 'thuyền tìm cá voi', 'boat to whale', 2,
    () => trackPage({ ys: [150, 400, 650], make: (a, b, y) => pathMakers.wave(a, b, y, 30, 3), from: 'sailboat', to: 'whale' })],
  ['bumps', 'mèo con tìm cá', 'kitten to fish', 2,
    () => trackPage({ ys: [180, 430, 680], make: (a, b, y) => pathMakers.bumps(a, b, y + 30, 70, 4), from: 'kitten', to: 'fish' })],
  ['circles', 'vòng tròn quanh quả', 'circles around the fruit', 2, circlesPage],
  ['zigzag', 'chuột tìm phô mai', 'mouse to cheese', 3,
    () => trackPage({ ys: [150, 400, 650], make: (a, b, y) => pathMakers.zigzag(a, b, y, 44, 3), from: 'mouse', to: 'cheese' })],
  ['cups', 'khỉ tìm chuối', 'monkey to banana', 3,
    () => trackPage({ ys: [140, 390, 640], make: (a, b, y) => pathMakers.cups(a, b, y - 30, 70, 4), from: 'monkey', to: 'banana' })],
  ['loops', 'bướm tìm hoa', 'butterfly to flower', 3,
    () => trackPage({ ys: [220, 560], make: (a, b, y) => pathMakers.loops(a, b, y + 30, 50, 4), from: 'butterfly', to: 'tulip' })],
  ['mountains', 'ốc sên leo núi', 'snail over the hills', 2,
    () => trackPage({ ys: [170, 420, 670], make: (a, b, y) => pathMakers.mountains(a, b, y + 55, 120, 3), from: 'snail', to: 'leaf' })],
  ['steps', 'cún về nhà', 'puppy to doghouse', 3, stepsPage],
  ['road', 'ô tô về nhà', 'car to house', 3, roadPage],
  ['spiral', 'ốc sên cuộn tròn', 'snail spirals', 2, spiralPage],
  ['mixed', 'bọ rùa tìm lá', 'ladybug to leaf', 3, mixedPage],
] satisfies Array<[name: string, vi: string, en: string, level: number, make: () => string]>).map(([name, vi, en, level, make], i): PageSpec => ({
  slug: `trace-lines-${i + 1}-${name}`, vi: `Tập tô nét: ${vi}`, en: `Trace the lines: ${en}`, level, body: make(),
}));

const counts = {
  'tracing-lines': writePages('tracing-lines', linePages),
  'tracing-numbers': writePages('tracing-numbers', numberPages),
  'tracing-letters-vi': writePages('tracing-letters-vi', vietnamesePages),
  'tracing-letters-en': writePages('tracing-letters-en', englishPages),
  'tracing-handwriting-vi': writePages('tracing-handwriting-vi', [...handwritingLetterPages, ...handwritingWordPages]),
};
console.log(counts);
