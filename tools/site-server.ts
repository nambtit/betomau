// A static file server for the website folder that answers like GitHub Pages: "/" and folders serve their
// index.html, the query string is ignored, only files inside the folder are served, anything else missing
// answers 404.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** How a site server answers besides serving the files. */
interface SiteServerOptions {
  /** Bodies served instead of files, by site-relative path without a leading slash ("sw.js",
   * "assets/version.js"). The map is read on every request, so a change applies to the next request. */
  replacements?: ReadonlyMap<string, string>;
  /** Seconds sent as `Cache-Control: max-age` with every answer (GitHub Pages sends 600); no header when absent. */
  maxAge?: number;
}

/** A request listener for `http.createServer` that serves the files under the folder `root`. */
export function siteHandler(root: string, options: SiteServerOptions = {}): (request: IncomingMessage, response: ServerResponse) => Promise<void> {
  const cacheHeaders: Record<string, string> = options.maxAge === undefined ? {} : { 'Cache-Control': `max-age=${options.maxAge}` };
  return async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    let file = resolve(join(root, pathname));
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      const replacement = options.replacements?.get(file.slice(root.length + 1).split(sep).join('/'));
      const body = replacement ?? await readFile(file);
      response.writeHead(200, { 'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream', ...cacheHeaders });
      response.end(body);
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    }
  };
}
