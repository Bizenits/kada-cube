/** 5 岁以上的课堂：跟踪孩子转到了哪一步，走偏了也能带回来。 */
import { base, type Poly, type State, type Turn } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { PHASES, type Phase, type Rng } from '../lessons/lessons.ts';
import { Cases } from './cases.ts';
import { SONGS, stepWord, type Band, type Course, type Unit } from './courses.ts';
import { method } from './methods.ts';
import { look, next, progress, type Act, type Chapter, type Plan } from './plan.ts';

export interface Token { id: string; group: number }
export interface Group { ids: string[]; song?: string }
export interface Strip { groups: Group[]; group: number; at: number; undo: string | null }
export type HintLevel = 0 | 1 | 2;
export interface CoachHost {
  show(s: State): void;
  turn(id: string, slow: boolean): Promise<void>;
  nope(): void;
  /** 0 不提示，1 亮起来，2 小手和箭头 */
  hint(level: HintLevel, id: string | null): void;
  strip(s: Strip | null): void;
  /** 主角和它的家；focus 为 null 时全部有颜色 */
  cast(actors: { cell: number; slot: number }[], frame: number): void;
  focus(cells: readonly number[] | null): void;
  say(text: string): Promise<void>;
  sing(text: string): void;
  progress(phase: Phase, done: number, total: number): void;
  steps(done: number, total: number): void;
  cheer(big: boolean): Promise<void>;
  wait(ms: number): Promise<void>;
  timeUp(): boolean;
}
export type Result = 'passed' | 'time' | 'stopped';
/** 每个年龄段多久没动就提示：亮起来、出小手、帮忙转一下（毫秒，0 表示不帮） */
export const PACE: Record<Exclude<Band, 'a'>, { hint: readonly [number, number, number]; wins: number; budget: number }> = {
  b: { hint: [7000, 14000, 26000], wins: 3, budget: 1 },
  c: { hint: [15000, 30000, 0], wins: 2, budget: 3 },
  d: { hint: [25000, 50000, 0], wins: 2, budget: 4 },
};
class Stopped extends Error {}

/** 两个转法合起来还差多少。不是同一层就返回 null，刚好转到返回空字符串 */
export function rest(p: Poly, want: string, did: string): string | null {
  const a = p.turn(want), b = p.turn(did);
  if (base(want) !== base(did) || !!a.whole !== !!b.whole) return null;
  const norm = (x: number) => { x = ((x % 360) + 540) % 360 - 180; return x === -180 ? 180 : x; };
  const left = norm(a.angle - b.angle);
  if (Math.abs(left) < 0.01) return '';
  if (Math.abs(left) >= Math.abs(norm(a.angle)) - 0.01) return null;
  for (const t of p.turns.values()) if (base(t.id) === base(want) && !!t.whole === !!a.whole && Math.abs(norm(t.angle - left)) < 0.01) return t.id;
  return null;
}
/** 连着的零碎步子合成一组，每首儿歌自己一组 */
export function group(acts: readonly Act[]): Group[] {
  const out: Group[] = [];
  for (const a of acts) { const last = out.at(-1); if (a.song) out.push({ ids: [...a.seq], song: a.song }); else if (last && !last.song) last.ids.push(...a.seq); else out.push({ ids: [...a.seq] }); }
  return out;
}

export class Coach {
  readonly p: Poly;
  readonly chapters: Chapter[];
  phase: Phase = 'look';
  state: State;
  private cases: Cases;
  private from: State;
  private since: string[] = [];
  private plan: { groups: Group[]; todo: Token[]; undo: string[] } | null = null;
  private goal: (s: State) => boolean = () => false;
  private busy = false;
  private accept = false;
  private guided = false;
  private idle = 0;
  private level: HintLevel = 0;
  private used = 0;
  private shownFor = '';
  private line = '';
  private finish: (() => void) | null = null;
  private fail: ((e: Error) => void) | null = null;
  private stopped = false;

