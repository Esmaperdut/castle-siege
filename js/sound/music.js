// js/sound/music.js
// Music that follows the siege, written as it plays: bar by bar, always in D minor, always at the
// same beat, so any mood can turn into any other on the next bar. Nothing here is a fixed track,
// and quiet moments mostly stay quiet: that is what lets it accompany many matches.
//
// Two sides sing in it: each warlord has a call, and the player's side has a song, the title
// melody. It is heard before the storm, answers the warlord while the walls hold, comes back warm
// when a surge is beaten off, and slowly when the Keep is falling. Every castle plays it its own way.
//
// tick(t, mood, who) is called every frame; notes are placed a little ahead of time.

const BEAT = 60 / 88;
const BAR = BEAT * 4;
const AHEAD = 0.3;

// chords as midi notes, low to high
const C = { Dm: [50, 53, 57], C: [48, 52, 55], Bb: [46, 50, 53], F: [53, 57, 60], Gm: [43, 46, 50], G: [43, 47, 50], Am: [45, 48, 52], A: [45, 49, 52], Eb: [51, 55, 58], D5: [50, 57, 62] };
const PROGRESSIONS = {
  calm: [['Dm', 'C', 'Gm', 'Dm'], ['Dm', 'F', 'C', 'Dm'], ['Dm', 'Bb', 'C', 'Dm'], ['Dm', 'G', 'Dm', 'C'], ['Bb', 'C', 'Dm', 'Dm'], ['Gm', 'Dm', 'C', 'Dm'], ['Dm', 'Am', 'Bb', 'C'], ['F', 'C', 'Gm', 'Dm'], ['Dm', 'C', 'Bb', 'Am']],
  tension: [['Dm', 'Dm', 'Bb', 'C'], ['Dm', 'C', 'Bb', 'C'], ['Dm', 'Gm', 'Bb', 'A'], ['Dm', 'Bb', 'Gm', 'C'], ['Dm', 'Dm', 'Gm', 'Am']],
  surge: [['Dm', 'Dm', 'Bb', 'C'], ['Dm', 'C', 'Bb', 'A'], ['Dm', 'F', 'C', 'Gm'], ['Dm', 'Bb', 'Gm', 'A'], ['Dm', 'Am', 'Bb', 'C'], ['Dm', 'C', 'Gm', 'Bb']],
  last: [['Dm', 'Bb', 'Gm', 'A'], ['Dm', 'Dm', 'Bb', 'A']],
};
// the greenskins lean on the flat second
const ORK = { calm: [['Dm', 'Dm', 'Eb', 'Dm'], ['Dm', 'C', 'Dm', 'Eb']], tension: [['Dm', 'Dm', 'Eb', 'Dm'], ['Dm', 'Eb', 'C', 'Dm']], surge: [['Dm', 'Dm', 'Eb', 'Dm'], ['Dm', 'Eb', 'Dm', 'C']], last: [['Dm', 'Eb', 'Gm', 'A']] };

