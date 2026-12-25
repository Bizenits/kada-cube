/** 各个页面的样子。只负责拼出网页，不管点了以后做什么 */
import type { Band, Course, Unit } from '../courses/courses.ts';
import { COURSES, kin, notation, SONGS, stepWord } from '../courses/courses.ts';
import type { Group, Strip } from '../courses/coach.ts';
import { method } from '../courses/methods.ts';
import { VIEWS } from '../courses/views.ts';
import { FAMILIES } from '../gallery/families.ts';
import { LESSONS } from '../lessons/lessons.ts';
import { base, type Poly } from '../poly/engine.ts';
import { mini } from '../poly/mini.ts';
import { poly } from '../poly/puzzles.ts';
import { LINES } from '../words/zh.ts';
import { ICONS, PICS } from './pics.ts';
import { AGES, BANDS, MINUTES, type Store } from './store.ts';

export const pic = (id: string) => PICS[id] ?? mini(poly(id), VIEWS[id] ?? { yaw: -32, pitch: 24 });
export const move = (id: string, t: string) => mini(poly(id), VIEWS[id] ?? { yaw: -32, pitch: 24 }, t);
const FACE: Record<Band, string> = { a: 'block', b: 'bead', c: 'cube3', d: 'megaminx' };

export const who = () => `<div class="page"><h2>今天谁来玩？</h2><p>请大人选一选年龄，以后可以在家长页里改</p><div class="ages">${BANDS.map(b => `<button data-band="${b}">${pic(FACE[b])}<b>${AGES[b]}</b></button>`).join('')}</div></div>`;

/** 某个年龄段的街上有哪几栋房子 */
export const houses = (b: Band) => (b === 'a' ? LESSONS.map(l => ({ id: l.id, name: LINES[l.id].name })) : COURSES.filter(c => c.band === b).map(c => ({ id: c.id, name: c.name })));
export const mastered = (s: Store, id: string) => s.data.passed.includes(LINES[id] ? id : `${id}/all`);
export function openBand(s: Store, b: Band): boolean {
  const i = BANDS.indexOf(b);
  return s.data.allOpen || i <= BANDS.indexOf(s.band) || houses(BANDS[i - 1]).every(h => mastered(s, h.id));
}
export const openLesson = (s: Store, i: number) => i === 0 || s.data.allOpen || s.data.passed.includes(LESSONS[i - 1].id) || s.data.passed.includes(LESSONS[i].id);
export const openUnit = (s: Store, c: Course, i: number) => i === 0 || s.data.allOpen || s.data.passed.includes(`${c.id}/${c.units[i].id}`) || c.units.slice(0, i).every(u => s.data.passed.includes(`${c.id}/${u.id}`));

export function home(s: Store, at: Band): string {
  return `<div class="tabs" role="tablist">${BANDS.map(b => { const open = openBand(s, b); return `<button role="tab" data-street="${b}" aria-selected="${b === at}"${open ? '' : ' aria-disabled="true"'}>${open ? '' : ICONS.lock}<b>${AGES[b].replace(' 岁', '<i> 岁</i>').replace('以上', '<i>以上</i>')}</b></button>`; }).join('')}</div>
<div class="middle"><ol class="street">${houses(at).map((h, i) => {
    const open = at === 'a' ? openLesson(s, i) : true, done = mastered(s, h.id), c = COURSES.find(x => x.id === h.id), n = c ? c.units.filter(u => s.data.passed.includes(`${c.id}/${u.id}`)).length : 0;
    return `<li><button class="house h${i}" data-${at === 'a' ? 'lesson' : 'course'}="${h.id}"${open ? '' : ' aria-disabled="true"'} aria-label="${h.name}${done ? '，已经学会' : open ? '' : '，还没打开'}"><span class="roof"></span><span class="wall">${pic(h.id)}<b>${h.name}</b>${c ? `<span class="bar" style="--n:${n / c.units.length}" aria-hidden="true"></span>` : ''}</span>${done ? `<i class="star">${ICONS.solo}</i>` : ''}</button></li>`;
  }).join('')}</ol></div>`;
}

