/** 旧平板上的浏览器少几样东西，补上 */
const at = function <T>(this: ArrayLike<T>, i: number) { const n = Math.trunc(i) || 0; return this[n < 0 ? this.length + n : n]; };
for (const p of [Array.prototype, String.prototype, Uint8Array.prototype] as { at?: unknown }[]) if (!p.at) Object.defineProperty(p, 'at', { value: at, writable: true, configurable: true });
Object.hasOwn ??= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const pen = (globalThis as { CanvasRenderingContext2D?: { prototype: { roundRect?: unknown } } }).CanvasRenderingContext2D?.prototype;
if (pen && !pen.roundRect) pen.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, round: number | number[] = 0) {
  const r = Math.min(Array.isArray(round) ? round[0] : round, w / 2, h / 2);
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
export {};
