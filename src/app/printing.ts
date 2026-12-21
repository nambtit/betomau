// ---------- printing and export ----------
import { download, esc, findById, loadScript, printRoot, serialize, toast } from './dom.ts';
import { ICONS } from './icons.ts';
import { lang, t } from './i18n.ts';
import { paperSize } from './sheet.ts';

// Layout shared by every printout: the page box is the paper with no margin, and each sheet fills the
// page area the browser actually provides, keeping its proportions. Browsers that honour "margin: 0"
// (Chrome, Edge, Firefox) give the whole paper, so the sheet fits it exactly; Safari may keep room for
// its own headers and footers, and the sheet then shrinks to fit, centered, instead of being cut off.
// Each sheet is 1 mm shorter than its page so rounding never spills onto an extra blank page.
function printStyles(sheetSelector: string): string {
  const paper = paperSize();
  return `@page { size: ${paper.css}; margin: 0; }
      html, body { margin: 0; padding: 0; height: 100%; background: #fff; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${sheetSelector} { height: calc(100% - 1mm); overflow: hidden; break-inside: avoid; break-after: page; page-break-after: always; }
      ${sheetSelector}:last-child { break-after: auto; page-break-after: auto; }
      ${sheetSelector} svg { display: block; width: 100%; height: 100%; }`;
}

// Prints sheets from a hidden iframe holding only those sheets, so nothing of the app (top bar, scroll
// position, sticky panels, cached styles) can move or clip them. The frame stays until the next print,
// because some browsers return from print() before the dialog has finished reading the page.
export function printSheets(svgStrings: string[]): void {
  document.getElementById('print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'print-frame';
  frame.title = t('print');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0;';
  frame.addEventListener('load', () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  }, { once: true });
  frame.srcdoc = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(t('brand'))}</title>`
    + `<style>${printStyles('.sheet')}</style></head><body>`
    + svgStrings.map(svg => `<div class="sheet">${svg}</div>`).join('')
    + '</body></html>';
  document.body.appendChild(frame);
}

// Cmd+P / Ctrl+P in the page editor prints the current sheet with the same layout as the Print button.
export function installPrintShortcut(): void {
  window.addEventListener('beforeprint', () => {
    const sheetSvg = document.querySelector('#sheet > svg');
    if (!sheetSvg) return;
    let style = findById('print-style', HTMLStyleElement);
    if (!style) {
      style = document.createElement('style');
      style.id = 'print-style';
      document.head.appendChild(style);
    }
    style.textContent = `@media print { ${printStyles('#print-root .print-sheet')} }`;
    printRoot.innerHTML = `<div class="print-sheet">${serialize(sheetSvg)}</div>`;
    document.documentElement.classList.add('printing-sheet');
  });
  window.addEventListener('afterprint', () => {
    printRoot.innerHTML = '';
    document.documentElement.classList.remove('printing-sheet');
  });
}

// Renders a sheet SVG onto a white canvas at the given resolution. Sheet units are tenths of a
// millimetre, so each side is rounded on its own: A4 at 300 dpi is exactly 2480 x 3508 pixels.
function svgToCanvas(svgText: string, dpi: number): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const viewBox = svgText.match(/viewBox="([^"]+)"/)?.[1];
    if (viewBox === undefined) throw new Error('SVG has no viewBox');
    const sides = viewBox.split(/\s+/).map(Number);
    const width = Math.round(((sides[2] ?? NaN) / 254) * dpi);
    const height = Math.round(((sides[3] ?? NaN) / 254) * dpi);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No 2D canvas');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('SVG could not be rendered'));
    };
    image.src = url;
  });
}

export async function svgToPng(svgText: string, dpi: number): Promise<Blob> {
  const canvas = await svgToCanvas(svgText, dpi);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'));
}

// Builds a vector PDF with one page per sheet at the exact paper size (assets/pdf-vector.js).
async function sheetsToPdf(svgStrings: string[]): Promise<Blob> {
  await loadScript('assets/pdf-vector.js');
  const pdf = window.BCB_PDF;
  if (!pdf) throw new Error('pdf-vector.js is not loaded');
  const paper = paperSize();
  return pdf.sheetsToPdf(svgStrings, { widthMm: paper.w / 10, heightMm: paper.h / 10 });
}

export async function downloadPdf(svgStrings: string[], filename: string): Promise<void> {
  toast(t('makingPdf'));
  try {
    download(await sheetsToPdf(svgStrings), filename);
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error));
  }
}

// Safari ignores the page's @page size and margins when printing; other engines honour them.
const isSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
// iPhone and iPad (iPadOS reports itself as a Mac with a touch screen): printing a web page there is
// unreliable, so the PDF is the main way to print.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// The print and PDF buttons in the order that suits the device: on iPhone and iPad the PDF comes first
// and is the main action. The labels are markup; `names` (optional [print, pdf]) become the buttons'
// accessible names.
export function printButtonsMarkup(printAction: string, pdfAction: string, printLabel: string, pdfLabel: string, names: [string, string] | null = null): string {
  const name = (i: 0 | 1): string => (names ? ` aria-label="${esc(names[i])}"` : '');
  const print = `<button type="button" class="btn ${isIOS ? 'btn-ghost' : 'btn-big'}" data-action="${printAction}"${name(0)}>${ICONS.print}${printLabel}</button>`;
  const pdf = `<button type="button" class="btn ${isIOS ? 'btn-big' : 'btn-ghost'}" data-action="${pdfAction}"${name(1)}>${ICONS.download}${pdfLabel}</button>`;
  return isIOS ? pdf + print : print + pdf;
}

// How to get a full-size print on this device: on iPhone and iPad one line about printing the PDF; in
// desktop Safari the explanation of its smaller prints, folded behind a question; nothing elsewhere.
export function printTipMarkup(): string {
  if (isIOS) return `<p class="hint print-tip ios-tip">${ICONS.download}<span>${esc(t('iosTip'))}</span></p>`;
  if (isSafari) return `<details class="safari-hint"><summary>${esc(t('safariSmall'))}</summary><p>${esc(t('safariHint'))}</p></details>`;
  return '';
}
