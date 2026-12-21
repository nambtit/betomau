// Photo analysis kernel for coloring pages.
//
// Works on raw linear memory only: no managed objects, no runtime allocator. The caller reserves the input
// with alloc(), fills the parameter block and runs three stages, reading their outputs in between; reset()
// releases every buffer at once.
//
// analyze(): sRGB -> CIELAB, iterated bilateral smoothing, Felzenszwalb superpixels and their adjacency
// graph, boundary-connectivity saliency, and the choice of a main subject: an Otsu split of the saliency,
// refined by GrabCut on the superpixel graph (color densities + min cut), or the whole photo when the split
// is not convincing (see infoPtr()).
// finish(): smoothed subject mask, small dark spots (eyes, noses) by difference of Gaussians, and Canny
// edges with hysteresis inside the drawing, thinned to a one-pixel skeleton with a strength per pixel.
// regions(ink): splits the drawing along caller-drawn ink lines into connected regions, merging regions
// that are too small or too thin into their neighbours.

// ---------------------------------------------------------------------------------------------------------
// Memory

let heapTop: usize = 0;

function heapStart(): usize {
  return (__heap_base + 15) & ~(<usize>15);
}

/** Reserves `size` bytes of zero-initialised-or-stale memory, 16-byte aligned; grows memory when needed. */
export function alloc(size: i32): usize {
  if (heapTop == 0) heapTop = heapStart();
  const ptr = heapTop;
  heapTop = (ptr + <usize>size + 15) & ~(<usize>15);
  const needPages = <i32>((heapTop + 0xffff) >>> 16);
  const havePages = memory.size();
  if (needPages > havePages) {
    if (memory.grow(needPages - havePages) < 0) unreachable();
  }
  return ptr;
}

/** Releases every buffer handed out by alloc(). Memory is kept and reused. */
export function reset(): void {
  heapTop = heapStart();
}

function allocZero(size: i32): usize {
  const ptr = alloc(size);
  memory.fill(ptr, 0, <usize>size);
  return ptr;
}

@inline function ldi(base: usize, i: i32): i32 { return load<i32>(base + (<usize>i << 2)); }
@inline function sti(base: usize, i: i32, v: i32): void { store<i32>(base + (<usize>i << 2), v); }
@inline function ldf(base: usize, i: i32): f32 { return load<f32>(base + (<usize>i << 2)); }
@inline function stf(base: usize, i: i32, v: f32): void { store<f32>(base + (<usize>i << 2), v); }
@inline function ldb(base: usize, i: i32): u8 { return load<u8>(base + <usize>i); }
@inline function stb(base: usize, i: i32, v: u8): void { store<u8>(base + <usize>i, v); }

// ---------------------------------------------------------------------------------------------------------
// Parameters and outputs

const PARAM_COUNT = 32;
const params: usize = memory.data(PARAM_COUNT * 4);

/** Indices into the f32 parameter block. */
const P_SMOOTH_ITERATIONS = 0;   // bilateral passes
const P_SMOOTH_RADIUS = 1;       // bilateral window radius, px
const P_SMOOTH_RANGE = 2;        // bilateral range sigma, Lab units
const P_FZ_K = 3;                // Felzenszwalb scale constant
const P_FZ_MIN = 4;              // Felzenszwalb minimum segment size, px
const P_SCENE = 5;               // 1 = keep the whole photo, never isolate a subject
const P_MIN_RADIUS = 6;          // smallest allowed inscribed radius of a region, px
const P_MIN_AREA = 7;            // smallest allowed region area, px
const P_SPOT_MIN = 8;            // dark spot area range, px
const P_SPOT_MAX = 9;
const P_SPOT_MAX_L = 10;         // dark spot pixels are darker than this lightness
const P_SPOT_CONTRAST = 11;      // and darker than their surroundings by more than this, L units
const P_SPOT_SIGMA = 12;         // dark spots: Gaussian sigma of the pixel itself, px
const P_SURROUND_SIGMA = 13;     // dark spots: Gaussian sigma of the surroundings, px
const P_SPOT_CLEARANCE = 14;     // dark spots: minimum distance from the subject outline, px
const P_SILHOUETTE_RADIUS = 15;  // box radius for smoothing the subject outline, px (0 = off)
const P_EDGE_SIGMA = 16;         // edges: Gaussian pre-blur sigma, px
const P_EDGE_HIGH = 17;          // edges: hysteresis seed threshold, estimated Lab step
const P_EDGE_LOW = 18;           // edges: hysteresis continuation threshold, estimated Lab step
const P_EDGE_CLEARANCE = 19;     // edges: minimum distance from the subject outline, px
const P_SUBJECT_CONTRAST = 20;   // minimum saliency contrast (0..1) for isolating a subject
const P_SPOT_COUNT = 21;         // most dark spots kept (the darkest against their surroundings first)
const P_PIECE_FRACTION = 22;     // subject pieces smaller than this share of the largest are dropped
const P_HINT = 23;               // 1 = the subject lies inside the hint rectangle below
const P_HINT_X0 = 24;            // hint rectangle, px (inclusive)
const P_HINT_Y0 = 25;
const P_HINT_X1 = 26;
const P_HINT_Y1 = 27;

/** Pointer to the f32 parameter block (PARAM_COUNT entries). */
export function paramsPtr(): usize { return params; }

@inline function param(i: i32): f32 { return load<f32>(params + (<usize>i << 2)); }

let outLabels: usize = 0;
let outBlobs: usize = 0;
const info: usize = memory.data(16 * 4);

/**
 * Pointer to the i32 info block written by analyze(): [0] 1 when a subject was isolated (pixels outside it
 * will be dropped), 0 when the whole photo is kept; [1..4] subject bounding box minX, minY, maxX, maxY in
 * pixels (inclusive; the whole image when no subject); [5] superpixel count; [6] subject pixel count;
 * [7] candidate subject share of the image, [8] its saliency contrast, [9] the saliency threshold, each
 * x 1000, [10] image sides the candidate runs into, [11] share of the image border it covers x 1000, [12]
 * 1 when the pieces touching the border were dropped (all written even when the candidate was rejected).
 */
export function infoPtr(): usize { return info; }

/**
 * Pointer to the i32 label map of the last regions() call: width * height values, 0 .. regionCount - 1 for
 * drawing regions (each 4-connected), -1 for pixels outside the drawing (background of an isolated subject).
 */
export function labelsPtr(): usize { return outLabels; }

let outEdges: usize = 0;
let outStrength: usize = 0;
let outMask: usize = 0;

/** Pointer to the u8 edge skeleton of the last finish() call (width * height, 1 = edge, 8-connected). */
export function edgesPtr(): usize { return outEdges; }

/**
 * Pointer to the f32 edge strength plane of the last finish() call (width * height): the estimated Lab step
 * across the edge at each pixel, 0 away from edges.
 */
export function strengthPtr(): usize { return outStrength; }

/**
 * Pointer to the i32 subject mask of the last finish() call (width * height): 0 inside the drawing, -1
 * outside it.
 */
export function maskPtr(): usize { return outMask; }

/** Pointer to the u8 dark spot mask (width * height, 1 = solid ink) of the last finish() call. */
export function blobsPtr(): usize { return outBlobs; }

// ---------------------------------------------------------------------------------------------------------
// Color conversion

const srgbLut: usize = memory.data(256 * 4);
let srgbLutReady = false;

function buildSrgbLut(): void {
  srgbLutReady = true;
  for (let i = 0; i < 256; i++) {
    const c = <f32>i / 255.0;
    const v: f32 = c <= 0.04045 ? c / 12.92 : Mathf.pow((c + 0.055) / 1.055, 2.4);
    stf(srgbLut, i, v);
  }
}

@inline function labF(t: f32): f32 {
  return t > 0.008856 ? Mathf.cbrt(t) : 7.787 * t + 16.0 / 116.0;
}

/** Converts RGBA bytes to three planar CIELAB f32 channels (D65). Alpha is composited over white. */
function toLab(rgba: usize, n: i32, pl: usize, pa: usize, pb: usize): void {
  for (let i = 0; i < n; i++) {
    const p = rgba + (<usize>i << 2);
    const alpha = <f32>load<u8>(p, 3) / 255.0;
    let r = ldf(srgbLut, load<u8>(p));
    let g = ldf(srgbLut, load<u8>(p, 1));
    let b = ldf(srgbLut, load<u8>(p, 2));
    r = r * alpha + (1.0 - alpha);
    g = g * alpha + (1.0 - alpha);
    b = b * alpha + (1.0 - alpha);
    const x: f32 = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
    const y: f32 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const z: f32 = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    const fx = labF(x);
    const fy = labF(y);
    const fz = labF(z);
    stf(pl, i, 116.0 * fy - 16.0);
    stf(pa, i, 500.0 * (fx - fy));
    stf(pb, i, 200.0 * (fy - fz));
  }
}

// ---------------------------------------------------------------------------------------------------------
// Bilateral filter

/**
 * One bilateral pass over planar Lab channels (src -> dst). Spatial weights are Gaussian over a disk of the
 * given radius (sigma = radius / 2), range weights are Gaussian in Lab distance, read from a lookup table.
 */
