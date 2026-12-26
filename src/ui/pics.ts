/** 界面里的插图，全部是代码画的 SVG */
const INK = '#3a2145';
const R = (n: number) => Array.from({ length: n }, (_, i) => i);
type Pt = [number, number];
const pts = (a: Pt[]) => a.map(p => p.map(v => v.toFixed(1)).join()).join(' ');

/** 等角立体方块。colour(面, 横, 竖) 返回颜色 */
function iso(nx: number, ny: number, nz: number, s: number, cx: number, base: number, colour: (f: 't' | 'l' | 'r', i: number, j: number) => string, w = { x: R(nx).map(() => 1), y: R(ny).map(() => 1), z: R(nz).map(() => 1) }) {
  const sum = (a: number[]) => a.reduce((t, v) => t + v, 0), off = (a: number[], i: number) => sum(a.slice(0, i));
  const X = sum(w.x), Z = sum(w.z);
  const p = (x: number, y: number, z: number): Pt => [cx + (x - z - (X - Z) / 2) * s * 0.866, base + (x + z - X - Z) * s * 0.5 - y * s];
  const poly = (a: Pt[], c: string) => `<polygon points="${pts(a)}" fill="${c}"/>`;
  let out = '';
  for (const i of R(nx)) for (const k of R(nz)) { const x = off(w.x, i), z = off(w.z, k), y = sum(w.y), a = w.x[i], d = w.z[k]; out += poly([p(x, y, z), p(x + a, y, z), p(x + a, y, z + d), p(x, y, z + d)], colour('t', i, k)); }
  for (const i of R(nx)) for (const j of R(ny)) { const x = off(w.x, i), y = off(w.y, j), a = w.x[i], h = w.y[j]; out += poly([p(x, y, Z), p(x + a, y, Z), p(x + a, y + h, Z), p(x, y + h, Z)], colour('l', i, j)); }
  for (const k of R(nz)) for (const j of R(ny)) { const z = off(w.z, k), y = off(w.y, j), d = w.z[k], h = w.y[j]; out += poly([p(X, y, z), p(X, y, z + d), p(X, y + h, z + d), p(X, y + h, z)], colour('r', k, j)); }
  return `<g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round">${out}</g>`;
}
/** 高一点的图，上面多留一些地方 */
const BIG = '-9 -18 138 138';
const svg = (body: string, box = '0 0 120 120') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const faces = (t: string, l: string, r: string) => (f: 't' | 'l' | 'r') => ({ t, l, r })[f];
const classic = faces('#fff6e4', '#ff6b57', '#2b5fc4');
const G = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
const face2 = (x: number, y: number, k = 1) => `<g fill="${INK}"><circle cx="${x - 8 * k}" cy="${y}" r="${2.8 * k}"/><circle cx="${x + 8 * k}" cy="${y}" r="${2.8 * k}"/><path d="M${x - 5 * k} ${y + 5 * k}q${5 * k} ${5 * k} ${10 * k} 0" fill="none" stroke="${INK}" stroke-width="${2.4 * k}" stroke-linecap="round"/></g>`;

const penta = (cx: number, cy: number, r: number, turn = 0): Pt[] => R(5).map(i => [cx + r * Math.sin(turn + i * Math.PI * 0.4), cy - r * Math.cos(turn + i * Math.PI * 0.4)]);

