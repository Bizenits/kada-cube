import { Vector2, Vector3 } from 'three';
import { base, cross, dot, norm, type Poly, type State, type Turn, type V3 } from '../poly/engine.ts';
import type { Arc } from '../poly/arc.ts';
import { ease, type Stage } from './stage.ts';
import { PolyScene, type MakeCanvas } from './polyscene.ts';

/** 同一层的各种转法：转几格对应哪一个 */
interface Family { base: string; axis: V3; unit: number; ids: Map<number, string>; turn: Turn; size: number }
interface Hit { cell: number; point: V3; normal: V3 }
const deg = 180 / Math.PI;

/** 手指在魔方上怎么拖，哪一层就怎么跟着转。所有形状都用同一套算法 */
export class PolyAct {
  readonly scene: PolyScene;
  poly: Poly | null = null;
  /** 小一点的孩子：点一下也能转 */
  taps = false;
  /** look 只能换个角度看，pick 点一块，turn 可以转 */
  mode: 'look' | 'pick' | 'turn' = 'look';
  onCell: (cell: number) => void = () => {};
  onTurn: (id: string | null) => void = () => {};
  /** 现在轮到孩子动手吗 */
  open: () => boolean = () => true;
  /** 现在提示要转的那一下 */
  private hinted: Turn | null = null;
  private strong = false;
  /** 小小孩：只要方向对，从屏幕哪里滑都算 */
  easy = false;
  private families: Family[] = [];
  private carry: { fam: Family; steps: number } | null = null;
  private spun = 0;
  private drawn = '';
  private path: Arc | null = null;

  constructor(private stage: Stage, make: MakeCanvas) { this.scene = new PolyScene(make); }

  load(p: Poly, view: { yaw: number; pitch: number }, marks: boolean, taps: boolean) {
    this.stage.still();
    this.poly = p; this.taps = taps; this.hinted = null; this.carry = null; this.scene.hop = 0;
    this.scene.setPuzzle(p, view, marks);
    const groups = new Map<string, Turn[]>();
    for (const t of p.turns.values()) { if (/^cube/.test(p.id) && /^[udfbrl]/.test(t.id)) continue; const k = `${t.whole ? '整' : ''}${base(t.id)}`; groups.set(k, [...(groups.get(k) ?? []), t]); }
    this.families = [...groups.values()].map(ts => {
      const turn = ts.reduce((a, b) => (Math.abs(b.angle) < Math.abs(a.angle) ? b : a)), unit = Math.abs(turn.angle), ids = new Map(ts.map(t => [Math.round(t.angle / unit), t.id]));
      return { base: base(turn.id), axis: norm(turn.axis), unit, ids, turn, size: p.cells.reduce((n, _, i) => n + turn.member[i * p.n], 0) };
    });
  }
  show(s: State) { this.carry = null; this.scene.setState(s); }
  hint(level: 0 | 1 | 2, id: string | null) { this.hinted = id && level ? this.poly!.turn(id) : null; this.strong = level === 2; this.drawn = ''; if (!this.hinted) this.scene.glow(null, 0); this.scene.aim(null); }

  async turn(id: string, slow: boolean) {
    const p = this.poly!, t = p.turn(id), c = this.carry, same = c && c.fam.base === base(id) && !!c.fam.turn.whole === !!t.whole;
    const from = same ? c.steps * c.fam.unit / t.angle : 0; this.carry = null;
    if (same && t.whole) this.scene.peek.yaw = 0;
    const goal = Math.abs(t.angle) > 179.9 && from < 0 ? -1 : 1, far = Math.max(0.15, Math.abs(goal - from)), size = Math.sqrt(Math.abs(t.angle) / 90), ms = (slow ? 900 : this.taps ? 420 : 300) * far * size;
    this.scene.aim(null); this.drawn = '';
    // 接着手指转的，一松手就顺着滑到位，不再重新起步
    await this.stage.animate(ms, k => { this.scene.pose(t, from + (goal - from) * (same ? 1 - (1 - k) ** 3 : ease(k))); });
    this.scene.setState(p.apply(this.scene.stateNow(), id));
  }

