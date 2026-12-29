// Builds assets/sound/recorded.mp3 and js/sound/clips.js from the original recordings (needs ffmpeg):
//   node tests/build-voices.mjs "<Orc Pack>" "<Warrior Pack>" "<Freesound voices>" "<Freesound impacts>" "<VSCO 2 CE files>" "<VCSL files>" "<Freesound creatures>"
// Each clip is trimmed of silence, faded, set to 24 kHz mono (a throat has little above 11 kHz)
// and to the same peak. What they are and where they come from: assets/sound/CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RATE = 24000;
const [orkDir, manDir, fsDir, fxDir, vscoDir, vcslDir, moreDir] = process.argv.slice(2);
const words = (s) => s.trim().split(/\s+/);
const src = [];
for (const n of words(`amused2 angry1 angry2 angry3 attack1 attack2 attack3 attack4 crit1 crit3 death1 death3 death4 death5
  defend1 defend2 excited1 excited2 excited3 heavyattack1 heavyattack2 heavyattack3 heavyattack4 hit1 hit2 hit3 hit4 hit5
  hup1 hup2 hup3 hut1 hut2 hut3 irritated1 irritated2 irritated3 joyous1 joyous2 laugh1 laugh2 laugh3 lightattack1 lightattack2 lightattack3
  satisfied3 sceptical1 surprised1 surprised2 surprised3 yeah`)) src.push([`ork/${n}`, path.join(orkDir, `${n}.wav`)]);
for (const n of words(`angry1 angry2 angry3 attack1 attack2 attack3 attack4 bleeding3 crit1 crit2 death1 death2 death3 death4 defend1 defend2
  excited1 excited2 heavyattack1 heavyattack2 heavyattack3 here1 here2 here3 here4 hit1 hit2 hit3 hit4 hit5 hup1 hup2 hup3 hut1 hut2 hut3 hut4 irritated2 joyous1 joyous2 joyous3
  laugh1 laugh3 laugh4 lightattack1 lightattack2 lightattack3 lightattack4 no1 no2 no3 no4 no5 poisoned1 poisoned2 poisoned3 satisfied2 sceptical3 surprised1 surprised2 surprised3
  whoa1 whoa2 whoa3 yes1 yes2 yesconfirm1 yesconfirm2`)) src.push([`man/${n}`, path.join(manDir, `${n}.wav`)]);
const fsFile = (id) => path.join(fsDir, fs.readdirSync(fsDir).find((f) => f.startsWith(`${id}__`)));
src.push(['man/grunt', fsFile(621370), 0, 1.2], ['man/swing', fsFile(661242)], ['choir', fsFile(273804), 1, 14], ['crowd', fsFile(764265), 1.6, 12.4]);

// ---- blows and breakages: [seconds in the file, length]
const fx = (id) => path.join(fxDir, fs.readdirSync(fxDir).find((f) => f.startsWith(`${id}__`)));
const cuts = (name, id, list) => list.forEach(([from, len], i) => src.push([`fx/${name}${i + 1}`, fx(id), from, len]));
cuts('sword', 397169, [0.04, 1.84, 2.43, 4.52, 6.65, 8.67, 10.57, 12.48, 14.27, 15.97, 17.93, 19.31, 21.13, 23.31, 25.15, 27.18, 28.87, 30.85, 32.66, 34.81].map((t) => [t, 0.5]));
cuts('heavy', 588278, [0.65, 3.46, 6.49, 9.08, 11.66, 14.14, 17.54].map((t) => [t, 0.6]));
cuts('shield', 182112, [[0.14, 0.45], [0.64, 0.7], [1.42, 0.42], [1.88, 0.8], [3.15, 0.8], [4.27, 0.8]]);
cuts('arrow', 734609, [[0.32, 0.18], [2.01, 0.22], [4.4, 0.16], [5.9, 0.22], [6.31, 0.18]]);
cuts('crate', 66780, [[0, 1.2]]);
cuts('barrel', 66772, [[0, 1.5]]);
cuts('ship', 257752, [[0, 3.2]]);
cuts('chip', 179341, [[0.43, 0.25], [2.35, 0.25], [11.35, 0.22]]);
cuts('gravel', 179341, [[3.4, 2.8], [7.3, 1.4], [11.5, 1]]);
cuts('brick', 429402, [[0.72, 2.4]]);
cuts('conch', 64830, [[1.3, 5], [21, 4]]);
// ---- a woman at war, a horse, an eagle, steam and an old beam: [seconds in the file, length, filter]
const more = (names, id, list, filter) => words(names).forEach((name, i) => src.push([name, path.join(moreDir, fs.readdirSync(moreDir).find((f) => f.startsWith(`${id}__`))), ...list[i], filter]));
more('fem/strike1 fem/strike2 fem/strike3 fem/strike4 fem/hurt1 fem/hurt2 fem/hurt3 fem/hurt4 fem/fall fem/rally1 fem/rally2', 439516,
  [[63.96, 0.42], [71.03, 0.48], [99.98, 0.46], [65.54, 0.5], [45.95, 0.58], [47.52, 0.68], [52.05, 0.46], [53.21, 0.52], [54.28, 1.2], [88.44, 1.65], [72.45, 0.95]], 'highpass=f=130');
