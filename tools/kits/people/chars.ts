import { limb, face, head } from './kit.ts';
import type { Eyes, Mouth, Point } from './kit.ts';

type Sleeve = 'short' | 'long' | 'none';

/** Arm shape: limb radius r, hand radius, sleeve style, drawn in front of the torso, optional elbow. */
interface ArmOptions {
  r?: number;
  hand?: number;
  sleeve?: Sleeve;
  front?: boolean;
  elbow?: Point | null;
}

/** An arm as snippets drawn behind and in front of the torso; one of them is empty. */
interface ArmSnippets {
  behind: string;
  front: string;
}

/** Face, hands (hand centers in local units) and arms shared by every character. */
interface FigureOptions {
  cheeks?: number;
  mouth?: Mouth;
  eyes?: Eyes;
  handL?: Point;
  handR?: Point;
  armL?: ArmOptions;
  armR?: ArmOptions;
  top?: string;
}

/** A standing character: arms in front of the torso, extra snippets behind and in front of the body. */
interface StandingOptions extends FigureOptions {
  frontL?: boolean;
  frontR?: boolean;
  extraBack?: string;
  extraFront?: string;
}

interface BoyOptions extends StandingOptions {
  legs?: boolean;
  hair?: string;
}

interface GirlOptions extends StandingOptions {
  arms?: boolean;
  long?: boolean;
  bow?: boolean;
}

/** An adult: torso and legs snippets replace the defaults; faceTop replaces the face. */
interface AdultOptions extends StandingOptions {
  sleeve?: Sleeve;
  torso?: string;
  legs?: string;
  hair?: string;
  faceTop?: string;
}

interface WomanOptions extends AdultOptions {
  hairBack?: string;
}

interface SeatedKidOptions extends FigureOptions {
  hair?: string;
  shirt?: string;
}

// arms: sh = shoulder [x,y], to = hand center [x,y]; sleeve 'short' | 'long' | 'none'
// returns { behind, front } snippets; arm.front=true puts the whole arm in front of the torso
function arm(sh: Point, to: Point, { r = 25, hand = 29, sleeve = 'short', front = false, elbow = null }: ArmOptions = {}): ArmSnippets {
  if (elbow) return bentArm(sh, elbow, to, { r, hand, sleeve, front });
  const [x1, y1] = sh, [x2, y2] = to;
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
  const ex = x2 - ux * hand * 0.5, ey = y2 - uy * hand * 0.5;
  const t = sleeve === 'short' ? 0.6 : 0;
  const cx = x1 + (ex - x1) * t, cy = y1 + (ey - y1) * t;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const cuff = t ? `\n<path d="M${r1(cx + nx * r)} ${r1(cy + ny * r)} Q${r1(cx + ux * 8)} ${r1(cy + uy * 8)} ${r1(cx - nx * r)} ${r1(cy - ny * r)}" fill="none" stroke-width="10"/>` : '';
  const snip = `${limb(x1, y1, ex, ey, r)}${cuff}\n<circle cx="${x2}" cy="${y2}" r="${hand}"/>`;
  return front ? { behind: '', front: snip } : { behind: snip, front: '' };
}
// bent arm: dark wide stroke + white narrower stroke along shoulder-elbow-hand, then the hand
function bentArm(sh: Point, el: Point, to: Point, { r = 25, hand = 29, sleeve = 'short', front = false }: ArmOptions = {}): ArmSnippets {
  const [x2, y2] = to, [xe, ye] = el;
  const L = Math.hypot(x2 - xe, y2 - ye), ux = (x2 - xe) / L, uy = (y2 - ye) / L;
  const ex = x2 - ux * hand * 0.5, ey = y2 - uy * hand * 0.5;
  const d = `M${sh[0]} ${sh[1]} L${xe} ${ye} L${Math.round(ex)} ${Math.round(ey)}`;
  let cuff = '';
  if (sleeve === 'short') {
    const L1 = Math.hypot(xe - sh[0], ye - sh[1]), vx = (xe - sh[0]) / L1, vy = (ye - sh[1]) / L1;
    const cx = sh[0] + vx * L1 * 0.62, cy = sh[1] + vy * L1 * 0.62, nx = -vy, ny = vx, R = (v: number) => Math.round(v);
    cuff = `\n<path d="M${R(cx + nx * r)} ${R(cy + ny * r)} Q${R(cx + vx * 8)} ${R(cy + vy * 8)} ${R(cx - nx * r)} ${R(cy - ny * r)}" fill="none" stroke-width="10"/>`;
  }
  const snip = `<path d="${d}" fill="none" stroke-width="${2 * r + 12}"/>\n<path d="${d}" fill="none" stroke="#fff" stroke-width="${2 * r - 12}"/>${cuff}\n<circle cx="${x2}" cy="${y2}" r="${hand}"/>`;
  return front ? { behind: '', front: snip } : { behind: snip, front: '' };
}
const join = (...p: Array<string | undefined>) => p.filter(Boolean).join('\n');

