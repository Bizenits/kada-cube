import { clipOf, type Clip } from './clips.ts';
import { shell } from './shell.ts';

/** 说话：放老师录好的声音；没录过的话用设备自带的离线中文声音，不把文字发到网上 */
export class Voice {
  on = true;
  /** 对小孩子说慢一点 */
  rate = 0.85;
  private voice: SpeechSynthesisVoice | null = null;
  private turn = 0;
  onLine: (text: string, talking: boolean, quiet: boolean) => void = () => {};

  constructor(private sound: Sound, private synth: SpeechSynthesis | undefined = globalThis.speechSynthesis) {
    this.choose();
    try { this.synth?.addEventListener?.('voiceschanged', () => this.choose()); } catch { /* 老浏览器 */ }
  }
  private choose() {
    const all = this.synth?.getVoices?.() ?? [];
    const zh = all.filter(v => v.localService && /^(zh|cmn)/i.test(v.lang));
    this.voice = zh.find(v => /zh[-_]?(CN|Hans)|cmn[-_]Hans/i.test(v.lang)) ?? zh[0] ?? null;
  }
  private get speaks() { return shell ? shell.voice : this.voice !== null; }
  /** 上一句说的是什么 */
  last = '';

  /** 说完才返回；没有声音时，按字数留出看字幕的时间 */
  say(text: string, quiet = false): Promise<void> {
    const mine = ++this.turn, clip = this.clip(text);
    this.last = text; this.onLine(text, true, quiet);
    const guess = clip ? clip.ms + 120 : Math.min(9000, 700 + text.length * 230), loud = this.on && (clip !== null || this.speaks);
    return new Promise(done => {
      let over = false;
      const end = () => { if (over) return; over = true; if (mine === this.turn) this.onLine(text, false, quiet); done(); };
      setTimeout(end, loud ? guess * 1.6 + 1500 : guess);
      if (!loud) return;
      if (clip) { this.play(clip).then(end, () => { if (mine === this.turn) this.read(text, end); }); return; }
      this.read(text, end);
    });
  }
  readonly clip = clipOf;
  play(c: Clip): Promise<void> { return shell ? shell.play(c.pack, c.off, c.len) : this.sound.play(c); }
  /** 没有录过的话，让设备自己念 */
  private read(text: string, end: () => void) {
    if (shell) { void shell.speak(text, this.rate).then(end); return; }
    if (!this.voice || !this.synth) return;
    try {
      if (this.synth.speaking || this.synth.pending) this.synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = this.voice; u.lang = this.voice.lang; u.rate = this.rate; u.pitch = 1.05;
      u.onend = u.onerror = end;
      this.synth.speak(u);
    } catch { /* 说不出来就只显示字幕 */ }
  }
  hush() { this.turn++; shell?.hush(); this.sound.quiet(); try { this.synth?.cancel(); } catch { /* 忽略 */ } }
}

/** 小音效，用代码合成，音量很轻 */
export class Sound {
  on = true;
  private ctx: AudioContext | null = null;
  unlock() {
    try { this.ctx ??= new AudioContext(); void this.ctx.resume(); } catch { this.ctx = null; }
  }
  rest() { try { void this.ctx?.suspend(); } catch { /* 忽略 */ } }
  private packs = new Map<string, Promise<ArrayBuffer>>();
  private now: AudioBufferSourceNode | null = null;
  private turn = 0;
  /** 在网页里放录好的一句。放完才返回 */
  async play(c: Clip): Promise<void> {
    const mine = ++this.turn; this.stop(); const ctx = this.ctx; if (!ctx || ctx.state === 'closed') throw new Error('还没有声音');
    let all = this.packs.get(c.pack); if (!all) { all = fetch(`./voice/${c.pack}.mp3`).then(r => { if (!r.ok) throw new Error('没有这一包'); return r.arrayBuffer(); }); this.packs.set(c.pack, all); all.catch(() => this.packs.delete(c.pack)); }
    const data = await ctx.decodeAudioData((await all).slice(c.off, c.off + c.len)); if (mine !== this.turn) return;
    await new Promise<void>(done => { const n = ctx.createBufferSource(); n.buffer = data; n.connect(ctx.destination); n.onended = () => { if (this.now === n) this.now = null; done(); }; this.now = n; n.start(); });
  }
  private stop() { try { this.now?.stop(); } catch { /* 已经停了 */ } this.now = null; }
  quiet() { this.turn++; this.stop(); }
  private note(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
    const c = this.ctx; if (!c || !this.on) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  click() { shell?.buzz(); this.note(520, 0, 0.05, 0.08, 'triangle'); this.note(250, 0.05, 0.08, 0.12, 'triangle'); }
  tick() { shell?.buzz(); this.note(660, 0, 0.04, 0.05, 'triangle'); }
  soft() { this.note(220, 0, 0.12, 0.05); }
  yes() { [523, 659, 784].forEach((f, i) => this.note(f, i * 0.09, 0.35, 0.07)); }
}
