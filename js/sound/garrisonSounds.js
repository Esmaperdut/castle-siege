// js/sound/garrisonSounds.js
// What the player's own side sounds like when he does not lead men: his horns, his Commander, his
// recruits, his losses. Same names as the human ones (js/sound/recipes.js) with the side behind
// them, 'victoryOrk'; the engine takes the side's own where there is one. Only the chosen side's
// are rendered (js/audio.js). A loss keeps the ring of a falling shield, whatever the race: that
// ring means "one of yours".
import { buf, modal, noise, thump, pluck, debris, voice, creak, clip } from './dsp.js';
import { blow, toll, beat, anvil, useRecordings } from './orchestra.js';
import { CLIP_RATE } from './clips.js';
import { RECIPES, D2, A2, D3, F3, A3, Cs4, D4, F4, Fs4, G4, A4, D5, A5, metal, wood, stone, strum, neigh, hoof, under, real, choir, mob, cheer, body, woman, sistrum, reed, sand, jobsOf } from './recipes.js';

/** A voice: the recording at that pitch, or a short generated cry where there are none. */
function cry(o, t, r, c, name, rate, gain = 0.5, dur) {
  if (c) { clip(o, t, c[name], CLIP_RATE, { rate, gain, dur }); return; }
  const f = (name[0] === 'o' ? 128 : 150) * rate;
  voice(o, t, r, { dur: Math.min(0.4, dur || 0.4), pitch: [[0, f], [0.3, f * 1.3], [1, f * 0.75]], formants: [[480 * Math.sqrt(rate), 1, 4], [980 * Math.sqrt(rate), 0.6, 5]], rough: name[0] === 'o' ? 0.7 : 0.3, breath: 0.3, att: 0.02, rel: 0.12, gain: gain * 1.2 });
}
/** Dry bones: n clicks over dur seconds; skew over 1 crowds them at the start, under 1 at the end. */
function bones(o, t, r, { n = 9, dur = 0.5, gain = 0.5, skew = 1 } = {}) {
  for (let k = 0; k < n; k++) modal(o, t + dur * Math.pow((k + r() * 0.7) / n, skew), [[r.in(700, 1500), 0.8, 0.014], [r.in(1900, 3000), 0.35, 0.008]], gain * r.in(0.5, 1));
}
/** From across the yard: the voice and its return from the walls. */
const far = (o, c, name, rate, gain) => { for (const [t, g] of [[0, 1], [0.11, 0.19], [0.23, 0.1]]) clip(o, t, c[name], CLIP_RATE, { rate: rate * (1 - t * 0.04), gain: gain * g }); };

