// js/sound/recipes.js
// Every sound of the game, as a recipe: { n: how many variations, lvl: loudness of its loudest
// 100 ms in dB, make(r, i) }. `lvl` is the mix: alarms sit around -14, single blows around -31.
// Everything with a pitch is in D, and what is heard during a match keeps to the music's D minor (no
// F sharp, no B), so horns, bells and coins agree with it. Only rout and victory, when it stops, are major.

import { SR, rand, buf, modal, noise, thump, pluck, debris, voice, creak, clip, finish, half } from './dsp.js';
import { blow, toll, beat, anvil, useRecordings } from './orchestra.js';
import { INSTRUMENTS, RECORDED_INSTRUMENTS, BACKGROUNDS, DISTANT } from './scenery.js';
import { CLIP_RATE } from './clips.js';

export const D2 = 73.42; export const A2 = 110; export const D3 = 146.83; export const F3 = 174.61; const G3 = 196; export const A3 = 220;
export const Cs4 = 277.18; export const D4 = 293.66; export const F4 = 349.23; export const Fs4 = 369.99; export const G4 = 392; export const A4 = 440; const C5 = 523.25; export const D5 = 587.33; const Fs5 = 739.99; export const A5 = 880;

export const metal = (b, d, r) => [1, 1.52, 2.21, 2.83, 3.64].map((k, i) => [b * k * r.in(0.985, 1.015), [0.55, 1, 0.55, 0.3, 0.16][i], d / (1 + i * 0.35)]);
export const wood = (b, d, r) => [1, 2.1, 3.4, 4.9].map((k, i) => [b * k * r.in(0.96, 1.04), [1, 0.55, 0.3, 0.14][i], d / (1 + i * 0.5)]);
export const stone = (b, d, r) => [1, 1.7, 2.6].map((k, i) => [b * k * r.in(0.93, 1.07), [1, 0.6, 0.35][i], d / (1 + i * 0.4)]);

export function strum(o, t, r, f, gain) { pluck(o, t, r, { f, dur: 0.9, gain, bright: 0.35, damp: 0.994 }); }
function fanfare(o, r, notes, opt = {}) {
  for (const [t, f, dur, g = 1] of notes) blow(o, t, r, { f, dur, gain: 0.5 * g, bright: 0.45, players: 3, ...opt });
}
/** Powder: the crack, the push, and the walls answering. size 1 is the Great Cannon. */
function powder(o, t, r, size = 1) {
  noise(o, t, r, { dur: 0.05 + 0.05 * size, gain: 1.3, f0: 2600, f1: 700, q: 0.4 });
  thump(o, t, { f0: 190 - 60 * size, f1: 62 - 26 * size, drop: 0.045, dur: 0.22 + 0.8 * size, gain: 0.6 + 0.9 * size, drive: 3.2 });
  noise(o, t, r, { dur: 0.25 + 0.55 * size, gain: 1.1, type: 'lp', f0: 1700, f1: 130 });
  for (const [d, g] of [[0.16, 0.3], [0.31, 0.2], [0.52, 0.13]]) noise(o, t + d * (0.5 + 0.5 * size), r, { dur: 0.3 + 0.5 * size, gain: g, type: 'lp', f0: 850, f1: 110, att: 0.02 });
}
/** One beat of a big wing. */
const flap = (o, t, r, g = 1, big = 1) => { noise(o, t, r, { dur: 0.2 * big, gain: g, type: 'lp', f0: 1100 / big, f1: 190 / big, att: 0.05 * big, pow: 1.6 }); thump(o, t + 0.03, { f0: 88 / big, f1: 52 / big, dur: 0.13 * big, gain: g * 0.35, att: 0.02 }); };
export const hoof = (o, t, r, g = 1) => { thump(o, t, { f0: r.in(120, 150), f1: r.in(62, 74), dur: 0.09, gain: g * 0.8 }); modal(o, t, [[r.in(330, 460), 0.4, 0.012], [r.in(800, 1050), 0.2, 0.007]], g); };
/** Horses at a gallop coming nearer: four hooves, then none. */
function gallop(o, t, r, { dur, n = 5, from = 0.15, gain = 0.5 }) {
  for (let h = 0; h < n; h++) for (let at = r.in(0, 0.4); at < dur; at += 0.43 + h * 0.009) for (const k of [0, 0.085, 0.17]) hoof(o, t + at + k, r, gain * r.in(0.5, 1) * (from + (1 - from) * at / dur));
}
export function neigh(o, t, r, g = 1, c = null, rate = r.in(0.92, 1.06)) {
  if (c) { real(o, t, c, r() < 0.8 ? 'neigh1' : 'neigh2', rate, g * 1.5, 1.7); return; }
  const top = r.in(820, 980);
  const pitch = [[0, top * 0.55], [0.12, top]];
  for (let k = 1; k <= 12; k++) pitch.push([0.12 + k * 0.073, top * (1 - 0.045 * k) * (k % 2 ? 0.88 : 1)]);
  voice(o, t, r, { dur: r.in(0.75, 0.95), pitch, formants: [[900, 1, 4], [1750, 0.8, 5], [3100, 0.35, 7]], rough: 0.4, breath: 0.35, att: 0.05, rel: 0.25, gain: g });
}
/** The griffin: an eagle's scream over a lion's chest. */
function scream(o, t, r, g = 1, dur = 0.9, c = null) {
  const p = r.in(0.92, 1.08);
  if (c) real(o, t, c, 'eagle1', 0.6 * p, g * 1.3, dur * 1.6);
  voice(o, t, r, { dur, pitch: [[0, 640 * p], [0.14, 1180 * p], [0.5, 1020 * p], [1, 560 * p]], formants: [[1500, 1, 4], [2500, 0.8, 5], [3800, 0.3, 7]], rough: 0.5, breath: 0.4, att: 0.03, rel: 0.3, gain: c ? g * 0.3 : g });
  voice(o, t, r, { dur: dur * 1.2, pitch: [[0, 70], [0.3, 92], [1, 52]], formants: [[300, 1, 4], [720, 0.7, 5], [1500, 0.2, 6]], rough: 0.9, breath: 0.4, att: 0.08, rel: 0.4, gain: g * 0.9 });
}
/** A steam whistle: three pipes and the breath behind them. */
function whistle(o, t, r, f, dur, g = 1, c = null) {
  if (c) { // a real one at that note (the short one sounds 748 Hz, the long one 408), over a little of the pipes
    if (dur < 0.2) real(o, t, c, 'toot1', f / 748, g * 0.7, dur + 0.08); else real(o, t, c, 'steam1', f / 408, g * 0.8, dur + 0.12);
    g *= 0.4;
  }
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.round(dur * SR));
  for (const [k, a] of [[1, 1], [1.5, 0.6], [2, 0.3]]) {
    let ph = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      ph += 6.2832 * f * k * (1 - 0.09 * Math.exp(-s / 0.05) - 0.05 * Math.max(0, 1 - (n - i) / SR / 0.1)) / SR;
      o[s0 + i] += (Math.sin(ph) + 0.25 * Math.sin(2 * ph)) * a * g * 0.35 * Math.min(1, s / 0.04) * Math.min(1, (n - i) / SR / 0.1);
    }
  }
  noise(o, t, r, { dur: dur + 0.15, gain: g * 0.5, f0: 3400, f1: 2300, q: 0.5, att: 0.02, pow: 3 });
}

/** The rattle of little cymbals the temple women shake: n strokes over dur seconds. */
export function sistrum(o, t, r, { n = 6, dur = 0.5, gain = 0.5 } = {}) {
  for (let k = 0; k < n; k++) { const at = t + dur * k / n + r.in(0, 0.012), g = gain * r.in(0.6, 1); for (let j = 0; j < 3; j++) modal(o, at + j * 0.009, [[r.in(3300, 4300), 0.4, 0.035], [r.in(5200, 6800), 0.35, 0.025]], g * 0.7); noise(o, at, r, { dur: 0.05, gain: g * 0.3, f0: 6200, q: 1.2 }); }
}
/** A double reed pipe, nasal, sliding a little into each note: [when, note, how long]. */
export function reed(o, t, r, notes, gain = 1) {
  for (const [at, f, dur] of notes) for (const [k, g] of [[1, 1], [1.006, 0.7]]) voice(o, t + at, r, { dur: dur + 0.08, pitch: [[0, f * k * 0.95], [0.12, f * k], [0.75, f * k * 1.004], [1, f * k * 0.985]], formants: [[950, 1, 5], [1900, 0.7, 6], [3000, 0.35, 8]], rough: 0.06, breath: 0.12, att: 0.03, rel: 0.12, gain: gain * g * 0.55 });
}
/** Sand running for dur seconds. */
export const sand = (o, t, r, dur, gain = 0.5) => { noise(o, t, r, { dur, gain, f0: 3600, f1: 2600, q: 0.6, att: 0.08, pow: 0.7 }); noise(o, t, r, { dur: dur * 0.9, gain: gain * 0.4, f0: 1500, f1: 1100, q: 0.9, att: 0.1 }); };

function ramBody(o, r, t = 0, g = 1) {
  thump(o, t, { f0: 130, f1: 46, drop: 0.035, dur: 0.5, gain: 1.1 * g, drive: 2.6 });
  modal(o, t, wood(r.in(84, 98), 0.13, r), 0.6 * g);
  noise(o, t, r, { dur: 0.06, gain: 0.7 * g, f0: 1500, f1: 700, q: 0.6 });
}

