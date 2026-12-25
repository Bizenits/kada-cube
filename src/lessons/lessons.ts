import { apply, facing, type Move, type State } from '../puzzles/cuboid.ts';
import { ANIMALS, NORMALS, animalInFront, block, burger, faceAxes, pie, tower, type Animal, type PuzzleDef } from '../puzzles/defs.ts';

/** 看一遍、跟着做、连起来、自己来 */
export const PHASES = ['look', 'follow', 'link', 'solo'] as const;
export type Phase = (typeof PHASES)[number];
export type Rng = () => number;
export interface Round { state: State; goal(s: State): boolean; target?: Animal }

export interface Lesson {
  id: string;
  puzzle: PuzzleDef;
  /** 画面里从哪个角度看：左右、上下（度） */
  view: { yaw: number; pitch: number };
  /** 每个环节的一题 */
  round(phase: Phase, index: number, rng: Rng): Round;
  /** 完成后把画面摆正 */
  tidy?(s: State): Move | null;
  /** 点到某一块某一面时，孩子想转什么 */
  onTap(pos: readonly number[], normal: readonly number[]): string | null;
  /** 在魔方上滑动时，孩子想转什么 */
  onSwipe(dir: 'left' | 'right' | 'up' | 'down', pos: readonly number[] | null): string | null;
  /** 提示时只用这些转法（都是看得见、点得到的）。不写就是全部 */
  hintMoves?: readonly string[];
  /** 画面上的转动按钮 */
  handles: readonly string[];
}

const run = (d: PuzzleDef, ...ids: string[]) => ids.reduce((s, id) => apply(s, d.moves[id]), d.start);
const pick = <T>(xs: readonly T[], rng: Rng) => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))];
const same = (d: PuzzleDef) => { const k = d.key(d.start); return (s: State) => d.key(s) === k; };

const find = (state: State, target: Animal): Round => ({ state, target, goal: s => animalInFront(s) === target });

export const LESSONS: readonly Lesson[] = [
  {
    id: 'block', puzzle: block, view: { yaw: -32, pitch: 24 }, handles: [], hintMoves: ['fromRight', 'fromTop'],
    round(phase, index, rng) {
      if (phase === 'look') return find(block.start, 'frog');
      if (phase === 'follow') return index ? find(run(block, 'fromRight'), 'cat') : find(block.start, 'frog');
      if (phase === 'link') return find(run(block, 'fromRight', 'fromRight'), index ? 'bear' : 'bunny');
      // 自己来：先随便转几下，再找一只现在看不见的小动物
      let s = block.start;
      for (let i = 0; i < 3; i++) s = apply(s, pick(Object.values(block.moves), rng));
      const seen = new Set(['fromRight', 'fromTop'].map(id => animalInFront(apply(s, block.moves[id]))).concat(animalInFront(s)));
      return find(s, pick(ANIMALS.filter(a => !seen.has(a)), rng));
    },
    tidy(s) {
      // 前面那只小动物的头朝哪边，就转回朝上
      const n = NORMALS.find(v => facing(s[0], v)[2] === 1)!;
      const [x, y] = facing(s[0], faceAxes(n).up);
      return y === 1 ? null : { id: 'tidy', axis: 2, layer: 'all', turns: y === -1 ? 2 : x === 1 ? 1 : 3 };
    },
    onTap: (_p, n) => (n[0] === 1 ? 'fromRight' : n[0] === -1 ? 'fromLeft' : n[1] === 1 ? 'fromTop' : n[1] === -1 ? 'fromBelow' : null),
    onSwipe: d => ({ left: 'fromRight', right: 'fromLeft', down: 'fromTop', up: 'fromBelow' })[d],
  },
  {
    id: 'tower', puzzle: tower, view: { yaw: -36, pitch: 22 }, handles: [],
    round(phase, index, rng) {
      // 楼上只朝一个方向转，转满 4 下回到原处
      const need = phase === 'look' || phase === 'follow' ? 1 : phase === 'link' ? 2 + index : 1 + Math.floor(rng() * 3);
      return { state: run(tower, ...Array(4 - need).fill('up')), goal: same(tower) };
    },
    onTap: p => (p[1] > 0 ? 'up' : null),
    onSwipe: (d, p) => ((d === 'left' || d === 'right') && p && p[1] > 0 ? 'up' : null),
  },
  {
    id: 'pie', puzzle: pie, view: { yaw: -20, pitch: 14 }, handles: ['up', 'side'],
    round(phase, index, rng) {
      const goal = same(pie);
      if (phase === 'look') return { state: run(pie, 'up'), goal };
      if (phase === 'follow') return { state: run(pie, index ? 'side' : 'up'), goal };
      if (phase === 'link') return { state: index ? run(pie, 'up', 'side') : run(pie, 'side', 'up'), goal };
      const first = pick(['up', 'side'], rng);
      return { state: index === 0 ? run(pie, first) : run(pie, first, first === 'up' ? 'side' : 'up'), goal };
    },
    onTap: p => (p[1] > 0 ? 'up' : p[0] > 0 ? 'side' : null),
    onSwipe: (d, p) => (!p ? null : d === 'left' || d === 'right' ? (p[1] > 0 ? 'up' : null) : p[0] > 0 ? 'side' : null),
  },
  {
    id: 'burger', puzzle: burger, view: { yaw: -34, pitch: 24 }, handles: ['up', 'side'],
    round(phase, index, rng) {
      const goal = same(burger);
      if (phase === 'look' || phase === 'follow') return { state: run(burger, 'side'), goal };
      const turns = phase === 'link' ? 3 - index : index === 0 ? 0 : 1 + Math.floor(rng() * 3);
      return { state: run(burger, 'side', ...Array(turns).fill('up')), goal };
    },
    onTap: p => (p[1] > 0 ? 'up' : p[0] > 0 ? 'side' : null),
    onSwipe: (d, p) => (!p ? null : d === 'left' || d === 'right' ? (p[1] > 0 ? 'up' : null) : p[0] > 0 ? 'side' : null),
  },
];
export const lessonById = (id: string) => LESSONS.find(l => l.id === id)!;
