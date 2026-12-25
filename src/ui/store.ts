/** 只存在这台设备上的记录：过了哪几课、今天练了什么、家长的设置 */
export interface Saved {
  passed: string[];
  /** 今天每一课自己做出来几次 */
  today: { date: string; wins: Record<string, number> };
  minutes: number; sound: boolean; calm: boolean; allOpen: boolean;
}
const KEY = 'kada-cube-v1';
export const MINUTES = [3, 4, 5] as const;
export const localDate = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const fresh = (): Saved => ({ passed: [], today: { date: localDate(), wins: {} }, minutes: 5, sound: true, calm: false, allOpen: false });

export class Store {
  data: Saved;
  constructor() {
    this.data = fresh();
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
      if (raw && typeof raw === 'object') {
        const d = this.data;
        if (Array.isArray(raw.passed)) d.passed = raw.passed.filter(x => typeof x === 'string');
        if (raw.today?.date === d.today.date && typeof raw.today.wins === 'object') d.today.wins = { ...raw.today.wins };
        if (MINUTES.includes(raw.minutes as 3)) d.minutes = raw.minutes!;
        for (const k of ['sound', 'calm', 'allOpen'] as const) if (typeof raw[k] === 'boolean') d[k] = raw[k];
      }
    } catch { /* 存不了也能玩，只是不记得上次 */ }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 同上 */ } }
  win(id: string) {
    const t = this.data.today, now = localDate();
    if (t.date !== now) this.data.today = { date: now, wins: {} };
    this.data.today.wins[id] = (this.data.today.wins[id] ?? 0) + 1;
    this.save();
  }
  pass(id: string) { if (!this.data.passed.includes(id)) this.data.passed.push(id); this.save(); }
  clear() { const { minutes, sound, calm, allOpen } = this.data; this.data = { ...fresh(), minutes, sound, calm, allOpen }; this.save(); }
}
