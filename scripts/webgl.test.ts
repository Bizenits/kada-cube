// @vitest-environment jsdom
/** 用真正的 WebGL 跑一遍舞台（需要另外装 gl，并设 GLDIR）：查着色器、材质和每一帧有没有出错 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { expect, it, vi } from 'vitest';
import { POLY_IDS, poly } from '../src/poly/puzzles.ts';
import { VIEWS } from '../src/courses/views.ts';
import { LESSONS } from '../src/lessons/lessons.ts';
import { courseById, COURSES } from '../src/courses/courses.ts';
import { App } from '../src/ui/app.ts';
import { Stage } from '../src/stage/stage.ts';

function screen(W: number, H: number) {
  vi.restoreAllMocks();
  const createGL = createRequire(`${process.env.GLDIR}/x.js`)('gl');
  const gl = createGL(W, H, { createWebGL2Context: true, preserveDrawingBuffer: true, antialias: true }); expect(gl).toBeTruthy();
  const real = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((t: string) => (t === 'canvas' ? createCanvas(256, 256) : real(t))) as never);
  const el: any = real('div'); el.getContext = () => gl; el.setPointerCapture = () => {}; el.style = {}; el.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: H });
  // 这个库没有三维贴图，我们也用不到
  for (const k of ['texImage3D', 'texSubImage3D', 'texStorage3D']) gl[k] ??= () => {};
  // 也没有顶点数组对象：自己记下每一组的设置，切换时重放一遍
  if (!gl.createVertexArray) {
    type Vao = { on: Set<number>; ptr: Map<number, [unknown, unknown[]]>; index: unknown }; const make = (): Vao => ({ on: new Set(), ptr: new Map(), index: null }), base = make(); let now = base, array: unknown = null;
    const raw = { bind: gl.bindBuffer.bind(gl), on: gl.enableVertexAttribArray.bind(gl), off: gl.disableVertexAttribArray.bind(gl), ptr: gl.vertexAttribPointer.bind(gl) };
    gl.bindBuffer = (t: number, b: unknown) => { if (t === gl.ELEMENT_ARRAY_BUFFER) now.index = b; else if (t === gl.ARRAY_BUFFER) array = b; raw.bind(t, b); };
    gl.enableVertexAttribArray = (i: number) => { now.on.add(i); raw.on(i); }; gl.disableVertexAttribArray = (i: number) => { now.on.delete(i); raw.off(i); };
    gl.vertexAttribPointer = (i: number, ...a: unknown[]) => { now.ptr.set(i, [array, a]); raw.ptr(i, ...a); };
    gl.createVertexArray = make; gl.deleteVertexArray = () => {};
    gl.bindVertexArray = (v: Vao | null) => { now = v ?? base; for (let i = 0; i < 16; i++) if (!now.on.has(i)) raw.off(i); for (const [i, [b, a]] of now.ptr) if (b) { raw.bind(gl.ARRAY_BUFFER, b); raw.ptr(i, ...a); } for (const i of now.on) raw.on(i); raw.bind(gl.ARRAY_BUFFER, array); raw.bind(gl.ELEMENT_ARRAY_BUFFER, now.index); };
  }
  gl.texStorage2D ??= (t: number, n: number, f: number, w: number, h: number) => { for (let i = 0; i < n; i++) up0(t, i, gl.RGBA, Math.max(1, w >> i), Math.max(1, h >> i), 0, gl.RGBA, gl.UNSIGNED_BYTE, null); void f; };
  const up0 = gl.texImage2D.bind(gl);
  // 贴图从普通画布变成像素
  const up = gl.texImage2D.bind(gl); gl.texImage2D = (...a: any[]) => { const im = a.at(-1); if (im?.getContext) { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height); up(a[0], a[1], a[2], im.width, im.height, 0, a[3], a[4], new Uint8Array(d.data.buffer)); } else up(...a); };
  const sub = gl.texSubImage2D.bind(gl); gl.texSubImage2D = (...a: any[]) => { const im = a.at(-1); if (im?.getContext) { const d = im.getContext('2d').getImageData(0, 0, im.width, im.height); sub(a[0], a[1], a[2], a[3], im.width, im.height, a[4], a[5], new Uint8Array(d.data.buffer)); } else sub(...a); };
  const errors: string[] = []; vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.join(' ').slice(0, 400)); });
  return { gl, el, errors };
}
it.skipIf(!process.env.GLDIR)('真的画出来', async () => {
  mkdirSync('.cache', { recursive: true });
  const W = 256, H = 256, { gl, el, errors } = screen(W, H);
  const stage = new Stage(el), all = [...LESSONS.map(l => l.id), ...POLY_IDS], sheet = createCanvas(W * 7, H * 3), g = sheet.getContext('2d'); g.fillStyle = '#ffc93c'; g.fillRect(0, 0, sheet.width, sheet.height);
  const times: string[] = [];
  for (const [i, id] of all.entries()) {
    const kid = LESSONS.find(l => l.id === id);
    if (kid) { stage.load(kid); stage.show(kid.round('link', 0, () => 0.4).state); const m = Object.values(kid.puzzle.moves)[0]; stage.glow(m); void stage.turn(m, false); stage.frame(200); }
    else { const p = poly(id); stage.poly.load(p, VIEWS[id], i % 2 === 0, false); stage.poly.show(p.scramble(Math.random).state); stage.poly.hint(2, p.spec.scramble[0]); stage.poly.scene.home([{ cell: 0, slot: 1 }]); stage.frame(400); }
    const t = performance.now(); for (let k = 0; k < 5; k++) stage.frame(16); times.push(`${id} ${((performance.now() - t) / 5).toFixed(1)}ms`);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const c = createCanvas(W, H), k = c.getContext('2d'), img = k.createImageData(W, H); for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); k.putImageData(img, 0, 0);
    if (!px.some(v => v > 0)) console.log('空白', id, 'getError', gl.getError(), errors.slice(0, 2).join('\n'), JSON.stringify((stage as any).gl.info.render), JSON.stringify((stage as any).gl.info.programs?.map((q: any) => [q.name, gl.getProgramParameter(q.program, gl.LINK_STATUS), gl.getProgramInfoLog(q.program)])));
    expect(px.some(v => v > 0), id).toBe(true); g.drawImage(c, (i % 7) * W, Math.floor(i / 7) * H);
  }
  writeFileSync('.cache/webgl.png', sheet.toBuffer('image/png'));
  console.log(times.join(' | ')); expect(errors).toEqual([]);
}, 60000);

/** 从开门到学完一课：手指顺着屏幕上的箭头拖，画面、课堂和手势全是真的 */
for (const [band, course, unit] of COURSES.flatMap(c => c.units.map(u => [c.band, c.id, u.id] as const))) it.skipIf(!process.env.GLDIR)(`手指顺着箭头拖，学完 ${band} ${course} ${unit}`, async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance'] });
  const [W, H] = (process.env.SIZE ?? '600x600').split('x').map(Number), { el: canvas, errors } = screen(W, H); localStorage.clear();
  localStorage.setItem('kada-cube-v1', JSON.stringify({ band, passed: [], allOpen: true, today: { date: '', wins: {} } }));
  document.body.innerHTML = '<div id="app"></div>'; const root = document.getElementById('app')!; root.getBoundingClientRect = canvas.getBoundingClientRect;
  const app: any = new App(root, () => new Stage(canvas)); app.start(); app.session.minutes = 0;
  app.stage.gl.render = () => {}; // 上面已经看过画面，这里只看手势和课堂，省时间
  const c = courseById(course); app.course = c; app.origin = 'course'; void app.learn(c, c.units.find(u => u.id === unit), 'look', true);
  const step = async (n = 1) => { for (let i = 0; i < n; i++) { app.last = 0; await vi.advanceTimersByTimeAsync(40); app.frame(40); } };
  const fire = (type: string, x: number, y: number) => { const e: any = new Event(type); Object.assign(e, { pointerId: 1, clientX: x, clientY: y }); canvas.dispatchEvent(e); };
  let drags = 0, missed = 0; const lost: string[] = [];
  for (let i = 0; i < 1500 && root.querySelector<HTMLElement>('.party')!.hidden; i++) {
    await step(3); const coach = app.coach; if (!coach?.canAct || app.stage.moving) continue;
    coach.help(); await step(2); const want = coach.wanted, path = app.stage.poly.path; if (!want || !path) continue;
    const s = app.stage, at = (k: number) => s.screen(s.poly.scene.world(path.at(k))), p = at(0.3), q = at(0.75), before = coach.state;
    fire('pointerdown', p.x, p.y); for (let k = 1; k <= 5; k++) { fire('pointermove', p.x + (q.x - p.x) * k / 5, p.y + (q.y - p.y) * k / 5); app.frame(16); } fire('pointerup', q.x, q.y); await step(14);
    drags++; if (process.env.TRACE && drags < 24) console.log('| ', coach.phase, '要', want, '→', coach.since.at(-1) ?? '(新的一步)', 'n', coach.wanted);
    if (coach.state === before) { missed++; lost.push(want); const chip = root.querySelector<HTMLElement>('.strip [data-do=press]'); chip?.click(); await step(14); }
  }
  console.log(`| ${course} ${unit}：拖了 ${drags} 次，没转成 ${missed} 次 ${[...new Set(lost)].join(' ')}`);
  expect(root.querySelector<HTMLElement>('.party')!.hidden).toBe(false); expect(errors).toEqual([]); expect(app.store.data.passed).toContain(`${course}/${unit}`);
  vi.useRealTimers(); vi.restoreAllMocks();
}, 60000);

