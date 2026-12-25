import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import index from '../src/ui/clips.json';
import { clipOf } from '../src/ui/clips.ts';
import { FIXED } from '../src/ui/fixed.ts';
import { LESSONS } from '../src/tutorial/levels/index.ts';
import { kin } from '../src/tutorial/words.ts';

it('讲解、标题、提示、答案，两种叫法都录了音', () => {
  const miss: string[] = [], need = (t?: string) => { if (t) for (const a of [false, true]) if (!clipOf(kin(t, a))) miss.push(kin(t, a)); };
  for (const l of LESSONS) { l.talks.forEach(k => need(k.text)); l.demos.forEach(d => { need(d.title); need(d.done); d.say.forEach(need); }); need(l.ask[0]); need(l.ask[1]); need(l.real); for (const t of l.tasks as any[]) { need(t.tip); need(t.no); need(t.why); if (t.kind !== 'face') need(t.ask); } }
  FIXED.forEach(need); expect(miss).toEqual([]);
});
it('每一句都在包里，头尾都接得上', () => {
  const all = Object.values(index as unknown as Record<string, [string, number, number, number]>), packs = new Map<string, Buffer>();
  for (const [p, off, len, ms] of all) { const b = packs.get(p) ?? readFileSync(`public/voice/${p}.mp3`); packs.set(p, b); expect(off + len).toBeLessThanOrEqual(b.length); expect(b[off]).toBe(0xff); expect(b[off + 1] & 0xe0).toBe(0xe0); expect(ms).toBeGreaterThan(200); expect(Math.abs(len / 4 - ms)).toBeLessThan(300); }
  for (const [p, b] of packs) expect(all.filter(x => x[0] === p).reduce((n, x) => n + x[2], 0)).toBe(statSync(`public/voice/${p}.mp3`).size && b.length);
});
