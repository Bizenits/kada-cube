import { add, carve, cross, dot, faceAxes, mean, norm, Poly, scale, solid, toCell, type Cell, type Face, type PolySpec, type TurnSpec, type V3 } from './engine.ts';

/** 白、黄、绿、蓝、红、橙，另加五魔方要用的颜色 */
const W = '#ffffff', Y = '#ffd21f', Gn = '#2fae4d', Bl = '#2563d9', Rd = '#e5383b', Or = '#ff8a1f';
const MARK: Record<number, string[]> = { 2: [''], 3: ['', "'"], 4: ['', '2', "'"], 5: ['', '2', "2'", "'"] };
/** 总是走近的那一边：转 270 度就是反着转 90 度 */
const short = (a: number) => (a <= -180 ? (a === -180 ? 180 : a + 360) : a);
/** 顺时针（从外面看）转的一族转法 */
function turns(id: string, axis: V3, order: number, inside: (c: V3) => boolean, extra: Partial<TurnSpec> = {}): TurnSpec[] {
  return MARK[order].map((m, i) => ({ id: id + m, axis, angle: short(-360 / order * (i + 1)), in: inside, ...extra }));
}
const whole = (id: string, axis: V3, order: number) => turns(id, axis, order, () => true, { whole: true });
const visible = (parts: Face[][]) => parts.filter(p => p.some(f => f.color !== null));
const X: V3 = [1, 0, 0], U: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
const neg = (v: V3): V3 => scale(v, -1);

// ---- 长方体：每格边长 1 ----
const FACES: [string, V3][] = [['U', U], ['D', neg(U)], ['F', Z], ['B', neg(Z)], ['R', X], ['L', neg(X)]];
export function box(id: string, dims: V3, over: Partial<PolySpec> & { slices?: boolean; faceColor?: (n: V3, c: V3) => number; outer?: (n: V3) => number; keep?: RegExp } = {}): Poly {
  const half = (n: V3) => Math.abs(dot(n, dims)) / 2;
  const body = solid(FACES.map(([, n], i) => ({ n, d: over.outer?.(n) ?? half(n), color: i })), 9);
  const cuts = ([X, U, Z] as V3[]).flatMap((n, a) => Array.from({ length: dims[a] - 1 }, (_, i) => ({ n, d: i + 1 - dims[a] / 2 })));
  const cells = visible(carve(body, cuts)).map(f => {
    const cell = toCell(f), k = f.filter(x => x.color !== null).length;
    cell.kind = ['', 'center', 'edge', 'corner'][k] ?? 'piece';
    cell.slot = cell.c.map((v, i) => { const h = (dims[i] - 1) / 2; return Math.max(-h, Math.min(h, Math.round(v + h) - h)); }) as V3;
    if (over.faceColor) for (const x of cell.faces) if (x.color !== null) x.color = over.faceColor(x.n, cell.c);
    return cell;
  });
  const list: TurnSpec[] = [];
  for (const [name, n] of FACES) {
    const a = n.findIndex(v => v !== 0), [p, r] = [0, 1, 2].filter(i => i !== a), order = dims[p] === dims[r] ? 4 : 2;
    const make = (nm: string, lo: number, hi: number) => {
      const inn = (c: V3) => dot(c, n) > lo && dot(c, n) < hi;
      if (order === 4) list.push(...turns(nm, n, 4, inn)); else list.push({ id: nm, axis: n, angle: 180, in: inn });
    };
    if (dims[a] > 1) make(name, half(n) - 1, 99);
    if (dims[a] > 3) { make(name.toLowerCase(), half(n) - 2, half(n) - 1); make(`${name}w`, half(n) - 2, 99); }
  }
  if (over.slices) {
    for (const [name, n] of FACES) list.push(...turns(`${name}w`, n, 4, c => dot(c, n) > -0.5));
    list.push(...turns('M', neg(X), 4, c => Math.abs(c[0]) < 0.5), ...turns('E', neg(U), 4, c => Math.abs(c[1]) < 0.5), ...turns('S', Z, 4, c => Math.abs(c[2]) < 0.5));
  }
  if (dims[0] === dims[2]) list.push(...whole('y', U, 4)); else list.push({ id: 'y', axis: U, angle: 180, in: () => true, whole: true });
  if (dims[1] === dims[2] && dims[0] === dims[1]) list.push(...whole('x', X, 4), ...whole('z', Z, 4));
  if (over.keep) list.splice(0, list.length, ...list.filter(t => over.keep!.test(t.id)));
  const outer = list.filter(t => !t.whole && /^[UDFBRL]/.test(t.id) && !t.id.includes('w')).map(t => t.id);
  return new Poly({ id, cells, turns: list, colors: [Y, W, Gn, Bl, Or, Rd], scramble: outer, depth: 20, radius: Math.hypot(...dims) / 2, core: Math.min(...dims) > 2 ? Math.min(...dims) / 2 - 0.62 : undefined, ...over });
}

