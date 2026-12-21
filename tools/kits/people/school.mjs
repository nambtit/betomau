import { tf, page, face, limb } from './kit.mjs';
import * as C from './chars.mjs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../../../pages/school', import.meta.url));
const R = (v) => Math.round(v * 10) / 10;
const star5 = (cx, cy, Ro, extra = '') => {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? Ro * 0.45 : Ro; p.push(`${R(cx + Math.cos(a) * r)},${R(cy + Math.sin(a) * r)}`); }
  return `<polygon points="${p.join(' ')}"${extra}/>`;
};
const sun = (x, y, r, w = 10) => {
  let rays = '';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `M${Math.round(x + Math.cos(a) * (r + 16))} ${Math.round(y + Math.sin(a) * (r + 16))} L${Math.round(x + Math.cos(a) * (r + 36))} ${Math.round(y + Math.sin(a) * (r + 36))} `; }
  return `<circle cx="${x}" cy="${y}" r="${r}"/>\n<path d="${rays.trim()}" fill="none" stroke-width="${w}"/>`;
};
const grass = (x, y) => `<path d="M${x - 24} ${y} Q${x - 14} ${y - 30} ${x - 4} ${y} Q${x + 6} ${y - 36} ${x + 18} ${y}" fill="none" stroke-width="9"/>`;

// kindergarten building
page(D, 'kindergarten', 'Kindergarten', 'Trường mầm non', 2, `${sun(100, 100, 38)}
<path d="M700 470 L700 120" fill="none" stroke-width="14"/>
<path d="M706 126 L770 150 L706 176 Z"/>
<rect x="70" y="440" width="660" height="270" rx="10"/>
<path d="M40 452 L120 360 L680 360 L760 452 Z"/>
<path d="M250 452 L400 250 L550 452 Z"/>
<rect x="330" y="350" width="140" height="70" rx="16"/>
${star5(400, 386, 28, ' stroke-width="9"')}
<path d="M340 710 L340 560 Q340 500 400 500 Q460 500 460 560 L460 710 Z"/>
<path d="M400 504 L400 710" fill="none" stroke-width="9"/>
<rect x="110" y="500" width="90" height="110" rx="14"/>
<rect x="220" y="500" width="90" height="110" rx="14"/>
<rect x="490" y="500" width="90" height="110" rx="14"/>
<rect x="600" y="500" width="90" height="110" rx="14"/>
<path d="M40 710 L760 710" fill="none" stroke-width="10"/>`);

// desk and chair
page(D, 'desk-and-chair', 'Desk and Chair', 'Bàn ghế', 1, `<rect x="90" y="360" width="400" height="50" rx="12"/>
<rect x="124" y="410" width="332" height="80" rx="6"/>
<rect x="130" y="490" width="44" height="220" rx="12"/>
<rect x="406" y="490" width="44" height="220" rx="12"/>
<rect x="560" y="300" width="150" height="250" rx="26"/>
<rect x="536" y="500" width="198" height="46" rx="12"/>
<rect x="556" y="546" width="40" height="164" rx="12"/>
<rect x="674" y="546" width="40" height="164" rx="12"/>`);

// school bag
page(D, 'school-bag', 'School Bag', 'Cặp sách', 1, `<path d="M330 250 L330 190 Q330 150 370 150 L430 150 Q470 150 470 190 L470 250 L436 250 L436 196 Q436 186 426 186 L374 186 Q364 186 364 196 L364 250 Z"/>
<rect x="140" y="240" width="520" height="440" rx="50"/>
<path d="M140 300 Q140 240 200 240 L600 240 Q660 240 660 300 L660 480 Q660 520 620 520 L180 520 Q140 520 140 480 Z"/>
<rect x="350" y="480" width="100" height="90" rx="16"/>
${star5(400, 370, 70, ' stroke-width="12"')}`);

// chalkboard
page(D, 'chalkboard', 'Chalkboard', 'Bảng đen', 2, `<rect x="160" y="560" width="30" height="180" rx="8"/>
<rect x="610" y="560" width="30" height="180" rx="8"/>
<rect x="80" y="110" width="640" height="460" rx="20"/>
<rect x="120" y="150" width="560" height="380" rx="8"/>
<path d="M200 470 L200 360 L290 290 L380 360 L380 470 Z" stroke-width="10"/>
<rect x="266" y="400" width="48" height="70" rx="6" stroke-width="10"/>
<circle cx="560" cy="250" r="50" stroke-width="10"/>
<path d="M560 176 L560 160 M560 324 L560 340 M486 250 L470 250 M634 250 L650 250" fill="none" stroke-width="9"/>
<path d="M440 470 Q500 430 560 470 Q620 430 650 470" fill="none" stroke-width="9"/>
<rect x="70" y="566" width="660" height="34" rx="10"/>
<rect x="190" y="528" width="70" height="38" rx="8"/>
<rect x="470" y="540" width="90" height="26" rx="8"/>
<rect x="580" y="540" width="70" height="26" rx="8"/>`);

