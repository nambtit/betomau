// Serves the website folder (the repository root) over HTTP, like GitHub Pages does.
// Usage: node tools/serve.ts [port]   (default 4173). Only files inside the root are served; "/" serves
// index.html; anything else missing answers 404.
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteHandler } from './site-server.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? 4173);

createServer(siteHandler(root)).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}/`));
