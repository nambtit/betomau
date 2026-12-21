// Photo to coloring page: turns a photo into the inner markup of an 800 x 800 coloring page, on the device.
// Exports toColoringPage(source, options) -> Promise<{ svg, regionCount }>.
// The pixel work (smoothing, subject cut-out, edges, regions) runs in a WebAssembly kernel read from
// window.BCB_PHOTO_WASM (base64) on first use; this module rasterizes the photo, picks and smooths the ink
// lines from the kernel's edge map, and turns the kernel's region map into SVG paths.

/** An image toColoringPage can read: a loaded image, a bitmap, a canvas or raw pixels. */
type PhotoSource = HTMLImageElement | ImageBitmap | HTMLCanvasElement | ImageData;

/** A rectangle in fractions (0..1) of a photo's width and height. */
export interface SubjectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Options of toColoringPage(); see toColoringPage() for their meaning and defaults. */
interface PhotoOptions {
  detail?: number;
  lineWeight?: number;
  scene?: boolean;
  subject?: SubjectBox | null;
}

/** A coloring page made from a photo: inner SVG markup for viewBox 0 0 800 800 and its colorable region count. */
export interface PhotoResult {
  svg: string;
  regionCount: number;
}

// The exports of the photo kernel (tools/photo/assembly). Pointers are byte offsets into `memory`.
interface PhotoKernel {
  memory: WebAssembly.Memory;
  alloc(size: number): number;
  reset(): void;
  paramsPtr(): number;
  infoPtr(): number;
  labelsPtr(): number;
  edgesPtr(): number;
  strengthPtr(): number;
  maskPtr(): number;
  blobsPtr(): number;
  analyze(rgba: number, width: number, height: number): number;
  finish(): number;
  regions(ink: number): number;
}

const KERNEL_FUNCTIONS = ['alloc', 'reset', 'paramsPtr', 'infoPtr', 'labelsPtr', 'edgesPtr', 'strengthPtr', 'maskPtr',
  'blobsPtr', 'analyze', 'finish', 'regions'] as const;

// True when a module's exports have the kernel's memory and functions.
function isPhotoKernel(exports: WebAssembly.Exports): exports is WebAssembly.Exports & PhotoKernel {
  return exports.memory instanceof WebAssembly.Memory && KERNEL_FUNCTIONS.every(name => typeof exports[name] === 'function');
}

// Detail level settings; see LEVELS.
interface Level {
  minDiameter: number;
  minSide: number;
  smoothing: number;
  tolerance: number;
  silhouette: number;
  spotMin: number;
  spotCount: number;
  edgeSigma: number;
  edgeHigh: number;
  edgeLow: number;
  lineMin: number;
  lineCount: number;
  gap: number;
  spacing: number;
}

const SIZE = 800;          // drawing space, units
const MARGIN = 40;         // empty border around the photo frame, units
const SUBJECT_MARGIN = 60; // empty border around an isolated subject, units
const WORK_SIDE = 800;     // longest side of the working raster, px
const INK = '#222';
const ELLIPSE_SUBJECT_FIT = 0.93; // shape fit (IoU) above which the subject outline becomes an ellipse
const ELLIPSE_LINE_FIT = 0.85;    // same for closed ink lines
const ELLIPSE_SPOT_FIT = 0.82;    // same for dark spots

// Per detail level, in drawing units unless noted: smallest region (inscribed diameter and side of an
// equal-area square), outline smoothing (Taubin passes at 1 px per unit, simplification tolerance,
// silhouette blur), dark spots (smallest diameter, count), edges (blur sigma, hysteresis thresholds in
// Lab step units) and ink lines (shortest, how many, gap bridged at line ends, spacing between lines).
const LEVELS: Readonly<Record<number, Level>> = {
  1: { minDiameter: 100, minSide: 110, smoothing: 120, tolerance: 4.5, silhouette: 28, spotMin: 14, spotCount: 3,
    edgeSigma: 4.5, edgeHigh: 30, edgeLow: 10, lineMin: 110, lineCount: 5, gap: 40, spacing: 26 },
  2: { minDiameter: 66, minSide: 76, smoothing: 90, tolerance: 3.5, silhouette: 18, spotMin: 12, spotCount: 5,
    edgeSigma: 3.5, edgeHigh: 22, edgeLow: 8, lineMin: 70, lineCount: 12, gap: 34, spacing: 22 },
  3: { minDiameter: 46, minSide: 54, smoothing: 70, tolerance: 2.8, silhouette: 13, spotMin: 10, spotCount: 8,
    edgeSigma: 2.6, edgeHigh: 16, edgeLow: 6, lineMin: 45, lineCount: 24, gap: 28, spacing: 18 },
};

let exportsPromise: Promise<PhotoKernel> | null = null;

/** Instantiates the kernel from the embedded base64 once; later calls share the same instance. */
function kernel(): Promise<PhotoKernel> {
  if (!exportsPromise) {
    exportsPromise = Promise.resolve().then(() => {
      if (typeof window.BCB_PHOTO_WASM !== 'string') throw new Error('photo-wasm.js is not loaded');
      const text = atob(window.BCB_PHOTO_WASM);
      const bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      return WebAssembly.instantiate(bytes, {});
    }).then(result => {
      const exports = result.instance.exports;
      if (!isPhotoKernel(exports)) throw new Error('the photo kernel lacks expected exports');
      return exports;
    });
    exportsPromise.catch(() => { exportsPromise = null; });
  }
  return exportsPromise;
}

// Something a canvas can draw and whose size can be read.
type Drawable = HTMLImageElement | HTMLVideoElement | ImageBitmap | HTMLCanvasElement;

