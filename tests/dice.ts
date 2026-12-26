/** 每次都一样的随机数，出错了能重现 */
export function dice(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
