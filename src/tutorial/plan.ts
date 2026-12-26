/**
 * 教练：把“怎么还原”拆成一小步一小步。
 * 每一章有一个计分方法和几招（儿歌）。教练只用这一章教过的招，找出让分数变高的最短走法。
 * 所以孩子看到的每一步提示，都是课上学过的。
 */
import type { Poly, State } from '../poly/engine.ts';

export interface Act { seq: readonly string[]; song?: string }
export class View {
  readonly f: number;
  private present: Uint8Array | null = null;
  constructor(readonly p: Poly, readonly s: State) { this.f = p.frame(s); }
  app(c: number) { return this.p.app[c * this.p.n + this.s[c]]; }
  /** 现在有没有哪一块正好是这个样子 */
  has(app: number) {
    if (!this.present) { this.present = new Uint8Array(this.p.nApps); for (let c = 0; c < this.p.P; c++) this.present[this.app(c)] = 1; }
    return this.present[app] === 1;
  }
}
export interface Chapter {
  id: string;
  /** 完成了几个。越大越好 */
  score(v: View): number;
  total: number;
  acts: readonly Act[];
  /** 这一步的主角。只有学过的主角有颜色，别的先变灰；不写就全部有颜色 */
  mine?: readonly number[];
  /** 做好的那面朝上，看得见 */
  top?(v: View): boolean;
  /** 从这一步起，只看新的主角（四阶合好棱以后，当三阶重新开始） */
  fresh?: boolean;
  /** 这几块只看一种颜色（比如楼顶只看黄色） */
  only?: { cells: readonly number[]; colour: number };
  /** 哪些主角已经放好了 */
  who?(v: View): number[];
  /** 找走法时要分得清的块。不写就是全部 */
  cells?: readonly number[];
  /** 一组里的块看成一样的，只记位置 */
  alike?: readonly (readonly number[])[];
  /** 找走法之前先摆一下整个魔方 */
  first?(p: Poly, s: State): Act | null;
  /** 有固定做法时直接给出走法 */
  direct?(p: Poly, s: State): Act[];
  /** 最多看多少种样子 */
  limit?: number;
}
export interface Plan { chapter: number; acts: Act[]; moves: string[]; end: State }

export const act = (seq: string, song?: string): Act => ({ seq: seq.split(' '), song });
export const each = (seqs: string): Act[] => seqs.split(' ').map(x => act(x));

export const look = (p: Poly, s: State) => new View(p, s);
/** 第 q 个位置上是不是放对了 */
export const homeOk = (v: View, q: number) => { const h = v.p.home(q, v.f); return v.app(q) === h || (!v.p.unique && v.has(h)); };
export const count = <T>(xs: readonly T[], f: (x: T) => boolean) => { let n = 0; for (const x of xs) if (f(x)) n++; return n; };

/** 现在该学第几章：第一章没做完的。全做完返回 -1 */
export function chapterAt(p: Poly, chapters: readonly Chapter[], s: State): number {
  const v = look(p, s);
  return chapters.findIndex(c => c.score(v) < c.total);
}
export function progress(p: Poly, chapters: readonly Chapter[], s: State): [number, number] {
  const v = look(p, s), i = chapters.findIndex(c => c.score(v) < c.total);
  return i < 0 ? [chapters.length, 0] : [i, chapters[i].score(v)];
}

interface Node { s: State; act: Act | null; from: Node | null; cost: number }
/** 下一小步：让这一章的分数变高，前面几章都不能坏 */
export function next(p: Poly, chapters: readonly Chapter[], s: State, ready = false): Plan | null {
  const [k, now] = progress(p, chapters, s);
  if (k === chapters.length) return null;
  const pre = ready ? null : chapters[k].first?.(p, s);
  if (pre) { const r = next(p, chapters, p.run(s, pre.seq), true)!; return { ...r, acts: [pre, ...r.acts], moves: [...pre.seq, ...r.moves] }; }
  const known = chapters[k].direct?.(p, s);
  if (known) { const moves = known.flatMap(a => [...a.seq]); return { chapter: k, acts: known, moves, end: p.run(s, moves) }; }
  const ch = chapters[k], cells = ch.cells, all = ch.acts;
  const keyOf = (x: State) => {
    let o = '';
    if (ch.alike) { for (const g of ch.alike) o += String.fromCharCode(...g.map(c => p.pos[c * p.n + x[c]] + 32).sort((a, b) => a - b)); return o; }
    if (cells) for (const c of cells) o += String.fromCharCode(p.app[c * p.n + x[c]] + 32);
    else for (let c = 0; c < p.P; c++) o += String.fromCharCode(p.app[c * p.n + x[c]] + 32);
    return o + String.fromCharCode(x[p.P] + 32);
  };
  const cells2 = ch.alike?.flat() ?? cells;
  const idx = cells2 ? [...new Set([...cells2, ...p.frameCells, p.P])] : null;
  const buckets: Node[][] = [[{ s, act: null, from: null, cost: 0 }]], seen = new Set<string>();
  const limit = ch.limit ?? 60_000;
  for (let c = 0; c < buckets.length; c++) {
    for (const node of buckets[c] ?? []) {
      const key = keyOf(node.s);
      if (seen.has(key)) continue;
      seen.add(key);
      if (node.from) {
        const v = look(p, node.s);
        if (ch.score(v) > now) {
          const acts: Act[] = [];
          for (let n: Node | null = node; n?.act; n = n.from) acts.unshift(n.act);
          const moves = acts.flatMap(a => [...a.seq]), end = idx ? p.run(s, moves) : node.s, full = idx ? look(p, end) : v;
          if (chapters.slice(0, k).every(x => x.score(full) >= x.total)) return { chapter: k, acts, moves, end };
        }
      }
      if (seen.size > limit) throw new Error(`${p.id} 第 ${k + 1} 章「${ch.id}」找不到走法（${now}/${ch.total}）`);
      for (const a of all) {
        let t = node.s, ok = true;
        for (const id of a.seq) { if (!p.canTurn(t, id, idx ?? undefined)) { ok = false; break; } t = idx ? p.applyTo(t, id, idx) : p.apply(t, id); }
        if (!ok) continue;
        // 儿歌再长也只算两步，这样会先想到用儿歌
        const cost = c + (a.song ? 2 : a.seq.length);
        (buckets[cost] ??= []).push({ s: t, act: a, from: node, cost });
      }
    }
    buckets[c] = [];
  }
  throw new Error(`${p.id} 第 ${k + 1} 章「${ch.id}」走不到（${now}/${ch.total}）`);
}
/** 一路还原到某一章之前（不写就到最后） */
export function solveTo(p: Poly, chapters: readonly Chapter[], s: State, until = chapters.length): { state: State; moves: string[]; plans: Plan[] } {
  const moves: string[] = [], plans: Plan[] = [];
  for (let guard = 0; guard < 400; guard++) {
    const [k] = progress(p, chapters, s);
    if (k >= until) return { state: s, moves, plans };
    const plan = next(p, chapters, s)!;
    s = plan.end; moves.push(...plan.moves); plans.push(plan);
  }
  throw new Error(`${p.id} 一直还原不完`);
}
