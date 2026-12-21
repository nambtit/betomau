// Vector PDF writer for sheet SVGs:
//
//   sheetsToPdf(svgStrings, { widthMm, heightMm }) -> Promise<Blob>   (application/pdf, PDF 1.4)
//
// Each string is a complete SVG document; its root viewBox is stretched onto one page of widthMm x heightMm,
// one page per string, in order. Shapes become PDF path operators (no rasterising), so pages stay sharp at
// any zoom. Content streams are Flate-compressed when CompressionStream exists and stored plain otherwise.
//
// Supported: svg (nested, viewBox, preserveAspectRatio, viewport clipping), g, a, path (every command,
// absolute and relative, arcs as cubic Beziers), rect (rounded), circle, ellipse, line, polyline, polygon;
// the transform attribute; inherited fill, stroke, stroke-width, stroke-linecap, stroke-linejoin,
// stroke-miterlimit, stroke-dasharray, stroke-dashoffset, fill-rule, color, visibility, plus display="none",
// all as attributes or inline style declarations (inline style wins). Colors: #rgb, #rgba, #rrggbb,
// #rrggbbaa, rgb(), rgba(), hsl(), hsla(), CSS color names, currentColor, transparent, none. Opacity, text,
// images, gradients, patterns, markers, masks, clip paths and filters are ignored, never thrown on.

/** Paper size of every page of a PDF, in millimetres. */
interface PageSize {
  widthMm: number;
  heightMm: number;
}

// A 2D affine matrix [a b c d e f], as in SVG and PDF.
type Matrix = [number, number, number, number, number, number];
// A color as [r, g, b], each 0 to 255.
type Rgb = readonly number[];
// A viewBox as [x, y, width, height].
type ViewBox = [number, number, number, number];

const PT_PER_MM = 72 / 25.4;
// Control point distance for a quarter circle of radius 1 drawn as one cubic Bezier.
const KAPPA = 0.5522847498307936;
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

// ---------- numbers ----------

const NUMBER_PATTERN = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const POWERS = [1, 10, 100, 1000, 1e4, 1e5, 1e6];

// Returns every number found in text, in order; [] for null or text without numbers.
function numbers(text: string | null | undefined): number[] {
  return (String(text ?? '').match(NUMBER_PATTERN) || []).map(Number);
}

// Formats a number for a PDF content stream with at most `decimals` decimals (0 to 6), without exponent
// notation, trailing zeros or a negative zero.
function fmt(value: number, decimals: number): string {
  const power = POWERS[decimals]!;
  const rounded = Math.round(value * power) / power;
  return rounded === 0 ? '0' : String(rounded);
}

const PX_PER_UNIT: Readonly<Record<string, number>> = { px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

// Parses an SVG length in user units. Percentages resolve against `reference`. Returns `fallback` when the
// text is missing, malformed or uses a relative font unit.
function parseLength<F extends number | undefined>(text: string | null | undefined, reference: number, fallback: F): number | F {
  if (text == null) return fallback;
  const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(%|[a-zA-Z]*)\s*$/.exec(text);
  if (!match) return fallback;
  const value = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  if (unit === '') return value;
  if (unit === '%') return (value * reference) / 100;
  return unit in PX_PER_UNIT ? value * PX_PER_UNIT[unit]! : fallback;
}

// ---------- matrices ([a b c d e f], as in SVG and PDF) ----------

// Returns the matrix that applies `inner` first, then `outer`.
function multiply(outer: Matrix, inner: Matrix): Matrix {
  const [a, b, c, d, e, f] = outer;
  const [a2, b2, c2, d2, e2, f2] = inner;
  return [a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2, a * e2 + c * f2 + e, b * e2 + d * f2 + f];
}

const TRANSFORM_PATTERN = /\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)\s*,?/y;

