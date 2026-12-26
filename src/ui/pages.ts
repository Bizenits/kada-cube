/** 课程表、图鉴、家长页的样子。只负责拼出网页，不管点了以后做什么 */
import { EMPTY } from './paste.ts';
import { FAMILIES } from '../gallery/families.ts';
import { LESSONS, LEVELS } from '../tutorial/levels/index.ts';
import type { Lesson, Level } from '../tutorial/model.ts';
import { ICONS, PICS } from './pics.ts';
import { day, type Store } from './store.ts';

export const TOYS: Readonly<Record<string, string>> = { block: '一整块', tower: '双层塔', pie: '四块饼', burger: '小汉堡', fast3: '三阶', ...Object.fromEntries(FAMILIES.flatMap(f => Object.entries(f.toys ?? {}).map(([n, id]) => [id, n]))) };
export const photo = (id: string, extra = '') => `<img src="${EMPTY}" alt="" draggable="false" class="photo" data-photo="${id}" width="260" height="260" role="img" aria-label="${TOYS[id] ?? ''}"${extra}>`;
type T = (text: string) => string;

/** 从哪一级开始 */
const START: readonly [string, string, number, string][] = [['没碰过魔方', '不到 5 岁', 1, 'block'], ['没碰过魔方', '5-6 岁', 2, 'burger'], ['没碰过魔方', '7 岁以上', 4, 'cube2'], ['能拼好三阶的一面', '', 5, 'pyraminx'], ['能自己还原三阶', '', 7, 'megaminx'], ['三阶 60 秒以内', '', 8, 'cube3']];
/** 第一次打开：先选孩子现在会什么 */
export const welcome = () => `<section class="welcome"><h1>孩子现在会什么？</h1><p class="lead">选一个，就从那里开始。以后随时能换。</p>
<ul class="start">${START.map(([a, b, n, id]) => `<li><button data-level="${n}" data-stage="${LEVELS[n - 1].stage}">${photo(id)}<b>${a}</b><span>${b || '&nbsp;'}</span><em>从第 ${n} 级开始</em></button></li>`).join('')}</ul></section>`;

export function nextLesson(s: Store, level?: number): Lesson {
  if (level) { const own = LEVELS[level - 1].lessons, last = own.find(l => l.id === s.data.last); if (last && !s.learned(last.id)) return last; return own.find(l => !s.learned(l.id)) ?? own[own.length - 1]; }
  const last = LESSONS.findIndex(l => l.id === s.data.last);
  if (last >= 0 && !s.learned(LESSONS[last].id)) return LESSONS[last];
  return LESSONS.slice(Math.max(0, last)).find(l => !s.learned(l.id)) ?? LESSONS.find(l => !s.learned(l.id)) ?? LESSONS[LESSONS.length - 1];
}
export function home(s: Store, t: T): string {
  const n = s.data.level ?? (s.data.last || Object.keys(s.data.done).length ? nextLesson(s).level : 0); if (!n) return welcome();
  const count = (l: Level) => l.lessons.filter(x => s.learned(x.id)).length, l = LEVELS[n - 1], due = LESSONS.filter(x => s.due(x.id)), now = nextLesson(s, n), e = s.data.exam[n];
  const state = e?.again ? '已经学会' : e ? (e.first === day() ? '今天过了，明天再考一次' : '再考一次，就算学会') : '学完这一级，来考一考';
  return `<div class="learn">
<nav class="rail" aria-label="九级">${LEVELS.map(x => `<button data-level="${x.n}" data-stage="${x.stage}"${x.n === n ? ' aria-current="true"' : ''}><b>${x.n}</b><span>${x.name}</span><i style="--p:${count(x) / x.lessons.length}"></i></button>`).join('')}</nav>
<section class="level" id="level-${n}" data-stage="${l.stage}">
<div class="hero"><div><p class="no"><b>第 ${n} 级</b><span>${l.stage} · 大约 ${l.age}</span></p><h1>${l.name}</h1><p class="lead">${t(l.idea)}</p></div>
<button class="go" data-lesson="${now.id}">${shot(now)}<span><small>${s.data.last === now.id ? '接着上' : s.learned(now.id) ? '再学一遍' : '开始学'}</small><b>${t(now.title)}</b></span>${ICONS.play}</button></div>
${due.length ? `<section class="due"><h2>今天先复习</h2><ul>${due.slice(0, 5).map(x => `<li><button data-review="${x.id}">${ICONS.again}<span>${t(x.title)}</span></button></li>`).join('')}</ul></section>` : ''}
<ol class="lessons">${l.lessons.map(x => `<li><button data-lesson="${x.id}"${s.learned(x.id) ? ' class="done"' : ''}>${shot(x)}<i>${s.learned(x.id) ? ICONS.done : x.n}</i><span>${t(x.title)}</span>${s.due(x.id) ? '<em>该复习了</em>' : ''}</button></li>`).join('')}
<li class="exam"><button data-exam="${n}"${e?.again ? ' class="done"' : ''}><i>${e?.again ? ICONS.done : ICONS.star}</i><span>第 ${n} 级考核</span><em>${state}</em></button></li></ol>
<p class="pass">怎样算学会：${l.pass}</p><p><button class="text" data-do="where">不确定从哪一级开始？</button></p></section></div>`;
}
/** 课的小图 */
const shot = (l: Lesson) => `<img src="${EMPTY}" alt="" draggable="false" class="photo" data-shot="${l.id}" width="260" height="260">`;

