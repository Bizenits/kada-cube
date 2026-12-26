/** 一步一步看某几块在哪里。TRACE="burger|R2,U,R2,U',R2|end|from" KIND=corner COLOR=白 */
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { dot, mulV, type V3 } from '../src/poly/engine.ts';
import { poly } from '../src/poly/puzzles.ts';
import { demoCase } from '../src/tutorial/model.ts';
const CUBE = ['黄', '白', '绿', '蓝', '橙', '红'], D: [string, V3][] = [['上', [0, 1, 0]], ['下', [0, -1, 0]], ['前', [0, 0, 1]], ['后', [0, 0, -1]], ['右', [1, 0, 0]], ['左', [-1, 0, 0]]];
it.skipIf(!process.env.TRACE)('一步一步', () => {
  const out: string[] = [];
  for (const line of process.env.TRACE!.split(';')) {
    const [id, moves, end, from] = line.split('|').map(x => x.trim()), p = poly(id), d = demoCase(id, { title: '', moves: moves.replace(/,/g, '|'), say: [], done: '', end: end || undefined, from: from || undefined });
    out.push(`# ${line}`); let s = d.start;
    const show = (t: string) => out.push(`  ${t.padEnd(18)}${p.cells.flatMap((c, i) => { const f = c.faces.filter(x => x.color !== null); if (!new RegExp(process.env.KIND ?? '.').test(c.kind) || (process.env.HUE && !f.some(x => CUBE[x.color!] === process.env.HUE)) || (process.env.PAIR && !(c.c[0] > 0.5 && c.c[2] > 0.5 && c.c[1] < 0.5))) return []; return [f.map(x => `${CUBE[x.color!]}${D.find(([, v]) => dot(v, mulV(p.group[s[i]], x.n)) > 0.98)?.[0]}`).join('')]; }).join('  ')}`);
    show('开始'); for (const g of d.groups) { s = p.run(s, g.ids); show(g.ids.join(' ')); }
  }
  writeFileSync('/tmp/w/trace.txt', out.join('\n') + '\n');
});
