import { describe, expect, it } from 'vitest';
import { apply, census, create, facing, fullKey, rotate, solve, type Move, type State } from '../src/puzzles/cuboid.ts';
import { NORMALS, PUZZLES, animalInFront, faceAxes } from '../src/puzzles/defs.ts';
import { LESSONS, PHASES } from '../src/lessons/lessons.ts';

/** 把整个魔方换方向摆的情况合并成一种 */
function modulo(dims: readonly [number, number, number], label: (s: State) => (p: State[number]) => string) {
  const turns: ((s: State) => State)[] = [];
  const seen = new Set<string>();
  const base = create(dims);
  const queue: State[] = [base];
  const paths = new Map<State, Move[]>([[base, []]]);
  while (queue.length) {
    const s = queue.shift()!;
    if (seen.has(fullKey(s))) continue;
    seen.add(fullKey(s));
    const path = paths.get(s)!;
    turns.push(x => path.reduce(apply, x));
    for (const axis of [0, 1, 2] as const) { const m: Move = { id: '', axis, layer: 'all', turns: 1 }, t = apply(s, m); paths.set(t, [...path, m]); queue.push(t); }
  }
  return (s: State) => turns.map(f => { const t = f(s); return t.map(label(t)).sort().join(';'); }).sort()[0];
}
function allMoves(dims: readonly [number, number, number]): Move[] {
  const out: Move[] = [];
  for (const axis of [0, 1, 2] as const) {
    if (dims[axis] < 2) continue;
    const [a, b] = [0, 1, 2].filter(i => i !== axis);
    const turns = dims[a] === dims[b] ? [1, 2, 3] as const : [2] as const;
    for (let i = 0; i < dims[axis]; i++) for (const t of turns) out.push({ id: '', axis, layer: 2 * i - (dims[axis] - 1), turns: t });
  }
  return out;
}

describe('魔方逻辑', () => {
  it('转四下回到原处', () => {
    for (const axis of [0, 1, 2] as const) {
      let v = rotate([1, 2, 3], axis, 1);
      for (let i = 0; i < 3; i++) v = rotate(v, axis, 1);
      expect(v).toEqual([1, 2, 3]);
    }
  });
  it('样子数和方案里的表一致', () => {
    const whole = (d: readonly [number, number, number]) => census(create(d), allMoves(d), modulo(d, () => p => `${p.home}>${p.pos}|${p.rot[0]}|${p.rot[1]}`));
    expect(whole([1, 2, 1])).toEqual({ count: 4, depth: 1 });
    expect(whole([2, 2, 1])).toEqual({ count: 6, depth: 3 });
    expect(whole([1, 2, 3])).toEqual({ count: 48, depth: 6 });
    const colours = modulo([2, 2, 2], () => p => `${p.pos}${p.home[1]}`);
    expect(census(create([2, 2, 2]), allMoves([2, 2, 2]), colours)).toEqual({ count: 7, depth: 2 });
  });
  it('从外面看，右、上、正面符合右手规则', () => {
    for (const n of NORMALS) {
      const { right: r, up: u } = faceAxes(n);
      expect([r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]].map(v => v + 0)).toEqual([...n]);
    }
  });
  it('点旁边那一面，它就转到前面', () => {
    const { block } = PUZZLES;
    for (const [n, id] of [[[1, 0, 0], 'fromRight'], [[-1, 0, 0], 'fromLeft'], [[0, 1, 0], 'fromTop'], [[0, -1, 0], 'fromBelow']] as const) {
      expect(facing(apply(block.start, block.moves[id])[0], n)).toEqual([0, 0, 1]);
      expect(LESSONS[0].onTap([0, 0, 0], n)).toBe(id);
    }
  });
});

describe('每一题', () => {
  it('都没有提前完成、都能做出来、步数合适', () => {
    for (const l of LESSONS) for (const phase of PHASES) for (let i = 0; i < 3; i++) for (let seed = 0; seed < 40; seed++) {
      if (phase !== 'solo' && i > 1) continue;
      let x = seed * 7919 + i + 1;
      const rng = () => (x = (x * 48271) % 2147483647) / 2147483647;
      const r = l.round(phase, i, rng);
      const path = solve(r.state, Object.values(l.puzzle.moves), r.goal, l.puzzle.key);
      expect(path, `${l.id} ${phase}`).not.toBeNull();
      expect(path!.length).toBeGreaterThan(0);
      expect(path!.length).toBeLessThanOrEqual(4);
      if (l.id === 'pie') expect(path!.length).toBeLessThanOrEqual(2);
    }
  });
  it('小动物转到前面以后会摆正', () => {
    const l = LESSONS[0];
    let s = l.puzzle.start;
    for (const id of ['fromTop', 'fromRight', 'fromTop', 'fromLeft', 'fromBelow']) {
      s = apply(s, l.puzzle.moves[id]);
      const m = l.tidy!(s), t = m ? apply(s, m) : s;
      expect(animalInFront(t)).toBe(animalInFront(s));
      expect(l.tidy!(t)).toBeNull();
    }
  });
});
