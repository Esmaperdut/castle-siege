// js/sound/dsp.js
// Offline sound synthesis on plain arrays: no Web Audio, no DOM, so the same code renders the
// game's sounds in a worker, on the listening page and in Node (tests/sound-check.mjs).
// Every sound is rendered once, up front; playing one afterwards costs a buffer source.

export const SR = 44100;
const TAU = Math.PI * 2;

/** Seeded random source: the sound bank comes out identical on every load. */
export function rand(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.in = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

export const buf = (sec) => new Float32Array(Math.ceil(sec * SR));

/** A struck body: decaying partials [freq, amplitude, decay time constant s]. */
export function modal(o, t, modes, gain = 1) {
  const s0 = Math.max(0, Math.round(t * SR));
  for (const [f, a, d] of modes) {
    if (f > SR * 0.45 || f < 15) continue;
    const w = TAU * f / SR;
    const r = Math.exp(-1 / (d * SR));
    const c = 2 * Math.cos(w) * r;
    const r2 = r * r;
    const n = Math.min(o.length - s0, Math.ceil(d * 7 * SR));
    let y2 = 0;
    let y1 = a * gain * r * Math.sin(w);
    for (let i = 1; i < n; i++) {
      o[s0 + i] += y1;
      const y = c * y1 - r2 * y2;
      y2 = y1;
      y1 = y;
    }
  }
}

/** Filtered noise burst; the filter can sweep f0 -> f1. type: lp | bp | hp. */
export function noise(o, t, r, { dur = 0.1, gain = 1, type = 'bp', f0 = 1000, f1 = f0, q = 0.8, att = 0.001, pow = 1 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  const k = 1 / q;
  let ic1 = 0;
  let ic2 = 0;
  let g = 0;
  const step = Math.log(f1 / f0);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 15) === 0) g = Math.tan(Math.PI * Math.min(SR * 0.45, f0 * Math.exp(step * u)) / SR);
    const x = r() * 2 - 1;
    const a1 = 1 / (1 + g * (g + k));
    const v1 = a1 * (ic1 + g * (x - ic2));
    const v2 = ic2 + g * v1;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const y = type === 'lp' ? v2 : type === 'hp' ? x - k * v1 - v2 : v1 * k;
    const sec = i / SR;
    const env = (sec < att ? sec / att : 1) * Math.exp(-6.9 * Math.pow(u, pow)) * Math.min(1, (n - i) / 200);
    o[s0 + i] += y * env * gain;
  }
}

/** Low body of a blow: a sine that drops in pitch; drive adds harmonics small speakers can play. */
export function thump(o, t, { f0 = 120, f1 = 50, drop = 0.04, dur = 0.3, gain = 1, drive = 1.5, att = 0.002 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  let ph = 0;
  const norm = 1 / Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const sec = i / SR;
    ph += TAU * (f1 + (f0 - f1) * Math.exp(-sec / drop)) / SR;
    const env = (sec < att ? sec / att : 1) * Math.exp(-5.5 * i / n) * Math.min(1, (n - i) / 300);
    o[s0 + i] += Math.tanh(Math.sin(ph) * drive * (0.35 + 0.65 * env)) * norm * env * gain;
  }
}