function bilateral(w: i32, h: i32, radius: i32, sigmaRange: f32,
                   sl: usize, sa: usize, sb: usize, dl: usize, da: usize, db: usize): void {
  const side = 2 * radius + 1;
  const spatial = alloc(side * side * 4);
  const sigmaS = <f32>radius * 0.5 + 0.5;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const d2 = <f32>(dx * dx + dy * dy);
      const inside = d2 <= <f32>(radius * radius) + 0.5;
      stf(spatial, (dy + radius) * side + dx + radius, inside ? Mathf.exp(-d2 / (2.0 * sigmaS * sigmaS)) : 0.0);
    }
  }
  const LUT_SIZE = 1024;
  const rangeLut = alloc(LUT_SIZE * 4);
  const maxD2: f32 = 9.0 * sigmaRange * sigmaRange;
  const lutScale: f32 = <f32>(LUT_SIZE - 1) / maxD2;
  for (let i = 0; i < LUT_SIZE; i++) {
    const d2 = <f32>i / lutScale;
    stf(rangeLut, i, Mathf.exp(-d2 / (2.0 * sigmaRange * sigmaRange)));
  }
  for (let y = 0; y < h; y++) {
    const y0 = max(0, y - radius);
    const y1 = min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const x0 = max(0, x - radius);
      const x1 = min(w - 1, x + radius);
      const c = y * w + x;
      const cl = ldf(sl, c);
      const ca = ldf(sa, c);
      const cb = ldf(sb, c);
      let wsum: f32 = 0;
      let accL: f32 = 0;
      let accA: f32 = 0;
      let accB: f32 = 0;
      for (let yy = y0; yy <= y1; yy++) {
        const row = yy * w;
        const srow = (yy - y + radius) * side + radius - x;
        for (let xx = x0; xx <= x1; xx++) {
          const ws = ldf(spatial, srow + xx);
          if (ws == 0) continue;
          const j = row + xx;
          const vl = ldf(sl, j);
          const va = ldf(sa, j);
          const vb = ldf(sb, j);
          const el = vl - cl;
          const ea = va - ca;
          const eb = vb - cb;
          const d2 = el * el + ea * ea + eb * eb;
          if (d2 >= maxD2) continue;
          const wt = ws * ldf(rangeLut, <i32>(d2 * lutScale));
          wsum += wt;
          accL += wt * vl;
          accA += wt * va;
          accB += wt * vb;
        }
      }
      stf(dl, c, accL / wsum);
      stf(da, c, accA / wsum);
      stf(db, c, accB / wsum);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// Union-find

@inline function find(parent: usize, i: i32): i32 {
  let r = i;
  while (ldi(parent, r) != r) r = ldi(parent, r);
  let j = i;
  while (ldi(parent, j) != r) {
    const next = ldi(parent, j);
    sti(parent, j, r);
    j = next;
  }
  return r;
}

// ---------------------------------------------------------------------------------------------------------
// Felzenszwalb-Huttenlocher graph segmentation on an 8-connected grid

/**
 * Over-segments the smoothed Lab image. Writes a dense label per pixel (0 .. count - 1) into `labels` and
 * returns the count. Every segment is 8-connected and at least `minSize` pixels unless the image is
 * smaller. Its scratch memory is released before returning.
 */
function felzenszwalb(w: i32, h: i32, pl: usize, pa: usize, pb: usize, k: f32, minSize: i32, labels: usize): i32 {
  const heapMark = heapTop;
  const n = w * h;
  const maxEdges = n * 4;
  const ea = alloc(maxEdges * 4);
  const eb = alloc(maxEdges * 4);
  const ew = alloc(maxEdges * 2);
  const BUCKETS = 4096;
  const BUCKET_SCALE: f32 = 16.0;
  const counts = allocZero((BUCKETS + 1) * 4);
  let m = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      for (let e = 0; e < 4; e++) {
        let j = -1;
        if (e == 0) { if (x + 1 < w) j = i + 1; }
        else if (e == 1) { if (y + 1 < h) j = i + w; }
        else if (e == 2) { if (x + 1 < w && y + 1 < h) j = i + w + 1; }
        else { if (x > 0 && y + 1 < h) j = i + w - 1; }
        if (j < 0) continue;
        const dl = ldf(pl, i) - ldf(pl, j);
        const da = ldf(pa, i) - ldf(pa, j);
        const db = ldf(pb, i) - ldf(pb, j);
        let bucket = <i32>(Mathf.sqrt(dl * dl + da * da + db * db) * BUCKET_SCALE);
        if (bucket >= BUCKETS) bucket = BUCKETS - 1;
        sti(ea, m, i);
        sti(eb, m, j);
        store<u16>(ew + (<usize>m << 1), <u16>bucket);
        sti(counts, bucket + 1, ldi(counts, bucket + 1) + 1);
        m++;
      }
    }
  }
  for (let b = 1; b <= BUCKETS; b++) sti(counts, b, ldi(counts, b) + ldi(counts, b - 1));
  const order = alloc(m * 4);
  for (let e = 0; e < m; e++) {
    const bucket = <i32>load<u16>(ew + (<usize>e << 1));
    const pos = ldi(counts, bucket);
    sti(order, pos, e);
    sti(counts, bucket, pos + 1);
  }

  const parent = alloc(n * 4);
  const size = alloc(n * 4);
  const thresh = alloc(n * 4);
  for (let i = 0; i < n; i++) {
    sti(parent, i, i);
    sti(size, i, 1);
    stf(thresh, i, k);
  }
  for (let q = 0; q < m; q++) {
    const e = ldi(order, q);
    let a = find(parent, ldi(ea, e));
    let b = find(parent, ldi(eb, e));
    if (a == b) continue;
    const wt = <f32>load<u16>(ew + (<usize>e << 1)) / BUCKET_SCALE;
    if (wt <= ldf(thresh, a) && wt <= ldf(thresh, b)) {
      if (ldi(size, a) < ldi(size, b)) { const t = a; a = b; b = t; }
      sti(parent, b, a);
      const s = ldi(size, a) + ldi(size, b);
      sti(size, a, s);
      stf(thresh, a, wt + k / <f32>s);
    }
  }
  for (let q = 0; q < m; q++) {
    const e = ldi(order, q);
    let a = find(parent, ldi(ea, e));
    let b = find(parent, ldi(eb, e));
    if (a == b) continue;
    if (ldi(size, a) < minSize || ldi(size, b) < minSize) {
      if (ldi(size, a) < ldi(size, b)) { const t = a; a = b; b = t; }
      sti(parent, b, a);
      sti(size, a, ldi(size, a) + ldi(size, b));
    }
  }
  const dense = alloc(n * 4);
  memory.fill(dense, 0xff, <usize>n * 4);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const r = find(parent, i);
    let id = ldi(dense, r);
    if (id < 0) {
      id = count++;
      sti(dense, r, id);
    }
    sti(labels, i, id);
  }
  heapTop = heapMark;
  return count;
}

// ---------------------------------------------------------------------------------------------------------
// Region adjacency graph

// Region statistics, indexed by region id.
let rN: usize = 0;       // f32 pixel count
let rL: usize = 0;       // f32 sum of L
let rA: usize = 0;       // f32 sum of a
let rB: usize = 0;       // f32 sum of b
let rX: usize = 0;       // f32 sum of x
let rY: usize = 0;       // f32 sum of y
let rBox: usize = 0;     // i32 x4 bounding box: minX, minY, maxX, maxY
let rBorder: usize = 0;  // f32 length of the image border the region touches (cracks)
let rFg: usize = 0;      // u8 1 when the region belongs to the subject

// Adjacency edges.
let eA: usize = 0;       // i32 region id
let eB: usize = 0;       // i32 region id
let eLen: usize = 0;     // f32 shared boundary length (cracks)
let edgeCount: i32 = 0;

function collectStats(w: i32, h: i32, labels: usize, count: i32, pl: usize, pa: usize, pb: usize): void {
  rN = allocZero(count * 4);
  rL = allocZero(count * 4);
  rA = allocZero(count * 4);
  rB = allocZero(count * 4);
  rX = allocZero(count * 4);
  rY = allocZero(count * 4);
  rBox = alloc(count * 16);
  rBorder = allocZero(count * 4);
  for (let r = 0; r < count; r++) {
    sti(rBox, r * 4, 0x7fffffff);
    sti(rBox, r * 4 + 1, 0x7fffffff);
    sti(rBox, r * 4 + 2, -1);
    sti(rBox, r * 4 + 3, -1);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const r = ldi(labels, i);
      stf(rN, r, ldf(rN, r) + 1.0);
      stf(rL, r, ldf(rL, r) + ldf(pl, i));
      stf(rA, r, ldf(rA, r) + ldf(pa, i));
      stf(rB, r, ldf(rB, r) + ldf(pb, i));
      stf(rX, r, ldf(rX, r) + <f32>x);
      stf(rY, r, ldf(rY, r) + <f32>y);
      const bx = r * 4;
      if (x < ldi(rBox, bx)) sti(rBox, bx, x);
      if (y < ldi(rBox, bx + 1)) sti(rBox, bx + 1, y);
      if (x > ldi(rBox, bx + 2)) sti(rBox, bx + 2, x);
      if (y > ldi(rBox, bx + 3)) sti(rBox, bx + 3, y);
      let border: f32 = 0;
      if (x == 0) border += 1;
      if (y == 0) border += 1;
      if (x == w - 1) border += 1;
      if (y == h - 1) border += 1;
      if (border > 0) stf(rBorder, r, ldf(rBorder, r) + border);
    }
  }
}