function sourceSize(source: Drawable): { width: number; height: number } {
  const width = ('naturalWidth' in source && source.naturalWidth) || ('videoWidth' in source && source.videoWidth) || source.width;
  const height = ('naturalHeight' in source && source.naturalHeight) || ('videoHeight' in source && source.videoHeight) || source.height;
  return { width, height };
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** The 2D context of a canvas; throws when the browser cannot provide one (for example out of memory). */
function context2d(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', settings);
  if (!context) throw new Error('canvas 2D context is not available');
  return context;
}

const isImageData = (source: PhotoSource): source is ImageData => typeof ImageData !== 'undefined' && source instanceof ImageData;

/**
 * Draws the source into a raster whose longest side is WORK_SIDE px (aspect kept), halving step by step
 * so large photos are averaged rather than aliased. Transparent pixels become white.
 */
function rasterize(source: PhotoSource): ImageData {
  let drawable: Drawable;
  if (isImageData(source)) {
    drawable = makeCanvas(source.width, source.height);
    context2d(drawable).putImageData(source, 0, 0);
  } else {
    drawable = source;
  }
  const size = sourceSize(drawable);
  if (!size.width || !size.height) throw new Error('the image has no size');
  const scale = WORK_SIDE / Math.max(size.width, size.height);
  const width = Math.max(1, Math.round(size.width * scale));
  const height = Math.max(1, Math.round(size.height * scale));
  let curWidth = size.width;
  let curHeight = size.height;
  while (curWidth / 2 >= width * 1.5 && curHeight / 2 >= height * 1.5) {
    const halfWidth = Math.round(curWidth / 2);
    const halfHeight = Math.round(curHeight / 2);
    const half = makeCanvas(halfWidth, halfHeight);
    const halfContext = context2d(half);
    halfContext.imageSmoothingEnabled = true;
    halfContext.imageSmoothingQuality = 'high';
    halfContext.drawImage(drawable, 0, 0, curWidth, curHeight, 0, 0, halfWidth, halfHeight);
    drawable = half;
    curWidth = halfWidth;
    curHeight = halfHeight;
  }
  const canvas = makeCanvas(width, height);
  const context = context2d(canvas, { willReadFrequently: true });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(drawable, 0, 0, curWidth, curHeight, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

// ---------------------------------------------------------------------------------------------------
// Planar map: the crack edges between differently labelled pixels, split into chains at junctions.

const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

// A run of pixel corners [x0, y0, x1, y1, ...] between two junctions, or a closed loop. left and right are
// the labels on either side (-1 outside the map); corners are y * (width + 1) + x, directions index DX/DY.
interface Chain {
  points: number[];
  closed: boolean;
  left: number;
  right: number;
  startCorner: number;
  startDir: number;
  endCorner: number;
  endDir: number;
}

// The chains of a label map and, per label, its boundary loops as half-chain lists.
interface PlanarMap {
  chains: Chain[];
  loops: number[][][];
}

/**
 * Splits the boundaries of a label map (pixels outside the map count as label -1) into chains of pixel
 * corners running between junctions (corners where 3 or 4 boundary cracks meet) or forming closed loops.
 * Each chain knows the label on its left and right. Also returns, per label, its boundary loops as lists of
 * half-chains (chain * 2 + 0 = forward, chain * 2 + 1 = reversed) that keep the label on their left.
 */
function planarMap(labels: Int32Array, width: number, height: number, labelCount: number): PlanarMap {
  const W1 = width + 1;
  const hCount = width * (height + 1);
  const vCount = W1 * height;
  const active = new Uint8Array(hCount + vCount);
  function label(x: number, y: number): number {
    return x < 0 || y < 0 || x >= width || y >= height ? -1 : labels[y * width + x]!;
  }
  let x: number, y: number;
  for (y = 0; y <= height; y++) {
    for (x = 0; x < width; x++) active[y * width + x] = label(x, y - 1) !== label(x, y) ? 1 : 0;
  }
  for (y = 0; y < height; y++) {
    for (x = 0; x <= width; x++) active[hCount + y * W1 + x] = label(x - 1, y) !== label(x, y) ? 1 : 0;
  }
  function crackId(cx: number, cy: number, d: number): number {
    if (d === 0) return cx < width ? cy * width + cx : -1;
    if (d === 1) return cy < height ? hCount + cy * W1 + cx : -1;
    if (d === 2) return cx > 0 ? cy * width + cx - 1 : -1;
    return cy > 0 ? hCount + (cy - 1) * W1 + cx : -1;
  }
  function isActive(cx: number, cy: number, d: number): boolean {
    const id = crackId(cx, cy, d);
    return id >= 0 && active[id] === 1;
  }
  function leftLabel(cx: number, cy: number, d: number): number {
    if (d === 0) return label(cx, cy - 1);
    if (d === 1) return label(cx, cy);
    if (d === 2) return label(cx - 1, cy);
    return label(cx - 1, cy - 1);
  }
  function rightLabel(cx: number, cy: number, d: number): number {
    if (d === 0) return label(cx, cy);
    if (d === 1) return label(cx - 1, cy);
    if (d === 2) return label(cx - 1, cy - 1);
    return label(cx, cy - 1);
  }
  const junction = new Uint8Array(W1 * (height + 1));
  for (y = 0; y <= height; y++) {
    for (x = 0; x <= width; x++) {
      let degree = 0;
      for (let d = 0; d < 4; d++) if (isActive(x, y, d)) degree++;
      const imageCorner = (x === 0 || x === width) && (y === 0 || y === height);
      junction[y * W1 + x] = degree > 2 || (imageCorner && degree === 2) ? 1 : 0;
    }
  }

  const crackChain = new Int32Array(hCount + vCount).fill(-1);
  const chains: Chain[] = [];
  function walk(startX: number, startY: number, startDir: number): void {
    const id = chains.length;
    const points = [startX, startY];
    let cx = startX;
    let cy = startY;
    let dir = startDir;
    const startCorner = startY * W1 + startX;
    let closed = false;
    for (;;) {
      crackChain[crackId(cx, cy, dir)] = id;
      cx += DX[dir]!;
      cy += DY[dir]!;
      points.push(cx, cy);
      const corner = cy * W1 + cx;
      if (junction[corner]) break;
      if (corner === startCorner) { closed = true; break; }
      const back = (dir + 2) & 3;
      for (let k = 0; k < 4; k++) {
        if (k !== back && isActive(cx, cy, k)) { dir = k; break; }
      }
    }
    chains.push({
      points, closed,
      left: leftLabel(startX, startY, startDir), right: rightLabel(startX, startY, startDir),
      startCorner, startDir, endCorner: cy * W1 + cx, endDir: dir,
    });
  }
  for (y = 0; y <= height; y++) {
    for (x = 0; x <= width; x++) {
      if (!junction[y * W1 + x]) continue;
      for (let d2 = 0; d2 < 4; d2++) {
        const id = crackId(x, y, d2);
        if (id >= 0 && active[id] && crackChain[id]! < 0) walk(x, y, d2);
      }
    }
  }
  for (let h = 0; h < hCount; h++) {
    if (active[h] && crackChain[h]! < 0) walk(h % width, Math.floor(h / width), 0);
  }

  // Half-chains leaving each junction, keyed by corner * 4 + direction.
  const outgoing = new Map<number, number>();
  chains.forEach((chain, index) => {
    if (chain.closed) return;
    outgoing.set(chain.startCorner * 4 + chain.startDir, index * 2);
    outgoing.set(chain.endCorner * 4 + ((chain.endDir + 2) & 3), index * 2 + 1);
  });
  const loops: number[][][] = [];
  for (let l = 0; l < labelCount; l++) loops.push([]);
  const used = new Uint8Array(chains.length * 2);
  chains.forEach((chain, index) => {
    // Kept across loops: a corner with no turn continues to the half-chain found last.
    let next: number | undefined;
    for (let side = 0; side < 2; side++) {
      const owner = side === 0 ? chain.left : chain.right;
      const start = index * 2 + side;
      if (owner < 0 || used[start]) continue;
      if (chain.closed) {
        used[start] = 1;
        loops[owner]!.push([start]);
        continue;
      }
      const loop: number[] = [];
      let half: number | undefined = start;
      do {
        used[half] = 1;
        loop.push(half);
        const c = chains[half >> 1]!;
        const corner = (half & 1) ? c.startCorner : c.endCorner;
        const arrival = (half & 1) ? ((c.startDir + 2) & 3) : c.endDir;
        const cx = corner % W1;
        const cy = (corner - cx) / W1;
        const turns = [(arrival + 3) & 3, arrival, (arrival + 1) & 3];
        for (let t = 0; t < 3; t++) {
          if (isActive(cx, cy, turns[t]!)) { next = outgoing.get(corner * 4 + turns[t]!); break; }
        }
        half = next;
      } while (half !== undefined && half !== start && !used[half]);
      loops[owner]!.push(loop);
    }
  });
  return { chains, loops };
}

// ---------------------------------------------------------------------------------------------------
// Curve fitting

/** Taubin (lambda / mu) smoothing; removes pixel steps without shrinking. Open chains keep their ends. */
function taubin(points: readonly number[], closed: boolean, iterations: number): number[] {
  const n = points.length / 2;
  if (n < 3) return points.slice();
  let a = Float64Array.from(points);
  let b = new Float64Array(a.length);
  const factors = [0.5, -0.53];
  for (let it = 0; it < iterations; it++) {
    for (let f = 0; f < 2; f++) {
      const lambda = factors[f]!;
      for (let i = 0; i < n; i++) {
        if (!closed && (i === 0 || i === n - 1)) {
          b[2 * i] = a[2 * i]!;
          b[2 * i + 1] = a[2 * i + 1]!;
          continue;
        }
        const p = i === 0 ? n - 1 : i - 1;
        const q = i === n - 1 ? 0 : i + 1;
        b[2 * i] = a[2 * i]! + lambda * ((a[2 * p]! + a[2 * q]!) / 2 - a[2 * i]!);
        b[2 * i + 1] = a[2 * i + 1]! + lambda * ((a[2 * p + 1]! + a[2 * q + 1]!) / 2 - a[2 * i + 1]!);
      }
      const swap = a; a = b; b = swap;
    }
  }
  return Array.from(a);
}

/** Ramer-Douglas-Peucker on an open polyline [x0, y0, x1, y1, ...]; keeps both ends. */
function simplify(points: readonly number[], tolerance: number): number[] {
  const n = points.length / 2;
  if (n <= 2) return points.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack = [0, n - 1];
  const tol2 = tolerance * tolerance;
  while (stack.length) {
    const last = stack.pop()!;
    const first = stack.pop()!;
    const ax = points[2 * first]!, ay = points[2 * first + 1]!;
    const bx = points[2 * last]!, by = points[2 * last + 1]!;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let worst = -1, worstD = tol2;
    for (let i = first + 1; i < last; i++) {
      const px = points[2 * i]! - ax, py = points[2 * i + 1]! - ay;
      let d2: number;
      if (len2 === 0) d2 = px * px + py * py;
      else {
        const cross = px * dy - py * dx;
        d2 = cross * cross / len2;
      }
      if (d2 > worstD) { worstD = d2; worst = i; }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push(first, worst, worst, last);
    }
  }
  const out: number[] = [];
  for (let k = 0; k < n; k++) if (keep[k]) out.push(points[2 * k]!, points[2 * k + 1]!);
  return out;
}

/**
 * Fits cubic Bezier segments through the points (Catmull-Rom style tangents, a hard corner where the turn is
 * sharper than about 65 degrees). Returns [x0, y0, then 6 numbers per segment]. Closed input repeats no point.
 */
function bezier(points: readonly number[], closed: boolean): number[] {
  const n = points.length / 2;
  const out = [points[0]!, points[1]!];
  if (n < 2) return out;
  const segCount = closed ? n : n - 1;
  const tinX = new Float64Array(n), tinY = new Float64Array(n);
  const toutX = new Float64Array(n), toutY = new Float64Array(n);
  const cornerCos = Math.cos(65 * Math.PI / 180);
  for (let i = 0; i < n; i++) {
    const hasPrev = closed || i > 0;
    const hasNext = closed || i < n - 1;
    const p = (i - 1 + n) % n, q = (i + 1) % n;
    let ix = 0, iy = 0, ox = 0, oy = 0, len: number;
    if (hasPrev) {
      ix = points[2 * i]! - points[2 * p]!; iy = points[2 * i + 1]! - points[2 * p + 1]!;
      len = Math.hypot(ix, iy) || 1; ix /= len; iy /= len;
    }
    if (hasNext) {
      ox = points[2 * q]! - points[2 * i]!; oy = points[2 * q + 1]! - points[2 * i + 1]!;
      len = Math.hypot(ox, oy) || 1; ox /= len; oy /= len;
    }
    if (!hasPrev) { ix = ox; iy = oy; }
    if (!hasNext) { ox = ix; oy = iy; }
    if (hasPrev && hasNext && ix * ox + iy * oy > cornerCos) {
      const tx = ix + ox, ty = iy + oy;
      len = Math.hypot(tx, ty) || 1;
      ix = ox = tx / len;
      iy = oy = ty / len;
    }
    tinX[i] = ix; tinY[i] = iy; toutX[i] = ox; toutY[i] = oy;
  }
  for (let s = 0; s < segCount; s++) {
    const a = s, b = (s + 1) % n;
    const ax = points[2 * a]!, ay = points[2 * a + 1]!, bx = points[2 * b]!, by = points[2 * b + 1]!;
    const third = Math.hypot(bx - ax, by - ay) / 3;
    out.push(ax + toutX[a]! * third, ay + toutY[a]! * third,
      bx - tinX[b]! * third, by - tinY[b]! * third, bx, by);
  }
  return out;
}

/** Reverses a curve from bezier(): same shape, opposite direction. */
function reverseCurve(curve: readonly number[]): number[] {
  const segs = (curve.length - 2) / 6;
  const out = [curve[curve.length - 2]!, curve[curve.length - 1]!];
  for (let s = segs - 1; s >= 0; s--) {
    const o = 2 + s * 6;
    const startX = s === 0 ? curve[0]! : curve[o - 2]!;
    const startY = s === 0 ? curve[1]! : curve[o - 1]!;
    out.push(curve[o + 2]!, curve[o + 3]!, curve[o]!, curve[o + 1]!, startX, startY);
  }
  return out;
}

// A polyline of pixel corners or centers [x0, y0, x1, y1, ...], open or closed.
interface PointChain {
  points: number[];
  closed: boolean;
}

/** Smooths and fits one chain of pixel corners into a curve in pixel coordinates. */
function fitChain(chain: PointChain, iterations: number, tolerance: number): number[] {
  const points = chain.points;
  if (chain.closed) {
    const ring = taubin(points.slice(0, points.length - 2), true, iterations);
    // Split the ring at the point farthest from its first point so RDP sees two open halves.
    let n = ring.length / 2, far = 0, farD = -1;
    for (let i = 1; i < n; i++) {
      const d = Math.hypot(ring[2 * i]! - ring[0]!, ring[2 * i + 1]! - ring[1]!);
      if (d > farD) { farD = d; far = i; }
    }
    const first = simplify(ring.slice(0, 2 * far + 2), tolerance);
    const second = simplify(ring.slice(2 * far).concat(ring.slice(0, 2)), tolerance);
    const merged = first.concat(second.slice(2, second.length - 2));
    return bezier(merged, true);
  }
  return bezier(simplify(taubin(points, false, iterations), tolerance), false);
}

// ---------------------------------------------------------------------------------------------------
// SVG output

// Writes a curve from bezier() (pixel coordinates) as SVG path data in drawing units, starting with a
// move-to when withMove is set.
type CurveFormatter = (curve: readonly number[], withMove: boolean) => string;

function makeFormatter(scale: number, offsetX: number, offsetY: number): CurveFormatter {
  function num(v: number): string {
    const r = Math.round(v * 10) / 10;
    return String(r);
  }
  return (curve, withMove) => {
    const parts: string[] = [];
    if (withMove) parts.push('M' + num(offsetX + curve[0]! * scale) + ' ' + num(offsetY + curve[1]! * scale));
    for (let o = 2; o < curve.length; o += 6) {
      parts.push('C' + num(offsetX + curve[o]! * scale) + ' ' + num(offsetY + curve[o + 1]! * scale)
        + ' ' + num(offsetX + curve[o + 2]! * scale) + ' ' + num(offsetY + curve[o + 3]! * scale)
        + ' ' + num(offsetX + curve[o + 4]! * scale) + ' ' + num(offsetY + curve[o + 5]! * scale));
    }
    return parts.join('');
  };
}

/** Path data for each label's region (all its loops), from fitted chain curves. */
function regionPaths(map: PlanarMap, curves: readonly number[][], format: CurveFormatter): string[] {
  return map.loops.map(loops => loops.map(loop => {
    let d = '';
    loop.forEach((half, i) => {
      let curve = curves[half >> 1]!;
      if (half & 1) curve = reverseCurve(curve);
      d += format(curve, i === 0);
    });
    return d + 'Z';
  }).join(''));
}

/** Labels the 4-connected components of a 0/1 mask as 1..k (0 stays background). */
function maskComponents(mask: Uint8Array, width: number): { labels: Int32Array; count: number } {
  const labels = new Int32Array(mask.length);
  const queue = new Int32Array(mask.length);
  let count = 0;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || labels[s]) continue;
    count++;
    let head = 0, tail = 0;
    queue[tail++] = s;
    labels[s] = count;
    while (head < tail) {
      const p = queue[head++]!;
      const x = p % width;
      const neighbours = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (let k = 0; k < 4; k++) {
        const q = neighbours[k]!;
        if (q < 0 || q >= mask.length || !mask[q] || labels[q]) continue;
        labels[q] = count;
        queue[tail++] = q;
      }
    }
  }
  return { labels, count: count + 1 };
}

/**
 * Walks a one-pixel skeleton mask into polylines of pixel centers, every pixel used once. Walks start at
 * line ends, then at whatever is left (loops). At each step the walk takes the free neighbour that best
 * continues its current direction and stops before turning back on itself, so junctions split the
 * skeleton into smooth pieces.
 */
function traceSkeleton(mask: Uint8Array, width: number, height: number): number[][] {
  const visited = new Uint8Array(mask.length);
  const steps: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function degree(p: number): number {
    let x = p % width, y = (p - x) / width, count = 0;
    for (let k = 0; k < 8; k++) {
      const step = steps[k]!;
      const xx = x + step[0], yy = y + step[1];
      if (xx >= 0 && yy >= 0 && xx < width && yy < height && mask[yy * width + xx]) count++;
    }
    return count;
  }
  const lines: number[][] = [];
  function walk(start: number): void {
    const points: number[] = [];
    let p = start;
    while (p !== -1) {
      visited[p] = 1;
      const x = p % width, y = (p - x) / width;
      points.push(x + 0.5, y + 0.5);
      const n = points.length / 2;
      const back = Math.max(0, n - 4);
      const dx = x + 0.5 - points[2 * back]!, dy = y + 0.5 - points[2 * back + 1]!;
      const len = Math.hypot(dx, dy);
      let next = -1, bestScore = -Infinity;
      for (let k = 0; k < 8; k++) {
        const step = steps[k]!;
        const xx = x + step[0], yy = y + step[1];
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const q = yy * width + xx;
        if (!mask[q] || visited[q]) continue;
        const sl = Math.hypot(step[0], step[1]);
        const score = len > 0 ? (step[0] * dx + step[1] * dy) / (sl * len) : (k < 4 ? 1 : 0.5);
        if (score > bestScore) { bestScore = score; next = q; }
      }
      if (bestScore < -0.2) next = -1;
      p = next;
    }
    if (points.length >= 4) lines.push(points);
  }
  let p: number;
  for (p = 0; p < mask.length; p++) if (mask[p] && !visited[p] && degree(p) === 1) walk(p);
  for (p = 0; p < mask.length; p++) if (mask[p] && !visited[p]) walk(p);
  return lines;
}

/**
 * Joins polylines whose ends face each other across a small gap (at most `reach` px, directions within
 * about 60 degrees of each other) into longer ones, cheapest joins first. A polyline whose two ends join
 * each other becomes closed. Returns [{ points, closed }].
 */
function joinChains(lines: readonly number[][], reach: number): PointChain[] {
  const count = lines.length;
  const endX = new Float64Array(2 * count), endY = new Float64Array(2 * count);
  const dirX = new Float64Array(2 * count), dirY = new Float64Array(2 * count);
  const grid = new Map<string, number[]>();
  const cell = Math.max(1, reach);
  lines.forEach((pts, i) => {
    const n = pts.length / 2;
    for (let side = 0; side < 2; side++) {
      const e = 2 * i + side;
      const at = side === 0 ? 0 : n - 1;
      const back = side === 0 ? Math.min(5, n - 1) : Math.max(0, n - 6);
      endX[e] = pts[2 * at]!; endY[e] = pts[2 * at + 1]!;
      const dx = endX[e]! - pts[2 * back]!, dy = endY[e]! - pts[2 * back + 1]!;
      const len = Math.hypot(dx, dy) || 1;
      dirX[e] = dx / len; dirY[e] = dy / len;
      const key = Math.floor(endX[e]! / cell) + ',' + Math.floor(endY[e]! / cell);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(e);
    }
  });
  const pairs: Array<[number, number, number]> = [];
  for (let e = 0; e < 2 * count; e++) {
    const gx = Math.floor(endX[e]! / cell), gy = Math.floor(endY[e]! / cell);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = grid.get((gx + ox) + ',' + (gy + oy));
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const f = bucket[k]!;
          if (f <= e) continue;
          if ((f >> 1) === (e >> 1) && lines[e >> 1]!.length < 40) continue;
          const vx = endX[f]! - endX[e]!, vy = endY[f]! - endY[e]!;
          const d = Math.hypot(vx, vy);
          if (d > reach) continue;
          const facing = -(dirX[e]! * dirX[f]! + dirY[e]! * dirY[f]!);
          if (facing < 0.5) continue;
          if (d > 1.5 && ((dirX[e]! * vx + dirY[e]! * vy) / d < 0.5 || -(dirX[f]! * vx + dirY[f]! * vy) / d < 0.5)) continue;
          pairs.push([d * (2 - facing), e, f]);
        }
      }
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const link = new Int32Array(2 * count).fill(-1);
  pairs.forEach(pair => {
    if (link[pair[1]]! < 0 && link[pair[2]]! < 0) { link[pair[1]] = pair[2]; link[pair[2]] = pair[1]; }
  });
  const used = new Uint8Array(count);
  const out: PointChain[] = [];
  function follow(chain: number, side: number): void {
    let points: number[] = [];
    const first = chain;
    let closed = false;
    for (;;) {
      used[chain] = 1;
      const pts = lines[chain]!;
      if (side === 0) points = points.concat(pts);
      else for (let i = pts.length - 2; i >= 0; i -= 2) points.push(pts[i]!, pts[i + 1]!);
      const exit = 2 * chain + (1 - side);
      const next = link[exit]!;
      if (next < 0) break;
      if ((next >> 1) === first || used[next >> 1]) { closed = (next >> 1) === first; break; }
      chain = next >> 1;
      side = next & 1;
    }
    out.push({ points, closed });
  }
  for (let i = 0; i < count; i++) {
    if (used[i]) continue;
    if (link[2 * i]! < 0) follow(i, 0);
    else if (link[2 * i + 1]! < 0) follow(i, 1);
  }
  for (let j = 0; j < count; j++) if (!used[j]) follow(j, 0);
  return out;
}

