// Generates the learning pages: English alphabet, Vietnamese alphabet, counting numbers and shapes.
// Letters are bubble outlines of Baloo 2 ExtraBold glyphs. A letter page shows a picture from the drawn
// pages when one of its candidate slugs exists, otherwise the letter pair alone.
// Usage: node tools/generate-learning-pages.ts   (rewrites pages/letters-en, letters-vi, numbers, shapes)
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pagesDir = join(root, 'pages');
const font = opentype.loadSync(join(root, 'assets/fonts/Baloo2-ExtraBold.ttf'));
const generatedFolders = ['letters-en', 'letters-vi', 'numbers', 'shapes'];

/** Drawn page file per slug, outside the generated folders. */
const pictureFiles = new Map<string, string>();
for (const folder of readdirSync(pagesDir)) {
  const dir = join(pagesDir, folder);
  if (generatedFolders.includes(folder) || !statSync(dir).isDirectory()) continue;
  for (const file of readdirSync(dir)) if (file.endsWith('.svg')) pictureFiles.set(basename(file, '.svg'), join(dir, file));
}

/** A generated page: file slug, names, age level and the markup inside the page's style group. */
interface PageSpec {
  slug: string;
  en: string;
  vi: string;
  level: number;
  body: string;
}

/** A rectangle in page units. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function page({ en, vi, level, body }: PageSpec): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-en="${esc(en)}" data-vi="${esc(vi)}" data-level="${level}">
  <g fill="#fff" stroke="#222" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">
${body}
  </g>
</svg>
`;
}

// Bubble text: a dark wide stroke under a white slightly narrower stroke leaves a 12 unit outline around a
// fat glyph. The top layer is white in fill and stroke, so coloring it fills the whole letter.
function bubbleText(text: string, box: Box, weight = 44): string {
  const probe = font.getPath(text, 0, 0, 1000);
  const bb = probe.getBoundingBox();
  const pad = weight / 2;
  const scale = Math.min((box.w - 2 * pad) / (bb.x2 - bb.x1), (box.h - 2 * pad) / (bb.y2 - bb.y1));
  const size = 1000 * scale;
  const x = box.x + (box.w - (bb.x2 - bb.x1) * scale) / 2 - bb.x1 * scale;
  const y = box.y + (box.h - (bb.y2 - bb.y1) * scale) / 2 - bb.y1 * scale;
  const d = font.getPath(text, x, y, size).toPathData(1);
  return `    <path d="${d}" fill="#222" stroke-width="${weight}"/>
    <path d="${d}" stroke="#fff" stroke-width="${weight - 24}"/>`;
}

function picture(slugs: string[], box: Box): string | null {
  const slug = slugs.find(s => pictureFiles.has(s));
  const file = slug === undefined ? undefined : pictureFiles.get(slug);
  if (!file) return null;
  const text = readFileSync(file, 'utf8');
  const open = text.match(/<svg\b[^>]*>/);
  if (!open || open.index === undefined) throw new Error(`${file}: no <svg> root element`);
  const inner = text.slice(open.index + open[0].length, text.lastIndexOf('</svg>')).trim();
  return `    <svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" viewBox="0 0 800 800">${inner}</svg>`;
}

function writePages(folder: string, pages: PageSpec[]): number {
  const dir = join(pagesDir, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const p of pages) writeFileSync(join(dir, `${p.slug}.svg`), page(p));
  return pages.length;
}

// ---------- letters ----------

/** A letter page: the letter pair, page names, picture slug candidates and an optional fixed level. */
interface LetterSpec {
  slug: string;
  upper: string;
  lower: string;
  en: string;
  vi: string;
  slugs: string[];
  level: number | undefined;
}

function letterPage({ slug, upper, lower, en, vi, slugs, level }: LetterSpec): PageSpec {
  const pic = picture(slugs, { x: 200, y: 370, w: 400, h: 400 });
  const pair = `${upper}${lower}`;
  const body = pic
    ? `${bubbleText(pair, { x: 110, y: 30, w: 580, h: 340 })}\n${pic}`
    : bubbleText(pair, { x: 60, y: 120, w: 680, h: 560 });
  return { slug, en, vi, level: level ?? (pic ? 2 : 1), body };
}

const englishLetters: Array<[upper: string, word: string, viWord: string, slugs: string[], level?: number]> = [
  ['A', 'Apple', 'Quả táo', ['apple']],
  ['B', 'Ball', 'Quả bóng', ['ball', 'beach-ball', 'balloons']],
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
  ['Z', 'Zebra', 'Ngựa vằn', ['zebra'], 3],
];

