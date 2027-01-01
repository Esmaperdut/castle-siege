// js/audio.js
// The game's one audio object: starts on the first key or click (browsers require it), renders
// the sound bank in a worker, remembers the player's volumes. What is heard: js/sound/engine.js.
// How each sound is made: js/sound/recipes.js.

import { createEngine, readGame, DEFAULTS } from './sound/engine.js';
import { loadRecordings, cutClips } from './sound/clips.js';

const LS_AUDIO = 'kr_audio';

function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const raw = JSON.parse(localStorage.getItem(LS_AUDIO) || '{}');
    for (const k of ['master', 'battle', 'alerts', 'music', 'scenery']) if (Number.isFinite(raw[k])) s[k] = Math.min(1, Math.max(0, raw[k]));
    for (const k of ['night', 'muted']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  } catch (e) { /* private mode or bad JSON */ }
  return s;
}

export function createAudio() {
  let engine = null;
  let ac = null;
  let failed = false;
  let paused = false;
  let sampleTimer = 0;
  let match = null; // { faction, warlord } of the latest one
  let side = 'human'; // whom the player leads, or has chosen on the title screen
  let place = null; // biome of its castle, or of the one chosen on the title screen
  const waiting = []; // sounds rendered before the first click
  const settings = loadSettings();

  const take = (m, own) => { const x = { ...m, own }; if (engine) engine.load(x); else waiting.push(x); };
  function renderHere(own) { // no module workers: render in small slices between frames
    Promise.all([import('./sound/recipes.js'), import('./sound/garrisonSounds.js'), loadRecordings()]).then(([{ bankJobs }, { sideJobs }, all]) => {
      const jobs = own ? sideJobs(own, cutClips(all)) : bankJobs(cutClips(all));
      const step = () => {
        const j = jobs.shift();
        if (!j || (own && own !== side)) return;
        take({ name: j.name, i: j.i, note: j.note, ...j.run() }, own);
        setTimeout(step, 4);
      };
      step();
    });
  }
  /** The whole bank, or what garrison `own` has of its own. */
  function render(own = null) {
    if (typeof Worker === 'undefined') return;
    try {
      const w = new Worker(new URL('./sound/bankWorker.js', import.meta.url), { type: 'module' });
      let any = false;
      w.onmessage = (e) => {
        any = true;
        if (own && own !== side) w.terminate(); // another was chosen meanwhile
        else if (e.data.ready) loadRecordings().then((all) => w.postMessage({ all, side: own }, all ? [all.buffer] : []));
        else if (e.data.done) w.terminate();
        else take(e.data, own);
      };
      w.onerror = () => { w.terminate(); if (!any) renderHere(own); };
    } catch (e) { renderHere(own); }
  }
  let bankStarted = false;
  function startBank() {
    if (bankStarted) return;
    bankStarted = true;
    render();
    if (side !== 'human') render(side);
  }
  const deferMobile = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (!deferMobile) startBank();
  /** Another garrison: its own sounds come in, the last one's go. */
  function lead(id = 'human') {
    if (id === side) return;
    if (engine) engine.unload();
    for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].own) waiting.splice(i, 1);
    side = id;
    if (id !== 'human' && bankStarted) render(id);
  }

  function ensure() {
    if (failed) return null;
    startBank();
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        engine = createEngine(ac, { settings });
        for (const m of waiting.splice(0)) engine.load(m);
        engine.setPlace(place);
        if (match) engine.reset(match.faction);
        engine.lead(match ? match.faction : 'human', match ? match.warlord : null, side);
      } catch (e) { failed = true; engine = null; return null; }
    }
    if (ac.state === 'suspended') ac.resume();
    // iOS Safari requires playing a silent buffer inside the first user gesture to open the audio hardware path.
    if (!ac._unlocked) {
      ac._unlocked = true;
      try {
        const b = ac.createBuffer(1, 1, 22050);
        const s = ac.createBufferSource();
        s.buffer = b;
        s.connect(ac.destination);
        s.start(0);
      } catch (e) { /* ignore */ }
    }
    return engine;
  }

  // a hidden page draws nothing, so the loops would drone on by themselves
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) { leftAt = Date.now(); ac.suspend(); return; }
    if (leftAt) engine.rested((Date.now() - leftAt) / 1000); // (its own clock stood still)
    leftAt = 0;
    ac.resume();
  });

  function set(patch) {
    Object.assign(settings, patch);
    if (engine) engine.set(patch);
    try { localStorage.setItem(LS_AUDIO, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  return {
    unlock() { ensure(); },
    set,
    get settings() { return { ...settings }; },
    get engine() { return engine; },
    toggleMute() { set({ muted: !settings.muted }); return settings.muted; },
    isMuted() { return settings.muted; },
    /** One sound on its own, clear even in the pause (volume sliders). */
    sample(name) {
      if (!ensure()) return;
      engine.setPaused(false); // music and scenery are simply heard clear for a moment
      if (name) engine.play(name);
      clearTimeout(sampleTimer);
      sampleTimer = setTimeout(() => engine.setPaused(paused), name ? 1200 : 2500);
    },
    uiClick() { if (ensure()) engine.play('uiClick'); },
    /** Something happened in the battle: { name, args, x, y }. */
    event(e) { if (engine) engine.event(e); },
    newMatch(faction, { biome = null, warlord = null, side: own = 'human' } = {}) {
      match = { faction, warlord };
      lead(own);
      place = biome;
      if (!engine) return;
      engine.reset(faction);
      engine.lead(faction, warlord, side);
      engine.setPlace(biome);
      engine.open();
    },
    /** The castle chosen on the title screen: its air is heard behind the theme. */
    setPlace(biome) { place = biome; if (engine) engine.setPlace(biome); },
    /** The garrison chosen on the title screen: it plays the theme its own way. */
    setSide(id) { lead(id); if (engine) engine.lead(match ? match.faction : 'human', match ? match.warlord : null, side); },
    /** An army or a warlord picked on the title screen: a few notes of him. */
    motif(who) { if (engine) engine.motif(who); },
    /** What was heard in the last seconds, or null if there is no sound yet. */
    recent() { return engine ? engine.recent() : null; },
    /** Once a drawn frame. */
    frame(game, { paused: p = false, speed = 1 } = {}) {
      if (!engine) return;
      if (p !== paused) { paused = p; engine.setPaused(p); }
      engine.frame(game ? readGame(game) : null, { paused: p, speed, scene: 'title' });
    },
  };
}

export const audio = createAudio();
