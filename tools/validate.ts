// Checks coloring-page SVGs against docs/drawing-guide.md.
// Usage: node tools/validate.ts [dir-or-svg...]   (defaults to pages/)
// Prints one line per problem and exits 1 when any file fails.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { join, basename, dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const inputs = process.argv.slice(2);

function collect(p: string): string[] {
  if (!statSync(p).isDirectory()) return p.endsWith('.svg') ? [p] : [];
  return readdirSync(p).sort().flatMap(f => collect(join(p, f)));
}

const files = (inputs.length ? inputs : [join(root, 'pages')]).flatMap(collect);
const allowedColors = new Set(['#fff', '#222', 'none']);
const forbiddenTags = ['text', 'image', 'script', 'style', 'foreignObject', 'filter', 'linearGradient',
  'radialGradient', 'mask', 'clipPath', 'use'];

let failures = 0;
/** First file seen per slug. */
const slugs = new Map<string, string>();

for (const file of files) {
  const problems: string[] = [];
  const text = readFileSync(file, 'utf8');
  const open = text.match(/^\s*<svg\b[^>]*>/);
  if (!open) problems.push('file must start with the <svg> root element');
  const rootTag = open ? open[0] : '';
  if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(rootTag)) problems.push('missing xmlns');
  if (!/viewBox="0 0 800 800"/.test(rootTag)) problems.push('viewBox must be "0 0 800 800"');
  if (/\s(width|height)=/.test(rootTag)) problems.push('root must not set width/height');
  if (!/data-en="[^"]+"/.test(rootTag)) problems.push('missing data-en');
  if (!/data-vi="[^"]+"/.test(rootTag)) problems.push('missing data-vi');
  if (!/data-level="[123]"/.test(rootTag)) problems.push('data-level must be 1, 2 or 3');
  if (/transform=/.test(rootTag)) problems.push('no transform on root');
  for (const tag of forbiddenTags) {
    if (new RegExp(`<${tag}\\b`).test(text)) problems.push(`forbidden element <${tag}>`);
  }
  if (/href=/.test(text)) problems.push('no href / external references');
  // Tracing guide lines (elements with data-guide) may be light grey and thin; they are checked here and then
  // left out of the ink color and line weight checks below.
  const guides = [...text.matchAll(/<(path|line)\b[^>]*\bdata-guide="[^"]*"[^>]*\/>/g)].map(m => m[0]);
  for (const guide of guides) {
    if (!/\bfill="none"/.test(guide) || !/\bstroke="#bbb"/.test(guide)) problems.push('a data-guide line must have fill="none" stroke="#bbb"');
    const width = Number(guide.match(/stroke-width="([\d.]+)"/)?.[1] ?? 0);
    if (width < 3 || width > 6) problems.push(`a data-guide line has stroke-width ${width}, use 3 to 6`);
  }
  const ink = guides.reduce((rest, guide) => rest.replace(guide, ''), text);
  for (const [, paint, color = ''] of ink.matchAll(/(?<![\w-])(fill|stroke)="([^"]+)"/g)) {
    if (!allowedColors.has(color)) problems.push(`color ${paint}="${color}" not allowed`);
  }
  for (const m of ink.matchAll(/stroke-width="([\d.]+)"/g)) {
    if (Number(m[1]) < 7 && Number(m[1]) !== 0) problems.push(`stroke-width ${m[1]} is thinner than 7`);
  }
  if (!/fill="#fff"/.test(text)) problems.push('no colorable (#fff) region');
  if (/\bdata-fill=/.test(text)) problems.push('data-fill is not supported: every enclosed area fills on its own');
  if (text.length > 30000) problems.push(`file is ${text.length} bytes, keep under 30000`);
  try {
    execFileSync('xmllint', ['--noout', file], { stdio: 'pipe' });
  } catch (e) {
    const stderr = e instanceof Error && 'stderr' in e ? e.stderr : undefined;
    problems.push(`invalid XML: ${String(stderr).trim().split('\n')[0]}`);
  }
  const slug = basename(file, '.svg');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) problems.push('slug must be lowercase kebab-case');
  if (slugs.has(slug)) problems.push(`duplicate slug, also ${slugs.get(slug)}`);
  slugs.set(slug, file);

  if (problems.length) {
    failures++;
    for (const p of new Set(problems)) console.log(`${file}: ${p}`);
  }
}

console.log(`${files.length} file(s) checked, ${failures} with problems`);
process.exit(failures ? 1 : 0);