function polylineLength(points: readonly number[]): number {
  let length = 0;
  for (let i = 2; i < points.length; i += 2) {
    length += Math.hypot(points[i]! - points[i - 2]!, points[i + 1]! - points[i - 1]!);
  }
  return length;
}

/** Diagonal of the bounding box of a polyline; small for curls and tiny loops however long they are. */
function polylineExtent(points: readonly number[]): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]!); maxX = Math.max(maxX, points[i]!);
    minY = Math.min(minY, points[i + 1]!); maxY = Math.max(maxY, points[i + 1]!);
  }
  return Math.hypot(maxX - minX, maxY - minY);
}

/** Returns a copy of a 0/1 mask where every 0-area not connected to the image border is set to 1. */
function fillHoles(mask: Uint8Array, width: number, height: number): Uint8Array {
  const inverse = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) inverse[i] = mask[i] ? 0 : 1;
  const gaps = maskComponents(inverse, width);
  const open = new Uint8Array(gaps.count);
  for (let x = 0; x < width; x++) {
    open[gaps.labels[x]!] = 1;
    open[gaps.labels[(height - 1) * width + x]!] = 1;
  }
  for (let y = 0; y < height; y++) {
    open[gaps.labels[y * width]!] = 1;
    open[gaps.labels[y * width + width - 1]!] = 1;
  }
  const out = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) out[p] = mask[p] || !open[gaps.labels[p]!] ? 1 : 0;
  return out;
}

