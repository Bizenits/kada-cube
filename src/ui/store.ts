import { shell } from './shell.ts';

/** 只存在这台设备上的记录：学过哪几课、哪天该复习、考核、设置。没有账号，不上传 */
export interface Saved {
  /** 学过的课：第一次学完的日子、复习过几次、下次哪天复习 */
  done: Record<string, { on: string; times: number; next: string }>;
  /** 每一级的考核：第一次通过，和隔天再通过 */
  exam: Record<string, { first: string; again?: string }>;
  /** 计时：每五次的平均 */
  times: { on: string; avg: number }[];
  /** 上次停在哪一课，翻到第几页，一共几页 */
  last: string | null;
  /** 课程表停在第几级 */
  level: number | null;
  page: { at: number; of: number } | null;
  sound: boolean; calm: boolean; marks: boolean; animals: boolean; slow: boolean;
}
const KEY = 'kada-course-v1', FLAGS = ['sound', 'calm', 'marks', 'animals', 'slow'] as const;
/** 学完以后，隔几天复习一次 */
export const GAPS = [1, 3, 7];
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const later = (n: number, from = new Date()) => day(new Date(from.getFullYear(), from.getMonth(), from.getDate() + n));
const fresh = (): Saved => ({ done: {}, exam: {}, times: [], last: null, level: null, page: null, sound: true, calm: false, marks: false, animals: false, slow: true });
const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);

export class Store {
  data = fresh();
  constructor() {
    try {
      const raw = JSON.parse(shell?.saved ?? localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null; if (!raw || typeof raw !== 'object') return;
      for (const [k, v] of Object.entries(raw.done ?? {})) if (isDay(v?.on)) this.data.done[k] = { on: v.on, times: Number(v.times) || 0, next: isDay(v.next) ? v.next : '' };
      for (const [k, v] of Object.entries(raw.exam ?? {})) if (isDay(v?.first)) this.data.exam[k] = { first: v.first, ...(isDay(v.again) ? { again: v.again } : {}) };
      if (Array.isArray(raw.times)) this.data.times = raw.times.filter(t => isDay(t?.on) && t.avg > 0).slice(-60);
      if (typeof raw.last === 'string') this.data.last = raw.last;
      if (Number(raw.level) >= 1 && Number(raw.level) <= 9) this.data.level = Number(raw.level);
      if (raw.page && raw.page.at >= 0 && raw.page.of > 0) this.data.page = { at: Number(raw.page.at), of: Number(raw.page.of) };
      for (const k of FLAGS) if (typeof raw[k] === 'boolean') this.data[k] = raw[k];
    } catch { /* 存不了也能学，只是不记得上次 */ }
  }
  save() { const text = JSON.stringify(this.data); shell?.save(text); try { localStorage.setItem(KEY, text); } catch { /* 同上 */ } }
  learned(id: string) { return !!this.data.done[id]; }
  /** 学完一课；已经学过的，就算复习了一次 */
  finish(id: string) {
    const d = this.data.done[id], today = day();
    if (!d) this.data.done[id] = { on: today, times: 0, next: later(GAPS[0]) };
    else if (d.next && d.next <= today) { d.times++; d.next = d.times < GAPS.length ? later(GAPS[d.times]) : ''; }
    this.save();
  }
  due(id: string) { const d = this.data.done[id]; return !!d?.next && d.next <= day(); }
  /** 考核通过。隔天再通过一次，才算真的学会 */
  pass(level: number): 'first' | 'again' | 'same' {
    const e = this.data.exam[level], today = day();
    if (!e) { this.data.exam[level] = { first: today }; this.save(); return 'first'; }
    if (e.again || e.first === today) return 'same';
    e.again = today; this.save(); return 'again';
  }
  timed(avg: number) { this.data.times.push({ on: day(), avg: Math.round(avg * 100) / 100 }); this.data.times = this.data.times.slice(-60); this.save(); }
  clear() { const { sound, calm, marks, animals, slow } = this.data; this.data = { ...fresh(), sound, calm, marks, animals, slow }; this.save(); }
}
