// Renders battles offline with the old or the new sound engine, for tests/sound-lab.html and
// tests/sound-check.mjs. Battles are real recorded ones (tests/sound-battles.json).
import { createEngine } from '../js/sound/engine.js';
import { loadRecordings } from '../js/sound/clips.js';
import { kWeight } from '../js/sound/dsp.js';
import { createClassic } from './classic-audio.js';

export const RATE = 44100;

/** The sound bank, or what one garrison has of its own, rendered once in the game's own worker; with the recordings or all generated. */
const banks = {};
export function bank(recorded = true, side = null) {
  const key = `${recorded} ${side}`;
  banks[key] ||= new Promise((ok, no) => {
    const out = [];
    const w = new Worker(new URL('../js/sound/bankWorker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { if (e.data.ready) (recorded ? loadRecordings() : Promise.resolve(null)).then((all) => w.postMessage({ all, side }, all ? [all.buffer] : [])); else if (e.data.done) { w.terminate(); ok(out); } else out.push(e.data); };
    w.onerror = no;
  });
  return banks[key];
}

/** What the old game played for each of today's events. */
export function oldCalls(e) {
  const a = e.args || [];
  switch (e.name) {
    case 'commanderHit': return [['clang', false]];
    case 'recruit': return [['recruit'], ['beacon']];
    case 'commanderBack': return [['beacon']];
    case 'defenderDeath': case 'commanderDown': return [['unitDeath']];
    case 'engineDown': case 'ladderHook': case 'bridgeDrop': return [['woodCrack']];
    case 'keepFallen': return [['breach']];
    case 'breachClosed': return [['stoneCrumble']];
    case 'surgeWarn': case 'rout': return [['horn', false]];
    case 'surgeLaunch': return [['horn', true]];
    case 'gateShut': case 'caveIn': return [['ramImpact']];
    case 'gateOpen': return [['axeHit']];
    case 'commanderHurt': case 'wallCritical': case 'wallSaved': case 'heartbeat': case 'bark': case 'tunnelDig': case 'caveInStart': case 'caveInStopped': case 'finalAssault': case 'engineSeen': case 'callHere': case 'callNo': case 'callWhoa': case 'callGlad':
    case 'warlordPower': case 'takeWing': case 'landing': case 'shotDown': case 'blessing': case 'crowdRuns': case 'cannonShot': case 'blast': case 'bombBurst': case 'gunShot': case 'kegFuse': return []; // were silent, or not in the game
    default: return [[e.name, ...a]];
  }
}
export const ALARMS = new Set(['surgeWarn', 'surgeLaunch', 'finalAssault', 'caveInStart', 'breach', 'keepFallen', 'commanderDown', 'warlordPower', 'rout', 'defeat', 'victory', 'rentCalled', 'rentLast', 'rentRefused', 'glassSet', 'sandLow', 'rampPlanned', 'rampNear']);

// same luck every time, so a clip sounds the same on every load
function luck() { let s = 12345; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** which: 'old' | 'new'. only: 'alarms' | 'rest' renders one side of the mix. speed: game speed. */
export async function renderBattle(b, which, { only = null, settings = {}, speed = 1, sr = RATE, age = 0 } = {}) {
  const sec = b.sec / speed + 2;
  const ctx = new OfflineAudioContext(2, Math.ceil(sec * sr), sr);
  const clock = { t: 0 };
  const evs = b.ev;
  let i = 0;
  let k = 0;
  let engine = null;
  let old = null;
  if (which === 'new') {
    engine = createEngine(ctx, { clock, random: luck(), settings: { master: 0.8, ...settings, ...(only === 'alarms' ? { battle: 0, music: 0, scenery: 0 } : only === 'rest' ? { alerts: 0 } : {}) } });
    for (const m of await bank()) engine.load(m);
    if (b.side) for (const m of await bank(true, b.side)) engine.load(m);
    engine.age(age);
    engine.reset(b.faction);
    engine.lead(b.faction, b.warlord, b.side);
    engine.setPlace(b.biome);
  } else old = createClassic({ ctx, clock });
  let st = null;
  for (let f = 0; f < b.sec / speed * 60; f++) {
    clock.t = f / 60;
    const t = clock.t * speed;
    while (k < b.st.length && b.st[k].t <= t) st = b.st[k++];
    while (i < evs.length && evs[i].t <= t) {
      const e = evs[i++];
      if (engine) engine.event({ ...e });
      else if (!only || (only === 'alarms') === ALARMS.has(e.name)) for (const [name, ...args] of oldCalls(e)) if (old[name]) old[name](...args);
    }
    if (engine) engine.frame(st, { speed });
  }
  const out = await ctx.startRendering();
  out.heard = engine && engine.heard;
  return out;
}

/** Integrated loudness (LUFS, gated), its spread in 400 ms blocks, and the peak. */
export function measure(buf, from = 0, to = buf.duration) {
  const sr = buf.sampleRate;
  const a = Math.floor(from * sr);
  const z = Math.min(buf.length, Math.floor(to * sr));
  const ch = [0, 1].map((c) => buf.getChannelData(Math.min(c, buf.numberOfChannels - 1)).slice(a, z));
  let peak = 0;
  for (const c of ch) for (const v of c) peak = Math.max(peak, Math.abs(v));
  const kw = ch.map((c) => kWeight(c, sr));
  const hop = Math.round(sr * 0.1);
  const win = hop * 4;
  const pw = [];
  for (let s = 0; s + win <= kw[0].length; s += hop) {
    let e = 0;
    for (const c of kw) for (let i = s; i < s + win; i++) e += c[i] * c[i];
    pw.push(e / win);
  }
  const L = (p) => -0.691 + 10 * Math.log10(Math.max(p, 1e-12));
  const mean = (x) => x.reduce((s, v) => s + v, 0) / (x.length || 1);
  const g1 = pw.filter((p) => L(p) > -70);
  const g2 = g1.filter((p) => L(p) > L(mean(g1)) - 10);
  const s = pw.map(L).sort((x, y) => x - y);
  const at = (q) => s[Math.floor(q * (s.length - 1))] ?? -120;
  return { lufs: L(mean(g2)), peak: 20 * Math.log10(peak || 1e-6), p10: at(0.1), p50: at(0.5), p95: at(0.95), blocks: pw.map(L) };
}