/** 这一步学到为止，哪些块有颜色 */
export function lit(c: Course, u: Unit): readonly number[] | null {
  if (u.id === 'all' || u.steps) return null;
  const out: number[] = [];
  for (const ch of method(c.id).slice(0, u.to + 1)) { if (!ch.mine) return null; out.push(...ch.mine); }
  return out;
}
/** 一门课就是一栋楼：从一楼开始，一层一层往上学 */
export function building(s: Store, c: Course, t: (x: string) => string): string {
  const now = c.units.findIndex(u => !s.data.passed.includes(`${c.id}/${u.id}`)), small = c.band === 'b';
  return `<div class="page"><div class="tower"><div class="top"><span class="roof"></span><h2>${c.name}</h2><p>${t(c.kid)}</p></div>
<ol>${c.units.map((u, i) => {
    const open = openUnit(s, c, i), done = s.data.passed.includes(`${c.id}/${u.id}`), p = poly(c.id);
    const p2 = u.steps ? move(c.id, ['U', 'R', 'D', 'U'][i % 4]) : mini(p, VIEWS[c.id], undefined, p.start, lit(c, u));
    return `<li><button data-unit="${u.id}" class="${i === now ? 'now' : ''}${u.id === 'all' ? ' all' : ''}"${open ? '' : ' aria-disabled="true"'} aria-label="第 ${i + 1} 层，${t(u.name)}${done ? '，已经学会' : open ? '' : '，还没打开'}"><i class="no">${i + 1}</i>${p2}<span><b>${t(u.name)}</b>${u.pro && !small ? `<small>${u.pro}</small>` : ''}</span><i class="mark">${done ? ICONS.solo : open ? '' : ICONS.lock}</i></button></li>`;
  }).join('')}</ol><button class="yard" data-free="${c.id}">${ICONS.free}<b>自由玩</b></button></div></div>`;
}

/** 上课时的步骤条：现在唱到哪一句 */
export function strip(c: Course, s: Strip, t: (x: string) => string): string {
  const chip = (id: string, cls: string, i: number, press = false) => { const word = notation(c.id, id); return `<${press ? 'button data-do="press"' : 'span'} class="chip ${cls}" aria-label="${t(stepWord(c.id, id))}">${move(c.id, id)}${c.band === 'b' ? '' : `<b>${word}</b>`}</${press ? 'button' : 'span'}>${i < 0 ? '' : ''}`; };
  const g: Group = s.groups[s.group], song = g.song ? SONGS[g.song] : null;
  const word = s.undo ? '先转回来' : t((song?.lines?.[s.at]) ?? (c.band === 'd' ? '' : stepWord(c.id, g.ids[s.at] ?? g.ids[0])));
  const name = song ? t(song.name) : c.band === 'b' ? '' : '先摆好';
  const many = g.ids.length > 6 ? ' many' : '';
  return `<p>${name ? `<b>${name}</b>` : ''}${word ? `<span>${word}</span>` : ''}</p><div class="chips${many}">${s.undo ? chip(s.undo, 'now undo', 0, true) : ''}${g.ids.map((id, i) => chip(id, i < s.at ? 'done' : i === s.at && !s.undo ? 'now' : '', i, i === s.at && !s.undo)).join('')}</div>`;
}

/** 按键盘：每一层顺着转、倒着转 */
export function pad(p: Poly): string {
  const order = p.id.startsWith('cube') || ['mirror', 'burger3', 'domino', 'floppy', 'tower3', 'tower4'].includes(p.id) ? ['U', 'D', 'R', 'L', 'F', 'B', 'Uw', 'Rw', 'Fw', 'y', 'x', 'z'] : [...new Set([...p.turns.values()].map(t => base(t.id)))];
  const rows = p.id === 'square1' ? [['U1', 'U11'], ['U3', 'U9'], ['D1', 'D11'], ['D3', 'D9'], ['/']] : order.filter(b => p.turns.has(b)).map(b => (p.turns.has(`${b}'`) ? [b, `${b}'`] : [b]));
  return rows.map(r => `<div>${r.map(id => `<button data-key="${id}">${notation(p.id, id)}</button>`).join('')}</div>`).join('');
}

