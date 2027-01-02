// js/utils.js
// Small pure math / geometry helpers shared by the simulation and render layers.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
};
export const dist2 = (ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
};

export function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtGold(n) {
  return Math.max(0, Math.floor(n)).toLocaleString('en-US');
}

export function pointInRectPad(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function nearestPointOnRect(x, y, r) {
  return { x: clamp(x, r.x, r.x + r.w), y: clamp(y, r.y, r.y + r.h) };
}

export function rectDist(x, y, r) {
  const p = nearestPointOnRect(x, y, r);
  return Math.hypot(x - p.x, y - p.y);
}

/** Coarse segment-vs-rect test by sampling (cheap and robust enough for steering). */
export function lineHitsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const steps = 14;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) return true;
  }
  return false;
}

const DIR_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function dirVec(dir) {
  return DIR_VECTORS[dir] || DIR_VECTORS.up;
}

/** Perpendicular unit vector for spreading units along a wall face. */
export function perpVec(dir) {
  const d = dirVec(dir);
  return { x: -d.y, y: d.x };
}

export function hash01(n) {
  // deterministic 0..1 from an integer id (used for per-unit jitter offsets)
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}
