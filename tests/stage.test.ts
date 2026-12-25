// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
vi.mock('three', async load => ({ ...(await load<typeof import('three')>()), WebGLRenderer: class { setPixelRatio() {} setSize() {} render() {} } }));
import { LESSONS } from '../src/lessons/lessons.ts';
import { apply } from '../src/puzzles/cuboid.ts';
import { Stage } from '../src/stage/stage.ts';

it.each(LESSONS.map(l => l.id))('%s：转完以后画面记住新的样子，接着转不会跳回去', async id => {
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: (_t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })) as never;
  const lesson = LESSONS.find(l => l.id === id)!, stage = new Stage(document.createElement('canvas'));
  stage.load(lesson); let state = lesson.puzzle.start;
  for (const move of [...Object.values(lesson.puzzle.moves), ...Object.values(lesson.puzzle.moves)]) {
    const done = stage.turn(move, false); stage.flush(); await done; state = apply(state, move);
    expect(stage.cube.current).toEqual(state);
  }
});
