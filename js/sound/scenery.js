// js/sound/scenery.js
// The instruments of the music and the background of each castle, as recipes like those in recipes.js.
import { voice, SR, buf, modal, noise, thump, pluck, debris, brass, bell, drum, creak, clip } from './dsp.js';
import { blow, beat, anvil } from './orchestra.js';
import { CLIP_RATE } from './clips.js';

const TAU = Math.PI * 2;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/** A section of bowed strings: every player a little apart, through the body of the instrument. */
function strings(o, t, r, { f, dur, gain = 1, att = 0.3, rel = 0.5, players = 4, bright = 1 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  const N = Math.min(22, Math.floor(5200 / f));
  const body = (x) => 0.3 + Math.exp(-(Math.log2(x / 290) ** 2) * 2) + 0.7 * Math.exp(-(Math.log2(x / 640) ** 2) * 3) + 0.35 * Math.exp(-(Math.log2(x / 1900) ** 2) * 2);
  for (let p = 0; p < players; p++) {
    const det = Math.pow(2, r.in(-9, 9) / 1200);
    const rate = r.in(4.8, 6);
    const vp = r() * TAU;
    let ph = r() * TAU;
    let bow = 0;
    const amp = Array.from({ length: N }, (_, k) => body(f * (k + 1)) * Math.pow(k + 1, -1.05 / bright));
    for (let i = 0; i < n; i++) {
      const sec = i / SR;
      const e = Math.min(1, sec / att) * Math.min(1, (n - i) / SR / rel);
      bow += (r() * 2 - 1 - bow) * 0.2;
      ph += TAU * f * det * (1 + 0.003 * Math.min(1, sec / 0.6) * Math.sin(TAU * rate * sec + vp)) / SR;
      const c2 = 2 * Math.cos(ph);
      let a = 0;
      let b = Math.sin(ph);
      let y = 0;
      for (let k = 0; k < N; k++) { y += b * amp[k]; const x = c2 * b - a; a = b; b = x; }
      o[s0 + i] += (y * (1 + bow * 0.12) + bow * 0.05) * e * gain / players;
    }
  }
}

/** A wooden flute: nearly a pure tone, with breath around it. */
function flute(o, r, { f, dur, gain = 1 }) {
  const n = Math.min(o.length, Math.ceil(dur * SR));
  let ph = 0;
  let br = 0;
  let b2 = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    const e = Math.min(1, s / 0.07) * Math.min(1, (n - i) / SR / 0.18);
    ph += TAU * f * (1 - 0.02 * Math.exp(-s / 0.03) + 0.005 * Math.min(1, s / 0.5) * Math.sin(TAU * 5 * s)) / SR;
    br += (r() * 2 - 1 - br) * 0.25; b2 += (br - b2) * 0.05;
    o[i] += (Math.sin(ph) + 0.28 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph) + (br - b2) * (0.16 + 0.8 * Math.exp(-s / 0.03))) * e * gain;
  }
}

