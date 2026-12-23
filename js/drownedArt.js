// js/drownedArt.js
// The Drowned Court, drawn simple and bold: tall, thin and quick, in deep-sea green with coral orange and pearl.
// Long ears, white hair, and dragons: no other animal follows them. Badge: a white moon in a coral hook. Meta: js/drownedMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { mix, disc, gait, blow, arm, along } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots } = WOODCUT_KIT;
export const DEEP = '#235a5c', DEEP_L = '#4a8f8c', DEEP_D = '#173b40', PEARL = '#f0ebf0', PEARL_D = '#b9b2c0', CORAL = '#f27a48', CORAL_L = '#ffd2a8', CORAL_D = '#b8492e', STEEL = '#c3ccd2', WOOD = '#3f3a3e';
const SKIN = '#d3c9dc', HAIR = '#f4f0f4', ABYSS = '#2f4350', ABYSS_L = '#5f7f88';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** The badge: a white moon in a coral hook. */
export function pearlHook(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, -0.5, Math.PI * 1.25); ctx.arc(x + r * 0.12, y - r * 0.2, r * 0.68, Math.PI * 1.2, -0.42, true); ctx.closePath(); ctx.fillStyle = CORAL; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke();
  disc(ctx, x + r * 0.1, y - r * 0.26, r * 0.42, PEARL, 0.9);
}
/** Ribbed fin standing on (x, y), swept back. */
export function fin(ctx, x, y, s, a, c = CORAL) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [3 * s, 0, 1.6 * s, -6 * s, -2.4 * s, -9.4 * s, -2.6 * s, -6.6 * s, -6.4 * s, -7.6 * s, -5.4 * s, -4.6 * s, -8.6 * s, -3.6 * s, -4.4 * s, 0.6 * s], c, 1.3);
  seg(ctx, 0, -0.6 * s, -2 * s, -7.4 * s, 0.9, A_INK, 'butt'); seg(ctx, -1.4 * s, -0.4 * s, -5 * s, -5.8 * s, 0.9, A_INK, 'butt'); ctx.restore();
}
/** Narrow scale coat with a flared hem and a coral sash. */
function coat(ctx, col, stride = 0, lag = 0) {
  const t = [-4.6, -16, -3.2, -18.2, 3.2, -18.2, 4.6, -16, 3.2, -10.4, 5.6 + stride * 0.9, -2.4, 2, -3.8, 0.2, -1.6, -2, -3.8, -6 + lag * 0.4, -2.2, -3.6, -10.4];
  aFill(ctx, t, col, 1.6); aHatch(ctx, t, -1.4, 1.5, 0.4); aFill(ctx, [-3.9, -11, 3.6, -11, 3.7, -8.8, -4, -8.8], CORAL, 1); aFill(ctx, [-3.6, -9.4, -2, -9.2, -3.4 - lag * 0.5, -3.4, -5.6 - lag * 0.5, -4], CORAL, 0.9);
}
/** Long face, slanted eye, long ear laid over whatever he wears. */
function head(ctx, x, y, hat, back) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-4, -2, -2.4, -5, 3.4, -5, 4.7, -1, 6.2, 1.2, 4.9, 2, 4.2, 4, 2.4, 6.2, -1.4, 4.6, -4, 2], SKIN, 1.3);
  seg(ctx, 1.6, -1.9, 4.6, -0.7, 1.5, A_INK, 'butt'); blob(ctx, 3.3, -0.4, 0.75, CORAL_D); seg(ctx, 2.8, 3.4, 4.4, 3.1, 0.8, A_INK, 'butt');
  hat(); aFill(ctx, [0.6, 1.8, -1.6, 1.6, -8.4, -4.8, -1.6, -2.4, 0.8, -0.6], SKIN, 1.1); ctx.restore();
}

