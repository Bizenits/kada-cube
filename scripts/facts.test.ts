/** 核对教案里的话：从题目开始，每一块从哪里到了哪里。SHOTS=1 AUDIT="cube3|U @up|" */
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { dot, mulV, norm, type Poly, type V3 } from '../src/poly/engine.ts';
import { poly } from '../src/poly/puzzles.ts';
import { demoCase } from '../src/tutorial/model.ts';
const COL: Record<string, string[]> = { pyraminx: ['底黄', '蓝', '绿', '红'], bead: ['底黄', '蓝', '绿', '红'] }, CUBE = ['黄', '白', '绿', '蓝', '橙', '红'];
const TET: Record<string, string> = { U: '底', L: '右前', R: '背后', B: '左前' };
const dirs = (p: Poly): [string, V3][] => (p.id === 'pyraminx' || p.id === 'bead' ? [...p.turns.values()].filter(t => /^[ULRB]$/.test(t.id)).map(t => [TET[t.id], norm(t.axis).map(x => -x) as V3]) : [['上', [0, 1, 0]], ['下', [0, -1, 0]], ['前', [0, 0, 1]], ['后', [0, 0, -1]], ['右', [1, 0, 0]], ['左', [-1, 0, 0]]]);
it.skipIf(!process.env.AUDIT)('事实', () => {
  const out: string[] = [];
  for (const line of process.env.AUDIT!.split(';')) {
    const [id, moves, end, from] = line.split('|').map(x => x.trim().replace(/;/g, '')), p = poly(id), ds = dirs(p), col = COL[id] ?? CUBE;
    const d = demoCase(id, { title: '', moves: moves.replace(/,/g, '|'), say: [], done: '', end: end || undefined, from: from || undefined }), face = (n: V3) => ds.find(([, x]) => dot(x, n) > 0.98)?.[0] ?? '?';
    out.push(`# ${line}`);
    p.cells.forEach((c, i) => { if (d.start[i] === d.end[i]) return; out.push(`   ${c.kind} ${c.faces.filter(f => f.color !== null).map(f => `${col[f.color!]}：${face(mulV(p.group[d.start[i]], f.n))}→${face(mulV(p.group[d.end[i]], f.n))}`).join('  ')}`); });
  }
  writeFileSync((process.env.OUT??'/tmp/w/facts.txt'), out.join('\n') + '\n');
});
