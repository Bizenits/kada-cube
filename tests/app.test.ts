// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LESSONS, LEVELS } from '../src/tutorial/levels/index.ts';
import { TOYS } from '../src/ui/pages.ts';
import { average, scrambleText, show, Timer } from '../src/ui/timer.ts';
import { App } from '../src/ui/app.ts';
import { poly } from '../src/poly/puzzles.ts';
import { open, settle, solve } from './desk.ts';

beforeEach(() => localStorage.clear());
afterEach(() => { vi.useRealTimers(); });

describe('课程表', () => {
  it('第一次打开先选孩子会什么；九级八十五课都点得开，没有锁', () => {
    const r = open(); expect(LEVELS.length).toBe(9); expect(LESSONS.length).toBe(85);
    expect(r.el.querySelectorAll('.start [data-level]').length).toBe(6); r.click('.start [data-level="4"]'); expect(r.q('.level')!.id).toBe('level-4'); expect(r.el.querySelectorAll('.rail button').length).toBe(9);
    const seen = new Set<string>(); for (let n = 1; n <= 9; n++) { r.click(`.rail [data-level="${n}"]`); expect(r.el.querySelectorAll('.lessons [data-exam]').length).toBe(1); r.el.querySelectorAll<HTMLElement>('.lessons [data-lesson]').forEach(b => seen.add(b.dataset.lesson!)); expect(r.el.querySelectorAll('button[disabled]').length).toBe(0); } expect(seen.size).toBe(85);
    r.app.show('home'); expect(r.q('.level')!.id).toBe('level-9'); r.click('[data-do=where]'); expect(r.q('.welcome')).toBeTruthy(); expect(new Set(LESSONS.map(l => l.id)).size).toBe(85);
  });
  it('点哪一课就开哪一课，关掉回到课程表，下次接着上', () => {
    const r = open(); for (const id of ['1-1', '6-8', '9-8']) { if (r.q('.start')) r.click('.start button'); r.click(`.rail [data-level="${id[0]}"]`); r.click(`.lessons [data-lesson="${id}"]`); expect(r.player().course.lesson.id).toBe(id); expect(r.text('.steps .now')).toBe('学什么'); r.click('[data-do=close]'); expect(r.q('main')!.hidden).toBe(false); }
    expect(r.text('.go')).toContain('接着上'); expect(r.q('.go')!.dataset.lesson).toBe('9-8');
  });
  it('学过的课打勾，隔天提醒复习，三次都记得就不再提醒', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 5, 9) });
    const r = open(); r.app.store.finish('1-2'); r.app.show('home'); expect(r.q('[data-lesson="1-2"]')!.classList.contains('done')).toBe(true); expect(r.q('[data-review]')).toBeNull();
    let at = 5; for (const gap of [1, 3, 7]) { at += gap; vi.setSystemTime(new Date(2026, 0, at - 1, 9)); r.app.show('home'); expect(r.q('[data-review]'), `${at - 1} 号`).toBeNull(); vi.setSystemTime(new Date(2026, 0, at, 9)); r.app.show('home'); expect(r.q('[data-review="1-2"]'), `${at} 号`).toBeTruthy(); r.app.store.finish('1-2'); }
    vi.setSystemTime(new Date(2026, 5, 1)); r.app.show('home'); expect(r.q('[data-review]')).toBeNull();
  });
  it('每一课都能复习，至少有一题', () => { const r = open(); for (const l of LESSONS) { r.app.review(l); expect(r.player().course.slides.length, l.id).toBeGreaterThan(0); expect(r.text('h2'), l.id).not.toBe(''); } });
  it('画不出立体魔方时，说清楚，不白屏', () => {
    document.body.innerHTML = '<div id="app"></div>'; const el = document.getElementById('app')!, app = new App(el, () => { throw new Error('没有显卡'); }); app.start();
    app.learn(LESSONS[0]); expect(el.querySelector('.sorry')!.textContent).toContain('换一个新一点的浏览器'); app.show('home'); expect(el.querySelectorAll('.lessons [data-lesson]').length).toBe(LEVELS[0].lessons.length);
  });
});

