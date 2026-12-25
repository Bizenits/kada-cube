/** 旧平板上的浏览器少几样东西，补上 */
const at = function <T>(this: ArrayLike<T>, i: number) { const n = Math.trunc(i) || 0; return this[n < 0 ? this.length + n : n]; };
for (const p of [Array.prototype, String.prototype, Uint8Array.prototype] as { at?: unknown }[]) if (!p.at) Object.defineProperty(p, 'at', { value: at, writable: true, configurable: true });
Object.hasOwn ??= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export {};
