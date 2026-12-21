// Character kit: parts in local units (head center 0,0, head radius 100), placed with tf().
import { writeFileSync, mkdirSync } from 'node:fs';

/** A point [x, y] in local or page units. */
export type Point = [x: number, y: number];

const f = (n: number): string => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? '0' : String(v); };

function tfPath(d: string, X: (x: number) => number, Y: (y: number) => number, s: number, flip: boolean): string {
  const tok = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  let out: string[] = [], i = 0, cmd = '';
  const num = () => Number(tok[i++]);
  const isNum = (t: string | undefined) => t !== undefined && !/[A-Za-z]/.test(t);
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i] ?? '')) { cmd = tok[i++] ?? ''; out.push(cmd); if (/[Zz]/.test(cmd)) continue; }
    const abs = cmd === cmd.toUpperCase();
    const C = cmd.toUpperCase();
    const pt = () => { const x = num(), y = num(); return abs ? `${f(X(x))} ${f(Y(y))}` : `${f((flip ? -x : x) * s)} ${f(y * s)}`; };
    do {
      if ('MLT'.includes(C)) out.push(pt());
      else if (C === 'H') { const x = num(); out.push(abs ? f(X(x)) : f((flip ? -x : x) * s)); }
      else if (C === 'V') { const y = num(); out.push(abs ? f(Y(y)) : f(y * s)); }
      else if (C === 'C') out.push(pt(), pt(), pt());
      else if ('SQ'.includes(C)) out.push(pt(), pt());
      else if (C === 'A') {
        const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
        out.push(`${f(rx * s)} ${f(ry * s)} ${f(flip ? -rot : rot)} ${large} ${flip ? 1 - sweep : sweep}`, pt());
      }
    } while (isNum(tok[i]));
  }
  return out.join(' ').replace(/([A-Za-z]) /g, '$1').replace(/ ([A-Za-z])/g, ' $1');
}

// Places a snippet of SVG elements written in local units: scales by s around the origin, mirrors left to
// right when flip is set, then moves the origin to (x0, y0). One element per line in the result.
export function tf(snippet: string, x0 = 0, y0 = 0, s = 1, flip = false): string {
  const X = (x: number) => x0 + s * (flip ? -x : x), Y = (y: number) => y0 + s * y;
  return snippet.trim().replace(/\/></g, '/>\n<').split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const m = line.match(/^<(\w+)(.*?)\/>$/);
    if (!m) return line;
    const [, tag, rest] = m;
    const a: Record<string, string> = {}; const order: string[] = [];
    for (const [, k = '', v = ''] of (rest ?? '').matchAll(/([\w-]+)="([^"]*)"/g)) { a[k] = v; order.push(k); }
    const n = (k: string) => Number(a[k] ?? 0);
    if (tag === 'circle') { a.cx = f(X(n('cx'))); a.cy = f(Y(n('cy'))); a.r = f(a.stroke === 'none' && a.fill !== '#222' ? Math.min(n('r') * s, 7) : n('r') * s); }
    if (tag === 'ellipse') { a.cx = f(X(n('cx'))); a.cy = f(Y(n('cy'))); a.rx = f(n('rx') * s); a.ry = f(n('ry') * s); }
    if (tag === 'rect') {
      const x = flip ? X(n('x') + n('width')) : X(n('x'));
      a.x = f(x); a.y = f(Y(n('y'))); a.width = f(n('width') * s); a.height = f(n('height') * s);
      if (a.rx) a.rx = f(n('rx') * s); if (a.ry) a.ry = f(n('ry') * s);
    }
    if (tag === 'line') { a.x1 = f(X(n('x1'))); a.y1 = f(Y(n('y1'))); a.x2 = f(X(n('x2'))); a.y2 = f(Y(n('y2'))); }
    if (tag === 'polygon' || tag === 'polyline') {
      const p = (a.points ?? '').trim().split(/[\s,]+/).map(Number);
      const q: string[] = []; for (let k = 0; k < p.length; k += 2) q.push(`${f(X(p[k] ?? NaN))},${f(Y(p[k + 1] ?? NaN))}`);
      a.points = q.join(' ');
    }
    if (tag === 'path') a.d = tfPath(a.d ?? '', X, Y, s, flip);
    if (a.transform) {
      const r = a.transform.match(/rotate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/);
      if (r) a.transform = `rotate(${f(flip ? -Number(r[1]) : Number(r[1]))} ${f(X(Number(r[2])))} ${f(Y(Number(r[3])))})`;
    }
    return `<${tag} ${order.map(k => `${k}="${a[k]}"`).join(' ')}/>`;
  }).join('\n');
}

