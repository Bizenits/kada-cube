import { Raycaster, Vector3, WebGLRenderer } from 'three';
import { Album, BIG } from './album.ts';
import { PolyAct } from './polyact.ts';

export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
interface Anim { step(ms: number): boolean }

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

  readonly album: Album;
  private lost = 0;
  /** 换过几次画布 */
  revived = 0;

  constructor(public canvas: HTMLCanvasElement, dark?: (w: number, h: number) => HTMLCanvasElement) {
    this.gl = this.start(canvas); this.album = new Album(this.paper, dark, draw => this.lend(draw));
  }
  private start(canvas: HTMLCanvasElement) {
    const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.poly.listen(canvas); canvas.addEventListener('webglcontextrestored', () => { this.drawn = ''; });
    return gl;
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
    if (this.gl.getContext().isContextLost()) { this.drawn = ''; if ((this.lost += ms) > 1500) this.revive(); } else this.lost = 0;
    const box = this.canvas.getBoundingClientRect();
    if (box.width && (box.width !== this.w || box.height !== this.h)) { this.w = box.width; this.h = box.height; this.gl.setSize(this.w, this.h, false); }
    for (const a of [...this.anims]) if (a.step(ms)) this.anims.delete(a);
    if (!this.poly.poly) return;
    this.poly.frame(this.clock, this.space);
    if (this.lost) return;
    // 没有东西在动，就不用一直画。每四分之一秒还是补画一次，保证看到的和真的一样
    const s = this.poly.scene, now = [this.w, this.h, s.edits, s.peek.yaw, s.peek.pitch, s.view.yaw, s.view.pitch, s.hop, ...Object.values(this.space)].join();
    this.quiet += ms; if (ms > 0 && now === this.drawn && this.quiet < 250) return;
    this.drawn = now; this.quiet = 0; this.gl.render(s.scene, s.camera);
  }

  /** 拍一张照片。和课上的魔方用同一套画法，所以一定对得上 */
  photo(...what: Parameters<Album['photo']>) { return this.album.photo(...what); }

  /** 把课上的画布借出去拍一张照片，拍完马上画回原来的样子 */
  private lend(draw: (gl: WebGLRenderer) => boolean): boolean {
    if (this.lost || this.gl.getContext().isContextLost()) return false;
    const side = BIG / this.gl.getPixelRatio(), least = Math.ceil(side);
    if (this.w < least || this.h < least) { this.gl.setSize(Math.max(least, this.w), Math.max(least, this.h), false); this.w = this.h = 0; }
    this.gl.setViewport(0, 0, side, side); let ok = false;
    try { ok = draw(this.gl); } catch { /* 下次再拍 */ }
    if (this.w) this.gl.setViewport(0, 0, this.w, this.h);
    this.drawn = ''; this.frame(0); return ok;
  }

  /** 显卡把画布收走了，又一直不还：换一块新画布，接着画。上到哪一步不受影响 */
  private revive() {
    this.lost = 0; // 换不成也没关系，过一会儿再换
    const old = this.canvas, fresh = old.cloneNode(false) as HTMLCanvasElement; let gl: WebGLRenderer; try { gl = this.start(fresh); } catch { return; }
    old.replaceWith(fresh); this.gl.dispose(); this.canvas = fresh; this.gl = gl; this.w = this.h = 0; this.revived++;
  }
}
