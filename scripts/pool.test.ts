import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { COURSES } from '../src/courses/courses.ts';
import { gather, pack } from '../src/courses/cases.ts';
/** 给四阶、五魔方和 SQ1 提前出题：POOL=cube4 SHOTS=1 npx vitest run scripts/pool.test.ts，最后 POOL=join 合并 */
it('出题', () => {
  const id = process.env.POOL; if (!id) return;
  mkdirSync('.cache/pool', { recursive: true });
  if (id === 'join') {
    const all = Object.assign({}, ...readdirSync('.cache/pool').sort().map(f => JSON.parse(readFileSync(`.cache/pool/${f}`, 'utf8'))));
    writeFileSync('src/courses/pool.ts', `/** 提前算好的题目，由 scripts/pool.test.ts 生成，不用手改 */\nexport const POOL: Readonly<Record<string, readonly string[]>> = {\n${Object.entries(all).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}\n};\n`);
    return;
  }
  const out: Record<string, string[]> = {};
  for (const u of COURSES.find(c => c.id === id)!.units) {
    if (u.id === 'all') continue;
    const { steps, entries } = gather(id, u, Math.random, 6, 6), at = (k: number) => pack(steps[Math.min(steps.length - 1, Math.floor(k))].state);
    out[`${id}/${u.id}`] = [at(0), at(1), at(2), at(steps.length * 0.4), at(steps.length * 0.7), ...entries.slice(0, 6).map(e => pack(e.state))];
  }
  writeFileSync(`.cache/pool/${id}.json`, JSON.stringify(out));
}, 100000);
