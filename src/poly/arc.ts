import { add, cross, dot, mulV, norm, scale, type Poly, type State, type Turn, type V3 } from './engine.ts';

/** 某一层转动时，在朝着眼睛这一边画的弧线。画面里的箭头、小手和小图标都用它 */
export interface Arc { at(k: number): V3; sweep: number; front: boolean; axis: V3 }
export function arcOf(p: Poly, s: State, t: Turn, eye: V3): Arc {
  const ax = norm(t.axis), size = p.spec.radius;
  let r = 0, lo = Infinity, hi = -Infinity;
  if (t.whole) { r = size * 0.86; lo = hi = 0; }
  else p.cells.forEach((cell, i) => {
    if (!t.member[i * p.n + s[i]]) return;
    for (const f of cell.faces) if (f.color !== null) for (const q0 of f.pts) { const q = mulV(p.group[s[i]], q0), h = dot(q, ax); lo = Math.min(lo, h); hi = Math.max(hi, h); r = Math.max(r, Math.hypot(...add(q, scale(ax, -h)))); }
  });
  // 轴朝着眼睛时，弧线画在正面；侧着时画在旁边
  const front = dot(norm(eye), ax) > 0.72, h = front ? hi + size * 0.05 : (lo + hi) / 2, R = front ? r * 0.66 : r * 1.07;
  let mid = add(eye, scale(ax, -dot(eye, ax))); mid = Math.hypot(...mid) < 0.3 ? norm(cross(ax, Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])) : norm(mid);
  const side = cross(ax, mid), sweep = Math.sign(t.angle) * Math.min(Math.abs(t.angle), 110) * Math.PI / 180;
  return { sweep, front, axis: ax, at: k => { const a = sweep * (k - 0.5); return add(scale(ax, h), add(scale(mid, R * Math.cos(a)), scale(side, R * Math.sin(a)))); } };
}
