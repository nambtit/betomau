// Kid mode: a full-screen view for a child to color (a drawing, or a 3D model), with a grown-up check to
// leave.
import { bindPalette, colorAt, createPainter, createStepHistory, KID_PALETTE, activeColor, paletteMarkup, redoStep, setActiveColor, undoStep } from './coloring.ts';
import { esc, query, queryAll } from './dom.ts';
import { isRecord } from './guards.ts';
import { t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { speakName, speechSupported } from './speech.ts';
import { store } from './storage.ts';
import type { Page } from './types.ts';

const KID_HOLD_MS = 2000;
/** The largest zoom of a drawing in kid mode, as a multiple of the size that fits the screen. */
const KID_ZOOM_MAX = 3;
/** How much one press of a zoom button zooms a drawing in kid mode. */
const KID_ZOOM_STEP = 1.25;

/** A round button of the kid bar after undo, redo and speak. */
interface KidTool {
  /** The button's data-kid-tool value. */
  name: string;
  /** The icon markup. */
  icon: string;
  /** The button's accessible name and tooltip. */
  label: string;
  run(): void;
}

/** What a kid-mode view shows and does besides the shared shell. */
interface KidShellOptions {
  /** The element shown in the middle, sized to the largest square that fits above the palette. */
  content: HTMLElement;
  undo(): void;
  redo(): void;
  /** Says the picture name; null leaves out the speak button. */
  speak: (() => void) | null;
  /** More buttons after undo, redo and speak, in their order. */
  tools: KidTool[];
  /** Called once leaving is decided, while the view is still in the page. */
  onLeave(): void;
  /** Called after the view is removed and full screen has ended. */
  onClosed(): void;
}

// Opens a full-screen kid view around `options.content` with the kid palette (active color set to one of
// it), undo, redo and speak buttons and the extra tool buttons, all in the bar under the content. A child cannot leave by accident: the exit control is small and sits
// in a top corner, a tap on it only says how to leave, and leaving takes a 2 second hold (or Escape,
// Enter or Space) followed by a grown-up check (tap the named number among three). The back gesture is
// swallowed while the view is open. Returns the overlay.
export function openKidShell(options: KidShellOptions): HTMLDivElement {
  if (!KID_PALETTE.includes(activeColor)) setActiveColor(KID_PALETTE[0] ?? activeColor);
  const showTip = store.get('kidTip', false) !== true;
  const overlay = document.createElement('div');
  overlay.className = 'kid-mode';
  overlay.tabIndex = -1;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('kidMode'));
  overlay.innerHTML = `
      <div class="kid-stage"></div>
      <div class="kid-bar">
        <div class="kid-palette" role="group" aria-label="${esc(t('colorOnScreen'))}">${paletteMarkup(KID_PALETTE)}</div>
        <div class="kid-actions">
          <button type="button" data-kid="undo" title="${esc(t('undo'))}" aria-label="${esc(t('undo'))}">${ICONS.undo}</button>
          <button type="button" data-kid="redo" title="${esc(t('redo'))}" aria-label="${esc(t('redo'))}">${ICONS.redo}</button>
          ${options.speak ? `<button type="button" data-kid="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
          ${options.tools.length ? `<div class="kid-tools">${options.tools.map(tool => `<button type="button" data-kid-tool="${esc(tool.name)}" title="${esc(tool.label)}" aria-label="${esc(tool.label)}">${tool.icon}</button>`).join('')}</div>` : ''}
        </div>
      </div>
      ${showTip ? `<div class="kid-tip"><p>${esc(t('kidTip'))}</p><button type="button" class="btn btn-ghost" data-kid="tip-ok">${esc(t('kidTipOk'))}</button></div>` : ''}
      <button type="button" class="kid-exit" aria-label="${esc(t('kidExit'))}" title="${esc(t('kidExit'))}">${ICONS.close}</button>
      <p class="kid-exit-hint" hidden>${esc(t('kidExit'))}</p>
      <div class="kid-gate" role="alertdialog" aria-modal="true" aria-labelledby="kid-gate-title" hidden></div>`;
  const stage = query(overlay, '.kid-stage', HTMLElement);
  stage.append(options.content);
  document.body.appendChild(overlay);
  document.body.classList.add('kid-open');
  const pageParts = queryAll(document, 'body > header, body > main, body > footer', HTMLElement);
  pageParts.forEach(element => { element.inert = true; });
  overlay.requestFullscreen?.().catch(() => { /* full screen is optional */ });
  overlay.focus();

  const exit = query(overlay, '.kid-exit', HTMLElement);
  const hint = query(overlay, '.kid-exit-hint', HTMLElement);
  const gate = query(overlay, '.kid-gate', HTMLElement);
  const layout = (): void => {
    const padding = 24;
    const size = Math.max(100, Math.min(stage.clientWidth - padding, stage.clientHeight - padding));
    options.content.style.width = `${size}px`;
    options.content.style.height = `${size}px`;
  };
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
    options.onLeave();
    overlay.remove();
    pageParts.forEach(element => { element.inert = false; });
    document.body.classList.remove('kid-open');
    // The page layout is final only once full screen has ended.
    leftFullscreen.then(() => requestAnimationFrame(() => options.onClosed()));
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
  bindPalette(query(overlay, '.kid-palette', HTMLElement));
  const actions: Record<string, () => void> = {
    undo: options.undo,
    redo: options.redo,
    speak: () => options.speak?.(),
    'tip-ok': () => {
      store.set('kidTip', true);
      overlay.querySelector('.kid-tip')?.remove();
      overlay.focus();
    },
  };
  queryAll(overlay, '[data-kid]', HTMLElement).forEach(button => button.addEventListener('click', () => actions[button.dataset.kid ?? '']?.()));
  queryAll(overlay, '[data-kid-tool]', HTMLElement).forEach(button => button.addEventListener('click', () => options.tools.find(tool => tool.name === button.dataset.kidTool)?.run()));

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

// Opens kid mode on one drawing: just the drawing, full screen, colored with its saved colors and its own
// undo steps, with zoom out and zoom in buttons. Zooming scales the drawing inside its square frame (from
// the size that fits, 1, up to KID_ZOOM_MAX), which then scrolls, and keeps the middle of the visible
// part in the middle. Calls onClose after the view is removed.
export function openKidMode(page: Page, drawing: string, onClose: () => void): HTMLDivElement {
  const kidSteps = createStepHistory();
  const zoomBox = document.createElement('div');
  zoomBox.className = 'kid-zoom';
  zoomBox.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-colorable="drawing">${drawing}</svg>`;
  let zoom = 1;
  const zoomBy = (factor: number): void => {
    const middleX = (zoomBox.scrollLeft + zoomBox.clientWidth / 2) / zoomBox.scrollWidth;
    const middleY = (zoomBox.scrollTop + zoomBox.clientHeight / 2) / zoomBox.scrollHeight;
    zoom = Math.min(KID_ZOOM_MAX, Math.max(1, zoom * factor));
    zoomBox.style.setProperty('--kid-zoom', String(zoom));
    zoomBox.scrollLeft = middleX * zoomBox.scrollWidth - zoomBox.clientWidth / 2;
    zoomBox.scrollTop = middleY * zoomBox.scrollHeight - zoomBox.clientHeight / 2;
  };
  const overlay = openKidShell({
    content: zoomBox,
    undo: () => undoStep(kidSteps),
    redo: () => redoStep(kidSteps),
    speak: speechSupported ? () => speakName(page) : null,
    tools: [
      { name: 'out', icon: ICONS.zoomOut, label: t('zoomOut'), run: () => zoomBy(1 / KID_ZOOM_STEP) },
      { name: 'in', icon: ICONS.zoomIn, label: t('zoomIn'), run: () => zoomBy(KID_ZOOM_STEP) },
    ],
    onLeave: () => {},
    onClosed: onClose,
  });
  const painter = createPainter(page, query(zoomBox, 'svg', SVGSVGElement), drawing);
  query(overlay, '.kid-stage', HTMLElement).addEventListener('click', event => colorAt(event, painter, kidSteps));
  return overlay;
}
