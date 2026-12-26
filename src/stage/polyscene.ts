import {
  AmbientLight, BufferAttribute, BufferGeometry, Color, DataTexture, DirectionalLight, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PerspectiveCamera, SRGBColorSpace, PlaneGeometry, Quaternion, RGBAFormat, Scene, SphereGeometry, Vector3,
} from 'three';
import { add, cross, dot, faceAxes, mulV, norm, scale, type Face, type Poly, type State, type Turn, type V3 } from '../poly/engine.ts';
import { arcOf, type Arc } from '../poly/arc.ts';
import { flat, heart, inset, lift, mark, shift, smile, triangles, type P2 } from '../poly/shape.ts';
import { drawArt } from './art.ts';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;
/** 哪些块有颜色；only 里的块只看一种颜色的贴纸 */
export interface Focus { cells: readonly number[]; only?: { cells: readonly number[]; colour: number } }

const rad = (d: number) => d * Math.PI / 180;
const vec = (a: V3) => new Vector3(a[0], a[1], a[2]);
const INK = new Color('#3a2145'), GREY = new Color('#d3cbd9'), CREAM = new Color('#fff3dc');
interface Pic { group: Group; mat: MeshLambertMaterial; geo: BufferGeometry; colours: Float32Array; greys: Float32Array; tint: Int8Array; arts: Mesh[]; face: Group | null }