export const RECIPES = {
  // ------------------------------------------------------------ hands and menus
  ui: { n: 3, lvl: -33, make(r) { const o = buf(0.09); modal(o, 0, wood(r.in(500, 540), 0.012, r)); return o; } },
  // "can't do that": two dull knocks, not a buzzer
  no: { n: 3, lvl: -28, make(r) {
    const o = buf(0.3);
    modal(o, 0, wood(r.in(228, 240), 0.022, r)); thump(o, 0, { f0: 150, f1: 95, dur: 0.09, gain: 0.5 });
    modal(o, 0.11, wood(r.in(186, 196), 0.026, r), 0.85); thump(o, 0.11, { f0: 130, f1: 80, dur: 0.1, gain: 0.45 });
    return o;
  }, lp: 2200 },
  recruitShield: { n: 2, lvl: -23, make(r) { const o = buf(1.1); modal(o, 0, wood(170, 0.05, r)); modal(o, 0.005, metal(520, 0.09, r), 0.3); thump(o, 0, { f0: 150, f1: 85, dur: 0.14, gain: 0.7 }); strum(o, 0.09, r, D3, 0.6); strum(o, 0.2, r, A3, 0.6); return o; } },
  recruitBow: { n: 2, lvl: -23, make(r) { const o = buf(1.1); creak(o, 0, r, { dur: 0.13, rate: [50, 110], modes: [620, 1300], gain: 0.25, d: 0.006 }); pluck(o, 0.13, r, { f: 104, dur: 0.15, gain: 0.8, damp: 0.95 }); strum(o, 0.12, r, D4, 0.55); strum(o, 0.23, r, A4, 0.5); return o; } },
  recruitCrossbow: { n: 2, lvl: -23, make(r) { const o = buf(1.1); for (let i = 0; i < 4; i++) modal(o, i * 0.035, metal(1500 + i * 60, 0.008, r), 0.35); modal(o, 0.16, wood(300, 0.03, r), 0.9); strum(o, 0.12, r, D4, 0.55); strum(o, 0.23, r, F4, 0.5); return o; } },
  recruitHalberd: { n: 2, lvl: -23, make(r) { const o = buf(1.1); modal(o, 0, stone(230, 0.04, r)); thump(o, 0, { f0: 140, f1: 70, dur: 0.16, gain: 0.9 }); modal(o, 0.03, metal(980, 0.16, r), 0.22); strum(o, 0.09, r, D3, 0.6); strum(o, 0.2, r, D4, 0.5); return o; } },
  recruitMason: { n: 2, lvl: -23, make(r) { const o = buf(1.1); for (const t of [0, 0.11]) { modal(o, t, metal(860, 0.03, r), 0.4); modal(o, t, stone(420, 0.02, r), 0.7); } strum(o, 0.16, r, F4, 0.5); strum(o, 0.27, r, A4, 0.5); return o; } },

  // ------------------------------------------------------------ the general fight
  clang: { n: 12, lvl: -31, lp: 6500, make(r) { const o = buf(0.42); modal(o, 0, metal(r.in(820, 1500), r.in(0.045, 0.085), r), 0.8); noise(o, 0, r, { dur: r.in(0.03, 0.06), gain: 0.5, f0: r.in(2200, 3200), f1: 1600 }); thump(o, 0, { f0: 230, f1: 130, dur: 0.07, gain: 0.7 }); return o; } },
  clangHeavy: { n: 8, lvl: -28, lp: 5500, make(r) { const o = buf(0.6); modal(o, 0, metal(r.in(400, 680), r.in(0.08, 0.13), r), 0.8); noise(o, 0, r, { dur: 0.07, gain: 0.6, f0: 1900, f1: 900 }); thump(o, 0, { f0: 170, f1: 82, dur: 0.14, gain: 1 }); return o; } },
  // the Commander's own blade: a longer, purer ring than anyone else's
  clangHero: { n: 6, lvl: -25, lp: 8000, make(r) { const o = buf(0.7); modal(o, 0, metal(r.in(1080, 1220), 0.17, r), 0.7); noise(o, 0, r, { dur: 0.05, gain: 0.5, f0: 3000, f1: 1500 }); thump(o, 0, { f0: 210, f1: 95, dur: 0.11, gain: 0.9 }); return o; } },
  hackStone: { n: 14, lvl: -33, lp: 4200, make(r) { const o = buf(0.3); modal(o, 0, stone(r.in(380, 680), r.in(0.012, 0.022), r)); noise(o, 0, r, { dur: r.in(0.035, 0.06), gain: 0.7, f0: r.in(900, 1500), f1: 600, q: 0.6 }); thump(o, 0, { f0: 150, f1: 88, dur: 0.07, gain: 0.7 }); debris(o, 0.03, r, { dur: 0.16, n: 3, lo: 900, hi: 2400, gain: 0.16, d: 0.006 }); return o; } },
  hackWood: { n: 12, lvl: -32, lp: 4000, make(r) { const o = buf(0.3); modal(o, 0, wood(r.in(165, 260), r.in(0.024, 0.042), r)); noise(o, 0, r, { dur: 0.04, gain: 0.6, f0: r.in(800, 1300), f1: 500, q: 0.6 }); thump(o, 0, { f0: 140, f1: 80, dur: 0.09, gain: 0.7 }); return o; } },
  bow: { n: 10, lvl: -34, lp: 5000, make(r) { const o = buf(0.28); pluck(o, 0, r, { f: r.in(88, 128), dur: 0.13, gain: 0.9, bright: 0.4, damp: 0.93 }); noise(o, 0.01, r, { dur: r.in(0.1, 0.16), gain: 0.45, f0: r.in(1700, 2300), f1: 650, q: 1.1, att: 0.012 }); modal(o, 0, wood(r.in(300, 380), 0.012, r), 0.4); return o; } },
  crossbow: { n: 8, lvl: -31, lp: 5500, make(r) { const o = buf(0.3); modal(o, 0, wood(r.in(280, 350), 0.022, r)); pluck(o, 0.002, r, { f: r.in(140, 175), dur: 0.09, gain: 0.8, bright: 0.6, damp: 0.92 }); noise(o, 0, r, { dur: 0.02, gain: 0.6, f0: 2600 }); noise(o, 0.01, r, { dur: 0.09, gain: 0.3, f0: 2400, f1: 1100, q: 1.2 }); thump(o, 0, { f0: 180, f1: 100, dur: 0.06, gain: 0.6 }); return o; } },
  hammer: { n: 8, lvl: -34, lp: 4500, make(r) { const o = buf(0.25); modal(o, 0, metal(r.in(720, 940), 0.026, r), 0.45); modal(o, 0, wood(r.in(230, 290), 0.026, r), 0.8); noise(o, 0, r, { dur: 0.02, gain: 0.4, f0: 1500 }); return o; } },
  fallMan: { n: 8, lvl: -31, lp: 4500, make(r) { const o = buf(0.5); thump(o, 0.02, { f0: 120, f1: 62, dur: 0.16, gain: 1 }); noise(o, 0, r, { dur: 0.16, gain: 0.8, type: 'lp', f0: 900, f1: 280, att: 0.01 }); for (let i = 0; i < 4; i++) modal(o, r.in(0.01, 0.2), metal(r.in(700, 1500), 0.02, r), 0.14); return o; } },
  fallOrk: { n: 8, lvl: -30, lp: 3500, make(r) { const o = buf(0.6); voice(o, 0, r, { dur: r.in(0.2, 0.3), pitch: [[0, r.in(100, 130)], [1, r.in(58, 74)]], formants: [[430, 1, 4], [880, 0.5, 5], [2100, 0.12, 7]], gain: 1.6, rough: 0.7, breath: 0.25, att: 0.015, rel: 0.12 }); thump(o, 0.1, { f0: 100, f1: 48, dur: 0.22, gain: 1.1 }); noise(o, 0.1, r, { dur: 0.16, gain: 0.7, type: 'lp', f0: 600, f1: 200 }); return o; } },
  fallBones: { n: 8, lvl: -32, lp: 6000, make(r) { const o = buf(0.6); let t = 0; for (let i = 0; i < 9; i++) { modal(o, t, [[r.in(900, 2100), 1, 0.009], [r.in(2200, 3400), 0.4, 0.006]], 1 - i * 0.08); t += r.in(0.02, 0.06); } thump(o, 0.05, { f0: 140, f1: 80, dur: 0.1, gain: 0.4 }); return o; } },
  // one of ours: a shield rings on the stones over a low drum
  fallOurs: { n: 5, lvl: -23, lp: 5000, make(r) { const o = buf(1.1); thump(o, 0, { f0: 120, f1: 60, dur: 0.18, gain: 0.8 }); let t = 0.05; for (let i = 0; i < 6; i++) { modal(o, t, metal(r.in(300, 330), 0.11, r), 0.5 / (1 + i * 0.6)); t += 0.13 / (1 + i * 0.4); } beat(o, 0.02, r, { f: D2, gain: 0.7, d: 0.2, slap: 0.1 }); return o; } },
  coin: { n: 4, lvl: -35, make(r) { const o = buf(0.4); modal(o, 0, [[D5, 0.9, 0.075], [D5 * 2.003, 0.55, 0.05], [D5 * 3.01, 0.22, 0.03], [D5 * 5.4, 0.12, 0.014]]); modal(o, r.in(0.03, 0.045), [[D5 * 2, 0.35, 0.05], [D5 * 4.2, 0.12, 0.012]]); return o; } },
  coinAura: { n: 4, lvl: -32, make(r) { const o = buf(0.8); modal(o, 0, [[D5, 0.9, 0.1], [D5 * 2.003, 0.55, 0.07], [D5 * 3.01, 0.2, 0.04]]); modal(o, 0.05, [[A5, 0.55, 0.16], [A5 * 2.002, 0.22, 0.09]]); modal(o, 0.1 + r.in(0, 0.01), [[D5 * 2, 0.35, 0.2]]); return o; } },

  // ------------------------------------------------------------ oil, green magic, voices
  oilPour: { n: 4, lvl: -27, lp: 7000, make(r) { const o = buf(0.8); noise(o, 0, r, { dur: 0.7, gain: 1, f0: 3600, f1: 1100, q: 0.6, att: 0.05 }); for (let i = 0; i < 16; i++) noise(o, r.in(0, 0.6), r, { dur: 0.012, gain: 0.5, f0: r.in(1800, 4500), q: 2 }); return o; } },
  oilSplash: { n: 5, lvl: -25, lp: 6000, make(r) { const o = buf(1); noise(o, 0, r, { dur: 0.3, gain: 1.2, type: 'lp', f0: 2200, f1: 320 }); thump(o, 0, { f0: 170, f1: 62, dur: 0.24, gain: 0.8 }); noise(o, 0.08, r, { dur: 0.8, gain: 0.35, f0: 4200, f1: 2200, q: 0.5, att: 0.05 }); return o; } },
  zap: { n: 9, lvl: -32, lp: 4600, make(r, i) { const o = buf(0.6); const f = r.in(170, 270); const up = r.in(1.07, 1.14); const n = 6 + i % 4; for (let k = 0; k < n; k++) modal(o, k * 0.026, [[f * Math.pow(up, k), 0.5, 0.04], [f * 2.4 * Math.pow(up, k), 0.18, 0.02]]); noise(o, 0, r, { dur: r.in(0.28, 0.42), gain: 0.6, f0: r.in(450, 700), f1: r.in(1500, 2300), q: 1.4, att: 0.1 }); return o; } },
  burst: { n: 8, lvl: -29, lp: 4200, make(r) { const o = buf(0.6); thump(o, 0, { f0: 210, f1: 70, dur: 0.2, gain: 1 }); noise(o, 0, r, { dur: 0.3, gain: 0.9, f0: 1800, f1: 420, q: 0.9 }); for (let i = 0; i < 7; i++) modal(o, r.in(0.02, 0.25), [[r.in(380, 900), 0.35, 0.03]]); return o; } },
  chant: { n: 3, lvl: -25, lp: 3800, make(r) { const o = buf(1.5); for (let i = 0; i < 4; i++) { voice(o, i * 0.3, r, { dur: 0.27, pitch: [[0, [D3, F3, D3, A2][i] * 0.75], [1, [D3, F3, D3, A2][i] * 0.7]], formants: [[380, 1, 6], [760, 0.7, 7], [2300, 0.2, 8]], throats: 3, rough: 0.6 }); beat(o, i * 0.3, r, { f: 82, gain: 0.35, d: 0.09 }); } return o; } },
  roar: { n: 3, lvl: -21, lp: 4200, make(r) { const o = buf(1.2); voice(o, 0, r, { dur: 0.95, pitch: [[0, 82], [0.25, 128], [1, 70]], formants: [[520, 1, 3.5], [980, 0.75, 4], [2300, 0.25, 6]], throats: 4, rough: 0.85, breath: 0.35, att: 0.06, rel: 0.35, gain: 1.5 }); return o; } },
  roarBig: { n: 2, lvl: -17, lp: 4200, make(r) { const o = buf(2); voice(o, 0, r, { dur: 1.7, pitch: [[0, 62], [0.2, 106], [0.7, 92], [1, 52]], formants: [[460, 1, 3.5], [880, 0.8, 4], [2200, 0.25, 6]], throats: 7, rough: 0.9, breath: 0.4, att: 0.08, rel: 0.6, gain: 1.6 }); thump(o, 0.02, { f0: 90, f1: 42, dur: 0.6, gain: 0.7 }); return o; } },
  shriek: { n: 5, lvl: -28, lp: 5200, make(r) { const o = buf(0.6); const p = r.in(300, 380); voice(o, 0, r, { dur: 0.2, pitch: [[0, p], [0.6, p * 1.7], [1, p * 1.2]], formants: [[950, 1, 5], [1900, 0.7, 6], [3100, 0.25, 8]], rough: 0.35, att: 0.01, rel: 0.06 }); voice(o, 0.22, r, { dur: 0.24, pitch: [[0, p * 1.5], [1, p * 0.8]], formants: [[850, 1, 5], [1700, 0.7, 6], [2900, 0.25, 8]], rough: 0.4, att: 0.01, rel: 0.1 }); return o; } },
  moan: { n: 4, lvl: -25, lp: 2600, make(r) { const o = buf(1.9); voice(o, 0, r, { dur: 1.7, pitch: [[0, 92], [0.35, 118], [1, 74]], formants: [[330, 1, 6], [720, 0.5, 7], [2100, 0.08, 8]], throats: 3, rough: 0.35, breath: 0.5, att: 0.35, rel: 0.7 }); return o; } },
  rattle: { n: 5, lvl: -29, lp: 6000, make(r) { const o = buf(0.7); let t = 0; for (let i = 0; i < 13; i++) { modal(o, t, [[r.in(700, 1700), 1, 0.012], [r.in(1900, 3000), 0.4, 0.007]], 0.5 + 0.5 * r()); t += r.in(0.022, 0.06); } return o; } },

  // ------------------------------------------------------------ weight
  ramGate: { n: 6, lvl: -18, lp: 6000, make(r) { const o = buf(1.1); ramBody(o, r); creak(o, 0.14, r, { dur: 0.35, rate: [60, 26], modes: [240, 520, 980], gain: 0.14 }); modal(o, 0.05, metal(310, 0.09, r), 0.12); return o; } },
  ramWall: { n: 6, lvl: -18, lp: 6000, make(r) { const o = buf(1.4); ramBody(o, r, 0, 0.9); modal(o, 0, stone(230, 0.05, r), 0.7); debris(o, 0.07, r, { dur: 0.9, n: 26, lo: 280, hi: 1700, gain: 0.3 }); return o; } },
  smash: { n: 6, lvl: -23, lp: 4500, make(r) { const o = buf(0.7); thump(o, 0, { f0: 125, f1: 46, dur: 0.34, gain: 1.1, drive: 2.4 }); noise(o, 0, r, { dur: 0.13, gain: 0.8, type: 'lp', f0: 1300, f1: 260 }); modal(o, 0.004, metal(330, 0.05, r), 0.2); return o; } },
  stomp: { n: 5, lvl: -17, lp: 4000, make(r) { const o = buf(1.1); thump(o, 0, { f0: 96, f1: 36, drop: 0.05, dur: 0.75, gain: 1.2, drive: 3 }); noise(o, 0, r, { dur: 0.25, gain: 0.8, type: 'lp', f0: 800, f1: 140 }); debris(o, 0.06, r, { dur: 0.6, n: 16, lo: 250, hi: 1200, gain: 0.16 }); return o; } },
  giantFall: { n: 2, lvl: -13, lp: 5000, make(r, i, c, mute) { const o = buf(3); if (!mute) voice(o, 0, r, { dur: 1, pitch: [[0, 96], [0.3, 110], [1, 48]], formants: [[420, 1, 4], [820, 0.6, 5], [2000, 0.15, 6]], throats: 2, rough: 0.8, breath: 0.4, gain: 0.8, rel: 0.4 }); thump(o, 0.75, { f0: 110, f1: 32, drop: 0.07, dur: 1.2, gain: 1.6, drive: 3.2 }); noise(o, 0.75, r, { dur: 0.7, gain: 1.1, type: 'lp', f0: 1400, f1: 120 }); thump(o, 1.05, { f0: 80, f1: 34, dur: 0.6, gain: 0.7, drive: 2.5 }); debris(o, 0.82, r, { dur: 1.7, n: 55, lo: 220, hi: 1500, gain: 0.3 }); return o; } },
  // Velka's prisoners: a chain round a man; the long sword and a bell for him; bars sprung, the lock on the stones, a chord of ours
  manChained: { n: 5, lvl: -23, lp: 6500, make(r) { const o = buf(0.9); thump(o, 0, { f0: 130, f1: 64, dur: 0.14, gain: 0.8 }); for (let i = 0; i < 12; i++) modal(o, 0.02 + i * 0.045, metal(r.in(650, 1300), 0.028, r), 0.5 - i * 0.03); return o; } },
  captiveSlain: { n: 3, lvl: -20, lp: 5500, make(r) { const o = buf(1.5); noise(o, 0, r, { dur: 0.16, gain: 0.5, f0: 2600, f1: 900, att: 0.05 }); thump(o, 0.14, { f0: 110, f1: 44, dur: 0.35, gain: 1.2, drive: 2 }); modal(o, 0.16, metal(196, 0.45, r), 0.55); return o; } },
  cageFreed: { n: 2, lvl: -17, lp: 7500, make(r) { const o = buf(2); modal(o, 0, metal(760, 0.2, r), 0.7); for (let i = 0; i < 6; i++) modal(o, 0.05 + i * 0.05, metal(r.in(500, 1100), 0.05, r), 0.4); [D3, A3, D4, F4].forEach((f, i) => strum(o, 0.2 + i * 0.11, r, f, 0.6)); beat(o, 0.2, r, { f: D2, gain: 0.6, d: 0.2, slap: 0.1 }); return o; } },
  // the Merciful Queen's gift, or the Headsman's: a thin blade in and out, and one small bell
  mercy: { n: 5, lvl: -27, lp: 7500, make(r, i) { const o = buf(0.9); noise(o, 0, r, { dur: 0.09, gain: 0.45, f0: 2600, f1: 5200, q: 1.6, att: 0.02 }); modal(o, 0.05, metal(r.in(1250, 1400), 0.07, r), 0.3); const f = [D5, A5, F4 * 2, D5, G4 * 2][i]; modal(o, 0.06, [[f, 0.5, 0.35], [f * 2.76, 0.2, 0.18]], 0.5); return o; } },
  // the Walking Wood. A thing falls, and a small harp goes up like a shoot; wood that wakes; a tree felled; earth and roots; leaves
  acornFalls: { n: 3, lvl: -16, lp: 7500, make(r) { const o = buf(2); modal(o, 0, wood(410, 0.05, r), 0.8); thump(o, 0.01, { f0: 150, f1: 62, dur: 0.22, gain: 1 }); [D4, F4, A4, D5, F4 * 2].forEach((f, i) => { pluck(o, 0.22 + i * 0.13, r, { f, dur: 0.8, gain: 0.55, bright: 0.5, damp: 0.994 }); modal(o, 0.22 + i * 0.13, [[f * 2, 0.16, 0.3]], 0.6); }); return o; } },
  treeWakes: { n: 2, lvl: -14, lp: 5000, make(r) { const o = buf(2.9); creak(o, 0, r, { dur: 1.3, rate: [14, 52], modes: [96, 205, 390], gain: 0.9, d: 0.03 }); debris(o, 0.3, r, { dur: 1.2, n: 24, lo: 260, hi: 1300, gain: 0.25 }); voice(o, 0.7, r, { dur: 1.5, pitch: [[0, 48], [0.35, 73], [1, 44]], formants: [[300, 1, 4], [640, 0.7, 5], [1500, 0.2, 6]], throats: 4, rough: 0.7, breath: 0.4, att: 0.3, rel: 0.5, gain: 1.4 }); blow(o, 0.75, r, { f: D3, dur: 1.4, gain: 0.35, bright: 0.3, players: 3 }); return o; } },
  treeFalls: { n: 2, lvl: -14, lp: 5000, make(r) { const o = buf(2.8); creak(o, 0, r, { dur: 0.8, rate: [18, 60], modes: [150, 330, 640], gain: 0.8, d: 0.02 }); noise(o, 0.3, r, { dur: 0.6, gain: 0.4, f0: 900, f1: 2600, q: 0.6, att: 0.3 }); thump(o, 0.8, { f0: 110, f1: 34, drop: 0.06, dur: 1, gain: 1.5, drive: 3 }); modal(o, 0.8, wood(120, 0.12, r), 0.9); noise(o, 0.8, r, { dur: 1.1, gain: 0.7, type: 'lp', f0: 2200, f1: 240 }); debris(o, 0.86, r, { dur: 1.2, n: 36, lo: 300, hi: 1500, gain: 0.3 }); return o; } },
  chopped: { n: 4, lvl: -20, lp: 6000, make(r) { const o = buf(1.1); modal(o, 0, wood(r.in(230, 280), 0.06, r), 1); noise(o, 0, r, { dur: 0.05, gain: 0.7, f0: 2400, f1: 1200, q: 0.6 }); creak(o, 0.06, r, { dur: 0.25, rate: [40, 90], modes: [420, 880], gain: 0.4, d: 0.01 }); noise(o, 0.24, r, { dur: 0.4, gain: 0.5, f0: 3200, f1: 1500, q: 0.5, att: 0.06 }); thump(o, 0.4, { f0: 110, f1: 58, dur: 0.2, gain: 0.7 }); return o; } },
  // one old horn: here, here, here, all of you; and the stag: it bells, and is gone
  huntCalled: { n: 2, lvl: -14, make(r, i) { const o = buf(4); fanfare(o, r, i ? [[0, D4, 0.2], [0.24, D4, 0.2], [0.48, F4, 0.3], [0.8, A4, 1.7]] : [[0, D4, 0.2], [0.24, D4, 0.2], [0.48, D4, 0.3], [0.8, A4, 1.7]], { bright: 0.4, players: 2, rel: 0.8, formant: 620 }); gallop(o, 1.2, r, { dur: 2.2, n: 5, from: 0.1, gain: 0.25 }); return o; } },
  stagRuns: { n: 3, lvl: -18, make(r) { const o = buf(2.6), f = r.in(150, 175); voice(o, 0, r, { dur: 0.8, pitch: [[0, f * 0.8], [0.25, f * 1.5], [1, f]], formants: [[430, 1, 5], [980, 0.7, 6], [2300, 0.2, 7]], rough: 0.5, breath: 0.3, att: 0.06, rel: 0.25, gain: 1.1 }); for (let k = 0; k < 16; k++) hoof(o, 0.4 + (k >> 2) * 0.42 + (k % 4) * 0.075, r, 0.75 * (1 - k / 18)); return o; } },
  woodWalks: { n: 4, lvl: -27, lp: 4200, make(r) { const o = buf(1.7); creak(o, 0, r, { dur: 1.1, rate: [9, 20], modes: [r.in(120, 150), 260, 470], gain: 0.7, d: 0.028 }); for (let i = 0; i < 3; i++) thump(o, 0.15 + i * 0.4, { f0: 92, f1: 48, dur: 0.26, gain: 0.5 }); noise(o, 0, r, { dur: 1.5, gain: 0.35, f0: 1700, f1: 2900, q: 0.5, att: 0.4 }); return o; } },
  rootCrawls: { n: 3, lvl: -22, lp: 3600, make(r) { const o = buf(2.1); noise(o, 0, r, { dur: 1.9, gain: 0.8, type: 'lp', f0: 150, f1: 260, att: 0.5 }); creak(o, 0.1, r, { dur: 1.6, rate: [12, 26], modes: [110, 240, 420], gain: 0.7, d: 0.03 }); debris(o, 0.2, r, { dur: 1.6, n: 26, lo: 240, hi: 900, gain: 0.3 }); return o; } },
  rootClimbs: { n: 3, lvl: -16, lp: 5000, make(r) { const o = buf(1.8); thump(o, 0, { f0: 110, f1: 44, dur: 0.5, gain: 1.1, drive: 2.4 }); creak(o, 0.05, r, { dur: 0.9, rate: [20, 70], modes: [180, 390, 760], gain: 0.8, d: 0.018 }); for (let i = 0; i < 5; i++) modal(o, 0.3 + i * 0.12, stone(r.in(260, 420), 0.03, r), 0.5); debris(o, 0.3, r, { dur: 1, n: 20, lo: 300, hi: 1500, gain: 0.3 }); return o; } },
  hedgeGrows: { n: 3, lvl: -27, lp: 7000, make(r) { const o = buf(1.3); for (let i = 0; i < 5; i++) noise(o, i * 0.17, r, { dur: 0.24, gain: 0.5, f0: r.in(1900, 2600), f1: r.in(2900, 3900), q: 0.6, att: 0.08 }); creak(o, 0.1, r, { dur: 0.8, rate: [18, 40], modes: [520, 1100], gain: 0.25, d: 0.008 }); return o; } },
  // ... and in your own service: a golden leaf on one of yours, a birch that takes root in a gap, an owl going up
  leafGrows: { n: 6, lvl: -29, lp: 8000, make(r, i) { const o = buf(1), f = [D5, F4 * 2, A5, G4 * 2, D5, A5][i]; pluck(o, 0, r, { f: f / 2, dur: 0.5, gain: 0.5, bright: 0.5, damp: 0.992 }); modal(o, 0.07, [[f, 0.4, 0.28], [f * 2.01, 0.14, 0.16]], 0.5); noise(o, 0, r, { dur: 0.16, gain: 0.16, f0: 2600, f1: 4200, q: 0.8, att: 0.05 }); return o; } },
  rootsDown: { n: 3, lvl: -18, lp: 4600, make(r) { const o = buf(1.8); thump(o, 0, { f0: 120, f1: 42, dur: 0.45, gain: 1.1, drive: 2.2 }); creak(o, 0.08, r, { dur: 1.1, rate: [14, 48], modes: [130, 290, 540], gain: 0.8, d: 0.022 }); debris(o, 0.15, r, { dur: 0.9, n: 16, lo: 260, hi: 1100, gain: 0.3 }); return o; } },
  owlWing: { n: 3, lvl: -24, lp: 4200, make(r, i) { const o = buf(1.5), p = [1, 0.94, 1.06][i]; for (const [t, d] of [[0, 0.16], [0.24, 0.46]]) voice(o, t, r, { dur: d, pitch: [[0, 330 * p], [0.3, 372 * p], [1, 318 * p]], formants: [[370, 1, 6], [760, 0.2, 7]], rough: 0.04, breath: 0.35, att: 0.04, rel: 0.12, gain: 0.8 }); [0.1, 0.45, 0.8].forEach((t, k) => flap(o, t, r, 0.6 - k * 0.12, 1.3)); return o; } },
  fallTwig: { n: 6, lvl: -30, lp: 5500, make(r) { const o = buf(0.6); for (let i = 0; i < 6; i++) modal(o, i * r.in(0.02, 0.05), wood(r.in(380, 900), 0.018, r), 0.8 - i * 0.09); thump(o, 0.08, { f0: 130, f1: 70, dur: 0.1, gain: 0.5 }); return o; } },
  fallFox: { n: 4, lvl: -26, lp: 5200, make(r) { const o = buf(1.1); const p = r.in(0.92, 1.1); voice(o, 0, r, { dur: 0.3, pitch: [[0, 520 * p], [0.3, 760 * p], [1, 380 * p]], formants: [[900, 1, 4], [1900, 0.7, 5], [3200, 0.3, 7]], rough: 0.7, breath: 0.4, att: 0.01, rel: 0.1 }); body(o, r, 0.28, 1.2); return o; } },
  fallOwl: { n: 3, lvl: -22, lp: 5200, make(r) { const o = buf(1.6); const p = r.in(0.94, 1.06); voice(o, 0, r, { dur: 0.5, pitch: [[0, 900 * p], [0.2, 1500 * p], [1, 700 * p]], formants: [[1400, 1, 3], [2600, 0.8, 4]], rough: 0.8, breath: 0.8, att: 0.02, rel: 0.2 }); flap(o, 0.3, r, 0.8, 1); flap(o, 0.55, r, 0.6, 1); body(o, r, 0.85, 1.3); return o; } },
  // the Great Anchor: a bow as big as a boat and a chain running out; iron into stone; the capstan; a link gone
  anchorThrown: { n: 3, lvl: -19, lp: 6000, make(r) { const o = buf(1.2); pluck(o, 0, r, { f: 58, dur: 0.4, gain: 1.1, damp: 0.96 }); thump(o, 0, { f0: 130, f1: 50, dur: 0.3, gain: 0.9 }); for (let i = 0; i < 16; i++) modal(o, 0.05 + i * 0.035, metal(r.in(900, 1500), 0.02, r), 0.3 - i * 0.012); return o; } },
  anchorBites: { n: 3, lvl: -15, lp: 6000, make(r) { const o = buf(1.9); thump(o, 0, { f0: 140, f1: 42, drop: 0.05, dur: 0.7, gain: 1.3, drive: 2.8 }); modal(o, 0, metal(210, 0.4, r), 0.7); modal(o, 0.01, stone(200, 0.06, r), 0.8); debris(o, 0.08, r, { dur: 1.1, n: 30, lo: 280, hi: 1700, gain: 0.35 }); return o; } },
  chainWinds: { n: 5, lvl: -27, lp: 4500, make(r) { const o = buf(1.3); creak(o, 0, r, { dur: 0.9, rate: [16, 36], modes: [130, 270, 520], gain: 0.7, d: 0.03 }); for (let i = 0; i < 5; i++) modal(o, i * 0.19, metal(r.in(420, 560), 0.05, r), 0.35); return o; } },
  chainCut: { n: 3, lvl: -18, lp: 7500, make(r) { const o = buf(1.5); modal(o, 0, metal(r.in(1250, 1400), 0.22, r), 0.9); modal(o, 0.02, metal(640, 0.16, r), 0.6); thump(o, 0, { f0: 180, f1: 80, dur: 0.16, gain: 0.9 }); for (let i = 0; i < 11; i++) modal(o, 0.12 + i * 0.06, metal(r.in(700, 1300), 0.03, r), 0.4 - i * 0.03); return o; } },
  crumble: { n: 4, lvl: -23, lp: 4500, make(r) { const o = buf(1.6); noise(o, 0, r, { dur: 0.9, gain: 0.7, type: 'lp', f0: 1000, f1: 180, att: 0.02 }); debris(o, 0, r, { dur: 1.3, n: 44, lo: 240, hi: 1700, gain: 0.5 }); thump(o, 0.03, { f0: 90, f1: 44, dur: 0.4, gain: 0.6 }); return o; } },
  breach: { n: 3, lvl: -11, lp: 7000, make(r) { const o = buf(3.6); noise(o, 0, r, { dur: 0.09, gain: 1.3, f0: 1900, f1: 700, q: 0.5 }); thump(o, 0, { f0: 140, f1: 34, drop: 0.06, dur: 1.3, gain: 1.7, drive: 3.4 }); modal(o, 0, stone(170, 0.09, r), 0.8); thump(o, 0.24, { f0: 95, f1: 38, dur: 0.8, gain: 1, drive: 2.6 }); noise(o, 0.02, r, { dur: 2, gain: 0.9, type: 'lp', f0: 1500, f1: 130 }); debris(o, 0.12, r, { dur: 2.9, n: 150, lo: 200, hi: 2000, gain: 0.5 }); return o; } },
  caveIn: { n: 2, lvl: -14, lp: 4500, make(r) { const o = buf(2.8); creak(o, 0, r, { dur: 0.35, rate: [30, 90], modes: [150, 320, 610], gain: 0.4, d: 0.02 }); thump(o, 0.3, { f0: 100, f1: 34, dur: 1.1, gain: 1.4, drive: 3 }); noise(o, 0.3, r, { dur: 1.4, gain: 0.9, type: 'lp', f0: 800, f1: 110 }); debris(o, 0.35, r, { dur: 2, n: 80, lo: 180, hi: 1200, gain: 0.4 }); return o; } },
  keepHit: { n: 5, lvl: -20, lp: 4500, make(r) { const o = buf(1.3); thump(o, 0, { f0: 115, f1: 52, dur: 0.4, gain: 1.1, drive: 2.4 }); modal(o, 0, stone(250, 0.045, r), 0.6); modal(o, 0, [[D2 * 2, 0.35, 0.35], [D2 * 3.02, 0.2, 0.22]]); debris(o, 0.06, r, { dur: 0.6, n: 12, lo: 350, hi: 1700, gain: 0.2 }); return o; } },
  // a whole tower comes down: it groans, leans, and goes in three falls
  towerFall: { n: 2, lvl: -11, lp: 6000, make(r, i, c) {
    const o = buf(6.2);
    creak(o, 0, r, { dur: 1, rate: [10, 38], modes: [90, 190, 330], gain: 0.8, d: 0.035 });
    debris(o, 0.2, r, { dur: 0.9, n: 26, lo: 300, hi: 1500, gain: 0.25, skew: 0.6 });
    for (const [t, g] of [[0.8, 1], [1.25, 1.5], [1.85, 1.1]]) { thump(o, t, { f0: 120, f1: 30, drop: 0.07, dur: 1.4, gain: g, drive: 3.4 }); modal(o, t, stone(r.in(120, 160), 0.1, r), g * 0.6); noise(o, t, r, { dur: 0.1, gain: g * 0.7, f0: 1600, f1: 600, q: 0.5 }); }
    noise(o, 0.85, r, { dur: 3.6, gain: 0.9, type: 'lp', f0: 1300, f1: 100, att: 0.05 });
    debris(o, 0.95, r, { dur: 4.4, n: 190, lo: 180, hi: 1800, gain: 0.45 });
    if (c) { real(o, 0.05, c, 'beam1', 0.45, 0.4); real(o, 0.8, c, 'brick1', 0.42, 0.5); real(o, 1.2, c, 'gravel1', 0.45, 0.5, 4.6); real(o, 1.85, c, 'brick1', 0.5, 0.4); }
    return o;
  } },
  // another stretch goes soon after the last: the stones, without the alarm; and one that cracks beside a wall already failing
  breachMore: { n: 4, lvl: -13, lp: 4800, make(r, i, c) { const o = buf(3); thump(o, 0, { f0: 130, f1: 38, drop: 0.05, dur: 0.9, gain: 1.3, drive: 3 }); noise(o, 0.02, r, { dur: 1.2, gain: 0.7, type: 'lp', f0: 1200, f1: 150 }); debris(o, 0.08, r, { dur: 2, n: 70, lo: 230, hi: 1700, gain: 0.45 }); if (c) real(o, 0.03, c, `gravel${1 + i % 3}`, r.in(0.5, 0.65), 0.45, 2.6); return o; } },
  wallGroans: { n: 4, lvl: -23, lp: 4200, make(r) { const o = buf(1.4); creak(o, 0, r, { dur: 0.7, rate: [20, 44], modes: [140, 280, 440], gain: 0.6, d: 0.024 }); debris(o, 0.1, r, { dur: 0.9, n: 16, lo: 350, hi: 1500, gain: 0.35 }); return o; } },
  // the Commander plants himself in a gap; and it shuts behind him, on whoever was still in it
  gapHeld: { n: 2, lvl: -20, lp: 6000, make(r, i, c) { const o = buf(1.5); thump(o, 0, { f0: 140, f1: 58, dur: 0.3, gain: 1.2, drive: 2.6 }); modal(o, 0, metal(r.in(260, 300), 0.16, r), 0.6); if (c) real(o, 0, c, `shield${1 + i}`, 0.7, 0.4); for (const [t, g] of [[0.32, 0.6], [0.5, 0.8]]) beat(o, t, r, { f: 72, gain: g, d: 0.16 }); return o; } },
  gapShut: { n: 2, lvl: -15, lp: 5600, make(r, i, c) { const o = buf(2.2); ramBody(o, r, 0, 1.3); modal(o, 0.02, wood(120, 0.14, r), 1); for (const t of [0.13, 0.22]) modal(o, t, wood(r.in(210, 260), 0.05, r), 0.6); if (c) real(o, 0, c, 'barrel1', 0.6, 0.35); for (const t of [0.42, 0.6, 0.74]) body(o, r, t, r.in(0.9, 1.2)); debris(o, 0.1, r, { dur: 0.7, n: 14, lo: 300, hi: 1300, gain: 0.25 }); return o; } },
  // Brunna has picked a tower: two short pipes and a long one, and the guns come round
  towerMarked: { n: 1, lvl: -16, lp: 6500, make(r, i, c) { const o = buf(3); whistle(o, 0, r, A4, 0.16, 0.7, c); whistle(o, 0.24, r, A4, 0.16, 0.7, c); whistle(o, 0.48, r, D5, 0.6, 0.9, c); for (let t = 0.9; t < 2; t += r.in(0.08, 0.13)) modal(o, t, metal(r.in(210, 280), 0.03, r), r.in(0.3, 0.6)); thump(o, 2.05, { f0: 110, f1: 46, dur: 0.4, gain: 1.1, drive: 2.4 }); anvil(o, 2.05, r, 0.4, D4); return o; } },
  gateShut: { n: 2, lvl: -19, lp: 5000, make(r) { const o = buf(1.3); creak(o, 0, r, { dur: 0.2, rate: [50, 90], modes: [380, 820], gain: 0.2 }); ramBody(o, r, 0.2, 0.9); modal(o, 0.38, metal(360, 0.12, r), 0.45); modal(o, 0.42, wood(190, 0.05, r), 0.5); return o; } },
  gateOpen: { n: 2, lvl: -27, lp: 4500, make(r) { const o = buf(1); modal(o, 0, metal(420, 0.05, r), 0.4); creak(o, 0.05, r, { dur: 0.75, rate: [34, 70], modes: [360, 780, 1250], gain: 0.5 }); return o; } },
  ladderHook: { n: 4, lvl: -25, lp: 5000, make(r) { const o = buf(0.6); modal(o, 0, wood(r.in(205, 240), 0.045, r)); modal(o, 0.085, wood(r.in(240, 280), 0.035, r), 0.7); modal(o, 0.09, metal(620, 0.05, r), 0.25); thump(o, 0, { f0: 150, f1: 80, dur: 0.12, gain: 0.7 }); return o; } },
  bridgeDrop: { n: 3, lvl: -17, lp: 5500, make(r) { const o = buf(1.7); for (let i = 0; i < 13; i++) modal(o, i * 0.035, metal(r.in(900, 1300), 0.014, r), 0.22); creak(o, 0, r, { dur: 0.4, rate: [40, 90], modes: [300, 640], gain: 0.2 }); ramBody(o, r, 0.47, 1); modal(o, 0.6, wood(130, 0.07, r), 0.4); return o; } },
  ladderBreak: { n: 5, lvl: -22, lp: 6000, make(r) { const o = buf(1.1); for (const t of [0, r.in(0.05, 0.09), r.in(0.13, 0.2)]) { noise(o, t, r, { dur: 0.03, gain: 0.9, f0: r.in(1500, 2400), q: 0.6 }); modal(o, t, wood(r.in(260, 420), 0.028, r), 0.8); } debris(o, 0.2, r, { dur: 0.6, n: 12, lo: 220, hi: 700, gain: 0.5, d: 0.025, grit: 0.2 }); return o; } },
  engineBreak: { n: 3, lvl: -14, lp: 6000, make(r) { const o = buf(2.7); noise(o, 0, r, { dur: 0.05, gain: 1.2, f0: 2000, q: 0.5 }); modal(o, 0, wood(150, 0.08, r), 1); creak(o, 0.05, r, { dur: 0.35, rate: [40, 100], modes: [260, 560, 1050], gain: 0.4 }); for (const [t, g] of [[0.38, 1.3], [0.62, 0.9], [0.95, 0.6]]) { thump(o, t, { f0: 120, f1: 42, dur: 0.6, gain: g, drive: 2.8 }); modal(o, t, wood(r.in(110, 170), 0.09, r), g * 0.6); noise(o, t, r, { dur: 0.1, gain: g * 0.6, f0: 1200, f1: 500, q: 0.5 }); } debris(o, 0.4, r, { dur: 1.8, n: 55, lo: 160, hi: 900, gain: 0.5, d: 0.028, grit: 0.3 }); return o; } },

  // ------------------------------------------------------------ alarms: each one of its own kind
  commanderHurt: { n: 5, lvl: -20, lp: 5500, make(r) { const o = buf(0.7); modal(o, 0, metal(r.in(270, 310), 0.11, r), 0.8); thump(o, 0, { f0: 150, f1: 62, dur: 0.2, gain: 1.1, drive: 2.2 }); noise(o, 0, r, { dur: 0.05, gain: 0.6, f0: 1500, f1: 800 }); return o; } },
  commanderDown: { n: 1, lvl: -12, make(r) { const o = buf(3.6); beat(o, 0, r, { f: 52, gain: 1.4, d: 0.35 }); beat(o, 0.55, r, { f: 48, gain: 0.9, d: 0.35 }); toll(o, 0, D3, 0.45, 1.3); blow(o, 0.05, r, { f: D3, to: D3 * 0.94, dur: 1.1, gain: 0.55, bright: 0.35 }); blow(o, 1.05, r, { f: A2, to: A2 * 0.97, dur: 1.7, gain: 0.55, bright: 0.25, rel: 0.9 }); return o; } },
  commanderBack: { n: 1, lvl: -18, make(r) { const o = buf(2); fanfare(o, r, [[0, A3, 0.28], [0.24, D4, 0.95]], { bright: 0.4, rel: 0.5 }); toll(o, 0.24, D5, 0.18, 0.7); return o; } },
  wallCritical: { n: 3, lvl: -17, lp: 5500, make(r) { const o = buf(1.9); creak(o, 0, r, { dur: 0.8, rate: [22, 48], modes: [150, 290, 460], gain: 0.6, d: 0.022 }); debris(o, 0.1, r, { dur: 1.1, n: 22, lo: 380, hi: 1700, gain: 0.35 }); toll(o, 0.05, A4, 0.42, 0.42); toll(o, 0.33, A4, 0.42, 0.55); return o; } },
  // picks and claws under your feet, ever faster, until the ground gives
  tunnel: { n: 3, lvl: -18, lp: 4200, make(r) {
    const o = buf(3);
    let t = 0.02;
    while (t < 2.5) { const u = t / 2.5; noise(o, t, r, { dur: r.in(0.05, 0.09), gain: 0.35 + 0.5 * u, f0: r.in(700, 1100), f1: r.in(1500, 2100), q: 1.3, att: 0.012 }); modal(o, t + 0.05, stone(r.in(300, 480), 0.02, r), 0.3 + 0.4 * u); t += r.in(0.8, 1.15) * (0.26 - 0.15 * u); }
    noise(o, 0, r, { dur: 2.8, gain: 1, type: 'lp', f0: 70, f1: 190, att: 1.6 });
    debris(o, 0.5, r, { dur: 2.3, n: 26, lo: 300, hi: 1300, gain: 0.35, skew: 0.7 });
    thump(o, 2.35, { f0: 95, f1: 45, dur: 0.45, gain: 0.8 });
    return o;
  } },
  // six seconds to kill the sappers: the ground growls and the beats close in
  rumble: { n: 1, lvl: -16, lp: 3500, make(r) {
    const o = buf(6.3);
    noise(o, 0, r, { dur: 6.2, gain: 1.1, type: 'lp', f0: 60, f1: 170, att: 3.5 });
    [0, 1, 2, 2.9, 3.7, 4.35, 4.85, 5.25, 5.55, 5.8].forEach((t, i) => thump(o, t, { f0: 92, f1: 44, dur: 0.4, gain: 0.55 + i * 0.07, drive: 2 }));
    for (const t of [0.6, 2.3, 3.6, 4.6, 5.3]) creak(o, t, r, { dur: 0.6, rate: [24, 60], modes: [140, 290, 520], gain: 0.3, d: 0.02 });
    debris(o, 0.3, r, { dur: 5.8, n: 60, lo: 260, hi: 1400, gain: 0.3, skew: 0.6 });
    return o;
  } },
  // every enemy is on the field: your own horns answer, the castle bell behind them
  finalCall: { n: 1, lvl: -13, make(r) {
    const o = buf(4.6);
    fanfare(o, r, [[0, D3, 0.3], [0.28, A3, 0.3], [0.56, D4, 0.34], [0.88, A4, 2.4]], { bright: 0.5, players: 4, rel: 0.9 });
    fanfare(o, r, [[0.88, D3, 2.4, 0.8], [0.9, D4, 2.3, 0.55]], { bright: 0.42, rel: 0.9 });
    for (const [t, g] of [[0, 0.7], [0.28, 0.6], [0.56, 0.8], [0.88, 1.2], [1.6, 0.6], [1.95, 0.7], [2.3, 1]]) beat(o, t, r, { f: 58, gain: g, d: 0.28 });
    for (const t of [0.88, 1.95, 3]) toll(o, t, D4, 0.3, 1.2);
    return o;
  } },
  // the first you hear of an engine: a siege tower groans, a ram's log swings in its chains
  towerComes: { n: 3, lvl: -21, lp: 3200, make(r, i, c) { const o = buf(2.6); if (c) { real(o, 0.1, c, 'beam1', r.in(0.42, 0.52), 0.4); real(o, 1.5, c, 'beam2', r.in(0.42, 0.52), 0.35); } creak(o, 0, r, { dur: 1.1, rate: [14, 34], modes: [118, 240, 410], gain: 0.7, d: 0.03 }); creak(o, 1.05, r, { dur: 0.9, rate: [30, 12], modes: [150, 300, 560], gain: 0.5, d: 0.025 }); thump(o, 0.95, { f0: 90, f1: 42, dur: 0.6, gain: 1.1 }); noise(o, 0, r, { dur: 2.4, gain: 0.8, type: 'lp', f0: 130, f1: 80, att: 0.5 }); return o; } },
  ramComes: { n: 3, lvl: -21, lp: 3600, make(r) { const o = buf(2.2); for (const t of [0.05, 0.75, 1.4]) { modal(o, t, wood(r.in(92, 104), 0.1, r), 0.7); thump(o, t, { f0: 105, f1: 52, dur: 0.3, gain: 0.8 }); for (let i = 0; i < 4; i++) modal(o, t + r.in(0, 0.12), metal(r.in(900, 1500), 0.02, r), 0.12); } creak(o, 0.2, r, { dur: 1.3, rate: [22, 38], modes: [230, 460], gain: 0.35, d: 0.015 }); return o; } },
  wallSaved: { n: 1, lvl: -21, make() { const o = buf(1.7); [[0, D4], [0.09, G4], [0.18, A4], [0.27, D5]].forEach(([t, f]) => modal(o, t, [[f, 0.8, 0.3], [f * 2.002, 0.35, 0.18], [f * 3.01, 0.12, 0.08]])); return o; } },
  breachClosed: { n: 1, lvl: -18, make(r) { const o = buf(2.3); ramBody(o, r, 0, 0.7); for (const t of [0.14, 0.26]) modal(o, t, wood(250, 0.03, r), 0.6); [[0.34, D4], [0.44, G4], [0.54, A4], [0.66, D5]].forEach(([t, f]) => modal(o, t, [[f, 0.6, 0.38], [f * 2.002, 0.28, 0.2], [f * 3.01, 0.1, 0.1]])); return o; } },
  heartbeat: { n: 2, lvl: -20, lp: 1400, make() { const o = buf(0.9); thump(o, 0, { f0: 100, f1: 52, dur: 0.24, gain: 1, drive: 3 }); thump(o, 0.24, { f0: 88, f1: 46, dur: 0.3, gain: 0.75, drive: 3 }); return o; } },
  keepFallen: { n: 1, lvl: -10, lp: 7000, make(r) { const o = buf(5); const b = RECIPES.breach.make(r); for (let i = 0; i < b.length; i++) o[i] += b[i] * 0.8; toll(o, 0.7, D3, 0.7, 1.5); toll(o, 2.1, D3, 0.6, 1.6); return o; } },

  // surges: a call for each army. `warn` 4 s ahead, `go` when they come
  warnHuman: { n: 1, lvl: -15, make(r) { const o = buf(2.2); fanfare(o, r, [[0, D3, 0.42], [0.38, A3, 1.5]], { bright: 0.42, rel: 0.6 }); beat(o, 0.38, r, { f: 62, gain: 0.5, d: 0.25 }); return o; } },
  goHuman: { n: 1, lvl: -12, make(r) { const o = buf(3.4); for (const [t, g] of [[0, 1], [0.3, 0.6], [0.45, 0.6], [0.6, 1.1], [1.2, 0.9]]) beat(o, t, r, { f: 58, gain: g * 0.9, d: 0.24 }); fanfare(o, r, [[0, D3, 0.36], [0.3, D3, 0.2], [0.45, D3, 0.2], [0.6, A3, 2.2]], { bright: 0.6, players: 4, rel: 0.8 }); fanfare(o, r, [[0.6, D3, 2.2, 0.8], [0.62, D4, 2.1, 0.55]], { bright: 0.5, rel: 0.8 }); return o; } },
  warnOrk: { n: 1, lvl: -15, lp: 5000, make(r) { const o = buf(2.5); for (const [t, g] of [[0, 1], [0.28, 0.6], [0.42, 0.8], [0.84, 1]]) beat(o, t, r, { f: 55, gain: g, d: 0.26, slap: 0.7 }); blow(o, 0.05, r, { f: D2, to: D2 * 1.03, dur: 2, gain: 0.8, bright: 0.45, growl: 0.5, formant: 420, att: 0.2, rel: 0.6 }); return o; } },
  goOrk: { n: 1, lvl: -11, lp: 5500, make(r) { const o = buf(3.6); for (const [t, g] of [[0, 1.2], [0.24, 0.7], [0.36, 0.7], [0.48, 1.1], [0.72, 0.7], [0.96, 1.2], [1.2, 0.7], [1.32, 0.7], [1.44, 1.2], [1.92, 1.2]]) beat(o, t, r, { f: 52, gain: g, d: 0.25, slap: 0.7 }); blow(o, 0, r, { f: D2, to: D2 * 1.06, dur: 2.7, gain: 0.8, bright: 0.6, growl: 0.55, formant: 420, players: 4, att: 0.12, rel: 0.7 }); voice(o, 0.5, r, { dur: 2.2, pitch: [[0, 74], [0.3, 122], [0.75, 108], [1, 62]], formants: [[480, 1, 3.5], [900, 0.8, 4], [2300, 0.25, 6]], throats: 9, rough: 0.85, breath: 0.4, att: 0.2, rel: 0.8, gain: 0.9 }); return o; } },
  warnUndead: { n: 1, lvl: -16, lp: 5000, make(r) { const o = buf(3.6); toll(o, 0, D3, 0.9, 1.6); voice(o, 0.3, r, { dur: 2.9, pitch: [[0, D3], [1, D3 * 0.97]], formants: [[340, 1, 7], [680, 0.45, 8], [2400, 0.06, 9]], throats: 6, rough: 0.06, breath: 0.35, att: 0.9, rel: 1.2, gain: 0.8 }); return o; } },
  goUndead: { n: 1, lvl: -12, lp: 5000, make(r) { const o = buf(5); toll(o, 0, D3, 1, 1.7); toll(o, 1.15, D3, 0.9, 1.7); beat(o, 0, r, { f: 48, gain: 0.9, d: 0.35 }); beat(o, 1.15, r, { f: 48, gain: 0.9, d: 0.35 }); for (const f of [D3, F3, A3]) voice(o, 0.2, r, { dur: 4.2, pitch: [[0, f], [0.6, f], [1, f * 0.94]], formants: [[360, 1, 7], [720, 0.5, 8], [2500, 0.07, 9]], throats: 4, rough: 0.05, breath: 0.3, att: 0.9, rel: 1.6, gain: 0.6 }); return o; } },
  // ------------------------------------------------------------ the Lily Kingdom (c: the recordings, if there)
  // bright horns, and horses behind them
  warnLily: { n: 1, lvl: -15, make(r) { const o = buf(2.4); fanfare(o, r, [[0, D4, 0.22], [0.2, D4, 0.14], [0.34, A4, 1.5]], { bright: 0.5, rel: 0.6, formant: 850 }); fanfare(o, r, [[0.36, D4, 1.4, 0.5]], { bright: 0.4, rel: 0.6 }); beat(o, 0.34, r, { f: 74, gain: 0.4, d: 0.2 }); return o; } },
  goLily: { n: 2, lvl: -12, make(r, i, c) {
    const o = buf(4);
    fanfare(o, r, [[0, D4, 0.24], [0.2, F4, 0.24], [0.4, A4, 0.3], [0.64, A4, 0.16], [0.78, D5, 2]], { bright: 0.55, players: 3, rel: 0.8, formant: 900 });
    fanfare(o, r, [[0.78, D4, 2, 0.7], [0.8, F4, 1.9, 0.55]], { bright: 0.45, rel: 0.8 });
    for (const [t, g] of [[0, 0.8], [0.4, 0.6], [0.78, 1.1], [1.4, 0.7]]) beat(o, t, r, { f: 62, gain: g * 0.8, d: 0.22 });
    gallop(o, 0.6, r, { dur: 2.6, n: 5, gain: 0.3 });
    if (c) cheer(o, 0.9, r, c, { n: 14, dur: 1.7, gain: 0.15 });
    return o;
  } },
  // the warlords' great moments, each unlike the others: you know what is coming without reading it
  powerValmont: { n: 1, lvl: -13, make(r, i, c) { const o = buf(4.2); fanfare(o, r, [[0, D4, 0.36], [0.33, F4, 0.36], [0.66, A4, 1.9]], { bright: 0.6, players: 4, rel: 0.7, formant: 900 }); gallop(o, 0, r, { dur: 3.5, n: 9, from: 0.1, gain: 0.5 }); neigh(o, 0.9, r, 0.22, c); if (c) cheer(o, 1.1, r, c, { n: 12, dur: 1.6, gain: 0.14 }); return o; } },
  powerYsolde: { n: 1, lvl: -15, make(r, i, c) { const o = buf(5.2); [D4, F4, A4, D5, F4 * 2, A5].forEach((f, k) => strum(o, k * 0.11, r, f, 0.5)); for (const [t, f, g] of [[0.66, D5, 0.5], [1.1, A4, 0.35], [1.54, D5, 0.35]]) toll(o, t, f, g, 1.2); if (c) choir(o, 0.2, c, { from: 2, dur: 4.6, gain: 0.7, rate: 1.26 * 1.335, att: 0.9, rel: 2.2 }); else for (const f of [D4, F4, A4]) voice(o, 0.3, r, { dur: 4, pitch: [[0, f], [1, f]], formants: [[600, 1, 6], [1100, 0.6, 7], [2700, 0.1, 9]], throats: 4, rough: 0.05, breath: 0.12, att: 1, rel: 1.6, gain: 0.4 }); return o; } },
  powerPerrin: { n: 1, lvl: -14, make(r, i, c) { const o = buf(3.8); fanfare(o, r, [[0, A4, 0.17], [0.15, C5, 0.17], [0.3, D5, 0.6], [0.88, C5, 0.17], [1.03, A4, 1.3]], { bright: 0.6, players: 2, rel: 0.4, formant: 1000 }); for (let k = 0; k < 9; k++) flap(o, 0.5 + k * 0.26 + r.in(0, 0.05), r, 0.35 + k * 0.08, r.in(1, 1.5)); neigh(o, 1.5, r, 0.25, c); return o; } },
  takeWing: { n: 4, lvl: -23, lp: 5000, make(r, i, c) { const o = buf(1.6); if (i % 2) neigh(o, 0, r, 0.3, c); [0.1, 0.42, 0.7, 0.94].forEach((t, k) => flap(o, t, r, 1 - k * 0.15, 1.1)); return o; } },
  landWing: { n: 4, lvl: -23, lp: 5000, make(r) { const o = buf(1); flap(o, 0, r, 0.8, 1.2); flap(o, 0.2, r, 0.6); [0.3, 0.37, 0.5, 0.56].forEach((t) => hoof(o, t, r, 1.1)); debris(o, 0.34, r, { dur: 0.35, n: 7, lo: 400, hi: 1600, gain: 0.15 }); return o; } },
  griffinCry: { n: 3, lvl: -18, lp: 6500, make(r, i, c) { const o = buf(1.7); scream(o, 0, r, 1, 1, c); for (const t of [0.45, 0.85]) flap(o, t, r, 0.9, 1.9); return o; } },
  griffinLand: { n: 3, lvl: -16, lp: 5500, make(r, i, c) { const o = buf(1.6); flap(o, 0, r, 0.8, 1.9); thump(o, 0.14, { f0: 100, f1: 36, drop: 0.05, dur: 0.75, gain: 1.3, drive: 3 }); noise(o, 0.14, r, { dur: 0.25, gain: 0.8, type: 'lp', f0: 900, f1: 140 }); debris(o, 0.18, r, { dur: 0.7, n: 18, lo: 300, hi: 1500, gain: 0.3 }); scream(o, 0.35, r, 0.4, 0.7, c); return o; } },
  fallHorse: { n: 4, lvl: -27, lp: 5000, make(r, i, c) { const o = buf(c ? 1.9 : 1.2); if (i % 2 === 0) neigh(o, 0, r, 0.4, c); body(o, r, 0.3, 1.4); for (const t of [0.34, 0.45, 0.6]) hoof(o, t, r, 0.5); modal(o, 0.36, metal(r.in(560, 700), 0.05, r), 0.18); return o; } },
  fallGriffin: { n: 2, lvl: -17, lp: 5500, make(r, i, c) { const o = buf(2.6); scream(o, 0, r, 0.9, 1.3, c); for (const t of [0.5, 0.8]) flap(o, t, r, 0.5, 1.8); thump(o, 1.15, { f0: 92, f1: 36, dur: 0.8, gain: 1.3, drive: 3 }); debris(o, 1.2, r, { dur: 0.8, n: 16, lo: 300, hi: 1400, gain: 0.3 }); return o; } },
  // her chalice on the stones, and the cloth settling
  fallMaiden: { n: 3, lvl: -28, lp: 7000, make(r, i, c) { const o = buf(1.3); if (c) woman(o, 0, c, ['hurt3', 'hurt4', 'hurt1'][i], 1.04, 0.3); noise(o, 0, r, { dur: 0.3, gain: 0.5, type: 'lp', f0: 1100, f1: 300, att: 0.04 }); body(o, r, 0.12, 0.7); let t = 0.2; for (let k = 0; k < 6; k++) { modal(o, t, [[A5, 0.6, 0.12], [A5 * 2.01, 0.35, 0.07], [A5 * 3.4, 0.15, 0.03]], 0.5 / (1 + k * 0.5)); t += 0.2 / (1 + k * 0.45); } return o; } },
  // the Lady Marshal's ward: one harp note and its fifth; the Warboss's axe going on through the next one
  marshalWard: { n: 3, lvl: -31, lp: 5000, make(r, i) { const o = buf(1.6); const f = [D4, F4, A4][i]; strum(o, 0, r, f, 0.6); strum(o, 0.12, r, f * 1.5, 0.35); modal(o, 0.12, [[f * 2, 0.15, 0.3]]); return o; } },
  cleaveHero: { n: 4, lvl: -22, lp: 3800, make(r) { const o = buf(0.8); noise(o, 0.02, r, { dur: 0.12, gain: 0.5, f0: 900, f1: 2200, q: 1.2, att: 0.05 }); const t = 0.11; thump(o, t, { f0: 150, f1: 54, dur: 0.26, gain: 1.2, drive: 2.6 }); modal(o, t, wood(r.in(190, 230), 0.05, r), 0.8); noise(o, t, r, { dur: 0.1, gain: 0.6, type: 'lp', f0: 1600, f1: 400 }); return o; } },
  blessing: { n: 4, lvl: -28, make(r, i) { const o = buf(2); [[D4, A4, D5], [F4, A4, D5], [A4, D5, A5], [D4, F4, A4]][i].forEach((f, k) => strum(o, k * 0.09, r, f, 0.5)); modal(o, 0.27, [[D5 * 2, 0.35, 0.3], [A5 * 2, 0.15, 0.2]], 0.5); noise(o, 0.1, r, { dur: 1.2, gain: 0.1, f0: 2600, f1: 4200, q: 1.5, att: 0.3 }); return o; } },
  // a crowd that has lost heart: frightened voices and running feet
  crowdRuns: { n: 3, lvl: -21, lp: 6000, make(r, i, c) { const o = buf(1.9); if (c) for (let k = 0; k < 8; k++) man(o, r.in(0, 0.6), c, r.pick(['surprised1', 'surprised2', 'surprised3', 'whoa1', 'whoa2', 'no3', 'no5']), r.in(0.94, 1.22), r.in(0.2, 0.5)); else for (let k = 0; k < 7; k++) { const p = r.in(170, 260); voice(o, r.in(0, 0.6), r, { dur: 0.35, pitch: [[0, p], [0.4, p * 1.5], [1, p]], formants: [[700, 1, 4], [1300, 0.6, 5]], rough: 0.3, breath: 0.4, att: 0.02, rel: 0.15, gain: 0.4 }); } for (let k = 0; k < 26; k++) thump(o, 0.2 + k * 0.055 + r.in(0, 0.04), { f0: 130, f1: 80, dur: 0.06, gain: 0.35 * (1 - k / 32) }); return o; } },

  // ------------------------------------------------------------ the Grudge Hold
  // anvils, low horns and powder
  warnDwarf: { n: 1, lvl: -15, make(r) { const o = buf(3); for (const [t, g] of [[0, 0.5], [0.42, 0.5], [0.84, 0.8]]) anvil(o, t, r, g); fanfare(o, r, [[0.84, D2, 1.8]], { bright: 0.4, players: 4, rel: 0.7, formant: 450 }); fanfare(o, r, [[0.86, A2, 1.7, 0.6]], { bright: 0.35, players: 4, rel: 0.7, formant: 450 }); beat(o, 0.84, r, { f: 48, gain: 0.9, d: 0.3 }); return o; } },
  goDwarf: { n: 2, lvl: -11, make(r, i, c) {
    const o = buf(4.2);
    for (const [t, g] of [[0, 1.2], [0.5, 0.8], [1, 1.2], [1.5, 0.8], [2, 1.1]]) { beat(o, t, r, { f: 47, gain: g * 0.55, d: 0.32 }); anvil(o, t, r, g * 0.5, t % 1 ? A4 : D5); }
    fanfare(o, r, [[0, D2, 0.95], [1, F3 / 2, 0.45], [1.5, G3 / 2, 0.45], [2, A2, 1.6]], { bright: 0.5, players: 5, rel: 0.6, formant: 450 });
    fanfare(o, r, [[0, D3, 0.95, 0.9], [1, F3, 0.45, 0.8], [1.5, G3, 0.45, 0.8], [2, A3, 1.6, 0.9]], { bright: 0.55, players: 4, rel: 0.6, formant: 450 });
    if (c) cheer(o, 0.5, r, c, { n: 18, dur: 2, gain: 0.2, lo: 0.66, hi: 0.84 });
    else voice(o, 0.5, r, { dur: 2.2, pitch: [[0, 70], [0.3, 104], [1, 62]], formants: [[430, 1, 4], [820, 0.7, 5], [2100, 0.15, 6]], throats: 8, rough: 0.6, breath: 0.4, att: 0.2, rel: 0.8, gain: 0.6 });
    return o;
  } },
  powerHargrim: { n: 1, lvl: -13, lp: 5000, make(r) { const o = buf(5); toll(o, 0, D3 / 2, 0.8, 1.6); creak(o, 0.2, r, { dur: 1.5, rate: [12, 30], modes: [92, 190, 330], gain: 0.8, d: 0.035 }); noise(o, 0.2, r, { dur: 2, gain: 0.8, type: 'lp', f0: 110, f1: 260, att: 0.9 }); debris(o, 0.6, r, { dur: 1.8, n: 34, lo: 220, hi: 1200, gain: 0.4, skew: 0.8 }); for (const t of [1.9, 2.8]) { thump(o, t, { f0: 92, f1: 33, drop: 0.05, dur: 0.8, gain: 1.4, drive: 3 }); debris(o, t + 0.05, r, { dur: 0.5, n: 10, lo: 260, hi: 1300, gain: 0.25 }); } fanfare(o, r, [[1.9, D2, 0.95], [2.8, A2, 1.7]], { bright: 0.4, players: 5, rel: 0.8, formant: 420 }); return o; } },
  powerBrunna: { n: 1, lvl: -13, make(r, i, c) { const o = buf(3.6); whistle(o, 0, r, D5, 0.28, 0.8, c); whistle(o, 0.4, r, D5, 0.28, 0.8, c); whistle(o, 0.8, r, D5, 1.4, 1, c); for (const t of [0.8, 1.15, 1.5]) { anvil(o, t, r, 0.5); beat(o, t, r, { f: 52, gain: 0.9, d: 0.28 }); } fanfare(o, r, [[0.8, D3, 1.8, 0.7], [0.82, A3, 1.7, 0.5]], { bright: 0.45, rel: 0.6, players: 4 }); return o; } },
  powerSkarn: { n: 1, lvl: -13, make(r, i, c) { const o = buf(4); for (const [t, g] of [[0, 1], [0.3, 0.7], [0.45, 0.7], [0.6, 1.1], [0.9, 0.8], [1.05, 0.8], [1.2, 1.2]]) { beat(o, t, r, { f: 54, gain: g, d: 0.24, slap: 0.7 }); modal(o, t, metal(r.in(420, 480), 0.07, r), g * 0.35); } fanfare(o, r, [[0.6, D3, 0.5], [1.2, F3, 1.8]], { bright: 0.6, players: 4, rel: 0.7, formant: 500 }); if (c) { man(o, 1.2, c, 'angry3', 0.8, 0.7); cheer(o, 1.25, r, c, { n: 20, dur: 1.5, gain: 0.24, lo: 0.68, hi: 0.86 }); } else voice(o, 1.2, r, { dur: 2, pitch: [[0, 78], [0.25, 124], [1, 66]], formants: [[480, 1, 4], [900, 0.7, 5], [2200, 0.2, 6]], throats: 7, rough: 0.8, breath: 0.4, att: 0.06, rel: 0.8, gain: 0.8 }); return o; } },
  cannonComes: { n: 2, lvl: -20, lp: 3600, make(r) { const o = buf(2.8); noise(o, 0, r, { dur: 2.6, gain: 0.7, type: 'lp', f0: 130, f1: 190, att: 0.5 }); for (let t = 0.05; t < 2.3; t += r.in(0.09, 0.17)) { modal(o, t, metal(r.in(210, 290), 0.03, r), r.in(0.15, 0.4)); thump(o, t, { f0: 100, f1: 60, dur: 0.1, gain: r.in(0.2, 0.5) }); } toll(o, 0.25, D3 / 2, 0.3, 0.8); creak(o, 1.1, r, { dur: 0.8, rate: [22, 14], modes: [170, 340, 590], gain: 0.35, d: 0.025 }); return o; } },
  cannonShot: { n: 4, lvl: -18, lp: 6000, make(r) { const o = buf(2.2); powder(o, 0, r, 1); modal(o, 0.004, [[D3 * 0.75, 0.5, 0.2], [D3 * 1.6, 0.3, 0.12]], 0.5); creak(o, 0.35, r, { dur: 0.35, rate: [30, 55], modes: [210, 430], gain: 0.15 }); return o; } },
  cannonBreak: { n: 2, lvl: -14, lp: 6000, make(r, i, c) { const o = buf(3.4); under(o, 0, 'engineBreak', r, i, 2); for (const [t, g] of [[0.3, 1], [0.62, 0.6], [0.84, 0.35]]) modal(o, t, [[D3, 0.9, 0.6], [D3 * 2.02, 0.6, 0.4], [D3 * 3.1, 0.35, 0.2], [D3 * 5.2, 0.2, 0.08]], g * 0.7); if (c) real(o, 0.05, c, 'barrel1', 0.6, 0.35); return o; } },
  blast: { n: 4, lvl: -18, lp: 5600, make(r, i, c) { const o = buf(2.4); powder(o, 0, r, 0.75); modal(o, 0, stone(r.in(180, 230), 0.06, r), 0.8); debris(o, 0.08, r, { dur: 1.5, n: 40, lo: 260, hi: 1700, gain: 0.35 }); if (c) real(o, 0.05, c, i % 2 ? 'brick1' : 'gravel1', r.in(0.6, 0.75), 0.3, 1.9); return o; } },
  bombBurst: { n: 4, lvl: -20, lp: 6000, make(r) { const o = buf(1.3); powder(o, 0, r, 0.4); debris(o, 0.05, r, { dur: 0.6, n: 12, lo: 400, hi: 1900, gain: 0.25 }); return o; } },
  gunShot: { n: 6, lvl: -27, lp: 7000, make(r) { const o = buf(0.8); modal(o, 0, metal(r.in(1300, 1700), 0.008, r), 0.4); powder(o, 0.018, r, r.in(0.02, 0.12)); return o; } },
  // the fuse on the keg: two seconds and a half
  kegFuse: { n: 3, lvl: -25, lp: 8000, make(r) { const o = buf(2.6); noise(o, 0, r, { dur: 2.5, gain: 0.5, f0: 3000, f1: 4600, q: 0.7, att: 0.05, pow: 5 }); for (let k = 0; k < 60; k++) noise(o, 0.05 + k * 0.04 + r.in(0, 0.03), r, { dur: 0.012, gain: 0.3 + 0.7 * r() * k / 60, f0: r.in(2200, 5600), q: 2 }); return o; } },
  fallDwarf: { n: 8, lvl: -30, lp: 5000, make(r, i, c) { const o = buf(1.1); if (c) man(o, 0, c, MEN_HURT[(i * 3 + 2) % 8], r.in(0.7, 0.82), 0.65, 0.75); else voice(o, 0, r, { dur: 0.24, pitch: [[0, 108], [1, 64]], formants: [[420, 1, 5], [820, 0.5, 6]], rough: 0.4, breath: 0.3, att: 0.01, rel: 0.1, gain: 1 }); body(o, r, 0.12, 1.15); for (let k = 0; k < 3; k++) modal(o, 0.15 + k * r.in(0.03, 0.06), metal(r.in(600, 900), 0.03, r), 0.14); return o; } },
  fallStone: { n: 2, lvl: -15, lp: 4600, make(r, i) { const o = buf(3); creak(o, 0, r, { dur: 0.6, rate: [16, 40], modes: [120, 260, 430], gain: 0.7, d: 0.03 }); for (const [t, g] of [[0.6, 1.3], [0.95, 0.8]]) { thump(o, t, { f0: 92, f1: 34, dur: 0.9, gain: g, drive: 3 }); modal(o, t, stone(150, 0.08, r), g * 0.7); } under(o, 0.6, 'crumble', r, i, 2.5); return o; } },
  fallKing: { n: 1, lvl: -14, make(r, i, c) { const o = buf(4); if (c) man(o, 0, c, 'death4', 0.68, 0.8); body(o, r, 0.7, 1.6); modal(o, 0.75, metal(300, 0.3, r), 0.5); toll(o, 0.8, D3, 0.6, 1.5); fanfare(o, r, [[0.8, A2, 0.9, 0.8], [1.6, D2, 1.9]], { bright: 0.3, players: 4, rel: 1, formant: 420 }); return o; } },
  copterCrash: { n: 3, lvl: -19, lp: 6000, make(r) { const o = buf(1.9); noise(o, 0, r, { dur: 0.9, gain: 0.6, f0: 4200, f1: 1500, q: 0.5 }); for (const [t, g] of [[0, 1], [0.16, 0.6], [0.29, 0.45], [0.47, 0.3]]) { modal(o, t, metal(r.in(260, 420), 0.13, r), g * 0.7); thump(o, t, { f0: 140, f1: 58, dur: 0.25, gain: g, drive: 2.4 }); } debris(o, 0.1, r, { dur: 1, n: 20, lo: 500, hi: 2600, gain: 0.25, d: 0.02 }); return o; } },
  // Brunna can't hear herself: she speaks by steam whistle. Ysolde hardly speaks aloud at all
  barkSteam: { n: 4, lvl: -24, lp: 6000, make(r, i, c) { const o = buf(1.4); [[[0, A4, 0.14], [0.2, D5, 0.3]], [[0, D5, 0.12], [0.17, D5, 0.12], [0.34, A4, 0.28]], [[0, D5, 0.45]], [[0, A4, 0.12], [0.16, C5, 0.12], [0.32, D5, 0.32]]][i].forEach(([t, f, d]) => whistle(o, t, r, f, d, 1, c)); return o; } },
  barkMere: { n: 4, lvl: -25, make(r, i, c) { const o = buf(3); [[A4, F4, D4], [D4, A4, G4], [F4, A4, D5], [A4, C5, A4]][i].forEach((f, k) => { strum(o, k * 0.2, r, f, 0.5); modal(o, k * 0.2, [[f * 2, 0.12, 0.25]]); }); if (c) choir(o, 0, c, { from: 4 + i, dur: 2.8, gain: 0.35, rate: 1.26 * 1.335, att: 0.5, rel: 1.6 }); return o; } },
  // ------------------------------------------------------------ the Patient Dynasty
  // long reed pipes, a rattle of little cymbals, a slow frame drum: nobody is in a hurry
  warnTomb: { n: 1, lvl: -12, make(r) { const o = buf(3.4); fanfare(o, r, [[0.35, D3, 0.8], [1.4, A3, 1.6]], { bright: 0.55, players: 4, rel: 0.6, formant: 700 }); sistrum(o, 0, r, { n: 9, dur: 1.1, gain: 0.5 }); reed(o, 0.35, r, [[0, D4, 0.9], [0.8, 311.13, 0.3], [1.05, D4, 1.5]], 0.9); beat(o, 0.35, r, { f: 52, gain: 0.8, d: 0.3 }); beat(o, 1.4, r, { f: 52, gain: 0.7, d: 0.3 }); return o; } },
  goTomb: { n: 2, lvl: -11, make(r, i, c) {
    const o = buf(4.6);
    for (const [t, g] of [[0, 1.2], [0.75, 0.6], [1, 0.7], [1.5, 1.1], [2.25, 0.6], [2.5, 1.2]]) beat(o, t, r, { f: 50, gain: g, d: 0.32 });
    for (const t of [0, 0.5, 1, 1.5, 2, 2.5]) sistrum(o, t, r, { n: 3, dur: 0.16, gain: 0.35 });
    fanfare(o, r, [[0, D3, 1.4], [1.5, 155.56, 0.9], [2.5, D3, 1.7]], { bright: 0.42, players: 5, rel: 0.7, formant: 520 });
    fanfare(o, r, [[0, A3, 1.4, 0.8], [1.5, 233.08, 0.9, 0.8], [2.5, A3, 1.7, 0.9]], { bright: 0.42, players: 3, rel: 0.7, formant: 700 });
    reed(o, 0, r, [[0, D4, 1.3], [1.5, 311.13, 0.9], [2.5, D4, 1.6]], 0.5);
    if (c) choir(o, 0.4, c, { from: 1 + i, dur: 3.8, gain: 0.6, rate: 0.84, att: 0.8, rel: 1.6 });
    return o;
  } },
  // paid in full or not, she comes for it herself: trumpets of beaten silver
  powerTiaret: { n: 1, lvl: -13, make(r, i, c) { const o = buf(4.8); fanfare(o, r, [[0, D4, 0.25], [0.24, D4, 0.25], [0.48, A4, 1], [1.4, 466.16, 0.4], [1.75, A4, 1.8]], { bright: 0.66, players: 3, rel: 0.6, formant: 1150 }); for (const t of [0, 0.48, 1.4, 1.75]) { beat(o, t, r, { f: 54, gain: 0.9, d: 0.3 }); sistrum(o, t, r, { n: 5, dur: 0.3, gain: 0.45 }); } if (c) { choir(o, 0.4, c, { from: 2, dur: 4, gain: 0.55, rate: 1.06, att: 0.7, rel: 1.8 }); gallop(o, 1.2, r, { dur: 2.8, n: 3, from: 0.3, gain: 0.3 }); woman(o, 1.75, c, 'rally1', 0.82, 0.5); } return o; } },
  // the glass goes over: the sand stops, a great bell, and they all sit up
  powerNebamun: { n: 1, lvl: -13, make(r, i, c) { const o = buf(5.4); creak(o, 0, r, { dur: 0.8, rate: [12, 26], modes: [130, 270, 460], gain: 0.7, d: 0.03 }); sand(o, 0, r, 0.7, 0.5); toll(o, 0.85, D3, 1, 1.8); toll(o, 0.87, D3 * 1.5, 0.35, 1.4); thump(o, 0.85, { f0: 90, f1: 36, dur: 0.7, gain: 1.1, drive: 2.6 }); sand(o, 1.2, r, 3.4, 0.55); for (let k = 0; k < 14; k++) modal(o, r.in(1.3, 3.4), stone(r.in(300, 700), 0.03, r), r.in(0.15, 0.4)); if (c) choir(o, 1, c, { from: 0, dur: 4.2, gain: 0.8, rate: 0.75, att: 1.1, rel: 1.8 }); else voice(o, 1, r, { dur: 3.6, pitch: [[0, 70], [0.6, 98], [1, 74]], formants: [[380, 1, 5], [760, 0.6, 6]], throats: 6, rough: 0.3, breath: 0.5, att: 1, rel: 1.4, gain: 0.6 }); return o; } },
  // the last block is in: horns over a thousand feet
  powerSenu: { n: 1, lvl: -13, make(r, i, c) { const o = buf(4.8); modal(o, 0, stone(180, 0.12, r), 1); thump(o, 0, { f0: 95, f1: 38, dur: 0.6, gain: 1.2, drive: 2.6 }); fanfare(o, r, [[0.35, D3, 0.5], [0.8, F3, 0.5], [1.25, A3, 0.5], [1.7, D4, 2]], { bright: 0.5, players: 5, rel: 0.7, formant: 600 }); for (let k = 0; k < 12; k++) beat(o, 0.35 + k * 0.32, r, { f: 58, gain: 0.35 + k * 0.05, d: 0.18 }); if (c) cheer(o, 1.6, r, c, { n: 20, dur: 1.8, gain: 0.2, lo: 0.62, hi: 0.8 }); return o; } },
  fallTomb: { n: 8, lvl: -31, lp: 5000, make(r) { const o = buf(0.9); noise(o, 0, r, { dur: 0.3, gain: 0.7, type: 'lp', f0: 1500, f1: 350, att: 0.03 }); thump(o, 0.12, { f0: 130, f1: 62, dur: 0.18, gain: 0.9 }); sand(o, 0.12, r, 0.6, 0.35); for (let k = 0; k < 3; k++) modal(o, 0.13 + k * r.in(0.03, 0.07), wood(r.in(420, 700), 0.02, r), 0.3); return o; } },
  fallShell: { n: 4, lvl: -28, lp: 5500, make(r) { const o = buf(0.9); for (let k = 0; k < 7; k++) modal(o, k * r.in(0.02, 0.045), wood(r.in(700, 1300), 0.012, r), 0.7 - k * 0.07); thump(o, 0.1, { f0: 120, f1: 56, dur: 0.22, gain: 1 }); modal(o, 0.1, stone(r.in(320, 380), 0.05, r), 0.6); return o; } },
  fallSoul: { n: 3, lvl: -25, lp: 7000, make(r) { const o = buf(1.4); [0, 0.13, 0.22].forEach((t, k) => flap(o, t, r, 0.7 - k * 0.15, 0.8)); [A5, G4 * 2, F4 * 2, D5].forEach((f, k) => modal(o, 0.1 + k * 0.12, [[f, 0.4, 0.3], [f * 2.76, 0.15, 0.12]], 0.5)); return o; } },
  fallQueen: { n: 1, lvl: -14, make(r, i, c) { const o = buf(4.4); if (c) woman(o, 0, c, 'fall', 0.8, 0.7); body(o, r, 0.5, 1.3); sistrum(o, 0.55, r, { n: 16, dur: 1.5, gain: 0.6 }); toll(o, 0.6, D3, 0.6, 1.6); reed(o, 0.8, r, [[0, A4, 0.6], [0.6, F4, 0.6], [1.2, D4, 1.7]], 0.6); return o; } },
  glassBreak: { n: 2, lvl: -14, lp: 8500, make(r, i) { const o = buf(3.6); under(o, 0, 'engineBreak', r, i, 1.6); for (let k = 0; k < 42; k++) { const t = 0.05 + 1.5 * Math.pow(r(), 2); modal(o, t, [[r.in(2100, 5200), 0.5, r.in(0.03, 0.14)], [r.in(5200, 8200), 0.25, 0.04]], r.in(0.15, 0.6)); } sand(o, 0.3, r, 2.8, 0.7); return o; } },
  embalm: { n: 4, lvl: -28, lp: 7000, make(r, i) { const o = buf(1.6); sistrum(o, 0, r, { n: 4, dur: 0.3, gain: 0.4 }); reed(o, 0.1, r, [[0, [D4, F4, A3, D4][i], 0.3], [0.28, [A4, A4, D4, F4][i], 0.7]], 0.5); noise(o, 0.2, r, { dur: 0.9, gain: 0.25, type: 'lp', f0: 500, f1: 1500, att: 0.4 }); return o; } },
  soulHome: { n: 3, lvl: -27, make(r) { const o = buf(1.6); [D5, F4 * 2, A5].forEach((f, k) => modal(o, k * 0.11, [[f, 0.45, 0.4], [f * 2.76, 0.15, 0.14]], 0.6)); flap(o, 0.05, r, 0.4, 0.8); return o; } },
  soulTaken: { n: 3, lvl: -20, make(r) { const o = buf(1.6); noise(o, 0, r, { dur: 0.9, gain: 0.4, f0: 700, f1: 2600, q: 3, att: 0.4 }); [A5, F4 * 2, D5].forEach((f, k) => modal(o, 0.1 + k * 0.13, [[f, 0.4, 0.35], [f * 1.5, 0.12, 0.2]], 0.5)); for (const t of [0.3, 0.55]) flap(o, t, r, 0.5, 0.9); return o; } },
  digIn: { n: 3, lvl: -25, lp: 3800, make(r) { const o = buf(1.4); for (let k = 0; k < 7; k++) noise(o, k * 0.13, r, { dur: 0.12, gain: 0.8, type: 'lp', f0: r.in(700, 1100), f1: 260, att: 0.02 }); debris(o, 0.05, r, { dur: 1.1, n: 20, lo: 300, hi: 1200, gain: 0.3 }); return o; } },
  digOut: { n: 3, lvl: -20, lp: 4800, make(r) { const o = buf(1.6); thump(o, 0, { f0: 110, f1: 40, dur: 0.45, gain: 1.2, drive: 2.6 }); debris(o, 0.02, r, { dur: 1, n: 30, lo: 280, hi: 1500, gain: 0.45 }); for (let k = 0; k < 10; k++) modal(o, 0.2 + k * r.in(0.03, 0.05), wood(r.in(800, 1500), 0.01, r), 0.45); return o; } },
  chariotHit: { n: 4, lvl: -20, lp: 5500, make(r, i, c) { const o = buf(1.5); for (const t of [0, 0.08, 0.16, 0.4, 0.48, 0.56]) hoof(o, t, r, 0.8); noise(o, 0, r, { dur: 0.9, gain: 0.5, type: 'lp', f0: 420, f1: 260, att: 0.05 }); thump(o, 0.12, { f0: 150, f1: 58, dur: 0.3, gain: 1.1, drive: 2.4 }); modal(o, 0.12, wood(r.in(170, 210), 0.07, r), 0.8); modal(o, 0.14, metal(r.in(520, 640), 0.07, r), 0.35); if (i % 2) neigh(o, 0.1, r, 0.2, c, 0.86); return o; } },
  blockLaid: { n: 6, lvl: -29, lp: 4200, make(r) { const o = buf(0.7); noise(o, 0, r, { dur: 0.22, gain: 0.5, f0: 900, f1: 500, q: 1.2, att: 0.08 }); modal(o, 0.2, stone(r.in(230, 300), 0.05, r), 1); thump(o, 0.2, { f0: 120, f1: 58, dur: 0.16, gain: 0.8 }); return o; } },
  rampDone: { n: 1, lvl: -20, lp: 4500, make(r) { const o = buf(2); for (const [t, g] of [[0, 1], [0.34, 0.7], [0.6, 1.1]]) { modal(o, t, stone(r.in(180, 230), 0.08, r), g); thump(o, t, { f0: 105, f1: 46, dur: 0.35, gain: g }); } debris(o, 0.62, r, { dur: 1, n: 18, lo: 300, hi: 1300, gain: 0.25 }); return o; } },
  // a little gong and a polite cough of a trumpet; coins into a chest; a pen across papyrus, and the lid shut
  rentCalled: { n: 1, lvl: -16, make(r) { const o = buf(3); modal(o, 0, [[A4, 0.9, 0.9], [A4 * 1.52, 0.5, 0.6], [A4 * 2.7, 0.3, 0.3]], 0.8); fanfare(o, r, [[0.5, A3, 0.2], [0.72, D4, 0.2], [0.94, A3, 0.8]], { bright: 0.55, players: 1, rel: 0.3, formant: 1100 }); sistrum(o, 0.94, r, { n: 6, dur: 0.6, gain: 0.35 }); return o; } },
  // he is about to go: the gong three times, quicker, and the trumpet no longer polite
  rentLast: { n: 1, lvl: -14, make(r) { const o = buf(2.6); [0, 0.26, 0.48].forEach((t, k) => modal(o, t, [[D5, 0.9, 0.5], [D5 * 1.52, 0.5, 0.35], [D5 * 2.7, 0.3, 0.2]], 0.6 + k * 0.15)); fanfare(o, r, [[0.7, D4, 0.13], [0.86, D4, 0.13], [1.02, A4, 0.7]], { bright: 0.68, players: 2, rel: 0.3, formant: 1150 }); beat(o, 0.7, r, { f: 58, gain: 0.7, d: 0.2 }); beat(o, 1.02, r, { f: 58, gain: 0.9, d: 0.25 }); return o; } },
  rentPaid: { n: 1, lvl: -17, lp: 9000, make(r) { const o = buf(2.2); for (let k = 0; k < 26; k++) modal(o, 0.02 + k * 0.035 + r.in(0, 0.02), [[r.in(2300, 3600), 0.5, 0.05], [r.in(4200, 6400), 0.3, 0.03]], r.in(0.3, 0.7)); modal(o, 1.05, wood(150, 0.09, r), 1); thump(o, 1.05, { f0: 120, f1: 60, dur: 0.18, gain: 0.8 }); modal(o, 1.2, [[A4, 0.6, 0.6], [A4 * 2.7, 0.2, 0.2]], 0.5); return o; } },
  rentRefused: { n: 1, lvl: -12, make(r) { const o = buf(3); for (const t of [0, 0.13, 0.27]) noise(o, t, r, { dur: 0.11, gain: 0.8, f0: 2400, f1: 3800, q: 1.4, att: 0.02 }); modal(o, 0.45, wood(150, 0.1, r), 1.3); thump(o, 0.45, { f0: 120, f1: 50, dur: 0.35, gain: 0.9 }); fanfare(o, r, [[0.5, D4, 0.45, 0.9], [0.5, D3, 0.45, 0.9], [0.95, 311.13, 1.4], [0.95, 155.56, 1.4]], { bright: 0.6, players: 4, rel: 0.6, formant: 800 }); beat(o, 0.95, r, { f: 54, gain: 0.9, d: 0.3 }); return o; } },
  // a grain on the glass, and a small bell: so many seconds left
  sandLow: { n: 2, lvl: -15, make(r) { const o = buf(0.9); modal(o, 0, [[A4 * 2, 0.7, 0.16], [A4 * 5.4, 0.25, 0.05]], 0.8); modal(o, 0, wood(r.in(620, 680), 0.03, r), 0.9); noise(o, 0.02, r, { dur: 0.3, gain: 0.25, f0: 3400, f1: 2700, q: 0.7, att: 0.02 }); return o; } },
  // it turned for nobody: one dull little bell, and a few grains
  glassEmpty: { n: 1, lvl: -20, lp: 6500, make(r) { const o = buf(2.4); modal(o, 0.95, [[A3 * 2, 0.7, 0.3], [A3 * 5.2, 0.2, 0.08]], 0.8); for (let k = 0; k < 9; k++) modal(o, 1.25 + k * r.in(0.05, 0.11), wood(r.in(1500, 2400), 0.008, r), 0.3 - k * 0.025); reed(o, 1.2, r, [[0, F4, 0.22], [0.22, D4, 0.5]], 0.25); return o; } },
  // a string is snapped straight, three pegs go in, a horn says where; and later: nearly there, block on block, a call without its last note
  rampPlanned: { n: 1, lvl: -15, lp: 7000, make(r) { const o = buf(2.8); pluck(o, 0, r, { f: 98, dur: 0.5, gain: 1, damp: 0.99 }); [0.4, 0.62, 0.84].forEach((t, k) => { modal(o, t, wood(r.in(460, 500) * (1 + k * 0.08), 0.04, r), 0.9); modal(o, t, stone(300, 0.03, r), 0.5); }); fanfare(o, r, [[1.05, D3, 0.3], [1.35, A3, 0.9]], { bright: 0.5, players: 3, rel: 0.5, formant: 650 }); return o; } },
  rampNear: { n: 1, lvl: -13, lp: 7000, make(r) { const o = buf(3.2); [0, 0.32, 0.58, 0.8, 0.98, 1.12].forEach((t, k) => { modal(o, t, stone(r.in(200, 240) * (1 + k * 0.05), 0.06, r), 0.6 + k * 0.08); thump(o, t, { f0: 110, f1: 50, dur: 0.18, gain: 0.5 + k * 0.08 }); }); fanfare(o, r, [[0.35, D3, 0.35], [0.7, F3, 0.35], [1.05, A3, 1.2], [1.05, A4, 1.2, 0.5]], { bright: 0.62, players: 4, rel: 0.5, formant: 750 }); return o; } },
  glassSet: { n: 1, lvl: -14, lp: 6500, make(r) { const o = buf(3.4); toll(o, 0.02, D4, 0.6, 1.2); thump(o, 0, { f0: 95, f1: 36, dur: 0.7, gain: 1.2, drive: 2.6 }); modal(o, 0, wood(120, 0.12, r), 0.8); toll(o, 0.3, A3, 0.5, 1.2); sand(o, 0.4, r, 2.8, 0.7); return o; } },
  glassTurns: { n: 1, lvl: -22, lp: 5000, make(r) { const o = buf(1.6); creak(o, 0, r, { dur: 1, rate: [16, 30], modes: [150, 310, 520], gain: 0.8, d: 0.03 }); thump(o, 1.05, { f0: 100, f1: 40, dur: 0.4, gain: 1 }); return o; } },
  // the queen speaks through a reed pipe; the Keeper lets some sand run
  barkYew: { n: 4, lvl: -23, lp: 3600, make(r, i) { const o = buf(2.3); creak(o, 0, r, { dur: 0.9, rate: [8, 17], modes: [105, 230, 410], gain: 0.7, d: 0.03 }); const p = [[62, 73, 58], [73, 65, 49], [55, 62, 73], [65, 55, 49]][i]; p.forEach((f, k) => voice(o, 0.15 + k * 0.5, r, { dur: 0.46, pitch: [[0, f], [1, f * 0.94]], formants: [[290 + k * 60, 1, 5], [690, 0.6, 6], [1700, 0.1, 7]], throats: 2, rough: 0.75, breath: 0.4, att: 0.08, rel: 0.18, gain: 1.2 })); return o; } },
  barkLeaf: { n: 4, lvl: -24, lp: 7500, make(r, i) { const o = buf(2.4); noise(o, 0, r, { dur: 1.7, gain: 0.3, f0: 2100, f1: 3300, q: 0.5, att: 0.5 }); [[A4, C5, A4, F4], [F4, A4, G4, D4], [D4, F4, A4, C5], [A4, G4, F4, D4]][i].forEach((f, k) => { strum(o, 0.05 + k * 0.19, r, f, 0.6); if (k % 2 === 0) modal(o, 0.05 + k * 0.19, wood(f, 0.07, r), 0.25); }); return o; } },
  barkLeafRage: { n: 2, lvl: -22, lp: 7000, make(r, i) { const o = buf(2.4); creak(o, 0, r, { dur: 0.9, rate: [16, 44], modes: [170, 360, 700], gain: 0.5, d: 0.02 }); noise(o, 0, r, { dur: 1.2, gain: 0.6, f0: 1500, f1: 3600, q: 0.5, att: 0.2 }); [[D4, F4, D4], [A4, F4, D4]][i].forEach((f, k) => { for (const m of [0.5, 1]) strum(o, 0.12 + k * 0.15, r, f * m, 0.6); }); return o; } },
  barkReed: { n: 4, lvl: -24, lp: 6500, make(r, i, c) { const o = buf(1.8); reed(o, 0, r, [[[0, A4, 0.2], [0.2, D5, 0.25], [0.44, A4, 0.6]], [[0, D5, 0.5], [0.5, 466.16, 0.2], [0.7, A4, 0.6]], [[0, A4, 0.16], [0.16, A4, 0.16], [0.36, F4, 0.7]], [[0, F4, 0.25], [0.25, A4, 0.25], [0.5, D5, 0.7]]][i], 1); if (c && i !== 1) woman(o, 0.06, c, `strike${i + 1}`, 0.74, 0.3); return o; } },
  barkReedRage: { n: 2, lvl: -22, lp: 7500, make(r, i, c) { const o = buf(2.4); reed(o, 0, r, [[[0, D5, 0.14], [0.14, D5, 0.14], [0.3, 622.25, 0.5], [0.8, D5, 0.8]], [[0, A4, 0.14], [0.14, D5, 0.3], [0.5, 466.16, 0.3], [0.8, A4, 0.9]]][i], 0.8); sistrum(o, 0.3, r, { n: 5, dur: 0.4, gain: 0.3 }); if (c) woman(o, 0.1, c, `rally${2 - i}`, 0.8, 0.8); return o; } },
  barkSand: { n: 4, lvl: -25, lp: 6500, make(r, i, c) { const o = buf(2.4); sand(o, 0, r, 1.6, 0.7); [[A4, F4], [F4, D4], [D4, D4], [G4, A4]][i].forEach((f, k) => modal(o, 0.1 + k * 0.45, [[f * 2, 0.6, 0.5], [f * 5.4, 0.15, 0.15]], 0.6)); if (c) man(o, 0.15, c, ['sceptical3', 'satisfied2', 'irritated2', 'yes1'][i], 0.6, 0.35); return o; } },
  // Mother Tallow hums: a music box running down, and her bell counts to twelve
  barkLullaby: { n: 4, lvl: -25, make(r, i, c) { const o = buf(3); [[A4, G4, F4, D4], [D4, F4, G4, F4], [F4, F4, D4], [C5, A4, G4, A4]][i].forEach((f, k) => { modal(o, k * (0.24 + k * 0.03), [[f * 2, 0.6, 0.5], [f * 5.4, 0.12, 0.12]]); strum(o, k * (0.24 + k * 0.03), r, f, 0.16); }); if (c) choir(o, 0.1, c, { from: 2 + i, dur: 2.6, gain: 0.2, rate: 1.26, att: 0.6, rel: 1.4 }); return o; } },
  tollStroke: { n: 1, lvl: -22, lp: 4200, make() { const o = buf(4); toll(o, 0, D3, 0.7, 1.5); return o; } },
  // a Mourner lights a candle (the engine raises the note as the ring fills); one that will stay dark
  candleLit: { n: 3, lvl: -27, lp: 7500, make(r) { const o = buf(1.5); noise(o, 0, r, { dur: 0.22, gain: 0.5, f0: 2600, f1: 4200, q: 0.8, att: 0.03 }); modal(o, 0.09, [[D5, 0.6, 0.35], [D5 * 2.76, 0.25, 0.16], [D5 * 5.4, 0.08, 0.06]], 0.6); return o; } },
  candleDark: { n: 3, lvl: -20, lp: 6000, make(r) { const o = buf(1.9); noise(o, 0, r, { dur: 0.3, gain: 0.8, f0: 2300, f1: 500, q: 0.7, att: 0.04 }); [[0.14, A4], [0.3, F4], [0.46, D4]].forEach(([t, f]) => { modal(o, t, [[f, 0.6, 0.3], [f * 2.76, 0.2, 0.12]], 0.7); strum(o, t, r, f, 0.4); }); thump(o, 0.46, { f0: 110, f1: 62, dur: 0.2, gain: 0.4 }); return o; } },
  // midnight: her twelfth stroke, the music box, and a coffin that opens
  midnight: { n: 1, lvl: -12, lp: 6500, make(r, i, c) {
    const o = buf(6.4);
    toll(o, 0, D3, 1, 1.7); toll(o, 0.02, D3 / 2, 0.7, 1.7);
    beat(o, 0, r, { f: 46, gain: 0.9, d: 0.4 });
    [A4, G4, F4, D4].forEach((f, k) => modal(o, 0.5 + k * (0.2 + k * 0.02), [[f * 2, 0.6, 0.5], [f * 5.4, 0.12, 0.12]], 0.5));
    if (c) real(o, 0.72, c, 'beam1', 0.8, 0.6);
    creak(o, 0.75, r, { dur: 0.75, rate: [12, 40], modes: [150, 320, 560], gain: 0.9, d: 0.03 });
    for (const [t, g] of [[1.5, 1.4], [2.3, 0.9]]) { thump(o, t, { f0: 96, f1: 34, drop: 0.05, dur: 0.8, gain: g, drive: 3 }); modal(o, t, wood(120, 0.12, r), g * 0.7); debris(o, t + 0.03, r, { dur: 0.7, n: 14, lo: 250, hi: 1300, gain: 0.25 }); }
    if (c) choir(o, 0.3, c, { from: 3, dur: 5.6, gain: 0.8, att: 1.1, rel: 2 });
    else for (const f of [D3, F3, A3]) voice(o, 0.4, r, { dur: 4.6, pitch: [[0, f], [0.6, f], [1, f * 0.94]], formants: [[360, 1, 7], [720, 0.5, 8], [2500, 0.07, 9]], throats: 4, rough: 0.05, breath: 0.3, att: 1, rel: 1.6, gain: 0.5 });
    return o;
  } },
  // the late Lord Tallow goes down for good: his bier breaks, and the lights go out one after another
  fallLord: { n: 1, lvl: -14, lp: 5500, make(r, i, c) {
    const o = buf(5);
    if (c) man(o, 0, c, 'death3', 0.46, 0.7, 2.4);
    creak(o, 0, r, { dur: 0.8, rate: [16, 50], modes: [140, 300, 520], gain: 0.7, d: 0.03 });
    thump(o, 0.85, { f0: 92, f1: 33, dur: 0.95, gain: 1.4, drive: 3 }); modal(o, 0.85, wood(105, 0.14, r), 1); debris(o, 0.9, r, { dur: 1.1, n: 26, lo: 260, hi: 1500, gain: 0.3 });
    for (let k = 0; k < 9; k++) noise(o, 1.3 + k * 0.17, r, { dur: 0.16, gain: 0.5 - k * 0.035, f0: 2400 - k * 170, f1: 700, q: 0.9, att: 0.015 });
    toll(o, 1.3, D3, 0.6, 1.5); toll(o, 2.6, A2, 0.5, 1.6);
    return o;
  } },
  // the enemy breaks: rising and open, impossible to take for a surge
  rout: { n: 1, lvl: -14, make(r) { const o = buf(3.2); fanfare(o, r, [[0, D4, 0.26], [0.2, Fs4, 0.26], [0.4, A4, 0.3], [0.64, D5, 1.6]], { bright: 0.42, rel: 0.7, formant: 900 }); fanfare(o, r, [[0.64, A3, 1.7, 0.8], [0.64, Fs4, 1.6, 0.6]], { bright: 0.35, rel: 0.8 }); beat(o, 0.64, r, { f: 62, gain: 0.7, d: 0.3 }); return o; } },
  // the song of your side (js/sound/music.js), in major at last; defeat is its second half, going down
  victory: { n: 1, lvl: -13, make(r) { const o = buf(7.2); fanfare(o, r, [[0, A3, 0.42], [0.38, Cs4, 0.16], [0.52, D4, 0.8], [1.3, Fs4, 0.36], [1.64, A4, 0.36], [1.98, D5, 3.2]], { bright: 0.5, rel: 0.5, formant: 850, players: 4 }); fanfare(o, r, [[0.52, D3, 0.8], [1.3, A2, 0.7], [1.98, D3, 3.3], [1.98, A3, 3.2, 0.8], [1.98, Fs4, 3.1, 0.6]], { bright: 0.4, rel: 0.9 }); for (const [t, g] of [[0, 0.6], [0.52, 1], [1.3, 0.8], [1.64, 0.6], [1.98, 1.2], [2.6, 0.5], [2.9, 0.5], [3.2, 0.9]]) beat(o, t, r, { f: 62, gain: g, d: 0.3 }); [[2, D5], [2.35, A4], [2.7, Fs5], [3.05, D5], [3.4, A5], [3.75, Fs5]].forEach(([t, f]) => toll(o, t, f, 0.12, 0.8)); return o; } },
  defeat: { n: 1, lvl: -14, make(r) { const o = buf(8); fanfare(o, r, [[0, D4, 0.9], [0.8, 261.63, 0.9], [1.6, F3 * 4 / 3, 1], [2.5, A3, 3.4]], { bright: 0.25, rel: 0.8 }); fanfare(o, r, [[0, D3, 1.7, 0.8], [1.6, 116.54, 1, 0.8], [2.5, D3, 3.6, 0.8], [2.5, F3, 3.5, 0.6]], { bright: 0.2, rel: 1.4 }); for (const t of [0, 1.6, 2.5, 4]) beat(o, t, r, { f: 46, gain: 0.8, d: 0.4, slap: 0.1 }); toll(o, 2.5, D3, 0.5, 1.6); toll(o, 4.6, D3, 0.4, 1.7); return o; } },
};

