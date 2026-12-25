import { Coach, type CoachHost, type Strip } from '../courses/coach.ts';
import { COURSES, courseById, kin, stepWord, type Band, type Course, type Unit } from '../courses/courses.ts';
import { method } from '../courses/methods.ts';
import { VIEWS } from '../courses/views.ts';
import { LESSONS, PHASES, type Lesson, type Phase, type Round } from '../lessons/lessons.ts';
import { Runner, type Host } from '../lessons/runner.ts';
import { makeSum } from '../parent/gate.ts';
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import type { Move } from '../puzzles/cuboid.ts';
import { drawArt } from '../stage/art.ts';
import { Stage } from '../stage/stage.ts';
import { ANIMAL_NAMES, findLine, LINES, SAY, type Line } from '../words/zh.ts';
import { FAMILIES } from '../gallery/families.ts';
import { HAND, ICONS, kada, PICS } from './pics.ts';
import { CONFETTI, DOOR, SCENERY } from './scenery.ts';
import * as pages from './screens.ts';
import { Session } from './session.ts';
import { Store } from './store.ts';
import { Sound, Voice } from './voice.ts';

type Screen = 'door' | 'who' | 'home' | 'course' | 'lesson' | 'gallery' | 'parent' | 'sleep';
const PHASE_NAMES: Record<Phase, string> = { look: '看一遍', follow: '跟着做', link: '连起来', solo: '自己来' };
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** 正在上的是哪种课 */
type Now = { kind: 'kid'; lesson: Lesson } | { kind: 'unit'; course: Course; unit: Unit } | { kind: 'free'; id: string } | { kind: 'real'; course: Course; unit: Unit; ids: string[]; at: number };

export class App {
  private store = new Store();
  private voice = new Voice();
  private sound = new Sound();
  private session = new Session(this.store.minutes);
  private stage: Stage | null = null;
  private runner: Runner | null = null;
  private coach: Coach | null = null;
  private now: Now | null = null;
  private screen: Screen = 'door';
  private before: Screen = 'door';
  private street: Band = 'a';
  /** 从哪里进来的，回家按钮就回哪里 */
  private origin: Screen = 'home';
  private hinted: Move | null = null;
  private hand = false;
  private last = 0;
  private turnNo = 0;
  private hush: ReturnType<typeof setTimeout> | undefined;

  constructor(private el: HTMLElement, private makeStage = (c: HTMLCanvasElement) => new Stage(c)) {}
  private $<T extends HTMLElement = HTMLElement>(s: string) { return this.el.querySelector<T>(s)!; }
  private t = (text: string) => kin(text, this.store.data.animals);
  private say(line: Line | string, quiet = false) { return this.voice.say({ text: this.t(typeof line === 'string' ? line : line.text) }, quiet); }