export const hairBoy = `<path d="M-99 15 C-120 -80 -66 -132 0 -132 C66 -132 120 -80 99 15 A100 100 0 0 0 92.5 -38 Q74 -30 64 -60 Q46 -30 24 -62 Q6 -32 -18 -62 Q-38 -30 -56 -58 Q-72 -30 -92.5 -38 A100 100 0 0 0 -99 15 Z"/>`;
export const hairGirl = `<path d="M-71.4 70 A100 100 0 0 1 -95.4 -30 Q-64 -6 -32 -36 Q0 -8 32 -36 Q64 -6 95.4 -30 A100 100 0 0 1 71.4 70 Q96 86 120 66 C140 -30 100 -126 0 -126 C-100 -126 -140 -30 -120 66 Q-96 86 -71.4 70 Z"/>`;
const hairDad = `<path d="M-99 15 C-116 -76 -64 -124 0 -124 C64 -124 116 -76 99 15 A100 100 0 0 0 95 -31 C78 -40 56 -56 44 -80 C14 -46 -50 -32 -95 -31 A100 100 0 0 0 -99 15 Z"/>`;
const bowAt = (x: number, y: number) => `<path d="M${x - 54} ${y - 40} Q${x - 24} ${y - 18} ${x} ${y - 18} Q${x + 24} ${y - 20} ${x + 50} ${y - 46} Q${x + 66} ${y} ${x + 56} ${y + 32} Q${x + 24} ${y + 12} ${x} ${y + 16} Q${x - 24} ${y + 14} ${x - 50} ${y + 38} Q${x - 66} ${y} ${x - 54} ${y - 40} Z" stroke-width="10"/>`;

const KSH = 84, ASH = 94;
// ---------- kids (feet bottom ~416) ----------
export function boy({ cheeks = 0, mouth = 'smile', eyes = 'open', handL = [-142, 236], handR = [142, 236], frontL = false, frontR = false, armL = {}, armR = {}, legs = true, extraBack = '', extraFront = '', hair = hairBoy, top = '' }: BoyOptions = {}): string {
  const L = arm([-KSH, 112], handL, { front: frontL, ...armL }), R = arm([KSH, 112], handR, { front: frontR, ...armR });
  return join(extraBack, L.behind, R.behind,
    legs ? `<rect x="-64" y="300" width="46" height="80" rx="10"/>
<rect x="18" y="300" width="46" height="80" rx="10"/>
<ellipse cx="-50" cy="394" rx="38" ry="23"/>
<ellipse cx="50" cy="394" rx="38" ry="23"/>` : '',
    `<path d="M-60 86 C-82 88 -92 104 -94 130 L-96 262 Q-96 274 -84 274 L84 274 Q96 274 96 262 L94 130 C92 104 82 88 60 86 Z"/>`,
    legs ? `<path d="M-96 256 L96 256 L102 318 Q102 326 94 326 L14 326 Q8 326 6 318 L0 290 L-6 318 Q-8 326 -14 326 L-94 326 Q-102 326 -102 318 Z"/>` : '',
    L.front, R.front, extraFront, head, hair, face({ cheeks, mouth, eyes }), top);
}