// ---------------------------------------------------------------- recorded voices
// The same names as above, made from recordings (c: the clips by name). Pitch makes the race:
// goblins are the ork's voice raised, trolls and giants the same throat lowered.
const say = (o, t, c, name, rate, gain = 1, dur) => clip(o, t, c[`ork/${name}`], CLIP_RATE, { rate, gain, dur });
export const woman = (o, t, c, name, rate, gain = 1, dur) => clip(o, t, c[`fem/${name}`], CLIP_RATE, { rate, gain, dur });
const man = (o, t, c, name, rate, gain = 1, dur) => clip(o, t, c[`man/${name}`], CLIP_RATE, { rate, gain, dur });
// the Hollow King: one throat with its own shadow an octave down
function dead(c, name) {
  const o = buf(3.4);
  man(o, 0, c, name, 0.72, 0.8, 2.6);
  man(o, 0.03, c, name, 0.48, 0.5, 2.8);
  choir(o, 0, c, { from: 5, dur: 3, gain: 0.12, att: 0.5, rel: 1.4 });
  return o;
}
export const body = (o, r, t, size) => { thump(o, t, { f0: 100 / size, f1: 50 / size, dur: 0.2 * size, gain: 0.7 }); noise(o, t, r, { dur: 0.15, gain: 0.45, type: 'lp', f0: 650, f1: 200 }); };
const HURT = ['hit1', 'hit2', 'hit3', 'hit4', 'hit5', 'defend1', 'defend2', 'death5'];
const YELL = ['angry2', 'angry3', 'excited1', 'excited2', 'excited3', 'joyous1', 'joyous2', 'yeah', 'heavyattack2', 'heavyattack3'];
export function mob(o, t, r, c, { n, dur, lo = 0.72, hi = 1, gain = 0.4 }) {
  for (let i = 0; i < n; i++) say(o, t + dur * (i + r()) / n, c, r.pick(YELL), r.in(lo, hi), gain * r.in(0.5, 1));
}
const CHEER = ['joyous1', 'joyous2', 'joyous3', 'excited1', 'excited2', 'heavyattack2', 'angry1'];
export function cheer(o, t, r, c, { n, dur, gain = 0.4, lo = 0.84, hi = 1.14 }) {
  for (let i = 0; i < n; i++) man(o, t + dur * (i + r()) / n, c, r.pick(CHEER), r.in(lo, hi), gain * r.in(0.5, 1));
}
/** The recorded choir, raised to D; swells in and dies away. */
export function choir(o, t, c, { from = 0, dur, gain = 1, rate = 1.26, att = 0.8, rel = 1.4 }) {
  const x = buf(dur);
  clip(x, 0, c.choir.subarray(Math.round(from * CLIP_RATE)), CLIP_RATE, { rate, gain });
  const s = Math.round(t * SR);
  for (let i = 0; i < x.length && s + i < o.length; i++) o[s + i] += x[i] * Math.min(1, i / SR / att, (x.length - i) / SR / rel);
}
/** Adds a generated sound of the same bank to a recorded one. */
export function under(o, t, name, r, i, gain = 1) {
  const b = finish(RECIPES[name].make(r, i), { lvl: -20, lp: RECIPES[name].lp });
  const s = Math.round(t * SR);
  for (let k = 0; k < b.length && s + k < o.length; k++) o[s + k] += b[k] * gain;
}
// a recruit answers: each trade its own man
const answer = (base, rate) => ({ n: 5, lvl: -23, lp: 8000, make(r, i, c) { const o = buf(1.5); under(o, 0, base, r, i, 1); man(o, 0.13, c, ['yesconfirm1', 'hup1', 'yes2', 'hup3', 'yesconfirm2'][i], rate, 0.32, 1.1); return o; } });
const MEN_HURT = ['hit1', 'hit2', 'hit3', 'hit4', 'hit5', 'defend1', 'surprised2', 'grunt'];
export const real = (o, t, c, name, rate, gain, dur) => clip(o, t, c[`fx/${name}`], CLIP_RATE, { rate, gain, dur, rel: 0.08 });
/** One man shouting across the yard: his voice and its return from the walls. */
function shout(c, name) {
  const o = buf(1.7);
  man(o, 0, c, name, 1, 0.7, 1.2);
  man(o, 0.11, c, name, 0.995, 0.13, 1.2);
  man(o, 0.23, c, name, 0.99, 0.07, 1.2);
  return o;
}
const RECORDED = {
  // ---- your side
  recruitShield: answer('recruitShield', 0.9),
  recruitBow: answer('recruitBow', 1.1),
  recruitCrossbow: answer('recruitCrossbow', 1.02),
  recruitHalberd: answer('recruitHalberd', 0.83),
  recruitMason: answer('recruitMason', 0.95),
  fallOurs: { n: 8, lvl: -22, lp: 7000, make(r, i, c) { const o = buf(1.6); under(o, 0.16, 'fallOurs', r, i, 0.8); man(o, 0, c, ['death3', 'hit4', 'death4', 'surprised1', 'death2', 'swing', 'crit1', 'surprised3'][i], [0.95, 0.88, 1.08, 1.05, 0.86, 1, 0.92, 1.1][i], 0.5, 1.1); return o; } },
  // a soldier shouts from where the trouble is: "here!", "no!", "whoa!", and gladness when it has passed
  callHere: { n: 4, lvl: -20, lp: 7000, make(r, i, c) { return shout(c, `here${i + 1}`); } },
  callNo: { n: 5, lvl: -20, lp: 7000, make(r, i, c) { return shout(c, `no${i + 1}`); } },
  callWhoa: { n: 4, lvl: -20, lp: 7000, make(r, i, c) { return shout(c, ['whoa1', 'whoa2', 'whoa3', 'surprised1'][i]); } },
  callGlad: { n: 5, lvl: -22, lp: 7000, make(r, i, c) { return shout(c, ['joyous1', 'joyous2', 'excited1', 'excited2', 'laugh1'][i]); } },
  // the Commander: now and then a voice with the steel, not at every blow
  clangHero: { n: 9, lvl: -25, lp: 6000, make(r, i, c) { const o = buf(0.8); under(o, 0, 'clangHero', r, i, 1); real(o, 0, c, `sword${[1, 6, 7, 8, 3, 5, 9, 18, 20][i]}`, r.in(0.72, 0.8), 0.26); if (i < 3) man(o, 0, c, ['lightattack1', 'attack2', 'lightattack3'][i], 0.94, 0.3); return o; } },
  commanderHurt: { n: 8, lvl: -20, lp: 7000, make(r, i, c) { const o = buf(0.9); under(o, 0, 'commanderHurt', r, i, 1); if (i < 4) man(o, 0.02, c, ['hit1', 'defend1', 'hit5', 'hit2'][i], 0.94, 0.42); return o; } },
  commanderDown: { n: 1, lvl: -12, make(r, i, c) { const o = buf(3.8); man(o, 0, c, 'death4', 0.92, 0.85); under(o, 0.1, 'commanderDown', r, i, 1.3); return o; } },
  breachClosed: { n: 2, lvl: -18, make(r, i, c) { const o = buf(2.6); under(o, 0, 'breachClosed', r, i, 1); cheer(o, 0.35, r, c, { n: 5, dur: 0.5, gain: 0.22 }); return o; } },
  rout: { n: 1, lvl: -14, make(r, i, c) { const o = buf(4); under(o, 0, 'rout', r, i, 1.2); cheer(o, 0.6, r, c, { n: 20, dur: 1.8, gain: 0.15 }); clip(o, 0.6, c.crowd, CLIP_RATE, { rate: 0.94, gain: 0.14, dur: 3, rel: 1.6 }); return o; } },
  victory: { n: 1, lvl: -13, make(r, i, c) { const o = buf(8); under(o, 0, 'victory', r, i, 1.2); cheer(o, 1.9, r, c, { n: 34, dur: 3.6, gain: 0.13 }); clip(o, 1.9, c.crowd, CLIP_RATE, { rate: 0.94, gain: 0.13, dur: 5.5, rel: 3 }); return o; } },
  // ---- blades, arrows and things that break: recorded, over the generated body
  clang: { n: 14, lvl: -31, lp: 4600, make(r, i, c) { const o = buf(0.6); real(o, 0, c, `sword${i + 1}`, r.in(0.6, 0.8), 0.4); thump(o, 0, { f0: 230, f1: 130, dur: 0.07, gain: 0.35 }); under(o, 0, 'clang', r, i, 0.7); return o; } },
  clangHeavy: { n: 10, lvl: -28, lp: 4600, make(r, i, c) { const o = buf(0.8); real(o, 0, c, i < 7 ? `heavy${i + 1}` : `shield${i - 5}`, r.in(0.7, 0.88), 0.45); thump(o, 0, { f0: 170, f1: 82, dur: 0.14, gain: 0.6 }); under(o, 0, 'clangHeavy', r, i, 0.8); return o; } },
  hackStone: { n: 14, lvl: -33, lp: 4800, make(r, i, c) { const o = buf(0.4); real(o, 0, c, `chip${1 + i % 3}`, r.in(0.8, 1.45), 0.4); under(o, 0, 'hackStone', r, i, 0.8); return o; } },
  hackWood: { n: 12, lvl: -32, lp: 4600, make(r, i, c) { const o = buf(0.35); real(o, 0, c, i % 2 ? 'crate1' : 'barrel1', r.in(0.75, 1.2), 0.35, 0.18); under(o, 0, 'hackWood', r, i, 0.8); return o; } },
  bow: { n: 10, lvl: -34, lp: 5200, make(r, i, c) { const o = buf(0.5); under(o, 0, 'bow', r, i, 1); real(o, r.in(0.17, 0.27), c, `arrow${1 + i % 5}`, r.in(0.75, 1), 0.16); return o; } },
  crossbow: { n: 8, lvl: -31, lp: 5600, make(r, i, c) { const o = buf(0.5); under(o, 0, 'crossbow', r, i, 1); real(o, r.in(0.13, 0.2), c, `arrow${1 + i % 5}`, r.in(0.62, 0.8), 0.22); return o; } },
  ladderBreak: { n: 5, lvl: -22, lp: 5200, make(r, i, c) { const o = buf(1.6); real(o, 0, c, 'crate1', r.in(0.8, 1.15), 0.6); if (i % 2) real(o, 0.12, c, 'barrel1', r.in(0.95, 1.2), 0.3); under(o, 0.02, 'ladderBreak', r, i, 0.6); return o; } },
  engineBreak: { n: 3, lvl: -14, lp: 4800, make(r, i, c) { const o = buf(4); real(o, 0, c, 'ship1', [0.72, 0.64, 0.8][i], 0.4); real(o, [0.5, 0.35, 0.65][i], c, 'barrel1', 0.5, 0.35); under(o, 0, 'engineBreak', r, i, 2.2); return o; } },
  crumble: { n: 4, lvl: -23, lp: 4200, make(r, i, c) { const o = buf(2); real(o, 0, c, `gravel${1 + i % 3}`, r.in(0.55, 0.75), 0.32, 1.9); real(o, 0.03, c, 'brick1', r.in(0.6, 0.8), 0.3, 1.8); under(o, 0, 'crumble', r, i, 1.2); return o; } },
  breach: { n: 3, lvl: -11, lp: 5200, make(r, i, c) { const o = buf(4.2); under(o, 0, 'breach', r, i, 3); real(o, 0.04, c, 'brick1', [0.5, 0.56, 0.46][i], 0.55); real(o, 0.3, c, 'gravel1', 0.6, 0.35, 3.8); real(o, 0.7, c, 'gravel2', 0.5, 0.3); return o; } },
  caveIn: { n: 2, lvl: -14, lp: 4200, make(r, i, c) { const o = buf(3.6); under(o, 0, 'caveIn', r, i, 2.2); real(o, 0.35, c, 'gravel1', 0.5, 0.35, 3.1); real(o, 0.3, c, 'brick1', 0.42, 0.4, 3); return o; } },
  ramWall: { n: 6, lvl: -18, lp: 5200, make(r, i, c) { const o = buf(1.8); under(o, 0, 'ramWall', r, i, 2); real(o, 0.02, c, 'brick1', r.in(0.45, 0.6), 0.25, 1.5); return o; } },
  // ---- men on the other side
  fallMan: { n: 8, lvl: -31, lp: 6000, make(r, i, c) { const o = buf(1); man(o, 0, c, MEN_HURT[i], r.in(0.86, 1.12), 0.6, 0.6); body(o, r, 0.1, 0.95); return o; } },
  goHuman: { n: 2, lvl: -12, make(r, i, c) { const o = buf(4); under(o, 0, 'goHuman', r, i, 1.2); cheer(o, 0.7, r, c, { n: 18, dur: 1.9, gain: 0.17 }); clip(o, 0.7, c.crowd, CLIP_RATE, { rate: 0.86, gain: 0.17, dur: 2.8, rel: 1.5 }); return o; } },
  // ---- warlords who are men, or dwarfs (the engine sets each one's pitch)
  barkManSay: { n: 4, lvl: -23, lp: 8000, make(r, i, c) { const o = buf(1.8); man(o, 0, c, ['satisfied2', 'sceptical3', 'irritated2', 'yesconfirm1'][i], 1, 1); return o; } },
  barkManRage: { n: 4, lvl: -20, lp: 8000, make(r, i, c) { const o = buf(1.8); man(o, 0, c, ['angry1', 'angry2', 'crit2', 'heavyattack3'][i], 1, 1); return o; } },
  barkManGlee: { n: 3, lvl: -22, lp: 8000, make(r, i, c) { const o = buf(1.9); man(o, 0, c, ['laugh1', 'laugh3', 'laugh4'][i], 1, 1); return o; } },
  // ---- the dead
  warnUndead: { n: 1, lvl: -16, lp: 5000, make(r, i, c) { const o = buf(4.4); toll(o, 0, D3, 0.8, 1.6); choir(o, 0.25, c, { from: 0, dur: 4, gain: 0.55, att: 1 }); return o; } },
  goUndead: { n: 1, lvl: -12, lp: 5500, make(r, i, c) { const o = buf(6); for (const t of [0, 1.15]) { toll(o, t, D3, 0.9, 1.7); beat(o, t, r, { f: 48, gain: 0.9, d: 0.35 }); } choir(o, 0.1, c, { from: 3, dur: 5.6, gain: 0.8, att: 1.1, rel: 2 }); choir(o, 0.1, c, { from: 1, dur: 5.6, gain: 0.3, rate: 1.89, att: 1.4, rel: 2 }); return o; } },
  moan: { n: 5, lvl: -25, lp: 3000, make(r, i, c) { const o = buf(3.2); man(o, 0.05, c, ['poisoned3', 'bleeding3', 'poisoned2', 'irritated2', 'poisoned1'][i], [0.56, 0.6, 0.52, 0.5, 0.58][i], 0.8, 2.6); choir(o, 0, c, { from: 2 + i, dur: 2.8, gain: 0.25, att: 0.6, rel: 1 }); return o; } },
  barkDeadSay: { n: 3, lvl: -23, lp: 5000, make(r, i, c) { return dead(c, ['irritated2', 'sceptical3', 'satisfied2'][i]); } },
  barkDeadRage: { n: 3, lvl: -20, lp: 6000, make(r, i, c) { return dead(c, ['angry2', 'crit2', 'angry3'][i]); } },
  barkDeadGlee: { n: 2, lvl: -22, lp: 5000, make(r, i, c) { return dead(c, ['laugh4', 'laugh3'][i]); } },
  // ---- the horde
  fallOrk: { n: 8, lvl: -29, lp: 6500, make(r, i, c) { const o = buf(1); say(o, 0, c, HURT[i], r.in(0.82, 0.92), 0.8, 0.75); body(o, r, 0.12, 1); return o; } },
  fallGob: { n: 8, lvl: -31, lp: 8000, make(r, i, c) { const o = buf(0.8); say(o, 0, c, HURT[(i * 3 + 1) % 8], r.in(1.32, 1.55), 0.8, 0.6); body(o, r, 0.1, 0.75); return o; } },
  fallTroll: { n: 3, lvl: -23, lp: 5000, make(r, i, c) { const o = buf(2.6); say(o, 0, c, ['death3', 'death5', 'death1'][i], [0.62, 0.55, 0.64][i], 0.9, 2.1); body(o, r, 0.9, 1.7); return o; } },
  shriek: { n: 6, lvl: -27, lp: 9000, make(r, i, c) { const o = buf(1.1); say(o, 0, c, ['surprised1', 'surprised2', 'surprised3', 'crit1', 'attack4', 'angry1'][i], r.in(1.38, 1.55), 0.9, 0.9); return o; } },
  roar: { n: 4, lvl: -20, lp: 6000, make(r, i, c) { const o = buf(2); say(o, 0, c, ['angry3', 'angry2', 'heavyattack2', 'excited1'][i], 0.8, 0.9); say(o, 0.05, c, ['angry2', 'yeah', 'angry3', 'joyous1'][i], 0.72, 0.55); say(o, 0.09, c, r.pick(YELL), 0.9, 0.35); return o; } },
  roarBig: { n: 3, lvl: -16, lp: 6000, make(r, i, c) { const o = buf(2.8); say(o, 0, c, ['angry3', 'yeah', 'angry2'][i], 0.66, 1); say(o, 0.04, c, ['yeah', 'angry3', 'excited2'][i], 0.6, 0.6); mob(o, 0.3, r, c, { n: 7, dur: 0.9 }); thump(o, 0.02, { f0: 90, f1: 42, dur: 0.6, gain: 0.5 }); return o; } },
  chant: { n: 6, lvl: -26, lp: 4400, make(r, i, c) { const o = buf(1.7); [['hup1', 'hut1', 'hup3', 'hut3'], ['hut2', 'hut2', 'hup2', 'hup1'], ['hup3', 'hup2', 'hut3', 'hut1']][i % 3].forEach((name, k) => { for (let v = 0; v < 4; v++) say(o, k * 0.3 + r.in(0, 0.03), c, name, r.in(0.68, 0.92), 0.45); beat(o, k * 0.3, r, { f: 82, gain: 0.35, d: 0.1 }); }); return o; } },
  giantFall: { n: 2, lvl: -13, lp: 5000, make(r, i, c) { const o = buf(3.4); say(o, 0, c, ['death3', 'death4'][i], 0.52, 0.75, 1.3); const b = RECIPES.giantFall.make(r, i, null, true); for (let k = 0; k < b.length; k++) o[k] += b[k]; return o; } },
  goOrk: { n: 2, lvl: -11, lp: 6500, make(r, i, c) { const o = buf(4); for (const [t, g] of [[0, 1.2], [0.24, 0.7], [0.36, 0.7], [0.48, 1.1], [0.72, 0.7], [0.96, 1.2], [1.2, 0.7], [1.32, 0.7], [1.44, 1.2], [1.92, 1.2]]) beat(o, t, r, { f: 52, gain: g, d: 0.25, slap: 0.7 }); blow(o, 0, r, { f: D2, to: D2 * 1.06, dur: 2.7, gain: 0.7, bright: 0.6, growl: 0.55, formant: 420, players: 4, att: 0.12, rel: 0.7 }); mob(o, 0.45, r, c, { n: 22, dur: 1.9, gain: 0.55 }); return o; } },
  // the warlord behind the speech bubble (the engine sets each one's pitch)
  barkSay: { n: 5, lvl: -23, lp: 8000, make(r, i, c) { const o = buf(1.8); say(o, 0, c, ['irritated1', 'irritated2', 'sceptical1', 'satisfied3', 'amused2'][i], 1, 1); return o; } },
  barkRage: { n: 4, lvl: -19, lp: 8000, make(r, i, c) { const o = buf(1.8); say(o, 0, c, ['angry2', 'irritated3', 'angry3', 'crit3'][i], 1, 1); return o; } },
  barkGlee: { n: 3, lvl: -22, lp: 8000, make(r, i, c) { const o = buf(1.9); say(o, 0, c, ['laugh1', 'laugh2', 'laugh3'][i], 1, 1); return o; } },
};