// ---------------------------------------------------------------- horns, drums and cheering
const SOUND_OF = {
  Ork: {
    slow: 1, drum: 0.92,
    play(o, t, r, f, dur, g, low) { blow(o, t, r, { f: low ? f : f / 2, dur, gain: g * (low ? 0.3 : 0.62), bright: 0.55, growl: 0.5, formant: 420, players: 4, att: 0.05, rel: 0.5 }); },
    also(o, t, r, g) { beat(o, t + 0.17, r, { f: 82, gain: g * 0.5, d: 0.12, slap: 0.8 }); beat(o, t + 0.26, r, { f: 82, gain: g * 0.6, d: 0.12, slap: 0.8 }); },
    glad(o, t, r, c, n, dur, g) { if (c) mob(o, t, r, c, { n: Math.round(n * 0.8), dur, gain: g * 1.1 }); },
  },
  Undead: { // bells for horns, bones for hands
    slow: 1.18, drum: 0.8,
    play(o, t, r, f, dur, g, low) { toll(o, t, f, g * (low ? 0.3 : 0.6), Math.min(1.6, 0.5 + dur * 0.5)); if (!low && dur > 0.6) voice(o, t, r, { dur: dur + 0.5, pitch: [[0, f / 2], [1, f / 2]], formants: [[380, 1, 7], [760, 0.5, 8], [2500, 0.07, 9]], throats: 5, rough: 0.05, breath: 0.25, att: 0.25, rel: 0.6, gain: 0.45 * g }); },
    also() {},
    glad(o, t, r, c, n, dur, g) { bones(o, t, r, { n: n * 7, dur: dur * 1.2, gain: g * 1.6 }); if (c) choir(o, t, c, { from: 3, dur: Math.min(5.5, dur + 1.5), gain: g * 3, att: 0.6, rel: 1.4 }); },
  },
  Dwarf: {
    slow: 1.1, drum: 0.86,
    play(o, t, r, f, dur, g, low) { const at = { dur, players: 4, rel: 0.5, formant: 450 }; if (low) { blow(o, t, r, { ...at, f, gain: g * 0.35, bright: 0.35 }); return; } blow(o, t, r, { ...at, f: f / 2, gain: g * 0.55, bright: 0.5 }); blow(o, t + 0.01, r, { ...at, f, gain: g * 0.3, bright: 0.4 }); },
    also(o, t, r, g) { anvil(o, t, r, g * 0.4, D5); },
    glad(o, t, r, c, n, dur, g) { if (c) cheer(o, t, r, c, { n, dur, gain: g * 1.3, lo: 0.66, hi: 0.84 }); },
  },
  Lily: {
    slow: 0.94, drum: 1.15,
    play(o, t, r, f, dur, g, low) { blow(o, t, r, { f, dur, gain: g * (low ? 0.28 : 0.5), bright: 0.58, players: 2, formant: 950, rel: 0.5 }); if (!low) { strum(o, t, r, f * 2, 0.35 * g); strum(o, t + 0.05, r, f, 0.3 * g); } },
    also() {},
    glad(o, t, r, c, n, dur, g) { if (c) cheer(o, t, r, c, { n, dur, gain: g, lo: 0.98, hi: 1.24 }); },
  },
  Tomb: { // reed pipes over low horns, and little cymbals for hands
    slow: 1.12, drum: 0.84,
    play(o, t, r, f, dur, g, low) { blow(o, t, r, { f: low ? f : f / 2, dur, gain: g * (low ? 0.32 : 0.45), bright: 0.4, players: 4, formant: 520, rel: 0.5 }); if (!low) reed(o, t + 0.02, r, [[0, f, dur]], g * 0.5); },
    also(o, t, r, g) { sistrum(o, t, r, { n: 3, dur: 0.18, gain: g * 0.4 }); },
    glad(o, t, r, c, n, dur, g) { sistrum(o, t, r, { n: Math.round(dur * 14), dur: dur * 1.2, gain: g * 2.4 }); if (c) choir(o, t, c, { from: 1, dur: Math.min(5.5, dur + 1.5), gain: g * 3, rate: 0.9, att: 0.6, rel: 1.4 }); },
  },
  Grove: { // a wooden horn and plucked strings, hollow logs for drums; leaves and light voices for hands
    slow: 1.02, drum: 0.88,
    play(o, t, r, f, dur, g, low) { blow(o, t, r, { f: low ? f : f / 2, dur, gain: g * (low ? 0.3 : 0.4), bright: 0.32, players: 2, formant: 560, att: 0.06, rel: 0.5 }); if (!low) { strum(o, t + 0.02, r, f, 0.4 * g); modal(o, t, wood(f, 0.05, r), g * 0.4); } },
    also(o, t, r, g) { modal(o, t, wood(r.in(280, 330), 0.06, r), g * 0.5); },
    glad(o, t, r, c, n, dur, g) { for (let k = 0; k < n * 2; k++) noise(o, t + dur * (k + r()) / (n * 2), r, { dur: 0.2, gain: g * 0.7, f0: r.in(2000, 2800), f1: r.in(3000, 4200), q: 0.7, att: 0.06 }); if (c) cheer(o, t, r, c, { n: Math.round(n * 0.7), dur, gain: g * 0.8, lo: 1.06, hi: 1.3 }); },
  },
  Drowned: { // one low horn, thin bells over it, and nobody cheers: blades on shields, and a cold choir
    slow: 1.05, drum: 0.9,
    play(o, t, r, f, dur, g, low) { blow(o, t, r, { f: low ? f : f / 2, dur, gain: g * (low ? 0.34 : 0.42), bright: 0.5, players: 2, formant: 620, rel: 0.6 }); if (!low) modal(o, t, [[f * 2, 0.5, 0.5], [f * 4.02, 0.3, 0.26], [f * 5.4, 0.14, 0.14]], g * 0.55); },
    also(o, t, r, g) { modal(o, t, metal(r.in(900, 1000), 0.12, r), g * 0.3); },
    glad(o, t, r, c, n, dur, g) { for (let k = 0; k < n; k++) modal(o, t + dur * (k + r() * 0.6) / n, metal(r.in(700, 1200), 0.06, r), g * 1.5); if (c) choir(o, t, c, { from: 2, dur: Math.min(5.5, dur + 1.5), gain: g * 2.6, att: 0.5, rel: 1.4 }); },
  },
};
// the calls of the player's side: [when, note, how long, how loud]; the same tunes the human horns play
const TUNES = {
  opening: { sec: 3.6, lvl: -20, lp: 6000, lead: [[0, A3, 0.6], [0.52, 261.63, 0.25], [0.72, D4, 1.9]], low: [[0.75, D3, 1.9]], drums: [[0.72, 0.5]] },
  finalCall: { sec: 5, lvl: -13, lead: [[0, D3, 0.3], [0.28, A3, 0.3], [0.56, D4, 0.34], [0.88, A4, 2.4]], low: [[0.88, D3, 2.4]], drums: [[0, 0.7], [0.28, 0.6], [0.56, 0.8], [0.88, 1.2], [1.6, 0.6], [1.95, 0.7], [2.3, 1]] },
  commanderBack: { sec: 2.4, lvl: -18, lead: [[0, A3, 0.28], [0.24, D4, 0.95]], low: [], drums: [[0.24, 0.6]] },
  rout: { sec: 4.4, lvl: -14, lead: [[0, D4, 0.26], [0.2, Fs4, 0.26], [0.4, A4, 0.3], [0.64, D5, 1.6]], low: [[0.64, A3, 1.7, 0.8], [0.64, Fs4, 1.6, 0.5]], drums: [[0, 0.5], [0.64, 1]], glad: [0.6, 20, 1.8, 0.15] },
  victory: { sec: 8.6, lvl: -13, lead: [[0, A3, 0.42], [0.38, Cs4, 0.16], [0.52, D4, 0.8], [1.3, Fs4, 0.36], [1.64, A4, 0.36], [1.98, D5, 3.2]], low: [[0.52, D3, 0.8], [1.3, A2, 0.7], [1.98, D3, 3.3], [1.98, A3, 3.2, 0.8]], drums: [[0, 0.6], [0.52, 1], [1.3, 0.8], [1.64, 0.6], [1.98, 1.2], [2.6, 0.5], [2.9, 0.5], [3.2, 0.9]], glad: [1.9, 34, 3.6, 0.13] },
  defeat: { sec: 8.8, lvl: -14, lead: [[0, D4, 0.9, 0.8], [0.8, 261.63, 0.9, 0.8], [1.6, F3 * 4 / 3, 1, 0.8], [2.5, A3, 3.4]], low: [[0, D3, 1.7], [1.6, 116.54, 1], [2.5, D3, 3.6]], drums: [[0, 0.8], [1.6, 0.8], [2.5, 0.8], [4, 0.7]], end: true },
};
function tune(side, { sec, lvl, lp, lead, low, drums, glad, end }) {
  const S = SOUND_OF[side];
  return { n: 1, lvl, lp, make(r, i, c) {
    const o = buf(sec * Math.max(1, S.slow));
    const at = (t) => t * S.slow;
    for (const [t, f, d, g = 1] of lead) S.play(o, at(t), r, f, at(d), g, false);
    for (const [t, f, d, g = 1] of low) S.play(o, at(t), r, f, at(d), g, true);
    for (const [t, g] of drums) { beat(o, at(t), r, { f: 60 * S.drum, gain: g * 0.9, d: 0.28 }); if (!end) S.also(o, at(t), r, g); }
    if (glad) S.glad(o, at(glad[0]), r, c, glad[1], glad[2], glad[3]);
    if (end) { toll(o, at(2.5), D3, 0.45, 1.6); toll(o, at(4.6), D3, 0.35, 1.7); }
    return o;
  } };
}
const tunes = (side) => {
  const out = Object.fromEntries(Object.entries(TUNES).map(([k, t]) => [k + side, tune(side, t)]));
  out[`breachClosed${side}`] = { n: 2, lvl: -18, make(r, i, c) { const o = buf(2.6); under(o, 0, 'breachClosed', r, i, 1); SOUND_OF[side].glad(o, 0.35, r, c, 6, 0.6, 0.2); return o; } };
  return out;
};

// ---------------------------------------------------------------- one by one
/** A recruit: what he carries (do), then his answer. */
const recruit = (sec, fill, opt = {}) => ({ n: 4, lvl: -23, lp: 8000, ...opt, make(r, i, c) { const o = buf(sec); fill(o, r, i, c); return o; } });
const call = (names, rate, lvl = -20) => ({ n: names.length, lvl, lp: 7000, real: true, make(r, i, c) { const o = buf(2.2); far(o, c, names[i], rate, 0.7); return o; } });
/** One of yours falls: the ring of his shield, and himself. */
const loss = (n, sec, fill, opt = {}) => ({ n, lvl: -22, lp: 7000, ...opt, make(r, i, c) { const o = buf(sec); under(o, 0.14, 'fallOurs', r, i, 0.8); fill(o, r, i, c); return o; } });
const hits = (o, r, ...ts) => { for (const t of ts) thump(o, t, { f0: 150, f1: 70, dur: 0.16, gain: 0.8 }); };

