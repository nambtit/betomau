// Renders SVG coloring pages into PNG contact sheets for visual review.
// Usage: node tools/sheet.ts <dir-or-svg...> <out-prefix> [--per=12] [--cols=4] [--size=360]
// Writes <out-prefix>-1.png, <out-prefix>-2.png, ... and prints their paths. Needs rsvg-convert.
import { readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opts = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const positional = args.filter(a => !a.startsWith('--'));
const outPrefix = positional.pop();
const per = Number(opts.per ?? 12);
const cols = Number(opts.cols ?? 4);
const size = Number(opts.size ?? 360);

if (!outPrefix || positional.length === 0) {
  console.error('usage: node tools/sheet.ts <dir-or-svg...> <out-prefix> [--per=12] [--cols=4] [--size=360]');
  process.exit(1);
}

const files = positional.flatMap(p =>
  statSync(p).isDirectory()
    ? readdirSync(p).filter(f => f.endsWith('.svg')).sort().map(f => join(p, f))
    : [p]);

const labelHeight = 34;
const pad = 12;

function inner(svgText: string): { viewBox: string; body: string } {
  const open = svgText.match(/<svg\b[^>]*>/);
  if (!open || open.index === undefined) throw new Error('no <svg> root');
  const viewBox = open[0].match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 800 800';
  const body = svgText.slice(open.index + open[0].length, svgText.lastIndexOf('</svg>'));
  return { viewBox, body };
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const outputs: string[] = [];
for (let start = 0; start < files.length; start += per) {
  const batch = files.slice(start, start + per);
  const rows = Math.ceil(batch.length / cols);
  const cellW = size + pad * 2;
  const cellH = size + labelHeight + pad * 2;
  const parts = batch.map((file, i) => {
    const x = (i % cols) * cellW;
    const y = Math.floor(i / cols) * cellH;
    let content: string;
    try {
      const { viewBox, body } = inner(readFileSync(file, 'utf8'));
      content = `<svg x="${x + pad}" y="${y + pad}" width="${size}" height="${size}" viewBox="${viewBox}">${body}</svg>`;
    } catch (e) {
      content = `<text x="${x + pad}" y="${y + 60}" font-size="20" fill="red">ERROR ${escape(e instanceof Error ? e.message : String(e))}</text>`;
    }
    return `<rect x="${x + pad}" y="${y + pad}" width="${size}" height="${size}" fill="#fff" stroke="#ccc" stroke-width="1"/>`
      + content
      + `<text x="${x + cellW / 2}" y="${y + pad + size + 26}" font-family="Helvetica" font-size="18" text-anchor="middle" fill="#333">${escape(basename(file, '.svg'))}</text>`;
  });
  const width = cols * cellW;
  const height = rows * cellH;
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#eee"/>${parts.join('')}</svg>`;
  const n = start / per + 1;
  const svgPath = `${outPrefix}-${n}.svg`;
  const pngPath = `${outPrefix}-${n}.png`;
  writeFileSync(svgPath, sheet);
  execFileSync('rsvg-convert', ['-o', pngPath, svgPath]);
  outputs.push(pngPath);
}
console.log(outputs.join('\n'));
