/** 画应用图标和启动图：一个会笑的小方块。改了以后运行 node apps/icon.mjs */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';

const INK = '#1d2740', C = 0.866;
/** 画在 100×100 的格子里，中心在 50,50。大小 k 是方块的边长 */
function cube(g, k) {
  g.save(); g.translate(50, 50);
  const face = (a, b, c, d, colour, art) => { g.save(); g.transform(a, b, c, d, 0, 0); art(colour); g.restore(); };
  // 三个面的底色，先铺一层深色当边
  const hex = r => { g.beginPath(); [[0, -1], [C, -0.5], [C, 0.5], [0, 1], [-C, 0.5], [-C, -0.5]].forEach(([x, y], i) => (i ? g.lineTo(x * r, y * r) : g.moveTo(x * r, y * r))); g.closePath(); };
  g.fillStyle = INK; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = k * 0.16; hex(k); g.fill(); g.stroke();
  const cells = colour => { const gap = 0.045, w = 0.5 - gap * 1.5; g.fillStyle = colour; for (const x of [gap, 0.5 + gap / 2]) for (const y of [gap, 0.5 + gap / 2]) { g.beginPath(); g.roundRect(x * k, y * k, w * k, w * k, 0.09 * k); g.fill(); } };
  face(C, 0.5, -C, 0.5, '#ffd21f', c => { g.translate(-k, -k); cells(c); });
  face(C, -0.5, 0, 1, '#ff8a1f', cells);
  // 左前面是一张脸
  face(C, 0.5, 0, 1, '#2fae4d', c => {
    g.translate(-k, 0); g.fillStyle = c; g.beginPath(); g.roundRect(0.045 * k, 0.045 * k, 0.91 * k, 0.91 * k, 0.14 * k); g.fill();
    g.fillStyle = INK; for (const x of [0.32, 0.68]) { g.beginPath(); g.ellipse(x * k, 0.42 * k, 0.065 * k, 0.095 * k, 0, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; for (const x of [0.34, 0.7]) { g.beginPath(); g.arc(x * k, 0.385 * k, 0.026 * k, 0, 7); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 0.055 * k; g.lineCap = 'round'; g.beginPath(); g.arc(0.5 * k, 0.55 * k, 0.17 * k, 0.35, Math.PI - 0.35); g.stroke();
    g.fillStyle = 'rgba(255,120,120,.75)'; for (const x of [0.17, 0.83]) { g.beginPath(); g.arc(x * k, 0.6 * k, 0.065 * k, 0, 7); g.fill(); }
  });
  g.restore();
}
function draw(file, px, k, back) { const c = createCanvas(px, px), g = c.getContext('2d'); if (back) { g.fillStyle = back; g.fillRect(0, 0, px, px); } g.scale(px / 100, px / 100); cube(g, k); const at = new URL(file, import.meta.url); mkdirSync(new URL('.', at), { recursive: true }); writeFileSync(at, c.toBuffer('image/png')); }
const SKY = '#2563d9';
draw('ios/Kada/Assets.xcassets/AppIcon.appiconset/icon.png', 1024, 36, SKY);
draw('ios/Kada/Assets.xcassets/Launch.imageset/launch.png', 720, 40);
for (const [d, s] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) draw(`android/app/src/main/res/mipmap-${d}/ic_launcher_foreground.png`, 108 * s, 25);
