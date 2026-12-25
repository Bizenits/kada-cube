/** 教程的积木：一课由哪些页组成，每一页的魔方从什么样子开始、做到什么样子算好 */
import type { Cell, Poly, State, V3 } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { method } from './methods.ts';
import { act, look, next, progress, solveTo, type Act, type Chapter } from './plan.ts';
import type { Focus } from '../stage/polyscene.ts';

export type Rng = () => number;
/** 哪些块有颜色：数字表示“学到第几步为止”，all 是全部，也可以自己挑 */
export type Lit = number | 'all' | ((c: Cell, i: number) => boolean) | { upto: number; plus?: (c: Cell) => boolean; only?: (c: Cell) => boolean; colour?: number };
/** at：从还原好的样子转几下；todo：转完这几下就还原，倒着推出来 */
export interface Talk { text: string; at?: string; todo?: string; lit?: Lit; point?: (c: Cell, i: number) => boolean }
export interface Demo {
  title: string;
  /** 一组一组的转法，用 | 隔开。@up 是上楼歌，@up*2 是唱两遍 */
  moves: string;
  /** 每一组为什么这样转 */
  say: readonly string[];
  /** 做完应该看到什么 */
  done: string;
  lit?: Lit;
  /** 做完以后的样子（从还原好的魔方再转几下），不写就是全部还原 */
  end?: string;
  /** 从哪里开始；不写就从“做完的样子”倒着推出来 */
  from?: string;
  /** 只讲道理，不用孩子照着做 */
  watch?: boolean;
}
/** on：这一题换成别的魔方做 */
export type Task = { on?: string } & (
  /** 自己把魔方转到目标的样子 */
  | { kind: 'solve'; ask: string; to: number; from?: number; last?: number; count?: number; song?: string; max?: number; tip?: string; loose?: string; chapters?: () => Chapter[]; lit?: Lit; goal?: string }
  /** 给定几道题，每题用一条公式做完 */
  | { kind: 'cases'; ask: string; list: readonly { name: string; moves: string; end?: string }[]; count?: number; tip?: string; lit?: Lit; turnTop?: boolean; name?: boolean }
  /** 听到一句，转一下 */
  | { kind: 'call'; ask: string; ids: readonly string[]; count?: number; sign?: boolean }
  /** 把一首歌从头唱到尾，不看提示 */
  | { kind: 'song'; ask: string; moves: string; count?: number; tip?: string; times?: string }
  /** 点一点哪一块 */
  | { kind: 'find'; ask: string; yes: (c: Cell, at: V3, i: number) => boolean; no: string; mix?: string; lit?: Lit }
  /** 选一选 */
  | { kind: 'quiz'; ask: string; options: readonly string[]; answer: number; why: string; at?: string; todo?: string; lit?: Lit }
  /** 用真魔方计时 */
  | { kind: 'timer'; ask: string; goal: number; puzzle?: string; five?: boolean }
  /** 转到前面是谁 */
  | { kind: 'face'; ask: string; count?: number });
export interface Lesson {
  id: string; level: number; n: number; title: string; puzzle: string;
  /** 今天学什么 */
  talks: readonly Talk[];
  demos: readonly Demo[];
  tasks: readonly Task[];
  /** 说一说：问题和参考答案 */
  ask: readonly [string, string];
  /** 拿真魔方或者身边的东西怎么练 */
  real: string;
}
export interface Level {
  n: number; name: string; stage: string; age: string; idea: string; pass: string; puzzles: readonly string[]; lessons: readonly Lesson[];
  /** 考核 */
  exam: { ask: string; puzzle: string; tasks: readonly Task[] };
}