// An ellipse in pixel coordinates (angle in radians) and how well a pixel set fits it (IoU, 1 = exact).
interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  angle: number;
  fit: number;
}

/**
 * Ellipse with the same area moments as a set of pixels (given by a predicate over a bounding box):
 * { cx, cy, rx, ry, angle } in pixel coordinates, and `fit`, the intersection over union of the pixels
 * with that ellipse (1 = exactly elliptical). Returns null for fewer than 12 pixels.
 */
function momentEllipse(inside: (x: number, y: number) => boolean, x0: number, y0: number, x1: number, y1: number): Ellipse | null {
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, x: number, y: number;
  for (y = y0; y <= y1; y++) {
    for (x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
    }
  }
  if (n < 12) return null;
  const cx = sx / n, cy = sy / n;
  const a = sxx / n - cx * cx + 1 / 12, c = syy / n - cy * cy + 1 / 12, b = sxy / n - cx * cy;
  const root = Math.sqrt((a - c) * (a - c) / 4 + b * b);
  const l1 = (a + c) / 2 + root, l2 = Math.max((a + c) / 2 - root, 1e-6);
  let angle = Math.atan2(l1 - a, b || 1e-9);
  if (Math.abs(b) < 1e-9) angle = a >= c ? 0 : Math.PI / 2;
  const e: Ellipse = { cx: cx + 0.5, cy: cy + 0.5, rx: 2 * Math.sqrt(l1), ry: 2 * Math.sqrt(l2), angle, fit: 0 };
  const cos = Math.cos(angle), sin = Math.sin(angle);
  let both = 0, inEllipse = 0;
  const bx0 = Math.floor(e.cx - e.rx - 1), bx1 = Math.ceil(e.cx + e.rx + 1);
  const by0 = Math.floor(e.cy - e.rx - 1), by1 = Math.ceil(e.cy + e.rx + 1);
  for (y = Math.min(y0, by0); y <= Math.max(y1, by1); y++) {
    for (x = Math.min(x0, bx0); x <= Math.max(x1, bx1); x++) {
      const dx = x + 0.5 - e.cx, dy = y + 0.5 - e.cy;
      const u = (dx * cos + dy * sin) / e.rx, v = (-dx * sin + dy * cos) / e.ry;
      const inE = u * u + v * v <= 1;
      if (inE) inEllipse++;
      if (inE && x >= x0 && x <= x1 && y >= y0 && y <= y1 && inside(x, y)) both++;
    }
  }
  e.fit = both / (n + inEllipse - both);
  return e;
}

