import { create, facing, fullKey, type Move, type State, type Vec } from './cuboid.ts';

export const NORMALS: readonly Vec[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
export const ANIMALS = ['bunny', 'bear', 'frog', 'cat', 'chick', 'pig'] as const;
export type Animal = (typeof ANIMALS)[number];

export interface PuzzleDef {
  readonly id: string;
  readonly dims: Vec;
  /** 孩子能用的转法 */
  readonly moves: Readonly<Record<string, Move>>;
  /** 某一块的某一面画什么；null 表示不贴图 */
  art(home: Vec, normal: Vec): string | null;
  key(s: State): string;
  start: State;
}

const M = (id: string, axis: 0 | 1 | 2, layer: number | 'all', turns: 1 | 2 | 3): Move => ({ id, axis, layer, turns });
const faceIndex = (n: Vec) => NORMALS.findIndex(m => m.every((v, i) => v === n[i]));
const outer = (home: Vec, n: Vec, dims: Vec) => n.every((v, i) => v === 0 || home[i] * v === dims[i] - 1);

/** 从外面看某一面时，哪边是右、哪边是上 */
export function faceAxes(n: Vec): { right: Vec; up: Vec } {
  if (n[1] === 1) return { right: [1, 0, 0], up: [0, 0, -1] };
  if (n[1] === -1) return { right: [1, 0, 0], up: [0, 0, 1] };
  return { right: [n[2], 0, -n[0]], up: [0, 1, 0] };
}
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 1 一整块：六面六只小动物 */
export const block: PuzzleDef = {
  id: 'block', dims: [1, 1, 1], start: create([1, 1, 1]), key: fullKey,
  moves: {
    fromRight: M('fromRight', 1, 'all', 3), fromLeft: M('fromLeft', 1, 'all', 1),
    fromTop: M('fromTop', 0, 'all', 1), fromBelow: M('fromBelow', 0, 'all', 3),
  },
  art: (_h, n) => `face:${ANIMALS[faceIndex(n)]}`,
};
/** 哪只小动物现在在前面 */
export function animalInFront(s: State): Animal {
  const i = NORMALS.findIndex(n => facing(s[0], n)[2] === 1);
  return ANIMALS[i];
}

/** 2 双层塔：楼上是头，楼下是身体 */
export const tower: PuzzleDef = {
  id: 'tower', dims: [1, 2, 1], start: create([1, 2, 1]),
  moves: { up: M('up', 1, 1, 3) },
  art: (h, n) => {
    if (!outer(h, n, tower.dims)) return null;
    if (n[1] !== 0) return n[1] === 1 ? 'roof' : null;
    return `${h[1] > 0 ? 'head' : 'body'}:${ANIMALS[faceIndex(n)]}`;
  },
  key: s => s.map(p => `${p.home[1]}:${p.rot[0]}`).join(';'),
};

/** 3 四块饼：前后各一张大图 */
export const pie: PuzzleDef = {
  id: 'pie', dims: [2, 2, 1], start: create([2, 2, 1]), key: fullKey,
  moves: { up: M('up', 1, 1, 2), side: M('side', 0, 1, 2) },
  art: (h, n) => {
    if (n[2] === 0) return null;
    const { right, up } = faceAxes(n);
    return `${n[2] > 0 ? 'whale' : 'garden'}:${dot(h, right) > 0 ? 1 : 0}${dot(h, up) > 0 ? 0 : 1}`;
  },
};

/** 4 小汉堡：楼上四块面包，楼下四块生菜 */
export const burger: PuzzleDef = {
  id: 'burger', dims: [2, 2, 2], start: create([2, 2, 2]),
  moves: { up: M('up', 1, 1, 3), side: M('side', 0, 1, 2) },
  art: (h, n) => (outer(h, n, burger.dims) ? (h[1] > 0 ? 'bun' : 'lettuce') : null),
  key: s => s.map(p => `${p.pos}${p.home[1]}`).sort().join(';'),
};

export const PUZZLES = { block, tower, pie, burger };
