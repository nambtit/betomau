// ----- 3D coloring -----
// The 3D gallery (#/3d) and the 3D editor (#/3d/<model>): a model on a stage that turns with a finger,
// colored part by part with the site's palette, undo and redo, kid mode, and a printable line drawing of
// the current view. The 3D script (assets/three-d.js, with three.js) loads only when an editor opens.
import type { PartInfo, Shading, Stage } from '../three-d/api.ts';
import { type ModelEntry, modelEntries, modelEntryById, modelThumbUrl } from '../three-d/catalog.ts';
import { bindPalette, colorName, createStepHistory, ERASER, activeColor, PALETTE, paletteMarkup, recordStep, redoStep, undoStep } from './coloring.ts';
import { announce, app, byId, download, esc, loadScript, query, queryAll, toast } from './dom.ts';
import { bindPanelTabs, colorToolsMarkup, fitEditorToScreen, formatLinksMarkup, panelMarkup, placeEditorParts, sheetOptionsMarkup, storedPanelTab } from './editor-panel.ts';
import { readFills3d, writeFills3d } from './fills-3d.ts';
import { loadLettering } from './fonts.ts';
import { lang, type StringKey, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { openKidShell } from './kid-mode.ts';
import { go } from './nav.ts';
import { bindOptions, switchMarkup } from './options.ts';
import { printSheets, svgToPng } from './printing.ts';
import { resetSettings, saveSettings } from './settings.ts';
import { buildSheet } from './sheet.ts';
import { speakName, speechSupported } from './speech.ts';
import type { Page, PartColors } from './types.ts';

/** Pixels per side of the line drawing put on a printed sheet. */
const SHEET_DRAWING_SIZE = 2048;
/** Pixels per side of a saved colored picture. */
const COLORED_SIZE = 2048;

// The turn and zoom buttons of the stage, in their order on screen, as [name, icon, label]; the name is
// the button's data-turn value in the editor and its data-kid-tool value in kid mode.
const STAGE_TOOLS: Array<[string, string, StringKey]> = [['left', ICONS.rotateLeft, 'rotateLeft'], ['right', ICONS.rotateRight, 'rotateRight'], ['out', ICONS.zoomOut, 'zoomOut'], ['in', ICONS.zoomIn, 'zoomIn']];

// The stage of the open editor, and the shading and idle turn chosen during this visit.
let openStage: Stage | null = null;
let shading: Shading = 'cel';
let autoTurn = true;

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A 3D model as a page of the topic "3d", so sheets, picture names and read aloud work as for drawings. */
const modelPage = (modelEntry: ModelEntry): Page => ({ c: '3d', s: modelEntry.id, vi: modelEntry.vi, en: modelEntry.en, l: 3 });

const modelName = (modelEntry: ModelEntry): string => (lang === 'vi' ? modelEntry.vi : modelEntry.en);
const otherModelName = (modelEntry: ModelEntry): string => (lang === 'vi' ? modelEntry.en : modelEntry.vi);
const partName = (partInfo: PartInfo): string => (lang === 'vi' ? partInfo.vi : partInfo.en);

/** Stops the open 3D editor's stage, if any, and removes its test hook. */
export function closeThreeD(): void {
  openStage?.dispose();
  openStage = null;
  delete window.BCB_3D_TEST;
}

/** Shows the 3D gallery (no id) or the editor of model `id`; an unknown id goes to the gallery. */
export function renderThreeD(id: string | undefined): void {
  closeThreeD();
  if (!id) {
    renderGallery();
    return;
  }
  const modelEntry = modelEntryById(id);
  if (modelEntry) renderEditor(modelEntry);
  else go('#/3d');
}

function renderGallery(): void {
  document.title = `${t('threeD')} - ${t('brand')}`;
  app.innerHTML = `
      <div class="section-head"><h2>${esc(t('threeD'))}</h2><a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a></div>
      <p class="hint three-d-intro">${esc(t('threeDIntro'))}</p>
      <div class="model-cards">${modelEntries.map(modelEntry => `<a class="model-card" href="#/3d/${esc(modelEntry.id)}" data-model="${esc(modelEntry.id)}">
          <img src="${esc(modelThumbUrl(modelEntry.id))}" alt="" width="360" height="360" loading="lazy" decoding="async">
          <strong>${esc(modelName(modelEntry))}</strong><small>${esc(otherModelName(modelEntry))}</small>
        </a>`).join('')}</div>`;
}

// The box of the non-white pixels of a square canvas in 800 x 800 drawing units, [x, y, width, height];
// the whole canvas when it is blank.
function inkBox(canvas: HTMLCanvasElement): [number, number, number, number] {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  if (!context || !width || !height) return [0, 0, 800, 800];
  const { data } = context.getImageData(0, 0, width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if ((data[i] ?? 255) < 245 || (data[i + 1] ?? 255) < 245 || (data[i + 2] ?? 255) < 245) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return [0, 0, 800, 800];
  const units = (pixels: number): number => Math.round((pixels * 8000) / width) / 10;
  return [units(minX), units(minY), units(maxX - minX + 1), units(maxY - minY + 1)];
}

// A canvas as a PNG file.
const canvasToPng = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'));

async function renderEditor(modelEntry: ModelEntry): Promise<void> {
  const id = modelEntry.id;
  const hash = `#/3d/${id}`;
  const page = modelPage(modelEntry);
  const index = modelEntries.indexOf(modelEntry);
  const prev = modelEntries[(index - 1 + modelEntries.length) % modelEntries.length] ?? modelEntry;
  const next = modelEntries[(index + 1) % modelEntries.length] ?? modelEntry;
  document.title = `${modelName(modelEntry)} - ${t('threeD')} - ${t('brand')}`;
  app.innerHTML = `
      <div class="editor-head">
        <a class="btn btn-ghost back" href="#/3d">${ICONS.left}${esc(t('threeD'))}</a>
        <h1>${esc(modelName(modelEntry))}<small>${esc(otherModelName(modelEntry))} - ${esc(t('modelOf', { i: index + 1, n: modelEntries.length }))}</small></h1>
        ${speechSupported ? `<button type="button" class="btn btn-ghost" data-action="speak" title="${esc(t('speak'))}" aria-label="${esc(t('speak'))}">${ICONS.speaker}</button>` : ''}
        <a class="btn btn-ghost" href="#/3d/${esc(prev.id)}" title="${esc(t('prevModel'))}" aria-label="${esc(t('prevModel'))}">${ICONS.left}</a>
        <a class="btn btn-ghost" href="#/3d/${esc(next.id)}" title="${esc(t('nextModel'))}" aria-label="${esc(t('nextModel'))}">${ICONS.right}</a>
      </div>
      <div class="editor three-d-editor">
        <div class="stage-col">
          <div class="stage-space">
            <div class="stage-home">
              <div class="stage3d" id="stage3d">
                <canvas id="view3d" tabindex="0" role="img" aria-label="${esc(t('threeDView'))}"></canvas>
                <p class="stage-message" id="stage-message">${esc(t('loading'))}</p>
              </div>
              <div class="stage-tools">
                ${STAGE_TOOLS.map(([name, icon, label]) => `<button type="button" data-turn="${name}" title="${esc(t(label))}" aria-label="${esc(t(label))}">${icon}</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="quick-name box" id="quick-name"></div>
        </div>
        ${panelMarkup({
          actionBar: `<button type="button" class="btn btn-big" data-action="print">${ICONS.print}${esc(t('print3d'))}</button>`,
          print: formatLinksMarkup(`<button type="button" class="btn btn-link" data-action="png">${ICONS.download}${esc(t('savePage3d'))}</button>
                <button type="button" class="btn btn-link" data-action="colored">${ICONS.image}${esc(t('saveColored3d'))}</button>`),
          color: `${colorToolsMarkup(t('threeDHint'))}
              <div class="opt view-options">
                ${switchMarkup('data-view-option="shading"', t('shading'), shading === 'cel')}
                ${switchMarkup(`data-view-option="auto-turn"${reducedMotion() ? ' disabled' : ''}`, t('autoTurn'), autoTurn && !reducedMotion())}
              </div>
              <details class="part-list"><summary>${esc(t('partList'))}</summary><div class="part-buttons" id="part-buttons"></div></details>`,
          custom: sheetOptionsMarkup(page),
        })}
      </div>`;

  const stageElement = byId('stage3d', HTMLElement);
  const canvas = byId('view3d', HTMLCanvasElement);
  const messageElement = byId('stage-message', HTMLElement);
  const controls = queryAll(app, '.three-d-editor button, .three-d-editor input', HTMLElement);
  const setControlsEnabled = (on: boolean): void => controls.forEach(control => {
    if (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) control.disabled = !on || (control.dataset.viewOption === 'auto-turn' && reducedMotion());
  });
  setControlsEnabled(false);
  placeEditorParts();
  fitEditorToScreen();
  // The color tab opens unless another tab was open in a 3D editor during this visit; a fill selects it.
  const selectTab = bindPanelTabs(app, 'panelTab3d', () => {});
  selectTab(storedPanelTab('panelTab3d') ?? 'color');
  bindOptions(query(app, '.three-d-editor', HTMLElement), () => {});
  app.querySelector('[data-action="speak"]')?.addEventListener('click', () => speakName(page));

  try {
    await loadScript('assets/three-d.js');
  } catch {
    if (location.hash !== hash) return;
    messageElement.innerHTML = `<span role="alert">${esc(t('loadError'))}</span> <button type="button" class="btn" data-action="retry">${esc(t('retry'))}</button>`;
    query(messageElement, '[data-action="retry"]', HTMLElement).addEventListener('click', () => renderEditor(modelEntry));
    return;
  }
  if (location.hash !== hash || !canvas.isConnected) return;

  let partInfos: PartInfo[] = [];
  let partColors: PartColors = {};
  const stepHistory = createStepHistory();

  const library = window.BCB_3D;
  let stage: Stage;
  try {
    if (!library) throw new Error('three-d.js is not loaded');
    stage = library.createStage(canvas, { onTap: key => { if (key) fillPart(key); } });
  } catch {
    messageElement.innerHTML = `<span role="alert">${esc(t('webglError'))}</span>`;
    return;
  }
  openStage = stage;
  messageElement.hidden = true;
  setControlsEnabled(true);

  // Shows `next` on the model and saves it; `animateKey` blends that part to its new color.
  const applyColors = (nextColors: PartColors, animateKey: string | null): void => {
    for (const partInfo of partInfos) stage.setColor(partInfo.key, nextColors[partInfo.key] ?? partInfo.base, partInfo.key === animateKey);
    partColors = nextColors;
    writeFills3d(id, partColors);
    renderPartButtons();
  };
  const change = (nextColors: PartColors, animateKey: string | null): void => {
    const before = partColors;
    recordStep(stepHistory, { undo: () => applyColors(before, null), redo: () => applyColors(nextColors, null) });
    applyColors(nextColors, animateKey);
  };
  function fillPart(key: string): void {
    const partInfo = partInfos.find(partInfo => partInfo.key === key);
    if (!partInfo) return;
    const nextColors = { ...partColors };
    if (activeColor === ERASER) delete nextColors[key];
    else nextColors[key] = activeColor;
    if ((nextColors[key] ?? '') === (partColors[key] ?? '')) return;
    change(nextColors, reducedMotion() ? null : key);
    if (query(app, '#tab-color', HTMLElement).getAttribute('aria-selected') !== 'true') selectTab('color');
    announce(activeColor === ERASER ? t('partErased', { part: partName(partInfo) }) : t('partColored', { part: partName(partInfo), color: colorName(activeColor) }));
  }

  const partListElement = byId('part-buttons', HTMLElement);
  function renderPartButtons(): void {
    partListElement.innerHTML = partInfos.map(partInfo => `<button type="button" class="part-button" data-part="${esc(partInfo.key)}"><span class="dot" style="background:${esc(partColors[partInfo.key] ?? partInfo.base)}"></span>${esc(partName(partInfo))}</button>`).join('');
  }
  partListElement.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-part]') : null;
    if (button instanceof HTMLElement && button.dataset.part) fillPart(button.dataset.part);
  });

  partInfos = stage.show(id);
  const knownKeys = new Set(partInfos.map(partInfo => partInfo.key));
  partColors = Object.fromEntries(Object.entries(readFills3d(id)).filter(([key]) => knownKeys.has(key)));
  for (const partInfo of partInfos) stage.setColor(partInfo.key, partColors[partInfo.key] ?? partInfo.base, false);
  stage.setShading(shading);
  stage.setAutoTurn(autoTurn);
  renderPartButtons();
  new ResizeObserver(() => stage.resize()).observe(stageElement);
  window.BCB_3D_TEST = { partPoint: key => stage.partPoint(key), orbit: () => stage.orbit(), parts: () => partInfos };

  const bindEditorPalette = (): void => {
    const palette = query(app, '.three-d-editor .palette', HTMLElement);
    palette.innerHTML = paletteMarkup(PALETTE);
    bindPalette(palette);
    queryAll(palette, '[data-color]', HTMLElement).forEach(button => button.addEventListener('click', () => stage.poke()));
  };
  bindEditorPalette();

  // What each stage tool does, by name; every use also counts as activity for the idle turn.
  const turns: Record<string, () => void> = {
    left: () => stage.rotateBy(-Math.PI / 6, 0),
    right: () => stage.rotateBy(Math.PI / 6, 0),
    out: () => stage.zoomBy(1 / 1.2),
    in: () => stage.zoomBy(1.2),
  };
  const turn = (name: string): void => {
    stage.poke();
    turns[name]?.();
  };
  queryAll(app, '.stage-tools [data-turn]', HTMLElement).forEach(button => button.addEventListener('click', () => turn(button.dataset.turn ?? '')));
  queryAll(app, '[data-view-option]', HTMLInputElement).forEach(input => input.addEventListener('change', () => {
    if (input.dataset.viewOption === 'shading') {
      shading = input.checked ? 'cel' : 'flat';
      stage.setShading(shading);
    } else {
      autoTurn = input.checked;
      stage.setAutoTurn(autoTurn);
    }
  }));

  // The printable sheet: the line drawing of the current view placed like a drawing, with the page
  // options and paper of the settings.
  const sheetSvg = async (): Promise<string> => {
    const font = await loadLettering();
    const lineArt = stage.snapshot(SHEET_DRAWING_SIZE, true);
    return buildSheet(font, { ...page, b: inkBox(lineArt) }, `<image href="${lineArt.toDataURL('image/png')}" x="0" y="0" width="800" height="800"/>`);
  };

  const openKid = (): void => {
    const home = query(app, '.stage-home', HTMLElement);
    openKidShell({
      content: stageElement,
      undo: () => undoStep(stepHistory),
      redo: () => redoStep(stepHistory),
      speak: speechSupported ? () => speakName(page) : null,
      tools: STAGE_TOOLS.map(([name, icon, label]) => ({ name, icon, label: t(label), run: () => turn(name) })),
      onLeave: () => {
        stageElement.style.width = '';
        stageElement.style.height = '';
        home.prepend(stageElement);
      },
      onClosed: () => {
        stage.resize();
        bindEditorPalette();
        stageElement.scrollIntoView({ block: 'nearest' });
      },
    });
    stage.poke();
  };

  const actions: Record<string, () => unknown> = {
    undo: () => undoStep(stepHistory),
    redo: () => redoStep(stepHistory),
    clear: () => {
      if (!Object.keys(partColors).length) return;
      change({}, null);
      toast(t('cleared'));
    },
    'kid-mode': openKid,
    print: async () => printSheets([await sheetSvg()]),
    png: async () => download(await svgToPng(await sheetSvg(), 300), `${id}-3d.png`),
    colored: async () => download(await canvasToPng(stage.snapshot(COLORED_SIZE, false)), `${id}-3d-colored.png`),
    reset: () => {
      resetSettings();
      saveSettings();
      renderThreeD(id);
    },
  };
  queryAll(app, '.panel [data-action]', HTMLElement).forEach(button => button.addEventListener('click', () => actions[button.dataset.action ?? '']?.()));
}