/** Builds the adjacency edge list of a label map with an open-addressing hash on (lo, hi) region pairs. */
function buildEdges(w: i32, h: i32, labels: usize, count: i32): void {
  let tableSize = 1024;
  while (tableSize < count * 16) tableSize <<= 1;
  const mask = tableSize - 1;
  const keysLo = alloc(tableSize * 4);
  const keysHi = alloc(tableSize * 4);
  const slot = alloc(tableSize * 4);
  memory.fill(keysLo, 0xff, <usize>tableSize * 4);
  const maxEdges = count * 8 + 16;
  eA = alloc(maxEdges * 4);
  eB = alloc(maxEdges * 4);
  eLen = allocZero(maxEdges * 4);
  edgeCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = ldi(labels, i);
      for (let dir = 0; dir < 2; dir++) {
        let j = -1;
        if (dir == 0) { if (x + 1 < w) j = i + 1; }
        else { if (y + 1 < h) j = i + w; }
        if (j < 0) continue;
        const b = ldi(labels, j);
        if (a == b) continue;
        const lo = min(a, b);
        const hi = max(a, b);
        let hsh = (<u32>lo * 73856093) ^ (<u32>hi * 19349663);
        let s = <i32>(hsh & <u32>mask);
        let e = -1;
        while (true) {
          const kl = ldi(keysLo, s);
          if (kl < 0) {
            if (edgeCount >= maxEdges) break;
            sti(keysLo, s, lo);
            sti(keysHi, s, hi);
            e = edgeCount++;
            sti(slot, s, e);
            sti(eA, e, lo);
            sti(eB, e, hi);
            break;
          }
          if (kl == lo && ldi(keysHi, s) == hi) {
            e = ldi(slot, s);
            break;
          }
          s = (s + 1) & mask;
        }
        if (e < 0) continue;
        stf(eLen, e, ldf(eLen, e) + 1.0);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// Label map clean-up

/** Relabels a map into 4-connected components 0 .. count - 1 (negative labels stay negative). */
function connectedComponents(w: i32, h: i32, src: usize, dst: usize, queue: usize): i32 {
  const n = w * h;
  memory.fill(dst, 0xff, <usize>n * 4);
  let count = 0;
  for (let s = 0; s < n; s++) {
    if (ldi(dst, s) >= 0) continue;
    const l = ldi(src, s);
    if (l < 0) continue;
    const id = count++;
    let head = 0;
    let tail = 0;
    sti(queue, tail++, s);
    sti(dst, s, id);
    while (head < tail) {
      const p = ldi(queue, head++);
      const x = p % w;
      const y = p / w;
      if (x > 0 && ldi(dst, p - 1) < 0 && ldi(src, p - 1) == l) { sti(dst, p - 1, id); sti(queue, tail++, p - 1); }
      if (x + 1 < w && ldi(dst, p + 1) < 0 && ldi(src, p + 1) == l) { sti(dst, p + 1, id); sti(queue, tail++, p + 1); }
      if (y > 0 && ldi(dst, p - w) < 0 && ldi(src, p - w) == l) { sti(dst, p - w, id); sti(queue, tail++, p - w); }
      if (y + 1 < h && ldi(dst, p + w) < 0 && ldi(src, p + w) == l) { sti(dst, p + w, id); sti(queue, tail++, p + w); }
    }
  }
  return count;
}

/**
 * Chamfer (3-4) distance x 3 of each pixel to the nearest pixel that touches another label (4-neighbours)
 * or the image edge; such pixels get 3, so dividing by 3 gives about one unit per pixel.
 */
function boundaryDistance(w: i32, h: i32, labels: usize, dist: usize): void {
  const BIG = 1 << 28;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const l = ldi(labels, i);
      const seed = x == 0 || y == 0 || x == w - 1 || y == h - 1
        || (x > 0 && ldi(labels, i - 1) != l) || (x < w - 1 && ldi(labels, i + 1) != l)
        || (y > 0 && ldi(labels, i - w) != l) || (y < h - 1 && ldi(labels, i + w) != l);
      sti(dist, i, seed ? 3 : BIG);
    }
  }
  for (let y = 1; y < h; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let d = ldi(dist, i);
      d = min(d, ldi(dist, i - 1) + 3);
      d = min(d, ldi(dist, i - w) + 3);
      d = min(d, ldi(dist, i - w - 1) + 4);
      d = min(d, ldi(dist, i - w + 1) + 4);
      sti(dist, i, d);
    }
  }
  for (let y = h - 2; y >= 0; y--) {
    for (let x = w - 2; x >= 1; x--) {
      const i = y * w + x;
      let d = ldi(dist, i);
      d = min(d, ldi(dist, i + 1) + 3);
      d = min(d, ldi(dist, i + w) + 3);
      d = min(d, ldi(dist, i + w + 1) + 4);
      d = min(d, ldi(dist, i + w - 1) + 4);
      sti(dist, i, d);
    }
  }
}

/**
 * Removes components smaller than `minArea` pixels or with no pixel deeper than `minRadius` from the
 * boundary. Their pixels, and any pixels already marked -2 (free, e.g. ink), are handed to the nearest
 * surviving component by a breadth-first flood, or become outside (-1) when no surviving component reaches
 * them. Works in place on a 4-connected component map where -1 means outside; returns how many components
 * were removed. The largest component survives.
 */
function dropWeakRegions(w: i32, h: i32, labels: usize, count: i32, minArea: f32, minRadius: f32,
                         dist: usize, queue: usize): i32 {
  if (count == 0) return 0;
  const n = w * h;
  const area = allocZero(count * 4);
  const depth = allocZero(count * 4);
  boundaryDistance(w, h, labels, dist);
  for (let i = 0; i < n; i++) {
    const l = ldi(labels, i);
    if (l < 0) continue;
    sti(area, l, ldi(area, l) + 1);
    const d = ldi(dist, i);
    if (d > ldi(depth, l)) sti(depth, l, d);
  }
  let largest = 0;
  for (let l = 1; l < count; l++) if (ldi(area, l) > ldi(area, largest)) largest = l;
  const drop = allocZero(count);
  let dropped = 0;
  for (let l = 0; l < count; l++) {
    if (l == largest) continue;
    if (<f32>ldi(area, l) < minArea || <f32>ldi(depth, l) / 3.0 < minRadius) {
      stb(drop, l, 1);
      dropped++;
    }
  }
  const FREE = -2;
  for (let i = 0; i < n; i++) {
    const l = ldi(labels, i);
    if (l >= 0 && ldb(drop, l) != 0) sti(labels, i, FREE);
  }
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (ldi(labels, i) < 0) continue;
    const x = i % w;
    const y = i / w;
    if ((x > 0 && ldi(labels, i - 1) == FREE) || (x + 1 < w && ldi(labels, i + 1) == FREE)
      || (y > 0 && ldi(labels, i - w) == FREE) || (y + 1 < h && ldi(labels, i + w) == FREE)) {
      sti(queue, tail++, i);
    }
  }
  let head = 0;
  while (head < tail) {
    const p = ldi(queue, head++);
    const l = ldi(labels, p);
    const x = p % w;
    const y = p / w;
    if (x > 0 && ldi(labels, p - 1) == FREE) { sti(labels, p - 1, l); sti(queue, tail++, p - 1); }
    if (x + 1 < w && ldi(labels, p + 1) == FREE) { sti(labels, p + 1, l); sti(queue, tail++, p + 1); }
    if (y > 0 && ldi(labels, p - w) == FREE) { sti(labels, p - w, l); sti(queue, tail++, p - w); }
    if (y + 1 < h && ldi(labels, p + w) == FREE) { sti(labels, p + w, l); sti(queue, tail++, p + w); }
  }
  for (let i = 0; i < n; i++) if (ldi(labels, i) == FREE) sti(labels, i, -1);
  return dropped;
}

/**
 * Removes separate pieces of the subject (4-connected areas of labels >= 0) smaller than `fraction` of the
 * largest piece by setting them to -1. `ids` and `queue` are w * h * 4 byte work buffers.
 */
function dropSmallPieces(w: i32, h: i32, labels: usize, ids: usize, queue: usize, fraction: f32): void {
  const n = w * h;
  memory.fill(ids, 0xff, <usize>n * 4);
  let pieces = 0;
  const sizes = alloc(n * 4);
  for (let s = 0; s < n; s++) {
    if (ldi(labels, s) < 0 || ldi(ids, s) >= 0) continue;
    const id = pieces++;
    let head = 0;
    let tail = 0;
    sti(queue, tail++, s);
    sti(ids, s, id);
    while (head < tail) {
      const p = ldi(queue, head++);
      const x = p % w;
      const y = p / w;
      if (x > 0 && ldi(labels, p - 1) >= 0 && ldi(ids, p - 1) < 0) { sti(ids, p - 1, id); sti(queue, tail++, p - 1); }
      if (x + 1 < w && ldi(labels, p + 1) >= 0 && ldi(ids, p + 1) < 0) { sti(ids, p + 1, id); sti(queue, tail++, p + 1); }
      if (y > 0 && ldi(labels, p - w) >= 0 && ldi(ids, p - w) < 0) { sti(ids, p - w, id); sti(queue, tail++, p - w); }
      if (y + 1 < h && ldi(labels, p + w) >= 0 && ldi(ids, p + w) < 0) { sti(ids, p + w, id); sti(queue, tail++, p + w); }
    }
    sti(sizes, id, tail);
  }
  let largest = 0;
  for (let k = 0; k < pieces; k++) largest = max(largest, ldi(sizes, k));
  for (let i = 0; i < n; i++) {
    const id = ldi(ids, i);
    if (id >= 0 && <f32>ldi(sizes, id) < fraction * <f32>largest) sti(labels, i, -1);
  }
}