export interface Group { ids: string[]; song?: string; say?: string }
/** 把课里写的转法拆成一组一组 */
export function parse(moves: string, songs: Readonly<Record<string, string>>, say: readonly string[] = []): Group[] {
  return moves.split('|').flatMap((part, i): Group[] => {
    const t = part.trim(), m = /^@(\w+?)(?:\*(\d))?$/.exec(t);
    if (!t) return [];
    if (!m) return [{ ids: t.split(/\s+/), say: say[i] }];
    const ids = songs[m[1]]; if (!ids) throw new Error(`没有这首歌：${t}`);
    return Array.from({ length: Number(m[2] ?? 1) }, (_, k) => ({ ids: ids.split(' '), song: m[1], say: k ? undefined : say[i] }));
  });
}
export const invert = (p: Poly, ids: readonly string[]) => [...ids].reverse().map(id => p.inverse(id));
/** 整个魔方转到某个方向时，这个样子会变成什么 */
export function turned(p: Poly, s: State, frame: number): State { const o = s.slice(); for (let i = 0; i < o.length; i++) o[i] = p.mul[frame * p.n + s[i]]; return o; }

/** 学到第 k 步为止，哪些块有颜色 */
export function focusOf(p: Poly, lit: Lit | undefined, chapters: readonly Chapter[] = method(p.id)): Focus | null {
  if (lit === undefined || lit === 'all') return null;
  if (typeof lit === 'function') return { cells: p.cells.flatMap((c, i) => (lit(c, i) ? [i] : [])) };
  const upto = typeof lit === 'number' ? lit : lit.upto, cells = new Set<number>(); let only: Focus['only'];
  if (upto < 0) for (const c of p.centres) cells.add(c);
  for (const c of chapters.slice(0, upto + 1)) { if (!c.mine) return null; if (c.fresh) cells.clear(); only = c.only; for (const i of c.mine) cells.add(i); }
  if (typeof lit !== 'number') { if (lit.plus) p.cells.forEach((c, i) => { if (lit.plus!(c)) cells.add(i); }); if (lit.only) only = { cells: p.cells.flatMap((c, i) => (lit.only!(c) ? [i] : [])), colour: lit.colour ?? 0 }; }
  return cells.size + (only?.cells.length ?? 0) >= p.P && !only ? null : { cells: [...cells], only };
}
/** 有颜色的地方，和目标图是不是一模一样 */
export function same(p: Poly, a: State, b: State, focus: Focus | null): boolean {
  const cells = focus ? focus.cells : p.cells.map((_, i) => i), apps = (s: State) => cells.map(c => p.app[c * p.n + s[c]]).sort((x, y) => x - y).join();
  if (apps(a) !== apps(b)) return false;
  if (!focus?.only) return true;
  const { cells: some, colour } = focus.only, dirs = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]] as const;
  const spots = (s: State) => some.flatMap(c => dirs.flatMap((d, k) => (p.colourAt(p.app[c * p.n + s[c]], [...d]) === colour ? [`${p.pos[c * p.n + s[c]]}:${k}`] : []))).sort().join();
  return spots(a) === spots(b);
}

/** 一道题：从哪里开始、做好是什么样、下一步怎么想 */
export interface Case {
  start: State;
  /** 做好了吗 */
  goal(s: State): boolean;
  /** 目标图。没有就说明为什么没有（比如位置可以不一样） */
  target(s: State): State | null;
  focus: Focus | null;
  /** 从这个样子出发，接下来怎么做；想不出来返回 null */
  think(s: State): Group[] | null;
  name?: string;
  /** 这道题只许用这几种转法 */
  only?: readonly string[];
  /** 要把 think 给的每一下都做完才算好。转一圈又回到原样的，一开始就和目标一样，不能只看样子 */
  through?: boolean;
}
export const toGroups = (acts: readonly Act[]): Group[] => {
  const out: Group[] = [];
  for (const a of acts) { const last = out.at(-1); if (a.song) out.push({ ids: [...a.seq], song: a.song }); else if (last && !last.song) last.ids.push(...a.seq); else out.push({ ids: [...a.seq] }); }
  return out;
};
const eq = (a: State, b: State) => a.every((x, i) => x === b[i]);

