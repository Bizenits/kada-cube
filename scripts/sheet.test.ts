// @vitest-environment jsdom
/** 把一级里每个讲解、示范画出来：开始的样子（带箭头和主角）、做完的样子。LEVEL=3 GLDIR=… SHOTS=1，看话和画对不对得上 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { it, vi } from 'vitest';
import { LEVELS } from '../src/tutorial/levels/index.ts';
import { App } from '../src/ui/app.ts';
import { grab, lab } from './lab.ts';
it.skipIf(!process.env.LEVEL)('画出来', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance'] }); mkdirSync('.cache', { recursive: true });
  const S = 250, { stage, gl, size } = lab(S, S), level = LEVELS[Number(process.env.LEVEL) - 1], [a, b] = (process.env.ROWS ?? '0-99').split('-').map(Number); size(S, S);
  document.body.innerHTML = '<div id="app"></div>'; localStorage.clear(); const app: any = new App(document.getElementById('app')!, () => stage); app.start(); app.voice.on = false;
  const step = async (n: number) => { for (let i = 0; i < n; i++) { app.last = 0; await vi.advanceTimersByTimeAsync(40); app.frame(40); } };
  const shots: { img: any; lines: string[] }[] = [], snap = async (lines: string[]) => { stage.poly.scene.peek = { yaw: 0, pitch: 0 }; await step(3); shots.push({ img: grab(gl, S, S), lines }); };
  for (const l of level.lessons) { app.learn(l); const p = app.player;
    for (const [i, s] of p.course.slides.entries()) {
      if (s.kind === 'talk') { p.go(i); await snap([`${l.id} 讲`, l.talks[s.i].text]); }
      if (s.kind === 'demo') { const d = l.demos[s.i]; p.go(i); stage.poly.hint(2, p.demo.ids[0]); await snap([`${l.id} 示范 ${d.title}`, d.moves, ...d.say]); if (d.moves.includes('|') && d.say.length > 1) { const n = p.demo.groups[0].ids.length; p.demo.at = n; stage.poly.show(p.state()); p.scene(); stage.poly.hint(2, p.demo.ids[n]); await snap([`${l.id} 第一段以后`, d.say[1]]); } p.demo.at = p.demo.ids.length; stage.poly.show(p.state()); p.scene(); stage.poly.hint(0, null); await snap([`${l.id} 做完`, d.done]); }
      if (s.kind === 'task' && ['find', 'quiz'].includes(s.task.kind)) { p.go(i); await snap([`${l.id} 题`, s.task.ask, s.task.why ?? '']); }
    } }
  const some = shots.slice(a, b + 1), cols = 7, H = S + 96, sheet = createCanvas(cols * S, Math.ceil(some.length / cols) * H), g = sheet.getContext('2d'); g.fillStyle = '#eef2f9'; g.fillRect(0, 0, sheet.width, sheet.height);
  some.forEach(({ img, lines }, i) => { const x = i % cols * S, y = Math.floor(i / cols) * H; g.drawImage(img, x, y); g.fillStyle = '#1d2740'; g.font = '14px "Noto Sans CJK SC"'; let row = 0; for (const t of lines) { let u = t; while (u && row < 5) { let k = u.length; while (g.measureText(u.slice(0, k)).width > S - 10) k--; g.fillText(u.slice(0, k), x + 5, y + S + 16 + row++ * 18); u = u.slice(k); } } });
  writeFileSync(`.cache/level${process.env.LEVEL}.png`, sheet.toBuffer('image/png')); console.log(shots.length); vi.useRealTimers();
}, 60000);
