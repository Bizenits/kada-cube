// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { App } from '../src/ui/app.ts';
import { solve } from '../src/puzzles/cuboid.ts';
import { FAMILIES } from '../src/gallery/families.ts';
import { PICS } from '../src/ui/pics.ts';
import { LESSONS } from '../src/lessons/lessons.ts';
import { makeSum } from '../src/parent/gate.ts';

const fakeStage = () => ({ calm: false, taps: { turn: (_: string | null) => {} }, load() {}, show() {}, async turn() {}, nope() {}, async cheer() {}, glow() {}, frame() {}, screen: () => ({ x: 50, y: 50 }), cube: { touchPoint: () => new Vector3(), handlePoint: () => new Vector3() } });
let app: any, el: HTMLElement;
const step = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
const tap = (s: string) => el.querySelector<HTMLElement>(s)!.click();
const at = () => el.dataset.at;
async function finishLesson() {
  for (let i = 0; i < 200 && el.querySelector<HTMLElement>('.party')!.hidden && at() === 'lesson'; i++) {
    await step(1500);
    const r = app.runner;
    if (r?.canAct) app.stage.taps.turn(solve(r.state, Object.values(r.lesson.puzzle.moves), r.round.goal, r.lesson.puzzle.key)![0].id);
  }
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  document.body.innerHTML = '<div id="app"></div>'; el = document.getElementById('app')!;
  app = new App(el, fakeStage as never); app.start();
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
async function openParent(right = true) {
  el.querySelector('.to-parent')!.dispatchEvent(new Event('pointerdown')); await step(3100);
  const n = [...el.querySelectorAll<HTMLElement>('[data-sum]')].find(b => (Number(b.dataset.sum) === app.right) === right)!; n.click();
}

describe('整个应用', () => {
  it('四课连着玩完，每一课都会打开下一课', async () => {
    expect(at()).toBe('door');
    tap('[data-do=enter]'); expect(at()).toBe('home');
    app.session.minutes = 999;
    expect(el.querySelectorAll('[aria-disabled]').length).toBe(3);
    tap('[data-lesson=pie]'); expect(at()).toBe('home');
    tap('[data-lesson=block]'); expect(at()).toBe('lesson');
    for (const [i, l] of LESSONS.entries()) {
      expect(app.lesson.id).toBe(l.id);
      await finishLesson();
      expect(app.store.data.passed).toContain(l.id);
      expect(app.store.data.today.wins[l.id]).toBe(3);
      if (i < 3) tap('.party [data-do=next]');
    }
    expect(el.querySelector('.party [data-do=next]')).toBeNull();
    tap('.party [data-do=home]'); expect(el.querySelectorAll('.star').length).toBe(4);
  });
  it('课上到一半回家，不会再有声音和动作冒出来', async () => {
    tap('[data-do=enter]'); tap('[data-lesson=block]'); await step(500); tap('.to-home');
    await step(20000); expect(at()).toBe('home'); expect(app.runner).toBeNull();
  });
  it('时间到了就睡觉，只有大人能叫醒', async () => {
    tap('[data-do=enter]'); await step(5 * 60_000 + 2000); expect(at()).toBe('sleep');
    await openParent(false); expect(at()).toBe('sleep');
    await openParent(); expect(at()).toBe('parent');
    tap('[data-do=wake]'); expect(at()).toBe('home');
    await step(3000); expect(at()).toBe('home');
  });
  it('家长页：短按打不开，设置会记住，清空前会再问一次', async () => {
    tap('[data-do=enter]');
    const b = el.querySelector('.to-parent')!; b.dispatchEvent(new Event('pointerdown')); await step(900); b.dispatchEvent(new Event('pointerup')); await step(3000);
    expect(el.querySelector<HTMLElement>('.sum')!.hidden).toBe(true);
    await openParent();
    tap('[data-minutes="3"]'); const all = el.querySelector<HTMLInputElement>('#set-allOpen')!; all.click(); all.dispatchEvent(new Event('change'));
    expect(JSON.parse(localStorage.getItem('kada-cube-v1')!)).toMatchObject({ minutes: 3, allOpen: true });
    app.store.pass('block'); tap('[data-do=wipe]'); expect(app.store.data.passed).toEqual(['block']);
    tap('[data-do=wipe-yes]'); expect(app.store.data.passed).toEqual([]); expect(app.store.data.minutes).toBe(3);
    tap('.to-home'); expect(el.querySelectorAll('[aria-disabled]').length).toBe(0);
  });
  it('图鉴有 14 类，每一类都有图，能直接去玩', () => {
    tap('[data-do=enter]'); tap('[data-do=gallery]');
    expect(FAMILIES.length).toBe(14); expect(el.querySelectorAll('[data-family]').length).toBe(14);
    for (const f of FAMILIES) { expect(PICS[f.pic], f.id).toBeTruthy(); tap(`[data-family=${f.id}]`); expect(el.querySelectorAll('.sheet li').length).toBe(f.items.length); }
    for (const name of ['圆珠魔塔', '金字塔', '汉堡魔方']) expect(FAMILIES.some(f => f.items.includes(name))).toBe(true);
    // 还没打开的课，图鉴里不放“去玩”
    tap('[data-family=food]'); expect(el.querySelector('.sheet [data-lesson]')).toBeNull();
    app.store.pass('pie'); tap('[data-family=food]'); tap('.sheet [data-lesson=burger]');
    expect(at()).toBe('lesson');
  });
  it('算术题的四个选项不重复，且有正确答案', () => {
    for (let i = 0; i < 200; i++) { const q = makeSum(); expect(new Set(q.choices).size).toBe(4); expect(q.choices).toContain(q.answer); }
  });
});
