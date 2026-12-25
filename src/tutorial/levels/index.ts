import type { Lesson, Level } from '../model.ts';
import { L1, L2, L3 } from './one.ts';
import { L4, L5, L6 } from './two.ts';
import { L7, L8, L9 } from './three.ts';
export const LEVELS: readonly Level[] = [L1, L2, L3, L4, L5, L6, L7, L8, L9];
export const LESSONS: readonly Lesson[] = LEVELS.flatMap(l => l.lessons);
export const lessonById = (id: string) => LESSONS.find(l => l.id === id);
