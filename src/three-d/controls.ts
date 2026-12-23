// Touch, mouse and keyboard control of the orbit: one finger or the mouse drags to rotate, two fingers
// pinch to zoom, the wheel zooms, and a short tap that hardly moved reports a tap. A gesture that
// rotated, zoomed, used two fingers or stopped a spinning model never reports a tap, so the lift at the
// end of a rotation never fills a part. After a few idle seconds the model turns slowly by itself
// (never with reduced motion), and stops turning again after a while to save battery.
import type { Orbit } from './api.ts';

/** Orbit control of one element. */
interface Controls {
  /** Advances inertia and idle rotation by `dt` seconds; true while the orbit is still moving. */
  step(dt: number): boolean;
  rotateBy(yaw: number, pitch: number): void;
  zoomBy(factor: number): void;
  /** Marks user activity: stops idle rotation and restarts its timer. */
  poke(): void;
  setAutoTurn(on: boolean): void;
}

/** The element to listen on, the orbit to change, and what to call on a change or a tap. */
interface ControlsOptions {
  element: HTMLElement;
  orbit: Orbit;
  onChange(): void;
  onTap(clientX: number, clientY: number): void;
}

const TAP_SLOP_TOUCH = 12;
const TAP_SLOP_MOUSE = 6;
const TAP_MAX_MS = 1500;
const IDLE_START_MS = 5000;
const IDLE_STOP_MS = 45000;
const IDLE_SPEED = 0.35;
const PITCH_MIN = -0.25;
const PITCH_MAX = 1.25;
const ZOOM_MIN = 0.7;
const ZOOM_MAX = 2.6;
const SPIN_STOP = 0.15;

/** One pointer gesture from the first finger down to the last one up. */
interface Gesture {
  startX: number;
  startY: number;
  startTime: number;
  moved: boolean;
  multi: boolean;
  stoppedSpin: boolean;
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Listens for gestures, wheel and arrow keys on `element` and changes `orbit`; never fills by itself. */
export function attachControls({ element, orbit, onChange, onTap }: ControlsOptions): Controls {
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: Gesture | null = null;
  let pinchDistance = 0;
  let spin = { yaw: 0, pitch: 0 };
  let lastMove = { time: 0, yaw: 0, pitch: 0 };
  let idleSince = performance.now();
  let autoRotate = true;
  let idleBlend = 0;

  const clampOrbit = (): void => {
    orbit.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, orbit.pitch));
    orbit.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, orbit.zoom));
  };
  const rotateBy = (yaw: number, pitch: number): void => {
    orbit.yaw += yaw;
    orbit.pitch += pitch;
    clampOrbit();
    onChange();
  };
  const zoomBy = (factor: number): void => {
    orbit.zoom *= factor;
    clampOrbit();
    onChange();
  };
  const poke = (): void => {
    idleSince = performance.now();
    idleBlend = 0;
  };
  const spinning = (): boolean => Math.hypot(spin.yaw, spin.pitch) > SPIN_STOP;
  const radiansPerPixel = (): number => (Math.PI * 1.1) / Math.max(200, element.clientWidth);
  const pinchSpan = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  element.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a convenience: without it a drag that leaves the element ends with pointercancel or up.
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    poke();
    if (pointers.size === 1) {
      gesture = { startX: event.clientX, startY: event.clientY, startTime: performance.now(), moved: false, multi: false, stoppedSpin: spinning() };
      spin = { yaw: 0, pitch: 0 };
      lastMove = { time: performance.now(), yaw: 0, pitch: 0 };
    } else {
      if (gesture) gesture.multi = true;
      pinchDistance = pinchSpan();
    }
  });

  element.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous || !gesture) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
    poke();
    if (pointers.size >= 2) {
      const span = pinchSpan();
      if (pinchDistance > 0 && span > 0) zoomBy(span / pinchDistance);
      pinchDistance = span;
      return;
    }
    const slop = event.pointerType === 'mouse' ? TAP_SLOP_MOUSE : TAP_SLOP_TOUCH;
    if (!gesture.moved && Math.hypot(point.x - gesture.startX, point.y - gesture.startY) < slop) return;
    gesture.moved = true;
    const k = radiansPerPixel();
    const yaw = -(point.x - previous.x) * k;
    const pitch = (point.y - previous.y) * k;
    rotateBy(yaw, pitch);
    // Velocity for the fling, smoothed over the last moves.
    const now = performance.now();
    const dt = Math.max(1, now - lastMove.time) / 1000;
    lastMove = { time: now, yaw: lastMove.yaw * 0.6 + (yaw / dt) * 0.4, pitch: lastMove.pitch * 0.6 + (pitch / dt) * 0.4 };
  });

  const end = (event: PointerEvent, cancelled: boolean): void => {
    if (!pointers.delete(event.pointerId) || !gesture) return;
    if (pointers.size > 0) {
      pinchDistance = pinchSpan();
      return;
    }
    const done = gesture;
    gesture = null;
    poke();
    if (cancelled || done.multi) return;
    if (done.moved) {
      // Fling: keep turning and slow down, unless the finger rested before lifting.
      if (!reducedMotion() && performance.now() - lastMove.time < 80) spin = { yaw: lastMove.yaw, pitch: lastMove.pitch * 0.5 };
      return;
    }
    if (done.stoppedSpin || performance.now() - done.startTime > TAP_MAX_MS) return;
    onTap(event.clientX, event.clientY);
  };
  element.addEventListener('pointerup', event => end(event, false));
  element.addEventListener('pointercancel', event => end(event, true));
  element.addEventListener('lostpointercapture', event => end(event, true));

  element.addEventListener('wheel', event => {
    event.preventDefault();
    poke();
    zoomBy(Math.exp(-event.deltaY * 0.0015));
  }, { passive: false });

  element.addEventListener('keydown', event => {
    const step = Math.PI / 12;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => rotateBy(-step, 0),
      ArrowRight: () => rotateBy(step, 0),
      ArrowUp: () => rotateBy(0, -step / 2),
      ArrowDown: () => rotateBy(0, step / 2),
      '+': () => zoomBy(1.15),
      '=': () => zoomBy(1.15),
      '-': () => zoomBy(1 / 1.15),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    poke();
    action();
  });

  return {
    step(dt) {
      let moving = false;
      if (spinning()) {
        rotateBy(spin.yaw * dt, spin.pitch * dt);
        const decay = Math.exp(-dt * 2.5);
        spin = { yaw: spin.yaw * decay, pitch: spin.pitch * decay };
        moving = true;
      } else {
        spin = { yaw: 0, pitch: 0 };
      }
      const idle = performance.now() - idleSince;
      if (autoRotate && !reducedMotion() && pointers.size === 0 && idle > IDLE_START_MS && idle < IDLE_STOP_MS) {
        idleBlend = Math.min(1, idleBlend + dt / 1.5);
        rotateBy(IDLE_SPEED * idleBlend * dt, 0);
        moving = true;
      }
      return moving;
    },
    rotateBy,
    zoomBy,
    poke,
    setAutoTurn(on) {
      autoRotate = on;
      poke();
    },
  };
}
