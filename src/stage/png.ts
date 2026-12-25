/** 把像素直接写成一张 PNG，不经过画布。画布里的东西放在显卡那边，iPad 忙起来会连图一起丢；写成图片就丢不了 */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });

export function png(rgba: Uint8Array, w: number, h: number): Uint8Array {
  const row = w * 4 + 1, raw = new Uint8Array(row * h); for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * row + 1);
  // 不压缩，每 65535 个字节装一箱
  const boxes = Math.ceil(raw.length / 65535), z = new Uint8Array(2 + raw.length + boxes * 5 + 4); z.set([0x78, 0x01]); let at = 2;
  for (let i = 0; i < boxes; i++) { const part = raw.subarray(i * 65535, (i + 1) * 65535), n = part.length; z.set([i === boxes - 1 ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255], at); z.set(part, at + 5); at += 5 + n; }
  let a = 1, b = 0; for (let i = 0; i < raw.length;) { const end = Math.min(raw.length, i + 3800); for (; i < end; i++) { a += raw[i]; b += a; } a %= 65521; b %= 65521; }
  const out = new Uint8Array(8 + 25 + 12 + z.length + 12), view = new DataView(out.buffer); let to = 8; out.set([137, 80, 78, 71, 13, 10, 26, 10]);
  new DataView(z.buffer).setUint32(z.length - 4, ((b << 16) | a) >>> 0);
  const chunk = (name: string, data: Uint8Array) => {
    view.setUint32(to, data.length); for (let i = 0; i < 4; i++) out[to + 4 + i] = name.charCodeAt(i); out.set(data, to + 8);
    let c = 0xffffffff; for (let i = to + 4; i < to + 8 + data.length; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
    view.setUint32(to + 8 + data.length, ~c >>> 0); to += 12 + data.length;
  };
  const head = new Uint8Array(13), hv = new DataView(head.buffer); hv.setUint32(0, w); hv.setUint32(4, h); head.set([8, 6, 0, 0, 0], 8);
  chunk('IHDR', head); chunk('IDAT', z); chunk('IEND', new Uint8Array(0)); return out;
}

/** 写进网页地址里，图就跟着网页走 */
export function dataUrl(bytes: Uint8Array): string {
  let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:image/png;base64,${btoa(s)}`;
}
