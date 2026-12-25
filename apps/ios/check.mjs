/** 在模拟器里检查应用：node apps/ios/check.mjs <模拟器编号> <结果文件夹> '{"all":["1-1"],"speed":6}' [landscape] */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const [id, out, job, turn] = process.argv.slice(2), APP = 'cube.kada.app'; mkdirSync(out, { recursive: true });
const sim = (args, env = {}) => execFileSync('xcrun', ['simctl', ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(), sleep = ms => new Promise(r => setTimeout(r, ms));
const docs = `${sim(['get_app_container', id, APP, 'data'])}/Documents`; mkdirSync(docs, { recursive: true }); for (const f of readdirSync(docs)) rmSync(`${docs}/${f}`);
const child = { SIMCTL_CHILD_KADA_PROBE: fileURLToPath(new URL('../probe.js', import.meta.url)), SIMCTL_CHILD_KADA_JOB: job, ...(turn ? { SIMCTL_CHILD_KADA_TURN: '1' } : {}) };
sim(['launch', '--terminate-running-process', id, APP], child);
let seen = 0, quiet = Date.now(), over = false, bad = 0;
while (!over && Date.now() - quiet < 180000) {
  const log = existsSync(`${docs}/log.txt`) ? readFileSync(`${docs}/log.txt`, 'utf8').split('\n').filter(Boolean) : [];
  for (const l of log.slice(seen)) { console.log(l); quiet = Date.now(); if (l.includes('"wrong"')) bad++; } seen = log.length;
  for (const f of readdirSync(docs).filter(x => x.startsWith('want-'))) { const name = f.slice(5); if (existsSync(`${docs}/got-${name}`)) continue; if (name === 'over') over = true; else sim(['io', id, 'screenshot', '--type=png', `${out}/${name}.png`]); writeFileSync(`${docs}/got-${name}`, ''); rmSync(`${docs}/${f}`); quiet = Date.now(); }
  await sleep(60);
}
if (!over) { bad++; console.log('{"wrong":"三分钟没有动静"}'); sim(['io', id, 'screenshot', `${out}/stuck.png`]); }
if (existsSync(`${docs}/log.txt`)) writeFileSync(`${out}/log.txt`, readFileSync(`${docs}/log.txt`));
process.exit(bad ? 1 : 0);
