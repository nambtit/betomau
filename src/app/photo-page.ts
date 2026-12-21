// ----- photo to coloring page -----
// Turns a photo into a coloring page on this device: pick a photo, frame the subject, choose the detail.
import type { PhotoResult, SubjectBox } from '../photo.ts';
import { isLevel, pageId } from './catalog.ts';
import { app, byId, closest, esc, loadScript, query, queryAll, toast } from './dom.ts';
import { type StringKey, t } from './i18n.ts';
import { ICONS } from './icons.ts';
import { saveMyPage } from './my-pages.ts';
import { go } from './nav.ts';
import type { Level } from './types.ts';

/** A decoded photo. */
type Photo = ImageBitmap | HTMLImageElement;
/** A point in fractions (0..1) of the photo stage. */
type StagePoint = [number, number];

/** What a pointer gesture on the subject box does, with the box when it started. */
type Gesture =
  | { kind: 'pinch'; box: SubjectBox; distance: number }
  | { kind: 'corner'; corner: string; box: SubjectBox; start: StagePoint }
  | { kind: 'move'; box: SubjectBox; start: StagePoint };

/** The subject box over a photo: its current box, and a reset to the starting box. */
interface BoxEditor {
  box(): SubjectBox;
  reset(): void;
}

const LEVELS: readonly Level[] = [1, 2, 3];


// Loads the photo engine (WebAssembly embedded in a script) on first use.
async function loadPhotoEngine(): Promise<NonNullable<Window['BCB_PHOTO']>> {
  await loadScript('assets/photo-wasm.js');
  await loadScript('assets/photo.js');
  if (!window.BCB_PHOTO) throw new Error('photo.js is not loaded');
  return window.BCB_PHOTO;
}

// Decodes an image file into something a canvas can draw, honouring the photo's orientation.
async function decodeImage(file: File): Promise<Photo> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* fall back to an <img> below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// The subject box starts on the middle 70% of the photo and never gets smaller than PHOTO_BOX_MIN of a
// side; boxes are { x, y, width, height } in fractions (0..1) of the photo.
const PHOTO_BOX_START: SubjectBox = { x: 0.15, y: 0.15, width: 0.7, height: 0.7 };
const PHOTO_BOX_MIN = 0.1;
// Margin kept around the subject box when cropping, as a share of the box size.
const PHOTO_CROP_PAD = 0.08;
// Area counts above which a result of a detail level has too many small pieces (index = detail).
const PHOTO_MANY_AREAS: [number, number, number, number] = [0, 12, 30, 52];

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

// The pixel size of a decoded image or bitmap.
const imageSize = (image: Photo): { width: number; height: number } => (image instanceof HTMLImageElement
  ? { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height }
  : { width: image.width, height: image.height });

// A canvas with the part of `image` inside `box` plus PHOTO_CROP_PAD of the box size on every side,
// clamped to the photo.
function cropImage(image: Photo, box: SubjectBox): HTMLCanvasElement {
  const { width, height } = imageSize(image);
  const x0 = clamp(box.x - box.width * PHOTO_CROP_PAD, 0, 1);
  const y0 = clamp(box.y - box.height * PHOTO_CROP_PAD, 0, 1);
  const x1 = clamp(box.x + box.width * (1 + PHOTO_CROP_PAD), 0, 1);
  const y1 = clamp(box.y + box.height * (1 + PHOTO_CROP_PAD), 0, 1);
  const sx = Math.round(x0 * width);
  const sy = Math.round(y0 * height);
  const sw = Math.max(1, Math.round((x1 - x0) * width));
  const sh = Math.max(1, Math.round((y1 - y0) * height));
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  canvas.getContext('2d')?.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas;
}