const ORK = {
  ...tunes('Ork'),
  recruit_ork_night_goblin: recruit(1.1, (o, r, i, c) => { modal(o, 0, metal(r.in(900, 1000), 0.03, r), 0.3); cry(o, 0.07, r, c, `ork/${['hup1', 'excited3', 'hup3', 'attack4'][i]}`, 1.48, 0.5); }),
  recruit_ork_forest_goblin: recruit(1.1, (o, r, i, c) => { creak(o, 0, r, { dur: 0.12, rate: [50, 110], modes: [620, 1300], gain: 0.2, d: 0.006 }); pluck(o, 0.12, r, { f: 118, dur: 0.15, gain: 0.7, damp: 0.95 }); cry(o, 0.2, r, c, `ork/${['hut1', 'attack4', 'hup2', 'crit1'][i]}`, 1.34, 0.5); }),
  recruit_ork_boyz: recruit(1.5, (o, r, i, c) => { beat(o, 0, r, { f: 78, gain: 0.7, d: 0.13, slap: 0.6 }); modal(o, 0.01, wood(190, 0.05, r), 0.6); cry(o, 0.1, r, c, `ork/${['yeah', 'joyous2', 'hup1', 'satisfied3'][i]}`, 0.88, 0.5, 1.2); }),
  recruit_ork_savage: recruit(1.4, (o, r, i, c) => { for (const [t, g] of [[0, 0.7], [0.13, 0.5], [0.2, 0.8]]) beat(o, t, r, { f: 92, gain: g, d: 0.1, slap: 0.8 }); cry(o, 0.22, r, c, `ork/${['excited1', 'angry1', 'excited3', 'attack1'][i]}`, 0.98, 0.5, 1); }),
  recruit_ork_black: recruit(1.6, (o, r, i, c) => { hits(o, r, 0, 0.17); for (const t of [0, 0.17]) modal(o, t, metal(r.in(230, 260), 0.09, r), 0.45); cry(o, 0.24, r, c, `ork/${['irritated1', 'hup3', 'sceptical1', 'angry3'][i]}`, 0.72, 0.5, 1.1); }, { lvl: -22 }),
  recruit_ork_shaman: recruit(1.6, (o, r, i, c) => { for (const [k, t] of [0, 0.22].entries()) { beat(o, t, r, { f: 86, gain: 0.45, d: 0.1 }); cry(o, t, r, c, `ork/${['hup1', 'hut1', 'hup3', 'hut2'][(i + k) % 4]}`, 0.86, 0.4); } modal(o, 0.42, [[D4, 0.4, 0.3], [A4 * 1.01, 0.3, 0.24], [D5 * 1.02, 0.2, 0.2]], 0.6); noise(o, 0.4, r, { dur: 0.6, gain: 0.25, f0: 900, f1: 2400, q: 2, att: 0.1 }); }),
  recruit_ork_troll: recruit(2, (o, r, i, c) => { thump(o, 0, { f0: 110, f1: 48, dur: 0.35, gain: 1 }); cry(o, 0.12, r, c, `ork/${['satisfied3', 'sceptical1', 'irritated2', 'irritated1'][i]}`, 0.6, 0.6, 1.6); }, { lvl: -21, lp: 6000 }),
  recruit_ork_giant: recruit(2.4, (o, r, i, c) => { for (const t of [0, 0.5]) { thump(o, t, { f0: 90, f1: 38, dur: 0.5, gain: 1.1, drive: 2.4 }); debris(o, t + 0.04, r, { dur: 0.3, n: 6, lo: 300, hi: 1200, gain: 0.15 }); } cry(o, 0.35, r, c, `ork/${['yeah', 'satisfied3', 'irritated3', 'sceptical1'][i]}`, 0.5, 0.6, 1.9); }, { lvl: -20, lp: 5500 }),
  recruit_ork_mason: recruit(1.3, (o, r, i, c) => { under(o, 0, 'hammer', r, i, 0.8); under(o, 0.16, 'hammer', r, i + 1, 0.9); modal(o, 0.16, metal(420, 0.06, r), 0.3); cry(o, 0.34, r, c, `ork/${['hup2', 'amused2', 'hut3', 'excited3'][i]}`, 1.26, 0.5); }),
  callHereOrk: call(['ork/angry1', 'ork/attack4', 'ork/heavyattack4'], 0.9),
  callNoOrk: call(['ork/irritated1', 'ork/irritated2', 'ork/surprised3'], 0.9),
  callWhoaOrk: call(['ork/surprised1', 'ork/surprised2', 'ork/crit1'], 0.9),
  callGladOrk: call(['ork/joyous2', 'ork/laugh1', 'ork/excited1'], 0.9, -22),
  fallOursOrk: loss(6, 1.6, (o, r, i, c) => { cry(o, 0, r, c, `ork/${['hit3', 'death5', 'hit4', 'attack4', 'hit1', 'crit1'][i]}`, r.in(0.82, 0.92), 0.55, 1); }),
  fallOursGobOrk: loss(6, 1.5, (o, r, i, c) => { cry(o, 0, r, c, `ork/${['hit4', 'surprised1', 'hit3', 'death5', 'hit2', 'surprised2'][i]}`, r.in(1.34, 1.55), 0.5, 0.8); }),
  fallOursBigOrk: loss(2, 2.8, (o, r, i, c) => { cry(o, 0, r, c, `ork/${['death3', 'death5'][i]}`, [0.6, 0.55][i], 0.8, 2.1); body(o, r, 0.8, 1.8); }, { lvl: -19, lp: 5000 }),
  // the Warboss: a butcher's blade and a bad temper
  clangHeroOrk: { n: 8, lvl: -25, lp: 6000, make(r, i, c) { const o = buf(0.9); under(o, 0, 'clangHero', r, i, 0.7); thump(o, 0, { f0: 170, f1: 70, dur: 0.18, gain: 0.8, drive: 2.4 }); modal(o, 0, metal(r.in(420, 500), 0.09, r), 0.45); if (c) real(o, 0, c, `heavy${1 + i % 7}`, r.in(0.58, 0.68), 0.4); if (i < 3) cry(o, 0, r, c, `ork/${['lightattack2', 'attack2', 'attack1'][i]}`, 0.76, 0.4); return o; } },
  commanderHurtOrk: { n: 6, lvl: -20, lp: 7000, make(r, i, c) { const o = buf(1); under(o, 0, 'commanderHurt', r, i, 1); if (i < 4) cry(o, 0.02, r, c, `ork/${['hit1', 'defend1', 'hit4', 'hit2'][i]}`, 0.76, 0.5); return o; } },
  commanderDownOrk: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4); cry(o, 0, r, c, 'ork/death3', 0.7, 0.9); under(o, 0.1, 'commanderDown', r, i, 1.2); return o; } },
};