/** Box blur of a f32 plane with a (2r+1) square window, edges clamped, via running sums. */
function boxBlur(w: i32, h: i32, src: usize, dst: usize, tmp: usize, r: i32): void {
  const side: i32 = r * 2 + 1;
  const inv: f32 = 1.0 / <f32>side;
  for (let y = 0; y < h; y++) {
    let acc: f32 = 0;
    for (let k = -r; k <= r; k++) acc += ldf(src, y * w + min(w - 1, max(0, k)));
    for (let x = 0; x < w; x++) {
      stf(tmp, y * w + x, acc * inv);
      acc += ldf(src, y * w + min(w - 1, x + r + 1)) - ldf(src, y * w + max(0, x - r));
    }
  }
  for (let x = 0; x < w; x++) {
    let acc: f32 = 0;
    for (let k = -r; k <= r; k++) acc += ldf(tmp, min(h - 1, max(0, k)) * w + x);
    for (let y = 0; y < h; y++) {
      stf(dst, y * w + x, acc * inv);
      acc += ldf(tmp, min(h - 1, y + r + 1) * w + x) - ldf(tmp, max(0, y - r) * w + x);
    }
  }
}

/**
 * Smooths the outline of the subject (labels >= 0 against outside = -1): the inside mask is blurred three
 * times with a box of radius r (close to a Gaussian) and thresholded at one half. Pixels that leave the
 * subject become -1; pixels that join take the label of the nearest subject pixel. Edits `labels` in place;
 * the three buffers are w * h * 4 byte work space.
 */
function smoothSilhouette(w: i32, h: i32, labels: usize, r: i32, bufA: usize, bufB: usize, queue: usize): void {
  const n = w * h;
  const extra = alloc(n * 4);
  for (let i = 0; i < n; i++) stf(bufA, i, ldi(labels, i) >= 0 ? 1.0 : 0.0);
  boxBlur(w, h, bufA, bufA, bufB, r);
  boxBlur(w, h, bufA, bufA, bufB, r);
  boxBlur(w, h, bufA, extra, bufB, r);
  const FREE = -2;
  for (let i = 0; i < n; i++) {
    const inside = ldf(extra, i) >= 0.5;
    const l = ldi(labels, i);
    if (inside && l < 0) sti(labels, i, FREE);
    else if (!inside && l >= 0) sti(labels, i, -1);
  }
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (ldi(labels, i) < 0) continue;
    const x = i % w;
    const y = i / w;
    if ((x > 0 && ldi(labels, i - 1) == FREE) || (x + 1 < w && ldi(labels, i + 1) == FREE)
      || (y > 0 && ldi(labels, i - w) == FREE) || (y + 1 < h && ldi(labels, i + w) == FREE)) {
      sti(queue, tail++, i);
    }
  }
  let head = 0;
  while (head < tail) {
    const p = ldi(queue, head++);
    const l = ldi(labels, p);
    const x = p % w;
    const y = p / w;
    if (x > 0 && ldi(labels, p - 1) == FREE) { sti(labels, p - 1, l); sti(queue, tail++, p - 1); }
    if (x + 1 < w && ldi(labels, p + 1) == FREE) { sti(labels, p + 1, l); sti(queue, tail++, p + 1); }
    if (y > 0 && ldi(labels, p - w) == FREE) { sti(labels, p - w, l); sti(queue, tail++, p - w); }
    if (y + 1 < h && ldi(labels, p + w) == FREE) { sti(labels, p + w, l); sti(queue, tail++, p + w); }
  }
  for (let i = 0; i < n; i++) if (ldi(labels, i) == FREE) sti(labels, i, -1);
}

// ---------------------------------------------------------------------------------------------------------
// Detail lines

/** Separable Gaussian blur of a f32 plane. */
function gaussian(w: i32, h: i32, src: usize, dst: usize, tmp: usize, sigma: f32): void {
  const radius = max(1, <i32>Mathf.ceil(sigma * 3.0));
  const kernel = alloc((2 * radius + 1) * 4);
  let total: f32 = 0;
  for (let k = -radius; k <= radius; k++) {
    const v = Mathf.exp(-<f32>(k * k) / (2.0 * sigma * sigma));
    stf(kernel, k + radius, v);
    total += v;
  }
  for (let k = 0; k <= 2 * radius; k++) stf(kernel, k, ldf(kernel, k) / total);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc: f32 = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = min(w - 1, max(0, x + k));
        acc += ldf(kernel, k + radius) * ldf(src, y * w + xx);
      }
      stf(tmp, y * w + x, acc);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc: f32 = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = min(h - 1, max(0, y + k));
        acc += ldf(kernel, k + radius) * ldf(tmp, yy * w + x);
      }
      stf(dst, y * w + x, acc);
    }
  }
}

/** One Zhang-Suen thinning sub-iteration over a 0/1 mask; returns how many pixels were removed. */
function thinPass(w: i32, h: i32, mask: usize, marks: usize, second: bool): i32 {
  let removed = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      stb(marks, i, 0);
      if (ldb(mask, i) == 0) continue;
      const p2 = <i32>ldb(mask, i - w);
      const p3 = <i32>ldb(mask, i - w + 1);
      const p4 = <i32>ldb(mask, i + 1);
      const p5 = <i32>ldb(mask, i + w + 1);
      const p6 = <i32>ldb(mask, i + w);
      const p7 = <i32>ldb(mask, i + w - 1);
      const p8 = <i32>ldb(mask, i - 1);
      const p9 = <i32>ldb(mask, i - w - 1);
      const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
      if (b < 2 || b > 6) continue;
      const a = <i32>(p2 == 0 && p3 == 1) + <i32>(p3 == 0 && p4 == 1) + <i32>(p4 == 0 && p5 == 1)
        + <i32>(p5 == 0 && p6 == 1) + <i32>(p6 == 0 && p7 == 1) + <i32>(p7 == 0 && p8 == 1)
        + <i32>(p8 == 0 && p9 == 1) + <i32>(p9 == 0 && p2 == 1);
      if (a != 1) continue;
      if (!second) {
        if (p2 * p4 * p6 != 0 || p4 * p6 * p8 != 0) continue;
      } else {
        if (p2 * p4 * p8 != 0 || p2 * p6 * p8 != 0) continue;
      }
      stb(marks, i, 1);
      removed++;
    }
  }
  if (removed > 0) {
    for (let i = 0; i < w * h; i++) if (ldb(marks, i) != 0) stb(mask, i, 0);
  }
  return removed;
}

/**
 * Collects the 8-connected component of `mask` containing `start` into `queue` (marking `seen`) and returns
 * its size.
 */
function component8(w: i32, h: i32, mask: usize, seen: usize, start: i32, queue: usize): i32 {
  let head = 0;
  let tail = 0;
  sti(queue, tail++, start);
  stb(seen, start, 1);
  while (head < tail) {
    const p = ldi(queue, head++);
    const x = p % w;
    const y = p / w;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        const q = yy * w + xx;
        if (ldb(mask, q) == 0 || ldb(seen, q) != 0) continue;
        stb(seen, q, 1);
        sti(queue, tail++, q);
      }
    }
  }
  return tail;
}

/**
 * Marks small, compact, strongly dark spots inside the drawing (labels >= 0) in `spots`: eyes, noses,
 * pupils. A pixel is dark when its lightness is below the limit and clearly below its wide surroundings
 * (difference of Gaussians on smoothed lightness); a component qualifies when its size, fill ratio, aspect
 * and distance from the outline fit, and at most the spot count of them are kept, darkest first. `scratch`, `dist` and `queue` are w * h * 4 byte work buffers.
 */
function darkSpots(w: i32, h: i32, labels: usize, spots: usize, scratch: usize, dist: usize, queue: usize): void {
  const n = w * h;
  const spotMin = <i32>param(P_SPOT_MIN);
  const spotMax = <i32>param(P_SPOT_MAX);
  const maxL = param(P_SPOT_MAX_L);
  const contrast = param(P_SPOT_CONTRAST);
  const clearance = param(P_SPOT_CLEARANCE) * 3.0;
  const fine = alloc(n * 4);
  const coarse = alloc(n * 4);
  gaussian(w, h, smoothL, fine, scratch, param(P_SPOT_SIGMA));
  gaussian(w, h, smoothL, coarse, scratch, param(P_SURROUND_SIGMA));
  boundaryDistance(w, h, labels, dist);
  const mask = allocZero(n);
  const seen = allocZero(n);
  for (let i = 0; i < n; i++) {
    const dark = ldi(labels, i) >= 0 && ldf(fine, i) < maxL && ldf(coarse, i) - ldf(fine, i) > contrast;
    stb(mask, i, dark ? 1 : 0);
  }
  // Candidate components: start pixel and score (mean darkness against the surroundings).
  const MAX_CANDIDATES = 256;
  const candStart = alloc(MAX_CANDIDATES * 4);
  const candScore = alloc(MAX_CANDIDATES * 4);
  let candidates = 0;
  for (let s = 0; s < n && candidates < MAX_CANDIDATES; s++) {
    if (ldb(mask, s) == 0 || ldb(seen, s) != 0) continue;
    const size = component8(w, h, mask, seen, s, queue);
    if (size < spotMin || size > spotMax) continue;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    let nearOutline = false;
    let darkness: f32 = 0;
    for (let k = 0; k < size; k++) {
      const p = ldi(queue, k);
      const x = p % w;
      const y = p / w;
      x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y);
      if (<f32>ldi(dist, p) < clearance) nearOutline = true;
      darkness += ldf(coarse, p) - ldf(fine, p);
    }
    const bw = <f32>(x1 - x0 + 1);
    const bh = <f32>(y1 - y0 + 1);
    if (nearOutline || <f32>size / (bw * bh) < 0.4 || max(bw, bh) > 2.5 * min(bw, bh)) continue;
    sti(candStart, candidates, s);
    stf(candScore, candidates, darkness / <f32>size);
    candidates++;
  }
  const keep = min(candidates, <i32>param(P_SPOT_COUNT));
  memory.fill(seen, 0, <usize>n);
  for (let k = 0; k < keep; k++) {
    let best = -1;
    let bestScore: f32 = -1;
    for (let c = 0; c < candidates; c++) {
      if (ldf(candScore, c) > bestScore) { bestScore = ldf(candScore, c); best = c; }
    }
    stf(candScore, best, -2);
    const size = component8(w, h, mask, seen, ldi(candStart, best), queue);
    for (let q = 0; q < size; q++) stb(spots, ldi(queue, q), 1);
  }
}

