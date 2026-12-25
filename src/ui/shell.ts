/** 装成应用时，外面那层壳能做的事：说话、震动、存进度、返回键。在网页里打开就没有这一层 */
type Box = Record<string, (...a: never[]) => unknown>;
declare global { interface Window { KadaAndroid?: Box; __kadaSaved?: string; kada?: Inside } }
/** 壳反过来叫网页做的事 */
export interface Inside { spoken(id: number): void; voice(ok: boolean): void; back(): boolean; rest(): void; wake(): void; again(): void; edges(top: number, right: number, bottom: number, left: number): void }
export interface Shell {
  readonly name: 'android' | 'ios';
  readonly saved: string | null;
  /** 设备上有没有中文声音 */
  voice: boolean;
  save(text: string): void;
  /** 说完才返回 */
  speak(text: string, rate: number): Promise<void>;
  /** 放录好的一句：哪一包，从哪里开始，多长 */
  play(pack: string, off: number, len: number): Promise<void>;
  hush(): void;
  buzz(): void;
  /** 上课时屏幕别自己黑掉 */
  awake(on: boolean): void;
  /** 正在上一课。系统把画面关掉重开时，壳会叫 again，回到那一页 */
  hold(on: boolean): void;
  ready(): void;
}

export function findShell(w: Window = window): Shell | null {
  const droid = w.KadaAndroid as Record<string, (...a: unknown[]) => unknown> | undefined;
  const apple = (w as unknown as { webkit?: { messageHandlers?: { kada?: { postMessage(m: unknown): void } } } }).webkit?.messageHandlers?.kada;
  if (!droid && !apple) return null;
  const tell = (what: string, ...rest: unknown[]) => { try { if (droid) droid[what](...rest); else apple!.postMessage([what, ...rest]); } catch { /* 壳没回应，网页照样能用 */ } };
  const waiting = new Map<number, () => void>(); let count = 0;
  const ask = (what: string, ...rest: unknown[]) => new Promise<void>(done => { const id = ++count; for (const f of waiting.values()) f(); waiting.clear(); waiting.set(id, done); tell(what, id, ...rest); });
  const shell: Shell = {
    name: droid ? 'android' : 'ios', saved: (droid ? String(droid.load() ?? '') : w.__kadaSaved ?? '') || null, voice: droid ? !!droid.hasVoice() : true,
    save: t => tell('save', t),
    speak: (t, rate) => ask('speak', t, rate), play: (pack, off, len) => ask('play', pack, off, len),
    hush: () => { for (const f of waiting.values()) f(); waiting.clear(); tell('hush'); },
    buzz: () => tell('buzz'), awake: on => tell('awake', on), hold: on => tell('hold', on), ready: () => tell('ready'),
  };
  const page = w.document.documentElement; page.classList.add('app', shell.name);
  w.kada = {
    spoken: id => { waiting.get(id)?.(); waiting.delete(id); }, voice: ok => { shell.voice = ok; }, back: () => false, rest: () => {}, wake: () => {}, again: () => {},
    edges: (...e) => { ['--t', '--r', '--b', '--l'].forEach((k, i) => page.style.setProperty(k, `${e[i]}px`)); },
  };
  return shell;
}
export const shell = typeof window === 'undefined' ? null : findShell();
