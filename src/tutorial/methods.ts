import { dot, type Poly, type State, type V3 } from '../poly/engine.ts';
import { MEGA, poly } from '../poly/puzzles.ts';
import { act, count, each, homeOk, look, type Act, type Chapter, type View } from './plan.ts';

const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
const Y = each("y y' y2"), Ut = each("U U' U2");
const cellsOf = (p: Poly, f: (c: V3, kind: string) => boolean) => p.cells.flatMap((c, i) => (f(c.c, c.kind) ? [i] : []));
/** 块待在自己的位置上（可以扭着） */
const placed = (v: View, c: number) => v.p.pos[c * v.p.n + v.s[c]] === v.p.pos[c * v.p.n + v.f];
/** 这一块原来朝 d 的那面，现在朝上 */
const facesUp = (p: Poly, s: State, c: number, d: V3) => dot(p.group[s[c]][1], d) > 0.99;
/** 最后一步：右前上角的块唱两遍或四遍扭正，再转楼上，换下一块 */
const twistAll = (corners: readonly number[], turns = 4, song = SONG.twist) => (p: Poly, s: State): Act[] => {
  const out: Act[] = []; let skip = 0;
  const lift = () => { if (skip % turns) out.push(act((turns === 4 ? ['', 'U', 'U2', "U'"] : ['', 'U', 'U2', "U2'", "U'"])[skip % turns])); skip = 0; };
  const spot = p.pos[corners.find(q => { const c = p.cells[q].c; return c[0] > 0.1 && c[2] > 0.1; })! * p.n];
  for (let i = 0; i < turns; i++) {
    const c = corners.find(q => p.pos[q * p.n + s[q]] === spot)!;
    if (!facesUp(p, s, c, UP)) lift();
    while (!facesUp(p, s, c, UP)) for (let j = 0; j < 2; j++) { out.push(act(song, 'twist')); s = p.run(s, out[out.length - 1].seq); }
    s = p.apply(s, 'U'); skip++;
  }
  lift();
  return out;
};
const homes = (cells: readonly number[]) => (v: View) => cells.filter(c => homeOk(v, c));
const odd = (v: View, cells: readonly number[]) => {
  const at = cells.map(c => cells.findIndex(q => v.p.pos[c * v.p.n + v.s[c]] === v.p.pos[q * v.p.n + v.f]));
  let n = 0; at.forEach((a, i) => { for (let j = 0; j < i; j++) if (at[j] > a) n++; }); return n % 2 === 1;
};

