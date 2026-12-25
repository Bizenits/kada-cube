import { expect, it } from 'vitest';
import { poly } from '../src/poly/puzzles.ts';
import { Drill } from '../src/tutorial/drill.ts';
import { algCase, demoCase, solveCase } from '../src/tutorial/model.ts';
import { dice } from './dice.ts';

const follow = (d: Drill, max = 400) => { let n = 0; for (; !d.done && n < max; n++) { const id = d.next; expect(id, '总知道下一步').toBeTruthy(); expect(d.turn(id!).ok).toBe(true); } expect(d.done).toBe(true); return n; };
it('跟着做：转错的一下不算，也不改变魔方', () => {
  const c = demoCase('cube3', { title: '', moves: 'U | @up', say: [], done: '' }), d = new Drill(poly('cube3'), c, true);
  expect(d.next).toBe('U'); const r = d.turn('F'); expect(r).toMatchObject({ ok: false, why: 'wrong', want: 'U' }); expect(d.state).toEqual(c.start);
  expect(follow(d)).toBe(5);
});
it('自己做：转偏了，先带他退回来，再接着做', () => {
  for (const id of ['cube3', 'pyraminx', 'bead', 'burger3', 'cube2']) for (let k = 0; k < 6; k++) {
    const r = dice(k + 9), p = poly(id), d = new Drill(p, solveCase(id, { kind: 'solve', ask: '', from: 1, to: 1 }, r), false), ids = p.spec.scramble;
    for (let i = 0; i < 12 && !d.done; i++) { d.turn(i % 3 === 1 ? ids[Math.floor(r() * ids.length)] : d.next!); }
    follow(d);
  }
});
it('只有一条公式的题，乱转以后也能退回来', () => {
  const d = new Drill(poly('fast3'), algCase('fast3', { kind: 'cases', ask: '', list: [{ name: '', moves: "R U R' U R U2 R'" }] }, 0, () => 0), false);
  for (const id of ['R', 'U', 'F', 'L2', 'D', 'B', "U'", 'R']) d.turn(id);
  follow(d);
});
it('退回一步，回到转之前的样子', () => {
  const d = new Drill(poly('cube3'), solveCase('cube3', { kind: 'solve', ask: '', to: 0 }, dice(4)), false), s = d.state;
  d.turn('R'); d.turn('F2'); d.undo(); d.undo(); expect(d.state).toEqual(s); expect(d.undo()).toBeNull(); follow(d);
});
