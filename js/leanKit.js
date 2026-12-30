// js/leanKit.js
// Shared joints and motion of the simple, lean units (js/garrisonArt.js, js/orkWarriorArt.js):
// step and bob, swings, two-joint arms, two-handed pole weapons.

import { WOODCUT_KIT } from './woodcutArt.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aLimb } = WOODCUT_KIT;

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
/**
 * A horse, feet on the ground, saddle at (-1, -23 + its bob). k: the painter's; col, dark (the far legs): its coat; hoof;
 * push: how far it leans forward; mane(ctx, x, y): drawn behind the head at its crest; over(ctx): on the body, before
 * the near legs; d: 0..1 of its fall. Returns { bob, push }, for the rider.
 */
export function steed(ctx, k, { col, dark, hoof = '#3a2f2a', eye = A_INK, push = 0, d = 0, mane = () => {}, tail = () => {}, over = () => {}, mask = () => {} }) {
  const w = k.phase * TAU, g = k.isWalk ? Math.sin(w) : 0, bob = k.isWalk ? -Math.abs(Math.cos(w)) * 2.6 : Math.sin(k.time * 2 + k.seed) * 0.4, f = easeInCubic(Math.min(1, d / 0.5)), Y = -17 + bob + f * 11, rear = Math.max(0, push) * 0.12;
  const leg = (x, s, c, front) => { const st = s * g * 7 + (k.isWalk ? 0 : s * 1.4) + f * (front ? 9 : -9) * 0.7, up = (k.isWalk ? Math.max(0, Math.cos(w) * s) * 4 : 0), fx = x + st + push * (front ? 0.8 : 0.1), kx = (x + fx) / 2 + (front ? 1.6 : -1.8), ky = -8.4 - up * 0.7 + f * 3; aLimb(ctx, x + push * 0.4, Y + 3, kx, ky, front ? 3.4 : 4.2, c); aLimb(ctx, kx, ky, fx, -2.6 - up, 2.2, c); aFill(ctx, [fx - 2, -3.4 - up, fx + 1.6, -3.4 - up, fx + 3.2, 0.4 - up, fx - 2.4, 0.4 - up], hoof, 1.1); };
  leg(-10, -1, dark, false); leg(10, 1, dark, true);
  ctx.save(); ctx.translate(push * 0.5, 0); tail(ctx, -15, Y - 3);
  const hx = 21 + push * 0.6, hy = Y - 14 + g * 0.8 + f * 12 + push * 0.5; mane(ctx, hx - 6, hy + 2);
  taper(ctx, [8, Y - 1, 13, Y - 4, 14, Y - 10 + f * 8, hx - 2, hy], 13, 6.6, col);
  aFill(ctx, [hx - 4.4, hy - 2.6, hx - 3.6, hy - 7.4, hx - 0.8, hy - 4.4, hx + 3.4, hy - 2.4, hx + 9.4, hy + 3.4, hx + 9.6, hy + 6.2, hx + 6.6, hy + 7, hx + 1.4, hy + 4.4, hx - 2.4, hy + 4.4], col, 1.6); aFill(ctx, [hx + 0.6, hy - 1.4, hx + 3.6, hy, hx + 2.6, hy + 1.2, hx + 0.6, hy + 0.4], eye, 0.5); seg(ctx, hx + 8.4, hy + 4, hx + 8.8, hy + 4.4, 1.2, A_INK); mask(ctx, hx, hy);
  const b = [-15, Y - 4, -11, Y - 7, 0, Y - 5.6, 9, Y - 7.4, 14, Y - 3, 13, Y + 3, 7, Y + 5.6, -6, Y + 4.4, -13, Y + 4.8, -15.8, Y]; aFill(ctx, b, col, 1.8); over(ctx, Y); ctx.restore();
  leg(-9, 1, col, false); leg(8, -1, col, true);
  return { bob: bob + f * 11, push: push * 0.5, rear };
}

/**
 * How a pair of wings stands: `beat` is the angle of their beat, `held` that of the still wing they glide on, `glide`
 * 0..1 how much of it. What comes back gives each joint its height, -1..1, `late` behind the shoulder. (It is the two
 * heights that are blended: blending the angles, one of which grows with the clock, whirled the wings round.)
 */
export const wingBeat = (beat, held = 0, glide = 0) => (late = 0) => mix(Math.sin(beat - late), Math.sin(held - late), glide);