  frame(clock: number, space: { top: number; bottom: number; left: number; right: number }) {
    const calm = this.stage.calm, s = this.scene;
    s.frame(this.stage.w, this.stage.h, space);
    if (this.hinted && !this.stage.moving && !this.carry) { s.glow(this.hinted, calm ? 0.5 : 0.5 + 0.4 * Math.sin(clock / 220)); 
      // 箭头只在要转的一下、样子或屏幕变了以后重画
      const key = `${this.strong ? this.hinted.id : ''}|${this.stage.w}|${this.stage.h}|${Math.round(space.top + space.bottom)}|${s.stateNow().join()}`;
      if (key !== this.drawn) { this.drawn = key; s.aim(this.strong ? this.hinted : null); this.path = this.strong ? s.arc(this.hinted) : null; }
    } else if (this.drawn) { this.drawn = ''; s.aim(null); }
    this.spun = calm ? 0.6 : (clock % 1700) / 1700;
  }
  /** 小手现在该在哪里：沿着箭头滑过去 */
  hand(): { x: number; y: number; show: number } | null {
    if (!this.path || !this.drawn || !this.strong) return null;
    const k = Math.min(1, Math.max(0, (this.spun - 0.15) / 0.55)), q = this.stage.screen(this.scene.world(this.path.at(0.08 + 0.8 * ease(k))));
    return { ...q, show: this.spun > 0.9 ? 0 : 1 };
  }

  private local(v: Vector3): V3 { const q = this.scene.spin.worldToLocal(v.clone()); return [q.x, q.y, q.z]; }
  private hit(x: number, y: number): Hit | null {
    const { ray, w, h } = this.stage, meshes = this.scene.pics.map(q => q.group.children[0]);
    const at = (px: number, py: number) => { ray.setFromCamera(new Vector2(px / w * 2 - 1, 1 - py / h * 2), this.scene.camera); return ray.intersectObjects(meshes, false)[0]; };
    let r = at(x, y);
    for (let i = 0; !r && i < 8; i++) r = at(x + Math.cos(i * Math.PI / 4) * 18, y + Math.sin(i * Math.PI / 4) * 18);
    if (!r?.face) return null;
    const o = this.local(new Vector3()), n = this.local(r.face.normal.clone().transformDirection(r.object.matrixWorld));
    return { cell: meshes.indexOf(r.object), point: this.local(r.point), normal: norm([n[0] - o[0], n[1] - o[1], n[2] - o[2]]) };
  }
  private has(f: Family, cell: number) { return f.turn.member[cell * this.poly!.n + this.scene.stateNow()[cell]] === 1; }
  /** 这一层转一点点，手指下的点在屏幕上往哪里走（每弧度多少像素） */
  private slide(f: Family, at: V3): [number, number] {
    const v = cross(f.axis, at), e = 0.02, a = this.stage.screen(this.scene.world(at)), b = this.stage.screen(this.scene.world([at[0] + v[0] * e, at[1] + v[1] * e, at[2] + v[2] * e]));
    return [(b.x - a.x) / e, (b.y - a.y) / e];
  }
  /** 往这个方向拖，最像在转哪一层 */
  pick(h: Hit, dx: number, dy: number): { fam: Family; v: [number, number] } | null {
    const l = Math.hypot(dx, dy); let best: { fam: Family; v: [number, number] } | null = null, top = 0.45;
    const scalePx = this.stage.h / 5;
    for (const fam of this.families) {
      if (this.poly!.id === 'fast3' && fam.base.endsWith('w') && (!this.hinted || base(this.hinted.id) !== fam.base)) continue;
      if (fam.turn.whole || !this.has(fam, h.cell) || Math.abs(dot(fam.axis, h.normal)) > 0.98) continue;
      const v = this.slide(fam, h.point), m = Math.hypot(...v), fit = Math.abs(v[0] * dx + v[1] * dy) / (l * m || 1) * Math.min(1, 0.55 + m / scalePx) - fam.size * 0.002 + (this.hinted && base(this.hinted.id) === fam.base ? 0.08 : 0);
      if (fit > top) { top = fit; best = { fam, v }; }
    }
    return best;
  }
  private get near() { return Math.max(60, Math.min(this.stage.w, this.stage.h) * 0.12); }
  /** 离画出来的箭头最近的一点 */
  private nearest(x: number, y: number) {
    let d = Infinity, k = 0; for (let i = 0; i <= 20; i++) { const q = this.stage.screen(this.scene.world(this.path!.at(i / 20))), l = Math.hypot(q.x - x, q.y - y); if (l < d) { d = l; k = i / 20; } }
    return { d, k };
  }
  /** 手指顺着画出来的箭头滑，哪怕滑在魔方外面，也算转那一层 */
  private follow(x: number, y: number, dx: number, dy: number, hit: Hit | null): { fam: Family; v: [number, number] } | 'whole' | null {
    const h = this.hinted, a = this.path; if (!h || !a || !this.strong) return null;
    const { d, k: k0 } = this.nearest(x, y);
    // 从箭头旁边、从魔方外面、从要转的那一层滑，都行。滑在别的层上，才算想转别的层
    const mine = !hit || h.whole || h.member[hit.cell * this.poly!.n + this.scene.stateNow()[hit.cell]] === 1;
    if (!this.easy && !mine && d > this.near) return null;
    const p = a.at(Math.min(0.9, k0)), s = this.stage.screen(this.scene.world(p)), e = this.stage.screen(this.scene.world(a.at(Math.min(0.9, k0) + 0.1))), mx = e.x - s.x, my = e.y - s.y;
    if ((mx * dx + my * dy) / (Math.hypot(mx, my) * Math.hypot(dx, dy) || 1) < (d > this.near ? 0.6 : 0.45)) return null;
    if (h.whole) return 'whole';
    const fam = this.families.find(f => f.base === base(h.id) && !f.turn.whole);
    return fam ? { fam, v: this.slide(fam, p) } : null;
  }
  private limit(f: Family, steps: number) { const most = Math.max(...[...f.ids.keys()].map(Math.abs)); return Math.max(-most, Math.min(most, steps)); }

