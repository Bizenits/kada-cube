/** 小图标：把魔方投影成一张 SVG。给了 turn 就标出要转的那一层和方向 */
import { arcOf } from './arc.ts';
import { dot, mulV, scale, type Poly, type State, type V3 } from './engine.ts';
import { flat, heart, inset, lift } from './shape.ts';

const INK = '#3a2145', rad = Math.PI / 180;
const cache = new Map<string, string>();
export function mini(p: Poly, view: { yaw: number; pitch: number }, turn?: string, state: State = p.start, only: readonly number[] | null = null): string {
  const key = `${p.id}|${turn ?? ''}|${view.yaw}|${only ? only.join() : '全'}|${state === p.start ? '' : state.join()}`, hit = cache.get(key);
  if (hit) return hit;
  const [cy, sy, cp, sp] = [Math.cos(view.yaw * rad), Math.sin(view.yaw * rad), Math.cos(view.pitch * rad), Math.sin(view.pitch * rad)];
  // 眼睛的方向换算到魔方自己的坐标里
  const eye: V3 = [-sy * cp, sp, cy * cp], t = turn ? p.turn(turn) : null, k = 50 / p.spec.radius;
  const at = (v: V3): [number, number] => { const x = cy * v[0] + sy * v[2], z = -sy * v[0] + cy * v[2]; return [60 + x * k, 60 - (v[1] * cp - z * sp) * k]; };
  const xs: number[] = [], ys: number[] = [], path = (vs: V3[]) => `M${vs.map(v => { const [x, y] = at(v); xs.push(x); ys.push(y); return `${x.toFixed(1)} ${y.toFixed(1)}`; }).join('L')}Z`;
  let body = '', skin = '';
  p.cells.forEach((cell, i) => {
    const g = p.group[state[i]], on = !t || t.whole || t.member[i * p.n + state[i]] === 1;
    for (const f of cell.faces) {
      if (f.color === null) continue;
      const n = mulV(g, f.n); if (dot(n, eye) <= 0.02) continue;
      const F = flat(f), H = heart(F.pts), shape = inset(F.pts, Math.min(p.spec.radius * 0.03, H.r * 0.16), H.r * 0.4);
      body += path(f.pts.map(q => mulV(g, q)));
      skin += `<path d="${path(shape.map(q => mulV(g, lift(F, q, f.n))))}" fill="${t ? (on ? '#17b3a4' : '#fff6e4') : only && !only.includes(i) ? '#e6dcec' : p.spec.colors[f.color]}"/>`;
    }
  });
  let arrow = '';
  if (t) {
    const a = arcOf(p, state, t, scale(eye, 9)), pts = Array.from({ length: 13 }, (_, i) => at(a.at(i / 12 * 0.86))), [x1, y1] = at(a.at(0.84)), [x2, y2] = at(a.at(1));
    const d = `M${pts.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}`, l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, tip = (w: number, len: number) => `M${(x1 + uy * w).toFixed(1)} ${(y1 - ux * w).toFixed(1)}L${(x1 - uy * w).toFixed(1)} ${(y1 + ux * w).toFixed(1)}L${(x1 + ux * len).toFixed(1)} ${(y1 + uy * len).toFixed(1)}Z`;
    for (const [x, y] of [...pts, [x1 + ux * 24, y1 + uy * 24]]) { xs.push(x - 8, x + 8); ys.push(y - 8, y + 8); }
    arrow = `<g stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="none" stroke="${INK}" stroke-width="17"/><path d="${tip(15, 22)}" fill="${INK}" stroke="${INK}" stroke-width="9"/><path d="${d}" fill="none" stroke="#ff5a7a" stroke-width="9"/><path d="${tip(15, 22)}" fill="#ff5a7a"/></g>`;
  }
  const x0 = Math.min(...xs) - 2, y0 = Math.min(...ys) - 2, w = Math.max(...xs) + 2 - x0, h = Math.max(...ys) + 2 - y0, m = Math.max(w, h);
  const out = `<svg viewBox="${(x0 - (m - w) / 2).toFixed(1)} ${(y0 - (m - h) / 2).toFixed(1)} ${m.toFixed(1)} ${m.toFixed(1)}" aria-hidden="true"><path d="${body}" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${skin}${arrow}</svg>`;
  cache.set(key, out);
  return out;
}