// ---------------------------------------------------------------- the battle as one sound
// Seamless stereo loops; the engine fades them with how much is going on and where.
function loop(sec, r, fill, clips) {
  const n = Math.round(sec * SR);
  const tail = 0.6;
  return [0, 1].map(() => {
    const long = buf(sec + tail);
    fill(long, r, clips);
    const o = long.slice(0, n);
    for (let i = n; i < long.length; i++) o[i - n] += long[i]; // what rings past the end starts the loop
    return o;
  });
}
const RAW = {};
function hit(name, r, clips) {
  const c = (clips && RECORDED[name]) || RECIPES[name];
  if (!RAW[name]) RAW[name] = Array.from({ length: 6 }, (_, i) => finish(c.make(r, i, clips), { lvl: -20, lp: c.lp }));
  return r.pick(RAW[name]);
}
function scatter(o, sec, r, names, n, clips) {
  for (let i = 0; i < n; i++) {
    const h = hit(r.pick(names), r, clips);
    const at = Math.floor(((i + r()) / n) * sec * SR);
    const g = 0.12 + 0.5 * r() * r();
    const rate = r.in(0.75, 1.1);
    for (let k = 0; k < h.length / rate - 1 && at + k < o.length; k++) o[at + k] += h[Math.floor(k * rate)] * g;
  }
}
export const LOOPS = {
  bedMelee: { lvl: -24, lp: 3200, sec: 7, fill(o, r, c) { scatter(o, 7, r, ['clang', 'clang', 'clangHeavy', 'hackWood', 'fallMan'], 150, c); } },
  bedHack: { lvl: -24, lp: 2400, sec: 6.1, fill(o, r, c) { scatter(o, 6.1, r, ['hackStone', 'hackStone', 'hackWood'], 95, c); } },
  // rams and towers on the move: wheels over stones, axles that complain
  bedWheels: { lvl: -24, lp: 2400, sec: 7.3, fill(o, r) {
    for (let t = 0; t < 7.2; t += r.in(0.1, 0.26)) { modal(o, t, wood(r.in(95, 170), 0.04, r), r.in(0.1, 0.45)); if (r() < 0.4) modal(o, t, stone(r.in(260, 420), 0.015, r), 0.2); }
    for (let i = 0; i < 5; i++) creak(o, i * 1.45 + r.in(0, 0.5), r, { dur: r.in(0.5, 1), rate: [r.in(16, 30), r.in(20, 40)], modes: [r.in(180, 260), r.in(420, 620)], gain: 0.4, d: 0.018 });
    for (let t = 0; t < 7; t += 0.7) noise(o, t, r, { dur: 1.1, gain: 0.8, type: 'lp', f0: 120, f1: 90, att: 0.4 });
  } },
  // steam-copters: the boiler's chuff, eight to the second, and the blades
  bedRotor: { lvl: -24, lp: 3000, sec: 4, fill(o, r) {
    for (let k = 0; k < 32; k++) { const g = k % 4 === 0 ? 1 : k % 2 ? 0.55 : 0.75; noise(o, k / 8, r, { dur: 0.11, gain: g, f0: r.in(620, 700), f1: 330, q: 0.8, att: 0.008 }); thump(o, k / 8, { f0: 98, f1: 66, dur: 0.09, gain: g * 0.5 }); modal(o, k / 8 + 0.05, [[r.in(1500, 1600), 0.05, 0.01]]); }
    for (let k = 0; k < 8; k++) noise(o, k / 2, r, { dur: 0.9, gain: 0.1, f0: 2300, q: 0.6, att: 0.3 });
  } },
  // knights at the gallop, each horse a little faster or slower than the next
  bedGallop: { lvl: -24, lp: 2800, sec: 6.4, fill(o, r) {
    for (const n of [14, 15, 15, 16, 17]) { const d = 6.4 / n; const from = r.in(0, d); for (let k = 0; k < n; k++) for (const [b, g] of [[0, 0.7], [0.2, 0.8], [0.4, 1]]) hoof(o, (from + (k + b + r.in(0, 0.02)) * d) % 6.4, r, g * r.in(0.35, 0.6)); }
    for (let k = 0; k < 26; k++) modal(o, r.in(0, 6.3), metal(r.in(1300, 2100), 0.012, r), 0.05);
  } },
  // chariots: light wheels fast over hard ground, loose bronze, two horses each
  bedChariot: { lvl: -24, lp: 4200, sec: 5.7, fill(o, r) {
    for (let t = 0; t < 5.65; t += r.in(0.045, 0.095)) { modal(o, t, wood(r.in(210, 380), 0.02, r), r.in(0.15, 0.5)); if (r() < 0.3) modal(o, t, stone(r.in(420, 640), 0.01, r), 0.3); }
    for (let k = 0; k < 40; k++) modal(o, r.in(0, 5.6), metal(r.in(900, 1700), 0.02, r), r.in(0.04, 0.14));
    for (let t = 0; t < 5.6; t += 0.4) noise(o, t, r, { dur: 0.75, gain: 0.7, type: 'lp', f0: 260, f1: 200, att: 0.25 });
    for (const n of [13, 14, 14]) { const d = 5.7 / n, from = r.in(0, d); for (let k = 0; k < n; k++) for (const [b, g] of [[0, 0.7], [0.2, 0.8], [0.4, 1]]) hoof(o, (from + (k + b + r.in(0, 0.02)) * d) % 5.7, r, g * r.in(0.25, 0.42)); }
  } },
  // the Great Hourglass: sand on sand, and the bigger grains
  bedSand: { lvl: -24, lp: 7000, sec: 5.3, fill(o, r) {
    for (let t = 0; t < 5.2; t += 0.3) noise(o, t, r, { dur: 0.6, gain: r.in(0.5, 0.7), f0: r.in(3000, 3700), f1: r.in(2700, 3300), q: 0.6, att: 0.2 });
    for (let k = 0; k < 90; k++) modal(o, r.in(0, 5.25), [[r.in(2400, 5200), 0.4, 0.006]], r.in(0.05, 0.25));
  } },
  // the Dynasty in a fight: nobody shouts. Dry throats, sand over stone, little cymbals
  bedRoarTomb: { lvl: -24, lp: 4200, sec: 9.7, fill(o, r, c) {
    const n = Math.round(9.7 * SR);
    const round = (x, t) => { const s = Math.round(t * SR); for (let i = 0; i < x.length; i++) o[(s + i) % n] += x[i]; }; // (past the end it goes on at the start)
    for (let k = 0; k < 44; k++) {
      const x = buf(2.4), p = r.in(62, 105);
      if (c && k % 4) man(x, 0, c, r.pick(['sceptical3', 'satisfied2', 'irritated2', 'poisoned1', 'poisoned2', 'attack2', 'lightattack3', 'defend1']), r.in(0.46, 0.68), r.in(0.12, 0.5));
      else voice(x, 0, r, { dur: r.in(0.7, 1.3), pitch: [[0, p], [0.4, p * 1.15], [1, p * 0.85]], formants: [[r.in(380, 560), 1, 4], [r.in(850, 1200), 0.6, 5]], rough: 0.5, breath: 0.9, att: 0.2, rel: 0.4, gain: r.in(0.15, 0.4) });
      round(x, r.in(0, 9.6));
    }
    for (let k = 0; k < 16; k++) { const x = buf(1.6); sand(x, 0, r, 1.5, r.in(0.05, 0.12)); round(x, k * 0.6 + r.in(0, 0.3)); }
    for (let k = 0; k < 9; k++) { const x = buf(0.7); sistrum(x, 0, r, { n: 4, dur: 0.35, gain: r.in(0.04, 0.09) }); round(x, r.in(0, 9.6)); }
  } },
  // Mother Tallow's funeral on its way round: muffled drum, bearers' feet, the coffin's wood, a hand bell, somebody humming
  bedFuneral: { lvl: -24, lp: 3000, sec: 8.2, fill(o, r, c) {
    const step = 8.2 / 6;
    for (let k = 0; k < 6; k++) {
      thump(o, k * step, { f0: 86, f1: 46, dur: 0.4, gain: 1 }); noise(o, k * step, r, { dur: 0.12, gain: 0.25, type: 'lp', f0: 900, f1: 300 });
      for (let n = 0; n < 5; n++) noise(o, k * step + 0.06 + r.in(0, 0.16), r, { dur: 0.16, gain: 0.3, type: 'lp', f0: 750, f1: 260, att: 0.03 });
      if (k % 2) creak(o, k * step + 0.3, r, { dur: 0.45, rate: [12, 20], modes: [190, 410, 640], gain: 0.3, d: 0.02 });
    }
    for (const [t, f] of [[0, D5], [step * 3, A4]]) modal(o, t, [[f * 2, 0.5, 0.5], [f * 5.4, 0.16, 0.2]], 0.45);
    if (c) choir(o, 0, c, { from: 2, dur: 8.7, gain: 0.35, att: 0.6, rel: 0.6 });
    else for (const f of [D3, A3]) voice(o, 0, r, { dur: 8.7, pitch: [[0, f], [1, f]], formants: [[340, 1, 7], [700, 0.4, 8]], throats: 4, rough: 0.05, breath: 0.25, att: 0.6, rel: 0.6, gain: 0.25 });
  } },
  // many throats far off: noise through moving vowels
  bedRoar: { lvl: -24, lp: 2600, sec: 8.3, fill(o, r) {
    for (let k = 0; k < 46; k++) {
      const p = r.in(85, 175);
      voice(o, r.in(0, 8.3 - 0.1) * 0.999, r, { dur: r.in(0.35, 0.6), pitch: [[0, p], [0.3, p * r.in(1.1, 1.5)], [1, p * 0.8]], formants: [[r.in(420, 700), 1, 4], [r.in(900, 1400), 0.6, 5]], rough: 0.6, breath: 0.6, att: 0.1, rel: 0.25, gain: r.in(0.2, 0.7) });
    }
  } },
};