/** Closed cubic Bezier curve (bezier() layout) tracing an ellipse with four arcs. */
function ellipseCurve(e: Ellipse): number[] {
  const k = 0.5523, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
  function pt(u: number, v: number): [number, number] { return [e.cx + u * e.rx * cos - v * e.ry * sin, e.cy + u * e.rx * sin + v * e.ry * cos]; }
  const pts: Array<[number, number]> = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const start = pt(1, 0);
  const out = [start[0], start[1]];
  for (let i = 0; i < 4; i++) {
    const p = pts[i]!, q = pts[(i + 1) % 4]!;
    const c1 = pt(p[0] - k * p[1], p[1] + k * p[0]);
    const c2 = pt(q[0] + k * q[1], q[1] - k * q[0]);
    const end = pt(q[0], q[1]);
    out.push(c1[0], c1[1], c2[0], c2[1], end[0], end[1]);
  }
  return out;
}

/** True when pixel (x, y) is inside the polygon [x0, y0, x1, y1, ...] (even-odd rule, pixel centers). */
function polygonContains(points: readonly number[], x: number, y: number): boolean {
  let px = x + 0.5, py = y + 0.5, inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const yi = points[i + 1]!, yj = points[j + 1]!;
    if ((yi > py) !== (yj > py) && px < (points[j]! - points[i]!) * (py - yi) / (yj - yi) + points[i]!) inside = !inside;
  }
  return inside;
}

// Integer bounding box [minX, minY, maxX, maxY] of a polyline.
function boundsOf(points: readonly number[]): number[] {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    b[0] = Math.min(b[0]!, points[i]!); b[1] = Math.min(b[1]!, points[i + 1]!);
    b[2] = Math.max(b[2]!, points[i]!); b[3] = Math.max(b[3]!, points[i + 1]!);
  }
  return b.map(Math.floor);
}

// Indices of the kernel's f32 parameter block; must match the P_* constants of the kernel source.
const PARAM = {
  smoothPasses: 0, smoothRadius: 1, smoothRange: 2, superpixelScale: 3, superpixelMin: 4, scene: 5,
  minRadius: 6, minArea: 7, spotMin: 8, spotMax: 9, spotMaxL: 10, spotContrast: 11, spotSigma: 12,
  surroundSigma: 13, spotClearance: 14, silhouetteRadius: 15, edgeSigma: 16, edgeHigh: 17, edgeLow: 18,
  edgeClearance: 19, subjectContrast: 20, spotCount: 21, pieceFraction: 22, hint: 23, hintX0: 24,
  hintY0: 25, hintX1: 26, hintY1: 27,
};
const PARAM_COUNT = 32;

/**
 * Parameters for analyze(): smoothing, superpixels and subject choice, independent of the drawing scale.
 * `hint` is null or a rectangle { x, y, width, height } in fractions (0..1) of the photo.
 */
