// A stage: a view of one model on a canvas with its orbit controls, as offered by window.BCB_3D.
import type { PartInfo, Stage, StageOptions } from './api.ts';
import { attachControls } from './controls.ts';
import { modelDefs } from './models.ts';
import { createView } from './renderer.ts';

const START_PITCH = 0.28;

/** Starts a stage on `canvas`; throws when the browser cannot draw WebGL 2. */
export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const view = createView(canvas);
  const controls = attachControls({
    element: canvas,
    orbit: view.orbit,
    onChange: () => view.invalidate(),
    onTap: (x, y) => options.onTap(view.partAt(x, y)),
  });
  view.onFrame(dt => controls.step(dt));
  return {
    show(id) {
      const modelDef = modelDefs.get(id);
      if (!modelDef) return [];
      const partViews = view.show(modelDef);
      view.orbit.yaw = modelDef.startYaw;
      view.orbit.pitch = START_PITCH;
      view.orbit.zoom = 1;
      controls.poke();
      view.resize();
      return partViews.map((partView): PartInfo => {
        const [vi, en] = modelDef.partNames[partView.key] ?? [partView.key, partView.key];
        return { key: partView.key, vi, en, base: partView.base, detail: partView.detail };
      });
    },
    setColor: (key, color, animate) => view.setColor(key, color, animate),
    setShading: shading => view.setShading(shading),
    rotateBy: (yaw, pitch) => controls.rotateBy(yaw, pitch),
    zoomBy: factor => controls.zoomBy(factor),
    setAutoTurn: on => controls.setAutoTurn(on),
    poke: () => controls.poke(),
    resize: () => view.resize(),
    snapshot: (size, lineArt) => view.snapshot(size, lineArt),
    partPoint: key => view.partScreenPoint(key),
    orbit: () => ({ ...view.orbit }),
    dispose: () => view.dispose(),
  };
}
