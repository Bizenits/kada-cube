import { WebGLRenderer } from 'three';
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { dataUrl, png } from './png.ts';
import { PolyScene, type Focus } from './polyscene.ts';

/** 照片的边长。先拍成两倍大，再缩一半，边缘就平滑 */
export const SIZE = 260, BIG = SIZE * 2;
type Paper = (w: number, h: number) => HTMLCanvasElement;

/** 拍“做好的样子”和小图。用自己的一块小画布，不碰课上那块：拍照要等显卡交回像素，等不到时不能连累课上的魔方 */
export class Album {
  private gl: WebGLRenderer | null = null;
  private lens: PolyScene | null = null;
  private kept = new Map<string, string>();
  private blanks = 0;
  /** 拍不成就歇一会儿，歇得一次比一次久。图鉴有二十多张小图，不能一起挤着催显卡 */
  private rest = 0;
  private pause = 200;
  /** 拍不成时记下来，检查时看 */
  readonly notes = { blank: 0, rebuilt: 0, borrowed: 0, lost: 0, error: '' };
  private raw = new Uint8Array(BIG * BIG * 4);
  /** 最近拍的那一张的像素 */
  readonly film = new Uint8Array(SIZE * SIZE * 4);
  constructor(private paper: Paper, private dark: Paper = paper, private lend: ((draw: (gl: WebGLRenderer) => boolean) => boolean) | null = null) {}

  /** 拍好了给一个图片地址。没拍成就返回 null，过一会儿再来 */
  photo(id: string, state: State | null, focus: Focus | null, view: { yaw: number; pitch: number }, marks = false): string | null {
    const p = poly(id), key = [id, state?.join('') ?? '', focus ? `${focus.cells.join()}/${focus.only?.cells.join() ?? ''}/${focus.only?.colour ?? ''}` : '', view.yaw, view.pitch, marks].join('|'), old = this.kept.get(key);
    if (old) return old;
    if (Date.now() < this.rest) return null;
    // 连着几次都是白卷，这块画布多半坏了，换一块新的
    // 旧的要马上还给显卡，不然越攒越多，连课上那块也会被收走
    if (this.gl && this.blanks >= 4) { this.gl.dispose(); this.gl.forceContextLoss(); this.gl = null; this.blanks = 0; this.notes.rebuilt++; }
    const lens = this.lens ??= new PolyScene(this.paper);
    lens.setPuzzle(p, view, marks); if (state) lens.setState(state); lens.focus(focus); lens.bare(id === 'mirror'); lens.frame(SIZE, SIZE);
    const draw = (gl: WebGLRenderer) => { gl.render(lens.scene, lens.camera); return this.read(gl.getContext()); };
    if (!this.own(draw)) {
      this.blanks++; this.notes.blank++;
      // 自己的画布连着两次拍不成，就借课上那块拍一张
      if (this.blanks < 2 || !this.lend?.(draw)) { this.rest = Date.now() + this.pause; this.pause = Math.min(3000, this.pause * 1.6); return null; }
      this.notes.borrowed++;
    } else this.blanks = 0;
    this.pause = 200;
    if (this.kept.size > 60) this.kept.delete(this.kept.keys().next().value!);
    const url = dataUrl(png(this.film, SIZE, SIZE)); this.kept.set(key, url);
    return url;
  }
  private own(draw: (gl: WebGLRenderer) => boolean): boolean {
    try {
      if (!this.gl) { this.gl = new WebGLRenderer({ canvas: this.dark(BIG, BIG), antialias: true, alpha: true }); this.gl.setSize(BIG, BIG, false); }
      return draw(this.gl);
    } catch (e) { this.notes.error = String(e); return false; }
  }
  /** 直接读像素，四点并成一点，上下翻过来。显卡给的颜色已经乘过透明度，所以先加起来再除 */
  private read(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    if (gl.isContextLost()) { this.notes.lost++; return false; }
    const { raw, film } = this, line = BIG * 4; raw.fill(0); gl.readPixels(0, 0, BIG, BIG, gl.RGBA, gl.UNSIGNED_BYTE, raw); let ink = false;
    for (let y = 0; y < SIZE; y++) for (let x = 0, a = (BIG - 1 - y * 2) * line, b = a - line, to = y * SIZE * 4; x < SIZE; x++, a += 8, b += 8, to += 4) {
      const sum = raw[a + 3] + raw[a + 7] + raw[b + 3] + raw[b + 7]; film[to + 3] = Math.round(sum / 4); if (sum) ink = true;
      for (let k = 0; k < 3; k++) film[to + k] = sum ? Math.min(255, Math.round((raw[a + k] + raw[a + 4 + k] + raw[b + k] + raw[b + 4 + k]) * 255 / sum)) : 0;
    }
    return ink;
  }
}
