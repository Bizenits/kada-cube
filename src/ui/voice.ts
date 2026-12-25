import { shell } from './shell.ts';

/** 说话：只用设备自带的离线中文声音，不把文字发到网上。没有声音时靠字幕和演示。 */
export class Voice {
  on = true;
  /** 对小孩子说慢一点 */
  rate = 0.85;
  private voice: SpeechSynthesisVoice | null = null;
  private turn = 0;
  onLine: (text: string, talking: boolean, quiet: boolean) => void = () => {};

  constructor(private synth: SpeechSynthesis | undefined = globalThis.speechSynthesis) {
    this.choose();
    try { this.synth?.addEventListener?.('voiceschanged', () => this.choose()); } catch { /* 老浏览器 */ }
  }
  private choose() {
    const all = this.synth?.getVoices?.() ?? [];
    const zh = all.filter(v => v.localService && /^(zh|cmn)/i.test(v.lang));
    this.voice = zh.find(v => /zh[-_]?(CN|Hans)|cmn[-_]Hans/i.test(v.lang)) ?? zh[0] ?? null;
  }
  get ready() { return shell ? shell.voice : this.voice !== null; }

  /** 说完才返回；没有声音时，按字数留出看字幕的时间 */
  say(text: string, quiet = false): Promise<void> {
    const mine = ++this.turn;
    this.onLine(text, true, quiet);
    const guess = Math.min(9000, 700 + text.length * 230);
    return new Promise(done => {
      let over = false;
      const end = () => { if (over) return; over = true; if (mine === this.turn) this.onLine(text, false, quiet); done(); };
      setTimeout(end, this.on && this.ready ? guess * 2.2 : guess);
      if (!this.on || !this.ready) return;
      if (shell) { void shell.speak(text, this.rate).then(end); return; }
      if (!this.voice || !this.synth) return;
      try {
        if (this.synth.speaking || this.synth.pending) this.synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.voice; u.lang = this.voice.lang; u.rate = this.rate; u.pitch = 1.05;
        u.onend = u.onerror = end;
        this.synth.speak(u);
      } catch { /* 说不出来就只显示字幕 */ }
    });
  }
  hush() { this.turn++; shell?.hush(); try { this.synth?.cancel(); } catch { /* 忽略 */ } }
}

/** 小音效，用代码合成，音量很轻 */
export class Sound {
  on = true;
  private ctx: AudioContext | null = null;
  unlock() {
    try { this.ctx ??= new AudioContext(); void this.ctx.resume(); } catch { this.ctx = null; }
  }
  rest() { try { void this.ctx?.suspend(); } catch { /* 忽略 */ } }
  private note(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
    const c = this.ctx; if (!c || !this.on) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  click() { shell?.buzz(); this.note(520, 0, 0.05, 0.08, 'triangle'); this.note(250, 0.05, 0.08, 0.12, 'triangle'); }
  soft() { this.note(220, 0, 0.12, 0.05); }
  yes() { [523, 659, 784].forEach((f, i) => this.note(f, i * 0.09, 0.35, 0.07)); }
}
