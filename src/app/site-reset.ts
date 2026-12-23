// Resetting the hosted site in this browser: removing its offline copy (the service worker and the
// be-to-mau-* caches) and downloading the files the page starts with again, past the browser's HTTP
// cache. Saved data (localStorage, sessionStorage) and caches with other names are never touched.
// No DOM access at import, so it can be loaded before the document is parsed.

/** Name prefix of the service worker's caches; the full name ends with a hash of the site's files. */
export const OFFLINE_CACHE_PREFIX = 'be-to-mau-';

/** Unregisters every service worker of the site and deletes the be-to-mau-* caches. Does nothing where the
 * browser has no service workers or caches (such as a page opened from a file). */
export async function removeOfflineCopy(): Promise<void> {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map(registration => registration.unregister()));
  }
  if ('caches' in window) {
    const names = (await caches.keys()).filter(name => name.startsWith(OFFLINE_CACHE_PREFIX));
    await Promise.all(names.map(name => caches.delete(name)));
  }
}

/** Downloads the page itself (without query and hash) and every script and style sheet it links again
 * with cache mode 'reload', which also replaces the browser's HTTP cache entries, so the next load gets
 * the files on the server even when the server allowed caching them. Resolves when all requests have
 * ended, also when some failed; does nothing unless the page is served over http(s). Call it once the
 * document has been parsed, so every script tag is there. */
export async function refetchStartupFiles(): Promise<void> {
  if (!location.protocol.startsWith('http')) return;
  const urls = new Set([`${location.origin}${location.pathname}`]);
  document.querySelectorAll('script[src]').forEach(script => { if (script instanceof HTMLScriptElement) urls.add(script.src); });
  document.querySelectorAll('link[rel~="stylesheet"][href]').forEach(link => { if (link instanceof HTMLLinkElement) urls.add(link.href); });
  await Promise.all([...urls].map(url => fetch(url, { cache: 'reload' }).catch(() => null)));
}

/** Removes the offline copy, then downloads the startup files again; never rejects. The caller reloads
 * the page afterwards. */
export async function resetSite(): Promise<void> {
  await removeOfflineCopy().catch(() => {});
  await refetchStartupFiles();
}
