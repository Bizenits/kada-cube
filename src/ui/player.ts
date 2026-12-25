/** 上课：一页一页往下走。讲解、示范、跟着做、自己做，都在这里 */
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { EMPTY, paste } from './paste.ts';
import type { Stage } from '../stage/stage.ts';
import type { Focus } from '../stage/polyscene.ts';
import { Drill } from '../tutorial/drill.ts';
import { algCase, demoCase, faceCase, focusOf, invert, posed, same, solveCase, songCase, split, type Case, type Demo, type Group, type Lesson, type Task } from '../tutorial/model.ts';
import { method } from '../tutorial/methods.ts';
import { homeOk, look } from '../tutorial/plan.ts';
import { VIEWS } from '../tutorial/views.ts';
import { notation, partWord, SONGS, stepWord } from '../tutorial/words.ts';
import { mini } from '../poly/mini.ts';
import { mulV } from '../poly/engine.ts';
import { HAND, ICONS } from './pics.ts';
import { Timer } from './timer.ts';
import type { Sound, Voice } from './voice.ts';

export type Slide = { step: number } & ({ kind: 'talk'; i: number } | { kind: 'demo'; i: number } | { kind: 'follow'; i: number } | { kind: 'book' } | { kind: 'task'; task: Task; on: string; count: number; warm?: boolean } | { kind: 'ask' } | { kind: 'free' });
export const STEPS = ['想一想', '学什么', '看老师做', '跟着做', '自己做', '说一说'] as const;
export interface Course { mode: 'lesson' | 'review' | 'exam' | 'free'; title: string; kicker: string; level: number; puzzle: string; lesson?: Lesson; slides: Slide[] }
export interface Options { sound: boolean; slow: boolean; marks: boolean; t(text: string): string; close(): void; finish(): string; next(): { title: string; go(): void } | null; timed(avg: number): void; turned?(at: number, of: number): void }

/** 一课排成一页一页。before 是上一课，拿一题来热身 */
export function slidesOf(l: Lesson, before?: Lesson): Slide[] {
  const out: Slide[] = [], warm = before?.tasks.find(t => t.kind === 'solve' || t.kind === 'cases' || t.kind === 'song');
  if (warm && before) out.push({ step: 0, kind: 'task', task: warm, on: warm.on ?? before.puzzle, count: 1, warm: true });
  l.talks.forEach((_, i) => out.push({ step: 1, kind: 'talk', i }));
  if (l.demos.length > 7) out.push({ step: 2, kind: 'book' });
  else l.demos.forEach((d, i) => { out.push({ step: 2, kind: 'demo', i }); if (!d.watch) out.push({ step: 3, kind: 'follow', i }); });
  for (const task of l.tasks) out.push({ step: 4, kind: 'task', task, on: task.on ?? l.puzzle, count: 'count' in task ? task.count ?? 1 : 1 });
  out.push({ step: 5, kind: 'ask' });
  return out;
}
// 复习时一样一题；只有计时的课，就再计一次
export const tasksOnly = (puzzle: string, tasks: readonly Task[], one: boolean): Slide[] => tasks.filter(t => !one || t.kind !== 'timer' || tasks.every(x => x.kind === 'timer')).map(task => ({ step: 4, kind: 'task', task, on: task.on ?? puzzle, count: one ? 1 : 'count' in task ? task.count ?? 1 : 1 }));
/** 下一页是什么，按钮上就写什么 */
const NEXT: Partial<Record<Slide['kind'], string>> = { demo: '看老师做', follow: '我来转', task: '自己做', ask: '说一说', book: '公式表' };
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const small = (n: number) => n <= 2;

export class Player {
  private at = 0;
  private run = 0;
  private now!: Slide;
  private drill: Drill | null = null;
  private timer: Timer | null = null;
  private demo: (ReturnType<typeof demoCase> & { ids: string[]; at: number; playing: boolean }) | null = null;
  private puzzle = '';
  private won = 0;
  private helped = 0;
  private spoiled = false;
  private card = 0;
  private busy = false;
  private pad = false;
  private solvedOnce = new Set<number>();
  private lastFace: State | null = null;
  private pick: ((cell: number) => void) | null = null;
  private call: string | null = null;

  constructor(private el: HTMLElement, private stage: Stage | null, private voice: Voice, private sound: Sound, readonly course: Course, private opt: Options, private rng = Math.random) {
    const c = course, steps = c.mode === 'lesson' ? STEPS.map((s, i) => (c.slides.some(x => x.step === i) ? `<li data-step="${i}"><button data-jump="${c.slides.findIndex(x => x.step === i)}">${s}<i></i></button></li>` : '')).join('') : '';
    this.el.innerHTML = `<header><button class="round" data-do="close" aria-label="${c.mode === 'free' ? '回图鉴' : '回课程表'}">${ICONS.close}</button><div class="name"><small>${c.kicker}</small><b>${opt.t(c.title)}</b></div>${steps ? `<ol class="steps">${steps}</ol>` : ''}<button class="round" data-do="sound" aria-label="声音" aria-pressed="${opt.sound}">${opt.sound ? ICONS.sound : ICONS.mute}</button></header>
<div class="board"><div class="view"><div class="slot"></div><button class="goal" data-do="zoom" hidden aria-label="把参考图放大"><small>做好是这样</small><img src="${EMPTY}" alt="" draggable="false" width="260" height="260"></button><div class="hand">${HAND}</div><div class="cheer" aria-hidden="true">${'<i></i>'.repeat(14)}</div><div class="pad"></div><button class="keys" data-do="keys">${ICONS.keys}<span>用按钮转</span></button></div>
<div class="side"><button class="hear" data-do="hear" aria-label="再听一遍">${ICONS.sound}<span>再听一遍</span></button><div class="desk" data-size="${small(c.level) ? 'big' : ''}"><div class="page"></div></div>
<footer><button data-do="prev" class="round" aria-label="上一页">${ICONS.back}</button><span class="count"></span><button data-do="next" class="main"><span></span>${ICONS.next}</button><button data-do="finish" class="main ready" hidden>${ICONS.done}<span>这一课学完了</span></button></footer></div></div>`;
    voice.onLine = (_t, on) => { this.el.querySelector('.hear')?.classList.toggle('on', on); };
    if (stage) {
      this.$('.slot').append(stage.canvas);
      stage.poly.onTurn = id => { void this.turn(id); };
      stage.poly.onCell = cell => this.pick?.(cell);
      stage.poly.open = () => !this.busy;
    } else this.$('.slot').innerHTML = '<p class="sorry">这个浏览器画不出立体魔方。请换一个新一点的浏览器打开。</p>';
    this.pad = small(c.level) && c.mode !== 'free'; if (stage) stage.poly.easy = small(c.level);
    this.go(0);
  }
  private $<T extends HTMLElement = HTMLElement>(s: string) { return this.el.querySelector<T>(s)!; }
  private t(x: string) { return this.opt.t(x); }
  private get page() { return this.$('.page'); }
  private say(text: string, quiet = false) { return text ? this.voice.say(this.t(text), quiet) : Promise.resolve(); }
  /** 应用退到后台：示范停下，说话停下，计时不算 */
  rest() { this.began = -1e9; if (this.demo?.playing) void this.play(); this.voice.hush(); this.timer?.halt(); }
  stop() { this.run++; this.pictures++; this.voice.hush(); this.timer?.stop(); this.timer = null; if (this.stage) { this.stage.poly.hint(0, null); this.stage.poly.mode = 'look'; this.stage.still(); } }