// ---- 金字塔类 ----
const T: Record<string, V3> = { U: [0, 1, 0], L: [-Math.sqrt(2 / 3), -1 / 3, Math.SQRT2 / 3], R: [Math.sqrt(2 / 3), -1 / 3, Math.SQRT2 / 3], B: [0, -1 / 3, -Math.SQRT2 * 2 / 3] };
const TN = Object.keys(T);
function pyraminx(): Poly {
  const body = solid(TN.map((k, i) => ({ n: neg(T[k]), d: 1, color: i })), 9);
  const cells = visible(carve(body, TN.flatMap(k => [{ n: T[k], d: 5 / 3 }, { n: T[k], d: 1 / 3 }]))).map(f => {
    const c = toCell(f); const n = f.filter(x => x.color !== null).length;
    c.kind = n === 2 ? 'edge' : n === 3 ? (TN.some(k => dot(c.c, T[k]) > 5 / 3) ? 'tip' : 'axial') : 'center'; return c;
  });
  return new Poly({
    id: 'pyraminx', cells, colors: [Y, Bl, Gn, Rd], radius: 2.72, core: 0.62, depth: 14,
    turns: [...TN.flatMap(k => [...turns(k, T[k], 3, c => dot(c, T[k]) > 1 / 3), ...turns(k.toLowerCase(), T[k], 3, c => dot(c, T[k]) > 5 / 3)]), ...whole('y', U, 3)],
    scramble: [...TN.flatMap(k => [k, `${k}'`]), ...TN.flatMap(k => [k.toLowerCase(), `${k.toLowerCase()}'`])],
  });
}
/** 从面上的图形往中心缩，做成一块有厚度的块 */
function wedge(shapes: { pts: V3[]; n: V3; color: number }[], kind: string, inner = 0.55): Cell {
  const faces: Face[] = [];
  for (const s of shapes) {
    const low = s.pts.map(p => scale(p, inner));
    faces.push({ pts: s.pts, n: s.n, color: s.color });
    s.pts.forEach((p, i) => { const j = (i + 1) % s.pts.length, a = [p, low[i], low[j], s.pts[j]] as V3[]; faces.push({ pts: a, n: norm(cross(add(a[1], neg(a[0])), add(a[3], neg(a[0])))), color: null }); });
  }
  return { faces, kind, c: mean(shapes.map(s => mean(s.pts))) };
}
function bead(): Poly {
  const V = (k: string) => scale(T[k], 3), cells: Cell[] = [];
  const mid = (a: string, b: string) => scale(add(V(a), V(b)), 0.5);
  for (const k of TN) {
    // 每个尖角在三个面上各有一片四边形，靠圆珠的一侧挖成圆弧
    cells.push(wedge(TN.map((o, i) => ({ o, i })).filter(x => x.o !== k).map(({ o, i }) => {
      const [p, r] = TN.filter(x => x !== o && x !== k), n = neg(T[o]), c = n, R = 0.86;
      const a = norm(add(mid(k, p), neg(c))), b = norm(add(mid(k, r), neg(c)));
      const arc = Array.from({ length: 9 }, (_, j) => { const t = j / 8, v = norm(add(scale(a, Math.sin((1 - t) * Math.PI / 3)), scale(b, Math.sin(t * Math.PI / 3)))); return add(c, scale(v, R)); });
      const pts = [V(k), mid(k, p), ...arc, mid(k, r)];
      return { pts: dot(cross(add(pts[1], neg(pts[0])), add(pts[pts.length - 1], neg(pts[0]))), n) > 0 ? pts : pts.reverse(), n, color: i };
    }), 'corner', 0.5));
  }
  TN.forEach((o, i) => {
    const n = neg(T[o]), u = norm(cross(n, Math.abs(n[1]) > 0.9 ? X : U)), w = cross(n, u);
    const pts = Array.from({ length: 24 }, (_, j) => { const a = j * Math.PI / 12; return add(n, add(scale(u, 0.8 * Math.cos(a)), scale(w, 0.8 * Math.sin(a)))); });
    cells.push({ ...wedge([{ pts, n, color: i }], 'bead', 0.6), c: n });
  });
  return new Poly({
    id: 'bead', cells, colors: [Y, Bl, Gn, Rd], radius: 2.72, core: 0.66, depth: 7,
    turns: [...TN.flatMap(k => turns(k, T[k], 3, c => dot(c, T[k]) > 0.1)), ...whole('y', U, 3)],
    scramble: TN.flatMap(k => [k, `${k}'`]),
  });
}
function ivy(): Poly {
  // 会转的四个角；枫叶是两个角的圆弧重叠的部分
  const C: Record<string, V3> = { U: [-1, 1, -1], R: [1, 1, 1], L: [-1, -1, 1], B: [1, -1, -1] }, names = Object.keys(C), cells: Cell[] = [];
  const corner: Record<string, { pts: V3[]; n: V3; color: number }[]> = Object.fromEntries(names.map(k => [k, []]));
  FACES.forEach(([, n], i) => {
    const [a, b] = names.filter(k => dot(C[k], n) > 0), others: V3[] = [];
    const u = norm(cross(n, Math.abs(n[1]) > 0.9 ? X : U)), w = cross(n, u);
    for (const s of [1, -1]) for (const t of [1, -1]) { const p = add(n, add(scale(u, s), scale(w, t))); if (![a, b].some(k => Math.hypot(...add(p, neg(C[k]))) < 0.1)) others.push(p); }
    const arc = (centre: V3, from: V3, to: V3) => Array.from({ length: 13 }, (_, j) => { const t = j / 12 * Math.PI / 2, e = add(from, neg(centre)), f = add(to, neg(centre)); return add(centre, add(scale(e, Math.cos(t)), scale(f, Math.sin(t)))); });
    const good = (pts: V3[]) => { let s = 0; const c = mean(pts); pts.forEach((p, j) => { s += dot(cross(add(p, neg(c)), add(pts[(j + 1) % pts.length], neg(c))), n); }); return s > 0 ? pts : [...pts].reverse(); };
    const nearB = arc(C[a], others[0], others[1]), nearA = arc(C[b], others[0], others[1]);
    cells.push({ ...wedge([{ pts: good([...nearB, ...nearA.slice(1, -1).reverse()]), n, color: i }], 'leaf', 0.5), c: n });
    corner[a].push({ pts: good([C[a], ...nearA]), n, color: i }); corner[b].push({ pts: good([C[b], ...nearB]), n, color: i });
  });
  for (const k of names) cells.push({ ...wedge(corner[k], 'corner', 0.6), c: scale(C[k], 0.8) });
  return new Poly({
    id: 'ivy', cells, colors: [Y, W, Gn, Bl, Or, Rd], radius: 1.75, core: 0.66, depth: 10,
    turns: names.flatMap(k => turns(k, C[k], 3, c => dot(c, C[k]) > 0.4)), scramble: names.flatMap(k => [k, `${k}'`]),
  });
}
function skewb(): Poly {
  // 前四个是比赛记号里的 R U L B，后四个是它们对面的角
  const C: Record<string, V3> = { R: [1, -1, -1], U: [-1, 1, -1], L: [-1, -1, 1], B: [-1, -1, -1], F: [1, 1, 1], r: [1, 1, -1], l: [-1, 1, 1], f: [1, -1, 1] };
  const body = solid(FACES.map(([, n], i) => ({ n, d: 1, color: i })), 9);
  const cells = visible(carve(body, ['F', 'r', 'l', 'f'].map(k => ({ n: norm(C[k]), d: 0 })))).map(f => { const c = toCell(f); c.kind = f.filter(x => x.color !== null).length === 3 ? 'corner' : 'center'; return c; });
  return new Poly({
    id: 'skewb', cells, colors: [Y, W, Gn, Bl, Or, Rd], radius: 1.75, depth: 11, tumble: true, frame: c => c.kind === 'corner' && c.c.every(v => v < 0),
    turns: [...Object.entries(C).flatMap(([k, v]) => turns(k, v, 3, c => dot(c, v) > 1e-6)), ...whole('y', U, 4), ...whole('x', X, 4), ...whole('z', Z, 4)],
    scramble: ['F', 'r', 'l', 'f'].flatMap(k => [k, `${k}'`]),
  });
}
/** 十二面体：上面一个面，上圈五个，下圈五个，下面一个 */
export const MEGA: Record<string, V3> = { U: [0, 1, 0], D: [0, -1, 0] };
for (const [names, polar, off] of [[['F', 'R', 'BR', 'BL', 'L'], 63.4349488, 0], [['DR', 'DBR', 'DB', 'DBL', 'DL'], 116.5650512, 36]] as [string[], number, number][]) names.forEach((k, i) => {
  const p = polar * Math.PI / 180, a = (off + 72 * i) * Math.PI / 180; MEGA[k] = [Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)];
});
function megaminx(id = 'megaminx', depth = 0.72): Poly {
  const names = Object.keys(MEGA), body = solid(names.map((k, i) => ({ n: MEGA[k], d: 1, color: i })), 9);
  const cells = visible(carve(body, names.map(k => ({ n: MEGA[k], d: depth })))).map(f => { const c = toCell(f); c.kind = ['', 'center', 'edge', 'corner'][f.filter(x => x.color !== null).length]; return c; });
  return new Poly({
    id, cells, colors: [Y, W, Gn, Rd, '#8d4fd1', Bl, Or, '#9ddc3a', '#ff9ac6', '#7fd6f0', '#c9b79a', '#8b98a8'], radius: 1.28, core: 0.72, depth: 45,
    turns: [...names.flatMap(k => turns(k, MEGA[k], 5, c => dot(c, MEGA[k]) > depth)), ...whole('y', U, 5)],
    scramble: names.flatMap(k => ['', '2', "2'", "'"].map(m => k + m)),
  });
}
function square1(): Poly {
  const h = 1 / 3, box1 = (lo: number, hi: number) => FACES.map(([, n], i) => ({ n, d: n[1] > 0 ? hi : n[1] < 0 ? -lo : 1, color: n[1] > 0 && hi < 1 ? null : n[1] < 0 && lo > -1 ? null : i }));
  const line = (deg: number) => { const a = deg * Math.PI / 180; return { n: [-Math.sin(a), 0, -Math.cos(a)] as V3, d: 0 }; };
  const lines = [15, 75, 105, 165].map(line), cutN = neg(line(75).n), cells: Cell[] = [];
  for (const [lo, hi] of [[h, 1], [-1, -h]]) for (const f of carve(solid(box1(lo, hi), 9), lines)) { const c = toCell(f); c.kind = f.filter(x => x.color !== null).length === 3 ? 'corner' : 'edge'; cells.push(c); }
  for (const f of slice2(solid(box1(-h, h), 9), cutN)) cells.push(toCell(f, 'middle'));
  const list: TurnSpec[] = [];
  for (let i = 1; i < 12; i++) list.push({ id: `U${i}`, axis: U, angle: short(-30 * i), in: c => c[1] > h }, { id: `D${i}`, axis: neg(U), angle: short(-30 * i), in: c => c[1] < -h });
  list.push({ id: '/', axis: cutN, angle: 180, in: c => dot(c, cutN) > 0, cut: cutN });
  return new Poly({ id: 'square1', cells, colors: [Y, W, Gn, Bl, Or, Rd], radius: 1.75, look: 'place', depth: 12, turns: list, scramble: list.map(t => t.id) });
}
const slice2 = (body: Face[], n: V3) => carve(body, [{ n, d: 0 }]);

