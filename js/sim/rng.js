// js/sim/rng.js
// Deterministic per-match PRNG (mulberry32) so simulations, replays, and
// automated audits are reproducible and independent of Math.random().

export function createRng(seed = 1) {
  let a = (seed >>> 0) || 1;

  function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    /** Its whole state (a match's fingerprint includes it). */
    state() { return a; },
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(list) {
      if (!list || !list.length) return undefined;
      return list[Math.floor(next() * list.length)];
    },
  };
}
