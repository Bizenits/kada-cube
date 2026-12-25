/**
 * 通用转动魔方引擎。每一块的位置和朝向，都是从原位出发的一次整体旋转，
 * 而一种魔方能出现的旋转只有几十个，所以一个状态就是“每块对应第几个旋转”。
 * 立方体、金字塔、五魔方、SQ1 都用这一套。
 */
export type V3 = [number, number, number];
export type M3 = [V3, V3, V3];
/** art：这一面贴哪张画（3-4 岁的魔方用） */
export interface Face { pts: V3[]; n: V3; color: number | null; art?: string }
/** slot：这一块占的格子，镜面魔方的块大小不一，要用格子的中心来认位置 */
export interface Cell { faces: Face[]; c: V3; kind: string; slot?: V3 }
export interface TurnSpec {
  id: string; axis: V3; angle: number;
  in: (c: V3) => boolean;
  /** 整个魔方一起转 */
  whole?: boolean;
  /** 有块卡在分界上时不能转（SQ1） */
  cut?: V3;
}
export interface Turn extends TurnSpec { g: number; member: Uint8Array; blocked: Uint8Array | null; app: Uint16Array }
export type State = Uint8Array;

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (a: V3): V3 => scale(a, 1 / Math.hypot(...a));
export const mean = (ps: V3[]): V3 => scale(ps.reduce(add, [0, 0, 0]), 1 / ps.length);
export const mulV = (m: M3, v: V3): V3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
/** 从外面看某一面时，哪边是右、哪边是上 */
export function faceAxes(n: V3): { right: V3; up: V3 } {
  if (n[1] > 0.9) return { right: [1, 0, 0], up: [0, 0, -1] };
  if (n[1] < -0.9) return { right: [1, 0, 0], up: [0, 0, 1] };
  return { right: [n[2], 0, -n[0]], up: [0, 1, 0] };
}
export function rotation(axis: V3, deg: number): M3 {
  const [x, y, z] = norm(axis), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
}
const mulM = (a: M3, b: M3): M3 => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])) as M3;
const q = (x: number) => Math.round(x * 500);
const key = (v: V3) => `${q(v[0])},${q(v[1])},${q(v[2])}`;
const mkey = (m: M3) => m.map(key).join('/');

export interface PolySpec {
  id: string; cells: Cell[]; turns: TurnSpec[]; colors: string[];
  /** 用哪一块的朝向当参照；'centres' 表示看六面中心拼成了什么方向。没有就用不会动的内芯 */
  frame?: ((c: Cell) => boolean) | 'centres';
  /** 怎样算还原：每个面同色，或者每一块都回原位 */
  look?: 'color' | 'place';
  scramble: readonly string[];
  /** 打乱以后，整个魔方也随便摆 */
  tumble?: boolean;
  /** 打乱多少步 */
  depth: number;
  /** 肚子里的圆球，转的时候不会看穿 */
  core?: number;
  /** 画面大小 */
  radius: number;
  /** 点一下某一层就转 */
  tap?: boolean;
}

export class Poly {
  readonly id: string;
  readonly cells: Cell[];
  readonly P: number;
  readonly group: M3[] = [];
  readonly mul: Uint8Array;
  readonly inv: Uint8Array;
  readonly turns = new Map<string, Turn>();
  /** 样子编号：哪些位置露出哪些颜色。看上去一样的块编号相同 */
  readonly app: Uint16Array;
  readonly nApps: number;
  /** 整体旋转后，样子编号怎么变 */
  readonly rotApp: Uint16Array;
  readonly start: State;
  /** 每一块看上去都不一样 */
  readonly unique: boolean;
  /** 参照朝向要用到的块 */
  readonly frameCells: readonly number[];
  /** 每块在某个朝向时，待在第几个位置 */
  readonly pos: Uint16Array;
  readonly centres: number[];
  private readonly normals = new Map<string, number>();
  private readonly rep: [number, number][] = [];
  private readonly frameIdx: number;
  private readonly faceOf: Int16Array[] = [];

