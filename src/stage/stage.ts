import { Raycaster, Vector3, WebGLRenderer } from 'three';
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { PolyAct } from './polyact.ts';
import { PolyScene, type Focus } from './polyscene.ts';

export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
interface Anim { step(ms: number): boolean }
const PHOTO = 260;

/** 把三维场景接到网页画布上：画出来、动起来、接住孩子的手指，也负责拍“做好的样子” */
export class Stage {
  private readonly paper = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  readonly poly = new PolyAct(this, this.paper);
  /** 四边被按钮占掉的地方 */
  space = { top: 0, bottom: 0, left: 0, right: 0 };
  private gl: WebGLRenderer;
  readonly ray = new Raycaster();
  private anims = new Set<Anim>();
  private clock = 0;
  private drawn = '';
  private quiet = 0;
  w = 1; h = 1;
  calm = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.poly.listen(canvas); canvas.addEventListener('webglcontextrestored', () => { this.drawn = ''; });
  }
  /** 下一帧一定重画 */
  redraw() { this.drawn = ''; }
  get moving() { return this.anims.size > 0; }
  still() { this.anims.clear(); }
  /** 马上转完正在转的 */
  flush() { for (const a of [...this.anims]) { this.anims.delete(a); a.step(1e6); } }
  animate(ms: number, draw: (t: number) => void): Promise<void> {
    return new Promise(done => {
      let at = 0;
      this.anims.add({ step: dt => { at += dt; const t = Math.min(1, at / ms); draw(t); if (t === 1) done(); return t === 1; } });
    });
  }
  /** 轻轻晃一下：这一下不对 */
  nope() { const peek = this.poly.scene.peek; void this.animate(320, t => { peek.yaw = this.calm ? 0 : Math.sin(t * Math.PI * 4) * 4 * (1 - t); }); }
  screen(p: Vector3) { const c = p.clone().project(this.poly.scene.camera); return { x: (c.x + 1) / 2 * this.w, y: (1 - c.y) / 2 * this.h }; }

  /** 每一帧 */
  frame(ms: number) {
    this.clock += ms;
    const box = this.canvas.getBoundingClientRect();
    if (box.width && (box.width !== this.w || box.height !== this.h)) { this.w = box.width; this.h = box.height; this.gl.setSize(this.w, this.h, false); }
    for (const a of [...this.anims]) if (a.step(ms)) this.anims.delete(a);
    if (!this.poly.poly) return;
    this.poly.frame(this.clock, this.space);
    // 没有东西在动，就不用一直画。每四分之一秒还是补画一次，保证看到的和真的一样
    const s = this.poly.scene, now = [this.w, this.h, s.edits, s.peek.yaw, s.peek.pitch, s.view.yaw, s.view.pitch, s.hop, ...Object.values(this.space)].join();
    this.quiet += ms; if (ms > 0 && now === this.drawn && this.quiet < 250) return;
    this.drawn = now; this.quiet = 0; this.gl.render(s.scene, s.camera);
  }

  /** 把画布左下角刚画好的一块抄出来。直接读像素：在 iPad 上抄整张画布，偶尔会抄到上一帧 */
  copy(out: HTMLCanvasElement, px: number): boolean {
    let ink = false;
    const gl = this.gl.getContext(), raw = new Uint8Array(px * px * 4), page = this.paper(px, px), g = page.getContext('2d'); if (!g) return false;
    gl.readPixels(0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const img = g.createImageData(px, px), d = img.data;
    for (let y = 0; y < px; y++) for (let x = 0, from = (px - 1 - y) * px * 4, to = y * px * 4; x < px; x++, from += 4, to += 4) {
      const a = raw[from + 3]; if (!a) continue; ink = true; const k = 255 / a;
      d[to] = raw[from] * k; d[to + 1] = raw[from + 1] * k; d[to + 2] = raw[from + 2] * k; d[to + 3] = a;
    }
    g.putImageData(img, 0, 0); out.getContext('2d')?.drawImage(page, 0, 0, out.width, out.height); return ink;
  }
  private lens: PolyScene | null = null;
  private album = new Map<string, HTMLCanvasElement>();
  /** 拍一张照片。和课上的魔方用同一套画法，所以一定对得上 */
  photo(id: string, state: State | null, focus: Focus | null, view: { yaw: number; pitch: number }, marks = false): HTMLCanvasElement | null {
    const p = poly(id), key = [id, state?.join('') ?? '', focus ? `${focus.cells.join()}/${focus.only?.cells.join() ?? ''}/${focus.only?.colour ?? ''}` : '', view.yaw, view.pitch, marks].join('|'), old = this.album.get(key);
    if (old) return old;
    const lens = this.lens ??= new PolyScene(this.paper), ratio = this.gl.getPixelRatio(), out = this.paper(PHOTO, PHOTO);
    if (this.w < PHOTO || this.h < PHOTO) { this.gl.setSize(Math.max(PHOTO, this.w), Math.max(PHOTO, this.h), false); this.w = this.h = 0; }
    lens.setPuzzle(p, view, marks); if (state) lens.setState(state); lens.focus(focus); lens.bare(id === 'mirror'); lens.frame(PHOTO, PHOTO);
    this.drawn = ''; this.gl.setViewport(0, 0, PHOTO, PHOTO); this.gl.render(lens.scene, lens.camera);
    const ink = this.copy(out, Math.round(PHOTO * ratio));
    if (this.w) this.gl.setViewport(0, 0, this.w, this.h);
    if (!ink) return null; // 白卷不收进相册
    if (this.album.size > 160) this.album.delete(this.album.keys().next().value!);
    this.album.set(key, out);
    return out;
  }
}