/** 贴图存成普通的像素，不留在画布里：显卡重新开始时，从这里再贴一遍 */
function skin(data: Uint8Array, size: number, colour: boolean) {
  const t = new DataTexture(data, size, size, RGBAFormat); if (colour) t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** 任何形状的转动魔方。只管摆放，不管浏览器。 */
export class PolyScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(28, 1, 0.1, 100);
  readonly root = new Group();
  readonly spin = new Group();
  private readonly shadow: Mesh;
  private readonly arrow = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }));
  private readonly edge = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: INK, side: DoubleSide }));
  private readonly targets = new Group();
  pics: Pic[] = [];
  poly: Poly | null = null;
  private state: State = new Uint8Array();
  view = { yaw: 0, pitch: 20 };
  peek = { yaw: 0, pitch: 0 };
  hop = 0;
  /** 画面改过几次。没改就不用重画，平板不发热也省电 */
  edits = 0;
  private lit = '';
  /** 颜色上再画小图形 */
  marks = false;
  private floor = -1;
  private mid = 0;

  private textures = new Map<string, DataTexture>();
  private texture(id: string) {
    let t = this.textures.get(id);
    if (!t) {
      const c = this.makeCanvas(256, 256), g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; drawArt(g, id);
      // 画布从上往下数，贴图从下往上数
      const from = g.getImageData(0, 0, 256, 256).data, data = new Uint8Array(from.length); let ink = false; for (let y = 0; y < 256; y++) data.set(from.subarray(y * 1024, y * 1024 + 1024), (255 - y) * 1024); for (let i = 3; i < data.length && !ink; i += 4) ink = data[i] > 0;
      t = skin(data, 256, true); t.anisotropy = 4; if (ink) this.textures.set(id, t);
    }
    return t;
  }

  constructor(private makeCanvas: MakeCanvas) {
    this.scene.add(new AmbientLight(0xffffff, 2.2));
    const sun = new DirectionalLight(0xfff4dc, 1.4);
    sun.position.set(-2.5, 5, 4.5);
    this.scene.add(sun, this.root);
    this.root.add(this.spin);
    this.spin.add(this.edge, this.arrow, this.targets);
    this.edge.visible = this.arrow.visible = false;
    const glow = new Uint8Array(128 * 128 * 4); for (let i = 0; i < 128 * 128; i++) { const far = Math.hypot(i % 128 - 63.5, Math.floor(i / 128) - 63.5); glow.set([58, 33, 69, 107 * Math.min(1, Math.max(0, (64 - far) / 58))], i * 4); }
    this.shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: skin(glow, 128, false), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
  }

  setPuzzle(p: Poly, view: { yaw: number; pitch: number }, marks = false) {
    this.edits++;
    for (const x of this.pics) { this.spin.remove(x.group); x.geo.dispose(); x.mat.dispose(); }
    this.spin.children.filter(c => c.userData.core).forEach(c => this.spin.remove(c));
    this.poly = p; this.view = view; this.marks = marks; this.peek = { yaw: 0, pitch: 0 };
    const palette = p.spec.colors.map(c => new Color(c)), size = p.spec.radius;
    this.pics = p.cells.map(cell => {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], grey: number[] = [], tint: number[] = [], arts: Mesh[] = []; let now = -1;
      const put = (pts: V3[], n: V3, c: Color, g: Color) => { for (const q of pts) { pos.push(...q); nor.push(...n); col.push(c.r, c.g, c.b); grey.push(g.r, g.g, g.b); tint.push(now); } };
      const skin = p.spec.tap ? CREAM : INK;
      for (const f of cell.faces) {
        const F = flat(f), body = f.pts.map(q => add(cell.c, scale(add(q, scale(cell.c, -1)), 0.992)));
        const at = flat({ ...f, pts: body });
        now = -1;
        for (const t of triangles(at.pts)) put(t.map(i => lift(at, at.pts[i], f.n)), f.n, skin, skin);
        if (f.color === null) continue;
        now = f.color;
        const H = heart(F.pts), gap = Math.min(size * 0.026, H.r * 0.16), shape = inset(F.pts, gap, H.r * 0.42), base = palette[f.color], up = size * 0.006;
        for (const t of triangles(shape)) put(t.map(i => lift(F, shape[i], f.n, up)), f.n, base, GREY);
        if (f.art) { arts.push(this.sticker(shape, F, f, up * 2)); continue; }
        if (marks) for (const m of shift(mark(f.color, H.r * 0.52), H.at)) { const dark = base.clone().multiplyScalar(0.62); for (const t of triangles(m)) put(t.map(i => lift(F, m[i], f.n, up * 2)), f.n, dark, GREY); }
      }
      const geo = new BufferGeometry(), colours = new Float32Array(col), greys = new Float32Array(grey);
      geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
      geo.setAttribute('color', new BufferAttribute(colours.slice(), 3));
      const mat = new MeshLambertMaterial({ vertexColors: true }), group = new Group();
      group.add(new Mesh(geo, mat)); this.spin.add(group);
      for (const a of arts) group.add(a);
      return { group, mat, geo, colours, greys, tint: Int8Array.from(tint), arts, face: null };
    });
    if (p.spec.core) { const m = new Mesh(new SphereGeometry(p.spec.core, 20, 14), new MeshLambertMaterial({ color: INK })); m.userData.core = true; this.spin.add(m); }
    let low = 0, high = 0; for (const c of p.cells) for (const f of c.faces) for (const q of f.pts) { low = Math.min(low, q[1]); high = Math.max(high, q[1]); }
    this.mid = (low + high) / 2;
    this.floor = low - size * 0.08;
    this.aim(null); this.home([]); this.setState(p.start);
  }
  setState(s: State) { this.state = s; this.pose(null, 0); }
  /** 只有这几块有颜色，别的先睡觉 */
  focus(f: Focus | null) {
    this.edits++;
    const on = f && new Set(f.cells), some = new Set(f?.only?.cells);
    this.pics.forEach((x, i) => {
      const a = x.geo.attributes.color as BufferAttribute, lit = !on || on.has(i);
      if (!lit && some.has(i)) { const c = x.greys.slice(); x.tint.forEach((t, k) => { if (t === f!.only!.colour) for (let j = 0; j < 3; j++) c[k * 3 + j] = x.colours[k * 3 + j]; }); a.set(c); } else a.set(lit ? x.colours : x.greys);
      a.needsUpdate = true; for (const m of x.arts) m.visible = lit; x.group.userData.lit = lit; x.group.visible = true;
    });
  }
  /** 镜面魔方：睡觉的块高高低低，会让人看错。参考图里只留要看的块 */
  bare(on: boolean) { this.edits++; for (const x of this.pics) x.group.visible = !on || x.group.userData.lit !== false; }
  /** 把一张画贴在一面上，头朝上 */
  private sticker(shape: P2[], F: ReturnType<typeof flat>, f: Face, up: number): Mesh {
    const { right, up: top } = faceAxes(f.n.map(Math.round) as V3), pos: number[] = [], nor: number[] = [], uv: number[] = [];
    const flatPts = f.pts.map(q => [dot(q, right as V3), dot(q, top as V3)]), x0 = Math.min(...flatPts.map(q => q[0])), x1 = Math.max(...flatPts.map(q => q[0])), y0 = Math.min(...flatPts.map(q => q[1])), y1 = Math.max(...flatPts.map(q => q[1]));
    for (const t of triangles(shape)) for (const i of t) { const q = lift(F, shape[i], f.n, up); pos.push(...q); nor.push(...f.n); uv.push((dot(q, right as V3) - x0) / (x1 - x0), (dot(q, top as V3) - y0) / (y1 - y0)); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    return new Mesh(g, new MeshLambertMaterial({ map: this.texture(f.art!), transparent: true }));
  }
  /** 主角的脸，和它要去的家 */
  home(actors: readonly { cell: number; slot: number }[], frame = 0) {
    this.edits++;
    for (const x of this.pics) if (x.face) { x.group.remove(x.face); x.face = null; }
    this.targets.clear();
    const p = this.poly; if (!p) return;
    const ink = new MeshBasicMaterial({ color: INK }), white = new MeshBasicMaterial({ color: 0xffffff });
    const mesh = (polys: P2[][], F: ReturnType<typeof flat>, n: V3, up: number, mat: MeshBasicMaterial) => {
      const pos: number[] = []; for (const m of polys) for (const t of triangles(m)) for (const i of t) pos.push(...lift(F, m[i], n, up));
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); return new Mesh(g, mat);
    };
    for (const { cell, slot } of actors) {
      const x = this.pics[cell]; if (x.face) continue;
      x.face = new Group();
      for (const f of p.cells[cell].faces) if (f.color !== null) {
        const F = flat(f), g = p.group[this.state[cell]], inv = (v: V3): V3 => [g[0][0] * v[0] + g[1][0] * v[1] + g[2][0] * v[2], g[0][1] * v[0] + g[1][1] * v[1] + g[2][1] * v[2], g[0][2] * v[0] + g[1][2] * v[1] + g[2][2] * v[2]];
        // 让小脸尽量头朝上
        const n = f.n, want = Math.abs(dot(mulV(g, n), [0, 1, 0])) > 0.9 ? inv([0, 0, -1]) : inv([0, 1, 0]), w = norm(add(want, scale(n, -dot(want, n)))), u = cross(w, n);
        const H = heart(F.pts), o = lift(F, H.at, n);
        x.face.add(mesh(smile(H.r * 0.95), { ...F, o, u, w }, n, p.spec.radius * 0.016, ink));
      }
      x.group.add(x.face);
      if (slot >= 0) for (const f of p.cells[slot].faces) if (f.color !== null) {
        const G = p.group[frame], face: Face = { ...f, pts: f.pts.map(q => mulV(G, q)), n: mulV(G, f.n) }, F = flat(face), a = inset(F.pts, -p.spec.radius * 0.012, 0.1), b = inset(F.pts, p.spec.radius * 0.03, 0.1);
        if (a.length !== b.length) continue;
        const pos: number[] = [], up = p.spec.radius * 0.02;
        a.forEach((_, i) => { const j = (i + 1) % a.length; for (const q of [a[i], a[j], b[j], a[i], b[j], b[i]]) pos.push(...lift(F, q, face.n, up)); });
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); this.targets.add(new Mesh(g, white));
      }
    }
  }

  private inTurn(t: Turn, i: number) { return t.member[i * this.poly!.n + this.state[i]] === 1; }
  /** 某个转法转到 t（0 到 1，也可以超过 1）的位置 */
  pose(t: Turn | null, k: number) {
    this.edits++;
    const p = this.poly!, q = new Quaternion(); if (t) q.setFromAxisAngle(vec(t.axis).normalize(), rad(t.angle) * k);
    this.pics.forEach((x, i) => {
      const m = p.group[this.state[i]];
      x.group.quaternion.setFromRotationMatrix(new Matrix4().set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1));
      if (t && this.inTurn(t, i)) x.group.quaternion.premultiply(q);
    });
    this.targets.visible = k === 0;
  }
  glow(t: Turn | null, amount: number) {
    const now = `${t?.id ?? ''}/${amount.toFixed(3)}`; if (now !== this.lit) { this.lit = now; this.edits++; }
    // 要转的那一层亮着，别的暗一点
    this.pics.forEach((x, i) => { const on = !t || t.whole || this.inTurn(t, i); x.mat.emissive.set(0xffe6a8).multiplyScalar(t && !t.whole && on ? amount * 0.2 : 0); x.mat.color.setScalar(on ? 1 : 0.5); for (const m of x.arts) (m.material as MeshLambertMaterial).color.setScalar(on ? 1 : 0.5); });
    const s = 1 + amount * 0.02; this.targets.scale.setScalar(s);
  }

  arc(t: Turn): Arc {
    const e = this.camera.position.clone().applyMatrix4(this.spin.matrixWorld.clone().invert());
    return arcOf(this.poly!, this.state, t, [e.x, e.y, e.z]);
  }
  /** 画出要转的方向 */
  aim(t: Turn | null) {
    this.edits++;
    this.arrow.visible = this.edge.visible = !!t;
    if (!t) return;
    const { at, sweep, front: facing, axis: ax } = this.arc(t), size = this.poly!.spec.radius;
    const strip = (w: number, grow: number) => {
      const pos: number[] = [], out = (k: number): V3 => { const p = at(k), c = scale(ax, dot(p, ax)); return norm(add(p, scale(c, -1))); };
      const wide = (k: number): V3 => (facing ? out(k) : ax), up = (k: number, x: number): V3 => add(at(k), add(scale(wide(k), x), scale(facing ? ax : out(k), grow ? -size * 0.006 : 0)));
      const head = Math.min(0.42, size * 0.32 / (Math.abs(sweep) * Math.hypot(...add(at(0.5), scale(ax, -dot(at(0.5), ax)))))), end = 1 - head;
      const n = 20, g = grow / (Math.abs(sweep) * size);
      for (let i = 0; i < n; i++) { const a = -g + (end + g) * i / n, b = -g + (end + g) * (i + 1) / n; pos.push(...up(a, -w), ...up(a, w), ...up(b, w), ...up(a, -w), ...up(b, w), ...up(b, -w)); }
      const hw = size * 0.14 + grow * 1.7; pos.push(...up(end - g, -hw), ...up(end - g, hw), ...up(1 + g * 1.6, 0));
      const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); return geo;
    };
    this.arrow.geometry.dispose(); this.edge.geometry.dispose();
    this.arrow.geometry = strip(size * 0.05, 0); this.edge.geometry = strip(size * 0.05 + size * 0.028, size * 0.028);
  }

  frame(w: number, h: number, space = { top: 0, bottom: 0, left: 0, right: 0 }) {
    this.root.rotation.set(rad(this.peek.pitch), rad(this.view.yaw + this.peek.yaw), 0);
    this.root.position.y = this.hop * this.poly!.spec.radius * 0.6;
    const free = Math.max(0.3, 1 - (space.top + space.bottom) / h), wide = Math.max(0.3, 1 - (space.left + space.right) / w), half = rad(this.camera.fov) / 2, r = this.poly!.spec.radius;
    const dist = r / Math.sin(half) * 1.1 / Math.min(free, w / h * 0.96 * wide);
    const p = rad(this.view.pitch);
    this.camera.aspect = w / h;
    this.camera.position.set(0, Math.sin(p) * dist + this.mid, Math.cos(p) * dist);
    this.camera.lookAt(0, this.mid, 0);
    // 上下都有按钮时，把魔方放到中间空出来的地方
    this.camera.setViewOffset(w, h, (space.right - space.left) / 2, (space.bottom - space.top) / 2, w, h);
    this.camera.updateProjectionMatrix();
    this.shadow.position.y = this.floor; this.shadow.scale.set(r * (2.6 - this.hop), r * (2.6 - this.hop), 1);
    this.scene.updateMatrixWorld(true);
  }
  world(p: V3) { return vec(p).applyMatrix4(this.spin.matrixWorld); }
  stateNow() { return this.state; }
}
