import { LESSONS, PHASES, type Lesson, type Phase, type Round } from '../lessons/lessons.ts';
import { Runner, type Host } from '../lessons/runner.ts';
import { LINES, SAY, ANIMAL_NAMES, findLine, type Line } from '../words/zh.ts';
import { FAMILIES } from '../gallery/families.ts';
import { makeSum } from '../parent/gate.ts';
import type { Move } from '../puzzles/cuboid.ts';
import { drawArt } from '../stage/art.ts';
import { Stage } from '../stage/stage.ts';
import { HAND, ICONS, PICS, kada } from './pics.ts';
import { Session } from './session.ts';
import { MINUTES, Store } from './store.ts';
import { Sound, Voice } from './voice.ts';

type Screen = 'door' | 'home' | 'lesson' | 'gallery' | 'parent' | 'sleep';
const PHASE_NAMES: Record<Phase, string> = { look: '看一遍', follow: '跟着做', link: '连起来', solo: '自己来' };
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export class App {
  private store = new Store();
  private voice = new Voice();
  private sound = new Sound();
  private session = new Session(this.store.data.minutes);
  private stage: Stage | null = null;
  private runner: Runner | null = null;
  private lesson: Lesson | null = null;
  private screen: Screen = 'door';
  private before: Screen = 'door';
  private hinted: Move | null = null;
  private hand = false;
  private last = 0;
  private turnNo = 0;

  constructor(private el: HTMLElement, private makeStage = (c: HTMLCanvasElement) => new Stage(c)) {}
  private $<T extends HTMLElement = HTMLElement>(s: string) { return this.el.querySelector<T>(s)!; }

  start() {
    this.el.innerHTML = `
<div class="sky" aria-hidden="true">${SCENERY}</div>
<section data-screen="door"><h1>咔咔魔方</h1><button class="gate" data-do="enter" aria-label="敲门，开始玩">${DOOR}<span class="kada">${kada()}</span></button><p>点一点门，进来玩</p></section>
<section data-screen="home"><div class="middle"><ol class="street"></ol></div><button class="round book" data-do="gallery" aria-label="看魔方图鉴">${ICONS.book}</button></section>
<section data-screen="lesson">
  <canvas aria-label="魔方，点一点就会转"></canvas>
  <ol class="beads" aria-label="这一课的四个环节"></ol>
  <button class="round handle" data-turn="up" aria-label="楼上转一转">${ICONS.up}</button>
  <button class="round handle" data-turn="side" aria-label="旁边翻一翻">${ICONS.side}</button>
  <div class="hand">${HAND}</div>
  <div class="talk"><button class="kada" data-do="repeat" aria-label="再说一遍">${kada()}</button><div class="bubble"><canvas width="256" height="256" hidden></canvas><p aria-live="polite"></p></div></div>
  <button class="round eye" data-do="demo" aria-label="再看一遍">${ICONS.eye}</button>
  <div class="party" hidden></div>
</section>
<section data-screen="gallery"><h2>魔方图鉴</h2><ul class="families"></ul><div class="sheet" hidden></div></section>
<section data-screen="sleep"><span class="kada big">${kada('sleep')}</span><p>咔咔睡着了</p><small>想接着玩，请大人按住右上角 3 秒</small></section>
<section data-screen="parent"></section>
<button class="round to-home" data-do="home" aria-label="回到街上">${ICONS.home}</button>
<button class="to-parent" data-do="hold" aria-label="家长入口，按住 3 秒">${ICONS.parent}</button>
<div class="sum" role="dialog" aria-label="家长验证" hidden></div>`;
    this.voice.onLine = (text, talking) => {
      this.el.classList.toggle('talking', talking);
      if (this.screen === 'lesson') this.$('.bubble p').textContent = text;
    };
    this.el.addEventListener('click', e => this.click(e));
    this.holdToOpen();
    this.settings();
    this.go('door');
    try {
      this.stage = this.makeStage(this.$<HTMLCanvasElement>('[data-screen=lesson] > canvas'));
      this.stage.taps = { turn: id => { void this.runner?.act(id); } };
      this.stage.calm = this.calm;
    } catch { this.stage = null; }
    const loop = (now: number) => { this.frame(Math.min(100, now - (this.last || now))); this.last = now; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  private get calm() { return this.store.data.calm || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
  private settings() {
    const d = this.store.data;
    this.voice.on = this.sound.on = d.sound;
    this.el.classList.toggle('calm', this.calm);
    if (this.stage) this.stage.calm = this.calm;
  }

  frame(ms: number) {
    const playing = this.screen === 'home' || this.screen === 'lesson' || this.screen === 'gallery';
    if (playing && !document.hidden && this.$('.sum').hidden) this.session.tick(ms);
    if (this.session.over && (this.screen === 'home' || this.screen === 'gallery')) this.sleep();
    if (this.screen !== 'lesson' || !this.stage) return;
    this.stage.frame(ms);
    void this.runner?.tick(ms);
    this.overlay();
  }
  /** 小手和转动按钮跟着魔方走 */
  private overlay() {
    const s = this.stage!, hand = this.$('.hand');
    hand.classList.toggle('on', this.hand);
    if (this.hand && this.hinted) { const p = s.screen(s.cube.touchPoint(this.hinted)); hand.style.transform = `translate(${p.x}px,${p.y}px)`; }
    const box = this.el.getBoundingClientRect();
    for (const b of this.el.querySelectorAll<HTMLElement>('.handle')) {
      const id = b.dataset.turn!;
      b.hidden = !this.lesson?.handles.includes(id) || !this.runner || this.runner.phase === 'look';
      if (b.hidden) continue;
      const p = s.screen(s.cube.handlePoint(id, box.width > box.height)), r = b.offsetWidth / 2;
      // 横屏时左边一列是“回家”和“再看一遍”，按钮不能压上去
      const left = box.width > box.height ? r * 3 + 30 : r + 8;
      const x = Math.max(left, Math.min(box.width - r - 8, p.x)), y = Math.max(r + 8, Math.min(box.height - r - 8, p.y));
      b.style.transform = `translate(${x - r}px,${y - r}px)`;
      b.classList.toggle('on', this.hinted?.id === id);
    }
  }

  private go(to: Screen) {
    this.screen = to;
    this.el.dataset.at = to;
    for (const s of this.el.querySelectorAll<HTMLElement>('[data-screen]')) s.hidden = s.dataset.screen !== to;
    if (to !== 'lesson') { this.runner?.stop(); this.runner = null; this.hinted = null; this.hand = false; this.turnNo++; }
    if (to === 'home') this.home();
    if (to === 'gallery') this.gallery();
    if (to === 'parent') this.parent();
  }

  private isOpen(i: number) { return i === 0 || this.store.data.allOpen || this.store.data.passed.includes(LESSONS[i - 1].id) || this.store.data.passed.includes(LESSONS[i].id); }
  private home() {
    this.$('.street').innerHTML = LESSONS.map((l, i) => {
      const open = this.isOpen(i), done = this.store.data.passed.includes(l.id);
      return `<li><button class="house h${i}" data-lesson="${l.id}"${open ? '' : ' aria-disabled="true"'} aria-label="${LINES[l.id].name}${done ? '，已经学会' : open ? '' : '，还没打开'}"><span class="roof"></span><span class="wall">${PICS[l.id]}<b>${LINES[l.id].name}</b></span>${done ? `<i class="star">${ICONS.solo}</i>` : ''}</button></li>`;
    }).join('');
  }

  private async click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || !this.el.contains(b)) return;
    if (b.dataset.turn) { void this.runner?.act(b.dataset.turn); return; }
    if (b.dataset.lesson) {
      const i = LESSONS.findIndex(l => l.id === b.dataset.lesson);
      if (this.isOpen(i)) { this.sound.click(); void this.play(LESSONS[i]); }
      else { this.sound.soft(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); void this.voice.say(SAY.locked); }
      return;
    }
    if (b.dataset.family) { this.family(b.dataset.family); return; }
    if (b.dataset.sum) { this.answer(Number(b.dataset.sum)); return; }
    switch (b.dataset.do) {
      case 'enter':
        this.sound.unlock(); this.sound.click();
        this.session.restart(this.store.data.minutes);
        this.go('home'); await this.voice.say(SAY.hello); if (this.screen === 'home') void this.voice.say(SAY.pick);
        break;
      case 'home': this.sound.click(); this.voice.hush(); this.go(this.screen === 'parent' && (this.before === 'door' || this.before === 'sleep') ? 'door' : 'home'); break;
      case 'gallery': this.sound.click(); this.go('gallery'); void this.voice.say(SAY.gallery); break;
      case 'repeat': this.runner?.repeat(); break;
      case 'demo': if (this.lesson) void this.play(this.lesson); break;
      case 'again': if (this.lesson) void this.play(this.lesson, 'solo'); break;
      case 'next': { const n = LESSONS[LESSONS.indexOf(this.lesson!) + 1]; if (n) void this.play(n); else this.go('home'); break; }
      case 'close-sheet': this.$('.sheet').hidden = true; this.voice.hush(); break;
      case 'close-sum': this.$('.sum').hidden = true; break;
      default: this.parentClick(b);
    }
  }

  // ---- 上课 ----
  private host(run: number): Host {
    const live = () => run === this.turnNo && this.screen === 'lesson';
    const stage = this.stage!;
    return {
      show: s => { if (live()) stage.show(s); },
      turn: async (m, slow) => { if (!live()) return; await stage.turn(m, slow); if (live()) this.sound.click(); },
      nope: () => { if (live()) { stage.nope(); this.sound.soft(); } },
      hint: (level, m) => { if (!live()) return; this.hinted = level ? m : null; this.hand = level === 2 && !!m; stage.glow(level ? m : null); },
      say: line => (live() ? this.voice.say(line) : Promise.resolve()),
      target: r => { if (live()) this.target(r); },
      progress: (p, d, t) => { if (live()) this.beads(p, d, t); },
      cheer: async big => {
        if (!live()) return;
        if (big) this.sound.big(); else this.sound.yes();
        const said = this.voice.say(big ? SAY.big : SAY.yes[Math.floor(Math.random() * SAY.yes.length)]);
        await Promise.all([stage.cheer(), said, pause(big ? 1600 : 700)]);
      },
      wait: pause,
      timeUp: () => this.session.over,
    };
  }

  async play(lesson: Lesson, from: Phase = 'look') {
    this.runner?.stop();
    const run = ++this.turnNo;
    this.lesson = lesson;
    this.go('lesson');
    this.$('.party').hidden = true;
    if (!this.stage) { this.$('.bubble p').textContent = '这个浏览器画不出魔方，请大人换一个浏览器试试'; return; }
    this.hinted = null; this.hand = false;
    this.stage.load(lesson);
    const host = this.host(run);
    let won = 0;
    const progress = host.progress;
    host.progress = (p, d, t) => { if (p === 'solo' && d > won) { won = d; this.store.win(lesson.id); } progress(p, d, t); };
    const runner = this.runner = new Runner(lesson, host);
    const end = await runner.run(from);
    if (run !== this.turnNo) return;
    if (end === 'passed') this.store.pass(lesson.id);
    if (end === 'time' || (end === 'passed' && this.session.over)) { this.sleep(); return; }
    if (end === 'passed') this.party();
  }
  private target(r: Round) {
    const c = this.$<HTMLCanvasElement>('.bubble canvas');
    c.hidden = !r.target;
    if (!r.target) return;
    const g = c.getContext('2d');
    if (g) { g.clearRect(0, 0, 256, 256); drawArt(g, `face:${r.target}`); }
    c.setAttribute('aria-label', ANIMAL_NAMES[r.target]);
    if (this.runner?.phase === 'solo') { const line: Line = findLine(r.target); void pause(LINES.block.solo.text.length * 230 + 900).then(() => { if (this.runner?.canAct && this.runner.phase === 'solo') void this.voice.say(line); }); }
  }
  private beads(phase: Phase, done: number, total: number) {
    const at = PHASES.indexOf(phase);
    this.$('.beads').innerHTML = PHASES.map((p, i) => {
      const n = i < at ? 1 : i > at ? 0 : done / total;
      return `<li class="${i === at ? 'now' : ''}${n === 1 ? ' done' : ''}" style="--n:${n}" aria-label="${PHASE_NAMES[p]}"${i === at ? ' aria-current="step"' : ''}>${ICONS[p]}</li>`;
    }).join('');
    this.$('.eye').hidden = phase === 'look';
  }
  private party() {
    const i = LESSONS.indexOf(this.lesson!), more = i < LESSONS.length - 1, p = this.$('.party');
    p.innerHTML = `${CONFETTI}<div><button class="round" data-do="again" aria-label="再来一次">${ICONS.again}</button>${more ? `<button class="round next" data-do="next" aria-label="玩下一个：${LINES[LESSONS[i + 1].id].name}">${PICS[LESSONS[i + 1].id]}</button>` : ''}<button class="round" data-do="home" aria-label="回到街上">${ICONS.home}</button></div>`;
    p.hidden = false;
  }
  private sleep() { this.go('sleep'); this.sound.yawn(); void this.voice.say(SAY.sleep); }

  // ---- 图鉴 ----
  private gallery() {
    this.$('.sheet').hidden = true;
    this.$('.families').innerHTML = FAMILIES.map(f => `<li><button data-family="${f.id}">${PICS[f.pic]}<b>${f.name}</b></button></li>`).join('');
  }
  private family(id: string) {
    const f = FAMILIES.find(x => x.id === id)!;
    this.sound.click();
    const s = this.$('.sheet');
    s.innerHTML = `<button class="round close" data-do="close-sheet" aria-label="关上">${ICONS.close}</button>${PICS[f.pic]}<h3>${f.name}</h3><p class="kid">${f.kid}</p>
<ul>${f.items.map(x => `<li>${x}</li>`).join('')}</ul><p class="age">几岁开始玩：${f.age}</p>${(f.play ?? []).filter(l => this.isOpen(LESSONS.findIndex(x => x.id === l))).map(l => `<button class="go" data-lesson="${l}">${PICS[l]}<b>去玩${LINES[l].name}</b></button>`).join('')}`;
    s.hidden = false; s.scrollTop = 0;
    void this.voice.say({ text: f.kid });
  }

  // ---- 家长 ----
  private holdToOpen() {
    const b = this.$('.to-parent');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = () => { clearTimeout(timer); b.classList.remove('holding'); };
    const on = () => { off(); b.classList.add('holding'); timer = setTimeout(() => { off(); this.ask(); }, 3000); };
    b.addEventListener('pointerdown', on);
    for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, off);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) on(); });
    b.addEventListener('keyup', off);
  }
  private right = 0;
  private ask() {
    const q = makeSum(), s = this.$('.sum');
    this.right = q.answer;
    s.innerHTML = `<div><button class="round close" data-do="close-sum" aria-label="关上">${ICONS.close}</button><p>请大人回答</p><h2>${q.text}</h2><div class="choices">${q.choices.map(c => `<button data-sum="${c}">${c}</button>`).join('')}</div></div>`;
    s.hidden = false;
  }
  private answer(n: number) {
    this.$('.sum').hidden = true;
    if (n !== this.right) return;
    this.voice.hush();
    this.before = this.screen;
    this.go('parent');
  }
  private parent() {
    const d = this.store.data, wins = Object.entries(d.today.wins).filter(([, n]) => n > 0);
    const pick = (name: string, now: boolean, label: string, note: string) => `<label class="switch"><input type="checkbox" id="set-${name}" data-set="${name}"${now ? ' checked' : ''}><span></span><b>${label}</b><small>${note}</small></label>`;
    this.$('[data-screen=parent]').innerHTML = `<div class="page"><h2>家长页</h2>
${this.before === 'sleep' ? `<button class="go wide" data-do="wake">再玩 ${d.minutes} 分钟</button>` : ''}
<h3>今天练了什么</h3>${wins.length ? `<ul>${wins.map(([id, n]) => `<li>${LINES[id].did(n)}</li>`).join('')}</ul>` : '<p>今天还没有自己完成的题。孩子在“自己来”里做出来的会记在这里。</p>'}
<h3>每次玩多久</h3><div class="minutes" role="group" aria-label="每次玩多久">${MINUTES.map(m => `<button data-minutes="${m}" aria-pressed="${m === d.minutes}">${m} 分钟</button>`).join('')}</div>
<p class="note">到时间后，做完手上这一题，咔咔就会睡觉。世界卫生组织建议 3-4 岁每天久坐看屏幕不超过 1 小时，越少越好。国家卫健委 2020 年的近视预防指引更严格，建议 6 岁以下尽量避免接触手机和电脑屏幕。玩不玩、玩多久，由你决定。</p>
<h3>陪玩时可以问</h3><dl>${LESSONS.map(l => `<dt>${LINES[l.id].name}</dt><dd>${LINES[l.id].ask.join(' ')}</dd>`).join('')}</dl>
<h3>放下屏幕怎么玩</h3><dl>${LESSONS.map(l => `<dt>${LINES[l.id].name}</dt><dd>${LINES[l.id].offline}</dd>`).join('')}</dl>
<p class="note">买真魔方时，留意包装上的适用年龄。小零件和磁铁有误吞的风险。</p>
<h3>设置</h3>
${pick('sound', d.sound, '声音', this.voice.ready ? '说话和音效' : '这台设备没有离线的中文朗读，只有音效和字幕')}
${pick('calm', d.calm, '减少动画', '画面少晃动')}
${pick('allOpen', d.allOpen, '打开全部四课', '不用按顺序过关')}
<div class="wipe"><button data-do="wipe">清空记录</button></div>
<p class="note">没有账号、广告和统计。记录只存在这台设备上，不会上传。</p></div>`;
    for (const i of this.el.querySelectorAll<HTMLInputElement>('[data-set]')) i.onchange = () => { this.store.data[i.dataset.set as 'sound' | 'calm' | 'allOpen'] = i.checked; this.store.save(); this.settings(); };
  }
  private parentClick(b: HTMLElement) {
    if (b.dataset.minutes) {
      this.store.data.minutes = Number(b.dataset.minutes); this.store.save();
      this.session.minutes = this.store.data.minutes;
      for (const x of this.el.querySelectorAll('[data-minutes]')) x.setAttribute('aria-pressed', String(x === b));
      const w = this.el.querySelector('[data-do=wake]'); if (w) w.textContent = `再玩 ${this.store.data.minutes} 分钟`;
    } else if (b.dataset.do === 'wake') { this.session.restart(this.store.data.minutes); this.go('home'); }
    else if (b.dataset.do === 'wipe') { b.parentElement!.innerHTML = '<p>过关和今天的记录都会清掉。</p><button data-do="wipe-yes">清空</button> <button data-do="wipe-no">不清空</button>'; }
    else if (b.dataset.do === 'wipe-yes') { this.store.clear(); this.parent(); }
    else if (b.dataset.do === 'wipe-no') this.parent();
  }
}