// A box over the photo shown in `stage` (its .subject-box element) that can be moved (drag inside it,
// arrow keys) and resized (drag a corner handle, pinch with two fingers, Shift and arrow keys), always
// inside the photo. Returns { box(), reset() }.
function createBoxEditor(stage: HTMLElement): BoxEditor {
  let box = { ...PHOTO_BOX_START };
  const frame = query(stage, '.subject-box', HTMLElement);
  const show = (): void => {
    frame.style.left = `${(box.x * 100).toFixed(2)}%`;
    frame.style.top = `${(box.y * 100).toFixed(2)}%`;
    frame.style.width = `${(box.width * 100).toFixed(2)}%`;
    frame.style.height = `${(box.height * 100).toFixed(2)}%`;
  };
  // A box from two corners, kept inside the photo and at least PHOTO_BOX_MIN wide and tall.
  const fromCorners = (x0: number, y0: number, x1: number, y1: number): SubjectBox => {
    const width = clamp(x1 - x0, PHOTO_BOX_MIN, 1);
    const height = clamp(y1 - y0, PHOTO_BOX_MIN, 1);
    return { x: clamp(x0, 0, 1 - width), y: clamp(y0, 0, 1 - height), width, height };
  };
  const pointOf = (event: PointerEvent): StagePoint => {
    const rect = stage.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
  };
  const pointers = new Map<number, StagePoint>();
  let gesture: Gesture | null = null;
  const distance = (): number => {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return 0.01;
    return Math.max(0.01, Math.hypot(a[0] - b[0], a[1] - b[1]));
  };

  stage.addEventListener('pointerdown', event => {
    pointers.set(event.pointerId, pointOf(event));
    const corner = closest(event.target, '[data-corner]', HTMLElement)?.dataset.corner;
    if (pointers.size === 2) gesture = { kind: 'pinch', box: { ...box }, distance: distance() };
    else if (corner) gesture = { kind: 'corner', corner, box: { ...box }, start: pointOf(event) };
    else if (closest(event.target, '.subject-box', Element)) gesture = { kind: 'move', box: { ...box }, start: pointOf(event) };
    else return;
    event.preventDefault();
    stage.setPointerCapture?.(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const point = pointOf(event);
    pointers.set(event.pointerId, point);
    if (!gesture) return;
    const start = gesture.box;
    if (gesture.kind === 'pinch' && pointers.size >= 2) {
      const scale = distance() / gesture.distance;
      const cx = start.x + start.width / 2;
      const cy = start.y + start.height / 2;
      const width = clamp(start.width * scale, PHOTO_BOX_MIN, 1);
      const height = clamp(start.height * scale, PHOTO_BOX_MIN, 1);
      box = fromCorners(cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2);
    } else if (gesture.kind === 'move') {
      box = { ...start, x: clamp(start.x + point[0] - gesture.start[0], 0, 1 - start.width), y: clamp(start.y + point[1] - gesture.start[1], 0, 1 - start.height) };
    } else if (gesture.kind === 'corner') {
      // The dragged corner follows the pointer's movement, wherever on the handle it was grabbed.
      let [x0, y0, x1, y1] = [start.x, start.y, start.x + start.width, start.y + start.height];
      const [dx, dy] = [point[0] - gesture.start[0], point[1] - gesture.start[1]];
      if (gesture.corner.includes('w')) x0 = clamp(x0 + dx, 0, x1 - PHOTO_BOX_MIN);
      else x1 = clamp(x1 + dx, x0 + PHOTO_BOX_MIN, 1);
      if (gesture.corner.includes('n')) y0 = clamp(y0 + dy, 0, y1 - PHOTO_BOX_MIN);
      else y1 = clamp(y1 + dy, y0 + PHOTO_BOX_MIN, 1);
      box = fromCorners(x0, y0, x1, y1);
    }
    show();
  });
  // A pinch ends when one finger lifts; any gesture ends when the last one does.
  const release = (event: PointerEvent): void => {
    if (!pointers.delete(event.pointerId)) return;
    if ((gesture?.kind === 'pinch' && pointers.size === 1) || !pointers.size) gesture = null;
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  const STEP = 0.02;
  const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  frame.addEventListener('keydown', event => {
    const keyMove = KEYS[event.key];
    if (keyMove === undefined) return;
    const [dx, dy] = keyMove;
    event.preventDefault();
    box = event.shiftKey
      ? fromCorners(box.x, box.y, box.x + box.width + dx * STEP, box.y + box.height + dy * STEP)
      : { ...box, x: clamp(box.x + dx * STEP, 0, 1 - box.width), y: clamp(box.y + dy * STEP, 0, 1 - box.height) };
    show();
  });
  show();
  return {
    box: () => ({ ...box }),
    reset: () => {
      box = { ...PHOTO_BOX_START };
      show();
    },
  };
}

export function renderPhoto(): void {
  document.title = `${t('photoTitle')} - ${t('brand')}`;
  let image: Photo | null = null;
  let detail: Level = 2;
  let result: PhotoResult | null = null;
  // 'box' (crop to the subject box) or 'whole' (the whole photo as a scene) once a page was drawn.
  let mode: 'box' | 'whole' | null = null;
  const tips: Array<[string, StringKey]> = [
    [ICONS.camera, 'photoTip1'],
    ['<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>', 'photoTip2'],
    ['<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', 'photoTip3'],
  ];
  app.innerHTML = `
      <div class="section-head">
        <h2>${esc(t('photoTitle'))}</h2>
        <a class="btn btn-ghost" href="#/">${ICONS.left}${esc(t('back'))}</a>
      </div>
      <ul class="photo-intro photo-tips">${tips.map(([icon, key]) => `<li>${icon}<span>${esc(t(key))}</span></li>`).join('')}</ul>
      <div class="photo-layout">
        <div class="box photo-controls">
          <label class="btn btn-big btn-blue photo-pick">${ICONS.camera}${esc(t('photoPick'))}<input type="file" id="photo-input" accept="image/*"></label>
          <div class="opt">
            <div class="opt-title" id="photo-detail-label">${esc(t('photoDetail'))}</div>
            <div class="seg" id="photo-detail" role="group" aria-labelledby="photo-detail-label">${LEVELS.map(n => `<button type="button" data-value="${n}" class="${n === detail ? 'active' : ''}" aria-pressed="${n === detail}">${esc(t(`detail${n}`))}</button>`).join('')}</div>
          </div>
        </div>
        <div class="photo-work" id="photo-work">
          <div class="photo-step" id="photo-step" hidden>
            <p class="hint">${esc(t('photoBoxHelp'))}</p>
            <div class="photo-stage" id="photo-stage">
              <canvas id="photo-canvas"></canvas>
              <div class="subject-box" tabindex="0" role="group" aria-label="${esc(t('photoBox'))}">
                ${['nw', 'ne', 'sw', 'se'].map(corner => `<span class="corner corner-${corner}" data-corner="${corner}"></span>`).join('')}
              </div>
            </div>
            <div class="row photo-step-actions">
              <button type="button" class="btn btn-big" id="photo-draw">${ICONS.brush}${esc(t('photoDraw'))}</button>
              <button type="button" class="btn btn-ghost" id="photo-whole">${ICONS.image}${esc(t('photoWhole'))}</button>
            </div>
          </div>
          <div class="photo-result-col">
            <div class="photo-preview" id="photo-preview"><div class="photo-placeholder">${ICONS.camera}</div></div>
            <p class="hint photo-quality" id="photo-quality" role="status" hidden></p>
            <div class="box photo-save-box">
              <div class="opt">
                <label class="opt-title" for="photo-name">${esc(t('photoName'))}</label>
                <input type="text" id="photo-name" maxlength="30" placeholder="${esc(t('photoNameDefault'))}">
              </div>
              <div class="opt"><button type="button" class="btn btn-big" id="photo-save" disabled>${ICONS.check}${esc(t('photoSave'))}</button></div>
            </div>
          </div>
        </div>
      </div>`;

  const preview = byId('photo-preview', HTMLElement);
  const quality = byId('photo-quality', HTMLElement);
  const saveButton = byId('photo-save', HTMLButtonElement);
  const step = byId('photo-step', HTMLElement);
  const boxEditor = createBoxEditor(byId('photo-stage', HTMLElement));
  const convert = async (): Promise<void> => {
    if (!image || !mode) return;
    saveButton.disabled = true;
    quality.hidden = true;
    result = null;
    preview.innerHTML = `<p class="empty">${esc(t('photoWorking'))}</p>`;
    try {
      const engine = await loadPhotoEngine();
      const options = mode === 'whole' ? { detail, scene: true } : { detail };
      const converted = await engine.toColoringPage(mode === 'whole' ? image : cropImage(image, boxEditor.box()), options);
      if (!location.hash.startsWith('#/photo') || !preview.isConnected) return;
      result = converted;
      preview.innerHTML = `<svg class="photo-result" role="img" aria-label="${esc(t('photoResultLabel'))}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${result.svg}</svg>`;
      saveButton.disabled = false;
      const hint = result.regionCount < 2 ? t('photoFew') : result.regionCount > PHOTO_MANY_AREAS[detail] ? t('photoMany') : '';
      quality.textContent = hint;
      quality.hidden = !hint;
      // With the photo above the result (narrow screens), the result is brought into view.
      if (window.matchMedia('(max-width: 980px)').matches) preview.scrollIntoView({ block: 'start' });
    } catch {
      result = null;
      preview.innerHTML = `<p class="empty">${esc(t('photoError'))}</p>`;
    }
  };
  const photoInput = byId('photo-input', HTMLInputElement);
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    result = null;
    mode = null;
    saveButton.disabled = true;
    quality.hidden = true;
    try {
      image = await decodeImage(file);
    } catch {
      image = null;
      step.hidden = true;
      preview.innerHTML = `<p class="empty">${esc(t('photoError'))}</p>`;
      return;
    }
    const { width, height } = imageSize(image);
    const scale = Math.min(1, 1200 / Math.max(width, height));
    const canvas = byId('photo-canvas', HTMLCanvasElement);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    boxEditor.reset();
    step.hidden = false;
    query(app, '#photo-work', HTMLElement).classList.add('has-photo');
    preview.innerHTML = `<div class="photo-placeholder">${ICONS.brush}</div>`;
    step.scrollIntoView({ block: 'nearest' });
  });
  byId('photo-draw', HTMLElement).addEventListener('click', () => {
    mode = 'box';
    convert();
  });
  byId('photo-whole', HTMLElement).addEventListener('click', () => {
    mode = 'whole';
    convert();
  });
  queryAll(app, '#photo-detail button', HTMLElement).forEach(button => button.addEventListener('click', () => {
    const level = Number(button.dataset.value);
    if (isLevel(level)) detail = level;
    queryAll(app, '#photo-detail button', HTMLElement).forEach(b => {
      b.classList.toggle('active', b === button);
      b.setAttribute('aria-pressed', String(b === button));
    });
    convert();
  }));
  saveButton.addEventListener('click', () => {
    if (!result) return;
    const name = byId('photo-name', HTMLInputElement).value.trim() || t('photoNameDefault');

    const page = saveMyPage(name, detail, result.svg);
    if (!page) {
      toast(t('storageFull'));
      return;
    }
    go(`#/p/${pageId(page)}`);
  });
}
