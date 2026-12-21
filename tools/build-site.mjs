// Builds the generated parts of the offline website from pages/ and assets/:
// - catalog.js: the themed booklets (tools/booklets.mjs) and every page's category (folder), slug (file name),
//   English and Vietnamese names and age level, read from the root element's data attributes, plus the
//   page's ink bounding box `b` ([x, y, width, height] in drawing units, lines included) and search
//   keywords `k` (topics and booklets carry their own `k`; a page's `k` holds only its extra keywords).
//   Categories follow the order below; a folder missing from the list is appended at the end.
// - data/<category>.js: the inner markup of each page's root <svg>, keyed "<category>/<slug>".
// - assets/font-data.js: the label font as base64.
// - sw.js: a service worker that precaches every file the site needs. Its cache name is a hash of those
//   files, so any content change installs a fresh cache and drops the old one.
// Drawings and the font are shipped as scripts because browsers allow <script> but not fetch on file://.
// Usage: node tools/build-site.mjs
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve, basename, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BOOKLETS } from './booklets.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDir = join(root, 'pages');

const categoryNames = {
  'farm-animals': ['Farm Animals', 'Động vật nông trại'],
  pets: ['Pets', 'Thú cưng'],
  'wild-animals': ['Wild Animals', 'Động vật hoang dã'],
  'sea-life': ['Sea Life', 'Sinh vật biển'],
  birds: ['Birds', 'Các loài chim'],
  bugs: ['Bugs', 'Côn trùng'],
  dinosaurs: ['Dinosaurs', 'Khủng long'],
  fantasy: ['Fairy Tales', 'Thế giới cổ tích'],
  family: ['Family', 'Gia đình'],
  jobs: ['Jobs', 'Nghề nghiệp'],
  school: ['School', 'Trường học'],
  vietnam: ['Vietnam', 'Quê hương Việt Nam'],
  zodiac: ['Zodiac Animals', '12 con giáp'],
  fruits: ['Fruits', 'Trái cây'],
  vegetables: ['Vegetables', 'Rau củ'],
  food: ['Food', 'Đồ ăn'],
  kitchen: ['Kitchen', 'Nhà bếp'],
  vehicles: ['Vehicles', 'Phương tiện'],
  toys: ['Toys', 'Đồ chơi'],
  music: ['Music', 'Nhạc cụ'],
  home: ['Home', 'Đồ dùng trong nhà'],
  clothes: ['Clothes', 'Quần áo'],
  nature: ['Nature', 'Thiên nhiên'],
  space: ['Space', 'Vũ trụ'],
  holidays: ['Holidays', 'Lễ hội'],
  shapes: ['Shapes', 'Hình khối'],
  numbers: ['Numbers', 'Số đếm'],
  'letters-vi': ['Vietnamese ABC', 'Chữ cái tiếng Việt'],
  'letters-en': ['English ABC', 'Chữ cái tiếng Anh'],
  'tracing-handwriting-vi': ['Vietnamese Handwriting', 'Tập viết chữ thường'],
  'tracing-lines': ['Tracing Lines', 'Tập tô nét'],
  'tracing-numbers': ['Tracing Numbers', 'Tập tô số'],
  'tracing-letters-vi': ['Tracing Vietnamese ABC', 'Tập tô chữ tiếng Việt'],
  'tracing-letters-en': ['Tracing English ABC', 'Tập tô chữ tiếng Anh'],
};

