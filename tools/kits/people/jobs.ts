import { tf, page, limb } from './kit.ts';
import * as C from './chars.ts';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../../../pages/jobs', import.meta.url));
const R = (v: number) => Math.round(v * 10) / 10;
const star5 = (cx: number, cy: number, Ro: number, extra = '') => {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? Ro * 0.45 : Ro; p.push(`${R(cx + Math.cos(a) * r)},${R(cy + Math.sin(a) * r)}`); }
  return `<polygon points="${p.join(' ')}"${extra}/>`;
};
const heart = (x: number, y: number, k: number, extra = ' stroke-width="9"') => `<path d="M${x} ${y + 26 * k} C${x - 30 * k} ${y + 4 * k} ${x - 38 * k} ${y - 12 * k} ${x - 28 * k} ${y - 24 * k} C${x - 18 * k} ${y - 34 * k} ${x - 4 * k} ${y - 30 * k} ${x} ${y - 18 * k} C${x + 4 * k} ${y - 30 * k} ${x + 18 * k} ${y - 34 * k} ${x + 28 * k} ${y - 24 * k} C${x + 38 * k} ${y - 12 * k} ${x + 30 * k} ${y + 4 * k} ${x} ${y + 26 * k} Z"${extra}/>`;
const manTorso = `<path d="M-66 86 C-96 88 -108 106 -110 134 L-112 318 L112 318 L110 134 C108 106 96 88 66 86 Z"/>`;
const coat = (bottom: number) => `<path d="M-66 86 C-96 88 -108 106 -110 134 L-118 ${bottom - 10} Q-118 ${bottom} -108 ${bottom} L108 ${bottom} Q118 ${bottom} 118 ${bottom - 10} L110 134 C108 106 96 88 66 86 Z"/>`;
const womanPantsLegs = `<ellipse cx="-58" cy="514" rx="42" ry="22"/>
<ellipse cx="58" cy="514" rx="42" ry="22"/>
<path d="M-100 300 L100 300 L106 494 Q106 504 96 504 L-96 504 Q-106 504 -106 494 Z"/>
<path d="M0 400 L0 476" fill="none" stroke-width="10"/>`;
const womanTop = (bottom = 330) => `<path d="M-60 86 C-90 88 -102 106 -104 132 L-110 ${bottom - 10} Q-110 ${bottom} -100 ${bottom} L100 ${bottom} Q110 ${bottom} 110 ${bottom - 10} L104 132 C102 106 90 88 60 86 Z"/>`;
const bobHair = C.hairGirl;
const X = 400;

// doctor
page(D, 'doctor', 'Doctor', 'Bác sĩ', 2, tf(C.man({
  torso: `${coat(420)}
<path d="M-34 88 L0 168 L34 88 Z"/>
<path d="M0 168 L0 420" fill="none" stroke-width="10"/>
<rect x="38" y="292" width="52" height="56" rx="8"/>
<path d="M-46 86 C-80 140 -84 200 -60 236 M46 86 C82 140 86 190 70 220" fill="none" stroke-width="10"/>
<circle cx="-56" cy="256" r="24"/>`,
  faceTop: `${C.glasses(14)}\n<path d="M-20 56 Q0 72 20 56" fill="none" stroke-width="8"/>`,
}), X, 188, 1.03));

// nurse
page(D, 'nurse', 'Nurse', 'Y tá', 2, tf(C.woman({
  hair: C.momHair,
  legs: `<rect x="-64" y="420" width="44" height="86" rx="10"/>
<rect x="20" y="420" width="44" height="86" rx="10"/>
<ellipse cx="-50" cy="514" rx="42" ry="22"/>
<ellipse cx="50" cy="514" rx="42" ry="22"/>`,
  torso: `<path d="M-60 70 C-86 76 -100 104 -102 132 L-130 420 Q-132 436 -116 436 L116 436 Q132 436 130 420 L102 132 C100 104 86 76 60 70 Z"/>
<path d="M-98 300 L98 300" fill="none" stroke-width="10"/>`,
  handR: [170, 300],
  extraFront: `<path d="M150 270 Q170 230 190 270" fill="none" stroke-width="14"/>
<rect x="110" y="270" width="124" height="96" rx="14"/>
${heart(172, 318, 1.1)}`,
  top: `<path d="M-74 -104 L74 -104 L60 -160 L-60 -160 Z"/>\n${heart(0, -132, 0.62)}`,
}).replace(/<circle cx="170" cy="300" r="28"\/>/, ''), X, 200, 1.0) + '\n' + tf('<circle cx="170" cy="270" r="28"/>', X, 200, 1.0));