// Parses an SVG transform list into one matrix. Returns null for a missing, empty or malformed list (a
// malformed list is ignored, as browsers do), so null always means "no transform".
function parseTransform(text: string | null): Matrix | null {
  if (!text || !text.trim()) return null;
  let matrix = IDENTITY;
  let index = 0;
  while (index < text.length) {
    TRANSFORM_PATTERN.lastIndex = index;
    const match = TRANSFORM_PATTERN.exec(text);
    if (!match) {
      if (text.slice(index).trim()) return null;
      break;
    }
    index = TRANSFORM_PATTERN.lastIndex;
    const values = numbers(match[2]);
    const count = values.length;
    const radians = ((values[0] ?? 0) * Math.PI) / 180;
    let next: Matrix;
    switch (match[1]) {
      case 'matrix':
        if (count !== 6) return null;
        next = [values[0]!, values[1]!, values[2]!, values[3]!, values[4]!, values[5]!];
        break;
      case 'translate':
        if (count !== 1 && count !== 2) return null;
        next = [1, 0, 0, 1, values[0]!, values[1] ?? 0];
        break;
      case 'scale':
        if (count !== 1 && count !== 2) return null;
        next = [values[0]!, 0, 0, values[1] ?? values[0]!, 0, 0];
        break;
      case 'rotate': {
        if (count !== 1 && count !== 3) return null;
        const cos = Math.cos(radians);
        const sin = Math.sin(radians);
        const [, cx = 0, cy = 0] = values;
        next = [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
        break;
      }
      case 'skewX':
        if (count !== 1) return null;
        next = [1, 0, Math.tan(radians), 1, 0, 0];
        break;
      default:
        if (count !== 1) return null;
        next = [1, Math.tan(radians), 0, 1, 0, 0];
    }
    matrix = multiply(matrix, next);
  }
  return matrix;
}

// ---------- colors ----------

// CSS named colors as "name hex" pairs.
const NAMED_COLORS = new Map(('aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff '
  + 'beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a '
  + 'burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed '
  + 'cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b '
  + 'darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f '
  + 'darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f '
  + 'darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 '
  + 'deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 '
  + 'floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 '
  + 'goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 '
  + 'indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 '
  + 'lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff '
  + 'lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 '
  + 'lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 '
  + 'lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff '
  + 'maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db '
  + 'mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc '
  + 'mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 '
  + 'navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 '
  + 'orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee '
  + 'palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd '
  + 'powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 '
  + 'saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d '
  + 'silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa '
  + 'springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 '
  + 'turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 '
  + 'yellowgreen 9acd32').split(' ').reduce<Array<[string, string]>>((pairs, word, i, words) => (i % 2 ? pairs : pairs.concat([[word, words[i + 1]!]])), []));

const CURRENT_COLOR = 'currentColor';

// A parsed paint: a color, null when nothing is painted, or CURRENT_COLOR for the inherited "color".
type Paint = Rgb | null | typeof CURRENT_COLOR;

// Converts a hue (degrees) and saturation and lightness (0 to 1) to [r, g, b] in 0 to 255.
function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return 255 * (lightness - chroma / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [channel(0), channel(8), channel(4)];
}

// Parses a CSS color into [r, g, b] (0 to 255). Returns null for a fully transparent color, CURRENT_COLOR
// for "currentColor" and undefined for anything unparseable. Alpha other than 0 is ignored.
function parseColor(text: string): Paint | undefined {
  const value = text.trim().toLowerCase();
  if (value === 'transparent') return null;
  if (value === 'currentcolor') return CURRENT_COLOR;
  if (value[0] === '#') {
    const hex = value.slice(1);
    if (!/^[0-9a-f]+$/.test(hex)) return undefined;
    if (hex.length === 3 || hex.length === 4) {
      const rgba = [...hex].map(digit => parseInt(digit + digit, 16));
      return rgba[3] === 0 ? null : rgba.slice(0, 3);
    }
    if (hex.length === 6 || hex.length === 8) {
      const rgba = hex.match(/../g)!.map(pair => parseInt(pair, 16));
      return rgba[3] === 0 ? null : rgba.slice(0, 3);
    }
    return undefined;
  }
  const functional = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(value);
  if (functional) {
    const parts = functional[2]!.trim().split(/\s*[,/]\s*|\s+/);
    if (parts.length < 3 || parts.length > 4) return undefined;
    const values = parts.map(part => parseFloat(part));
    if (values.some(Number.isNaN)) return undefined;
    const alphaPart = parts[3];
    const alpha = alphaPart === undefined ? 1 : values[3]! / (alphaPart.endsWith('%') ? 100 : 1);
    if (alpha <= 0) return null;
    const clamp = (channel: number): number => Math.max(0, Math.min(255, channel));
    if (functional[1]!.startsWith('rgb')) {
      return values.slice(0, 3).map((channel, i) => clamp(parts[i]!.endsWith('%') ? channel * 2.55 : channel));
    }
    const hue = ((values[0]! * (parts[0]!.endsWith('turn') ? 360 : 1)) % 360 + 360) % 360;
    const fraction = (n: number): number => Math.max(0, Math.min(1, n / 100));
    return hslToRgb(hue, fraction(values[1]!), fraction(values[2]!)).map(clamp);
  }
  const hex = NAMED_COLORS.get(value);
  return hex ? hex.match(/../g)!.map(pair => parseInt(pair, 16)) : undefined;
}

// Parses an SVG paint: null for "none" (or a paint server without a usable fallback color), otherwise as
// parseColor. Returns undefined when invalid.
function parsePaint(text: string): Paint | undefined {
  const value = text.trim();
  if (value === 'none') return null;
  const reference = /^url\([^)]*\)\s*(.*)$/i.exec(value);
  if (reference) return reference[1] ? parsePaint(reference[1]) ?? null : null;
  return parseColor(value);
}

// ---------- styles ----------

const STYLE_PROPERTIES = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-dasharray', 'stroke-dashoffset', 'fill-rule', 'color', 'visibility', 'display', 'overflow'] as const;
type StyleProperty = typeof STYLE_PROPERTIES[number];
const STYLE_PROPERTY_NAMES: readonly string[] = STYLE_PROPERTIES;
const isStyleProperty = (name: string): name is StyleProperty => STYLE_PROPERTY_NAMES.includes(name);

type Linecap = 'butt' | 'round' | 'square';
type Linejoin = 'miter' | 'round' | 'bevel' | 'miter-clip' | 'arcs';