// Preferred cover page per category; the first existing slug wins, else the category's first page.
const coverCandidates = {
  'farm-animals': ['cow', 'pig', 'hen'], pets: ['kitten', 'puppy'], 'wild-animals': ['lion', 'elephant', 'giraffe'],
  'sea-life': ['whale', 'fish', 'octopus'], birds: ['owl', 'parrot', 'penguin'], bugs: ['butterfly', 'bee', 'ladybug'],
  dinosaurs: ['t-rex', 'triceratops', 'stegosaurus'], fantasy: ['unicorn', 'castle', 'dragon'],
  family: ['family', 'girl', 'boy'], jobs: ['doctor', 'firefighter', 'farmer'],
  school: ['kindergarten', 'school-bag'], vietnam: ['chua-mot-cot', 'co-to-quoc'],
  zodiac: ['zodiac-cat', 'zodiac-dragon'], 'tracing-handwriting-vi': ['viet-chu-b'],
  fruits: ['apple', 'banana', 'strawberry'], vegetables: ['carrot', 'tomato', 'corn'],
  food: ['ice-cream-cone', 'cupcake', 'birthday-cake'], kitchen: ['teapot', 'cup-and-saucer'],
  vehicles: ['car', 'fire-truck', 'bus'], toys: ['teddy-bear', 'ball', 'rubber-duck'], music: ['guitar', 'drum', 'piano'],
  home: ['house', 'cottage'], clothes: ['t-shirt', 'dress'], nature: ['sun', 'smiling-sun', 'rainbow', 'tree'],
  space: ['rocket', 'astronaut', 'planet-saturn'], holidays: ['star-lantern', 'christmas-tree'],
  shapes: ['shape-star'], numbers: ['number-3'], 'letters-vi': ['chu-a-breve'], 'letters-en': ['letter-a'],
  'tracing-lines': ['trace-lines-1-straight'], 'tracing-numbers': ['trace-number-3'],
  'tracing-letters-vi': ['trace-chu-a-breve'], 'tracing-letters-en': ['trace-letter-a'],
};

// Search keywords per topic, beyond the topic's own names (lowercase, accented; both languages).
const topicKeywords = {
  'farm-animals': ['con vật', 'động vật', 'animal', 'animals', 'nông trại', 'farm', 'quê'],
  pets: ['con vật', 'động vật', 'animal', 'animals', 'thú cưng', 'pet', 'chó mèo'],
  'wild-animals': ['con vật', 'động vật', 'animal', 'animals', 'thú rừng', 'sở thú', 'zoo', 'jungle'],
  'sea-life': ['con vật', 'động vật', 'animal', 'animals', 'biển', 'cá', 'ocean', 'sea'],
  birds: ['con vật', 'động vật', 'animal', 'animals', 'chim', 'bird'],
  bugs: ['con vật', 'côn trùng', 'sâu bọ', 'insect', 'bug'],
  dinosaurs: ['con vật', 'khủng long', 'dinosaur', 'dino'],
  fantasy: ['cổ tích', 'công chúa', 'fairy tale', 'fantasy', 'magic'],
  family: ['gia đình', 'người', 'family', 'people', 'bé'],
  jobs: ['nghề', 'nghề nghiệp', 'người', 'job', 'jobs', 'work', 'people'],
  school: ['trường', 'lớp học', 'mầm non', 'mẫu giáo', 'school', 'kindergarten', 'preschool'],
  vietnam: ['quê hương', 'việt nam', 'làng quê', 'quê', 'homeland', 'vietnam', 'countryside'],
  zodiac: ['12 con giáp', 'con giáp', 'tết', 'năm', 'con vật', 'zodiac', 'lunar new year', 'animal'],
  fruits: ['trái cây', 'hoa quả', 'quả', 'fruit', 'đồ ăn', 'food'],
  vegetables: ['rau', 'rau củ', 'củ', 'vegetable', 'veggie', 'đồ ăn', 'food'],
  food: ['đồ ăn', 'món ăn', 'thức ăn', 'bánh', 'food', 'snack'],
  kitchen: ['nhà bếp', 'bếp', 'đồ dùng', 'kitchen', 'cooking'],
  vehicles: ['xe', 'xe cộ', 'giao thông', 'vehicle', 'transport', 'car'],
  toys: ['đồ chơi', 'toy', 'play'],
  music: ['âm nhạc', 'nhạc cụ', 'music', 'instrument'],
  home: ['nhà', 'đồ dùng', 'đồ đạc', 'home', 'house', 'furniture'],
  clothes: ['quần áo', 'trang phục', 'đồ', 'clothes', 'clothing', 'wear'],
  nature: ['thiên nhiên', 'cây', 'hoa', 'thời tiết', 'nature', 'weather', 'plant'],
  space: ['vũ trụ', 'không gian', 'bầu trời', 'space', 'sky', 'planet'],
  holidays: ['lễ hội', 'ngày lễ', 'holiday', 'festival', 'party'],
  shapes: ['hình', 'hình khối', 'shape', 'học', 'learning'],
  numbers: ['số', 'chữ số', 'đếm', 'học đếm', 'number', 'counting', 'math', 'học', 'learning'],
  'letters-vi': ['chữ cái', 'chữ', 'abc', 'bảng chữ cái', 'tiếng việt', 'letter', 'alphabet', 'học', 'learning'],
  'letters-en': ['chữ cái', 'chữ', 'abc', 'tiếng anh', 'letter', 'alphabet', 'english', 'học', 'learning'],
  'tracing-handwriting-vi': ['tập viết', 'tập tô', 'chữ thường', 'viết chữ', 'chữ', 'handwriting', 'tracing', 'trace', 'writing'],
  'tracing-lines': ['tập tô', 'tô nét', 'nét', 'tracing', 'trace', 'line', 'pencil'],
  'tracing-numbers': ['tập tô', 'tô số', 'số', 'tracing', 'trace', 'number'],
  'tracing-letters-vi': ['tập tô', 'tô chữ', 'chữ cái', 'abc', 'tracing', 'trace', 'letter', 'alphabet'],
  'tracing-letters-en': ['tập tô', 'tô chữ', 'chữ cái', 'abc', 'tracing', 'trace', 'letter', 'alphabet', 'english'],
};