export function girl({ arms = true, long = false, cheeks = 0, mouth = 'smile', eyes = 'open', handL = [-146, 236], handR = [146, 236], frontL = false, frontR = false, armL = {}, armR = {}, bow = true, extraBack = '', extraFront = '', top = '' }: GirlOptions = {}): string {
  const o: ArmOptions = { r: 23, hand: 28, sleeve: 'short' };
  const L = arm([-80, 118], handL, { ...o, front: frontL, ...armL }), R = arm([80, 118], handR, { ...o, front: frontR, ...armR });
  return join(extraBack, arms ? L.behind : '', arms ? R.behind : '',
    long ? `<ellipse cx="-40" cy="398" rx="40" ry="22"/>
<ellipse cx="40" cy="398" rx="40" ry="22"/>
<path d="M-58 86 C-80 88 -88 104 -90 126 L-122 370 Q-124 386 -106 386 L106 386 Q124 386 122 370 L90 126 C88 104 80 88 58 86 Z"/>` : `<rect x="-62" y="290" width="44" height="96" rx="10"/>
<rect x="18" y="290" width="44" height="96" rx="10"/>
<ellipse cx="-52" cy="398" rx="34" ry="22"/>
<ellipse cx="52" cy="398" rx="34" ry="22"/>
<path d="M-58 86 C-80 88 -88 104 -90 126 L-114 306 Q-116 320 -100 320 L100 320 Q116 320 114 306 L90 126 C88 104 80 88 58 86 Z"/>`,
    L.front, R.front, extraFront, head, hairGirl, bow ? bowAt(70, -100) : '', face({ cheeks, mouth, eyes }), top);
}

export function baby({ cheeks = 0 }: { cheeks?: number } = {}): string {
  return `
<ellipse cx="-74" cy="236" rx="46" ry="34" transform="rotate(-20 -74 236)"/>
<ellipse cx="74" cy="236" rx="46" ry="34" transform="rotate(20 74 236)"/>
${limb(-70, 120, -122, 176, 24)}
${limb(70, 120, 122, 176, 24)}
<circle cx="-130" cy="182" r="28"/>
<circle cx="130" cy="182" r="28"/>
<path d="M-70 90 C-104 110 -112 170 -104 210 C-96 250 -50 262 0 262 C50 262 96 250 104 210 C112 170 104 110 70 90 Z"/>
${head}
<path d="M-6 -99 C-30 -128 4 -156 26 -132 C38 -116 20 -100 6 -112" fill="none" stroke-width="10"/>
${face({ cheeks, mouth: 'open' })}`;
}

// ---------- adults (feet bottom ~536) ----------
const pants = `<path d="M-106 300 L106 300 L104 494 Q104 504 94 504 L-94 504 Q-104 504 -104 494 Z"/>\n<path d="M0 384 L0 470" fill="none" stroke-width="10"/>`;
const bigShoes = `<ellipse cx="-60" cy="512" rx="46" ry="24"/>
<ellipse cx="60" cy="512" rx="46" ry="24"/>`;
export function man({ cheeks = 0, mouth = 'smile', eyes = 'open', handL = [-150, 282], handR = [150, 282], frontL = false, frontR = false, armL = {}, armR = {}, sleeve = 'none', torso, legs, extraBack = '', extraFront = '', hair = hairDad, faceTop = '', top = '' }: AdultOptions = {}): string {
  const o: ArmOptions = { r: 26, hand: 31, sleeve };
  const L = arm([-ASH, 118], handL, { ...o, front: frontL, ...armL }), R = arm([ASH, 118], handR, { ...o, front: frontR, ...armR });
  return join(extraBack, L.behind, R.behind, legs ?? `${bigShoes}\n${pants}`,
    torso ?? `<path d="M-66 86 C-96 88 -108 106 -110 134 L-112 318 L112 318 L110 134 C108 106 96 88 66 86 Z"/>`,
    L.front, R.front, extraFront, head, hair, faceTop || face({ cheeks, mouth, eyes }), top);
}

