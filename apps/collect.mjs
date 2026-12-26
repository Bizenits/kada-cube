/** 把各个检查的截图缩小，和安装包、记录一起放进一个文件夹：node apps/collect.mjs <下载来的> <放到哪里> */
import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
const [from, to] = process.argv.slice(2);
const files = d => readdirSync(d).flatMap(f => (statSync(`${d}/${f}`).isDirectory() ? files(`${d}/${f}`) : [`${d}/${f}`]));
for (const f of files(from)) {
  const name = `${to}/${f.slice(from.length + 1)}`; mkdirSync(name.slice(0, name.lastIndexOf('/')), { recursive: true });
  if (!/\.png$/.test(f)) { if (statSync(f).size < 3e7 && !/sim\.tgz|kada-debug/.test(f)) cpSync(f, name); continue; }
  try { const im = await loadImage(f), k = Math.min(1, 1100 / Math.max(im.width, im.height)), c = createCanvas(Math.round(im.width * k), Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); writeFileSync(name.replace(/png$/, 'jpg'), c.toBuffer('image/jpeg', 82)); } catch (e) { console.log(f, e.message); }
}
