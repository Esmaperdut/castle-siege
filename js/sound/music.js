// js/sound/music.js
// Music that follows the siege, written as it plays: bar by bar, always in D minor, always at the
// same beat, so any mood can turn into any other on the next bar. Nothing here is a fixed track,
// and quiet moments mostly stay quiet: that is what lets it accompany many matches.
//
// tick(t, mood, army, warlord) is called every frame; notes are placed a little ahead of time.

const BEAT = 60 / 88;
const BAR = BEAT * 4;
const AHEAD = 0.3;

// chords as midi notes, low to high
const C = { Dm: [50, 53, 57], C: [48, 52, 55], Bb: [46, 50, 53], F: [53, 57, 60], Gm: [43, 46, 50], G: [43, 47, 50], Am: [45, 48, 52], A: [45, 49, 52], Eb: [51, 55, 58], D5: [50, 57, 62] };
const PROGRESSIONS = {
  calm: [['Dm', 'C', 'Gm', 'Dm'], ['Dm', 'F', 'C', 'Dm'], ['Dm', 'Bb', 'C', 'Dm'], ['Dm', 'G', 'Dm', 'C'], ['Bb', 'C', 'Dm', 'Dm'], ['Gm', 'Dm', 'C', 'Dm']],
  tension: [['Dm', 'Dm', 'Bb', 'C'], ['Dm', 'C', 'Bb', 'C'], ['Dm', 'Gm', 'Bb', 'A']],
  surge: [['Dm', 'Dm', 'Bb', 'C'], ['Dm', 'C', 'Bb', 'A'], ['Dm', 'F', 'C', 'Gm'], ['Dm', 'Bb', 'Gm', 'A']],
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
  ysolde: [[0, 3, 65], [3, 1, 67], [4, 2, 69], [6, 2, 64]],
  perrin: [[0, 0.5, 69], [0.5, 0.5, 72], [1, 1, 74], [2, 0.5, 72], [2.5, 0.5, 69], [3, 1, 67], [4, 0.5, 69], [4.5, 1.5, 74], [6, 1.5, 72]],
  hargrim: [[0, 2, 45], [2, 1, 48], [3, 1, 50], [4, 2, 48], [6, 1, 43], [7, 1, 45]],
  brunna: [[0, 0.5, 57], [0.5, 0.5, 57], [1, 1, 60], [2, 0.5, 62], [2.5, 0.5, 60], [3, 1, 57], [4, 1, 55], [5, 1, 57], [6, 2, 50]],
  skarn: [[0, 0.5, 62], [0.5, 1, 65], [1.5, 0.5, 62], [2, 1, 60], [3, 1, 57], [4, 0.5, 62], [4.5, 1, 67], [5.5, 0.5, 65], [6, 2, 62]],
  vaelith: [[0, 2, 62], [2, 2, 61], [4, 1, 65], [5, 1, 64], [6, 2, 61]],
};
const TITLE = [[0, 1.5, 57], [1.5, 0.5, 60], [2, 2, 62], [4, 1, 65], [5, 1, 64], [6, 2, 60], [8, 1.5, 62], [9.5, 0.5, 60], [10, 1, 58], [11, 1, 57], [12, 4, 57]];

// drums by army: beat -> [taiko, frame, tick], one bar
const DRUMS = {
  human: { taiko: [[0, 1], [1.5, 0.5], [2, 0.8], [3.5, 0.55]], frame: [[1, 0.8], [3, 0.8], [3.75, 0.5]], tick: [[0.5, 0.6], [1.5, 0.5], [2.5, 0.6], [3.25, 0.4]] },
  ork: { taiko: [[0, 1], [0.75, 0.6], [1.5, 1], [2.25, 0.6], [3, 1], [3.5, 0.7]], frame: [[0.5, 0.5], [2, 0.7], [2.75, 0.5]], tick: [] },
  undead: { taiko: [[0, 1], [2.5, 0.6]], frame: [[2, 0.5]], tick: [] },
};

