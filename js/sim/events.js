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
 * Connects a game instance's sound events to the audio engine.
 * Keeping this binding outside the sim keeps headless audits silent and pure.
 */
export function attachAudio(game, audio) {
  audio.newMatch(game.faction, { biome: game.castle.biome, warlord: game.directorId, side: game.defenderRace });
  game.events.on('bark', (b) => audio.event({ name: 'bark', args: [b.mood, game.directorId] }));
  return game.events.on('sfx', (e) => audio.event(e));
}