// going to school
{
  const pack = `<path d="M-130 120 Q-130 70 -80 70 L80 70 Q130 70 130 120 L130 300 Q130 330 100 330 L-100 330 Q-130 330 -130 300 Z"/>`;
  const straps = `<path d="M-62 92 L-40 92 L-50 250 L-72 250 Z"/>\n<path d="M62 92 L40 92 L50 250 L72 250 Z"/>`;
  page(D, 'going-to-school', 'Going to School', 'Bé đi học', 2, tf(C.boy({ cheeks: 0, extraBack: pack, extraFront: straps, handR: [170, -4] }), 380, 236, 1.14) + `\n${sun(680, 130, 42)}\n<path d="M60 750 L740 750" fill="none" stroke-width="10"/>\n${grass(110, 750)}\n${grass(670, 750)}`);
}

// teacher and child
{
  const s = 0.9, yt = 250, yk = 370;
  const meet = [440, 560];
  const loc = (p, x0, y0) => [Math.round((p[0] - x0) / s), Math.round((p[1] - y0) / s)];
  const kidArm = tf(limb(-80, 118, ...loc(meet, 560, yk), 23), 560, yk, s);
  const kid = tf(C.boy({ handR: [168, 0], armL: { sleeve: 'none' }, armR: { sleeve: 'none' } }).replace(/<path d="M-80 118[^\n]*\n<circle[^\n]*\n/, ''), 560, yk, s);
  const teacher = tf(C.woman({ hair: C.hairGirl, legs: C.aoDaiLegs, torso: C.aoDai, handR: loc(meet, 280, yt), handL: [-20, 220], frontL: true, armL: { elbow: [-140, 250] },
    extraFront: `<path d="M-110 120 L20 150 L0 270 L-130 240 Z"/>\n<path d="M-96 140 L-114 232" fill="none" stroke-width="9"/>\n<circle cx="-20" cy="220" r="28"/>` }), 280, yt, s);
  page(D, 'teacher-and-child', 'Teacher and Child', 'Cô giáo và bé', 3, `${kidArm}\n${kid}\n${teacher}\n<path d="M60 750 L740 750" fill="none" stroke-width="10"/>`);
}

// classroom
{
  const backHairBoy = `<path d="M-102 44 C-116 -70 -62 -126 0 -126 C62 -126 116 -70 102 44 Q82 62 62 46 Q42 66 20 48 Q0 68 -20 48 Q-42 66 -62 46 Q-82 62 -102 44 Z"/>`;
  const backHairGirl = `<path d="M-104 50 C-116 -70 -62 -126 0 -126 C62 -126 116 -70 104 50 Q0 74 -104 50 Z"/>`;
  const torso = `<path d="M-64 80 C-86 84 -98 104 -100 130 L-104 300 L104 300 L100 130 C98 104 86 84 64 80 Z"/>`;
  const chair = `<rect x="-120" y="190" width="240" height="110" rx="20"/>`;
  const kidBack = (hair, extra = '', armUp = false) => `${armUp ? `${limb(70, 120, 150, -60, 24)}\n<circle cx="152" cy="-72" r="30"/>` : ''}
${torso}
<circle cx="0" cy="0" r="100"/>
${hair}
${extra}
${chair}`;
  const teacher = C.woman({ hair: C.momHair, legs: C.aoDaiLegs, torso: C.aoDai, handL: [-176, 40], handR: [140, 280] });
  const board = `<rect x="60" y="70" width="460" height="290" rx="16"/>
<rect x="90" y="100" width="400" height="230" rx="8"/>
<circle cx="200" cy="200" r="46" stroke-width="10"/>
<path d="M200 136 L200 122 M200 264 L200 278 M136 200 L122 200 M264 200 L278 200" fill="none" stroke-width="9"/>
<path d="M330 290 L330 220 M330 220 C300 200 300 160 330 150 C360 160 360 200 330 220 Z M330 260 Q300 250 290 230 M330 270 Q360 260 370 240" fill="none" stroke-width="9"/>`;
  const boyDesk = C.boy({ legs: false, handL: [-70, 220], handR: [150, -40], frontL: true, armL: { sleeve: 'none' }, armR: { sleeve: 'none' } });
  const girlDesk = C.girl({ long: false, handL: [-70, 220], handR: [70, 220], frontL: true, frontR: true, armL: { sleeve: 'none' }, armR: { sleeve: 'none' } });
  page(D, 'classroom', 'Classroom', 'Lớp học', 3, `${board}
${tf(teacher, 660, 150, 0.6)}
${tf(boyDesk, 230, 500, 0.7)}
${tf(girlDesk.split('\n').filter(l => !l.includes('cy="398"') && !l.includes('y="290"')).join('\n'), 540, 500, 0.7)}
<rect x="90" y="640" width="290" height="40" rx="10"/>
<rect x="110" y="680" width="250" height="70" rx="6"/>
<rect x="400" y="640" width="290" height="40" rx="10"/>
<rect x="420" y="680" width="250" height="70" rx="6"/>`);
}

// playground
{
  const frame = `${limb(70, 720, 110, 262, 14)}
${limb(150, 720, 110, 262, 14)}
${limb(330, 720, 370, 262, 14)}
${limb(410, 720, 370, 262, 14)}
<rect x="80" y="244" width="320" height="34" rx="12"/>`;
  const swingKid = C.boy({ cheeks: 0, legs: true, handL: [-110, 150], handR: [110, 150], armL: { sleeve: 'none' }, armR: { sleeve: 'none' } });
  const ropes = `<path d="M160 278 L160 590 M320 278 L320 590" fill="none" stroke-width="9"/>`;
  const seat = `<rect x="130" y="590" width="220" height="30" rx="10"/>`;
  const slide = `<path d="M500 720 L520 330 M590 720 L610 330" fill="none" stroke-width="16"/>
<path d="M512 590 L596 590 M516 460 L602 460" fill="none" stroke-width="12"/>
<rect x="490" y="306" width="150" height="34" rx="10"/>
<path d="M630 306 C690 306 700 380 712 480 C722 580 736 650 770 672 L770 712 L734 712 C700 680 680 600 670 490 C660 400 650 344 630 340 Z"/>`;
  page(D, 'playground', 'Playground', 'Sân chơi', 3, `${sun(640, 130, 40)}
${frame}
${ropes}
${tf(swingKid, 240, 344, 0.7)}
${seat}
${slide}
<path d="M30 720 L770 720" fill="none" stroke-width="10"/>
${grass(450, 720)}`);
}

// lunch time
{
  const kid = C.girl({ long: true, cheeks: 0, handL: [-100, 236], handR: [150, 130], frontL: true, armL: { elbow: [-150, 220] } });
  const spoon = `${limb(150, 120, 150, 10, 10)}\n<ellipse cx="150" cy="-14" rx="26" ry="34"/>\n<circle cx="150" cy="130" r="28"/>`;
  page(D, 'lunch-time', 'Lunch Time', 'Giờ ăn trưa', 2, `${tf(kid.split('\n').filter(l => !l.includes('cy="398"')).join('\n') + '\n' + spoon, 380, 290, 1.04)}
<rect x="50" y="560" width="700" height="44" rx="14"/>
<rect x="90" y="604" width="620" height="100" rx="8"/>
<rect x="110" y="704" width="44" height="46" rx="10"/>
<rect x="646" y="704" width="44" height="46" rx="10"/>
<path d="M290 500 Q290 440 340 450 Q370 420 400 440 Q430 420 460 450 Q510 440 510 500 Z"/>
<path d="M270 500 L530 500 Q520 580 400 580 Q280 580 270 500 Z"/>
<path d="M590 470 L680 470 L670 562 L600 562 Z"/>`);
}

// nap time
{
  const kidHead = `<circle cx="0" cy="0" r="100"/>\n${C.hairGirl}\n${face({ cheeks: 21, eyes: 'closed', mouth: 'smile' })}`;
  page(D, 'nap-time', 'Nap Time', 'Giờ ngủ trưa', 2, `<rect x="60" y="330" width="60" height="390" rx="20"/>
<rect x="680" y="430" width="60" height="290" rx="20"/>
<rect x="90" y="520" width="620" height="110" rx="16"/>
<path d="M130 520 Q120 430 170 420 L330 420 Q380 430 370 520 Z"/>
${tf(kidHead, 260, 430, 0.9)}
<path d="M330 500 Q380 440 460 450 L700 450 Q716 450 716 466 L716 600 L320 600 Q300 560 330 500 Z"/>
<path d="M336 520 Q400 490 470 500 L716 500" fill="none" stroke-width="10"/>
${star5(560, 200, 54, ' stroke-width="10"')}
${star5(680, 110, 40, ' stroke-width="10"')}`);
}
