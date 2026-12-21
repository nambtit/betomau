import { tf, page, limb } from './kit.ts';
import type { Point } from './kit.ts';
import * as C from './chars.ts';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../../../pages/family', import.meta.url));
const grass = (x: number, y: number) => `<path d="M${x - 24} ${y} Q${x - 14} ${y - 30} ${x - 4} ${y} Q${x + 6} ${y - 36} ${x + 18} ${y}" fill="none" stroke-width="9"/>`;
const sun = (x: number, y: number, r: number) => {
  let rays = '';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `M${Math.round(x + Math.cos(a) * (r + 18))} ${Math.round(y + Math.sin(a) * (r + 18))} L${Math.round(x + Math.cos(a) * (r + 40))} ${Math.round(y + Math.sin(a) * (r + 40))} `; }
  return `<circle cx="${x}" cy="${y}" r="${r}"/>\n<path d="${rays.trim()}" fill="none" stroke-width="10"/>`;
};

// riding a water buffalo
{
  const buffalo = `<path d="M676 430 C700 460 708 500 700 540" fill="none" stroke-width="10"/>
<path d="M700 520 C728 538 730 580 702 600 C676 580 674 540 700 520 Z"/>
<rect x="300" y="540" width="62" height="150" rx="22"/>
<rect x="390" y="540" width="62" height="150" rx="22"/>
<rect x="540" y="540" width="62" height="150" rx="22"/>
<rect x="620" y="530" width="58" height="150" rx="22"/>
<path d="M280 410 C380 370 580 370 640 400 C700 430 704 540 650 568 C580 600 380 600 300 575 C230 552 220 430 280 410 Z"/>
<path d="M150 360 C90 368 40 330 34 262 C66 300 110 312 154 310 Z"/>
<path d="M266 360 C326 368 376 330 382 262 C350 300 306 312 262 310 Z"/>
<ellipse cx="108" cy="400" rx="48" ry="24" transform="rotate(-14 108 400)"/>
<ellipse cx="308" cy="400" rx="48" ry="24" transform="rotate(14 308 400)"/>
<ellipse cx="208" cy="420" rx="88" ry="96"/>
<ellipse cx="208" cy="488" rx="74" ry="46"/>
<ellipse cx="184" cy="484" rx="10" ry="14" fill="#222"/>
<ellipse cx="232" cy="484" rx="10" ry="14" fill="#222"/>
<path d="M190 512 Q208 522 226 512" fill="none" stroke-width="8"/>
<circle cx="176" cy="404" r="16" fill="#222"/>
<circle cx="240" cy="404" r="16" fill="#222"/>
<circle cx="181" cy="398" r="6" stroke="none"/>
<circle cx="245" cy="398" r="6" stroke="none"/>`;
  const kid = tf(C.boy({ handR: [150, 20], top: C.nonLa, legs: false, handL: [-128, 236], armL: { sleeve: 'none', hand: 34, r: 26 }, armR: { sleeve: 'none', hand: 34, r: 26 } }), 500, 197, 0.7);
  const legPath = 'M492 404 L434 444 L428 512';
  const leg = `<path d="M438 372 L562 372 L570 428 Q570 442 556 442 L454 442 Q434 442 434 428 Z"/>
<path d="${legPath}" fill="none" stroke-width="54"/>
<path d="${legPath}" fill="none" stroke="#fff" stroke-width="30"/>
<ellipse cx="416" cy="522" rx="36" ry="19"/>`;
  page(D, 'riding-water-buffalo', 'Riding a Water Buffalo', 'Bé cưỡi trâu', 3, `${sun(110, 120, 42)}\n${kid}\n${buffalo}\n${leg}
<path d="M50 720 L750 720" fill="none" stroke-width="10"/>
${grass(110, 720)}\n${grass(480, 720)}\n${grass(720, 720)}`);
}

// star lantern
{
  const cx = 590, cy = 210, R = 136, r = 58;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; pts.push(`${Math.round(cx + Math.cos(a) * rr)},${Math.round(cy + Math.sin(a) * rr)}`); }
  const star = `<polygon points="${pts.join(' ')}"/>`;
  const p = (i: number): Point => {
    const [x = NaN, y = NaN] = (pts[i] ?? '').split(',').map(Number);
    return [x, y];
  };
  const [l1, l2] = [p(6), p(4)];
  const tassel = (x: number, y: number) => `<path d="M${x} ${y} C${x - 34} ${y + 40} ${x - 24} ${y + 90} ${x} ${y + 104} C${x + 24} ${y + 90} ${x + 34} ${y + 40} ${x} ${y} Z"/>`;
  const girl = C.girl({ cheeks: 0, handR: [150, 100], armR: { sleeve: 'none' }, armL: { sleeve: 'none' }, handL: [-146, 236] });
  const x0 = 310, y0 = 284, s = 1.0;
  const hand: Point = [x0 + 150 * s, y0 + 110 * s];
  const stick = limb(hand[0] - 10, hand[1] + 80, cx, cy + 40, 14);
  page(D, 'star-lantern-child', 'Child with a Star Lantern', 'Bé rước đèn Trung Thu', 2, `${stick}\n${tassel(l1[0], l1[1])}\n${tassel(l2[0], l2[1])}\n${star}\n${tf(girl, x0, y0, s)}
<path d="M120 64 A62 62 0 1 0 190 140 A50 50 0 1 1 120 64 Z"/>`);
}

// Cuoi under the banyan tree on the moon
{
  const moon = `<circle cx="400" cy="400" r="345"/>
<path d="M143 630 Q400 588 657 630 A345 345 0 0 1 143 630 Z"/>`;
  const trunk = `<path d="M352 300 L452 300 C446 460 456 560 500 622 Q488 634 466 626 C454 604 432 604 424 628 L380 628 C372 604 350 604 338 626 Q316 634 304 622 C348 560 358 460 352 300 Z"/>`;
  const canopy = `<path d="M170 290 C110 280 100 210 150 186 C140 130 200 96 250 116 C270 66 350 50 400 76 C450 50 530 66 550 116 C600 96 660 130 650 186 C700 210 690 280 630 290 C610 332 550 340 510 320 C480 344 430 346 400 326 C370 346 320 344 290 320 C250 340 190 332 170 290 Z"/>`;
  const roots = `<path d="M190 316 L190 380 M480 334 L480 430 M520 326 L520 470 M580 330 L580 420 M630 296 L630 360" fill="none" stroke-width="9"/>`;
  const cuoiHair = `<path d="M-30 -96 C-40 -140 10 -150 24 -126 C30 -112 20 -100 30 -96 Q0 -104 -30 -96 Z"/>`;
  const cuoi = tf(C.seatedKid({ hair: cuoiHair }), 250, 436, 0.76);
  const star = (x: number, y: number, k: number) => `<path d="M${x} ${y - k} Q${x + k * 0.2} ${y - k * 0.2} ${x + k} ${y} Q${x + k * 0.2} ${y + k * 0.2} ${x} ${y + k} Q${x - k * 0.2} ${y + k * 0.2} ${x - k} ${y} Q${x - k * 0.2} ${y - k * 0.2} ${x} ${y - k} Z" stroke-width="9"/>`;
  page(D, 'cuoi-banyan-tree', 'Cuoi under the Banyan Tree', 'Chú Cuội ngồi gốc cây đa', 3, `${moon}\n${trunk}\n${canopy}\n${roots}\n${cuoi}\n${star(90, 96, 30)}\n${star(712, 130, 26)}\n${star(724, 690, 24)}`);
}
