// DOM helpers: typed element lookup, escaping, messages, downloads and script loading.

/** A constructor usable with instanceof, such as HTMLInputElement or SVGSVGElement. */
type ElementType<T extends Element> = abstract new () => T;

/** The element with `id`, which must exist and be a `type`; throws otherwise. */
export function byId<T extends Element>(id: string, type: ElementType<T>): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`#${id} is missing or not a ${type.name}`);
  return element;
}

/** The element with `id` when it exists and is a `type`, else null. */
export function findById<T extends Element>(id: string, type: ElementType<T>): T | null {
  const element = document.getElementById(id);
  return element instanceof type ? element : null;
}

/** The first element under `root` matching `selector`, which must exist and be a `type`; throws otherwise. */
export function query<T extends Element>(root: ParentNode, selector: string, type: ElementType<T>): T {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`${selector} is missing or not a ${type.name}`);
  return element;
}

/** The first element under `root` matching `selector` when it is a `type`, else null. */
export function find<T extends Element>(root: ParentNode, selector: string, type: ElementType<T>): T | null {
  const element = root.querySelector(selector);
  return element instanceof type ? element : null;
}

/** Every element under `root` matching `selector` that is a `type`, in document order. */
export function queryAll<T extends Element>(root: ParentNode, selector: string, type: ElementType<T>): T[] {
  return [...root.querySelectorAll(selector)].filter((element): element is T => element instanceof type);
}

/** The closest ancestor-or-self of an event target matching `selector` when it is a `type`, else null. */
export function closest<T extends Element>(target: EventTarget | null, selector: string, type: ElementType<T>): T | null {
  const element = target instanceof Element ? target.closest(selector) : null;
  return element instanceof type ? element : null;
}

/** The element views render into. */
export const app = byId('app', HTMLElement);
/** The element holding the sheet while the browser prints the page itself. */
export const printRoot = byId('print-root', HTMLElement);

/** Text escaped for HTML content and double-quoted attribute values. */
export const esc = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A file name without the characters some systems refuse.
export const fileName = (text: string): string => text.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

/** A button shown inside a toast message. */
interface ToastAction {
  label: string;
  run: () => void;
}

// Shows a short message at the bottom of the screen for a few seconds, in the page's status region
// (role=status), so screen readers announce it too. With `action` ({ label, run }) the message has a
// button (focused at once) that runs it and hides the message, and stays longer.
let toastTimer: number | undefined;
export function toast(message: string, action: ToastAction | null = null): void {
  const element = byId('toast', HTMLElement);
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      element.hidden = true;
      action.run();
    });
    element.append(' ', button);
    button.focus({ preventScroll: true });
  }
  toastTimer = setTimeout(() => { element.hidden = true; }, action ? 8000 : 2600);
}

/** True while no toast message is shown. */
export const toastHidden = (): boolean => Boolean(byId('toast', HTMLElement).hidden);

// Tells screen readers a message without showing it (search result counts).
export function announce(message: string): void {
  byId('status', HTMLElement).textContent = message;
}

// Loads a classic script once and resolves when it has run. Unlike fetch, a script tag also works when
// the site is opened straight from disk (file://), so drawings and the font ship as scripts.
const scriptPromises = new Map<string, Promise<void>>();
export function loadScript(src: string): Promise<void> {
  let promise = scriptPromises.get(src);
  if (!promise) {
    promise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromises.delete(src);
        script.remove();
        reject(new Error(`Could not load ${src}`));
      };
      document.head.appendChild(script);
    });
    scriptPromises.set(src, promise);
  }
  return promise;
}

/** Saves `blob` as a file named `filename` through a temporary download link. */
export function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The markup of a node, as XML. */
export function serialize(node: Node): string {
  return new XMLSerializer().serializeToString(node);
}

// Calls `run` once calls have stopped for `ms` milliseconds.
export function debounce(run: () => void, ms: number): () => void {
  let timer: number | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };
}

// Phones and other narrow screens (the editor and lists change their layout below this width).
export const narrowQuery = window.matchMedia('(max-width: 699px)');
