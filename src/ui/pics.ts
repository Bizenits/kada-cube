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
  block: svg(iso(1, 1, 1, 52, 60, 112, faces('#ff9d8a', '#c9f0ff', '#ffe08a')) + `<g transform="translate(37 78)"><ellipse cx="-6" cy="-14" rx="4" ry="11" fill="#ff8fb0"/><ellipse cx="6" cy="-8" rx="4" ry="11" fill="#ff8fb0"/><circle r="14" cy="4" fill="#ff8fb0"/>${face2(0, 2, 0.75)}</g>`),
  tower: svg(iso(1, 2, 1, 40, 60, 114, (f, _i, j) => (f === 't' ? '#ff6b57' : f === 'l' ? (j ? '#c9f0ff' : '#ffd3e2') : j ? '#ffe08a' : '#c7d8ff')) + `<circle cx="43" cy="48" r="12" fill="#ff8fb0"/>${face2(43, 46, 0.7)}<ellipse cx="43" cy="86" rx="11" ry="14" fill="#5cbf4a"/>`, BIG),
  pie: svg(iso(2, 2, 1, 32, 56, 108, (f, i, j) => (f === 'l' ? (j ? (i ? '#ffb443' : '#ffb443') : '#17a3b8') : '#fff6e4')) + `<path d="M14 66q24-22 40 6l0 22q-32-6-40-28z" fill="#2b5fc4" stroke="${INK}" stroke-width="2.5"/><circle cx="28" cy="68" r="3.4" fill="#fff"/><circle cx="28" cy="68" r="1.8" fill="${INK}"/>`, BIG),
  burger: svg(iso(2, 2, 2, 29, 60, 114, (_f, _i, j) => (_f === 't' || j ? '#f2a33a' : '#4fae3f')) + `<g fill="#fff1c9">${[[30, 60], [42, 72], [48, 58], [76, 66], [88, 56], [60, 28], [46, 34], [74, 34], [60, 42]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="3.4"/>`).join('')}</g>`, BIG),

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

/** 带路的小方块咔咔。mood：醒着、说话、睡着 */
export function kada(mood: 'awake' | 'sleep' = 'awake') {
  const eyes = mood === 'sleep'
    ? `<path d="M34 62q8 8 16 0M70 62q8 8 16 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    : `<g class="blink"><ellipse cx="43" cy="60" rx="7" ry="9" fill="${INK}"/><ellipse cx="78" cy="60" rx="7" ry="9" fill="${INK}"/><circle cx="46" cy="56" r="2.6" fill="#fff"/><circle cx="81" cy="56" r="2.6" fill="#fff"/></g>`;
  const mouth = mood === 'sleep' ? `<ellipse cx="60" cy="84" rx="7" ry="9" fill="${INK}"/>` : `<path class="mouth" d="M46 78q14 18 30 0z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  return svg(`<ellipse cx="60" cy="116" rx="42" ry="5" fill="${INK}" opacity=".18"/><path d="M24 26L38 12H108L96 26Z" fill="#8ff0dc"/><path d="M96 26L108 12V88L96 104Z" fill="#0b7f78"/><rect x="14" y="26" width="84" height="82" rx="14" fill="#17b3a4"/><rect x="14" y="26" width="84" height="82" rx="14" fill="none" stroke="${INK}" stroke-width="4"/><path d="M26 27L39 13Q41 11 44 11H104Q109 11 109 16V84Q109 87 107 89L97 101" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="28" cy="78" r="7" fill="#ff8f8a"/><circle cx="90" cy="78" r="6" fill="#ff8f8a"/>${eyes}${mouth}`);
}

const icon = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  home: icon('<path d="M7 24L24 9L41 24M12 21V39H36V21"/>'),
  again: icon('<path d="M38 24A14 14 0 1 1 33 13M34 5V15H24"/>'),
  next: icon('<path d="M10 24H38M26 12L38 24L26 36"/>'),
  help: icon('<path d="M17 34Q10 29 10 20a14 14 0 0 1 28 0Q38 29 31 34ZM19 42H29"/>'),
  keys: icon('<rect x="6" y="12" width="36" height="25" rx="5"/><path d="M14 21h.1M24 21h.1M34 21h.1M16 29H32"/>'),
  mix: icon('<path d="M6 14H14L34 35H42M42 35L36 29M42 35L36 41M6 35H14L19 30M29 19L34 14H42M42 14L36 8M42 14L36 20" stroke-width="4"/>'),
  reset: icon('<path d="M24 6L41 15V33L24 42L7 33V15ZM7 15L24 24L41 15M24 24V42" stroke-width="4"/>'),
  back: icon('<path d="M38 24H10M22 12L10 24L22 36"/>'),
  real: icon('<path d="M14 6H34V24H14ZM24 6V24M14 15H34" stroke-width="4"/><path d="M6 31Q14 28 20 33H30Q33 37 28 39H20M28 39L40 32Q44 34 41 38L30 45H16L6 41" stroke-width="4"/>'),
  lock: icon('<rect x="10" y="22" width="28" height="20" rx="4"/><path d="M16 22V15a8 8 0 0 1 16 0V22"/>'),
  free: icon('<circle cx="24" cy="24" r="17"/><path d="M20 16L32 24L20 32Z" fill="currentColor"/>'),
  eye: icon('<path d="M5 24Q24 5 43 24Q24 43 5 24Z"/><circle cx="24" cy="24" r="5" fill="currentColor"/>'),
  parent: icon('<circle cx="24" cy="15" r="7"/><path d="M9 41Q11 27 24 27T39 41"/>'),
  close: icon('<path d="M12 12L36 36M36 12L12 36"/>'),
  book: icon('<path d="M24 12Q16 7 6 9V37Q16 35 24 40Q32 35 42 37V9Q32 7 24 12ZM24 12V40"/>'),
  up: icon('<path d="M37 17C34 11 14 11 9 20C5 29 16 36 28 34"/><path d="M27 26L36 33L27 42"/>'),
  side: icon('<path d="M17 37C11 34 11 14 20 9C29 5 36 16 34 28"/><path d="M26 27L33 36L42 27"/>'),
  look: icon('<path d="M5 24Q24 5 43 24Q24 43 5 24Z"/><circle cx="24" cy="24" r="4" fill="currentColor"/>'),
  follow: icon('<path d="M18 26V11a4 4 0 0 1 8 0V23L35 25Q40 27 38 33L35 42H20L11 31Q10 26 15 27Z"/>'),
  link: icon('<circle cx="11" cy="24" r="6"/><circle cx="37" cy="24" r="6"/><path d="M17 24H31"/>'),
  solo: icon('<path d="M24 6L29.5 17.5L42 19L33 28L35 41L24 35L13 41L15 28L6 19L18.5 17.5Z"/>'),
};
export const HAND = `<svg viewBox="0 0 80 96" aria-hidden="true"><path d="M28 50V16a9 9 0 0 1 18 0V42l18 4q11 3 9 15l-4 21q-2 10-12 10H36q-7 0-11-6L9 65q-5-7 1-12 6-4 12 1z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M46 44V56M60 47V58" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></svg>`;