const vietnameseLetters: Array<[upper: string, lower: string, viWord: string, enWord: string, slugs: string[], level?: number]> = [
  ['A', 'a', 'Áo phông', 'T-shirt', ['t-shirt', 'tshirt']],
  ['Ă', 'ă', 'Mặt trăng', 'Moon', ['crescent-moon', 'moon']],
  ['Â', 'â', 'Ấm trà', 'Teapot', ['teapot']],
  ['B', 'b', 'Bóng bay', 'Balloons', ['balloons', 'bunch-of-balloons', 'balloon']],
  ['C', 'c', 'Con cá', 'Fish', ['fish', 'tropical-fish', 'clownfish']],
  ['D', 'd', 'Con dê', 'Goat', ['goat', 'goat-on-rock']],
  ['Đ', 'đ', 'Đèn ông sao', 'Star lantern', ['den-ong-sao', 'star-lantern']],
  ['E', 'e', 'Kẹo', 'Candy', ['wrapped-candy', 'candy']],
  ['Ê', 'ê', 'Con ếch', 'Frog', ['frog', 'frog-on-lily-pad']],
  ['G', 'g', 'Con gà', 'Hen', ['hen', 'rooster', 'chick']],
  ['H', 'h', 'Bông hoa', 'Flower', ['tulip', 'daisy']],
  ['I', 'i', 'Bí ngô', 'Pumpkin', ['pumpkin']],
  ['K', 'k', 'Kem', 'Ice cream', ['ice-cream-cone', 'ice-cream']],
  ['L', 'l', 'Chiếc lá', 'Leaf', ['leaf', 'maple-leaf']],
  ['M', 'm', 'Con mèo', 'Cat', ['cat-face', 'kitten', 'cat']],
  ['N', 'n', 'Nón lá', 'Conical hat', ['non-la', 'conical-hat']],
  ['O', 'o', 'Con ong', 'Bee', ['bee', 'bee-on-flower']],
  ['Ô', 'ô', 'Cái ô', 'Umbrella', ['umbrella']],
  ['Ơ', 'ơ', 'Quả ớt', 'Chili', ['chili-pepper', 'chili']],
  ['P', 'p', 'Đàn piano', 'Piano', ['piano'], 3],
  ['Q', 'q', 'Hộp quà', 'Gift', ['gift-box', 'gift', 'gift-with-bow']],
  ['R', 'r', 'Con rùa', 'Turtle', ['tortoise', 'pet-turtle', 'sea-turtle', 'turtle']],
  ['S', 's', 'Sư tử', 'Lion', ['lion', 'lion-face']],
  ['T', 't', 'Quả táo', 'Apple', ['apple']],
  ['U', 'u', 'Đu đủ', 'Papaya', ['papaya']],
  ['Ư', 'ư', 'Dưa hấu', 'Watermelon', ['watermelon', 'watermelon-slice']],
  ['V', 'v', 'Con voi', 'Elephant', ['elephant', 'baby-elephant', 'elephant-face']],
  ['X', 'x', 'Xe ô tô', 'Car', ['car', 'round-car', 'small-car']],
  ['Y', 'y', 'Yếm', 'Bib', ['bib']],
];

const vietnameseSlug: Record<string, string> = {
  'Ă': 'a-breve', 'Â': 'a-circumflex', 'Đ': 'd-stroke', 'Ê': 'e-circumflex', 'Ô': 'o-circumflex',
  'Ơ': 'o-horn', 'Ư': 'u-horn',
};

const englishPages = englishLetters.map(([upper, word, viWord, slugs, level]) => letterPage({
  slug: `letter-${upper.toLowerCase()}`, upper, lower: upper.toLowerCase(), slugs, level,
  en: `${upper} is for ${word}`, vi: `Chữ ${upper} - ${word} (${viWord.toLowerCase()})`,
}));

// The English name says which Vietnamese word the letter stands for, then what it means.
const vietnamesePages = vietnameseLetters.map(([upper, lower, viWord, enWord, slugs, level]) => letterPage({
  slug: `chu-${vietnameseSlug[upper] ?? upper.toLowerCase()}`, upper, lower, slugs, level,
  vi: `Chữ ${upper} - ${viWord}`, en: `Vietnamese letter ${upper} - ${viWord.toLocaleLowerCase('vi')} (${enWord.toLowerCase()})`,
}));

