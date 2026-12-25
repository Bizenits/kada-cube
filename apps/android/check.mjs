/** 在开着的模拟器或者平板上检查应用：node apps/android/check.mjs <结果文件夹> '{"all":["1-1"],"speed":6}' 或 '{"touch":["1-4"]}' */
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [out, text = '{}'] = process.argv.slice(2), job = JSON.parse(text), APP = 'cube.kada.app'; mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28 }), sh = (...a) => adb('shell', ...a).toString().trim(), sleep = ms => new Promise(r => setTimeout(r, ms));
const note = o => { const t = typeof o === 'string' ? o : JSON.stringify(o); console.log(t); appendFileSync(`${out}/log.txt`, `${t}\n`); };
export const snap = name => writeFileSync(`${out}/${name}.png`, adb('exec-out', 'screencap', '-p'));

let socket, count = 0; const open = new Map();
/** 接上应用里的网页 */
async function join() {
  for (let i = 0; i < 60; i++) {
    try {
      const pid = sh('pidof', APP); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      const page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(p => p.type === 'page' && p.url.includes('kada')); if (!page) throw 0;
      socket = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, x) => { socket.onopen = r; socket.onerror = x; });
      socket.onmessage = e => { const m = JSON.parse(e.data); open.get(m.id)?.(m); open.delete(m.id); }; socket.onclose = () => { for (const f of open.values()) f({ error: '网页断开了' }); open.clear(); }; return;
    } catch { await sleep(1000); }
  }
  throw Error('接不上应用里的网页');
}
const run = code => new Promise((r, x) => { if (socket.readyState !== 1) return x(Error('网页断开了')); const id = ++count; open.set(id, m => { const v = m.result; if (m.error || v?.exceptionDetails) x(Error(JSON.stringify(m.error ?? v.exceptionDetails.exception?.description))); else r(v.result.value); }); socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, returnByValue: true, awaitPromise: true } })); });
const once = async () => { sh('am', 'force-stop', APP); sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`); await join(); for (let i = 0; i < 100 && !(await run('!!window.kadaApp')); i++) await sleep(200); await run(readFileSync(new URL('../probe.js', import.meta.url), 'utf8')); };

/** 应用刚打开时网页可能重来一次，断开了就再接 */
const launch = async () => { for (let i = 0; ; i++) { try { await once(); await sleep(1500); await run('1'); return; } catch (e) { note({ again: String(e.message) }); if (i === 3) { snap('bad-launch'); throw e; } } } };

let bad = 0;
/** 刚装好的头一两分钟，系统可能把画面重开一次（应用自己会回到原来那一页），检查就从这一课重来，最多两次 */
const steady = async go => { for (let i = 0; ; i++) { try { return await go(); } catch (e) { note({ again: String(e.message) }); if (i === 2) throw e; await sleep(5000); } } };
if (job.all) await steady(async () => {
  await launch(); await run(`void __walk.start(${JSON.stringify(job)})`); let quiet = Date.now();
  for (;;) {
    const s = JSON.parse(await run('JSON.stringify({lines:__walk.take(),want:__walk.want,over:__walk.over})'));
    for (const l of s.lines) { quiet = Date.now(); if (/"wrong"/.test(l)) bad++; note(l); }
    if (s.want) { snap(s.want); quiet = Date.now(); await run('__walk.go()'); continue; }
    if (s.over) break; if (Date.now() - quiet > 180000) { bad++; note({ wrong: '三分钟没有动静' }); snap('stuck'); break; }
    await sleep(150);
  }
});
for (const id of job.touch ?? []) await steady(async () => {
  await launch(); await run(`void __walk.start({watch:${JSON.stringify(id)}})`); const dpr = await run('devicePixelRatio'), px = n => Math.round(n * dpr); let last = '', same = 0, swipes = 0, k = 0;
  for (;;) {
    const s = await run('__walk.sign'), [what, ...n] = s.split(' '); if (what === 'end') { if (!s.startsWith('end ok')) bad++; note({ id, touch: s, swipes }); break; }
    if (s === last && what !== 'wait') { if (++same > 25) { bad++; note({ id, wrong: `卡在 ${s}` }); snap(`bad-touch-${id}`); break; } } else if (s !== last) { same = 0; last = s; }
    if (what === 'tap') { sh('input', 'tap', px(n[0]), px(n[1])); await sleep(500); }
    else if (what === 'swipe') { if (swipes++ % 5 === 0) snap(`touch-${id}-${String(k++).padStart(2, '0')}`); sh('input', 'swipe', px(n[0]), px(n[1]), px(n[2]), px(n[3]), 260); await sleep(450); }
    else await sleep(200);
  }
  snap(`touch-${id}-end`);
});
/** 返回键、退到后台、关掉再开 */
if (job.life) {
  const place = () => run('kadaApp.place'), key = k => sh('input', 'keyevent', k); await launch();
  const want = (name, ok) => { note({ life: name, ok }); if (!ok) { bad++; snap(`bad-life-${bad}`); } };
  const heard = await run('__walk.hear().then(JSON.stringify)'); note(JSON.parse(heard)); want('录好的声音放得出来', !heard.includes('wrong'));
  await run(`kadaApp.store.data.level=5,kadaApp.show('home'),document.querySelector('[data-lesson="5-2"]').click()`); await run(`document.querySelector('[data-do=next]').click()`); await sleep(500);
  want('上课时屏幕常亮', /KEEP_SCREEN_ON/.test(sh('dumpsys', 'window', 'windows')));
  for (let i = 0; i < 40 && !(await run('kadaApp.player.demo.playing')); i++) await sleep(300); want('示范自己开始了', await run('kadaApp.player.demo.playing'));
  key('KEYCODE_HOME'); await sleep(1500); sh('am', 'start', '-n', `${APP}/.MainActivity`); await sleep(1500);
  want('退到后台，示范停下，回来还在同一页', (await run('kadaApp.player.demo.playing===false&&kadaApp.player.at===1')));
  sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); const was = await run('innerWidth>innerHeight'); const at = Number(sh('settings', 'get', 'system', 'user_rotation')) || 0;
  sh('settings', 'put', 'system', 'user_rotation', String((at + 1) % 4)); await sleep(2500); snap('life-turned'); want('转过屏幕，还在同一页', (await run('innerWidth>innerHeight')) !== was && (await run('kadaApp.player.at===1')));
  const rows = () => run(`(()=>{const a=document.querySelector('.board .slot').getBoundingClientRect(),b=document.querySelector('.desk').getBoundingClientRect(),out=[...document.querySelectorAll('.desk button')].filter(x=>x.scrollWidth>x.clientWidth+1).length;return (innerHeight>=innerWidth?b.top>=a.bottom-2:b.left>=a.right-2)&&!out})()`);
  want('转过屏幕，排版跟着变', await rows());
  sh('settings', 'put', 'system', 'user_rotation', String(at)); await sleep(2000);
  await run('__walk.steal()'); await sleep(4500); const st = await run('JSON.stringify(__walk.state())'); note({ steal: st }); want('显卡收走画布，自己换一块接着画', JSON.parse(st).revived === 1 && JSON.parse(st).ink > 8); snap('life-stolen');
  sh('settings', 'put', 'global', 'always_finish_activities', '1'); key('KEYCODE_HOME'); await sleep(2500); sh('am', 'start', '-n', `${APP}/.MainActivity`); await sleep(4000); await join(); want('被系统关掉再回来，还在同一页', await run('kadaApp.player?.at===1')); sh('settings', 'put', 'global', 'always_finish_activities', '0');
  key('KEYCODE_BACK'); await sleep(900); want('返回键回到课程表', (await place()) === 'home'); snap('life-home');
  await launch(); want('关掉再开，记得上到哪一课', (await run(`document.querySelector('.go').dataset.lesson`)) === '5-2'); await run(`document.querySelector('.go').click()`); want('接着上，回到那一页', await run('kadaApp.player.at===1'));
  await run('kada.back()'); key('KEYCODE_BACK'); await sleep(1200); want('课程表里按返回，离开应用', !sh('dumpsys', 'window').match(/mCurrentFocus.*cube\.kada\.app/));
  want('没有联网权限', !/android\.permission\.INTERNET/.test(sh('dumpsys', 'package', APP)));
}
for (const l of adb('logcat', '-d', '-s', 'kada:I').toString().split('\n')) if (l.includes('first page')) note({ first: l.split('first page ')[1].trim() });
socket?.close(); note({ bad }); process.exit(bad ? 1 : 0);