const layer = (_n: V3, c: V3) => (c[1] > 0.4 ? 0 : c[1] < -0.4 ? 2 : 1);
const MIRROR: [V3, number][] = [[U, 2.05], [neg(U), 0.95], [Z, 1.75], [neg(Z), 1.25], [X, 1.9], [neg(X), 1.1]];
/** 3-4 岁的四种：形状还是方块，每一面贴上画 */
const CREAM = '#fff3dc';
/** 每一面贴哪张画：头和身体、鲸鱼和花、面包和生菜 */
const ANIMALS: [V3, string][] = [[Z, 'bunny'], [X, 'bear'], [neg(Z), 'frog'], [neg(X), 'cat'], [U, 'chick'], [neg(U), 'pig']];
const animal = (n: V3) => ANIMALS.find(([m]) => dot(m, n) > 0.9)![1];
const ART: Record<string, (home: V3, n: V3) => string | null> = {
  block: (_h, n) => `face:${animal(n)}`,
  tower: (h, n) => (n[1] ? (n[1] > 0 ? 'roof' : null) : `${h[1] > 0 ? 'head' : 'body'}:${animal(n)}`),
  pie: (h, n) => { if (!n[2]) return null; const { right, up } = faceAxes(n); return `${n[2] > 0 ? 'whale' : 'garden'}:${dot(h, right) > 0 ? 1 : 0}${dot(h, up) > 0 ? 0 : 1}`; },
  burger: h => (h[1] > 0 ? 'bun' : 'lettuce'),
};
function kid(id: string, dims: V3, colors: string[], paint: (home: V3, n: V3) => number, over: Partial<PolySpec> & { keep: RegExp }): Poly {
  const p = box(id, dims, { look: 'place', colors, tap: true, core: undefined, ...over, faceColor: (n, c) => paint(scale(c, 2).map(Math.round) as V3, n) });
  for (const c of p.cells) for (const f of c.faces) if (f.color !== null) f.art = ART[id](scale(c.c, 2).map(Math.round) as V3, f.n.map(Math.round) as V3) ?? undefined;
  return p;
}
const face6 = (n: V3) => FACES.findIndex(([, m]) => dot(m, n) > 0.9), PASTEL = ['#ff9d8a', '#c9f2c0', '#c9f0ff', '#ffd3e2', '#ffe08a', '#c7d8ff'];
const make: Record<string, () => Poly> = {
  block: () => kid('block', [1, 1, 1], PASTEL, (_h, n) => face6(n), { keep: /^[xyz]/, scramble: ['y', "y'", 'y2'], depth: 1, frame: () => true, radius: 0.95 }),
  tower: () => kid('tower', [1, 2, 1], ['#ff6b57', CREAM, ...PASTEL.slice(2)], (_h, n) => face6(n), { keep: /^(U|y)/, scramble: ['U', "U'", 'U2'], depth: 1, frame: c => c.c[1] < 0, radius: 1.28 }),
  pie: () => kid('pie', [2, 2, 1], ['#ffb443', '#ffc56b', '#2b7fc4', '#17a3b8', '#f0447c', '#e85f93', '#9bcf6a', '#58a94a', CREAM], (h, n) => (Math.abs(n[2]) < 0.5 ? 8 : (n[2] > 0 ? 0 : 4) + (h[1] > 0 ? 0 : 2) + (h[0] > 0 ? 1 : 0)), { keep: /^(U|R|y)/, scramble: ['U', 'R'], depth: 3, frame: c => c.c[0] < 0 && c.c[1] < 0, radius: 1.5 }),
  burger: () => kid('burger', [2, 2, 2], ['#f2a33a', '#4fae3f'], h => (h[1] > 0 ? 0 : 1), { keep: /^(U|R2|y)/, scramble: ['U', 'R2', "U'", 'R2'], depth: 5, frame: c => c.c.every(v => v < 0), radius: 1.75 }),
  brick: () => box('brick', [2, 3, 1], { scramble: ['U', 'D', 'R'], depth: 12, frame: c => c.c[0] < 0 && Math.abs(c.c[1]) < 0.1 }),
  burger3: () => box('burger3', [3, 3, 3], { faceColor: layer, colors: ['#f2a33a', '#c1442e', '#4fae3f'], look: 'place' }),
  cube2: () => box('cube2', [2, 2, 2], { tumble: true, scramble: ['U', 'R', 'F'].flatMap(k => [k, `${k}'`, `${k}2`]), depth: 11, frame: c => c.c.every(v => v < 0) }),
  cube3: () => box('cube3', [3, 3, 3]),
  /** 提速用的三阶：多了中间层和两层一起转 */
  fast3: () => box('fast3', [3, 3, 3], { slices: true, frame: 'centres' }),
  mirror: () => box('mirror', [3, 3, 3], { faceColor: () => 0, colors: ['#f0b429'], look: 'place', outer: n => MIRROR.find(([m]) => dot(m, n) > 0.9)![1], radius: 2.7 }),
  cube4: () => box('cube4', [4, 4, 4], { frame: 'centres', depth: 44, scramble: ['U', 'D', 'F', 'B', 'R', 'L', 'r', 'u', 'f'].flatMap(k => [k, `${k}'`, `${k}2`]) }),
  cube5: () => box('cube5', [5, 5, 5], { frame: 'centres', depth: 60, scramble: ['U', 'D', 'F', 'B', 'R', 'L', 'r', 'u', 'f', 'l', 'd', 'b'].flatMap(k => [k, `${k}'`, `${k}2`]) }),
  floppy: () => box('floppy', [3, 3, 1], { depth: 12 }), tower3: () => box('tower3', [2, 3, 2], { depth: 16 }), tower4: () => box('tower4', [2, 4, 2], { depth: 18 }), domino: () => box('domino', [3, 2, 3], { depth: 18 }),
  pyraminx, bead, ivy, skewb, megaminx, square1,
};
export type PolyId = keyof typeof make;
const cache = new Map<string, Poly>();
/** 第一次用到时才算，之后直接拿 */
export function poly(id: string): Poly { let p = cache.get(id); if (!p) { p = make[id](); cache.set(id, p); } return p; }
/** 3-4 岁的四种 */
export const KIDS = ['block', 'tower', 'pie', 'burger'];
export const POLY_IDS = Object.keys(make);