// ---- 二阶、三阶、镜面、四阶共用的“全家回家”走法 ----
export const SONG = {
  up: "R U R' U'", dadR: "U R U' R' U' F' U F", dadL: "U' L' U L U F U' F'", flower: "F R U R' U' F'",
  fish: "R U R' U R U2 R'", swap: "U R U' L' U R' U' L", twist: "R' D' R D",
};
function family(id: string): Chapter[] {
  const p = poly(id), N = id === 'cube4' ? 4 : 3;
  const lim = N / 2 - 1;
  // 四阶的棱由两小块拼成，要一起算
  const groups = (f: (c: V3) => boolean) => {
    const out = new Map<string, number[]>();
    for (const i of cellsOf(p, (c, k) => k === 'edge' && f(c))) { const k = p.cells[i].c.map(x => (Math.abs(x) > lim ? Math.sign(x) : 0)).join(); out.set(k, [...(out.get(k) ?? []), i]); }
    return [...out.values()];
  };
  const low = (c: V3) => c[1] < -lim, high = (c: V3) => c[1] > lim;
  const moms = groups(low), dads = groups(c => !low(c) && !high(c)), topE = groups(high);
  const babies = cellsOf(p, (c, k) => k === 'corner' && low(c)), topC = cellsOf(p, (c, k) => k === 'corner' && high(c));
  const ok = (v: View, g: readonly number[]) => g.every(q => homeOk(v, q));
  const flower = (v: View, g: readonly number[]) => facesUp(v.p, v.s, g[0], DOWN);
  const eo = (v: View) => count(topE, g => facesUp(p, v.s, g[0], UP));
  const four = N === 4;
  const list: Chapter[] = [
    { id: 'daisy', total: 4, fresh: true, mine: [...moms.flat(), ...p.centres], who: v => moms.filter(g => ok(v, g) || flower(v, g)).flat(), score: v => count(moms, g => ok(v, g) || flower(v, g)), acts: [...Ut, ...each("F F' F2 R R' L L' D D'"), ...Y], cells: [...moms.map(g => g[0]), ...p.centres.slice(0, 6)] },
    { id: 'moms', total: 4, mine: moms.flat(), who: v => moms.filter(g => ok(v, g)).flat(), score: v => count(moms, g => ok(v, g)), acts: [...Ut, ...Y, act('F2')] },
    { id: 'babies', total: 4, mine: babies, who: homes(babies), score: v => count(babies, c => homeOk(v, c)), acts: [...Ut, ...Y, act(SONG.up, 'up')], cells: [...moms.flat(), ...babies, ...p.centres] },
    { id: 'dads', total: 4, mine: dads.flat(), who: v => dads.filter(g => ok(v, g)).flat(), score: v => count(dads, g => ok(v, g)), acts: [...Ut, ...Y, act(SONG.dadR, 'dadR'), act(SONG.dadL, 'dadL')], cells: [...moms.flat(), ...babies, ...dads.flat(), ...p.centres] },
    { id: 'cross', total: 3, mine: [], only: { cells: topE.flat(), colour: 0 }, score: v => { const n = eo(v); return n % 2 ? 0 : 1 + n / 2; }, acts: [...Ut, act(SONG.flower, 'flower'), ...(four ? [act(OLL_PARITY, 'parity1')] : [])] },
    { id: 'match', total: 1, mine: topE.flat(), score: v => (topE.every(g => ok(v, g)) ? 1 : 0), acts: [...Ut, ...Y, act(SONG.fish, 'fish')], cells: [...topE.flat(), ...moms.flat(), ...p.centres] },
    { id: 'swap', total: 3, mine: topC, who: v => topC.filter(c => placed(v, c)), score: v => { if (odd(v, topC)) return 0; const n = count(topC, c => placed(v, c)); return n === 4 ? 3 : n ? 2 : 1; }, acts: [...Y, act(SONG.swap, 'swap'), ...(four ? [...Ut, act(SONG.fish, 'fish'), act(PLL_PARITY, 'parity2')] : [])] },
    { id: 'twist', total: 1, mine: topC, score: v => (topC.every(c => homeOk(v, c)) ? 1 : 0), acts: [act(SONG.twist, 'twist')], direct: twistAll(topC) },
  ];
  return list;
}
const OLL_PARITY = "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'";
const PLL_PARITY = 'Rw2 R2 U2 Rw2 R2 Uw2 Rw2 R2 Uw2';

function cube2(): Chapter[] {
  const p = poly('cube2'), babies = cellsOf(p, c => c[1] < 0), topC = cellsOf(p, c => c[1] > 0);
  const seat = (v: View) => v.p.group[v.f][1][1] > 0.99;
  return [
    { id: 'seat', total: 1, mine: p.frameCells, score: v => (seat(v) ? 1 : 0), acts: each("x x' x2 y y' y2 z z'"), cells: babies },
    { id: 'babies', total: 4, mine: babies, who: homes(babies), score: v => count(babies, c => homeOk(v, c)), acts: [...Ut, ...Y, act(SONG.up, 'up')], cells: babies },
    { id: 'swap', total: 1, mine: topC, score: v => (topC.every(c => placed(v, c)) ? 1 : 0), acts: [...Ut, ...Y, act(SONG.swap, 'swap')] },
    { id: 'twist', total: 1, mine: topC, score: v => (topC.every(c => homeOk(v, c)) ? 1 : 0), acts: [act(SONG.twist, 'twist')], direct: twistAll(topC) },
  ];
}
/** 小花那一课要求四个白色妈妈都在楼顶，这样和图上一模一样 */
export function daisyOnly(): Chapter[] {
  const p = poly('cube3'), [d] = method('cube3'), white = cellsOf(p, (c, k) => k === 'edge' && c[1] < -0.5);
  return [{ ...d, mine: p.centres, only: { cells: white, colour: 1 }, score: v => count(white, q => facesUp(v.p, v.s, q, DOWN)), who: v => white.filter(q => facesUp(v.p, v.s, q, DOWN)) }];
}
/** 3-6 岁的小魔方：转法很少，直接找最短的走法 */
function tiny(id: string, acts: string): Chapter[] {
  const p = poly(id), mine = p.cells.map((_, i) => i);
  return [{ id: 'all', total: 1, mine, score: v => (p.solved(v.s) ? 1 : 0), acts: each(acts) }];
}

