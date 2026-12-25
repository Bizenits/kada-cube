import { WebGLRenderer } from 'three';
import type { State } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { PLAIN, PolyScene, type Focus } from './polyscene.ts';

const SIZE = 260;
type Paper = (w: number, h: number) => HTMLCanvasElement;

/** 拍“做好的样子”和小图。用自己的一块小画布，不碰课上那块：拍照要等显卡交回像素，等不到时不能连累课上的魔方 */
export class Album {
  private gl: WebGLRenderer | null = null;
  private lens: PolyScene | null = null;
  private kept = new Map<string, HTMLCanvasElement>();
  private blanks = 0;
  private readonly px = Math.round(SIZE * Math.min(window.devicePixelRatio || 1, 2));
  constructor(private paper: Paper, private dark: Paper = paper) {}

  /** 没拍成就返回 null，过一会儿再来 */
  photo(id: string, state: State | null, focus: Focus | null, view: { yaw: number; pitch: number }, marks = false): HTMLCanvasElement | null {
    const p = poly(id), key = [id, state?.join('') ?? '', focus ? `${focus.cells.join()}/${focus.only?.cells.join() ?? ''}/${focus.only?.colour ?? ''}` : '', view.yaw, view.pitch, marks].join('|'), old = this.kept.get(key);
    if (old) return old;
    // 连着几次都是白卷，这块画布多半坏了，换一块新的
    if (this.blanks >= 4) { this.gl?.dispose(); this.gl = null; this.blanks = 0; }
    if (!this.gl) try { this.gl = new WebGLRenderer({ canvas: this.dark(this.px, this.px), antialias: true, alpha: true }); this.gl.setSize(this.px, this.px, false); } catch { return null; }
    const lens = this.lens ??= new PolyScene(this.paper), out = this.paper(SIZE, SIZE);
    lens.setPuzzle(p, view, marks); if (state) lens.setState(state); lens.focus(focus); lens.bare(id === 'mirror'); lens.frame(SIZE, SIZE);
    this.gl.render(lens.scene, lens.camera);
    if (!this.copy(this.gl.getContext(), out)) { this.blanks++; return null; }
    this.blanks = 0;
    if (this.kept.size > 160) this.kept.delete(this.kept.keys().next().value!);
    this.kept.set(key, out);
    return out;
  }
  /** 直接读像素：在 iPad 上抄整张画布，偶尔会抄到上一帧 */
  private copy(gl: WebGLRenderingContext | WebGL2RenderingContext, out: HTMLCanvasElement): boolean {
    const px = this.px, raw = new Uint8Array(px * px * 4), page = this.paper(px, px), g = page.getContext('2d', PLAIN); if (!g || gl.isContextLost()) return false;
    gl.readPixels(0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const img = g.createImageData(px, px), d = img.data; let ink = false;
    for (let y = 0; y < px; y++) for (let x = 0, from = (px - 1 - y) * px * 4, to = y * px * 4; x < px; x++, from += 4, to += 4) {
      const a = raw[from + 3]; if (!a) continue; ink = true; const k = 255 / a;
      d[to] = raw[from] * k; d[to + 1] = raw[from + 1] * k; d[to + 2] = raw[from + 2] * k; d[to + 3] = a;
    }
    if (ink) { g.putImageData(img, 0, 0); out.getContext('2d', PLAIN)?.drawImage(page, 0, 0, out.width, out.height); }
    return ink;
  }
}
