// js/gateAssault.js
// Runtime toggle for G1–G4 gate/wall assault improvements: expanded flanking piers,
// deeper rank-1 reach, nearest-free-slot assignment, and universal overflow spillover.

const LS_KEY = 'kr_wide_gate_v1';

let wideGateAssault = true;
try {
  const saved = localStorage.getItem(LS_KEY);
  if (saved === '0' || saved === 'false') wideGateAssault = false;
  else if (saved === '1' || saved === 'true') wideGateAssault = true;
} catch (e) { /* private mode */ }

const listeners = new Set();

export function isWideGateAssault() {
  return wideGateAssault;
}

export function setWideGateAssault(on) {
  const next = !!on;
  if (next === wideGateAssault) return;
  wideGateAssault = next;
  try { localStorage.setItem(LS_KEY, next ? '1' : '0'); } catch (e) { /* private mode */ }
  for (const fn of listeners) fn(wideGateAssault);
}

export function onWideGateAssaultChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
