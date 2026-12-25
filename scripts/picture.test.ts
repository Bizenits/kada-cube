// @vitest-environment jsdom
/** 每一课都做到“做好了”，再把眼前的魔方和参考图各画一遍，一个点一个点地比。LEVEL=7 GLDIR=… SHOTS=1 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { expect, it } from 'vitest';
import { poly } from '../src/poly/puzzles.ts';
import { Drill } from '../src/tutorial/drill.ts';
import { LEVELS } from '../src/tutorial/levels/index.ts';
import { algCase, demoCase, solveCase, type Case } from '../src/tutorial/model.ts';
import { VIEWS } from '../src/tutorial/views.ts';
import { dice } from '../tests/dice.ts';
import type { Focus } from '../src/stage/polyscene.ts';
import type { Stage } from '../src/stage/stage.ts';
import type { State } from '../src/poly/engine.ts';
import { lab } from './lab.ts';
/** 拍一张，把像素拿出来 */
const shoot = (stage: Stage, id: string, s: State, focus: Focus | null) => { (stage.album as any).kept.clear(); expect(stage.photo(id, s, focus, VIEWS[id])).not.toBeNull(); return stage.album.film.slice(); };

it.skipIf(!process.env.LEVEL)('画面和参考图一样', () => {
  const { stage } = lab(260, 260), rng = dice(9), bad: string[] = [], pairs: Uint8Array[][] = [];
  for (const l of LEVELS[Number(process.env.LEVEL) - 1].lessons) {
    const jobs: [string, string, Case][] = l.demos.map(d => [d.title, l.puzzle, demoCase(l.puzzle, d)]);
    for (const t of l.tasks) { const on = t.on ?? l.puzzle; for (let i = 0; i < 4; i++) { if (t.kind === 'solve') jobs.push([t.ask, on, solveCase(on, t, rng)]); if (t.kind === 'cases') jobs.push([t.ask, on, algCase(on, t, i % t.list.length, rng)]); } }
    for (const [name, id, c] of jobs) {
      const d = new Drill(poly(id), c, false); for (let i = 0; i < 400 && !d.done; i++) d.turn(d.next!); expect(d.done).toBe(true);
      const want = c.target(d.state); if (!want) continue; const px = [d.state, want].map(s => shoot(stage, id, s, c.focus)), [a, b] = px; let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
      if (n > (l.puzzle === 'skewb' ? 300 : 40)) { bad.push(`${l.id} ${name} 差 ${n} 点`); pairs.push(px); }
    }
  }
  if (pairs.length) { mkdirSync('.cache', { recursive: true }); const c = createCanvas(520, 260 * Math.min(pairs.length, 6)), g = c.getContext('2d'); pairs.slice(0, 6).forEach((p, i) => p.forEach((q, k) => { const im = g.createImageData(260, 260); im.data.set(q); g.putImageData(im, k * 260, i * 260); })); writeFileSync(`.cache/pair${process.env.LEVEL}.png`, c.toBuffer('image/png')); }
  expect(bad).toEqual([]);
}, 100000);
it.skipIf(!process.env.LEVEL)('自己的画布坏了，借课上那块拍，拍出来一样，也不弄乱课上的魔方', () => {
  const { stage } = lab(520, 520), album = stage.album as any, id = 'cube3', dots = () => album.film.slice() as Uint8Array;
  const s = poly(id).start, good = shoot(stage, id, s, null); album.kept.clear(); album.own = () => false;
  expect(stage.photo(id, s, null, VIEWS[id])).toBeNull(); expect(stage.photo(id, s, null, VIEWS[id])).toBeNull(); expect(album.notes.blank).toBe(1); album.rest = 0; const lent = stage.photo(id, s, null, VIEWS[id]); expect(lent).not.toBeNull();
  const b = dots(); let n = 0; for (let i = 0; i < b.length; i += 4) if (Math.abs(b[i] - good[i]) + Math.abs(b[i + 1] - good[i + 1]) + Math.abs(b[i + 2] - good[i + 2]) + Math.abs(b[i + 3] - good[i + 3]) > 60) n++;
  expect(n).toBeLessThan(40); expect(album.notes.borrowed).toBe(1);
});
