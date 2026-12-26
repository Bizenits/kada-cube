// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { LESSONS } from '../../src/tutorial/levels/index.ts';
import { walk } from '../walker.ts';

beforeEach(() => localStorage.clear());
describe('模拟手指上课', () => {
  for (const l of LESSONS.filter(x => [1,2,3,4].includes(x.level))) for (const [w, h] of [[720, 600], [390, 330]]) it(`${l.id} ${l.title}（${w}×${h}）`, async () => { expect(await walk(l, w, h)).toBeGreaterThanOrEqual(0); }, 30000);
});
