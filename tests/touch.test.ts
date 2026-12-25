// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Raycaster, Vector3 } from 'three';
import { base, mean, mulV, type V3 } from '../src/poly/engine.ts';
import { poly, POLY_IDS } from '../src/poly/puzzles.ts';
import { VIEWS } from '../src/tutorial/views.ts';
import { paper } from './desk.ts';
import { PolyAct } from '../src/stage/polyact.ts';
import { dice as seeded } from './dice.ts';

function setup(id: string, w = 800, h = 600) {
  const el = document.createElement('div'); el.setPointerCapture = () => {};
  const stage: any = { w, h, calm: true, mode: 'poly', moving: false, ray: new Raycaster(), still() {}, flush() {}, animate: async (_ms: number, draw: (t: number) => void) => { draw(1); }, screen(p: Vector3) { const c = p.clone().project(act.scene.camera); return { x: (c.x + 1) / 2 * w, y: (1 - c.y) / 2 * h }; } };
  const act: PolyAct = new PolyAct(stage, paper), got: (string | null)[] = [];
  act.onTurn = t => { got.push(t); }; act.load(poly(id), VIEWS[id], false, ['brick', 'bead', 'ivy'].includes(id)); act.listen(el as never); act.mode = 'turn';
  act.frame(0, { top: 0, bottom: 0, left: 0, right: 0 });
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: w, height: h } as DOMRect);
  const fire = (type: string, x: number, y: number) => { const e: any = new Event(type); Object.assign(e, { pointerId: 1, clientX: x, clientY: y }); el.dispatchEvent(e); };
  const drag = (x: number, y: number, dx: number, dy: number) => { got.length = 0; fire('pointerdown', x, y); for (let i = 1; i <= 6; i++) fire('pointermove', x + dx * i / 6, y + dy * i / 6); fire('pointerup', x + dx, y + dy); return got.slice(); };
  return { act, got, drag, stage };
}