// The inherited properties, with parsed values.
interface InheritedStyle {
  fill: Paint;
  stroke: Paint;
  'stroke-width': number;
  'stroke-linecap': Linecap;
  'stroke-linejoin': Linejoin;
  'stroke-miterlimit': number;
  'stroke-dasharray': number[] | null;
  'stroke-dashoffset': number;
  'fill-rule': 'nonzero' | 'evenodd';
  color: Rgb | null;
  visibility: 'visible' | 'hidden' | 'collapse';
}

// The style of one element: inherited properties plus its own (not inherited) display and overflow.
interface Style extends InheritedStyle {
  display: string;
  overflow: string;
}

// Initial values of the inherited properties, as SVG defines them.
const INITIAL_STYLE: InheritedStyle = {
  fill: [0, 0, 0],
  stroke: null,
  'stroke-width': 1,
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': 4,
  'stroke-dasharray': null,
  'stroke-dashoffset': 0,
  'fill-rule': 'nonzero',
  color: [0, 0, 0],
  visibility: 'visible',
};

// The size of the viewport percentage lengths resolve against; diagonal is the reference for lengths that
// are neither horizontal nor vertical.
interface Viewport {
  width: number;
  height: number;
  diagonal: number;
}

// Returns the declared style values of an element in cascade order: presentation attributes first, then
// inline style declarations, so a later entry overrides an earlier one. "!important" is dropped.
function declarations(element: Element): Array<[StyleProperty, string]> {
  const entries: Array<[StyleProperty, string]> = [];
  for (const name of STYLE_PROPERTIES) {
    const value = element.getAttribute(name);
    if (value !== null) entries.push([name, value]);
  }
  const styleText = element.getAttribute('style');
  if (styleText) {
    for (const declaration of styleText.split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 0) continue;
      const name = declaration.slice(0, colon).trim().toLowerCase();
      if (isStyleProperty(name)) entries.push([name, declaration.slice(colon + 1).replace(/!\s*important/i, '').trim()]);
    }
  }
  return entries;
}

// Parsers of one declared (trimmed) value per property. Each returns undefined when the value is invalid,
// so the property keeps its earlier value.
const PROPERTY_PARSERS: { [Name in StyleProperty]: (value: string, viewport: Viewport) => Style[Name] | undefined } = {
  fill: value => parsePaint(value),
  stroke: value => parsePaint(value),
  color: value => {
    const color = parseColor(value);
    return color === CURRENT_COLOR ? undefined : color;
  },
  'stroke-width': (value, viewport) => {
    const width = parseLength(value, viewport.diagonal, undefined);
    return width !== undefined && width >= 0 ? width : undefined;
  },
  'stroke-linecap': value => (value === 'butt' || value === 'round' || value === 'square' ? value : undefined),
  'stroke-linejoin': value => (value === 'miter' || value === 'round' || value === 'bevel' || value === 'miter-clip' || value === 'arcs'
    ? value : undefined),
  'stroke-miterlimit': value => {
    const limit = Number(value);
    return value && limit >= 1 ? limit : undefined;
  },
  'stroke-dasharray': (value, viewport) => {
    if (value === 'none') return null;
    const lengths = value.split(/[\s,]+/).filter(Boolean).map(part => parseLength(part, viewport.diagonal, undefined));
    if (!lengths.length || !lengths.every((length): length is number => length !== undefined && length >= 0)) return undefined;
    if (!lengths.some(length => length > 0)) return null;
    return lengths.length % 2 ? lengths.concat(lengths) : lengths;
  },
  'stroke-dashoffset': (value, viewport) => parseLength(value, viewport.diagonal, undefined),
  'fill-rule': value => (value === 'nonzero' || value === 'evenodd' ? value : undefined),
  visibility: value => (value === 'visible' || value === 'hidden' || value === 'collapse' ? value : undefined),
  display: value => value,
  overflow: value => value,
};

// Parses one declared value into `style`; an invalid value leaves the property unchanged.
function applyProperty<Name extends StyleProperty>(style: Style, name: Name, text: string, viewport: Viewport): void {
  const value = PROPERTY_PARSERS[name](text.trim(), viewport);
  if (value !== undefined) style[name] = value;
}

// Returns the style of an element: its parent's inherited values overridden by its own valid
// declarations. "display" and "overflow" are kept too but are not inherited.
function computeStyle(element: Element, parentStyle: InheritedStyle, viewport: Viewport): Style {
  const style: Style = { ...parentStyle, display: 'inline', overflow: 'hidden' };
  for (const [name, text] of declarations(element)) {
    if (text === 'inherit') continue;
    applyProperty(style, name, text, viewport);
  }
  return style;
}

// Returns the paint color as [r, g, b] in 0 to 255, or null when nothing is painted.
function resolvePaint(paint: Paint, style: Style): Rgb | null {
  return paint === CURRENT_COLOR ? style.color : paint;
}

// ---------- content stream ----------

// Creates an empty content stream writer. `state` mirrors the PDF graphics state so that only changed
// values are written; `ctm` maps the current user space to page points and sets coordinate precision.
// The PDF graphics state values the writer tracks. width starts as a number so the first stroke always
// writes its width.
interface GraphicsState {
  fill: string;
  stroke: string;
  width: number | string;
  cap: number;
  join: number;
  miter: number;
  dash: string;
}

