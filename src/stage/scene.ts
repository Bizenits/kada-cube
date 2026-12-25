import {
  AmbientLight, CanvasTexture, Color, DirectionalLight, Group, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Scene, ShapeGeometry, Shape, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { inLayer, type Move, type Piece, type State, type Vec } from '../puzzles/cuboid.ts';
import { NORMALS, faceAxes, type PuzzleDef } from '../puzzles/defs.ts';
import { drawArt } from './art.ts';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;
const HALF = 0.5;
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const rad = (d: number) => d * Math.PI / 180;

/** 一个魔方的三维场景。只管摆放，不管浏览器。 */
export class CubeScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(28, 1, 0.1, 100);
  readonly root = new Group();
  private readonly spin = new Group();
  pieces: Group[] = [];
  private bodies: MeshLambertMaterial[] = [];
  private textures = new Map<string, CanvasTexture>();
  private state: State = [];
  private def: PuzzleDef | null = null;
  private view = { yaw: 0, pitch: 20 };
  private readonly shadow: Mesh;
  radius = 1;
  /** 孩子拖着看时，临时多转的角度 */
  peek = { yaw: 0, pitch: 0 };
  hop = 0;

  constructor(private makeCanvas: MakeCanvas) {
    this.scene.add(new AmbientLight(0xffffff, 2.1));
    const sun = new DirectionalLight(0xfff4dc, 1.5);
    sun.position.set(-2.5, 5, 4.5);
    this.scene.add(sun, this.root);
    this.root.add(this.spin);
    const c = makeCanvas(128, 128), g = c.getContext('2d')!;
    const glow = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    glow.addColorStop(0, 'rgba(58,33,69,.42)'); glow.addColorStop(1, 'rgba(58,33,69,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
    this.shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
  }

  private texture(id: string) {
    let t = this.textures.get(id);
    if (!t) {
      const c = this.makeCanvas(256, 256);
      drawArt(c.getContext('2d') as CanvasRenderingContext2D, id);
      t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
      this.textures.set(id, t);
    }
    return t;
  }

  setPuzzle(def: PuzzleDef, view: { yaw: number; pitch: number }) {
    for (const p of this.pieces) p.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshLambertMaterial).dispose(); } });
    this.spin.clear(); this.pieces = []; this.bodies = [];
    this.def = def; this.view = view; this.peek = { yaw: 0, pitch: 0 };
    this.radius = Math.hypot(...def.dims) / 2;
    for (const { home } of def.start) {
      const group = new Group();
      const body = new MeshLambertMaterial({ color: 0xfff6e4 });
      group.add(new Mesh(new RoundedBoxGeometry(0.97, 0.97, 0.97, 3, 0.1), body));
      for (const n of NORMALS) {
        const id = def.art(home, n);
        if (!id) continue;
        const big = /^(whale|garden)/.test(id), size = big ? 0.93 : 0.86;
        const s = new Mesh(rounded(size, big ? 0.05 : 0.11), new MeshLambertMaterial({ map: this.texture(id), transparent: true }));
        const { right, up } = faceAxes(n);
        s.applyMatrix4(new Matrix4().makeBasis(v(right), v(up), v(n)));
        s.position.copy(v(n)).multiplyScalar(0.4875);
        s.userData.normal = n;
        group.add(s);
      }
      this.bodies.push(body); this.pieces.push(group); this.spin.add(group);
    }
    this.setState(def.start);
  }

  get current() { return this.state; }
  setState(state: State) { this.state = state; this.pose(null, 0); }

  /** 把 move 这一层转到 t（0 到 1）的位置 */
  pose(move: Move | null, t: number) {
    const q = new Quaternion();
    if (move) q.setFromAxisAngle(AXES[move.axis], (move.turns === 3 ? -1 : move.turns) * Math.PI / 2 * t);
    this.state.forEach((p, i) => {
      const g = this.pieces[i];
      g.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(v(p.rot[0]), v(p.rot[1]), v(p.rot[2])));
      g.position.set(p.pos[0] * HALF, p.pos[1] * HALF, p.pos[2] * HALF);
      if (move && inLayer(p, move)) { g.quaternion.premultiply(q); g.position.applyQuaternion(q); }
    });
  }

  glow(move: Move | null, amount: number) {
    this.state.forEach((p, i) => {
      const on = move !== null && inLayer(p, move) ? amount : 0;
      this.bodies[i].emissive = new Color(0xffa800).multiplyScalar(on);
      for (const o of this.pieces[i].children) if (o.userData.normal) ((o as Mesh).material as MeshLambertMaterial).emissive = new Color(0xffc040).multiplyScalar(on * 0.45);
    });
  }

  /** 按画布大小安排镜头。lift 让魔方往上挪一点，给下面的按钮留地方。 */
  frame(w: number, h: number, room = 0.9) {
    this.root.rotation.set(rad(this.peek.pitch), rad(this.view.yaw + this.peek.yaw), 0);
    this.root.position.y = this.hop;
    const half = rad(this.camera.fov) / 2, aspect = w / h;
    const dist = this.radius / Math.sin(half) * 1.2 / room / Math.min(1, aspect * 0.98);
    const p = rad(this.view.pitch);
    this.camera.aspect = aspect;
    this.camera.position.set(0, Math.sin(p) * dist, Math.cos(p) * dist);
    this.camera.lookAt(0, 0, 0);
    // 往上让一点，下面留给咔咔说话
    this.camera.setViewOffset(w, h, 0, h * 0.035, w, h);
    this.camera.updateProjectionMatrix();
    const floor = -(this.def?.dims[1] ?? 1) / 2 - 0.12, r = this.radius * (2.5 - Math.min(this.hop, 1) * 0.8);
    this.shadow.position.y = floor; this.shadow.scale.set(r, r, 1);
    this.scene.updateMatrixWorld(true);
  }

  /** 小手要点的位置：这一层朝着镜头的一块 */
  touchPoint(move: Move): Vector3 {
    const eye = this.camera.position;
    let best: Vector3 | null = null, d = Infinity;
    const add = (p: Vector3) => { const q = p.distanceTo(eye); if (q < d) { d = q; best = p; } };
    if (move.layer === 'all') {
      // 整个一起转：点要转到前面的那一面
      const n = { fromRight: [1, 0, 0], fromLeft: [-1, 0, 0], fromTop: [0, 1, 0], fromBelow: [0, -1, 0] }[move.id] ?? [0, 0, 1];
      return new Vector3(...n as [number, number, number]).multiplyScalar(0.5).applyMatrix4(this.spin.matrixWorld);
    }
    this.state.forEach((p: Piece) => { if (inLayer(p, move)) add(new Vector3(p.pos[0] * HALF, p.pos[1] * HALF, p.pos[2] * HALF + 0.5).applyMatrix4(this.spin.matrixWorld)); });
    return best ?? new Vector3();
  }
  /** 转动按钮放在这一层的外侧 */
  handlePoint(id: string, wide = false): Vector3 {
    const [dx, dy, dz] = this.def?.dims ?? [1, 1, 1];
    // 横屏时“楼上”的按钮放在左边，竖屏时放在顶上，都不挡住魔方
    if (id === 'up' && wide) return new Vector3(-dx / 2 - 0.75, dy / 4 + 0.1, 0.2).applyMatrix4(this.spin.matrixWorld);
    return (id === 'up' ? new Vector3(0, dy / 2 + 0.6 + dz * 0.2, 0) : new Vector3(dx / 2 + 0.75, -dy / 4, 0.2)).applyMatrix4(this.spin.matrixWorld);
  }
  pieceState(i: number) { return this.state[i]; }
}

const v = (a: Vec) => new Vector3(a[0], a[1], a[2]);
function rounded(size: number, r: number) {
  const s = size / 2, shape = new Shape();
  shape.moveTo(-s + r, -s); shape.lineTo(s - r, -s); shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r); shape.quadraticCurveTo(s, s, s - r, s); shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r); shape.lineTo(-s, -s + r); shape.quadraticCurveTo(-s, -s, -s + r, -s);
  const g = new ShapeGeometry(shape, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / size + 0.5, p.getY(i) / size + 0.5);
  return g;
}
