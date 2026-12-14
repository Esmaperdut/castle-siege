// js/flickerFix.js
// Runtime toggle for F1–F4 anti-flicker smoothing (wait/queue hysteresis, attacker
// reach stability, calm frenzy pulse, and loop-continuous woodcut sprite cache).

const LS_KEY = 'kr_flicker_fix_v1';

let flickerFix = true;
try {
  const saved = localStorage.getItem(LS_KEY);
  if (saved === '0' || saved === 'false') flickerFix = false;
  else if (saved === '1' || saved === 'true') flickerFix = true;
} catch (e) { /* private mode */ }

const listeners = new Set();

export function isFlickerFix() {
  return flickerFix;
}

export function setFlickerFix(on) {
  const next = !!on;
  if (next === flickerFix) return;
  flickerFix = next;
  try { localStorage.setItem(LS_KEY, next ? '1' : '0'); } catch (e) { /* private mode */ }
  for (const fn of listeners) fn(flickerFix);
}

export function onFlickerFixChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
