/* 检查用的脚本，只在测试时放进应用里。它看着页面，说出“下一下该点哪里、该往哪滑”，
   可以自己动手（把 85 课全走一遍），也可以把话写在屏幕角上，让外面用真的触摸来做。 */
(() => {
  const app = () => window.kadaApp, player = () => app().player, act = () => app().stage.poly, $ = s => document.querySelector(s);
  const frame = () => new Promise(r => requestAnimationFrame(() => r())), sleep = ms => new Promise(r => setTimeout(r, ms));
  let job = {}, said = [], hold = null, lines = [];
  const log = o => { const t = JSON.stringify(o); lines.push(t); try { window.webkit.messageHandlers.kada.postMessage(['probe', 'log', t]); } catch { /* 安卓从外面读 */ } };
  /** 请外面给屏幕拍一张 */
  const shot = async name => { if (job.shots === false) return; await frame(); await frame(); const w = new Promise(r => { hold = r; }); walk.want = name; try { window.webkit.messageHandlers.kada.postMessage(['probe', 'shot', name]); } catch { /* 安卓从外面读 */ } await w; };
  const walk = { want: null, over: false, error: null, sign: '', take: () => lines.splice(0), go: () => { walk.want = null; const h = hold; hold = null; h && h(); } };
  window.__walk = walk;

  const middle = el => { el.scrollIntoView({ block: 'nearest' }); const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const canvas = () => app().stage.canvas.getBoundingClientRect();
  const mul = (g, v) => g.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  /** 顺着箭头：起点和终点 */
  const arrow = () => { const a = act(), b = canvas(); if (!a.path || !a.drawn || !a.strong) return null; const at = k => { const q = app().stage.screen(a.scene.world(a.path.at(k))); return [b.left + q.x, b.top + q.y]; }; return [0.12, 0.3, 0.5, 0.7, 0.88].map(at); };
  const tap = el => ({ do: 'tap', at: middle(el), el });
  let asked = '';
  /** 现在该做什么 */
  function next() {
    const p = player(); if (!p) return { do: 'end', ok: false, why: '课没有打开' };
    const s = p.now, go = $('[data-do=next]');
    if (p.busy || app().stage.moving) return { do: 'wait' };
    if (s.kind === 'talk') return tap(go);
    if (s.kind === 'demo') { const d = p.demo; if (d.playing) return { do: 'wait' }; if (d.at === d.ids.length) return tap(go); return tap($(job.play ? '[data-do=play]' : '[data-do=more]')); }
    if (s.kind === 'book') { if (!p.drill) { if (asked === 'book') { asked = ''; return tap(go); } const c = $('[data-card]'); if (c) return tap(c); return tap($('[data-do=mine]')); } if (p.drill.done) { asked = 'book'; return tap($('[data-do=book]')); } }
    if (s.kind === 'ask') { const f = $('[data-do=finish]:not([hidden])'); if (f) return tap(f); return { do: 'end', ok: app().store.learned(p.course.lesson.id) }; }
    if (s.kind === 'task') {
      const t = s.task;
      if (t.kind === 'timer') return tap(go);
      if (t.kind === 'quiz') { const b = document.querySelectorAll('.options button')[t.answer]; return b.disabled ? tap(go) : tap(b); }
      if (t.kind === 'find') {
        if (!p.pick) return tap(go);
        const a = act(), q = a.poly, st = a.scene.stateNow(), b = canvas();
        for (let y = 30; y < b.height; y += 16) for (let x = 20; x < b.width; x += 16) { const h = a.hit(x, y); if (h && t.yes(q.cells[h.cell], mul(q.group[st[h.cell]], q.cells[h.cell].c), h.cell)) return { do: 'tap', at: [b.left + x, b.top + y] }; }
        return { do: 'end', ok: false, why: '看不见要找的那块' };
      }
      if (t.kind === 'call') { if (!p.call) return tap(go); if (!act().strong || act().hinted?.id !== p.call) act().hint(2, p.call); const w = arrow(); return w ? { do: 'swipe', way: w, want: p.call } : { do: 'wait' }; }
      if (p.drill.done) { if (p.won < s.count && s.count > 1 && walk.did < 1) { walk.did++; return tap($('[data-do=another]')); } return tap(go); }
      if (!p.spoiled) return tap($('[data-do=help]'));
    }
    if (p.drill && p.drill.done) return tap(go);
    const w = arrow(); return w ? { do: 'swipe', way: w, want: p.drill.next } : { do: 'wait' };
  }

  // ---- 对不对 ----
  /** 从显卡里读出现在的画面，和“目标”画出来的比：亮着的块要一模一样 */
  function picture() {
    const st = app().stage, sc = st.poly.scene, p = player(), d = p.drill, now = sc.stateNow().slice(), want = d.task.target(d.state) ?? d.state;
    const read = () => { st.frame(0); const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(st.canvas, 0, 0, 400, 300); return g.getImageData(0, 0, 400, 300).data; };
    sc.bare(st.poly.poly.id === 'mirror'); const a = read(); sc.setState(want); const b = read(); sc.setState(now); sc.bare(false); st.frame(0);
    let diff = 0, ink = 0; for (let i = 0; i < a.length; i += 4) { if (a[i + 3] > 200) ink++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) diff++; }
    return { diff, ink };
  }
  /** 有没有东西跑出屏幕、字被切掉、魔方太小 */
  function tidy() {
    const bad = [], W = innerWidth, H = innerHeight;
    if (document.documentElement.scrollWidth > W + 1) bad.push(`整页宽了 ${document.documentElement.scrollWidth - W}`);
    for (const b of document.querySelectorAll('.play button, .play h2, .play .say')) {
      const r = b.getBoundingClientRect(); if (!r.width || b.closest('.pad') || b.closest('.strip')) continue; const name = (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 12);
      if (r.left < -1 || r.right > W + 1) bad.push(`${name} 跑到两边外面`);
      if (b.tagName === 'BUTTON' && (r.height < 40 || r.width < 40)) bad.push(`${name} 太小 ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (b.scrollWidth > b.clientWidth + 2) bad.push(`${name} 字被切掉`);
    }
    const f = $('.play footer')?.getBoundingClientRect(); if (f && f.height && f.bottom > H + 1) bad.push('最下面一排看不见');
    const v = $('.view'); if (v && !v.hidden) { const r = v.getBoundingClientRect(); if (r.height < 200) bad.push(`魔方只有 ${Math.round(r.height)} 高`); const s = app().stage, p = act().poly; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of p.cells) for (const g of c.faces) for (const q of g.pts) { const e = s.screen(act().scene.world(q)); x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); y0 = Math.min(y0, e.y); y1 = Math.max(y1, e.y); } if (x0 < -2 || y0 < -2 || x1 > r.width + 2 || y1 > r.height + 2) bad.push(`魔方画到外面去了 ${[x0, y0, x1, y1].map(Math.round)}`); if (Math.max((x1 - x0) / r.width, (y1 - y0) / r.height) < 0.4) bad.push('魔方太小'); }
    // 参考图和小图：要有东西，而且在正中间。抄错了画面，图就会是空的或者歪在一边
    for (const c of document.querySelectorAll('.goal:not([hidden]) img')) { const why = blank(c); if (why) bad.push(`参考图${why}`); }
    return bad;
  }
  /** 显卡偶尔交白卷，应用会过一会儿再拍。这里最多等 8 秒，还是空的才算错 */
  async function healed() { const t = Date.now(); for (let c; (c = $('.goal:not([hidden]) img')) && blank(c) && Date.now() - t < 8000;) await sleep(100); return Date.now() - t; }
  /** 模拟器太忙时，画布会被收走，应用一两秒后自己换一块。所以画布空着就等一等，8 秒还是空的才算错；有画面但对不上，马上算错 */
  async function seen() { const t = Date.now(); const gone = () => !c.ink || app().stage.gl.getContext().isContextLost(); let c = picture(); if (!gone()) return c; while (gone() && Date.now() - t < 8000) { await sleep(300); c = picture(); } log({ blankMs: Date.now() - t, state: walk.state() }); return c; }
  /** 课上的魔方现在看不看得见：数一数画布上有东西的点，百分之几 */
  function ink() { const st = app().stage; st.frame(0); const c = document.createElement('canvas'); c.width = 100; c.height = 75; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(st.canvas, 0, 0, 100, 75); const d = g.getImageData(0, 0, 100, 75).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return Math.round(n / 75); }
  walk.ink = ink; walk.state = () => { const st = app().stage; return { ink: ink(), lost: st.gl.getContext().isContextLost(), revived: st.revived, album: st.album.notes }; };
  /** 假装显卡把画布收走，而且不还 */
  walk.steal = () => app().stage.gl.getContext().getExtension('WEBGL_lose_context').loseContext();
  function blank(c) {
    const im = c; if (!im.complete || im.naturalWidth !== 260) return '是空的'; c = document.createElement('canvas'); c.width = c.height = 260; let d; try { const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); d = g.getImageData(0, 0, c.width, c.height).data; } catch { return '读不出来'; } let n = 0, x = 0, y = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; const k = i / 4; x += k % c.width; y += Math.floor(k / c.width); }
    if (n < c.width * c.height * 0.03) return '是空的'; x /= n * c.width; y /= n * c.height; return x < 0.35 || x > 0.65 || y < 0.3 || y > 0.7 ? `歪了 ${x.toFixed(2)} ${y.toFixed(2)}` : '';
  }

  // ---- 自己动手 ----
  const fire = (type, x, y) => app().stage.canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: x, clientY: y }));
  async function obey(n) {
    if (n.do === 'tap') { if (n.el) n.el.click(); else { fire('pointerdown', ...n.at); fire('pointerup', ...n.at); } return; }
    fire('pointerdown', ...n.way[0]); for (const q of n.way.slice(1)) { fire('pointermove', ...q); if (job.speed < 3) await frame(); } fire('pointerup', ...n.way.at(-1));
  }
  /** 课程表一次只放一级，先翻到那一级 */
  function level(id) { app().store.data.level = Number(id[0]); app().show('home'); }
  async function lesson(id, turns = { n: 0 }) {
    asked = ''; level(id); const open = document.querySelector(`[data-lesson="${id}"]`); if (!open) throw Error(`没有 ${id}`); open.click(); player().auto = false; await frame(); await frame();
    let page = -1, idle = 0, pics = 0;
    for (let k = 0; k < 6000; k++) {
      const p = player();
      if (p && p.at !== page) { page = p.at; walk.did = 0; await frame(); await frame(); const late = await healed(); const bad = tidy(); log({ late: late > 100 ? late : undefined, id, page, kind: p.now.kind + (p.now.task ? `/${p.now.task.kind}` : ''), title: $('.page h2')?.textContent, bad: bad.length ? bad : undefined }); if (bad.some(b => b.startsWith('参考图'))) log({ id, page, wrong: bad.join('、'), state: walk.state() }); if (job.each || page === 0) await shot(`${id}-${String(page).padStart(2, '0')}`); }
      const n = next(); if (n.do === 'end') { if (!n.ok) throw Error(n.why || '没有记下学完了'); break; }
      if (n.do === 'wait') { if (++idle > 900) throw Error(`第 ${page + 1} 页卡住了`); await frame(); continue; } idle = 0;
      const d = p.drill, before = d ? d.past.length : 0, call = p.won, first = n.do === 'swipe' && job.each && before === 0;
      if (first) await shot(`${id}-${String(page).padStart(2, '0')}-a`);
      await obey(n); if (n.do !== 'swipe') continue;
      turns.n++; for (let i = 0; i < 300 && (p.busy || app().stage.moving); i++) await frame(); await frame();
      if (p.now.task?.kind === 'call') { if (p.won !== call + 1 && p.call) throw Error(`口令 ${n.want} 没有算对`); continue; }
      if (d.past.at(-1) !== n.want || d.past.length !== before + 1) throw Error(`第 ${page + 1} 页该转 ${n.want}，转成了 ${d.past.slice(before)}`);
      const note = $('.note[role=status]')?.textContent ?? '', yes = /做好了|和老师一样/.test(note);
      if (yes !== d.done) throw Error(`说的话和魔方不一样：“${note}”，其实${d.done ? '做好了' : '没做好'}`);
      if (d.done) { const c = await seen(); pics++; if (c.diff > (act().poly.id === 'skewb' ? 400 : 12) || c.ink < 3000) { log({ id, page, wrong: '画面和目标不一样', ...c }); await shot(`bad-${id}-${page}`); } if (job.each || pics === 1) await shot(`${id}-${String(page).padStart(2, '0')}-z`); }
    }
    log({ id, done: true, turns: turns.n, pictures: pics, said: said.splice(0).length });
  }
  async function all() {
    const st = app().stage, slow = st.animate.bind(st); st.animate = (ms, f) => slow(ms / job.speed, f);
    const say = app().voice.say.bind(app().voice); app().voice.say = (t, q) => { said.push(t); return say(t, q); }; if (job.speed > 2) app().voice.on = app().sound.on = false;
    log({ device: navigator.userAgent, size: [innerWidth, innerHeight], dpr: devicePixelRatio, voice: app().voice.speaks, shell: document.documentElement.className });
    log({ hear: await walk.hear() }); if (job.pages) { const t = Date.now(), first = [...document.querySelectorAll('[data-shot],[data-photo]')]; await sleep(1500); while (first.some(blank) && Date.now() - t < 40000) await sleep(200); const left = first.filter(blank).length; log({ home: first.length, ms: Date.now() - t }); if (left) log({ wrong: `首页有 ${left} 张小图是空的`, state: app().stage.album.notes }); await sleep(600); await shot('home'); for (const g of ['gallery', 'parent']) { $(`[data-go=${g}]`).click(); await sleep(1200); const t0 = Date.now(), pics = [...document.querySelectorAll('[data-photo]')]; while (pics.some(blank) && Date.now() - t0 < 30000) await sleep(200); if (pics.length) log({ pics: pics.length, ms: Date.now() - t0 + 1200 }); for (const c of pics) { const why = blank(c); if (why) log({ wrong: `${g} 的小图 ${c.dataset.photo} ${why}`, state: app().stage.album.notes }); } await sleep(1500); await shot(g); } $('[data-go=home]').click(); }
    for (const id of job.all) { try { await lesson(id); } catch (e) { log({ id, wrong: String(e.message || e) }); await shot(`bad-${id}`); } app().show('home'); await frame(); }
  }
  /** 告诉外面现在该做什么、在哪里。安卓从外面读，苹果写进一个文件 */
  function say(t) { if (walk.sign === t) return; walk.sign = t; try { window.webkit.messageHandlers.kada.postMessage(['probe', 'sign', t]); } catch { /* 安卓从外面读 */ } }
  /** 录好的声音放得出来吗：放完要花的时间，和这一句的长度差不多 */
  walk.hear = async (text = '你好呀，我是咔咔老师。我们一起来玩魔方吧！') => { const c = app().voice.clip(text), t = Date.now(); if (!c) return { text, wrong: '没有录音' }; await app().voice.play(c); const took = Date.now() - t; return { text, ms: c.ms, took, ...(took < c.ms * 0.8 ? { wrong: '没有放出声音' } : {}) }; };
  /** 打开一课，翻到第 2 页，然后一直报告自己在哪里。stay 写 back 就是接着上 */
  async function life(id) {
    const go = $('.go'); if (id === 'back') { if (!go) { say('lost'); return; } go.click(); } else { level(id); $(`[data-lesson="${id}"]`).click(); await frame(); $('[data-do=next]').click(); }
    for (let n = 0; ; n++) { await sleep(300); const p = player(); say(`here ${p ? `${p.course.lesson?.id} ${p.at}` : 'home'} ${innerWidth} ${innerHeight} ${document.documentElement.classList.contains('tall') ? 'tall' : 'wide'} ${n} ${p ? JSON.stringify(walk.state()).replace(/[{}"\s]/g, '') : ''}`); if (n === 6) walk.steal(); }
  }
  /** 只说不做：告诉外面下一下该做什么 */
  async function watch(id) {
    const tell = say;
    tell('wait'); asked = ''; job.play = true; walk.did = 0; level(id); document.querySelector(`[data-lesson="${id}"]`).click(); let page = -1, seen = 0, wrong = '', fine = Date.now();
    for (;;) {
      const p = player(); if (p && p.at !== page) { page = p.at; walk.did = 0; seen = 0; }
      const pic = $('.goal:not([hidden]) img'), off = pic && blank(pic); if (!off) fine = Date.now(); else if (Date.now() - fine > 8000) wrong = `第 ${page + 1} 页参考图${off}`;
      const n = next(), d = p?.drill; if (n.do === 'end') { tell(n.ok && !wrong ? 'end ok' : `end bad ${wrong || n.why || ''}`); walk.over = true; return; }
      if (d && d.past.length > seen) { seen = d.past.length; const note = $('.note[role=status]')?.textContent ?? ''; if (!p.busy && /做好了|和老师一样/.test(note) !== d.done) wrong = `说的话和魔方不一样：${note}`; }
      const f = q => q.map(v => v.toFixed(0)).join(' '), t = n.do === 'tap' ? `tap ${f(n.at)}` : n.do === 'swipe' ? `swipe ${f(n.way[0])} ${f(n.way[3])} ${seen}` : 'wait';
      tell(t); await sleep(120);
    }
  }
  walk.start = async (j = {}) => { job = { speed: 1, ...j }; for (let i = 0; i < 200 && !window.kadaApp; i++) await sleep(50); try { await (j.watch ? watch(j.watch) : j.stay ? life(j.stay) : all()); } catch (e) { walk.error = String(e.stack || e); log({ wrong: walk.error }); } walk.over = true; log({ over: true }); if (!j.watch) { try { window.webkit.messageHandlers.kada.postMessage(['probe', 'shot', 'over']); } catch { /* 安卓 */ } } };
})();