describe('上课', () => {
  it('跟着做：转错了不算，说出转了哪一层、该转哪一层', async () => {
    const r = open(); r.app.learn(LESSONS.find(l => l.id === '6-4')!); const p = r.player(); p.go(p.course.slides.findIndex((s: any) => s.kind === 'follow')); r.look();
    const want = p.drill.next, bad = ["D", 'L', 'U'].find(x => x[0] !== want[0])!, before = r.desk.poly.scene.stateNow().slice();
    await p.turn(bad); expect(r.desk.poly.scene.stateNow()).toEqual(before); expect(r.text('.note[role=status]')).toMatch(/^刚才转的是.+现在要：/); expect(r.desk.shaken).toBe(1); expect(r.q('.next, [data-do=next]')!.classList.contains('ready')).toBe(false);
    await solve(r); expect(r.text('.note[role=status]')).toBe('你转得和老师一样。');
  });
  it('自己做：没拼好绝不说好，看过提示要再来一题', async () => {
    const r = open(); r.app.learn(LESSONS.find(l => l.id === '5-3')!); const p = r.player(); p.go(p.course.slides.findIndex((s: any) => s.kind === 'task')); r.look();
    for (let i = 0; i < 40 && !p.drill.done; i++) { expect(r.text('.note[role=status]')).not.toMatch(/做好了/); await p.turn(p.drill.next); }
    expect(p.drill.done).toBe(true); expect(r.text('.note[role=status]')).toBe('做好了，和图上一样。'); expect(p.won).toBe(1);
    r.click('[data-do=another]'); await solve(r); expect(r.text('.note[role=status]')).toContain('这次看了提示'); expect(p.won).toBe(1);
  });
  it('退一步、重新来，都回到该回的样子', async () => {
    const r = open(); r.app.learn(LESSONS.find(l => l.id === '1-4')!); const p = r.player(); p.go(p.course.slides.findIndex((s: any) => s.kind === 'task')); const start = p.drill.state.slice(), bad = p.drill.next === 'U' ? "U'" : 'U';
    await p.turn(bad); r.click('[data-do=undo]'); await settle(); expect(p.drill.state).toEqual(start); await p.turn(bad); r.click('[data-do=again]'); expect(p.drill.state).toEqual(start); expect([...r.desk.poly.scene.stateNow()]).toEqual([...start]);
  });
  it('考核：过一次不算学会，隔天再过才算', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 5, 9) }); const r = open();
    const sit = async () => { if (r.q('.start')) r.click('.start [data-level="1"]'); r.click('[data-exam="1"]'); const p = r.player(); for (let i = 0; i < p.course.slides.length; i++) { p.go(i); while (p.won < p.now.count) { if (p.drill.done) r.click('[data-do=another]'); await p.turn(p.drill.next); } } const t = r.text('.note[role=status]'); r.click('footer ~ *, [data-do=close]'); return t; };
    expect(await sit()).toContain('隔一天再考一次'); expect(r.app.store.data.exam[1].again).toBeUndefined(); expect(await sit()).toContain('又过了一次');
    vi.setSystemTime(new Date(2026, 0, 6, 9)); expect(await sit()).toContain('第 1 级学会了'); expect(r.q('[data-exam="1"]')!.classList.contains('done')).toBe(true);
  });
});

describe('图鉴', () => {
  it('21 种都能打开、打乱、转动；能教还原的，照着做真的还原', async () => {
    const r = open(); r.click('[data-go=gallery]'); const ids = [...r.el.querySelectorAll<HTMLElement>('[data-free]')].map(b => b.dataset.free!); expect(ids.length).toBe(21); expect(ids.every(id => TOYS[id])).toBe(true);
    for (const id of ids) {
      r.app.free(id); const p = r.player(); await p.turn(poly(p.puzzle).spec.scramble[0]); r.click('[data-do=mix]');
      if (!['bead', 'cube2', 'pie'].includes(id) || !r.q('[data-do=solve]')) continue;
      if (poly(p.puzzle).solved(p.freeState)) continue; r.click('[data-do=solve]'); for (let i = 0; i < 300 && p.drill; i++) await p.turn(p.drill.next); expect(p.drill, id).toBeNull(); expect(poly(p.puzzle).solved(p.freeState), id).toBe(true); expect(r.text('.note[role=status]')).toContain('还原好了');
    }
  });
});

describe('计时', () => {
  it('五次去掉最快和最慢', () => { expect(average([10, 20, 30, 40, 100])).toBe(30); expect(average([1, 2])).toBeNull(); expect(show(9.5)).toBe('9.50'); expect(show(75.25)).toBe('1:15.25'); });
  it('打乱公式 20 步，不会同一面连着转', () => { for (let i = 0; i < 40; i++) { const m = scrambleText().split(' '); expect(m.length).toBe(20); m.forEach((x, k) => expect(x[0]).not.toBe(m[k + 1]?.[0])); } });
  it('按一下开始，再按停下，五次出平均', () => { const el = document.createElement('div'); let t = 1000, avg = 0; const w = new Timer(el, 60, a => { avg = a; }, () => t); for (const s of [50, 40, 45, 60, 30]) { w.press(); expect(el.textContent).toContain('停下'); t += s * 1000; w.press(); t += 500; } expect(avg).toBe(45); expect(el.textContent).toContain('平均 45.00'); w.drop(); expect(w.times.length).toBe(4); w.stop(); });
});