  // ---- 翻页 ----
  /** 这一页不用看魔方，文字放中间 */
  private alone(on: boolean) { this.$('.view').hidden = on; this.$('.board').classList.toggle('solo', on); }
  go(i: number) {
    this.run++; this.voice.hush(); this.timer?.stop(); this.timer = null; this.demo = null; this.drill = null; this.pick = null; this.call = null; this.busy = false; this.helped = 0;
    this.at = Math.max(0, Math.min(this.course.slides.length - 1, i));
    const s = this.now = this.course.slides[this.at]; this.won = 0; this.lastFace = null;
    for (const li of this.el.querySelectorAll<HTMLElement>('.steps li')) { const k = Number(li.dataset.step); li.style.setProperty('--k', String(k === s.step ? (this.course.slides.slice(0, this.at + 1).filter(x => x.step === k).length) / this.course.slides.filter(x => x.step === k).length : 0)); li.className = k === s.step ? 'now' : this.course.slides.some(x => x.step === k) && this.course.slides.findIndex(x => x.step === k) < this.at ? 'past' : ''; if (k === s.step) li.querySelector('button')!.setAttribute('aria-current', 'step'); else li.querySelector('button')!.removeAttribute('aria-current'); }
    this.opt.turned?.(this.at, this.course.slides.length);
    this.$('.count').textContent = this.course.slides.length > 1 ? `${this.at + 1} / ${this.course.slides.length}` : '';
    this.$<HTMLButtonElement>('[data-do=prev]').disabled = this.at === 0;
    const last = this.at === this.course.slides.length - 1; this.$('[data-do=next]').hidden = last; this.$('[data-do=finish]').hidden = this.now.kind !== 'ask'; this.$('[data-do=next]').classList.remove('ready'); this.$('[data-do=next] span').textContent = last ? '' : NEXT[this.course.slides[this.at + 1].kind] ?? '下一页'; this.calm(); this.$('.goal').classList.remove('zoom'); this.$('.view').classList.remove('party');
    this.el.dataset.kind = s.kind === 'task' ? s.task.kind : s.kind; this.$('footer').hidden = this.course.mode === 'free';
    this.goal(null); this.alone(false); this.hint(null);
    this.$('.desk').scrollTop = 0;
    if (s.kind === 'talk') this.talk(s.i); else if (s.kind === 'demo') this.show(this.course.lesson!.demos[s.i]); else if (s.kind === 'follow') this.follow(this.course.lesson!.demos[s.i]);
    else if (s.kind === 'book') this.book(); else if (s.kind === 'task') this.task(); else if (s.kind === 'ask') this.ask(); else this.free();
  }
  /** 换魔方，并摆成某个样子 */
  private set(id: string, s: State, focus: Focus | null, mode: 'look' | 'pick' | 'turn') {
    const act = this.stage?.poly;
    if (act && (this.puzzle !== id || act.poly?.id !== id)) act.load(poly(id), this.view(id), this.opt.marks, false);
    this.puzzle = id;
    if (act) { this.stage!.still(); act.hint(0, null); act.scene.focus(focus); act.scene.home([]); act.show(s); act.mode = mode; act.scene.hop = 0; }
    this.keys();
  }
  private view(id: string) { const v = VIEWS[id]; return id === 'fast3' && this.course.level >= 8 ? { yaw: v.yaw, pitch: 40 } : v; }
  private keys() {
    const show = this.pad && this.stage?.poly.mode === 'turn', p = poly(this.puzzle), box = this.$('.pad'), kid = this.course.level <= 4;
    this.$('.view').classList.toggle('padded', show);
    this.$('.keys').hidden = this.stage?.poly.mode !== 'turn'; this.$('.keys span').textContent = this.pad ? '收起按钮' : '用按钮转';
    if (!show) { box.innerHTML = ''; return; }
    if (box.dataset.for === p.id && box.innerHTML) return;
    box.dataset.for = p.id;
    const only: Record<string, string> = { block: "y y'", tower: "U U'", pie: 'U R', burger: "U U' R2", bead: "R R' U U' L L' B B' y y'", ivy: "R R' L L' U U' B B'", brick: 'U D R', burger3: "U U' R R' F F' y y'", pyraminx: "U U' R R' L L' B B' u u' r r' l l' b b' y y'", skewb: "F F' r r' l l' f f' y y' x x' z z'", square1: '/ U1 U11 U3 U9 D1 D11 D3 D9', cube4: "U U' R R' F F' L L' D D' B B' Rw Rw' Lw Lw' Uw Uw' y y' x x'", fast3: "U U' R R' F F' L L' D D' B B' Rw Rw' Fw Fw' M M' y y' x x'", cube2: "U U' R R' F F' L L' D D' y y' x x' z z'" };
    const ids = only[p.id]?.split(' ') ?? (p.id === 'megaminx' ? [...p.turns.keys()].filter(x => !x.includes('2')) : "U U' R R' F F' L L' D D' B B' y y' x x'".split(' ').filter(x => p.turns.has(x)));
    const icons = kid || ids.length <= 10;
    box.innerHTML = ids.map(id => `<button data-key="${id}" aria-label="${stepWord(p.id, id) || notation(p.id, id)}">${icons ? mini(p, this.view(p.id), id) : ''}<b>${kid ? '' : notation(p.id, id)}</b></button>`).join('');
  }
  private pictures = 0;
  /** 示范自己开始的时刻 */
  private began = -1e9;
  /** 自动检查时关掉：示范不自己开始，做对以后不自己出下一题 */
  auto = true;
  private goal(c: Case | null, now?: State) {
    const turn = ++this.pictures, box = this.$('.goal'), target = c && now ? c.target(now) : null; box.hidden = !target || !this.stage;
    if (!target || !this.stage) return;
    this.$('.goal small').textContent = this.puzzle === 'mirror' && c!.focus ? '金色的要这样' : '做好是这样';
    paste(this.stage, this.$<HTMLImageElement>('.goal img'), () => turn === this.pictures, this.puzzle, target, c!.focus, this.view(this.puzzle), this.opt.marks);
  }
  private write(o: { kicker?: string; title: string; text?: string; html?: string }) {
    this.page.innerHTML = `${o.kicker ? `<p class="kicker">${o.kicker}</p>` : ''}<h2>${this.t(o.title)}</h2>${o.text === undefined ? '' : `<p class="say">${this.t(o.text)}</p>`}${o.html ?? ''}`;
  }