more('fx/neigh1 fx/neigh2', 149024, [[3.36, 1.98], [5.46, 0.72]], 'highpass=f=150');
more('fx/eagle1', 381200, [[0.46, 1.15]], 'highpass=f=700,highpass=f=700');
more('fx/toot1', 407394, [[4.79, 0.17]], 'highpass=f=300');
more('fx/steam1', 71778, [[0.6, 2.35]], 'highpass=f=340,highpass=f=340');
more('fx/beam1 fx/beam2', 590171, [[0, 0.68], [1.4, 0.45]], 'highpass=f=150');
// ---- instruments: name and the note it sounds (midi) -> file, start, length
const ins = (dir, list) => { for (const [name, file, from, len] of list) src.push([`ins/${name}`, path.join(dir, file), from, len]); };
ins(vscoDir, [
  ['pad43', 'susvib_G1_v1_1.wav', 0.45, 5.6], ['pad50', 'susvib_D2_v1_1.wav', 0.6, 5.6], ['pad57', 'susvib_A2_v1_1.wav', 0.45, 5.6], ['pad62', 'ViolaEns_susvib_D3_v1_1.wav', 0.8, 5.6], ['pad69', 'ViolaEns_susvib_A3_v1_1.wav', 0.45, 5.6],
  ['short38a', 'BKCtbss_Spic_D1_v1_rr1.wav', 0, 0.8], ['short38b', 'BKCtbss_Spic_D1_v1_rr2.wav', 0.02, 0.8], ['short45a', 'BKCtbss_Spic_A1_v1_rr1.wav', 0, 0.8], ['short45b', 'BKCtbss_Spic_A1_v1_rr2.wav', 0.02, 0.8],
  ['short50a', 'spic_D2_v2_RR1.wav', 0.04, 0.7], ['short50b', 'spic_D2_v2_RR2.wav', 0.02, 0.7], ['short57a', 'spic_A2_v2_RR1.wav', 0.06, 0.7], ['short57b', 'spic_A2_v2_RR2.wav', 0.03, 0.7],
  ['short62a', 'Violas_spic_D3_v2_rr1.wav', 0.01, 0.5], ['short62b', 'Violas_spic_D3_v2_rr2.wav', 0.02, 0.5],
  ['horn50', 'MOHorn_sus_D2_v3_1.wav', 0, 3.4], ['horn57', 'MOHorn_sus_A2_v3_1.wav', 0, 3.4], ['horn60', 'MOHorn_sus_C3_v3_1.wav', 0, 3.4], ['horn74', 'MOHorn_sus_D4_v1_1.wav', 0, 3.4],
  ['bone46', 'tenortbn_sus_As1_v3_1.wav', 0, 3.4], ['bone50', 'tenortbn_sus_D2_v3_1.wav', 0, 3.4], ['bone53', 'tenortbn_sus_F2_v3_1.wav', 0, 3.4], ['tuba46', 'Tuba3_sus_As1_v3_rr1_Mid.wav', 0, 2.8],
  ['drum1', 'EthnicLargeMallet_hit_ff_1.wav', 0, 1], ['drum2', 'EthnicLargeMallet_hit_ff_2.wav', 0, 1], ['drum3', 'EthnicLargeMallet_hit_f_1.wav', 0, 1],
  ['roll', 'Timpani1_Roll_v5_rr1_Sum.wav', 1, 5.5],
]);
ins(vcslDir, [
  ...[['50', 'D2'], ['54', 'Fs2'], ['58', 'As2'], ['62', 'D3'], ['66', 'Fs3'], ['70', 'As3'], ['74', 'D4']].map(([m, n]) => [`harp${m}`, `EWHarp_Normal_${n}_v2_RR1.ogg`, 0, 2.6]),
  ['pluck70', 'BowedPsaltery_As3_Main_Pluck_rr1.ogg', 0, 1.4], ['pluck74', 'BowedPsaltery_D4_Main_Pluck_rr1.ogg', 0, 1.4],
  ...[['62', 'D3'], ['69', 'A3'], ['72', 'C4'], ['74', 'D4'], ['78', 'Fs4']].map(([m, n]) => [`flute${m}`, `TenRecorder_SusVib_${n}_rr1_Main.ogg`, 0, 2.8]),
  ['bell62', 'chimes_D3_ff_rr1.ogg', 0, 4.5], ['bell74', 'chimes_D4_ff_rr2.ogg', 0, 3.5],
  ['deep', 'bassdrum_hit_ff.ogg', 0, 1.6],
  ['frame1', 'HDrumL_Hit_v3_rr1_Sum.ogg', 0, 0.7], ['frame2', 'HDrumL_Hit_v3_rr2_Sum.ogg', 0, 0.7], ['frame3', 'HDrumL_HitMuted_v3_rr1_Sum.ogg', 0, 0.5],
  ['snare1', 'RopeSnare_low_sn_Main_vl2_rr1.ogg', 0, 0.5], ['snare2', 'RopeSnare_low_sn_Main_vl2_rr2.ogg', 0, 0.5], ['snare3', 'RopeSnare_low_sn_Main_vl3_rr1.ogg', 0, 0.45],
]);