  constructor(readonly spec: PolySpec) {
    this.id = spec.id; this.cells = spec.cells; this.P = spec.cells.length;
    const ids = new Map<string, number>(), G = this.group;
    const addM = (m: M3) => { const k = mkey(m); let i = ids.get(k); if (i === undefined) { i = G.length; ids.set(k, i); G.push(m); } return i; };
    addM([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    const gens = spec.turns.map(t => rotation(t.axis, t.angle));
    for (let i = 0; i < G.length; i++) for (const m of gens) addM(mulM(m, G[i]));
    const n = G.length;
    if (n > 60) throw new Error(`${spec.id}：旋转太多 ${n}`);
    this.mul = new Uint8Array(n * n); this.inv = new Uint8Array(n);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const c = ids.get(mkey(mulM(G[a], G[b])))!; this.mul[a * n + b] = c; if (c === 0) this.inv[a] = b; }
    // 样子编号
    this.app = new Uint16Array(this.P * n);
    const apps = new Map<string, number>(), normals = this.normals, places = new Map<string, number>();
    this.pos = new Uint16Array(this.P * n);
    this.cells.forEach((cell, p) => {
      for (let g = 0; g < n; g++) {
        const s = cell.faces.filter(f => f.color !== null).map(f => `${key(mulV(G[g], mean(f.pts)))}:${key(mulV(G[g], f.n))}:${f.color}`).sort().join('|');
        let a = apps.get(s); if (a === undefined) { a = apps.size; apps.set(s, a); this.rep.push([p, g]); }
        this.app[p * n + g] = a;
        const at = key(mulV(G[g], cell.slot ?? cell.c)); let w = places.get(at); if (w === undefined) { w = places.size; places.set(at, w); } this.pos[p * n + g] = w;
      }
    });
    this.nApps = apps.size;
    for (const [p, g] of this.rep) this.faceOf.push(Int16Array.from(this.cells[p].faces.filter(f => f.color !== null).flatMap(f => {
      const k = key(mulV(G[g], f.n)); let i = normals.get(k); if (i === undefined) { i = normals.size; normals.set(k, i); } return [i, f.color!];
    })));
    this.rotApp = new Uint16Array(n * this.nApps);
    for (let r = 0; r < n; r++) this.rep.forEach(([p, g], a) => { this.rotApp[r * this.nApps + a] = this.app[p * n + this.mul[r * n + g]]; });
    for (const t of spec.turns) {
      const g = ids.get(mkey(rotation(t.axis, t.angle)))!;
      const member = new Uint8Array(this.P * n), blocked = t.cut ? new Uint8Array(this.P * n) : null, app = new Uint16Array(this.nApps);
      this.cells.forEach((cell, p) => {
        for (let k = 0; k < n; k++) {
          member[p * n + k] = t.whole || t.in(mulV(G[k], cell.c)) ? 1 : 0;
          if (blocked) { let lo = 0, hi = 0; for (const f of cell.faces) for (const pt of f.pts) { const d = dot(mulV(G[k], pt), t.cut!); if (d > 0.02) hi = 1; if (d < -0.02) lo = 1; } blocked[p * n + k] = lo & hi; }
        }
      });
      this.rep.forEach(([p, k], a) => { app[a] = this.app[p * n + (member[p * n + k] ? this.mul[g * n + k] : k)]; });
      this.turns.set(t.id, { ...t, g, member, blocked, app });
    }
    this.start = new Uint8Array(this.P + 1);
    const owner = new Map<number, number>();
    this.unique = this.cells.every((_, p) => { for (let g = 0; g < n; g++) { const a = this.app[p * n + g], o = owner.get(a); if (o !== undefined && o !== p) return false; owner.set(a, p); } return true; });
    this.centres = this.cells.flatMap((c, i) => (c.kind === 'center' ? [i] : []));
    this.frameIdx = typeof spec.frame === 'function' ? this.cells.findIndex(spec.frame) : this.P;
    this.frameCells = spec.frame === 'centres' ? this.centres : [this.frameIdx];
  }

  get n() { return this.group.length; }
  turn(id: string): Turn { const t = this.turns.get(id); if (!t) throw new Error(`${this.id} 没有转法 ${id}`); return t; }
  canTurn(s: State, id: string, idx?: readonly number[]) {
    const b = this.turn(id).blocked; if (!b) return true;
    if (idx) { for (const p of idx) if (p < this.P && b[p * this.n + s[p]]) return false; return true; }
    for (let p = 0; p < this.P; p++) if (b[p * this.n + s[p]]) return false; return true;
  }
  apply(s: State, id: string): State {
    const t = this.turn(id), n = this.n, out = s.slice();
    for (let p = 0; p < this.P; p++) if (t.member[p * n + s[p]]) out[p] = this.mul[t.g * n + s[p]];
    if (t.whole) out[this.P] = this.mul[t.g * n + s[this.P]];
    return out;
  }
  /** 只算其中几块，找走法时用，快得多 */
  applyTo(s: State, id: string, idx: readonly number[]): State {
    const t = this.turn(id), n = this.n, out = s.slice();
    for (const p of idx) if (p === this.P ? t.whole : t.member[p * n + s[p]]) out[p] = this.mul[t.g * n + s[p]];
    return out;
  }
  /** 单独一块转完以后的朝向 */
  one(p: number, g: number, seq: readonly string[]): number { for (const id of seq) { const t = this.turn(id); if (t.member[p * this.n + g]) g = this.mul[t.g * this.n + g]; } return g; }
  run(s: State, seq: readonly string[]) { return seq.reduce((x, id) => this.apply(x, id), s); }
  /** 现在的参照朝向 */
  frame(s: State): number {
    if (this.spec.frame !== 'centres') return s[this.frameIdx];
    const has = new Uint8Array(this.nApps);
    for (const p of this.centres) has[this.app[p * this.n + s[p]]] = 1;
    // 六面中心都拼好时，只有一个方向对得上；没拼好就先当没转过
    for (let r = 0; r < this.n; r++) if (this.centres.every(p => has[this.home(p, r)])) return r;
    return 0;
  }
  /** 某个样子朝 v 方向露出的颜色；没有就是 -1 */
  colourAt(app: number, v: V3): number { const k = this.normals.get(key(v)), f = this.faceOf[app]; for (let i = 0; i < f.length; i += 2) if (f[i] === k) return f[i + 1]; return -1; }
  apps(s: State): Uint16Array { const o = new Uint16Array(this.P); for (let p = 0; p < this.P; p++) o[p] = this.app[p * this.n + s[p]]; return o; }
  home(p: number, frame = 0) { return this.rotApp[frame * this.nApps + this.app[p * this.n]]; }
  solved(s: State): boolean {
    const a = this.apps(s);
    if (this.spec.look === 'place') { const f = this.frame(s), has = new Uint8Array(this.nApps); for (const x of a) has[x] = 1; for (let p = 0; p < this.P; p++) if (!has[this.home(p, f)]) return false; return true; }
    const seen = new Map<number, number>();
    for (const x of a) { const f = this.faceOf[x]; for (let i = 0; i < f.length; i += 2) { const c = seen.get(f[i]); if (c === undefined) seen.set(f[i], f[i + 1]); else if (c !== f[i + 1]) return false; } }
    return true;
  }
  inverse(id: string): string {
    const t = this.turn(id), want = this.inv[t.g];
    for (const u of this.turns.values()) if (u.g === want && !!u.whole === !!t.whole && base(u.id) === base(id)) return u.id;
    throw new Error(`${this.id}：${id} 没有反转`);
  }
  scramble(rng: () => number, depth = this.spec.depth): { state: State; seq: string[] } {
    let s = this.start, last = ''; const seq: string[] = [];
    // SQ1：每次都转到能翻的位置再翻
    if (this.turns.has('/')) {
      const pick = () => Math.floor(rng() * 12);
      while (seq.filter(x => x === '/').length < depth) {
        const mv = [pick(), pick()].flatMap((n, i) => (n ? [`${'UD'[i]}${n}`] : [])), t = this.run(s, mv);
        if (mv.length && this.canTurn(t, '/')) { s = this.apply(t, '/'); seq.push(...mv, '/'); }
      }
      return { state: s, seq };
    }
    for (let i = 0, guard = 0; i < depth && guard < 9999; guard++) {
      const id = this.spec.scramble[Math.floor(rng() * this.spec.scramble.length)];
      if (base(id) === last || !this.canTurn(s, id)) continue;
      s = this.apply(s, id); seq.push(id); last = base(id); i++;
    }
    if (this.spec.tumble) for (const k of ['x', 'y', 'z']) { const n = Math.floor(rng() * 4); if (n) { const id = k + ['', '', '2', "'"][n]; s = this.apply(s, id); seq.push(id); } }
    return { state: s, seq };
  }
}
export const base = (id: string) => id.replace(/[2']+$/, '').replace(/^([UD])\d+$/, '$1');

// ---- 切割：把一个凸多面体沿平面切开 ----
export function solid(planes: { n: V3; d: number; color: number | null }[], size = 20): Face[] {
  let faces: Face[] = [];
  const s = size, b: [V3, V3[]][] = [
    [[1, 0, 0], [[s, -s, -s], [s, s, -s], [s, s, s], [s, -s, s]]], [[-1, 0, 0], [[-s, -s, s], [-s, s, s], [-s, s, -s], [-s, -s, -s]]],
    [[0, 1, 0], [[-s, s, -s], [-s, s, s], [s, s, s], [s, s, -s]]], [[0, -1, 0], [[-s, -s, s], [-s, -s, -s], [s, -s, -s], [s, -s, s]]],
    [[0, 0, 1], [[-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s]]], [[0, 0, -1], [[s, -s, -s], [-s, -s, -s], [-s, s, -s], [s, s, -s]]]];
  faces = b.map(([n, pts]) => ({ n, pts, color: null }));
  for (const p of planes) faces = slice(faces, p.n, p.d, p.color)[0];
  return faces;
}
/** 返回 [内侧 n·x<=d, 外侧]。切出来的新面用 color 上色 */
export function slice(faces: Face[], n: V3, d: number, color: number | null = null): [Face[], Face[]] {
  const E = 1e-7, lo: Face[] = [], hi: Face[] = [], rim: V3[] = [];
  for (const f of faces) {
    const a: V3[] = [], b: V3[] = [];
    f.pts.forEach((p, i) => {
      const r = f.pts[(i + 1) % f.pts.length], dp = dot(p, n) - d, dr = dot(r, n) - d;
      if (dp <= E) a.push(p); if (dp >= -E) b.push(p);
      if ((dp < -E && dr > E) || (dp > E && dr < -E)) { const x = add(p, scale(add(r, scale(p, -1)), dp / (dp - dr))); a.push(x); b.push(x); rim.push(x); }
      else if (Math.abs(dp) <= E) rim.push(p);
    });
    if (a.length > 2 && f.pts.some(p => dot(p, n) - d < -E)) lo.push({ ...f, pts: a });
    if (b.length > 2 && f.pts.some(p => dot(p, n) - d > E)) hi.push({ ...f, pts: b });
  }
  if (lo.length && hi.length) {
    const u = norm(cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u), seen = new Set<string>();
    const uniq = rim.filter(p => { const k = p.map(v => Math.round(v * 1e5)).join(); if (seen.has(k)) return false; seen.add(k); return true; });
    const c = mean(uniq), ang = (p: V3) => { const e = add(p, scale(c, -1)); return Math.atan2(dot(e, w), dot(e, u)); };
    const loop = uniq.sort((x, y) => ang(x) - ang(y));
    lo.push({ n, pts: loop, color }); hi.push({ n: scale(n, -1), pts: [...loop].reverse(), color: null });
  }
  return [lo, hi];
}
export function carve(body: Face[], cuts: { n: V3; d: number }[]): Face[][] {
  let parts = [body];
  for (const c of cuts) parts = parts.flatMap(p => slice(p, c.n, c.d).filter(x => x.length > 3));
  return parts;
}
export const toCell = (faces: Face[], kind = ''): Cell => ({ faces, kind, c: mean(faces.map(f => mean(f.pts))) });