  // ---- 讲解 ----
  private talk(i: number) {
    const l = this.course.lesson!, k = l.talks[i], p = poly(l.puzzle), s = posed(l.puzzle, k), run = this.run;
    this.set(l.puzzle, s, focusOf(p, k.lit), 'look');
    if (k.point) this.stage?.poly.scene.home(p.cells.flatMap((c, n) => (k.point!(c, n) ? [{ cell: n, slot: -1 }] : [])), 0);
    this.write({ kicker: l.talks.length > 1 ? `${i + 1} / ${l.talks.length}` : '', title: i ? l.title : `今天学：${l.title}`, text: k.text, html: `<p class="tiny">${ICONS.turn}拖一拖魔方，换个角度看</p>` });
    void this.say(k.text).then(() => { if (run === this.run) this.ready(); });
  }
  private ready() { this.$('[data-do=next]').classList.add('ready'); }

  // ---- 示范 ----
  private show(d: Demo) {
    const l = this.course.lesson!, c = demoCase(l.puzzle, d), ids = c.groups.flatMap(g => g.ids), demos = l.demos.length > 7 ? 1 : l.demos.length;
    this.demo = { ...c, ids, at: 0, playing: false };
    this.set(l.puzzle, c.start, c.focus, 'look');
    const setup = d.from === undefined && this.course.level >= 3 ? [...split(d.end ?? ''), ...invert(poly(l.puzzle), ids)] : null;
    this.write({
      kicker: demos > 1 ? `例 ${(this.now.kind === 'demo' ? this.now.i : 0) + 1}，共 ${demos} 个` : '示范', title: d.title, text: '',
      html: `<div class="tape"><button data-do="first" aria-label="从头看">${ICONS.first}</button><button data-do="less" aria-label="退一步">${ICONS.back}</button><button data-do="play" class="big"></button><button data-do="more" aria-label="走一步">${ICONS.next}</button></div><div class="strip"></div>
${setup && setup.length <= 24 ? `<details class="mine"><summary>拿真魔方一起做</summary><p>先把真魔方还原好，再照这个顺序转，就和屏幕上一样了：</p><p class="moves">${setup.map(x => notation(l.puzzle, x)).join(' ')}</p></details>` : ''}`,
    });
    this.scene(); const run = this.run, m = this.demo; void Promise.all([this.say(d.title), wait(700)]).then(() => { if (this.auto && run === this.run && m === this.demo && !m.playing && m.at === 0) { this.began = performance.now(); void this.play(); } });
  }
  /** 示范走到这里，字幕、步骤条和小人都对上 */
  private scene(speak = false) {
    const m = this.demo!, d = this.currentDemo(); let n = m.at, g = 0; while (g < m.groups.length && n >= m.groups[g].ids.length) { n -= m.groups[g].ids.length; g++; }
    const over = m.at === m.ids.length, group = m.groups[Math.min(g, m.groups.length - 1)], line = over ? d.done : group.say || (group.song ? SONGS[group.song]?.name ?? '' : '');
    this.$('.say').textContent = this.t(line || stepWord(this.puzzle, group.ids[0]));
    this.strip(over ? null : { groups: m.groups, group: g, at: n, undo: null }, over);
    this.$('[data-do=play]').innerHTML = m.playing ? `${ICONS.pause}<span>停一下</span>` : over ? `${ICONS.again}<span>再看一遍</span>` : `${ICONS.play}<span>${m.at ? '接着看' : '看老师做'}</span>`;
    this.$<HTMLButtonElement>('[data-do=less]').disabled = m.at === 0; this.$<HTMLButtonElement>('[data-do=more]').disabled = over;
    this.actors(this.state(), m.end, m.focus);
    if (over) { this.goal(m, m.end); this.ready(); } else this.goal(null);
    if (speak) void this.say(line);
    return line;
  }
  private currentDemo(): Demo { const l = this.course.lesson!; return this.now.kind === 'book' ? l.demos[this.card] : l.demos[(this.now as { i: number }).i]; }
  private state(): State { const m = this.demo!, p = poly(this.puzzle); return p.run(m.start, m.ids.slice(0, m.at)); }
  /** 主角的脸，和它要去的家 */
  private actors(s: State, end: State, focus: Focus | null) {
    const scene = this.stage?.poly.scene; if (!scene) return;
    if (this.course.level >= 8 || small(this.course.level)) { scene.home([]); return; }
    const p = poly(this.puzzle), a = look(p, s), b = look(p, end), lit = focus ? focus.cells : p.cells.map((_, i) => i);
    const go = lit.filter(c => p.cells[c].kind !== 'center' && !homeOk(a, c) && homeOk(b, c));
    scene.home(go.length > 0 && go.length <= 3 ? go.map(cell => ({ cell, slot: p.unique ? cell : p.cells.findIndex((_, q) => p.pos[q * p.n + b.f] === p.pos[cell * p.n + b.s[cell]]) })) : [], a.f);
  }
  private async play() {
    const m = this.demo; if (!m) return;
    // 刚自己开始，手指也正好按下来：那是想看，不是想停
    if (m.playing && performance.now() - this.began < 700) return;
    if (m.playing) { m.playing = false; this.run++; this.voice.hush(); this.scene(); return; }
    if (m.at === m.ids.length) { m.at = 0; this.stage?.poly.show(m.start); }
    m.playing = true; const run = ++this.run, live = () => run === this.run && this.demo === m, slow = this.opt.slow && this.course.level < 8, starts = new Set<number>(); let n = 0; for (const g of m.groups) { starts.add(n); n += g.ids.length; }
    while (m.at < m.ids.length && live()) {
      const line = this.scene(), id = m.ids[m.at];
      if (starts.has(m.at) && line) { await Promise.all([this.say(line), wait(500)]); if (!live()) return; }
      this.stage?.poly.hint(2, id); await wait(slow ? 600 : 260); if (!live()) return;
      // 这一下的名字说完了，再往下走，不会说一半被打断
      const said = this.course.level < 7 ? this.say(this.word(m.groups, m.at), true) : null;
      this.stage?.poly.hint(0, null); await this.stage?.poly.turn(id, slow); if (!live()) return;
      this.sound.click(); m.at++; await Promise.all([said, wait(slow ? 300 : 60)]); if (!live()) return;
    }
    m.playing = false; const line = this.scene(); await this.say(line);
  }
  private word(groups: readonly Group[], at: number) { for (const g of groups) { if (at < g.ids.length) return (g.song && SONGS[g.song]?.lines?.[at]) || stepWord(this.puzzle, g.ids[at]); at -= g.ids.length; } return ''; }
  private async tape(d: number) {
    const m = this.demo, act = this.stage?.poly; if (!m || this.stage?.moving) return;
    m.playing = false; const run = ++this.run; this.voice.hush(); act?.hint(0, null);
    if (d < 0 ? m.at === 0 : m.at === m.ids.length) return;
    const id = d > 0 ? m.ids[m.at] : poly(this.puzzle).inverse(m.ids[m.at - 1]);
    if (this.stage && act?.scene.stateNow().join() !== this.state().join()) act?.show(this.state());
    await act?.turn(id, false); if (run !== this.run) return;
    m.at += d; this.sound.click(); this.scene(true);
  }

