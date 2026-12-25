/** 长方体魔方的通用逻辑：有哪些块、能怎么转。不涉及画面，可以单独测试。 */
export type Vec = readonly [number, number, number];
/** 朝向：物体自己的 x、y、z 轴现在指向哪里 */
export type Rot = readonly [Vec, Vec, Vec];
export interface Piece { readonly home: Vec; readonly pos: Vec; readonly rot: Rot }
export type State = readonly Piece[];

export interface Move {
  readonly id: string;
  readonly axis: 0 | 1 | 2;
  /** 哪一层：坐标值（以半块为单位）；all 表示整个魔方一起转 */
  readonly layer: number | 'all';
  /** 右手方向转几个 90 度。3 就是反方向转一个 90 度 */
  readonly turns: 1 | 2 | 3;
}

export const IDENTITY: Rot = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function rotate(v: Vec, axis: 0 | 1 | 2, turns: number): Vec {
  let [x, y, z] = v;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [z, x] = [-x, z];
    else [x, y] = [-y, x];
  }
  return [x + 0, y + 0, z + 0];
}

export function create(dims: Vec): State {
  const span = (n: number) => Array.from({ length: n }, (_, i) => 2 * i - (n - 1));
  const out: Piece[] = [];
  for (const x of span(dims[0])) for (const y of span(dims[1])) for (const z of span(dims[2])) {
    out.push({ home: [x, y, z], pos: [x, y, z], rot: IDENTITY });
  }
  return out;
}

export const inLayer = (p: Piece, m: Move) => m.layer === 'all' || p.pos[m.axis] === m.layer;

export function apply(state: State, m: Move): State {
  return state.map(p => inLayer(p, m)
    ? { home: p.home, pos: rotate(p.pos, m.axis, m.turns), rot: p.rot.map(a => rotate(a, m.axis, m.turns)) as unknown as Rot }
    : p);
}

/** 块上原来朝 n 的那一面，现在朝哪里 */
export function facing(p: Piece, n: Vec): Vec {
  const s = (i: 0 | 1 | 2) => n[0] * p.rot[0][i] + n[1] * p.rot[1][i] + n[2] * p.rot[2][i] + 0;
  return [s(0), s(1), s(2)];
}

export const fullKey = (s: State) => s.map(p => `${p.pos}|${p.rot[0]}|${p.rot[1]}`).join(';');

/** 广度优先：最少几步能走到目标。已经到了返回空数组，走不到返回 null。 */
export function solve(start: State, moves: readonly Move[], goal: (s: State) => boolean, key = fullKey): Move[] | null {
  if (goal(start)) return [];
  const seen = new Set([key(start)]);
  let edge: { s: State; path: Move[] }[] = [{ s: start, path: [] }];
  while (edge.length) {
    const next: typeof edge = [];
    for (const { s, path } of edge) for (const m of moves) {
      const t = apply(s, m), k = key(t);
      if (seen.has(k)) continue;
      seen.add(k);
      const p = [...path, m];
      if (goal(t)) return p;
      next.push({ s: t, path: p });
    }
    edge = next;
  }
  return null;
}

/** 数一数一共有多少种样子、最多几步 */
export function census(start: State, moves: readonly Move[], key = fullKey): { count: number; depth: number } {
  const seen = new Set([key(start)]);
  let edge: State[] = [start], depth = 0;
  while (true) {
    const next: State[] = [];
    for (const s of edge) for (const m of moves) {
      const t = apply(s, m), k = key(t);
      if (!seen.has(k)) { seen.add(k); next.push(t); }
    }
    if (!next.length) return { count: seen.size, depth };
    edge = next; depth++;
  }
}