/** 讲解页和选择题里魔方的样子 */
export function posed(puzzle: string, t: { at?: string; todo?: string }): State {
  const p = poly(puzzle), ids = (m: string) => parse(m, songsOf(puzzle)).flatMap(g => g.ids);
  return t.todo ? p.run(p.start, invert(p, ids(t.todo))) : p.run(p.start, ids(t.at ?? ''));
}
export function demoCase(puzzle: string, d: Demo): Case & { groups: Group[]; end: State } {
  const p = poly(puzzle), groups = parse(d.moves, songsOf(puzzle), d.say), ids = groups.flatMap(g => g.ids);
  const end = d.from !== undefined ? p.run(p.start, [...split(d.from), ...ids]) : p.run(p.start, split(d.end ?? '')), start = d.from !== undefined ? p.run(p.start, split(d.from)) : p.run(end, invert(p, ids));
  for (let s = start, i = 0; i < ids.length; i++) { if (!p.canTurn(s, ids[i])) throw new Error(`${puzzle}：${d.title} 第 ${i + 1} 下转不动`); s = p.apply(s, ids[i]); }
  return { groups, start, end, goal: s => eq(s, end), target: () => end, focus: focusOf(p, d.lit), think: s => (eq(s, start) ? groups : null), through: true };
}
export const split = (t: string) => t.split(/\s+/).filter(Boolean);
const extra: Record<string, Record<string, string>> = {};
/** 每种魔方会唱哪些歌，从解法里收集 */
export function songsOf(puzzle: string): Record<string, string> {
  if (!extra[puzzle]) { const o: Record<string, string> = extra[puzzle] = { up: "R U R' U'", back: "U R U' R'" }; for (const c of method(puzzle)) for (const a of c.acts) if (a.song) o[a.song] ??= a.seq.join(' '); }
  return extra[puzzle];
}