  // ---- 步骤条 ----
  private strip(s: { groups: readonly Group[]; group: number; at: number; undo: string | null } | null, over = false) {
    const box = this.el.querySelector<HTMLElement>('.strip'); if (!box) return;
    if (!s && !over) { box.innerHTML = ''; return; }
    const groups = s?.groups ?? this.demo!.groups, kid = this.course.level <= 4, p = poly(this.puzzle), chip = (id: string, cls: string, word = '') => `<span class="chip ${cls}">${this.course.level <= 7 ? mini(p, this.view(this.puzzle), id) : ''}<b>${kid ? word || stepWord(this.puzzle, id) : notation(this.puzzle, id)}</b></span>`;
    box.innerHTML = `${s?.undo ? `<div class="group undo"><small>先转回来</small><div>${chip(s.undo, 'now')}</div></div>` : ''}${groups.map((g, i) => {
      const past = over || (s && i < s.group), song = g.song && SONGS[g.song];
      return `<div class="group${past ? ' past' : ''}">${song ? `<small>${this.t(song.name)}</small>` : ''}<div>${g.ids.map((id, k) => chip(id, past || (s && i === s.group && k < s.at) ? 'past' : s && i === s.group && k === s.at && !s.undo ? 'now' : '', kid && song ? song.lines?.[k] : '')).join('')}</div></div>`;
    }).join('')}`;
    const now = box.querySelector<HTMLElement>('.now'); if (now && box.scrollHeight > box.clientHeight) box.scrollTop = now.offsetTop - box.clientHeight / 2;
  }
  private hint(id: string | null) { this.stage?.poly.hint(id ? 2 : 0, id); }

  // ---- 跟着做 ----
  private follow(d: Demo) {
    const l = this.course.lesson!, c = demoCase(l.puzzle, d);
    this.drill = new Drill(poly(l.puzzle), c, true); this.set(l.puzzle, c.start, c.focus, 'turn');
    this.write({ kicker: '轮到你了', title: d.title, text: '顺着箭头，转亮着的那一层。', html: '<div class="strip"></div><p class="note" role="status"></p><div class="acts"></div>' });
    this.goal(c, c.start); void this.say('轮到你了。顺着箭头转。'); this.lead();
  }
  /** 指出现在该转哪一下 */
  private lead() {
    const d = this.drill!, s = d.strip(), id = d.next; this.strip(s); this.hint(id);
    if (s) { const g = s.groups[s.group], text = g.say && s.at === 0 ? g.say : ''; if (text) { this.$('.say').textContent = this.t(text); } }
    this.actors(d.state, d.task.target(d.state) ?? d.state, d.task.focus);
  }
  private note(text: string, tone = '') { const n = this.el.querySelector<HTMLElement>('.note[role=status]'); if (n) { n.textContent = this.t(text); n.className = `note ${tone}`; } }