  listen(c: HTMLCanvasElement) {
    let from: { id: number; x: number; y: number; hit?: Hit | null; kind: '' | 'layer' | 'whole' | 'dead'; fam?: Family; v?: [number, number]; dx: number; dy: number } | null = null;
    const at = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    c.addEventListener('pointerdown', e => {
      if (from || !this.poly) return;
      // 手快的孩子不用等上一下转完
      if (this.stage.moving && this.mode === 'turn') this.stage.flush();
      from = { id: e.pointerId, ...at(e), kind: '', dx: 0, dy: 0 };
      try { c.setPointerCapture(e.pointerId); } catch { /* 有的设备不支持，不影响 */ }
    });
    c.addEventListener('pointermove', e => {
      if (!from || e.pointerId !== from.id) return;
      const p = at(e); from.dx = p.x - from.x; from.dy = p.y - from.y;
      const l = Math.hypot(from.dx, from.dy);
      if (!from.kind) {
        if (l < 8) return;
        if (this.mode !== 'turn') { from.kind = 'whole'; return; }
        if (this.stage.moving || !this.open()) return;
        from.hit ??= this.hit(from.x, from.y);
        const along = this.follow(from.x, from.y, from.dx, from.dy, from.hit), got = along === 'whole' ? null : along ?? (from.hit && this.pick(from.hit, from.dx, from.dy));
        if (got) {
          from.fam = got.fam; from.v = got.v;
          from.kind = [...got.fam.ids.values()].some(id => this.poly!.canTurn(this.scene.stateNow(), id)) ? 'layer' : 'dead';
          if (from.kind === 'dead') this.onTurn(got.fam.turn.id);
        } else from.kind = 'whole';
        this.scene.aim(null);
      }
      if (from.kind === 'layer') {
        const f = from.fam!, [vx, vy] = from.v!, m = vx * vx + vy * vy, quick = f.unit > 100 ? 1.5 : 1.15;
        const steps = this.limit(f, (from.dx * vx + from.dy * vy) / m * deg / f.unit * quick);
        this.carry = { fam: f, steps }; this.scene.pose(f.turn, steps * f.unit / f.turn.angle);
      } else if (from.kind === 'whole') this.scene.peek = { yaw: from.dx * 0.42, pitch: Math.max(-42, Math.min(46, from.dy * 0.3)) };
    });
    const up = (e: PointerEvent, cancelled: boolean) => {
      if (!from || e.pointerId !== from.id) return;
      const f = from; from = null;
      if (f.kind === 'dead') return;
      if (f.kind === 'layer') { this.drop(cancelled, Math.hypot(f.dx, f.dy)); return; }
      if (f.kind === 'whole') { this.spin(cancelled, f.dx, f.dy); return; }
      if (!cancelled && !this.stage.moving) this.tap(f.hit ?? this.hit(f.x, f.y), f.x, f.y);
    };
    c.addEventListener('pointerup', e => up(e, false));
    c.addEventListener('pointercancel', e => up(e, true));
  }
  /** 松手：转够一点就转到底，不够就弹回去 */
  private drop(cancelled: boolean, far: number) {
    const c = this.carry; if (!c) return;
    const sign = Math.sign(c.steps), h = this.hinted, aimed = !!h && !h.whole && base(h.id) === c.fam.base && (Math.sign(h.angle) === sign || Math.abs(h.angle) > 179);
    // 方向对了，轻轻一滑就够
    const n = aimed ? (Math.abs(c.steps) < 0.08 && far < 24 ? 0 : Math.max(1, Math.round(Math.abs(c.steps))) * sign) : Math.abs(c.steps) < 0.22 && far < 40 ? 0 : Math.max(1, Math.round(Math.abs(c.steps))) * sign;
    let id = cancelled || !n ? null : c.fam.ids.get(n) ?? c.fam.ids.get(-n) ?? null;
    // 提示的是同一层、同一个方向，就按提示转到底
    if (id && aimed) id = h.id;
    if (id) this.onTurn(id);
    this.settle();
  }
  /** 课堂没有接受这一下，就转回去 */
  private settle() {
    const c = this.carry; if (!c) return; this.carry = null;
    void this.stage.animate(220, t => this.scene.pose(c.fam.turn, c.steps * c.fam.unit / c.fam.turn.angle * (1 - ease(t))));
  }
  /** 拖空白的地方：换个方向看。拖得够远，整个魔方就转过去 */
  private spin(cancelled: boolean, dx: number, dy: number) {
    const peek = this.scene.peek, h = this.hinted, go = (id: string, steps?: { fam: Family; steps: number }) => { this.carry = steps ?? null; const before = this.scene.peek; this.scene.peek = steps ? { yaw: 0, pitch: before.pitch } : { yaw: 0, pitch: 0 }; if (steps) this.scene.pose(steps.fam.turn, steps.steps * steps.fam.unit / steps.fam.turn.angle); this.onTurn(id); if (this.carry) this.settle(); };
    // 正指着某一层让孩子转时，拖空白只是看看，不算转错
    if (!cancelled && !this.stage.moving && this.mode === 'turn' && this.open() && !(this.strong && h && !h.whole)) {
      const fams = this.families.filter(f => f.turn.whole), y = fams.find(f => f.base === 'y'), x = fams.find(f => f.base === 'x');
      if (h?.whole && Math.hypot(dx, dy) > 28) {
        const a = this.scene.arc(h), p = this.stage.screen(this.scene.world(a.at(0.2))), q = this.stage.screen(this.scene.world(a.at(0.8)));
        if ((q.x - p.x) * dx + (q.y - p.y) * dy > 0) { go(h.id); this.ease(); return; }
      }
      if (y && Math.abs(dx) > Math.abs(dy)) { const steps = peek.yaw / y.unit, n = Math.round(steps); if (Math.abs(steps) > 0.42) { const id = y.ids.get(this.limit(y, n || Math.sign(steps))) ?? y.ids.get(-n); if (id) { go(id, { fam: y, steps }); this.ease(); return; } } }
      if (x && !this.taps && Math.abs(dy) > Math.max(110, Math.abs(dx) * 1.4)) { const id = x.ids.get(dy > 0 ? 1 : -1); if (id) { go(id); this.ease(); return; } }
    }
    this.ease();
  }
  private ease() { const { yaw, pitch } = this.scene.peek; if (!yaw && !pitch) return; void this.stage.animate(360, t => { const k = 1 - ease(t); this.scene.peek = { yaw: yaw * k, pitch: pitch * k }; }); }

