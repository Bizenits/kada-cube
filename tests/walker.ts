/** 用模拟手指把一课从头学到尾：点按钮、顺着箭头滑、点方块、答题 */
import { expect } from 'vitest';
import { mulV } from '../src/poly/engine.ts';
import type { Lesson } from '../src/tutorial/model.ts';
import { open, settle, solve, type Room } from './desk.ts';

async function task(r: Room, name: string) {
  const p = r.player(), s = p.now, t = s.task; let guard = 0;
  if (t.kind === 'quiz') {
    const wrong = t.options.findIndex((_: string, i: number) => i !== t.answer); r.click(`[data-pick="${wrong}"]`); expect(r.q('footer .main')!.classList.contains('ready'), name).toBe(false);
    r.click(`[data-pick="${t.answer}"]`); expect(r.text('.note[role=status]')).toBe(p.t(t.why)); return;
  }
  if (t.kind === 'find') {
    r.look(); const act = r.desk.poly, q = act.poly!, st = act.scene.stateNow(), mode = act.mode; expect(mode).toBe('pick');
    // 从屏幕上一格一格点过去，点到对的那块才算
    let hit = false;
    for (let y = 30; y < r.desk.h && !hit; y += 22) for (let x = 30; x < r.desk.w && !hit; x += 22) { let cell = -1; const keep = act.onCell; act.onCell = c => { cell = c; }; r.desk.tap(x, y); act.onCell = keep; if (cell >= 0 && t.yes(q.cells[cell], mulV(q.group[st[cell]], q.cells[cell].c), cell)) { r.desk.tap(x, y); hit = true; } }
    expect(hit, `${name} 看得见要找的那块`).toBe(true); expect(r.text('.note[role=status]')).toBe('对，就是它。'); return;
  }
  if (t.kind === 'timer') { r.click('[data-do=time]'); expect(p.timer.running).toBe(true); p.timer.stop(); return; }
  if (t.kind === 'call') {
    while (p.call) { const want = p.call as string, bad = t.ids.find((x: string) => x !== want)!, won = p.won; await p.turn(bad); expect(p.won).toBe(won); expect(r.text('.note[role=status]')).not.toBe(''); r.desk.poly.hint(2, want); r.look(); r.desk.swipe(); await settle(); expect(p.won, `${name} ${want}`).toBe(won + 1); if (++guard > 30) throw new Error('口令没完'); }
    return;
  }
  for (;;) {
    await solve(r); expect(r.text('.note[role=status]'), name).toMatch(/^做好了/);
    // 小屏幕只走一题，多出来的题在大屏幕那一遍里做
    if (r.desk.w < 500) { p.won = s.count; return; }
    if (p.won >= s.count) return;
    if (++guard > s.count + 1) { p.won = s.count; return; }
    r.click('[data-do=another]');
  }
}
export async function walk(l: Lesson, w: number, h: number): Promise<number> {
  const r = open(w, h); r.app.learn(l); const p = r.player(); let turns = 0;
  for (let i = 0; ; i++) {
    const s = p.now, name = `${l.id} 第 ${i + 1} 页`; r.look(); expect(p.at, name).toBe(i);
    if (s.kind === 'demo') {
      let n = 0; const total = p.demo.ids.length; while (p.demo.at < total) { r.click('[data-do=more]'); await settle(); expect(p.demo.at, name).toBe(++n); expect([...r.desk.poly.scene.stateNow()], name).toEqual([...p.state()]); }
      expect(r.text('.say'), name).toBe(p.t(l.demos[s.i].done)); expect(r.q('.goal')!.hidden).toBe(p.demo.target(p.demo.end) === null);
    } else if (s.kind === 'follow') { turns += await solve(r); expect(r.text('.note[role=status]'), name).toBe('你转得和老师一样。'); }
    else if (s.kind === 'book') {
      expect(r.el.querySelectorAll('[data-card]').length).toBe(l.demos.length);
      for (const k of [0, l.demos.length >> 1, l.demos.length - 1]) { r.click(`[data-card="${k}"]`); r.look(); r.click('[data-do=mine]'); turns += await solve(r); r.click('[data-do=book]'); r.look(); }
    } else if (s.kind === 'task') await task(r, name);
    else if (s.kind === 'ask') { expect(r.app.store.learned(l.id)).toBe(false); r.click('[data-do=finish]'); expect(r.app.store.learned(l.id)).toBe(true); expect([...new Set(r.mute)], `${l.id} 没有录音`).toEqual([]); return turns; }
    r.click('[data-do=next]');
  }
}
