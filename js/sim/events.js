// js/sim/events.js
// Lightweight publish/subscribe bus decoupling simulation logic from audio,
// UI notifications, and telemetry. Headless runs emit with zero side effects.

export function createEventBus() {
  const listeners = new Map();

  return {
    on(type, fn) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
      return () => set.delete(fn);
    },

    emit(type, payload) {
      const set = listeners.get(type);
      if (set) {
        for (const fn of set) fn(payload);
      }
      const any = listeners.get('*');
      if (any) {
        for (const fn of any) fn(type, payload);
      }
    },

    clear() {
      listeners.clear();
    },
  };
}

/**
 * Connects a game instance's simulation events to the Web Audio synth.
 * Keeping this binding outside the sim keeps headless audits silent and pure.
 */
export function attachAudio(game, audio) {
  return game.events.on('sfx', (e) => {
    if (!e || !e.name) return;
    const fn = audio[e.name];
    if (typeof fn === 'function') {
      if (e.args) fn(...e.args);
      else fn();
    }
  });
}