// TIDE BLADE: the line soldier. A finned helmet, a leaf of a shield and a thin curved sword. Two cuts, not one.
function sabre(ctx, l = 17) { aLimb(ctx, -2.6, 0, 1.4, 0, 1.4, WOOD); aFill(ctx, [2.4, -1.5, l * 0.6, -3, l, -6.4, l * 0.72, 0.4, 2.4, 1.5], STEEL, 1.3); seg(ctx, 2, -2.8, 2, 2.8, 1.8, CORAL, 'butt'); }
function blade(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), p2 = phase < 0.55 ? phase / 0.55 * 0.92 : 1;
  hBoots(ctx, stride, DEEP_D); ctx.save(); ctx.translate(0, bob);
  let a = 0.55 + stride * 0.12, slash = 0; if (isAtk) { const b = blow(p2, 0.78, 0.55, -2.1, 0.9); a = b.a; slash = b.slash; if (phase >= 0.55) { const t = (phase - 0.55) / 0.2; a = t < 1 ? mix(0.9, -1.5, easeOutCubic(t)) : mix(-1.5, 0.55, easeOutCubic((phase - 0.75) / 0.25)); slash = Math.max(0, 0.8 - t * 0.8); } }
  const o = isAtk ? ease(phase) : 0, hx = mix(-6.4, -1, o), hy = mix(-9.4, -14.6, o);
  aLimb(ctx, -3.6, -15.6, hx, hy, 2.4, DEEP_L);
  coat(ctx, DEEP, stride, lag);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(isAtk ? a : 2.5 + stride * 0.2); if (!isAtk) ctx.scale(1, -1); aSlash(ctx, 18, -1, 0.3, slash); sabre(ctx); disc(ctx, 0, 0, 1.7, SKIN); ctx.restore();
  head(ctx, 0.2, -23, () => { fin(ctx, -0.6, -6.6, 0.94, 0.12); const h = [-4.6, 3, -5, -2.4, -2.6, -7, 1.8, -8.4, 4.4, -5.4, 5.2, -2.4, 1.4, -3, -1, -0.6, -1.4, 3.2]; aFill(ctx, h, DEEP_L, 1.5); aHatch(ctx, h, -2, 1.3, 0.4); });
  ctx.translate(6.6 + (isAtk ? Math.sin(phase * Math.PI) * 1.6 : 0), -11 + lag * 0.2); const s = [0, -9.6, 3.6, -4.4, 4.2, 1.4, 0, 9, -4.2, 1.4, -3.6, -4.4]; aFill(ctx, s, DEEP_D, 1.7); seg(ctx, 0, -7.4, 0, -4.8, 1.1, DEEP_L, 'butt'); pearlHook(ctx, 0, 0.4, 3.6);
  ctx.restore();
}
// BARB BOW: a bow that loads itself from a box of barbs. Three at a time, and every one is poisoned.
function spiner(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), up = isAtk ? cl(phase / 0.22) * (1 - cl((phase - 0.86) / 0.14)) : 0; let kick = 0, shot = -1;
  if (isAtk) [0.5, 0.62, 0.74].forEach((h, i) => { const t = (phase - h) / 0.11; if (t >= 0 && t < 1) { kick = 1 - t; shot = t; } });
  hBoots(ctx, stride, DEEP_D); ctx.save(); ctx.translate(-kick * 0.7, bob);
  const gx = mix(4.6, 6.6, up) - kick * 1.6, gy = mix(-9.6, -16.4, up), a = mix(0.62, -0.03, up);
  coat(ctx, DEEP, stride, lag);
  const cape = [-3, -18.4, -6.8, -15.4, -8.6 - lag * 0.6, -5.4, -4, -8, -1.4, -14]; aFill(ctx, cape, CORAL, 1.4); aHatch(ctx, cape, -4, 1.4, 0.35);
  head(ctx, 0.2, -23, () => { const h = [-4.4, 5, -5.8, 0, -5.4, -4, -8.4 - lag * 0.4, -8.4, -2, -8, 3.4, -6.8, 5, -3.2, 1, -3.4, -1.2, -0.4, -1, 4.6]; aFill(ctx, h, DEEP, 1.5); aHatch(ctx, h, -2.4, 1.4, 0.4); });
  aLimb(ctx, -3, -15.6, gx - 6.4, gy + 2.6, 2.3, DEEP_L);
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(a); aFill(ctx, [-8, -1.2, 9, -1.4, 9, 1.4, -4, 1.6, -8, 4], WOOD, 1.4);
  aFill(ctx, [-3.4, -1.4, -2.6, -6.4, 3.4, -6.4, 4, -1.4], CORAL, 1.3); for (const e of [-1.4, 0.6, 2.6]) seg(ctx, e, -6.2, e - 0.4, -9, 1.3, A_INK); // the box and its barbs
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(5, -7.4); ctx.quadraticCurveTo(11.4, 0, 5, 7.4); }, 1.7, PEARL); const s = mix(4.6, 0.6, up) + kick * 4; seg(ctx, 5, -7.4, s, 0, 0.8, A_INK); seg(ctx, 5, 7.4, s, 0, 0.8, A_INK);
  if (shot >= 0) for (const [e, l] of [[-1.6, 5], [0, 8], [1.6, 5]]) seg(ctx, 12 + shot * 8, e, 12 + shot * 8 + l * (1 - shot), e, 1.1, A_INK);
  ctx.restore(); disc(ctx, gx - 6.4, gy + 2.6, 1.6, SKIN); arm(ctx, 3, -15.6, mix(4.8, 6.6, up), mix(-11.6, -12.6, up), gx + 3.4, gy + mix(2.8, 1.6, up), 2.2, DEEP_L, SKIN);
  ctx.restore();
}
// KNIFE DANCER: no shield, no armour, two hooked knives. She fights in circles, and arrows find only the ribbons.
function hook(ctx) { aLimb(ctx, -2, 0, 1.6, 0, 1.3, CORAL); aFill(ctx, [2, -1.3, 7.4, -1.6, 11.4, 1, 12.4, 5, 9.6, 2.6, 6.4, 1.6, 2, 1.3], STEEL, 1.2); }
function dancer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), sp = isAtk ? cl((phase - 0.16) / 0.62) : 0, turn = sp * sp * (3 - 2 * sp) * TAU, o = isAtk ? ease(phase, 0.16) : 0; let sx = Math.cos(turn); sx = Math.abs(sx) < 0.45 ? 0.45 * (sx < 0 ? -1 : 1) : sx; const fly = Math.sin(sp * Math.PI);
  ctx.save(); ctx.translate(fly * 3, -fly * 3.4); hBoots(ctx, isAtk ? fly * 0.7 : stride, DEEP_D); ctx.translate(0, bob); ctx.scale(sx, 1);
  const lx = mix(-6.6 - stride * 1.6, -10.6, o), ly = mix(-9.4, -15.4, o), rx = mix(6.6 - stride * 1.4, 10.8, o), ry = mix(-9.4, -14.8, o);
  arm(ctx, -3, -16, mix(-5.6, -7, o), mix(-12.6, -16, o), lx, ly, 2.1, SKIN, SKIN); ctx.save(); ctx.translate(lx, ly); ctx.rotate(mix(2.3, 3.3, o)); ctx.scale(1, -1); hook(ctx); ctx.restore();
  const t = [-3.6, -16.4, -2.6, -18, 2.6, -18, 3.8, -16.4, 2.6, -11, 4.8, -5.4, 1.6, -6.4, -0.4, -3.6, -2.4, -6.4, -5.2, -5, -3, -11]; aFill(ctx, t, DEEP, 1.6); aHatch(ctx, t, -1, 1.4, 0.4); aFill(ctx, [-3.3, -11.6, 3, -11.6, 3.2, -9.4, -3.4, -9.4], CORAL, 1);
  for (const [e, l] of [[-3, 0], [-2, 2.4]]) inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(e, -10); ctx.quadraticCurveTo(-8 - fly * 3, -8 + l, -10 - lag * 1.4 - fly * 5, -4 + l - fly * 5); }, 1.3, CORAL);
  head(ctx, 0.2, -23, () => { inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3, -5.4); ctx.bezierCurveTo(-9, -9, -10 - lag * 0.6, -1, -9 - lag - fly * 5, 8 - fly * 8); }, 2.8, HAIR); aFill(ctx, [-4.4, 1.4, -4.8, -3, -2.4, -6.4, 2, -6.8, 4.6, -4, 1, -3, -1.6, -0.8], HAIR, 1.3); disc(ctx, -3.6, -5.4, 1.6, CORAL, 1); });
  arm(ctx, 3, -16, mix(5.6, 7.4, o), mix(-12.6, -15.6, o), rx, ry, 2.1, SKIN, SKIN); ctx.save(); ctx.translate(rx, ry); ctx.rotate(mix(0.75, -0.1, o)); hook(ctx); ctx.restore();
  ctx.restore(); if (fly > 0.25) { ctx.save(); ctx.translate(fly * 3, -17); ctx.scale(1, 0.34); ctx.beginPath(); ctx.arc(0, 0, 21, turn - 2.4, turn - 0.3); ctx.strokeStyle = `rgba(23, 17, 10, ${(0.5 * fly).toFixed(2)})`; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); }
}
/** Net seen flat, spread to radius r. */
export function net(ctx, x, y, r, sq = 0.62, a = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, sq); ctx.rotate(a); const ring = (q, w, c) => { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const t = (i / 8) * TAU; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r * q, Math.sin(t) * r * q); } ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); };
  for (const [w, c] of [[2.4, A_INK], [1, CORAL_L]]) { for (const q of [0.38, 0.7, 1]) ring(q, w, c); for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); ctx.lineTo(-Math.cos(t) * r, -Math.sin(t) * r); ctx.stroke(); } }
  for (let i = 0; i < 8; i++) disc(ctx, Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r, 1.5, PEARL, 0.9); ctx.restore();
}
// NETMAN: they did not come to kill you all. He throws the net; the others tie the knots.
function netter(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), R = 0.42, up = isAtk ? (phase < R ? easeOutCubic(phase / R) : 1 - cl((phase - R) / 0.1)) : 0, th = isAtk && phase >= R ? cl((phase - R) / 0.13) * (1 - cl((phase - 0.8) / 0.2)) : 0, gone = isAtk && phase > R + 0.05 && phase < 0.9;
  hBoots(ctx, stride, DEEP_D); ctx.save(); ctx.translate(th * 2, bob);
  ctx.save(); ctx.translate(-6 - stride, -10.4); ctx.rotate(0.24 + stride * 0.05); aLimb(ctx, -9, 0, 17, 0, 1.5, WOOD); aFill(ctx, [16, -1.6, 18.4, -4.8, 25, -4.4, 20.4, -2.4, 20.4, -1, 27, 0, 20.4, 1, 20.4, 2.4, 25, 4.4, 18.4, 4.8, 16, 1.6], STEEL, 1.2); ctx.restore();
  arm(ctx, -3.4, -16, -6.4, -13.4, -6 - stride, -10.4, 2.4, SKIN, SKIN);
  const t = [-4.6, -15.6, -3.4, -18, 3, -18, 4.6, -16, 3.6, -9.6, -3.8, -9.6]; aFill(ctx, t, SKIN, 1.6); seg(ctx, -1, -14.4, 2.6, -14, 0.8, 'rgba(23, 17, 10, 0.5)', 'butt'); aFill(ctx, [-4, -10.8, 3.8, -10.8, 5.6 + stride, -2.4, 1.6, -4, -0.4, -1.8, -2.6, -4, -6, -2.4], DEEP, 1.5); aFill(ctx, [-4.2, -11.4, 4, -11.4, 4.2, -9.2, -4.4, -9.2], CORAL, 1);
  head(ctx, 0.2, -23, () => { aFill(ctx, [-4.4, 1, -4.6, -3, -2.2, -6, 2, -6.4, 4.4, -4, 1, -3.4, -1.8, -1], HAIR, 1.2); aFill(ctx, [-2.4, -5.6, -4.4 - lag * 0.3, -11, 0.4, -9.4, 1.6, -6], HAIR, 1.2); seg(ctx, -2.6, -6.6, 1.4, -7.2, 1.8, CORAL, 'butt'); });
  const hx = mix(6.4 + stride, mix(-4, 13, th), Math.max(up, th)), hy = mix(-8, mix(-22, -17, th), Math.max(up, th));
  const bundle = (x, y) => { const b = [x - 2.6, y - 1, x + 2.8, y - 1.4, x + 4.4, y + 5, x + 1.6, y + 8.8, x - 2.4, y + 8, x - 4, y + 4]; aFill(ctx, b, CORAL_L, 1.4); for (const [p, q] of [[-2, 3], [0.8, 6.6]]) { seg(ctx, x + p - 2, y + q - 2.6, x + p + 3, y + q + 1.4, 0.9, A_INK, 'butt'); seg(ctx, x + p + 3, y + q - 2.6, x + p - 2, y + q + 1.4, 0.9, A_INK, 'butt'); } for (const e of [-2.4, 1.8]) disc(ctx, x + e, y + 8.6, 1.4, PEARL, 0.9); };
  if (!gone) bundle(hx, hy + 0.6); arm(ctx, 2.6, -16, mix(5.6, 6.4, th), mix(-12.4, -17, Math.max(up, th)), hx, hy, 2.4, SKIN, SKIN);
  if (gone) { const q = cl((phase - R - 0.05) / 0.3); net(ctx, mix(20, 48, q), mix(-22, -11, q) - Math.sin(q * Math.PI) * 6, mix(5, 14, q), 0.62, q * 1.4); }
  aFill(ctx, [-7.4, -12.4, -7.8, -16.6, -4.6, -19.6, -0.6, -18.6, 0.4, -15, -3, -12], PEARL, 1.5); for (const [x, y] of [[-6.4, -17.4], [-3.4, -18.6]]) seg(ctx, -2.8, -12.8, x, y, 0.9, A_INK, 'butt'); // ribbed shoulder guard
  ctx.restore();
}