it.skipIf(!process.env.GLDIR)('3-4 岁四课：手指点小手指的地方，一路学完', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance'] });
  const [W, H] = (process.env.SIZE ?? '600x600').split('x').map(Number), { el: canvas, errors } = screen(W, H); localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>'; const root = document.getElementById('app')!; root.getBoundingClientRect = canvas.getBoundingClientRect;
  const app: any = new App(root, () => new Stage(canvas)); app.start(); app.session.minutes = 0; app.stage.gl.render = () => {};
  const step = async (n = 1) => { for (let i = 0; i < n; i++) { app.last = 0; await vi.advanceTimersByTimeAsync(40); app.frame(40); } };
  const fire = (type: string, x: number, y: number) => { const e: any = new Event(type); Object.assign(e, { pointerId: 1, clientX: x, clientY: y }); canvas.dispatchEvent(e); };
  for (const l of LESSONS) {
    void app.play(l, 'look', true); let taps = 0, missed = 0;
    for (let i = 0; i < 500 && root.querySelector<HTMLElement>('.party')!.hidden; i++) {
      await step(3); const r = app.runner; if (!r?.canAct || app.stage.moving) continue;
      const m = r.answer()[0]; if (!m) continue; const p = app.stage.screen(app.stage.cube.touchPoint(m)), before = r.state;
      app.stage.glow(m); fire('pointerdown', p.x, p.y); fire('pointerup', p.x, p.y); await step(20); taps++;
      if (r.canAct && r.round) expect(app.stage.cube.current, '画面和课堂对得上').toEqual(r.state);
      if (r.state === before) { missed++; console.log(`|   没转 ${l.id} ${r.phase} ${m.id} ${Math.round(p.x)},${Math.round(p.y)} ${JSON.stringify(app.stage.hit(p.x,p.y))} anims ${app.stage.anims.size} mode ${app.stage.mode} can ${r.canAct} ph ${r.phase}`); void r.act(m.id); await step(20); }
    }
    console.log(`| ${l.id}：点了 ${taps} 次，没转成 ${missed} 次`);
    expect(root.querySelector<HTMLElement>('.party')!.hidden, l.id).toBe(false); expect(missed, l.id).toBe(0);
  }
  expect(errors).toEqual([]); vi.useRealTimers(); vi.restoreAllMocks();
}, 60000);
