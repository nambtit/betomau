// Single-stroke ("centerline") lettering for tracing: every glyph is a list of pen strokes in writing order,
// so text can be drawn as one solid, dashed or dotted line per stroke, with start points for start dots and
// stroke-order numbers. Two styles:
// - "print": ball-and-stick letters A-Z, a-z, digits 0-9 and . , ! ? - ' ( ) : on a grid with cap line
//   y=0, x-height y=50, baseline y=100, descender y=150 (y points down).
// - "cursive": Vietnamese primary-school handwriting (lowercase, upright, even strokes) on an "o li" grid of
//   20 units per li: tall letters reach y=0 (5 li), x-height y=60 (2 li), baseline y=100, loops below reach
//   y=160. Letters of one word join; text outside the lowercase alphabet falls back to print.
// Any base letter takes the Vietnamese marks (breve, circumflex, horn) and tones (acute, grave, hook above,
// tilde, dot below) as separate strokes with a clear gap above or below the letter; a tone beside a
// circumflex sits to its upper right, as in Vietnamese type. Source is ASCII only.
// Exports layout(text, options) and covers(text, style); see layout() below. Pure computation: no DOM, no
// globals, so it runs in browsers and in Node alike.

/** Lettering style: ball-and-stick print letters or joined Vietnamese school cursive. */
export type StrokeStyle = 'print' | 'cursive';

type Point = [number, number];

const rad = (deg: number): number => (deg * Math.PI) / 180;

// ---------- stroke builder ----------
// A stroke is { segs: [{ p0, c1, c2, p1, line }] } of cubic Beziers (lines flagged so they print as L) or
// { dot: [x, y] } for a dot such as the one on i. Strokes flagged `mark` are diacritics.

interface Segment {
  p0: Point;
  c1: Point;
  c2: Point;
  p1: Point;
  line?: boolean | undefined;
}

interface PathStroke {
  segs: Segment[];
  dot?: undefined;
  mark?: boolean;
  join?: boolean;
}

interface DotStroke {
  dot: Point;
  segs?: undefined;
  mark?: boolean;
  join?: boolean;
}

type Stroke = PathStroke | DotStroke;

interface StrokeBuilder {
  segs: Segment[];
  dot?: undefined;
  L(px: number, py: number): StrokeBuilder;
  H(px: number): StrokeBuilder;
  V(py: number): StrokeBuilder;
  C(x1: number, y1: number, x2: number, y2: number, px: number, py: number): StrokeBuilder;
  A(cx: number, cy: number, rx: number, ry: number, from: number, to: number): StrokeBuilder;
  Q(points: readonly Point[]): StrokeBuilder;
}

// Chainable builder: S(x, y).L(x, y).H(x).V(y).C(x1, y1, x2, y2, x, y).A(cx, cy, rx, ry, fromDeg, toDeg).
// A() draws an elliptic arc with angles measured clockwise on screen (y down); it joins the current point
// with a line when the arc does not start there. Q(points) continues with a smooth spline through points.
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
    Q(points) {
      const all = [cur, ...points];
      for (let i = 0; i < all.length - 1; i++) {
        const p0 = all[Math.max(0, i - 1)]!, p1 = all[i]!, p2 = all[i + 1]!, p3 = all[Math.min(all.length - 1, i + 2)]!;
        api.C(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
      return api;
    },
  };
  return api;
}
const SA = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): StrokeBuilder =>
  S(cx + rx * Math.cos(rad(from)), cy + ry * Math.sin(rad(from))).A(cx, cy, rx, ry, from, to);
// Smooth stroke through the points (Catmull-Rom spline as cubic Beziers).
const smooth = (points: readonly [Point, ...Point[]]): StrokeBuilder => S(...points[0]).Q(points.slice(1));
const dot = (x: number, y: number): DotStroke => ({ dot: [x, y] });
const plain = (stroke: Stroke): Stroke => (stroke.dot ? { dot: stroke.dot } : { segs: stroke.segs });

function mapStroke(stroke: Stroke, fn: (p: Point) => Point): Stroke {
  if (stroke.dot) return { ...stroke, dot: fn(stroke.dot) };
  return { ...stroke, segs: stroke.segs.map(seg => ({ p0: fn(seg.p0), c1: fn(seg.c1), c2: fn(seg.c2), p1: fn(seg.p1), line: seg.line })) };
}
const shift = (strokes: readonly Stroke[], dx: number, dy = 0): Stroke[] => strokes.map(stroke => mapStroke(stroke, p => [p[0] + dx, p[1] + dy]));

function bezierPoint(seg: Segment, t: number): Point {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * seg.p0[0] + b * seg.c1[0] + c * seg.c2[0] + d * seg.p1[0],
    a * seg.p0[1] + b * seg.c1[1] + c * seg.c2[1] + d * seg.p1[1]];
}

function samples(segs: readonly Segment[], perSeg: number): Point[] {
  const pts: Point[] = [];
  segs.forEach((seg, i) => {
    for (let k = i ? 1 : 0; k <= perSeg; k++) pts.push(bezierPoint(seg, k / perSeg));
  });
  return pts;
}

interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function boundsOf(strokes: readonly Stroke[]): Bounds {
  const pts = strokes.flatMap(stroke => (stroke.dot ? [stroke.dot] : samples(stroke.segs, 12)));
  if (!pts.length) return { x0: 0, x1: 0, y0: 100, y1: 100 };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

const unit = (a: Point, b: Point): Point => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
};
function startTangent(seg: Segment): Point {
  for (const p of [seg.c1, seg.c2, seg.p1]) if (Math.hypot(p[0] - seg.p0[0], p[1] - seg.p0[1]) > 1e-6) return unit(seg.p0, p);
  return [1, 0];
}
function endTangent(seg: Segment): Point {
  for (const p of [seg.c2, seg.c1, seg.p0]) if (Math.hypot(p[0] - seg.p1[0], p[1] - seg.p1[1]) > 1e-6) return unit(p, seg.p1);
  return [1, 0];
}

// ---------- print glyphs ----------
// Each entry returns the strokes of one glyph in writing order.

type GlyphStrokes = () => Stroke[];

const arch = (x0: number, x1: number): StrokeBuilder => {
  const w = x1 - x0, xm = (x0 + x1) / 2;
  return S(x0, 70).C(x0, 57, x0 + w * 0.2, 50, xm, 50).C(x1 - w * 0.2, 50, x1, 57, x1, 70).V(100);
};
const bowlBack = (): StrokeBuilder => SA(32, 75, 26, 25, -15, -375);
const bowlForward = (): StrokeBuilder => SA(34, 75, 26, 25, 195, 555);

const print = {
  A: () => [S(42, 0).L(4, 100), S(42, 0).L(80, 100), S(18, 64).L(66, 64)],
  B: () => [S(8, 0).V(100), S(8, 0).H(44).A(44, 24, 24, 24, -90, 90).H(8), S(8, 48).H(46).A(46, 74, 26, 26, -90, 90).H(8)],
  C: () => [SA(52, 50, 46, 50, -42, -318)],
  D: () => [S(8, 0).V(100), S(8, 0).H(34).A(34, 50, 50, 50, -90, 90).H(8)],
  E: () => [S(8, 0).V(100), S(8, 0).H(70), S(8, 50).H(62), S(8, 100).H(70)],
  F: () => [S(8, 0).V(100), S(8, 0).H(70), S(8, 50).H(62)],
  G: () => [SA(52, 50, 46, 50, -42, -340).V(56).H(62)],
  H: () => [S(8, 0).V(100), S(80, 0).V(100), S(8, 50).H(80)],
  I: () => [S(36, 0).V(100), S(12, 0).H(60), S(12, 100).H(60)],
  J: () => [S(62, 0).V(66).A(36, 66, 26, 34, 0, 165)],
  K: () => [S(8, 0).V(100), S(72, 0).L(10, 56).L(76, 100)],
  L: () => [S(8, 0).V(100).H(66)],
  M: () => [S(8, 0).V(100), S(8, 0).L(50, 72).L(92, 0).V(100)],
  N: () => [S(8, 0).V(100), S(8, 0).L(80, 100).V(0)],
  O: () => [SA(50, 50, 46, 50, -80, -440)],
  P: () => [S(8, 0).V(100), S(8, 0).H(42).A(42, 27, 27, 27, -90, 90).H(8)],
  Q: (): Stroke[] => [...print.O(), S(60, 72).L(94, 106)],
  R: (): Stroke[] => [...print.P(), S(40, 54).L(76, 100)],
  S: () => [SA(48, 25, 36, 25, -30, -270).A(48, 75, 40, 25, -90, 150)],
  T: () => [S(4, 0).H(84), S(44, 0).V(100)],
  U: () => [S(8, 0).V(62).A(44, 62, 36, 38, 180, 0).V(0)],
  V: () => [S(4, 0).L(44, 100).L(84, 0)],
  W: () => [S(2, 0).L(26, 100).L(55, 24).L(84, 100).L(108, 0)],
  X: () => [S(6, 0).L(80, 100), S(80, 0).L(6, 100)],
  Y: () => [S(4, 0).L(44, 52), S(84, 0).L(44, 52).V(100)],
  Z: () => [S(8, 0).H(78).L(6, 100).H(80)],
  '\u0110': (): Stroke[] => [...print.D(), S(-6, 50).H(32)],

  a: () => [bowlBack(), S(58, 50).V(100)],
  b: () => [S(8, 0).V(100), bowlForward()],
  c: () => [SA(32, 75, 26, 25, -40, -320)],
  d: () => [bowlBack(), S(58, 0).V(100)],
  e: () => [S(8, 75).H(56).A(32, 75, 24, 25, 0, -320)],
  f: () => [S(52, 8).C(48, 3, 42, 0, 36, 0).C(26, 0, 20, 8, 20, 20).V(100), S(4, 50).H(42)],
  g: () => [bowlBack(), S(58, 50).V(122).C(58, 140, 46, 150, 32, 150).C(20, 150, 12, 146, 8, 140)],
  h: () => [S(8, 0).V(100), arch(8, 56)],
  i: () => [S(20, 50).V(100), dot(20, 26)],
  j: () => [S(36, 50).V(122).C(36, 140, 28, 150, 16, 150).C(10, 150, 4, 148, 0, 144), dot(36, 26)],
  k: () => [S(8, 0).V(100), S(52, 50).L(10, 78).L(56, 100)],
  l: () => [S(20, 0).V(100)],
  m: () => [S(8, 50).V(100), arch(8, 46), arch(46, 84)],
  n: () => [S(8, 50).V(100), arch(8, 56)],
  o: () => [SA(30, 75, 26, 25, -80, -440)],
  p: () => [S(8, 50).V(150), bowlForward()],
  q: () => [bowlBack(), S(58, 50).V(150)],
  r: () => [S(8, 50).V(100), S(8, 70).C(8, 57, 18, 50, 30, 50).C(38, 50, 45, 52, 50, 56)],
  s: () => [SA(30, 62.5, 20, 12.5, -30, -270).A(30, 87.5, 23, 12.5, -90, 150)],
  t: () => [S(24, 14).V(86).C(24, 95, 30, 100, 38, 100).C(42, 100, 46, 99, 50, 96), S(6, 50).H(46)],
  u: () => [S(8, 50).V(78).C(8, 91, 18, 100, 32, 100).C(44, 100, 56, 92, 56, 78), S(56, 50).V(100)],
  v: () => [S(4, 50).L(30, 100).L(56, 50)],
  w: () => [S(2, 50).L(18, 100).L(38, 58).L(58, 100).L(74, 50)],
  x: () => [S(6, 50).L(54, 100), S(54, 50).L(6, 100)],
  y: () => [S(6, 50).L(35, 100), S(58, 50).L(12, 150)],
  z: () => [S(8, 50).H(54).L(6, 100).H(56)],
  '\u0111': (): Stroke[] => [...print.d(), S(42, 24).H(74)],

  0: () => [SA(32, 50, 30, 50, -80, -440)],
  1: () => [S(12, 24).L(40, 0).V(100)],
  2: () => [SA(34, 28, 27, 28, -160, 45).L(6, 100).H(68)],
  3: () => [S(8, 14).C(14, 4, 24, 0, 33, 0).C(48, 0, 58, 10, 58, 24).C(58, 38, 46, 48, 30, 48)
    .C(48, 48, 62, 58, 62, 74).C(62, 90, 50, 100, 34, 100).C(22, 100, 12, 96, 6, 88)],
  4: () => [S(50, 0).L(4, 68).H(72), S(50, 0).V(100)],
  5: () => [S(14, 0).L(10, 46).C(18, 40, 26, 38, 34, 38).A(34, 69, 31, 31, -90, 140), S(14, 0).H(62)],
  6: () => [S(58, 8).C(50, 2, 43, 0, 36, 0).C(16, 0, 6, 28, 6, 70).A(35, 70, 29, 30, 180, -180)],
  7: () => [S(6, 0).H(66).L(22, 100)],
  8: () => [S(54, 12).C(48, 3, 42, 0, 33, 0).C(20, 0, 10, 9, 10, 23).C(10, 37, 22, 43, 33, 48)
    .C(46, 54, 60, 62, 60, 76).C(60, 91, 48, 100, 33, 100).C(18, 100, 6, 91, 6, 76).C(6, 62, 20, 54, 33, 48)
    .C(44, 43, 56, 36, 56, 23).C(56, 19, 55, 15, 54, 12)],
  9: () => [SA(32, 28, 28, 28, 0, -360).V(100)],

  '.': () => [dot(6, 96)],
  ',': () => [S(8, 90).C(8, 100, 6, 108, 0, 116)],
  ':': () => [dot(6, 52), dot(6, 96)],
  '!': () => [S(6, 0).V(70), dot(6, 96)],
  '?': () => [S(4, 22).C(4, 8, 16, 0, 30, 0).C(44, 0, 54, 9, 54, 23).C(54, 37, 42, 42, 34, 48)
    .C(30, 51, 30, 56, 30, 68), dot(30, 96)],
  '-': () => [S(4, 64).H(42)],
  '\'': () => [S(6, 0).V(28)],
  '(': () => [S(30, -6).C(4, 22, 4, 92, 30, 120)],
  ')': () => [S(4, -6).C(30, 22, 30, 92, 4, 120)],
};
// The print glyphs looked up by character; undefined for a character the style cannot draw.
const printGlyphs: Partial<Record<string, GlyphStrokes>> = print;

