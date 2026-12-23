// tests/classic-audio.js
// The game's sound up to December 2026, kept only so tests/sound-lab.html can play old against new.
// 100% procedural Web Audio synthesis for KEEP & RAMPART.
// No audio files, no CDNs. Context is created lazily on the first user gesture.

export function createClassic({ ctx = null, clock = null } = {}) { // ctx + clock: rendering offline
  let ac = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  const lastPlay = Object.create(null);

  function ensure() {
    if (muted) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ac = ctx || new AC();
      } catch (e) {
        return null;
      }
      master = ac.createGain();
      master.gain.value = 0.5;
      master.connect(ac.destination);
    }
    if (!clock && ac.state === 'suspended' && ac.resume) ac.resume();
    return ac;
  }

  function throttle(key, minMs) {
    const t = clock ? clock.t * 1000 : performance.now();
    if (lastPlay[key] !== undefined && t - lastPlay[key] < minMs) return false;
    lastPlay[key] = t;
    return true;
  }

  function getNoise() {
    if (!noiseBuf) {
      const len = Math.floor(ac.sampleRate * 1.2);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  function tone(o) {
    if (!ensure()) return;
    const {
      freq = 440, type = 'sine', dur = 0.2, gain = 0.18, attack = 0.006,
      slideTo = null, delay = 0, filter = null, detune = 0,
    } = o;
    const t0 = (clock ? clock.t : ac.currentTime) + delay;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    let node = osc;
    if (filter) {
      const f = ac.createBiquadFilter();
      f.type = filter.type || 'lowpass';
      f.frequency.setValueAtTime(filter.freq || 1400, t0);
      if (filter.sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, filter.sweepTo), t0 + dur);
      f.Q.value = filter.q || 1;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(o) {
    if (!ensure()) return;
    const {
      dur = 0.2, gain = 0.16, type = 'bandpass', freq = 1200, q = 1,
      sweepTo = null, delay = 0, attack = 0.004, rate = 1,
    } = o;
    const t0 = (clock ? clock.t : ac.currentTime) + delay;
    const src = ac.createBufferSource();
    src.buffer = getNoise();
    src.loop = true;
    src.playbackRate.value = rate;

    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
    f.Q.value = q;

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
  }

  // ------------------------------------------------------------ public sounds
  const api = {
    unlock() { ensure(); },

    setMuted(m) {
      muted = !!m;
      if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.5, ac.currentTime, 0.02);
    },
    toggleMute() { api.setMuted(!muted); return muted; },
    isMuted() { return muted; },

    uiClick() {
      if (!throttle('ui', 40)) return;
      tone({ freq: 620, type: 'triangle', dur: 0.07, gain: 0.10, slideTo: 880 });
    },

    // Brass war horn (surge telegraph / launch)
    horn(big = false) {
      if (!throttle('horn', 120)) return;
      const base = big ? 116 : 146;
      const dur = big ? 1.5 : 1.0;
      tone({ freq: base, type: 'sawtooth', dur, gain: big ? 0.20 : 0.15, attack: 0.09, filter: { type: 'lowpass', freq: 620, sweepTo: 1500, q: 1.2 } });
      tone({ freq: base * 1.5, type: 'sawtooth', dur: dur * 0.92, gain: big ? 0.13 : 0.09, attack: 0.1, detune: 7, filter: { type: 'lowpass', freq: 900, q: 1 } });
      tone({ freq: base * 0.5, type: 'sine', dur, gain: 0.14, attack: 0.12 });
      if (big) {
        tone({ freq: base * 2, type: 'sawtooth', dur: dur * 0.6, gain: 0.07, attack: 0.2, delay: 0.18, filter: { type: 'lowpass', freq: 1600 } });
        noise({ dur: 0.5, gain: 0.05, type: 'lowpass', freq: 200, delay: 0.02 });
      }
    },

    bowTwang() {
      if (!throttle('bow', 45)) return;
      tone({ freq: 330, type: 'triangle', dur: 0.13, gain: 0.10, slideTo: 150, filter: { type: 'highpass', freq: 220 } });
      noise({ dur: 0.07, gain: 0.05, type: 'highpass', freq: 2600 });
    },

    crossbowSnap() {
      if (!throttle('xbow', 45)) return;
      tone({ freq: 700, type: 'square', dur: 0.075, gain: 0.085, slideTo: 130 });
      noise({ dur: 0.05, gain: 0.07, type: 'bandpass', freq: 3200, q: 2 });
    },

    clang(heavy = false) {
      if (!throttle('clang', 38)) return;
      const f = heavy ? 620 : 900;
      tone({ freq: f, type: 'square', dur: heavy ? 0.16 : 0.1, gain: 0.075, slideTo: f * 0.6, filter: { type: 'bandpass', freq: f * 1.6, q: 3 } });
      tone({ freq: f * 1.51, type: 'triangle', dur: heavy ? 0.13 : 0.08, gain: 0.05 });
      noise({ dur: heavy ? 0.12 : 0.07, gain: 0.06, type: 'highpass', freq: 3400 });
    },

    axeHit() {
      if (!throttle('axe', 40)) return;
      tone({ freq: 190, type: 'square', dur: 0.12, gain: 0.09, slideTo: 90, filter: { type: 'lowpass', freq: 1200 } });
      noise({ dur: 0.1, gain: 0.07, type: 'bandpass', freq: 1800, q: 1.4 });
    },

    oilHiss() {
      if (!throttle('hiss', 90)) return;
      noise({ dur: 0.55, gain: 0.10, type: 'bandpass', freq: 5200, sweepTo: 900, q: 0.8 });
    },

    oilSplash() {
      if (!throttle('splash', 70)) return;
      noise({ dur: 0.34, gain: 0.13, type: 'lowpass', freq: 2400, sweepTo: 380 });
      tone({ freq: 150, type: 'sine', dur: 0.2, gain: 0.10, slideTo: 60 });
    },

    hammerTap() {
      if (!throttle('hammer', 70)) return;
      tone({ freq: 300, type: 'square', dur: 0.05, gain: 0.055, slideTo: 170 });
      noise({ dur: 0.05, gain: 0.05, type: 'bandpass', freq: 2400, q: 2.5 });
    },

    ramImpact() {
      if (!throttle('ram', 60)) return;
      tone({ freq: 105, type: 'sine', dur: 0.34, gain: 0.24, slideTo: 42 });
      tone({ freq: 62, type: 'triangle', dur: 0.28, gain: 0.16, slideTo: 34 });
      noise({ dur: 0.24, gain: 0.13, type: 'lowpass', freq: 900, sweepTo: 180 });
    },

    stoneCrumble() {
      if (!throttle('crumble', 110)) return;
      noise({ dur: 0.5, gain: 0.09, type: 'lowpass', freq: 1500, sweepTo: 260 });
      tone({ freq: 88, type: 'sine', dur: 0.3, gain: 0.09, slideTo: 48 });
    },

    breach() {
      api.stoneCrumble();
      tone({ freq: 70, type: 'sine', dur: 0.85, gain: 0.26, slideTo: 32 });
      noise({ dur: 0.8, gain: 0.14, type: 'lowpass', freq: 700, sweepTo: 120 });
    },

    woodCrack() {
      if (!throttle('wood', 70)) return;
      noise({ dur: 0.16, gain: 0.10, type: 'bandpass', freq: 1500, sweepTo: 500, q: 1.6 });
      tone({ freq: 240, type: 'triangle', dur: 0.1, gain: 0.06, slideTo: 110 });
    },

    coin() {
      if (!throttle('coin', 55)) return;
      tone({ freq: 1046, type: 'triangle', dur: 0.07, gain: 0.055 });
      tone({ freq: 1568, type: 'triangle', dur: 0.09, gain: 0.045, delay: 0.05 });
    },

    beacon() {
      tone({ freq: 660, type: 'sine', dur: 0.16, gain: 0.10 });
      tone({ freq: 990, type: 'sine', dur: 0.22, gain: 0.08, delay: 0.07 });
      tone({ freq: 1320, type: 'sine', dur: 0.26, gain: 0.05, delay: 0.14 });
    },

    recruit() {
      tone({ freq: 392, type: 'triangle', dur: 0.12, gain: 0.09 });
      tone({ freq: 587, type: 'triangle', dur: 0.16, gain: 0.08, delay: 0.09 });
    },

    error() {
      if (!throttle('err', 180)) return;
      tone({ freq: 165, type: 'square', dur: 0.16, gain: 0.075, slideTo: 110, filter: { type: 'lowpass', freq: 900 } });
    },

    unitDeath() {
      if (!throttle('death', 90)) return;
      tone({ freq: 260, type: 'sawtooth', dur: 0.3, gain: 0.06, slideTo: 90, filter: { type: 'lowpass', freq: 1100 } });
    },

    // ---- Undead Host voices
    boneRattle() {
      if (!throttle('bones', 140)) return;
      for (let i = 0; i < 4; i++) {
        noise({ dur: 0.05, gain: 0.07, type: 'bandpass', freq: 2600 + i * 500, q: 6, delay: i * 0.045 });
      }
      tone({ freq: 620, type: 'square', dur: 0.06, gain: 0.03, delay: 0.02, filter: { type: 'bandpass', freq: 900, q: 4 } });
    },

    graveMoan() {
      if (!throttle('moan', 600)) return;
      tone({ freq: 110, type: 'sawtooth', dur: 1.1, gain: 0.09, attack: 0.25, slideTo: 82, filter: { type: 'lowpass', freq: 420, q: 5 } });
      tone({ freq: 164, type: 'triangle', dur: 1.0, gain: 0.05, attack: 0.3, detune: 25, slideTo: 120 });
      noise({ dur: 0.9, gain: 0.04, type: 'bandpass', freq: 500, sweepTo: 200, q: 1.5 });
    },

    hollowToll() {
      if (!throttle('toll', 1200)) return;
      [0, 0.9].forEach((d) => {
        tone({ freq: 98, type: 'sine', dur: 1.6, gain: 0.16, delay: d, slideTo: 96 });
        tone({ freq: 233, type: 'sine', dur: 1.2, gain: 0.06, delay: d });
        tone({ freq: 311, type: 'triangle', dur: 0.9, gain: 0.04, delay: d, detune: 12 });
      });
    },

    // ---- Ork Horde voices
    orkRoar(big = false) {
      if (!throttle('orkRoar', 400)) return;
      const dur = big ? 1.3 : 0.75;
      tone({ freq: big ? 82 : 98, type: 'sawtooth', dur, gain: 0.2, attack: 0.05, slideTo: big ? 58 : 72, filter: { type: 'lowpass', freq: 520, sweepTo: 260, q: 4 } });
      tone({ freq: big ? 124 : 147, type: 'square', dur: dur * 0.9, gain: 0.07, attack: 0.08, detune: 18, filter: { type: 'bandpass', freq: 380, q: 2 } });
      noise({ dur: dur * 0.85, gain: 0.08, type: 'bandpass', freq: 260, sweepTo: 140, q: 1.6 });
    },

    gobShriek() {
      if (!throttle('gob', 260)) return;
      tone({ freq: 1250, type: 'square', dur: 0.14, gain: 0.05, slideTo: 1750, filter: { type: 'bandpass', freq: 1500, q: 3 } });
      tone({ freq: 1400, type: 'sawtooth', dur: 0.12, gain: 0.04, slideTo: 900, delay: 0.12, filter: { type: 'bandpass', freq: 1300, q: 3 } });
    },

    orkSmash() {
      if (!throttle('orkSmash', 60)) return;
      tone({ freq: 92, type: 'sine', dur: 0.28, gain: 0.2, slideTo: 45 });
      noise({ dur: 0.18, gain: 0.1, type: 'lowpass', freq: 700, sweepTo: 160 });
    },

    giantStomp() {
      if (!throttle('stomp', 150)) return;
      tone({ freq: 58, type: 'sine', dur: 0.5, gain: 0.3, slideTo: 30 });
      tone({ freq: 40, type: 'triangle', dur: 0.4, gain: 0.18, slideTo: 26 });
      noise({ dur: 0.35, gain: 0.12, type: 'lowpass', freq: 500, sweepTo: 90 });
    },

    giantFall() {
      tone({ freq: 70, type: 'sine', dur: 1.1, gain: 0.32, slideTo: 24 });
      noise({ dur: 1.0, gain: 0.16, type: 'lowpass', freq: 900, sweepTo: 80 });
      noise({ dur: 0.4, gain: 0.08, type: 'bandpass', freq: 1400, sweepTo: 400, q: 1.2, delay: 0.05 });
    },

    shamanZap() {
      if (!throttle('zap', 90)) return;
      tone({ freq: 380, type: 'sine', dur: 0.32, gain: 0.08, slideTo: 1100 });
      tone({ freq: 570, type: 'triangle', dur: 0.26, gain: 0.05, slideTo: 1500, detune: 20 });
    },

    greenBurst() {
      if (!throttle('gburst', 80)) return;
      tone({ freq: 900, type: 'sine', dur: 0.22, gain: 0.07, slideTo: 260 });
      noise({ dur: 0.2, gain: 0.07, type: 'bandpass', freq: 2200, sweepTo: 700, q: 1.4 });
    },

    shamanChant() {
      if (!throttle('chant', 900)) return;
      [196, 233, 196, 175].forEach((f, i) => {
        tone({ freq: f, type: 'sawtooth', dur: 0.22, gain: 0.07, delay: i * 0.16, filter: { type: 'lowpass', freq: 700, q: 3 } });
      });
    },

    keepHit() {
      if (!throttle('keep', 120)) return;
      tone({ freq: 130, type: 'sine', dur: 0.22, gain: 0.14, slideTo: 70 });
      noise({ dur: 0.18, gain: 0.07, type: 'lowpass', freq: 800 });
    },

    victory() {
      const notes = [392, 523, 659, 784, 1046];
      notes.forEach((f, i) => {
        tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.13, delay: i * 0.16, filter: { type: 'lowpass', freq: 3200 } });
        tone({ freq: f * 2, type: 'sine', dur: 0.35, gain: 0.05, delay: i * 0.16 });
      });
      tone({ freq: 196, type: 'sawtooth', dur: 1.6, gain: 0.09, delay: 0.6, filter: { type: 'lowpass', freq: 900 } });
    },

    defeat() {
      const notes = [392, 349, 311, 262, 196];
      notes.forEach((f, i) => {
        tone({ freq: f, type: 'sawtooth', dur: 0.7, gain: 0.11, delay: i * 0.24, filter: { type: 'lowpass', freq: 1100, sweepTo: 500 } });
      });
      noise({ dur: 1.6, gain: 0.07, type: 'lowpass', freq: 400, delay: 0.4 });
    },
  };

  return api;
}
