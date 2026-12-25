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
import { Raycaster } from 'three';
import { courseById } from '../src/courses/courses.ts';
import { PolyAct } from '../src/stage/polyact.ts';
import { raster } from './raster.ts';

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
/** 排版工具不认识 :has 这些选择器，先在这里算好每条规则选中谁，再换成普通的类名 */
function resolve(css: string, root: HTMLElement): string {
  const rules: { sel: string; body: string; weight: number; order: number }[] = []; let order = 0;
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const parts: string[] = []; let depth = 0, cur = '';
    for (const ch of m[1]) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur);
    for (const sel of parts.map(x => x.trim())) if (sel && !sel.startsWith('@')) rules.push({ sel, body: m[2], weight: (sel.match(/#[\w-]+/g)?.length ?? 0) * 10000 + (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:|has|not)[\w-]+/g)?.length ?? 0) * 100 + (sel.match(/(^|[\s>+~(])[a-z][\w-]*/g)?.length ?? 0), order: order++ });
  }
  const out: string[] = [];
  rules.sort((a, b) => a.weight - b.weight || a.order - b.order).forEach((r, i) => {
    const pseudo = /::[\w-]+$/.exec(r.sel)?.[0] ?? '', plain = r.sel.slice(0, r.sel.length - pseudo.length) || '*';
    if (/:active|:focus|:root|^html|^body/.test(plain)) { if (/^(html|body)/.test(plain)) out.push(`${r.sel}{${r.body}}`); return; }
    let hit: Element[] = []; try { hit = [...root.ownerDocument.querySelectorAll(plain)].filter(e => root.contains(e)); } catch { return; }
    if (!hit.length) return;
    hit.forEach(e => e.classList.add(`q${i}`)); out.push(`.q${i}${pseudo}{${r.body}}`);
  });
  return out.join('\n');
}
it('导出画面', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance'] });
  mkdirSync('.cache/pages', { recursive: true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const css = readFileSync('src/ui/style.css', 'utf8'), only = process.env.SIZE;
  const step = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  for (const [name, W, H] of SIZES.filter(s => !only || s[0] === only)) {
    document.body.innerHTML = '<div id="app"></div>'; localStorage.clear();
    localStorage.setItem('kada-cube-v1', JSON.stringify({ band: 'd', passed: ['block', 'tower', 'cube3/daisy', 'cube3/moms', 'bead/turn'], today: { date: '', wins: { cube3: 3 } } }));
    const el = document.getElementById('app')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => (H <= 480 ? 76 : Math.max(84, Math.min(124, 0.19 * Math.min(W, H)))) });
    el.getBoundingClientRect = () => ({ width: W, height: H, left: 0, top: 0 }) as DOMRect;
    const cube = new CubeScene(makeCanvas); let glow: unknown = null;
    const stage: any = { calm: false, mode: 'kid', space: {}, moving: false, w: W, h: H, ray: new Raycaster(), taps: {}, still() {}, flush() {}, async animate(_: number, d: (t: number) => void) { d(1); }, load(l: any) { this.mode = 'kid'; cube.setPuzzle(l.puzzle, l.view); }, show: (s: any) => cube.setState(s), async turn() {}, nope() {}, async cheer() {}, glow: (m: any) => { glow = m; cube.glow(m, m ? 0.35 : 0); }, frame() { if (this.mode === 'kid') cube.frame(W, H); else this.poly.frame(700, this.space); }, screen(p: any) { const c = p.clone().project(this.mode === 'kid' ? cube.camera : this.poly.scene.camera); return { x: (c.x + 1) / 2 * W, y: (1 - c.y) / 2 * H }; }, cube };
    stage.poly = new PolyAct(stage, makeCanvas); void glow;
    const app: any = new App(el, () => stage as never); app.start(); app.session.minutes = 0; app.room = () => {};
    const tall = /^(course|gallery|family|parent)/;
    const snap = (tag: string, withCube = false) => {
      const copy = el.cloneNode(true) as HTMLElement, keep = document.body.innerHTML; void keep;
      copy.querySelectorAll('[hidden]').forEach(x => x.remove());
      copy.querySelectorAll('svg').forEach(x => x.setAttribute('xmlns', 'http://www.w3.org/2000/svg'));
      el.replaceWith(copy);
      const sheet = resolve(flatten(css, W, H), copy);
      if (withCube) {
        let img; if (stage.mode === 'kid') { const c = createCanvas(W, H); draw(cube, W, H, c.getContext('2d')); img = c; } else img = raster(stage.poly.scene.root, stage.poly.scene.camera, W, H, 1.5);
        const big = copy.querySelector('[data-screen=lesson] > canvas')!; big.outerHTML = `<img src="data:image/png;base64,${img.toBuffer('image/png').toString('base64')}" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px">`;
        const small = copy.querySelector('.bubble canvas');
        if (small) { const a = createCanvas(256, 256); drawArt(a.getContext('2d') as never, 'face:frog'); const r = Math.max(52, Math.min(88, 0.12 * Math.min(W, H))); small.outerHTML = `<img width="${r}" height="${r}" src="data:image/png;base64,${a.toBuffer('image/png').toString('base64')}">`; }
      }
      writeFileSync(`.cache/pages/${name}-${tag}.html`, `<!doctype html><meta charset=utf-8><style>@page{size:${W}px ${tall.test(tag) ? 1500 : H}px;margin:0}*{box-sizing:border-box;min-width:0}html,body{width:${W}px;height:${tall.test(tag) ? 1500 : H}px;margin:0}#app{width:${W}px;height:${tall.test(tag) ? 1500 : H}px}${sheet}</style>${copy.outerHTML.replace(/<button/g, '<div style="text-align:inherit"').replace(/<\/button>/g, '</div>').replace(/<(\/?)(b|small|i)\b/g, '<$1span')}`);
      copy.replaceWith(el);
    };
    const until = async (phase: string) => { for (let i = 0; i < 60 && app.coach.phase !== phase; i++) await step(900); await step(50); };
    snap('door'); app.go('who'); snap('who');
    app.street = 'a'; app.go('home'); snap('home-a'); app.street = 'c'; app.go('home'); snap('home-c'); app.street = 'b'; app.go('home'); snap('home-b');
    app.course = courseById('cube3'); app.go('course'); snap('course'); app.course = courseById('bead'); app.go('course'); snap('course-b');
    void app.play(LESSONS[1], 'link', true); for (let k = 0; k < 20; k++) await Promise.resolve(); app.runner.idle = 9950; app.frame(100); app.frame(16); snap('kid', true);
    const top = H < 480 ? 78 : W < 480 ? 230 : 200, foot = H < 480 ? 14 : 120;
    void app.learn(courseById('cube3'), courseById('cube3').units[2], 'look', true); await step(30); stage.space = { top, bottom: foot, left: 0, right: 0 }; app.frame(16); snap('babies-look', true);
    await until('follow'); app.frame(16); app.frame(16); snap('babies-follow', true);
    void app.learn(courseById('bead'), courseById('bead').units[1], 'follow', true); await step(30); app.frame(16); app.frame(16); snap('bead-follow', true);
    app.party(); snap('party', true);
    void app.free('megaminx', true); await step(30); app.keys(true); stage.space = { top: 60, bottom: W < H ? H * 0.4 : 20, left: 0, right: W > H ? 250 : 0 }; app.frame(16); snap('free-pad', true);
    void app.learn(courseById('cube4'), courseById('cube4').units[2], 'link', true); await step(30); app.coach.help(); stage.space = { top, bottom: foot, left: 0, right: 0 }; app.frame(16); app.frame(16); snap('cube4', true);
    app.go('gallery'); snap('gallery'); el.querySelector<HTMLElement>('[data-family=cuboids]')!.click(); snap('family');
    app.go('sleep'); app.sleep(); snap('sleep'); app.before = 'home'; app.go('parent'); snap('parent'); app.go('home'); app.ask(); snap('sum');
    app.go('door'); await step(5000);
  }
  vi.useRealTimers();
}, 100000);