export const PICS: Readonly<Record<string, string>> = {
  cubes: svg(iso(3, 3, 3, 21, 60, 116, classic), BIG),
  cuboids: svg(iso(2, 3, 1, 28, 60, 110, faces('#ffd02e', '#17a3b8', '#ff6b57')), BIG),
  food: svg(iso(3, 3, 3, 21, 60, 116, (f, _i, j) => (f === 't' || j === 2 ? '#f2a33a' : j === 1 ? '#c1442e' : '#4fae3f')), BIG),
  towers: svg(`<g ${G}><polygon points="60,14 10,102 110,102" fill="#ffd02e"/><path d="M35 58L85 58M35 58L60 102M85 58L60 102" fill="none"/><circle cx="60" cy="74" r="21" fill="#f0447c"/></g>${face2(60, 72)}`),
  corners: svg(`<g ${G}><rect x="14" y="14" width="92" height="92" rx="8" fill="#ff6b57"/><path d="M14 106Q14 14 106 14Q106 106 14 106Z" fill="#5cbf4a"/><path d="M24 96L92 28" fill="none"/></g>`),
  edges: svg(`<g ${G}><rect x="14" y="14" width="92" height="92" rx="8" fill="#fff6e4"/><path d="M14 14Q60 48 106 14Q72 60 106 106Q60 72 14 106Q48 60 14 14Z" fill="#2b5fc4"/><path d="M60 31V89M31 60H89" fill="none" stroke="#fff"/></g>`),
  dodeca: svg(`<g ${G}><polygon points="${pts(penta(60, 62, 52))}" fill="#17a3b8"/><polygon points="${pts(penta(60, 62, 24, Math.PI / 5))}" fill="#ffd02e"/>${R(5).map(i => { const a = penta(60, 62, 24, Math.PI / 5)[i], b = penta(60, 62, 46, Math.PI / 5 - 0.3)[i], c = penta(60, 62, 46, Math.PI / 5 + 0.3)[i]; return `<path d="M${a}L${b}M${a}L${c}" fill="none"/>`; }).join('')}</g>`),
  gems: svg(`<g ${G}><polygon points="60,8 106,60 60,112 14,60" fill="#f0447c"/><polygon points="60,8 106,60 60,74 14,60" fill="#ffd3e2"/><path d="M60 8V74V112M37 34L60 40L83 34M37 86L60 92L83 86" fill="none"/></g>`),
  shifters: svg(iso(3, 3, 3, 21, 60, 116, faces('#ffe08a', '#e0a92a', '#b9841a'), { x: [0.6, 1, 1.4], y: [1.35, 1, 0.65], z: [1.3, 1, 0.7] }), BIG),
  special: svg(`<g ${G}><path d="${R(12).map(i => { const a = i * Math.PI / 6, p = (r: number, d: number) => `${(60 + r * Math.cos(a + d)).toFixed(1)} ${(60 + r * Math.sin(a + d)).toFixed(1)}`; return `${i ? 'L' : 'M'}${p(40, -0.16)}L${p(52, -0.1)}L${p(52, 0.1)}L${p(40, 0.16)}`; }).join('')}Z" fill="#17a3b8"/><circle cx="60" cy="60" r="19" fill="#ffc93c"/></g>`),
  pictures: svg(iso(3, 3, 3, 21, 60, 116, faces('#fff', '#fff', '#fff6e4')) + `<g font-family="system-ui,sans-serif" font-weight="800" font-size="15" fill="${INK}" text-anchor="middle">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => `<text x="${33 + (i % 3) * 18}" y="${66 + Math.floor(i / 3) * 21 + (i % 3) * 10.5}">${n}</text>`).join('')}</g>`, BIG),
  beads: svg(`<g ${G}><circle cx="44" cy="60" r="32" fill="none" stroke-width="16" stroke="#fff6e4"/><circle cx="76" cy="60" r="32" fill="none" stroke-width="16" stroke="#fff6e4"/>${R(10).map(i => `<circle cx="${(44 + 32 * Math.cos(i * 0.628)).toFixed(1)}" cy="${(60 + 32 * Math.sin(i * 0.628)).toFixed(1)}" r="8" fill="${['#ff6b57', '#ffd02e'][i % 2]}"/>`).join('')}${R(10).map(i => `<circle cx="${(76 + 32 * Math.cos(i * 0.628 + 0.3)).toFixed(1)}" cy="${(60 + 32 * Math.sin(i * 0.628 + 0.3)).toFixed(1)}" r="8" fill="${['#2b5fc4', '#5cbf4a'][i % 2]}"/>`).join('')}</g>`),
  folding: svg(`<g ${G}>${R(6).map(i => `<polygon points="${i % 2 ? `${12 + i * 16},76 ${44 + i * 16},76 ${28 + i * 16},46` : `${12 + i * 16},46 ${44 + i * 16},46 ${28 + i * 16},76`}" fill="${['#5cbf4a', '#fff6e4'][i % 2]}"/>`).join('')}</g>`),
  virtual: svg(iso(3, 3, 3, 17, 60, 100, classic) + `<g fill="none" ${G}><path d="M24 28q-12 32 0 62M96 28q12 32 0 62"/><path d="M12 20q-18 40 0 78M108 20q18 40 0 78"/></g>`),
};

