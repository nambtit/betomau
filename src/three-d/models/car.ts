// The car: a rounded body with a cabin, windshield, rear window and four side windows, four tires with
// hubs, head and tail lights, and front and back bumpers. 22 areas.
import { ellipsoid, ModelBuilder, type ModelDef, roundBox, roundCylinder } from '../kit.ts';

export const car: ModelDef = {
  id: 'car',
  startYaw: 0.75,
  partNames: {
    body: ['Thân xe', 'Body'], cabin: ['Mui xe', 'Cabin'], windshield: ['Kính trước', 'Windshield'],
    'rear-window': ['Kính sau', 'Rear window'],
    'window-lf': ['Cửa kính trái trước', 'Left front window'], 'window-lb': ['Cửa kính trái sau', 'Left back window'],
    'window-rf': ['Cửa kính phải trước', 'Right front window'], 'window-rb': ['Cửa kính phải sau', 'Right back window'],
    'tire-lf': ['Bánh trái trước', 'Left front wheel'], 'tire-lb': ['Bánh trái sau', 'Left back wheel'],
    'tire-rf': ['Bánh phải trước', 'Right front wheel'], 'tire-rb': ['Bánh phải sau', 'Right back wheel'],
    'hub-lf': ['Mâm trái trước', 'Left front hub'], 'hub-lb': ['Mâm trái sau', 'Left back hub'],
    'hub-rf': ['Mâm phải trước', 'Right front hub'], 'hub-rb': ['Mâm phải sau', 'Right back hub'],
    'light-l': ['Đèn trái', 'Left light'], 'light-r': ['Đèn phải', 'Right light'],
    'tail-l': ['Đèn hậu trái', 'Left tail light'], 'tail-r': ['Đèn hậu phải', 'Right tail light'],
    'bumper-f': ['Cản trước', 'Front bumper'], 'bumper-b': ['Cản sau', 'Back bumper'],
  },
  build() {
    const builder = new ModelBuilder();
    builder.add(roundBox(2.6, 0.72, 1.4, 0.3), 'body', { pos: [0, 0.64, 0] });
    const cabinX = -0.2;
    builder.add(roundBox(1.55, 0.74, 1.26, 0.16), 'cabin', { pos: [cabinX, 1.25, 0] });
    builder.add(roundBox(0.1, 0.42, 0.92, 0.05), 'windshield', { pos: [cabinX + 0.755, 1.28, 0] });
    builder.add(roundBox(0.1, 0.42, 0.92, 0.05), 'rear-window', { pos: [cabinX - 0.755, 1.28, 0] });
    for (const side of [-1, 1]) {
      const s = side < 0 ? 'l' : 'r';
      builder.add(roundBox(0.56, 0.4, 0.1, 0.06), `window-${s}f`, { pos: [cabinX + 0.32, 1.28, 0.615 * side] });
      builder.add(roundBox(0.56, 0.4, 0.1, 0.06), `window-${s}b`, { pos: [cabinX - 0.32, 1.28, 0.615 * side] });
      const axles: Array<[string, number]> = [['f', 0.85], ['b', -0.85]];
      for (const [end, x] of axles) {
        builder.add(roundCylinder(0.37, 0.32, 0.11), `tire-${s}${end}`, { pos: [x, 0.37, 0.5 * side], rot: [(Math.PI / 2) * side, 0, 0] });
        builder.add(roundCylinder(0.17, 0.06, 0.025), `hub-${s}${end}`, { pos: [x, 0.37, 0.8 * side], rot: [(Math.PI / 2) * side, 0, 0] });
      }
      builder.add(ellipsoid(0.07, 0.13, 0.15), `light-${s}`, { pos: [1.27, 0.76, 0.42 * side] });
      builder.add(ellipsoid(0.06, 0.1, 0.12), `tail-${s}`, { pos: [-1.28, 0.76, 0.45 * side] });
    }
    builder.add(roundBox(0.22, 0.2, 1.3, 0.08), 'bumper-f', { pos: [1.3, 0.36, 0] });
    builder.add(roundBox(0.22, 0.2, 1.3, 0.08), 'bumper-b', { pos: [-1.3, 0.36, 0] });
    return builder.done();
  },
};