const UNDEAD = {
  ...tunes('Undead'),
  recruit_undead_zombie: recruit(1.7, (o, r, i, c) => { cry(o, 0, r, c, `man/${['poisoned2', 'poisoned1', 'irritated2', 'bleeding3'][i]}`, 0.6, 0.6, 1.4); for (const t of [0.1, 0.42]) noise(o, t, r, { dur: 0.22, gain: 0.35, type: 'lp', f0: 700, f1: 250, att: 0.06 }); }, { lp: 5000 }),
  recruit_undead_skeleton: recruit(1.4, (o, r) => { bones(o, 0, r, { n: 9, dur: 0.42, gain: 0.5, skew: 0.7 }); modal(o, 0.46, wood(210, 0.05, r), 0.9); toll(o, 0.46, D4, 0.1, 0.4); }),
  recruit_undead_archer: recruit(1.4, (o, r) => { bones(o, 0, r, { n: 6, dur: 0.28, gain: 0.45, skew: 0.7 }); creak(o, 0.26, r, { dur: 0.14, rate: [50, 110], modes: [560, 1200], gain: 0.25, d: 0.006 }); pluck(o, 0.42, r, { f: 98, dur: 0.18, gain: 0.8, damp: 0.95 }); toll(o, 0.42, F4, 0.1, 0.4); }),
  recruit_undead_swordsman: recruit(1.4, (o, r, i, c) => { bones(o, 0, r, { n: 7, dur: 0.32, gain: 0.45, skew: 0.7 }); noise(o, 0.3, r, { dur: 0.22, gain: 0.35, f0: 2600, f1: 5200, q: 2, att: 0.08 }); modal(o, 0.5, metal(r.in(640, 720), 0.16, r), 0.4); if (c) real(o, 0.5, c, `sword${1 + i * 3}`, 0.66, 0.25); toll(o, 0.5, A3, 0.1, 0.4); }),
  recruit_undead_wraith: recruit(2, (o, r, i, c) => { noise(o, 0, r, { dur: 1.3, gain: 0.5, f0: 500, f1: 2300, q: 3, att: 0.5 }); noise(o, 0.3, r, { dur: 1.2, gain: 0.3, f0: 1400, f1: 600, q: 4, att: 0.4 }); if (c) choir(o, 0.1, c, { from: 2 + i, dur: 1.7, gain: 0.35, att: 0.5, rel: 0.8 }); toll(o, 0.5, A4, 0.12, 0.6); }),
  recruit_undead_rider: recruit(1.8, (o, r, i, c) => { for (const t of [0, 0.09, 0.18, 0.45, 0.54, 0.63]) hoof(o, t, r, 0.6); neigh(o, 0.55, r, 0.2, c, 0.72); bones(o, 0.1, r, { n: 5, dur: 0.6, gain: 0.25 }); if (i % 2) toll(o, 0.63, D4, 0.1, 0.4); }),
  recruit_undead_hulk: recruit(2.6, (o, r, i, c) => { thump(o, 0, { f0: 95, f1: 40, dur: 0.5, gain: 1.1 }); cry(o, 0.15, r, c, `man/${['poisoned3', 'bleeding3', 'poisoned2', 'poisoned1'][i]}`, 0.42, 0.7, 2.2); noise(o, 0.1, r, { dur: 0.5, gain: 0.4, type: 'lp', f0: 500, f1: 180, att: 0.1 }); }, { lvl: -20, lp: 4500 }),
  recruit_undead_gravedigger: recruit(1.6, (o, r, i, c) => { noise(o, 0, r, { dur: 0.24, gain: 0.7, f0: 900, f1: 2200, q: 0.9, att: 0.05 }); debris(o, 0.24, r, { dur: 0.3, n: 9, lo: 300, hi: 1100, gain: 0.25 }); for (const t of [0.5, 0.64]) modal(o, t, wood(r.in(150, 165), 0.08, r), 0.9); cry(o, 0.75, r, c, `man/${['sceptical3', 'hup2', 'satisfied2', 'yes1'][i]}`, 0.62, 0.4, 0.8); }),
  callHereUndead: call(['man/here1', 'man/here2', 'man/here4'], 0.58),
  callNoUndead: call(['man/no1', 'man/no2', 'man/no4'], 0.56),
  callWhoaUndead: call(['man/whoa1', 'man/whoa2', 'man/whoa3'], 0.56),
  callGladUndead: call(['man/laugh4', 'man/laugh1', 'man/satisfied2'], 0.5, -22),
  fallOursUndead: loss(6, 1.6, (o, r, i, c) => { bones(o, 0, r, { n: 14, dur: 0.65, gain: 0.75, skew: 1.7 }); if (i % 2) cry(o, 0, r, c, `man/${['hit4', 'poisoned1', 'hit1', 'irritated2', 'hit5', 'poisoned2'][i]}`, 0.56, 0.35, 0.9); body(o, r, 0.12, 0.8); }),
  fallOursBigUndead: loss(2, 2.8, (o, r, i, c) => { cry(o, 0, r, c, `man/${['death3', 'bleeding3'][i]}`, 0.48, 0.8, 2.2); body(o, r, 0.7, 1.9); bones(o, 0.8, r, { n: 16, dur: 0.9, gain: 0.4, skew: 1.6 }); }, { lvl: -19, lp: 5000 }),
  riseOursUndead: { n: 4, lvl: -21, lp: 6500, make(r, i, c) { const o = buf(2); bones(o, 0, r, { n: 16, dur: 0.75, gain: 0.5, skew: 0.55 }); modal(o, 0.76, wood(220, 0.04, r), 0.7); for (const [t, f, g] of [[0.3, D3, 0.2], [0.76, [D4, A3, F4, D4][i], 0.35]]) toll(o, t, f, g, 0.7); if (c) choir(o, 0.1, c, { from: 2 + i, dur: 1.8, gain: 0.3, att: 0.6, rel: 0.9 }); return o; } },
  // the Late King: old steel that rings colder than it should
  clangHeroUndead: { n: 8, lvl: -25, lp: 6500, make(r, i, c) { const o = buf(1.1); under(o, 0, 'clangHero', r, i, 0.8); modal(o, 0, [[D4 * 2.76, 0.4, 0.24], [A4 * 2.4, 0.3, 0.2], [D4, 0.3, 0.3]], 0.5); if (c) real(o, 0, c, `sword${[1, 6, 7, 8, 3, 5, 9, 18][i]}`, r.in(0.58, 0.66), 0.28); if (i < 2) cry(o, 0, r, c, `man/${['attack2', 'lightattack3'][i]}`, 0.55, 0.35); return o; } },
  commanderHurtUndead: { n: 6, lvl: -20, lp: 7000, make(r, i, c) { const o = buf(1.1); under(o, 0, 'commanderHurt', r, i, 1); bones(o, 0.02, r, { n: 5, dur: 0.22, gain: 0.35 }); if (i < 3) cry(o, 0.02, r, c, `man/${['hit1', 'defend1', 'hit4'][i]}`, 0.54, 0.45); return o; } },
  commanderDownUndead: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.6); cry(o, 0, r, c, 'man/death4', 0.5, 0.8); under(o, 0.1, 'commanderDown', r, i, 1); bones(o, 0.7, r, { n: 22, dur: 1.2, gain: 0.45, skew: 1.6 }); toll(o, 1.4, A2, 0.45, 1.5); return o; } },
};

