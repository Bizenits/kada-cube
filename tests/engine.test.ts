import { describe, expect, it } from 'vitest';
import { METHODS } from '../src/tutorial/methods.ts';
import { poly } from '../src/poly/puzzles.ts';

describe('转动引擎', () => {
  it('每种转法都能转回去', () => {
    for (const id of METHODS) { const p = poly(id); for (const t of p.turns.keys()) if (p.canTurn(p.start, t)) expect(p.run(p.start, [t, p.inverse(t)]), `${id} ${t}`).toEqual(p.start); }
  });
  it('和已知的次数对得上：RU 要 105 遍，上楼歌 6 遍，才回到原样', () => {
    const p = poly('cube3'), order = (seq: string[]) => { let s = p.start, n = 0; do { s = p.run(s, seq); n++; } while (!p.solved(s)); return n; };
    expect(order(['R', 'U'])).toBe(105); expect(order(['R', 'U', "R'", "U'"])).toBe(6);
  });
  it('样子的总数和资料一致：圆珠魔塔 324，枫叶 29160，1×2×3 有 48', () => {
    const census = (id: string, moves: string[]) => {
      const p = poly(id), key = (s: Uint8Array) => String.fromCharCode(...p.apps(s)), seen = new Set([key(p.start)]);
      let edge = [p.start], depth = -1;
      while (edge.length) { depth++; const next: Uint8Array[] = []; for (const s of edge) for (const m of moves) { const t = p.apply(s, m), k = key(t); if (!seen.has(k)) { seen.add(k); next.push(t); } } edge = next; }
      return [seen.size, depth];
    };
    const four = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"];
    expect(census('bead', four)).toEqual([324, 4]);
    expect(census('ivy', four)).toEqual([29160, 8]);
    expect(census('brick', ['U', 'D', 'R'])).toEqual([48, 6]);
  });
});
