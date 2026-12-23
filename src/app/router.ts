// ---------- routing ----------
// Shows the view of the location hash: #/, #/c/<topic>, #/p/<topic>/<slug>, #/b/<booklet>, #/booklets,
// #/print, #/photo, #/3d, #/3d/<model>, #/about, #/settings, #/settings/updates (the settings page with
// the keyboard focus, and so the view, on its "Version & updates" box).
import { renderAbout } from './about.ts';
import { renderBooklet } from './booklets.ts';
import { find } from './dom.ts';
import { renderPage } from './editor.ts';
import { galleryState, PAGE_SIZE, renderHome } from './gallery.ts';
import { t } from './i18n.ts';
import { renderPhoto } from './photo-page.ts';
import { renderPrintList } from './print-list-view.ts';
import { renderSettings } from './settings-page.ts';
import { closeThreeD, renderThreeD } from './three-d-page.ts';

let lastRoute = '';
export function route(): void {
  const hash = location.hash || '#/';
  const [, view, ...rest] = hash.slice(1).split('/');
  const sameGallery = lastRoute.startsWith('#/c/') || lastRoute === '#/' || lastRoute === '';
  if (!(sameGallery && (view === 'c' || !view))) galleryState.limit = PAGE_SIZE;
  const sameView = lastRoute === hash;
  lastRoute = hash;
  document.body.classList.toggle('editor-open', view === 'p' || (view === '3d' && Boolean(rest[0])));
  if (view !== 'p') document.title = `${t('brand')} - ${t('tagline')}`;
  if (view !== '3d') closeThreeD();
  if (view === 'p') renderPage(rest.join('/'));
  else if (view === '3d') renderThreeD(rest[0]);
  else if (view === 'c') renderHome(rest[0]);
  else if (view === 'b') renderBooklet(rest[0]);
  else if (view === 'print') renderPrintList();
  else if (view === 'photo') renderPhoto();
  else if (view === 'about') renderAbout();
  else if (view === 'settings') renderSettings();
  else renderHome(null);
  if (view === 'booklets') {
    document.getElementById('booklets')?.scrollIntoView({ block: 'start' });
    find(document, '[data-booklet-add]', HTMLElement)?.focus({ preventScroll: true });
  } else if (view === 'settings' && rest[0] === 'updates') {
    const heading = find(document, '#set-version', HTMLElement);
    heading?.closest('section')?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  } else if (!sameView) {
    window.scrollTo(0, 0);
  }
}
