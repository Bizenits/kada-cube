import { inflateSync, crc32 } from 'node:zlib';
import { expect, it } from 'vitest';
import { dataUrl, png } from '../src/stage/png.ts';

it('写出来的 PNG 拆得开，点和原来一样', () => {
  const w = 260, h = 260, px = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i * 7 + (i >> 9)) & 255), file = Buffer.from(dataUrl(png(px, w, h)).split(',')[1], 'base64');
  let at = 8; const got: Record<string, Buffer> = {}; while (at < file.length) { const n = file.readUInt32BE(at), body = file.subarray(at + 4, at + 8 + n); expect(crc32(body)).toBe(file.readUInt32BE(at + 8 + n)); got[body.toString('latin1', 0, 4)] = body.subarray(4); at += 12 + n; }
  expect(Object.keys(got)).toEqual(['IHDR', 'IDAT', 'IEND']); expect([got.IHDR.readUInt32BE(0), got.IHDR.readUInt32BE(4)]).toEqual([w, h]);
  const raw = inflateSync(got.IDAT), back = new Uint8Array(px.length); for (let y = 0; y < h; y++) back.set(raw.subarray(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)), y * w * 4); expect(Buffer.from(back).equals(Buffer.from(px))).toBe(true);
});
