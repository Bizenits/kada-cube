import { WebGLRenderer } from 'three';
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { PLAIN, PolyScene, type Focus } from './polyscene.ts';

export const SIZE = 260;
type Paper = (w: number, h: number) => HTMLCanvasElement;

/** 拍“做好的样子”和小图。用自己的一块小画布，不碰课上那块：拍照要等显卡交回像素，等不到时不能连累课上的魔方 */
export class Album {
  private gl: WebGLRenderer | null = null;
  private lens: PolyScene | null = null;
  private kept = new Map<string, HTMLCanvasElement>();
  private blanks = 0;
  /** 拍不成就歇一会儿，歇得一次比一次久。图鉴有二十多张小图，不能一起挤着催显卡 */
  private rest = 0;
  private pause = 200;
  /** 洗照片用的那张纸，反复用。iPad 给画布的内存有限，每次都要新的会用光 */
  private page: HTMLCanvasElement | null = null;
  private raw: Uint8Array | null = null;
  /** 拍不成时记下来，检查时看 */
  readonly notes = { blank: 0, paper: 0, rebuilt: 0, borrowed: 0, lost: 0, error: '' };
  private readonly px = Math.round(SIZE * Math.min(window.devicePixelRatio || 1, 2));
  constructor(private paper: Paper, private dark: Paper = paper, private lend: ((draw: (gl: WebGLRenderer) => boolean) => boolean) | null = null) {}

  /** 没拍成就返回 null，过一会儿再来 */
  photo(id: string, state: State | null, focus: Focus | null, view: { yaw: number; pitch: number }, marks = false): HTMLCanvasElement | null {
    const p = poly(id), key = [id, state?.join('') ?? '', focus ? `${focus.cells.join()}/${focus.only?.cells.join() ?? ''}/${focus.only?.colour ?? ''}` : '', view.yaw, view.pitch, marks].join('|'), old = this.kept.get(key);
    if (old) return old;
    if (Date.now() < this.rest) return null;
    // 连着几次都是白卷，这块画布多半坏了，换一块新的
    // 旧的要马上还给显卡，不然越攒越多，连课上那块也会被收走
    if (this.gl && this.blanks >= 4) { this.gl.dispose(); this.gl.forceContextLoss(); this.gl = null; this.blanks = 0; this.notes.rebuilt++; }
    const lens = this.lens ??= new PolyScene(this.paper), out = this.paper(SIZE, SIZE);
    lens.setPuzzle(p, view, marks); if (state) lens.setState(state); lens.focus(focus); lens.bare(id === 'mirror'); lens.frame(SIZE, SIZE);
    const draw = (gl: WebGLRenderer) => { gl.render(lens.scene, lens.camera); return this.copy(gl.getContext(), out); };
    if (!this.own(draw)) {
      this.blanks++; this.notes.blank++;
      // 自己的画布连着两次拍不成，就借课上那块拍一张
      if (this.blanks < 2 || !this.lend?.(draw)) { out.width = out.height = 0; this.rest = Date.now() + this.pause; this.pause = Math.min(3000, this.pause * 1.6); return null; }
      this.notes.borrowed++;
    } else this.blanks = 0;
    this.pause = 200;
    if (this.kept.size > 80) { const [k, c] = this.kept.entries().next().value!; this.kept.delete(k); c.width = c.height = 0; }
    this.kept.set(key, out);
    return out;
  }
  private own(draw: (gl: WebGLRenderer) => boolean): boolean {
    try {
      if (!this.gl) { this.gl = new WebGLRenderer({ canvas: this.dark(this.px, this.px), antialias: true, alpha: true }); this.gl.setSize(this.px, this.px, false); }
      return draw(this.gl);
    } catch (e) { this.notes.error = String(e); return false; }
  }
  /** 直接读像素：在 iPad 上抄整张画布，偶尔会抄到上一帧 */
  private copy(gl: WebGLRenderingContext | WebGL2RenderingContext, out: HTMLCanvasElement): boolean {
    const px = this.px, raw = this.raw ??= new Uint8Array(px * px * 4), page = this.page ??= this.paper(px, px), g = page.getContext('2d', PLAIN), ink2d = out.getContext('2d', PLAIN); if (!g || !ink2d) { this.notes.paper++; return false; }
    if (gl.isContextLost()) { this.notes.lost++; return false; }
    raw.fill(0); gl.readPixels(0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const img = g.createImageData(px, px), d = img.data; let ink = false;
    for (let y = 0; y < px; y++) for (let x = 0, from = (px - 1 - y) * px * 4, to = y * px * 4; x < px; x++, from += 4, to += 4) {
      const a = raw[from + 3]; if (!a) continue; ink = true; const k = 255 / a;
      d[to] = raw[from] * k; d[to + 1] = raw[from + 1] * k; d[to + 2] = raw[from + 2] * k; d[to + 3] = a;
    }
    if (ink) { g.putImageData(img, 0, 0); ink2d.drawImage(page, 0, 0, out.width, out.height); }
    return ink;
  }
}
