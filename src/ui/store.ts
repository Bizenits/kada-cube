import type { Band } from '../courses/courses.ts';

/** 只存在这台设备上的记录：过了哪几课、今天练了什么、家长的设置 */
export interface Saved {
  /** 孩子的年龄段。第一次打开时由大人选 */
  band: Band | null;
  /** 过关的课：'tower'，或者 'cube3/babies' */
  passed: string[];
  /** 今天每一课自己做出来几次 */
  today: { date: string; wins: Record<string, number> };
  minutes: Partial<Record<Band, number>>;
  sound: boolean; calm: boolean; allOpen: boolean;
  /** 7 岁以上也给颜色加小图形 */
  marks: boolean;
  /** 不用“妈妈、宝宝”，换成小动物 */
  animals: boolean;
}
const KEY = 'kada-cube-v1';
export const BANDS: readonly Band[] = ['a', 'b', 'c', 'd'];
export const AGES: Readonly<Record<Band, string>> = { a: '3-4 岁', b: '5-6 岁', c: '7-9 岁', d: '10 岁以上' };
/** 每次玩多久可以选哪几个，0 是不限 */
export const MINUTES: Readonly<Record<Band, readonly number[]>> = { a: [3, 4, 5], b: [5, 8, 10], c: [5, 10, 15], d: [15, 30, 0] };
const USUAL: Readonly<Record<Band, number>> = { a: 5, b: 10, c: 15, d: 15 };
export const localDate = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const FLAGS = ['sound', 'calm', 'allOpen', 'marks', 'animals'] as const;
const fresh = (): Saved => ({ band: null, passed: [], today: { date: localDate(), wins: {} }, minutes: {}, sound: true, calm: false, allOpen: false, marks: false, animals: false });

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
        if (raw.band && BANDS.includes(raw.band)) d.band = raw.band;
        // 第一版只有 3-4 岁，时长存的是一个数
        if (typeof raw.minutes === 'number') raw.minutes = { a: raw.minutes };
        for (const b of BANDS) { const m = raw.minutes?.[b]; if (m !== undefined && MINUTES[b].includes(m)) d.minutes[b] = m; }
        for (const k of FLAGS) if (typeof raw[k] === 'boolean') d[k] = raw[k];
      }
    } catch { /* 存不了也能玩，只是不记得上次 */ }
  }
  get band(): Band { return this.data.band ?? 'a'; }
  get minutes(): number { return this.data.minutes[this.band] ?? USUAL[this.band]; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 同上 */ } }
  win(id: string) {
    const t = this.data.today, now = localDate();
    if (t.date !== now) this.data.today = { date: now, wins: {} };
    this.data.today.wins[id] = (this.data.today.wins[id] ?? 0) + 1;
    this.save();
  }
  pass(id: string) { if (!this.data.passed.includes(id)) this.data.passed.push(id); this.save(); }
  clear() { const { passed: _p, today: _t, ...keep } = this.data; this.data = { ...fresh(), ...keep }; this.save(); }
}
