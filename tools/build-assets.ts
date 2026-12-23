// Compiles the TypeScript sources in src/ into the classic scripts the site loads from assets/ (one
// self-contained IIFE per entry, no modules, so the site also works opened from disk). Output is
// deterministic, so a rebuild of unchanged sources changes nothing, and unminified for readable diffs,
// except the 3D script: it bundles three.js (from tools/node_modules), which minifies from 1.4 MB to
// 0.6 MB (250 KB to 160 KB gzipped); its license comments are kept at the end of the file.
// Entries whose source does not exist yet are skipped. Usage: node tools/build-assets.ts
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ENTRIES: Array<[source: string, output: string, minify: boolean]> = [
  ['src/entries/refresh.ts', 'assets/refresh.js', false],
  ['src/entries/app.ts', 'assets/app.js', false],
  ['src/entries/regions.ts', 'assets/regions.js', false],
  ['src/entries/pdf-vector.ts', 'assets/pdf-vector.js', false],
  ['src/entries/stroke-font.ts', 'assets/stroke-font.js', false],
  ['src/entries/photo.ts', 'assets/photo.js', false],
  ['src/entries/three-d.ts', 'assets/three-d.js', true],
];

const built: string[] = [];
for (const [source, output, minify] of ENTRIES) {
  if (!existsSync(join(root, source))) continue;
  await build({
    absWorkingDir: root,
    entryPoints: [join(root, source)],
    outfile: join(root, output),
    bundle: true,
    format: 'iife',
    target: 'es2020',
    charset: 'utf8',
    minify,
    legalComments: minify ? 'eof' : 'none',
    nodePaths: [join(root, 'tools/node_modules')],
    logLevel: 'warning',
    banner: { js: `// Generated from ${source} by tools/build-assets.ts. Edit the source, not this file.` },
  });
  built.push(output);
}
console.log(`build-assets: ${built.length ? built.join(', ') : 'nothing to build'}`);
