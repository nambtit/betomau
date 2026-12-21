// ---------- sheet drawing (all text becomes vector paths) ----------
import { isPicturePage, loadDrawing, pageById, pageId } from './catalog.ts';
import { esc } from './dom.ts';
import { type Font, loadLettering } from './fonts.ts';
import { isDefined } from './guards.ts';
import { lang, nameOf, t } from './i18n.ts';
import { type Box, capRatio, INK, textMarkup, textPath } from './lettering.ts';
import { settings, sheetLayout } from './settings.ts';
import type { Frame, Lang, Page, Paper } from './types.ts';

/** A paper size in tenths of a millimetre, and its CSS @page size. */
interface PaperSize {
  w: number;
  h: number;
  css: string;
}

// Sheet sizes in tenths of a millimetre, so the SVG viewBox maps 1:1 onto the paper.
const PAPER: Record<Paper, PaperSize> = { a4: { w: 2100, h: 2970, css: 'A4 portrait' }, letter: { w: 2159, h: 2794, css: 'letter portrait' } };

function starPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.5 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}
const star = (cx: number, cy: number, r: number, sw = 9): string => `<polygon points="${starPoints(cx, cy, r)}" fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;

function frameMarkup(W: number, H: number, frame: Frame): string {
  const m = 90;
  const rect = (inset: number, sw: number, extra = ''): string => `<rect x="${m + inset}" y="${m + inset}" width="${W - 2 * (m + inset)}" height="${H - 2 * (m + inset)}" rx="${Math.max(20, 70 - inset)}" fill="none" stroke="${INK}" stroke-width="${sw}"${extra}/>`;
  switch (frame) {
    case 'rounded': return rect(0, 10);
    case 'double': return rect(0, 12) + rect(26, 7);
    case 'dashed': return rect(0, 10, ' stroke-dasharray="36 26" stroke-linecap="round"');
    case 'stars': {
      const corners: Array<[number, number]> = [[m + 20, m + 20], [W - m - 20, m + 20], [m + 20, H - m - 20], [W - m - 20, H - m - 20]];
      return rect(0, 10) + `<g data-colorable="frame">${corners.map(([x, y]) => star(x, y, 62)).join('')}</g>`;
    }
    default: return '';
  }
}

// Grey of the dashed cut line and scissors between A5 halves.
const CUT_GREY = '#9a9a9a';

// Most sheet units per drawing unit: a small drawing grows to fill its area, but its lines never get
// much thicker than those of a drawing filling the width of an A4 sheet (2.15).
const DRAWING_MAX_SCALE = 2.6;
// Space kept around a drawing's ink, in drawing units.
const DRAWING_PAD = 10;

// A drawing scaled so its ink bounding box (page.b, [x, y, width, height] in drawing units; the whole
// 800 x 800 canvas when unknown) fits `area` { x, y, w, h }, centered, as a colorable nested <svg> whose
// viewBox is that box plus a small margin. Wide and tall subjects so use the room a square would waste.
function drawingMarkup(page: Page, inner: string, area: Box): string {
  const inkBox: [number, number, number, number] = Array.isArray(page.b) && page.b.length === 4 ? page.b : [0, 0, 800, 800];
  const [bx, by, bw, bh] = inkBox;
  const viewBox: [number, number, number, number] = [bx - DRAWING_PAD, by - DRAWING_PAD, bw + 2 * DRAWING_PAD, bh + 2 * DRAWING_PAD];
  const scale = Math.max(0.01, Math.min(area.w / viewBox[2], area.h / viewBox[3], DRAWING_MAX_SCALE));
  const width = viewBox[2] * scale;
  const height = viewBox[3] * scale;
  const x = area.x + (area.w - width) / 2;
  const y = area.y + (area.h - height) / 2;
  return `<g data-colorable="drawing"><svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" viewBox="${viewBox.join(' ')}">${inner}</svg></g>`;
}

/** A picture name in one language, split into its parts. */
interface LabelName {
  language: Lang;
  parts: string[];
}

