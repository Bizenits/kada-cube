/** 整个网页：课程表、上课、图鉴、家长页之间怎么走 */
import { paste } from './paste.ts';
import { KIDS, poly } from '../poly/puzzles.ts';
import { Stage } from '../stage/stage.ts';
import { lessonById, LESSONS, LEVELS } from '../tutorial/levels/index.ts';
import type { State } from '../poly/engine.ts';
import type { Focus } from '../stage/polyscene.ts';
import { demoCase, focusOf, posed, type Lesson } from '../tutorial/model.ts';
import { VIEWS } from '../tutorial/views.ts';
import { kin } from '../tutorial/words.ts';
import { ICONS } from './pics.ts';
import * as pages from './pages.ts';
import { Player, slidesOf, tasksOnly, type Course } from './player.ts';
import { shell } from './shell.ts';
import { Store } from './store.ts';
import { Sound, Voice } from './voice.ts';

type Place = 'home' | 'gallery' | 'parent' | 'play';
const MARK = `<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 2L27 9V21L15 28L3 21V9Z" fill="#1d2740"/><path d="M15 4.6L24.6 10.2L15 15.8L5.4 10.2Z" fill="#ffd21f"/><path d="M4.8 11.6L14 17V26L4.8 20.6Z" fill="#2fae4d"/><path d="M25.2 11.6L16 17V26L25.2 20.6Z" fill="#ff8a1f"/></svg>`;

/** 课程表上，这一课的小图：第一个示范开始时的样子；从还原好的开始，就画转到一半的样子 */
function shotOf(l: Lesson): [string, State | null, Focus | null] {
  const d = l.demos[0]; if (d) { const c = demoCase(l.puzzle, d), p = poly(l.puzzle), ids = c.groups.flatMap(g => g.ids); return p.solved(c.start) ? [l.puzzle, p.run(c.start, ids.slice(0, Math.ceil(ids.length / 2))), null] : [l.puzzle, c.start, c.focus]; }
  const k = l.talks[0]; return [l.puzzle, posed(l.puzzle, k), focusOf(poly(l.puzzle), k.lit)];
}

export class App {
  readonly store = new Store();
  readonly sound = new Sound();
  readonly voice = new Voice(this.sound);
  stage: Stage | null = null;
  player: Player | null = null;
  private place: Place = 'home';
  private spot = 0;
  private from: Place = 'home';
  private last = 0;
  constructor(private el: HTMLElement, private makeStage = (c: HTMLCanvasElement) => new Stage(c)) {}
  private $<T extends HTMLElement = HTMLElement>(s: string) { return this.el.querySelector<T>(s)!; }
  private t = (x: string) => kin(x, this.store.data.animals);