// police officer
page(D, 'police-officer', 'Police Officer', 'Chú công an', 2, tf(C.man({
  torso: `${manTorso}
<path d="M-40 92 L0 132 L40 92" fill="none" stroke-width="9"/>
<rect x="-112" y="282" width="224" height="36"/>`,
  handR: [176, 10],
  extraBack: `${limb(176, 10, 214, -150, 15)}\n<path d="M184 -40 L214 -34 M192 -90 L222 -84" fill="none" stroke-width="10"/>`,
  top: `<path d="M-128 -70 C-140 -118 -76 -150 0 -150 C76 -150 140 -118 128 -70 Z"/>
<rect x="-104" y="-80" width="208" height="42" rx="10"/>
<path d="M-98 -40 L98 -40 Q92 -10 0 -8 Q-92 -10 -98 -40 Z"/>
${star5(0, -110, 30, ' stroke-width="9"')}`,
}), X, 214, 0.98));

// soldier
page(D, 'soldier', 'Soldier', 'Chú bộ đội', 2, tf(C.man({
  torso: `${manTorso}
<path d="M-40 92 L0 132 L40 92" fill="none" stroke-width="9"/>
<rect x="-86" y="150" width="60" height="64" rx="8"/>
<rect x="26" y="150" width="60" height="64" rx="8"/>
<rect x="-112" y="282" width="224" height="36"/>`,
  handR: [96, -40], armR: { elbow: [196, 70] },
  top: `<path d="M-112 -46 C-118 -176 118 -176 112 -46 Z"/>
<path d="M-150 -40 Q0 -72 150 -40 Q160 -20 140 -16 Q0 -42 -140 -16 Q-160 -20 -150 -40 Z"/>
${star5(0, -102, 32, ' stroke-width="9"')}
<circle cx="96" cy="-40" r="31"/>`,
}), X, 222, 0.98));

// firefighter
page(D, 'firefighter', 'Firefighter', 'Lính cứu hỏa', 3, tf(C.man({
  legs: `<rect x="-104" y="440" width="94" height="80" rx="14"/>
<rect x="10" y="440" width="94" height="80" rx="14"/>
<path d="M-106 400 L106 400 L104 450 L-104 450 Z"/>`,
  torso: `${coat(410)}
<path d="M-115 300 L115 300 M-117 340 L117 340" fill="none" stroke-width="10"/>
<path d="M0 100 L0 300" fill="none" stroke-width="10"/>`,
  handR: [130, 230], frontR: true, armR: { elbow: [170, 250] },
  handL: [-60, 250], frontL: true, armL: { elbow: [-150, 260] },
  extraFront: `<path d="M-60 250 C-150 330 -210 420 -180 530" fill="none" stroke-width="44"/>
<path d="M-60 250 C-150 330 -210 420 -180 530" fill="none" stroke="#fff" stroke-width="20"/>
<path d="M-70 226 L110 130 L134 172 L-44 270 Z"/>
<path d="M110 130 L176 84 L204 136 L134 172 Z"/>
<circle cx="-60" cy="250" r="31"/>
<circle cx="130" cy="230" r="31"/>`,
  top: `<path d="M-108 -50 C-114 -176 114 -176 108 -50 Z"/>
<path d="M-150 -46 Q0 -74 150 -46 Q164 -24 146 -16 Q0 -44 -146 -16 Q-164 -24 -150 -46 Z"/>
<path d="M-34 -150 L34 -150 L38 -80 Q0 -62 -38 -80 Z"/>`,
}) + `\n<path d="M230 40 C210 70 214 96 236 98 C258 96 258 66 230 40 Z"/>\n<path d="M290 -20 C270 10 274 36 296 38 C318 36 318 6 290 -20 Z"/>\n<path d="M300 90 C280 120 284 146 306 148 C328 146 328 116 300 90 Z"/>`, X - 20, 220, 0.96));

