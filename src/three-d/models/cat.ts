// The cat: sitting, with a belly patch, back legs, front legs with paws, a curled tail with a tip, and a
// head with ears (inside colored apart), cheeks, nose, eyes, whiskers and three stripes, plus a collar
// with a bell. 26 areas.
import * as THREE from 'three';
import { ellipsoid, merge, ModelBuilder, type ModelDef, roundCone, roundCylinder, tube, type Vec } from '../kit.ts';

export const cat: ModelDef = {
  id: 'cat',
  startYaw: 0.45,
  partNames: {
    body: ['Thân', 'Body'], belly: ['Bụng', 'Belly'], head: ['Đầu', 'Head'],
    'ear-l': ['Tai trái', 'Left ear'], 'ear-r': ['Tai phải', 'Right ear'],
    'inner-l': ['Trong tai trái', 'Inside left ear'], 'inner-r': ['Trong tai phải', 'Inside right ear'],
    muzzle: ['Má', 'Cheeks'], nose: ['Mũi', 'Nose'],
    'eye-l': ['Mắt trái', 'Left eye'], 'eye-r': ['Mắt phải', 'Right eye'],
    'pupil-l': ['Con ngươi trái', 'Left pupil'], 'pupil-r': ['Con ngươi phải', 'Right pupil'],
    'shine-l': ['Đốm sáng mắt trái', 'Left eye shine'], 'shine-r': ['Đốm sáng mắt phải', 'Right eye shine'],
    'leg-l': ['Chân sau trái', 'Left back leg'], 'leg-r': ['Chân sau phải', 'Right back leg'],
    'front-l': ['Chân trước trái', 'Left front leg'], 'front-r': ['Chân trước phải', 'Right front leg'],
    'paw-l': ['Bàn chân trái', 'Left paw'], 'paw-r': ['Bàn chân phải', 'Right paw'],
    tail: ['Đuôi', 'Tail'], 'tail-tip': ['Chóp đuôi', 'Tail tip'],
    'stripe-1': ['Vằn 1', 'Stripe 1'], 'stripe-2': ['Vằn 2', 'Stripe 2'], 'stripe-3': ['Vằn 3', 'Stripe 3'],
    collar: ['Vòng cổ', 'Collar'], bell: ['Chuông', 'Bell'],
  },
  build() {
    const builder = new ModelBuilder();
    const bodyCenter: Vec = [0, 0.78, 0];
    const bodyRadii: Vec = [0.6, 0.72, 0.52];
    builder.add(ellipsoid(...bodyRadii), 'body', { pos: bodyCenter });
    builder.patch('belly', bodyCenter, bodyRadii, [0, -0.05, 1], [0.32, 0.42]);
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      builder.add(ellipsoid(0.24, 0.32, 0.4), `leg-${s}`, { pos: [0.45 * side, 0.32, 0.02] });
      builder.add(roundCylinder(0.13, 0.62, 0.05), `front-${s}`, { pos: [0.2 * side, 0.08, 0.36] });
      builder.add(ellipsoid(0.16, 0.11, 0.21), `paw-${s}`, { pos: [0.2 * side, 0.1, 0.44] });
    }
    builder.add(tube([[0.15, 0.15, -0.48], [0.62, 0.12, -0.3], [0.8, 0.1, 0.1], [0.68, 0.12, 0.45]], 0.09), 'tail');
    builder.add(ellipsoid(0.12, 0.12, 0.17), 'tail-tip', { pos: [0.62, 0.13, 0.55] });

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.75, 0.08);
    builder.root.add(headGroup);
    const headRadii: Vec = [0.7, 0.58, 0.58];
    builder.add(ellipsoid(...headRadii), 'head', { parent: headGroup });
    const cheekGeometry = merge([ellipsoid(0.17, 0.14, 0.15).translate(-0.13, 0, 0), ellipsoid(0.17, 0.14, 0.15).translate(0.13, 0, 0)]);
    builder.add(cheekGeometry, 'muzzle', { parent: headGroup, pos: [0, -0.2, 0.46] });
    builder.add(ellipsoid(0.08, 0.06, 0.06), 'nose', { parent: headGroup, pos: [0, -0.1, 0.6] });
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      const earMesh = builder.add(roundCone(0.24, 0.44).scale(1, 1, 0.5), `ear-${s}`, { parent: headGroup, pos: [0.4 * side, 0.32, -0.04] });
      earMesh.rotation.z = -0.38 * side;
      const innerMesh = builder.add(roundCone(0.16, 0.32).scale(1, 1, 0.3), `inner-${s}`, { parent: headGroup, pos: [0.385 * side, 0.36, 0.045] });
      innerMesh.rotation.z = -0.38 * side;
      builder.eye(headGroup, [0.26 * side, 0.06, 0.48], [0.085, 0.12, 0.07], `eye-${s}`, `pupil-${s}`, `shine-${s}`);
      for (const k of [-1, 0, 1]) {
        const whiskerMesh = builder.add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), null,
          { parent: headGroup, pos: [0.46 * side, -0.2 + k * 0.06, 0.45], ink: 'black', inkGroup: `whisker${side}${k}` });
        whiskerMesh.rotation.z = Math.PI / 2 + k * 0.18 * side;
      }
    }
    builder.patch('stripe-1', [0, 0, 0], headRadii, [0, 0.8, 0.6], [0.07, 0.17], { parent: headGroup });
    builder.patch('stripe-2', [0, 0, 0], headRadii, [-0.28, 0.75, 0.6], [0.06, 0.14], { parent: headGroup });
    builder.patch('stripe-3', [0, 0, 0], headRadii, [0.28, 0.75, 0.6], [0.06, 0.14], { parent: headGroup });
    const collarMesh = builder.add(new THREE.TorusGeometry(0.43, 0.065, 14, 48), 'collar', { pos: [0, 1.3, 0.05] });
    collarMesh.rotation.x = Math.PI / 2 - 0.15;
    builder.add(ellipsoid(0.1, 0.1, 0.1), 'bell', { pos: [0, 1.2, 0.5] });
    return builder.done();
  },
};