// each warlord's call: [beat, beats, midi] over two bars
const THEMES = {
  ironmaw: [[0, 1.5, 62], [1.5, 0.5, 62], [2, 1, 65], [3, 1, 67], [4, 3, 69], [7, 1, 67]],
  vesper: [[0, 0.5, 69], [0.5, 0.5, 70], [1, 1, 69], [2, 1, 65], [3, 1, 64], [4, 2, 62], [6, 2, 57]],
  gorgrak: [[0, 1, 50], [1, 0.5, 50], [1.5, 1, 51], [3, 1, 50], [4, 1.5, 53], [5.5, 1, 51], [7, 1, 50]],
  skabnatch: [[0, 0.5, 50], [1, 0.5, 51], [1.5, 0.5, 50], [2.5, 0.5, 56], [3, 1, 55], [4, 0.5, 50], [5, 0.5, 51], [6, 1.5, 45]],
  grubnak: [[0, 1.5, 50], [1.5, 1.5, 48], [3, 1, 51], [4, 1.5, 50], [5.5, 1.5, 46], [7, 1, 45]],
  ulka: [[0, 2, 45], [2, 0.5, 50], [2.5, 1.5, 53], [4, 3, 51], [7, 1, 50]],
  valmont: [[0, 1, 62], [1, 1, 65], [2, 1.5, 69], [3.5, 0.5, 67], [4, 1.5, 69], [5.5, 0.5, 72], [6, 2, 69]],
  jehanne: [[0, 3, 65], [3, 1, 67], [4, 2, 69], [6, 2, 64]],
  perrin: [[0, 0.5, 69], [0.5, 0.5, 72], [1, 1, 74], [2, 0.5, 72], [2.5, 0.5, 69], [3, 1, 67], [4, 0.5, 69], [4.5, 1.5, 74], [6, 1.5, 72]],
  hargrim: [[0, 2, 45], [2, 1, 48], [3, 1, 50], [4, 2, 48], [6, 1, 43], [7, 1, 45]],
  brunna: [[0, 0.5, 57], [0.5, 0.5, 57], [1, 1, 60], [2, 0.5, 62], [2.5, 0.5, 60], [3, 1, 57], [4, 1, 55], [5, 1, 57], [6, 2, 50]],
  skarn: [[0, 0.5, 62], [0.5, 1, 65], [1.5, 0.5, 62], [2, 1, 60], [3, 1, 57], [4, 0.5, 62], [4.5, 1, 67], [5.5, 0.5, 65], [6, 2, 62]],
  tiaret: [[0, 1.5, 62], [1.5, 0.5, 69], [2, 1.5, 70], [3.5, 0.5, 69], [4, 1, 65], [5, 1, 64], [6, 2, 62]],
  nebamun: [[0, 2, 62], [2, 1, 64], [3, 1, 65], [4, 2, 64], [6, 2, 57]],
  senu: [[0, 1, 57], [1, 1, 62], [2, 1, 64], [3, 1, 65], [4, 1, 67], [5, 1, 69], [6, 2, 70]],
  velka: [[0, 1, 74], [1, 0.5, 73], [1.5, 1.5, 70], [3, 1, 69], [4, 1, 70], [5, 0.5, 69], [5.5, 2.5, 62]],
  hern: [[0, 0.75, 62], [0.75, 0.25, 62], [1, 1, 69], [2, 0.75, 65], [2.75, 0.25, 67], [3, 1, 69], [4, 1.5, 72], [5.5, 0.5, 70], [6, 2, 69]],
  yew: [[0, 2.5, 50], [2.5, 0.5, 52], [3, 1, 53], [4, 2, 52], [6, 2, 45]],
  rowan: [[0, 1.5, 69], [1.5, 0.5, 67], [2, 1, 65], [3, 1, 69], [4, 1, 72], [5, 1, 70], [6, 2, 69]],
  corvane: [[0, 1.5, 50], [1.5, 0.5, 57], [2, 1, 58], [3, 1, 57], [4, 1.5, 53], [5.5, 0.5, 52], [6, 2, 50]],
  nerion: [[0, 0.5, 74], [0.5, 0.5, 73], [1, 1.5, 74], [2.5, 0.5, 69], [3, 1, 70], [4, 1.5, 69], [5.5, 0.5, 65], [6, 2, 61]],
  tallow: [[0, 1.5, 69], [1.5, 0.5, 67], [2, 2, 65], [4, 1.5, 67], [5.5, 0.5, 65], [6, 2, 62]],
  vaelith: [[0, 2, 62], [2, 2, 61], [4, 1, 65], [5, 1, 64], [6, 2, 61]],
};
// the song of the player's side: a question of two bars and its answer
const SONG = [[0, 1.5, 57], [1.5, 0.5, 60], [2, 2, 62], [4, 1, 65], [5, 1, 64], [6, 2, 60], [8, 1.5, 62], [9.5, 0.5, 60], [10, 1, 58], [11, 1, 57], [12, 4, 57]];
const SONG_CHORDS = ['Dm', 'C', 'Bb', 'Dm'];
const shift = (list, beats, by = 0, slow = 1) => list.map(([b, l, m]) => [b * slow + beats, l * slow, m + by]);
// how each castle plays it: who sings, how far up, what goes on beneath, and how loud
const DRESS = {
  plains: { lead: 'flute', up: 12, under: 'arp' },
  highlands: { lead: 'flute', up: 12, under: 'drone' },
  river: { lead: 'lute', up: 12, under: 'flow', vol: 0.88 },
  volcanic: { lead: 'horn', up: 0, under: 'pulse' },
  frost: { lead: 'flute', up: 12, under: 'bells', vol: 1.35 },
  gorge: { lead: 'horn', up: 0, under: 'bare' },
};
const SUNG = { flute: 0.6, lute: 1.25, horn: 0.5 };

// how the other garrisons sing the same song, at any castle: who sings, how far up, how loud, and
// (step) only on every so many beats. melody: who plays the quiet tunes in between, how far up
const OWN = {
  ork: { voices: [['warhorn', -12, 0.62], ['short', 0, 0.42], ['frame', 0, 0.55, 1]], under: 'camp' },
  undead: { voices: [['voices', 0, 1.05], ['chime', 12, 0.25, 2], ['pad', -12, 0.45]], melody: ['voices', 0], under: 'crypt' },
  dwarf: { voices: [['horn', -12, 0.55], ['horn', 0, 0.23], ['anvil', 0, 0.3, 2]], melody: ['horn', -12] },
  tomb: { voices: [['flute', 0, 0.7], ['horn', -12, 0.32], ['tick', 0, 0.4, 1]], melody: ['flute', 0], under: 'drone' },
  drowned: { voices: [['chime', 12, 0.4], ['voices', 0, 0.55], ['horn', -12, 0.32]], melody: ['chime', 12], under: 'drone' },
  grove: { voices: [['lute', 0, 1.1], ['flute', 0, 0.4], ['frame', 0, 0.3, 2]], melody: ['lute', 12], under: 'drone' },
  lily: { voices: [['lute', 12, 1.05], ['flute', 12, 0.42], ['horn', 0, 0.16]], melody: ['flute', 0] },
};