  start() {
    this.el.innerHTML = `<header class="bar"><button class="brand" data-go="home">${MARK}<b>咔咔魔方课</b></button><nav><button data-go="home">${ICONS.book}<span>课程表</span></button><button data-go="gallery">${ICONS.toys}<span>图鉴</span></button><button data-go="parent">${ICONS.folk}<span>给家长</span></button></nav></header><main></main><section class="play" hidden></section>`;
    try { this.stage = this.makeStage(document.createElement('canvas')); this.stage.canvas.setAttribute('aria-label', '魔方，用手指或者鼠标拖着转'); } catch { this.stage = null; }
    this.settings(); this.fit(); addEventListener('resize', () => this.fit()); if (typeof ResizeObserver === 'function') new ResizeObserver(() => this.fit()).observe(document.documentElement);
    this.el.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b && this.el.contains(b) && !b.hasAttribute('disabled')) this.click(b); });
    this.el.addEventListener('change', e => { const i = e.target as HTMLInputElement, k = i.dataset.set as 'sound' | undefined; if (k) { this.store.data[k] = i.checked; this.store.save(); this.settings(); } });
    addEventListener('keydown', e => { if (this.player?.key(e)) e.preventDefault(); });
    this.el.addEventListener('pointerdown', () => this.sound.unlock(), true);
    // 苹果的网页里，要有人听着触摸，按钮按下去才有反应
    this.el.addEventListener('touchstart', () => {}, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.rest(); });
    if (window.kada) { window.kada.rest = () => this.rest(); window.kada.wake = () => { this.last = 0; }; window.kada.again = () => { const l = lessonById(this.store.data.last ?? ''); if (l && this.place === 'home') this.learn(l, true); }; window.kada.back = () => { if (this.place === 'home') return false; this.show(this.place === 'play' ? this.from : 'home'); return true; }; }
    addEventListener('popstate', () => { if (this.place === 'play') this.show(this.from); });
    this.show('home');
    // 先约好下一帧再画：这一帧就算画坏了，下一帧还会来，画面不会停住
    const loop = (now: number) => { requestAnimationFrame(loop); const ms = Math.min(100, now - (this.last || now)); this.last = now; try { this.frame(ms); } catch (e) { console.error(e); } };
    requestAnimationFrame(loop);
  }
  /** 竖着拿，魔方在上，字在下；横着拿，左右各一半 */
  private fit() { document.documentElement.classList.toggle('tall', innerHeight >= innerWidth); }
  private rest() { this.player?.rest(); this.voice.hush(); this.sound.rest(); this.last = 0; }
  frame(ms: number) { if (this.player && this.stage) { this.player.frame(ms); this.stage.frame(ms); } }
  private settings() {
    const d = this.store.data, calm = d.calm || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.voice.on = this.sound.on = d.sound; this.el.classList.toggle('calm', calm); if (this.stage) this.stage.calm = calm;
  }

  show(to: Exclude<Place, 'play'> | Place) {
    this.player?.stop(); this.player = null; shell?.awake(false); shell?.hold(false);
    if (this.place === 'home') this.spot = this.el.scrollTop;
    const back = this.place === 'play' && to === 'home'; this.place = to; this.el.dataset.at = to;
    const main = this.$('main'); main.hidden = false; this.$('.bar').hidden = false; this.$('.play').hidden = true; this.$('.play').innerHTML = '';
    main.className = to; main.innerHTML = to === 'gallery' ? pages.gallery() : to === 'parent' ? pages.parent(this.store) : pages.home(this.store, this.t);
    for (const b of this.el.querySelectorAll<HTMLElement>('.bar nav button')) b.toggleAttribute('aria-current', b.dataset.go === to);
    this.el.scrollTop = back ? this.spot : 0; this.photos();
  }
  private run = 0;
  /** 魔方的小图和课上的魔方是同一套画法。一帧画两张，不让页面卡住 */
  private photos() {
    const run = ++this.run, list = [...this.el.querySelectorAll<HTMLImageElement>('[data-photo],[data-shot]')];
    const some = () => { if (run !== this.run || !this.stage) return; for (const c of list.splice(0, 2)) { const [id, s, focus] = c.dataset.shot ? shotOf(lessonById(c.dataset.shot)!) : [c.dataset.photo!, null, null] as const; paste(this.stage, c, () => run === this.run, id, s, focus, VIEWS[id]); } if (list.length) requestAnimationFrame(some); };
    // 先让字出来，再慢慢画图：旧平板第一次画立体的东西要等一会儿
    requestAnimationFrame(() => setTimeout(some));
  }

  private open(course: Course, done: () => string, next: () => Lesson | null = () => null, turned?: (at: number, of: number) => void) {
    if (this.place !== 'play') { this.spot = this.el.scrollTop; this.from = this.place; shell?.awake(true); if (!shell) try { history.pushState({ play: true }, ''); } catch { /* 有的地方不让改历史，不影响 */ } }
    this.player?.stop(); this.run++; this.sound.unlock(); this.place = 'play'; this.el.dataset.at = 'play'; this.el.scrollTop = 0;
    this.$('main').hidden = true; this.$('.bar').hidden = true; const box = this.$('.play'); box.hidden = false; box.dataset.stage = LEVELS[course.level - 1]?.stage ?? '';
    this.voice.rate = course.level <= 2 ? 0.82 : course.level <= 4 ? 0.9 : 1;
    const d = this.store.data, after = next();
    this.player = new Player(box, this.stage, this.voice, this.sound, course, {
      sound: d.sound, slow: d.slow, marks: d.marks, t: this.t, close: () => this.show(this.from), finish: done, timed: avg => this.store.timed(avg), turned,
      next: () => (after ? { title: after.title, go: () => this.learn(after) } : null),
    });
  }
  learn(l: Lesson, resume = false) {
    const page = resume && this.store.data.last === l.id && !this.store.learned(l.id) ? this.store.data.page : null;
    const i = LESSONS.indexOf(l), level = LEVELS[l.level - 1], before = LESSONS[i - 1]; this.store.data.last = l.id; this.store.data.level = l.level; this.store.save();
    // 上一课学过，才拿一题来热身；没学过就直接讲
    const warm = before && before.level === l.level && this.store.learned(before.id) ? before : undefined;
    this.open({ mode: 'lesson', title: l.title, kicker: `第 ${l.level} 级 ${level.name}，第 ${l.n} 课`, level: l.level, puzzle: l.puzzle, lesson: l, slides: slidesOf(l, warm) }, () => { const had = this.store.learned(l.id); this.store.finish(l.id); return had ? '又学了一遍，记得更牢。' : '明天来复习一题，看看还记不记得。'; }, () => LESSONS[i + 1] ?? null, (at, of) => { this.store.data.page = { at, of }; this.store.save(); });
    shell?.hold(true);
    if (page && page.of === this.player!.course.slides.length && page.at) this.player!.go(page.at);
  }
  review(l: Lesson) { this.open({ mode: 'review', title: l.title, kicker: `复习 第 ${l.level} 级第 ${l.n} 课`, level: l.level, puzzle: l.puzzle, lesson: l, slides: tasksOnly(l.puzzle, l.tasks, true) }, () => { this.store.finish(l.id); return this.store.data.done[l.id].next ? '还记得。过几天再来一次。' : '三次都记得，这一课记牢了。'; }); }
  exam(n: number) {
    const l = LEVELS[n - 1];
    this.open({ mode: 'exam', title: l.exam.ask, kicker: `第 ${n} 级考核`, level: n, puzzle: l.exam.puzzle, slides: tasksOnly(l.exam.puzzle, l.exam.tasks, false) }, () => { const r = this.store.pass(n); return r === 'first' ? '今天过了。隔一天再考一次，还能做到，就是真的学会了。' : r === 'again' ? `隔天还能做到，第 ${n} 级学会了。` : '又过了一次。'; });
  }
  free(id: string) { const level = KIDS.includes(id) ? 2 : 7; this.open({ mode: 'free', title: pages.TOYS[id] ?? id, kicker: '自己转', level, puzzle: poly(id).id, slides: [{ step: 0, kind: 'free' }] }, () => ''); }

  private click(b: HTMLElement) {
    const d = b.dataset;
    if (d.do === 'sound') { this.store.data.sound = !this.store.data.sound; this.store.save(); this.settings(); if (!this.store.data.sound) this.voice.hush(); b.innerHTML = this.store.data.sound ? ICONS.sound : ICONS.mute; b.setAttribute('aria-pressed', String(this.store.data.sound)); return; }
    if (this.player?.click(b)) return;
    if (d.go) { this.show(d.go as Place); return; }
    if (d.level) { this.store.data.level = Number(d.level); this.store.save(); this.sound.tick(); this.show('home'); return; }
    if (d.do === 'where') { this.store.data.level = null; this.$('main').innerHTML = pages.welcome(); this.el.scrollTop = 0; return; }
    if (d.lesson) { this.learn(lessonById(d.lesson)!, b.classList.contains('go')); return; } if (d.review) { this.review(lessonById(d.review)!); return; }
    if (d.exam) { this.exam(Number(d.exam)); return; } if (d.free) { this.free(d.free); return; }
    if (d.do === 'wipe') { const p = b.parentElement!; p.innerHTML = '学过的课、考核和计时都会清掉，不能恢复。<button data-do="wipe-yes">确定清空</button> <button data-go="parent">不清空</button>'; return; }
    if (d.do === 'wipe-yes') { this.store.clear(); this.show('parent'); }
  }
}