/**
 * Canny edge detection on the smoothed Lab image inside the drawing. The image is blurred with the edge
 * sigma, the gradient is taken per channel with Sobel and the strongest channel wins; its magnitude is scaled
 * to an estimated Lab step height (independent of the blur). After non-maximum suppression, pixels above the
 * high threshold seed edges that grow through 8-connected pixels above the low threshold (hysteresis).
 * Pixels closer than the clearance to the drawing outline or near a dark spot are left out. The result is
 * thinned to a one-pixel 8-connected skeleton in `edges`; `strength` gets the step estimate on edge pixels
 * and 0 elsewhere. `scratch`, `dist` and `queue` are w * h * 4 byte work buffers.
 */
function cannyEdges(w: i32, h: i32, labels: usize, spots: usize, edges: usize, strength: usize, scratch: usize,
                    dist: usize, queue: usize): void {
  const n = w * h;
  const sigma = param(P_EDGE_SIGMA);
  const high = param(P_EDGE_HIGH);
  const low = param(P_EDGE_LOW);
  const clearance = param(P_EDGE_CLEARANCE) * 3.0;
  const gl = alloc(n * 4);
  const ga = alloc(n * 4);
  const gb = alloc(n * 4);
  gaussian(w, h, smoothL, gl, scratch, sigma);
  gaussian(w, h, smoothA, ga, scratch, sigma);
  gaussian(w, h, smoothB, gb, scratch, sigma);
  const mag = allocZero(n * 4);
  const dir = allocZero(n);
  // Sobel sums are 8x the derivative; a blurred step of height H peaks at H / (sqrt(2 pi) sigma).
  const toStep: f32 = 2.5066 * sigma / 8.0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let bestM: f32 = 0;
      let bestX: f32 = 0;
      let bestY: f32 = 0;
      for (let c = 0; c < 3; c++) {
        const plane = c == 0 ? gl : (c == 1 ? ga : gb);
        const tl = ldf(plane, i - w - 1), tc = ldf(plane, i - w), tr = ldf(plane, i - w + 1);
        const ml = ldf(plane, i - 1), mr = ldf(plane, i + 1);
        const bl = ldf(plane, i + w - 1), bc = ldf(plane, i + w), br = ldf(plane, i + w + 1);
        const gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
        const gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);
        const m = gx * gx + gy * gy;
        if (m > bestM) { bestM = m; bestX = gx; bestY = gy; }
      }
      stf(mag, i, Mathf.sqrt(bestM) * toStep);
      // Direction bin of the gradient: 0 = horizontal, 1 = diagonal down, 2 = vertical, 3 = diagonal up.
      const ax = Mathf.abs(bestX);
      const ay = Mathf.abs(bestY);
      let d: u8 = 0;
      if (ay > 2.4142 * ax) d = 2;
      else if (ay * 2.4142 >= ax) d = (bestX > 0) == (bestY > 0) ? 1 : 3;
      stb(dir, i, d);
    }
  }
  boundaryDistance(w, h, labels, dist);
  // Non-maximum suppression into the candidate mask: 1 = above low, 2 = above high.
  const cand = allocZero(n);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = ldf(mag, i);
      if (m < low || ldi(labels, i) < 0 || <f32>ldi(dist, i) <= clearance) continue;
      const d = ldb(dir, i);
      const step = d == 0 ? 1 : (d == 1 ? w + 1 : (d == 2 ? w : w - 1));
      if (m < ldf(mag, i - step) || m <= ldf(mag, i + step)) continue;
      stb(cand, i, m >= high ? 2 : 1);
    }
  }
  // Keep clear of dark spots, which are drawn solid.
  const margin = 2;
  for (let i = 0; i < n; i++) {
    if (ldb(spots, i) == 0) continue;
    const x = i % w;
    const y = i / w;
    for (let dy = -margin; dy <= margin; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -margin; dx <= margin; dx++) {
        const xx = x + dx;
        if (xx >= 0 && xx < w) stb(cand, yy * w + xx, 0);
      }
    }
  }
  // Hysteresis.
  memory.fill(edges, 0, <usize>n);
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (ldb(cand, i) == 2) { stb(edges, i, 1); sti(queue, tail++, i); }
  }
  let head = 0;
  while (head < tail) {
    const p = ldi(queue, head++);
    const x = p % w;
    const y = p / w;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        const q = yy * w + xx;
        if (ldb(cand, q) == 0 || ldb(edges, q) != 0) continue;
        stb(edges, q, 1);
        sti(queue, tail++, q);
      }
    }
  }
  for (let x = 0; x < w; x++) { stb(edges, x, 0); stb(edges, (h - 1) * w + x, 0); }
  for (let y = 0; y < h; y++) { stb(edges, y * w, 0); stb(edges, y * w + w - 1, 0); }
  const marks = allocZero(n);
  for (let it = 0; it < 50; it++) {
    const removed = thinPass(w, h, edges, marks, false) + thinPass(w, h, edges, marks, true);
    if (removed == 0) break;
  }
  for (let i = 0; i < n; i++) stf(strength, i, ldb(edges, i) != 0 ? ldf(mag, i) : 0.0);
}

// ---------------------------------------------------------------------------------------------------------
// Subject detection

/**
 * Background probability per superpixel from boundary connectivity (Zhu et al. 2014): how much of the area a
 * superpixel can reach cheaply (geodesic Lab distance over the adjacency graph, all border superpixels linked
 * to each other) lies on the image border. Then foreground weights from background-weighted color contrast,
 * and a smooth saliency in 0..1 from a few Gauss-Seidel sweeps of the weighted least-squares objective.
 * Writes saliency into `sal` (f32 per superpixel).
 */