export const dad = ({ collar = true, ...o }: AdultOptions & { collar?: boolean } = {}): string => man({
  extraFront: collar ? `<path d="M-40 92 L0 132 L40 92" fill="none" stroke-width="9"/>\n<path d="M-14 112 L14 112 L10 136 L26 250 L0 280 L-26 250 L-10 136 Z" stroke-width="10"/>` : `<path d="M-36 92 L0 128 L36 92" fill="none" stroke-width="9"/>`, ...o });

export function grandpa(o: AdultOptions = {}): string {
  return man({
    sleeve: 'long',
    extraBack: `<path d="M156 300 L156 528 Q156 540 144 540 Q132 540 132 528 L132 300 Z"/>`,
    torso: `<path d="M-66 86 C-98 88 -114 110 -118 140 C-124 200 -124 270 -114 320 L114 320 C124 270 124 200 118 140 C114 110 98 88 66 86 Z"/>
<path d="M0 104 L0 320" fill="none" stroke-width="9"/>`,
    extraFront: `<path d="M144 300 C144 236 82 230 80 276" fill="none" stroke-width="24"/>`,
    hair: `<path d="M-91.7 -40 Q-118 -50 -120 -20 Q-134 0 -118 18 Q-120 42 -93.3 36 Z"/>
<path d="M91.7 -40 Q118 -50 120 -20 Q134 0 118 18 Q120 42 93.3 36 Z"/>
<circle cx="0" cy="0" r="94" stroke="none"/>`,
    faceTop: `<path d="M-58 -30 Q-38 -44 -16 -30 M16 -30 Q38 -44 58 -30" fill="none" stroke-width="9"/>
<circle cx="-36" cy="10" r="14" fill="#222"/>
<circle cx="36" cy="10" r="14" fill="#222"/>
<circle cx="-32" cy="5" r="5" stroke="none"/>
<circle cx="40" cy="5" r="5" stroke="none"/>
<path d="M0 34 C-22 20 -64 24 -72 52 C-46 54 -22 56 0 46 C22 56 46 54 72 52 C64 24 22 20 0 34 Z" stroke-width="9"/>
<path d="M-18 70 Q0 82 18 70" fill="none" stroke-width="8"/>`, ...o });
}

export function woman({ cheeks = 0, mouth = 'smile', eyes = 'open', handL = [-156, 276], handR = [156, 276], frontL = false, frontR = false, armL = {}, armR = {}, sleeve = 'none', torso, legs, extraBack = '', extraFront = '', hairBack = '', hair = '', faceTop = '', top = '' }: WomanOptions = {}): string {
  const o: ArmOptions = { r: 23, hand: 28, sleeve };
  const L = arm([-88, 118], handL, { ...o, front: frontL, ...armL }), R = arm([88, 118], handR, { ...o, front: frontR, ...armR });
  return join(hairBack, extraBack, L.behind, R.behind, legs, torso, L.front, R.front, extraFront, head, hair, faceTop || face({ cheeks, mouth, eyes }), top);
}

// long straight hair with a side part: back piece, then cover + fringe line after head
export const momHair = `<path d="M-96 28 C-86 -34 -30 -70 26 -74 C60 -70 88 -46 97 -24 A100 100 0 0 1 80 60 C84 100 90 130 100 150 Q118 168 150 156 Q138 146 140 130 C146 60 140 -10 126 -50 C110 -110 60 -134 0 -134 C-60 -134 -110 -110 -126 -50 C-140 -10 -146 60 -140 130 Q-138 146 -150 156 Q-118 168 -100 150 C-90 130 -84 100 -80 60 A100 100 0 0 1 -96 28 Z"/>`;
export const aoDaiLegs = `<ellipse cx="-58" cy="514" rx="42" ry="22"/>
<ellipse cx="58" cy="514" rx="42" ry="22"/>
<path d="M-104 250 L104 250 L110 494 Q110 504 100 504 L-100 504 Q-110 504 -110 494 Z"/>`;
export const aoDai = `<path d="M-60 70 C-86 76 -98 104 -98 130 C-94 180 -70 206 -68 244 L-100 456 Q-102 474 -84 474 L84 474 Q102 474 100 456 L68 244 C70 206 94 180 98 130 C98 104 86 76 60 70 Z"/>`;
export const mom = (o: WomanOptions = {}): string => woman({ hair: momHair, legs: aoDaiLegs, torso: aoDai, ...o });