  // ---- 自己做 ----
  private task() { const s = this.now as Extract<Slide, { kind: 'task' }>; this.lastFace = null; this.deal(s); }
  private deal(s: Extract<Slide, { kind: 'task' }>) {
    const t = s.task, id = s.on, p = poly(id), total = s.count, kicker = `${s.warm ? '先想一想上一课' : this.course.mode === 'exam' ? '考核' : '自己来'}${total > 1 ? `，做对 ${this.won} / ${total} 题` : ''}`;
    this.helped = 0; this.spoiled = false; this.drill = null;
    if (t.kind === 'quiz') {
      this.set(id, posed(id, t), focusOf(p, t.lit), 'look');
      this.write({ kicker, title: t.ask, html: `<div class="options">${t.options.map((o, i) => `<button data-pick="${i}">${this.t(o)}</button>`).join('')}</div><p class="note" role="status"></p>` }); void this.say(t.ask); return;
    }
    if (t.kind === 'timer') {
      this.set(id, p.start, null, 'look'); this.alone(true);
      this.write({ kicker: this.course.mode === 'exam' ? '考核' : '计时', title: t.ask, html: '<div class="timer"></div>' });
      this.timer = new Timer(this.$('.timer'), t.goal, avg => { this.opt.timed(avg); if (avg <= t.goal || this.course.mode === 'review') this.win(); else if (this.course.mode !== 'exam') this.ready(); }); void this.say(t.ask); return;
    }
    if (t.kind === 'find') {
      const st = posed(id, { at: t.mix }); this.set(id, st, focusOf(p, t.lit), 'pick');
      this.write({ kicker, title: t.ask, text: '在魔方上点一下。', html: '<p class="note" role="status"></p>' }); void this.say(t.ask);
      this.pick = cell => {
        const ok = t.yes(p.cells[cell], mulV(p.group[st[cell]], p.cells[cell].c), cell); this.stage!.poly.scene.home([{ cell, slot: -1 }], 0);
        if (ok) { this.pick = null; this.note('对，就是它。', 'good'); this.sound.yes(); this.party(); void this.say('对，就是它。'); this.win(); } else { this.note(t.no, 'bad'); this.sound.soft(); void this.say(t.no); }
      };
      return;
    }
    if (t.kind === 'call') {
      const keep = this.won ? this.stage?.poly.scene.stateNow() ?? p.start : p.start; if (!this.won) this.set(id, p.start, null, 'turn');
      let next = this.call; while (next === this.call) next = t.ids[Math.floor(this.rng() * t.ids.length)]; this.call = next; void keep;
      this.write({ kicker, title: t.sign ? notation(id, next!) : stepWord(id, next!), text: t.ask, html: '<p class="note" role="status"></p>' }); this.$('h2').classList.add('order');
      void this.say(t.sign ? t.ask : stepWord(id, next!)); return;
    }
    let c: Case;
    if (t.kind === 'face') { c = faceCase(this.rng, this.lastFace ?? p.start); }
    else if (t.kind === 'solve') c = solveCase(id, t, this.rng);
    else if (t.kind === 'song') c = songCase(id, t);
    else { let i = this.card; while (t.list.length > 1 && i === this.card) i = Math.floor(this.rng() * t.list.length); if (t.list.length === 1) i = 0; this.card = i; c = algCase(id, t, i, this.rng); }
    const ask = t.kind === 'face' ? `把${c.name}转到前面来` : t.ask;
    this.drill = new Drill(p, c, false); this.set(id, c.start, c.focus, 'turn'); this.goal(c, c.start);
    const loose = 'loose' in t && t.loose ? `<p class="tiny">怎样算好：${this.t(t.loose)}</p>` : '';
    this.write({ kicker, title: ask, html: `${loose}<p class="note" role="status"></p><div class="acts">${this.course.mode === 'exam' ? '' : `<button data-do="help">${ICONS.help}<span>提示</span></button>`}<button data-do="undo">${ICONS.undo}<span>退一步</span></button><button data-do="again">${ICONS.reset}<span>重新来</span></button></div><div class="strip"></div>` });
    void this.say(ask);
  }
  private help() {
    const d = this.drill; if (!d || d.done || this.busy) return;
    const s = this.now as Extract<Slide, { kind: 'task' }>, tip = s.kind === 'task' && 'tip' in s.task ? s.task.tip : undefined;
    this.helped++;
    // 第一次只提醒该看哪里，第二次才指出转哪一下
    if (this.helped === 1 && tip) { this.note(tip); void this.say(tip); this.actors(d.state, this.ahead(d), d.task.focus); return; }
    this.spoiled = true; this.guide();
  }
  /** 照着提示做完这一小段以后的样子 */
  private ahead(d: Drill): State { const p = d.p, s = d.strip(); if (!s) return d.state; const g = d.task.think(d.state); return g ? p.run(d.state, g.flatMap(x => x.ids)) : d.task.target(d.state) ?? d.state; }
  private guide() {
    const d = this.drill!, s = d.strip(), id = d.next; this.strip(s); this.hint(id); this.actors(d.state, this.ahead(d), d.task.focus);
    if (id && s) { const g = s.groups[s.group], w = s.undo ? `先转回来：${stepWord(this.puzzle, id) || notation(this.puzzle, id)}` : (g.song && SONGS[g.song]?.lines?.[s.at]) || stepWord(this.puzzle, id) || notation(this.puzzle, id); this.note(w); if (this.course.level < 7) void (s.undo ? this.say('先转回来。', true) : this.say((g.song && SONGS[g.song]?.lines?.[s.at]) || stepWord(this.puzzle, id), true)); }
  }