// ------------------------------------------------------------------ the dragons
function fallOf(k) { const p = k.state === 'death' ? k.phase : 0; return { p, fold: easeInCubic(cl(p / 0.45)), off: cl((p - 0.12) / 0.5) }; }
function thrown(ctx, d, h) { if (!d.p) return; const t = easeOutCubic(d.off); ctx.translate(-19 * t, h * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
/** Seated rider from the waist up, waist at (0, 0). */
function rider(ctx, lag, hat, coatCol = DEEP) {
  const t = [-4, -8.4, -2.8, -10.4, 3, -10.4, 4.4, -8.4, 3.6, 1.4, -4, 1.4]; aFill(ctx, t, coatCol, 1.5); aHatch(ctx, t, -1.2, 1.4, 0.4); aFill(ctx, [-3.9, -3.2, 3.8, -3.2, 3.8, -1, -4, -1], CORAL, 1); head(ctx, 0.2, -15.2, hat);
}
const helm = (ctx) => { fin(ctx, -0.6, -6.6, 0.94, 0.12); const h = [-4.6, 3, -5, -2.4, -2.6, -7, 1.8, -8.4, 4.4, -5.4, 5.2, -2.4, 1.4, -3, -1, -0.6, -1.4, 3.2]; aFill(ctx, h, DEEP_L, 1.5); aHatch(ctx, h, -2, 1.3, 0.4); };
/** Tapering neck or tail along a curve p (4 points), width w0 to w1; belly: pale stripe on its lower side (+1/-1), spikes: crest on the other. */
function taper(ctx, p, w0, w1, col, belly = 0, crest = null) {
  const N = 12, L = [], R = [], B = [], C = []; for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, f = (q) => u * u * u * p[q] + 3 * u * u * t * p[q + 2] + 3 * u * t * t * p[q + 4] + t * t * t * p[q + 6], g = (q) => u * u * (p[q + 2] - p[q]) + 2 * u * t * (p[q + 4] - p[q + 2]) + t * t * (p[q + 6] - p[q + 4]), x = f(0), y = f(1), dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2, nx = -dy / l, ny = dx / l; L.push(x + nx * w, y + ny * w); R.unshift(x - nx * w, y - ny * w); B.push([x, y, nx, ny, w, dx / l, dy / l]); }
  if (crest) for (let i = 1; i < N; i += 2) { const [x, y, nx, ny, w, tx, ty] = B[i], s = -belly || -1, h = w * 0.7 + 2.2; C.push([x + nx * s * w * 0.7 - tx * 2.4, y + ny * s * w * 0.7 - ty * 2.4, x + nx * s * (w + h) - tx * 2.6, y + ny * s * (w + h) - ty * 2.6, x + nx * s * w * 0.7 + tx * 2.4, y + ny * s * w * 0.7 + ty * 2.4]); }
  C.forEach((c) => aFill(ctx, c, crest, 1.1)); const o = [...L, ...R]; aFill(ctx, o, col, 1.8);
  if (belly) { const q = [], r = []; B.forEach(([x, y, nx, ny, w]) => { q.push(x + nx * belly * w * 0.86, y + ny * belly * w * 0.86); r.unshift(x + nx * belly * w * 0.2, y + ny * belly * w * 0.2); }); flat(ctx, [...q, ...r], BELLY); }
}
const BELLY = '#c9b98f';
/** Dragon's head at (x, y), turned by a; open 0..1; s size. */
export function dragonHead(ctx, x, y, a, open, s = 1, col = DEEP, asleep = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); const w = 1.6 / s;
  for (const [e, c] of [[-1.4, PEARL_D], [0.6, PEARL]]) aFill(ctx, [e - 1.6, -3, e + 2, -4.2, e - 4, -8.6, e - 12, -9.4, e - 6, -6], c, w * 0.8); // horns
  ctx.save(); ctx.translate(1, 1.6); ctx.rotate(open * 0.75); aFill(ctx, [-3, -1, 5, -0.6, 12.4, 0.2, 11.6, 2.4, 4, 3.4, -2.4, 3], BELLY, w); ctx.restore(); if (open > 0.15) flat(ctx, [1, 1, 11, 1, 1 + Math.cos(open * 0.75) * 9, 1.6 + Math.sin(open * 0.75) * 9, 1.6, 2.6], '#7a2630');
  aFill(ctx, [-5.4, -0.4, -4, -4.4, 1.6, -5.6, 5.4, -3.4, 10.6, -3.8, 14.4, -1.4, 13.8, 1.4, 4.6, 1.8, 0.4, 3.4, -4, 3.2], col, w * 1.05); if (open > 0.15) for (const q of [6.4, 10, 13]) flat(ctx, [q - 0.9, 1.2, q + 0.9, 1.2, q, 3.8], PEARL);
  aFill(ctx, [-3.4, 2.6, -8.4, 5.4, -7.6, 1.4, -10, -0.8, -4.6, -1.6], CORAL, w * 0.8); // cheek frill
  if (asleep) seg(ctx, 2, -2, 5, -1.6, 1.1, A_INK); else { aFill(ctx, [1.6, -3, 5.6, -1.6, 2.6, -0.8], GOLD, w * 0.6); } blob(ctx, 12, -1.6, 0.7, A_INK); ctx.restore();
}
const GOLD = '#ffcf5c';
/** Wing with its shoulder at (x, y). up -1..1, tip: the same a beat later; side +1 near the viewer, -1 far. */
function wing(ctx, x, y, up, tip, side, s, col, skin) {
  const Y = (r, u) => (-r * Math.sin(u * 1.15) + side * r * Math.cos(u * 1.15) * 0.42) * s, pt = (r, c, k) => [x + c * s, y + Y(Math.min(r, 24), up) + (r > 24 ? Y(r - 24, tip) : 0) * (k ?? 1)];
  const W = pt(25, 7), F = [pt(44, -8), pt(38, -22), pt(24, -30), pt(9, -25)], S = (a, b, q) => [(a[0] + b[0]) / 2 * (1 - q) + W[0] * q, (a[1] + b[1]) / 2 * (1 - q) + W[1] * q], b0 = [x - 13 * s, y + 1];
  aFill(ctx, [x + 4 * s, y, ...W, ...F[0], ...S(F[0], F[1], 0.2), ...F[1], ...S(F[1], F[2], 0.2), ...F[2], ...S(F[2], F[3], 0.2), ...F[3], ...S(F[3], b0, 0.1), ...b0], skin, 1.7);
  for (const f of F.slice(1)) seg(ctx, ...W, ...f, 1.3, A_INK, 'butt'); aLimb(ctx, x + 1, y, ...W, 2.6 * s, col); aLimb(ctx, ...W, ...F[0], 1.5 * s, col); aFill(ctx, [W[0] - 1.4, W[1], W[0] + 4.6, W[1] - 3.4, W[0] + 1.6, W[1] + 1.6], PEARL, 0.9);
}
/** Scalding steam from (x, y) along a, n puffs out to len. k 0..1 how far it has got. */
export function steam(ctx, x, y, a, len, k, time = 0, s = 1) {
  if (k <= 0) return; const P = []; for (let i = 0; i < 9; i++) { const t = ((i / 9 + time * 1.4) % 1) * k; P.push([x + Math.cos(a) * len * t + Math.sin(i * 5 + time * 3) * 3 * t * s, y + Math.sin(a) * len * t + Math.cos(i * 3.1) * 5 * t * s, (1.6 + t * 7.4) * s * Math.min(1, (1 - t) * 4 + 0.35)]); }
  for (const [X, Y, r] of P) blob(ctx, X, Y, r + 1.1, '#8fa9ad'); for (const [X, Y, r] of P) blob(ctx, X, Y, r, '#f7f5f1');
}
/** Clawed leg: hip (x, y), foot at fx, lifted by up. */
function dleg(ctx, x, y, fx, up, w, col, bend = 3) {
  const kx = (x + fx) / 2 + bend, ky = y * 0.48 - up * 0.6; aLimb(ctx, x, y, kx, ky, w * 1.15, col); aLimb(ctx, kx, ky, fx - 1, -2.4 - up, w * 0.8, col); aFill(ctx, [fx - 3.4, -3 - up, fx + 2.4, -3.4 - up, fx + 5.6, -0.6 - up, fx - 3, 0.4 - up], col, 1.3); for (const e of [1.6, 4.4]) seg(ctx, fx + e, -1 - up, fx + e + 1.8, 0.2 - up, 1.4, PEARL);
}

