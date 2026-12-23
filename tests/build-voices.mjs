// Builds assets/sound/voices.wav and js/sound/clips.js from the original recordings (needs ffmpeg):
//   node tests/build-voices.mjs "<Orc Pack folder>" "<Warrior Pack folder>" "<folder with the Freesound files>"
// Each clip is trimmed of silence, faded, set to 24 kHz mono (a throat has little above 11 kHz)
// and to the same peak. What they are and where they come from: assets/sound/CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RATE = 24000;
const [orkDir, manDir, fsDir] = process.argv.slice(2);
const words = (s) => s.trim().split(/\s+/);
const src = [];
for (const n of words(`amused2 angry1 angry2 angry3 attack1 attack2 attack3 attack4 crit1 crit3 death1 death3 death4 death5
  defend1 defend2 excited1 excited2 excited3 heavyattack1 heavyattack2 heavyattack3 heavyattack4 hit1 hit2 hit3 hit4 hit5
  hup1 hup2 hup3 hut1 hut2 hut3 irritated1 irritated2 irritated3 joyous1 joyous2 laugh1 laugh2 laugh3 lightattack1 lightattack2 lightattack3
  satisfied3 sceptical1 surprised1 surprised2 surprised3 yeah`)) src.push([`ork/${n}`, path.join(orkDir, `${n}.wav`)]);
for (const n of words(`angry1 angry2 angry3 attack1 attack2 attack3 attack4 bleeding3 crit1 crit2 death1 death2 death3 death4 defend1 defend2
  excited1 excited2 heavyattack1 heavyattack2 heavyattack3 hit1 hit2 hit3 hit4 hit5 hup1 hup2 hup3 hut1 hut2 hut3 hut4 irritated2 joyous1 joyous2 joyous3
  laugh3 laugh4 lightattack1 lightattack2 lightattack3 lightattack4 poisoned1 poisoned2 poisoned3 satisfied2 sceptical3 surprised1 surprised2 surprised3
  yes1 yes2 yesconfirm1 yesconfirm2`)) src.push([`man/${n}`, path.join(manDir, `${n}.wav`)]);
const fsFile = (id) => path.join(fsDir, fs.readdirSync(fsDir).find((f) => f.startsWith(`${id}__`)));
src.push(['man/grunt', fsFile(621370), 0, 1.2], ['man/swing', fsFile(661242)], ['choir', fsFile(273804), 1, 14], ['crowd', fsFile(764265), 1.6, 12.4]);

const index = {};
const parts = [];
let at = 0;
for (const [name, file, from = 0, len = 0] of src) {
  const cut = ['-v', 'error', '-ss', String(from), ...(len ? ['-t', String(len)] : []), '-i', file];
  const raw = execFileSync('ffmpeg', [...cut, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const y = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const e = [];
  for (let i = 0; i + 240 <= y.length; i += 240) { let s = 0; for (let k = i; k < i + 240; k++) s += y[k] * y[k]; e.push(Math.sqrt(s / 240)); }
  const top = Math.max(...e);
  const a = Math.max(0, e.findIndex((v) => v > top * 0.05) - 1) * 240;
  let z = e.length - 1;
  while (e[z] < top * 0.02) z--;
  const x = y.slice(a, Math.min(y.length, (z + 3) * 240));
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const out = Buffer.alloc(x.length * 2);
  x.forEach((v, i) => out.writeInt16LE(Math.round(v / peak * 0.9 * 32767 * Math.min(1, i / 60, (x.length - 1 - i) / 480)), i * 2));
  index[name] = [at, x.length];
  at += x.length;
  parts.push(out);
}
const data = Buffer.concat(parts);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
fs.writeFileSync('assets/sound/voices.wav', Buffer.concat([head, data]));
fs.writeFileSync('js/sound/clips.js', `// js/sound/clips.js - written by tests/build-voices.mjs
// Where each recorded clip sits in assets/sound/voices.wav: name -> [first sample, samples].
export const CLIP_RATE = ${RATE};
export const CLIPS = ${JSON.stringify(index)};

/** The recordings as arrays by name, or null when they can't be had (generated voices stand in). */
export async function loadClips() {
  try {
    const r = await fetch(new URL('../../assets/sound/voices.wav', import.meta.url));
    return r.ok ? cutClips(await r.arrayBuffer()) : null;
  } catch (e) { return null; }
}
export function cutClips(bytes) {
  const all = new Int16Array(bytes, 44);
  const out = {};
  for (const [name, [at, n]] of Object.entries(CLIPS)) out[name] = Float32Array.from(all.subarray(at, at + n), (v) => v / 32768);
  return out;
}
`);
console.log(`${src.length} clips, ${(at / RATE).toFixed(1)} s, ${(data.length / 1e6).toFixed(2)} MB`);