const grandmaHair = `<path d="M-99 14 C-106 -62 -62 -110 0 -110 C62 -110 106 -62 99 14 A100 100 0 0 0 96 -26 C80 -62 30 -64 0 -46 C-30 -64 -80 -62 -96 -26 A100 100 0 0 0 -99 14 Z"/>`;
export const glasses = (y = 14): string => `<circle cx="-40" cy="${y}" r="34" stroke-width="8"/>
<circle cx="40" cy="${y}" r="34" stroke-width="8"/>
<path d="M-6 ${y - 4} Q0 ${y - 10} 6 ${y - 4}" fill="none" stroke-width="8"/>
<circle cx="-40" cy="${y}" r="12" fill="#222"/>
<circle cx="40" cy="${y}" r="12" fill="#222"/>
<circle cx="-36" cy="${y - 4}" r="4" stroke="none"/>
<circle cx="44" cy="${y - 4}" r="4" stroke="none"/>`;
export function grandma(o: WomanOptions = {}): string {
  return woman({
    hairBack: `<circle cx="0" cy="-122" r="46"/>`,
    legs: `<ellipse cx="-58" cy="514" rx="42" ry="22"/>
<ellipse cx="58" cy="514" rx="42" ry="22"/>
<path d="M-100 300 L100 300 L106 494 Q106 504 96 504 L-96 504 Q-106 504 -106 494 Z"/>\n<path d="M0 400 L0 476" fill="none" stroke-width="10"/>`,
    torso: `<path d="M-60 86 C-92 88 -104 106 -106 132 L-116 336 Q-116 346 -104 346 L104 346 Q116 346 116 336 L106 132 C104 106 92 88 60 86 Z"/>
<path d="M0 100 L0 346" fill="none" stroke-width="9"/>`,
    hair: grandmaHair,
    faceTop: `${glasses()}\n<path d="M-20 56 Q0 72 20 56" fill="none" stroke-width="8"/>`, ...o });
}

// conical hat (non la) sitting on a head, local units
export const nonLa = `<path d="M0 -206 L-168 -60 A168 34 0 0 0 168 -60 Z"/>
<path d="M-84 -133 Q0 -118 84 -133" fill="none" stroke-width="8"/>`;

// seated kid, cross-legged, local: head center 0,0, seat bottom ~330
export function seatedKid({ cheeks = 0, mouth = 'smile', eyes = 'open', hair = hairBoy, handL = [-118, 262], handR = [118, 262], armL = {}, armR = {}, top = '', shirt }: SeatedKidOptions = {}): string {
  const L = arm([-KSH, 112], handL, { sleeve: 'none', ...armL }), R = arm([KSH, 112], handR, { sleeve: 'none', ...armR });
  return join(L.behind, R.behind,
    shirt ?? `<path d="M-60 86 C-82 88 -92 104 -94 130 L-100 262 L100 262 L94 130 C92 104 82 88 60 86 Z"/>`,
    `<path d="M-160 292 C-160 236 -60 232 0 246 C60 232 160 236 160 292 C160 334 60 336 0 320 C-60 336 -160 334 -160 292 Z"/>
<path d="M-26 300 Q0 284 26 300" fill="none" stroke-width="9"/>`,
    L.front, R.front, head, hair, face({ cheeks, mouth, eyes }), top);
}