const ARPS = [[0, 1, 2, 1, 3, 2, 1, 2], [0, 2, 1, 2, 3, 2, 1, 0], [0, 1, 2, 3, 2, 1, 2, 1], [0, 2, 3, 2, 1, 2, 3, 1]];
const RHYTHMS = [[[0, 2], [2, 1], [3, 1], [4, 3]], [[0, 1.5], [1.5, 0.5], [2, 2], [4, 1], [5, 2.5]], [[0.5, 0.5], [1, 1], [2, 2], [4, 1.5], [5.5, 2]], [[0, 3], [3, 1], [4, 2.5]], [[0, 1], [1, 1], [2, 1.5], [3.5, 0.5], [4, 3]], [[1, 1], [2, 1], [3, 1], [4, 2], [6, 1.5]]];

// who else plays a warlord's call, under or over the horn: [instrument, how far up, how loud]
const WITH = { hern: ['horn', 0, 0.4], yew: ['flute', 12, 0.35], rowan: ['lute', 0, 0.8], velka: ['chime', 0, 0.4], corvane: ['horn', 12, 0.4], nerion: ['flute', 0, 0.5], jehanne: ['flute', 12, 0.5], perrin: ['flute', 0, 0.55], valmont: ['horn', -12, 0.4], hargrim: ['horn', 12, 0.4], brunna: ['short', 0, 0.7], skarn: ['horn', -12, 0.5], tallow: ['chime', 12, 0.35], tiaret: ['flute', 12, 0.5], nebamun: ['chime', 12, 0.4], senu: ['horn', -12, 0.5] };
const HUMMED = new Set(['tallow']); // whose call a choir hums instead of a horn

// drums by army, a few ways each: beat -> [taiko, frame, tick], one bar
const DRUMS = {
  human: [{ taiko: [[0, 1], [1.5, 0.5], [2, 0.8], [3.5, 0.55]], frame: [[1, 0.8], [3, 0.8], [3.75, 0.5]], tick: [[0.5, 0.6], [1.5, 0.5], [2.5, 0.6], [3.25, 0.4]] },
  { taiko: [[0, 1], [2, 0.85], [2.75, 0.5]], frame: [[1, 0.8], [3, 0.8], [3.5, 0.45]], tick: [[0.5, 0.5], [0.75, 0.4], [1.5, 0.5], [2.5, 0.6]] },
  { taiko: [[0, 1], [0.5, 0.5], [2.5, 0.8], [3, 0.55]], frame: [[1, 0.75], [2, 0.5], [3.5, 0.7]], tick: [[1.5, 0.5], [1.75, 0.4], [3.25, 0.5]] }],
  ork: [{ taiko: [[0, 1], [0.75, 0.6], [1.5, 1], [2.25, 0.6], [3, 1], [3.5, 0.7]], frame: [[0.5, 0.5], [2, 0.7], [2.75, 0.5]], tick: [] },
  { taiko: [[0, 1], [0.5, 0.7], [1, 0.9], [2, 1], [2.5, 0.7], [3.25, 0.8]], frame: [[1.5, 0.6], [3.5, 0.6]], tick: [] },
  { taiko: [[0, 1], [1.5, 0.8], [2, 0.6], [3, 1], [3.75, 0.7]], frame: [[0.75, 0.5], [1, 0.6], [2.5, 0.6]], tick: [] }],
  undead: [{ taiko: [[0, 1], [2.5, 0.6]], frame: [[2, 0.5]], tick: [] },
  { taiko: [[0, 1], [1.5, 0.45], [3, 0.6]], frame: [], tick: [] }],
  // the Lily Kingdom rides: a gallop on the small drums
  lily: [{ taiko: [[0, 0.9], [2, 0.7]], frame: [[1, 0.6], [3, 0.7]], tick: [[0, 0.6], [0.5, 0.4], [0.75, 0.55], [1, 0.6], [1.5, 0.4], [1.75, 0.55], [2, 0.6], [2.5, 0.4], [2.75, 0.55], [3, 0.6], [3.5, 0.4], [3.75, 0.55]] },
  { taiko: [[0, 0.95], [2.75, 0.5], [3, 0.7]], frame: [[1, 0.6], [2, 0.7]], tick: [[0, 0.6], [0.5, 0.45], [0.75, 0.6], [2, 0.6], [2.5, 0.45], [2.75, 0.6], [3.5, 0.5]] },
  { taiko: [[0, 0.9], [1.5, 0.5], [2, 0.7]], frame: [[1, 0.65], [2.5, 0.45], [3, 0.65]], tick: [[0.5, 0.45], [0.75, 0.6], [1, 0.5], [2.5, 0.45], [2.75, 0.6], [3, 0.5], [3.75, 0.5]] }],
  // the Dynasty walks: a slow step, and little cymbals between
  tomb: [{ taiko: [[0, 1], [2.5, 0.6]], frame: [[1.5, 0.6], [3, 0.65], [3.5, 0.45]], tick: [[1, 0.6], [2, 0.6], [3, 0.6]] },
  { taiko: [[0, 1], [1.5, 0.5], [3, 0.7]], frame: [[1, 0.5], [2, 0.65], [2.5, 0.45]], tick: [[0.5, 0.45], [1, 0.6], [2, 0.6], [3.5, 0.5]] },
  { taiko: [[0, 1], [2, 0.75]], frame: [[0.75, 0.45], [1.5, 0.6], [2.75, 0.45], [3.5, 0.6]], tick: [[1, 0.6], [3, 0.65]] }],
  // the dwarfs march and work: slow, on the beat, an anvil in between
  dwarf: [{ taiko: [[0, 1], [2, 0.95]], frame: [[1, 0.6], [3, 0.6], [3.5, 0.4]], tick: [], anvil: [[1, 0.8], [3, 0.8]] },
  { taiko: [[0, 1], [1, 0.6], [2, 1], [3, 0.6]], frame: [[2.5, 0.45]], tick: [], anvil: [[1, 0.8], [2.5, 0.5], [3, 0.7]] },
  { taiko: [[0, 1], [2, 0.9], [3, 0.7]], frame: [[1, 0.6]], tick: [], anvil: [[1, 0.8], [1.5, 0.5], [3, 0.8], [3.5, 0.55]] }],
};