// ---------- numbers ----------

const counters = {
  star(cx: number, cy: number, r: number): string {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.48 : r;
      return `${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`;
    });
    return `    <polygon points="${pts.join(' ')}" stroke-width="10"/>`;
  },
  heart(cx: number, cy: number, r: number): string {
    const s = r / 50;
    const p = (x: number, y: number) => `${r1(cx + x * s)} ${r1(cy + y * s)}`;
    return `    <path d="M${p(0, 42)} C${p(-60, 0)} ${p(-55, -48)} ${p(-25, -48)} C${p(-10, -48)} ${p(0, -38)} ${p(0, -26)} C${p(0, -38)} ${p(10, -48)} ${p(25, -48)} C${p(55, -48)} ${p(60, 0)} ${p(0, 42)} Z" stroke-width="10"/>`;
  },
  balloon(cx: number, cy: number, r: number): string {
    const rx = r * 0.72, ry = r * 0.86, top = cy - r * 0.2;
    return `    <path d="M${r1(cx)} ${r1(top + ry)} C${r1(cx - 10)} ${r1(top + ry + r * 0.3)} ${r1(cx + 10)} ${r1(top + ry + r * 0.5)} ${r1(cx - 4)} ${r1(top + ry + r * 0.8)}" fill="none" stroke-width="8"/>
    <ellipse cx="${r1(cx)}" cy="${r1(top)}" rx="${r1(rx)}" ry="${r1(ry)}" stroke-width="10"/>
    <path d="M${r1(cx - 9)} ${r1(top + ry + 12)} L${r1(cx + 9)} ${r1(top + ry + 12)} L${r1(cx)} ${r1(top + ry - 2)} Z" stroke-width="8"/>`;
  },
  // One outline of five round petals (a single area) with a solid center dot.
  flower(cx: number, cy: number, r: number): string {
    const petal = r * 0.42, reach = r * 0.62;
    const tips = Array.from({ length: 5 }, (_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
    const at = (a: number, d: number) => `${r1(cx + d * Math.cos(a))} ${r1(cy + d * Math.sin(a))}`;
    let d = `M${at((tips[0] ?? 0) - Math.PI / 5, reach * 0.62)}`;
    for (const a of tips) d += ` A${r1(petal)} ${r1(petal)} 0 1 1 ${at(a + Math.PI / 5, reach * 0.62)}`;
    return `    <path d="${d} Z" stroke-width="10"/>
    <circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 0.14)}" fill="#222" stroke="none"/>`;
  },
  // A ball with one seam: two areas.
  ball(cx: number, cy: number, r: number): string {
    const rr = r * 0.85;
    return `    <circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rr)}" stroke-width="10"/>
    <path d="M${r1(cx - rr)} ${r1(cy)} Q${r1(cx)} ${r1(cy + rr * 0.6)} ${r1(cx + rr)} ${r1(cy)}" fill="none" stroke-width="8"/>`;
  },
  fish(cx: number, cy: number, r: number): string {
    const s = r / 50;
    const p = (x: number, y: number) => `${r1(cx + x * s)} ${r1(cy + y * s)}`;
    return `    <path d="M${p(28, 0)} L${p(58, -26)} L${p(58, 26)} Z" stroke-width="10"/>
    <path d="M${p(-52, 0)} C${p(-40, -38)} ${p(20, -40)} ${p(36, 0)} C${p(20, 40)} ${p(-40, 38)} ${p(-52, 0)} Z" stroke-width="10"/>
    <circle cx="${r1(cx - 24 * s)}" cy="${r1(cy - 6 * s)}" r="${r1(Math.max(5, 7 * s))}" fill="#222" stroke="none"/>`;
  },
  apple(cx: number, cy: number, r: number): string {
    const s = r / 50;
    const p = (x: number, y: number) => `${r1(cx + x * s)} ${r1(cy + y * s)}`;
    return `    <path d="M${p(0, -30)} C${p(-15, -42)} ${p(-50, -40)} ${p(-52, -6)} C${p(-54, 26)} ${p(-30, 48)} ${p(-12, 46)} C${p(-6, 46)} ${p(-3, 43)} ${p(0, 43)} C${p(3, 43)} ${p(6, 46)} ${p(12, 46)} C${p(30, 48)} ${p(54, 26)} ${p(52, -6)} C${p(50, -40)} ${p(15, -42)} ${p(0, -30)} Z" stroke-width="10"/>
    <path d="M${p(0, -30)} C${p(-1, -40)} ${p(2, -48)} ${p(8, -54)}" fill="none" stroke-width="9"/>`;
  },
};

type CounterKind = keyof typeof counters;

const numbers: Array<[n: number, enWord: string, viTitle: string, viWord: string, counter: [kind: CounterKind, enThing: string, viThing: string] | null]> = [
  [0, 'Zero', 'Số 0', 'không', null],
  [1, 'One', 'Số 1', 'một', ['star', 'Star', 'ngôi sao']],
  [2, 'Two', 'Số 2', 'hai', ['heart', 'Hearts', 'trái tim']],
  [3, 'Three', 'Số 3', 'ba', ['apple', 'Apples', 'quả táo']],
  [4, 'Four', 'Số 4', 'bốn', ['balloon', 'Balloons', 'quả bóng bay']],
  [5, 'Five', 'Số 5', 'năm', ['flower', 'Flowers', 'bông hoa']],
  [6, 'Six', 'Số 6', 'sáu', ['fish', 'Fish', 'con cá']],
  [7, 'Seven', 'Số 7', 'bảy', ['ball', 'Balls', 'quả bóng']],
  [8, 'Eight', 'Số 8', 'tám', ['star', 'Stars', 'ngôi sao']],
  [9, 'Nine', 'Số 9', 'chín', ['heart', 'Hearts', 'trái tim']],
  [10, 'Ten', 'Số 10', 'mười', ['apple', 'Apples', 'quả táo']],
];

// Centers and radius of n counters in rows below the digit. Balloons stay in one row so their strings never
// cross; six or more counters get a larger area under a smaller digit.
function counterPositions(n: number, kind: CounterKind): Array<{ cx: number; cy: number; r: number }> {
  const area = n >= 6 ? { x: 30, y: 236, w: 740, h: 540 } : { x: 50, y: 350, w: 700, h: 420 };
  const rows = kind === 'balloon' && n <= 4 ? 1 : n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const perRow = Math.ceil(n / rows);
  const cell = Math.min(area.w / perRow, area.h / rows, 260);
  const positions: Array<{ cx: number; cy: number; r: number }> = [];
  for (let row = 0; row < rows; row++) {
    const count = Math.floor(n / rows) + (row < n % rows ? 1 : 0);
    const rowWidth = count * cell;
    for (let i = 0; i < count; i++) {
      positions.push({
        cx: area.x + (area.w - rowWidth) / 2 + cell * (i + 0.5),
        cy: area.y + (area.h - rows * cell) / 2 + cell * (row + 0.5),
        r: cell * 0.4,
      });
    }
  }
  return positions;
}

// An empty plate (rim and well, two areas) for zero.
const emptyPlate = `    <ellipse cx="400" cy="615" rx="290" ry="125" stroke-width="12"/>
    <ellipse cx="400" cy="608" rx="200" ry="75" stroke-width="10"/>`;

const numberPages = numbers.map(([n, enWord, viTitle, viWord, counter]): PageSpec => {
  if (!counter) {
    return { slug: `number-${n}`, en: `${n} - ${enWord} (an empty plate)`, vi: `${viTitle} - ${viWord} (cái đĩa trống)`, level: 1,
      body: `${bubbleText(String(n), { x: 220, y: 30, w: 360, h: 410 }, 52)}\n${emptyPlate}` };
  }
  const [kind, enThing, viThing] = counter;
  const items = counterPositions(n, kind).map(({ cx, cy, r }) => counters[kind](cx, cy, r)).join('\n');
  const digitBox = n >= 6 ? { x: 240, y: 12, w: 320, h: 222 } : { x: 220, y: 30, w: 360, h: 320 };
  return {
    slug: `number-${n}`, level: n <= 5 ? 1 : 2,
    en: `${n} - ${enWord} ${enThing}`, vi: `${viTitle} - ${viWord} ${viThing}`,
    body: `${bubbleText(String(n), digitBox, n >= 6 ? 32 : 48)}\n${items}`,
  };
});

// ---------- shapes ----------

function face(cx: number, cy: number, s = 1.6): string {
  const e = 26 * s, gap = 62 * s;
  return `    <circle cx="${r1(cx - gap)}" cy="${r1(cy)}" r="${r1(e)}" fill="#222"/>
    <circle cx="${r1(cx + gap)}" cy="${r1(cy)}" r="${r1(e)}" fill="#222"/>
    <circle cx="${r1(cx - gap + 9 * s)}" cy="${r1(cy - 9 * s)}" r="${r1(9 * s)}" stroke="none"/>
    <circle cx="${r1(cx + gap + 9 * s)}" cy="${r1(cy - 9 * s)}" r="${r1(9 * s)}" stroke="none"/>
    <path d="M${r1(cx - 48 * s)} ${r1(cy + 58 * s)} Q${r1(cx)} ${r1(cy + 110 * s)} ${r1(cx + 48 * s)} ${r1(cy + 58 * s)}" fill="none" stroke-width="10"/>`;
}

function regular(n: number, cx: number, cy: number, r: number, rotate = -Math.PI / 2): string {
  return Array.from({ length: n }, (_, i) => {
    const a = rotate + (i * 2 * Math.PI) / n;
    return `${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`;
  }).join(' ');
}

const star5 = (cx: number, cy: number, r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const rr = i % 2 ? r * 0.5 : r;
  return `${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`;
}).join(' ');

