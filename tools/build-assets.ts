// Compiles the TypeScript sources in src/ into the classic scripts the site loads from assets/ (one
// self-contained IIFE per entry, no modules, so the site also works opened from disk). Output is
// unminified for readable diffs and deterministic, so a rebuild of unchanged sources changes nothing.
// Entries whose source does not exist yet are skipped. Usage: node tools/build-assets.ts
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ENTRIES: Array<[source: string, output: string]> = [
  ['src/entries/app.ts', 'assets/app.js'],
  ['src/entries/regions.ts', 'assets/regions.js'],
  ['src/entries/pdf-vector.ts', 'assets/pdf-vector.js'],
  ['src/entries/stroke-font.ts', 'assets/stroke-font.js'],
  ['src/entries/photo.ts', 'assets/photo.js'],
];

const built: string[] = [];
for (const [source, output] of ENTRIES) {
  if (!existsSync(join(root, source))) continue;
  await build({
    absWorkingDir: root,
    entryPoints: [join(root, source)],
    outfile: join(root, output),
    bundle: true,
    format: 'iife',
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'warning',
    banner: { js: `// Generated from ${source} by tools/build-assets.ts. Edit the source, not this file.` },
  });
  built.push(output);
}
console.log(`build-assets: ${built.length ? built.join(', ') : 'nothing to build'}`);