// capsule between two points (limb), radius r
export function limb(x1: number, y1: number, x2: number, y2: number, r: number, extra = ''): string {
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
  const p = (x: number, y: number) => `${f(x)} ${f(y)}`;
  return `<path d="M${p(x1 + nx * r, y1 + ny * r)} L${p(x2 + nx * r, y2 + ny * r)} A${f(r)} ${f(r)} 0 0 0 ${p(x2 - nx * r, y2 - ny * r)} L${p(x1 - nx * r, y1 - ny * r)} A${f(r)} ${f(r)} 0 0 0 ${p(x1 + nx * r, y1 + ny * r)} Z"${extra}/>`;
}

// Writes <dir>/<slug>.svg: a coloring page with the site's root element and style group around body.
export function page(dir: string, slug: string, en: string, vi: string, level: number, body: string): void {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean).map(l => '    ' + l);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" data-en="${en}" data-vi="${vi}" data-level="${level}">\n  <g fill="#fff" stroke="#222" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">\n${lines.join('\n')}\n  </g>\n</svg>\n`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${slug}.svg`, svg);
}

// ---------- heads, faces, hair (local: head center 0,0 r 100) ----------
export const head = `<circle cx="0" cy="0" r="100"/>`;

export type Mouth = 'smile' | 'open' | 'small' | 'none';
export type Eyes = 'open' | 'closed' | 'happy';

/** Face parts: cheek radius in local units (0 = none), mouth and eye styles, vertical offset y. */
export interface FaceOptions {
  cheeks?: number;
  mouth?: Mouth;
  eyes?: Eyes;
  y?: number;
}

// face: eyes, smile, optional cheeks. cheekR given in local units (0 = none)
export function face({ cheeks = 0, mouth = 'smile', eyes = 'open', y = 0 }: FaceOptions = {}): string {
  let s = '';
  if (cheeks) s += `<circle cx="-62" cy="${44 + y}" r="${cheeks}" stroke-width="8"/>\n<circle cx="62" cy="${44 + y}" r="${cheeks}" stroke-width="8"/>\n`;
  if (eyes === 'open') s += `<circle cx="-36" cy="${12 + y}" r="14" fill="#222"/>\n<circle cx="36" cy="${12 + y}" r="14" fill="#222"/>\n<circle cx="-32" cy="${7 + y}" r="5" stroke="none"/>\n<circle cx="40" cy="${7 + y}" r="5" stroke="none"/>\n`;
  if (eyes === 'closed') s += `<path d="M-52 ${12 + y} Q-36 ${26 + y} -20 ${12 + y} M20 ${12 + y} Q36 ${26 + y} 52 ${12 + y}" fill="none" stroke-width="8"/>\n`;
  if (eyes === 'happy') s += `<path d="M-52 ${18 + y} Q-36 ${0 + y} -20 ${18 + y} M20 ${18 + y} Q36 ${0 + y} 52 ${18 + y}" fill="none" stroke-width="8"/>\n`;
  if (mouth === 'smile') s += `<path d="M-20 ${46 + y} Q0 ${64 + y} 20 ${46 + y}" fill="none" stroke-width="8"/>\n`;
  if (mouth === 'open') s += `<path d="M-24 ${42 + y} Q0 ${44 + y} 24 ${42 + y} Q20 ${74 + y} 0 ${74 + y} Q-20 ${74 + y} -24 ${42 + y} Z" stroke-width="8"/>\n`;
  if (mouth === 'small') s += `<path d="M-12 ${50 + y} Q0 ${58 + y} 12 ${50 + y}" fill="none" stroke-width="8"/>\n`;
  return s;
}
