// The offline copy of the hosted site: the service worker, its cache and the web app manifest.
import { toast, toastHidden } from './dom.ts';
import { t } from './i18n.ts';

const OFFLINE_CACHE_PREFIX = 'be-to-mau-';

/** The offline copy: opened from a file, not possible in this browser, not saved yet, or saved. */
export interface OfflineStatus {
  kind: 'file' | 'unsupported' | 'none' | 'on';
  files: number;
  bytes: number;
}

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

// The offline copy: { kind: 'file' | 'unsupported' | 'none' | 'on', files, bytes }; bytes is the
// browser's estimate for the whole site (0 when unknown).
export async function offlineStatus(): Promise<OfflineStatus> {
  if (!location.protocol.startsWith('http')) return { kind: 'file', files: 0, bytes: 0 };
  if (!('caches' in window) || !('serviceWorker' in navigator)) return { kind: 'unsupported', files: 0, bytes: 0 };
  let files = 0;
  for (const name of (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX))) {
    files += (await (await caches.open(name)).keys()).length;
  }
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  return { kind: files ? 'on' : 'none', files, bytes: estimate?.usage ?? 0 };
}

// Downloads every file of the offline copy again into the cache named by the current service worker
// (sw.js lists the cache name and the files), drops caches of other versions and makes sure the service
// worker is registered. Reports progress as (done, total); rejects when a file cannot be downloaded.
export async function refreshOffline(progress: (done: number, total: number) => void): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  if (registration) registration.update().catch(() => {});
  else navigator.serviceWorker.register('sw.js').catch(() => {});
  const script = await (await fetch('sw.js', { cache: 'reload' })).text();
  const cacheName = script.match(/const CACHE = '([^']+)'/)?.[1];
  const files: unknown = JSON.parse(script.match(/const FILES = (\[[\s\S]*?\]);/)?.[1] ?? 'null');
  if (!cacheName || !isStringArray(files)) throw new Error('offline file list not found');
  const cache = await caches.open(cacheName);
  let done = 0;
  for (let start = 0; start < files.length; start += 8) {
    await Promise.all(files.slice(start, start + 8).map(async file => {
      const response = await fetch(file, { cache: 'reload' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await cache.put(file, response);
      done += 1;
      progress(done, files.length);
    }));
  }
  const oldNames = (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX) && key !== cacheName);
  await Promise.all(oldNames.map(name => caches.delete(name)));
}

// Removes the offline copy: unregisters the service worker and deletes its caches.
export async function deleteOffline(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map(registration => registration.unregister()));
  const names = (await caches.keys()).filter(key => key.startsWith(OFFLINE_CACHE_PREFIX));
  await Promise.all(names.map(name => caches.delete(name)));
}

// Adds the web app manifest and registers the service worker, which only work over http(s); opened from
// disk the site is offline already. The first install says when the site works offline.
export function installOffline(): void {
  if (location.protocol.startsWith('http')) {
    const manifest = document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = 'manifest.webmanifest';
    document.head.appendChild(manifest);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const firstInstall = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(registration => {
      const worker = registration.installing;
      if (!worker || !firstInstall) return;
      // The news never hides another message (such as one offering to undo).
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated' && toastHidden()) toast(t('offlineReady'));
      });
    }).catch(() => { /* offline caching is optional */ });
  }
}