// DRAKE RIDER: a young dragon that has not grown its wings yet. It runs low, and it can climb.
function drake(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = fallOf(k), w = phase * TAU, bob = isWalk ? -Math.abs(Math.sin(w)) * 2 : Math.sin(time * 2 + seed) * 0.4;
  const back = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.5 ? 1 - easeInCubic((phase - 0.32) / 0.18) * 2 : -1 + easeOutCubic(cl((phase - 0.56) / 0.44))) : 0, push = Math.max(0, -back) * 7 - Math.max(0, back) * 4, Y = -15 + bob + d.fold * 9, sw = Math.sin(isWalk ? w : time * 1.8 + seed) * 3;
  const L = (x, ph, col) => { const q = isWalk ? Math.sin(w + ph) : 0, u = isWalk ? Math.max(0, Math.cos(w + ph)) * 3.4 : 0; dleg(ctx, x + push * 0.7, Y + 2, x + q * 6 + push * 0.3 + d.fold * (x > 0 ? 6 : -4), u, 3, col, x > 0 ? 2.4 : -2.6); };
  L(-10, 2.6, DEEP_D); L(12, 5.6, DEEP_D); ctx.save(); ctx.translate(push, 0);
  taper(ctx, [-10, Y - 1, -24, Y - 2, -30, Y + 9 + d.fold * 3, -43, Y + 1 + sw + d.fold * 9], 10, 1.4, DEEP, -1, CORAL);
  const nx = 27 + Math.max(0, -back) * 5 - Math.max(0, back) * 5, ny = Y - 14 + Math.max(0, -back) * 6 - Math.max(0, back) * 3 + lag * 0.6 + d.fold * 16;
  taper(ctx, [9, Y - 1, 19, Y + 1 + d.fold * 3, 18, Y - 14 + d.fold * 14, nx, ny], 12, 6.4, DEEP, 1, CORAL);
  const b = [-15, Y + 2, -13, Y - 5.4, -4, Y - 7.4, 8, Y - 7.4, 15, Y - 4, 15, Y + 3, 8, Y + 6.4, -8, Y + 5.6]; aFill(ctx, b, DEEP, 1.8); aHatch(ctx, b, -5, 1.7, 0.4); flat(ctx, [-9, Y + 2.8, 13.6, Y + 2, 7.6, Y + 5.4, -7.6, Y + 4.8], BELLY);
  dragonHead(ctx, nx + 2, ny - 0.6, 0.18 + Math.max(0, -back) * 0.1 + d.fold * 0.2, back > 0 ? back : isAtk && phase < 0.6 ? 0.1 : 0.08, 0.92, DEEP, d.p > 0.5);
  ctx.save(); ctx.translate(-1, Y - 7); aFill(ctx, [-7, -0.8, 6.4, -0.8, 6.6, 6, 2.6, 4.6, 0, 8.4, -3, 4.6, -7.4, 6], CORAL, 1.4); thrown(ctx, d, 20);
  aLimb(ctx, 0, -0.4, 5, 2.4, 2.6, DEEP_D); aLimb(ctx, 5, 2.4, 3.4, 7.6, 2.1, DEEP_D); rider(ctx, lag, () => helm(ctx), DEEP_L);
  const o = isAtk ? ease(phase, 0.25) : 0; ctx.save(); ctx.translate(5, -4.6); ctx.rotate(mix(0.2, 0.05, o)); aLimb(ctx, -14, 0, 23, 0, 1.4, WOOD); aFill(ctx, [23, -1.6, 26, -2.8, 33, 0, 26, 2.8, 23, 1.6], STEEL, 1.2); seg(ctx, 20, -1.8, 20, 1.8, 2.2, CORAL, 'butt'); ctx.restore(); arm(ctx, -1.6, -8.4, 0.4, -3.6, 5, -4.6, 2.2, DEEP_L, SKIN); ctx.restore(); ctx.restore();
  L(-7, 0, DEEP); L(9, 3.1, DEEP);
}

