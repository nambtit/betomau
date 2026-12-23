// Types of the 3D coloring library (assets/three-d.js, window.BCB_3D). They use no three.js types, so
// code that only talks to the library never needs three.js to type-check or bundle.

/** How parts are shaded: three soft bands of light ('cel') or one flat color ('flat'). */
export type Shading = 'cel' | 'flat';

/** Camera orbit around the model: yaw and pitch in radians; zoom 1 shows the whole model. */
export interface Orbit {
  yaw: number;
  pitch: number;
  zoom: number;
}

/** A colorable part of the model on the stage. */
export interface PartInfo {
  /** Stable key, also the key of the part's color in storage. */
  key: string;
  vi: string;
  en: string;
  /** Color of the part while it is not colored ('#ffffff' unless the part starts dark, like a pupil). */
  base: string;
  /** A small detail (an eye shine): colorable, but drawn without an outline and not counted as an area in
   * the age budget, like areas under 200 square units on the 2D pages. */
  detail: boolean;
}

/** What the stage reports back. */
export interface StageOptions {
  /** A tap (not a drag, pinch or a tap that stopped a spin) on the part `key`; null when it hit no part. */
  onTap(key: string | null): void;
}

/** A model shown on a canvas, turned by touch, mouse and keyboard, and colored part by part. */
export interface Stage {
  /** Shows the model `id` from its starting angle; returns its colorable parts in model order (empty for
   * an unknown id). */
  show(id: string): PartInfo[];
  /** Colors a part ('#rrggbb'); `animate` blends from the old color. Unknown keys are ignored. */
  setColor(key: string, color: string, animate: boolean): void;
  setShading(shading: Shading): void;
  /** Turns by `yaw` and `pitch` radians; pitch is kept within the allowed range. */
  rotateBy(yaw: number, pitch: number): void;
  /** Multiplies the zoom, kept within the allowed range. */
  zoomBy(factor: number): void;
  /** Turns slowly by itself after a few idle seconds when on, never with reduced motion. */
  setAutoTurn(on: boolean): void;
  /** Marks user activity, which stops the idle turn and restarts its timer. */
  poke(): void;
  /** Adapts the drawing buffer to the canvas size on the screen. */
  resize(): void;
  /** The current view, `size` pixels square, the whole model in frame: line art (parts in their base
   * colors, lines as on the 2D pages) or the colored picture. */
  snapshot(size: number, lineArt: boolean): HTMLCanvasElement;
  /** A client point well inside the part as seen now, or null when too little of it shows. */
  partPoint(key: string): { x: number; y: number } | null;
  orbit(): Orbit;
  /** Stops drawing and frees the WebGL context; the stage cannot be used afterwards. */
  dispose(): void;
}

/** The global the 3D script defines. */
export interface ThreeDLibrary {
  /** Starts a stage on `canvas`; throws when the browser cannot draw WebGL 2. */
  createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage;
}