const all = (p: Poly) => (v: View) => count(p.cells.map((_, i) => i), q => homeOk(v, q));
function brick(): Chapter[] {
  const p = poly('brick');
  return [{ id: 'flip', total: p.P, mine: p.cells.map((_, i) => i), score: v => (all(p)(v) === p.P ? p.P : 0), acts: each('U D R') }];
}
/** 圆珠魔塔和枫叶：尖角是家，只会原地转；宝宝会搬家 */
function bead(): Chapter[] {
  const p = poly('bead'), homeC = cellsOf(p, (_, k) => k === 'corner'), kids = cellsOf(p, (_, k) => k === 'bead');
  return [
    { id: 'turn', total: 4, mine: homeC, who: v => homeC.filter(c => v.s[c] === v.f), score: v => count(homeC, c => v.s[c] === v.f), acts: 'ULRB'.split('').flatMap(k => each(`${k} ${k}'`)), cells: homeC },
    { id: 'kids', total: 4, mine: kids, who: homes(kids), score: v => count(kids, c => homeOk(v, c)), acts: [...each("y y'"), act(SONG.up, 'up')] },
  ];
}
function ivy(): Chapter[] {
  const p = poly('ivy'), homeC = cellsOf(p, (_, k) => k === 'corner'), leaves = cellsOf(p, (_, k) => k === 'leaf'), songs: Act[] = [];
  for (const a of 'RLUB') for (const b of 'RLUB') if (a !== b) songs.push(act(`${a} ${b} ${a}' ${b}'`, 'pairs'));
  return [
    { id: 'turn', total: 4, mine: homeC, who: v => homeC.filter(c => v.s[c] === 0), score: v => count(homeC, c => v.s[c] === 0), acts: 'RLUB'.split('').flatMap(k => each(`${k} ${k}'`)), cells: homeC },
    { id: 'leaves', total: 1, mine: leaves, who: homes(leaves), score: v => (leaves.every(c => homeOk(v, c)) ? 1 : 0), acts: songs },
  ];
}
function pyraminx(): Chapter[] {
  const p = poly('pyraminx'), low = (c: V3) => c[1] < -0.3;
  const tips = cellsOf(p, (_, k) => k === 'tip'), axial = cellsOf(p, (_, k) => k === 'axial'), edges = cellsOf(p, (_, k) => k === 'edge');
  const floor = edges.filter(e => low(p.cells[e].c)), y = each("y y'"), u = each("U U'");
  // 小帽子和它下面那块连在一起，所以先看两者对不对得上，再一起转正
  const hat = (v: View, t: number) => v.s[t] === v.s[axial.find(a => v.p.pos[a * v.p.n] !== undefined && dot(p.cells[a].c, p.cells[t].c) > 1)!];
  return [
    { id: 'hats', total: 4, mine: [...tips, ...axial], score: v => count(tips, t => hat(v, t)), acts: each("u u' l l' r r' b b'"), cells: [...tips, ...axial] },
    { id: 'turn', total: 4, mine: axial, who: v => axial.filter(a => v.s[a] === v.f), score: v => count(axial, a => v.s[a] === v.f), acts: [...u, ...each("L L' R R' B B'")], cells: axial },
    { id: 'floor', total: 3, mine: floor, who: homes(floor), score: v => count(floor, e => homeOk(v, e)), acts: [...u, ...y, act("R U' R'", 'right'), act("L' U L", 'left')], cells: [...axial, ...floor] },
    { id: 'roof', total: 1, mine: edges, score: v => (p.solved(v.s) ? 1 : 0), acts: [...u, ...y, act("R' U' R U' R' U' R", 'round'), act("R' L R L' U L' U' L", 'flip')] },
  ];
}
/** 汉堡：同一层的块都一样，不用管朝向 */
function burger3(): Chapter[] {
  const p = poly('burger3'), part = (kind: string, y: number) => cellsOf(p, (c, k) => k === kind && Math.round(c[1]) === y);
  const at = (cells: readonly number[], want: readonly number[]) => (v: View) => { const spots = new Set(want.map(q => p.pos[q * p.n + v.f])); return count(cells, c => spots.has(p.pos[c * p.n + v.s[c]])); };
  const here = (cells: readonly number[]) => (v: View) => { const spots = new Set(cells.map(q => p.pos[q * p.n + v.f])); return cells.filter(x => spots.has(p.pos[x * p.n + v.s[x]])); };
  const e = part('edge', -1), c = part('corner', -1), m = part('edge', 0);
  return [
    { id: 'edges', total: 4, mine: [...e, ...p.centres], who: here(e), score: at(e, e), acts: [...Ut, ...Y, ...each("F F' F2 R R' R2")], cells: e },
    { id: 'corners', total: 4, mine: c, who: here(c), score: at(c, c), acts: [...Ut, ...Y, act("R U R'", 'lift')], cells: [...e, ...c] },
    { id: 'filling', total: 4, mine: p.cells.map((_, i) => i), who: here(m), score: at(m, m), acts: [...Ut, ...Y, act("R F' U' R' F", 'fill')], cells: [...e, ...c, ...m] },
  ];
}
function cube4(): Chapter[] {
  const p = poly('cube4'), centre = (d: V3) => p.centres.filter(c => dot(p.cells[c].c, d) > 1.2);
  // 中心块不分彼此，只看这种颜色有几块待在这一面
  const on = (v: View, home: V3, now: V3) => count(centre(home), c => dot(now, p.cells[c].c) !== 99 && facesUpTo(p, v.s, c, home, now));
  const best = (v: View) => Math.max(on(v, DOWN, UP), on(v, DOWN, DOWN));
  const wide = each("Rw Rw' Rw2 Lw Lw'"), face = each("F F' F2 R R' L L'");
  const whites = centre(DOWN), yellows = centre(UP), side = p.centres.filter(c => Math.abs(p.cells[c].c[1]) < 1.2);
  const wings = cellsOf(p, (_, k) => k === 'edge');
  // 每小块棱都有一个搭档，两块贴在一起才算一对
  const mate = new Map<number, number>();
  for (const a of wings) for (const b of wings) if (a !== b && p.cells[a].slot!.every((x, i) => x === p.cells[b].slot![i] || Math.abs(x) < 1)) mate.set(a, b);
  const partner = new Map<number, number>();
  for (const [a, b] of mate) for (let r = 0; r < p.n; r++) partner.set(p.home(a, r), p.home(b, r));
  const pairs = (v: View) => count(wings, w => v.has(partner.get(v.app(w))!)) / 2;
  // 先挑一小块留在左前边，用别的面把它的搭档带到右前边，再唱儿歌
  const setup = [...Y, ...Ut, ...face, ...each("D D' D2 R2 L2")], songs = [act("Uw' R U R' F R' F' R Uw", 'pair'), act("Uw' R F' U R' F Uw", 'pair2')];
  const joined = (a: number, ga: number, b: number, gb: number) => partner.get(p.app[a * p.n + ga]) === p.app[b * p.n + gb];
  const joinPairs = (_: Poly, s: State): Act[] => {
    const v = look(p, s), now = pairs(v), loose = wings.filter(w => !v.has(partner.get(v.app(w))!)), before = [...chaptersBefore];
    let best: Act[] | null = null, top = 99;
    for (const a of loose) {
      const b = mate.get(a)!;
      if (b < a) continue;
      const buckets: { a: number; b: number; path: Act[] }[][] = [[{ a: s[a], b: s[b], path: [] }]], seen = new Set<number>();
      for (let c = 0; c + 2 < top && c < buckets.length; c++) for (const x of buckets[c] ?? []) {
        const k = x.a * p.n + x.b; if (seen.has(k)) continue; seen.add(k);
        for (const g of songs) if (c + 2 < top && joined(a, p.one(a, x.a, g.seq), b, p.one(b, x.b, g.seq))) {
          const path = [...x.path, g], end = look(p, p.run(s, path.flatMap(q => [...q.seq])));
          if (pairs(end) > now && before.every(q => q(end))) { best = path; top = c + 2; }
        }
        for (const t of setup) (buckets[c + 1] ??= []).push({ a: p.one(a, x.a, t.seq), b: p.one(b, x.b, t.seq), path: [...x.path, t] });
      }
    }
    if (!best) throw new Error('四阶的棱配不成对');
    return best;
  };
  const chaptersBefore = [(v: View) => on(v, DOWN, DOWN) === 4, (v: View) => on(v, UP, UP) === 4, (v: View) => sideScore(p, v, side) === 16];
  const rows = (v: View) => sideScore(p, v, side);
  return [
    { id: 'white', total: 4, mine: whites, score: best, acts: [...Ut, ...Y, ...each('F F2 R R2'), act('F\''), act("R'"), act("L'"), act('L'), ...wide], cells: whites, top: v => on(v, DOWN, UP) === 4 },
    { id: 'yellow', total: 4, mine: yellows, score: v => (on(v, DOWN, DOWN) === 4 ? on(v, UP, UP) : 0), acts: [act('x2'), ...Ut, ...Y, ...each("F F' F2"), act("Rw U Rw'"), act("Rw U' Rw'"), act("Rw U2 Rw'"), act("Lw' U Lw"), act("Lw' U' Lw"), act("Lw' U2 Lw")], cells: [...whites, ...yellows] },
    { id: 'sides', total: 16, mine: side, score: rows, acts: [...Y, ...each("Uw Uw' F F' F2"), ...["Uw F Uw'", "Uw F' Uw'", "Uw F2 Uw'", "Uw' F Uw", "Uw' F' Uw", "Uw' F2 Uw", 'Uw2 F Uw2', 'Uw2 F2 Uw2'].map(x => act(x, 'lend'))], cells: p.centres },
    { id: 'pairs', total: 12, mine: wings, score: pairs, acts: [...Y, ...Ut, ...face, ...each('D D\' D2 R2 L2 B B\' B2 x z'), act("Uw' R U R' F R' F' R Uw", 'pair'), act("Uw' R F' U R' F Uw", 'pair2')], direct: joinPairs },
    ...family('cube4'),
  ];
}
/** 块上原来朝 home 的那面，现在朝 now */
const facesUpTo = (p: Poly, s: State, c: number, home: V3, now: V3) => { const g = p.group[s[c]]; return now[0] * dot(g[0], home) + now[1] * dot(g[1], home) + now[2] * dot(g[2], home) > 0.99; };
/** 四个侧面：颜色的前后顺序固定，数一数有几小块已经在对的一面 */
function sideScore(p: Poly, v: View, side: readonly number[]): number {
  const dirs: V3[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  const homes = dirs.map(d => side.filter(c => dot(p.cells[c].c, d) > 1.2));
  let best = 0;
  for (let r = 0; r < 4; r++) { let n = 0; for (let i = 0; i < 4; i++) for (const c of homes[i]) if (facesUpTo(p, v.s, c, dirs[i], dirs[(i + r) % 4])) n++; best = Math.max(best, n); }
  return best;
}
function skewb(song: string): Chapter[] {
  const p = poly('skewb'), low = cellsOf(p, (c, k) => k === 'corner' && c[1] < 0), top = cellsOf(p, (c, k) => k === 'corner' && c[1] > 0), mid = cellsOf(p, (_, k) => k === 'center');
  const white = mid.find(c => p.cells[c].c[1] < -0.5)!;
  return [
    { id: 'seat', total: 1, mine: p.frameCells, score: v => (p.group[v.f][1][1] > 0.99 ? 1 : 0), acts: each("x x' x2 y y' y2 z z'"), cells: low },
    { id: 'floor', total: 5, mine: [...low, white], who: homes([...low, white]), score: v => count([...low, white], c => homeOk(v, c)), acts: each("F F' r r' l l' f f'"), cells: [...low, white], first: (_, s) => (s[low.find(c => p.cells[c].c[0] < 0 && p.cells[c].c[2] < 0)!] ? Y.find(a => p.frame(p.run(s, a.seq)) === 0)! : null) },
    { id: 'roof', total: 1, mine: top, who: homes(top), score: v => (top.every(c => homeOk(v, c)) ? 1 : 0), acts: [...Y, act(song, 'sledge')], cells: [...low, white, ...top] },
    { id: 'faces', total: 1, mine: mid, score: v => (mid.every(c => homeOk(v, c)) ? 1 : 0), acts: [...Y, act(song, 'sledge')] },
  ];
}
/**
 * 一块一块放：先让开，放进去，再合上（A B A'，或者再加 B'）。
 * 只挑不会碰坏已经放好的块的走法，所以只要跟着一块走就行。
 */
function insert(p: Poly, order: readonly number[], done: readonly number[]): Pick<Chapter, 'score' | 'acts' | 'direct'> {
  const names = ['U', 'F', 'R', 'L'], marks = ['', "'", '2', "2'"], back: Record<string, string> = { '': "'", "'": '', '2': "2'", "2'": '2' };
  const cand: Act[] = names.flatMap(a => marks.map(m => act(a + m)));
  const wide = [...names, 'DR', 'DL'];
  for (const a of wide) for (const m of marks) for (const b of wide) if (a !== b) for (const n of marks) {
    cand.push(act(`${a}${m} ${b}${n} ${a}${back[m]}`, 'door'), act(`${a}${m} ${b}${n} ${a}${back[m]} ${b}${back[n]}`, 'hug'));
  }
  // 两次“抱一抱”连起来，用来放最难放的那一块。平时用不到，要用时才列出来
  const long = () => {
    const out: Act[] = [];
    for (const a of wide) for (const m of marks) for (const b of wide) for (const c of wide) if (a !== b && a !== c && b !== c) for (const n of marks) for (const r of marks) {
      out.push(act(`${a}${m} ${b}${n} ${a}${back[m]} ${b}${back[n]} ${a}${back[m]} ${c}${r} ${a}${m} ${c}${back[r]}`, 'dadR'));
    }
    return out;
  };
  const ys = ['', 'y', 'y2', "y2'", "y'"], memo = new Map<string, Act[][]>();
  const right = (s: State) => { const v = look(p, s); let n = 0; while (n < order.length && homeOk(v, order[n])) n++; return n; };
  // 第 n 块放之前，魔方转到第 k 个方向时，有哪些走法不会碰坏已经放好的
  const safe = (n: number, hard: boolean) => {
    const id = `${n}${hard}`; let m = memo.get(id); if (m) return m;
    const keep = [...order.slice(0, n), ...done];
    m = ys.map(t => { const s0 = t ? p.apply(p.start, t) : p.start; return (hard ? [...cand, ...long()] : cand).filter(c => { return keep.every(q => p.one(q, s0[q], c.seq) === s0[q]); }); });
    memo.set(id, m); return m;
  };
  return {
    acts: [], score: v => right(v.s),
    direct(q, s) {
      const n = right(s), piece = order[n];
      const spins = ys.map(t => (t ? q.apply(q.start, t) : q.start)[q.P]);
      for (const hard of [false, true]) {
        const acts = safe(n, hard), buckets: { g: number; k: number; path: Act[] }[][] = [[{ g: s[piece], k: spins.indexOf(s[q.P]), path: [] }]], seen = new Set<number>();
        for (let c = 0; c < buckets.length; c++) for (const { g, k, path } of buckets[c] ?? []) {
          if (seen.has(g * 8 + k)) continue; seen.add(g * 8 + k);
          if (g === spins[k]) return path;
          const go = (a: Act, to: number, cost: number) => { const h = q.one(piece, g, a.seq); if (h !== g || to !== k) if (!seen.has(h * 8 + to)) (buckets[cost] ??= []).push({ g: h, k: to, path: [...path, a] }); };
          ys.forEach((t, i) => { if (t) go(act(t), spins.indexOf(q.mul[q.turn(t).g * q.n + spins[k]]), c + 1); void i; });
          for (const a of acts[k]) go(a, k, c + (a.seq.length > 4 ? 4 : a.song ? 2 : 1));
        }
      }
      throw new Error(`${q.id} 第 ${n} 块放不进去`);
    },
  };
}
const SKEWB_SONG = "F r' F' r";
const slotCells = (p: Poly, names: string[][]) => names.map(ns => p.cells.findIndex(c => c.faces.filter(f => f.color !== null).length === ns.length && ns.every(n => c.faces.some(f => f.color !== null && dot(f.n, MEGA[n]) > 0.999))));
function megaminx(): Chapter[] {
  const p = poly('megaminx'), up = ['F', 'R', 'BR', 'BL', 'L'], lo = ['DR', 'DBR', 'DB', 'DBL', 'DL'];
  // 上圈第 i 个面压在下圈第 i-1 和第 i 个面上面
  const ring = [0, 1, 2, 3, 4], nx = (i: number) => (i + 1) % 5, pv = (i: number) => (i + 4) % 5;
  const star = slotCells(p, ring.map(i => ['D', lo[i]])), babies = slotCells(p, ring.map(i => ['D', lo[i], lo[nx(i)]]));
  const dads = slotCells(p, ring.map(i => [lo[i], lo[nx(i)]]));
  const low3 = slotCells(p, ring.map(i => [up[i], lo[pv(i)], lo[i]])), low2 = slotCells(p, ring.flatMap(i => [[up[i], lo[pv(i)]], [up[i], lo[i]]]));
  const high3 = slotCells(p, ring.map(i => [up[i], up[nx(i)], lo[i]])), high2 = slotCells(p, ring.map(i => [up[i], up[nx(i)]]));
  const top2 = slotCells(p, ring.map(i => ['U', up[i]])), top3 = slotCells(p, ring.map(i => ['U', up[i], up[nx(i)]]));
  const y = each("y y' y2 y2'"), u = each("U U' U2 U2'");
  const c = p.centres, ok = (xs: readonly number[]) => (v: View) => count(xs, q => homeOk(v, q));
  return [
    { id: 'star', total: 5, mine: [...star, ...c], who: homes(star), ...insert(p, star, []) },
    { id: 'babies', total: 5, mine: babies, who: homes(babies), ...insert(p, babies, star) },
    { id: 'dads', total: 5, mine: dads, who: homes(dads), ...insert(p, dads, [...star, ...babies]) },
    { id: 'low', total: 15, mine: [...low3, ...low2], who: homes([...low3, ...low2]), ...insert(p, ring.flatMap(i => [low3[i], low2[2 * i], low2[2 * i + 1]]), [...star, ...babies, ...dads]) },
    { id: 'high', total: 10, mine: [...high3, ...high2], who: homes([...high3, ...high2]), ...insert(p, ring.flatMap(i => [high3[i], high2[i]]), [...star, ...babies, ...dads, ...low3, ...low2]) },
    { id: 'cross', total: 3, mine: [], only: { cells: top2, colour: 0 }, score: v => (count(top2, q => facesUp(p, v.s, q, UP)) + 1) / 2, acts: [...u, act(SONG.flower, 'flower')] },
    { id: 'match', total: 1, mine: top2, score: v => (ok(top2)(v) === 5 ? 1 : 0), acts: [...u, ...y, act("R U R' U R U2' R'", 'fish')], cells: [...top2, ...c] },
    { id: 'swap', total: 5, mine: top3, score: v => count(top3, q => placed(v, q)), acts: [...y, act("U2 R U2' L' U2 R' U2' L", 'swap')], cells: [...top3, ...top2] },
    { id: 'twist', total: 1, mine: top3, score: v => (ok(top3)(v) === 5 ? 1 : 0), acts: [act("R' DR' R DR", 'twist')], direct: twistAll(top3, 5, "R' DR' R DR") },
  ];
}
/** SQ1 的写法：(3,0)/ 表示楼上转 3 格，然后翻右半边 */
export const sq = (t: string) => [...t.matchAll(/\/|\((-?\d+),(-?\d+)\)/g)].flatMap(m => (m[0] === '/' ? ['/'] : [...(+m[1] ? [`U${(+m[1] + 12) % 12}`] : []), ...(+m[2] ? [`D${(+m[2] + 12) % 12}`] : [])]));
export const SQ_SONG = {
  edges: '(1,0)/(-1,-1)/(0,1)', corners: '/(3,-3)/(3,0)/(-3,0)/(0,3)/(-3,0)/', both: '/(-3,0)/(3,3)/(0,-3)/',
  three: '/(3,0)/(1,0)/(0,-3)/(-1,0)/(-3,0)/(1,0)/(0,3)/(-1,0)', two: '(1,0)/(3,0)/(-1,-1)/(-2,1)/(-1,0)',
  last: '/(3,3)/(-1,0)/(2,-4)/(4,-2)/(0,-2)/(-4,2)/(1,-5)/(3,0)/(3,3)/(3,0)', belt: '/(6,0)/(6,0)/(6,0)',
};
function square1(): Chapter[] {
  const p = poly('square1'), song = (k: keyof typeof SQ_SONG): Act => ({ seq: sq(SQ_SONG[k]), song: k });
  const corner = cellsOf(p, (_, k) => k === 'corner'), edge = cellsOf(p, (_, k) => k === 'edge'), belt = cellsOf(p, (_, k) => k === 'middle');
  const up = (cs: readonly number[]) => cs.filter(c => p.cells[c].c[1] > 0), down = (cs: readonly number[]) => cs.filter(c => p.cells[c].c[1] < 0);
  const high = (v: View, c: number) => p.group[v.s[c]][1][0] * p.cells[c].c[0] + p.group[v.s[c]][1][1] * p.cells[c].c[1] + p.group[v.s[c]][1][2] * p.cells[c].c[2] > 0;
  const spots = new Set(corner.map(c => p.pos[c * p.n]));
  const quarter = each('U3 U9 U6 D3 D9 D6');
  // 先错开一格再翻，中间转 90 度，翻回来还是方的
  for (const a of [0, 3, 6, 9]) for (const b of [0, 3, 6, 9]) if (a || b) quarter.push({ seq: ['U1', '/', ...(a ? [`U${a}`] : []), ...(b ? [`D${b}`] : []), '/', 'U11'], song: 'pair' });
  const any = Array.from({ length: 11 }, (_, i) => each(`U${i + 1} D${i + 1}`)).flat();
  const all1 = (cs: readonly number[]) => (v: View) => (cs.every(c => homeOk(v, c)) ? 1 : 0);
  return [
    { id: 'shape', total: 1, mine: [], score: v => (corner.every(c => spots.has(p.pos[c * p.n + v.s[c]])) ? 1 : 0), acts: [...any, act('/')], alike: [corner, edge], limit: 200_000 },
    { id: 'corners', total: 4, mine: corner, who: v => up(corner).filter(c => high(v, c)), score: v => count(up(corner), c => high(v, c)), acts: quarter, alike: [up(corner), down(corner)] },
    { id: 'edges', total: 4, score: v => count(up(edge), c => high(v, c)), acts: [...quarter, song('edges')], alike: [up(corner), down(corner), up(edge), down(edge)] },
    { id: 'swap', total: 1, score: all1(corner), acts: [...quarter.slice(0, 6), song('corners'), song('both')], cells: corner },
    { id: 'finish', total: 1, score: all1([...corner, ...edge, ...belt]), acts: [...quarter.slice(0, 6), song('three'), song('two'), song('last'), song('belt')], cells: [...edge, up(corner)[0], down(corner)[0], ...belt] },
  ];
}
const cache = new Map<string, Chapter[]>();
const make: Record<string, () => Chapter[]> = {
  tower: () => tiny('tower', "U U' U2"), pie: () => tiny('pie', 'U R'), burger: () => tiny('burger', "U U' U2 R2"),
  brick, bead, ivy,
  square1, skewb: () => skewb(SKEWB_SONG), megaminx, cube4, pyraminx, burger3, cube2, cube3: () => family('cube3'), mirror: () => family('mirror'), fast3: () => family('fast3'),
};
/** 没有写解法的魔方（比如五阶）返回空，只能自由转 */
export function method(id: string): Chapter[] { let m = cache.get(id); if (!m) { m = make[id]?.() ?? []; cache.set(id, m); } return m; }
export const METHODS = Object.keys(make);
