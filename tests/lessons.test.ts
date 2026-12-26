import { describe, expect, it } from 'vitest';
import type { State } from '../src/poly/engine.ts';
import { poly } from '../src/poly/puzzles.ts';
import { algCase, demoCase, faceCase, parse, posed, same, songCase, solveCase, songsOf, type Case, type Task } from '../src/tutorial/model.ts';
import { LESSONS, LEVELS } from '../src/tutorial/levels/index.ts';
import { method } from '../src/tutorial/methods.ts';
import { look } from '../src/tutorial/plan.ts';
import { dice } from './dice.ts';

/** 照着提示一步一步做到好。每走一下都核对：说“做好了”的时候，画面必须和目标图一样 */
function play(id: string, c: Case, name: string, demo = false) {
  const p = poly(id); let s: State = c.start, turns = 0;
  const check = () => { const t = c.target(s); if (t && (c.goal(s) || !demo)) expect(same(p, s, t, c.focus), `${name}：做没做好，要和图一致（第 ${turns} 下）`).toBe(c.goal(s)); };
  expect(c.goal(s), `${name}：一开始不能就是好的`).toBe(false); check();
  for (let guard = 0; guard < 200 && !c.goal(s); guard++) {
    const plan = c.think(s); expect(plan, `${name}：第 ${turns} 下以后想不出下一步`).toBeTruthy();
    for (const m of plan!.flatMap(g => g.ids)) { expect(p.canTurn(s, m)).toBe(true); s = p.apply(s, m); turns++; check(); if (c.goal(s)) break; }
  }
  expect(c.goal(s), `${name}：最后要做好`).toBe(true);
  return turns;
}
const run = (id: string, t: Task, name: string) => {
  const on = t.on ?? id;
  if (t.kind === 'solve') for (let k = 0; k < (['cube4', 'mirror', 'skewb'].includes(on) ? 1 : 4); k++) play(on, solveCase(on, t, dice(k * 77 + 5)), `${name} ${t.ask}`);
  if (t.kind === 'cases') t.list.forEach((c, i) => play(on, algCase(on, t, i, dice(i)), `${name} ${c.name}`));
  if (t.kind === 'song') play(on, songCase(on, t), `${name} ${t.ask}`);
  if (t.kind === 'face') { let s = poly('block').start; const r = dice(3); for (let k = 0; k < 8; k++) { const c = faceCase(r, s); play('block', c, name); s = c.target(s)!; } }
  if (t.kind === 'call') for (const m of t.ids) expect(poly(on).turns.has(m), `${name} ${m}`).toBe(true);
  if (t.kind === 'find') { const p = poly(on), s = posed(on, { at: t.mix }); const n = p.cells.filter((c, i) => { const g = p.group[s[i]], v = c.c; return t.yes(c, g.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as [number, number, number], i); }).length; expect(n, `${name} 找得到`).toBeGreaterThan(0); expect(n).toBeLessThan(p.P); }
  if (t.kind === 'quiz') { expect(t.options[t.answer]).toBeTruthy(); if (t.at || t.todo) expect(poly(on).solved(posed(on, t)), `${name} 选择题的图`).toBe(false); }
};
it('九级一共 85 课，和方案一样', () => {
  expect(LEVELS.map(l => l.lessons.length)).toEqual([4, 6, 9, 8, 12, 14, 12, 10, 10]); expect(LESSONS.length).toBe(85);
  expect(new Set(LESSONS.map(l => l.id)).size).toBe(85);
});
for (const level of LEVELS) describe(`第 ${level.n} 级`, () => {
  for (const l of level.lessons) it(`${l.id} ${l.title}`, () => {
    expect(l.talks.length).toBeGreaterThan(0); expect(l.tasks.length).toBeGreaterThan(0);
    for (const t of l.talks) { posed(l.puzzle, t); expect(t.text.length, t.text).toBeLessThan(80); }
    for (const d of l.demos) {
      const c = demoCase(l.puzzle, d), n = d.moves.split('|').length, songs = parse(d.moves, songsOf(l.puzzle), d.say);
      if (d.say.length) expect(d.say.length, `${d.title}：每一组都要有一句话`).toBeLessThanOrEqual(Math.max(n, songs.length)), expect(d.say.length, `${d.title}：每一组都要有一句话`).toBeGreaterThanOrEqual(n);
      if (!d.from && d.from !== '') play(l.puzzle, c, `示范 ${d.title}`, true);
    }
    for (const t of l.tasks) run(l.puzzle, t, l.id);
  }, 30000);
  it('考核', () => { for (const t of level.exam.tasks) run(level.exam.puzzle, t, '考核'); }, 60000);
});

it('四阶拼白色中心：题目摆出来就看得见，照提示做完白色在上面', () => {
  const t = LESSONS.find(l => l.id === '7-7')!.tasks[0] as Parameters<typeof solveCase>[1], p = poly('cube4');
  for (let seed = 1; seed <= 6; seed++) {
    const c = solveCase('cube4', t, dice(seed)); let s = c.start;
    for (let i = 0; i < 30 && !c.goal(s); i++) s = p.run(s, c.think(s)!.flatMap(g => g.ids));
    expect(c.goal(s)).toBe(true); expect(method('cube4')[0].top!(look(p, s))).toBe(true);
  }
});