function analysisParams(scene: boolean, hint: SubjectBox | null, width: number, height: number): Float32Array {
  const values = new Float32Array(PARAM_COUNT);
  values[PARAM.smoothPasses] = 3;
  values[PARAM.smoothRadius] = 3;
  values[PARAM.smoothRange] = 9;
  values[PARAM.superpixelScale] = 80;
  values[PARAM.superpixelMin] = 40;
  values[PARAM.scene] = scene ? 1 : 0;
  values[PARAM.subjectContrast] = 0.45;
  if (hint && !scene) {
    const x0 = Math.max(0, Math.min(1, Number(hint.x) || 0));
    const y0 = Math.max(0, Math.min(1, Number(hint.y) || 0));
    const x1 = Math.max(x0, Math.min(1, x0 + (Number(hint.width) || 0)));
    const y1 = Math.max(y0, Math.min(1, y0 + (Number(hint.height) || 0)));
    if (x1 > x0 && y1 > y0) {
      values[PARAM.hint] = 1;
      values[PARAM.hintX0] = x0 * width;
      values[PARAM.hintY0] = y0 * height;
      values[PARAM.hintX1] = x1 * width;
      values[PARAM.hintY1] = y1 * height;
    }
  }
  return values;
}

/** Adds the finish() and regions() parameters, converted from drawing units to pixels. */
function finishParams(values: Float32Array, level: Level, scale: number): Float32Array {
  function px(units: number): number { return units / scale; }
  function discArea(diameter: number): number { return Math.PI / 4 * px(diameter) * px(diameter); }
  values[PARAM.minRadius] = px(level.minDiameter) / 2;
  values[PARAM.minArea] = px(level.minSide) * px(level.minSide);
  values[PARAM.spotMin] = discArea(level.spotMin);
  values[PARAM.spotMax] = discArea(60);
  values[PARAM.spotMaxL] = 60;
  values[PARAM.spotContrast] = 15;
  values[PARAM.spotSigma] = Math.max(0.8, px(2));
  values[PARAM.surroundSigma] = px(20);
  values[PARAM.spotClearance] = px(26);
  values[PARAM.silhouetteRadius] = Math.max(1, Math.round(px(level.silhouette) / 1.7));
  values[PARAM.edgeSigma] = Math.max(1, px(level.edgeSigma));
  values[PARAM.edgeHigh] = level.edgeHigh;
  values[PARAM.edgeLow] = level.edgeLow;
  values[PARAM.edgeClearance] = px(10);
  values[PARAM.spotCount] = level.spotCount;
  values[PARAM.pieceFraction] = 0.5;
  return values;
}

// An ink line in pixel coordinates with its length (px) and mean edge strength; score ranks candidates.
interface InkLine extends PointChain {
  strength: number;
  length: number;
  score?: number;
}

/**
 * Traces the edge skeleton into smooth chains, joins broken ones and keeps the strongest long ones, best
 * first by length x mean step x calmness squared (the share of length left after strong smoothing, low for
 * jittery texture edges), at most `lineCount`. Parts of a chain that run within half the `spacing`
 * (in units) of the drawing outline or within `spacing` of an already kept line are cut away; what remains must still be at least lineMin
 * units long and half that wide. Each kept line is { points, closed, length, strength } in pixels.
 */
function pickLines(edges: Uint8Array, strength: Float32Array, mask: Int32Array, width: number, scale: number, level: Level): InkLine[] {
  const height = edges.length / width;
  const candidates = joinChains(traceSkeleton(edges, width, height), Math.max(4, 12 / scale)).map((chain): InkLine => {
    const points = chain.points;
    let sum = 0;
    for (let i = 0; i < points.length; i += 2) sum += strength[Math.floor(points[i + 1]!) * width + Math.floor(points[i]!)]!;
    const line: InkLine = { points, closed: chain.closed, strength: sum / (points.length / 2), length: polylineLength(points) };
    // Calm lines keep most of their length when smoothed hard; texture and jitter lose it.
    const calm = polylineLength(taubin(points, line.closed, Math.round(60 / (scale * scale)))) / (line.length || 1);
    line.score = line.length * line.strength * calm * calm;
    return line;
  }).filter(line => line.length * scale >= level.lineMin).sort((a, b) => b.score! - a.score!);

  // Occupancy of the outline (widened by half the spacing) and of the lines kept so far (by the spacing),
  // so that a line running alongside another one (a double edge) is cut away; only the parts of a
  // candidate in free space are kept.
  let near = Math.max(2, Math.round(level.spacing / scale));
  const taken = new Uint8Array(mask.length);
  function occupy(x: number, y: number): void {
    for (let oy = -near; oy <= near; oy++) {
      const yy = y + oy;
      if (yy < 0 || yy >= height) continue;
      for (let ox = -near; ox <= near; ox++) {
        const xx = x + ox;
        if (xx >= 0 && xx < width && ox * ox + oy * oy <= near * near) taken[yy * width + xx] = 1;
      }
    }
  }
  const lineNear = near;
  near = Math.max(1, Math.round(near / 2));
  for (let p = 0; p < mask.length; p++) {
    if (mask[p]! < 0) continue;
    const x = p % width, y = (p - x) / width;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || mask[p - 1]! < 0 || mask[p + 1]! < 0
      || mask[p - width]! < 0 || mask[p + width]! < 0) occupy(x, y);
  }
  near = lineNear;
  const kept: InkLine[] = [];
  for (let c = 0; c < candidates.length && kept.length < level.lineCount; c++) {
    const line = candidates[c]!;
    const pts = line.points;
    const n = pts.length / 2;
    const free: boolean[] = [];
    let freeCount = 0;
    for (let i = 0; i < n; i++) {
      const f = !taken[Math.floor(pts[2 * i + 1]!) * width + Math.floor(pts[2 * i]!)];
      free.push(f);
      if (f) freeCount++;
    }
    const pieces: InkLine[] = [];
    if (freeCount === n) {
      pieces.push(line);
    } else {
      let start = -1;
      for (let k = 0; k <= n; k++) {
        if (k < n && free[k]) { if (start < 0) start = k; continue; }
        if (start >= 0) {
          pieces.push({ points: pts.slice(2 * start, 2 * k), closed: false, strength: line.strength, length: 0 });
          start = -1;
        }
      }
    }
    pieces.forEach(piece => {
      piece.length = polylineLength(piece.points);
      if (piece.length * scale < level.lineMin || polylineExtent(piece.points) * scale < level.lineMin * 0.5) return;
      if (kept.length >= level.lineCount) return;
      kept.push(piece);
      for (let q = 0; q < piece.points.length; q += 2) occupy(Math.floor(piece.points[q]!), Math.floor(piece.points[q + 1]!));
    });
  }
  return kept;
}

/**
 * Extends line ends that stop short of another line or of the drawing outline: an end is joined to the
 * nearest ink pixel ahead of it (within `gap` px and +-70 degrees of its direction, or within half the gap
 * and not behind it). Lines are edited in place; ends already touching ink stay as they are.
 */
