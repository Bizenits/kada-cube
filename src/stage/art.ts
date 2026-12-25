/** 贴在魔方上的图案，全部用代码画。画布大小统一按 256 计算。 */
type Ctx = CanvasRenderingContext2D;

export const INK = '#3a2145';
const C = { bunny: '#ff8fb0', bear: '#b5733c', frog: '#5cbf4a', cat: '#f59a23', chick: '#ffd02e', pig: '#f7a6c4' } as Record<string, string>;
const BG = { bunny: '#c9f0ff', bear: '#ffe08a', frog: '#ffd3e2', cat: '#c7d8ff', chick: '#ff9d8a', pig: '#c9f2c0' } as Record<string, string>;
export const animalColours = C;

const dot = (g: Ctx, x: number, y: number, rx: number, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); };
function tile(g: Ctx, colour: string, r = 34) {
  g.fillStyle = colour; g.beginPath(); g.roundRect(4, 4, 248, 248, r); g.fill(); g.clip();
}
function eyes(g: Ctx, y: number, gap: number, r = 10) {
  g.fillStyle = INK; dot(g, 128 - gap, y, r, r * 1.15); dot(g, 128 + gap, y, r, r * 1.15);
  g.fillStyle = '#fff'; dot(g, 128 - gap + 3, y - 4, r * 0.35); dot(g, 128 + gap + 3, y - 4, r * 0.35);
}
function smile(g: Ctx, y: number, w: number) {
  g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
  g.arc(128, y - w * 0.5, w, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
}
function cheeks(g: Ctx, y: number, gap: number, colour = '#ff6f7d') { g.save(); g.globalAlpha *= 0.55; g.fillStyle = colour; dot(g, 128 - gap, y, 14, 10); dot(g, 128 + gap, y, 14, 10); g.restore(); }

/** 小动物的脸，中心约在 (128, 140) */
export function face(g: Ctx, a: string) {
  const c = C[a];
  g.fillStyle = c;
  if (a === 'bunny') {
    dot(g, 92, 66, 21, 58, -0.12); dot(g, 164, 66, 21, 58, 0.12);
    g.fillStyle = '#ffd6e2'; dot(g, 92, 70, 9, 40, -0.12); dot(g, 164, 70, 9, 40, 0.12);
  } else if (a === 'bear') {
    dot(g, 70, 82, 30); dot(g, 186, 82, 30); g.fillStyle = '#e8b27c'; dot(g, 70, 82, 15); dot(g, 186, 82, 15);
  } else if (a === 'frog') {
    dot(g, 82, 88, 33); dot(g, 174, 88, 33);
  } else if (a === 'cat' || a === 'pig') {
    const h = a === 'cat' ? 44 : 62;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 84, h); g.lineTo(128 + s * 84, 130); g.lineTo(128 + s * 24, 84); g.closePath(); g.fill(); }
  } else {
    for (const r of [-0.45, 0, 0.45]) dot(g, 128 + r * 34, 66, 8, 22, r);
  }
  g.fillStyle = c; dot(g, 128, 146, 84, 74);
  if (a === 'frog') {
    g.fillStyle = '#fff'; dot(g, 82, 86, 21); dot(g, 174, 86, 21); g.fillStyle = INK; dot(g, 84, 88, 11, 13); dot(g, 172, 88, 11, 13);
    cheeks(g, 152, 58); smile(g, 160, 36); return;
  }
  if (a === 'bear' || a === 'cat') { g.fillStyle = a === 'bear' ? '#f0cfa4' : '#fff0d8'; dot(g, 128, 172, 38, 30); }
  eyes(g, 136, 34);
  cheeks(g, 164, 58);
  if (a === 'chick') { g.fillStyle = '#f07818'; g.beginPath(); g.moveTo(108, 154); g.lineTo(148, 154); g.lineTo(128, 180); g.closePath(); g.fill(); return; }
  if (a === 'pig') { g.fillStyle = '#e8779f'; dot(g, 128, 164, 27, 20); g.fillStyle = INK; dot(g, 118, 164, 5, 7); dot(g, 138, 164, 5, 7); g.save(); g.translate(0, 26); smile(g, 172, 16); g.restore(); return; }
  g.fillStyle = INK; dot(g, 128, 158, 9, 7); smile(g, 176, 18);
  if (a === 'cat') { g.lineWidth = 5; for (const s of [-1, 1]) for (const y of [160, 174]) { g.beginPath(); g.moveTo(128 + s * 50, y); g.lineTo(128 + s * 80, y + (y - 167) * 0.7); g.stroke(); } }
}