  start() {
    this.el.innerHTML = `
<div class="sky" aria-hidden="true">${SCENERY}</div>
<section data-screen="door"><h1>咔咔魔方</h1><button class="gate" data-do="enter" aria-label="敲门，开始玩">${DOOR}<span class="kada">${kada()}</span></button><p>点一点门，进来玩</p></section>
<section data-screen="who"></section>
<section data-screen="home"></section>
<section data-screen="course"></section>
<section data-screen="lesson">
  <canvas aria-label="魔方，用手指拖一拖就会转"></canvas>
  <div class="head"><div class="row"><ol class="beads" aria-label="这一课的四个环节"></ol><div class="title" hidden><b></b><span class="pips" aria-hidden="true"></span></div></div><div class="strip" hidden></div></div>
  <button class="round handle" data-turn="up" aria-label="楼上转一转">${ICONS.up}</button>
  <button class="round handle" data-turn="side" aria-label="旁边翻一翻">${ICONS.side}</button>
  <div class="hand">${HAND}</div>
  <div class="talk"><button class="kada" data-do="repeat" aria-label="再说一遍">${kada()}</button><div class="bubble"><span class="want" hidden></span><canvas width="256" height="256" hidden></canvas><p aria-live="polite"></p></div></div>
  <div class="tools"><button class="round" data-do="demo" aria-label="再看一遍">${ICONS.eye}</button><button class="round" data-do="mix" aria-label="打乱">${ICONS.mix}</button><button class="round" data-do="reset" aria-label="变回原样">${ICONS.reset}</button><button class="round" data-do="keys" aria-label="显示按键" aria-pressed="false">${ICONS.keys}</button></div>
  <button class="round help" data-do="help" aria-label="帮帮我">${ICONS.help}</button>
  <div class="steps" hidden><button class="round" data-do="prev" aria-label="上一步">${ICONS.back}</button><button class="round" data-do="step" aria-label="下一步">${ICONS.next}</button></div>
  <div class="pad" hidden></div>
  <div class="party" hidden></div>
</section>
<section data-screen="gallery"><h2>魔方图鉴</h2><ul class="families"></ul><div class="sheet" hidden></div></section>
<section data-screen="sleep"><span class="kada big">${kada('sleep')}</span><p>咔咔睡着了</p><small></small><button class="go wide" data-do="rested" hidden>休息好了，接着玩</button></section>
<section data-screen="parent"></section>
<button class="round to-home" data-do="home" aria-label="回去">${ICONS.home}</button>
<button class="round book" data-do="gallery" aria-label="看魔方图鉴">${ICONS.book}</button>
<button class="to-parent" data-do="hold" aria-label="家长入口，按住 3 秒">${ICONS.parent}</button>
<div class="sum" role="dialog" aria-label="家长验证" hidden></div>`;
    this.voice.onLine = (text, talking, quiet) => {
      this.el.classList.toggle('talking', talking);
      if (this.screen !== 'lesson' || quiet) return;
      this.$('.bubble p').textContent = text;
      const talk = this.$('.talk'); talk.classList.remove('quiet'); clearTimeout(this.hush);
      // 大孩子看完字以后，气泡自己收起来，不挡魔方
      if (!talking && this.now?.kind !== 'kid') this.hush = setTimeout(() => talk.classList.add('quiet'), 3500);
    };
    this.el.addEventListener('click', e => { void this.click(e); });
    addEventListener('keydown', e => this.key(e));
    this.holdToOpen();
    this.settings();
    this.go('door');
    try {
      this.stage = this.makeStage(this.$<HTMLCanvasElement>('[data-screen=lesson] > canvas'));
      this.stage.taps = { turn: id => { void this.runner?.act(id); } };
      this.stage.poly.onTurn = id => { void this.coach?.act(id); };
      this.stage.poly.open = () => !!this.coach && this.coach.phase !== 'look';
      this.stage.calm = this.calm;
    } catch { this.stage = null; }
    const loop = (now: number) => { this.frame(Math.min(100, now - (this.last || now))); this.last = now; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  private get calm() { return this.store.data.calm || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
  private settings() {
    const d = this.store.data;
    this.voice.on = this.sound.on = d.sound;
    this.voice.rate = { a: 0.82, b: 0.9, c: 1, d: 1.05 }[this.store.band];
    this.el.classList.toggle('calm', this.calm);
    if (this.stage) this.stage.calm = this.calm;
  }

  frame(ms: number) {
    const playing = ['home', 'course', 'lesson', 'gallery'].includes(this.screen);
    if (playing && !document.hidden && this.$('.sum').hidden) this.session.tick(ms);
    if (this.session.over && this.screen !== 'lesson' && playing) this.sleep();
    if (this.screen !== 'lesson' || !this.stage) return;
    this.stage.frame(ms);
    // 自由玩没有一题一题，时间到了就停
    if (this.session.over && this.now?.kind === 'free') { this.sleep(); return; }
    if (this.runner) { void this.runner.tick(ms); this.overlay(); } else { void this.coach?.tick(ms); this.polyHand(); this.room(ms); }
  }
  /** 小手和转动按钮跟着魔方走（3-4 岁） */
  private overlay() {
    const s = this.stage!, hand = this.$('.hand');
    hand.classList.toggle('on', this.hand);
    if (this.hand && this.hinted) { const p = s.screen(s.cube.touchPoint(this.hinted)); hand.style.transform = `translate(${p.x}px,${p.y}px)`; }
    const box = this.el.getBoundingClientRect(), lesson = this.now?.kind === 'kid' ? this.now.lesson : null;
    for (const b of this.el.querySelectorAll<HTMLElement>('.handle')) {
      const id = b.dataset.turn!;
      b.hidden = !lesson?.handles.includes(id) || !this.runner || this.runner.phase === 'look';
      if (b.hidden) continue;
      const p = s.screen(s.cube.handlePoint(id, box.width > box.height)), r = b.offsetWidth / 2;
      // 横屏时左边一列是“回家”和“再看一遍”，按钮不能压上去
      const left = box.width > box.height ? r * 3 + 30 : r + 8;
      const x = Math.max(left, Math.min(box.width - r - 8, p.x)), y = Math.max(r + 8, Math.min(box.height - r - 8, p.y));
      b.style.transform = `translate(${x - r}px,${y - r}px)`;
      b.classList.toggle('on', this.hinted?.id === id);
    }
  }
  /** 5 岁以上：小手沿着箭头滑 */
  private polyHand() {
    const h = this.stage!.poly.hand(), hand = this.$('.hand');
    hand.classList.toggle('on', !!h?.show);
    if (h) hand.style.transform = `translate(${h.x}px,${h.y}px)`;
  }
  private measured = 0;
  /** 量一量上下左右被按钮占了多少，魔方就摆在中间空出来的地方 */
  private room(ms: number) {
    this.measured -= ms; if (this.measured > 0) return; this.measured = 200;
    const box = this.el.getBoundingClientRect(), h = box.height, w = box.width, edge = (q: string, side: 'top' | 'bottom' | 'left') => { const e = this.$(q); if (e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? r[side] - box[side === 'left' ? 'left' : 'top'] : null; };
    const open = !this.$('.talk').classList.contains('quiet') && !!this.$('.bubble p').textContent;
    // 横屏时气泡缩在左下角，碰不到中间的魔方，就不用让地方
    const bubble = open && this.$('.bubble').getBoundingClientRect().right - box.left > w * 0.37 ? edge('.bubble', 'top') : null;
    const top = edge('.head', 'bottom') ?? 0, padTop = edge('.pad', 'top'), padLeft = edge('.pad', 'left'), side = padLeft !== null && w > h;
    this.stage!.space = { top: Math.min(top + 6, h * 0.42), bottom: Math.min(h * 0.42, Math.max(h * 0.05, bubble === null ? 0 : h - bubble, padTop === null || side ? 0 : h - padTop)), left: 0, right: side ? w - padLeft! : 0 };
  }

  private go(to: Screen) {
    this.screen = to;
    this.el.dataset.at = to;
    for (const s of this.el.querySelectorAll<HTMLElement>('[data-screen]')) s.hidden = s.dataset.screen !== to;
    if (to !== 'lesson') { this.quit(); this.turnNo++; }
    if (to === 'who') this.$('[data-screen=who]').innerHTML = pages.who();
    if (to === 'home') this.$('[data-screen=home]').innerHTML = pages.home(this.store, this.street);
    if (to === 'course') this.building();
    if (to === 'gallery') { this.$('.sheet').hidden = true; this.$('.families').innerHTML = pages.gallery(); }
    if (to === 'parent') this.parent();
  }
  private quit() { this.runner?.stop(); this.coach?.stop(); this.runner = null; this.coach = null; this.hinted = null; this.hand = false; clearTimeout(this.hush); }
  private back() {
    if (this.screen === 'parent') { this.go(this.before === 'sleep' ? 'door' : this.before === 'lesson' ? this.origin : this.before); return; }
    if (this.screen === 'lesson') { this.go(this.origin); return; }
    this.go('home');
  }
  private course: Course = COURSES[0];
  private building() {
    const s = this.$('[data-screen=course]');
    s.innerHTML = pages.building(this.store, this.course, this.t);
    const now = s.querySelector<HTMLElement>('.now') ?? s.querySelector<HTMLElement>('li button');
    now?.scrollIntoView?.({ block: 'center' });
  }

  private async click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || !this.el.contains(b)) return;
    const d = b.dataset, no = (line: Line) => { this.sound.soft(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); void this.say(line); };
    if (d.turn) { void this.runner?.act(d.turn); return; }
    if (d.key) { void this.coach?.act(d.key); return; }
    if (d.lesson) {
      const i = LESSONS.findIndex(l => l.id === d.lesson);
      if (!pages.openLesson(this.store, i)) { no(SAY.locked); return; }
      this.sound.click(); this.origin = this.screen === 'lesson' ? this.origin : this.screen === 'gallery' ? 'gallery' : 'home'; void this.play(LESSONS[i]);
      return;
    }
    if (d.street) { const to = d.street as Band; if (!pages.openBand(this.store, to)) { no(SAY.lockedBand); return; } this.sound.click(); this.street = to; this.go('home'); return; }
    if (d.course) { this.sound.click(); this.course = courseById(d.course); this.go('course'); void this.say(this.course.band === 'b' ? this.course.name : SAY.course); return; }
    if (d.unit) {
      const i = this.course.units.findIndex(u => u.id === d.unit);
      if (!pages.openUnit(this.store, this.course, i)) { no(SAY.locked); return; }
      this.sound.click(); this.origin = 'course'; void this.learn(this.course, this.course.units[i]);
      return;
    }
    if (d.free) { this.sound.click(); this.origin = this.screen === 'lesson' ? this.origin : this.screen; void this.free(d.free); return; }
    if (d.family) { this.sound.click(); const s = this.$('.sheet'); s.innerHTML = pages.sheet(d.family, this.store); s.hidden = false; s.scrollTop = 0; void this.say(FAMILIES.find(f => f.id === d.family)!.kid); return; }
    if (d.band) { this.sound.click(); this.age(d.band as Band); this.street = this.store.band; this.session.restart(this.store.minutes); this.go('home'); void this.greet(); return; }
    if (d.sum) { this.answer(Number(d.sum)); return; }
    switch (d.do) {
      case 'enter':
        this.sound.unlock(); this.sound.click();
        if (!this.store.data.band) { this.go('who'); break; }
        this.street = this.store.band; this.session.restart(this.store.minutes); this.go('home'); void this.greet();
        break;
      case 'home': this.sound.click(); this.voice.hush(); this.back(); break;
      case 'gallery': this.sound.click(); this.go('gallery'); void this.say(SAY.gallery); break;
      case 'repeat': if (this.now?.kind === 'real') void this.say(SAY.real); else if (this.runner) this.runner.repeat(); else this.coach?.repeat(); break;
      case 'demo': this.again('look'); break;
      case 'again': if (this.now?.kind === 'free') void this.free(this.now.id, true); else this.again('solo'); break;
      case 'help': this.coach?.help(); break;
      case 'press': { const id = this.coach?.wanted; if (id) void this.coach!.act(id); break; }
      case 'keys': this.keys(!!this.$('.pad').hidden); break;
      case 'mix': if (this.now?.kind === 'free') void this.free(this.now.id, true); break;
      case 'reset': if (this.now?.kind === 'free') void this.free(this.now.id); break;
      case 'real': if (this.now && 'unit' in this.now) this.real(this.now.course, this.now.unit); break;
      case 'step': void this.realStep(1); break;
      case 'prev': void this.realStep(-1); break;
      case 'next': this.next(); break;
      case 'rested': this.session.restart(this.store.minutes); this.go('home'); break;
      case 'close-sheet': this.$('.sheet').hidden = true; this.voice.hush(); break;
      case 'close-sum': this.$('.sum').hidden = true; break;
      default: this.parentClick(b);
    }
  }
  private async greet() { await this.say(SAY.hello); if (this.screen === 'home') void this.say(SAY.pick); }
  private again(from: Phase) { const n = this.now; if (n?.kind === 'kid') void this.play(n.lesson, from); else if (n?.kind === 'unit' || n?.kind === 'real') void this.learn(n.course, n.unit, from); }
  /** 玩下一个：同一门课的下一层，或者下一栋房子 */
  private follow(): { pic: string; name: string; go: () => void } | null {
    const n = this.now;
    if (n?.kind === 'kid') { const l = LESSONS[LESSONS.indexOf(n.lesson) + 1]; return l ? { pic: pages.pic(l.id), name: LINES[l.id].name, go: () => { void this.play(l); } } : null; }
    if (n && 'unit' in n) {
      const u = n.course.units[n.course.units.indexOf(n.unit) + 1];
      if (u) return { pic: ICONS.next, name: this.t(u.name), go: () => { void this.learn(n.course, u); } };
      const c = COURSES.filter(x => x.band === n.course.band), next = c[c.indexOf(n.course) + 1];
      return next ? { pic: pages.pic(next.id), name: next.name, go: () => { this.course = next; this.go('course'); } } : null;
    }
    return null;
  }
  private next() { const f = this.follow(); if (f) f.go(); else this.go('home'); }

  // ---- 上课 ----
  /** 准备上课的画面。band 决定字多字少、按钮多少 */
  private open(now: Now, band: Band) {
    this.quit();
    const run = ++this.turnNo; this.now = now;
    this.go('lesson'); this.now = now;
    const s = this.$('[data-screen=lesson]'), kid = now.kind === 'kid', show = (q: string, on: boolean) => { this.$(q).hidden = !on; };
    s.dataset.kind = now.kind; s.dataset.band = band;
    this.$('.party').hidden = true; this.$('.bubble p').textContent = ''; this.$('.talk').classList.remove('quiet');
    this.$<HTMLCanvasElement>('.bubble canvas').hidden = true; show('.want', false);
    show('.beads', kid || (now.kind === 'unit' && now.unit.id !== 'all')); show('.title', !kid); show('.strip', false);
    show('.steps', now.kind === 'real'); this.keys(false);
    show('[data-do=demo]', kid || (now.kind === 'unit' && now.unit.id !== 'all'));
    show('[data-do=keys]', !kid && now.kind !== 'real' && (band === 'c' || band === 'd'));
    show('[data-do=mix]', now.kind === 'free'); show('[data-do=reset]', now.kind === 'free');
    show('.help', now.kind === 'unit' || (now.kind === 'free' && method(now.id).length > 0));
    for (const h of this.el.querySelectorAll<HTMLElement>('.handle')) h.hidden = true;
    this.$('.hand').classList.remove('on');
    if (!this.stage) { this.$('.bubble p').textContent = '这个浏览器画不出魔方，请大人换一个浏览器试试'; return null; }
    return run;
  }
  private host(run: number): Host {
    const live = () => run === this.turnNo && this.screen === 'lesson';
    const stage = this.stage!;
    return {
      show: s => { if (live()) stage.show(s); },
      turn: async (m, slow) => { if (!live()) return; await stage.turn(m, slow); if (live()) this.sound.click(); },
      nope: () => { if (live()) { stage.nope(); this.sound.soft(); } },
      hint: (level, m) => { if (!live()) return; this.hinted = level ? m : null; this.hand = level === 2 && !!m; stage.glow(level ? m : null); },
      say: line => (live() ? this.say(line) : Promise.resolve()),
      target: r => { if (live()) this.target(r); },
      progress: (p, d, t) => { if (live()) this.beads(p, d, t); },
      cheer: big => (live() ? this.cheer(big, 'a') : Promise.resolve()),
      wait: pause, timeUp: () => this.session.over,
    };
  }
  private async cheer(big: boolean, band: Band) {
    if (big) this.sound.big(); else this.sound.yes();
    const pool = band === 'c' || band === 'd' ? SAY.done : SAY.yes;
    await Promise.all([this.stage!.cheer(), this.say(big ? (band === 'a' || band === 'b' ? SAY.big : SAY.done[1]) : pool[Math.floor(Math.random() * pool.length)]), pause(big ? 1600 : 700)]);
  }
  /** 今天还没开始练，就先用上次学会的热热身 */
  private get cold() { return Object.values(this.store.data.today.wins).every(n => !n); }

  async play(lesson: Lesson, from: Phase = 'look', warmed = false): Promise<void> {
    const prev = LESSONS[LESSONS.indexOf(lesson) - 1];
    const warm = !warmed && from === 'look' && prev && this.cold && this.store.data.passed.includes(prev.id) && !this.store.data.passed.includes(lesson.id) ? prev : null;
    const run = this.open({ kind: 'kid', lesson: warm ?? lesson }, 'a');
    if (run === null) return;
    this.stage!.load(warm ?? lesson);
    const want = this.$('.want'); want.innerHTML = PICS[(warm ?? lesson).id]; want.hidden = (warm ?? lesson).id === 'block';
    const host = this.host(run), progress = host.progress; let won = 0;
    host.progress = (p, d, t) => { if (p === 'solo' && d > won) { won = d; this.store.win((warm ?? lesson).id); } progress(p, d, t); };
    const runner = this.runner = new Runner(warm ?? lesson, host, Math.random, warm ? 1 : undefined);
    if (warm) await this.say(SAY.warm);
    if (run !== this.turnNo) return;
    const end = await runner.run(warm ? 'solo' : from);
    if (run !== this.turnNo) return;
    if (warm && end === 'passed' && !this.session.over) return this.play(lesson, from, true);
    if (end === 'passed') this.store.pass(lesson.id);
    if (end === 'time' || (end === 'passed' && this.session.over)) { this.sleep(); return; }
    if (end === 'passed') this.party();
  }
  private target(r: Round) {
    const c = this.$<HTMLCanvasElement>('.bubble canvas');
    c.hidden = !r.target;
    if (!r.target) return;
    const g = c.getContext('2d');
    if (g) { g.clearRect(0, 0, 256, 256); drawArt(g, `face:${r.target}`); }
    c.setAttribute('aria-label', ANIMAL_NAMES[r.target]);
    if (this.runner?.phase === 'solo') { const line: Line = findLine(r.target); void pause(LINES.block.solo.text.length * 230 + 900).then(() => { if (this.runner?.canAct && this.runner.phase === 'solo') void this.say(line); }); }
  }
  private beads(phase: Phase, done: number, total: number) {
    const at = PHASES.indexOf(phase);
    this.$('.beads').innerHTML = PHASES.map((p, i) => {
      const n = i < at ? 1 : i > at ? 0 : done / total;
      return `<li class="${i === at ? 'now' : ''}${n === 1 ? ' done' : ''}" style="--n:${n}" aria-label="${PHASE_NAMES[p]}"${i === at ? ' aria-current="step"' : ''}>${ICONS[p]}</li>`;
    }).join('');
    if (this.now?.kind === 'kid' || (this.now?.kind === 'unit' && this.now.unit.id !== 'all')) this.$('[data-do=demo]').hidden = phase === 'look';
  }

  // ---- 5 岁以上 ----
  private coachHost(run: number, course: Course): CoachHost {
    const live = () => run === this.turnNo && this.screen === 'lesson', act = this.stage!.poly;
    return {
      show: s => { if (live()) act.show(s); },
      turn: async (id, slow) => { if (!live()) return; await act.turn(id, slow); if (live()) this.sound.click(); },
      nope: () => { if (live()) { this.stage!.nope(); this.sound.soft(); } },
      hint: (level, id) => { if (live()) act.hint(level, id); },
      strip: s => { if (live()) this.showStrip(course, s); },
      cast: (actors, f) => { if (live()) act.scene.home(actors, f); },
      focus: cells => { if (live()) act.scene.focus(cells); },
      say: text => (live() ? this.say(text) : Promise.resolve()),
      sing: text => { if (live() && text) void this.say(text, true); },
      progress: (p, d, t) => { if (live()) this.beads(p, d, t); },
      steps: (d, t) => { if (live()) this.pips(d, t); },
      cheer: big => (live() ? this.cheer(big, course.band) : Promise.resolve()),
      wait: pause, timeUp: () => this.session.over,
    };
  }
  private showStrip(course: Course, s: Strip | null) {
    const box = this.$('.strip'); box.hidden = !s;
    if (!s) return;
    box.innerHTML = pages.strip(course, s, this.t);
    const chips = box.querySelector<HTMLElement>('.chips')!, now = box.querySelector<HTMLElement>('.now');
    if (now) chips.scrollLeft = now.offsetLeft - chips.clientWidth / 2 + now.offsetWidth / 2;
  }
  private pips(done: number, total: number) {
    this.$('.pips').innerHTML = total < 2 ? '' : total > 12 ? `<i class="long" style="--n:${done / total}"></i>` : Array.from({ length: total }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('');
  }
  private load(id: string, band: Band) { this.stage!.poly.load(poly(id), VIEWS[id], band === 'b' || this.store.data.marks, band === 'b'); }

  async learn(course: Course, unit: Unit, from: Phase = 'look', warmed = false): Promise<void> {
    const i = course.units.indexOf(unit), prev = course.units[i - 1], done = (u?: Unit) => !!u && this.store.data.passed.includes(`${course.id}/${u.id}`);
    const warm = !warmed && from === 'look' && this.cold && done(prev) && !done(unit) ? prev : null, u = warm ?? unit;
    const run = this.open({ kind: 'unit', course, unit: u }, course.band);
    if (run === null) return;
    this.course = course; this.load(course.id, course.band);
    this.$('.title b').textContent = this.t(course.band === 'b' ? u.name : `${course.units.indexOf(u) + 1}. ${u.name}`);
    const host = this.coachHost(run, course), progress = host.progress; let won = 0;
    host.progress = (p, d, t) => { if (p === 'solo' && d > won) { won = d; if (this.coach?.alone) this.store.win(course.id); } progress(p, d, t); };
    const coach = this.coach = new Coach(course, u, host); coach.once = !!warm;
    if (warm) await this.say(SAY.warm);
    if (run !== this.turnNo) return;
    const end = await coach.run(warm ? 'solo' : from);
    if (run !== this.turnNo) return;
    if (warm && end === 'passed' && !this.session.over) return this.learn(course, unit, from, true);
    if (end === 'passed') this.store.pass(`${course.id}/${unit.id}`);
    if (end === 'time' || (end === 'passed' && this.session.over)) { this.sleep(); return; }
    if (end === 'passed') this.party();
  }
  async free(id: string, mixed = false) {
    const known = COURSES.find(c => c.id === id), band = known?.band ?? 'c', p = poly(id);
    const keys = !this.$('.pad').hidden && this.now?.kind === 'free' && this.now.id === id;
    const run = this.open({ kind: 'free', id }, band);
    if (run === null) return;
    this.load(id, band);
    this.$('.title b').textContent = known?.name ?? Object.entries(Object.assign({}, ...FAMILIES.map(f => f.toys ?? {})) as Record<string, string>).find(([, t]) => t === id)?.[0] ?? '自由玩';
    this.pips(0, 0); if (keys) this.keys(true);
    const course: Course = known ?? { id, band, name: '', kid: '', units: [], ask: [], offline: '', did: () => '' };
    const coach = this.coach = new Coach(course, { id: 'all', name: '', from: 0, to: 99, look: '', follow: '', link: '', solo: '' }, this.coachHost(run, course));
    void this.say(mixed ? SAY.mixed : SAY.free);
    await coach.free(mixed ? p.scramble(Math.random).state : p.start, mixed);
  }
  private keys(on: boolean) {
    const pad = this.$('.pad'), b = this.$('[data-do=keys]'), id = this.now && 'course' in this.now ? this.now.course.id : this.now?.kind === 'free' ? this.now.id : '';
    if (on && id) pad.innerHTML = pages.pad(poly(id));
    pad.hidden = !on || !id; b.setAttribute('aria-pressed', String(!pad.hidden));
  }
  /** 电脑上可以用键盘：字母就是转动记号，按住 Shift 反着转 */
  private key(e: KeyboardEvent) {
    if (this.screen !== 'lesson' || !this.coach || e.ctrlKey || e.metaKey || e.altKey || !/^[a-z]$/i.test(e.key) || !this.$('.sum').hidden) return;
    const k = e.key.toLowerCase(), p = this.coach.p, name = 'xyz'.includes(k) ? k : k.toUpperCase(), id = e.shiftKey ? `${name}'` : name;
    if (p.turns.has(id)) { e.preventDefault(); void this.coach.act(id); } else if (p.turns.has(name)) void this.coach.act(name);
  }

  // ---- 换真魔方：屏幕一步一步演，孩子拿着真的做 ----
  private realStates: State[] = [];
  private real(course: Course, unit: Unit) {
    const strip = this.lastPlan(course, unit); if (!strip) return;
    const run = this.open({ kind: 'real', course, unit, ids: strip.ids, at: 0 }, course.band);
    if (run === null) return;
    this.load(course.id, course.band); const act = this.stage!.poly;
    this.realStates = [strip.state]; for (const id of strip.ids) this.realStates.push(act.poly!.apply(this.realStates.at(-1)!, id));
    act.scene.focus(strip.focus); act.show(strip.state);
    this.$('.title b').textContent = '真魔方跟着做'; this.realShow(); void this.say(SAY.real);
  }
  private lastPlan(course: Course, unit: Unit) { const c = new Coach(course, unit, this.coachHost(-1, course)); return c.lesson(); }
  private realShow() {
    const n = this.now; if (n?.kind !== 'real') return;
    this.pips(n.at, n.ids.length); const id = n.ids[n.at];
    this.stage!.poly.hint(id ? 2 : 0, id ?? null);
    this.showStrip(n.course, id ? { groups: [{ ids: n.ids }], group: 0, at: n.at, undo: null } : null);
    this.$<HTMLButtonElement>('[data-do=prev]').disabled = n.at === 0;
    if (id && n.course.band !== 'd') void this.say(stepWord(n.course.id, id), true);
    if (!id) void this.say(SAY.realDone);
  }
  private async realStep(d: number) {
    const n = this.now, act = this.stage?.poly; if (n?.kind !== 'real' || !act || this.stage!.moving) return;
    if (d > 0 && n.at === n.ids.length) { n.at = 0; act.show(this.realStates[0]); this.realShow(); return; }
    if (d < 0 && n.at === 0) return;
    const id = d > 0 ? n.ids[n.at] : act.poly!.inverse(n.ids[n.at - 1]), run = this.turnNo;
    act.hint(0, null); await act.turn(id, false); if (run !== this.turnNo) return;
    this.sound.click(); n.at += d; this.realShow();
  }

  private party() {
    const p = this.$('.party'), n = this.now!, f = this.follow(), big = n.kind !== 'kid', label = (x: string) => (big ? `<small>${x}</small>` : '');
    const real = n.kind === 'unit' && n.unit.id !== 'all';
    p.innerHTML = `${CONFETTI}<div><span><button class="round" data-do="again" aria-label="再来一次">${ICONS.again}</button>${label('再来一次')}</span>${f ? `<span><button class="round next" data-do="next" aria-label="玩下一个：${f.name}">${f.pic}</button>${label(f.name)}</span>` : ''}${real ? `<span><button class="round" data-do="real" aria-label="拿真魔方照着做">${ICONS.real}</button>${label('拿真的做')}</span>` : ''}<span><button class="round" data-do="home" aria-label="回去">${ICONS.home}</button>${label('回去')}</span></div>`;
    p.hidden = false;
  }
  private sleep() {
    const free = this.store.band === 'd';
    this.go('sleep'); this.sound.yawn();
    this.$('[data-screen=sleep] p').textContent = free ? '休息一下' : '咔咔睡着了';
    this.$('[data-screen=sleep] small').textContent = free ? '站起来走一走，看看远处' : '想接着玩，请大人按住右上角 3 秒';
    this.$('[data-do=rested]').hidden = !free;
    void this.say(free ? SAY.rest : SAY.sleep);
  }

  // ---- 家长 ----
  private age(b: Band) { this.store.data.band = b; this.store.save(); this.settings(); }
  private holdToOpen() {
    const b = this.$('.to-parent');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = () => { clearTimeout(timer); b.classList.remove('holding'); };
    const on = () => { off(); b.classList.add('holding'); timer = setTimeout(() => { off(); this.ask(); }, 3000); };
    b.addEventListener('pointerdown', on);
    for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, off);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) on(); });
    b.addEventListener('keyup', off);
  }
  private right = 0;
  private ask() {
    const q = makeSum(), s = this.$('.sum');
    this.right = q.answer;
    s.innerHTML = `<div><button class="round close" data-do="close-sum" aria-label="关上">${ICONS.close}</button><p>请大人回答</p><h2>${q.text}</h2><div class="choices">${q.choices.map(c => `<button data-sum="${c}">${c}</button>`).join('')}</div></div>`;
    s.hidden = false;
  }
  private answer(n: number) {
    this.$('.sum').hidden = true;
    if (n !== this.right) return;
    this.voice.hush();
    this.before = this.screen;
    this.go('parent');
  }
  private parent() {
    this.$('[data-screen=parent]').innerHTML = pages.parent(this.store, this.before === 'sleep', this.voice.ready, this.t);
    for (const i of this.el.querySelectorAll<HTMLInputElement>('[data-set]')) i.onchange = () => {
      const k = i.dataset.set as 'sound' | 'calm' | 'allOpen' | 'marks' | 'animals';
      this.store.data[k] = i.checked; this.store.save(); this.settings(); if (k === 'animals') this.keepScroll(() => this.parent());
    };
  }
  private keepScroll(redraw: () => void) { const s = this.$('[data-screen=parent]'), y = s.scrollTop; redraw(); s.scrollTop = y; }
  private parentClick(b: HTMLElement) {
    const d = b.dataset;
    if (d.minutes) { this.store.data.minutes[this.store.band] = Number(d.minutes); this.store.save(); this.session.minutes = this.store.minutes; this.keepScroll(() => this.parent()); }
    else if (d.age) { this.age(d.age as Band); this.street = this.store.band; this.session.minutes = this.store.minutes; if (this.before === 'who') this.before = 'home'; this.keepScroll(() => this.parent()); }
    else if (d.do === 'wake') { this.session.restart(this.store.minutes); this.street = this.store.band; this.go('home'); }
    else if (d.do === 'wipe') { b.parentElement!.innerHTML = '<p>过关和今天的记录都会清掉。</p><button data-do="wipe-yes">清空</button> <button data-do="wipe-no">不清空</button>'; }
    else if (d.do === 'wipe-yes') { this.store.clear(); this.keepScroll(() => this.parent()); }
    else if (d.do === 'wipe-no') this.keepScroll(() => this.parent());
  }
}
