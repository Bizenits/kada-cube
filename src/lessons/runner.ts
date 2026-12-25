import { apply, solve, type Move, type State } from '../puzzles/cuboid.ts';
import type { Lesson, Phase, Rng, Round } from './lessons.ts';
import { PHASES } from './lessons.ts';
import { LINES, type Line } from '../words/zh.ts';

export type HintLevel = 0 | 1 | 2;
/** 课堂需要画面和声音帮它做的事 */
export interface Host {
  show(state: State): void;
  turn(move: Move, slow: boolean): Promise<void>;
  nope(): void;
  hint(level: HintLevel, move: Move | null): void;
  say(line: Line): Promise<void>;
  target(round: Round): void;
  progress(phase: Phase, done: number, total: number): void;
  cheer(big: boolean): Promise<void>;
  wait(ms: number): Promise<void>;
  timeUp(): boolean;
}
export type Result = 'passed' | 'time' | 'stopped';

/** 没有动作多久以后发光、出小手、帮忙转前几步（毫秒） */
export const HINT_MS = [5000, 10000, 20000] as const;
export const SOLO_GOAL = 3;
class Stopped extends Error {}

/** 一节课的流程：看一遍、跟着做、连起来、自己来 */
export class Runner {
  phase: Phase = 'look';
  state: State;
  private round: Round | null = null;
  private busy = false;
  private accept = false;
  private guided = false;
  private idle = 0;
  private level: HintLevel = 0;
  private helped = false;
  private finish: (() => void) | null = null;
  private fail: ((e: Error) => void) | null = null;
  private stopped = false;
  private line: Line | null = null;

  constructor(readonly lesson: Lesson, private host: Host, private rng: Rng = Math.random, readonly wins = SOLO_GOAL) {
    this.state = lesson.puzzle.start;
  }

  async run(from: Phase = 'look'): Promise<Result> {
    try {
      const words = LINES[this.lesson.id];
      let phase = PHASES.indexOf(from);
      if (phase <= 0) { await this.look(); if (this.host.timeUp()) return 'time'; }
      if (phase <= 1) { await this.guidedRounds('follow', words.follow); if (this.host.timeUp()) return 'time'; }
      if (phase <= 2) { await this.guidedRounds('link', words.link); if (this.host.timeUp()) return 'time'; }
      let won = 0, stuck = 0, index = 0;
      while (won < this.wins) {
        this.host.progress('solo', won, this.wins);
        const clean = await this.play('solo', this.lesson.round('solo', index, this.rng), words.solo);
        if (clean) { won++; index++; stuck = 0; } else stuck++;
        this.host.progress('solo', won, this.wins);
        await this.host.cheer(won === this.wins);
        if (won === this.wins) return 'passed';
        if (this.host.timeUp()) return 'time';
        // 连着两次都要帮忙，就回到“跟着做”再练一次
        if (stuck === 2) { stuck = 0; await this.guidedRounds('follow', words.follow, 1); }
      }
      return 'passed';
    } catch (e) {
      if (e instanceof Stopped) return 'stopped';
      throw e;
    }
  }

  stop() { this.stopped = true; this.accept = false; this.fail?.(new Stopped()); }
  private check() { if (this.stopped) throw new Stopped(); }

  private async look() {
    this.phase = 'look';
    const words = LINES[this.lesson.id];
    this.host.progress('look', 0, 1);
    const round = this.lesson.round('look', 0, this.rng);
    this.begin(round);
    this.line = words.look;
    await this.host.say(words.look); this.check();
    for (const m of this.answer()) {
      this.host.hint(2, m);
      await this.host.wait(900); this.check();
      this.host.hint(0, null);
      await this.host.turn(m, true); this.check();
      this.state = apply(this.state, m);
    }
    await this.neat();
    await this.host.cheer(false); this.check();
    this.host.progress('look', 1, 1);
  }

