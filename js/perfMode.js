// js/perfMode.js
// Runtime toggle for the performance optimization suite (Perf-1 .. Perf-6).
// Allows switching live between Standard and Optimized rendering/simulation
// paths from the Pause menu to compare FPS and visual/gameplay parity.

const LS_KEY = 'kr_perf_opt_v1';

let perfOpt = true;
try {
  const saved = localStorage.getItem(LS_KEY);
  if (saved === '0' || saved === 'false') perfOpt = false;
  else if (saved === '1' || saved === 'true') perfOpt = true;
} catch (e) { /* private mode */ }

const listeners = new Set();

export function isPerfOpt() {
  return perfOpt;
}

export function setPerfOpt(on) {
  const next = !!on;
  if (next === perfOpt) return;
  perfOpt = next;
  try { localStorage.setItem(LS_KEY, next ? '1' : '0'); } catch (e) { /* private mode */ }
  for (const fn of listeners) fn(perfOpt);
}

export function onPerfOptChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
