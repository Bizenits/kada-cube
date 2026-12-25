import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { it } from 'vitest';
import { poly } from '../src/poly/puzzles.ts';
import { mini } from '../src/poly/mini.ts';
import { VIEWS } from '../src/courses/views.ts';
it('小图标', async () => {
  mkdirSync('.cache', { recursive: true });
  const rows: [string, (string | undefined)[]][] = [['brick', [undefined, 'U', 'R', 'D']], ['bead', [undefined, 'U', "L'", 'R', 'B']], ['ivy', [undefined, 'U', "R'", 'L', 'B']], ['cube3', [undefined, 'U', "U'", 'R', "R'", 'F', "L'", "D'", 'y', 'x']], ['pyraminx', [undefined, 'u', 'R', "R'", 'L', "U'", 'B']], ['skewb', [undefined, 'F', "r'", "F'", 'r', 'l']], ['cube4', [undefined, 'Uw', "Rw'"]], ['megaminx', [undefined, 'R', "DR'", 'U2', 'F']], ['square1', [undefined, 'U1', 'D9', '/']], ['burger3', [undefined]], ['mirror', [undefined]]];
  const S = 96, c = createCanvas(S * 10, S * rows.length), g = c.getContext('2d'); g.fillStyle = '#ffe08a'; g.fillRect(0, 0, c.width, c.height);
  for (const [y, [id, ts]] of rows.entries()) for (const [x, t] of ts.entries()) { const svg = mini(poly(id), VIEWS[id], t).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${S * 2}" height="${S * 2}" `); g.drawImage(await loadImage(Buffer.from(svg)), x * S + 4, y * S + 4, S - 8, S - 8); }
  writeFileSync('.cache/mini.png', c.toBuffer('image/png'));
});