// Body width of the dotless i and j, used when a tone mark replaces their dot.
const dotless: Partial<Record<string, GlyphStrokes>> = { i: () => [S(20, 50).V(100)], j: () => print.j().slice(0, 1) };

// ---------- cursive glyphs ----------
// Each entry returns { strokes, entry, exit, anchor }: entry is where a joining stroke from the previous
// letter lands (the start of a lead-in stroke, or the left side of an oval), exit the end of the last body
// stroke, anchor the x the marks center on. y: top of tall letters 0, x-height 60, baseline 100.
// `touch` marks letters whose entry sits on an oval that the previous letter's exit touches without a
// joining stroke; `stem` is the x of the right stem that a horn attaches to.
// A composed glyph (any style) has at least its strokes; `fallback` marks a print glyph standing in for a
// cursive one.
interface Glyph {
  strokes: Stroke[];
  entry?: Point;
  exit?: Point | null;
  anchor?: number;
  touch?: boolean;
  stem?: number;
  fallback?: boolean;
}

// Stroke helpers in cursive units. The oval ("net cong kin") is 34 wide and 40 tall on the x-height band.
const OVAL_CX = 20;
const oval = (): StrokeBuilder => SA(OVAL_CX, 80, 17, 20, -55, -415);
// Continues a stem at x down to a rounded bottom and a hook ending on the second line (y=80) to the right.
const hookDown = (stroke: StrokeBuilder, x: number): StrokeBuilder =>
  stroke.V(84).C(x, 95, x + 6, 100, x + 12, 100).C(x + 19, 100, x + 24, 92, x + 26, 80);
// Lead-in upstroke ("net hat") from the second line at x0 to the top point.
const leadIn = (x0: number, top: Point): StrokeBuilder => S(x0, 80).L(...top);
// Tall upper loop ("net khuyet xuoi") from the second line, crossing its own stem at the x-height, down
// to the given y on a stem at x=11.
const upperLoop = (bottom: number): StrokeBuilder =>
  smooth([[0, 80], [11, 60], [21, 40], [26, 22], [24, 7], [17, 0], [11, 6], [10.5, 22]]).V(bottom);