/** 头：下巴一直画到下边，和楼下的身体接上 */
function head(g: Ctx, a: string) {
  g.fillStyle = C[a]; g.fillRect(92, 196, 72, 70);
  g.save(); g.translate(0, 8); face(g, a); g.restore();
}
function body(g: Ctx, a: string) {
  const c = C[a];
  g.fillStyle = c;
  g.fillRect(92, -10, 72, 60);
  dot(g, 50, 92, 20, 46, 0.5); dot(g, 206, 92, 20, 46, -0.5);
  dot(g, 128, 118, 74, 92);
  dot(g, 92, 214, 30, 22); dot(g, 164, 214, 30, 22);
  g.fillStyle = 'rgba(255,255,255,.72)'; dot(g, 128, 126, 44, 60);
  g.fillStyle = c;
  // 每只小动物肚子上的花纹不一样，不靠颜色也能认
  if (a === 'bunny') { dot(g, 128, 106, 9); dot(g, 112, 134, 9); dot(g, 144, 134, 9); }
  else if (a === 'bear') { for (const y of [100, 126, 152]) { g.beginPath(); g.roundRect(100, y - 6, 56, 12, 6); g.fill(); } }
  else if (a === 'frog') { g.beginPath(); g.moveTo(128, 90); g.lineTo(152, 126); g.lineTo(128, 162); g.lineTo(104, 126); g.closePath(); g.fill(); }
  else { g.beginPath(); g.moveTo(128, 158); g.bezierCurveTo(80, 124, 100, 88, 128, 110); g.bezierCurveTo(156, 88, 176, 124, 128, 158); g.fill(); }
}

/** 大图：512 的画布，每块取四分之一 */
function whale(g: Ctx) {
  g.fillStyle = '#ffb443'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#fff3c4'; dot(g, 410, 92, 52);
  g.fillStyle = '#17a3b8'; g.fillRect(0, 300, 512, 212);
  g.fillStyle = '#2b5fc4'; dot(g, 236, 300, 186, 138);
  g.beginPath(); g.moveTo(392, 300); g.quadraticCurveTo(470, 270, 440, 180); g.quadraticCurveTo(480, 210, 508, 178); g.quadraticCurveTo(520, 300, 400, 380); g.fill();
  g.save(); g.beginPath(); g.ellipse(236, 300, 186, 138, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = '#e8f3ff'; dot(g, 200, 430, 210, 92); g.restore();
  g.fillStyle = '#fff'; dot(g, 146, 278, 30); g.fillStyle = INK; dot(g, 140, 282, 17, 19); g.fillStyle = '#fff'; dot(g, 146, 274, 6);
  g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.arc(140, 322, 46, Math.PI * 0.12, Math.PI * 0.62); g.stroke();
  g.fillStyle = '#ff7d8c'; g.globalAlpha = 0.7; dot(g, 214, 330, 24, 16); g.globalAlpha = 1;
  g.strokeStyle = '#d9f4ff'; g.lineWidth = 20; g.beginPath(); g.moveTo(236, 160); g.quadraticCurveTo(236, 84, 180, 92); g.moveTo(236, 160); g.quadraticCurveTo(236, 84, 292, 92); g.stroke();
  g.fillStyle = '#0e8296'; for (let x = 0; x < 9; x++) dot(g, x * 64, 512, 40, 58);
}
function garden(g: Ctx) {
  g.fillStyle = '#d9f0a3'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#58a94a'; g.fillRect(240, 250, 32, 262); dot(g, 330, 400, 78, 34, -0.5); dot(g, 182, 430, 78, 34, 0.5);
  g.fillStyle = '#f0447c'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; dot(g, 256 + Math.cos(a) * 108, 200 + Math.sin(a) * 108, 62, 46, a); }
  g.fillStyle = '#ffd02e'; dot(g, 256, 200, 74);
  g.fillStyle = INK; dot(g, 230, 190, 10, 12); dot(g, 282, 190, 10, 12);
  g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(256, 206, 28, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
}

/** 画一张贴图。id 例如 face:cat、whale:01 */
export function drawArt(g: Ctx, id: string) {
  const [kind, arg] = id.split(':');
  g.save();
  if (kind === 'face') { tile(g, BG[arg]); g.translate(0, -8); face(g, arg); }
  else if (kind === 'head') { tile(g, BG[arg], 26); head(g, arg); }
  else if (kind === 'body') { tile(g, BG[arg], 26); body(g, arg); }
  else if (kind === 'roof') {
    tile(g, '#ff6b57'); g.lineCap = 'round';
    g.strokeStyle = '#fff'; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 62, Math.PI * 0.75, Math.PI * 2.1); g.stroke();
    // 箭头朝顺时针，和点楼上时转的方向一致
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(150, 142); g.lineTo(222, 158); g.lineTo(172, 204); g.closePath(); g.fill();
  } else if (kind === 'whale' || kind === 'garden') {
    tile(g, '#fff', 20);
    g.scale(1, 1); g.translate(-256 * Number(arg[0]), -256 * Number(arg[1]));
    (kind === 'whale' ? whale : garden)(g);
  } else if (kind === 'bun') {
    tile(g, '#f2a33a'); g.fillStyle = '#fff1c9';
    // 转四分之一圈，样子不变：楼上转来转去，面包还是一样的面包
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; dot(g, 128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82, 21, 13, a); } dot(g, 128, 128, 16);
  } else if (kind === 'lettuce') {
    tile(g, '#4fae3f'); g.strokeStyle = '#c9f09a'; g.lineWidth = 15; g.lineCap = 'round';
    for (const [r, deep] of [[82, 13], [36, 7]]) { g.beginPath(); for (let i = 0; i <= 96; i++) { const a = i * Math.PI / 48, q = r + deep * Math.cos(a * 8); g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.closePath(); g.stroke(); }
  }
  g.restore();
}