// farmer
page(D, 'farmer', 'Farmer', 'Bác nông dân', 2, tf(C.man({
  legs: `<ellipse cx="-62" cy="516" rx="40" ry="20"/>
<ellipse cx="62" cy="516" rx="40" ry="20"/>
<rect x="-86" y="420" width="46" height="90" rx="12"/>
<rect x="40" y="420" width="46" height="90" rx="12"/>
<path d="M-106 300 L106 300 L106 420 Q106 432 94 432 L-94 432 Q-106 432 -106 420 Z"/>
<path d="M0 360 L0 412" fill="none" stroke-width="10"/>`,
  torso: `<path d="M-66 86 C-96 88 -110 106 -114 134 L-122 330 Q-122 340 -112 340 L112 340 Q122 340 122 330 L114 134 C110 106 96 88 66 86 Z"/>
<path d="M0 100 L0 340" fill="none" stroke-width="9"/>`,
  handR: [112, 170], frontR: true, armR: { elbow: [176, 290] },
  extraBack: `<path d="M196 -96 L262 -70 L300 40 L246 44 Z"/>`,
  extraFront: `${limb(20, 330, 222, -88, 14)}\n<circle cx="112" cy="170" r="31"/>`,
  top: C.nonLa,
}) + `\n<path d="M-250 540 Q-262 500 -286 476 M-250 540 Q-250 496 -240 466 M-250 540 Q-232 506 -206 490 M250 540 Q238 500 214 476 M250 540 Q250 496 260 466 M250 540 Q268 506 294 490" fill="none" stroke-width="9"/>\n<path d="M-330 540 L330 540" fill="none" stroke-width="10"/>`, X - 10, 214, 0.98));

// chef
page(D, 'chef', 'Chef', 'Đầu bếp', 2, tf(C.woman({
  hair: bobHair,
  legs: womanPantsLegs,
  torso: `${womanTop(330)}
<circle cx="-30" cy="170" r="8" fill="#222"/><circle cx="30" cy="170" r="8" fill="#222"/>
<circle cx="-30" cy="290" r="8" fill="#222"/><circle cx="30" cy="290" r="8" fill="#222"/>`,
  handL: [-96, 236], handR: [96, 236], frontL: true, frontR: true, armL: { elbow: [-150, 250] }, armR: { elbow: [150, 250] },
  extraFront: `<path d="M-42 92 L0 150 L42 92 Z"/>`,
  top: `<path d="M-84 -112 C-150 -112 -150 -210 -80 -206 C-70 -268 70 -268 80 -206 C150 -210 150 -112 84 -112 Z"/>
<rect x="-90" y="-124" width="180" height="46" rx="12"/>`,
}) + `
<path d="M-130 200 L130 200 Q120 300 0 300 Q-120 300 -130 200 Z"/>
<path d="M40 214 L150 120 M66 222 L170 140" fill="none" stroke-width="10"/>
<circle cx="-96" cy="236" r="28"/>\n<circle cx="96" cy="236" r="28"/>`, X, 270, 0.92));

// teacher
page(D, 'teacher', 'Teacher', 'Cô giáo', 2, tf(C.woman({
  hair: bobHair, legs: C.aoDaiLegs, torso: C.aoDai,
  handL: [-60, 230], handR: [60, 250], frontL: true, frontR: true, armL: { elbow: [-140, 240] }, armR: { elbow: [140, 260] },
  extraFront: `<path d="M-90 140 L70 120 L90 270 L-70 290 Z"/>
<path d="M-74 158 L-58 282" fill="none" stroke-width="9"/>
<circle cx="-60" cy="230" r="28"/>\n<circle cx="60" cy="250" r="28"/>`,
}), X, 196, 1.02));

// builder
page(D, 'builder', 'Builder', 'Thợ xây', 3, tf(C.man({
  torso: `${manTorso}
<path d="M-62 88 C-94 90 -108 106 -110 134 L-112 318 L-28 318 L-28 110 Z"/>
<path d="M62 88 C94 90 108 106 110 134 L112 318 L28 318 L28 110 Z"/>
<path d="M-111 230 L-28 230 M-111 262 L-28 262 M28 230 L111 230 M28 262 L111 262" fill="none" stroke-width="10"/>`,
  handR: [150, 230],
  extraBack: `${limb(150, 240, 150, 60, 16)}\n<rect x="96" y="22" width="120" height="54" rx="12"/>`,
  extraFront: `<rect x="-300" y="452" width="120" height="58" rx="8"/>
<rect x="-174" y="452" width="80" height="58" rx="8"/>
<rect x="-262" y="388" width="120" height="58" rx="8"/>`,
  top: `<path d="M-112 -40 C-116 -176 116 -176 112 -40 Z"/>
<rect x="-18" y="-156" width="36" height="112" rx="10"/>
<path d="M-146 -46 L146 -46 Q156 -28 140 -20 L-140 -20 Q-156 -28 -146 -46 Z"/>`,
}), X + 50, 214, 0.98));