/** Plucked / released string (Karplus-Strong). */
export function pluck(o, t, r, { f = 110, dur = 0.3, gain = 1, bright = 0.5, damp = 0.99 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  const len = Math.max(2, Math.round(SR / f));
  const line = new Float32Array(len);
  let lp = 0;
  for (let i = 0; i < len; i++) { lp += (r() * 2 - 1 - lp) * bright; line[i] = lp; }
  let p = 0;
  for (let i = 0; i < n; i++) {
    const q = p + 1 === len ? 0 : p + 1;
    const y = line[p];
    line[p] = (y + line[q]) * 0.5 * damp;
    p = q;
    o[s0 + i] += y * gain * Math.min(1, (n - i) / 400);
  }
}

/** Falling pieces: many small knocks thinning out over dur. */
export function debris(o, t, r, { dur = 1, n = 40, lo = 300, hi = 1800, gain = 1, d = 0.012, grit = 0.5, skew = 1.8 }) {
  for (let i = 0; i < n; i++) {
    const u = Math.pow(r(), skew);
    const at = t + u * dur;
    const f = lo * Math.pow(hi / lo, r());
    const a = gain * (0.3 + 0.7 * r()) * (1 - 0.65 * u);
    modal(o, at, [[f, a, d * r.in(0.6, 1.6)], [f * r.in(1.5, 1.9), a * 0.5, d * 0.7]]);
    if (grit) noise(o, at, r, { dur: 0.018, gain: a * grit, f0: f * 1.4, q: 0.7 });
  }
}

/** A group of brass players: brightness follows loudness, as in a real horn. */
export function brass(o, t, r, { f = 146.8, to = null, dur = 1, gain = 1, bright = 0.5, players = 3, att = 0.09, rel = 0.22, growl = 0, formant = 620 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  const N = 24;
  for (let p = 0; p < players; p++) {
    const det = Math.pow(2, r.in(-7, 7) / 1200);
    const vibR = r.in(4.6, 5.6);
    const vibP = r() * TAU;
    const late = r.in(0, 0.03);
    const amp = [];
    for (let k = 1; k <= N; k++) {
      const fk = f * k;
      // body of the horn (a broad formant) over a falling series
      amp.push(Math.pow(k, -0.75) * (0.35 + Math.exp(-Math.pow(Math.log2(fk / formant), 2) * 0.9)));
    }
    let ph = r() * TAU;
    let wob = 0;
    for (let i = 0; i < n; i++) {
      const sec = i / SR - late;
      if (sec < 0) continue;
      const left = (n - i) / SR;
      const env = Math.min(1, sec / att) * Math.min(1, left / rel);
      const e = env * env * (3 - 2 * env);
      wob += (r() * 2 - 1 - wob) * 0.0008;
      const scoop = 1 - 0.05 * Math.exp(-sec / 0.05);
      const glide = to ? Math.pow(to / f, Math.min(1, sec / dur)) : 1;
      const vib = 1 + 0.0035 * Math.min(1, sec / 0.5) * Math.sin(TAU * vibR * sec + vibP) + wob * 0.05;
      ph += TAU * f * det * scoop * glide * vib / SR;
      const cut = 1.5 + bright * 14 * e;
      let y = 0;
      // sum of harmonics by Chebyshev recursion: sin(kx) from sin((k-1)x)
      const c2 = 2 * Math.cos(ph);
      let sm = 0;
      let s = Math.sin(ph);
      for (let k = 1; k <= N; k++) {
        const roll = k < cut ? 1 : Math.exp(-(k - cut) * 0.55);
        if (roll < 0.01) break;
        y += s * amp[k - 1] * roll;
        const nx = c2 * s - sm;
        sm = s;
        s = nx;
      }
      const g = growl ? 1 - growl * (0.5 + 0.5 * Math.sin(ph * 0.5)) : 1;
      o[s0 + i] += y * e * g * gain / players;
    }
  }
}

/** A throat: buzzing source through formants. pitch/level curves are [time 0..1, value] points. */
export function voice(o, t, r, { dur = 0.5, pitch = [[0, 110], [1, 80]], formants = [[500, 1, 6], [900, 0.6, 8], [2400, 0.25, 10]], gain = 1, breath = 0.15, rough = 0.2, att = 0.04, rel = 0.15, throats = 1 }) {
  const s0 = Math.round(t * SR);
  const n = Math.min(o.length - s0, Math.ceil(dur * SR));
  const at = (pts, u) => {
    for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const a = pts[i - 1]; const b = pts[i]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0] || 1); }
    return pts[pts.length - 1][1];
  };
  for (let v = 0; v < throats; v++) {
    const det = throats > 1 ? Math.pow(2, r.in(-0.05, 0.05)) : 1;
    const late = throats > 1 ? r.in(0, 0.06) : 0;
    const flt = formants.map(([f, a, q]) => ({ g: Math.tan(Math.PI * f * (throats > 1 ? r.in(0.95, 1.05) : 1) / SR), k: 1 / q, a, x: 0, y: 0 }));
    let ph = 0;
    let jit = 0;
    let shim = 0;
    let sub = 0;
    for (let i = 0; i < n; i++) {
      const sec = i / SR - late;
      if (sec < 0) continue;
      const u = i / n;
      jit += (r() * 2 - 1 - jit) * 0.004;
      shim += (r() * 2 - 1 - shim) * 0.01;
      ph += at(pitch, u) * det * (1 + jit * rough * 1.6) / SR;
      if (ph >= 1) { ph -= 1; sub ^= 1; }
      // a glottal pulse: slow opening, quick closing; every second one weaker = roughness
      const pulse = (ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) : 0) - 0.38;
      const src = pulse * (sub ? 1 : 1 - rough * 0.7) * (1 + shim * rough * 4) + (r() * 2 - 1) * breath;
      let y = 0;
      for (const b of flt) {
        const a1 = 1 / (1 + b.g * (b.g + b.k));
        const v1 = a1 * (b.x + b.g * (src - b.y));
        const v2 = b.y + b.g * v1;
        b.x = 2 * v1 - b.x;
        b.y = 2 * v2 - b.y;
        y += v1 * b.k * b.a;
      }
      const env = Math.min(1, sec / att) * Math.min(1, (n - i) / SR / rel);
      o[s0 + i] += y * env * gain / Math.sqrt(throats);
    }
  }
}

/** A recorded clip, played at `rate`: below 1 is a bigger, deeper throat, above 1 a smaller one. */
export function clip(o, t, x, sr, { rate = 1, gain = 1, dur = Infinity, rel = 0.05 } = {}) {
  const s0 = Math.round(t * SR);
  const step = sr / SR * rate;
  const n = Math.min(o.length - s0, Math.floor((x.length - 3) / step), dur * SR);
  for (let i = 0; i < n; i++) {
    const p = i * step;
    const j = Math.floor(p);
    const f = p - j;
    const a = x[j - 1] || 0; const b = x[j]; const c = x[j + 1]; const d = x[j + 2];
    const y = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    o[s0 + i] += y * gain * Math.min(1, (n - i) / SR / rel);
  }
}