  async turn(id: string | null) {
    const act = this.stage?.poly; if (!act || this.busy || act.mode !== 'turn') return;
    if (this.call) { await this.answerCall(id); return; }
    const d = this.drill; if (!d) { if (id && this.now.kind === 'free') await this.freeTurn(id); return; }
    if (!id || d.done) { if (!d.done) this.stage!.nope(); return; }
    const r = d.turn(id), run = this.run; this.calm();
    if (!r.ok) {
      this.stage!.nope(); this.sound.soft();
      const p = this.puzzle, want = r.want ? stepWord(p, r.want) || notation(p, r.want) : '';
      this.note(r.why === 'stuck' ? '有一块卡住了，先转别的层，让缝对齐。' : r.why === 'only' ? '这一题只要左右转。' : `刚才转的是${partWord(p, id)}${r.want && partWord(p, r.want) === partWord(p, id) ? '，方向反了' : ''}。现在要：${want}。`, 'bad');
      if (this.course.level <= 4) void this.say(r.why === 'stuck' ? '有一块卡住了，先转别的层。' : r.want && partWord(p, r.want) === partWord(p, id) ? '反了，换个方向。' : '不是这一层，再看看箭头。');
      return;
    }
    this.busy = true; act.hint(0, null); this.note('');
    await act.turn(id, false); if (run !== this.run) return;
    this.busy = false; this.sound.click(); act.show(d.state);
    this.goal(d.task, d.state);
    if (d.done) { this.finished(d); return; }
    if (d.strict) { this.lead(); void this.say(this.t(this.lineNow(d)), true); } else if (this.spoiled) this.guide(); else if (this.helped) this.actors(d.state, this.ahead(d), d.task.focus); else act.scene.home([]);
  }
  private lineNow(d: Drill) { const s = d.strip(); if (!s) return ''; const g = s.groups[s.group]; return (g.song && SONGS[g.song]?.lines?.[s.at]) || stepWord(this.puzzle, g.ids[s.at]); }
  /** 只有画面和目标一模一样，才说做好了 */
  private finished(d: Drill) {
    const run = this.run, target = d.task.target(d.state), act = this.stage!.poly, seen = act.scene.stateNow();
    if (seen.some((x, i) => x !== d.state[i]) || (target && !same(d.p, seen, target, d.task.focus))) throw new Error('画面和目标对不上');
    this.hint(null); act.scene.home([]); this.strip(null); this.sound.yes();
    if (this.now.kind === 'free') { this.freeState = d.state; this.drill = null; this.spoiled = false; this.note('还原好了。想再来一次，就再打乱。', 'good'); this.party(); void this.say('还原好了！'); return; }
    const acts = this.$('.acts');
    if (this.now.kind === 'follow' || this.now.kind === 'book') {
      const demo = this.currentDemo(); this.$('.say').textContent = this.t(demo.done); this.note('你转得和老师一样。', 'good'); this.party(); void this.say(demo.done).then(() => { if (run === this.run) void this.say('你转得和老师一样。'); });
      acts.innerHTML = `<button data-do="redo">${ICONS.again}<span>再做一次</span></button>${this.now.kind === 'book' ? `<button data-do="book">${ICONS.keys}<span>回到公式表</span></button>` : ''}`; this.ready(); return;
    }
    const s = this.now as Extract<Slide, { kind: 'task' }>, clean = !this.spoiled || small(this.course.level);
    if (s.task.kind === 'face') this.lastFace = d.state;
    if (clean) this.won++;
    const more = this.won < s.count;
    this.note(clean ? (target ? '做好了，和图上一样。' : '做好了。') : '做好了。这次看了提示，再来一题，试试不看。', 'good'); this.party(); void this.say(!clean ? '做好了。再来一题，试试不看提示。' : small(this.course.level) ? '太棒了！' : target ? '做好了！和图上一模一样。' : '做好了！');
    const k = this.page.querySelector('.kicker'); if (k && s.count > 1) k.textContent = k.textContent!.replace(/做对 \d+/, `做对 ${this.won}`);
    acts.innerHTML = `<button data-do="another" class="${more ? 'main' : ''}">${more ? ICONS.next : ICONS.again}<span>${more ? '下一题' : '再来一题'}</span></button>`;
    if (!more) this.win();
    // 小小孩不用再点一下，庆祝完自己出下一题
    else if (small(this.course.level) && this.course.mode !== 'exam') setTimeout(() => { if (this.auto && run === this.run && this.drill === d) this.deal(s); }, 2600);
  }
  private async answerCall(id: string | null) {
    const act = this.stage!.poly, p = this.puzzle, want = this.call!; if (!id) return;
    if (id !== want) { this.stage!.nope(); this.sound.soft(); this.note(partWord(p, id) === partWord(p, want) ? `是${partWord(p, want)}，方向或者次数不对，再试一次。` : `刚才转的是${partWord(p, id)}。要转的是${partWord(p, want)}。`, 'bad'); return; }
    this.busy = true; const run = this.run; await act.turn(id, false); if (run !== this.run) return; this.busy = false; this.sound.click();
    const s = this.now as Extract<Slide, { kind: 'task' }>; this.won++;
    if (this.won >= s.count) { this.call = null; this.note('都对了。', 'good'); this.sound.yes(); this.party(); void this.say('都对了。'); const k = this.page.querySelector('.kicker'); if (k) k.textContent = k.textContent!.replace(/做对 \d+/, `做对 ${this.won}`); this.win(); } else this.deal(s);
  }
  private answer(i: number, b: HTMLElement) {
    const t = (this.now as Extract<Slide, { kind: 'task' }>).task; if (t.kind !== 'quiz') return;
    const ok = i === t.answer; b.classList.add(ok ? 'good' : 'bad');
    if (!ok) { this.note('再看看魔方，想一想。', 'bad'); this.sound.soft(); void this.say('再看看魔方，想一想。'); return; }
    for (const x of this.el.querySelectorAll<HTMLButtonElement>('.options button')) x.disabled = true;
    this.note(t.why, 'good'); this.sound.yes(); this.party(); void this.say(t.why); this.win();
  }
  /** 这一页的练习做够了 */
  private win() {
    this.solvedOnce.add(this.at); this.ready();
    const all = this.course.slides.every((s, i) => s.kind !== 'task' || this.solvedOnce.has(i));
    if ((this.course.mode === 'exam' || this.course.mode === 'review') && all) { const text = this.opt.finish(); this.note(text, 'good'); if (!this.el.querySelector('.note[role=status]')) this.page.insertAdjacentHTML('beforeend', `<p class="note good" role="status">${text}</p>`); void this.say(text); this.page.insertAdjacentHTML('beforeend', '<p><button class="main" data-do="close">回课程表</button></p>'); }
  }