  constructor(readonly course: Course, readonly unit: Unit, private host: CoachHost, rng: Rng = Math.random) {
    this.p = poly(course.id); this.chapters = method(course.id);
    this.state = this.from = this.p.start; this.cases = new Cases(course, unit, rng);
  }
  private get pace() { return PACE[this.course.band as 'b']; }
  get wins() { return this.once ? 1 : this.unit.wins ?? this.pace.wins; }
  /** 刚才那一题是不是自己做出来的 */
  alone = false;
  /** 热身时只做一次 */
  once = false;
  private get small() { return this.course.band === 'b'; }
  private at(s: State) { return progress(this.p, this.chapters, s); }
  private further(a: [number, number], b: [number, number]) { return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]); }

  async run(from: Phase = 'look'): Promise<Result> {
    try {
      const u = this.unit;
      this.host.focus(this.focus());
      const at = u.id === 'all' ? 3 : PHASES.indexOf(from);
      if (at <= 0) { await this.look(); if (this.host.timeUp()) return 'time'; }
      if (at <= 1) { await this.rounds('follow', u.follow); if (this.host.timeUp()) return 'time'; }
      if (at <= 2) { await this.rounds('link', u.link); if (this.host.timeUp()) return 'time'; }
      let won = 0, stuck = 0, index = 0;
      while (won < this.wins) {
        this.host.progress('solo', won, this.wins);
        const clean = await this.play('solo', this.cases.get('solo', index++), u.solo);
        this.alone = clean || u.id === 'all';
        // 靠提示做完也是在进步：再跟一遍，就往前走一格，不会一直卡在这里
        if (this.alone) { won++; stuck = 0; } else if (++stuck === 2) { stuck = 0; won++; if (won < this.wins) { await this.host.cheer(false); this.check(); await this.rounds('follow', u.follow, 1); } }
        this.host.progress('solo', won, this.wins);
        await this.host.cheer(won === this.wins); this.check();
        if (won === this.wins) return 'passed';
        if (this.host.timeUp()) return 'time';
      }
      return 'passed';
    } catch (e) { if (e instanceof Stopped) return 'stopped'; throw e; }
  }
  stop() { this.stopped = true; this.accept = false; this.fail?.(new Stopped()); }
  private check() { if (this.stopped) throw new Stopped(); }

  /** 换真魔方时用的一小段：从哪里开始，转哪几下 */
  lesson(): { state: State; ids: string[]; focus: readonly number[] | null } | null {
    if (this.unit.id === 'all') return null;
    const state = this.cases.get('look', 0), plan = next(this.p, this.chapters, state);
    return plan && { state, ids: plan.moves, focus: this.focus() };
  }
  /** 自由玩：没有环节，想转就转。打乱过以后，拼好会庆祝 */
  async free(s: State, mixed: boolean) {
    this.stopped = false; this.loose = true; this.phase = 'solo'; this.guided = false; this.line = '';
    this.host.focus(null); this.begin(s);
    this.goal = mixed ? x => this.p.solved(x) : () => false;
    const done = new Promise<void>((ok, no) => { this.finish = ok; this.fail = no; });
    done.catch(() => {}); this.resume(0);
    try { await done; await this.host.cheer(true); this.check(); this.goal = () => false; this.from = this.state; this.since = []; this.plan = null; this.resume(0); } catch (e) { if (!(e instanceof Stopped)) throw e; }
  }
  private loose = false;
  /** 学到这一步为止的主角有颜色，后面的先变灰 */
  focus(): readonly number[] | null {
    if (this.unit.id === 'all' || this.unit.steps) return null;
    const out: number[] = [];
    for (const c of this.chapters.slice(0, this.unit.to + 1)) { if (!c.mine) return null; out.push(...c.mine); }
    return [...new Set(out)];
  }
  private cast(plan: Plan | null) {
    const v = look(this.p, this.state), ch = plan && this.chapters[plan.chapter];
    if (!plan || !ch?.who) { this.host.cast([], v.f); return; }
    const end = look(this.p, plan.end), before = new Set(ch.who(v)), fresh = ch.who(end).filter(c => !before.has(c));
    if (!fresh.length || fresh.length > 3) { this.host.cast([], v.f); return; }
    const spot = (w: typeof v, c: number) => this.p.pos[c * this.p.n + w.s[c]];
    this.host.cast(fresh.map(cell => ({ cell, slot: this.p.cells.findIndex((_, q) => this.p.pos[q * this.p.n + end.f] === spot(end, cell)) })), v.f);
  }

  private async look() {
    this.phase = 'look'; this.host.progress('look', 0, 1);
    this.begin(this.cases.get('look', 0));
    this.line = this.unit.look;
    const plan = next(this.p, this.chapters, this.state)!, groups = group(plan.acts);
    this.cast(plan); this.host.strip({ groups, group: 0, at: 0, undo: null });
    await this.host.say(this.unit.look); this.check();
    await this.host.wait(400); this.check();
    for (const [g, x] of groups.entries()) for (const [i, id] of x.ids.entries()) {
      this.host.strip({ groups, group: g, at: i, undo: null });
      this.host.hint(2, id);
      await this.host.wait(this.small ? 700 : 350); this.check();
      if (this.course.band !== 'd') this.host.sing(this.word(x, i));
      await this.host.turn(id, true); this.check();
      this.host.hint(0, null);
      this.state = this.p.apply(this.state, id);
    }
    this.host.strip(null); this.host.cast([], 0); this.tally();
    await this.host.cheer(false); this.check();
    this.host.progress('look', 1, 1);
  }
  word(g: Group, i: number) { return (g.song && SONGS[g.song]?.lines?.[i]) || stepWord(this.course.id, g.ids[i]); }

  private async rounds(phase: 'follow' | 'link', line: string, total = 2) {
    for (let i = 0; i < total; i++) {
      this.host.progress(phase, i, total);
      await this.play(phase, this.cases.get(phase, i), line);
      this.host.progress(phase, i + 1, total);
      await this.host.cheer(false); this.check();
    }
  }
  private begin(s: State) { this.state = this.from = s; this.since = []; this.plan = null; this.shownFor = ''; this.host.cast([], 0); this.host.strip(null); this.host.show(s); this.tally(); }
  /** 这一步做到第几个了 */
  private tally() {
    const v = look(this.p, this.state), list = this.chapters.slice(this.unit.from, this.unit.to + 1), total = list.reduce((t, c) => t + c.total, 0);
    let done = 0; for (const c of list) { const n = Math.min(c.total, c.score(v)); done += n; if (n < c.total) break; }
    this.host.steps(done, total);
  }

  private async play(phase: Phase, s: State, line: string): Promise<boolean> {
    this.phase = phase; this.guided = phase === 'follow'; this.line = line; this.used = 0;
    this.begin(s); this.check();
    const start = this.at(s), all = phase === 'solo' || !!this.unit.steps;
    this.goal = x => { const now = this.at(x); return all ? now[0] > this.unit.to : this.further(now, start); };
    const done = new Promise<void>((ok, no) => { this.finish = ok; this.fail = no; });
    done.catch(() => {});
    void this.host.say(line);
    this.resume(this.guided ? 2 : 0);
    await done;
    this.fail = this.finish = null;
    return this.used <= this.pace.budget;
  }
  private resume(level: HintLevel) { this.idle = 0; this.busy = false; this.accept = true; this.level = level; if (level) this.reveal(level); else { this.host.hint(0, null); if (this.phase === 'link' && !this.small) this.strip(); } }

  /** 算出现在该转哪一下。孩子走偏了，就先带他走回来 */
  private todo(): string | null {
    if (!this.plan) {
      const plan = next(this.p, this.chapters, this.from);
      if (!plan) return null;
      const groups = group(plan.acts);
      this.plan = { groups, todo: groups.flatMap((g, i) => g.ids.map(id => ({ id, group: i }))), undo: [] };
      for (const id of this.since) this.track(id);
      if (this.plan.undo.length > 4) {
        // 走得太远了，从现在的样子重新想
        this.from = this.state; this.since = []; this.plan = null; return this.todo();
      }
      this.cast(this.since.length ? null : plan);
    }
    return this.plan.undo[0] ?? this.plan.todo[0]?.id ?? null;
  }
  private track(id: string) {
    const q = this.plan!, want = q.undo[0] ?? q.todo[0]?.id, left = want ? rest(this.p, want, id) : null;
    if (left === null) {
      const back = this.p.inverse(id), top = q.undo[0], sum = top && base(top) === base(id) ? this.join(back, top) : null;
      if (sum === null) q.undo.unshift(back); else if (sum === '') q.undo.shift(); else q.undo[0] = sum;
    } else if (q.undo.length) { if (left) q.undo[0] = left; else q.undo.shift(); } else if (left) q.todo[0] = { ...q.todo[0], id: left }; else q.todo.shift();
  }
  private join(a: string, b: string): string | null {
    const s = this.p.run(this.p.start, [a, b]);
    if (s.every((x, i) => x === this.p.start[i])) return '';
    for (const t of this.p.turns.values()) if (base(t.id) === base(a)) { const e = this.p.apply(this.p.start, t.id); if (e.every((x, i) => x === s[i])) return t.id; }
    return null;
  }
  private strip() {
    this.todo(); const q = this.plan; if (!q) { this.host.strip(null); return; }
    const g = q.todo[0]?.group ?? q.groups.length - 1, left = q.todo.filter(t => t.group === g).length;
    this.host.strip({ groups: q.groups, group: g, at: q.groups[g].ids.length - left, undo: q.undo[0] ?? null });
  }
  private reveal(level: HintLevel) { this.level = level; const id = this.todo(); this.strip(); this.host.hint(id ? level : 0, id); }

  get canAct() { return this.accept && !this.busy; }
  /** 现在该转的那一下（给画面和测试用） */
  get wanted() { return this.canAct ? this.todo() : null; }

  async act(id: string | null): Promise<void> {
    if (!this.canAct) return;
    if (!id || !this.p.canTurn(this.state, id)) { this.host.nope(); return; }
    if (this.guided) { const want = this.todo(); if (!want || rest(this.p, want, id) === null) { this.host.nope(); return; } }
    const showing = this.level > 0;
    this.busy = true; this.host.hint(0, null);
    if (showing && this.plan && this.course.band !== 'd' && !this.plan.undo.length) { const t = this.plan.todo[0], g = this.plan.groups[t?.group ?? 0]; if (t?.id === id && g.song) this.host.sing(this.word(g, g.ids.length - this.plan.todo.filter(x => x.group === t.group).length)); }
    await this.host.turn(id, false);
    if (this.stopped) return;
    this.state = this.p.apply(this.state, id);
    if (this.plan) this.track(id);
    this.since.push(id);
    if (this.goal(this.state)) { this.accept = false; this.host.strip(null); this.host.cast([], 0); this.tally(); this.finish?.(); return; }
    // 又做好了一个，从这里重新开始数
    const now = this.at(this.state), was = this.at(this.from);
    if (this.further(now, was) || (this.plan && !this.plan.todo.length && !this.plan.undo.length)) {
      this.from = this.state; this.since = []; this.plan = null; this.shownFor = ''; this.host.cast([], 0); this.host.strip(null); this.tally();
      if (this.phase === 'solo' && this.further(now, was)) this.host.sing(this.small ? '又对了一个' : '');
    }
    // 看着提示开始唱的儿歌，提示一直陪到唱完
    const mid = showing && this.plan && this.plan.todo[0] && this.plan.groups[this.plan.todo[0].group].song;
    this.resume(this.guided ? 2 : mid ? 1 : 0);
  }

  /** 孩子主动要提示 */
  help() {
    if (!this.canAct || !this.todo()) return;
    this.idle = 0;
    if (!this.guided) this.count();
    this.reveal(2);
  }
  /** 同一首儿歌里要好几次提示，只算一次 */
  private count() { this.todo(); const key = `第${this.plan?.todo[0]?.group ?? '零'}组`; if (key !== this.shownFor) { this.shownFor = key; this.used++; } }

  async tick(ms: number): Promise<void> {
    if (!this.canAct || this.loose) return;
    this.idle += ms;
    const [a, b, c] = this.pace.hint;
    if (c && this.idle >= c) {
      const id = this.todo(); if (!id) return;
      this.count(); this.used++; this.busy = true; this.host.hint(0, null);
      if (this.line) void this.host.say(this.line);
      const last = this.goal(this.p.apply(this.state, id));
      if (last) { this.resume(2); return; }
      this.busy = false; await this.act(id); if (this.canAct) this.reveal(2);
    } else if (this.idle >= b && this.level < 2) { if (!this.guided) this.count(); this.reveal(2); }
    else if (this.idle >= a && this.level < 1) this.reveal(1);
  }
  repeat() { if (this.line) void this.host.say(this.line); }
}
export type { Turn };
