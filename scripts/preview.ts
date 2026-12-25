/**
 * 不开浏览器也能看魔方画面：用同一个场景、同一个镜头，把面片投影到普通画布上，存成 PNG。
 * 用来检查构图、贴图方向和提示位置。
 */
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { Mesh, type MeshLambertMaterial, Vector3, type Texture } from 'three';
import { CubeScene } from '../src/stage/scene.ts';

export const makeCanvas = (w: number, h: number) => createCanvas(w, h) as unknown as HTMLCanvasElement;
export function draw(s: CubeScene, w: number, h: number, g: SKRSContext2D, room = 1) {
  s.frame(w, h, room);
  s.camera.updateMatrixWorld(true);
  const sun = new Vector3(-2.5, 5, 4.5).normalize(), tris: { order: number; d: number; p: Vector3[]; uv: number[][]; mat: MeshLambertMaterial; light: number }[] = [];
  s.root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const ids = [0, 1, 2].map(k => (idx ? idx.getX(i + k) : i + k));
      const world = ids.map(k => new Vector3().fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld));
      const normal = new Vector3().crossVectors(world[1].clone().sub(world[0]), world[2].clone().sub(world[0])).normalize();
      const mid = world[0].clone().add(world[1]).add(world[2]).divideScalar(3), eye = s.camera.position.clone().sub(mid);
      if (normal.dot(eye) <= 0) continue;
      const p = world.map(q => { const c = q.clone().project(s.camera); return new Vector3((c.x + 1) / 2 * w, (1 - c.y) / 2 * h, 0); });
      const centre = new Vector3().setFromMatrixPosition(o.parent!.matrixWorld);
      tris.push({ order: centre.distanceTo(s.camera.position) * 10 - (o.userData.normal ? 1e-3 : 0), d: eye.length(), p, uv: ids.map(k => [uv.getX(k), 1 - uv.getY(k)]), mat: o.material as MeshLambertMaterial, light: Math.min(1, 0.68 + 0.42 * Math.max(0, normal.dot(sun))) });
    }
  });
  tris.sort((a, b) => b.order - a.order || b.d - a.d);
  for (const t of tris) {
    const [a, b, c] = t.p, map = t.mat.map as Texture | null;
    g.save(); g.beginPath();
    const m = a.clone().add(b).add(c).divideScalar(3);
    for (const [i, q] of [a, b, c].entries()) { const e = q.clone().sub(m), k = 1 + 0.7 / Math.max(e.length(), 0.7); g[i ? 'lineTo' : 'moveTo'](m.x + e.x * k, m.y + e.y * k); }
    g.closePath(); g.clip();
    if (map) {
      const W = 256, [u0, u1, u2] = t.uv.map(q => [q[0] * W, q[1] * W]);
      const den = (u1[0] - u0[0]) * (u2[1] - u0[1]) - (u2[0] - u0[0]) * (u1[1] - u0[1]);
      if (den) {
        const f = (p0: number, p1: number, p2: number) => { const x = ((p1 - p0) * (u2[1] - u0[1]) - (p2 - p0) * (u1[1] - u0[1])) / den, y = ((p2 - p0) * (u1[0] - u0[0]) - (p1 - p0) * (u2[0] - u0[0])) / den; return [x, y, p0 - x * u0[0] - y * u0[1]]; };
        const X = f(a.x, b.x, c.x), Y = f(a.y, b.y, c.y);
        g.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]); g.drawImage(map.image as never, 0, 0);
        g.globalAlpha = 1 - t.light; g.fillStyle = '#2a1030'; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, W, W);
      }
    } else {
      const k = t.mat.color, e = t.mat.emissive, ch = (x: number, y: number) => Math.round(255 * Math.min(1, Math.pow(Math.min(1, x * t.light * t.light + y), 1 / 2.2)));
      g.fillStyle = `rgb(${ch(k.r, e.r)},${ch(k.g, e.g)},${ch(k.b, e.b)})`; g.fill(); g.fillRect(0, 0, w, h);
    }
    g.restore();
  }
}