export const gallery = () => `<h1>魔方图鉴</h1><p class="lead">常见的魔方分成 14 类。带图的 21 种，点一下就能转。</p>
${FAMILIES.map(f => {
  const toys = Object.entries({ ...Object.fromEntries((f.play ?? []).map(p => [TOYS[p], p])), ...f.toys }), rest = f.items.filter(x => !toys.some(([n]) => x === n || (n === '一整块' && x === '一阶') || x.startsWith(n)));
  return `<section class="family"><div class="pic">${PICS[f.pic]}</div><div><h2>${f.name}</h2><p>${f.kid}。几岁开始玩：${f.age}。</p>
${toys.length ? `<ul class="toybox">${toys.map(([n, id]) => `<li><button data-free="${id}">${photo(id)}<b>${n}</b></button></li>`).join('')}</ul>` : ''}<p class="names">${rest.join('、')}</p></div></section>`;
}).join('')}`;

const WITH: readonly [string, string, string][] = [
  ['3-4 岁', '一次 3-5 分钟', '你坐在旁边，一起看，一起说。先玩真的积木，再看屏幕。'],
  ['5-6 岁', '一次 8-10 分钟', '陪着孩子唱那四句，边唱边转。转错了，请孩子自己退一步。'],
  ['7-9 岁', '一次 15 分钟', '让孩子自己学，学完讲给你听：先做什么，为什么。'],
  ['10 岁以上', '一次 15-30 分钟', '让孩子自己安排。你只问一句：这星期最慢的是哪一步？'],
];
export function parent(s: Store): string {
  const d = s.data, set = (k: string, on: boolean, label: string, note: string) => `<label class="switch"><input type="checkbox" data-set="${k}"${on ? ' checked' : ''}><span></span><b>${label}</b><small>${note}</small></label>`;
  const times = d.times.slice(-5).reverse();
  return `<h1>给家长</h1><div class="sheets"><section>
<h2>学到哪里了</h2><table><tr><th>级别</th><th>学过</th><th>考核</th></tr>${LEVELS.map(l => { const e = d.exam[l.n]; return `<tr><td>第 ${l.n} 级 ${l.name}</td><td>${l.lessons.filter(x => s.learned(x.id)).length} / ${l.lessons.length} 课</td><td>${e?.again ? '学会了' : e ? '过了一次，隔天再考' : '还没考'}</td></tr>`; }).join('')}</table>
${times.length ? `<p>最近的计时平均：${times.map(x => `${x.on.slice(5).replace('-', '/')} ${x.avg.toFixed(1)} 秒`).join('，')}</p>` : ''}
</section><section><h2>怎么陪</h2><dl class="with">${WITH.map(([a, b, c]) => `<dt>${a}<small>${b}</small></dt><dd>${c}</dd>`).join('')}</dl>
<p class="note">世界卫生组织建议 3-4 岁每天久坐看屏幕不超过 1 小时，越少越好。每一课最后都有一个不用屏幕的练法。买真魔方时，看清包装上的适用年龄，小零件和磁铁有误吞的风险。</p>
</section><section class="set"><h2>设置</h2>
${set('sound', d.sound, '声音', '老师讲解和音效')}
${set('slow', d.slow, '示范慢一点', '关掉以后，示范转得快一些')}
${set('calm', d.calm, '减少动画', '画面少晃动')}
${set('marks', d.marks, '颜色加图形', '每种颜色配一个小图形，分不清颜色也能学')}
${set('animals', d.animals, '用小动物代替家人', '“妈妈、宝宝、爸爸”换成“小兔、小鸡、小熊”')}
<p class="wipe"><button data-do="wipe">清空学习记录</button></p>
<p class="note">讲解是电脑合成的声音。没有账号、广告和统计。记录只存在这台设备上，不会上传。版本 ${__VERSION__}</p></section></div>`;
}
