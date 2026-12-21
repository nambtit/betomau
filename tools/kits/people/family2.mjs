import { tf, page, face, limb } from './kit.mjs';
import * as C from './chars.mjs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../../../pages/family', import.meta.url));

// family: dad, girl, mom holding hands
{
  const s = 0.84, ya = 290, yk = 391;
  const meetL = [296, 598], meetR = [504, 598];
  const loc = (p, x0, y0) => [Math.round((p[0] - x0) / s), Math.round((p[1] - y0) / s)];
  const kidArms = tf(`${limb(-78, 118, ...loc(meetL, 400, yk), 23)}\n${limb(78, 118, ...loc(meetR, 400, yk), 23)}`, 400, yk, s);
  const kid = tf(C.girl({ arms: false, long: true, cheeks: 0 }), 400, yk, s);
  const dad = tf(C.dad({ collar: false, handL: [-132, 288], handR: loc(meetL, 190, ya) }), 190, ya, s);
  const mom = tf(C.mom({ handL: loc(meetR, 610, ya), handR: [128, 290] }), 610, ya, s);
  page(D, 'family', 'Family', 'Gia đình', 3, `${kidArms}\n${dad}\n${mom}\n${kid}
<path d="M400 250 C356 214 330 180 352 156 C370 138 392 146 400 164 C408 146 430 138 448 156 C470 180 444 214 400 250 Z"/>
<path d="M60 746 L740 746" fill="none" stroke-width="10"/>`);
}

// mom holding baby
{
  const bundle = `<path d="M-120 150 C-150 230 -40 300 60 300 C140 300 160 250 130 210 C100 170 20 140 -40 130 Z"/>
<circle cx="-70" cy="160" r="54"/>
<path d="M-128 172 C-140 100 -60 70 -14 112 C-40 110 -90 120 -128 172 Z" stroke-width="10"/>
<path d="M-94 162 Q-84 170 -74 162 M-62 162 Q-52 170 -42 162" fill="none" stroke-width="8"/>
<path d="M-76 186 Q-68 192 -60 186" fill="none" stroke-width="8"/>`;
  const m = C.mom({
    handL: [-62, 268], handR: [126, 224],
    armL: { elbow: [-130, 240], front: true }, armR: { elbow: [150, 210], front: true },
  });
  // insert bundle before front arms: rebuild with bundle in extraFront is after arms; so put bundle via torso order
  const momBody = C.woman({ hair: C.momHair, legs: C.aoDaiLegs, torso: C.aoDai + '\n' + bundle,
    handL: [-60, 290], handR: [116, 236], armL: { elbow: [-132, 250] , front: true }, armR: { elbow: [150, 200], front: true } });
  page(D, 'mom-holding-baby', 'Mom Holding Baby', 'Mẹ bế bé', 2, tf(momBody, 400, 186, 1.04));
}

// brushing teeth
{
  const brush = `<rect x="-26" y="44" width="200" height="24" rx="12"/>
<rect x="-30" y="30" width="58" height="22" rx="8" stroke-width="10"/>
<path d="M-14 36 L-14 42 M0 36 L0 42 M14 36 L14 42" fill="none" stroke-width="7"/>`;
  const b = C.boy({ cheeks: 0, mouth: 'none', handR: [150, 58], armR: { elbow: [190, 200], front: true }, handL: [-142, 236] });
  const mouth = `<path d="M-42 36 Q0 30 42 36 Q40 92 0 92 Q-40 92 -42 36 Z" stroke-width="10"/>`;
  const top = `${mouth}\n${brush}\n<circle cx="150" cy="58" r="30"/>`;
  const bubbles = `<circle cx="-160" cy="20" r="32"/>\n<circle cx="-190" cy="-70" r="27"/>\n<circle cx="-160" cy="-150" r="24"/>`;
  page(D, 'brushing-teeth', 'Brushing Teeth', 'Bé đánh răng', 3, tf(b + '\n' + top + '\n' + bubbles, 400, 228, 1.16));
}

// washing hands
{
  const s = 1.2, x0 = 400, y0 = 236;
  const g = C.girl({ cheeks: 0, mouth: 'smile', bow: true,
    handL: [-30, 262], handR: [30, 268], armL: { elbow: [-118, 276], front: true, sleeve: 'short' }, armR: { elbow: [118, 276], front: true, sleeve: 'short' } });
  const sink = `<path d="M150 606 L650 606 C650 700 560 740 400 740 C240 740 150 700 150 606 Z"/>
<rect x="548" y="548" width="96" height="50" rx="22"/>
<rect x="120" y="586" width="560" height="40" rx="20"/>
<path d="M232 586 L232 470 Q232 430 272 430 L332 430 Q356 430 356 454 L356 470 L322 470 L322 466 Q322 464 318 464 L272 464 Q266 464 266 470 L266 586 Z"/>
<path d="M326 470 L350 470 C352 500 362 520 372 540 L346 548 C336 524 328 500 326 470 Z" stroke-width="10"/>`;
  page(D, 'washing-hands', 'Washing Hands', 'Bé rửa tay', 2, `${tf(g, x0, y0, s)}\n${sink}`);
}

// face (level 1)
{
  const ears = `<ellipse cx="-100" cy="16" rx="24" ry="32"/>\n<ellipse cx="100" cy="16" rx="24" ry="32"/>`;
  page(D, 'face', 'Face', 'Khuôn mặt', 1, tf(`${ears}\n${C.hairBoy.replace('<path', '<path')}`.replace(C.hairBoy, '') + `\n<circle cx="0" cy="0" r="100"/>\n${C.hairBoy}\n${face({ cheeks: 18, mouth: 'open' })}`, 400, 430, 2.45));
}

// hand (level 1)
{
  const shapes = [
    '<ellipse cx="400" cy="470" rx="150" ry="150"/>',
    '<path d="M330 400 L302 190" stroke-linecap="round"/>',
  ];
  const caps = [[[338, 400], [300, 170], 40], [[400, 390], [404, 140], 42], [[462, 400], [502, 170], 40], [[520, 440], [590, 270], 35], [[290, 470], [180, 380], 44], [[400, 560], [400, 630], 110]];
  const outline = ['<ellipse cx="400" cy="470" rx="148" ry="150" stroke-width="24"/>', ...caps.map(([a, b, r]) => limb(a[0], a[1], b[0], b[1], r, ' stroke-width="24"'))];
  const fill = ['<ellipse cx="400" cy="470" rx="148" ry="150" stroke="none"/>', ...caps.map(([a, b, r]) => limb(a[0], a[1], b[0], b[1], r, ' stroke="none"'))];
  page(D, 'hand', 'Hand', 'Bàn tay', 1, `${outline.join('\n')}\n${fill.join('\n')}
<path d="M250 640 L550 640 L560 746 L240 746 Z"/>
<path d="M400 520 C370 494 360 476 370 462 C380 450 396 454 400 466 C404 454 420 450 430 462 C440 476 430 494 400 520 Z" stroke-width="10"/>`);
}