// Search keywords per themed booklet, beyond the booklet's own names.
const bookletKeywords = {
  tet: ['tết', 'tết nguyên đán', 'năm mới', 'xuân', 'lì xì', 'new year', 'lunar new year', 'tet', 'spring festival'],
  'trung-thu': ['trung thu', 'tết trung thu', 'rằm', 'đèn lồng', 'đèn', 'trăng', 'mid-autumn', 'moon festival', 'lantern'],
  christmas: ['giáng sinh', 'noel', 'nô en', 'ông già noel', 'christmas', 'xmas', 'santa'],
  'first-words': ['từ đầu tiên', 'dễ', '2 tuổi', 'first words', 'easy', 'toddler'],
  farm: ['nông trại', 'trang trại', 'quê', 'farm'],
  sea: ['biển', 'đại dương', 'sea', 'ocean'],
  vehicles: ['xe', 'xe cộ', 'giao thông', 'vehicle', 'transport'],
  'vn-fruits': ['trái cây', 'hoa quả', 'việt nam', 'fruit', 'vietnam'],
  zodiac: ['12 con giáp', 'con giáp', 'tết', 'zodiac'],
  vietnam: ['quê hương', 'việt nam', 'làng quê', 'homeland', 'vietnam'],
  family: ['gia đình', 'bố mẹ', 'ông bà', 'family'],
  jobs: ['nghề', 'nghề nghiệp', 'job', 'jobs'],
  school: ['trường', 'lớp học', 'mầm non', 'school'],
};

