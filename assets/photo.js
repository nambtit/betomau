// Photo to coloring page: turns a photo into the inner markup of an 800 x 800 coloring page, on the device.
// Defines window.BCB_PHOTO = { toColoringPage(source, options) -> Promise<{ svg, regionCount }> }.
// The pixel work (smoothing, subject cut-out, edges, regions) runs in a WebAssembly kernel read from
// window.BCB_PHOTO_WASM (base64) on first use; this file rasterizes the photo, picks and smooths the ink
// lines from the kernel's edge map, and turns the kernel's region map into SVG paths.
(function () {
  'use strict';

  var SIZE = 800;          // drawing space, units
  var MARGIN = 40;         // empty border around the photo frame, units
  var SUBJECT_MARGIN = 60; // empty border around an isolated subject, units
  var WORK_SIDE = 800;     // longest side of the working raster, px
  var INK = '#222';
  var ELLIPSE_SUBJECT_FIT = 0.93; // shape fit (IoU) above which the subject outline becomes an ellipse
  var ELLIPSE_LINE_FIT = 0.85;    // same for closed ink lines
  var ELLIPSE_SPOT_FIT = 0.82;    // same for dark spots

  // Per detail level, in drawing units unless noted: smallest region (inscribed diameter and side of an
  // equal-area square), outline smoothing (Taubin passes at 1 px per unit, simplification tolerance,
  // silhouette blur), dark spots (smallest diameter, count), edges (blur sigma, hysteresis thresholds in
  // Lab step units) and ink lines (shortest, how many, gap bridged at line ends, spacing between lines).
  var LEVELS = {
    1: { minDiameter: 100, minSide: 110, smoothing: 120, tolerance: 4.5, silhouette: 28, spotMin: 14, spotCount: 3,
      edgeSigma: 4.5, edgeHigh: 30, edgeLow: 10, lineMin: 110, lineCount: 5, gap: 40, spacing: 26 },
    2: { minDiameter: 66, minSide: 76, smoothing: 90, tolerance: 3.5, silhouette: 18, spotMin: 12, spotCount: 5,
      edgeSigma: 3.5, edgeHigh: 22, edgeLow: 8, lineMin: 70, lineCount: 12, gap: 34, spacing: 22 },
    3: { minDiameter: 46, minSide: 54, smoothing: 70, tolerance: 2.8, silhouette: 13, spotMin: 10, spotCount: 8,
      edgeSigma: 2.6, edgeHigh: 16, edgeLow: 6, lineMin: 45, lineCount: 24, gap: 28, spacing: 18 },
  };

  var exportsPromise = null;

  /** Instantiates the kernel from the embedded base64 once; later calls share the same instance. */
  function kernel() {
    if (!exportsPromise) {
      exportsPromise = Promise.resolve().then(function () {
        if (typeof window.BCB_PHOTO_WASM !== 'string') throw new Error('photo-wasm.js is not loaded');
        var text = atob(window.BCB_PHOTO_WASM);
        var bytes = new Uint8Array(text.length);
        for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
        return WebAssembly.instantiate(bytes, {});
      }).then(function (result) {
        return result.instance.exports;
      });
      exportsPromise.catch(function () { exportsPromise = null; });
    }
    return exportsPromise;
  }

  function sourceSize(source) {
    var width = source.naturalWidth || source.videoWidth || source.width;
    var height = source.naturalHeight || source.videoHeight || source.height;
    return { width: width, height: height };
  }

  function makeCanvas(width, height) {
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  /**
   * Draws the source into a raster whose longest side is WORK_SIDE px (aspect kept), halving step by step
   * so large photos are averaged rather than aliased. Transparent pixels become white.
   */
  function rasterize(source) {
    var drawable = source;
    if (typeof ImageData !== 'undefined' && source instanceof ImageData) {
      drawable = makeCanvas(source.width, source.height);
      drawable.getContext('2d').putImageData(source, 0, 0);
    }
    var size = sourceSize(drawable);
    if (!size.width || !size.height) throw new Error('the image has no size');
    var scale = WORK_SIDE / Math.max(size.width, size.height);
    var width = Math.max(1, Math.round(size.width * scale));
    var height = Math.max(1, Math.round(size.height * scale));
    var curWidth = size.width;
    var curHeight = size.height;
    while (curWidth / 2 >= width * 1.5 && curHeight / 2 >= height * 1.5) {
      var halfWidth = Math.round(curWidth / 2);
      var halfHeight = Math.round(curHeight / 2);
      var half = makeCanvas(halfWidth, halfHeight);
      var halfContext = half.getContext('2d');
      halfContext.imageSmoothingEnabled = true;
      halfContext.imageSmoothingQuality = 'high';
      halfContext.drawImage(drawable, 0, 0, curWidth, curHeight, 0, 0, halfWidth, halfHeight);
      drawable = half;
      curWidth = halfWidth;
      curHeight = halfHeight;
    }
    var canvas = makeCanvas(width, height);
    var context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(drawable, 0, 0, curWidth, curHeight, 0, 0, width, height);
    return context.getImageData(0, 0, width, height);
  }

  // ---------------------------------------------------------------------------------------------------
  // Planar map: the crack edges between differently labelled pixels, split into chains at junctions.

  var DX = [1, 0, -1, 0];
  var DY = [0, 1, 0, -1];

  /**
   * Splits the boundaries of a label map (pixels outside the map count as label -1) into chains of pixel
   * corners running between junctions (corners where 3 or 4 boundary cracks meet) or forming closed loops.
   * Each chain knows the label on its left and right. Also returns, per label, its boundary loops as lists of
   * half-chains (chain * 2 + 0 = forward, chain * 2 + 1 = reversed) that keep the label on their left.
   */
  function planarMap(labels, width, height, labelCount) {
    var W1 = width + 1;
    var hCount = width * (height + 1);
    var vCount = W1 * height;
    var active = new Uint8Array(hCount + vCount);
    function label(x, y) {
      return x < 0 || y < 0 || x >= width || y >= height ? -1 : labels[y * width + x];
    }
    var x, y;
    for (y = 0; y <= height; y++) {
      for (x = 0; x < width; x++) active[y * width + x] = label(x, y - 1) !== label(x, y) ? 1 : 0;
    }
    for (y = 0; y < height; y++) {
      for (x = 0; x <= width; x++) active[hCount + y * W1 + x] = label(x - 1, y) !== label(x, y) ? 1 : 0;
    }
    function crackId(cx, cy, d) {
      if (d === 0) return cx < width ? cy * width + cx : -1;
      if (d === 1) return cy < height ? hCount + cy * W1 + cx : -1;
      if (d === 2) return cx > 0 ? cy * width + cx - 1 : -1;
      return cy > 0 ? hCount + (cy - 1) * W1 + cx : -1;
    }
    function isActive(cx, cy, d) {
      var id = crackId(cx, cy, d);
      return id >= 0 && active[id] === 1;
    }
    function leftLabel(cx, cy, d) {
      if (d === 0) return label(cx, cy - 1);
      if (d === 1) return label(cx, cy);
      if (d === 2) return label(cx - 1, cy);
      return label(cx - 1, cy - 1);
    }
    function rightLabel(cx, cy, d) {
      if (d === 0) return label(cx, cy);
      if (d === 1) return label(cx - 1, cy);
      if (d === 2) return label(cx - 1, cy - 1);
      return label(cx, cy - 1);
    }
    var junction = new Uint8Array(W1 * (height + 1));
    for (y = 0; y <= height; y++) {
      for (x = 0; x <= width; x++) {
        var degree = 0;
        for (var d = 0; d < 4; d++) if (isActive(x, y, d)) degree++;
        var imageCorner = (x === 0 || x === width) && (y === 0 || y === height);
        junction[y * W1 + x] = degree > 2 || (imageCorner && degree === 2) ? 1 : 0;
      }
    }

    var crackChain = new Int32Array(hCount + vCount).fill(-1);
    var chains = [];
    function walk(startX, startY, startDir) {
      var id = chains.length;
      var points = [startX, startY];
      var cx = startX;
      var cy = startY;
      var dir = startDir;
      var startCorner = startY * W1 + startX;
      var closed = false;
      for (;;) {
        crackChain[crackId(cx, cy, dir)] = id;
        cx += DX[dir];
        cy += DY[dir];
        points.push(cx, cy);
        var corner = cy * W1 + cx;
        if (junction[corner]) break;
        if (corner === startCorner) { closed = true; break; }
        var back = (dir + 2) & 3;
        for (var k = 0; k < 4; k++) {
          if (k !== back && isActive(cx, cy, k)) { dir = k; break; }
        }
      }
      chains.push({
        points: points, closed: closed,
        left: leftLabel(startX, startY, startDir), right: rightLabel(startX, startY, startDir),
        startCorner: startCorner, startDir: startDir, endCorner: cy * W1 + cx, endDir: dir,
      });
    }
    for (y = 0; y <= height; y++) {
      for (x = 0; x <= width; x++) {
        if (!junction[y * W1 + x]) continue;
        for (var d2 = 0; d2 < 4; d2++) {
          var id = crackId(x, y, d2);
          if (id >= 0 && active[id] && crackChain[id] < 0) walk(x, y, d2);
        }
      }
    }
    for (var h = 0; h < hCount; h++) {
      if (active[h] && crackChain[h] < 0) walk(h % width, Math.floor(h / width), 0);
    }

    // Half-chains leaving each junction, keyed by corner * 4 + direction.
    var outgoing = new Map();
    chains.forEach(function (chain, index) {
      if (chain.closed) return;
      outgoing.set(chain.startCorner * 4 + chain.startDir, index * 2);
      outgoing.set(chain.endCorner * 4 + ((chain.endDir + 2) & 3), index * 2 + 1);
    });
    var loops = [];
    for (var l = 0; l < labelCount; l++) loops.push([]);
    var used = new Uint8Array(chains.length * 2);
    chains.forEach(function (chain, index) {
      for (var side = 0; side < 2; side++) {
        var owner = side === 0 ? chain.left : chain.right;
        var start = index * 2 + side;
        if (owner < 0 || used[start]) continue;
        if (chain.closed) {
          used[start] = 1;
          loops[owner].push([start]);
          continue;
        }
        var loop = [];
        var half = start;
        do {
          used[half] = 1;
          loop.push(half);
          var c = chains[half >> 1];
          var corner = (half & 1) ? c.startCorner : c.endCorner;
          var arrival = (half & 1) ? ((c.startDir + 2) & 3) : c.endDir;
          var cx = corner % W1;
          var cy = (corner - cx) / W1;
          var turns = [(arrival + 3) & 3, arrival, (arrival + 1) & 3];
          var next;
          for (var t = 0; t < 3; t++) {
            if (isActive(cx, cy, turns[t])) { next = outgoing.get(corner * 4 + turns[t]); break; }
          }
          half = next;
        } while (half !== undefined && half !== start && !used[half]);
        loops[owner].push(loop);
      }
    });
    return { chains: chains, loops: loops };
  }

  // ---------------------------------------------------------------------------------------------------
  // Curve fitting

  /** Taubin (lambda / mu) smoothing; removes pixel steps without shrinking. Open chains keep their ends. */
  function taubin(points, closed, iterations) {
    var n = points.length / 2;
    if (n < 3) return points.slice();
    var a = Float64Array.from(points);
    var b = new Float64Array(a.length);
    var factors = [0.5, -0.53];
    for (var it = 0; it < iterations; it++) {
      for (var f = 0; f < 2; f++) {
        var lambda = factors[f];
        for (var i = 0; i < n; i++) {
          if (!closed && (i === 0 || i === n - 1)) {
            b[2 * i] = a[2 * i];
            b[2 * i + 1] = a[2 * i + 1];
            continue;
          }
          var p = i === 0 ? n - 1 : i - 1;
          var q = i === n - 1 ? 0 : i + 1;
          b[2 * i] = a[2 * i] + lambda * ((a[2 * p] + a[2 * q]) / 2 - a[2 * i]);
          b[2 * i + 1] = a[2 * i + 1] + lambda * ((a[2 * p + 1] + a[2 * q + 1]) / 2 - a[2 * i + 1]);
        }
        var swap = a; a = b; b = swap;
      }
    }
    return Array.prototype.slice.call(a);
  }

  /** Ramer-Douglas-Peucker on an open polyline [x0, y0, x1, y1, ...]; keeps both ends. */
  function simplify(points, tolerance) {
    var n = points.length / 2;
    if (n <= 2) return points.slice();
    var keep = new Uint8Array(n);
    keep[0] = 1;
    keep[n - 1] = 1;
    var stack = [0, n - 1];
    var tol2 = tolerance * tolerance;
    while (stack.length) {
      var last = stack.pop();
      var first = stack.pop();
      var ax = points[2 * first], ay = points[2 * first + 1];
      var bx = points[2 * last], by = points[2 * last + 1];
      var dx = bx - ax, dy = by - ay;
      var len2 = dx * dx + dy * dy;
      var worst = -1, worstD = tol2;
      for (var i = first + 1; i < last; i++) {
        var px = points[2 * i] - ax, py = points[2 * i + 1] - ay;
        var d2;
        if (len2 === 0) d2 = px * px + py * py;
        else {
          var cross = px * dy - py * dx;
          d2 = cross * cross / len2;
        }
        if (d2 > worstD) { worstD = d2; worst = i; }
      }
      if (worst > 0) {
        keep[worst] = 1;
        stack.push(first, worst, worst, last);
      }
    }
    var out = [];
    for (var k = 0; k < n; k++) if (keep[k]) out.push(points[2 * k], points[2 * k + 1]);
    return out;
  }

  /**
   * Fits cubic Bezier segments through the points (Catmull-Rom style tangents, a hard corner where the turn is
   * sharper than about 65 degrees). Returns [x0, y0, then 6 numbers per segment]. Closed input repeats no point.
   */
  function bezier(points, closed) {
    var n = points.length / 2;
    var out = [points[0], points[1]];
    if (n < 2) return out;
    var segCount = closed ? n : n - 1;
    var tinX = new Float64Array(n), tinY = new Float64Array(n);
    var toutX = new Float64Array(n), toutY = new Float64Array(n);
    var cornerCos = Math.cos(65 * Math.PI / 180);
    for (var i = 0; i < n; i++) {
      var hasPrev = closed || i > 0;
      var hasNext = closed || i < n - 1;
      var p = (i - 1 + n) % n, q = (i + 1) % n;
      var ix = 0, iy = 0, ox = 0, oy = 0, len;
      if (hasPrev) {
        ix = points[2 * i] - points[2 * p]; iy = points[2 * i + 1] - points[2 * p + 1];
        len = Math.hypot(ix, iy) || 1; ix /= len; iy /= len;
      }
      if (hasNext) {
        ox = points[2 * q] - points[2 * i]; oy = points[2 * q + 1] - points[2 * i + 1];
        len = Math.hypot(ox, oy) || 1; ox /= len; oy /= len;
      }
      if (!hasPrev) { ix = ox; iy = oy; }
      if (!hasNext) { ox = ix; oy = iy; }
      if (hasPrev && hasNext && ix * ox + iy * oy > cornerCos) {
        var tx = ix + ox, ty = iy + oy;
        len = Math.hypot(tx, ty) || 1;
        ix = ox = tx / len;
        iy = oy = ty / len;
      }
      tinX[i] = ix; tinY[i] = iy; toutX[i] = ox; toutY[i] = oy;
    }
    for (var s = 0; s < segCount; s++) {
      var a = s, b = (s + 1) % n;
      var ax = points[2 * a], ay = points[2 * a + 1], bx = points[2 * b], by = points[2 * b + 1];
      var third = Math.hypot(bx - ax, by - ay) / 3;
      out.push(ax + toutX[a] * third, ay + toutY[a] * third,
        bx - tinX[b] * third, by - tinY[b] * third, bx, by);
    }
    return out;
  }

  /** Reverses a curve from bezier(): same shape, opposite direction. */
  function reverseCurve(curve) {
    var segs = (curve.length - 2) / 6;
    var out = [curve[curve.length - 2], curve[curve.length - 1]];
    for (var s = segs - 1; s >= 0; s--) {
      var o = 2 + s * 6;
      var startX = s === 0 ? curve[0] : curve[o - 2];
      var startY = s === 0 ? curve[1] : curve[o - 1];
      out.push(curve[o + 2], curve[o + 3], curve[o], curve[o + 1], startX, startY);
    }
    return out;
  }

  /** Smooths and fits one chain of pixel corners into a curve in pixel coordinates. */
  function fitChain(chain, iterations, tolerance) {
    var points = chain.points;
    if (chain.closed) {
      var ring = taubin(points.slice(0, points.length - 2), true, iterations);
      // Split the ring at the point farthest from its first point so RDP sees two open halves.
      var n = ring.length / 2, far = 0, farD = -1;
      for (var i = 1; i < n; i++) {
        var d = Math.hypot(ring[2 * i] - ring[0], ring[2 * i + 1] - ring[1]);
        if (d > farD) { farD = d; far = i; }
      }
      var first = simplify(ring.slice(0, 2 * far + 2), tolerance);
      var second = simplify(ring.slice(2 * far).concat(ring.slice(0, 2)), tolerance);
      var merged = first.concat(second.slice(2, second.length - 2));
      return bezier(merged, true);
    }
    return bezier(simplify(taubin(points, false, iterations), tolerance), false);
  }

  // ---------------------------------------------------------------------------------------------------
  // SVG output

  function makeFormatter(scale, offsetX, offsetY) {
    function num(v) {
      var r = Math.round(v * 10) / 10;
      return String(r);
    }
    return function (curve, withMove) {
      var parts = [];
      if (withMove) parts.push('M' + num(offsetX + curve[0] * scale) + ' ' + num(offsetY + curve[1] * scale));
      for (var o = 2; o < curve.length; o += 6) {
        parts.push('C' + num(offsetX + curve[o] * scale) + ' ' + num(offsetY + curve[o + 1] * scale)
          + ' ' + num(offsetX + curve[o + 2] * scale) + ' ' + num(offsetY + curve[o + 3] * scale)
          + ' ' + num(offsetX + curve[o + 4] * scale) + ' ' + num(offsetY + curve[o + 5] * scale));
      }
      return parts.join('');
    };
  }

  /** Path data for each label's region (all its loops), from fitted chain curves. */
  function regionPaths(map, curves, format) {
    return map.loops.map(function (loops) {
      return loops.map(function (loop) {
        var d = '';
        loop.forEach(function (half, i) {
          var curve = curves[half >> 1];
          if (half & 1) curve = reverseCurve(curve);
          d += format(curve, i === 0);
        });
        return d + 'Z';
      }).join('');
    });
  }

  /** Labels the 4-connected components of a 0/1 mask as 1..k (0 stays background). */
  function maskComponents(mask, width, height) {
    var labels = new Int32Array(mask.length);
    var queue = new Int32Array(mask.length);
    var count = 0;
    for (var s = 0; s < mask.length; s++) {
      if (!mask[s] || labels[s]) continue;
      count++;
      var head = 0, tail = 0;
      queue[tail++] = s;
      labels[s] = count;
      while (head < tail) {
        var p = queue[head++];
        var x = p % width;
        var neighbours = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
        for (var k = 0; k < 4; k++) {
          var q = neighbours[k];
          if (q < 0 || q >= mask.length || !mask[q] || labels[q]) continue;
          labels[q] = count;
          queue[tail++] = q;
        }
      }
    }
    return { labels: labels, count: count + 1 };
  }

  /**
   * Walks a one-pixel skeleton mask into polylines of pixel centers, every pixel used once. Walks start at
   * line ends, then at whatever is left (loops). At each step the walk takes the free neighbour that best
   * continues its current direction and stops before turning back on itself, so junctions split the
   * skeleton into smooth pieces.
   */
  function traceSkeleton(mask, width, height) {
    var visited = new Uint8Array(mask.length);
    var steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    function degree(p) {
      var x = p % width, y = (p - x) / width, count = 0;
      for (var k = 0; k < 8; k++) {
        var xx = x + steps[k][0], yy = y + steps[k][1];
        if (xx >= 0 && yy >= 0 && xx < width && yy < height && mask[yy * width + xx]) count++;
      }
      return count;
    }
    var lines = [];
    function walk(start) {
      var points = [];
      var p = start;
      while (p !== -1) {
        visited[p] = 1;
        var x = p % width, y = (p - x) / width;
        points.push(x + 0.5, y + 0.5);
        var n = points.length / 2;
        var back = Math.max(0, n - 4);
        var dx = x + 0.5 - points[2 * back], dy = y + 0.5 - points[2 * back + 1];
        var len = Math.hypot(dx, dy);
        var next = -1, bestScore = -Infinity;
        for (var k = 0; k < 8; k++) {
          var xx = x + steps[k][0], yy = y + steps[k][1];
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          var q = yy * width + xx;
          if (!mask[q] || visited[q]) continue;
          var sl = Math.hypot(steps[k][0], steps[k][1]);
          var score = len > 0 ? (steps[k][0] * dx + steps[k][1] * dy) / (sl * len) : (k < 4 ? 1 : 0.5);
          if (score > bestScore) { bestScore = score; next = q; }
        }
        if (bestScore < -0.2) next = -1;
        p = next;
      }
      if (points.length >= 4) lines.push(points);
    }
    var p;
    for (p = 0; p < mask.length; p++) if (mask[p] && !visited[p] && degree(p) === 1) walk(p);
    for (p = 0; p < mask.length; p++) if (mask[p] && !visited[p]) walk(p);
    return lines;
  }

  /**
   * Joins polylines whose ends face each other across a small gap (at most `reach` px, directions within
   * about 60 degrees of each other) into longer ones, cheapest joins first. A polyline whose two ends join
   * each other becomes closed. Returns [{ points, closed }].
   */
  function joinChains(lines, reach) {
    var count = lines.length;
    var endX = new Float64Array(2 * count), endY = new Float64Array(2 * count);
    var dirX = new Float64Array(2 * count), dirY = new Float64Array(2 * count);
    var grid = new Map();
    var cell = Math.max(1, reach);
    lines.forEach(function (pts, i) {
      var n = pts.length / 2;
      for (var side = 0; side < 2; side++) {
        var e = 2 * i + side;
        var at = side === 0 ? 0 : n - 1;
        var back = side === 0 ? Math.min(5, n - 1) : Math.max(0, n - 6);
        endX[e] = pts[2 * at]; endY[e] = pts[2 * at + 1];
        var dx = endX[e] - pts[2 * back], dy = endY[e] - pts[2 * back + 1];
        var len = Math.hypot(dx, dy) || 1;
        dirX[e] = dx / len; dirY[e] = dy / len;
        var key = Math.floor(endX[e] / cell) + ',' + Math.floor(endY[e] / cell);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(e);
      }
    });
    var pairs = [];
    for (var e = 0; e < 2 * count; e++) {
      var gx = Math.floor(endX[e] / cell), gy = Math.floor(endY[e] / cell);
      for (var oy = -1; oy <= 1; oy++) {
        for (var ox = -1; ox <= 1; ox++) {
          var bucket = grid.get((gx + ox) + ',' + (gy + oy));
          if (!bucket) continue;
          for (var k = 0; k < bucket.length; k++) {
            var f = bucket[k];
            if (f <= e) continue;
            if ((f >> 1) === (e >> 1) && lines[e >> 1].length < 40) continue;
            var vx = endX[f] - endX[e], vy = endY[f] - endY[e];
            var d = Math.hypot(vx, vy);
            if (d > reach) continue;
            var facing = -(dirX[e] * dirX[f] + dirY[e] * dirY[f]);
            if (facing < 0.5) continue;
            if (d > 1.5 && ((dirX[e] * vx + dirY[e] * vy) / d < 0.5 || -(dirX[f] * vx + dirY[f] * vy) / d < 0.5)) continue;
            pairs.push([d * (2 - facing), e, f]);
          }
        }
      }
    }
    pairs.sort(function (a, b) { return a[0] - b[0]; });
    var link = new Int32Array(2 * count).fill(-1);
    pairs.forEach(function (pair) {
      if (link[pair[1]] < 0 && link[pair[2]] < 0) { link[pair[1]] = pair[2]; link[pair[2]] = pair[1]; }
    });
    var used = new Uint8Array(count);
    var out = [];
    function follow(chain, side) {
      var points = [];
      var first = chain;
      var closed = false;
      for (;;) {
        used[chain] = 1;
        var pts = lines[chain];
        if (side === 0) points = points.concat(pts);
        else for (var i = pts.length - 2; i >= 0; i -= 2) points.push(pts[i], pts[i + 1]);
        var exit = 2 * chain + (1 - side);
        var next = link[exit];
        if (next < 0) break;
        if ((next >> 1) === first || used[next >> 1]) { closed = (next >> 1) === first; break; }
        chain = next >> 1;
        side = next & 1;
      }
      out.push({ points: points, closed: closed });
    }
    for (var i = 0; i < count; i++) {
      if (used[i]) continue;
      if (link[2 * i] < 0) follow(i, 0);
      else if (link[2 * i + 1] < 0) follow(i, 1);
    }
    for (var j = 0; j < count; j++) if (!used[j]) follow(j, 0);
    return out;
  }

  function polylineLength(points) {
    var length = 0;
    for (var i = 2; i < points.length; i += 2) {
      length += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    }
    return length;
  }

  /** Diagonal of the bounding box of a polyline; small for curls and tiny loops however long they are. */
  function polylineExtent(points) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < points.length; i += 2) {
      minX = Math.min(minX, points[i]); maxX = Math.max(maxX, points[i]);
      minY = Math.min(minY, points[i + 1]); maxY = Math.max(maxY, points[i + 1]);
    }
    return Math.hypot(maxX - minX, maxY - minY);
  }

  /** Returns a copy of a 0/1 mask where every 0-area not connected to the image border is set to 1. */
  function fillHoles(mask, width, height) {
    var inverse = new Uint8Array(mask.length);
    for (var i = 0; i < mask.length; i++) inverse[i] = mask[i] ? 0 : 1;
    var gaps = maskComponents(inverse, width, height);
    var open = new Uint8Array(gaps.count);
    for (var x = 0; x < width; x++) {
      open[gaps.labels[x]] = 1;
      open[gaps.labels[(height - 1) * width + x]] = 1;
    }
    for (var y = 0; y < height; y++) {
      open[gaps.labels[y * width]] = 1;
      open[gaps.labels[y * width + width - 1]] = 1;
    }
    var out = new Uint8Array(mask.length);
    for (var p = 0; p < mask.length; p++) out[p] = mask[p] || !open[gaps.labels[p]] ? 1 : 0;
    return out;
  }

  /**
   * Ellipse with the same area moments as a set of pixels (given by a predicate over a bounding box):
   * { cx, cy, rx, ry, angle } in pixel coordinates, and `fit`, the intersection over union of the pixels
   * with that ellipse (1 = exactly elliptical). Returns null for fewer than 12 pixels.
   */
  function momentEllipse(inside, x0, y0, x1, y1) {
    var n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, x, y;
    for (y = y0; y <= y1; y++) {
      for (x = x0; x <= x1; x++) {
        if (!inside(x, y)) continue;
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      }
    }
    if (n < 12) return null;
    var cx = sx / n, cy = sy / n;
    var a = sxx / n - cx * cx + 1 / 12, c = syy / n - cy * cy + 1 / 12, b = sxy / n - cx * cy;
    var root = Math.sqrt((a - c) * (a - c) / 4 + b * b);
    var l1 = (a + c) / 2 + root, l2 = Math.max((a + c) / 2 - root, 1e-6);
    var angle = Math.atan2(l1 - a, b || 1e-9);
    if (Math.abs(b) < 1e-9) angle = a >= c ? 0 : Math.PI / 2;
    var e = { cx: cx + 0.5, cy: cy + 0.5, rx: 2 * Math.sqrt(l1), ry: 2 * Math.sqrt(l2), angle: angle };
    var cos = Math.cos(angle), sin = Math.sin(angle);
    var both = 0, inEllipse = 0;
    var bx0 = Math.floor(e.cx - e.rx - 1), bx1 = Math.ceil(e.cx + e.rx + 1);
    var by0 = Math.floor(e.cy - e.rx - 1), by1 = Math.ceil(e.cy + e.rx + 1);
    for (y = Math.min(y0, by0); y <= Math.max(y1, by1); y++) {
      for (x = Math.min(x0, bx0); x <= Math.max(x1, bx1); x++) {
        var dx = x + 0.5 - e.cx, dy = y + 0.5 - e.cy;
        var u = (dx * cos + dy * sin) / e.rx, v = (-dx * sin + dy * cos) / e.ry;
        var inE = u * u + v * v <= 1;
        if (inE) inEllipse++;
        if (inE && x >= x0 && x <= x1 && y >= y0 && y <= y1 && inside(x, y)) both++;
      }
    }
    e.fit = both / (n + inEllipse - both);
    return e;
  }

  /** Closed cubic Bezier curve (bezier() layout) tracing an ellipse with four arcs. */
  function ellipseCurve(e) {
    var k = 0.5523, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
    function pt(u, v) { return [e.cx + u * e.rx * cos - v * e.ry * sin, e.cy + u * e.rx * sin + v * e.ry * cos]; }
    var pts = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    var start = pt(1, 0);
    var out = [start[0], start[1]];
    for (var i = 0; i < 4; i++) {
      var p = pts[i], q = pts[(i + 1) % 4];
      var c1 = pt(p[0] - k * p[1], p[1] + k * p[0]);
      var c2 = pt(q[0] + k * q[1], q[1] - k * q[0]);
      var end = pt(q[0], q[1]);
      out.push(c1[0], c1[1], c2[0], c2[1], end[0], end[1]);
    }
    return out;
  }

  /** True when pixel (x, y) is inside the polygon [x0, y0, x1, y1, ...] (even-odd rule, pixel centers). */
  function polygonContains(points, x, y) {
    var px = x + 0.5, py = y + 0.5, inside = false;
    for (var i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      var yi = points[i + 1], yj = points[j + 1];
      if ((yi > py) !== (yj > py) && px < (points[j] - points[i]) * (py - yi) / (yj - yi) + points[i]) inside = !inside;
    }
    return inside;
  }

  function boundsOf(points) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    for (var i = 0; i < points.length; i += 2) {
      b[0] = Math.min(b[0], points[i]); b[1] = Math.min(b[1], points[i + 1]);
      b[2] = Math.max(b[2], points[i]); b[3] = Math.max(b[3], points[i + 1]);
    }
    return b.map(Math.floor);
  }

  // Indices of the kernel's f32 parameter block; must match the P_* constants of the kernel source.
  var PARAM = {
    smoothPasses: 0, smoothRadius: 1, smoothRange: 2, superpixelScale: 3, superpixelMin: 4, scene: 5,
    minRadius: 6, minArea: 7, spotMin: 8, spotMax: 9, spotMaxL: 10, spotContrast: 11, spotSigma: 12,
    surroundSigma: 13, spotClearance: 14, silhouetteRadius: 15, edgeSigma: 16, edgeHigh: 17, edgeLow: 18,
    edgeClearance: 19, subjectContrast: 20, spotCount: 21, pieceFraction: 22, hint: 23, hintX0: 24,
    hintY0: 25, hintX1: 26, hintY1: 27,
  };
  var PARAM_COUNT = 32;

  /**
   * Parameters for analyze(): smoothing, superpixels and subject choice, independent of the drawing scale.
   * `hint` is null or a rectangle { x, y, width, height } in fractions (0..1) of the photo.
   */
  function analysisParams(scene, hint, width, height) {
    var values = new Float32Array(PARAM_COUNT);
    values[PARAM.smoothPasses] = 3;
    values[PARAM.smoothRadius] = 3;
    values[PARAM.smoothRange] = 9;
    values[PARAM.superpixelScale] = 80;
    values[PARAM.superpixelMin] = 40;
    values[PARAM.scene] = scene ? 1 : 0;
    values[PARAM.subjectContrast] = 0.45;
    if (hint && !scene) {
      var x0 = Math.max(0, Math.min(1, Number(hint.x) || 0));
      var y0 = Math.max(0, Math.min(1, Number(hint.y) || 0));
      var x1 = Math.max(x0, Math.min(1, x0 + (Number(hint.width) || 0)));
      var y1 = Math.max(y0, Math.min(1, y0 + (Number(hint.height) || 0)));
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
  function finishParams(values, level, scale) {
    function px(units) { return units / scale; }
    function discArea(diameter) { return Math.PI / 4 * px(diameter) * px(diameter); }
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

  /**
   * Traces the edge skeleton into smooth chains, joins broken ones and keeps the strongest long ones, best
   * first by length x mean step x calmness squared (the share of length left after strong smoothing, low for
   * jittery texture edges), at most `lineCount`. Parts of a chain that run within half the `spacing`
   * (in units) of the drawing outline or within `spacing` of an already kept line are cut away; what remains must still be at least lineMin
   * units long and half that wide. Each kept line is { points, closed, length, strength } in pixels.
   */
  function pickLines(edges, strength, mask, width, scale, level) {
    var height = edges.length / width;
    var candidates = joinChains(traceSkeleton(edges, width, height), Math.max(4, 12 / scale)).map(function (line) {
      var points = line.points;
      var sum = 0;
      for (var i = 0; i < points.length; i += 2) sum += strength[Math.floor(points[i + 1]) * width + Math.floor(points[i])];
      line.strength = sum / (points.length / 2);
      line.length = polylineLength(points);
      // Calm lines keep most of their length when smoothed hard; texture and jitter lose it.
      var calm = polylineLength(taubin(points, line.closed, Math.round(60 / (scale * scale)))) / (line.length || 1);
      line.score = line.length * line.strength * calm * calm;
      return line;
    }).filter(function (line) {
      return line.length * scale >= level.lineMin;
    }).sort(function (a, b) {
      return b.score - a.score;
    });

    // Occupancy of the outline (widened by half the spacing) and of the lines kept so far (by the spacing),
    // so that a line running alongside another one (a double edge) is cut away; only the parts of a
    // candidate in free space are kept.
    var near = Math.max(2, Math.round(level.spacing / scale));
    var taken = new Uint8Array(mask.length);
    function occupy(x, y) {
      for (var oy = -near; oy <= near; oy++) {
        var yy = y + oy;
        if (yy < 0 || yy >= height) continue;
        for (var ox = -near; ox <= near; ox++) {
          var xx = x + ox;
          if (xx >= 0 && xx < width && ox * ox + oy * oy <= near * near) taken[yy * width + xx] = 1;
        }
      }
    }
    var lineNear = near;
    near = Math.max(1, Math.round(near / 2));
    for (var p = 0; p < mask.length; p++) {
      if (mask[p] < 0) continue;
      var x = p % width, y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || mask[p - 1] < 0 || mask[p + 1] < 0
        || mask[p - width] < 0 || mask[p + width] < 0) occupy(x, y);
    }
    near = lineNear;
    var kept = [];
    for (var c = 0; c < candidates.length && kept.length < level.lineCount; c++) {
      var line = candidates[c];
      var pts = line.points;
      var n = pts.length / 2;
      var free = [];
      var freeCount = 0;
      for (var i = 0; i < n; i++) {
        var f = !taken[Math.floor(pts[2 * i + 1]) * width + Math.floor(pts[2 * i])];
        free.push(f);
        if (f) freeCount++;
      }
      var pieces = [];
      if (freeCount === n) {
        pieces.push(line);
      } else {
        var start = -1;
        for (var k = 0; k <= n; k++) {
          if (k < n && free[k]) { if (start < 0) start = k; continue; }
          if (start >= 0) {
            pieces.push({ points: pts.slice(2 * start, 2 * k), closed: false, strength: line.strength });
            start = -1;
          }
        }
      }
      pieces.forEach(function (piece) {
        piece.length = polylineLength(piece.points);
        if (piece.length * scale < level.lineMin || polylineExtent(piece.points) * scale < level.lineMin * 0.5) return;
        if (kept.length >= level.lineCount) return;
        kept.push(piece);
        for (var q = 0; q < piece.points.length; q += 2) occupy(Math.floor(piece.points[q]), Math.floor(piece.points[q + 1]));
      });
    }
    return kept;
  }

  /**
   * Extends line ends that stop short of another line or of the drawing outline: an end is joined to the
   * nearest ink pixel ahead of it (within `gap` px and +-70 degrees of its direction, or within half the gap
   * and not behind it). Lines are edited in place; ends already touching ink stay as they are.
   */
  function linkGaps(lines, mask, width, height, gap) {
    var OUTLINE = -2;
    var owner = new Int32Array(width * height).fill(-1);
    var order = new Int32Array(width * height);
    var p, x, y;
    for (p = 0; p < mask.length; p++) {
      if (mask[p] < 0) continue;
      x = p % width;
      y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || mask[p - 1] < 0 || mask[p + 1] < 0
        || mask[p - width] < 0 || mask[p + width] < 0) owner[p] = OUTLINE;
    }
    lines.forEach(function (line, id) {
      for (var i = 0; i < line.points.length; i += 2) {
        var q = Math.floor(line.points[i + 1]) * width + Math.floor(line.points[i]);
        owner[q] = id;
        order[q] = i / 2;
      }
    });
    var radius = Math.ceil(gap);
    lines.forEach(function (line, id) {
      var n = line.points.length / 2;
      if (n < 4 || line.closed) return;
      [0, n - 1].forEach(function (end) {
        var pts = line.points;
        var back = end === 0 ? Math.min(6, n - 1) : Math.max(0, n - 7);
        var ex = pts[2 * end], ey = pts[2 * end + 1];
        var dx = ex - pts[2 * back], dy = ey - pts[2 * back + 1];
        var len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        var cx = Math.floor(ex), cy = Math.floor(ey);
        var best = null, bestD = Infinity;
        for (var oy = -radius; oy <= radius; oy++) {
          for (var ox = -radius; ox <= radius; ox++) {
            var tx = cx + ox, ty = cy + oy;
            if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
            var q = ty * width + tx;
            var o = owner[q];
            if (o === -1) continue;
            if (o === id && Math.abs(order[q] - end) < radius * 2) continue;
            var vx = tx + 0.5 - ex, vy = ty + 0.5 - ey;
            var d = Math.hypot(vx, vy);
            if (d > gap) continue;
            if (d < 1.5) { best = null; bestD = 0; oy = radius + 1; break; }
            var ahead = (vx * dx + vy * dy) / d;
            if (ahead < (d <= gap / 2 ? -0.2 : 0.34)) continue;
            if (d < bestD) { bestD = d; best = [tx + 0.5, ty + 0.5]; }
          }
        }
        if (!best) return;
        // Bridge with a few points so smoothing keeps the bridge straight.
        var steps = Math.max(1, Math.round(bestD / 2));
        var bridge = [];
        for (var k = 1; k <= steps; k++) {
          bridge.push(ex + (best[0] - ex) * k / steps, ey + (best[1] - ey) * k / steps);
        }
        if (end === 0) {
          var reversed = [];
          for (var r = bridge.length - 2; r >= 0; r -= 2) reversed.push(bridge[r], bridge[r + 1]);
          line.points = reversed.concat(pts);
        } else {
          line.points = pts.concat(bridge);
        }
      });
    });
  }

  /** Sets the pixels under a curve from bezier() in a 4-connected way (no diagonal-only steps). */
  function rasterizeCurve(curve, ink, width, height) {
    var px = Math.floor(curve[0]), py = Math.floor(curve[1]);
    function plot(x, y) {
      if (x >= 0 && y >= 0 && x < width && y < height) ink[y * width + x] = 1;
    }
    function lineTo(x, y) {
      while (px !== x || py !== y) {
        if (Math.abs(x - px) >= Math.abs(y - py)) px += x > px ? 1 : -1;
        else py += y > py ? 1 : -1;
        plot(px, py);
      }
    }
    plot(px, py);
    var x0 = curve[0], y0 = curve[1];
    for (var o = 2; o < curve.length; o += 6) {
      var x1 = curve[o], y1 = curve[o + 1], x2 = curve[o + 2], y2 = curve[o + 3], x3 = curve[o + 4], y3 = curve[o + 5];
      var steps = Math.max(2, Math.ceil(Math.hypot(x3 - x0, y3 - y0) + Math.hypot(x1 - x0, y1 - y0)
        + Math.hypot(x2 - x3, y2 - y3)));
      for (var k = 1; k <= steps; k++) {
        var t = k / steps, u = 1 - t;
        var bx = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
        var by = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
        lineTo(Math.floor(bx), Math.floor(by));
      }
      x0 = x3; y0 = y3;
    }
  }

  /**
   * Runs the whole conversion on an ImageData with the kernel: subject, edges, ink lines and regions.
   * Returns the label map (-1 = not part of the drawing), the dark spot mask, the ink line curves (pixel
   * coordinates), the region count and the pixel -> drawing-unit transform. Leaves the kernel heap empty.
   */
  function segment(wasm, image, level, scene, hint) {
    var width = image.width;
    var height = image.height;
    var pixels = width * height;
    wasm.reset();
    try {
      var rgbaPtr = wasm.alloc(pixels * 4);
      new Uint8Array(wasm.memory.buffer, rgbaPtr, pixels * 4).set(image.data);
      var values = analysisParams(scene, hint, width, height);
      new Float32Array(wasm.memory.buffer, wasm.paramsPtr(), PARAM_COUNT).set(values);
      wasm.analyze(rgbaPtr, width, height);
      var info = new Int32Array(wasm.memory.buffer, wasm.infoPtr(), 16).slice();
      var subject = info[0] === 1;

      // The subject box (or the whole photo) is centered and scaled into the page.
      var boxX = subject ? info[1] : 0;
      var boxY = subject ? info[2] : 0;
      var boxW = subject ? info[3] - info[1] + 1 : width;
      var boxH = subject ? info[4] - info[2] + 1 : height;
      var room = SIZE - 2 * (subject ? SUBJECT_MARGIN : MARGIN);
      var scale = room / Math.max(boxW, boxH);

      new Float32Array(wasm.memory.buffer, wasm.paramsPtr(), PARAM_COUNT).set(finishParams(values, level, scale));
      wasm.finish();
      var mask = new Int32Array(wasm.memory.buffer, wasm.maskPtr(), pixels).slice();
      if (subject) {
        // The final mask may have lost stray pieces: frame what is left.
        var minX = width, minY = height, maxX = -1, maxY = -1;
        for (var p = 0; p < pixels; p++) {
          if (mask[p] < 0) continue;
          var px = p % width, py = (p - px) / width;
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
      var fit = curveSettings(level, scale);
      if (subject && maxX >= minX) {
        // A nearly elliptical subject (ball, plate, wheel, round fruit) becomes a true ellipse.
        var shape = momentEllipse(function (x, y) { return mask[y * width + x] >= 0; }, minX, minY, maxX, maxY);
        if (shape && shape.fit >= ELLIPSE_SUBJECT_FIT) {
          var cos = Math.cos(shape.angle), sin = Math.sin(shape.angle);
          for (var q = 0; q < pixels; q++) {
            var qx = q % width, qy = (q - qx) / width;
            var ex = qx + 0.5 - shape.cx, ey = qy + 0.5 - shape.cy;
            var eu = (ex * cos + ey * sin) / shape.rx, ev = (-ex * sin + ey * cos) / shape.ry;
            mask[q] = eu * eu + ev * ev <= 1 ? 0 : -1;
          }
          new Int32Array(wasm.memory.buffer, wasm.maskPtr(), pixels).set(mask);
        }
      }
      var spots = new Uint8Array(wasm.memory.buffer, wasm.blobsPtr(), pixels).slice();
      var edges = new Uint8Array(wasm.memory.buffer, wasm.edgesPtr(), pixels).slice();
      var strength = new Float32Array(wasm.memory.buffer, wasm.strengthPtr(), pixels).slice();

      var lines = pickLines(edges, strength, mask, width, scale, level);
      linkGaps(lines, mask, width, height, level.gap / scale);
      var ink = new Uint8Array(pixels);
      var curves = lines.map(function (line) {
        var curve = null;
        if (line.closed) {
          // A nearly elliptical closed line (wheel, eye, button) becomes a true ellipse.
          var b = boundsOf(line.points);
          var shape = momentEllipse(function (x, y) { return polygonContains(line.points, x, y); }, b[0], b[1], b[2], b[3]);
          if (shape && shape.fit >= ELLIPSE_LINE_FIT) curve = ellipseCurve(shape);
        }
        if (!curve) {
          var chain = { points: line.closed ? line.points.concat(line.points.slice(0, 2)) : line.points, closed: line.closed };
          curve = fitChain(chain, fit.iterations, fit.tolerance);
        }
        rasterizeCurve(curve, ink, width, height);
        return { curve: curve, closed: line.closed };
      });

      var inkPtr = wasm.alloc(pixels);
      new Uint8Array(wasm.memory.buffer, inkPtr, pixels).set(ink);
      var regionCount = wasm.regions(inkPtr);
      return {
        width: width,
        height: height,
        regionCount: regionCount,
        labels: new Int32Array(wasm.memory.buffer, wasm.labelsPtr(), pixels).slice(),
        spots: spots,
        curves: curves,
        fit: fit,
        scale: scale,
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
  function curveSettings(level, scale) {
    return {
      iterations: Math.max(10, Math.round(level.smoothing / (scale * scale))),
      tolerance: level.tolerance / scale,
    };
  }

  function strokePath(d, weight) {
    return d ? '<path fill="none" stroke="' + INK + '" stroke-width="' + weight
      + '" stroke-linecap="round" stroke-linejoin="round" d="' + d + '"/>' : '';
  }

  /** Vectorizes a segmentation into the page markup. */
  function drawPage(seg, level, lineWeight) {
    var width = seg.width;
    var height = seg.height;
    var format = makeFormatter(seg.scale, seg.offsetX, seg.offsetY);

    // Regions share boundary chains, so neighbouring fills meet without gaps. Only the chains on the
    // drawing outline are stroked; inner boundaries lie under the ink lines.
    var map = planarMap(seg.labels, width, height, seg.regionCount);
    var chainCurves = map.chains.map(function (chain) {
      return fitChain(chain, seg.fit.iterations, seg.fit.tolerance);
    });
    var regions = regionPaths(map, chainCurves, format).filter(function (d) { return d.length > 1; });
    var outline = '';
    chainCurves.forEach(function (curve, i) {
      var chain = map.chains[i];
      if (chain.left < 0 || chain.right < 0) outline += format(curve, true) + (chain.closed ? 'Z' : '');
    });
    var lines = seg.curves.map(function (item) { return format(item.curve, true) + (item.closed ? 'Z' : ''); }).join('');

    // Dark spots: solid ink shapes, holes filled; nearly elliptical ones become true ellipses.
    var spots = '';
    var spotLabels = maskComponents(fillHoles(seg.spots, width, height), width, height);
    if (spotLabels.count > 1) {
      var spotMap = planarMap(spotLabels.labels, width, height, spotLabels.count);
      var spotCurves = spotMap.chains.map(function (chain) { return fitChain(chain, 6, 0.5); });
      var spotPaths = regionPaths(spotMap, spotCurves, format);
      var boxes = [];
      for (var l = 0; l < spotLabels.count; l++) boxes.push([width, height, -1, -1]);
      for (var p = 0; p < spotLabels.labels.length; p++) {
        var box = boxes[spotLabels.labels[p]], x = p % width, y = (p - x) / width;
        if (x < box[0]) box[0] = x;
        if (y < box[1]) box[1] = y;
        if (x > box[2]) box[2] = x;
        if (y > box[3]) box[3] = y;
      }
      for (var id = 1; id < spotLabels.count; id++) {
        var bb = boxes[id];
        var shape = momentEllipse(function (x, y) { return spotLabels.labels[y * width + x] === id; }, bb[0], bb[1], bb[2], bb[3]);
        spots += shape && shape.fit >= ELLIPSE_SPOT_FIT ? format(ellipseCurve(shape), true) + 'Z' : spotPaths[id];
      }
    }

    var innerWeight = Math.round(lineWeight * 0.8 * 10) / 10;
    var svg = regions.map(function (d) {
      return '<path fill="#fff" stroke="none" fill-rule="evenodd" d="' + d + '"/>';
    }).join('');
    if (spots) {
      svg += '<path fill="' + INK + '" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round" d="'
        + spots + '"/>';
    }
    svg += strokePath(lines, innerWeight) + strokePath(outline, lineWeight);
    return { svg: svg, regionCount: regions.length };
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
  function toColoringPage(source, options) {
    options = options || {};
    var detail = options.detail ? Math.max(1, Math.min(3, Math.round(Number(options.detail)) || 2)) : 2;
    var lineWeight = options.lineWeight ? Math.max(10, Number(options.lineWeight) || 12) : 12;
    var level = LEVELS[detail];
    return kernel().then(function (wasm) {
      var seg = segment(wasm, rasterize(source), level, options.scene === true, options.subject || null);
      return drawPage(seg, level, lineWeight);
    });
  }

  window.BCB_PHOTO = { toColoringPage: toColoringPage };
})();