const DWARF = {
  ...tunes('Dwarf'),
  recruit_dwarf_warrior: recruit(1.4, (o, r, i, c) => { modal(o, 0, wood(170, 0.05, r)); modal(o, 0.005, metal(480, 0.1, r), 0.4); hits(o, r, 0); anvil(o, 0.12, r, 0.18, D5); cry(o, 0.16, r, c, `man/${['yesconfirm1', 'hup1', 'yes2', 'hup3'][i]}`, 0.76, 0.42); }),
  recruit_dwarf_berserker: recruit(1.5, (o, r, i, c) => { for (const t of [0, 0.15]) { modal(o, t, metal(r.in(540, 620), 0.06, r), 0.5); hits(o, r, t); } cry(o, 0.2, r, c, `man/${['angry3', 'heavyattack1', 'excited2', 'angry1'][i]}`, 0.8, 0.5, 1); }),
  recruit_dwarf_gunner: recruit(1.4, (o, r, i, c) => { for (const t of [0, 0.13]) modal(o, t, metal(r.in(1300, 1500), 0.014, r), 0.5); modal(o, 0.24, wood(280, 0.03, r), 0.8); anvil(o, 0.26, r, 0.15, A4); cry(o, 0.32, r, c, `man/${['yes2', 'yesconfirm2', 'hup3', 'yes1'][i]}`, 0.78, 0.42); }),
  recruit_dwarf_miner: recruit(1.4, (o, r, i, c) => { for (const t of [0, 0.2]) { modal(o, t, stone(r.in(420, 480), 0.03, r), 0.8); modal(o, t, metal(r.in(1500, 1700), 0.025, r), 0.25); } debris(o, 0.22, r, { dur: 0.3, n: 7, lo: 500, hi: 1700, gain: 0.2 }); cry(o, 0.34, r, c, `man/${['hup1', 'yes1', 'hut4', 'yesconfirm1'][i]}`, 0.77, 0.42); }),
  recruit_dwarf_hammer: recruit(1.6, (o, r, i, c) => { thump(o, 0, { f0: 130, f1: 54, dur: 0.3, gain: 1, drive: 2.2 }); anvil(o, 0.01, r, 0.4, A4); cry(o, 0.22, r, c, `man/${['hup2', 'heavyattack3', 'hup1', 'satisfied2'][i]}`, 0.7, 0.45, 1); }, { lvl: -22 }),
  recruit_dwarf_ancestor: recruit(2.4, (o, r) => { creak(o, 0, r, { dur: 0.7, rate: [14, 34], modes: [110, 230, 390], gain: 0.7, d: 0.03 }); thump(o, 0.7, { f0: 92, f1: 36, dur: 0.6, gain: 1.2, drive: 2.6 }); modal(o, 0.7, stone(170, 0.07, r), 0.6); debris(o, 0.74, r, { dur: 0.6, n: 12, lo: 300, hi: 1300, gain: 0.25 }); blow(o, 0.72, r, { f: D2, dur: 1, gain: 0.35, bright: 0.35, players: 4, formant: 450, rel: 0.5 }); }, { lvl: -20, lp: 5000 }),
  recruit_dwarf_mason: recruit(1.6, (o, r, i, c) => { for (const t of [0, 0.17, 0.34]) { modal(o, t, stone(r.in(500, 560), 0.025, r), 0.6); modal(o, t, metal(r.in(1100, 1200), 0.03, r), 0.3); } cry(o, 0.5, r, c, `man/${['satisfied2', 'yesconfirm1', 'sceptical3', 'yes2'][i]}`, 0.77, 0.42, 1); }),
  fallOursDwarf: loss(6, 1.7, (o, r, i, c) => { cry(o, 0, r, c, `man/${['death3', 'hit4', 'crit1', 'surprised1', 'hit1', 'hit5'][i]}`, r.in(0.7, 0.8), 0.55, 1.1); body(o, r, 0.12, 1.15); }),
  fallOursStoneDwarf: loss(2, 3.2, (o, r, i, c) => { const b = RECIPES.fallStone.make(r, i, c); for (let k = 0; k < b.length && k < o.length; k++) o[k] += b[k]; }, { lvl: -16, lp: 4800 }),
  // the Keywarden: he hits them with the key
  clangHeroDwarf: { n: 8, lvl: -25, lp: 6500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'clangHero', r, i, 0.6); anvil(o, 0, r, 0.4, [A4, D4, F4, A4, D4, G4, A4, D4][i]); thump(o, 0, { f0: 160, f1: 72, dur: 0.16, gain: 0.7, drive: 2.2 }); if (c) real(o, 0, c, `heavy${1 + i % 7}`, r.in(0.66, 0.76), 0.3); if (i < 3) cry(o, 0, r, c, `man/${['lightattack1', 'attack2', 'lightattack3'][i]}`, 0.74, 0.38); return o; } },
  commanderHurtDwarf: { n: 6, lvl: -20, lp: 7000, make(r, i, c) { const o = buf(1); under(o, 0, 'commanderHurt', r, i, 1); if (i < 4) cry(o, 0.02, r, c, `man/${['hit1', 'defend1', 'hit5', 'hit2'][i]}`, 0.73, 0.46); return o; } },
  commanderDownDwarf: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.2); cry(o, 0, r, c, 'man/death4', 0.7, 0.85); under(o, 0.1, 'commanderDown', r, i, 1.2); for (const [t, g] of [[0.95, 0.5], [1.12, 0.3], [1.24, 0.2]]) anvil(o, t, r, g, D4); return o; } }, // (the great key on the stones)
};

const lilyTunes = tunes('Lily');
/** A call of hers with the Lady Marshal's own voice over it. */
const rallied = (name, t, clipName, gain) => ({ [name]: { ...lilyTunes[name], make(r, i, c) { const o = lilyTunes[name].make(r, i, c); if (c) for (const [d, g] of [[0, 1], [0.12, 0.2], [0.25, 0.1]]) woman(o, t + d, c, clipName, 0.95, gain * g); return o; } } });
const LILY = {
  ...lilyTunes,
  recruit_lily_peasant: recruit(1.4, (o, r, i, c) => { modal(o, 0, wood(r.in(300, 340), 0.03, r), 0.8); modal(o, 0.09, wood(r.in(240, 270), 0.03, r), 0.6); const v = ['yes1', 'hup1', 'yes2', 'yesconfirm2', 'hup3', 'excited2']; for (let k = 0; k < 3; k++) cry(o, 0.06 + k * r.in(0.06, 0.12), r, c, `man/${v[(i * 2 + k) % 6]}`, r.in(1, 1.18), 0.32 - k * 0.05); }),
  recruit_lily_footman: recruit(1.5, (o, r, i, c) => { modal(o, 0, wood(180, 0.05, r)); modal(o, 0.005, metal(620, 0.08, r), 0.3); hits(o, r, 0); blow(o, 0.08, r, { f: A4, dur: 0.3, gain: 0.22, bright: 0.5, players: 1, formant: 950, rel: 0.2 }); cry(o, 0.2, r, c, `man/${['yesconfirm2', 'hup3', 'yes2', 'yesconfirm1'][i]}`, 1.04, 0.36); }),
  recruit_lily_bowman: recruit(1.4, (o, r, i, c) => { under(o, 0, 'recruitBow', r, i, 0.9); cry(o, 0.16, r, c, `man/${['yes1', 'yesconfirm1', 'yes2', 'hup1'][i]}`, 1.14, 0.34); }),
  recruit_lily_knight: recruit(1.6, (o, r, i, c) => { noise(o, 0, r, { dur: 0.26, gain: 0.3, f0: 2800, f1: 5600, q: 2, att: 0.1 }); modal(o, 0.24, metal(r.in(820, 900), 0.2, r), 0.35); for (const [t, f, d] of [[0.2, D4, 0.16], [0.34, A4, 0.5]]) blow(o, t, r, { f, dur: d, gain: 0.26, bright: 0.52, players: 2, formant: 950, rel: 0.25 }); cry(o, 0.3, r, c, `man/${['hup2', 'yesconfirm1', 'yes2', 'hup1'][i]}`, 0.94, 0.36); }),
  recruit_lily_maiden: recruit(2, (o, r, i) => { [[D4, A4, D5, A5], [F4, A4, D5, A5], [A4, D5, A5, D5], [D4, F4, A4, D5]][i].forEach((f, k) => strum(o, k * 0.08, r, f, 0.5)); modal(o, 0.32, [[A5 * 2, 0.4, 0.4], [A5 * 4.02, 0.2, 0.2], [D5 * 2, 0.2, 0.3]], 0.4); }),
  recruit_lily_tourney: recruit(2.1, (o, r, i, c) => { for (const t of [0, 0.09, 0.18, 0.44, 0.53, 0.62]) hoof(o, t, r, 0.6); neigh(o, 0.3, r, 0.28, c); for (const [t, f, d] of [[0.5, A4, 0.14], [0.62, D5, 0.5]]) blow(o, t, r, { f, dur: d, gain: 0.22, bright: 0.52, players: 2, formant: 950, rel: 0.25 }); }, { lvl: -22 }),
  recruit_lily_mason: recruit(1.7, (o, r, i, c) => { for (const t of [0, 0.15]) { modal(o, t, stone(r.in(620, 700), 0.022, r), 0.6); modal(o, t, metal(r.in(1500, 1650), 0.03, r), 0.25); } toll(o, 0.3, D5, 0.14, 0.6); cry(o, 0.36, r, c, `man/${['yesconfirm1', 'yes2', 'satisfied2', 'yesconfirm2'][i]}`, 0.98, 0.36, 1); }),
  fallOursHorseLily: loss(3, 1.7, (o, r, i, c) => { neigh(o, 0, r, 0.32, c); body(o, r, 0.3, 1.4); for (const t of [0.34, 0.45, 0.6]) hoof(o, t, r, 0.5); }, { lvl: -21 }),
  fallOursMaidenLily: loss(3, 1.7, (o, r, i, c) => { if (c) woman(o, 0, c, ['hurt3', 'hurt4', 'hurt1'][i], 1.04, 0.35); under(o, 0, 'fallMaiden', r, i, 1.4); strum(o, 0.05, r, D5, 0.35); strum(o, 0.2, r, A4, 0.35); }),
  // the Lady Marshal: quick bright steel, and a voice low for her: now and then on a blow, and when she calls them on
  ...rallied('finalCallLily', 1.7, 'rally1', 0.5), ...rallied('commanderBackLily', 0.5, 'rally2', 0.45),
  clangHeroLily: { n: 8, lvl: -25, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'clangHero', r, i, 0.8); if (c && i < 3) woman(o, 0, c, `strike${[1, 3, 4][i]}`, 0.95, 0.3); modal(o, 0, [[D5 * 2.5, 0.4, 0.2], [A5 * 2.1, 0.25, 0.15]], 0.4); if (c) real(o, 0, c, `sword${[2, 4, 7, 10, 12, 5, 14, 18][i]}`, r.in(0.92, 1.05), 0.28); noise(o, 0, r, { dur: 0.09, gain: 0.25, f0: 1500, f1: 3600, q: 1 }); return o; } },
  commanderHurtLily: { n: 5, lvl: -20, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'commanderHurt', r, i, 1); if (c && i < 4) woman(o, 0.02, c, `hurt${i + 1}`, 0.94, 0.42); modal(o, 0.01, metal(r.in(760, 860), 0.12, r), 0.35); if (c) real(o, 0, c, `shield${1 + i}`, r.in(0.9, 1.05), 0.3); return o; } },
  commanderDownLily: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.2); under(o, 0.1, 'commanderDown', r, i, 1.1); if (c) woman(o, 0, c, 'fall', 0.92, 0.8); let t = 0.25; for (let k = 0; k < 7; k++) { modal(o, t, metal(r.in(900, 960), 0.16, r), 0.6 / (1 + k * 0.6)); t += 0.24 / (1 + k * 0.4); } blow(o, 0, r, { f: A4, to: A4 * 0.9, dur: 0.7, gain: 0.5, bright: 0.5, players: 2, formant: 950, rel: 0.4 }); [A4, F4, D4, A3].forEach((f, k) => strum(o, 0.5 + k * 0.22, r, f, 0.5)); return o; } }, // (a call that breaks off, and her sword on the stones)
};