// an ork host: the real mob, only when the recordings are there
const MOB = { lvl: -24, lp: 3400, sec: 9.1, fill(o, r, c) {
  for (let k = 0; k < 64; k++) say(o, r.in(0, 9), c, r.pick([...YELL, 'attack1', 'attack2', 'attack3', 'heavyattack1', 'heavyattack4', 'lightattack1', 'lightattack2', 'laugh2', 'irritated3']), r.in(0.7, 1.25), r.in(0.08, 0.45));
} };

// men at arms: a real crowd, once as recorded and once lowered, so that it has a chest
const MEN = { lvl: -24, lp: 3000, sec: 11.5, fill(o, r, c) {
  const n = Math.round(11.5 * SR);
  for (const [rate, gain] of [[0.98, 0.5], [0.72, 0.6]]) {
    const len = Math.floor(c.crowd.length / CLIP_RATE / rate * SR) - 4;
    const x = new Float32Array(len);
    clip(x, 0, c.crowd, CLIP_RATE, { rate, gain, rel: 0.6 });
    const from = Math.floor(r() * n); // each side starts elsewhere: wide, never the same twice
    for (let i = 0; i < n + 0.6 * SR && i < o.length; i++) { const p = (i + from) % (len - Math.round(0.6 * SR)); const f = p / (0.6 * SR); o[i] += f < 1 ? x[p] * f + x[len - Math.round(0.6 * SR) + p] * (1 - f) : x[p]; }
  }
  for (let i = 0; i < o.length; i++) o[i] *= Math.min(1, i / (0.6 * SR), (o.length - i) / (0.6 * SR));
} };
// the dead do not shout: a choir under the fight
const CHOIR = { lvl: -24, lp: 2400, sec: 8, fill(o, r, c) {
  choir(o, 0, c, { from: r.in(0, 0.8), dur: o.length / SR, gain: 0.8, att: 0.6, rel: 0.6 });
} };