// notes: the pitches (midi) that are rendered; the music plays the nearest one, retuned
// a choir that can carry a tune, for the dead
const VOICES = { notes: [53, 58, 62, 67], lvl: -24, lp: 3600, make(r, m) {
  const o = buf(3.6);
  const f = 440 * Math.pow(2, (m - 69) / 12);
  for (const k of [0.5, 1]) voice(o, 0, r, { dur: 3.5, pitch: [[0, f * k * 0.985], [0.08, f * k], [1, f * k]], formants: [[420, 1, 6], [820, 0.55, 7], [2500, 0.08, 9]], throats: 5, rough: 0.04, breath: 0.22, att: 0.14, rel: 0.7, gain: 0.6 });
  return o;
} };
export const INSTRUMENTS = {
  voices: VOICES,
  lute: { notes: [45, 50, 57, 62, 69], lvl: -24, lp: 5200, make(r, m) { const o = buf(2.2); pluck(o, 0, r, { f: hz(m), dur: 2.1, bright: 0.42, damp: 0.9965 }); modal(o, 0, [[170, 0.18, 0.03], [310, 0.1, 0.02]]); return o; } },
  pad: { notes: [45, 50, 57, 62], lvl: -26, lp: 2600, make(r, m) { const o = buf(4.4); strings(o, 0, r, { f: hz(m), dur: 4.3, att: 0.9, rel: 1.5, players: 4, bright: 0.85 }); return o; } },
  short: { notes: [38, 45, 50, 57], lvl: -24, lp: 3600, make(r, m) { const o = buf(0.5); strings(o, 0, r, { f: hz(m), dur: 0.42, att: 0.018, rel: 0.26, players: 3, bright: 1.1 }); return o; } },
  flute: { notes: [62, 67, 72, 76], lvl: -25, lp: 6000, make(r, m) { const o = buf(2.4); flute(o, r, { f: hz(m), dur: 2.3 }); return o; } },
  horn: { notes: [50, 55, 60, 65], lvl: -22, lp: 4000, make(r, m) { const o = buf(3); brass(o, 0, r, { f: hz(m), dur: 2.9, bright: 0.34, players: 3, att: 0.1, rel: 0.4 }); return o; } },
  warhorn: { notes: [38, 43, 50], lvl: -21, lp: 3200, make(r, m) { const o = buf(3); brass(o, 0, r, { f: hz(m), dur: 2.9, bright: 0.45, growl: 0.5, formant: 420, players: 3, att: 0.09, rel: 0.4 }); return o; } },
  chime: { notes: [62, 69], lvl: -26, make(r, m) { const o = buf(3); bell(o, 0, hz(m), 1, 1); return o; } },
  taiko: { notes: [0, 0, 0], lvl: -20, lp: 3000, make(r) { const o = buf(1.1); drum(o, 0, r, { f: r.in(50, 53), gain: 1, d: 0.26, slap: 0.35 }); return o; } },
  frame: { notes: [0, 0, 0], lvl: -25, lp: 4000, make(r) { const o = buf(0.6); drum(o, 0, r, { f: r.in(94, 100), gain: 1, d: 0.11, slap: 0.5 }); return o; } },
  tick: { notes: [0, 0, 0], lvl: -31, lp: 6000, make(r) { const o = buf(0.15); modal(o, 0, [[r.in(720, 800), 1, 0.012], [r.in(1700, 1900), 0.5, 0.007]]); noise(o, 0, r, { dur: 0.03, gain: 0.3, f0: 3000 }); return o; } },
  anvil: { notes: [0, 0, 0], lvl: -27, lp: 7000, make(r) { const o = buf(1); anvil(o, 0, r, 1, r.in(585, 590)); return o; } },
};

// the same instruments recorded: one buffer for each take; several of one note take turns
const take = (name, sec, gain = 1, att = 0) => (o, c, rel = 0.25, rate = 1) => {
  const x = c[`ins/${name}`];
  clip(o, 0, x, CLIP_RATE, { rate, gain, dur: sec, rel });
  if (att) for (let i = 0; i < att * SR; i++) o[i] *= i / (att * SR);
};
const set = (name, notes, sec, opt = {}) => ({ notes: notes.map((n) => parseInt(n, 10)), ...opt, make(r, m, i, c) { const o = buf(sec); take(name + notes[i], sec, 1, opt.att)(o, c, opt.rel); if (opt.also) opt.also(o, m, r, c); return o; } });
const near = (list, m) => list.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
export const RECORDED_INSTRUMENTS = {
  voices: VOICES,
  // a harp, with a plucked psaltery's bite on top
  lute: set('harp', ['50', '54', '58', '62', '66', '70', '74'], 2.6, { lvl: -24, lp: 6400, rel: 0.8, also(o, m, r, c) { const p = near([70, 74], m); clip(o, 0, c[`ins/pluck${p}`], CLIP_RATE, { rate: Math.pow(2, (m - p) / 12), gain: 0.16, dur: 1.4, rel: 0.6 }); } }),
  pad: set('pad', ['43', '50', '57', '62', '69'], 5.5, { lvl: -26, lp: 4200, att: 0.35, rel: 1.4 }),
  short: set('short', ['38a', '38b', '45a', '45b', '50a', '50b', '57a', '57b', '62a', '62b'], 0.75, { lvl: -24, lp: 5200, rel: 0.2 }),
  flute: set('flute', ['62', '69', '72', '74', '78'], 2.75, { lvl: -25, lp: 6400, rel: 0.3 }),
  horn: set('horn', ['50', '57', '60', '74'], 3.3, { lvl: -22, lp: 5200, rel: 0.4 }),
  warhorn: set('bone', ['46', '50', '53'], 3.3, { lvl: -21, lp: 5200, rel: 0.4, also(o, m, r, c) { clip(o, 0, c['ins/tuba46'], CLIP_RATE, { rate: Math.pow(2, (m - 12 - 46) / 12), gain: 0.35, dur: 3.2, rel: 0.5 }); clip(o, 0, c['fx/conch1'], CLIP_RATE, { rate: Math.pow(2, (m - 66.7) / 12), gain: 0.35, dur: 3.2, rel: 0.5 }); } }),
  chime: set('bell', ['62', '74'], 4.4, { lvl: -26, rel: 1.8 }),
  taiko: { notes: [0, 0, 0], lvl: -20, lp: 4200, make(r, m, i, c) { const o = buf(1.3); clip(o, 0, c[`ins/drum${i + 1}`], CLIP_RATE, { rate: 0.86, gain: 0.8 }); clip(o, 0, c['ins/deep'], CLIP_RATE, { rate: 1.12, gain: 0.55, dur: 1.2, rel: 0.7 }); return o; } },
  frame: { notes: [0, 0, 0], lvl: -25, lp: 5200, make(r, m, i, c) { const o = buf(0.75); clip(o, 0, c[`ins/frame${i + 1}`], CLIP_RATE, { gain: 1, rel: 0.2 }); return o; } },
  tick: { notes: [0, 0, 0], lvl: -31, lp: 7000, make(r, m, i, c) { const o = buf(0.5); clip(o, 0, c[`ins/snare${i + 1}`], CLIP_RATE, { gain: 1, rel: 0.25 }); return o; } },
  roll: { notes: [38], lvl: -22, lp: 3000, make(r, m, i, c) { const o = buf(6.6); clip(o, 0, c['ins/roll'], CLIP_RATE, { rate: Math.pow(2, (38 - 42) / 12), gain: 1, rel: 0.4 }); return o; } },
  anvil: INSTRUMENTS.anvil,
};