// What save() keeps and restore() brings back.
interface SavedContent {
  ctm: Matrix;
  decimals: number;
  state: GraphicsState;
}

interface Content extends SavedContent {
  lines: string[];
  stack: SavedContent[];
}

function createContent(): Content {
  return {
    lines: [],
    ctm: IDENTITY,
    decimals: 1,
    state: { fill: '0 g', stroke: '0 G', width: 1, cap: 0, join: 0, miter: 10, dash: '[] 0' },
    stack: [],
  };
}

function save(content: Content): void {
  content.lines.push('q');
  content.stack.push({ ctm: content.ctm, decimals: content.decimals, state: { ...content.state } });
}

function restore(content: Content): void {
  content.lines.push('Q');
  Object.assign(content, content.stack.pop());
}

// Appends `matrix` to the current transformation. Coordinates are then written with enough decimals for a
// resolution of 0.1 pt or finer on the page, so rounding moves a point by at most 0.02 mm.
function concat(content: Content, matrix: Matrix): void {
  const [a, b, c, d, e, f] = matrix;
  content.lines.push(`${fmt(a, 6)} ${fmt(b, 6)} ${fmt(c, 6)} ${fmt(d, 6)} ${fmt(e, 4)} ${fmt(f, 4)} cm`);
  content.ctm = multiply(content.ctm, matrix);
  const [ca, cb, cc, cd] = content.ctm;
  const scale = Math.sqrt(Math.abs(ca * cd - cb * cc));
  content.decimals = Math.max(0, Math.min(6, Math.ceil(Math.log10(scale * 10))));
}

// Returns a PDF color operator for [r, g, b] (0 to 255): gray when all channels match, RGB otherwise.
function colorOperator(rgb: Rgb, stroking: boolean): string {
  const [r, g, b] = rgb.map(channel => fmt(channel / 255, 3));
  if (r === g && g === b) return `${r} ${stroking ? 'G' : 'g'}`;
  return `${r} ${g} ${b} ${stroking ? 'RG' : 'rg'}`;
}

// Writes `operator` when the graphics state value under `key` differs from `value`.
function setState<Key extends keyof GraphicsState>(content: Content, key: Key, value: GraphicsState[Key], operator: string): void {
  if (content.state[key] === value) return;
  content.state[key] = value;
  content.lines.push(operator);
}

const CAPS: Record<Linecap, number> = { butt: 0, round: 1, square: 2 };
const JOINS: Record<Linejoin, number> = { miter: 0, 'miter-clip': 0, arcs: 0, round: 1, bevel: 2 };

function setStrokeState(content: Content, rgb: Rgb, style: Style): void {
  const color = colorOperator(rgb, true);
  setState(content, 'stroke', color, color);
  const width = fmt(style['stroke-width'], 3);
  setState(content, 'width', width, `${width} w`);
  const cap = CAPS[style['stroke-linecap']];
  setState(content, 'cap', cap, `${cap} J`);
  const join = JOINS[style['stroke-linejoin']];
  setState(content, 'join', join, `${join} j`);
  if (join === 0) setState(content, 'miter', style['stroke-miterlimit'], `${fmt(style['stroke-miterlimit'], 3)} M`);
  const lengths = style['stroke-dasharray'];
  const dash = lengths ? `[${lengths.map(length => fmt(length, 3)).join(' ')}] ${fmt(style['stroke-dashoffset'], 3)}` : '[] 0';
  setState(content, 'dash', dash, `${dash} d`);
}

// ---------- geometry ----------

// Creates a path builder writing PDF path operators with `decimals` decimals. A segment drawn after a
// close starts a new subpath at the closed subpath's start, as SVG requires. A line that ends where it
// starts (after rounding) is dropped unless it directly follows a move-to, where it may be a lone dot.
// `segments` counts drawn segments, so a path of lone move-tos can be skipped.
interface PathBuilder {
  lines: string[];
  segments: number;
  moveTo(x: number, y: number): void;
  beforeSegment(): void;
  lineTo(x: number, y: number): void;
  curveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  close(startX: number, startY: number): void;
}

function createPath(decimals: number): PathBuilder {
  const lines: string[] = [];
  let pendingMove: [number, number] | null = null;
  let current = '';
  let afterMove = false;
  const n = (value: number): string => fmt(value, decimals);
  const path: PathBuilder = {
    lines,
    segments: 0,
    moveTo(x, y) {
      pendingMove = null;
      current = `${n(x)} ${n(y)}`;
      afterMove = true;
      lines.push(`${current} m`);
    },
    beforeSegment() {
      if (pendingMove) path.moveTo(pendingMove[0], pendingMove[1]);
      path.segments++;
    },
    lineTo(x, y) {
      const point = `${n(x)} ${n(y)}`;
      if (point === current && !afterMove && !pendingMove) return;
      path.beforeSegment();
      lines.push(`${point} l`);
      current = point;
      afterMove = false;
    },
    curveTo(x1, y1, x2, y2, x, y) {
      path.beforeSegment();
      current = `${n(x)} ${n(y)}`;
      afterMove = false;
      lines.push(`${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${current} c`);
    },
    close(startX, startY) {
      path.segments++;
      lines.push('h');
      pendingMove = [startX, startY];
    },
  };
  return path;
}

