// The house: walls with a gable, a two-slab roof with a chimney and its cap, a front door with a knob
// and a doorstep, a path across the lawn, framed windows on every side, a round attic window with its
// frame, two bushes and two flower pots. 25 areas.
import * as THREE from 'three';
import { ellipsoid, extrude, frame, merge, ModelBuilder, type ModelDef, pot, roundBox, roundCylinder } from '../kit.ts';

export const house: ModelDef = {
  id: 'house',
  startYaw: 0.5,
  partNames: {
    grass: ['Bãi cỏ', 'Grass'], path: ['Lối đi', 'Path'], walls: ['Tường', 'Walls'], roof: ['Mái nhà', 'Roof'],
    chimney: ['Ống khói', 'Chimney'], 'chimney-top': ['Nắp ống khói', 'Chimney top'],
    door: ['Cửa ra vào', 'Door'], knob: ['Tay nắm cửa', 'Door knob'], step: ['Bậc thềm', 'Doorstep'],
    window: ['Cửa sổ', 'Window'], 'window-frame': ['Khung cửa sổ', 'Window frame'],
    'round-window': ['Cửa sổ tròn', 'Round window'], 'round-frame': ['Khung cửa sổ tròn', 'Round window frame'],
    'window-l': ['Cửa sổ trái', 'Left window'], 'frame-l': ['Khung cửa sổ trái', 'Left window frame'],
    'window-r': ['Cửa sổ phải', 'Right window'], 'frame-r': ['Khung cửa sổ phải', 'Right window frame'],
    'window-b': ['Cửa sổ sau', 'Back window'], 'frame-b': ['Khung cửa sổ sau', 'Back window frame'],
    'bush-l': ['Bụi cây trái', 'Left bush'], 'bush-r': ['Bụi cây phải', 'Right bush'],
    'pot-l': ['Chậu hoa trái', 'Left flower pot'], 'pot-r': ['Chậu hoa phải', 'Right flower pot'],
    'flower-l': ['Hoa trái', 'Left flower'], 'flower-r': ['Hoa phải', 'Right flower'],
  },
  build() {
    const builder = new ModelBuilder();
    const ground = 0.18;
    builder.add(roundCylinder(1.9, ground, 0.08, 48), 'grass');

    // A path from the doorstep to the edge of the lawn, widening toward the viewer.
    const pathShape = new THREE.Shape();
    pathShape.moveTo(-0.6, 1.0);
    pathShape.lineTo(-0.24, 1.0);
    pathShape.quadraticCurveTo(-0.1, 1.4, -0.08, 1.74);
    pathShape.lineTo(-0.7, 1.74);
    pathShape.quadraticCurveTo(-0.72, 1.4, -0.6, 1.0);
    builder.add(extrude(pathShape, 0.03, 0.012).rotateX(Math.PI / 2), 'path', { pos: [0, ground + 0.012, 0] });

    const wallShape = new THREE.Shape([
      new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1.4), new THREE.Vector2(0, 2.25), new THREE.Vector2(-1, 1.4),
    ]);
    builder.add(extrude(wallShape, 1.5, 0.06), 'walls', { pos: [0, ground + 0.06, 0] });

    // Two roof slabs meeting at the ridge, overhanging the walls.
    const ridge = new THREE.Vector2(0, ground + 0.06 + 2.25);
    const slope = new THREE.Vector2(1, -0.85).normalize();
    const slabLength = 1.62;
    const slabThickness = 0.16;
    const slabGeometries: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const dir = new THREE.Vector2(slope.x * side, slope.y);
      const normal = new THREE.Vector2(-dir.y * side, dir.x * side);
      const center = ridge.clone().addScaledVector(dir, slabLength / 2 - 0.12).addScaledVector(normal, slabThickness / 2 + 0.05);
      slabGeometries.push(roundBox(slabLength, slabThickness, 1.95, 0.06, 3).rotateZ(Math.atan2(dir.y, dir.x)).translate(center.x, center.y, 0));
    }
    builder.add(merge(slabGeometries), 'roof');
    builder.add(roundBox(0.3, 0.7, 0.3, 0.05), 'chimney', { pos: [0.55, ground + 2.2, -0.35] });
    builder.add(roundBox(0.42, 0.12, 0.42, 0.04), 'chimney-top', { pos: [0.55, ground + 2.58, -0.35] });

    // The front (+z) face of the walls, bevel included.
    const front = 0.75 + 0.06;
    const doorShape = new THREE.Shape();
    doorShape.moveTo(-0.27, 0);
    doorShape.lineTo(0.27, 0);
    doorShape.lineTo(0.27, 0.6);
    doorShape.absarc(0, 0.6, 0.27, 0, Math.PI, false);
    doorShape.lineTo(-0.27, 0);
    builder.add(extrude(doorShape, 0.06, 0.03), 'door', { pos: [-0.42, ground + 0.1, front] });
    builder.add(ellipsoid(0.055, 0.055, 0.045, 16, 12), 'knob', { pos: [-0.25, ground + 0.52, front + 0.09] });
    builder.add(roundBox(0.72, 0.1, 0.3, 0.04), 'step', { pos: [-0.42, ground + 0.04, front + 0.12] });

    // Windows: a pane set back inside a frame that stands out from the wall.
    const windowY = ground + 0.95;
    builder.add(roundBox(0.5, 0.44, 0.08, 0.04), 'window', { pos: [0.45, windowY, front + 0.01] });
    builder.add(frame(0.48, 0.42, 0.07, 0.08), 'window-frame', { pos: [0.45, windowY, front + 0.04] });
    builder.add(roundBox(0.62, 0.44, 0.08, 0.04), 'window-b', { pos: [0, windowY, -front - 0.01] });
    builder.add(frame(0.6, 0.42, 0.07, 0.08), 'frame-b', { pos: [0, windowY, -front - 0.04] });
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      builder.add(roundBox(0.08, 0.44, 0.48, 0.04), `window-${s}`, { pos: [1.07 * side, windowY, 0] });
      builder.add(frame(0.46, 0.42, 0.07, 0.08).rotateY(Math.PI / 2), `frame-${s}`, { pos: [1.1 * side, windowY, 0] });
    }
    builder.add(roundCylinder(0.22, 0.1, 0.03), 'round-window', { pos: [0, ground + 1.78, front - 0.04], rot: [Math.PI / 2, 0, 0] });
    builder.add(new THREE.TorusGeometry(0.245, 0.05, 14, 48), 'round-frame', { pos: [0, ground + 1.78, front + 0.07] });

    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      const bushGeometry = merge([
        ellipsoid(0.26, 0.24, 0.24).translate(-0.17, 0, 0),
        ellipsoid(0.3, 0.3, 0.28).translate(0.05, 0.1, 0),
        ellipsoid(0.24, 0.22, 0.24).translate(0.25, -0.02, 0),
      ]);
      builder.add(bushGeometry, `bush-${s}`, { pos: [1.3 * side, ground + 0.18, 0.75], rot: [0, -0.6 * side, 0] });
    }
    // Flower pots on both sides of the door, each with a round bloom.
    const potXs: Array<[string, number]> = [['l', -0.9], ['r', 0.06]];
    for (const [s, x] of potXs) {
      builder.add(pot(0.09, 0.13, 0.24), `pot-${s}`, { pos: [x, ground, 1.0] });
      builder.add(ellipsoid(0.13, 0.12, 0.13), `flower-${s}`, { pos: [x, ground + 0.32, 1.0] });
    }
    return builder.done();
  },
};
