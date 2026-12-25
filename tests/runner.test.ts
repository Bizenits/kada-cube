import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/lessons/lessons.ts';
import { HINT_MS, Runner, type Host } from '../src/lessons/runner.ts';
import { solve } from '../src/puzzles/cuboid.ts';

function fakeHost(over: Partial<Host> = {}) {
  const log: string[] = [];
  const host: Host = {
    show: () => {}, target: () => {}, progress: (p, d, t) => { log.push(`${p} ${d}/${t}`); },
    turn: async (m, slow) => { log.push(`${slow ? '示范' : '转'} ${m.id}`); },
    nope: () => { log.push('不动'); }, hint: (l, m) => { log.push(`提示${l}${m ? ` ${m.id}` : ''}`); },
    say: async () => {}, cheer: async big => { log.push(big ? '大庆祝' : '庆祝'); }, wait: async () => {}, timeUp: () => false, ...over,
  };
  return { host, log };
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
/** 模仿一个会玩的孩子：每次都走对的一步 */
const next = (r: Runner) => solve(r.state, Object.values(r.lesson.puzzle.moves), (r as any).round.goal, r.lesson.puzzle.key)![0].id;

describe('一节课', () => {
  for (const lesson of LESSONS) it(`${lesson.id}：看、跟、连、自己来，走完就过关`, async () => {
    const { host, log } = fakeHost();
    const r = new Runner(lesson, host), end = r.run();
    for (let i = 0; i < 80 && !log.includes('大庆祝'); i++) { await settle(); if (r.canAct) await r.act(next(r)); }
    expect(await end).toBe('passed');
    expect(log).toContain('solo 3/3');
    expect(log.filter(l => l.startsWith('示范')).length).toBeGreaterThan(0);
  });

  it('跟着做的时候，转错的一层不会动', async () => {
    const { host, log } = fakeHost();
    const r = new Runner(LESSONS[2], host); void r.run('follow'); await settle();
    const before = r.state;
    await r.act('side'); // 第一题该翻楼上
    expect(r.state).toBe(before);
    expect(log.at(-1)).toBe('不动');
  });

  it('5 秒发光，10 秒出小手，20 秒帮忙到只剩最后一步', async () => {
    const { host, log } = fakeHost();
    const r = new Runner(LESSONS[2], host); void r.run('link'); await settle();
    await r.tick(HINT_MS[0]); expect(log.at(-1)).toMatch(/^提示1/);
    await r.tick(HINT_MS[1] - HINT_MS[0]); expect(log.at(-1)).toMatch(/^提示2/);
    await r.tick(HINT_MS[2] - HINT_MS[1]); await settle();
    expect(log.filter(l => l.startsWith('示范')).length).toBe(1);
    expect(solve(r.state, Object.values(r.lesson.puzzle.moves), (r as any).round.goal)!.length).toBe(1);
  });

  it('靠小手完成的不算，连着两次就回到跟着做', async () => {
    const { host, log } = fakeHost();
    const r = new Runner(LESSONS[1], host); void r.run('solo'); await settle();
    for (let round = 0; round < 2; round++) {
      await r.tick(HINT_MS[1]);
      while (r.canAct && r.phase === 'solo') { const p = r.state; await r.act('up'); if (r.state === p) break; await Promise.resolve(); if (!r.canAct) break; }
      await settle();
    }
    expect(log).not.toContain('solo 1/3');
    expect(r.phase).toBe('follow');
  });

  it('时间到了，做完这一题再停', async () => {
    let up = false;
    const { host } = fakeHost({ timeUp: () => up });
    const r = new Runner(LESSONS[1], host), end = r.run('solo'); await settle();
    up = true;
    for (let i = 0; i < 6; i++) { if (r.canAct) await r.act('up'); await settle(); }
    expect(await end).toBe('time');
  });

  it('离开课堂会停下来', async () => {
    const { host } = fakeHost();
    const r = new Runner(LESSONS[0], host), end = r.run('follow'); await settle();
    r.stop();
    expect(await end).toBe('stopped');
  });
});