const icon = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  again: icon('<path d="M38 24A14 14 0 1 1 33 13M34 5V15H24"/>'),
  next: icon('<path d="M10 24H38M26 12L38 24L26 36"/>'),
  help: icon('<path d="M17 34Q10 29 10 20a14 14 0 0 1 28 0Q38 29 31 34ZM19 42H29"/>'),
  keys: icon('<rect x="6" y="12" width="36" height="25" rx="5"/><path d="M14 21h.1M24 21h.1M34 21h.1M16 29H32"/>'),
  mix: icon('<path d="M6 14H14L34 35H42M42 35L36 29M42 35L36 41M6 35H14L19 30M29 19L34 14H42M42 14L36 8M42 14L36 20" stroke-width="4"/>'),
  reset: icon('<path d="M24 6L41 15V33L24 42L7 33V15ZM7 15L24 24L41 15M24 24V42" stroke-width="4"/>'),
  back: icon('<path d="M38 24H10M22 12L10 24L22 36"/>'),
  close: icon('<path d="M12 12L36 36M36 12L12 36"/>'),
  play: icon('<path d="M16 9L38 24L16 39Z" fill="currentColor"/>'),
  pause: icon('<path d="M16 10V38M32 10V38" stroke-width="8"/>'),
  first: icon('<path d="M11 10V38M38 11L19 24L38 37Z" fill="currentColor"/>'),
  undo: icon('<path d="M10 18H30a10 10 0 0 1 0 20H18M18 9L9 18L18 27"/>'),
  done: icon('<path d="M9 25L20 36L40 13" stroke-width="6"/>'),
  sound: icon('<path d="M8 19V29H15L25 38V10L15 19ZM32 18Q37 24 32 30M37 12Q46 24 37 36" stroke-width="4"/>'),
  turn: icon('<path d="M8 26Q8 14 24 14Q40 14 40 24Q40 34 26 34M31 27L24 34L31 41" stroke-width="4"/>'),
  star: icon('<path d="M24 5L30 18L44 20L34 30L36 44L24 37L12 44L14 30L4 20L18 18Z" fill="currentColor" stroke-width="3"/>'),
  book: icon('<path d="M24 13Q16 7 6 9V37Q16 35 24 41Q32 35 42 37V9Q32 7 24 13V41" stroke-width="4"/>'),
  toys: icon('<path d="M24 5L40 14V33L24 43L8 33V14ZM8 14L24 23L40 14M24 23V43" stroke-width="4"/>'),
  folk: icon('<path d="M17 21a7 7 0 1 0 0-14a7 7 0 0 0 0 14ZM5 41Q5 27 17 27Q29 27 29 41ZM34 25a5 5 0 1 0 0-10a5 5 0 0 0 0 10M35 31Q43 32 43 41" stroke-width="4"/>'),
  mute: icon('<path d="M8 19V29H15L25 38V10L15 19ZM33 19L43 29M43 19L33 29" stroke-width="4"/>'),
};
export const HAND = `<svg viewBox="0 0 80 96" aria-hidden="true"><path d="M28 50V16a9 9 0 0 1 18 0V42l18 4q11 3 9 15l-4 21q-2 10-12 10H36q-7 0-11-6L9 65q-5-7 1-12 6-4 12 1z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M46 44V56M60 47V58" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></svg>`;