export function createMusic({ play, random = Math.random }) {
  const pick = (a) => a[Math.floor(random() * a.length)];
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

  /** A melody of eight bars from one two-bar idea: said, answered, said again, brought home. */
  function melody(prog, lo, hi) {
    const scale = [57, 60, 62, 64, 65, 67, 69, 72, 74, 76].filter((m) => m >= lo && m <= hi);
    const rhythm = pick([[[0, 2], [2, 1], [3, 1], [4, 3]], [[0, 1.5], [1.5, 0.5], [2, 2], [4, 1], [5, 2.5]], [[0.5, 0.5], [1, 1], [2, 2], [4, 1.5], [5.5, 2]], [[0, 3], [3, 1], [4, 2.5]]]);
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

  function compose(army, warlord) {
    const book = army === 'ork' ? { ...PROGRESSIONS, ...ORK } : PROGRESSIONS;
    const prog = pick(book[mood] || book.calm);
    const p = { prog, arp: pick([[0, 1, 2, 1, 3, 2, 1, 2], [0, 2, 1, 2, 3, 2, 1, 0], [0, 1, 2, 3, 2, 1, 2, 1]]), sing: null, lead: null, thin: false };
    if (mood === 'title') { p.prog = ['Dm', 'C', 'Bb', 'Dm']; p.sing = parts % 2 ? melody(p.prog, 62, 76) : [...TITLE, ...TITLE.map(([b, l, m]) => [b + 16, l, m])]; p.lead = parts % 2 ? 'flute' : 'horn'; }
    else if (mood === 'calm' && army !== 'ork' && random() < 0.55) { p.sing = melody(prog, 62, army === 'undead' ? 72 : 76); p.lead = 'flute'; }
    else if (mood === 'tension' && random() < 0.35) { p.sing = theme(warlord, [0]); p.lead = army === 'ork' ? 'warhorn' : 'horn'; }
    else if (mood === 'surge') { p.thin = parts % 3 === 2; if (!p.thin) { p.sing = theme(warlord, [0, 2]); p.lead = army === 'ork' ? 'warhorn' : 'horn'; } }
    else if (mood === 'last') { p.sing = melody(prog, 57, 69); p.lead = 'horn'; }
    return p;
  }
  /** The warlord's call, at the start of the given two-bar groups (of four). */
  function theme(warlord, groups) {
    const th = THEMES[warlord] || THEMES.ironmaw;
    return groups.flatMap((g) => th.map(([b, l, m]) => [g * 8 + b, l, m]));
  }

  function writeBar(t0, army) {
    const p = part;
    const ch = C[p.prog[bar % 4]];
    const at = (b) => t0 + b * BEAT + rnd(0, 0.012);
    const note = (ins, b, midi, beats, vol) => play(ins, midi, at(b), beats * BEAT, vol);
    const root = ch[0] > 50 ? ch[0] - 12 : ch[0];
    const tones = [ch[0], ch[1], ch[2], ch[0] + 12];

    if (p.sing) for (const [b, l, m] of p.sing) if (b >= bar * 4 && b < bar * 4 + 4) note(p.lead, b - bar * 4, m, l * 0.96, p.lead === 'flute' ? 0.6 : mood === 'surge' ? 0.9 : 0.55);

    if (mood === 'calm' || mood === 'title') {
      if (army === 'ork' && mood === 'calm') { // a camp fire somewhere out there
        if (bar % 2 === 0) note('pad', 0, 38, 7.6, 0.85);
        for (const b of pick([[0, 1.5, 3], [0, 0.75, 2.5], [0, 2]])) note('frame', b, 0, 1, rnd(0.45, 0.8));
        if (random() < 0.6) note('lute', pick([1, 2, 2.5]), pick([38, 39, 45]), 2, 0.9);
      } else {
        note('pad', 0, root, 4.4, 0.42);
        note('pad', 0, ch[2], 4.4, 0.32);
        if (army === 'undead' && mood === 'calm') {
          if (bar % 4 === 0) note('chime', 0, 62, 6, 0.35);
          if (bar % 4 === 2) note('pad', 1, pick([69, 70, 65]), 3, 0.22);
        } else p.arp.forEach((k, i) => { if (i === 0 || random() < 0.72) note('lute', i / 2, tones[k], 3, (i % 4 === 0 ? 0.75 : 0.5) * rnd(0.8, 1)); });
      }
    } else if (mood === 'tension') {
      note('pad', 0, root, 4.4, 0.4);
      for (let i = 0; i < 8; i++) note('short', i / 2, root - (root > 45 ? 12 : 0) + (i % 4 === 3 ? 7 : 0), 0.45, i % 4 === 0 ? 0.6 : 0.36);
      for (const [b, v] of [[0, 0.7], [2.5, 0.4], [3, 0.55]]) note('frame', b, 0, 1, v);
      if (bar % 4 === 3) note('taiko', 3, 0, 1, 0.4);
    } else if (mood === 'surge') {
      const d = DRUMS[army] || DRUMS.human;
      for (const ins of ['taiko', 'frame', 'tick']) for (const [b, v] of d[ins]) if (!p.thin || ins !== 'taiko' || b === 0) note(ins, b, 0, 1, v * rnd(0.85, 1));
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
    get mood() { return restBars > 0 ? 'rest' : mood; },
    tick(t, want, army, warlord) {
      climb = null;
      if (want === 'off') { hit = false; mood = 'off'; part = null; next = null; restBars = 0; return; }
      if (next === null || next < t - 1) next = t + 0.12; // first bar, or the page was asleep
      if (t + AHEAD < next) return;
      if (want !== mood) { mood = want; part = null; parts = 0; restBars = 0; fresh = true; }
      if (restBars > 0) { restBars--; next += BAR; return; }
      // a match opens on the wind alone
      if (fresh && mood === 'calm') { fresh = false; restBars = 1; next += BAR; return; }
      fresh = false;
      if (!part) { part = compose(army, warlord); bar = 0; }
      if (hit) { hit = false; for (const ins of ['taiko', 'taiko', 'frame']) play(ins, 0, next, 1, 1); play('chime', 62, next, 6, 0.5); play('short', 38, next, 0.5, 1); }
      writeBar(next, army);
      next += BAR;
      if (++bar === 8) {
        part = null;
        parts++;
        if (mood === 'calm') restBars = 4 + Math.floor(random() * 5);
        else if (mood === 'tension') restBars = 3 + Math.floor(random() * 3); // an open breach can last minutes
        else if (mood === 'surge' && parts % 4 === 0) restBars = 2; // even a long assault takes a breath
        else if (mood === 'title' && parts % 4 === 0) restBars = 2;
      }
    },
  };
}