function saliency(count: i32, w: i32, h: i32, sal: usize): void {
  const mL = alloc(count * 4);
  const mA = alloc(count * 4);
  const mB = alloc(count * 4);
  const mX = alloc(count * 4);
  const mY = alloc(count * 4);
  const side = <f32>max(w, h);
  for (let r = 0; r < count; r++) {
    const n = ldf(rN, r);
    stf(mL, r, ldf(rL, r) / n);
    stf(mA, r, ldf(rA, r) / n);
    stf(mB, r, ldf(rB, r) / n);
    stf(mX, r, ldf(rX, r) / n / side);
    stf(mY, r, ldf(rY, r) / n / side);
  }
  // CSR adjacency with appearance distances.
  const deg = allocZero((count + 1) * 4);
  for (let e = 0; e < edgeCount; e++) {
    sti(deg, ldi(eA, e) + 1, ldi(deg, ldi(eA, e) + 1) + 1);
    sti(deg, ldi(eB, e) + 1, ldi(deg, ldi(eB, e) + 1) + 1);
  }
  for (let r = 1; r <= count; r++) sti(deg, r, ldi(deg, r) + ldi(deg, r - 1));
  const fillPos = alloc(count * 4);
  for (let r = 0; r < count; r++) sti(fillPos, r, ldi(deg, r));
  const adj = alloc(edgeCount * 2 * 4);
  const adjW = alloc(edgeCount * 2 * 4);
  for (let e = 0; e < edgeCount; e++) {
    const a = ldi(eA, e);
    const b = ldi(eB, e);
    const dl = ldf(mL, a) - ldf(mL, b);
    const da = ldf(mA, a) - ldf(mA, b);
    const db = ldf(mB, a) - ldf(mB, b);
    const d = Mathf.sqrt(dl * dl + da * da + db * db);
    let pa = ldi(fillPos, a);
    sti(adj, pa, b); stf(adjW, pa, d); sti(fillPos, a, pa + 1);
    let pb = ldi(fillPos, b);
    sti(adj, pb, a); stf(adjW, pb, d); sti(fillPos, b, pb + 1);
  }
  const border = alloc(count * 4);
  let borderCount = 0;
  for (let r = 0; r < count; r++) if (ldf(rBorder, r) > 0) sti(border, borderCount++, r);

  // Dijkstra from every superpixel with a lazy binary heap.
  const heapCap = edgeCount * 2 + borderCount * borderCount + count + 16;
  const heapNode = alloc(heapCap * 4);
  const heapKey = alloc(heapCap * 4);
  const dist = alloc(count * 4);
  const done = alloc(count);
  const wbg = alloc(count * 4);
  const sigmaClr: f32 = 10.0;
  const inv2s2: f32 = 1.0 / (2.0 * sigmaClr * sigmaClr);
  for (let src = 0; src < count; src++) {
    for (let r = 0; r < count; r++) stf(dist, r, Infinity);
    memory.fill(done, 0, <usize>count);
    let size = 0;
    stf(dist, src, 0);
    // push
    sti(heapNode, 0, src); stf(heapKey, 0, 0); size = 1;
    while (size > 0) {
      const u = ldi(heapNode, 0);
      const du = ldf(heapKey, 0);
      // pop
      size--;
      if (size > 0) {
        const lastN = ldi(heapNode, size);
        const lastK = ldf(heapKey, size);
        let i = 0;
        while (true) {
          const l = 2 * i + 1;
          if (l >= size) break;
          let c = l;
          if (l + 1 < size && ldf(heapKey, l + 1) < ldf(heapKey, l)) c = l + 1;
          if (ldf(heapKey, c) >= lastK) break;
          sti(heapNode, i, ldi(heapNode, c)); stf(heapKey, i, ldf(heapKey, c));
          i = c;
        }
        sti(heapNode, i, lastN); stf(heapKey, i, lastK);
      }
      if (ldb(done, u) != 0 || du > ldf(dist, u)) continue;
      stb(done, u, 1);
      const begin = ldi(deg, u);
      const end = ldi(deg, u + 1);
      const extra = ldf(rBorder, u) > 0 ? borderCount : 0;
      for (let k = 0; k < (end - begin) + extra; k++) {
        let v: i32;
        let wt: f32;
        if (k < end - begin) {
          v = ldi(adj, begin + k);
          wt = ldf(adjW, begin + k);
        } else {
          v = ldi(border, k - (end - begin));
          const dl = ldf(mL, u) - ldf(mL, v);
          const da = ldf(mA, u) - ldf(mA, v);
          const db = ldf(mB, u) - ldf(mB, v);
          wt = Mathf.sqrt(dl * dl + da * da + db * db);
        }
        const nd = du + wt;
        if (nd < ldf(dist, v) && size < heapCap) {
          stf(dist, v, nd);
          let i = size++;
          while (i > 0) {
            const parentIdx = (i - 1) >> 1;
            if (ldf(heapKey, parentIdx) <= nd) break;
            sti(heapNode, i, ldi(heapNode, parentIdx)); stf(heapKey, i, ldf(heapKey, parentIdx));
            i = parentIdx;
          }
          sti(heapNode, i, v); stf(heapKey, i, nd);
        }
      }
    }
    let areaSum: f32 = 0;
    let borderSum: f32 = 0;
    for (let r = 0; r < count; r++) {
      const d = ldf(dist, r);
      const g = Mathf.exp(-d * d * inv2s2);
      areaSum += ldf(rN, r) * g;
      borderSum += ldf(rBorder, r) * g;
    }
    const bndCon = borderSum / Mathf.sqrt(max<f32>(areaSum, 1.0));
    stf(wbg, src, 1.0 - Mathf.exp(-bndCon * bndCon * 0.5));
  }

  // Background-weighted contrast.
  const wfg = alloc(count * 4);
  let maxFg: f32 = 0;
  const inv2spa: f32 = 1.0 / (2.0 * 0.25 * 0.25);
  for (let p = 0; p < count; p++) {
    let num: f32 = 0;
    let den: f32 = 0;
    for (let q = 0; q < count; q++) {
      const dx = ldf(mX, p) - ldf(mX, q);
      const dy = ldf(mY, p) - ldf(mY, q);
      const ws = ldf(rN, q) * Mathf.exp(-(dx * dx + dy * dy) * inv2spa);
      const dl = ldf(mL, p) - ldf(mL, q);
      const da = ldf(mA, p) - ldf(mA, q);
      const db = ldf(mB, p) - ldf(mB, q);
      num += Mathf.sqrt(dl * dl + da * da + db * db) * ws * ldf(wbg, q);
      den += ws;
    }
    const v = den > 0 ? num / den : 0;
    stf(wfg, p, v);
    if (v > maxFg) maxFg = v;
  }
  for (let p = 0; p < count; p++) stf(wfg, p, maxFg > 0 ? ldf(wfg, p) / maxFg : 0);

  // Smooth saliency: minimise sum wbg s^2 + wfg (s - 1)^2 + sum_adj w_pq (s_p - s_q)^2.
  for (let p = 0; p < count; p++) stf(sal, p, ldf(wfg, p));
  for (let it = 0; it < 40; it++) {
    for (let p = 0; p < count; p++) {
      let num = ldf(wfg, p);
      let den = ldf(wfg, p) + ldf(wbg, p);
      const begin = ldi(deg, p);
      const end = ldi(deg, p + 1);
      for (let k = begin; k < end; k++) {
        const d = ldf(adjW, k);
        const wpq = Mathf.exp(-d * d * inv2s2) + 0.1;
        num += wpq * ldf(sal, ldi(adj, k));
        den += wpq;
      }
      stf(sal, p, den > 0 ? num / den : 0);
    }
  }
}

// Max-flow graph (Dinic) over superpixels plus a source (subject) and a sink (background).
let fHead: usize = 0;   // i32 first arc per node, -1 = none
let fNext: usize = 0;   // i32 next arc of the same tail
let fTo: usize = 0;     // i32 head node of the arc
let fCap: usize = 0;    // f32 residual capacity; arcs come in pairs (a, a ^ 1)
let fArcs: i32 = 0;

function flowInit(nodes: i32, arcs: i32): void {
  fHead = alloc(nodes * 4);
  memory.fill(fHead, 0xff, <usize>nodes * 4);
  fNext = alloc(arcs * 4);
  fTo = alloc(arcs * 4);
  fCap = alloc(arcs * 4);
  fArcs = 0;
}

/** Adds an arc u -> v with capacity `forward` and its reverse with capacity `backward`. */
function flowEdge(u: i32, v: i32, forward: f32, backward: f32): void {
  sti(fTo, fArcs, v); stf(fCap, fArcs, forward); sti(fNext, fArcs, ldi(fHead, u)); sti(fHead, u, fArcs); fArcs++;
  sti(fTo, fArcs, u); stf(fCap, fArcs, backward); sti(fNext, fArcs, ldi(fHead, v)); sti(fHead, v, fArcs); fArcs++;
}

/**
 * Maximum flow from `source` to `sink` by Dinic's algorithm (BFS levels, then blocking flows found by
 * iterative DFS). Afterwards `level` (i32 per node) is >= 0 exactly for the nodes still reachable from the
 * source in the residual graph, i.e. the source side of a minimum cut.
 */
function maxFlow(nodes: i32, source: i32, sink: i32, level: usize): void {
  const queue = alloc(nodes * 4);
  const iter = alloc(nodes * 4);
  const pathArc = alloc(nodes * 4);
  const EPS: f32 = 1e-6;
  for (let round = 0; round < 1000; round++) {
    memory.fill(level, 0xff, <usize>nodes * 4);
    sti(level, source, 0);
    let head = 0;
    let tail = 0;
    sti(queue, tail++, source);
    while (head < tail) {
      const u = ldi(queue, head++);
      for (let a = ldi(fHead, u); a >= 0; a = ldi(fNext, a)) {
        const v = ldi(fTo, a);
        if (ldf(fCap, a) > EPS && ldi(level, v) < 0) {
          sti(level, v, ldi(level, u) + 1);
          sti(queue, tail++, v);
        }
      }
    }
    if (ldi(level, sink) < 0) return;
    for (let u = 0; u < nodes; u++) sti(iter, u, ldi(fHead, u));
    // Blocking flow: walk down the level graph, push along a full path, retreat on dead ends.
    let depth = 0;
    let u = source;
    while (true) {
      if (u == sink) {
        let push: f32 = Infinity;
        for (let k = 0; k < depth; k++) push = min(push, ldf(fCap, ldi(pathArc, k)));
        for (let k = 0; k < depth; k++) {
          const a = ldi(pathArc, k);
          stf(fCap, a, ldf(fCap, a) - push);
          stf(fCap, a ^ 1, ldf(fCap, a ^ 1) + push);
        }
        depth = 0;
        u = source;
        continue;
      }
      let advanced = false;
      while (ldi(iter, u) >= 0) {
        const a = ldi(iter, u);
        const v = ldi(fTo, a);
        if (ldf(fCap, a) > EPS && ldi(level, v) == ldi(level, u) + 1) {
          sti(pathArc, depth++, a);
          u = v;
          advanced = true;
          break;
        }
        sti(iter, u, ldi(fNext, a));
      }
      if (advanced) continue;
      if (u == source) break;
      sti(level, u, -2);
      depth--;
      const back = ldi(pathArc, depth);
      u = ldi(fTo, back ^ 1);
      sti(iter, u, ldi(fNext, ldi(iter, u)));
    }
  }
}

/**
 * GrabCut on the superpixel graph: starting from the labeling in rFg, fits a color density (Gaussian
 * kernels over superpixel mean colors, area weighted) to the subject and to the background, then relabels
 * every superpixel by a minimum cut that balances the two densities, the saliency, a background prior for
 * superpixels on the image border (or, with a hint, a ban on superpixels centered outside the hint
 * rectangle), and a cost for cutting between similar neighbours. Repeats three times.
 */