// ---------------------------------------------------------------- castle backgrounds
/** Moving air: noise through a filter that wanders between f0 and f1. */
function wind(o, r, { f0, f1, q = 0.8, gain = 1, every = 1.6, swell = 0.6 }) {
  let x1 = 0; let x2 = 0;
  let from = r(); let to = r(); let left = 0; let span = 1;
  let g = 0; let u = 0;
  for (let i = 0; i < o.length; i++) {
    if (left <= 0) { from = to; to = r(); span = left = Math.round(every * r.in(0.6, 1.5) * SR); }
    if ((i & 31) === 0) { const p = 1 - left / span; u = from + (to - from) * p * p * (3 - 2 * p); g = Math.tan(Math.PI * f0 * Math.pow(f1 / f0, u) / SR); }
    left--;
    const n = r() * 2 - 1;
    const a1 = 1 / (1 + g * (g + 1 / q));
    const v1 = a1 * (x1 + g * (n - x2));
    const v2 = x2 + g * v1;
    x1 = 2 * v1 - x1; x2 = 2 * v2 - x2;
    o[i] += v1 / q * gain * (1 - swell + swell * u);
  }
}
/** Fades both ends so that the loop's seam (0.6 s laid over itself) keeps its level. */
function seam(o) {
  const n = Math.round(0.6 * SR);
  for (let i = 0; i < n; i++) { const s = Math.sin(Math.PI / 2 * i / n); o[i] *= s; o[o.length - 1 - i] *= s; }
}
const air = (parts, extra) => (o, r) => { for (const p of parts) wind(o, r, p); if (extra) extra(o, r); seam(o); };

export const BACKGROUNDS = {
  ambPlains: { sec: 9.7, lvl: -27, lp: 3000, fill: air([{ f0: 180, f1: 520, gain: 1 }, { f0: 900, f1: 1900, gain: 0.16, every: 0.9 }]) },
  ambHighlands: { sec: 10.3, lvl: -25, lp: 3000, fill: air([{ f0: 140, f1: 620, gain: 1, every: 1.3 }, { f0: 480, f1: 900, q: 9, gain: 0.12, every: 2.2 }]) },
  ambRiver: { sec: 9.1, lvl: -26, lp: 5000, fill: air([{ f0: 300, f1: 620, gain: 0.8, every: 0.5, swell: 0.25 }, { f0: 1100, f1: 1900, gain: 0.3, every: 0.35, swell: 0.3 }], (o, r) => {
    for (let i = 0; i < 330; i++) { const f = r.in(320, 1300); modal(o, r.in(0, o.length / SR - 0.1), [[f, r.in(0.02, 0.09), r.in(0.01, 0.03)], [f * 1.3, 0.02, 0.012]]); }
  }) },
  ambVolcanic: { sec: 10.7, lvl: -25, lp: 2200, fill: air([{ f0: 45, f1: 95, q: 1.2, gain: 2.4, every: 1.8 }, { f0: 260, f1: 520, gain: 0.3 }], (o, r) => {
    for (let i = 0; i < 46; i++) thump(o, r.in(0, o.length / SR - 0.4), { f0: r.in(70, 110), f1: r.in(120, 210), drop: 0.05, dur: r.in(0.08, 0.2), gain: r.in(0.03, 0.12), drive: 1 });
    for (let i = 0; i < 70; i++) noise(o, r.in(0, o.length / SR - 0.1), r, { dur: 0.012, gain: r.in(0.05, 0.25), f0: r.in(1200, 2600), q: 1.5 });
  }) },
  ambFrost: { sec: 10.1, lvl: -27, lp: 4200, fill: air([{ f0: 260, f1: 760, gain: 0.8, every: 1.5 }, { f0: 950, f1: 1700, q: 7, gain: 0.16, every: 2 }, { f0: 2400, f1: 3600, gain: 0.08, every: 0.7 }]) },
  ambGorge: { sec: 10.9, lvl: -24, lp: 2600, fill: air([{ f0: 85, f1: 330, gain: 1.3, every: 1.4 }, { f0: 330, f1: 640, q: 6, gain: 0.2, every: 1.9 }]) },
};