const TOMB = {
  ...tunes('Tomb'),
  recruit_tomb_mummy: recruit(1.5, (o, r, i, c) => { noise(o, 0, r, { dur: 0.5, gain: 0.5, type: 'lp', f0: 1500, f1: 400, att: 0.12 }); modal(o, 0.42, wood(r.in(300, 360), 0.03, r), 0.6); cry(o, 0.2, r, c, `man/${['satisfied2', 'yes1', 'irritated2', 'hup1'][i]}`, 0.58, 0.4, 1.1); }),
  recruit_tomb_lidbearer: recruit(1.6, (o, r, i, c) => { creak(o, 0, r, { dur: 0.3, rate: [24, 50], modes: [240, 520], gain: 0.35, d: 0.014 }); modal(o, 0.32, wood(120, 0.09, r), 1.1); hits(o, r, 0.32); sistrum(o, 0.36, r, { n: 3, dur: 0.2, gain: 0.25 }); cry(o, 0.44, r, c, `man/${['hup2', 'yesconfirm1', 'hup1', 'yes2'][i]}`, 0.64, 0.4, 1); }),
  recruit_tomb_bowman: recruit(1.5, (o, r) => { creak(o, 0, r, { dur: 0.2, rate: [40, 90], modes: [480, 1000], gain: 0.25, d: 0.007 }); pluck(o, 0.22, r, { f: 110, dur: 0.2, gain: 0.8, damp: 0.95 }); reed(o, 0.3, r, [[0, D4, 0.16], [0.16, A4, 0.5]], 0.4); }),
  recruit_tomb_embalmer: recruit(1.9, (o, r, i) => { sistrum(o, 0, r, { n: 6, dur: 0.5, gain: 0.4 }); reed(o, 0.25, r, [[0, [A4, F4, D4, A4][i], 0.35], [0.35, [F4, D4, A4, D5][i], 0.8]], 0.55); modal(o, 0.6, stone(620, 0.05, r), 0.35); }),
  recruit_tomb_chariot: recruit(2, (o, r, i, c) => { for (const t of [0, 0.09, 0.18, 0.44, 0.53, 0.62]) hoof(o, t, r, 0.6); noise(o, 0, r, { dur: 1, gain: 0.35, type: 'lp', f0: 380, f1: 240, att: 0.1 }); neigh(o, 0.5, r, 0.2, c, 0.84); modal(o, 0.7, metal(r.in(700, 800), 0.09, r), 0.3); }, { lvl: -22 }),
  recruit_tomb_colossus: recruit(2.6, (o, r) => { creak(o, 0, r, { dur: 0.6, rate: [12, 30], modes: [100, 210, 370], gain: 0.7, d: 0.03 }); for (const t of [0.6, 1.15]) { thump(o, t, { f0: 90, f1: 35, dur: 0.6, gain: 1.2, drive: 2.6 }); modal(o, t, stone(160, 0.08, r), 0.6); } sand(o, 0.65, r, 1.4, 0.3); toll(o, 0.6, D3, 0.3, 1.2); }, { lvl: -20, lp: 5200 }),
  recruit_tomb_mason: recruit(1.6, (o, r, i, c) => { for (const t of [0, 0.2, 0.4]) { modal(o, t, stone(r.in(420, 480), 0.03, r), 0.7); modal(o, t, wood(r.in(500, 560), 0.02, r), 0.5); } cry(o, 0.55, r, c, `man/${['satisfied2', 'yes1', 'sceptical3', 'yesconfirm1'][i]}`, 0.7, 0.4, 1); }),
  callHereTomb: call(['man/here1', 'man/here2', 'man/here4'], 0.64),
  callNoTomb: call(['man/no1', 'man/no2', 'man/no4'], 0.62),
  callWhoaTomb: call(['man/whoa1', 'man/whoa2', 'man/whoa3'], 0.62),
  callGladTomb: call(['man/laugh4', 'man/laugh1', 'man/satisfied2'], 0.6, -22),
  // he is not lost, and it sounds so: linen, sand, and a small bell under the Keep
  fallOursTomb: loss(6, 1.7, (o, r, i, c) => { cry(o, 0, r, c, `man/${['hit4', 'poisoned1', 'hit1', 'irritated2', 'hit5', 'poisoned2'][i]}`, 0.6, 0.35, 0.9); sand(o, 0.15, r, 0.9, 0.35); body(o, r, 0.12, 0.8); }),
  fallOursHorseTomb: loss(3, 1.8, (o, r, i, c) => { neigh(o, 0, r, 0.3, c, 0.84); body(o, r, 0.3, 1.4); modal(o, 0.35, wood(170, 0.08, r), 0.8); sand(o, 0.3, r, 1, 0.3); }, { lvl: -21 }),
  fallOursStoneTomb: loss(2, 3.2, (o, r, i, c) => { const b = RECIPES.fallStone.make(r, i, c); for (let k = 0; k < b.length && k < o.length; k++) o[k] += b[k]; sand(o, 0.9, r, 2, 0.3); }, { lvl: -16, lp: 4800 }),
  riseOursTomb: { n: 4, lvl: -22, lp: 6500, make(r, i) { const o = buf(1.9); modal(o, 0, stone(230, 0.07, r), 0.6); noise(o, 0.05, r, { dur: 0.5, gain: 0.4, type: 'lp', f0: 500, f1: 1200, att: 0.2 }); toll(o, 0.3, [D4, A3, F4, D4][i], 0.3, 0.8); sistrum(o, 0.32, r, { n: 4, dur: 0.3, gain: 0.25 }); return o; } },
  // the Unsealed King: bronze, and a voice that has not been used for a while
  clangHeroTomb: { n: 8, lvl: -25, lp: 6500, make(r, i, c) { const o = buf(1); under(o, 0, 'clangHero', r, i, 0.75); modal(o, 0, [[D4 * 1.5, 0.4, 0.22], [D4 * 3.1, 0.35, 0.16], [A4 * 3.4, 0.2, 0.1]], 0.5); if (c) real(o, 0, c, `sword${[2, 5, 7, 8, 4, 6, 9, 12][i]}`, r.in(0.66, 0.76), 0.28); if (i < 2) cry(o, 0, r, c, `man/${['attack2', 'lightattack3'][i]}`, 0.62, 0.35); return o; } },
  commanderHurtTomb: { n: 6, lvl: -20, lp: 7000, make(r, i, c) { const o = buf(1.1); under(o, 0, 'commanderHurt', r, i, 1); sand(o, 0.03, r, 0.5, 0.3); if (i < 3) cry(o, 0.02, r, c, `man/${['hit1', 'defend1', 'hit4'][i]}`, 0.62, 0.45); return o; } },
  commanderDownTomb: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.6); cry(o, 0, r, c, 'man/death4', 0.6, 0.8); under(o, 0.1, 'commanderDown', r, i, 1.1); sistrum(o, 0.7, r, { n: 12, dur: 1.1, gain: 0.4 }); sand(o, 0.8, r, 2.6, 0.4); toll(o, 1.4, D3, 0.45, 1.5); return o; } },
};

