/** 没有浏览器时的实验台：真的 WebGL（另外装 gl，设 GLDIR）、假的网页元素 */
import { createRequire } from 'node:module';
import { createCanvas } from '@napi-rs/canvas';
import { expect, vi } from 'vitest';
import { Stage } from '../src/stage/stage.ts';

/** 一块显卡画布 */
function card(W: number, H: number) {
  const createGL = createRequire(`${process.env.GLDIR}/x.js`)('gl');
  const gl = createGL(W, H, { createWebGL2Context: true, preserveDrawingBuffer: true, antialias: true }); expect(gl).toBeTruthy();
  // 这个库没有三维贴图，我们也用不到
  for (const k of ['texImage3D', 'texSubImage3D', 'texStorage3D']) gl[k] ??= () => {};
  // 也没有顶点数组对象：自己记下每一组的设置，切换时重放一遍
  if (!gl.createVertexArray) {
    type Vao = { on: Set<number>; ptr: Map<number, [unknown, unknown[]]>; index: unknown }; const make = (): Vao => ({ on: new Set(), ptr: new Map(), index: null }), base = make(); let now = base, array: unknown = null;
    const raw = { bind: gl.bindBuffer.bind(gl), on: gl.enableVertexAttribArray.bind(gl), off: gl.disableVertexAttribArray.bind(gl), ptr: gl.vertexAttribPointer.bind(gl) };
    gl.bindBuffer = (t: number, b: unknown) => { if (t === gl.ELEMENT_ARRAY_BUFFER) now.index = b; else if (t === gl.ARRAY_BUFFER) array = b; raw.bind(t, b); };
    gl.enableVertexAttribArray = (i: number) => { now.on.add(i); raw.on(i); }; gl.disableVertexAttribArray = (i: number) => { now.on.delete(i); raw.off(i); };
    gl.vertexAttribPointer = (i: number, ...a: unknown[]) => { now.ptr.set(i, [array, a]); raw.ptr(i, ...a); };
    gl.createVertexArray = make; gl.deleteVertexArray = () => {};
    gl.bindVertexArray = (v: Vao | null) => { now = v ?? base; for (let i = 0; i < 16; i++) if (!now.on.has(i)) raw.off(i); for (const [i, [b, a]] of now.ptr) if (b) { raw.bind(gl.ARRAY_BUFFER, b); raw.ptr(i, ...a); } for (const i of now.on) raw.on(i); raw.bind(gl.ARRAY_BUFFER, array); raw.bind(gl.ELEMENT_ARRAY_BUFFER, now.index); };
  }
  gl.texStorage2D ??= (t: number, n: number, f: number, w: number, h: number) => { for (let i = 0; i < n; i++) up0(t, i, gl.RGBA, Math.max(1, w >> i), Math.max(1, h >> i), 0, gl.RGBA, gl.UNSIGNED_BYTE, null); void f; };
  const up0 = gl.texImage2D.bind(gl);
  // 贴图从普通画布变成像素
  const up = gl.texImage2D.bind(gl); gl.texImage2D = (...a: any[]) => { const im = a.at(-1); if (im?.getContext) { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height); up(a[0], a[1], a[2], im.width, im.height, 0, a[3], a[4], new Uint8Array(d.data.buffer)); } else up(...a); };
  const sub = gl.texSubImage2D.bind(gl); gl.texSubImage2D = (...a: any[]) => { const im = a.at(-1); if (im?.getContext) { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height); sub(a[0], a[1], a[2], a[3], im.width, im.height, a[4], a[5], new Uint8Array(d.data.buffer)); } else sub(...a); };
  return gl;
}
const wrap = (gl: any, W: number, H: number) => { const el: any = Object.getPrototypeOf(document).createElement.call(document, 'div'); el.getContext = () => gl; el.setPointerCapture = () => {}; el.style = {}; el.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: H }); return el; };
export function screen(W: number, H: number) {
  vi.restoreAllMocks(); const gl = card(W, H);
  const real = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((t: string) => (t === 'canvas' ? createCanvas(256, 256) : real(t))) as never);
  const el = wrap(gl, W, H);
  const errors: string[] = []; vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.join(' ').slice(0, 400)); });
  return { gl, el, errors, size: (w: number, h: number) => { el.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h }); } };
}
/** 把画面左下角 w×h 的一块读出来，变成图片 */
export function grab(gl: any, w: number, h: number) {
  const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const c = createCanvas(w, h), k = c.getContext('2d'), img = k.createImageData(w, h); for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); k.putImageData(img, 0, 0); return c;
}
/** 和网页里一样的舞台 */
export function lab(W: number, H: number) {
  const s = screen(W, H); return { ...s, stage: new Stage(s.el, (w, h) => wrap(card(w, h), w, h)) };
}