// Hump ("net moc hai dau") leaving a stem at x0 from y0, over the x-height, down a stem at x1 with a hook.
const hump = (x0: number, y0: number, x1: number, hook = true): StrokeBuilder => {
  const stroke = S(x0, y0).C(x0 + 2, 70, x0 + (x1 - x0) * 0.3, 60, (x0 + x1) / 2, 60).C(x1 - (x1 - x0) * 0.2, 60, x1, 64, x1, 72);
  return hook ? hookDown(stroke, x1) : stroke.V(100);
};
// Lower loop ("net khuyet nguoc") down a stem at x from the x-height, crossing back at the baseline.
const lowerLoop = (x: number): StrokeBuilder =>
  S(x, 60).V(138).Q([[x - 3, 155], [x - 8, 160], [x - 13, 156], [x - 13, 145], [x - 8, 124], [x, 102], [x + 8, 89], [x + 16, 82]]);
// Small knot ("net that") at the top right that ends heading right on the x-height.
const knot = (stroke: StrokeBuilder, x: number): StrokeBuilder =>
  stroke.Q([[x, 66], [x - 5, 59], [x - 9, 62], [x - 5, 67], [x + 3, 65], [x + 11, 61]]);

const cursive = {
  a: (): Glyph => ({ strokes: [oval(), hookDown(S(37, 60), 37)], entry: [3, 80], touch: true, exit: [63, 80], anchor: OVAL_CX }),
  b: (): Glyph => ({ strokes: [knot(upperLoop(88).C(10.5, 96, 15, 100, 22, 100).C(31, 100, 36, 90, 36, 76), 36)],
    entry: [0, 80], exit: [47, 61], anchor: 20 }),
  c: (): Glyph => ({ strokes: [S(33, 69).C(36, 64, 33, 59, 27, 60).C(12, 61, 3, 70, 3, 82).C(3, 94, 11, 100, 20, 100).C(28, 100, 33, 95, 36, 88)],
    entry: [3, 80], touch: true, exit: [36, 88], anchor: 19 }),
  d: (): Glyph => ({ strokes: [oval(), hookDown(S(37, 20), 37)], entry: [3, 80], touch: true, exit: [63, 80], anchor: OVAL_CX }),
  e: (): Glyph => ({ strokes: [smooth([[2, 86], [16, 82], [28, 72], [29, 63], [21, 60], [11, 64], [6, 76], [8, 92], [18, 100], [28, 99], [35, 90]])],
    entry: [2, 86], exit: [35, 90], anchor: 18 }),
  g: (): Glyph => ({ strokes: [oval(), lowerLoop(37)], entry: [3, 80], touch: true, exit: [53, 82], anchor: OVAL_CX }),
  h: (): Glyph => ({ strokes: [upperLoop(100), hump(10.5, 86, 40)], entry: [0, 80], exit: [66, 80], anchor: 25 }),
  i: (): Glyph => ({ strokes: [hookDown(leadIn(0, [14, 60]), 14), dot(14, 40)], entry: [0, 80], exit: [40, 80], anchor: 14 }),
  k: (): Glyph => ({ strokes: [upperLoop(100), hookDown(S(10.5, 86).Q([[16, 70], [26, 61], [35, 62], [36, 70], [28, 77], [20, 79]]).Q([[30, 79], [37, 84]]), 37)],
    entry: [0, 80], exit: [63, 80], anchor: 22 }),
  l: (): Glyph => ({ strokes: [hookDown(upperLoop(84), 10.5)], entry: [0, 80], exit: [36.5, 80], anchor: 14 }),
  m: (): Glyph => ({ strokes: [S(0, 70).C(1, 63, 5, 60, 9, 60).C(13, 60, 15, 64, 15, 70).V(100), hump(15, 86, 41, false), hump(41, 86, 67)],
    entry: [0, 70], exit: [93, 80], anchor: 45 }),
  n: (): Glyph => ({ strokes: [S(0, 70).C(1, 63, 5, 60, 9, 60).C(13, 60, 15, 64, 15, 70).V(100), hump(15, 86, 43)],
    entry: [0, 70], exit: [69, 80], anchor: 30 }),
  o: (): Glyph => ({ strokes: [SA(OVAL_CX, 80, 17, 20, -90, -440).C(31, 63, 27, 68, 23, 70)],
    entry: [3, 80], touch: true, exit: null, anchor: OVAL_CX }),
  p: (): Glyph => ({ strokes: [leadIn(0, [14, 60]).V(140), hump(14, 86, 42)], entry: [0, 80], exit: [68, 80], anchor: 28 }),
  q: (): Glyph => ({ strokes: [oval(), S(37, 60).V(140)], entry: [3, 80], touch: true, exit: null, anchor: OVAL_CX }),
  r: (): Glyph => ({ strokes: [hookDown(leadIn(0, [16, 55]).Q([[12, 60], [14, 65], [22, 63], [30, 60], [32, 66]]), 32)],
    entry: [0, 80], exit: [58, 80], anchor: 18 }),
  s: (): Glyph => ({ strokes: [leadIn(0, [16, 55]).Q([[26, 66], [30, 80], [27, 94], [17, 100], [8, 97], [7, 90], [13, 89], [16, 94]])],
    entry: [0, 80], exit: null, anchor: 16 }),
  t: (): Glyph => ({ strokes: [hookDown(leadIn(0, [16, 40]), 16), S(4, 60).H(32)], entry: [0, 80], exit: [42, 80], anchor: 16 }),
  u: (): Glyph => ({ strokes: [hookDown(leadIn(0, [14, 60]).V(84).C(14, 95, 20, 100, 28, 100).C(37, 100, 42, 92, 42, 80).V(60), 42)],
    entry: [0, 80], exit: [68, 80], anchor: 28, stem: 42 }),
  v: (): Glyph => ({ strokes: [knot(S(0, 70).C(1, 63, 5, 60, 9, 60).C(13, 60, 15, 64, 15, 70).V(84).C(15, 95, 21, 100, 28, 100).C(36, 100, 40, 90, 40, 76), 40)],
    entry: [0, 70], exit: [51, 61], anchor: 24 }),
  x: (): Glyph => ({ strokes: [S(2, 66).C(6, 60, 12, 59, 16, 61).C(22, 64, 25, 72, 25, 80).C(25, 92, 18, 100, 10, 100).C(5, 100, 2, 97, 1, 94),
    S(48, 66).C(44, 60, 38, 59, 34, 61).C(28, 64, 25, 72, 25, 80).C(25, 92, 32, 100, 40, 100).C(45, 100, 48, 97, 49, 94)],
    entry: [1, 80], touch: true, exit: [49, 94], anchor: 25 }),
  y: (): Glyph => ({ strokes: [leadIn(0, [14, 60]).V(84).C(14, 95, 20, 100, 28, 100).C(37, 100, 42, 92, 42, 80).V(60), lowerLoop(42)],
    entry: [0, 80], exit: [58, 82], anchor: 28, stem: 42 }),
  '\u0111': (): Glyph => {
    const d = cursive.d();
    return { ...d, strokes: [...d.strokes, S(28, 36).H(48)] };
  },
};
// The cursive glyphs looked up by character; undefined for a character outside the cursive alphabet.
const cursiveGlyphs: Partial<Record<string, () => Glyph>> = cursive;

