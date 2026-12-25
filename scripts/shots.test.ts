import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { it } from 'vitest';
import { CubeScene } from '../src/stage/scene.ts';
import { LESSONS } from '../src/lessons/lessons.ts';
import { draw, makeCanvas } from './preview.ts';
it('画出每一课的起点和终点', () => {
  mkdirSync('.cache', { recursive: true });
  const W = 380, H = 340, c = createCanvas(W * 4, H * 3), g = c.getContext('2d');
  g.fillStyle = '#ffc93c'; g.fillRect(0, 0, c.width, c.height);
  LESSONS.forEach((l, i) => {
    const s = new CubeScene(makeCanvas); s.setPuzzle(l.puzzle, l.view);
    [0, 1, 2].forEach(row => {
      const cell = createCanvas(W, H), k = cell.getContext('2d');
      const r = l.round('link', 0, () => 0.4);
      const m = Object.values(l.puzzle.moves).at(-1)!;
      s.setState(row === 0 ? l.puzzle.start : r.state);
      if (row === 2) { s.pose(m, 0.35); s.glow(m, 0.35); }
      draw(s, W, H, k);
      g.drawImage(cell, i * W, row * H);
      s.glow(null, 0);
    });
  });
  writeFileSync('.cache/shots.png', c.toBuffer('image/png'));
});
