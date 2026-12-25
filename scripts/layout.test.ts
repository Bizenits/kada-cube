// @vitest-environment jsdom
/** 把几个画面按不同屏幕尺寸导出成静态页，用来检查排版（没有浏览器时的替代办法） */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { it, vi } from 'vitest';
import { App } from '../src/ui/app.ts';
import { CubeScene } from '../src/stage/scene.ts';
import { drawArt } from '../src/stage/art.ts';
import { LESSONS } from '../src/lessons/lessons.ts';
import { draw, makeCanvas } from './preview.ts';

const SIZES: [string, number, number][] = [['tablet', 1024, 768], ['phone', 390, 844], ['phonewide', 844, 390], ['desktop', 1440, 900]];
/** 把 clamp、min、vmin、变量这些换成固定像素 */
function flatten(css: string, w: number, h: number) {
  const vars: Record<string, string> = {};
  const media = (q: string) => [...q.matchAll(/\((max|min)-(aspect-ratio|height):([^)]+)\)/g)].every(([, k, f, v]) => { const n = f === 'height' ? h : w / h, x = f === 'height' ? parseFloat(v) : v.split('/').map(Number).reduce((a, b) => a / b); return k === 'max' ? n <= x : n >= x; }) && !/reduced/.test(q);
  css = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g, (_, q, b) => (media(q) ? b : ''));
  for (const m of css.matchAll(/:root\{([^}]*)\}/g)) for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (d.trim().startsWith('--')) vars[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  for (let i = 0; i < 5; i++) css = css.replace(/env\([^)]*\)/g, '0px').replace(/var\((--[\w-]+)\)/g, (m, n) => (n === '--c' || n === '--n' ? m : vars[n] ?? m));
  const px = (s: string): string => s.replace(/(-?[\d.]+)(vmin|vmax|vw|vh)/g, (_, n, u) => `${(Number(n) * (u === 'vw' ? w : u === 'vh' ? h : u === 'vmin' ? Math.min(w, h) : Math.max(w, h)) / 100).toFixed(2)}px`);
  css = px(css);
  // 由内到外一层层算；百分比按页面内容宽度估算
  const num = (e: string) => Function(`"use strict";return (${e.replace(/([\d.]+)%/g, (_, n) => String(Number(n) / 100 * (w - 32))).replace(/px/g, '')})`)() as number;
  for (let i = 0; i < 12; i++) css = css.replace(/(?<![\w-])(calc|clamp|min|max)\(([^()]*)\)/g, (m, f, a) => {
    if (/deg|var|[a-z]{3,}|fr/i.test(a)) return m;
    const v = a.split(',').map(num);
    return `${(f === 'clamp' ? Math.max(v[0], Math.min(v[1], v[2])) : f === 'min' ? Math.min(...v) : f === 'max' ? Math.max(...v) : v[0]).toFixed(2)}px`;
  });
  css = css.replace(/width:([\d.]+)px;([^}]*?)aspect-ratio:([\d.]+)(?:\/([\d.]+))?/g, (_, x, mid, a, b) => `width:${x}px;height:${(Number(x) * (b ?? 1) / a).toFixed(1)}px;${mid}`);
  return css.replace(/(?<![\w-])translate:([^;}]+)/g, (_, v) => `transform:translate(${v.trim().split(/\s+/).join(',')})`).replace(/inset:0/g, 'left:0;top:0;right:0;bottom:0');
}
it('导出画面', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'requestAnimationFrame', 'performance'] });
  mkdirSync('.cache/pages', { recursive: true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const css = readFileSync('src/ui/style.css', 'utf8');
  for (const [name, W, H] of SIZES) {
    document.body.innerHTML = '<div id="app"></div>'; localStorage.clear();
    localStorage.setItem('kada-cube-v1', JSON.stringify({ passed: ['block', 'tower'], today: { date: '', wins: {} } }));
    const el = document.getElementById('app')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => (H <= 480 ? 76 : Math.max(84, Math.min(124, 0.19 * Math.min(W, H)))) });
    el.getBoundingClientRect = () => ({ width: W, height: H, left: 0, top: 0 }) as DOMRect;
    const cube = new CubeScene(makeCanvas);
    const stage = { calm: false, taps: {}, load: (l: any) => cube.setPuzzle(l.puzzle, l.view), show: (s: any) => cube.setState(s), async turn() {}, nope() {}, async cheer() {}, glow: (m: any) => cube.glow(m, m ? 0.35 : 0), frame: () => { cube.frame(W, H); }, screen: (p: any) => { const c = p.clone().project(cube.camera); return { x: (c.x + 1) / 2 * W, y: (1 - c.y) / 2 * H }; }, cube };
    const app: any = new App(el, () => stage as never); app.start();
    const snap = (tag: string, withCube = false) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[hidden]').forEach(x => x.remove());
      copy.querySelectorAll('svg').forEach(x => x.setAttribute('xmlns', 'http://www.w3.org/2000/svg'));
      if (withCube) {
        const c = createCanvas(W, H); draw(cube, W, H, c.getContext('2d'));
        const big = copy.querySelector('[data-screen=lesson] > canvas')!; big.outerHTML = `<img src="data:image/png;base64,${c.toBuffer('image/png').toString('base64')}" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px">`;
        const small = copy.querySelector('.bubble canvas');
        if (small) { const a = createCanvas(256, 256); drawArt(a.getContext('2d') as never, 'face:frog'); const r = Math.max(52, Math.min(88, 0.12 * Math.min(W, H))); small.outerHTML = `<img width="${r}" height="${r}" src="data:image/png;base64,${a.toBuffer('image/png').toString('base64')}">`; }
      }
      writeFileSync(`.cache/pages/${name}-${tag}.html`, `<meta charset=utf-8><style>@page{size:${W}px ${H}px;margin:0}html,body{width:${W}px;height:${H}px}#app{width:${W}px;height:${H}px}${flatten(css, W, H)}</style>${copy.outerHTML}`);
    };
    snap('door');
    app.go('home'); snap('home');
    for (const i of [0, 1, 2, 3]) {
      void app.play(LESSONS[i], i ? 'link' : 'solo'); for (let k = 0; k < 20; k++) await Promise.resolve();
      app.runner.idle = 9950; app.frame(100); app.frame(16); snap(`lesson${i}`, true);
    }
    app.party(); snap('party', true);
    app.go('gallery'); snap('gallery'); app.family('towers'); snap('family');
    app.go('sleep'); snap('sleep'); app.go('parent'); snap('parent'); app.go('home'); app.ask(); snap('sum');
  }
  vi.useRealTimers();
});
