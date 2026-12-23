// The cow: a round body with three spots, four legs with hooves, a tail with a tuft, and a head with
// muzzle, eyes, ears and horns turned toward the viewer, and a bell under the chin. 25 areas.
import * as THREE from 'three';
import { ellipsoid, ModelBuilder, type ModelDef, roundCone, roundCylinder, tube, type Vec } from '../kit.ts';

export const cow: ModelDef = {
  id: 'cow',
  startYaw: 0.45,
  partNames: {
    body: ['Thân', 'Body'], head: ['Đầu', 'Head'], muzzle: ['Mõm', 'Muzzle'],
    'eye-l': ['Mắt trái', 'Left eye'], 'eye-r': ['Mắt phải', 'Right eye'],
    'pupil-l': ['Con ngươi trái', 'Left pupil'], 'pupil-r': ['Con ngươi phải', 'Right pupil'],
    'shine-l': ['Đốm sáng mắt trái', 'Left eye shine'], 'shine-r': ['Đốm sáng mắt phải', 'Right eye shine'],
    'ear-l': ['Tai trái', 'Left ear'], 'ear-r': ['Tai phải', 'Right ear'],
    'horn-l': ['Sừng trái', 'Left horn'], 'horn-r': ['Sừng phải', 'Right horn'],
    'leg-fl': ['Chân trước trái', 'Front left leg'], 'leg-fr': ['Chân trước phải', 'Front right leg'],
    'leg-bl': ['Chân sau trái', 'Back left leg'], 'leg-br': ['Chân sau phải', 'Back right leg'],
    'hoof-fl': ['Móng trước trái', 'Front left hoof'], 'hoof-fr': ['Móng trước phải', 'Front right hoof'],
    'hoof-bl': ['Móng sau trái', 'Back left hoof'], 'hoof-br': ['Móng sau phải', 'Back right hoof'],
    tail: ['Đuôi', 'Tail'], 'tail-tip': ['Chóp đuôi', 'Tail tip'],
    'spot-1': ['Đốm 1', 'Spot 1'], 'spot-2': ['Đốm 2', 'Spot 2'], 'spot-3': ['Đốm 3', 'Spot 3'],
    bell: ['Chuông', 'Bell'],
  },
  build() {
    const builder = new ModelBuilder();
    const bodyCenter: Vec = [0, 1.25, 0];
    const bodyRadii: Vec = [1.2, 0.82, 0.78];
    builder.add(ellipsoid(...bodyRadii), 'body', { pos: bodyCenter });
    const legs: Array<[string, number, number]> = [['fl', 0.62, -0.4], ['fr', 0.62, 0.4], ['bl', -0.62, -0.4], ['br', -0.62, 0.4]];
    for (const [key, x, z] of legs) {
      builder.add(roundCylinder(0.24, 0.85, 0.08), `leg-${key}`, { pos: [x, 0.2, z] });
      builder.add(roundCylinder(0.28, 0.28, 0.1), `hoof-${key}`, { pos: [x, 0, z] });
    }
    builder.add(tube([[-1.1, 1.55, 0], [-1.35, 1.38, 0.05], [-1.45, 1.05, 0.1], [-1.4, 0.8, 0.12]], 0.06), 'tail');
    builder.add(ellipsoid(0.13, 0.19, 0.13), 'tail-tip', { pos: [-1.4, 0.7, 0.12] });
    builder.patch('spot-1', bodyCenter, bodyRadii, [-0.3, 0.3, 0.9], [0.46, 0.36]);
    builder.patch('spot-2', bodyCenter, bodyRadii, [0.25, 0.45, -0.85], [0.44, 0.34]);
    builder.patch('spot-3', bodyCenter, bodyRadii, [-0.55, 0.85, -0.05], [0.42, 0.36]);

    // The head faces +x, turned toward the viewer.
    const headGroup = new THREE.Group();
    headGroup.position.set(1.25, 2.0, 0.08);
    headGroup.rotation.y = -0.85;
    builder.root.add(headGroup);
    builder.add(ellipsoid(0.68, 0.62, 0.66), 'head', { parent: headGroup });
    builder.add(ellipsoid(0.36, 0.3, 0.46), 'muzzle', { parent: headGroup, pos: [0.5, -0.26, 0] });
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      builder.add(ellipsoid(0.05, 0.07, 0.06, 16, 12), null, { parent: headGroup, pos: [0.84, -0.2, 0.16 * side], ink: 'black' });
      builder.eye(headGroup, [0.55, 0.16, 0.27 * side], [0.1, 0.13, 0.1], `eye-${s}`, `pupil-${s}`, `shine-${s}`);
      const earMesh = builder.add(ellipsoid(0.13, 0.1, 0.32), `ear-${s}`, { parent: headGroup, pos: [-0.05, 0.28, 0.68 * side] });
      earMesh.rotation.x = 0.45 * side;
      const hornMesh = builder.add(roundCone(0.1, 0.32), `horn-${s}`, { parent: headGroup, pos: [-0.1, 0.48, 0.3 * side] });
      hornMesh.rotation.x = 0.5 * side;
    }
    builder.add(ellipsoid(0.15, 0.15, 0.15), 'bell', { pos: [1.32, 1.18, 0.28] });
    return builder.done();
  },
};