describe('手指拖动', () => {
  it('三阶：在正面往左拖上面一排是 U，往右是 U′，右边一列往上是 R', () => {
    const { act, drag, stage } = setup('cube3'), at = (p: V3) => stage.screen(act.scene.world(p));
    const top = at([0, 1, 1.5]), side = at([1, 0, 1.5]), up = at([1, 1, 1.5]);
    expect(drag(top.x, top.y, -90, 10)).toEqual(['U']); expect(drag(top.x, top.y, 90, 25)).toEqual(["U'"]);
    expect(drag(side.x, side.y, 0, -90)).toEqual(['R']); expect(drag(side.x, side.y, 3, 90)).toEqual(["R'"]);
    expect(drag(up.x, up.y, 0, -90)).toEqual(['R']);
    const roof = at([1, 1.5, 1]), mid = at([0, 1.5, 0]); expect(drag(roof.x, roof.y, mid.x - roof.x, mid.y - roof.y)[0]).toBeTruthy();
  });
  it('拖中心块或空白处，是整个转过来；拖一点点就弹回去', () => {
    const { drag, stage, act } = setup('cube3'), c = stage.screen(act.scene.world([0, 0, 1.5]));
    expect(drag(c.x, c.y, -160, 0)).toEqual(['y']); expect(drag(30, 300, 170, 0)).toEqual(["y'"]); expect(drag(30, 300, 40, 0)).toEqual([]);
    const t = stage.screen(act.scene.world([0, 1, 1.5])); expect(drag(t.x, t.y, 13, 0)).toEqual([]);
  });
  it('每一种魔方：手指往哪边拖，手指下的那一块就往哪边走', () => {
    const rng = seeded(5); let tried = 0;
    for (const id of POLY_IDS) {
      const { act, drag, stage } = setup(id), p = poly(id), eye = act.scene.camera.position;
      for (let i = 0; i < 40; i++) {
        const c = Math.floor(rng() * p.P), f = p.cells[c].faces.filter(q => q.color !== null)[0], m = mean(f.pts), w = act.scene.world(m), n = act.scene.world([m[0] + f.n[0], m[1] + f.n[1], m[2] + f.n[2]]).sub(w);
        if (n.dot(eye.clone().sub(w)) < 0.25 * eye.length()) continue;
        const a = rng() * 6.283, dx = Math.cos(a) * 80, dy = Math.sin(a) * 80, s = stage.screen(w), [id1] = drag(s.x, s.y, dx, dy);
        if (!id1) continue;
        const t = p.turn(id1); if (t.whole) continue;
        tried++;
        // 转 1/10，看这一点在屏幕上往哪里走
        const g = Math.sign(t.angle) * 0.12, ax = t.axis, k = Math.hypot(...ax), u = ax.map(v => v / k) as V3, q = new Vector3(...m).applyAxisAngle(new Vector3(...u), g), e = stage.screen(act.scene.world([q.x, q.y, q.z]));
        expect(Math.abs(t.angle) > 179 || (e.x - s.x) * dx + (e.y - s.y) * dy > 0, `${id} ${id1}`).toBe(true);
      }
    }
    expect(tried).toBeGreaterThan(150);
  });
  it('小朋友点一点：圆珠魔塔的尖角转一格，1×2×3 的楼上翻过去', () => {
    const b = setup('bead'), p = poly('bead'), c = p.cells.findIndex(q => q.kind === 'corner' && q.c[1] > 1), s = b.stage.screen(b.act.scene.world(mean(p.cells[c].faces[0].pts)));
    void mulV; expect(b.drag(s.x, s.y, 0, 0)).toEqual(['U']);
    const k = setup('brick'), r = k.stage.screen(k.act.scene.world([-0.5, 1, 0.5])); expect(k.drag(r.x, r.y, 0, 0)).toEqual(['U']);
  });
  it('提示哪一层，点那一层的任何一块都算', () => {
    const { act, drag, stage } = setup('cube3'); act.hint(2, 'U2'); const s = stage.screen(act.scene.world([-1, 1, 1.5]));
    expect(drag(s.x, s.y, 0, 0)).toEqual(['U2']); expect(drag(s.x, s.y, -80, 0)).toEqual(['U2']); expect(base('U2')).toBe('U');
    act.hint(2, 'U2'); act.frame(700, { top: 0, bottom: 0, left: 0, right: 0 }); expect(act.hand()).toBeTruthy(); act.hint(0, null); act.frame(700, { top: 0, bottom: 0, left: 0, right: 0 }); expect(act.hand()).toBeNull();
  });
  it('照着箭头的方向滑，从魔方外面开始也算；轻轻一滑就够；点箭头也行', () => {
    const { act, drag, stage } = setup('cube3'), none = { top: 0, bottom: 0, left: 0, right: 0 }, aim = (id: string) => { act.hint(2, id); act.frame(700, none); };
    aim('U'); expect(drag(40, 80, -90, 0)).toEqual(['U']); aim('U'); expect(drag(40, 80, -30, 2)).toEqual(['U']);
    aim("U'"); expect(drag(40, 80, 90, 0)).toEqual(["U'"]); aim('R'); expect(drag(760, 560, 0, -90)).toEqual(['R']);
    aim('F'); const p = stage.screen(act.scene.world((act as any).path.at(0.5))); expect(drag(p.x, p.y, 0, 0)).toEqual(['F']);
  });
  it('指着一层让孩子转时，拖空白只是换个角度看，不会把整个魔方转走', () => {
    const { act, drag } = setup('cube3'); act.hint(2, 'R'); act.frame(700, { top: 0, bottom: 0, left: 0, right: 0 });
    expect(drag(30, 300, 200, 0)).toEqual([]); expect(act.scene.peek).toEqual({ yaw: 0, pitch: 0 });
  });
  it('小小孩：滑在别的层上，只要方向对，也算；大孩子就要滑对地方', () => {
    const { act, drag, stage } = setup('cube3'), none = { top: 0, bottom: 0, left: 0, right: 0 };
    act.hint(2, 'U'); act.frame(700, none); const low = stage.screen(act.scene.world([0, -1, 1.5])); expect(drag(low.x, low.y, -90, 10)[0]).toMatch(/^D/); act.easy = true; act.hint(2, 'U'); act.frame(700, none); expect(drag(low.x, low.y, -90, 10)).toEqual(['U']);
  });
});