function refineSubject(count: i32, sal: usize, hint: bool): void {
  const mL = alloc(count * 4);
  const mA = alloc(count * 4);
  const mB = alloc(count * 4);
  for (let r = 0; r < count; r++) {
    const n = ldf(rN, r);
    stf(mL, r, ldf(rL, r) / n);
    stf(mA, r, ldf(rA, r) / n);
    stf(mB, r, ldf(rB, r) / n);
  }
  const level = alloc((count + 2) * 4);
  const source = count;
  const sink = count + 1;
  const inv2k: f32 = 1.0 / (2.0 * 7.0 * 7.0);
  const inv2e: f32 = 1.0 / (2.0 * 10.0 * 10.0);
  const GAMMA: f32 = 4.0;
  const SALIENCY_WEIGHT: f32 = 1.5;
  const BORDER_WEIGHT: f32 = 3.0;
  for (let iteration = 0; iteration < 3; iteration++) {
    let fgArea: f32 = 0;
    let bgArea: f32 = 0;
    for (let r = 0; r < count; r++) {
      if (ldb(rFg, r) != 0) fgArea += ldf(rN, r); else bgArea += ldf(rN, r);
    }
    if (fgArea <= 0 || bgArea <= 0) return;
    flowInit(count + 2, count * 4 + edgeCount * 2 + 8);
    for (let p = 0; p < count; p++) {
      let fgLik: f32 = 0;
      let bgLik: f32 = 0;
      for (let q = 0; q < count; q++) {
        const dl = ldf(mL, p) - ldf(mL, q);
        const da = ldf(mA, p) - ldf(mA, q);
        const db = ldf(mB, p) - ldf(mB, q);
        const k = ldf(rN, q) * Mathf.exp(-(dl * dl + da * da + db * db) * inv2k);
        if (ldb(rFg, q) != 0) fgLik += k; else bgLik += k;
      }
      // Cost per pixel of labeling p as subject / as background.
      let costFg = -Mathf.log(fgLik / fgArea + 1e-4) + SALIENCY_WEIGHT * (1.0 - ldf(sal, p));
      let costBg = -Mathf.log(bgLik / bgArea + 1e-4) + SALIENCY_WEIGHT * ldf(sal, p);
      if (ldf(rBorder, p) > 0 && !hint) costFg += BORDER_WEIGHT;
      if (hint && !insideHint(p)) costFg += 1000.0;
      const base = min(costFg, costBg);
      const n = ldf(rN, p);
      // Source side = subject: cutting source -> p puts p in the background.
      flowEdge(source, p, (costBg - base) * n, 0);
      flowEdge(p, sink, (costFg - base) * n, 0);
    }
    for (let e = 0; e < edgeCount; e++) {
      const a = ldi(eA, e);
      const b = ldi(eB, e);
      const dl = ldf(mL, a) - ldf(mL, b);
      const da = ldf(mA, a) - ldf(mA, b);
      const db = ldf(mB, a) - ldf(mB, b);
      const wt = GAMMA * ldf(eLen, e) * Mathf.exp(-(dl * dl + da * da + db * db) * inv2e);
      flowEdge(a, b, wt, wt);
    }
    maxFlow(count + 2, source, sink, level);
    let changed = 0;
    for (let r = 0; r < count; r++) {
      const fg: u8 = ldi(level, r) >= 0 ? 1 : 0;
      if (fg != ldb(rFg, r)) changed++;
      stb(rFg, r, fg);
    }
    if (changed == 0) break;
  }
}

/** True when the centroid of superpixel r lies inside the hint rectangle. */
function insideHint(r: i32): bool {
  const n = ldf(rN, r);
  const x = ldf(rX, r) / n;
  const y = ldf(rY, r) / n;
  return x >= param(P_HINT_X0) && x <= param(P_HINT_X1) && y >= param(P_HINT_Y0) && y <= param(P_HINT_Y1);
}

/** Area-weighted Otsu threshold of values in 0..1. */
function otsu(values: usize, weights: usize, count: i32): f32 {
  const BINS = 64;
  const hist = allocZero(BINS * 4);
  let total: f32 = 0;
  for (let i = 0; i < count; i++) {
    const b = min(BINS - 1, max(0, <i32>(ldf(values, i) * <f32>BINS)));
    stf(hist, b, ldf(hist, b) + ldf(weights, i));
    total += ldf(weights, i);
  }
  let sumAll: f32 = 0;
  for (let b = 0; b < BINS; b++) sumAll += <f32>b * ldf(hist, b);
  let wB: f32 = 0;
  let sumB: f32 = 0;
  let best: f32 = -1;
  let bestT = BINS / 2;
  for (let b = 0; b < BINS; b++) {
    wB += ldf(hist, b);
    if (wB <= 0) continue;
    const wF = total - wB;
    if (wF <= 0) break;
    sumB += <f32>b * ldf(hist, b);
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; bestT = b; }
  }
  return (<f32>bestT + 1.0) / <f32>BINS;
}

/**
 * Picks the subject superpixels (rFg = 1): saliency above an Otsu threshold, refined by a superpixel
 * GrabCut, keeping the large connected groups and filling small enclosed holes. Falls back to every superpixel (and returns false) when the
 * split is not convincing: subject too small or too large, too little saliency contrast, running into two
 * or more sides of the image, or covering more than 15% of the image border. In the last two cases the
 * pieces touching the border are dropped first, and the rest is kept when it is still a clear subject.
 * With a hint rectangle the start is the superpixels centered inside it, nothing outside it can join, and
 * the result is kept unless it covers less than 1% of the image.
 */
