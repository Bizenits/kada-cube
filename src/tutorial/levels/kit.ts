import type { Lesson } from '../model.ts';
/** 少写几个字：给一级里的课编上号 */
export const number = (level: number, list: readonly Omit<Lesson, 'id' | 'level' | 'n'>[]): Lesson[] => list.map((l, i) => ({ ...l, id: `${level}-${i + 1}`, level, n: i + 1 }));