// ---------- marks ----------
// Marks are drawn in a local frame centered on x=0 with their lowest point on y=0, k scales them.
type Vowel = 'breve' | 'circumflex';
type Tone = 'acute' | 'grave' | 'hook' | 'tilde';
type MarkName = Vowel | Tone | 'horn' | 'dotBelow';

const markShapes: Record<Vowel | Tone, (k: number) => StrokeBuilder> = {
  breve: k => S(-18 * k, -15 * k).C(-16 * k, 2 * k, 16 * k, 2 * k, 18 * k, -15 * k),
  circumflex: k => S(-18 * k, 0).L(0, -19 * k).L(18 * k, 0),
  acute: k => S(-7 * k, 0).L(9 * k, -19 * k),
  grave: k => S(-9 * k, -19 * k).L(7 * k, 0),
  hook: k => S(-8 * k, -15 * k).C(-7 * k, -23 * k, 8 * k, -24 * k, 8 * k, -15 * k).C(8 * k, -9 * k, 0, -10 * k, 0, -3 * k).V(0),
  tilde: k => S(-15 * k, -3 * k).C(-12 * k, -13 * k, -5 * k, -14 * k, 0, -8 * k).C(5 * k, -2 * k, 12 * k, -3 * k, 15 * k, -13 * k),
};
const markHeight: Record<Vowel | Tone, number> = { breve: 13, circumflex: 19, acute: 19, grave: 19, hook: 21, tilde: 11 };
const COMBINING: Readonly<Record<string, MarkName>> = {
  '\u0306': 'breve', '\u0302': 'circumflex', '\u031B': 'horn',
  '\u0301': 'acute', '\u0300': 'grave', '\u0309': 'hook', '\u0303': 'tilde', '\u0323': 'dotBelow',
};
const TONES: readonly string[] = ['acute', 'grave', 'hook', 'tilde'];
const isTone = (mark: string): mark is Tone => TONES.includes(mark);
const isVowel = (mark: string): mark is Vowel => mark === 'breve' || mark === 'circumflex';

function placeMark(name: Vowel | Tone, cx: number, bottom: number, k: number): Stroke {
  const stroke = markShapes[name](k);
  return { ...mapStroke(stroke, p => [p[0] + cx, p[1] + bottom]), mark: true };
}

// Horn strokes for o and u in both styles, attached at the top right of the body.
type HornMaker = (glyph: Glyph) => StrokeBuilder;
const horns: Record<StrokeStyle, Partial<Record<string, HornMaker>>> = {
  print: {
    O: () => S(90, 24).C(100, 23, 106, 15, 106, -1),
    U: () => S(82, 4).C(92, 4, 100, -2, 100, -16),
    o: () => S(52.5, 62.5).C(60, 62, 67, 57, 67, 45),
    u: () => S(57, 52).C(65, 52, 70, 47, 70, 37),
  },
  cursive: {
    o: g => S(g.anchor! + 15, 66).C(g.anchor! + 23, 66, g.anchor! + 29, 60, g.anchor! + 29, 48),
    u: g => S(g.stem! + 1, 64).C(g.stem! + 9, 64, g.stem! + 14, 58, g.stem! + 14, 46),
  },
};

// Gap in glyph units between the top (or bottom) of a letter's centerline and its nearest mark.
const MARK_GAP = 21;