/** The first notes of a warlord's call, or of the song as a garrison sings it: [instrument, note, when, how long, how loud] in seconds. */
export function motifOf({ lord, army, side }) {
  const pace = 0.4;
  if (side) {
    const voices = (OWN[side] || { voices: [['horn', 0, 0.6], ['flute', 12, 0.5]] }).voices;
    return SONG.slice(0, 6).flatMap(([b, l, m]) => voices.filter((v) => !v[3] || b % v[3] === 0).map(([ins, up, v]) => [ins, m + up, b * pace, l * pace, v]));
  }
  const call = THEMES[lord];
  if (!call) return [];
  const lead = HUMMED.has(lord) ? 'voices' : army === 'ork' ? 'warhorn' : 'horn';
  const w = WITH[lord];
  return call.flatMap(([b, l, m]) => [[lead, m, b * pace, l * pace, 0.7], ...(w ? [[w[0], m + w[1], b * pace, l * pace, w[2] * 0.8]] : [])]);
}

export function createMusic({ play, random = Math.random }) {
  const pick = (a) => a[Math.floor(random() * a.length)];
  // what was played lately is not played again soon, not even in the next match
  const lately = {};
  const pickNew = (key, list) => {
    const was = lately[key] ||= [];
    const x = pick(list.filter((y) => !was.includes(y)));
    was.push(x);
    while (was.length > list.length / 2) was.shift();
    return x;
  };
  const rnd = (a, b) => a + (b - a) * random();
  let next = null;     // when the next bar starts
  let mood = 'off';
  let part = null;     // the eight bars being played
  let bar = 0;
  let parts = 0;       // how many since the mood began
  let restBars = 0;
  let fresh = true;
  let climb = null;    // the build-up to an announced surge
  let hit = false;     // the next bar is the surge breaking
  let sung = false;    // the song has been heard in this match
  let relief = false;  // a surge was beaten off: the song comes next

  /** A melody of eight bars from one two-bar idea: said, answered, said again, brought home. */
  function melody(prog, lo, hi) {
    const scale = [57, 60, 62, 64, 65, 67, 69, 72, 74, 76].filter((m) => m >= lo && m <= hi);
    const rhythm = pickNew('rhythm', RHYTHMS);
    let at = Math.floor(rnd(1, scale.length - 2));
    const shape = rhythm.map(() => { at = Math.max(0, Math.min(scale.length - 1, at + pick([-2, -1, -1, 1, 1, 2]))); return at; });
    const out = [];
    for (let k = 0; k < 4; k++) {
      const move = [0, -1, 0, -2][k];
      rhythm.forEach(([b, len], i) => {
        const beat = k * 8 + b;
        if (k === 3 && i === rhythm.length - 1) { out.push([beat, 3.5, scale.includes(62) ? 62 : 57]); return; }
        let m = scale[Math.max(0, Math.min(scale.length - 1, shape[i] + move))];
        if (b % 4 === 0) { // on the strong beats it agrees with the chord
          const ch = C[prog[Math.floor(beat / 4) % 4]].map((x) => x % 12);
          let best = m;
          for (const s of scale) if (ch.includes(s % 12) && (!ch.includes(best % 12) || Math.abs(s - m) < Math.abs(best - m))) best = s;
          m = best;
        }
        out.push([beat, len, m]);
      });
    }
    return out;
  }

  function compose({ army, side, warlord, place, coming, vigil }) {
    const own = OWN[side];
    const book = army === 'ork' ? { ...PROGRESSIONS, ...ORK } : PROGRESSIONS;
    const prog = pickNew(`${mood}${army === 'ork'}`, book[mood] || book.calm);
    const dress = DRESS[place] || DRESS.plains;
    const p = { prog, bars: 8, arp: pickNew('arp', ARPS), drums: pickNew(`drums ${army}`, DRUMS[army] || DRUMS.human), own, under: (own && own.under) || dress.under, vol: dress.vol || 1, sing: null, lead: null, answer: null, home: false, held: false, thin: false };
    if (relief) { // home again: the song on the horn, ending in the light
      relief = false; sung = true;
      return { ...p, bars: 4, held: true, prog: ['Dm', 'C', 'Bb', 'F'], [own ? 'mine' : 'sing']: SONG, lead: 'horn' };
    }
    const song = () => { p.home = sung = true; p.prog = SONG_CHORDS; if (own) { p.mine = [...shift(SONG, 0), ...shift(SONG, 16)]; return; } p.lead = dress.lead; p.sing = [...shift(SONG, 0, dress.up), ...shift(SONG, 16, dress.up)]; };
    const tune = (lo, hi, m = own && own.melody) => { const up = m ? m[1] : 0; p.sing = melody(p.prog, lo - (up < 0 ? 5 : 0), hi - (up < 0 ? 7 : 0)).map(([b, l, x]) => [b, l, x + up]); p.lead = m ? m[0] : 'flute'; };
    if (own && mood === 'title') { if (parts % 2 && own.melody) { p.prog = SONG_CHORDS; tune(62, 74); } else song(); }
    else if (own && mood === 'last') { if (parts % 2 === 0) { p.mine = shift(SONG, 0, 0, 2); p.prog = ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'Dm', 'A']; } }
    else if (mood === 'title') { if (parts % 2) { p.prog = SONG_CHORDS; p.sing = melody(p.prog, 62, 76); p.lead = 'flute'; } else { song(); if (parts % 4 === 0) { p.sing = [...shift(SONG, 0), ...shift(SONG, 16)]; p.lead = 'horn'; } } }
    else if (mood === 'calm' && (vigil && vigil.toll > 0.15 ? random() < 0.2 : !sung || random() < 0.35)) song(); // (the nearer her midnight, the more the quiet is hers)
    else if (vigil && mood === 'calm' && random() < 0.7) { p.sing = theme(warlord, [0, 2]); p.prog = ['Dm', 'C', 'Gm', 'Dm']; p.lead = 'chime'; p.box = true; } // her music box
    else if (own && mood === 'calm') { if (own.melody && random() < 0.55) tune(62, 72); }
    else if (mood === 'calm' && army !== 'ork' && random() < 0.55) { p.sing = melody(prog, 62, army === 'undead' ? 72 : 76); p.lead = 'flute'; }
    else if (mood === 'tension' && (coming || random() < 0.35)) { p.sing = theme(warlord, [0]); p.call = warlord; p.lead = army === 'ork' ? 'warhorn' : 'horn'; }
    else if (mood === 'surge') { p.thin = parts % 3 === 2 || (parts > 4 && parts % 2 === 1); // (a long one thins out more often)
       if (!p.thin) {
      p.sing = theme(warlord, [0, 2]); p.call = warlord; p.lead = army === 'ork' ? 'warhorn' : 'horn';
      p.answer = [...shift(SONG.slice(0, 6), 8), ...shift(SONG.slice(6), 16)]; // (its second half already begins two bars in)
      p.prog = [prog[0], prog[1], 'Dm', 'C', prog[0], prog[1], 'Bb', 'Dm'];
    } }
    else if (mood === 'last') { p.lead = 'horn'; if (parts % 2) p.sing = melody(prog, 57, 69); else { p.sing = shift(SONG, 0, 0, 2); p.prog = ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'Dm', 'A']; } }
    if (p.call && HUMMED.has(p.call)) p.lead = 'voices';
    return p;
  }
  /** The warlord's call, at the start of the given two-bar groups (of four). */
  function theme(warlord, groups) {
    const th = THEMES[warlord] || THEMES.ironmaw;
    return groups.flatMap((g) => th.map(([b, l, m]) => [g * 8 + b, l, m]));
  }

  /** What goes on beneath a song or a quiet melody. */
  function beneath(style, p, ch, root, tones, note) {
    const pads = (a, b) => { note('pad', 0, root, 4.4, a); note('pad', 0, ch[2], 4.4, b); };
    if (style === 'drone') { // a held fifth, as from a bagpipe, and a strum
      note('pad', 0, 50, 4.4, 0.5); note('pad', 0, 57, 4.4, 0.4);
      for (const [b, v] of [[0, 0.6], [2.5, 0.42]]) [0, 1, 2, 3].forEach((k) => note('lute', b + k * 0.045, tones[k], 2.5, v * rnd(0.85, 1)));
      note('frame', 0, 0, 1, 0.32); note('frame', 3, 0, 1, 0.2);
    } else if (style === 'flow') { // running water
      pads(0.38, 0.3);
      [0, 2, 1, 3, 2, 4, 3, 1].forEach((k, i) => note('lute', i / 2, k === 4 ? ch[1] + 12 : tones[k], 2.5, (i % 4 === 0 ? 0.6 : 0.36) * rnd(0.85, 1)));
    } else if (style === 'pulse') { // the mountain's slow heart
      pads(0.46, 0.34);
      for (let i = 0; i < 4; i++) note('short', i, root > 45 ? root - 12 : root, 0.5, i ? 0.24 : 0.4);
      note('frame', 0, 0, 1, 0.4); note('frame', 0.5, 0, 1, 0.24);
      note('lute', 2, tones[1], 3, 0.5); note('lute', 3, tones[2], 3, 0.42);
    } else if (style === 'camp') { // round the fire, on whatever can be hit
      note('pad', 0, 38, 4.4, 0.6);
      for (const [b, v] of [[0, 0.6], [1.5, 0.35], [2, 0.5], [3, 0.3], [3.5, 0.4]]) note(b ? 'frame' : 'taiko', b, 0, 1, v * rnd(0.8, 1));
      if (bar % 2) note('lute', 2.5, 38, 2, 0.7);
    } else if (style === 'crypt') { // stone, and somebody who still pulls the bell
      pads(0.5, 0.4);
      if (bar % 4 === 0) note('chime', 0, 50, 6, 0.3);
      for (const b of [0, 2]) note('lute', b, tones[b ? 2 : 0], 3, 0.36);
    } else if (style === 'bells') { // frost
      note('pad', 0, ch[2], 4.4, 0.36); note('pad', 0, tones[3], 4.4, 0.26);
      if (bar % 2 === 0) note('chime', 0, 62, 6, 0.24);
      for (const i of [0, 3, 5, 6]) if (i === 0 || random() < 0.7) note('lute', i / 2, tones[p.arp[i]] + 12, 3, 0.48 * rnd(0.8, 1));
    } else if (style === 'bare') { // wind and one string
      pads(0.5, 0.36);
      note('lute', 0, root, 4, 0.6); if (random() < 0.6) note('lute', pick([1.5, 2.5, 3]), tones[2], 3, 0.42);
    } else {
      pads(0.42, 0.32);
      p.arp.forEach((k, i) => { if (i === 0 || random() < 0.72) note('lute', i / 2, tones[k], 3, (i % 4 === 0 ? 0.75 : 0.5) * rnd(0.8, 1)); });
    }
  }

  /** Mother Tallow's funeral march, under whatever else is played: heavier with every stroke of her bell. */
  function march({ toll, risen }, root, note) {
    const w = 0.3 + 0.55 * toll;
    note('taiko', 0, 0, 1, w); note('taiko', 2, 0, 1, w * 0.7);
    note('frame', 3.5, 0, 1, w * 0.5); note('frame', 3.75, 0, 1, w * 0.65); // the drag before the step
    if (toll > 0.25) note('pad', 0, 38, 4.4, 0.25 + 0.3 * toll);
    if (toll > 0.5) note('voices', 0, root + 12, 3.8, 0.2 + 0.25 * toll);
    if (toll > 0.75 && bar % 2 === 0) note('chime', 0, 50, 6, 0.35);
    if (risen) { note('warhorn', 0, root > 45 ? root - 12 : root, 3.6, 0.35); note('taiko', 1, 0, 1, w * 0.5); }
  }

  function writeBar(t0, { army, well, vigil }) {
    const p = part;
    const ch = C[p.prog[bar % p.prog.length]];
    const at = (b) => t0 + b * BEAT + rnd(0, 0.012);
    const note = (ins, b, midi, beats, vol) => play(ins, midi, at(b), beats * BEAT, vol * (p.home && mood === 'calm' ? p.vol : 1));
    const root = ch[0] > 50 ? ch[0] - 12 : ch[0];
    const tones = [ch[0], ch[1], ch[2], ch[0] + 12];

    if (vigil && !p.held && (mood === 'calm' ? !p.home : mood === 'tension' || mood === 'surge')) march(vigil, root, note);
    if (p.sing) for (const [b, l, m] of p.sing) if (b >= bar * 4 && b < bar * 4 + 4) {
      if (p.box) { note('chime', b - bar * 4, m + 12, l, 0.42); note('lute', b - bar * 4, m + 12, l, 0.7); continue; }
      note(p.lead, b - bar * 4, m, l * 0.96, mood === 'surge' ? 0.9 : mood === 'tension' && !p.held ? 0.55 : SUNG[p.lead] || 0.55);
      if (p.home && p.under === 'bells' && b % 2 === 0) note('chime', b - bar * 4, m, 3, 0.1);
      const w = WITH[p.call];
      if (w) note(w[0], b - bar * 4, m + w[1], l * 0.96, w[2] * (mood === 'surge' ? 1 : 0.6));
      if (p.held) note('flute', b - bar * 4, m + 12, l * 0.96, 0.4);
    }
    // the other garrisons sing in their own voices
    const ours = (list, vol) => { for (const [b, l, m] of list) if (b >= bar * 4 && b < bar * 4 + 4) for (const [ins, up, v, step] of p.own.voices) if (!step || b % step === 0) note(ins, b - bar * 4, m + up, l * 0.96, v * vol); };
    if (p.mine) ours(p.mine, p.held ? 1.1 : 0.9);
    if (p.answer && well && p.own) ours(p.answer, 1.25);
    // while the walls hold, your side answers the warlord
    else if (p.answer && well) for (const [b, l, m] of p.answer) if (b >= bar * 4 && b < bar * 4 + 4) { note('horn', b - bar * 4, m, l * 0.96, 0.66); note('flute', b - bar * 4, m + 12, l * 0.96, 0.6); }

    if (p.held) {
      note('pad', 0, root, 4.4, 0.55); note('pad', 0, ch[1], 4.4, 0.35); note('pad', 0, ch[2], 4.4, 0.45);
      p.arp.forEach((k, i) => note('lute', i / 2, tones[k], 3, (i % 4 === 0 ? 0.8 : 0.5) * rnd(0.85, 1)));
      note('frame', 0, 0, 1, 0.5); note('frame', 2, 0, 1, 0.35);
      if (bar === 3) { note('taiko', 0, 0, 1, 0.45); note('chime', 0, 69, 6, 0.35); }
      return;
    }

    if (mood === 'calm' || mood === 'title') {
      if (p.home || mood === 'title') beneath(p.under, p, ch, root, tones, note);
      else if (army === 'ork') { // a camp fire somewhere out there
        if (bar % 2 === 0) note('pad', 0, 38, 7.6, 0.85);
        for (const b of pick([[0, 1.5, 3], [0, 0.75, 2.5], [0, 2]])) note('frame', b, 0, 1, rnd(0.45, 0.8));
        if (random() < 0.6) note('lute', pick([1, 2, 2.5]), pick([38, 39, 45]), 2, 0.9);
      } else if (army === 'undead') {
        note('pad', 0, root, 4.4, 0.42); note('pad', 0, ch[2], 4.4, 0.32);
        if (bar % 4 === 0) note('chime', 0, 62, 6, 0.35);
        if (bar % 4 === 2) note('pad', 1, pick([69, 70, 65]), 3, 0.22);
      } else if (army === 'dwarf') { // under the hill they are still at work
        note('pad', 0, 38, 4.4, 0.6); note('pad', 0, ch[2], 4.4, 0.22);
        for (const b of pick([[0, 1.5, 3], [0.5, 2], [1, 1.5, 3]])) note('anvil', b, 0, 1, rnd(0.16, 0.34));
        if (bar % 2 === 0) note('taiko', 0, 0, 1, 0.3);
        if (random() < 0.7) note('lute', pick([0, 1, 2]), root, 3, 0.7);
      } else beneath(p.under, p, ch, root, tones, note);
    } else if (mood === 'tension') {
      note('pad', 0, root, 4.4, 0.4);
      for (let i = 0; i < 8; i++) note('short', i / 2, root - (root > 45 ? 12 : 0) + (i % 4 === 3 ? 7 : 0), 0.45, i % 4 === 0 ? 0.6 : 0.36);
      for (const [b, v] of [[0, 0.7], [2.5, 0.4], [3, 0.55]]) note('frame', b, 0, 1, v);
      if (bar % 4 === 3) note('taiko', 3, 0, 1, 0.4);
      if (army === 'dwarf' && bar % 2) note('anvil', 3, 0, 1, 0.3);
    } else if (mood === 'surge') {
      const d = p.drums;
      for (const ins of ['taiko', 'frame', 'tick', 'anvil']) for (const [b, v] of d[ins] || []) if (!p.thin || ins !== 'taiko' || b === 0) note(ins, b, 0, 1, v * rnd(0.85, 1));
      if (bar % 8 === 7) for (const b of [2, 2.5, 3, 3.25, 3.5, 3.75]) note('taiko', b, 0, 1, 0.4 + b * 0.12);
      const low = root > 45 ? root - 12 : root;
      for (let i = 0; i < 8; i++) { note('short', i / 2, i % 2 ? low + 12 : low, 0.4, i % 4 === 0 ? 0.8 : 0.5); if (!p.thin && i % 2 === 0) note('short', i / 2, ch[1], 0.4, 0.4); }
      note('pad', 0, ch[2], 4.4, 0.45);
      if (army === 'undead' && bar % 2 === 0) note('chime', 0, 62, 6, 0.5);
    } else if (mood === 'last') {
      for (const [b, v] of [[0, 0.95], [0.5, 0.6], [2, 0.85], [2.5, 0.5]]) note('taiko', b, 0, 1, v); // a heart
      for (const m of [root, ch[1], ch[2]]) note('pad', 0, m, 4.4, 0.6);
      for (let i = 0; i < 8; i++) note('short', i / 2, 50 + (i % 2), 0.3, 0.26); // D against E flat: no way out
      if (bar % 4 === 0) note('chime', 0, 62, 6, 0.4);
    }
  }

  return {
    /** A surge breaks in `left` seconds: called every frame until it does. A drum roll and strings that climb. */
    build(t, left) {
      const end = t + left;
      if (!climb) {
        climb = { next: t + 0.05, total: Math.max(left, 0.1), i: 0 };
        part = null; restBars = 0;
        play('pad', 38, t + 0.05, left, 0.6);
        play('pad', 45, t + 0.05, left, 0.45);
        play('roll', 38, t + 0.05, left - 0.15, 1, true); // recorded timpani, if they are there
      }
      while (climb.next < t + AHEAD && climb.next < end - 0.12) { // a breath of silence before the blow
        const u = Math.max(0, Math.min(1, 1 - (end - climb.next) / climb.total));
        const i = climb.i++;
        if (i % 2 === 0 || u > 0.45) play('taiko', 0, climb.next + rnd(0, 0.01), 1, 0.1 + 0.75 * u * u);
        play('short', [38, 38, 41, 43, 45, 48, 50, 53, 57][Math.floor(u * 8.99)] + (i % 2 ? 12 : 0), climb.next, 0.16, 0.2 + 0.6 * u);
        climb.next += BEAT / 4;
      }
    },
    /** The surge breaks now: a new bar on this very beat. */
    strike(t) { climb = null; part = null; mood = ''; restBars = 0; next = t; hit = true; },
    get climbing() { return !!climb; },
    /** A new match: the song is to be heard again. */
    begin() { sung = false; relief = false; },
    /** A surge was beaten off: the song, as soon as the music steps down. */
    held() { relief = true; },
    get mood() { return restBars > 0 ? 'rest' : mood; },
    /** who: { army, warlord } of the enemy, coming: a surge is announced, place: the castle's biome, well: the walls hold,
     *  tired: 0 to 1, how long the player has been listening; the music rests longer then. */
    tick(t, want, who = {}) {
      const tired = who.tired || 0;
      climb = null;
      if (want === 'off') { hit = relief = false; mood = 'off'; part = null; next = null; restBars = 0; return; }
      if (next === null || next < t - 1) next = t + 0.12; // first bar, or the page was asleep
      if (t + AHEAD < next) return;
      if (want !== mood) { mood = want; part = null; parts = 0; restBars = 0; fresh = true; if (want === 'surge' || want === 'last') relief = false; }
      if (restBars > 0) { restBars--; next += BAR; return; }
      // a match opens on the wind alone
      if (fresh && mood === 'calm' && !relief) { fresh = false; restBars = 1; next += BAR; return; }
      fresh = false;
      if (!part) { part = compose(who); bar = 0; }
      if (hit) { hit = false; for (const ins of ['taiko', 'taiko', 'frame']) play(ins, 0, next, 1, 1); play('chime', 62, next, 6, 0.5); play('short', 38, next, 0.5, 1); }
      writeBar(next, who);
      next += BAR;
      if (++bar === part.bars) {
        part = null;
        parts++;
        // (the nearer her midnight, the shorter the silences)
        if (mood === 'calm') restBars = Math.round((4 + Math.floor(random() * 5 + tired * 7)) * (who.vigil ? 1 - 0.6 * who.vigil.toll : 1));
        else if (mood === 'tension') restBars = 3 + Math.floor(random() * 3 + tired * 4); // an open breach can last minutes
        else if (mood === 'surge' && parts % 4 === 0) restBars = parts > 4 ? 4 : 2; // even a long assault takes a breath
        else if (mood === 'title' && parts % 4 === 0) restBars = Math.min(24, parts); // left alone, the title grows quiet
      }
    },
  };
}
