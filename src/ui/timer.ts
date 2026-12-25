/** 用真魔方计时：给出打乱公式，记五次，去掉最快和最慢算平均 */
import { base } from '../poly/engine.ts';
import { poly } from '../poly/puzzles.ts';
import { notation } from '../tutorial/words.ts';

export function scrambleText(id = 'cube3', rng = Math.random, n = 20): string {
  const ids = poly(id).spec.scramble, out: string[] = [], opposite: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
  while (out.length < n) { const x = ids[Math.floor(rng() * ids.length)], a = out.at(-1), b = out.at(-2); if (a && (base(a) === base(x) || (b && base(b) === base(x) && opposite[base(a)] === base(x)))) continue; out.push(x); }
  return out.map(x => notation(id, x)).join(' ');
}
/** 五次的平均：去掉最快和最慢 */
export const average = (t: readonly number[]) => { if (t.length < 5) return null; const s = [...t].sort((a, b) => a - b).slice(1, -1); return s.reduce((a, b) => a + b, 0) / s.length; };
export const show = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}` : s.toFixed(2));

export class Timer {
  times: number[] = [];
  private began = 0;
  private tick: ReturnType<typeof setInterval> | undefined;
  private scramble = scrambleText();
  constructor(private el: HTMLElement, private goal: number, private finished: (avg: number) => void, private now = () => performance.now()) { this.draw(); }
  get running() { return this.began > 0; }
  press() {
    if (this.running) {
      const t = (this.now() - this.began) / 1000; if (t < 1) return;
      this.began = 0; clearInterval(this.tick); this.times.push(t); this.scramble = scrambleText(); this.draw();
      const avg = average(this.times); if (avg !== null) this.finished(avg);
      return;
    }
    if (this.times.length >= 5) { this.times = []; this.scramble = scrambleText(); }
    this.began = this.now(); this.draw();
    this.tick = setInterval(() => { const c = this.el.querySelector('.clock'); if (c && this.running) c.textContent = show((this.now() - this.began) / 1000); }, 47);
  }
  drop() { if (!this.running) { this.times.pop(); this.draw(); } }
  stop() { clearInterval(this.tick); this.began = 0; }
  /** 应用退到后台，这一次不算 */
  halt() { if (this.running) { this.stop(); this.draw(); } }
  private draw() {
    const avg = average(this.times), full = this.times.length >= 5;
    this.el.innerHTML = this.running ? `<button class="clock run" data-do="time" aria-label="停">0.00</button><p>做完了，点数字或者按空格停下</p>`
      : `<p class="mix"><small>先照这个打乱，白色朝下、绿色朝前</small>${this.scramble}</p><button class="clock" data-do="time" aria-label="开始计时">${this.times.length ? show(this.times.at(-1)!) : '0.00'}</button><p>${full ? '点一下，重新做五次' : '看好了，点数字或者按空格开始'}</p>
<ol class="laps">${Array.from({ length: 5 }, (_, i) => `<li>${this.times[i] === undefined ? '' : show(this.times[i])}</li>`).join('')}</ol>${avg === null ? '' : `<p class="avg">平均 <b>${show(avg)}</b> 秒，目标是 ${this.goal} 秒以内</p>`}${this.times.length ? '<button class="text" data-do="drop">删掉最后一次</button>' : ''}`;
  }
}