/** The flying dragon around (0, 0), nose to +X. o: { flap (angle), breath 0..1 (mouth and steam), crew, aim (how far the head looks down) } */
function dragonBody(ctx, { flap = 0, breath = 0, crew = true, lag = 0, aim = 0, time = 0, len = 26, limp = 0 }) {
  const up = Math.sin(flap) * 0.85 + 0.12, tip = Math.sin(flap - 0.9) * 0.95, by = -Math.sin(flap - 0.5) * -1.8; ctx.save(); ctx.translate(0, by);
  wing(ctx, 1, -4, up, tip, -1, 0.9, DEEP_D, CORAL_D);
  taper(ctx, [-10, 0, -22, 2, -30, -7 + lag, -45, 3 + lag * 2], 8.4, 1.2, DEEP, -1, CORAL); aFill(ctx, [-42, 2 + lag * 2, -47, -3 + lag * 2, -52, 4 + lag * 2, -46, 7 + lag * 2], CORAL, 1.1);
  const hx = 28 - aim * 1, hy = -13 + aim * 13 + lag * 0.5 + limp * 14, a = 0.1 + aim * 0.75 + limp * 0.4;
  if (breath > 0.3) steam(ctx, hx + 2 + Math.cos(a + 0.2) * 14, hy + Math.sin(a + 0.2) * 14, a + 0.2, len, cl((breath - 0.3) / 0.5), time);
  taper(ctx, [8, -1, 20, 1, 17, -13 + aim * 8 + limp * 12, hx, hy], 9.6, 5.4, DEEP, 1, CORAL);
  for (const e of [-7, -3]) { aLimb(ctx, e, 4, e - 5, 8, 2, DEEP_D); for (const q of [0, 2.2]) seg(ctx, e - 5, 8, e - 8 + q, 10.6, 1.4, PEARL_D); } // hind legs tucked back
  const b = [-13, -1, -8, -5.6, 3, -6.6, 11, -5, 13.4, 0, 8, 5.4, -4, 5.6]; aFill(ctx, b, DEEP, 1.8); aHatch(ctx, b, -3, 1.6, 0.4); flat(ctx, [-8, 1.8, 12, 0.6, 7.6, 4.4, -4, 4.6], BELLY);
  dragonHead(ctx, hx + 2, hy, a, Math.max(breath, 0.06), 0.95, DEEP, limp > 0.6);
  if (crew) { ctx.save(); ctx.translate(6, -6); aFill(ctx, [-5, -0.6, 5, -0.6, 5.4, 4, -5.4, 4], CORAL, 1.2); aLimb(ctx, 0, 0, 4.4, 2.4, 2.4, DEEP_D); aLimb(ctx, 4.4, 2.4, 2.4, 6.4, 2, DEEP_D); crewman(ctx, lag); ctx.restore(); }
  wing(ctx, -1, -3, up, tip, 1, 1, DEEP, CORAL); ctx.restore();
}
function crewman(ctx, lag) { ctx.save(); ctx.rotate(0.14); rider(ctx, lag, () => { inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3, -4); ctx.quadraticCurveTo(-9, -5, -13, -1 + lag * 1.4); }, 2.4, HAIR); aFill(ctx, [-4.4, 1.4, -4.8, -3, -2.4, -6.4, 2, -6.8, 4.6, -4, 1, -3, -1.6, -0.8], HAIR, 1.3); }, DEEP_L); arm(ctx, -1.4, -8.4, 1.4, -4.6, 5.4, -5.4, 2.1, DEEP_L, SKIN); ctx.restore(); }
/** Live drawing of a dragon h px above its ground point; its shadow, wings and all, stays down there. */
export function drawDrownedDragon(ctx, x, y, { h = 48, facing = 1, scale = 1, pitch = 0, time = 0, glide = 0, breath = 0, aim = 0, len = 26 } = {}) {
  const q = Math.max(0.55, 1 - h / 170), flap = mix(time * 6, 0.45 + Math.sin(time * 1.7) * 0.16, glide), sp = 0.75 + Math.cos(flap) * 0.25; ctx.save(); ctx.lineJoin = 'round'; ctx.save(); ctx.translate(x, y); ctx.scale(facing * scale * q, scale * q * 0.5);
  flat(ctx, [30, 0, 12, -5, 7, -26 * sp, -8, -38 * sp, -13, -24 * sp, -24, -16 * sp, -14, -4, -42, 0, -14, 4, -24, 16 * sp, -13, 24 * sp, -8, 38 * sp, 7, 26 * sp, 12, 5], `rgba(23, 17, 10, ${(0.36 * q).toFixed(2)})`); ctx.restore();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); dragonBody(ctx, { flap, breath, aim, lag: Math.sin(time * 3), time, len }); ctx.restore();
}
// DRAGON RIDER: flies along the rampart and boils the men on it. What it breathes is not fire, it is steam.
function dragon(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), br = isAtk ? cl((phase - 0.3) / 0.16) * (1 - cl((phase - 0.82) / 0.14)) : 0, aim = isAtk ? Math.sin(cl(phase / 0.9) * Math.PI) : 0;
  ctx.save(); ctx.translate(0, mix(-44 + Math.sin(time * 2 + seed) * 1.6 + aim * 3, -8, f)); ctx.rotate(d ? 0.4 * Math.sin(cl(d / 0.6) * Math.PI) : isWalk ? 0.04 : 0);
  dragonBody(ctx, { flap: d ? mix(1.5, -0.35, f) : (isWalk || isAtk ? phase * TAU : time * 5) + seed, breath: br, aim, crew: !d, lag: Math.sin(time * 3 + seed), time, limp: f }); ctx.restore();
  if (d) { const o = cl(d / 0.62); ctx.save(); ctx.translate(6 - 32 * o, mix(-50, -4, easeInCubic(o)) - Math.sin(o * Math.PI) * 6); ctx.rotate(-1.5 * easeOutCubic(o)); crewman(ctx, 0); ctx.restore(); }
}