/** 从一堆打乱里，挑出正好差最后几块的题 */
export function solveCase(puzzle: string, t: Extract<Task, { kind: 'solve' }>, rng: Rng): Case {
  const p = poly(puzzle), ch = t.chapters?.() ?? method(puzzle), to = t.to, from = t.from ?? to, focus = focusOf(p, t.lit ?? to, ch);
  const list = ch.slice(0, to + 1), goal = (s: State) => { const v = look(p, s); return list.every(c => c.score(v) >= c.total); };
  const think = (s: State) => { const n = next(p, list, s); return n && toGroups(n.acts); };
  const final = t.goal === undefined ? p.start : p.run(p.start, split(t.goal));
  const target = (s: State) => (t.loose ? null : turned(p, final, p.frame(s)));
  let start: State | null = null, best = Infinity;
  for (let k = 0; k < 60; k++) {
    let s = p.scramble(rng).state;
    if (from > 0) s = solveTo(p, ch, s, from).state;
    // 只解一遍：后面要的长短、做好的样子，都从这一遍里拿
    const all = t.last || t.max || ch[to].top ? solveTo(p, list, s, to + 1).plans : null; let rest = all;
    if (t.last) {
      if (all!.filter(x => x.chapter === to).length < t.last) continue;
      const cut = all!.length - t.last; if (cut > 0) s = all![cut - 1].end; rest = all!.slice(-t.last);
    }
    if (goal(s)) continue;
    if (t.song && !next(p, list, s)!.acts.some(a => a.song && t.song!.split(' ').includes(a.song))) continue;
    if (t.max) { const size = rest!.reduce((n, x) => n + x.moves.length, 0); if (size > t.max) { if (size < best) { best = size; start = s; } continue; } }
    // 拼好以后要看得见：先把整个魔方拿好，让做好的那面朝上
    const top = ch[to].top;
    if (top) {
      const end = rest!.at(-1)!.end, hold = ['', 'x2', 'x', "x'", 'z', "z'"].find(h => top(look(p, p.run(end, split(h))))) ?? '', u = p.run(s, split(hold));
      if (hold && k < 20 && !top(look(p, solveTo(p, list, u, to + 1).state))) continue; s = u;
    }
    start = s; break;
  }
  if (!start) throw new Error(`${puzzle} 出不了题：${t.ask}`);
  return { start, goal, target, focus, think };
}
export function algCase(puzzle: string, t: Extract<Task, { kind: 'cases' }>, i: number, rng: Rng): Case {
  const p = poly(puzzle), c = t.list[i], ids = parse(c.moves, songsOf(puzzle)).flatMap(g => g.ids), end = p.run(p.start, split(c.end ?? '')), focus = focusOf(p, t.lit);
  const pre = t.turnTop ? ['', 'U', 'U2', "U'"][Math.floor(rng() * 4)] : '', groups: Group[] = [...(pre ? [{ ids: [pre], say: '先把楼上转到和图一样的方向' }] : []), { ids }];
  const start = p.run(p.run(end, invert(p, ids)), pre ? [p.inverse(pre)] : []);
  return { start, name: c.name, focus, target: s => turned(p, end, p.frame(s)), goal: s => same(p, s, turned(p, end, p.frame(s)), focus), think: s => (eq(s, start) ? groups : null) };
}
export function songCase(puzzle: string, t: Extract<Task, { kind: 'song' }>): Case {
  const p = poly(puzzle), groups = parse(t.moves, songsOf(puzzle)), ids = groups.flatMap(g => g.ids), start = p.run(p.start, invert(p, ids));
  return { start, focus: null, target: () => p.start, goal: s => eq(s, p.start), think: s => (eq(s, start) ? groups : null), through: eq(start, p.start) };
}
/** 只有几种转法的小魔方：直接找最短的走法 */
export function reach(p: Poly, from: State, ids: readonly string[], goal: (s: State) => boolean, limit = 40000): string[] | null {
  const seen = new Map<string, [string, string] | null>([[from.join(), null]]); let layer: State[] = [from];
  while (layer.length && seen.size < limit) {
    const out: State[] = [];
    for (const s of layer) {
      if (goal(s)) { const path: string[] = []; for (let k = s.join(), b = seen.get(k); b; b = seen.get(k)) { path.unshift(b[1]); k = b[0]; } return path; }
      for (const id of ids) { const t = p.apply(s, id), k = t.join(); if (!seen.has(k)) { seen.set(k, [s.join(), id]); out.push(t); } }
    }
    layer = out;
  }
  return null;
}
export const FRONT: Readonly<Record<string, { name: string; dir: [number, number, number] }>> = {
  bunny: { name: '小兔', dir: [0, 0, 1] }, bear: { name: '小熊', dir: [1, 0, 0] }, frog: { name: '小青蛙', dir: [0, 0, -1] }, cat: { name: '小猫', dir: [-1, 0, 0] }, chick: { name: '小鸡', dir: [0, 1, 0] }, pig: { name: '小猪', dir: [0, -1, 0] },
};
/** 一整块：把某只小动物转到前面。只要那一面朝前就算对 */
export function faceCase(rng: Rng, now: State): Case & { who: string } {
  const p = poly('block'), front = (s: State) => Object.keys(FRONT).find(k => { const g = p.group[s[0]], d = FRONT[k].dir; return g[2][0] * d[0] + g[2][1] * d[1] + g[2][2] * d[2] > 0.9; })!;
  // 只左右转，这样小动物都站得正正的
  const all = ['bunny', 'bear', 'frog', 'cat'].filter(k => k !== front(now)), who = all[Math.floor(rng() * all.length)], ids = ['y', "y'"];
  const path = (s: State) => reach(p, s, ids, x => front(x) === who)!, end = p.run(now, path(now));
  return { who, name: FRONT[who].name, start: now, focus: null, only: ids, goal: s => eq(s, end), target: () => end, think: s => { const q = path(s); return q.length ? [{ ids: q }] : null; } };
}
export { act, progress };