// Appends an SVG elliptical arc from (x1, y1) to (x2, y2) as cubic Beziers of at most 90 degrees each,
// following the SVG endpoint-to-center conversion (radii are scaled up when too small, a zero radius
// gives a straight line, equal endpoints draw nothing).
function arcTo(path: PathBuilder, x1: number, y1: number, rx: number, ry: number, angle: number, largeArc: number, sweep: number,
  x2: number, y2: number): void {
  if (x1 === x2 && y1 === y2) return;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) {
    path.lineTo(x2, y2);
    return;
  }
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const rxx = rx * rx;
  const ryy = ry * ry;
  const numerator = rxx * ryy - rxx * y1p * y1p - ryy * x1p * x1p;
  const denominator = rxx * y1p * y1p + ryy * x1p * x1p;
  let factor = Math.sqrt(Math.max(0, numerator / denominator));
  if (largeArc === sweep) factor = -factor;
  const cxp = (factor * rx * y1p) / ry;
  const cyp = (-factor * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const vectorAngle = (ux: number, uy: number, vx: number, vy: number): number => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const start = vectorAngle(1, 0, ux, uy);
  let sweepAngle = vectorAngle(ux, uy, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && sweepAngle > 0) sweepAngle -= 2 * Math.PI;
  else if (sweep && sweepAngle < 0) sweepAngle += 2 * Math.PI;
  const count = Math.max(1, Math.ceil(Math.abs(sweepAngle) / (Math.PI / 2) - 1e-7));
  const step = sweepAngle / count;
  const handle = (4 / 3) * Math.tan(step / 4);
  const toUser = (unitX: number, unitY: number): [number, number] => [cx + cos * rx * unitX - sin * ry * unitY, cy + sin * rx * unitX + cos * ry * unitY];
  for (let i = 0; i < count; i++) {
    const from = start + i * step;
    const to = from + step;
    const [c1x, c1y] = toUser(Math.cos(from) - handle * Math.sin(from), Math.sin(from) + handle * Math.cos(from));
    const [c2x, c2y] = toUser(Math.cos(to) + handle * Math.sin(to), Math.sin(to) - handle * Math.cos(to));
    const [x, y] = i === count - 1 ? [x2, y2] : toUser(Math.cos(to), Math.sin(to));
    path.curveTo(c1x, c1y, c2x, c2y, x, y);
  }
}

const ARGUMENT_COUNTS: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
const COMMAND_TOKEN = /[\s,]*([MmLlHhVvCcSsQqTtAaZz])/y;
const NUMBER_TOKEN = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
const FLAG_TOKEN = /[\s,]*([01])/y;

// Traces SVG path data into `path`. Like browsers, it draws everything up to the first error and
// ignores the rest; data not starting with a move-to draws nothing.
function tracePathData(data: string, path: PathBuilder): void {
  let index = 0;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let controlX = 0;
  let controlY = 0;
  let previous = '';
  // Reads one argument group. Returns the values, null when no group starts here, or false on an error.
  const readGroup = (count: number, isArc: boolean): number[] | null | false => {
    const values: number[] = [];
    let position = index;
    for (let i = 0; i < count; i++) {
      const token = isArc && (i === 3 || i === 4) ? FLAG_TOKEN : NUMBER_TOKEN;
      token.lastIndex = position;
      const match = token.exec(data);
      if (!match) return i === 0 ? null : false;
      values.push(Number(match[1]!));
      position = token.lastIndex;
    }
    index = position;
    return values;
  };
  for (;;) {
    COMMAND_TOKEN.lastIndex = index;
    const commandMatch = COMMAND_TOKEN.exec(data);
    if (!commandMatch) return;
    index = COMMAND_TOKEN.lastIndex;
    let command = commandMatch[1]!;
    if (!previous && command !== 'M' && command !== 'm') return;
    let lower = command.toLowerCase();
    if (lower === 'z') {
      path.close(startX, startY);
      x = startX;
      y = startY;
      previous = 'z';
      continue;
    }
    for (let first = true; ; first = false) {
      const values = readGroup(ARGUMENT_COUNTS[lower]!, lower === 'a');
      if (values === false || (values === null && first)) return;
      if (values === null) break;
      const relative = command === lower;
      const offsetX = relative ? x : 0;
      const offsetY = relative ? y : 0;
      switch (lower) {
        case 'm':
          x = values[0]! + offsetX;
          y = values[1]! + offsetY;
          startX = x;
          startY = y;
          path.moveTo(x, y);
          // Further pairs after a move-to are line-tos.
          command = relative ? 'l' : 'L';
          lower = 'l';
          break;
        case 'l':
          x = values[0]! + offsetX;
          y = values[1]! + offsetY;
          path.lineTo(x, y);
          break;
        case 'h':
          x = values[0]! + offsetX;
          path.lineTo(x, y);
          break;
        case 'v':
          y = values[0]! + offsetY;
          path.lineTo(x, y);
          break;
        case 'c':
        case 's': {
          let x1: number;
          let y1: number;
          let rest = values;
          if (lower === 'c') {
            x1 = values[0]! + offsetX;
            y1 = values[1]! + offsetY;
            rest = values.slice(2);
          } else {
            const smooth = previous === 'c' || previous === 's';
            x1 = smooth ? 2 * x - controlX : x;
            y1 = smooth ? 2 * y - controlY : y;
          }
          controlX = rest[0]! + offsetX;
          controlY = rest[1]! + offsetY;
          const endX = rest[2]! + offsetX;
          const endY = rest[3]! + offsetY;
          path.curveTo(x1, y1, controlX, controlY, endX, endY);
          x = endX;
          y = endY;
          break;
        }
        case 'q':
        case 't': {
          let endX: number;
          let endY: number;
          if (lower === 'q') {
            controlX = values[0]! + offsetX;
            controlY = values[1]! + offsetY;
            endX = values[2]! + offsetX;
            endY = values[3]! + offsetY;
          } else {
            const smooth = previous === 'q' || previous === 't';
            controlX = smooth ? 2 * x - controlX : x;
            controlY = smooth ? 2 * y - controlY : y;
            endX = values[0]! + offsetX;
            endY = values[1]! + offsetY;
          }
          path.curveTo(x + (2 / 3) * (controlX - x), y + (2 / 3) * (controlY - y),
            endX + (2 / 3) * (controlX - endX), endY + (2 / 3) * (controlY - endY), endX, endY);
          x = endX;
          y = endY;
          break;
        }
        default: {
          const endX = values[5]! + offsetX;
          const endY = values[6]! + offsetY;
          arcTo(path, x, y, values[0]!, values[1]!, values[2]!, values[3]!, values[4]!, endX, endY);
          x = endX;
          y = endY;
        }
      }
      previous = lower;
    }
  }
}

