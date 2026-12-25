// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { App } from '../src/ui/app.ts';
import { solve } from '../src/puzzles/cuboid.ts';
import { FAMILIES } from '../src/gallery/families.ts';
import { PICS } from '../src/ui/pics.ts';
import { COURSES } from '../src/courses/courses.ts';
import { poly } from '../src/poly/puzzles.ts';
import { LESSONS } from '../src/lessons/lessons.ts';
import { makeSum } from '../src/parent/gate.ts';

const fakeStage = () => ({ calm: false, taps: { turn: (_: string | null) => {} }, load() {}, show() {}, async turn() {}, nope() {}, async cheer() {}, glow() {}, frame() {}, screen: () => ({ x: 50, y: 50 }), cube: { touchPoint: () => new Vector3(), handlePoint: () => new Vector3() },
  mode: 'kid', space: {}, moving: false, poly: { onTurn: (_: string | null) => {}, open: () => true, poly: null as unknown, log: [] as string[], load(p: unknown) { this.poly = p; }, show() {}, hint() {}, hand: () => null, async turn(id: string) { this.log.push(id); }, scene: { home() {}, focus() {} } } });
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
/** 像孩子一样：每次都转对的一下，直到这一层学完 */
async function finishUnit() {
  for (let i = 0; i < 900 && el.querySelector<HTMLElement>('.party')!.hidden && at() === 'lesson'; i++) {
    const want = app.coach?.wanted;
    if (want) { app.stage.poly.onTurn(want); await step(20); } else await step(1200);
  }
}
const enter = (band = 'a') => { tap('[data-do=enter]'); tap(`[data-band=${band}]`); };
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
    tap('[data-do=enter]'); expect(at()).toBe('who'); tap('[data-band=a]'); expect(at()).toBe('home');
    app.session.minutes = 999;
    expect(el.querySelectorAll('.house[aria-disabled]').length).toBe(3); expect(el.querySelectorAll('.tabs [aria-disabled]').length).toBe(3);
    tap('[data-lesson=pie]'); expect(at()).toBe('home');
    tap('[data-lesson=block]'); expect(at()).toBe('lesson');
    for (const [i, l] of LESSONS.entries()) {
      expect(app.now.lesson.id).toBe(l.id);
      await finishLesson();
      expect(app.store.data.passed).toContain(l.id);
      expect(app.store.data.today.wins[l.id]).toBe(3);
      if (i < 3) tap('.party [data-do=next]');
    }
    expect(el.querySelector('.party [data-do=next]')).toBeNull();
    tap('.party [data-do=home]'); expect(el.querySelectorAll('.star').length).toBe(4);
    // 四课都会了，下一条街自己打开
    expect(el.querySelectorAll('.tabs [aria-disabled]').length).toBe(2);
  });
  it('课上到一半回家，不会再有声音和动作冒出来', async () => {
    enter(); tap('[data-lesson=block]'); await step(500); tap('.to-home');
    await step(20000); expect(at()).toBe('home'); expect(app.runner).toBeNull();
  });
  it('时间到了就睡觉，只有大人能叫醒', async () => {
    enter(); await step(5 * 60_000 + 2000); expect(at()).toBe('sleep');
    await openParent(false); expect(at()).toBe('sleep');
    await openParent(); expect(at()).toBe('parent');
    tap('[data-do=wake]'); expect(at()).toBe('home');
    await step(3000); expect(at()).toBe('home');
  });
  it('家长页：短按打不开，设置会记住，清空前会再问一次', async () => {
    enter();
    const b = el.querySelector('.to-parent')!; b.dispatchEvent(new Event('pointerdown')); await step(900); b.dispatchEvent(new Event('pointerup')); await step(3000);
    expect(el.querySelector<HTMLElement>('.sum')!.hidden).toBe(true);
    await openParent();
    tap('[data-minutes="3"]'); const all = el.querySelector<HTMLInputElement>('#set-allOpen')!; all.click(); all.dispatchEvent(new Event('change'));
    expect(JSON.parse(localStorage.getItem('kada-cube-v1')!)).toMatchObject({ band: 'a', minutes: { a: 3 }, allOpen: true });
    app.store.pass('block'); tap('[data-do=wipe]'); expect(app.store.data.passed).toEqual(['block']);
    tap('[data-do=wipe-yes]'); expect(app.store.data.passed).toEqual([]); expect(app.store.minutes).toBe(3);
    tap('.to-home'); expect(el.querySelectorAll('[aria-disabled]').length).toBe(0);
  });
  it('隔天再来，先用学过的热热身，再学新的', async () => {
    enter('b'); app.session.minutes = 999; app.store.pass('bead/turn'); tap('[data-course=bead]'); tap('[data-unit=kids]');
    expect(app.now.unit.id).toBe('turn'); for (let i = 0; i < 60 && app.now.unit.id === 'turn'; i++) { const w = app.coach?.wanted; if (w) app.stage.poly.onTurn(w); await step(600); }
    expect(app.now.unit.id).toBe('kids'); expect(app.coach.phase).toBe('look');
  });
  it('图鉴有 14 类，每一类都有图，能直接去玩', () => {
    enter(); tap('[data-do=gallery]');
    expect(FAMILIES.length).toBe(14); expect(el.querySelectorAll('[data-family]').length).toBe(14);
    for (const f of FAMILIES) { expect(PICS[f.pic], f.id).toBeTruthy(); tap(`[data-family=${f.id}]`); const text = el.querySelector('.sheet')!.textContent!; for (const x of f.items) expect(text, x).toContain(x); for (const t of Object.values(f.toys ?? {})) expect(poly(t).cells.length).toBeGreaterThan(0); }
    for (const name of ['圆珠魔塔', '金字塔', '汉堡魔方']) expect(FAMILIES.some(f => f.items.includes(name))).toBe(true);
    // 还没打开的课，图鉴里不放“去玩”
    tap('[data-family=food]'); expect(el.querySelector('.sheet [data-lesson]')).toBeNull();
    app.store.pass('pie'); tap('[data-family=food]'); tap('.sheet [data-lesson=burger]');
    expect(at()).toBe('lesson');
  });
  it('选了大一点的年龄，小的街也能去，更大的还没开门', () => {
    enter('c'); expect(el.querySelector('[aria-selected=true]')!.textContent).toContain('7-9');
    expect([...el.querySelectorAll<HTMLElement>('.house')].map(h => h.dataset.course)).toEqual(['pyraminx', 'cube2', 'cube3', 'mirror']);
    tap('[data-street=d]'); expect(el.querySelector('[aria-selected=true]')!.textContent).toContain('7-9');
    tap('[data-street=a]'); expect(el.querySelectorAll('.house[data-lesson]').length).toBe(4);
  });
  it('圆珠魔塔从一楼学到顶楼', async () => {
    enter('b'); app.session.minutes = 999; tap('[data-course=bead]'); expect(at()).toBe('course');
    expect(el.querySelectorAll('.tower [aria-disabled]').length).toBe(2); tap('[data-unit=kids]'); expect(at()).toBe('course');
    tap('[data-unit=turn]');
    for (const u of ['turn', 'kids', 'all']) { expect(app.now.unit.id).toBe(u); await finishUnit(); expect(app.store.data.passed).toContain(`bead/${u}`); if (u !== 'all') tap('.party [data-do=next]'); }
    expect(app.store.data.today.wins.bead).toBe(7); tap('.party [data-do=home]'); expect(at()).toBe('course'); tap('.to-home'); expect(el.querySelectorAll('.star').length).toBe(1);
  });
  it('跟着做的时候有步骤条，点亮着的一格也能转；真魔方模式能前后走', async () => {
    enter('c'); app.session.minutes = 999; app.store.data.allOpen = true; app.go('home'); tap('[data-course=cube3]'); tap('[data-unit=babies]');
    for (let i = 0; i < 80 && app.coach.phase === 'look'; i++) await step(800);
    await step(1500); expect(app.coach.phase).toBe('follow'); expect(el.querySelector<HTMLElement>('.strip')!.hidden).toBe(false);
    const n = app.stage.poly.log.length; tap('.strip [data-do=press]'); await step(20); expect(app.stage.poly.log.length).toBe(n + 1);
    app.real(app.now.course, app.now.unit); expect(app.now.kind).toBe('real'); const len = app.now.ids.length;
    for (let i = 0; i < len; i++) { tap('[data-do=step]'); await step(20); } expect(app.now.at).toBe(len); expect(el.querySelector<HTMLElement>('.strip')!.hidden).toBe(true);
    tap('[data-do=prev]'); await step(20); expect(app.now.at).toBe(len - 1); expect(app.stage.poly.log.at(-1)).toBe(poly('cube3').inverse(app.now.ids.at(-1)));
  });
  it('自由玩：打乱以后，一路按提示能还原；五阶没有提示按钮', async () => {
    enter('d'); app.session.minutes = 0; tap('[data-do=gallery]'); tap('[data-family=corners]'); tap('[data-free=skewb]'); expect(app.now.kind).toBe('free');
    tap('[data-do=keys]'); expect(el.querySelectorAll('.pad button').length).toBeGreaterThan(10); tap('.pad [data-key="F"]'); await step(20); expect(app.stage.poly.log).toContain('F');
    tap('[data-do=mix]'); await step(20); const c = app.coach; expect(c.p.solved(c.state)).toBe(false);
    for (let i = 0; i < 200 && !c.p.solved(c.state); i++) { tap('[data-do=help]'); app.stage.poly.onTurn(c.wanted); await step(20); }
    expect(c.p.solved(c.state)).toBe(true); await step(4000); expect(c.canAct).toBe(true);
    tap('.to-home'); expect(at()).toBe('gallery'); tap('[data-family=cubes]'); tap('[data-free=cube5]'); expect(el.querySelector<HTMLElement>('.help')!.hidden).toBe(true);
  });
  it('家长页改年龄、把家人换成小动物', async () => {
    enter('a'); await openParent(); tap('[data-age=c]'); expect(app.store.band).toBe('c'); expect(app.store.minutes).toBe(15);
    const box = el.querySelector<HTMLInputElement>('#set-animals')!; box.click(); box.dispatchEvent(new Event('change'));
    tap('.to-home'); tap('[data-course=cube3]'); expect(el.querySelector('.tower')!.textContent).toContain('小兔'); expect(el.querySelector('.tower')!.textContent).not.toContain('妈妈');
  });
  it('第一版留下的记录还能用', () => {
    localStorage.setItem('kada-cube-v1', JSON.stringify({ passed: ['block', 'tower'], minutes: 4, sound: false, allOpen: false }));
    const s = new (app.store.constructor)(); expect(s.data.passed).toEqual(['block', 'tower']); expect(s.data.minutes.a).toBe(4); expect(s.data.sound).toBe(false); expect(s.data.band).toBeNull();
  });
  it('每门课的每一句话都有内容，名字不重复', () => {
    for (const c of COURSES) { expect(new Set(c.units.map(u => u.id)).size).toBe(c.units.length); expect(c.units.at(-1)!.id).toBe('all'); for (const u of c.units) { expect(u.solo.length).toBeGreaterThan(2); if (u.id !== 'all') for (const x of [u.look, u.follow, u.link]) expect(x.length).toBeGreaterThan(2); } }
    expect(COURSES.length + LESSONS.length).toBe(16);
  });
  it('算术题的四个选项不重复，且有正确答案', () => {
    for (let i = 0; i < 200; i++) { const q = makeSum(); expect(new Set(q.choices).size).toBe(4); expect(q.choices).toContain(q.answer); }
  });
});