function linkGaps(lines: readonly PointChain[], mask: Int32Array, width: number, height: number, gap: number): void {
  const OUTLINE = -2;
  const owner = new Int32Array(width * height).fill(-1);
  const order = new Int32Array(width * height);
  let p: number, x: number, y: number;
  for (p = 0; p < mask.length; p++) {
    if (mask[p]! < 0) continue;
    x = p % width;
    y = (p - x) / width;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || mask[p - 1]! < 0 || mask[p + 1]! < 0
      || mask[p - width]! < 0 || mask[p + width]! < 0) owner[p] = OUTLINE;
  }
  lines.forEach((line, id) => {
    for (let i = 0; i < line.points.length; i += 2) {
      const q = Math.floor(line.points[i + 1]!) * width + Math.floor(line.points[i]!);
      owner[q] = id;
      order[q] = i / 2;
    }
  });
  const radius = Math.ceil(gap);
  lines.forEach((line, id) => {
    const n = line.points.length / 2;
    if (n < 4 || line.closed) return;
    [0, n - 1].forEach(end => {
      const pts = line.points;
      const back = end === 0 ? Math.min(6, n - 1) : Math.max(0, n - 7);
      const ex = pts[2 * end]!, ey = pts[2 * end + 1]!;
      let dx = ex - pts[2 * back]!, dy = ey - pts[2 * back + 1]!;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const cx = Math.floor(ex), cy = Math.floor(ey);
      let best: [number, number] | null = null, bestD = Infinity;
      for (let oy = -radius; oy <= radius; oy++) {
        for (let ox = -radius; ox <= radius; ox++) {
          const tx = cx + ox, ty = cy + oy;
          if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
          const q = ty * width + tx;
          const o = owner[q]!;
          if (o === -1) continue;
          if (o === id && Math.abs(order[q]! - end) < radius * 2) continue;
          const vx = tx + 0.5 - ex, vy = ty + 0.5 - ey;
          const d = Math.hypot(vx, vy);
          if (d > gap) continue;
          if (d < 1.5) { best = null; bestD = 0; oy = radius + 1; break; }
          const ahead = (vx * dx + vy * dy) / d;
          if (ahead < (d <= gap / 2 ? -0.2 : 0.34)) continue;
          if (d < bestD) { bestD = d; best = [tx + 0.5, ty + 0.5]; }
        }
      }
      if (!best) return;
      // Bridge with a few points so smoothing keeps the bridge straight.
      const steps = Math.max(1, Math.round(bestD / 2));
      const bridge: number[] = [];
      for (let k = 1; k <= steps; k++) {
        bridge.push(ex + (best[0] - ex) * k / steps, ey + (best[1] - ey) * k / steps);
      }
      if (end === 0) {
        const reversed: number[] = [];
        for (let r = bridge.length - 2; r >= 0; r -= 2) reversed.push(bridge[r]!, bridge[r + 1]!);
        line.points = reversed.concat(pts);
      } else {
        line.points = pts.concat(bridge);
      }
    });
  });
}

/** Sets the pixels under a curve from bezier() in a 4-connected way (no diagonal-only steps). */
function rasterizeCurve(curve: readonly number[], ink: Uint8Array, width: number, height: number): void {
  let px = Math.floor(curve[0]!), py = Math.floor(curve[1]!);
  function plot(x: number, y: number): void {
    if (x >= 0 && y >= 0 && x < width && y < height) ink[y * width + x] = 1;
  }
  function lineTo(x: number, y: number): void {
    while (px !== x || py !== y) {
      if (Math.abs(x - px) >= Math.abs(y - py)) px += x > px ? 1 : -1;
      else py += y > py ? 1 : -1;
      plot(px, py);
    }
  }
  plot(px, py);
  let x0 = curve[0]!, y0 = curve[1]!;
  for (let o = 2; o < curve.length; o += 6) {
    const x1 = curve[o]!, y1 = curve[o + 1]!, x2 = curve[o + 2]!, y2 = curve[o + 3]!, x3 = curve[o + 4]!, y3 = curve[o + 5]!;
    const steps = Math.max(2, Math.ceil(Math.hypot(x3 - x0, y3 - y0) + Math.hypot(x1 - x0, y1 - y0)
      + Math.hypot(x2 - x3, y2 - y3)));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      const bx = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const by = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      lineTo(Math.floor(bx), Math.floor(by));
    }
    x0 = x3; y0 = y3;
  }
}

// Taubin passes and simplification tolerance for fitting curves, in pixels.
interface CurveSettings {
  iterations: number;
  tolerance: number;
}