/** Church bell (hum, prime, minor third, fifth, octave...). */
export function bell(o, t, f, gain = 1, d = 1.2) {
  modal(o, t, [[f * 0.5, 0.5, d * 1.4], [f, 0.8, d], [f * 1.003, 0.35, d], [f * 1.19, 0.55, d * 0.8], [f * 1.5, 0.3, d * 0.6],
    [f * 2, 0.75, d * 0.55], [f * 2.51, 0.25, d * 0.3], [f * 3.01, 0.22, d * 0.24], [f * 4.1, 0.14, d * 0.14]], gain);
}

/** Skin drum. */
export function drum(o, t, r, { f = 70, gain = 1, d = 0.22, slap = 0.4 }) {
  thump(o, t, { f0: f * 1.9, f1: f, drop: 0.025, dur: d * 3.2, gain, drive: 2.2 });
  modal(o, t, [[f * 1.59, 0.35, d * 0.5], [f * 2.14, 0.25, d * 0.4], [f * 2.65, 0.18, d * 0.3], [f * 3.6, 0.1, d * 0.2]], gain);
  noise(o, t, r, { dur: 0.05, gain: gain * slap, f0: 900, f1: 350, q: 0.7 });
}

/** Dry friction: a hinge or a strained beam. */
export function creak(o, t, r, { dur = 0.8, rate = [28, 60], modes = [420, 900, 1500], gain = 1, d = 0.012 }) {
  let at = 0;
  while (at < dur) {
    const u = at / dur;
    const a = gain * Math.sin(Math.PI * Math.min(1, u * 1.05)) * r.in(0.5, 1);
    modal(o, t + at, modes.map((f, i) => [f * (1 + 0.08 * Math.sin(u * 5 + i)), a / (i + 1), d]));
    at += 1 / (rate[0] + (rate[1] - rate[0]) * u) * r.in(0.8, 1.25);
  }
}

// ---------------------------------------------------------------- finishing and measuring
function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}
export function filt(x, type, f, q = 0.707) {
  const w = TAU * Math.min(f, SR * 0.45) / SR;
  const al = Math.sin(w) / (2 * q);
  const c = Math.cos(w);
  const a0 = 1 + al;
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  return biquad(x, b[0] / a0, b[1] / a0, b[2] / a0, -2 * c / a0, (1 - al) / a0);
}

/** Loudness weighting of ITU-R BS.1770 (what LUFS meters use), for any sample rate. */
export function kWeight(x, sr = SR) {
  let f0 = 1681.974450955533; let G = 3.999843853973347; let Q = 0.7071752369554196;
  let K = Math.tan(Math.PI * f0 / sr);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const y = biquad(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan(Math.PI * f0 / sr);
  a0 = 1 + K / Q + K * K;
  return biquad(y, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
}

/** Loudest 100 ms of a sound, in dB (K-weighted): what the bank levels sounds by. */
export function punch(x, sr = SR) {
  const y = kWeight(x, sr);
  const w = Math.round(0.1 * sr);
  let sum = 0;
  let best = 1e-12;
  for (let i = 0; i < y.length; i++) {
    sum += y[i] * y[i];
    if (i >= w) sum -= y[i - w] * y[i - w];
    if (sum > best) best = sum;
  }
  return -0.691 + 10 * Math.log10(best / w);
}

/** Half the sample rate, half the memory: for sounds with nothing above 8 kHz to lose. */
const HALF = Array.from({ length: 47 }, (_, i) => { const t = i - 23; const w = 0.42 + 0.5 * Math.cos(Math.PI * t / 24) + 0.08 * Math.cos(TAU * t / 24); return w * (t ? Math.sin(TAU * 0.225 * t) / (Math.PI * t) : 0.45); });
export function half(x) {
  const y = new Float32Array(x.length >> 1);
  for (let i = 0; i < y.length; i++) { let s = 0; const c = i * 2 - 23; for (let k = 0; k < 47; k++) { const j = c + k; if (j >= 0 && j < x.length) s += HALF[k] * x[j]; } y[i] = s; }
  return y;
}

/** Cleans a rendered sound and sets it to `lvl` dB; peaks are rounded off, never clipped. */
export function finish(x, { lvl = -24, lp = 0, fade = 0.03 } = {}) {
  let y = filt(x, 'hp', 28);
  if (lp) y = filt(y, 'lp', lp);
  const nf = Math.min(y.length, Math.round(fade * SR));
  for (let i = 0; i < nf; i++) y[y.length - 1 - i] *= i / nf;
  const g = Math.pow(10, (lvl - punch(y)) / 20);
  for (let i = 0; i < y.length; i++) {
    const v = y[i] * g;
    const a = Math.abs(v);
    y[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  return y;
}
