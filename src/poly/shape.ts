/** 把一块的每个面变成好看的“贴纸”：往里缩一圈、角磨圆，再切成三角形。画面和小图标都用它。 */
import { ShapeUtils, Vector2 } from 'three';
import { add, cross, dot, mean, norm, scale, type Face, type V3 } from './engine.ts';

type P2 = [number, number];
export interface Flat { o: V3; u: V3; w: V3; pts: P2[] }
export function flat(f: Face): Flat {
  const o = mean(f.pts), u = norm(cross(f.n, Math.abs(f.n[1]) > 0.9 ? [0, 0, -1] : [0, 1, 0])), r = scale(u, -1), w = cross(f.n, r);
  // r 指向右边、w 指向上边（从外面看）
  const pts = f.pts.map(p => { const d = add(p, scale(o, -1)); return [dot(d, r), dot(d, w)] as P2; });
  const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  if (area < 0) pts.reverse();
  return { o, u: r, w, pts };
}
export const lift = (f: Flat, p: P2, n: V3, up = 0): V3 => add(f.o, add(add(scale(f.u, p[0]), scale(f.w, p[1])), scale(n, up)));

/** 每条边往里缩 d，尖角磨圆 */
export function inset(pts: P2[], d: number, round: number): P2[] {
  const n = pts.length, clean = pts.filter((p, i) => { const q = pts[(i + 1) % n]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; }), m = clean.length;
  const moved = clean.map((p, i): P2 => {
    const a = clean[(i + m - 1) % m], b = clean[(i + 1) % m], unit = (x: number, y: number): P2 => { const l = Math.hypot(x, y); return [x / l, y / l]; };
    const e = unit(p[0] - a[0], p[1] - a[1]), f = unit(b[0] - p[0], b[1] - p[1]);
    const n1: P2 = [-e[1], e[0]], n2: P2 = [-f[1], f[0]], k = d / Math.max(0.25, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
  const out: P2[] = [];
  moved.forEach((p, i) => {
    const a = moved[(i + m - 1) % m], b = moved[(i + 1) % m], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const turn = ((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / (la * lb || 1);
    if (turn < 0.35) { out.push(p); return; }
    const r = Math.min(round, la * 0.45, lb * 0.45), s: P2 = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], e: P2 = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
    for (let k = 0; k <= 4; k++) { const t = k / 4, q = (1 - t) ** 2, w = 2 * t * (1 - t), z = t * t; out.push([q * s[0] + w * p[0] + z * e[0], q * s[1] + w * p[1] + z * e[1]]); }
  });
  return out;
}
const dist = (pts: P2[], x: number, y: number) => {
  let r = Infinity, inside = false;
  pts.forEach((p0, i) => { const q0 = pts[(i + 1) % pts.length], p: P2 = [p0[0] - x, p0[1] - y], q: P2 = [q0[0] - x, q0[1] - y]; if ((p[1] > 0) !== (q[1] > 0) && p[0] + (q[0] - p[0]) * (-p[1]) / (q[1] - p[1]) > 0) inside = !inside; const dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy; if (l < 1e-10) return; const t = Math.max(0, Math.min(1, -(p[0] * dx + p[1] * dy) / l)); r = Math.min(r, Math.hypot(p[0] + dx * t, p[1] + dy * t)); });
  return inside ? r : -r;
};
/** 最宽敞的地方：里面最多能放多大的圆，圆心在哪里。弯弯的块重心不在自己身上，所以要找 */
export function heart(pts: P2[]): { r: number; at: P2 } {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  let at: P2 = [0, 0], r = dist(pts, 0, 0), step = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) / 12;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const d = dist(pts, x0 + i * step, y0 + j * step); if (d > r * 1.04 + 1e-6) { r = d; at = [x0 + i * step, y0 + j * step]; } }
  for (; step > 0.004; step /= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const d = dist(pts, at[0] + dx * step, at[1] + dy * step); if (d > r + 1e-6) { r = d; at = [at[0] + dx * step, at[1] + dy * step]; } }
  return { r, at };
}
export const shift = (ps: P2[][], at: P2): P2[][] => ps.map(m => m.map(p => [p[0] + at[0], p[1] + at[1]] as P2));
export function triangles(pts: P2[]): [number, number, number][] {
  return ShapeUtils.triangulateShape(pts.map(p => new Vector2(p[0], p[1])), []) as [number, number, number][];
}
const circle = (r: number, x = 0, y = 0, k = 16): P2[] => Array.from({ length: k }, (_, i) => [x + r * Math.cos(i * 2 * Math.PI / k), y + r * Math.sin(i * 2 * Math.PI / k)]);
const regular = (k: number, r: number, a0: number): P2[] => Array.from({ length: k }, (_, i) => [r * Math.cos(a0 + i * 2 * Math.PI / k), r * Math.sin(a0 + i * 2 * Math.PI / k)]);
/** 颜色配的小图形，不靠颜色也认得出。返回几个多边形 */
export function mark(colour: number, r: number): P2[][] {
  const bar = (w: number, h: number, x = 0, y = 0): P2[] => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]];
  switch (colour % 12) {
    case 0: return [circle(r * 0.62)];
    case 1: return [];
    case 2: return [regular(3, r * 0.85, Math.PI / 2)];
    case 3: return [regular(4, r * 0.78, Math.PI / 4)];
    case 4: return [regular(4, r * 0.82, 0)];
    case 5: return [bar(r * 0.72, r * 0.2), bar(r * 0.2, r * 0.72)];
    case 6: return [circle(r * 0.3, -r * 0.4), circle(r * 0.3, r * 0.4)];
    case 7: return [bar(r * 0.7, r * 0.16, 0, r * 0.32), bar(r * 0.7, r * 0.16, 0, -r * 0.32)];
    case 8: return [regular(5, r * 0.8, Math.PI / 2)];
    case 9: return [bar(r * 0.18, r * 0.7, -r * 0.35), bar(r * 0.18, r * 0.7, r * 0.35)];
    case 10: return [circle(r * 0.26, 0, r * 0.45), circle(r * 0.26, -r * 0.4, -r * 0.25), circle(r * 0.26, r * 0.4, -r * 0.25)];
    default: return [bar(r * 0.75, r * 0.22)];
  }
}
/** 一张小脸：两只眼睛和一个笑 */
export function smile(r: number): P2[][] {
  const arc: P2[] = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.18 + 0.64 * i / 8); arc.push([Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5 + r * 0.06]); }
  for (let i = 8; i >= 0; i--) { const a = Math.PI * (1.18 + 0.64 * i / 8); arc.push([Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32 + r * 0.06]); }
  return [circle(r * 0.16, -r * 0.34, r * 0.24, 10), circle(r * 0.16, r * 0.34, r * 0.24, 10), arc];
}
export type { P2 };