// The picture name in the label language(s) as [{ language, parts }]: Vietnamese first when both are
// shown, English left out when it is the same text. A name written "A - B" has the parts [A, B].
function labelNames(page: Page): LabelName[] {
  const mode = settings.labelLang === 'auto' ? lang : settings.labelLang;
  const languages: Lang[] = mode === 'both' ? (page.en && page.en !== page.vi ? ['vi', 'en'] : ['vi']) : [mode];
  return languages.map(language => {
    const name = nameOf(page, language);
    const text = settings.upper ? name.toLocaleUpperCase(language) : name;
    return { language, parts: text.split(/\s+-\s+/).filter(part => part.trim()) };
  });
}

/** One line of a picture name: its text, the height of its box and its cap height, in sheet units. */
interface LabelLine {
  text: string;
  height: number;
  cap: number;
}

// Lines of the picture name under a full-size drawing, each { text, height, cap } in sheet units, never
// with a dash: one line per part of the name; when two languages are shown, the first is larger and the
// second takes one line with its parts joined by a comma.
function labelLines(page: Page): LabelLine[] {
  const names = labelNames(page);
  const lines = names.flatMap((name, i) => (i === 0 ? name.parts : [name.parts.join(', ')]).map(text => ({ text, primary: i === 0 })));
  const [firstLine] = lines;
  if (lines.length === 1 && firstLine) return [{ text: firstLine.text, height: 270, cap: 140 }];
  if (names.length === 1) return lines.map(line => ({ text: line.text, height: 190, cap: 96 }));
  if (lines.length === 2) return lines.map(line => (line.primary ? { text: line.text, height: 230, cap: 118 } : { text: line.text, height: 160, cap: 76 }));
  return lines.map(line => (line.primary ? { text: line.text, height: 165, cap: 84 } : { text: line.text, height: 120, cap: 58 }));
}

// The default sheet title: "Let's trace" when every page is a tracing worksheet.
export const defaultTitle = (sheetPages: Page[]): string => t(sheetPages.length && sheetPages.every(page => page.c.startsWith('tracing-')) ? 'traceTitleDefault' : 'headerTitleDefault');

// The "Name: ..... Date: ....." line with its baseline at `baseline` between x = left and W - left, with
// the child's name written above the dotted line when one is set.
function nameLineMarkup(font: Font, W: number, baseline: number, left = 200): string {
  const nameLabel = t('nameLabel');
  const dateLabel = t('dateLabel');
  const labelSize = 58;
  const nameWidth = font.getAdvanceWidth(nameLabel, labelSize);
  const dateWidth = font.getAdvanceWidth(dateLabel, labelSize);
  const dateX = W * 0.62;
  let out = `<path d="${font.getPath(nameLabel, left, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
  out += `<path d="${font.getPath(dateLabel, dateX, baseline, labelSize).toPathData(1)}" fill="${INK}"/>`;
  const dots = 'stroke-dasharray="0.1 22" stroke-linecap="round"';
  out += `<path d="M${left + nameWidth + 24} ${baseline + 6} H${dateX - 70}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
  out += `<path d="M${dateX + dateWidth + 24} ${baseline + 6} H${W - left}" stroke="#666" stroke-width="9" ${dots} fill="none"/>`;
  const childName = settings.childName.trim();
  if (childName) {
    // The name sits on its own baseline 28 units above the dotted line, so descenders (g, y, p) and
    // dot-below accents stay clear of the dots.
    const capHeight = 48;
    const nameBaseline = baseline - 28;
    const box = { x: left + nameWidth + 30, y: nameBaseline - 50 - capHeight / 2, w: dateX - 100 - (left + nameWidth + 30), h: 100 };
    const name = textPath(font, childName, box, capHeight);
    if (name) out += `<path d="${name.d}" fill="${INK}"/>`;
  }
  return out;
}

function headerMarkup(font: Font, W: number, top: number, title: string): { markup: string; bottom: number } {
  let out = '';
  let y = top;
  if (settings.header) {
    const titleBox = { x: 380, y, w: W - 760, h: 210 };
    out += textMarkup(font, title, titleBox, 104, 'outline', 'header');
    // A stars border already has stars in the corners next to the title.
    if (settings.frame !== 'stars') out += `<g data-colorable="header">${star(260, y + 105, 62)}${star(W - 260, y + 105, 62)}</g>`;
    y += 230;
  }
  if (settings.nameLine) {
    out += nameLineMarkup(font, W, y + 80);
    y += 120;
  }
  return { markup: out, bottom: y };
}

