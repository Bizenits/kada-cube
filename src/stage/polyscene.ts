import {
  AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphereGeometry, Vector3,
} from 'three';
import { add, cross, dot, mulV, norm, scale, type Face, type Poly, type State, type Turn, type V3 } from '../poly/engine.ts';
import { flat, heart, inset, lift, mark, shift, smile, triangles, type P2 } from '../poly/shape.ts';
import type { MakeCanvas } from './scene.ts';

const rad = (d: number) => d * Math.PI / 180;
const vec = (a: V3) => new Vector3(a[0], a[1], a[2]);
const INK = new Color('#3a2145'), GREY = new Color('#cbbfd4');
interface Pic { group: Group; mat: MeshLambertMaterial; geo: BufferGeometry; colours: Float32Array; greys: Float32Array; face: Group | null }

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
  /** 颜色上再画小图形 */
  marks = false;
  private floor = -1;
  private mid = 0;

  constructor(makeCanvas: MakeCanvas) {
    this.scene.add(new AmbientLight(0xffffff, 2.2));
    const sun = new DirectionalLight(0xfff4dc, 1.4);
    sun.position.set(-2.5, 5, 4.5);
    this.scene.add(sun, this.root);
    this.root.add(this.spin);
    this.spin.add(this.edge, this.arrow, this.targets);
    this.edge.visible = this.arrow.visible = false;
    const c = makeCanvas(128, 128), g = c.getContext('2d')!;
    const glow = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    glow.addColorStop(0, 'rgba(58,33,69,.42)'); glow.addColorStop(1, 'rgba(58,33,69,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
    this.shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
  }

  setPuzzle(p: Poly, view: { yaw: number; pitch: number }, marks = false) {
    for (const x of this.pics) { this.spin.remove(x.group); x.geo.dispose(); x.mat.dispose(); }
    this.spin.children.filter(c => c.userData.core).forEach(c => this.spin.remove(c));
    this.poly = p; this.view = view; this.marks = marks; this.peek = { yaw: 0, pitch: 0 };
    const palette = p.spec.colors.map(c => new Color(c)), size = p.spec.radius;
    this.pics = p.cells.map(cell => {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], grey: number[] = [];
      const put = (pts: V3[], n: V3, c: Color, g: Color) => { for (const q of pts) { pos.push(...q); nor.push(...n); col.push(c.r, c.g, c.b); grey.push(g.r, g.g, g.b); } };
      for (const f of cell.faces) {
        const F = flat(f), body = f.pts.map(q => add(cell.c, scale(add(q, scale(cell.c, -1)), 0.992)));
        const at = flat({ ...f, pts: body });
        for (const t of triangles(at.pts)) put(t.map(i => lift(at, at.pts[i], f.n)), f.n, INK, INK);
        if (f.color === null) continue;
        const H = heart(F.pts), gap = Math.min(size * 0.026, H.r * 0.16), shape = inset(F.pts, gap, H.r * 0.42), base = palette[f.color], up = size * 0.006;
        for (const t of triangles(shape)) put(t.map(i => lift(F, shape[i], f.n, up)), f.n, base, GREY);
        if (marks) for (const m of shift(mark(f.color, H.r * 0.52), H.at)) { const dark = base.clone().multiplyScalar(0.62); for (const t of triangles(m)) put(t.map(i => lift(F, m[i], f.n, up * 2)), f.n, dark, GREY); }
      }
      const geo = new BufferGeometry(), colours = new Float32Array(col), greys = new Float32Array(grey);
      geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
      geo.setAttribute('color', new BufferAttribute(colours.slice(), 3));
      const mat = new MeshLambertMaterial({ vertexColors: true }), group = new Group();
      group.add(new Mesh(geo, mat)); this.spin.add(group);
      return { group, mat, geo, colours, greys, face: null };
    });
    if (p.spec.core) { const m = new Mesh(new SphereGeometry(p.spec.core, 20, 14), new MeshLambertMaterial({ color: INK })); m.userData.core = true; this.spin.add(m); }
    let low = 0, high = 0; for (const c of p.cells) for (const f of c.faces) for (const q of f.pts) { low = Math.min(low, q[1]); high = Math.max(high, q[1]); }
    this.mid = (low + high) / 2;
    this.floor = low - size * 0.08;
    this.aim(null); this.home([]); this.setState(p.start);
  }
  setState(s: State) { this.state = s; this.pose(null, 0); }
  /** 只有这几块有颜色，别的先睡觉 */
  focus(cells: readonly number[] | null) {
    const on = cells && new Set(cells);
    this.pics.forEach((x, i) => { const a = x.geo.attributes.color as BufferAttribute; a.set(!on || on.has(i) ? x.colours : x.greys); a.needsUpdate = true; });
  }
  /** 主角的脸，和它要去的家 */
  home(actors: readonly { cell: number; slot: number }[], frame = 0) {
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
    const p = this.poly!, q = new Quaternion(); if (t) q.setFromAxisAngle(vec(t.axis).normalize(), rad(t.angle) * k);
    this.pics.forEach((x, i) => {
      const m = p.group[this.state[i]];
      x.group.quaternion.setFromRotationMatrix(new Matrix4().set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1));
      if (t && this.inTurn(t, i)) x.group.quaternion.premultiply(q);
    });
    this.targets.visible = k === 0;
  }
  glow(t: Turn | null, amount: number) {
    // 要转的那一层亮着，别的暗一点
    this.pics.forEach((x, i) => { const on = !t || t.whole || this.inTurn(t, i); x.mat.emissive.set(0xffe6a8).multiplyScalar(t && !t.whole && on ? amount * 0.4 : 0); x.mat.color.setScalar(on ? 1 : 0.5); });
    const s = 1 + amount * 0.02; this.targets.scale.setScalar(s);
  }

  /** 这一层在镜头这边的弧线：从哪里转到哪里 */
  arc(t: Turn): { at: (k: number) => V3; sweep: number; front: boolean } {
    const p = this.poly!, ax = norm(t.axis);
    let r = 0, lo = Infinity, hi = -Infinity;
    if (t.whole) { r = p.spec.radius * 0.86; lo = hi = 0; }
    else this.pics.forEach((_, i) => { if (!this.inTurn(t, i)) return; for (const f of p.cells[i].faces) if (f.color !== null) for (const q0 of f.pts) { const q = mulV(p.group[this.state[i]], q0), h = dot(q, ax); lo = Math.min(lo, h); hi = Math.max(hi, h); r = Math.max(r, Math.hypot(...add(q, scale(ax, -h)))); } });
    const eye = this.camera.position.clone().applyQuaternion(this.spin.getWorldQuaternion(new Quaternion()).invert()), e: V3 = [eye.x, eye.y, eye.z];
    // 轴朝着镜头时，弧线画在正面；侧着时画在侧边
    const facing = dot(norm(e), ax), h = facing > 0.72 ? hi + p.spec.radius * 0.05 : (lo + hi) / 2 + (hi - lo) * 0.0, R = facing > 0.72 ? r * 0.66 : r * 1.07;
    let mid = add(e, scale(ax, -dot(e, ax))); mid = Math.hypot(...mid) < 0.3 ? [1, 0, 0] : norm(mid);
    const side = cross(ax, mid), sweep = Math.sign(t.angle) * Math.min(Math.abs(t.angle), 110) * Math.PI / 180;
    return { sweep, front: facing > 0.72, at: k => { const a = sweep * (k - 0.5); return add(scale(ax, h), add(scale(mid, R * Math.cos(a)), scale(side, R * Math.sin(a)))); } };
  }
  /** 画出要转的方向 */
  aim(t: Turn | null) {
    this.arrow.visible = this.edge.visible = !!t;
    if (!t) return;
    const { at, sweep, front: facing } = this.arc(t), ax = norm(t.axis), size = this.poly!.spec.radius;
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

  frame(w: number, h: number, space = { top: 0, bottom: 0 }) {
    this.root.rotation.set(rad(this.peek.pitch), rad(this.view.yaw + this.peek.yaw), 0);
    this.root.position.y = this.hop * this.poly!.spec.radius * 0.6;
    const free = Math.max(0.3, 1 - (space.top + space.bottom) / h), half = rad(this.camera.fov) / 2, r = this.poly!.spec.radius;
    const dist = r / Math.sin(half) * 1.1 / Math.min(free, w / h * 0.96);
    const p = rad(this.view.pitch);
    this.camera.aspect = w / h;
    this.camera.position.set(0, Math.sin(p) * dist + this.mid, Math.cos(p) * dist);
    this.camera.lookAt(0, this.mid, 0);
    // 上下都有按钮时，把魔方放到中间空出来的地方
    this.camera.setViewOffset(w, h, 0, (space.bottom - space.top) / 2, w, h);
    this.camera.updateProjectionMatrix();
    this.shadow.position.y = this.floor; this.shadow.scale.set(r * (2.6 - this.hop), r * (2.6 - this.hop), 1);
    this.scene.updateMatrixWorld(true);
  }
  world(p: V3) { return vec(p).applyMatrix4(this.spin.matrixWorld); }
  stateNow() { return this.state; }
}