// THE THREE SISTERS: one dragon, three heads, and they have not agreed on anything in four hundred years.
function sisters(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, f = easeInCubic(cl((d - 0.12) / 0.5)), w = phase * TAU, c = isWalk ? Math.sin(w) : 0, bob = isWalk ? -Math.abs(Math.cos(w)) * 1.6 : Math.sin(time * 1.5 + seed) * 0.5, lean = isAtk ? Math.sin(cl((phase - 0.2) / 0.7) * Math.PI) * 4 : 0;
  const strike = (at) => { if (!isAtk) return [0, 0.08]; const t = phase - at; return t < -0.26 ? [0, 0.1] : t < 0 ? [-easeOutCubic((t + 0.26) / 0.26) * 0.6, cl((t + 0.26) / 0.2)] : t < 0.09 ? [mix(-0.6, 1, easeInCubic(t / 0.09)), 1 - t * 9] : [1 - easeOutCubic(cl((t - 0.12) / 0.26)), 0.1]; };
  const L = (x, s, col) => dleg(ctx, x + lean * 0.7, -20 + f * 12, x + s * 5 + (x > 0 ? 3 : -3) * f, Math.max(0, s) * 3, 6.4, col, x > 0 ? 3 : -4);
  L(-17, -c, ABYSS); L(13, c, ABYSS);
  ctx.save(); ctx.translate(lean, bob + f * 15);
  const sway = (i) => Math.sin(time * 1.3 + i * 2.2 + seed) * 1.8 + lag * 0.6;
  taper(ctx, [-20, -24, -36, -20, -40, -6 - f * 4, -57, -11 + sway(4) * 1.5 - f * 6], 17, 1.6, ABYSS, -1, CORAL);
  // old wings, folded: too heavy to fly now
  const fold = (x, y, s, skin) => { aFill(ctx, [x + 8, y + 12, x + 3, y - 12 + s, x - 4, y - 21 + s, x - 13, y - 13, x - 19, y - 14, x - 22, y - 5, x - 30, y - 1, x - 25, y + 6, x - 27, y + 14, x - 12, y + 12], skin, 1.7); for (const [a, b] of [[-19, -14], [-30, -1], [-27, 14]]) seg(ctx, x - 3, y - 18 + s, x + a, y + b, 1.3, A_INK, 'butt'); aLimb(ctx, x + 6, y + 10, x - 3, y - 19 + s, 3, ABYSS_L); aFill(ctx, [x - 5, y - 18 + s, x, y - 26 + s, x, y - 18 + s], PEARL, 1); }; fold(-6, -46, lag, CORAL_D);
  // three necks, far to near: high, middle, low. In death they give up one after the other.
  const N = [[5, 26, -80, 0.02, 0.36, 12, 16], [9, 46, -60, 0.1, 0.52, 14, 12], [11, 43, -33, 0.16, 0.68, 13, 5]];
  const neck = (i) => { const [bx, tx, ty, a0, at, rx, ry] = N[i], [s, o] = strike(at), g = easeInCubic(cl((d - i * 0.12) / 0.42)), X = tx + s * rx + sway(i) * 0.5 + g * (i ? 4 : 18), Y = mix(ty + s * ry + sway(i), -21 + i * 3, g), col = i === 1 ? ABYSS_L : ABYSS; taper(ctx, [bx, -36 + i * 5, bx + 18, -38 + i * 7 + g * 8, X - 20, Y + 6 + (1 - g) * (i === 2 ? -9 : 3), X, Y], 13, 6.6, col, 1, CORAL); dragonHead(ctx, X + 2, Y - 0.4, a0 + s * 0.24 + g * 0.2, d ? 0.4 * (1 - g) + 0.1 : o, 1.16, col, g > 0.8); };
  neck(0);
  const b = [-27, -22, -25, -36, -14, -45, 2, -46, 14, -42, 21, -32, 20, -20, 12, -12, -6, -10, -20, -12]; aFill(ctx, b, ABYSS, 2.1); aHatch(ctx, b, -8, 2, 0.35); flat(ctx, [-16, -14.6, 0, -13, 12, -14, 19, -22, 19.4, -28, 9, -20, -6, -17], BELLY); for (const [x, y] of [[-3, -17.4], [5, -18.6], [12.4, -22]]) seg(ctx, x, y, x + 1.6, y + 4.4, 1, A_INK, 'butt');
  neck(1); fold(-10, -41, lag, CORAL); neck(2);
  aFill(ctx, [6, -42, 14, -41, 23, -30, 22, -22, 17, -21, 16.4, -29, 11, -36, 5, -37], PLATE, 1.5); pearlHook(ctx, 18.4, -29.6, 3.4); // the one collar they share
  ctx.restore(); L(-11, c, ABYSS_L); L(9, -c, ABYSS_L);
}
const PLATE = '#3a4a55';