// Appends an ellipse starting at its rightmost point and running toward positive y, as SVG draws it.
function traceEllipse(path: PathBuilder, cx: number, cy: number, rx: number, ry: number): void {
  const kx = KAPPA * rx;
  const ky = KAPPA * ry;
  path.moveTo(cx + rx, cy);
  path.curveTo(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry);
  path.curveTo(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy);
  path.curveTo(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry);
  path.curveTo(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy);
  path.close(cx + rx, cy);
}

// Appends a rectangle, rounded when rx and ry are positive, starting at the top edge after the top left
// corner and running clockwise on screen, as SVG draws it. Zero-length straight edges are skipped.
function traceRect(path: PathBuilder, x: number, y: number, width: number, height: number, rx: number, ry: number): void {
  const right = x + width;
  const bottom = y + height;
  const kx = KAPPA * rx;
  const ky = KAPPA * ry;
  const edge = (toX: number, toY: number, fromX: number, fromY: number): void => {
    if (toX !== fromX || toY !== fromY) path.lineTo(toX, toY);
  };
  path.moveTo(x + rx, y);
  edge(right - rx, y, x + rx, y);
  if (rx) path.curveTo(right - rx + kx, y, right, y + ry - ky, right, y + ry);
  edge(right, bottom - ry, right, y + ry);
  if (rx) path.curveTo(right, bottom - ry + ky, right - rx + kx, bottom, right - rx, bottom);
  edge(x + rx, bottom, right - rx, bottom);
  if (rx) path.curveTo(x + rx - kx, bottom, x, bottom - ry + ky, x, bottom - ry);
  edge(x, y + ry, x, bottom - ry);
  if (rx) path.curveTo(x, y + ry - ky, x + rx - kx, y, x + rx, y);
  path.close(x + rx, y);
}

// Resolves the two radii of a rect or ellipse: a missing, invalid or negative radius takes the other's
// value ("auto"); rect radii are clamped to half the size. Returns [rx, ry].
function radii(element: Element, viewport: Viewport, maxX: number, maxY: number): [number, number] {
  let rx = parseLength(element.getAttribute('rx'), viewport.width, -1);
  let ry = parseLength(element.getAttribute('ry'), viewport.height, -1);
  if (rx < 0) rx = ry;
  if (ry < 0) ry = rx;
  return [Math.max(0, Math.min(rx, maxX)), Math.max(0, Math.min(ry, maxY))];
}

