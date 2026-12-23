// js/sound/orchestra.js
// Horns, bells and drums for the recipes: recorded ones when the recordings are there, otherwise
// the generated ones of dsp.js. Both take the same arguments and come out equally loud.
import { SR, brass, bell, drum, punch, modal, noise, thump } from './dsp.js';
import { CLIP_RATE } from './clips.js';

const midi = (f) => 69 + 12 * Math.log2(f / 440);
const db = (d) => Math.pow(10, d / 20);
// loudness (loudest 100 ms, dB) of the generated ones at gain 1, which the recorded ones match
const LIKE = { brass: -5.8, bell: -0.5, drum: -5.8 };
let rec = null;
const loud = new Map();
export function useRecordings(clips) { rec = clips; loud.clear(); }

/** A clip as a held note: retuned, swelling in, let go; bend: how far it slides, as a factor. */
export function hold(o, t, name, { rate = 1, bend = 1, gain = 1, dur = 1, att = 0.01, rel = 0.2, level = null } = {}) {
  const x = rec[name];
  if (level !== null) {
    if (!loud.has(name)) loud.set(name, punch(x, CLIP_RATE));
    gain *= db(level - loud.get(name));
  }
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.round(dur * SR));
  let p = 0;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(p);
    const left = x.length - 2 - j;
    if (left <= 0) break;
    const f = p - j;
    o[s0 + i] += (x[j] + (x[j + 1] - x[j]) * f) * gain * Math.min(1, i / SR / att, (n - i) / SR / rel, left / 1200);
    p += CLIP_RATE / SR * rate * Math.pow(bend, i / n);
  }
}
const nearest = (list, m) => list.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));

/** One horn call. Growling ones are the orks': a conch over low brass. */
export function blow(o, t, r, opt) {
  if (!rec) { brass(o, t, r, opt); return; }
  const { f = 146.8, to = null, dur = 1, gain = 1, players = 3, att = 0.03, rel = 0.22, growl = 0 } = opt;
  const m = midi(f);
  const bend = to ? to / f : 1;
  const at = { bend, dur, att: Math.min(att, 0.06), rel };
  if (growl) {
    hold(o, t, dur > 2.4 ? 'fx/conch2' : 'fx/conch1', { ...at, rate: Math.pow(2, (m + 12 - 66.7) / 12), gain: gain * 0.75, level: LIKE.brass });
    hold(o, t + 0.05, 'fx/conch1', { ...at, rate: Math.pow(2, (m + 11.9 - 66.7) / 12), gain: gain * 0.35, level: LIKE.brass });
    hold(o, t, 'ins/tuba46', { ...at, rate: Math.pow(2, (m - 46) / 12), gain: gain * 0.6, level: LIKE.brass });
    hold(o, t + 0.02, 'ins/bone46', { ...at, rate: Math.pow(2, (m + 0.07 - 46) / 12), gain: gain * 0.45, level: LIKE.brass });
    return;
  }
  const h = nearest([50, 57, 60, 74], m);
  hold(o, t, `ins/horn${h}`, { ...at, rate: Math.pow(2, (m - h) / 12), gain: gain * 0.8, level: LIKE.brass });
  // a second player, a little apart; several of them have trombones behind
  hold(o, t + 0.018, `ins/horn${nearest([50, 57, 60, 74].filter((x) => x !== h), m)}`, { ...at, rate: Math.pow(2, (m + 0.06 - nearest([50, 57, 60, 74].filter((x) => x !== h), m)) / 12), gain: gain * 0.4, level: LIKE.brass });
  if (players > 3 || m < 52) { const b = nearest([46, 50, 53], m); hold(o, t + 0.01, `ins/bone${b}`, { ...at, rate: Math.pow(2, (m - 0.04 - b) / 12), gain: gain * 0.45, level: LIKE.brass }); }
}
export function toll(o, t, f, gain = 1, d = 1) {
  if (!rec) { bell(o, t, f, gain, d); return; }
  const m = midi(f);
  const b = m > 68 ? 74 : 62;
  hold(o, t, `ins/bell${b}`, { rate: Math.pow(2, (m - b) / 12), gain, dur: 1 + 2.6 * d, rel: 0.6 + 1.6 * d, att: 0.001, level: LIKE.bell });
}
export function beat(o, t, r, opt = {}) {
  if (!rec) { drum(o, t, r, opt); return; }
  const { f = 70, gain = 1 } = opt;
  const k = `ins/drum${1 + Math.floor(r() * 3)}`;
  hold(o, t, k, { rate: f / 62 * r.in(0.97, 1.03), gain: gain * 0.7, dur: 1, att: 0.001, level: LIKE.drum });
  hold(o, t, 'ins/deep', { rate: f / 50, gain: gain * 0.6, dur: 1.3, rel: 0.7, att: 0.001, level: LIKE.drum });
}
/** Dwarf iron: a hammer on an anvil in D. */
export function anvil(o, t, r, g = 1, f = 587.33) {
  modal(o, t, [[f, 0.8, 0.2], [f * 2.002, 0.5, 0.14], [f * 3.005, 0.4, 0.09], [f * 5.43, 0.2, 0.04]], g);
  noise(o, t, r, { dur: 0.02, gain: g * 0.6, f0: 3200, q: 0.6 });
  thump(o, t, { f0: 190, f1: 95, dur: 0.1, gain: g * 0.6 });
}
