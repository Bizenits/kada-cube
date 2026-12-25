import { expect, it } from 'vitest';
import { Coach, PACE, type CoachHost } from '../../src/courses/coach.ts';
import { courseById } from '../../src/courses/courses.ts';
import { seeded } from '../methods/solves.ts';

export function fakeHost(over: Partial<CoachHost> = {}) {
  const log: string[] = [];
  const host: CoachHost = {
    show: () => {}, turn: async (id, slow) => { log.push(`${slow ? '示范' : '转'} ${id}`); }, nope: () => { log.push('不动'); }, hint: (l, id) => { log.push(`提示${l} ${id}`); },
    strip: () => {}, cast: () => {}, focus: () => {}, say: async () => {}, sing: () => {}, progress: (p, d, t) => { log.push(`${p} ${d}/${t}`); }, steps: () => {},
    cheer: async big => { log.push(big ? '大庆祝' : '庆祝'); }, wait: async () => {}, timeUp: () => false, ...over,
  };
  return { host, log };
}
export const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

/** 两个孩子各上一遍：一个每次都对，一个时不时乱转 */
export const plays = (id: string) => {
  const course = courseById(id);
  for (const unit of course.units) for (const kid of ['认真', '乱转'] as const) it(`${course.name}·${unit.name}：${kid}的孩子也能学完`, async () => {
    const rng = seeded(kid === '认真' ? 11 : 29), { host, log } = fakeHost(), c = new Coach(course, unit, host, rng), end = c.run();
    let slowest = 0, moves = 0;
    const free = c.p.spec.scramble;
    for (let i = 0; i < 6000 && !log.includes('大庆祝'); i++) {
      await settle();
      if (!c.canAct) continue;
      const wild = kid === '乱转' && i % 17 === 5;
      if (wild) { const t = free[Math.floor(rng() * free.length)]; if (c.p.canTurn(c.state, t)) await c.act(t); continue; }
      const t0 = performance.now(), want = c.wanted; slowest = Math.max(slowest, performance.now() - t0);
      if (!want) { expect(want, '应该知道下一步').toBeTruthy(); break; }
      const before = c.state; await c.act(want); moves++;
      expect(c.state).not.toBe(before);
    }
    expect(log).toContain('大庆祝');
    expect(await end).toBe('passed');
    if (unit.id !== 'all') { expect(log.some(l => l.startsWith('示范'))).toBe(true); expect(log).toContain('follow 2/2'); expect(log).toContain('link 2/2'); }
    expect(log).toContain(`solo ${c.wins}/${c.wins}`);
    expect(slowest, '想下一步不能太慢').toBeLessThan(2500);
    if (process.env.TIMES) console.log(`| ${id} ${unit.id} ${kid} ${moves}步 最慢${slowest.toFixed(0)}ms`);
  }, 60_000);
};
void PACE;
