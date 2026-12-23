// js/leanKit.js
// Shared joints and motion of the simple, lean units (js/garrisonArt.js, js/orkWarriorArt.js):
// step and bob, swings, two-joint arms, two-handed pole weapons.

import { WOODCUT_KIT } from './woodcutArt.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, aFill, aLimb } = WOODCUT_KIT;

export const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
export function disc(ctx, x, y, r, fill, lw = 1.2) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
export const gait = ({ isWalk, phase, time, seed }) => ({
  stride: isWalk ? Math.sin(phase * TAU) : 0,
  bob: isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.7 : Math.sin(time * 2.4 + seed) * 0.4,
  lag: isWalk ? Math.sin(phase * TAU - 1.1) : Math.sin(time * 2.2 + seed) * 0.4,
});
export function blow(phase, hit, rest, up, down) {
  const wind = hit * 0.64;
  if (phase < wind) return { a: mix(rest, up, easeOutCubic(phase / wind)), slash: 0 };
  if (phase < hit + 0.08) { const t = (phase - wind) / (hit + 0.08 - wind); return { a: mix(up, down, easeInCubic(Math.min(1, t * 1.15))), slash: 0.8 * t }; }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: mix(down, rest, t < 0.18 ? 0 : easeOutCubic((t - 0.18) / 0.82)), slash: t < 0.4 ? 0.7 * (1 - t * 2.5) : 0 };
}
/** Two-joint arm with a fist. */
export function arm(ctx, x0, y0, x1, y1, x2, y2, w, col, hand, fore = col) {
  aLimb(ctx, x0, y0, x1, y1, w, col); aLimb(ctx, x1, y1, x2, y2, w * 0.92, fore); disc(ctx, x2, y2, w * 0.7, hand);
}
/** Two-handed pole weapon: grip and lean, from rest up and over into a chop. */
export function pole(isAtk, phase, hit, rest, up, down) {
  const lerp3 = (a, b, t) => ({ x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), a: mix(a[2], b[2], t), slash: 0 });
  if (!isAtk) return lerp3(rest, rest, 0);
  const w = hit * 0.6, h = hit + 0.08;
  if (phase < w) return lerp3(rest, up, easeOutCubic(phase / w));
  if (phase < h) { const t = (phase - w) / (h - w); return { ...lerp3(up, down, easeInCubic(Math.min(1, t * 1.12))), slash: 0.8 * t }; }
  return { ...lerp3(down, rest, easeOutCubic(Math.min(1, Math.max(0, (phase - h - 0.1) / (0.9 - h))))), slash: Math.max(0, 0.7 - (phase - h) * 5) };
}
export const along = (p, d) => [p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d];
/** Tapering neck, tail, root or branch along a curve p (4 points), width w0 to w1; belly: pale stripe on its lower side (+1/-1), spikes: crest on the other. */
export function taper(ctx, p, w0, w1, col, belly = 0, crest = null, bellyCol = '#c9b98f') {
  const N = 12, L = [], R = [], B = [], C = []; for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, f = (q) => u * u * u * p[q] + 3 * u * u * t * p[q + 2] + 3 * u * t * t * p[q + 4] + t * t * t * p[q + 6], g = (q) => u * u * (p[q + 2] - p[q]) + 2 * u * t * (p[q + 4] - p[q + 2]) + t * t * (p[q + 6] - p[q + 4]), x = f(0), y = f(1), dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2, nx = -dy / l, ny = dx / l; L.push(x + nx * w, y + ny * w); R.unshift(x - nx * w, y - ny * w); B.push([x, y, nx, ny, w, dx / l, dy / l]); }
  if (crest) for (let i = 1; i < N; i += 2) { const [x, y, nx, ny, w, tx, ty] = B[i], s = -belly || -1, h = w * 0.7 + 2.2; C.push([x + nx * s * w * 0.7 - tx * 2.4, y + ny * s * w * 0.7 - ty * 2.4, x + nx * s * (w + h) - tx * 2.6, y + ny * s * (w + h) - ty * 2.6, x + nx * s * w * 0.7 + tx * 2.4, y + ny * s * w * 0.7 + ty * 2.4]); }
  C.forEach((c) => aFill(ctx, c, crest, 1.1)); const o = [...L, ...R]; aFill(ctx, o, col, 1.8);
  if (belly) { const q = [], r = []; B.forEach(([x, y, nx, ny, w]) => { q.push(x + nx * belly * w * 0.86, y + ny * belly * w * 0.86); r.unshift(x + nx * belly * w * 0.2, y + ny * belly * w * 0.2); }); trace(ctx, [...q, ...r]); ctx.fillStyle = bellyCol; ctx.fill(); }
}
/** The binding fails: each piece [pivot x, y, shift x, y, turn, delay, draw] drops on its own. */
export function crumble(ctx, p, pieces) {
  for (const [px, py, sx, sy, turn, delay, draw] of pieces) {
    const t = Math.max(0, Math.min(1, (p - delay) / 0.42)), hop = t >= 1 ? Math.abs(Math.sin(Math.min(1, (p - delay - 0.42) / 0.16) * Math.PI)) * 1.8 : 0;
    ctx.save(); ctx.translate(px + sx * easeOutCubic(t), py + sy * t * t - hop); ctx.rotate(turn * easeOutCubic(t)); ctx.translate(-px, -py); draw(); ctx.restore();
  }
}
