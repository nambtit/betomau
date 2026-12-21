// Kid mode: a full-screen view of one drawing for a child to color, with a grown-up check to leave.
import { bindPalette, colorAt, createPainter, createStepHistory, KID_PALETTE, activeColor, paletteMarkup, redoStep, setActiveColor, undoStep } from './coloring.ts';
import { esc, query, queryAll } from './dom.ts';
import { isRecord } from './guards.ts';
import { t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { speakName, speechSupported } from './speech.ts';
import { store } from './storage.ts';
import type { Page } from './types.ts';

const KID_HOLD_MS = 2000;

// Opens a full-screen view of just the drawing for a child to color with big controls; colors are the
// drawing's saved colors. A child cannot leave by accident: the exit control is small and sits in a top
// corner, a tap on it only says how to leave, and leaving takes a 2 second hold (or Escape, Enter or
// Space) followed by a grown-up check (tap the named number among three). The back gesture is swallowed
// while the view is open. Calls onClose after the view is removed.
export function openKidMode(page: Page, drawing: string, onClose: () => void): HTMLDivElement {
  if (!KID_PALETTE.includes(activeColor)) setActiveColor(KID_PALETTE[0] ?? activeColor);
  const showTip = store.get('kidTip', false) !== true;
  const overlay = document.createElement('div');
  overlay.className = 'kid-mode';
  overlay.tabIndex = -1;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('kidMode'));
  overlay.innerHTML = `
      <div class="kid-stage"><div class="kid-zoom"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-colorable="drawing">${drawing}</svg></div></div>
      <div class="kid-bar">
        <div class="kid-palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(KID_PALETTE)}</div>
        <div class="kid-actions">
          <button type="button" data-kid="undo" title="${esc(t('undo'))}" aria-label="${esc(t('undo'))}">${ICONS.undo}</button>
          <button type="button" data-kid="redo" title="${esc(t('redo'))}" aria-label="${esc(t('redo'))}">${ICONS.redo}</button>
          ${speechSupported ? `<button type="button" data-kid="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
        </div>
      </div>
      ${showTip ? `<div class="kid-tip"><p>${esc(t('kidTip'))}</p><button type="button" class="btn btn-ghost" data-kid="tip-ok">${esc(t('kidTipOk'))}</button></div>` : ''}
      <button type="button" class="kid-exit" aria-label="${esc(t('kidExit'))}" title="${esc(t('kidExit'))}">${ICONS.close}</button>
      <p class="kid-exit-hint" hidden>${esc(t('kidExit'))}</p>
      <div class="kid-gate" role="alertdialog" aria-modal="true" aria-labelledby="kid-gate-title" hidden></div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('kid-open');
  const pageParts = queryAll(document, 'body > header, body > main, body > footer', HTMLElement);
  pageParts.forEach(element => { element.inert = true; });
  overlay.requestFullscreen?.().catch(() => { /* full screen is optional */ });
  overlay.focus();

  const stage = query(overlay, '.kid-stage', HTMLElement);
  const zoomBox = query(overlay, '.kid-zoom', HTMLElement);
  const exit = query(overlay, '.kid-exit', HTMLElement);
  const hint = query(overlay, '.kid-exit-hint', HTMLElement);
  const gate = query(overlay, '.kid-gate', HTMLElement);
  const kidSteps = createStepHistory();
  const layout = (): void => {
    const padding = 24;
    const size = Math.max(100, Math.min(stage.clientWidth - padding, stage.clientHeight - padding));
    zoomBox.style.width = `${size}px`;
    zoomBox.style.height = `${size}px`;
  };
  const painter = createPainter(page, query(overlay, '.kid-zoom svg', SVGSVGElement), drawing);
  layout();
  window.addEventListener('resize', layout);

  // The back gesture or button first returns to this extra history entry; it is pushed again at once.
  window.history.pushState({ kidMode: true }, '');
  let hintTimer: number | undefined;
  const showHint = (): void => {
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hint.hidden = true; }, 3500);
  };
  const onPopState = (): void => {
    window.history.pushState({ kidMode: true }, '');
    showHint();
  };
  window.addEventListener('popstate', onPopState);

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    clearTimeout(hintTimer);
    window.removeEventListener('resize', layout);
    window.removeEventListener('popstate', onPopState);
    document.removeEventListener('keydown', onKey);
    const historyState: unknown = window.history.state;
    if (isRecord(historyState) && historyState.kidMode) window.history.back();
    const leftFullscreen = document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : Promise.resolve();
    overlay.remove();
    pageParts.forEach(element => { element.inert = false; });
    document.body.classList.remove('kid-open');
    // The page layout is final only once full screen has ended.
    leftFullscreen.then(() => requestAnimationFrame(onClose));
  };

  // The grown-up check: "tap the number n" with n and two other numbers from 1 to 9 in random order.
  // The right number closes kid mode; anything else returns to coloring.
  const closeGate = (): void => {
    gate.hidden = true;
    gate.innerHTML = '';
    overlay.focus();
  };
  const openGate = (): void => {
    cancelHold();
    hint.hidden = true;
    const numbers: number[] = [];
    while (numbers.length < 3) {
      const n = 1 + Math.floor(Math.random() * 9);
      if (!numbers.includes(n)) numbers.push(n);
    }
    const target = numbers[Math.floor(Math.random() * 3)] ?? 0;
    gate.innerHTML = `<div class="kid-gate-box">
          <p id="kid-gate-title">${esc(t('kidGate', { n: target }))}</p>
          <div class="kid-gate-numbers">${numbers.map(n => `<button type="button" data-gate="${n}">${n}</button>`).join('')}</div>
          <button type="button" class="btn btn-ghost" data-gate="cancel">${esc(t('kidGateCancel'))}</button>
        </div>`;
    gate.hidden = false;
    queryAll(gate, '[data-gate]', HTMLElement).forEach(button => button.addEventListener('click', () => {
      if (button.dataset.gate === String(target)) close();
      else closeGate();
    }));
    query(gate, '[data-gate]', HTMLElement).focus();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (gate.hidden) openGate();
    else closeGate();
  };
  document.addEventListener('keydown', onKey);

  overlay.addEventListener('contextmenu', event => event.preventDefault());
  stage.addEventListener('click', event => colorAt(event, painter, kidSteps));
  bindPalette(query(overlay, '.kid-palette', HTMLElement));
  const actions: Record<string, () => void> = {
    undo: () => undoStep(kidSteps),
    redo: () => redoStep(kidSteps),
    speak: () => speakName(page),
    'tip-ok': () => {
      store.set('kidTip', true);
      overlay.querySelector('.kid-tip')?.remove();
      overlay.focus();
    },
  };
  queryAll(overlay, '[data-kid]', HTMLElement).forEach(button => button.addEventListener('click', () => actions[button.dataset.kid ?? '']?.()));

  let holdTimer: number | undefined;
  const cancelHold = (): void => {
    clearTimeout(holdTimer);
    holdTimer = undefined;
    exit.classList.remove('holding');
  };
  exit.addEventListener('pointerdown', event => {
    event.preventDefault();
    exit.classList.add('holding');
    clearTimeout(holdTimer);
    holdTimer = setTimeout(openGate, KID_HOLD_MS);
  });
  // Letting go before the hold is complete explains how to leave instead.
  const release = (): void => {
    if (holdTimer === undefined) return;

    cancelHold();
    showHint();
  };
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => exit.addEventListener(type, release));
  exit.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    openGate();
  });
  return overlay;
}
