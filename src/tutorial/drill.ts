/** 跟着孩子转：知道现在该转哪一下，转偏了知道怎么退回来，做好了马上知道 */
import { base, type Poly, type State } from '../poly/engine.ts';
import type { Case, Group } from './model.ts';

/** 两个转法合起来还差多少。不是同一层就返回 null，刚好转到返回空字符串 */
export function rest(p: Poly, want: string, did: string): string | null {
  const a = p.turn(want), b = p.turn(did);
  if (base(want) !== base(did) || !!a.whole !== !!b.whole) return null;
  const norm = (x: number) => { x = ((x % 360) + 540) % 360 - 180; return x === -180 ? 180 : x; };
  const left = norm(a.angle - b.angle);
  if (Math.abs(left) < 0.01) return '';
  if (Math.abs(left) >= Math.abs(norm(a.angle)) - 0.01) return null;
  for (const t of p.turns.values()) if (base(t.id) === base(want) && !!t.whole === !!a.whole && Math.abs(norm(t.angle - left)) < 0.01) return t.id;
  return null;
}
export interface Strip { groups: Group[]; group: number; at: number; undo: string | null }
export type Turned = { ok: false; why: 'stuck' | 'only' | 'wrong'; want: string | null } | { ok: true; done: boolean };

export class Drill {
  state: State;
  /** 孩子转过的每一下，用来退回去 */
  readonly past: string[] = [];
  private from: State;
  private since: string[] = [];
  private plan: { groups: Group[]; todo: { id: string; group: number }[]; undo: string[] } | null = null;
  /** strict：跟着做的时候，只接受该转的那一下 */
  constructor(readonly p: Poly, readonly task: Case, readonly strict: boolean) { this.state = this.from = task.start; }
  get done(): boolean {
    if (!this.task.through) return this.task.goal(this.state);
    this.plan ??= this.lay();
    return !!this.plan && !this.plan.undo.length && !this.plan.todo.length;
  }
  private lay() { const groups = this.task.think(this.from); return groups && { groups, todo: groups.flatMap((g, i) => g.ids.map(id => ({ id, group: i }))), undo: [] as string[] }; }

  /** 现在该转哪一下 */
  get next(): string | null {
    if (this.done) return null;
    if (!this.plan) {
      this.plan = this.lay(); if (!this.plan) return null;
      for (const id of this.since) this.track(id);
    }
    if (!this.task.through && (this.plan.undo.length > 4 || (!this.plan.todo.length && !this.plan.undo.length))) {
      // 走得太远，或者这一段走完了：从现在的样子重新想。想不出来就老老实实退回去
      const fresh = this.task.think(this.state);
      if (fresh) { this.from = this.state; this.since = []; this.plan = null; return this.next; }
    }
    return this.plan.undo[0] ?? this.plan.todo[0]?.id ?? null;
  }
  strip(): Strip | null {
    if (this.next === null || !this.plan) return null;
    const q = this.plan, group = q.todo[0]?.group ?? q.groups.length - 1, left = q.todo.filter(t => t.group === group).length;
    return { groups: q.groups, group, at: q.groups[group].ids.length - left, undo: q.undo[0] ?? null };
  }
  private track(id: string) {
    const q = this.plan!, want = q.undo[0] ?? q.todo[0]?.id, left = want ? rest(this.p, want, id) : null;
    if (left === null) {
      const back = this.p.inverse(id), top = q.undo[0], sum = top && base(top) === base(id) ? this.join(back, top) : null;
      if (sum === null) q.undo.unshift(back); else if (sum === '') q.undo.shift(); else q.undo[0] = sum;
    } else if (q.undo.length) { if (left) q.undo[0] = left; else q.undo.shift(); } else if (left) q.todo[0] = { ...q.todo[0], id: left }; else q.todo.shift();
  }
  private join(a: string, b: string): string | null {
    const p = this.p, start = p.run(this.state, []), s = p.canTurn(start, a) ? p.apply(start, a) : null;
    if (!s || !p.canTurn(s, b)) return null;
    const e = p.apply(s, b);
    if (e.every((x, i) => x === start[i])) return '';
    for (const t of p.turns.values()) if (base(t.id) === base(a) && p.canTurn(start, t.id)) { const z = p.apply(start, t.id); if (z.every((x, i) => x === e[i])) return t.id; }
    return null;
  }
  /** 孩子转了一下 */
  turn(id: string): Turned {
    const want = this.next;
    if (!this.p.canTurn(this.state, id)) return { ok: false, why: 'stuck', want };
    if (this.task.only && !this.task.only.includes(id)) return { ok: false, why: 'only', want };
    if (this.strict && (!want || rest(this.p, want, id) === null)) return { ok: false, why: 'wrong', want };
    this.state = this.p.apply(this.state, id); this.past.push(id);
    if (this.plan) this.track(id);
    this.since.push(id);
    return { ok: true, done: this.done };
  }
  /** 退回一步要怎么转 */
  get back(): string | null { const last = this.past.at(-1); return last ? this.p.inverse(last) : null; }
  undo(): string | null {
    const id = this.back; if (!id) return null;
    this.past.pop(); this.state = this.p.apply(this.state, id);
    if (this.plan) this.track(id); this.since.push(id);
    return id;
  }
}