const blade = (o, t, r, f = 1500, g = 0.3) => { noise(o, t, r, { dur: 0.2, gain: g, f0: f * 1.6, f1: f * 3, q: 2, att: 0.07 }); modal(o, t + 0.17, metal(f * r.in(0.8, 0.9), 0.16, r), g); };
/** A dragon's answer: low, from the throat. big: how large it is. */
const dragonVoice = (o, t, r, big, g = 0.8) => voice(o, t, r, { dur: 0.5 + big * 0.7, pitch: [[0, 150 - big * 60], [0.25, 215 - big * 90], [1, 95 - big * 40]], formants: [[620 - big * 160, 1, 4], [1350 - big * 350, 0.7, 5], [2700, 0.25, 7]], throats: 3, rough: 0.75, breath: 0.45, att: 0.05, rel: 0.25, gain: g });
const DROWNED = {
  ...tunes('Drowned'),
  recruit_drowned_blade: recruit(1.4, (o, r, i, c) => { blade(o, 0, r, 1300, 0.4); modal(o, 0.2, wood(210, 0.05, r), 0.5); cry(o, 0.26, r, c, `man/${['hup2', 'yes2', 'yesconfirm1', 'hup1'][i]}`, 1.06, 0.36); }),
  recruit_drowned_spiner: recruit(1.4, (o, r, i, c) => { for (const t of [0, 0.07, 0.14]) modal(o, t, metal(r.in(1500, 1900), 0.02, r), 0.35); pluck(o, 0.24, r, { f: 128, dur: 0.17, gain: 0.75, damp: 0.95 }); cry(o, 0.34, r, c, `man/${['yes1', 'yesconfirm2', 'hup3', 'yes2'][i]}`, 1.12, 0.3); }),
  recruit_drowned_dancer: recruit(1.4, (o, r, i, c) => { blade(o, 0, r, 1800, 0.3); blade(o, 0.13, r, 2100, 0.3); if (c) woman(o, 0.3, c, `strike${1 + i % 4}`, 1.06, 0.3); }),
  recruit_drowned_headsman: recruit(1.7, (o, r, i, c) => { blade(o, 0, r, 640, 0.5); hits(o, r, 0.3); modal(o, 0.3, stone(300, 0.05, r), 0.6); toll(o, 0.34, D3, 0.2, 0.9); cry(o, 0.5, r, c, `man/${['hup1', 'yes1', 'yesconfirm1', 'satisfied2'][i]}`, 0.8, 0.38, 1); }, { lvl: -22 }),
  recruit_drowned_drake: recruit(1.7, (o, r) => { dragonVoice(o, 0, r, 0.2, 0.6); for (let k = 0; k < 4; k++) modal(o, 0.6 + k * 0.09, stone(r.in(700, 900), 0.02, r), 0.45); }),
  recruit_drowned_wyrm: recruit(2.6, (o, r) => { dragonVoice(o, 0, r, 1, 1.2); thump(o, 1.1, { f0: 90, f1: 36, dur: 0.5, gain: 1.1, drive: 2.4 }); noise(o, 1.15, r, { dur: 1.1, gain: 0.3, type: 'lp', f0: 1600, f1: 500, att: 0.3 }); }, { lvl: -20, lp: 6000 }),
  recruit_drowned_wright: recruit(1.6, (o, r, i, c) => { for (const t of [0, 0.16, 0.32]) { modal(o, t, metal(r.in(980, 1120), 0.07, r), 0.45); modal(o, t, wood(r.in(300, 340), 0.03, r), 0.6); } cry(o, 0.48, r, c, `man/${['yes2', 'yesconfirm2', 'satisfied2', 'yes1'][i]}`, 1.02, 0.34); }),
  fallOursDrowned: loss(6, 1.6, (o, r, i, c) => { cry(o, 0, r, c, `man/${['hit4', 'hit1', 'crit1', 'hit5', 'surprised1', 'death3'][i]}`, r.in(1.02, 1.1), 0.46, 0.9); body(o, r, 0.12, 0.9); }),
  fallOursMaidenDrowned: loss(3, 1.6, (o, r, i, c) => { if (c) woman(o, 0, c, ['hurt3', 'hurt4', 'hurt1'][i], 1.0, 0.42); body(o, r, 0.14, 0.8); blade(o, 0.3, r, 1700, 0.2); }),
  fallOursHorseDrowned: loss(3, 1.8, (o, r) => { dragonVoice(o, 0, r, 0.3, 0.7); body(o, r, 0.4, 1.5); }, { lvl: -21 }),
  fallOursBigDrowned: loss(2, 3, (o, r) => { dragonVoice(o, 0, r, 1, 1.4); body(o, r, 0.9, 2.2); thump(o, 0.9, { f0: 96, f1: 34, dur: 0.8, gain: 1.2, drive: 2.6 }); }, { lvl: -17, lp: 5200 }),
  // the Merciful Queen: thin steel, and a voice that is never raised
  clangHeroDrowned: { n: 8, lvl: -25, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'clangHero', r, i, 0.7); modal(o, 0, [[D5 * 2.02, 0.35, 0.24], [A5 * 2.7, 0.25, 0.16]], 0.4); if (c) real(o, 0, c, `sword${[3, 6, 9, 11, 13, 15, 17, 16][i]}`, r.in(1, 1.12), 0.28); noise(o, 0, r, { dur: 0.12, gain: 0.3, f0: 1800, f1: 4200, q: 1.4 }); return o; } },
  commanderHurtDrowned: { n: 4, lvl: -20, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'commanderHurt', r, i, 1); if (c) woman(o, 0.02, c, `hurt${i + 1}`, 0.88, 0.4); return o; } },
  commanderDownDrowned: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.4); under(o, 0.1, 'commanderDown', r, i, 1.1); if (c) woman(o, 0, c, 'fall', 0.86, 0.75); for (const [k, f] of [D5, A4, F4, D4].entries()) toll(o, 0.6 + k * 0.3, f, 0.16, 0.9); return o; } },
};