/** Shape page: slug suffix, names, shape markup and the face's center and scale. */
type ShapeRow = [slug: string, en: string, vi: string, shape: string, face: [x: number, y: number, scale?: number]];

const shapeRows: ShapeRow[] = [
  ['circle', 'Circle', 'Hình tròn', '<circle cx="400" cy="400" r="320"/>', [400, 370]],
  ['square', 'Square', 'Hình vuông', '<rect x="100" y="100" width="600" height="600" rx="24"/>', [400, 370]],
  ['triangle', 'Triangle', 'Hình tam giác', '<polygon points="400,80 730,690 70,690" stroke-linejoin="round"/>', [400, 500, 1.2]],
  ['rectangle', 'Rectangle', 'Hình chữ nhật', '<rect x="60" y="190" width="680" height="420" rx="24"/>', [400, 370]],
  ['oval', 'Oval', 'Hình bầu dục', '<ellipse cx="400" cy="400" rx="340" ry="240"/>', [400, 370]],
  ['star', 'Star', 'Hình ngôi sao', `<polygon points="${star5(400, 430, 360)}"/>`, [400, 440, 1.05]],
  ['heart', 'Heart', 'Hình trái tim',
    '<path d="M400 720 C140 560 60 400 90 270 C120 140 300 100 400 240 C500 100 680 140 710 270 C740 400 660 560 400 720 Z"/>', [400, 380, 1.5]],
  ['diamond', 'Diamond', 'Hình thoi', '<polygon points="400,50 700,400 400,750 100,400"/>', [400, 370, 1.4]],
  ['pentagon', 'Pentagon', 'Hình ngũ giác', `<polygon points="${regular(5, 400, 420, 350)}"/>`, [400, 400]],
  ['hexagon', 'Hexagon', 'Hình lục giác', `<polygon points="${regular(6, 400, 400, 350, 0)}"/>`, [400, 370]],
  ['crescent', 'Crescent', 'Hình trăng khuyết',
    '<path d="M470 80 C250 110 120 280 140 450 C160 620 320 740 500 720 C600 710 680 660 720 600 C560 640 400 560 360 420 C320 280 380 140 470 80 Z"/>', [255, 420, 0.9]],
  ['semicircle', 'Semicircle', 'Hình bán nguyệt', '<path d="M60 560 A340 340 0 0 1 740 560 Z"/>', [400, 400]],
  ['trapezoid', 'Trapezoid', 'Hình thang', '<polygon points="230,170 570,170 740,640 60,640"/>', [400, 380]],
];
const shapePages = shapeRows.map(([slug, en, vi, shape, [fx, fy, fs = 1.6]]): PageSpec => ({
  slug: `shape-${slug}`, en, vi, level: 1,
  body: `    ${shape.replace('/>', ' stroke-width="14"/>')}\n${face(fx, fy, fs)}`,
}));

const counts = {
  'letters-en': writePages('letters-en', englishPages),
  'letters-vi': writePages('letters-vi', vietnamesePages),
  numbers: writePages('numbers', numberPages),
  shapes: writePages('shapes', shapePages),
};
const missing = [...englishPages, ...vietnamesePages].filter(p => p.level === 1).map(p => p.slug);
console.log(counts, missing.length ? `letters without a picture: ${missing.join(', ')}` : 'all letters have pictures');