const DOOR = `<svg viewBox="0 0 220 250" aria-hidden="true"><path d="M110 8L214 92H6Z" fill="#ff6b57" stroke="#3a2145" stroke-width="6" stroke-linejoin="round"/><rect x="24" y="90" width="172" height="154" fill="#fff6e4" stroke="#3a2145" stroke-width="6"/><path d="M68 244V150a42 42 0 0 1 84 0V244Z" fill="#17b3a4" stroke="#3a2145" stroke-width="6"/><circle cx="136" cy="196" r="7" fill="#ffc93c" stroke="#3a2145" stroke-width="4"/><circle cx="110" cy="62" r="15" fill="#fff6e4" stroke="#3a2145" stroke-width="6"/></svg>`;
const SCENERY = `<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice"><circle cx="985" cy="150" r="86" fill="#fff0b8"/><g fill="#ffe08a"><ellipse cx="240" cy="150" rx="120" ry="34"/><ellipse cx="300" cy="122" rx="70" ry="34"/><ellipse cx="700" cy="90" rx="100" ry="26"/></g><path d="M0 560Q200 420 430 540T860 520T1200 500V800H0Z" fill="#ff9d5c"/><path d="M0 640Q260 530 560 630T1200 590V800H0Z" fill="#ff7a59"/><path d="M0 720Q340 650 700 710T1200 690V800H0Z" fill="#f0567a"/></svg>`;
const CONFETTI = `<svg class="confetti" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<rect x="${(i * 97) % 400}" y="${(i * 61) % 300}" width="11" height="11" rx="3" fill="${['#17b3a4', '#f0447c', '#2b5fc4', '#fff6e4', '#5cbf4a'][i % 5]}" transform="rotate(${(i * 37) % 90} ${(i * 97) % 400} ${(i * 61) % 300})"/>`).join('')}</svg>`;