// now and then, something in the distance
export const DISTANT = {
  bird: { n: 6, lvl: -36, lp: 8000, make(r) { const o = buf(1.2); let t = 0.02; const base = r.in(2100, 3300); const k = 2 + Math.floor(r() * 4); for (let i = 0; i < k; i++) { const f = base * r.in(0.85, 1.2); const d = r.in(0.05, 0.12); const n = Math.round(d * SR); let ph = 0; const bend = r.in(-0.25, 0.35); for (let j = 0; j < n; j++) { const u = j / n; ph += TAU * f * (1 + bend * u + 0.03 * Math.sin(u * 40)) / SR; o[Math.round(t * SR) + j] += Math.sin(ph) * Math.sin(Math.PI * u) ** 2; } t += d + r.in(0.03, 0.11); } return o; } },
  rocks: { n: 3, lvl: -34, lp: 2600, make(r) { const o = buf(1.8); debris(o, 0, r, { dur: 1.4, n: 9, lo: 300, hi: 1200, gain: 0.5, skew: 1 }); return o; } },
  splash: { n: 4, lvl: -36, lp: 3500, make(r) { const o = buf(0.6); noise(o, 0, r, { dur: 0.25, gain: 0.6, f0: 1500, f1: 500 }); modal(o, 0.03, [[r.in(380, 620), 0.5, 0.04], [r.in(700, 900), 0.2, 0.02]]); return o; } },
  lava: { n: 4, lvl: -31, lp: 1500, make(r) { const o = buf(1.4); for (let i = 0; i < 4; i++) thump(o, r.in(0, 0.7), { f0: r.in(55, 80), f1: r.in(110, 170), drop: 0.09, dur: r.in(0.18, 0.35), gain: r.in(0.4, 1), drive: 1.2 }); noise(o, 0.2, r, { dur: 0.8, gain: 0.3, type: 'lp', f0: 500, f1: 150, att: 0.1 }); return o; } },
  ice: { n: 4, lvl: -34, lp: 4500, make(r) { const o = buf(1.3); modal(o, 0, [[r.in(420, 700), 0.8, 0.06], [r.in(1100, 1600), 0.6, 0.03], [r.in(2300, 3000), 0.2, 0.012]]); creak(o, 0.06, r, { dur: 0.4, rate: [70, 20], modes: [520, 1150], gain: 0.25, d: 0.008 }); return o; } },
  // thunder a valley away: a soft crack, then the roll coming back from the walls
  thunder: { n: 5, lvl: -23, lp: 1100, make(r) { const o = buf(6); noise(o, 0, r, { dur: 1.6, gain: 1, type: 'lp', f0: r.in(420, 800), f1: 90, att: 0.05 }); for (let i = 0; i < 9; i++) noise(o, 0.15 + i * r.in(0.25, 0.42), r, { dur: r.in(0.8, 1.6), gain: r.in(0.35, 1) * Math.exp(-i * 0.2), type: 'lp', f0: r.in(110, 260), f1: 60, att: r.in(0.08, 0.25) }); return o; } },
  // the gates close: the siege begins
  opening: { n: 1, lvl: -20, lp: 6000, make(r) { const o = buf(3.4); for (const [t, m, dur, gain, rel] of [[0, 57, 0.6, 0.45, 0.2], [0.52, 60, 0.25, 0.45, 0.12], [0.72, 62, 1.9, 0.55, 0.9], [0.75, 50, 1.9, 0.35, 0.9]]) blow(o, t, r, { f: hz(m), dur, gain, bright: 0.38, att: 0.09, rel }); beat(o, 0.72, r, { f: 56, gain: 0.5, d: 0.3, slap: 0.2 }); return o; } },
};