// Composes a base letter and combining marks into strokes. Returns null when the base or a mark is unknown.
function compose(base: string, marks: readonly string[], style: StrokeStyle): Glyph | null {
  const upper = base !== base.toLowerCase();
  const k = upper ? 1 : 0.85;
  let glyph: Glyph;
  if (style === 'cursive') {
    const make = cursiveGlyphs[base];
    if (!make) return null;
    glyph = make();
  } else {
    const tone = marks.find(isTone);
    const make = (tone && dotless[base]) || printGlyphs[base];
    if (!make) return null;
    glyph = { strokes: make() };
  }
  let strokes = glyph.strokes.map(plain);
  const body = boundsOf(strokes);
  const cx = glyph.anchor ?? (body.x0 + body.x1) / 2;
  const top = style === 'cursive' ? Math.min(body.y0, 60) : body.y0;
  const bottom = base === 'y' || base === 'Y' ? 100 : body.y1;
  const added: Stroke[] = [];
  if (marks.includes('horn')) {
    const maker = horns[style === 'cursive' ? 'cursive' : 'print'][base];
    if (!maker) return null;
    strokes.push(plain(maker(glyph)));
  }
  const vowel = marks.find(isVowel);
  const tone = marks.find(isTone);
  if (marks.some(m => !COMBINING_NAMES.has(m))) return null;
  const markTop = top - MARK_GAP * k;
  if (vowel) {
    added.push(placeMark(vowel, cx, markTop, k));
    if (tone) {
      if (vowel === 'circumflex' && tone !== 'tilde') {
        added.push(placeMark(tone, cx + 31 * k, markTop - 11 * k, k * 0.9));
      } else {
        added.push(placeMark(tone, cx, markTop - (markHeight[vowel] + 9) * k, k));
      }
    }
  } else if (tone) {
    added.push(placeMark(tone, cx, markTop, k));
  }
  if (marks.includes('dotBelow')) {
    const dx = base === 'y' ? 14 : 0;
    added.push({ dot: [cx + dx, bottom + MARK_GAP * k + 2], mark: true });
  }
  strokes = [...strokes, ...added.map(stroke => ({ ...stroke, mark: true }))];
  return { ...glyph, strokes };
}
const COMBINING_NAMES: ReadonlySet<string> = new Set(Object.values(COMBINING));