// pilot
{
  const wings = `<path d="M0 -112 C-20 -132 -54 -130 -70 -112 C-46 -112 -22 -102 0 -94 C22 -102 46 -112 70 -112 C54 -130 20 -132 0 -112 Z" stroke-width="9"/>`;
  const plane = `<path d="M60 116 L230 116 Q262 116 262 136 Q262 156 230 156 L60 156 Q40 156 40 136 Q40 116 60 116 Z"/>
<path d="M120 136 L170 136 L120 206 L96 206 Z"/>
<path d="M60 120 L40 70 L70 70 L100 118 Z"/>
<circle cx="210" cy="134" r="10" fill="#222"/>\n<circle cx="180" cy="134" r="10" fill="#222"/>`;
  page(D, 'pilot', 'Pilot', 'Phi công', 3, `${plane}\n` + tf(C.woman({
    hair: bobHair, legs: womanPantsLegs,
    torso: `${womanTop(330)}
<path d="M-40 92 L0 140 L40 92" fill="none" stroke-width="9"/>
<path d="M-12 112 L12 112 L22 230 L0 254 L-22 230 Z" stroke-width="10"/>
<circle cx="-50" cy="210" r="8" fill="#222"/>\n<circle cx="-50" cy="280" r="8" fill="#222"/>\n<circle cx="50" cy="210" r="8" fill="#222"/>\n<circle cx="50" cy="280" r="8" fill="#222"/>`,
    handR: [176, 10],
    top: `<path d="M-128 -70 C-140 -118 -76 -150 0 -150 C76 -150 140 -118 128 -70 Z"/>
<rect x="-104" y="-80" width="208" height="42" rx="10"/>
<path d="M-98 -40 L98 -40 Q92 -10 0 -8 Q-92 -10 -98 -40 Z"/>
${wings}`,
  }), X + 40, 222, 0.98));
}

// postal worker
page(D, 'postal-worker', 'Postal Worker', 'Người đưa thư', 2, tf(C.man({
  torso: `${manTorso}
<path d="M-80 96 L-52 84 L112 286 L96 310 Z"/>
<rect x="50" y="250" width="130" height="110" rx="14"/>
<path d="M50 300 Q115 320 180 300" fill="none" stroke-width="10"/>`,
  handR: [176, 10],
  extraFront: `<rect x="120" y="-90" width="150" height="100" rx="8"/>
<path d="M124 -86 L195 -30 L266 -86" fill="none" stroke-width="10"/>
<circle cx="176" cy="10" r="31"/>`,
  top: `<path d="M-108 -40 C-112 -160 112 -160 108 -40 Z"/>
<path d="M-112 -44 Q0 -16 112 -44 Q120 -22 104 -14 Q0 12 -104 -14 Q-120 -22 -112 -44 Z"/>`,
}), X - 30, 214, 0.98));

// painter
{
  const easel = `<path d="M560 330 L500 740 M640 330 L700 740 M600 330 L600 720" fill="none" stroke-width="16"/>
<rect x="470" y="190" width="260" height="230" rx="8"/>
<rect x="460" y="420" width="280" height="30" rx="8"/>
<circle cx="600" cy="300" r="50"/>
<path d="M600 222 L600 236 M600 364 L600 378 M522 300 L536 300 M664 300 L678 300 M545 245 L555 255 M645 345 L655 355 M655 245 L645 255 M555 345 L545 355" fill="none" stroke-width="9"/>`;
  const palette = `<path d="M-250 170 C-300 220 -270 320 -180 316 C-130 312 -110 280 -140 264 C-164 252 -156 226 -126 222 C-96 170 -190 130 -250 170 Z"/>
<circle cx="-226" cy="206" r="22"/>\n<circle cx="-236" cy="270" r="22"/>\n<circle cx="-176" cy="190" r="20"/>`;
  page(D, 'painter', 'Painter', 'Họa sĩ', 3, `${easel}\n` + tf(C.woman({
    hair: C.momHair, legs: womanPantsLegs,
    torso: `${womanTop(380)}
<path d="M-30 96 L0 130 L30 96" fill="none" stroke-width="9"/>`,
    handL: [-170, 280], frontL: true,
    handR: [150, 120], armR: { elbow: [180, 240] },
    extraBack: `${limb(150, 120, 230, 30, 10)}\n<path d="M230 30 L262 -8 Q272 6 252 40 Z" stroke-width="10"/>`,
    extraFront: `${palette}\n<circle cx="-170" cy="280" r="27"/>`,
    top: `<path d="M-124 -82 C-140 -156 110 -176 132 -96 Q10 -60 -124 -82 Z"/>
<path d="M6 -150 L14 -174" fill="none" stroke-width="12"/>`,
  }), 260, 222, 0.94));
}