// Traces the geometry of a basic shape or path into a new path builder. Returns null when the shape has
// nothing to draw (missing or non-positive size, empty data).
function shapePath(element: Element, tag: string, viewport: Viewport, decimals: number): PathBuilder | null {
  const path = createPath(decimals);
  const length = (name: string, reference: number): number => parseLength(element.getAttribute(name), reference, 0);
  switch (tag) {
    case 'path':
      tracePathData(element.getAttribute('d') || '', path);
      break;
    case 'rect': {
      const width = length('width', viewport.width);
      const height = length('height', viewport.height);
      if (width <= 0 || height <= 0) return null;
      const [rx, ry] = radii(element, viewport, width / 2, height / 2);
      traceRect(path, length('x', viewport.width), length('y', viewport.height), width, height, rx && ry ? rx : 0, rx && ry ? ry : 0);
      break;
    }
    case 'circle': {
      const r = length('r', viewport.diagonal);
      if (r <= 0) return null;
      traceEllipse(path, length('cx', viewport.width), length('cy', viewport.height), r, r);
      break;
    }
    case 'ellipse': {
      const [rx, ry] = radii(element, viewport, Infinity, Infinity);
      if (rx <= 0 || ry <= 0) return null;
      traceEllipse(path, length('cx', viewport.width), length('cy', viewport.height), rx, ry);
      break;
    }
    case 'line':
      path.moveTo(length('x1', viewport.width), length('y1', viewport.height));
      path.lineTo(length('x2', viewport.width), length('y2', viewport.height));
      break;
    default: {
      const values = numbers(element.getAttribute('points'));
      for (let i = 0; i + 1 < values.length; i += 2) {
        if (i === 0) path.moveTo(values[0]!, values[1]!);
        else path.lineTo(values[i]!, values[i + 1]!);
      }
      if (tag === 'polygon' && values.length >= 4) path.close(values[0]!, values[1]!);
    }
  }
  return path.segments ? path : null;
}

// ---------- rendering ----------

const SHAPE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const ALIGNMENTS = /^x(Min|Mid|Max)Y(Min|Mid|Max)$/;

// Returns the matrix mapping a viewBox onto the viewport rectangle (x, y, width, height) under a
// preserveAspectRatio value (default "xMidYMid meet").
function viewBoxMatrix(viewBox: ViewBox, aspectText: string | null, x: number, y: number, width: number, height: number): Matrix {
  const words = (aspectText || '').trim().split(/\s+/).filter(word => word !== 'defer');
  const firstWord = words[0];
  const align = firstWord === 'none' || (firstWord !== undefined && ALIGNMENTS.test(firstWord)) ? firstWord : 'xMidYMid';
  let scaleX = width / viewBox[2];
  let scaleY = height / viewBox[3];
  let translateX = x;
  let translateY = y;
  if (align !== 'none') {
    const scale = words[1] === 'slice' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    scaleX = scale;
    scaleY = scale;
    const [, alignX = '', alignY = ''] = ALIGNMENTS.exec(align)!;
    const share: Readonly<Record<string, number>> = { Min: 0, Mid: 0.5, Max: 1 };
    translateX += (width - viewBox[2] * scale) * share[alignX]!;
    translateY += (height - viewBox[3] * scale) * share[alignY]!;
  }
  return [scaleX, 0, 0, scaleY, translateX - viewBox[0] * scaleX, translateY - viewBox[1] * scaleY];
}

// Describes a viewport size for resolving percentage lengths.
function viewportOf(width: number, height: number): Viewport {
  return { width, height, diagonal: Math.sqrt((width * width + height * height) / 2) };
}

// Parses a viewBox into [x, y, width, height]. Returns null when absent or malformed, false when its
// size is zero or negative (which disables rendering of the element).
function parseViewBox(text: string | null): ViewBox | null | false {
  const values = numbers(text);
  if (values.length !== 4) return null;
  const [x = 0, y = 0, width = 0, height = 0] = values;
  return width > 0 && height > 0 ? [x, y, width, height] : false;
}

// Renders an <svg> element's children into the viewport rectangle (x, y, width, height) of the current
// user space, clipped to that rectangle unless overflow is visible.
function renderViewport(element: Element, style: Style, x: number, y: number, width: number, height: number, content: Content): void {
  if (!(width > 0 && height > 0)) return;
  const viewBox = parseViewBox(element.getAttribute('viewBox'));
  if (viewBox === false) return;
  save(content);
  if (style.overflow !== 'visible' && style.overflow !== 'auto') {
    const n = (value: number): string => fmt(value, content.decimals);
    content.lines.push(`${n(x)} ${n(y)} ${n(width)} ${n(height)} re W n`);
  }
  if (viewBox) concat(content, viewBoxMatrix(viewBox, element.getAttribute('preserveAspectRatio'), x, y, width, height));
  else if (x || y) concat(content, [1, 0, 0, 1, x, y]);
  const viewport = viewBox ? viewportOf(viewBox[2], viewBox[3]) : viewportOf(width, height);
  renderChildren(element, style, viewport, content);
  restore(content);
}

function renderChildren(parentElement: Element, style: Style, viewport: Viewport, content: Content): void {
  for (const child of parentElement.children) renderElement(child, style, viewport, content);
}

// Renders one element and its subtree. Elements that are not rendered graphics (defs, text, image, use,
// unknown names) are skipped with their subtree.
function renderElement(element: Element, parentStyle: Style, viewport: Viewport, content: Content): void {
  const tag = element.localName;
  const isShape = SHAPE_TAGS.has(tag);
  if (!isShape && tag !== 'g' && tag !== 'a' && tag !== 'svg') return;
  const style = computeStyle(element, parentStyle, viewport);
  if (style.display === 'none') return;
  if (tag === 'svg') {
    const x = parseLength(element.getAttribute('x'), viewport.width, 0);
    const y = parseLength(element.getAttribute('y'), viewport.height, 0);
    const width = parseLength(element.getAttribute('width') ?? '100%', viewport.width, viewport.width);
    const height = parseLength(element.getAttribute('height') ?? '100%', viewport.height, viewport.height);
    renderViewport(element, style, x, y, width, height, content);
    return;
  }
  const matrix = parseTransform(element.getAttribute('transform'));
  if (matrix && Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]) < 1e-12) return;
  if (matrix) {
    save(content);
    concat(content, matrix);
  }
  if (isShape) paintShape(element, tag, style, viewport, content);
  else renderChildren(element, style, viewport, content);
  if (matrix) restore(content);
}

