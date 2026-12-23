// The site version line of the page footer.
import { esc, find } from './dom.ts';
import { t } from './i18n.ts';

// Adds "Version <BCB_VERSION>" as the last line of the site footer, a link to the "Version & updates" box
// of the Settings page (#/settings/updates), its label translated with the other [data-i18n] texts. Adds
// nothing when the version or the footer is missing.
export function showVersion(): void {
  const version = window.BCB_VERSION;
  const footer = find(document, 'footer.site-footer', HTMLElement);
  if (!version || !footer) return;
  const line = document.createElement('p');
  line.className = 'site-version';
  line.innerHTML = `<a href="#/settings/updates"><span data-i18n="version">${esc(t('version'))}</span> ${esc(version)}</a>`;
  footer.append(line);
}
