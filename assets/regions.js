// Finds the areas a child can color in a drawing, following what the eye sees:
// - every white space enclosed by dark lines is an area, whichever SVG shapes drew those lines, so a line
//   drawn across an object (pumpkin ribs) splits it into separately colored parts;
// - the pieces of one object that another object hides parts of (a fence picket behind the rails) form
//   one area and fill together;
// - the open background around the drawing (white space reaching the drawing's edge) is not an area.
// Lines come from a normal rendering; which object owns each pixel comes from a second rendering with
// every shape filled in its own flat color and no strokes.
// Defines window.BCB_REGIONS = { mapDrawing(inner) -> Promise<AreaMap> }.
(() => {
  'use strict';

  const UNITS = 800; // drawings use viewBox="0 0 800 800"
  const SIZE = 1200; // raster pixels across the drawing; lines (>= 7 units) are >= 10 pixels wide
  const SCALE = SIZE / UNITS;
  const WALL_LEVEL = 170; // average RGB below this counts as ink, so anti-aliased line edges stay walls
  const SNAP_RADIUS = 6; // pixels searched around a tap that lands on a line

  function renderPixels(inner, rootAttributes = '') {
    return new Promise((resolve, reject) => {
      const svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${UNITS} ${UNITS}" width="${SIZE}" height="${SIZE}" ${rootAttributes}>`
        + `<rect width="${UNITS}" height="${UNITS}" fill="#fff"/>${inner}</svg>`;
      const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.fillStyle = '#fff';
        context.fillRect(0, 0, SIZE, SIZE);
        context.drawImage(image, 0, 0, SIZE, SIZE);
        URL.revokeObjectURL(url);
        resolve(context.getImageData(0, 0, SIZE, SIZE).data);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('drawing could not be rendered'));
      };
      image.src = url;
    });
  }

  const SHAPE_SELECTOR = 'path, circle, ellipse, rect, polygon, polyline';

  // The value of a presentation property on an element: its style, its attribute, else inherited.
  function inherited(element, name) {
    for (let node = element; node && node.nodeType === 1; node = node.parentNode) {
      const style = node.getAttribute('style');
      const match = style && style.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`));
      if (match) return match[1].trim();
      const value = node.getAttribute(name);
      if (value !== null) return value;
    }
    return name === 'fill' ? 'black' : 'none';
  }

  // Rewrites a drawing so each filled shape is drawn in a flat color encoding its index (1-based: red is
  // the low byte, green the high byte, blue 1) without strokes. Shapes with no fill disappear.
  function ownerMarkup(inner) {
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`, 'image/svg+xml');
    [...doc.documentElement.querySelectorAll(SHAPE_SELECTOR)].forEach((shape, i) => {
      const filled = inherited(shape, 'fill') !== 'none';
      shape.removeAttribute('style');
      const owner = i + 1;
      shape.setAttribute('fill', filled ? `rgb(${owner & 255},${(owner >> 8) & 255},1)` : 'none');
      shape.setAttribute('stroke', 'none');
    });
    return [...doc.documentElement.childNodes].map(node => new XMLSerializer().serializeToString(node)).join('');
  }

  // Owner shape index of every pixel from an owner rendering; 0 where no shape is drawn.
  function readOwners(pixels) {
    const owners = new Int32Array(SIZE * SIZE);
    for (let i = 0, p = 0; i < owners.length; i++, p += 4) {
      if (pixels[p + 2] <= 3) owners[i] = pixels[p] + pixels[p + 1] * 256;
    }
    return owners;
  }

  // Labels every 4-connected group of pixels with the same owner, so one object hidden in places by
  // another object falls into several pieces. Returns a piece number per pixel.
  function labelPieces(owners) {
    const pieces = new Int32Array(SIZE * SIZE);
    const stack = new Int32Array(SIZE * SIZE);
    let count = 0;
    for (let start = 0; start < pieces.length; start++) {
      if (pieces[start]) continue;
      const owner = owners[start];
      const piece = ++count;
      let top = 0;
      stack[top++] = start;
      pieces[start] = piece;
      while (top) {
        const index = stack[--top];
        const x = index % SIZE;
        if (x > 0 && !pieces[index - 1] && owners[index - 1] === owner) { pieces[index - 1] = piece; stack[top++] = index - 1; }
        if (x < SIZE - 1 && !pieces[index + 1] && owners[index + 1] === owner) { pieces[index + 1] = piece; stack[top++] = index + 1; }
        if (index >= SIZE && !pieces[index - SIZE] && owners[index - SIZE] === owner) { pieces[index - SIZE] = piece; stack[top++] = index - SIZE; }
        if (index < SIZE * (SIZE - 1) && !pieces[index + SIZE] && owners[index + SIZE] === owner) { pieces[index + SIZE] = piece; stack[top++] = index + SIZE; }
      }
    }
    return pieces;
  }

  // The most common value of `values` over each region's pixels (index 0 unused).
  function majorityPerRegion(labels, values, regionCount) {
    const counts = Array.from({ length: regionCount }, () => new Map());
    for (let i = 0; i < labels.length; i++) {
      const id = labels[i];
      if (!id) continue;
      const map = counts[id];
      map.set(values[i], (map.get(values[i]) ?? 0) + 1);
    }
    return counts.map(map => {
      let best = 0;
      let bestCount = -1;
      for (const [value, count] of map) {
        if (count > bestCount) {
          best = value;
          bestCount = count;
        }
      }
      return best;
    });
  }

  // Groups regions into areas. Regions with no owner touching the drawing's edge are open background and
  // belong to no area (group 0). An object's pieces that each hold a single region form one area; every
  // other region is an area on its own. Returns the area key (lowest region id in the area) per region.
  function groupRegions(regions, regionOwners, regionPieces) {
    const groups = new Int32Array(regions.length);
    const regionsPerPiece = new Map();
    for (let id = 1; id < regions.length; id++) {
      regionsPerPiece.set(regionPieces[id], (regionsPerPiece.get(regionPieces[id]) ?? 0) + 1);
    }
    const keyPerOwner = new Map();
    for (let id = 1; id < regions.length; id++) {
      const region = regions[id];
      const owner = regionOwners[id];
      if (!owner) {
        const open = region.minX === 0 || region.minY === 0 || region.maxX === SIZE - 1 || region.maxY === SIZE - 1;
        groups[id] = open ? 0 : id;
        continue;
      }
      if (regionsPerPiece.get(regionPieces[id]) === 1) {
        if (!keyPerOwner.has(owner)) keyPerOwner.set(owner, id);
        groups[id] = keyPerOwner.get(owner);
      } else {
        groups[id] = id;
      }
    }
    return groups;
  }

  // Labels every 4-connected group of open (non-ink) pixels. Label 0 is ink; regions are 1..count.
  function labelRegions(pixels) {
    const walls = new Uint8Array(SIZE * SIZE);
    for (let i = 0, p = 0; i < walls.length; i++, p += 4) {
      walls[i] = (pixels[p] + pixels[p + 1] + pixels[p + 2]) / 3 < WALL_LEVEL ? 1 : 0;
    }
    const labels = new Int32Array(SIZE * SIZE);
    const stack = new Int32Array(SIZE * SIZE);
    const regions = [null];
    for (let start = 0; start < labels.length; start++) {
      if (walls[start] || labels[start]) continue;
      const id = regions.length;
      const region = { id, area: 0, sumX: 0, sumY: 0, minX: SIZE, minY: SIZE, maxX: 0, maxY: 0 };
      let top = 0;
      stack[top++] = start;
      labels[start] = id;
      while (top) {
        const index = stack[--top];
        const x = index % SIZE;
        const y = (index - x) / SIZE;
        region.area++;
        region.sumX += x;
        region.sumY += y;
        if (x < region.minX) region.minX = x;
        if (x > region.maxX) region.maxX = x;
        if (y < region.minY) region.minY = y;
        if (y > region.maxY) region.maxY = y;
        if (x > 0 && !walls[index - 1] && !labels[index - 1]) { labels[index - 1] = id; stack[top++] = index - 1; }
        if (x < SIZE - 1 && !walls[index + 1] && !labels[index + 1]) { labels[index + 1] = id; stack[top++] = index + 1; }
        if (y > 0 && !walls[index - SIZE] && !labels[index - SIZE]) { labels[index - SIZE] = id; stack[top++] = index - SIZE; }
        if (y < SIZE - 1 && !walls[index + SIZE] && !labels[index + SIZE]) { labels[index + SIZE] = id; stack[top++] = index + SIZE; }
      }
      regions.push(region);
    }
    return { labels, regions };
  }

  // Simplifies an open polyline (flat [x0, y0, x1, y1, ...]) with Ramer-Douglas-Peucker.
  function simplify(points, tolerance) {
    const count = points.length / 2;
    if (count < 3) return points;
    const keep = new Uint8Array(count);
    keep[0] = 1;
    keep[count - 1] = 1;
    const ranges = [[0, count - 1]];
    while (ranges.length) {
      const [first, last] = ranges.pop();
      const ax = points[first * 2];
      const ay = points[first * 2 + 1];
      const dx = points[last * 2] - ax;
      const dy = points[last * 2 + 1] - ay;
      const length = Math.hypot(dx, dy) || 1;
      let farthest = -1;
      let farthestDistance = tolerance;
      for (let i = first + 1; i < last; i++) {
        const distance = Math.abs(dy * (points[i * 2] - ax) - dx * (points[i * 2 + 1] - ay)) / length;
        if (distance > farthestDistance) {
          farthest = i;
          farthestDistance = distance;
        }
      }
      if (farthest >= 0) {
        keep[farthest] = 1;
        ranges.push([first, farthest], [farthest, last]);
      }
    }
    const result = [];
    for (let i = 0; i < count; i++) if (keep[i]) result.push(points[i * 2], points[i * 2 + 1]);
    return result;
  }

  // Traces the outline loops of a region grown by one pixel into the surrounding ink, so the colored
  // shape tucks under the lines without a white seam. Returns SVG path data in drawing units; holes are
  // separate loops, so the path is meant for fill-rule="evenodd".
  function tracePath(labels, region) {
    const x0 = Math.max(0, region.minX - 1);
    const y0 = Math.max(0, region.minY - 1);
    const x1 = Math.min(SIZE - 1, region.maxX + 1);
    const y1 = Math.min(SIZE - 1, region.maxY + 1);
    const width = x1 - x0 + 1;
    const height = y1 - y0 + 1;
    const own = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && labels[y * SIZE + x] === region.id;
    const mask = new Uint8Array(width * height);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const index = y * SIZE + x;
        const inside = labels[index] === region.id
          || (labels[index] === 0 && (own(x - 1, y) || own(x + 1, y) || own(x, y - 1) || own(x, y + 1)));
        mask[(y - y0) * width + (x - x0)] = inside ? 1 : 0;
      }
    }
    const filled = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;

    // Pixel-edge segments with the region on their right, keyed by start corner.
    const cornerWidth = width + 1;
    const next = new Map();
    const addEdge = (ax, ay, bx, by) => {
      const key = ay * cornerWidth + ax;
      const target = by * cornerWidth + bx;
      const list = next.get(key);
      if (list) list.push(target);
      else next.set(key, [target]);
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!filled(x, y)) continue;
        if (!filled(x, y - 1)) addEdge(x, y, x + 1, y);
        if (!filled(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
        if (!filled(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
        if (!filled(x - 1, y)) addEdge(x, y + 1, x, y);
      }
    }

    let d = '';
    for (const startKey of next.keys()) {
      while (next.get(startKey)?.length) {
        const loop = [];
        let key = startKey;
        do {
          loop.push(key % cornerWidth, Math.floor(key / cornerWidth));
          const targets = next.get(key);
          const target = targets.pop();
          if (!targets.length) next.delete(key);
          key = target;
        } while (key !== startKey && next.has(key));
        if (loop.length < 6) continue;
        // A closed loop is simplified as two open halves split at the point farthest from its start.
        let split = 0;
        let splitDistance = -1;
        for (let i = 2; i < loop.length; i += 2) {
          const distance = (loop[i] - loop[0]) ** 2 + (loop[i + 1] - loop[1]) ** 2;
          if (distance > splitDistance) {
            split = i;
            splitDistance = distance;
          }
        }
        const firstHalf = simplify(loop.slice(0, split + 2), 0.8);
        const secondHalf = simplify([...loop.slice(split), loop[0], loop[1]], 0.8);
        const points = [...firstHalf, ...secondHalf.slice(2)];
        for (let i = 0; i < points.length - 2; i += 2) {
          const x = ((points[i] + x0) / SCALE).toFixed(1);
          const y = ((points[i + 1] + y0) / SCALE).toFixed(1);
          d += `${i ? 'L' : 'M'}${x} ${y}`;
        }
        d += 'Z';
      }
    }
    return d;
  }

  // An interior point of a region: the region pixel closest to its centroid that sits at least `margin`
  // pixels from any other label, falling back to any region pixel.
  function interiorPoint(labels, region) {
    const cx = region.sumX / region.area;
    const cy = region.sumY / region.area;
    const margin = 3;
    let best = null;
    let bestDistance = Infinity;
    let fallback = null;
    for (let y = region.minY; y <= region.maxY; y++) {
      for (let x = region.minX; x <= region.maxX; x++) {
        if (labels[y * SIZE + x] !== region.id) continue;
        fallback ??= [x, y];
        const distance = (x - cx) ** 2 + (y - cy) ** 2;
        if (distance >= bestDistance) continue;
        let clear = true;
        for (let dy = -margin; dy <= margin && clear; dy++) {
          for (let dx = -margin; dx <= margin; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || labels[ny * SIZE + nx] !== region.id) {
              clear = false;
              break;
            }
          }
        }
        if (clear) {
          best = [x, y];
          bestDistance = distance;
        }
      }
    }
    const [x, y] = best ?? fallback;
    return { x: (x + 0.5) / SCALE, y: (y + 0.5) / SCALE };
  }

  async function mapDrawing(inner) {
    const [pixels, ownerPixels] = await Promise.all([
      renderPixels(inner),
      renderPixels(ownerMarkup(inner), 'shape-rendering="crispEdges"'),
    ]);
    const { labels, regions } = labelRegions(pixels);
    const owners = readOwners(ownerPixels);
    const regionOwners = majorityPerRegion(labels, owners, regions.length);
    const regionPieces = majorityPerRegion(labels, labelPieces(owners), regions.length);
    const groups = groupRegions(regions, regionOwners, regionPieces);
    const members = new Map();
    for (let id = 1; id < regions.length; id++) {
      if (!groups[id]) continue;
      if (!members.has(groups[id])) members.set(groups[id], []);
      members.get(groups[id]).push(regions[id]);
    }
    const paths = new Map();

    // The area under a point in drawing units, as its key; a point on a line snaps to the nearest area
    // within a few pixels. Returns 0 when there is no area there (open background or far from any area).
    const areaAt = (x, y) => {
      const px = Math.floor(x * SCALE);
      const py = Math.floor(y * SCALE);
      for (let radius = 0; radius <= SNAP_RADIUS; radius++) {
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
            const nx = px + dx;
            const ny = py + dy;
            if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
            const id = labels[ny * SIZE + nx];
            if (id) return groups[id];
          }
        }
      }
      return 0;
    };

    return {
      areaAt,
      // SVG path data (drawing units, fill-rule evenodd) covering every piece of the area and half a unit
      // of the lines around them.
      path(key) {
        if (!members.has(key)) return '';
        if (!paths.has(key)) paths.set(key, members.get(key).map(region => tracePath(labels, region)).join(''));
        return paths.get(key);
      },
      // Every area with its size in square units, a point well inside its largest piece, and a point well
      // inside each of its pieces.
      areas() {
        return [...members].map(([key, pieces]) => {
          const points = pieces.map(region => interiorPoint(labels, region));
          const largest = pieces.reduce((best, region, i) => (region.area > pieces[best].area ? i : best), 0);
          const area = pieces.reduce((sum, region) => sum + region.area, 0) / (SCALE * SCALE);
          return { id: key, area, ...points[largest], pieces: points };
        });
      },
    };
  }

  window.BCB_REGIONS = { mapDrawing };
})();