  private tap(h: Hit | null, x: number, y: number) {
    if (this.mode === 'look') return;
    // 点箭头，也算照着箭头转
    if (this.mode === 'turn' && this.open() && this.hinted && this.strong && this.path && this.drawn && this.nearest(x, y).d < 44) { this.onTurn(this.hinted.id); return; }
    if (!h) return;
    if (this.mode === 'pick') { this.onCell(h.cell); return; }
    if (!this.open()) return;
    const t = this.hinted;
    if (t && (t.whole || t.member[h.cell * this.poly!.n + this.scene.stateNow()[h.cell]])) { this.onTurn(t.id); return; }
    if (!this.taps) return;
    // 小朋友点一下：点到哪一层，哪一层就转；一整块就转过来
    if (this.poly!.spec.tap) {
      const at = h.point, near = this.families.filter(f => !f.turn.whole && this.has(f, h.cell)).sort((a, b) => dot(norm(at), b.axis) - dot(norm(at), a.axis))[0] ?? (this.poly!.id === 'block' ? this.families.find(f => f.base === 'y') : undefined);
      this.onTurn(near ? near.turn.id : null); return;
    }
    // 会转身的角就转一格；一排一排的就翻过去
    const mine = this.families.filter(f => !f.turn.whole && this.has(f, h.cell)), flips = mine.filter(f => f.unit > 170);
    if (flips.length) { this.onTurn((flips.find(f => Math.abs(f.axis[1]) > 0.5) ?? flips[0]).turn.id); return; }
    const c = this.scene.stateNow()[h.cell], at = this.poly!.cells[h.cell].c, g = this.poly!.group[c], now: V3 = [dot(g[0], at), dot(g[1], at), dot(g[2], at)];
    const corner = this.poly!.cells[h.cell].kind === 'corner' ? mine.find(f => f.unit > 100 && dot(f.axis, norm(now)) > 0.9) : undefined;
    this.onTurn(corner ? corner.ids.get(-1) ?? null : null);
  }
}