  // ---- 公式表 ----
  private book() {
    const l = this.course.lesson!, p = poly(l.puzzle); this.demo = null; this.drill = null;
    this.set(l.puzzle, p.start, null, 'look'); this.goal(null); this.alone(true);
    this.write({ kicker: `一共 ${l.demos.length} 条`, title: '公式表', text: '点一张图，看示范，再跟着做。不用一天学完。', html: `<ul class="cards">${l.demos.map((d, i) => `<li><button data-card="${i}"><img src="${EMPTY}" alt="" draggable="false" width="260" height="260" data-demo="${i}"><b>${d.title}</b></button></li>`).join('')}</ul>` });
    this.ready(); const run = this.run, list = [...this.el.querySelectorAll<HTMLImageElement>('[data-demo]')];
    // 图多，一帧画几张，不让页面卡住
    const some = () => { if (run !== this.run || !this.stage) return; for (const c of list.splice(0, 4)) { const d = demoCase(l.puzzle, l.demos[Number(c.dataset.demo)]); paste(this.stage, c, () => run === this.run, l.puzzle, d.start, d.focus, { yaw: 0, pitch: 62 }); } if (list.length) requestAnimationFrame(some); };
    some();
  }
  private open(i: number) { this.card = i; this.run++; this.alone(false); this.show(this.course.lesson!.demos[i]); this.page.insertAdjacentHTML('beforeend', `<div class="acts"><button data-do="mine">${ICONS.next}<span>我来转</span></button><button data-do="book">${ICONS.keys}<span>回到公式表</span></button></div>`); }

  // ---- 说一说 ----
  private ask() {
    const l = this.course.lesson!; this.set(l.puzzle, poly(l.puzzle).start, null, 'look');
    this.write({ kicker: '讲给大人听', title: l.ask[0], html: `<div class="talkback"><button data-do="answer">${ICONS.help}<span>听听老师怎么说</span></button><p class="answer" hidden>${this.t(l.ask[1])}</p></div><div class="offline"><h3>放下屏幕，练一练</h3><p>${this.t(l.real)}</p><button data-do="real">${ICONS.sound}<span>念给我听</span></button></div>` });
    void this.say(l.ask[0]);
  }
  private finish() {
    const text = this.opt.finish(), n = this.opt.next();
    this.$('[data-do=finish]').hidden = true; this.sound.yes(); this.alone(true); this.write({ title: '学完了', text, html: `<div class="stars" aria-hidden="true">${ICONS.star.repeat(3)}</div><div class="acts">${n ? `<button class="main" data-do="onward"><span>下一课：${this.t(n.title)}</span>${ICONS.next}</button>` : ''}<button data-do="close"><span>回课程表</span></button></div>` }); void this.say(text);
  }

  // ---- 自由转 ----
  private freeState: State | null = null;
  private free() {
    const id = this.course.puzzle, p = poly(id), known = method(id).length > 0 && !['megaminx', 'square1'].includes(id); this.pad = false; void this.say('想转哪里，就转哪里。');
    this.freeState = p.start; this.set(id, p.start, null, 'turn');
    this.write({ kicker: '图鉴', title: this.course.title, text: '想转就转。打乱以后，也可以一步一步看怎么还原。', html: `<div class="acts"><button data-do="mix">${ICONS.mix}<span>打乱</span></button><button data-do="reset">${ICONS.reset}<span>还原好的样子</span></button>${known ? `<button data-do="solve">${ICONS.help}<span>一步一步教我还原</span></button>` : ''}</div><div class="strip"></div><p class="note" role="status"></p>` });
  }
  private async freeTurn(id: string) {
    const act = this.stage!.poly, p = poly(this.puzzle), run = this.run; if (!p.canTurn(this.freeState!, id)) { this.stage!.nope(); this.note('有一块卡住了，先转别的层，让缝对齐。', 'bad'); return; }
    this.busy = true; await act.turn(id, false); if (run !== this.run) return; this.busy = false; this.sound.click(); this.freeState = p.apply(this.freeState!, id); this.note(p.solved(this.freeState) ? '现在是还原好的样子。' : '');
  }
  private freeDo(what: string) {
    const p = poly(this.puzzle);
    if (what === 'mix') { this.drill = null; this.spoiled = false; this.freeState = p.scramble(this.rng).state; this.hint(null); this.stage?.poly.show(this.freeState); this.strip(null); this.note('打乱好了。'); void this.say('打乱好了。'); }
    if (what === 'reset') { this.drill = null; this.spoiled = false; this.freeState = p.start; this.hint(null); this.stage?.poly.show(this.freeState); this.strip(null); this.note(''); }
    if (what === 'solve') {
      const ch = method(this.puzzle); if (p.solved(this.freeState!)) { this.note('现在已经是还原好的样子，先打乱吧。'); return; }
      const c: Case = { ...solveCase(this.puzzle, { kind: 'solve', ask: '', from: 0, to: ch.length - 1 }, this.rng), start: this.freeState!, goal: s => p.solved(s), target: () => null };
      this.drill = new Drill(p, c, true); this.spoiled = true; this.guide();
    }
  }

