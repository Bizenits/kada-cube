/** 没有显卡也能上课的实验台：魔方的样子、手指打在哪一块，都是真的算；只是不画出来 */
import { vi } from 'vitest';
import { Raycaster, type Vector3 } from 'three';
import { PolyAct } from '../src/stage/polyact.ts';
import type { Stage } from '../src/stage/stage.ts';
import { App } from '../src/ui/app.ts';
import { clipOf } from '../src/ui/clips.ts';

const gradient = { addColorStop() {} };
const pen = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => gradient : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
export const paper = () => ({ getContext: () => pen, width: 256, height: 256 }) as never;

export class Desk {
  readonly canvas = document.createElement('div') as unknown as HTMLCanvasElement;
  readonly ray = new Raycaster();
  readonly poly = new PolyAct(this as unknown as Stage, paper);
  space = { top: 0, bottom: 0, left: 0, right: 0 };
  calm = true; moving = false; shaken = 0; photos: { id: string; state: readonly number[] | null }[] = [];
  private clock = 0;
  constructor(public w: number, public h: number) {
    this.canvas.setPointerCapture = () => {};
    vi.spyOn(this.canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: w, height: h } as DOMRect);
    this.poly.listen(this.canvas);
  }
  still() {} flush() {} nope() { this.shaken++; }
  async animate(_ms: number, draw: (t: number) => void) { draw(1); }
  screen(p: Vector3) { const c = p.clone().project(this.poly.scene.camera); return { x: (c.x + 1) / 2 * this.w, y: (1 - c.y) / 2 * this.h }; }
  frame(ms: number) { this.clock += ms; if (this.poly.poly) this.poly.frame(this.clock, this.space); }
  photo(id: string, state: readonly number[] | null) { this.photos.push({ id, state }); return 'data:image/png;base64,AAAA'; }
  private fire(type: string, x: number, y: number) { this.canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: y })); }
  drag(way: { x: number; y: number }[]) { this.fire('pointerdown', way[0].x, way[0].y); for (const p of way.slice(1)) this.fire('pointermove', p.x, p.y); const e = way.at(-1)!; this.fire('pointerup', e.x, e.y); }
  tap(x: number, y: number) { this.drag([{ x, y }]); }
  /** 顺着画出来的箭头滑一遍 */
  swipe() { const path = (this.poly as unknown as { path: { at(k: number): [number, number, number] } | null }).path; if (!path) throw new Error('没有箭头'); this.drag([0.12, 0.25, 0.4, 0.55, 0.7, 0.85].map(k => this.screen(this.poly.scene.world(path.at(k))))); }
}
export const settle = () => new Promise<void>(r => setImmediate(r));

export function open(w = 720, h = 600) {
  document.body.innerHTML = '<div id="app"></div>'; vi.stubGlobal('requestAnimationFrame', () => 0);
  HTMLCanvasElement.prototype.getContext = (() => pen) as never; Element.prototype.scrollIntoView = () => {};
  const desk = new Desk(w, h), el = document.getElementById('app')!, app = new App(el, () => desk as unknown as Stage); app.start(); app.voice.on = app.sound.on = false;
  // 说出口的每一句，都要有老师的录音
  const mute: string[] = [], say = app.voice.say.bind(app.voice); app.voice.say = (t, q) => { if (!clipOf(t)) mute.push(t); return say(t, q); };
  const look = () => { app.frame(400); app.frame(400); };
  const q = (s: string) => el.querySelector<HTMLElement>(s), click = (s: string) => { const b = q(s); if (!b) throw new Error(`没有 ${s}`); b.click(); };
  return { app, desk, mute, el, q, click, look, text: (s: string) => q(s)?.textContent ?? '', player: () => app.player as any };
}
export type Room = ReturnType<typeof open>;

/** 把眼前这个练习做完：没有箭头就按提示。每转一下都核对画面 */
export async function solve(r: Room): Promise<number> {
  const p = r.player(); let n = 0;
  while (!p.drill.done) {
    const want = p.drill.next as string | null; if (!want) throw new Error('想不出下一步');
    if (!p.drill.strict) { r.click('[data-do=help]'); if (!p.spoiled) r.click('[data-do=help]'); }
    r.look(); const before = p.drill.past.length; r.desk.swipe(); await settle();
    if (p.drill.past.length !== before + 1) throw new Error(`顺着箭头滑，${want} 没有转`);
    if (p.drill.past.at(-1) !== want) throw new Error(`该转 ${want}，转成了 ${p.drill.past.at(-1)}`);
    const seen = r.desk.poly.scene.stateNow() as number[]; if (seen.some((x, i) => x !== p.drill.state[i])) throw new Error('画面和记录不一样');
    if (++n > 400) throw new Error('转了太多下');
  }
  return n;
}
