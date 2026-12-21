// Generated from src/entries/regions.ts by tools/build-assets.ts. Edit the source, not this file.
"use strict";
(() => {
  // src/regions.ts
  var UNITS = 800;
  var SIZE = 1200;
  var SCALE = SIZE / UNITS;
  var WALL_LEVEL = 170;
  var SNAP_RADIUS = 6;
  function renderPixels(inner, rootAttributes = "") {
    return new Promise((resolve, reject) => {
      const svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${UNITS} ${UNITS}" width="${SIZE}" height="${SIZE}" ${rootAttributes}><rect width="${UNITS}" height="${UNITS}" fill="#fff"/>${inner}</svg>`;
      const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = SIZE;
        canvas.height = SIZE;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) {
          URL.revokeObjectURL(url);
          reject(new Error("drawing could not be rendered"));
          return;
        }
        context.fillStyle = "#fff";
        context.fillRect(0, 0, SIZE, SIZE);
        context.drawImage(image, 0, 0, SIZE, SIZE);
        URL.revokeObjectURL(url);
        resolve(context.getImageData(0, 0, SIZE, SIZE).data);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("drawing could not be rendered"));
      };
      image.src = url;
    });
  }
  var SHAPE_SELECTOR = "path, circle, ellipse, rect, polygon, polyline";
  function inherited(element, name) {
    for (let node = element; node instanceof Element; node = node.parentNode) {
      const style = node.getAttribute("style");
      const match = style && style.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`));
      if (match?.[1] !== void 0) return match[1].trim();
      const value = node.getAttribute(name);
      if (value !== null) return value;
    }
    return name === "fill" ? "black" : "none";
  }
  function ownerMarkup(inner) {
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`, "image/svg+xml");
    [...doc.documentElement.querySelectorAll(SHAPE_SELECTOR)].forEach((shape, i) => {
      const filled = inherited(shape, "fill") !== "none";
      shape.removeAttribute("style");
      const owner = i + 1;
      shape.setAttribute("fill", filled ? `rgb(${owner & 255},${owner >> 8 & 255},1)` : "none");
      shape.setAttribute("stroke", "none");
    });
    return [...doc.documentElement.childNodes].map((node) => new XMLSerializer().serializeToString(node)).join("");
  }
  function readOwners(pixels) {
    const owners = new Int32Array(SIZE * SIZE);
    for (let i = 0, p = 0; i < owners.length; i++, p += 4) {
      if (pixels[p + 2] <= 3) owners[i] = pixels[p] + pixels[p + 1] * 256;
    }
    return owners;
  }
  function majorityPerRegion(labels, values, regionCount) {
    const counts = Array.from({ length: regionCount }, () => /* @__PURE__ */ new Map());
    for (let i = 0; i < labels.length; i++) {
      const id = labels[i];
      if (!id) continue;
      const map = counts[id];
      const value = values[i];
      map.set(value, (map.get(value) ?? 0) + 1);
    }
    return counts.map((map) => {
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
  function groupRegions(regions, regionOwners) {
    const groups = new Int32Array(regions.length);
    for (let id = 1; id < regions.length; id++) {
      const region = regions[id];
      const open = region.minX === 0 || region.minY === 0 || region.maxX === SIZE - 1 || region.maxY === SIZE - 1;
      groups[id] = !regionOwners[id] && open ? 0 : id;
    }
    return groups;
  }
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
        if (x > 0 && !walls[index - 1] && !labels[index - 1]) {
          labels[index - 1] = id;
          stack[top++] = index - 1;
        }
        if (x < SIZE - 1 && !walls[index + 1] && !labels[index + 1]) {
          labels[index + 1] = id;
          stack[top++] = index + 1;
        }
        if (y > 0 && !walls[index - SIZE] && !labels[index - SIZE]) {
          labels[index - SIZE] = id;
          stack[top++] = index - SIZE;
        }
        if (y < SIZE - 1 && !walls[index + SIZE] && !labels[index + SIZE]) {
          labels[index + SIZE] = id;
          stack[top++] = index + SIZE;
        }
      }
      regions.push(region);
    }
    return { labels, regions };
  }
  function simplify(points, tolerance) {
    const count = points.length / 2;
    if (count < 3) return points;
    const keep = new Uint8Array(count);
    keep[0] = 1;
    keep[count - 1] = 1;
    const ranges = [[0, count - 1]];
    for (let range = ranges.pop(); range; range = ranges.pop()) {
      const [first, last] = range;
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
        const inside = labels[index] === region.id || labels[index] === 0 && (own(x - 1, y) || own(x + 1, y) || own(x, y - 1) || own(x, y + 1));
        mask[(y - y0) * width + (x - x0)] = inside ? 1 : 0;
      }
    }
    const filled = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
    const cornerWidth = width + 1;
    const next = /* @__PURE__ */ new Map();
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
    let d = "";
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
          d += `${i ? "L" : "M"}${x} ${y}`;
        }
        d += "Z";
      }
    }
    return d;
  }
  function interiorPoint(labels, region) {
    const cx = region.sumX / region.area;
    const cy = region.sumY / region.area;
    const margin = 3;
    let best = null;
    let bestDistance = Infinity;
    let fallback = null;
    for (let y2 = region.minY; y2 <= region.maxY; y2++) {
      for (let x2 = region.minX; x2 <= region.maxX; x2++) {
        if (labels[y2 * SIZE + x2] !== region.id) continue;
        fallback ?? (fallback = [x2, y2]);
        const distance = (x2 - cx) ** 2 + (y2 - cy) ** 2;
        if (distance >= bestDistance) continue;
        let clear = true;
        for (let dy = -margin; dy <= margin && clear; dy++) {
          for (let dx = -margin; dx <= margin; dx++) {
            const nx = x2 + dx;
            const ny = y2 + dy;
            if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || labels[ny * SIZE + nx] !== region.id) {
              clear = false;
              break;
            }
          }
        }
        if (clear) {
          best = [x2, y2];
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
      renderPixels(ownerMarkup(inner), 'shape-rendering="crispEdges"')
    ]);
    const { labels, regions } = labelRegions(pixels);
    const owners = readOwners(ownerPixels);
    const regionOwners = majorityPerRegion(labels, owners, regions.length);
    const groups = groupRegions(regions, regionOwners);
    const members = /* @__PURE__ */ new Map();
    for (let id = 1; id < regions.length; id++) {
      const group = groups[id];
      if (!group) continue;
      if (!members.has(group)) members.set(group, []);
      members.get(group).push(regions[id]);
    }
    const paths = /* @__PURE__ */ new Map();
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
        const pieces = members.get(key);
        if (!pieces) return "";
        let path = paths.get(key);
        if (path === void 0) {
          path = pieces.map((region) => tracePath(labels, region)).join("");
          paths.set(key, path);
        }
        return path;
      },
      // Every area with its size in square units, a point well inside its largest piece, and a point well
      // inside each of its pieces.
      areas() {
        return [...members].map(([key, pieces]) => {
          const points = pieces.map((region) => interiorPoint(labels, region));
          const largest = pieces.reduce((best, region, i) => region.area > pieces[best].area ? i : best, 0);
          const area = pieces.reduce((sum, region) => sum + region.area, 0) / (SCALE * SCALE);
          return { id: key, area, ...points[largest], pieces: points };
        });
      }
    };
  }

  // src/entries/regions.ts
  window.BCB_REGIONS = { mapDrawing };
})();