  // ---- 按钮 ----
  key(e: KeyboardEvent): boolean {
    if (this.timer && (e.key === ' ' || e.code === 'Space')) { this.timer.press(); return true; }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (this.course.mode === 'free') return false; const d = e.key === 'ArrowRight' ? 1 : -1; if (this.demo) void this.tape(d); else this.go(this.at + d); return true; }
    if (this.stage?.poly.mode !== 'turn' || !/^[a-z]$/i.test(e.key)) return false;
    const k = e.key.toLowerCase(), p = poly(this.puzzle), name = 'xyz'.includes(k) ? k : k.toUpperCase(), id = e.shiftKey ? `${name}'` : name;
    if (p.turns.has(id)) { void this.turn(id); return true; } if (p.turns.has(name)) { void this.turn(name); return true; } return false;
  }
  click(b: HTMLElement): boolean {
    const d = b.dataset;
    if (d.jump) { this.go(Number(d.jump)); return true; } if (d.key) { void this.turn(d.key); return true; } if (d.pick) { this.answer(Number(d.pick), b); return true; } if (d.card) { this.open(Number(d.card)); return true; }
    const s = this.now;
    switch (d.do) {
      case 'close': this.opt.close(); return true;
      case 'prev': this.go(this.at - 1); return true; case 'next': this.go(this.at + 1); return true;
      case 'play': void this.play(); return true; case 'more': void this.tape(1); return true; case 'less': void this.tape(-1); return true;
      case 'first': { const m = this.demo; if (m) { m.playing = false; this.run++; this.voice.hush(); this.stage?.still(); this.hint(null); m.at = 0; this.stage?.poly.show(m.start); this.scene(); } return true; }
      case 'help': this.calm(); this.help(); return true;
      case 'hear': { const t = this.voice.last; if (t) void this.voice.say(t); return true; }
      case 'zoom': b.classList.toggle('zoom'); return true;
      case 'answer': { b.hidden = true; const a = this.$('.answer'); a.hidden = false; void this.say(this.course.lesson!.ask[1]); return true; }
      case 'real': void this.say(this.course.lesson!.real); return true;
      case 'undo': void this.back(); return true;
      case 'again': case 'another': if (s.kind === 'task') { if (d.do === 'again') this.restart(); else this.deal(s); } return true;
      case 'redo': case 'mine': this.follow(this.currentDemo()); return true;
      case 'book': this.go(this.at); return true;
      case 'finish': this.finish(); return true; case 'onward': this.opt.next()?.go(); return true;
      case 'time': this.timer?.press(); return true; case 'drop': this.timer?.drop(); return true;
      case 'keys': this.pad = !this.pad; this.$('.pad').innerHTML = ''; this.keys(); return true;
      case 'mix': case 'reset': case 'solve': this.freeDo(d.do); return true;
    }
    return false;
  }
  private async back() {
    const d = this.drill; if (!d || d.done || this.busy) return; const id = d.undo(); if (!id) return;
    this.busy = true; const run = this.run; this.hint(null); await this.stage?.poly.turn(id, false); if (run !== this.run) return; this.busy = false; this.stage?.poly.show(d.state); this.goal(d.task, d.state); if (this.spoiled) this.guide();
  }
  private restart() { const d = this.drill; if (!d) return; this.run++; this.busy = false; this.stage?.still(); this.drill = new Drill(d.p, d.task, false); this.hint(null); this.stage?.poly.show(d.task.start); this.stage?.poly.scene.home([]); this.goal(d.task, d.task.start); this.strip(null); this.note(''); if (this.spoiled) this.guide(); }

  /** 做对了，撒一把彩纸，魔方跳一下 */
  private party() {
    const v = this.$('.view'), st = this.stage; v.classList.remove('party'); void v.offsetWidth; v.classList.add('party');
    if (st && !st.calm) { const s = st.poly.scene; void st.animate(620, t => { s.hop = t < 1 ? Math.abs(Math.sin(t * Math.PI * 2)) * 0.32 * (1 - t) : 0; }); }
  }
  /** 孩子停住多久了。久了就问一声，再久就帮一把 */
  private still = 0;
  private asked = false;
  private calm() { this.still = 0; this.asked = false; this.el.querySelector('.nudge')?.classList.remove('nudge'); }
  private idle(ms: number) {
    const d = this.drill; if (!d || d.done || this.busy || this.now.kind === 'free' || this.course.mode === 'exam' || this.course.level > 4) return;
    this.still += ms; const first = small(this.course.level) ? 9000 : 16000;
    if (!this.asked && this.still > first) { this.asked = true; if (d.strict || this.spoiled) void this.say('看，转这里。'); else { this.el.querySelector('[data-do=help]')?.classList.add('nudge'); void this.say('要不要老师帮你？'); } }
    if (this.asked && small(this.course.level) && !d.strict && !this.spoiled && this.still > first * 2) { this.calm(); this.helped = 1; this.help(); }
  }

  /** 每一帧：小手跟着箭头走，魔方让开按钮 */
  frame(ms = 0) {
    this.idle(ms);
    if (!this.stage || this.$('.view').hidden) return;
    const view = this.$('.view'), pad = this.$('.pad'), h = this.stage.poly.hand(), hand = this.$('.hand');
    this.stage.space = { top: 8, bottom: pad.innerHTML && view.classList.contains('padded') ? pad.offsetHeight + 20 : 34, left: 0, right: this.$('.goal').hidden ? 0 : this.stage.w < 600 ? 84 : Math.max(0, Math.min(this.$('.goal').offsetWidth * 0.9, 900 - this.stage.w)) };
    hand.classList.toggle('on', !!h?.show); if (h) hand.style.transform = `translate(${h.x}px,${h.y}px)`;
  }
}

