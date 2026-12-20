// Builds the generated parts of the offline website from pages/ and assets/:
// - catalog.js: every page's category (folder), slug (file name), English and Vietnamese names and age level,
//   read from the root element's data attributes. Categories follow the order below; a folder missing from
//   the list is appended at the end.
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
};

// Preferred cover page per category; the first existing slug wins, else the category's first page.
const coverCandidates = {
  'farm-animals': ['cow', 'pig', 'hen'], pets: ['kitten', 'puppy'], 'wild-animals': ['lion', 'elephant', 'giraffe'],
  'sea-life': ['whale', 'fish', 'octopus'], birds: ['owl', 'parrot', 'penguin'], bugs: ['butterfly', 'bee', 'ladybug'],
  dinosaurs: ['t-rex', 'triceratops', 'stegosaurus'], fantasy: ['unicorn', 'castle', 'dragon'],
  fruits: ['apple', 'banana', 'strawberry'], vegetables: ['carrot', 'tomato', 'corn'],
  food: ['ice-cream-cone', 'cupcake', 'birthday-cake'], kitchen: ['teapot', 'cup-and-saucer'],
  vehicles: ['car', 'fire-truck', 'bus'], toys: ['teddy-bear', 'ball', 'rubber-duck'], music: ['guitar', 'drum', 'piano'],
  home: ['house', 'cottage'], clothes: ['t-shirt', 'dress'], nature: ['sun', 'smiling-sun', 'rainbow', 'tree'],
  space: ['rocket', 'astronaut', 'planet-saturn'], holidays: ['star-lantern', 'christmas-tree'],
  shapes: ['shape-star'], numbers: ['number-3'], 'letters-vi': ['chu-a-breve'], 'letters-en': ['letter-a'],
};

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
  categories.push({ id: category, en, vi, count: files.length, cover });
  const drawings = {};
  drawingsByCategory.set(category, drawings);
  for (const file of files) {
    const text = readFileSync(join(pagesDir, category, file), 'utf8');
    const tag = text.match(/<svg\b[^>]*>/)?.[0] ?? '';
    const inner = text.slice(text.indexOf(tag) + tag.length, text.lastIndexOf('</svg>'));
    drawings[`${category}/${basename(file, '.svg')}`] = inner.replace(/>\s+</g, '><').trim();
    pages.push({
      c: category,
      s: basename(file, '.svg'),
      en: attr(tag, 'data-en'),
      vi: attr(tag, 'data-vi'),
      l: Number(attr(tag, 'data-level')) || 1,
    });
  }
}

const banner = '// Generated by tools/build-site.mjs. Do not edit by hand.\n';
writeFileSync(join(root, 'catalog.js'), `${banner}window.CATALOG = ${JSON.stringify({ categories, pages })};\n`);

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
