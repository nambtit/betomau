// Site updates: the version the page runs, the version on the server, update checks of the service worker
// and the notice that offers to reload once a newer version is ready.
import { esc, findById } from './dom.ts';
import { t } from './i18n.ts';
import { refetchStartupFiles } from './site-reset.ts';

const VERSION_URL = 'assets/version.js';
// Shortest time between two automatic update checks.
const CHECK_INTERVAL_MS = 10 * 60 * 1000;

/** The version a version.js script sets (yyyymmddHHMM), or null when it sets none. */
const versionIn = (script: string): string | null => script.match(/BCB_VERSION = '(\d{12})'/)?.[1] ?? null;

/** The version of the code on this page (assets/version.js as loaded with it); '' when unknown. */
export const runningVersion = (): string => window.BCB_VERSION ?? '';

/** True when the site is served over http(s); opened from a file there is no server to update from. */
export const isHosted = (): boolean => location.protocol.startsWith('http');

/** Versions are 12-digit times, so text order is time order; an unknown running version is older than any. */
const isNewer = (candidate: string, current: string): boolean => candidate > current;

/** The running version, the version on the server, and whether the server's is newer. */
interface UpdateCheck {
  running: string;
  server: string;
  newer: boolean;
}

// Reads assets/version.js from the server with cache mode 'no-store', which skips the service worker's
// copy and the browser's HTTP cache. Rejects when offline or when the file sets no version.
async function serverVersion(): Promise<string> {
  const response = await fetch(VERSION_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const version = versionIn(await response.text());
  if (!version) throw new Error('no version in version.js');
  return version;
}

// Asks the browser to look for a new service worker now; resolves false when the site has no worker.
// Errors (offline, server down) count as "looked".
async function updateWorker(): Promise<boolean> {
  const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
  if (!registration) return false;
  await registration.update().catch(() => {});
  return true;
}

/** Compares the running version with the server's. When the server's is newer, the service worker
 * downloads it (the notice appears once it has taken over); the notice appears at once when there is no
 * service worker or the one in control already serves that version. Rejects when the server cannot be
 * reached. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  const running = runningVersion();
  const server = await serverVersion();
  const newer = isNewer(server, running);
  if (newer && (!(await updateWorker()) || !isNewer(server, (await controllerVersion()) ?? ''))) showUpdateNotice(server);
  return { running, server, newer };
}

// Shows the update notice (the page's #update-notice status region): "a new version is ready" with the
// version when known, a Reload button and a Later button that hides it. While kid mode is open it waits until kid mode has closed, so a child
// cannot reload by accident (the style sheet also hides a notice while kid mode is open). Showing it again
// replaces the version in the shown notice.
function showUpdateNotice(version: string | null): void {
  if (document.body.classList.contains('kid-open')) {
    const observer = new MutationObserver(() => {
      if (document.body.classList.contains('kid-open')) return;
      observer.disconnect();
      showUpdateNotice(version);
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return;
  }
  const noticeElement = findById('update-notice', HTMLElement);
  if (!noticeElement) return;
  noticeElement.innerHTML = `<p><span data-i18n="updateReady">${esc(t('updateReady'))}</span>${version ? `<span class="update-version">: ${esc(version)}</span>` : ''}</p>
    <div class="update-actions">
      <button type="button" class="btn btn-small" data-update="reload" data-i18n="reload">${esc(t('reload'))}</button>
      <button type="button" class="btn btn-ghost btn-small" data-update="later" data-i18n="later">${esc(t('later'))}</button>
    </div>`;
  noticeElement.hidden = false;
  noticeElement.querySelector('[data-update="reload"]')?.addEventListener('click', async () => {
    // Without a service worker the files come from the server, possibly through an outdated HTTP cache.
    if (!navigator.serviceWorker?.controller) await refetchStartupFiles();
    location.reload();
  });
  noticeElement.querySelector('[data-update="later"]')?.addEventListener('click', () => {
    noticeElement.hidden = true;
    noticeElement.textContent = '';
  });
}

// The version the service worker that controls the page serves, so the version a reload shows; null when
// it cannot be read. The worker answers from its own cache, once it has finished activating.
async function controllerVersion(): Promise<string | null> {
  try {
    const response = await fetch(VERSION_URL);
    return response.ok ? versionIn(await response.text()) : null;
  } catch {
    return null;
  }
}

/** Watches for new versions of the site: looks for a new service worker now and whenever the page
 * becomes visible again (at most every 10 minutes, and only online), and shows the update notice when a
 * new service worker takes control of a page that a previous one controlled (never on the first install,
 * when the page already runs the newest files). Does nothing without service worker support. */
export function watchForUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  let controlled = Boolean(navigator.serviceWorker.controller);
  let lastCheck = 0;
  const check = (): void => {
    if (!navigator.onLine || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
    lastCheck = Date.now();
    updateWorker().catch(() => {});
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    controllerVersion().then(version => {
      if (version === null || isNewer(version, runningVersion())) showUpdateNotice(version);
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  navigator.serviceWorker.ready.then(check).catch(() => {});
}
