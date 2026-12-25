/** 老师录好的声音。一级一包，每句在包里的位置记在 clips.json 里 */
import index from './clips.json';

export interface Clip { pack: string; off: number; len: number; ms: number }
/** 和 scripts/voice.py 里的 fnv 是同一个算法 */
export function key(text: string): string {
  let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) for (const b of [text.charCodeAt(i) & 255, text.charCodeAt(i) >> 8]) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
export function clipOf(text: string): Clip | null { const c = (index as unknown as Record<string, [string, number, number, number]>)[key(text)]; return c ? { pack: c[0], off: c[1], len: c[2], ms: c[3] } : null; }