const rustle = (o, t, r, g = 0.4) => { for (let k = 0; k < 3; k++) noise(o, t + k * 0.09, r, { dur: 0.2, gain: g, f0: r.in(1900, 2600), f1: r.in(2900, 3900), q: 0.6, att: 0.06 }); };
const log = (o, t, r, f, g = 0.8) => modal(o, t, wood(f * r.in(0.96, 1.04), 0.05, r), g);
const GROVE = {
  ...tunes('Grove'),
  recruit_grove_guard: recruit(1.4, (o, r, i, c) => { log(o, 0, r, 210); rustle(o, 0.04, r, 0.35); hits(o, r, 0); cry(o, 0.22, r, c, `man/${['yes1', 'hup3', 'yesconfirm2', 'hup1'][i]}`, 1.1, 0.34); }),
  recruit_grove_archer: recruit(1.4, (o, r, i, c) => { under(o, 0, 'recruitBow', r, i, 0.9); rustle(o, 0, r, 0.2); if (c) woman(o, 0.24, c, `strike${1 + i % 4}`, 1.12, 0.22); }),
  recruit_grove_twigling: recruit(1.1, (o, r) => { for (let k = 0; k < 7; k++) log(o, k * r.in(0.05, 0.08), r, r.in(420, 900), 0.7 - k * 0.05); creak(o, 0.3, r, { dur: 0.35, rate: [60, 130], modes: [620, 1250], gain: 0.45, d: 0.008 }); }),
  recruit_grove_fox: recruit(1.6, (o, r, i, c) => { const p = r.in(0.95, 1.08); for (const t of [0, 0.2]) voice(o, t, r, { dur: 0.16, pitch: [[0, 480 * p], [0.3, 700 * p], [1, 420 * p]], formants: [[900, 1, 4], [1900, 0.7, 5], [3200, 0.3, 7]], rough: 0.65, breath: 0.4, att: 0.01, rel: 0.06, gain: 0.55 }); for (let k = 0; k < 4; k++) thump(o, 0.42 + k * 0.1, { f0: 170, f1: 90, dur: 0.07, gain: 0.5 }); cry(o, 0.5, r, c, `man/${['hup2', 'yes2', 'hup1', 'yesconfirm1'][i]}`, 1.14, 0.28); }),
  recruit_grove_owl: recruit(1.6, (o, r, i) => { under(o, 0, 'owlWing', r, i % 3, 1.2); }),
  recruit_grove_birch: recruit(2.4, (o, r) => { creak(o, 0, r, { dur: 1.3, rate: [10, 34], modes: [120, 260, 480], gain: 0.9, d: 0.026 }); for (const t of [0.5, 1.2]) thump(o, t, { f0: 96, f1: 38, dur: 0.45, gain: 1.1, drive: 2.2 }); rustle(o, 0.3, r, 0.35); rustle(o, 1.25, r, 0.3); }, { lvl: -20, lp: 6000 }),
  recruit_grove_gardener: recruit(1.5, (o, r, i, c) => { for (const t of [0, 0.22]) { modal(o, t, metal(r.in(1050, 1180), 0.05, r), 0.3); noise(o, t, r, { dur: 0.16, gain: 0.5, f0: 900, f1: 500, q: 0.7 }); } if (c) woman(o, 0.42, c, `strike${1 + i % 4}`, 1.0, 0.22); }),
  fallOursGrove: loss(6, 1.6, (o, r, i, c) => { cry(o, 0, r, c, `man/${['hit4', 'hit1', 'crit1', 'hit5', 'surprised1', 'death3'][i]}`, r.in(1.08, 1.18), 0.44, 0.9); body(o, r, 0.12, 0.9); rustle(o, 0.2, r, 0.2); }),
  fallOursGobGrove: loss(4, 1, (o, r, i) => { under(o, 0, 'fallTwig', r, i, 1.5); }, { lvl: -25 }),
  fallOursHorseGrove: loss(4, 1.9, (o, r, i) => { under(o, 0, i % 2 ? 'fallOwl' : 'fallFox', r, i >> 1, 1.4); }, { lvl: -21 }),
  fallOursBigGrove: loss(2, 3.2, (o, r) => { creak(o, 0, r, { dur: 0.9, rate: [16, 90], modes: [150, 330, 700], gain: 1.1, d: 0.02 }); log(o, 0.55, r, 190, 1.2); thump(o, 0.95, { f0: 96, f1: 34, dur: 0.8, gain: 1.3, drive: 2.6 }); rustle(o, 0.95, r, 0.7); debris(o, 1, r, { dur: 1.2, n: 18, lo: 300, hi: 1200, gain: 0.35 }); }, { lvl: -17, lp: 5200 }),
  // the Keeper of Rings: a birch staff with a blade, and an old voice
  clangHeroGrove: { n: 8, lvl: -25, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'clangHero', r, i, 0.6); log(o, 0, r, 300 + (i % 4) * 36, 0.8); if (c) real(o, 0, c, `sword${[2, 5, 8, 10, 12, 14, 16, 18][i]}`, r.in(0.95, 1.08), 0.24); return o; } },
  commanderHurtGrove: { n: 4, lvl: -20, lp: 7500, make(r, i, c) { const o = buf(0.9); under(o, 0, 'commanderHurt', r, i, 1); log(o, 0, r, 260, 0.5); if (c) woman(o, 0.02, c, `hurt${i + 1}`, 0.82, 0.42); return o; } },
  commanderDownGrove: { n: 1, lvl: -12, make(r, i, c) { const o = buf(4.4); under(o, 0.1, 'commanderDown', r, i, 1.1); if (c) woman(o, 0, c, 'fall', 0.8, 0.75); creak(o, 0.2, r, { dur: 1.2, rate: [16, 60], modes: [150, 320, 610], gain: 0.7, d: 0.02 }); for (const [k, f] of [A4, F4, D4, A3].entries()) strum(o, 0.6 + k * 0.26, r, f, 0.5); rustle(o, 1.6, r, 0.3); return o; } },
};

const SIDES = { ork: ORK, undead: UNDEAD, dwarf: DWARF, lily: LILY, tomb: TOMB, drowned: DROWNED, grove: GROVE };
/** Jobs that render what one side has of its own; as bankJobs(). */
export function sideJobs(side, clips = null) {
  useRecordings(clips);
  const own = Object.fromEntries(Object.entries(SIDES[side] || {}).filter(([, c]) => clips || !c.real));
  return jobsOf(own, {}, {}, clips);
}