// ------------------------------------------------------------------ the warlord
// PRINCE NERION: he opened the sea gates himself, on his wedding day. A dragon's horns for a crown, a dragon's wing for a cloak, and a whip made of blades.
function prince(ctx, k) {
  const { isAtk, phase, time, seed, isWalk } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 4 + phase * 6);
  const cp = [-1, -19, -6.4, -18, -11 - lag * 0.6, -10, -17 + w * 0.6 - lag * 1.5, -3.6, -13 - lag, -3.4, -11.6 + w * 0.4 - lag, 0.6, -7, -2, -4, 0.6, -0.6, -4]; aFill(ctx, cp, DEEP, 1.7); aHatch(ctx, cp, -7, 1.7, 0.35); aFill(ctx, [-17 + w * 0.6 - lag * 1.5, -3.6, -13 - lag, -3.4, -11.6 + w * 0.4 - lag, 0.6, -7, -2, -4, 0.6, -2, -3.8, -8, -6, -14.4 - lag * 1.2, -6.4], CORAL, 1.1); for (const [x, y] of [[-14.4, -5], [-9.4, -1.4], [-4, -1]]) seg(ctx, -3, -17, x + w * 0.4 - lag, y, 1, A_INK, 'butt'); // ribbed like a wing
  hBoots(ctx, stride * 0.9, DEEP_D); ctx.save(); ctx.translate(0, bob);
  aLimb(ctx, -3, -16.4, -5.4, -11.4, 2.3, PEARL); disc(ctx, -5.2, -10, 1.6, SKIN); // resting hand
  const t = [-4.4, -16.4, -3.2, -18.8, 3.4, -18.8, 4.8, -16.2, 3, -11, 6 + stride * 0.8, -1.6, 2.4, -3, 0.4, -1, -5.8 + stride * 0.4, -1.6, -3.6, -11]; aFill(ctx, t, PEARL, 1.7); aHatch(ctx, t, -1.6, 1.5, 0.35); aFill(ctx, [0, -10.4, 2.2, -10.4, 3.6 + stride * 0.6, -2.4, 0.8, -2.2], DEEP, 1); aFill(ctx, [-3.8, -12, 3.4, -12, 3.4, -9.8, -3.8, -9.8], CORAL, 1);
  aFill(ctx, [-6.4, -15.4, -8, -20.6, -4, -22.4, -1.6, -18.6, 2.4, -18.4, 3.6, -16.4, -1, -15.4], DEEP, 1.4); pearlHook(ctx, 0.8, -16.2, 2.4); // high collar
  head(ctx, 0.4, -24, () => {
    aFill(ctx, [-4.4, 1.4, -4.8, -3, -2.4, -6.2, 2, -6.6, 4.6, -4, 1, -3, -1.8, -0.6], HAIR, 1.3);
    for (const [x, y, c] of [[1.6, 0, PEARL_D], [-1.4, 0.4, PEARL]]) aFill(ctx, [x - 1.4, y - 5, x + 1.6, y - 5.4, x + 0.2, y - 8.6, x - 3.6, y - 11.8, x - 10.6, y - 12.6, x - 5.4, y - 9.4], c, 1.3); aFill(ctx, [2, -5.4, 4, -9.4, 4.8, -5], CORAL, 1.1); // dragon's horns on a coral band
    aFill(ctx, [-4.8, -3.8, 4.6, -4.8, 4.4, -6.8, -4.4, -6], PEARL, 1);
  }, () => { aFill(ctx, [-1, -4, -4.6, -4, -7.4 - lag * 0.5, 3, -8.6 - lag, 11.6, -5 - lag * 0.6, 9, -3, 12, -1, 4], HAIR, 1.4); });
  // the whip: hangs in a curl when he stands, straightens when he strikes
  const wind = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : 1 - cl((phase - 0.32) / 0.12)) : 0, out = isAtk ? (phase < 0.36 ? 0 : phase < 0.52 ? easeOutCubic((phase - 0.36) / 0.16) : 1 - easeOutCubic(cl((phase - 0.6) / 0.4))) : 0;
  const hx = 7 - wind * 11 + out * 4, hy = -12 - wind * 11 - out * 4, s = Math.sin(time * 3 + seed) * 1.2, P = (a, b, c) => [mix(mix(a[0], b[0], wind), c[0], out), mix(mix(a[1], b[1], wind), c[1], out)];
  const c1 = P([9, -2], [-14, -26], [18, -24]), c2 = P([20, 2], [-24, -20], [26, -10]), e = P([20 + s * 0.5, -9 + s], [-21, -9], [37, -14]), an = Math.atan2(e[1] - c2[1], e[0] - c2[0]);
  aLimb(ctx, 3, -16.4, (3 + hx) / 2 + 0.6, (-16.4 + hy) / 2 + 1.4, 2.3, PEARL); aLimb(ctx, (3 + hx) / 2 + 0.6, (-16.4 + hy) / 2 + 1.4, hx, hy, 2.2, PEARL);
  const body = (lw, c, cap = 'round') => { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.bezierCurveTo(...c1, ...c2, ...e); ctx.lineCap = cap; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.stroke(); }; body(2.6, A_INK); ctx.lineCap = 'butt'; ctx.setLineDash([4.6, 1.8]); body(6, A_INK, 'butt'); ctx.setLineDash([3.4, 3]); ctx.lineDashOffset = -0.6; body(3.8, '#dfe6ea', 'butt'); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.save(); ctx.translate(...e); ctx.rotate(an); aFill(ctx, [-2, -1.4, 1, -3.4, 9, 0, 1, 3.4, -2, 1.4], STEEL, 1.3); ctx.restore();
  aLimb(ctx, hx - 3.4, hy - 2.4, hx + 1, hy + 0.6, 1.8, CORAL); disc(ctx, hx, hy, 1.9, SKIN);
  if (out > 0.75 && phase < 0.62) for (const q of [-0.5, 0, 0.5]) seg(ctx, e[0] + 9, e[1] + q * 6, e[0] + 13, e[1] + q * 13, 1.3, A_INK);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: DROWNED_UNIT_TYPES[id], wide: true, shadow: [8, 4], ...def });
reg('drowned_blade', { paint: blade, reach: [18, -12], box: { w: 104, h: 108, ax: 48, ay: 74 } });
reg('drowned_spiner', { paint: spiner, ranged: true });
reg('drowned_dancer', { paint: dancer, reach: [18, -14] });
reg('drowned_netter', { paint: netter, ranged: true, box: { w: 140, h: 96, ax: 62, ay: 74 } });
reg('drowned_drake', { paint: drake, shadow: [22, 5.2], reach: [44, -20], customDeath: true, box: { w: 140, h: 100, ax: 66, ay: 82 } });
reg('drowned_dragon', { paint: dragon, shadow: [22, 5.8], reach: [44, -8], customDeath: true, box: { w: 150, h: 160, ax: 72, ay: 120 } });
reg('drowned_sisters', { paint: sisters, heavy: true, shadow: [30, 7.6], reach: [58, -40], customDeath: true, box: { w: 176, h: 136, ax: 84, ay: 116 } });
reg('drowned_prince', { paint: prince, reach: [40, -14], box: { w: 124, h: 100, ax: 56, ay: 78 } });