// The result of segment(): label map (-1 = not part of the drawing), dark spot mask, ink line curves in
// pixel coordinates, region count and the pixel to drawing-unit transform.
interface Segmentation {
  width: number;
  height: number;
  regionCount: number;
  labels: Int32Array;
  spots: Uint8Array;
  curves: Array<{ curve: number[]; closed: boolean }>;
  fit: CurveSettings;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Runs the whole conversion on an ImageData with the kernel: subject, edges, ink lines and regions.
 * Returns the label map (-1 = not part of the drawing), the dark spot mask, the ink line curves (pixel
 * coordinates), the region count and the pixel -> drawing-unit transform. Leaves the kernel heap empty.
 */
function segment(wasm: PhotoKernel, image: ImageData, level: Level, scene: boolean, hint: SubjectBox | null): Segmentation {
  const width = image.width;
  const height = image.height;
  const pixels = width * height;
  wasm.reset();
  try {
    const rgbaPtr = wasm.alloc(pixels * 4);
    new Uint8Array(wasm.memory.buffer, rgbaPtr, pixels * 4).set(image.data);
    const values = analysisParams(scene, hint, width, height);
    new Float32Array(wasm.memory.buffer, wasm.paramsPtr(), PARAM_COUNT).set(values);
    wasm.analyze(rgbaPtr, width, height);
    const info = new Int32Array(wasm.memory.buffer, wasm.infoPtr(), 16).slice();
    const subject = info[0] === 1;

    // The subject box (or the whole photo) is centered and scaled into the page.
    let boxX = subject ? info[1]! : 0;
    let boxY = subject ? info[2]! : 0;
    let boxW = subject ? info[3]! - info[1]! + 1 : width;
    let boxH = subject ? info[4]! - info[2]! + 1 : height;
    const room = SIZE - 2 * (subject ? SUBJECT_MARGIN : MARGIN);
    let scale = room / Math.max(boxW, boxH);

    new Float32Array(wasm.memory.buffer, wasm.paramsPtr(), PARAM_COUNT).set(finishParams(values, level, scale));
    wasm.finish();
    const mask = new Int32Array(wasm.memory.buffer, wasm.maskPtr(), pixels).slice();
    let minX = width, minY = height, maxX = -1, maxY = -1;
    if (subject) {
      // The final mask may have lost stray pieces: frame what is left.
      for (let p = 0; p < pixels; p++) {
        if (mask[p]! < 0) continue;
        const px = p % width, py = (p - px) / width;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      if (maxX >= minX) {
        boxX = minX; boxY = minY; boxW = maxX - minX + 1; boxH = maxY - minY + 1;
        scale = room / Math.max(boxW, boxH);
      }
    }
    const fit = curveSettings(level, scale);
    if (subject && maxX >= minX) {
      // A nearly elliptical subject (ball, plate, wheel, round fruit) becomes a true ellipse.
      const shape = momentEllipse((x, y) => mask[y * width + x]! >= 0, minX, minY, maxX, maxY);
      if (shape && shape.fit >= ELLIPSE_SUBJECT_FIT) {
        const cos = Math.cos(shape.angle), sin = Math.sin(shape.angle);
        for (let q = 0; q < pixels; q++) {
          const qx = q % width, qy = (q - qx) / width;
          const ex = qx + 0.5 - shape.cx, ey = qy + 0.5 - shape.cy;
          const eu = (ex * cos + ey * sin) / shape.rx, ev = (-ex * sin + ey * cos) / shape.ry;
          mask[q] = eu * eu + ev * ev <= 1 ? 0 : -1;
        }
        new Int32Array(wasm.memory.buffer, wasm.maskPtr(), pixels).set(mask);
      }
    }
    const spots = new Uint8Array(wasm.memory.buffer, wasm.blobsPtr(), pixels).slice();
    const edges = new Uint8Array(wasm.memory.buffer, wasm.edgesPtr(), pixels).slice();
    const strength = new Float32Array(wasm.memory.buffer, wasm.strengthPtr(), pixels).slice();

    const lines = pickLines(edges, strength, mask, width, scale, level);
    linkGaps(lines, mask, width, height, level.gap / scale);
    const ink = new Uint8Array(pixels);
    const curves = lines.map(line => {
      let curve: number[] | null = null;
      if (line.closed) {
        // A nearly elliptical closed line (wheel, eye, button) becomes a true ellipse.
        const b = boundsOf(line.points);
        const shape = momentEllipse((x, y) => polygonContains(line.points, x, y), b[0]!, b[1]!, b[2]!, b[3]!);
        if (shape && shape.fit >= ELLIPSE_LINE_FIT) curve = ellipseCurve(shape);
      }
      if (!curve) {
        const chain = { points: line.closed ? line.points.concat(line.points.slice(0, 2)) : line.points, closed: line.closed };
        curve = fitChain(chain, fit.iterations, fit.tolerance);
      }
      rasterizeCurve(curve, ink, width, height);
      return { curve, closed: line.closed };
    });

    const inkPtr = wasm.alloc(pixels);
    new Uint8Array(wasm.memory.buffer, inkPtr, pixels).set(ink);
    const regionCount = wasm.regions(inkPtr);
    return {
      width,
      height,
      regionCount,
      labels: new Int32Array(wasm.memory.buffer, wasm.labelsPtr(), pixels).slice(),
      spots,
      curves,
      fit,
      scale,
      offsetX: SIZE / 2 - (boxX + boxW / 2) * scale,
      offsetY: SIZE / 2 - (boxY + boxH / 2) * scale,
    };
  } finally {
    wasm.reset();
  }
}

/**
 * Curve smoothing in pixels for a level at a drawing scale (units per pixel): Taubin passes grow with the
 * square of the pixel density so the smoothing length stays the same in drawing units.
 */
function curveSettings(level: Level, scale: number): CurveSettings {
  return {
    iterations: Math.max(10, Math.round(level.smoothing / (scale * scale))),
    tolerance: level.tolerance / scale,
  };
}

function strokePath(d: string, weight: number): string {
  return d ? '<path fill="none" stroke="' + INK + '" stroke-width="' + weight
    + '" stroke-linecap="round" stroke-linejoin="round" d="' + d + '"/>' : '';
}

/** Vectorizes a segmentation into the page markup. */
function drawPage(seg: Segmentation, lineWeight: number): PhotoResult {
  const width = seg.width;
  const height = seg.height;
  const format = makeFormatter(seg.scale, seg.offsetX, seg.offsetY);

  // Regions share boundary chains, so neighbouring fills meet without gaps. Only the chains on the
  // drawing outline are stroked; inner boundaries lie under the ink lines.
  const map = planarMap(seg.labels, width, height, seg.regionCount);
  const chainCurves = map.chains.map(chain => fitChain(chain, seg.fit.iterations, seg.fit.tolerance));
  const regions = regionPaths(map, chainCurves, format).filter(d => d.length > 1);
  let outline = '';
  chainCurves.forEach((curve, i) => {
    const chain = map.chains[i]!;
    if (chain.left < 0 || chain.right < 0) outline += format(curve, true) + (chain.closed ? 'Z' : '');
  });
  const lines = seg.curves.map(item => format(item.curve, true) + (item.closed ? 'Z' : '')).join('');

  // Dark spots: solid ink shapes, holes filled; nearly elliptical ones become true ellipses.
  let spots = '';
  const spotLabels = maskComponents(fillHoles(seg.spots, width, height), width);
  if (spotLabels.count > 1) {
    const spotMap = planarMap(spotLabels.labels, width, height, spotLabels.count);
    const spotCurves = spotMap.chains.map(chain => fitChain(chain, 6, 0.5));
    const spotPaths = regionPaths(spotMap, spotCurves, format);
    const boxes: number[][] = [];
    for (let l = 0; l < spotLabels.count; l++) boxes.push([width, height, -1, -1]);
    for (let p = 0; p < spotLabels.labels.length; p++) {
      const box = boxes[spotLabels.labels[p]!]!, x = p % width, y = (p - x) / width;
      if (x < box[0]!) box[0] = x;
      if (y < box[1]!) box[1] = y;
      if (x > box[2]!) box[2] = x;
      if (y > box[3]!) box[3] = y;
    }
    for (let id = 1; id < spotLabels.count; id++) {
      const bb = boxes[id]!;
      const shape = momentEllipse((x, y) => spotLabels.labels[y * width + x] === id, bb[0]!, bb[1]!, bb[2]!, bb[3]!);
      spots += shape && shape.fit >= ELLIPSE_SPOT_FIT ? format(ellipseCurve(shape), true) + 'Z' : spotPaths[id];
    }
  }

  const innerWeight = Math.round(lineWeight * 0.8 * 10) / 10;
  let svg = regions.map(d => '<path fill="#fff" stroke="none" fill-rule="evenodd" d="' + d + '"/>').join('');
  if (spots) {
    svg += '<path fill="' + INK + '" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round" d="'
      + spots + '"/>';
  }
  svg += strokePath(lines, innerWeight) + strokePath(outline, lineWeight);
  return { svg, regionCount: regions.length };
}

/**
 * Converts a photo into the inner markup of an 800 x 800 coloring page.
 * source: HTMLImageElement (loaded), ImageBitmap, HTMLCanvasElement or ImageData.
 * options.detail: 1 (age 2: outline and a few strong lines), 2 (default) or 3 (age 4, most detail).
 * options.lineWeight: outline stroke width in drawing units (default 12, at least 10); inner lines are 4/5.
 * options.scene: true keeps the whole photo inside a frame instead of isolating the main subject.
 * options.subject: optional { x, y, width, height } in fractions (0..1) of the photo, a rough box around
 *   the subject (for example from a crop gesture); the cut-out then stays inside it. Ignored with scene.
 * Resolves to { svg, regionCount }: white closed region paths (fill="#fff"), then solid ink spots and ink
 * strokes (#222) on top. Rejects when the image has no size or the kernel cannot be instantiated.
 */
export function toColoringPage(source: PhotoSource, options?: PhotoOptions | null): Promise<PhotoResult> {
  const photoOptions = options || {};
  const detail = photoOptions.detail ? Math.max(1, Math.min(3, Math.round(Number(photoOptions.detail)) || 2)) : 2;
  const lineWeight = photoOptions.lineWeight ? Math.max(10, Number(photoOptions.lineWeight) || 12) : 12;
  const level = LEVELS[detail]!;
  return kernel().then(wasm => {
    const seg = segment(wasm, rasterize(source), level, photoOptions.scene === true, photoOptions.subject || null);
    return drawPage(seg, lineWeight);
  });
}
