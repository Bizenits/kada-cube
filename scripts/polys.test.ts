import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { it } from 'vitest';
import { poly, POLY_IDS } from '../src/poly/puzzles.ts';
import { PolyScene } from '../src/stage/polyscene.ts';
import { VIEWS } from '../src/courses/views.ts';
import { makeCanvas } from './preview.ts';
import { raster } from './raster.ts';
it('画出每一种魔方：还原、打乱、转到一半', () => {
  mkdirSync('.cache', { recursive: true });
  const W = 230, H = 230, ids = (process.env.IDS?.split(',') ?? POLY_IDS), c = createCanvas(W * ids.length, H * 3), g = c.getContext('2d');
  g.fillStyle = '#ffc93c'; g.fillRect(0, 0, c.width, c.height);
  ids.forEach((id, i) => {
    const p = poly(id), s = new PolyScene(makeCanvas); s.setPuzzle(p, VIEWS[id] ?? { yaw: -30, pitch: 24 }, ['brick', 'bead', 'ivy', 'burger3'].includes(id));
    [0, 1, 2].forEach(row => {
      const t = p.turn(p.spec.scramble[0]);
      if (row === 1) s.setState(p.scramble(() => Math.random()).state); else s.setState(p.start);
      s.frame(W, H);
      if (row === 2) { s.home([{ cell: Math.max(0, p.cells.findIndex(q => q.c[2] > 0.3 && q.c[1] > 0.2)), slot: Math.max(0, p.cells.findIndex(q => q.c[2] > 0.3 && q.c[1] < 0.2)) }]); s.pose(t, 0.3); s.glow(t, 0.15); s.aim(t); s.frame(W, H); }
      g.drawImage(raster(s.root, s.camera, W, H), i * W, row * H);
    });
  });
  writeFileSync(`.cache/polys${process.env.O ?? ''}.png`, c.toBuffer('image/png'));
}, 60000);
