// @vitest-environment jsdom
/** 把几个画面按不同屏幕尺寸导出成静态页，用来检查排版。魔方是真的 WebGL 画出来的。GLDIR=… SHOTS=1 SIZE=phone */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { it, vi } from 'vitest';
import { App } from '../src/ui/app.ts';
import { lessonById } from '../src/tutorial/levels/index.ts';
import { grab, lab } from './lab.ts';

const SIZES: [string, number, number][] = [['ipad', 1180, 820], ['mini', 1133, 744], ['desktop', 1280, 800], ['tablet', 820, 1180], ['phone', 390, 844], ['wide', 844, 390]];
/** 把 clamp、min、vmin、变量这些换成固定像素 */
function flatten(css: string, w: number, h: number) {
  const vars: Record<string, string> = {};
  const media = (q: string) => [...q.matchAll(/\((max|min)-(aspect-ratio|height|width):([^)]+)\)/g)].every(([, k, f, v]) => { const n = f === 'height' ? h : f === 'width' ? w : w / h, x = f !== 'aspect-ratio' ? parseFloat(v) : v.split('/').map(Number).reduce((a, b) => a / b); return k === 'max' ? n <= x : n >= x; }) && !/reduced/.test(q);
  css = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g, (_, q, b) => (media(q) ? b : ''));
  for (const m of css.matchAll(/:root\{([^}]*)\}/g)) for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (d.trim().startsWith('--')) vars[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  for (let i = 0; i < 5; i++) css = css.replace(/env\([^)]*\)/g, '0px').replace(/var\((--[\w-]+)\)/g, (m, n) => (['--c', '--n', '--s', '--sw', '--on', '--p', '--i', '--k', '--x', '--y'].includes(n) ? m : vars[n] ?? m));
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
  return css.replace(/(?<![\w-])translate:([^;}]+)/g, (_, v) => `transform:translate(${v.trim().split(/\s+/).join(',')})`).replace(/inset:0/g, 'left:0;top:0;right:0;bottom:0').replace(/background:linear-gradient\(to right,currentColor[^;]*;/g, '').replace(/display:grid;place-items:center/g, 'display:flex;align-items:center;justify-content:center').replace(/display:grid;justify-items:center;align-content:center/g, 'display:flex;flex-direction:column;align-items:center').replace(/display:grid;justify-items:center/g, 'display:flex;flex-direction:column;align-items:center');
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
it.skipIf(!process.env.GLDIR)('导出画面', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance'] }); mkdirSync('.cache/pages', { recursive: true });
  const css = readFileSync('src/ui/style.css', 'utf8').replace(/canvas/g, 'img').replace(/calc\((\d+)px \+ var\(--i\)\*(\d+)px\)/g, 'calc($1px + 4*$2px)').replace(/grid-column:1\/-1/g, 'grid-column:span 2').replace(/\.switch>span/g, '.switch>.sw').replace(/input:checked\+span/g, 'input:checked+.sw'), [name, W, H] = SIZES.find(s => s[0] === process.env.SIZE)!, { stage, gl, size } = lab(1280, 1280);
  document.body.innerHTML = '<div id="app"></div>'; localStorage.clear();
  if (process.env.USED) localStorage.setItem('kada-course-v1', JSON.stringify({ done: { '1-1': { on: '2026-01-01', times: 0, next: '2026-01-02' }, '1-2': { on: '2026-01-01', times: 1, next: '' }, '1-3': { on: '2026-01-01', times: 0, next: '2099-01-02' }, '2-1': { on: '2026-01-01', times: 0, next: '2026-01-02' } }, last: '3-5', exam: { 1: { first: '2026-01-01', again: '2026-01-03' } } }));
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { const n = this.classList.contains('pad') ? this.children.length : 0, per = Math.floor((board()[0] - 16) / 64); return n ? Math.ceil(n / per) * 60 : 0; } });
  const el = document.getElementById('app')!, app: any = new App(el, () => stage); app.start();
  const step = async (n = 6) => { for (let i = 0; i < n; i++) { app.last = 0; await vi.advanceTimersByTimeAsync(40); app.frame(40); } };
  Object.assign(window, { innerWidth: W, innerHeight: H }); app.fit(); const u = Math.max(0.82, Math.min(1.3, 0.00128 * Math.min(W, H))); const low = H <= 520, tall = H >= W, small = W <= 600, board = (): [number, number] => { const head = (72 + (tall ? 76 : 8)) * u, h = H - head - 16 * u; return tall ? [Math.round(small ? W : W - 32 * u), Math.round(h * (small ? 0.45 : 0.54))] : [Math.round((W - 20 * u) * (low ? 0.5 : 1.38 / 2.38)), Math.round(h)]; };
  const r0 = () => { if (!process.env.USED) app.store.data.level = 1; app.show('home'); };
  const snap = async (tag: string, tall = 0) => {
    const [vw, vh] = board(); size(vw, vh); await step(12); const h = tall || H, copy = el.cloneNode(true) as HTMLElement, view = app.player ? grab(gl, vw, vh) : null;
    const slot = copy.querySelector('.slot'); if (slot && view) slot.innerHTML = `<img style="position:absolute;left:0;top:0;width:${vw}px;height:${vh}px" src="data:image/png;base64,${view.toBuffer('image/png').toString('base64')}">`;
    copy.querySelectorAll('.switch>span').forEach(x => x.classList.add('sw')); copy.querySelectorAll('[hidden]').forEach(x => x.remove()); copy.querySelectorAll('svg').forEach(x => x.setAttribute('xmlns', 'http://www.w3.org/2000/svg'));
    el.replaceWith(copy); const sheet = resolve(flatten(css, W, H), copy);
    writeFileSync(`.cache/pages/${name}-${tall ? 'tall-' : ''}${tag}.html`, `<!doctype html><meta charset=utf-8><style>@page{size:${W}px ${h}px;margin:0}*{box-sizing:border-box;min-width:0}html,body{width:${W}px;height:${h}px;margin:0}#app{width:${W}px;height:${h}px;overflow:hidden}${sheet}.pad{pointer-events:none}</style>${copy.outerHTML.replace(/<button/g, '<div').replace(/<\/button>/g, '</div>').replace(/<summary/g, '<div').replace(/<\/summary>/g, '</div>').replace(/<details/g, '<div').replace(/<\/details>/g, '</div>')}`);
    copy.replaceWith(el);
  };
  await step(40); await snap('hello'); r0(); await step(40); await snap('home', H + 500);
  app.show('gallery'); await step(40); await snap('gallery', H + 900); app.show('parent'); await snap('parent', H + 500); app.show('home');
  const open = async (id: string, i: number) => { app.learn(lessonById(id)); app.player.go(i); await step(2); };
  for (const [id, i] of (process.env.PAGES ?? '1-2:0 1-2:1 1-2:3 3-5:2 3-5:3 5-7:1 6-4:1 6-8:3').split(' ').map(x => x.split(':'))) { await open(id, Number(i)); if (process.env.HELP) { app.player.help(); app.player.help(); } await snap(`${id}-${i}`); }
  vi.useRealTimers();
}, 100000);
