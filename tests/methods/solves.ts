import { expect, it } from 'vitest';
import { method } from '../../src/courses/methods.ts';
import { progress, solveTo } from '../../src/courses/plan.ts';
import { poly } from '../../src/poly/puzzles.ts';

/** 固定的随机数，出错时能重现 */
export const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
/** 从打乱走到还原。每一小步都要更进一步，前面做好的不能坏，每一章都要用得上 */
export const solves = (id: string, rounds: number) => it(id, () => {
    const p = poly(id), chapters = method(id), rng = seeded(7);
    expect(p.solved(p.start)).toBe(true);
    expect(progress(p, chapters, p.start)[0]).toBe(chapters.length);
    const used = new Set<string>();
    for (let i = 0; i < rounds; i++) {
      let s = p.scramble(rng).state, at: [number, number] = progress(p, chapters, s);
      const r = solveTo(p, chapters, s);
      for (const plan of r.plans) {
        // 每一小步都比上一步更进一步，前面做好的不会坏
        for (const t of plan.moves) { expect(p.canTurn(s, t)).toBe(true); s = p.apply(s, t); }
        const now = progress(p, chapters, s);
        expect(now[0] > at[0] || (now[0] === at[0] && now[1] > at[1])).toBe(true);
        at = now; used.add(chapters[plan.chapter].id);
      }
      expect(p.solved(s)).toBe(true);
    }
    expect([...used].sort()).toEqual(chapters.map(c => c.id).sort());
}, 60_000);
