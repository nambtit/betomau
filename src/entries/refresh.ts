// The ?refresh link (assets/refresh.js, a classic script that runs before every other script of the
// page). When the address has the "refresh" parameter it sets window.BCB_REFRESHING (the app then does not
// start), shows a short message once the page is parsed, resets the site (removes the offline copy and
// downloads the startup files again; saved data stays) and loads the same address without the parameter.
// Any other address: does nothing. Depends on no other script, so it works when the app script is broken.
import { resetSite } from '../app/site-reset.ts';

const params = new URLSearchParams(location.search);
if (params.has('refresh')) {
  window.BCB_REFRESHING = true;
  params.delete('refresh');
  const query = params.toString();
  const target = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
  const start = (): void => {
    let storedLang: string | null = null;
    try {
      storedLang = localStorage.getItem('bcb:lang');
    } catch { /* storage blocked: fall back to the browser language */ }
    const vietnamese = storedLang ? storedLang === '"vi"' : navigator.language.toLowerCase().startsWith('vi');
    const app = document.getElementById('app');
    if (app) app.textContent = vietnamese ? 'Đang làm mới trang web...' : 'Refreshing the site...';
    resetSite().finally(() => location.replace(target));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