export const gallery = () => FAMILIES.map(f => `<li><button data-family="${f.id}">${PICS[f.pic]}<b>${f.name}</b></button></li>`).join('');
export function sheet(id: string, s: Store): string {
  const f = FAMILIES.find(x => x.id === id)!, toys = f.toys ?? {};
  const lessons = (f.play ?? []).filter(l => openLesson(s, LESSONS.findIndex(x => x.id === l)));
  return `<button class="round close" data-do="close-sheet" aria-label="关上">${ICONS.close}</button>${PICS[f.pic]}<h3>${f.name}</h3><p class="kid">${f.kid}</p>
${lessons.length || f.toys ? `<ul class="toys">${lessons.map(l => `<li><button data-lesson="${l}">${pic(l)}<b>${LINES[l].name}</b></button></li>`).join('')}${Object.entries(toys).map(([n, t]) => `<li><button data-free="${t}">${pic(t)}<b>${n}</b></button></li>`).join('')}</ul>` : ''}
<ul class="names">${f.items.filter(x => !(x in toys)).map(x => `<li>${x}</li>`).join('')}</ul><p class="age">几岁开始玩：${f.age}</p>`;
}

export function parent(s: Store, wake: boolean, voiceReady: boolean, t: (x: string) => string): string {
  const d = s.data, wins = Object.entries(d.today.wins).filter(([, n]) => n > 0), b = s.band, m = s.minutes;
  const long = (n: number) => (n ? `${n} 分钟` : '不限');
  const pick = (name: string, now: boolean, label: string, note: string) => `<label class="switch"><input type="checkbox" id="set-${name}" data-set="${name}"${now ? ' checked' : ''}><span></span><b>${label}</b><small>${note}</small></label>`;
  const info = (x: Band) => (x === 'a' ? LESSONS.map(l => LINES[l.id]) : COURSES.filter(c => c.band === x));
  const lists = (x: Band) => `<h4>陪玩时可以问</h4><dl>${info(x).map(l => `<dt>${l.name}</dt><dd>${t(l.ask.join(' '))}</dd>`).join('')}</dl><h4>放下屏幕怎么玩</h4><dl>${info(x).map(l => `<dt>${l.name}</dt><dd>${t(l.offline)}</dd>`).join('')}</dl>`;
  return `<div class="page"><h2>家长页</h2>
${wake ? `<button class="go wide" data-do="wake">再玩${m ? ` ${m} 分钟` : '一会儿'}</button>` : ''}
<h3>今天练了什么</h3>${wins.length ? `<ul>${wins.map(([id, n]) => `<li>${t((LINES[id] ?? COURSES.find(c => c.id === id))?.did(n) ?? '')}</li>`).join('')}</ul>` : '<p>今天还没有自己完成的题。孩子在“自己来”里做出来的会记在这里。</p>'}
<h3>孩子几岁</h3><div class="picks" role="group" aria-label="孩子几岁">${BANDS.map(x => `<button data-age="${x}" aria-pressed="${x === b}">${AGES[x]}</button>`).join('')}</div><p class="note">年龄小的课随时能玩。学完一个年龄段的四课，下一段会自己打开。</p>
<h3>每次玩多久</h3><div class="picks" role="group" aria-label="每次玩多久">${MINUTES[b].map(x => `<button data-minutes="${x}" aria-pressed="${x === m}">${long(x)}</button>`).join('')}</div>
<p class="note">到时间后，做完手上这一题，咔咔就会睡觉。世界卫生组织建议 3-4 岁每天久坐看屏幕不超过 1 小时，越少越好。国家卫健委 2020 年的近视预防指引更严格，建议 6 岁以下尽量避免接触手机和电脑屏幕。玩不玩、玩多久，由你决定。</p>
<h3>${AGES[b]}怎么陪</h3>${lists(b)}
${BANDS.filter(x => x !== b).map(x => `<details><summary>${AGES[x]}怎么陪</summary>${lists(x)}</details>`).join('')}
<p class="note">买真魔方时，留意包装上的适用年龄。小零件和磁铁有误吞的风险。</p>
<h3>设置</h3>
${pick('sound', d.sound, '声音', voiceReady ? '说话和音效' : '这台设备没有离线的中文朗读，只有音效和字幕')}
${pick('calm', d.calm, '减少动画', '画面少晃动')}
${pick('marks', d.marks, '颜色加图形', '每种颜色配一个小图形，分不清颜色也能玩。5-6 岁的课一直有')}
${pick('animals', d.animals, '用小动物代替家人', '“妈妈、宝宝、爸爸”换成“小兔、小鸡、小熊”')}
${pick('allOpen', d.allOpen, '打开全部课程', '不用按顺序过关')}
<div class="wipe"><button data-do="wipe">清空记录</button></div>
<p class="note">没有账号、广告和统计。记录只存在这台设备上，不会上传。</p></div>`;
}
export { kin };