function pickSubject(count: i32, sal: usize): bool {
  let t = otsu(sal, rN, count);
  t = min<f32>(max<f32>(t, 0.25), 0.6);
  let total: f32 = 0;
  const hint = param(P_HINT) != 0;
  for (let r = 0; r < count; r++) {
    stb(rFg, r, (hint ? insideHint(r) : ldf(sal, r) >= t) ? 1 : 0);
    total += ldf(rN, r);
  }
  const heapMark = heapTop;
  refineSubject(count, sal, hint);
  heapTop = heapMark;
  // Connected groups over the adjacency graph.
  const deg = allocZero((count + 1) * 4);
  for (let e = 0; e < edgeCount; e++) {
    sti(deg, ldi(eA, e) + 1, ldi(deg, ldi(eA, e) + 1) + 1);
    sti(deg, ldi(eB, e) + 1, ldi(deg, ldi(eB, e) + 1) + 1);
  }
  for (let r = 1; r <= count; r++) sti(deg, r, ldi(deg, r) + ldi(deg, r - 1));
  const fillPos = alloc(count * 4);
  for (let r = 0; r < count; r++) sti(fillPos, r, ldi(deg, r));
  const adj = alloc(edgeCount * 2 * 4);
  for (let e = 0; e < edgeCount; e++) {
    const a = ldi(eA, e);
    const b = ldi(eB, e);
    sti(adj, ldi(fillPos, a), b); sti(fillPos, a, ldi(fillPos, a) + 1);
    sti(adj, ldi(fillPos, b), a); sti(fillPos, b, ldi(fillPos, b) + 1);
  }
  const group = alloc(count * 4);
  memory.fill(group, 0xff, <usize>count * 4);
  const groupArea = alloc(count * 4);
  const groupBorder = allocZero(count);
  const queue = alloc(count * 4);
  let groups = 0;
  for (let s = 0; s < count; s++) {
    if (ldi(group, s) >= 0) continue;
    const kind = ldb(rFg, s);
    const g = groups++;
    let area: f32 = 0;
    let head = 0;
    let tail = 0;
    sti(queue, tail++, s);
    sti(group, s, g);
    while (head < tail) {
      const u = ldi(queue, head++);
      area += ldf(rN, u);
      if (ldf(rBorder, u) > 0) stb(groupBorder, g, 1);
      for (let k = ldi(deg, u); k < ldi(deg, u + 1); k++) {
        const v = ldi(adj, k);
        if (ldi(group, v) >= 0 || ldb(rFg, v) != kind) continue;
        sti(group, v, g);
        sti(queue, tail++, v);
      }
    }
    stf(groupArea, g, area);
  }
  let largestFg: f32 = 0;
  for (let r = 0; r < count; r++) {
    if (ldb(rFg, r) != 0) largestFg = max(largestFg, ldf(groupArea, ldi(group, r)));
  }
  for (let r = 0; r < count; r++) {
    const g = ldi(group, r);
    if (ldb(rFg, r) != 0 && ldf(groupArea, g) < 0.2 * largestFg) stb(rFg, r, 0);
  }
  let fgArea: f32 = 0;
  for (let r = 0; r < count; r++) if (ldb(rFg, r) != 0) fgArea += ldf(rN, r);
  for (let r = 0; r < count; r++) {
    const g = ldi(group, r);
    if (ldb(rFg, r) == 0 && ldb(groupBorder, g) == 0 && ldf(groupArea, g) < 0.15 * fgArea) stb(rFg, r, 1);
  }
  fgArea = 0;
  let salFg: f32 = 0;
  let salBg: f32 = 0;
  for (let r = 0; r < count; r++) {
    if (ldb(rFg, r) != 0) { fgArea += ldf(rN, r); salFg += ldf(sal, r) * ldf(rN, r); }
    else salBg += ldf(sal, r) * ldf(rN, r);
  }
  const bgArea = total - fgArea;
  const frac = fgArea / total;
  const contrast = (fgArea > 0 ? salFg / fgArea : 0) - (bgArea > 0 ? salBg / bgArea : 0);
  sti(info, 7, <i32>(frac * 1000));
  sti(info, 8, <i32>(contrast * 1000));
  sti(info, 9, <i32>(t * 1000));
  // Sides of the image the subject runs into (more than 4% of the side has subject within a thin band),
  // and the share of the whole image border covered that way.
  let sides = 0;
  let coveredAll = 0;
  const band = max(2, min(imgW, imgH) / 50);
  for (let side = 0; side < 4; side++) {
    const length = side < 2 ? imgW : imgH;
    let covered = 0;
    for (let k = 0; k < length; k++) {
      let hit = false;
      for (let d = 0; d < band && !hit; d++) {
        let p: i32;
        if (side == 0) p = d * imgW + k;
        else if (side == 1) p = (imgH - 1 - d) * imgW + k;
        else if (side == 2) p = k * imgW + d;
        else p = k * imgW + imgW - 1 - d;
        if (ldb(rFg, ldi(segMap, p)) != 0) hit = true;
      }
      if (hit) covered++;
    }
    if (<f32>covered > 0.04 * <f32>length) sides++;
    coveredAll += covered;
  }
  const perimeter: i32 = (imgW + imgH) * 2;
  const borderShare = <f32>coveredAll / <f32>perimeter;
  sti(info, 11, <i32>(borderShare * 1000));
  sti(info, 10, sides);
  let touching = !hint && (sides >= 2 || borderShare > 0.15);
  if (touching) {
    // Try the subject without the pieces that run into the image border: a compact subject next to some
    // salient clutter at the edge survives this, a subject cut off by the frame does not.
    let inner: f32 = 0;
    let innerSal: f32 = 0;
    for (let r = 0; r < count; r++) {
      if (ldb(rFg, r) == 0) continue;
      if (ldb(groupBorder, ldi(group, r)) != 0) stb(rFg, r, 0);
      else { inner += ldf(rN, r); innerSal += ldf(sal, r) * ldf(rN, r); }
    }
    const rest = total - inner;
    const innerContrast = (inner > 0 ? innerSal / inner : 0) - (rest > 0 ? (salFg + salBg - innerSal) / rest : 0);
    if (inner >= 0.06 * total && inner >= 0.4 * fgArea && innerContrast >= param(P_SUBJECT_CONTRAST)) {
      touching = false;
      fgArea = inner;
      sti(info, 12, 1);
    }
  }
  const fracNow = fgArea / total;
  if (hint) {
    if (fracNow >= 0.01) return true;
    for (let r = 0; r < count; r++) stb(rFg, r, 1);
    return false;
  }
  if (fracNow < 0.04 || fracNow > 0.75 || contrast < param(P_SUBJECT_CONTRAST) || touching) {
    for (let r = 0; r < count; r++) stb(rFg, r, 1);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------------------
// Entry points

const MAX_SUPERPIXELS = 1200;

let imgW: i32 = 0;
let imgH: i32 = 0;
let segMap: usize = 0;
let segCount: i32 = 0;
let smoothL: usize = 0;
let smoothA: usize = 0;
let smoothB: usize = 0;
let subjectMode = false;

/**
 * First stage: converts and smooths the RGBA image at `rgba` (w * h * 4 bytes), over-segments it into
 * superpixels and decides whether a subject can be isolated (see infoPtr()). Uses the smoothing and
 * superpixel parameters. Returns the superpixel count.
 */
export function analyze(rgba: usize, w: i32, h: i32): i32 {
  memory.fill(info, 0, 16 * 4);
  imgW = w;
  imgH = h;
  const n = w * h;
  if (!srgbLutReady) buildSrgbLut();
  let l0 = alloc(n * 4);
  let a0 = alloc(n * 4);
  let b0 = alloc(n * 4);
  let l1 = alloc(n * 4);
  let a1 = alloc(n * 4);
  let b1 = alloc(n * 4);
  toLab(rgba, n, l0, a0, b0);
  const iterations = <i32>param(P_SMOOTH_ITERATIONS);
  const radius = max(1, <i32>param(P_SMOOTH_RADIUS));
  const sigmaRange = param(P_SMOOTH_RANGE);
  for (let it = 0; it < iterations; it++) {
    bilateral(w, h, radius, sigmaRange, l0, a0, b0, l1, a1, b1);
    let t = l0; l0 = l1; l1 = t;
    t = a0; a0 = a1; a1 = t;
    t = b0; b0 = b1; b1 = t;
  }
  smoothL = l0;
  smoothA = a0;
  smoothB = b0;
  segMap = alloc(n * 4);
  // Busy photos are re-segmented coarser so the superpixel graph stays small enough for the all-pairs
  // saliency and the merging, which grow quadratically with it.
  let k = param(P_FZ_K);
  let minSize = <i32>param(P_FZ_MIN);
  segCount = felzenszwalb(w, h, l0, a0, b0, k, minSize, segMap);
  for (let attempt = 0; attempt < 4 && segCount > MAX_SUPERPIXELS; attempt++) {
    k *= 2.0;
    minSize *= 2;
    segCount = felzenszwalb(w, h, l0, a0, b0, k, minSize, segMap);
  }
  collectStats(w, h, segMap, segCount, l0, a0, b0);
  buildEdges(w, h, segMap, segCount);
  rFg = alloc(segCount);
  subjectMode = false;
  if (param(P_SCENE) == 0 && segCount > 2) {
    const sal = alloc(segCount * 4);
    saliency(segCount, w, h, sal);
    subjectMode = pickSubject(segCount, sal);
  } else {
    for (let r = 0; r < segCount; r++) stb(rFg, r, 1);
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  let fgPixels = 0;
  for (let r = 0; r < segCount; r++) {
    if (ldb(rFg, r) == 0) continue;
    fgPixels += <i32>ldf(rN, r);
    x0 = min(x0, ldi(rBox, r * 4));
    y0 = min(y0, ldi(rBox, r * 4 + 1));
    x1 = max(x1, ldi(rBox, r * 4 + 2));
    y1 = max(y1, ldi(rBox, r * 4 + 3));
  }
  sti(info, 0, subjectMode ? 1 : 0);
  sti(info, 1, x0);
  sti(info, 2, y0);
  sti(info, 3, x1);
  sti(info, 4, y1);
  sti(info, 5, segCount);
  sti(info, 6, fgPixels);
  return segCount;
}

/**
 * Second stage, after analyze() on the same image and with the size parameters set: builds the smoothed
 * subject mask (maskPtr(); the whole image in scene mode), the dark spot mask (blobsPtr()) and the edge
 * skeleton with its strength (edgesPtr(), strengthPtr()). Returns the number of pixels inside the drawing.
 * The mask may be edited in place before regions() is called.
 */
export function finish(): i32 {
  const w = imgW;
  const h = imgH;
  const n = w * h;
  outMask = alloc(n * 4);
  for (let i = 0; i < n; i++) sti(outMask, i, ldb(rFg, ldi(segMap, i)) != 0 ? 0 : -1);
  const tmp = alloc(n * 4);
  const queue = alloc(n * 4);
  const dist = alloc(n * 4);
  const silhouetteRadius = <i32>param(P_SILHOUETTE_RADIUS);
  if (subjectMode) {
    if (silhouetteRadius > 0) smoothSilhouette(w, h, outMask, silhouetteRadius, tmp, dist, queue);
    dropSmallPieces(w, h, outMask, tmp, queue, param(P_PIECE_FRACTION));
  }
  outBlobs = allocZero(n);
  darkSpots(w, h, outMask, outBlobs, tmp, dist, queue);
  outEdges = allocZero(n);
  outStrength = alloc(n * 4);
  cannyEdges(w, h, outMask, outBlobs, outEdges, outStrength, tmp, dist, queue);
  let inside = 0;
  for (let i = 0; i < n; i++) if (ldi(outMask, i) >= 0) inside++;
  return inside;
}

/**
 * Third stage, after finish(): splits the drawing area of the subject mask into regions along the ink mask
 * at `ink` (u8 per pixel, 1 = ink; lines must be 4-connected to separate areas). Areas smaller than the
 * minimum area or thinner than the minimum radius are merged into their neighbours, and ink pixels are
 * handed to the nearest area, so the regions tile the drawing. Afterwards labelsPtr() holds the 4-connected
 * label map (-1 outside). Returns the region count.
 */
export function regions(ink: usize): i32 {
  const w = imgW;
  const h = imgH;
  const n = w * h;
  const FREE = -2;
  const a = alloc(n * 4);
  const b = alloc(n * 4);
  const queue = alloc(n * 4);
  const dist = alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const inside = ldi(outMask, i) >= 0;
    sti(a, i, inside ? (ldb(ink, i) != 0 ? FREE : 0) : -1);
  }
  let count = connectedComponents(w, h, a, b, queue);
  for (let i = 0; i < n; i++) if (ldi(a, i) == FREE) sti(b, i, FREE);
  const minArea = param(P_MIN_AREA);
  const minRadius = param(P_MIN_RADIUS);
  let cur = b;
  let other = a;
  for (let round = 0; round < 4; round++) {
    const dropped = dropWeakRegions(w, h, cur, count, minArea, minRadius, dist, queue);
    count = connectedComponents(w, h, cur, other, queue);
    const t = cur; cur = other; other = t;
    if (dropped == 0 && round > 0) break;
  }
  outLabels = cur;
  return count;
}