// Resolves one character into glyph strokes, or null when the style cannot draw it.
const cache = new Map<string, Glyph | null>();
function glyphFor(ch: string, style: StrokeStyle): Glyph | null {
  const key = `${style}:${ch}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const [base = '', ...rest] = [...ch.normalize('NFD')];
  const marks = rest.map(m => COMBINING[m] ?? 'unknown');
  let glyph: Glyph | null = null;
  if (style === 'cursive' && cursiveGlyphs[base]) glyph = compose(base, marks, 'cursive');
  if (!glyph) glyph = marks.length ? compose(base, marks, 'print') : (printGlyphs[base] ? { strokes: printGlyphs[base]().map(plain) } : null);
  if (glyph && style === 'cursive' && !cursiveGlyphs[base]) glyph = { ...glyph, fallback: true };
  cache.set(key, glyph);
  return glyph;
}

// ---------- layout ----------

// Guide line positions of a style in glyph units, its default spacing, and the full extent used by the
// "full" metrics; li is the height of one handwriting grid row (cursive only).
interface StyleMetrics {
  cap: number;
  x: number;
  base: number;
  desc: number;
  letterSpacing: number;
  wordSpacing: number;
  fullTop: number;
  fullBottom: number;
  li?: number;
}

const STYLES: Record<StrokeStyle, StyleMetrics> = {
  print: { cap: 0, x: 50, base: 100, desc: 150, letterSpacing: 18, wordSpacing: 46, fullTop: -62, fullBottom: 150 },
  cursive: { cap: 0, x: 60, base: 100, desc: 160, letterSpacing: 4, wordSpacing: 50, fullTop: -50, fullBottom: 160, li: 20 },
};

const r2 = (n: number): number => Math.round(n * 100) / 100;
const roundPoint = (p: Point): Point => [r2(p[0]), r2(p[1])];
function pathData(segs: readonly Segment[]): string {
  const first = segs[0]!;
  let d = `M${r2(first.p0[0])} ${r2(first.p0[1])}`;
  for (const seg of segs) {
    d += seg.line ? ` L${r2(seg.p1[0])} ${r2(seg.p1[1])}`
      : ` C${r2(seg.c1[0])} ${r2(seg.c1[1])} ${r2(seg.c2[0])} ${r2(seg.c2[1])} ${r2(seg.p1[0])} ${r2(seg.p1[1])}`;
  }
  return d;
}
const dotPath = ([x, y]: Point): string => `M${r2(x - 0.5)} ${r2(y)} a0.5 0.5 0 1 0 1 0 a0.5 0.5 0 1 0 -1 0`;

function lengthOf(segs: readonly Segment[]): number {
  const pts = samples(segs, 24);
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!;
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return len;
}

// Splits segments into smooth pieces at corners sharper than 30 degrees.
function splitPieces(segs: readonly Segment[]): Segment[][] {
  const out: Segment[][] = [[segs[0]!]];
  for (let i = 1; i < segs.length; i++) {
    const a = endTangent(segs[i - 1]!), b = startTangent(segs[i]!);
    if (a[0] * b[0] + a[1] * b[1] < Math.cos(rad(30))) out.push([]);
    out[out.length - 1]!.push(segs[i]!);
  }
  return out;
}

// Direction of travel at a cursive glyph's exit point: the end tangent of the stroke ending there.
function exitDirection(strokes: readonly Stroke[], exit: Point): Point {
  for (const stroke of strokes) {
    if (stroke.dot) continue;
    const last = stroke.segs[stroke.segs.length - 1]!;
    if (Math.hypot(last.p1[0] - exit[0], last.p1[1] - exit[1]) < 1.5) return endTangent(last);
  }
  return [1, 0];
}

// A glyph placed on the line: its character, strokes and horizontal extent in glyph units.
interface PlacedGlyph {
  ch: string;
  strokes: Stroke[];
  x0: number;
  x1: number;
}

// Where the previous cursive glyph's pen left off; a fallback (or exit-less) glyph does not join on.
type Joint = { exit: Point; dir: Point; fallback: boolean | undefined } | { fallback: true };

// Places glyphs side by side in glyph units. Print glyphs sit letterSpacing apart; cursive letters of one
// word join: each letter is moved so its entry meets the previous letter's exit, and a connecting stroke
// bridges what is left of the gap.
function arrange(chars: readonly string[], style: StrokeStyle, letterSpacing: number, wordSpacing: number): PlacedGlyph[] {
  const placed: PlacedGlyph[] = [];
  let pen = 0;
  let prev: Joint | null = null;
  for (const ch of chars) {
    if (/\s/.test(ch)) {
      if (placed.length) pen += wordSpacing;
      prev = null;
      continue;
    }
    const glyph = glyphFor(ch, style);
    if (!glyph) continue;
    const bounds = boundsOf(glyph.strokes);
    let dx: number;
    let strokes: Stroke[];
    if (style === 'cursive' && !glyph.fallback && prev && !prev.fallback && glyph.entry) {
      const drop = glyph.entry[1] - prev.exit[1];
      dx = prev.exit[0] - glyph.entry[0] + (glyph.touch ? 4 : drop > 12 ? drop * 0.6 : 0);
      strokes = shift(glyph.strokes, dx);
      const from = prev.exit, to: Point = [glyph.entry[0] + dx, glyph.entry[1]];
      const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (!glyph.touch && dist > 1) {
        const inDir = startTangent(glyph.strokes[0]!.segs![0]!), k = dist * 0.45;
        const join = S(...from).C(from[0] + prev.dir[0] * k, from[1] + prev.dir[1] * k, to[0] - inDir[0] * k, to[1] - inDir[1] * k, ...to);
        strokes.unshift({ segs: join.segs, join: true });
      }
    } else {
      dx = pen - bounds.x0;
      strokes = shift(glyph.strokes, dx);
    }
    const right = bounds.x1 + dx;
    placed.push({ ch, strokes, x0: bounds.x0 + dx, x1: right });
    pen = Math.max(pen, right + letterSpacing);
    prev = glyph.exit ? { exit: [glyph.exit[0] + dx, glyph.exit[1]], dir: exitDirection(glyph.strokes, glyph.exit), fallback: glyph.fallback } : { fallback: true };
    if (style === 'cursive' && glyph.exit) pen = Math.max(pen, glyph.exit[0] + dx + letterSpacing);
  }
  return placed;
}

/** Options of layout(); see layout() for their meaning and defaults. */
interface LayoutOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  style?: StrokeStyle;
  align?: 'center' | 'left' | 'right';
  valign?: 'middle' | 'top' | 'bottom';
  strokeWidth?: number;
  scale?: number;
  baseline?: number;
  metrics?: 'ink' | 'full';
  letterSpacing?: number;
  wordSpacing?: number;
}

// A smooth piece of a laid-out stroke: path data, length, and its cubic Beziers as
// [x0, y0, c1x, c1y, c2x, c2y, x1, y1].
interface StrokePiece {
  d: string;
  length: number;
  segments: number[][];
}

// One pen stroke of a layout in page coordinates; see layout().
interface LaidOutStroke {
  d: string;
  length: number;
  start: Point;
  end: Point;
  dir: Point;
  glyph: number;
  order: number;
  mark: boolean;
  dot: boolean;
  join: boolean;
  pieces: StrokePiece[];
}

// The start of one numbered stroke: position, start direction, stroke number and glyph index.
interface StrokeStart {
  x: number;
  y: number;
  dir: Point;
  order: number;
  glyph: number;
}

// Guide line y values in page units; li (one handwriting grid row) for cursive only.
interface GuideLines {
  cap: number;
  x: number;
  base: number;
  desc: number;
  li?: number;
}

/** Result of layout(), in page coordinates; see layout(). */
export interface StrokeLayout {
  d: string;
  strokes: LaidOutStroke[];
  starts: StrokeStart[];
  glyphs: Array<{ char: string; x0: number; x1: number }>;
  scale: number;
  lines: GuideLines;
  bounds: { x: number; y: number; width: number; height: number };
}

// Lays out one line of text fitted into a box.
// options: { x, y, width, height } the box in page units (required); style 'print' (default) or 'cursive';
//   align 'center' (default), 'left' or 'right'; valign 'middle' (default), 'top' or 'bottom';
//   strokeWidth (page units, default 0) keeps the strokes' outer edges inside the box;
//   scale, a largest page units per glyph unit (cap height 100 glyph units); baseline, a fixed page y for
//   the baseline instead of vertical fitting; metrics 'ink' (default: fit the text's own extent, at least
//   cap line to baseline) or 'full' (fit the style's full extent, so lines of different text match in
//   size); letterSpacing and wordSpacing in glyph units.
// Returns { d, strokes, starts, glyphs, scale, lines, bounds } with page coordinates:
//   d: path data of every stroke (dots as tiny circles), to draw with fill="none" and round caps;
//   strokes: [{ d, length, start: [x, y], end, dir: [dx, dy] start direction, glyph (index into glyphs),
//     order (1-based stroke number within its glyph; 0 for joining strokes), mark (diacritic), dot,
//     join (stroke joining two cursive letters), pieces: [{ d, length, segments }] split at sharp corners,
//     segments as [x0, y0, c1x, c1y, c2x, c2y, x1, y1] cubic Beziers }];
//   starts: [{ x, y, dir, order, glyph }] one per numbered stroke, for start dots and stroke numbers;
//   glyphs: [{ char, x0, x1 }]; scale: page units per glyph unit;
//   lines: { cap, x, base, desc } guide line y values, plus li (one li in page units) for cursive;
//   bounds: { x, y, width, height } of the ink centerlines. An empty layout has d '' and no strokes.
export function layout(text: string, options: LayoutOptions = {}): StrokeLayout {
  const style = options.style === 'cursive' ? 'cursive' : 'print';
  const metrics = STYLES[style];
  const box = { x: options.x ?? 0, y: options.y ?? 0, width: options.width ?? 800, height: options.height ?? 200 };
  const sw = options.strokeWidth ?? 0;
  const chars = [...String(text ?? '').normalize('NFC')];
  const placed = arrange(chars, style, options.letterSpacing ?? metrics.letterSpacing, options.wordSpacing ?? metrics.wordSpacing);
  const all = placed.flatMap(p => p.strokes);
  const ink = all.length ? boundsOf(all) : { x0: 0, x1: 0, y0: metrics.cap, y1: metrics.base };
  const top = options.metrics === 'full' ? metrics.fullTop : Math.min(ink.y0, metrics.cap);
  const bottom = options.metrics === 'full' ? metrics.fullBottom : Math.max(ink.y1, metrics.base);
  const inkW = Math.max(1, ink.x1 - ink.x0);
  let scale = Math.min((box.width - sw) / inkW, (box.height - sw) / (bottom - top));
  if (options.scale) scale = Math.min(scale, options.scale);
  scale = Math.max(scale, 1e-6);
  const align = options.align ?? 'center';
  const left = align === 'left' ? box.x + sw / 2
    : align === 'right' ? box.x + box.width - sw / 2 - inkW * scale
      : box.x + (box.width - inkW * scale) / 2;
  const valign = options.valign ?? 'middle';
  const free = box.height - (bottom - top) * scale;
  const topY = valign === 'top' ? box.y + sw / 2 : valign === 'bottom' ? box.y + free - sw / 2 : box.y + free / 2;
  const baseline = options.baseline ?? topY + (metrics.base - top) * scale;
  const toPage = (p: Point): Point => [left + (p[0] - ink.x0) * scale, baseline + (p[1] - metrics.base) * scale];

  const strokes: LaidOutStroke[] = [];
  const starts: StrokeStart[] = [];
  const glyphs: StrokeLayout['glyphs'] = [];
  placed.forEach((g, gi) => {
    glyphs.push({ char: g.ch, x0: r2(toPage([g.x0, 0])[0]), x1: r2(toPage([g.x1, 0])[0]) });
    let order = 0;
    for (const raw of g.strokes) {
      const stroke = mapStroke(raw, toPage);
      if (stroke.dot) {
        order++;
        const p = roundPoint(stroke.dot);
        strokes.push({ d: dotPath(p), length: 0, start: p, end: p, dir: [0, 1], glyph: gi, order, mark: Boolean(raw.mark), dot: true, join: false, pieces: [] });
        starts.push({ x: p[0], y: p[1], dir: [0, 1], order, glyph: gi });
        continue;
      }
      const pieces = splitPieces(stroke.segs).map(segs => ({
        d: pathData(segs), length: r2(lengthOf(segs)),
        segments: segs.map(s => [s.p0, s.c1, s.c2, s.p1].flat().map(r2)),
      }));
      const join = Boolean(raw.join);
      if (!join) order++;
      const start = roundPoint(stroke.segs[0]!.p0), end = roundPoint(stroke.segs[stroke.segs.length - 1]!.p1);
      const dir = roundPoint(startTangent(stroke.segs[0]!));
      strokes.push({ d: pathData(stroke.segs), length: r2(pieces.reduce((s, p) => s + p.length, 0)), start, end, dir,
        glyph: gi, order: join ? 0 : order, mark: Boolean(raw.mark), dot: false, join, pieces });
      if (!join) starts.push({ x: start[0], y: start[1], dir, order, glyph: gi });
    }
  });
  const [bx0, by0] = toPage([ink.x0, ink.y0]);
  const [bx1, by1] = toPage([ink.x1, ink.y1]);
  const lines: GuideLines = { cap: r2(toPage([0, metrics.cap])[1]), x: r2(toPage([0, metrics.x])[1]), base: r2(baseline), desc: r2(toPage([0, metrics.desc])[1]) };
  if (metrics.li) lines.li = r2(metrics.li * scale);
  return {
    d: strokes.map(s => s.d).join(' '),
    strokes, starts, glyphs, scale: r2(scale * 1e4) / 1e4, lines,
    bounds: all.length ? { x: r2(bx0), y: r2(by0), width: r2(bx1 - bx0), height: r2(by1 - by0) } : { x: box.x, y: box.y, width: 0, height: 0 },
  };
}

// True when every non-space character of text can be drawn in the style (cursive falls back to print).
export function covers(text: string, style: StrokeStyle = 'print'): boolean {
  return [...String(text ?? '').normalize('NFC')].every(ch => /\s/.test(ch) || Boolean(glyphFor(ch, style === 'cursive' ? 'cursive' : 'print')));
}