  private async guidedRounds(phase: 'follow' | 'link', line: Line, total = 2) {
    for (let i = 0; i < total; i++) {
      this.host.progress(phase, i, total);
      await this.play(phase, this.lesson.round(phase, i, this.rng), line);
      this.host.progress(phase, i + 1, total);
      await this.host.cheer(false); this.check();
    }
  }

  private begin(round: Round) {
    this.round = round;
    this.state = round.state;
    this.host.show(round.state);
    this.host.target(round);
  }

  /** 玩一题。返回 true 表示没有靠小手或帮忙。 */
  private async play(phase: Phase, round: Round, line: Line): Promise<boolean> {
    this.phase = phase;
    this.guided = phase === 'follow';
    this.line = line;
    this.helped = false;
    this.begin(round);
    this.check();
    const done = new Promise<void>((ok, no) => { this.finish = ok; this.fail = no; });
    done.catch(() => {});
    // 一边说话一边就能动手，不用等说完
    void this.host.say(line);
    this.resume(this.guided ? 1 : 0);
    await done;
    this.fail = this.finish = null;
    return !this.helped;
  }

  private answer(): Move[] {
    return this.path(this.state, this.lesson.hintMoves);
  }
  private path(from: State, ids: readonly string[] = Object.keys(this.lesson.puzzle.moves)): Move[] {
    const { puzzle } = this.lesson;
    return solve(from, ids.map(id => puzzle.moves[id]), this.round!.goal, puzzle.key) ?? [];
  }
  /** 这一步是不是离目标更近 */
  private closer(move: Move) {
    const after = apply(this.state, move), hints = this.lesson.hintMoves;
    return this.path(after).length < this.path(this.state).length || this.path(after, hints).length < this.path(this.state, hints).length;
  }
  private resume(level: HintLevel) {
    this.idle = 0; this.level = level; this.busy = false; this.accept = true;
    this.host.hint(level, level ? this.answer()[0] ?? null : null);
  }
  private async neat() {
    const m = this.lesson.tidy?.(this.state);
    if (m) { await this.host.turn(m, false); this.state = apply(this.state, m); }
  }

  get canAct() { return this.accept && !this.busy; }

  /** 孩子转了一下 */
  async act(id: string | null): Promise<void> {
    if (!this.canAct) return;
    const move = id ? this.lesson.puzzle.moves[id] : null;
    if (!move) { this.host.nope(); return; }
    if (this.guided) {
      // 跟着做的时候，只接受离目标更近的一步
      if (!this.closer(move)) { this.host.nope(); return; }
    }
    this.busy = true;
    this.host.hint(0, null);
    await this.host.turn(move, false);
    if (this.stopped) return;
    this.state = apply(this.state, move);
    if (this.round!.goal(this.state)) {
      this.accept = false;
      await this.neat();
      this.finish?.();
    } else this.resume(this.guided ? 1 : 0);
  }

  /** 时间往前走，决定要不要提示 */
  async tick(ms: number): Promise<void> {
    if (!this.canAct) return;
    this.idle += ms;
    if (this.idle >= HINT_MS[2]) {
      const path = this.answer();
      this.helped = true;
      this.busy = true;
      this.host.hint(0, null);
      if (this.line) void this.host.say(this.line);
      for (const m of path.slice(0, -1)) {
        await this.host.turn(m, true);
        if (this.stopped) return;
        this.state = apply(this.state, m);
      }
      // 最后一步留给孩子
      this.resume(2);
      this.idle = HINT_MS[1];
    } else if (this.idle >= HINT_MS[1] && this.level < 2) {
      this.level = 2; this.helped = true;
      this.host.hint(2, this.answer()[0]);
    } else if (this.idle >= HINT_MS[0] && this.level < 1) {
      this.level = 1;
      this.host.hint(1, this.answer()[0]);
    }
  }

  repeat() { if (this.line) void this.host.say(this.line); }
}
