import { Raycaster, Vector2, Vector3, WebGLRenderer, type Mesh } from 'three';
import type { Move, State, Vec } from '../puzzles/cuboid.ts';
import { apply, facing } from '../puzzles/cuboid.ts';
import type { Lesson } from '../lessons/lessons.ts';
import { CubeScene } from './scene.ts';
import { PolyAct } from './polyact.ts';

export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export interface Taps { turn(id: string | null): void }
type Swipe = 'left' | 'right' | 'up' | 'down';
interface Anim { step(ms: number): boolean }

/** 把三维场景接到网页画布上：画出来、动起来、接住孩子的手指 */
export class Stage {
  private readonly paper = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  readonly cube = new CubeScene(this.paper);
  /** 5 岁以上的魔方 */
  readonly poly = new PolyAct(this, this.paper);
  mode: 'kid' | 'poly' = 'kid';
  /** 上下被按钮占掉的高度 */
  space = { top: 0, bottom: 0, left: 0, right: 0 };
  private eased = { top: 0, bottom: 0, left: 0, right: 0 };
  private gl: WebGLRenderer;
  readonly ray = new Raycaster();
  private anims = new Set<Anim>();
  private lesson: Lesson | null = null;
  private glowing: Move | null = null;
  private clock = 0;
  private carry: { move: Move; t: number } | null = null;
  w = 1; h = 1;
  calm = false;
  taps: Taps = { turn: () => {} };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.listen();
    this.poly.listen(canvas);
  }

  get moving() { return this.anims.size > 0; }
  load(lesson: Lesson) {
    this.mode = 'kid'; this.lesson = lesson; this.glowing = null; this.carry = null; this.anims.clear(); this.cube.hop = 0;
    this.cube.setPuzzle(lesson.puzzle, lesson.view);
  }
  show(state: State) { this.carry = null; this.cube.setState(state); }

  still() { this.anims.clear(); }
  /** 马上转完正在转的 */
  flush() { for (const a of [...this.anims]) { this.anims.delete(a); a.step(1e6); } }
  animate(ms: number, draw: (t: number) => void): Promise<void> {
    return new Promise(done => {
      let at = 0;
      this.anims.add({ step: dt => { at += dt; const t = Math.min(1, at / ms); draw(t); if (t === 1) done(); return t === 1; } });
    });
  }
  async turn(move: Move, slow: boolean) {
    const from = this.carry?.move.id === move.id ? this.carry.t : 0;
    this.carry = null;
    const ms = (slow ? 1100 : 480) * (move.turns === 2 ? 1.25 : 1) * (1 - from * 0.6);
    await this.animate(ms, t => this.cube.pose(move, from + (1 - from) * ease(t)));
    // 转完就记住新的样子：下一次转、下一次点，都从这里开始
    this.cube.setState(apply(this.cube.current, move));
  }
  /** 轻轻晃一下：这里现在不转 */
  nope() { const peek = this.mode === 'poly' ? this.poly.scene.peek : this.cube.peek; void this.animate(320, t => { peek.yaw = this.calm ? 0 : Math.sin(t * Math.PI * 4) * 4 * (1 - t); }); }
  cheer() { const c = this.mode === 'poly' ? this.poly.scene : this.cube; return this.animate(this.calm ? 300 : 700, t => { if (!this.calm) c.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 0.22 * (1 - t * 0.5); if (t === 1) c.hop = 0; }); }
  glow(move: Move | null) { this.glowing = move; if (!move) this.cube.glow(null, 0); }

  screen(p: Vector3) {
    const c = p.clone().project(this.mode === 'poly' ? this.poly.scene.camera : this.cube.camera);
    return { x: (c.x + 1) / 2 * this.w, y: (1 - c.y) / 2 * this.h };
  }

  /** 每一帧 */
  frame(ms: number) {
    this.clock += ms;
    const box = this.canvas.getBoundingClientRect();
    if (box.width && (box.width !== this.w || box.height !== this.h)) {
      this.w = box.width; this.h = box.height;
      this.gl.setSize(this.w, this.h, false);
    }
    for (const a of [...this.anims]) if (a.step(ms)) this.anims.delete(a);
    if (this.mode === 'poly') {
      const k = this.calm ? 1 : Math.min(1, ms / 160);
      for (const e of ['top', 'bottom', 'left', 'right'] as const) this.eased[e] += (this.space[e] - this.eased[e]) * k;
      this.poly.frame(this.clock, this.eased);
      this.gl.render(this.poly.scene.scene, this.poly.scene.camera);
      return;
    }
    if (this.glowing) this.cube.glow(this.glowing, this.calm ? 0.3 : 0.24 + 0.16 * Math.sin(this.clock / 220));
    this.cube.frame(this.w, this.h);
    this.gl.render(this.cube.scene, this.cube.camera);
  }

  private hit(x: number, y: number): { pos: Vec; normal: Vec } | null {
    const at = (px: number, py: number) => {
      this.ray.setFromCamera(new Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cube.camera);
      return this.ray.intersectObjects(this.cube.pieces, true)[0];
    };
    // 小手指点偏一点也算：在周围再找一圈
    let h = at(x, y);
    for (let i = 0; !h && i < 8; i++) h = at(x + Math.cos(i * Math.PI / 4) * 26, y + Math.sin(i * Math.PI / 4) * 26);
    if (!h?.face) return null;
    const index = this.cube.pieces.findIndex(g => g === h.object.parent);
    const p = this.cube.pieceState(index);
    const n = (h.object as Mesh).userData.normal as Vec | undefined;
    if (n) return { pos: p.pos, normal: facing(p, n) };
    // 点在圆角上：取最接近的一面
    const local = h.face.normal, a = [local.x, local.y, local.z], k = a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs)));
    return { pos: p.pos, normal: facing(p, [0, 1, 2].map(i => (i === k ? Math.sign(a[k]) : 0)) as unknown as Vec) };
  }

  private listen() {
    const c = this.canvas;
    let from: { id: number; x: number; y: number; hit: ReturnType<Stage['hit']>; moved: boolean; peek: boolean } | null = null;
    const local = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    c.addEventListener('pointerdown', e => {
      if (from || !this.lesson || this.mode !== 'kid') return;
      const p = local(e);
      from = { id: e.pointerId, ...p, hit: this.hit(p.x, p.y), moved: false, peek: false };
      try { c.setPointerCapture(e.pointerId); } catch { /* 有的设备不支持，不影响 */ }
    });
    c.addEventListener('pointermove', e => {
      if (!from || e.pointerId !== from.id || !this.lesson) return;
      const p = local(e), dx = p.x - from.x, dy = p.y - from.y;
      if (Math.hypot(dx, dy) > 14) from.moved = true;
      if (!from.moved || this.anims.size) return;
      const whole = this.lesson.id === 'block';
      if (!from.hit && !whole) {
        // 在空白处拖：换个方向看看，松手自动回正
        from.peek = true;
        this.cube.peek = { yaw: dx * 0.5, pitch: Math.max(-30, Math.min(40, dy * 0.3)) };
        return;
      }
      const id = this.lesson.onSwipe(swipe(dx, dy), from.hit?.pos ?? null);
      const move = id ? this.lesson.puzzle.moves[id] : null;
      if (!move) { this.cube.pose(null, 0); this.carry = null; return; }
      this.carry = { move, t: Math.min(0.9, Math.max(Math.abs(dx), Math.abs(dy)) / 220) };
      this.cube.pose(move, this.carry.t);
    });
    const up = (e: PointerEvent, cancelled: boolean) => {
      if (!from || e.pointerId !== from.id || !this.lesson) return;
      const f = from, lesson = this.lesson; from = null;
      if (f.peek) { const { yaw, pitch } = this.cube.peek; void this.animate(420, t => { const k = 1 - ease(t); this.cube.peek = { yaw: yaw * k, pitch: pitch * k }; }); return; }
      if (this.anims.size) return;
      if (cancelled) { this.settle(); return; }
      if (!f.moved) { if (f.hit) this.taps.turn(this.preferGlow(f.hit.pos) ?? lesson.onTap(f.hit.pos, f.hit.normal)); return; }
      const c2 = this.carry;
      if (c2 && c2.t > 0.12) { this.taps.turn(c2.move.id); }
      else if (!c2 && f.hit) this.taps.turn(null);
      // 如果课堂没有接受这一步，就转回去
      this.settle();
    };
    c.addEventListener('pointerup', e => up(e, false));
    c.addEventListener('pointercancel', e => up(e, true));
  }
  /** 有一层在发光时，点它的任何一块都算点那一层 */
  private preferGlow(pos: Vec): string | null {
    const m = this.glowing;
    return m && m.layer !== 'all' && pos[m.axis] === m.layer ? m.id : null;
  }
  private settle() {
    const c = this.carry;
    if (!c) return;
    this.carry = null;
    void this.animate(260, t => this.cube.pose(c.move, c.t * (1 - ease(t))));
  }
}
export function swipe(dx: number, dy: number): Swipe {
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}
