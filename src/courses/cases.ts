/** 给每个环节出题。小魔方现场打乱；大魔方用提前算好的题，手机上也不用等。 */
import type { Poly, State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import type { Phase, Rng } from '../lessons/lessons.ts';
import type { Course, Unit } from './courses.ts';
import { method } from './methods.ts';
import { next, progress, solveTo, type Plan } from './plan.ts';
import { POOL } from './pool.ts';

export interface Case { state: State; size: number }
const KIN: Record<string, readonly string[]> = { dadR: ['dadR', 'dadL'], round: ['round', 'flip'], corners: ['corners', 'both'] };
const fits = (u: Unit, plan: Plan) => {
  if (u.steps && (plan.moves.length < u.steps[0] || plan.moves.length > u.steps[1])) return false;
  if (u.only && !plan.moves.every(m => u.only!.includes(m))) return false;
  return !u.song || plan.acts.some(a => a.song && (KIN[u.song!] ?? [u.song!]).includes(a.song));
};
/** 打乱后一路做到这一步，把中间遇到的每一小步都记下来当题目 */
export function gather(id: string, u: Unit, rng: Rng, want: number, tries: number): { steps: Case[]; entries: Case[] } {
  const p = poly(id), m = method(id), steps: Case[] = [], entries: Case[] = [];
  if (u.steps) {
    const ids = u.only ?? p.spec.scramble, seen = new Set<string>();
    for (let t = 0; t < 400 && steps.length < want; t++) {
      let s = p.start; for (let i = 0; i < u.steps[1]; i++) s = p.apply(s, ids[Math.floor(rng() * ids.length)]);
      const plan = p.solved(s) ? null : next(p, m, s), k = s.join();
      if (plan && fits(u, plan) && !seen.has(k)) { seen.add(k); steps.push({ state: s, size: plan.moves.length }); }
    }
    return { steps, entries: steps };
  }
  for (let t = 0; t < tries && (steps.length < want || entries.length < want); t++) {
    const r = solveTo(p, m, p.scramble(rng).state, u.from);
    let s = r.state;
    const [k] = progress(p, m, s);
    if (k > u.to || k >= m.length) continue;
    entries.push({ state: s, size: 0 });
    for (let g = 0; g < 60 && progress(p, m, s)[0] <= u.to && progress(p, m, s)[0] < m.length; g++) {
      const plan = next(p, m, s)!;
      if (fits(u, plan)) steps.push({ state: s, size: plan.moves.length });
      if (steps.length > want * 6) break;
      s = plan.end;
    }
  }
  steps.sort((a, b) => a.size - b.size);
  if (!steps.length || !entries.length) throw new Error(`${id} ${u.id} 出不了题`);
  return { steps, entries };
}
export const pack = (s: State) => btoa(String.fromCharCode(...s));
const unpack = (t: string): State => Uint8Array.from(atob(t), c => c.charCodeAt(0));

export class Cases {
  private live: ReturnType<typeof gather> | null = null;
  private readonly p: Poly;
  constructor(private course: Course, private unit: Unit, private rng: Rng) { this.p = poly(course.id); }
  get(phase: Phase, index: number): State {
    if (this.unit.id === 'all') return this.p.scramble(this.rng).state;
    const ready = POOL[`${this.course.id}/${this.unit.id}`];
    if (ready) return unpack(phase === 'look' ? ready[0] : phase === 'follow' ? ready[1 + index % 2] : phase === 'link' ? ready[3 + index % 2] : ready[5 + Math.floor(this.rng() * (ready.length - 5))]);
    this.live ??= gather(this.course.id, this.unit, this.rng, 9, 24);
    const { steps, entries } = this.live, at = (k: number) => steps[Math.min(steps.length - 1, Math.floor(k))].state;
    if (phase === 'look') return at(0);
    if (phase === 'follow') return at(1 + index);
    if (phase === 'link') return at(steps.length * (0.4 + 0.3 * index));
    return entries[Math.floor(this.rng() * entries.length)].state;
  }
}