function footerMarkup(font: Font, W: number, bottom: number): { markup: string; top: number } {
  if (!settings.footer) return { markup: '', top: bottom };
  const text = settings.footerText.trim() || t('footerDefault');
  const size = 64 / capRatio(font);
  const textWidth = font.getAdvanceWidth(text, size);
  const starCount = settings.stars ? 3 : 0;
  const starGap = 120;
  const total = textWidth + (starCount ? 40 + starCount * starGap : 0);
  const x0 = (W - total) / 2;
  const baseline = bottom - 70;
  let out = `<path d="${font.getPath(text, x0, baseline, size).toPathData(1)}" fill="${INK}"/>`;
  if (starCount) {
    out += '<g data-colorable="footer">';
    for (let i = 0; i < starCount; i++) out += star(x0 + textWidth + 40 + starGap * (i + 0.5), baseline - 32, 52);
    out += '</g>';
  }
  return { markup: out, top: baseline - 120 };
}

// The paper of the current settings in sheet units.
export const paperSize = (): PaperSize => PAPER[settings.paper];

// Opens a sheet SVG of the paper size with a white background; `pageIdText` names its first picture.
const sheetOpen = (W: number, H: number, pageIdText: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${pageIdText ? ` data-page="${esc(pageIdText)}"` : ''}><rect width="${W}" height="${H}" fill="#fff"/>`;

// The id of the first of `sheetPages`, or '' for none.
const firstPageId = (sheetPages: Page[]): string => (sheetPages[0] ? pageId(sheetPages[0]) : '');

// Builds one printable sheet as an SVG string: optional frame, header, the drawing, its name and a
// footer, laid out top to bottom with the drawing sized to all remaining space.
export function buildSheet(font: Font, page: Page, drawingInner: string): string {
  const { w: W, h: H } = paperSize();
  const inner = 170;
  const title = settings.title.trim() || defaultTitle([page]);
  const header = headerMarkup(font, W, inner, title);
  const footer = footerMarkup(font, W, H - inner + 40);
  let labelMarkup = '';
  let labelTop = footer.top;
  if (settings.label) {
    // Tracing letters are fitted with room for accents and descenders, so their lines are taller.
    const lines = labelLines(page).map(line => (settings.labelStyle === 'dotted' ? { ...line, height: Math.round(line.height * 1.15) } : line));
    labelTop = footer.top - lines.reduce((sum, line) => sum + line.height, 0) - 10;
    let y = labelTop;
    lines.forEach((line, i) => {
      labelMarkup += textMarkup(font, line.text, { x: 220, y, w: W - 440, h: line.height }, line.cap, settings.labelStyle, `label${i}`);
      y += line.height;
    });
  }
  const areaTop = header.bottom + 30;
  const areaBottom = labelTop - 20;
  const area = { x: inner + 20, y: areaTop, w: W - 2 * inner - 40, h: Math.max(400, areaBottom - areaTop) };
  return sheetOpen(W, H, pageId(page))
    + frameMarkup(W, H, settings.frame)
    + header.markup
    + drawingMarkup(page, drawingInner, area)
    + labelMarkup
    + footer.markup
    + '</svg>';
}

// The picture name under a small picture cell in `box`: one line per language, the parts of a name
// joined with a comma instead of a dash.
function cellLabelMarkup(font: Font, page: Page, box: Box, capHeight: number, group: string): string {
  const lines = labelNames(page).map(name => name.parts.join(', '));
  const [first = '', second = ''] = lines;
  if (lines.length === 1) return textMarkup(font, first, box, capHeight, settings.labelStyle, group);
  const firstHeight = box.h * 0.56;
  return textMarkup(font, first, { ...box, h: firstHeight }, capHeight * 0.72, settings.labelStyle, group)
    + textMarkup(font, second, { ...box, y: box.y + firstHeight, h: box.h - firstHeight }, capHeight * 0.58, settings.labelStyle, `${group}b`);
}

// Builds one sheet holding 2 (stacked) or 4 (2 x 2) pictures, each with its name, under the usual
// optional header and above the usual optional footer. Missing pictures leave their cells empty.
function buildMultiSheet(font: Font, cellPages: Page[], drawings: string[], perSheet: number): string {
  const { w: W, h: H } = paperSize();
  const inner = 170;
  const header = headerMarkup(font, W, inner, settings.title.trim() || defaultTitle(cellPages));
  const footer = footerMarkup(font, W, H - inner + 40);
  const columns = perSheet === 4 ? 2 : 1;
  const rows = 2;
  const gap = 60;
  const areaTop = header.bottom + 30;
  const areaBottom = footer.top - 10;
  const cellWidth = (W - 2 * inner - (columns - 1) * gap) / columns;
  const cellHeight = (areaBottom - areaTop - (rows - 1) * gap) / rows;
  const labelHeight = settings.label ? (perSheet === 4 ? 150 : 190) : 0;
  let cells = '';
  cellPages.forEach((page, i) => {
    const cellX = inner + (i % columns) * (cellWidth + gap);
    const cellY = areaTop + Math.floor(i / columns) * (cellHeight + gap);
    cells += drawingMarkup(page, drawings[i] ?? '', { x: cellX, y: cellY, w: cellWidth, h: cellHeight - labelHeight });
    if (labelHeight) {
      const box = { x: cellX, y: cellY + cellHeight - labelHeight, w: cellWidth, h: labelHeight };
      cells += cellLabelMarkup(font, page, box, perSheet === 4 ? 62 : 80, `label${i}`);
    }
  });
  return sheetOpen(W, H, firstPageId(cellPages))
    + frameMarkup(W, H, settings.frame)
    + header.markup
    + cells
    + footer.markup
    + '</svg>';
}

// A pair of scissors at (x, y) pointing right, about 80 units long, in grey lines.
const scissorsMarkup = (x: number, y: number): string => `<g fill="#fff" stroke="${CUT_GREY}" stroke-width="6" stroke-linecap="round"><path d="M${x + 22} ${y - 14} L${x + 80} ${y + 10} M${x + 22} ${y + 14} L${x + 80} ${y - 10}"/><circle cx="${x + 10}" cy="${y - 18}" r="12"/><circle cx="${x + 10}" cy="${y + 18}" r="12"/></g>`;

// Builds one sheet cut into two landscape A5 halves (top and bottom) with a dashed cut line between
// them. Each half is a small sheet of its own: border, name line, the drawing and its name, and the
// A missing second picture leaves the bottom half empty.
function buildHalvesSheet(font: Font, cellPages: Page[], drawings: string[]): string {
  const { w: W, h: H } = paperSize();
  const half = H / 2;
  let out = sheetOpen(W, H, firstPageId(cellPages));
  cellPages.forEach((page, i) => {
    let content = frameMarkup(W, half, settings.frame);
    let top = 150;
    if (settings.nameLine) {
      content += nameLineMarkup(font, W, top + 70);
      top += 120;
    }
    const labelHeight = settings.label ? 180 : 0;
    const bottom = half - 150;
    if (labelHeight) content += cellLabelMarkup(font, page, { x: 220, y: bottom - labelHeight, w: W - 440, h: labelHeight }, 84, `label${i}`);
    content += drawingMarkup(page, drawings[i] ?? '', { x: 190, y: top + 20, w: W - 380, h: bottom - labelHeight - top - 30 });
    out += `<g transform="translate(0 ${(i * half).toFixed(1)})">${content}</g>`;
  });
  out += `<path data-cut="" d="M150 ${half} H${W - 40}" stroke="${CUT_GREY}" stroke-width="5" stroke-dasharray="28 20" fill="none"/>`;
  out += scissorsMarkup(40, half);
  return out + '</svg>';
}

// A ribbon (name plate) centered at (cx, cy): a rounded band with folded, notched tails, all colorable.
function ribbonMarkup(cx: number, cy: number, width: number, height: number): string {
  const left = cx - width / 2;
  const right = cx + width / 2;
  const top = cy - height / 2;
  const tail = height * 0.9;
  const drop = height * 0.28;
  const tailShape = (side: -1 | 1): string => {
    const x0 = side < 0 ? left + 40 : right - 40;
    const x1 = x0 + side * (tail + 40);
    return `<polygon points="${x0},${top + drop} ${x1},${top + drop} ${x1 - side * height * 0.32},${cy + drop} ${x1},${top + height + drop} ${x0},${top + height + drop}" fill="#fff" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>`;
  };
  return `<g data-colorable="ribbon">${tailShape(-1)}${tailShape(1)}<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="${height * 0.22}" fill="#fff" stroke="${INK}" stroke-width="12"/></g>`;
}

// The index of a list's cover picture: its first picture (not a letter, number or worksheet) among the
// ids in `preferredIds` when there is one, else its first picture, else its first page.
function heroIndex(coverPages: Page[], preferredIds: string[] = []): number {
  const preferred = coverPages.findIndex(page => isPicturePage(page) && preferredIds.includes(pageId(page)));
  return preferred >= 0 ? preferred : Math.max(0, coverPages.findIndex(isPicturePage));
}

// The cover of a booklet: the theme title in bubble letters, one large drawing (coverPages[hero]), the
// child's name on a ribbon (or a dotted line to write it) and a few reward stars.
function buildCover(font: Font, coverPages: Page[], drawings: string[], title: string, hero: number): string {
  const { w: W, h: H } = paperSize();
  let out = sheetOpen(W, H, '');
  out += frameMarkup(W, H, settings.frame === 'none' ? 'rounded' : settings.frame);
  out += textMarkup(font, title || t('coverTitle'), { x: 260, y: 230, w: W - 520, h: 330 }, 170, 'outline', 'header');
  const heroPage = coverPages[hero];
  if (heroPage) out += drawingMarkup(heroPage, drawings[hero] ?? '', { x: 260, y: 620, w: W - 520, h: H - 620 - 860 });
  const ribbonY = H - 560;
  out += ribbonMarkup(W / 2, ribbonY, W - 820, 250);
  const childName = settings.childName.trim();
  if (childName) {
    out += textMarkup(font, childName, { x: 470, y: ribbonY - 110, w: W - 940, h: 220 }, 120, 'outline', 'label0');
  } else {
    const nameLabel = t('nameLabel');
    const size = 70;
    const width = font.getAdvanceWidth(nameLabel, size);
    const left = 500;
    const baseline = ribbonY + 30;
    out += `<path d="${font.getPath(nameLabel, left, baseline, size).toPathData(1)}" fill="${INK}"/>`;
    out += `<path d="M${left + width + 24} ${baseline + 6} H${W - 500}" stroke="#666" stroke-width="10" stroke-dasharray="0.1 26" stroke-linecap="round" fill="none"/>`;
  }
  out += `<g data-colorable="footer">${[-1, 0, 1].map(i => star(W / 2 + i * 190, H - 270, i ? 52 : 66)).join('')}</g>`;
  return out + '</svg>';
}

/** One printable sheet: its SVG, the pages on it and whether it is the cover. */
export interface Sheet {
  svg: string;
  pages: Page[];
  cover: boolean;
}

// Builds the sheets for a list of page ids in order, as [{ svg, pages, cover }]: one picture per sheet,
// or 2, 2 as A5 halves, or 4 per sheet as the settings say, with a cover first (titled `coverTitle`,
// its picture preferably one of `coverIds`) when enabled and there is more than one page.
export async function buildSheets(ids: string[], coverTitle: string, coverIds: string[] = []): Promise<Sheet[]> {
  const font = await loadLettering();
  const list = ids.map(id => pageById.get(id)).filter(isDefined);
  const drawings = await Promise.all(list.map(loadDrawing));
  const layout = sheetLayout();
  const perSheet = layout === '4' ? 4 : layout === '1' ? 1 : 2;
  const sheets: Sheet[] = [];
  for (let start = 0; start < list.length; start += perSheet) {
    const sheetPages = list.slice(start, start + perSheet);
    const sheetDrawings = drawings.slice(start, start + perSheet);
    const [firstPage] = sheetPages;
    if (!firstPage) continue;
    const svg = layout === '1' ? buildSheet(font, firstPage, sheetDrawings[0] ?? '')
      : layout === 'a5' ? buildHalvesSheet(font, sheetPages, sheetDrawings)
        : buildMultiSheet(font, sheetPages, sheetDrawings, perSheet);
    sheets.push({ svg, pages: sheetPages, cover: false });
  }
  if (settings.cover && list.length > 1) {
    const hero = heroIndex(list, coverIds);
    sheets.unshift({ svg: buildCover(font, list, drawings, coverTitle, hero), pages: list.slice(hero, hero + 1), cover: true });
  }
  return sheets;
}

// The SVG strings of buildSheets().
export const bookletSheets = async (ids: string[], coverTitle: string, coverIds?: string[]): Promise<string[]> => (await buildSheets(ids, coverTitle, coverIds)).map(sheet => sheet.svg);
