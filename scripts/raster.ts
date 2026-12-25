/** 不开浏览器看画面：用同一个场景和镜头，自己算深度，把三角形画成图。 */
import { createCanvas } from '@napi-rs/canvas';
import { Mesh, Vector3, type BufferAttribute, type Camera, type Color, type Object3D } from 'three';

export function raster(root: Object3D, camera: Camera, W: number, H: number, ss = 2) {
  const w = W * ss, h = H * ss, z = new Float32Array(w * h).fill(Infinity), c = createCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), px = img.data;
  camera.updateMatrixWorld(true);
  const sun = new Vector3(-2.5, 5, 4.5).normalize(), enc = (x: number) => 255 * Math.pow(Math.min(1, Math.max(0, x)), 1 / 2.2);
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    for (let q: Object3D | null = o; q; q = q.parent) if (!q.visible) return;
    const geo = o.geometry, pos = geo.attributes.position as BufferAttribute, col = geo.attributes.color as BufferAttribute | undefined, idx = geo.index, mat = o.material as { color: Color; emissive?: Color; type: string; map?: unknown };
    if (mat.map || !pos) return;
    const n = idx ? idx.count : pos.count, lit = mat.type === 'MeshLambertMaterial';
    for (let i = 0; i < n; i += 3) {
      const ids = [0, 1, 2].map(k => (idx ? idx.getX(i + k) : i + k));
      const v = ids.map(k => new Vector3().fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld));
      const N = new Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
      if (lit && N.dot(camera.position.clone().sub(v[0])) <= 0) continue;
      const s = v.map(q => { const p = q.clone().project(camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h, p.z]; });
      const light = lit ? Math.min(1.15, (2.2 + 1.4 * Math.max(0, N.dot(sun))) / Math.PI) : 1;
      const base = col ? [col.getX(ids[0]) * mat.color.r, col.getY(ids[0]) * mat.color.g, col.getZ(ids[0]) * mat.color.b] : [mat.color.r, mat.color.g, mat.color.b], e = mat.emissive;
      const rgb = [enc(base[0] * light + (e?.r ?? 0)), enc(base[1] * light + (e?.g ?? 0)), enc(base[2] * light + (e?.b ?? 0))];
      const [a, b, d] = s, den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], d[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const l = ((b[1] - d[1]) * (x + 0.5 - d[0]) + (d[0] - b[0]) * (y + 0.5 - d[1])) / den, m = ((d[1] - a[1]) * (x + 0.5 - d[0]) + (a[0] - d[0]) * (y + 0.5 - d[1])) / den, k = 1 - l - m;
        if (l < -1e-4 || m < -1e-4 || k < -1e-4) continue;
        const Z = l * a[2] + m * b[2] + k * d[2], p = y * w + x; if (Z > z[p]) continue;
        z[p] = Z; px[p * 4] = rgb[0]; px[p * 4 + 1] = rgb[1]; px[p * 4 + 2] = rgb[2]; px[p * 4 + 3] = 255;
      }
    }
  });
  g.putImageData(img, 0, 0);
  const out = createCanvas(W, H), t = out.getContext('2d'); t.imageSmoothingEnabled = true; t.drawImage(c, 0, 0, W, H); return out;
}
