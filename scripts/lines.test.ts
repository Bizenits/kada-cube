// @vitest-environment jsdom
/** 把课里会说的每一句话列出来，存成 .cache/lines.json，拿去录音。LINES=1 npx vitest run scripts/lines.test.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { poly } from '../src/poly/puzzles.ts';
import { algCase, demoCase, faceCase, solveCase } from '../src/tutorial/model.ts';
import { LESSONS, LEVELS } from '../src/tutorial/levels/index.ts';
import { kin, SONGS, stepWord } from '../src/tutorial/words.ts';
import { FIXED } from '../src/ui/fixed.ts';
import { dice } from '../tests/dice.ts';
it.skipIf(!process.env.LINES)('列台词', () => {
  const all = new Map<string, string>(), add = (t: string | undefined, from: string) => { if (t) for (const a of [false, true]) { const x = kin(t, a); if (!all.has(x)) all.set(x, from); } }, rng = dice(3);
  const groups = (gs: any[] | null, id: string, from: string) => { for (const g of gs ?? []) { add(g.say, from); if (g.song) add(SONGS[g.song]?.name, 'song'); for (const m of g.ids) add(stepWord(id, m), 'step'); } };
  for (const s of Object.values(SONGS)) { add(s.name, 'song'); s.lines?.forEach(x => add(x, 'song')); }
  const tasks = (id: string, ts: readonly any[], from: string) => { for (const t of ts) { const on = t.on ?? id; add(t.ask, `${from} ask`); add(t.tip, `${from} tip`); add(t.no, `${from} no`); add(t.why, `${from} why`);
    if (t.kind === 'call') t.ids.forEach((m: string) => add(stepWord(on, m), 'step'));
    if (t.kind === 'face') { let now = poly(on).start; for (let i = 0; i < 60; i++) { const c = faceCase(rng, now); add(`把${c.name}转到前面来`, 'face'); now = c.target(now)!; } }
    if (t.kind === 'solve') for (let i = 0; i < 25; i++) { const c = solveCase(on, t, rng); let s = c.start; for (let k = 0; k < 60 && !c.goal(s); k++) { const g = c.think(s); if (!g?.length) break; groups(g, on, 'think'); s = poly(on).run(s, g.flatMap((x: any) => x.ids)); } }
    if (t.kind === 'cases') t.list.forEach((_: any, i: number) => groups(algCase(on, t, i, rng).think(algCase(on, t, i, rng).start), on, 'think')); } };
  for (const l of LESSONS) {
    add(l.title, `${l.id} title`); l.talks.forEach(k => add(k.text, `${l.id} talk`)); add(l.ask[0], `${l.id} ask`); add(l.ask[1], `${l.id} answer`); add(l.real, `${l.id} real`);
    for (const d of l.demos) { add(d.title, `${l.id} demo`); add(d.done, `${l.id} done`); groups(demoCase(l.puzzle, d).groups, l.puzzle, `${l.id} say`); d.say.forEach(x => add(x, `${l.id} say`)); }
    tasks(l.puzzle, l.tasks, l.id);
  }
  for (const t of FIXED) add(t, 'fixed'); for (const l of LEVELS) { add(`隔天还能做到，第 ${l.n} 级学会了。`, 'fixed'); add(l.exam.ask, 'exam'); tasks(l.exam.puzzle, l.exam.tasks, 'exam'); }
  const out = [...all].map(([text, from]) => ({ text, from, pack: /^(\d)-/.exec(from)?.[1] ?? 'c' })); mkdirSync('.cache', { recursive: true }); writeFileSync('.cache/lines.json', JSON.stringify(out, null, 1));
  const by: Record<string, [number, number]> = {}; for (const o of out) { const k = o.from.split(' ').at(-1)!; (by[k] ??= [0, 0])[0]++; by[k][1] += o.text.length; } console.log(out.length, out.reduce((n, o) => n + o.text.length, 0), JSON.stringify(by));
}, 60000);