/** The room every sound shares: a stone courtyard. */
export function courtyard() {
  const r = rand(99);
  return [0, 1].map(() => {
    const o = buf(1.5);
    for (const t of [0.013, 0.021, 0.034, 0.047, 0.066]) o[Math.round((t + r.in(0, 0.006)) * SR)] += r.in(0.25, 0.5) * (r() < 0.5 ? -1 : 1);
    let lp = 0;
    for (let i = Math.round(0.02 * SR); i < o.length; i++) {
      const u = i / SR;
      lp += (r() * 2 - 1 - lp) * (0.35 * Math.exp(-u * 1.6) + 0.04); // stone eats the highs first
      o[i] += lp * Math.exp(-u * 5.2) * 0.35 * (1 - i / o.length);
    }
    let e = 0;
    for (const v of o) e += v * v;
    const g = 1 / Math.sqrt(e);
    return o.map((v) => v * g);
  });
}

const seedOf = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** One job for each variation of each sound, note of each instrument, and loop. */
export function jobsOf(sounds, instruments, loops, clips) {
  // what has no highs to lose is kept at half the rate
  const pack = (list, c) => (c.lp && c.lp <= 6500 ? { data: list.map(half), sr: SR / 2 } : { data: list, sr: SR });
  const jobs = [];
  for (const [name, c] of Object.entries(sounds)) for (let i = 0; i < c.n; i++) jobs.push({ name, i, run: () => pack([finish(c.make(rand(seedOf(name) + i * 7919), i, clips), { lvl: c.lvl, lp: c.lp })], c) });
  for (const [name, c] of Object.entries(instruments)) c.notes.forEach((m, i) => jobs.push({ name: `music.${name}`, i, note: m, run: () => pack([finish(c.make(rand(seedOf(name) + i * 7919), m, i, clips), { lvl: c.lvl, lp: c.lp })], c) }));
  for (const [name, c] of Object.entries(loops)) jobs.push({ name, i: 0, run: () => pack(loop(c.sec, rand(seedOf(name)), c.fill, clips).map((o) => finish(o, { lvl: c.lvl, lp: c.lp, fade: 0 })), c) });
  return jobs;
}
/** Jobs that render the whole bank, the most urgent sounds first. clips: the recordings, if they loaded. */
export function bankJobs(clips = null) {
  useRecordings(clips);
  const instruments = clips ? RECORDED_INSTRUMENTS : INSTRUMENTS;
  const sounds = { ...RECIPES, ...(clips ? RECORDED : {}), ...DISTANT };
  const loops = clips ? { ...LOOPS, bedRoar: MEN, bedRoarOrk: MOB, bedRoarDead: CHOIR, ...BACKGROUNDS } : { ...LOOPS, ...BACKGROUNDS };
  return [{ name: 'courtyard', i: 0, run: () => ({ data: courtyard(), sr: SR }) }, ...jobsOf(sounds, instruments, loops, clips)];
}