// Search keywords for single pages, by page id pattern.
const pageKeywords = [
  [/^holidays\/(den-|trong-lan|mat-na-trung-thu)|^family\/(star-lantern|cuoi)|^vietnam\/den-long/, ['đèn lồng', 'lantern', 'trung thu']],
  [/^holidays\/(li-xi|hoa-mai|hoa-dao|cau-doi|cay-neu|phao-hoa|chau-mai|mam-ngu-qua)|^food\/(banh-chung|banh-tet)/, ['tết', 'năm mới', 'lunar new year']],
  [/^holidays\/(christmas|santa|reindeer|candy-cane)/, ['noel', 'giáng sinh', 'christmas']],
  [/^vehicles\//, ['xe']],
];

// ---------- ink bounding box ----------
// A geometry pass over a drawing's markup: every shape with a visible line or a fill other than white is
// sampled (curves and arcs at several points), transformed through its groups and nested <svg> viewports,
// and widened by half its line width. Result: [x, y, width, height] in drawing units clamped to the
// 800 x 800 canvas, rounded outward; null when nothing is drawn.

const IDENTITY = [1, 0, 0, 1, 0, 0];
const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const numbers = text => (text.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);

function parseTransform(text) {
  let m = IDENTITY;
  for (const [, name, args] of text.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = numbers(args);
    if (name === 'matrix') m = multiply(m, v);
    else if (name === 'translate') m = multiply(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
    else if (name === 'scale') m = multiply(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (name === 'rotate') {
      const a = (v[0] * Math.PI) / 180;
      const [cx, cy] = [v[1] ?? 0, v[2] ?? 0];
      m = multiply(m, [1, 0, 0, 1, cx, cy]);
      m = multiply(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
      m = multiply(m, [1, 0, 0, 1, -cx, -cy]);
    }
  }
  return m;
}

const ellipsePoints = (cx, cy, rx, ry) => Array.from({ length: 48 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 24), cy + ry * Math.sin((i * Math.PI) / 24)]);

// Points along SVG path data: end points, and samples along curves and arcs.
function pathPoints(d) {
  const points = [];
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  let i = 0;
  let command = '';
  let [x, y, startX, startY, lastControlX, lastControlY] = [0, 0, 0, 0, 0, 0];
  let previous = '';
  const next = () => Number(tokens[i++]);
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    for (let k = 1; k <= 12; k++) {
      const t = k / 12;
      const u = 1 - t;
      points.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
  };
  const arc = (rx, ry, angle, large, sweep, x2, y2) => {
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    if (!rx || !ry) { points.push([x2, y2]); return; }
    const phi = (angle * Math.PI) / 180;
    const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
    const dx = (x - x2) / 2;
    const dy = (y - y2) / 2;
    const x1p = cos * dx + sin * dy;
    const y1p = -sin * dx + cos * dy;
    const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
    const sign = large === sweep ? -1 : 1;
    const factor = sign * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
    const cxp = (factor * rx * y1p) / ry;
    const cyp = (-factor * ry * x1p) / rx;
    const cx = cos * cxp - sin * cyp + (x + x2) / 2;
    const cy = sin * cxp + cos * cyp + (y + y2) / 2;
    const angleOf = (ux, uy) => Math.atan2(uy, ux);
    const theta = angleOf((x1p - cxp) / rx, (y1p - cyp) / ry);
    let delta = angleOf((-x1p - cxp) / rx, (-y1p - cyp) / ry) - theta;
    if (sweep && delta < 0) delta += 2 * Math.PI;
    if (!sweep && delta > 0) delta -= 2 * Math.PI;
    for (let k = 1; k <= 24; k++) {
      const a = theta + (delta * k) / 24;
      points.push([cx + rx * Math.cos(a) * cos - ry * Math.sin(a) * sin, cy + rx * Math.cos(a) * sin + ry * Math.sin(a) * cos]);
    }
  };
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const ox = relative ? x : 0;
    const oy = relative ? y : 0;
    const upper = command.toUpperCase();
    if (upper === 'Z') {
      [x, y] = [startX, startY];
      previous = 'Z';
      continue;
    }
    if (upper === 'M' || upper === 'L' || upper === 'T') {
      const [nx, ny] = [ox + next(), oy + next()];
      if (upper === 'T') {
        const [qx, qy] = /[QT]/.test(previous) ? [2 * x - lastControlX, 2 * y - lastControlY] : [x, y];
        cubic(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny);
        [lastControlX, lastControlY] = [qx, qy];
      } else {
        points.push([nx, ny]);
      }
      [x, y] = [nx, ny];
      if (upper === 'M') {
        [startX, startY] = [x, y];
        command = relative ? 'l' : 'L';
      }
    } else if (upper === 'H') {
      x = ox + next();
      points.push([x, y]);
    } else if (upper === 'V') {
      y = oy + next();
      points.push([x, y]);
    } else if (upper === 'C' || upper === 'S') {
      let x1;
      let y1;
      if (upper === 'C') [x1, y1] = [ox + next(), oy + next()];
      else [x1, y1] = /[CS]/.test(previous) ? [2 * x - lastControlX, 2 * y - lastControlY] : [x, y];
      const [x2, y2, x3, y3] = [ox + next(), oy + next(), ox + next(), oy + next()];
      cubic(x1, y1, x2, y2, x3, y3);
      [lastControlX, lastControlY, x, y] = [x2, y2, x3, y3];
    } else if (upper === 'Q') {
      const [qx, qy, nx, ny] = [ox + next(), oy + next(), ox + next(), oy + next()];
      cubic(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny);
      [lastControlX, lastControlY, x, y] = [qx, qy, nx, ny];
    } else if (upper === 'A') {
      const [rx, ry, angle, large, sweep] = [next(), next(), next(), next(), next()];
      const [nx, ny] = [ox + next(), oy + next()];
      arc(rx, ry, angle, large, sweep, nx, ny);
      [x, y] = [nx, ny];
    } else {
      i++;
    }
    previous = upper;
  }
  return points;
}

const isWhite = paint => /^(#fff|#ffffff|white)$/i.test(paint);

function inkBounds(markup) {
  let box = null;
  const stack = [{ matrix: IDENTITY, fill: '#000', stroke: 'none', width: 1 }];
  for (const [, closing, name, attrs, selfClosing] of markup.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g)) {
    if (closing) {
      if (name === 'g' || name === 'svg') stack.pop();
      continue;
    }
    const parent = stack[stack.length - 1];
    const get = key => attr(`<${attrs}>`, key);
    const state = {
      matrix: get('transform') ? multiply(parent.matrix, parseTransform(get('transform'))) : parent.matrix,
      fill: get('fill') || parent.fill,
      stroke: get('stroke') || parent.stroke,
      width: get('stroke-width') ? Number(get('stroke-width')) : parent.width,
    };
    if (name === 'svg') {
      const [vx, vy, vw, vh] = numbers(get('viewBox') || '0 0 800 800');
      const width = Number(get('width')) || vw;
      const height = Number(get('height')) || vh;
      state.matrix = multiply(multiply(state.matrix, [1, 0, 0, 1, Number(get('x')) || 0, Number(get('y')) || 0]), [width / vw, 0, 0, height / vh, -vx * width / vw, -vy * height / vh]);
    }
    if (name === 'g' || name === 'svg') {
      if (!selfClosing) stack.push(state);
      continue;
    }
    const n = key => Number(get(key)) || 0;
    let points = [];
    if (name === 'path') points = pathPoints(get('d'));
    else if (name === 'circle') points = ellipsePoints(n('cx'), n('cy'), n('r'), n('r'));
    else if (name === 'ellipse') points = ellipsePoints(n('cx'), n('cy'), n('rx'), n('ry'));
    else if (name === 'rect') points = [[n('x'), n('y')], [n('x') + n('width'), n('y') + n('height')], [n('x'), n('y') + n('height')], [n('x') + n('width'), n('y')]];
    else if (name === 'line') points = [[n('x1'), n('y1')], [n('x2'), n('y2')]];
    else if (name === 'polygon' || name === 'polyline') {
      const values = numbers(get('points'));
      for (let k = 0; k + 1 < values.length; k += 2) points.push([values[k], values[k + 1]]);
    }
    const stroked = state.stroke !== 'none' && state.width > 0;
    const filled = state.fill !== 'none' && !isWhite(state.fill) && name !== 'line' && name !== 'polyline';
    if (!points.length || (!stroked && !filled)) continue;
    const scale = Math.sqrt(Math.abs(state.matrix[0] * state.matrix[3] - state.matrix[1] * state.matrix[2]));
    const half = stroked ? (state.width * scale) / 2 : 0;
    for (const point of points) {
      const [px, py] = apply(state.matrix, point);
      box = box ?? [Infinity, Infinity, -Infinity, -Infinity];
      box = [Math.min(box[0], px - half), Math.min(box[1], py - half), Math.max(box[2], px + half), Math.max(box[3], py + half)];
    }
  }
  if (!box) return null;
  const [x0, y0] = [Math.max(0, Math.floor(box[0])), Math.max(0, Math.floor(box[1]))];
  const [x1, y1] = [Math.min(800, Math.ceil(box[2])), Math.min(800, Math.ceil(box[3]))];
  return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
}

const folders = readdirSync(pagesDir).filter(f => statSync(join(pagesDir, f)).isDirectory());
const ordered = [
  ...Object.keys(categoryNames).filter(c => folders.includes(c)),
  ...folders.filter(f => !(f in categoryNames)).sort(),
];

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&') : '';
};

// Orders slugs word by word, numbers numerically: chu-a < chu-a-breve < chu-b, number-2 < number-10.
function bySlug(a, b) {
  const wordsA = basename(a, '.svg').split('-');
  const wordsB = basename(b, '.svg').split('-');
  for (let i = 0; i < Math.min(wordsA.length, wordsB.length); i++) {
    const order = wordsA[i].localeCompare(wordsB[i], 'en', { numeric: true });
    if (order) return order;
  }
  return wordsA.length - wordsB.length;
}

const categories = [];
const pages = [];
const drawingsByCategory = new Map();
for (const category of ordered) {
  const files = readdirSync(join(pagesDir, category)).filter(f => f.endsWith('.svg')).sort(bySlug);
  if (!files.length) continue;
  const [en, vi] = categoryNames[category] ?? [category, category];
  const slugs = files.map(f => basename(f, '.svg'));
  const cover = (coverCandidates[category] ?? []).find(slug => slugs.includes(slug)) ?? slugs[0];
  categories.push({ id: category, en, vi, count: files.length, cover, k: topicKeywords[category] ?? [] });
  const drawings = {};
  drawingsByCategory.set(category, drawings);
  for (const file of files) {
    const text = readFileSync(join(pagesDir, category, file), 'utf8');
    const tag = text.match(/<svg\b[^>]*>/)?.[0] ?? '';
    const inner = text.slice(text.indexOf(tag) + tag.length, text.lastIndexOf('</svg>'));
    const id = `${category}/${basename(file, '.svg')}`;
    drawings[id] = inner.replace(/>\s+</g, '><').trim();
    const page = {
      c: category,
      s: basename(file, '.svg'),
      en: attr(tag, 'data-en'),
      vi: attr(tag, 'data-vi'),
      l: Number(attr(tag, 'data-level')) || 1,
    };
    const bounds = inkBounds(drawings[id]);
    if (bounds) page.b = bounds;
    const keywords = [...new Set(pageKeywords.filter(([pattern]) => pattern.test(id)).flatMap(([, words]) => words))];
    if (keywords.length) page.k = keywords;
    pages.push(page);
  }
}

const pageIds = new Set(pages.map(page => `${page.c}/${page.s}`));
const booklets = BOOKLETS.map(({ id, vi, en, category, pages: bookletPages }) => {
  const ids = category ? pages.filter(page => page.c === category).map(page => `${page.c}/${page.s}`) : bookletPages;
  const missing = ids.filter(pageId => !pageIds.has(pageId));
  if (!ids.length || missing.length) throw new Error(`booklet ${id}: ${missing.length ? `missing ${missing.join(', ')}` : 'no pages'}`);
  return { id, vi, en, pages: ids, k: bookletKeywords[id] ?? [] };
});

const banner = '// Generated by tools/build-site.mjs. Do not edit by hand.\n';
writeFileSync(join(root, 'catalog.js'), `${banner}window.CATALOG = ${JSON.stringify({ categories, pages, booklets })};\n`);

const dataDir = join(root, 'data');
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir);
for (const [category, drawings] of drawingsByCategory) {
  writeFileSync(join(dataDir, `${category}.js`),
    `${banner}window.BCB_DRAWINGS = Object.assign(window.BCB_DRAWINGS || {}, ${JSON.stringify(drawings)});\n`);
}

const font = readFileSync(join(root, 'assets/fonts/Baloo2-ExtraBold.ttf')).toString('base64');
writeFileSync(join(root, 'assets/font-data.js'), `${banner}window.BCB_FONT = '${font}';\n`);

function listFiles(dir) {
  return readdirSync(dir).sort().flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}
const precache = [
  'index.html', 'manifest.webmanifest', 'catalog.js',
  ...['assets', 'data', 'pages'].flatMap(dir => listFiles(join(root, dir)))
    .map(path => relative(root, path).split(sep).join('/'))
    .filter(path => !/\.(txt|md)$/.test(path) && !path.endsWith('.DS_Store')),
];
const hash = createHash('sha256');
for (const path of precache) hash.update(path).update(readFileSync(join(root, path)));
const version = hash.digest('hex').slice(0, 12);
const worker = readFileSync(join(root, 'tools/sw-template.js'), 'utf8')
  .replace('__VERSION__', version)
  .replace('__FILES__', JSON.stringify(['./', ...precache]));
writeFileSync(join(root, 'sw.js'), banner + worker);

console.log(`catalog.js: ${categories.length} categories, ${pages.length} pages; data/: ${drawingsByCategory.size} bundles; sw.js: ${precache.length + 1} files, cache ${version}`);