const index = {};
const GAP = Buffer.alloc(240 * 2);
// a click first: coders shift the sound by some samples, and clips.js finds the shift by it
const lead = Buffer.alloc(RATE / 5 * 2);
for (let i = 0; i < 3; i++) lead.writeInt16LE(29000, (RATE / 10 + i) * 2);
const parts = [lead];
let at = RATE / 5 - (RATE / 10 + 1); // positions are counted from the click
for (const [name, file, from = 0, len = 0, filter] of src) {
  const cut = ['-v', 'error', '-ss', String(from), ...(len ? ['-t', String(len)] : []), '-i', file];
  const raw = execFileSync('ffmpeg', [...cut, ...(filter ? ['-af', filter] : []), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  let y = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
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
  parts.push(out, GAP);
  at += 240;
}
const data = Buffer.concat(parts);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', 'assets/sound/recorded.mp3'], { input: Buffer.concat([head, data]) });
fs.writeFileSync('js/sound/clips.js', `// js/sound/clips.js - written by tests/build-voices.mjs
// Where each recorded clip sits in assets/sound/recorded.mp3: name -> [first sample after the click, samples].
export const CLIP_RATE = ${RATE};
export const CLIPS = ${JSON.stringify(index)};

// (the number after the name: never an older file from the browser's cache with this list)
/** All recordings as one array, or null when they can't be had (generated sounds stand in). Not for workers. */
export async function loadRecordings() {
  try {
    const r = await fetch(new URL('../../assets/sound/recorded.mp3?${at}', import.meta.url));
    if (!r.ok) return null;
    const b = await new OfflineAudioContext(1, 1, CLIP_RATE).decodeAudioData(await r.arrayBuffer());
    return b.getChannelData(0).slice();
  } catch (e) { return null; }
}
export function cutClips(all) {
  if (!all) return null;
  let click = 0;
  for (let i = 0; i < CLIP_RATE / 4; i++) if (Math.abs(all[i]) > Math.abs(all[click])) click = i;
  const out = {};
  for (const [name, [at, n]] of Object.entries(CLIPS)) out[name] = all.slice(click + at, click + at + n);
  return out;
}
`);
console.log(`${src.length} clips, ${(at / RATE).toFixed(1)} s, ${(fs.statSync('assets/sound/recorded.mp3').size / 1e6).toFixed(2)} MB`);