// Fills then strokes a shape, as SVG paints it, with one PDF painting operator.
function paintShape(element: Element, tag: string, style: Style, viewport: Viewport, content: Content): void {
  if (style.visibility !== 'visible') return;
  const fillColor = tag === 'line' ? null : resolvePaint(style.fill, style);
  const strokeColor = style['stroke-width'] > 0 ? resolvePaint(style.stroke, style) : null;
  if (!fillColor && !strokeColor) return;
  const path = shapePath(element, tag, viewport, content.decimals);
  if (!path) return;
  if (fillColor) {
    const color = colorOperator(fillColor, false);
    setState(content, 'fill', color, color);
  }
  if (strokeColor) setStrokeState(content, strokeColor, style);
  const evenOdd = style['fill-rule'] === 'evenodd' ? '*' : '';
  const operator = fillColor ? (strokeColor ? `B${evenOdd}` : `f${evenOdd}`) : 'S';
  content.lines.push(path.lines.join('\n'), operator);
}

// Returns the content stream text drawing one sheet onto a page of widthPt x heightPt points. The root
// viewBox fills the page (a missing one is read as tenths of a millimetre).
function renderSheet(svgText: string, widthPt: number, heightPt: number): string {
  const svgDocument = new DOMParser().parseFromString(String(svgText), 'image/svg+xml');
  const rootElement: Element | null = svgDocument.documentElement;
  if (svgDocument.getElementsByTagName('parsererror').length || !rootElement || rootElement.localName !== 'svg') {
    throw new Error('Sheet SVG could not be parsed');
  }
  const content = createContent();
  concat(content, [1, 0, 0, -1, 0, heightPt]);
  const viewBox = parseViewBox(rootElement.getAttribute('viewBox'));
  if (viewBox === false) return content.lines.join('\n');
  const userBox: ViewBox = viewBox || [0, 0, (widthPt / PT_PER_MM) * 10, (heightPt / PT_PER_MM) * 10];
  concat(content, viewBoxMatrix(userBox, rootElement.getAttribute('preserveAspectRatio'), 0, 0, widthPt, heightPt));
  const viewport = viewportOf(userBox[2], userBox[3]);
  const style = computeStyle(rootElement, INITIAL_STYLE, viewport);
  if (style.display !== 'none') renderChildren(rootElement, style, viewport, content);
  return content.lines.join('\n');
}

// ---------- PDF file ----------

// Compresses bytes into a zlib stream (the PDF FlateDecode format). Returns null when the browser has no
// CompressionStream.
async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream !== 'function') return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Builds a PDF 1.4 file with one vector page per SVG string. Rejects with an Error when there are no
// strings, the paper size is not positive or a string is not a parseable SVG document.
export async function sheetsToPdf(svgStrings: Iterable<string>, { widthMm, heightMm }: Partial<PageSize> = {}): Promise<Blob> {
  if (!(widthMm && widthMm > 0 && heightMm && heightMm > 0)) throw new Error('widthMm and heightMm must be positive numbers');
  const svgTexts = Array.from(svgStrings ?? []);
  if (!svgTexts.length) throw new Error('No sheets to put in the PDF');
  const widthPt = widthMm * PT_PER_MM;
  const heightPt = heightMm * PT_PER_MM;
  const encoder = new TextEncoder();
  const chunks: Array<Uint8Array<ArrayBuffer>> = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array<ArrayBuffer>): void => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dictionary: string, stream?: Uint8Array<ArrayBuffer>): void => {
    offsets[id] = length;
    push(`${id} 0 obj\n${dictionary}\n`);
    if (stream) {
      push('stream\n');
      push(stream);
      push('\nendstream\n');
    }
    push('endobj\n');
  };

  push('%PDF-1.4\n');
  push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const pageIds = svgTexts.map((_, i) => 3 + i * 2);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const mediaBox = `[0 0 ${fmt(widthPt, 4)} ${fmt(heightPt, 4)}]`;
  for (const [i, svgText] of svgTexts.entries()) {
    const plain = encoder.encode(renderSheet(svgText, widthPt, heightPt));
    const compressed = await deflate(plain);
    const pageId = pageIds[i]!;
    object(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox ${mediaBox} /Resources << >> /Contents ${pageId + 1} 0 R >>`);
    if (compressed) object(pageId + 1, `<< /Length ${compressed.length} /Filter /FlateDecode >>`, compressed);
    else object(pageId + 1, `<< /Length ${plain.length} >>`, plain);
  }
  const size = 3 + pageIds.length * 2;
  const xref = length;
  push(`xref\n0 ${size}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
