// js/groveArt.js
// The Walking Wood, drawn simple and bold: moss-green elves, white birch and golden leaves. Half of the army is
// the forest itself. Badge: a golden leaf. Meta: js/groveMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { GROVE_UNIT_TYPES } from './groveMeta.js';
import { mix, disc, gait, arm, pole, along, taper, wingBeat, steed } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots } = WOODCUT_KIT;
export const MOSS = '#5f7d31', MOSS_L = '#8dab4c', MOSS_D = '#384a20', GOLD = '#ebb63a', GOLD_L = '#ffe391', GOLD_D = '#b97f28', BIRCH = '#f2ecde', BIRCH_D = '#bfb6a2', BARK = '#6d5343', BARK_L = '#937560', BARK_D = '#44332b', BERRY = '#d03c34';
const SKIN = '#e9c49d', HAIR = '#9a5530', FOX = '#d8662c', FOX_D = '#a5471f', STEEL = '#cdd5c6', OWL = '#a98a68', OWL_D = '#7a5f48';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** A leaf growing from (x, y) along a: length l, half width w. The badge is a golden one. */
export function leaf(ctx, x, y, a, l, w, c = GOLD, lw = 1.2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [0, 0, l * 0.22, -w * 0.9, l * 0.55, -w, l, 0, l * 0.55, w, l * 0.22, w * 0.9], c, lw); seg(ctx, 0, 0, l * 0.74, 0, lw * 0.75, A_INK, 'butt'); ctx.restore();
}
/** Clump of leaves, round and ragged. */
export function clump(ctx, x, y, r, c, turn = 0, lw = 1.7) {
  const p = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + turn, q = r * (i % 2 ? 0.84 : 1.06 + ((i * 7) % 5) * 0.02); p.push(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.86); } aFill(ctx, p, c, lw);
  for (const [e, f] of [[-0.4, -0.3], [0.3, -0.45], [0.1, 0.2], [-0.5, 0.3]]) seg(ctx, x + e * r, y + f * r, x + e * r + r * 0.2, y + f * r + r * 0.12, 1, A_INK, 'butt');
}
/** The black dashes of birch bark: [x, y, half length, ...]. */
export const marks = (ctx, m, w = 1.3) => { for (let i = 0; i < m.length; i += 3) seg(ctx, m[i] - m[i + 2], m[i + 1], m[i] + m[i + 2], m[i + 1] + 0.4, w, A_INK, 'butt'); };
/** Falling leaves around a point, q 0..1. */
function shed(ctx, q, list) { if (q <= 0 || q >= 1) return; for (const [x, y, a, h] of list) { ctx.save(); ctx.globalAlpha *= Math.min(1, (1 - q) * 3); leaf(ctx, x + Math.sin(q * 7 + a) * 5, y + q * h, a + q * 4, 6, 2.2, GOLD, 0.9); ctx.restore(); } }

/** Moss jerkin with a skirt of leaves. */
export function jerkin(ctx, stride = 0, lag = 0) {
  const t = [-4.6, -16, -3.2, -18, 3.2, -18, 4.8, -16, 3.6, -8, -4, -8]; for (const [x, a, c] of [[-3.4, 2.05, MOSS_L], [3.4, 1.05, MOSS_L], [0, 1.57, GOLD]]) leaf(ctx, x, -9.4, a + stride * 0.12 - lag * 0.05, 8, 2.9, c, 1.1);
  aFill(ctx, t, MOSS, 1.6); aHatch(ctx, t, -1.4, 1.5, 0.4); aFill(ctx, [-4.2, -10.4, 3.9, -10.4, 4, -8.2, -4.3, -8.2], BARK, 1);
}
/** Friendly long-eared face. */
export function head(ctx, x, y, hat, back) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-4.4, -2, -2.8, -5.2, 3.6, -5.2, 5, -0.8, 6.3, 1.4, 5, 2.2, 4.4, 4.6, 1.6, 5.8, -1.8, 4.8, -4.4, 2], SKIN, 1.3);
  seg(ctx, 2.9, -1.8, 2.9, 0.1, 1.5, A_INK, 'butt');
  hat(); aFill(ctx, [0.4, 1.8, -1.8, 1.8, -8.6, -3.2, -2, -1.8, 0.6, -0.4], SKIN, 1.1); ctx.restore();
}
export const hairdo = (ctx, lag, c = HAIR) => { aFill(ctx, [-4.8, 1.6, -5, -3, -2.6, -6.6, 2, -7, 5, -4.4, 1.6, -3.4, -1.6, -1], c, 1.3); };

/** Helmet: the cap of a giant acorn, stalk and all. */
const acornCap = (ctx) => { seg(ctx, -0.4, -8, -2, -12.4, 3.4, A_INK); seg(ctx, -0.4, -8, -2, -12, 1.6, BARK); const c = [-6.4, -1.6, -6, -5, -3, -8.6, 1.4, -9.2, 5, -6.8, 6.4, -3.4, 6.2, -2.4]; aFill(ctx, c, BARK_L, 1.5); for (const [a, b, e, f] of [[-5.4, -4.4, 5, -5.8], [-3.8, -7, 3.6, -7.6], [-2.6, -2, -2, -8.4], [1.6, -2.4, 1.4, -8.8]]) seg(ctx, a, b, e, f, 0.8, A_INK, 'butt'); };

// LEAF GUARD: the line soldier. A birch spear, and a leaf as big as a door for a shield.
function guard(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), th = isAtk ? (phase < 0.36 ? -easeOutCubic(phase / 0.36) : phase < 0.52 ? mix(-1, 1.5, easeInCubic((phase - 0.36) / 0.16)) : mix(1.5, 0, easeOutCubic((phase - 0.58) / 0.42))) : 0;
  hBoots(ctx, stride, BARK); ctx.save(); ctx.translate(Math.max(0, th) * 1.6, bob);
  leaf(ctx, -2.6, -17, 2.1 - lag * 0.06, 15, 4.6, MOSS_D, 1.4); // a leaf for a cloak
  const hx = -5.4 + th * 6, hy = -11.4; ctx.save(); ctx.translate(hx, hy); ctx.rotate(isAtk ? 0.03 : 0.13 + stride * 0.03); aLimb(ctx, -13, 0, 23, 0, 1.6, BIRCH); marks(ctx, [-8, -0.2, 0.8, 14, -0.2, 0.8]); leaf(ctx, 22, 0, 0, 10, 2.7, STEEL, 1.3); seg(ctx, 21.4, -2, 21.4, 2, 2, GOLD, 'butt'); ctx.restore();
  jerkin(ctx, stride, lag); arm(ctx, -3.4, -15.8, -5.8 + th * 2, -12.6, hx, hy, 2.3, MOSS_L, SKIN);
  head(ctx, 0.2, -22.8, () => { hairdo(ctx, lag); acornCap(ctx); });
  ctx.translate(6.8, -16.6 + lag * 0.2); leaf(ctx, 0, -5, 1.5, 21, 6.2, GOLD, 1.7); for (const y of [0, 4.4, 8.6]) { seg(ctx, 0.2, y, 3.8, y - 2.4, 0.9, A_INK, 'butt'); seg(ctx, 0.4, y, -3.4, y - 2, 0.9, A_INK, 'butt'); }
  ctx.restore();
}
// FAR BOW: the bow is taller than the archer. It reaches your wall before your bowmen can answer.
function archer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), R = 0.6, up = isAtk ? cl(phase / 0.2) * (1 - cl((phase - 0.84) / 0.16)) : 0, pull = isAtk && phase < R ? easeOutCubic(cl((phase - 0.16) / 0.34)) : 0, twang = isAtk && phase >= R ? Math.max(0, 1 - (phase - R) / 0.2) : 0;
  hBoots(ctx, stride, BARK); ctx.save(); ctx.translate(0, bob);
  leaf(ctx, -2.4, -17.4, 2 - lag * 0.08, 16, 5, MOSS_D, 1.4); leaf(ctx, -7.4, -18, 0.95, 12, 2, BARK, 1.1); for (const e of [0, 2]) seg(ctx, -8 + e, -18.6 - e * 0.5, -10 + e, -21.6 - e * 0.5, 1.6, GOLD); // quiver
  jerkin(ctx, stride, lag);
  const bx = mix(6.6 + stride, 10.6, up), by = mix(-9, -17, up), a = mix(0.62, 0, up); if (!isAtk || up < 1) arm(ctx, -3.2, -16, mix(-5.4, -6, up), mix(-11.8, -15, up), mix(-4.6 - stride, 4 - pull * 9, up), mix(-8, -17, up), 2.2, MOSS_L, SKIN);
  ctx.save(); ctx.translate(bx, by); ctx.rotate(a); const s = -3.4 - pull * 11 + twang * Math.sin(phase * 90) * 1.4;
  seg(ctx, -3.4 - pull * 1.6, -18, s, 0, 0.9, A_INK); seg(ctx, -3.4 - pull * 1.6, 18, s, 0, 0.9, A_INK); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3.8 - pull * 1.6, -19); ctx.bezierCurveTo(3 + pull, -11, -0.6, -5, 0, 0); ctx.bezierCurveTo(-0.6, 5, 3 + pull, 11, -3.8 - pull * 1.6, 19); }, 2, BIRCH); for (const y of [-12, -7, 7.6, 12.6]) seg(ctx, -0.6, y, 1.6, y, 1.1, A_INK, 'butt'); aFill(ctx, [-1.6, -2.6, 1.6, -2.6, 1.6, 2.6, -1.6, 2.6], GOLD, 1);
  if (isAtk && phase > 0.1 && phase < R) { aLimb(ctx, s, 0, 10, 0, 0.9, BARK_L); leaf(ctx, 8.6, 0, 0, 5, 1.7, STEEL, 1); leaf(ctx, s + 4, 0, Math.PI, 5, 1.6, GOLD, 0.9); } ctx.restore();
  head(ctx, 0.2, -22.8, () => { const h = [-4.6, 5, -6, 0, -5.6, -4, -10 - lag * 0.4, -7, -3, -8.2, 3, -7.4, 5.4, -3.6, 1.2, -3.6, -1.2, -0.6, -1.2, 4.6]; aFill(ctx, h, MOSS, 1.5); aHatch(ctx, h, -2.4, 1.4, 0.4); leaf(ctx, -0.6, -6.6, -2.5, 7, 1.9, GOLD, 1); });
  if (isAtk && up >= 1) arm(ctx, -3.2, -16, -8 - pull * 1.6, -17.4, bx + s, by, 2.2, MOSS_L, SKIN); arm(ctx, 3, -16, mix(5.4, 7, up), mix(-12, -16.6, up), bx, by, 2.2, MOSS_L, SKIN);
  ctx.restore();
}
// TWIGLING: a knot of roots that woke up angry. They come out of the trees in dozens.
function twigling(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), up = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.52 ? 1 - easeInCubic((phase - 0.32) / 0.2) * 1.6 : -0.6 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0, hop = Math.max(0, -up) * 5;
  ctx.save(); ctx.translate(hop, 0); for (const s of [-1, 1]) { const f = s * 4.4 + stride * s * -4.4, u = Math.max(0, stride * -s) * 2; aLimb(ctx, s * 2, -8, s * 3.4 - stride * s, -4.4 - u, 1.7, BARK); aLimb(ctx, s * 3.4 - stride * s, -4.4 - u, f, -0.8 - u, 1.5, BARK); for (const e of [-3.4, 0.4, 3.8]) seg(ctx, f, -1.2 - u, f + e, 0.4 - u, 1.7, A_INK); }
  ctx.translate(0, bob); const claw = (x, y, a, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aLimb(ctx, 0, 0, 6.4, 1.4, 1.7, c); aLimb(ctx, 6.4, 1.4, 11.4, -0.8, 1.5, c); for (const e of [-0.7, 0, 0.7]) aFill(ctx, [11, -1.6, 11.6 + Math.cos(e) * 5.4, -0.8 + Math.sin(e) * 5.4, 11.4, 0.6], BIRCH, 0.9); aFill(ctx, [5, 0, 6.6, -3.4, 7.6, 0.6], c, 0.9); ctx.restore(); };
  claw(-3.4, -13, 2.2 - up * 1.5 + stride * 0.2, BARK_D);
  for (const [a, l, c] of [[-2.7, 11, GOLD_D], [-2.25, 13, GOLD], [-1.8, 14, GOLD], [-1.35, 13, GOLD], [-0.9, 10.6, GOLD_D]]) leaf(ctx, Math.cos(a) * 3, -17 + Math.sin(a) * 2, a - lag * 0.05, l, 2.9, c, 1.2);
  const b = [-5.6, -9, -7, -14, -4.6, -19, 0.6, -20, 5.4, -18.4, 7, -13.6, 5, -8.6, 0.4, -6]; aFill(ctx, b, BARK, 1.7); aHatch(ctx, b, -1.4, 1.5, 0.45); aFill(ctx, [-1, -15.8, 2, -17, 7, -15.6, 6.4, -12, 1, -11.6], BARK_D, 1);
  blob(ctx, 1.8, -14.2, 1.3, GOLD_L); blob(ctx, 5, -14.2, 1.2, GOLD_L); aFill(ctx, [1.4, -10.4, 5.4, -10.6, 3.6, -8.6 + Math.max(0, up)], A_INK, 0.6); leaf(ctx, -4.4, -10, 2.4, 4.4, 1.6, MOSS_L, 0.9);
  if (up < -0.05) aSlash(ctx, 20, -0.8, 0.5, 0.6); claw(4, -12.6, up >= 0 ? mix(1, -1.5, up) : mix(1, 0.3, -up / 0.6), BARK); ctx.restore();
}
// GARDENER: plants a hedge where she likes, and it grows while you watch. Arrows do not go through it.
function gardener(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), dig = isAtk ? (phase < 0.3 ? easeOutCubic(phase / 0.3) * -0.6 : phase < 0.5 ? mix(-0.6, 1, easeInCubic((phase - 0.3) / 0.2)) : 1 - easeOutCubic(cl((phase - 0.72) / 0.28))) : 0, low = Math.max(0, dig);
  hBoots(ctx, stride, BARK); ctx.save(); ctx.translate(low * 2.4, bob + low * 2.2); ctx.rotate(low * 0.16);
  const s = [-12.4, -17.4, -4, -18.6, -4.4, -7.4, -10.6, -6.6]; for (const [x, a, l, c] of [[-10.6, -1.95, 9, MOSS_L], [-5.6, -1.25, 9.6, MOSS_L], [-8.2, -1.6, 12, GOLD]]) leaf(ctx, x, -17, a - lag * 0.06, l, 2.6, c, 1.1); aFill(ctx, s, BARK_L, 1.6); for (const y of [-14.4, -11.4, -8.8]) seg(ctx, -11.8, y, -4.4, y - 0.6, 1, A_INK, 'butt'); // basket of saplings
  jerkin(ctx, stride, lag); aFill(ctx, [-4.4, -8.4, 3.6, -8.4, 4.8 + stride, -2.4, -5.2, -2.4], BIRCH, 1.3);
  const hx = mix(6.4 + stride, 8.6, low) + Math.min(0, dig) * 2, hy = mix(-9, -9.4, low) + Math.min(0, dig) * 7, a = mix(1.15, 1.36, Math.abs(dig)); ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); aLimb(ctx, -12, 0, 5, 0, 1.6, BIRCH); seg(ctx, -12, -2.6, -12, 2.6, 2.4, BARK); aFill(ctx, [4.6, -3, 10, -3, 13, 0, 10, 3, 4.6, 3], STEEL, 1.3); ctx.restore(); arm(ctx, -3, -15.8, -0.4, -12.4, hx - 3.4, hy - 7, 2.2, MOSS_L, SKIN); arm(ctx, 3.2, -15.8, mix(6.4, 7, low), mix(-12.4, -13, low), hx, hy, 2.2, MOSS_L, SKIN);
  head(ctx, 0.4, -22.8, () => { inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3.4, 1); ctx.quadraticCurveTo(-7, 4, -5.6 - lag * 0.5, 9.4); }, 2.2, HAIR); hairdo(ctx, lag); aFill(ctx, [-11, -2.4, -6.4, -6, -0.6, -9.4, 5.4, -7.4, 11, -2, 5, -3.6, 0, -4, -5.4, -3.2], MOSS_L, 1.5); seg(ctx, -0.6, -9, -0.8, -4.4, 1, A_INK, 'butt'); seg(ctx, -1, -6.4, -6.4, -4.4, 0.9, A_INK, 'butt'); seg(ctx, -1, -6.4, 5.4, -4.8, 0.9, A_INK, 'butt'); seg(ctx, -0.6, -9.2, -1.6, -12.4, 1.8, MOSS_D); }); // a burdock leaf for a hat
  ctx.restore(); if (isAtk && phase > 0.5) { const g = easeOutCubic(cl((phase - 0.52) / 0.24)) * (1 - cl((phase - 0.9) / 0.1)); for (const [e, l] of [[-1.9, 7], [-1.25, 7], [-1.57, 11]]) leaf(ctx, 16, 0, e, l * g + 0.1, 2.2 * g, e === -1.57 ? GOLD : MOSS_L, 1); }
}
/** Thorn hedge, centre of its foot at (x, y), w wide, grown by k 0..1. */
export function hedge(ctx, x, y, w, k, time = 0) {
  if (k <= 0) return; const n = Math.max(2, Math.round(w / 13)); ctx.save(); ctx.beginPath(); ctx.ellipse(x, y + 1, w * 0.54, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  for (let i = 0; i < n; i++) { const g = easeOutCubic(cl(k * 1.6 - (Math.abs(i - (n - 1) / 2) / n) * 0.9)), X = x - w / 2 + (w * (i + 0.5)) / n, h = (21 + (i % 2) * 4) * g; if (g <= 0) continue; for (const e of [-4, 3]) aLimb(ctx, X + e * 0.4, y, X + e, y - h * 0.8, 1.6, BARK); clump(ctx, X, y - h * 0.4, 8 * g, MOSS_D, i * 2, 1.5); clump(ctx, X, y - h * 0.74, 9.4 * g, i % 2 ? MOSS : MOSS_L, i + Math.sin(time * 2 + i) * 0.04, 1.6); for (const [a, r] of [[-2.4, 9], [-1.4, 10], [-0.5, 9]]) aFill(ctx, [X + Math.cos(a - 0.2) * 6 * g, y - h * 0.72 + Math.sin(a - 0.2) * 5 * g, X + Math.cos(a) * (r + 3) * g, y - h * 0.72 + Math.sin(a) * (r + 2) * g, X + Math.cos(a + 0.2) * 6 * g, y - h * 0.72 + Math.sin(a + 0.2) * 5 * g], BARK_D, 0.9); if (g > 0.8) disc(ctx, X + 2, y - h * 0.6, 1.5, BERRY, 0.9); } ctx.restore();
}

// ------------------------------------------------------------------ in the saddle
function fallOf(k) { const p = k.state === 'death' ? k.phase : 0; return { p, fold: easeInCubic(cl(p / 0.45)), off: cl((p - 0.12) / 0.5) }; }
function thrown(ctx, d, h) { if (!d.p) return; const t = easeOutCubic(d.off); ctx.translate(-19 * t, h * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
/** Seated rider from the waist up, waist at (0, 0). */
function rider(ctx, lag, hat) { leaf(ctx, -2, -9.4, 2.5 - lag * 0.1, 12, 3.8, MOSS_D, 1.2); const t = [-4, -8.4, -2.8, -10.4, 3, -10.4, 4.4, -8.4, 3.6, 1.4, -4, 1.4]; aFill(ctx, t, MOSS, 1.5); aHatch(ctx, t, -1.2, 1.4, 0.4); aFill(ctx, [-3.9, -3, 3.8, -3, 3.8, -0.8, -4, -0.8], GOLD, 1); head(ctx, 0.2, -15.2, hat); }
// FOX RIDER: a fox as big as a horse. It goes round your shields and comes out among the bowmen.
function fox(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = fallOf(k), w = phase * TAU, g = isWalk ? Math.sin(w) : 0, leap = isWalk ? Math.max(0, Math.cos(w)) * 4 : 0, bob = isWalk ? -leap : Math.sin(time * 2 + seed) * 0.4;
  const back = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.5 ? 1 - easeInCubic((phase - 0.32) / 0.18) * 2 : -1 + easeOutCubic(cl((phase - 0.56) / 0.44))) : 0, push = Math.max(0, -back) * 8 - Math.max(0, back) * 4, Y = -17 + bob + d.fold * 11;
  const L = (x, s, c, far) => { const f = x + s * g * 8 + push * 0.4 + d.fold * (x > 0 ? 8 : -6), ky = Y + 8 + d.fold * 1; aLimb(ctx, x + push * 0.7, Y + 2, x + s * g * 3 + push * 0.5 + (x > 0 ? 1 : -2.4), ky, 2.5, far ? FOX_D : FOX); aLimb(ctx, x + s * g * 3 + push * 0.5 + (x > 0 ? 1 : -2.4), ky, f, -1.6 - leap * 0.7, 1.7, c); aFill(ctx, [f - 1.6, -2.8 - leap * 0.7, f + 1.6, -2.8 - leap * 0.7, f + 4, 0.2 - leap * 0.7, f - 1.8, 0.2 - leap * 0.7], c, 1); };
  L(-9, -1, A_INK, true); L(11, 1, A_INK, true); ctx.save(); ctx.translate(push, 0); ctx.rotate(isWalk ? -g * 0.05 : 0);
  const ty = isWalk ? g * 3 : Math.sin(time * 1.6 + seed) * 2.4, T = [-10, Y - 2, -17, Y - 1, -22, Y - 10 + ty + d.fold * 10, -33, Y - 11 + ty + d.fold * 12]; taper(ctx, T, 5, 14, FOX); clumpTail(ctx, -35, Y - 11 + ty + d.fold * 12); // the brush, with its white tip
  const b = [-13.4, Y + 1, -12, Y - 5, -4, Y - 5.6, 7, Y - 7, 14, Y - 6, 15.4, Y, 10, Y + 5, 2, Y + 2.8, -7, Y + 4.6]; aFill(ctx, b, FOX, 1.7); aHatch(ctx, b, -4, 1.6, 0.35);
  const hx = 21 + Math.max(0, -back) * 4 - Math.max(0, back) * 3, hy = Y - 13 + Math.max(0, -back) * 6 + lag * 0.6 + d.fold * 14; taper(ctx, [9, Y - 2, 15, Y - 3, 16, Y - 9 + d.fold * 8, hx, hy], 13, 8, FOX); aFill(ctx, [11, Y + 3.4, 17.4, Y - 5 + d.fold * 4, hx + 3, hy + 4, 18.6, Y + 1.4 + d.fold * 3, 14.4, Y + 1.6, 13.4, Y + 6], BIRCH, 1.2);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.16 + d.fold * 0.3 + Math.max(0, -back) * 0.12); aFill(ctx, [-2.6, -4, -3.4, -12, 1.6, -5.4], FOX_D, 1.2); const o = isAtk && back > 0 ? back : 0; if (o > 0.1) aFill(ctx, [2, 2, 13, 3 + o * 4, 4, 5], BIRCH, 1.1);
  aFill(ctx, [-5.6, -1, -3.4, -5.4, 3, -6, 7.4, -2.4, 15, -0.4, 14.6, 1.6, 7, 3, 1, 5, -4.4, 4], FOX, 1.6); flat(ctx, [3.4, 1.4, 13.6, 1.2, 7, 2.5, 1, 4.3, -2.4, 3.6], BIRCH); aFill(ctx, [0, -5.2, 1, -13.4, 5, -4.4], FOX, 1.3); flat(ctx, [1.4, -6, 1.7, -10.4, 3.6, -5.4], A_INK); disc(ctx, 14.6, 0.2, 1.3, A_INK, 0.6); seg(ctx, 3.8, -2.4, 6.6, -1.2, 1.7, A_INK, 'butt'); blob(ctx, 5.2, -1.6, 0.7, GOLD_L); ctx.restore();
  ctx.save(); ctx.translate(-1, Y - 6.4); aFill(ctx, [-6, -0.6, 6, -0.6, 6.4, 4.4, 0.4, 8.4, -6.4, 4.4], MOSS, 1.4); leaf(ctx, 0, 0.6, 1.57, 6.4, 2, GOLD, 0.9); thrown(ctx, d, 20); aLimb(ctx, 0.4, -0.4, 5, 2.4, 2.4, BARK); aLimb(ctx, 5, 2.4, 3.6, 7.4, 2, BARK); rider(ctx, lag, () => { hairdo(ctx, lag); acornCap(ctx); });
  const q = isAtk ? ease(phase, 0.25) : 0; ctx.save(); ctx.translate(5, -4.8); ctx.rotate(mix(-0.12, 0.1, q)); aLimb(ctx, -14, 0, 23, 0, 1.5, BIRCH); marks(ctx, [-8, -0.2, 0.8, 12, -0.2, 0.8]); leaf(ctx, 22, 0, 0, 9.6, 2.6, STEEL, 1.2); ctx.restore(); arm(ctx, -1.6, -8.4, 0.4, -3.8, 5, -4.8, 2.1, MOSS_L, SKIN); ctx.restore(); ctx.restore();
  L(-6, 1, A_INK); L(8.4, -1, A_INK);
}
function clumpTail(ctx, x, y) { aFill(ctx, [x + 5, y - 7, x - 2, y - 7.4, x - 9.6, y - 3.4, x - 6.4, y - 1.6, x - 10, y + 2.6, x - 2, y + 6.8, x + 5, y + 7, x + 2.4, y + 3.4, x + 5.6, y, x + 2.4, y - 3.6], BIRCH, 1.5); }

/** Broad round-tipped wing from (x, y); up -1..1, side +1 near, -1 far. */
function wing(ctx, x, y, up, tip, side, s, c, bar) {
  const V = (r, u) => (-r * Math.sin(u * 1.1) + side * r * Math.cos(u * 1.1) * 0.5) * s, P = (r, q) => [x + q * s, y + V(Math.min(r, 20), up) + (r > 20 ? V(r - 20, tip) : 0)];
  const pts = [x + 7 * s, y, ...P(14, 9), ...P(27, 6), ...P(36, 0)]; for (const [r, q, e] of [[39, -6, 34], [37, -13, 31], [32, -18, 27], [25, -21, 20], [17, -22, 12], [9, -20, 5]]) pts.push(...P(r, q), ...P(e, q + 1.4)); pts.push(x - 10 * s, y + 3); aFill(ctx, pts, c, 1.7);
  for (const q of [-4, -11]) { const a = P(6, q), b = P(20, q + 1), e = P(33, q + 1.5); seg(ctx, ...a, ...b, 2.2, bar, 'butt'); seg(ctx, ...b, ...e, 2.2, bar, 'butt'); }
}
/** The owl around (0, 0), flying to +X with its round face turned to you. o: { flap, crew, lag, aim 0..1 (the rider draws), shot } */
export function owlBody(ctx, { flap = wingBeat(0), crew = true, bow = true, lag = 0, aim = 0, shot = 0, limp = 0 }) {
  const up = flap() * 0.7 + 0.2, tip = flap(0.8) * 0.85; ctx.save(); ctx.translate(0, flap(0.5) * 1.6);
  wing(ctx, 0, -4, up, tip, -1, 0.86, OWL_D, BARK_D); aFill(ctx, [-9, -4, -21, -6, -25, -1, -22, 2, -24, 6, -17, 6.4, -8, 5], OWL_D, 1.5); for (const y of [-2, 2.6]) seg(ctx, -12, y - 0.4, -21.6, y - 0.4, 1.7, BARK_D, 'butt');
  const b = [-12, -2, -8, -8, 3, -9.4, 11, -6, 12, 2, 6, 8, -4, 8.6, -10, 4]; aFill(ctx, b, OWL, 1.8); flat(ctx, [-4, 7.4, -1, 1.4, 8, -1, 11, 1.8, 5.6, 7], BIRCH); for (const [x, y] of [[0, 4], [4, 2.4], [3, 5.8], [7.4, 3.6]]) seg(ctx, x - 1.2, y, x + 1.2, y + 0.8, 1.2, BARK_D, 'butt');
  for (const e of [-1, 4]) { aLimb(ctx, e, 7, e - 1, 10, 1.7, BIRCH); for (const q of [-2.4, 0, 2.4]) seg(ctx, e - 1, 10.4, e - 1 + q, 13.4, 1.5, A_INK); }
  ctx.save(); ctx.translate(13.4, -6.4 + limp * 4); ctx.rotate(limp * 0.5); aFill(ctx, [-7, -6, -8.4, -12, -2, -9, 3, -9, 8.6, -12.4, 7.6, -5.6], OWL, 1.4); disc(ctx, 0, 0, 8.6, OWL, 1.8); aFill(ctx, [0.8, -5.4, 4.4, -6.6, 7.4, -3, 7, 2, 4, 5.6, 0.8, 7, -2.6, 5.4, -5.6, 1.6, -5.6, -3.4, -2.6, -6.6], BIRCH, 1.1);
  for (const e of [-2.4, 4]) { if (limp > 0.5) seg(ctx, e - 1.6, -0.6, e + 1.6, -0.2, 1.3, A_INK); else { disc(ctx, e, -0.8, 2.5, GOLD, 1.1); blob(ctx, e + 0.3, -0.8, 1.2, A_INK); } } aFill(ctx, [-0.2, 0.6, 2, 0.6, 1, 4], BARK_D, 0.8); ctx.restore();
  if (crew) { ctx.save(); ctx.translate(-2, -8.6); aFill(ctx, [-5, -0.4, 5, -0.4, 5.4, 4, -5.4, 4], MOSS, 1.2); aLimb(ctx, 0, 0, 4, 2.4, 2.3, BARK); aLimb(ctx, 4, 2.4, 2, 6.4, 1.9, BARK); bow ? bowman(ctx, lag, aim, shot) : reins(ctx, lag); ctx.restore(); }
  wing(ctx, -2, -3, up, tip, 1, 1, OWL, OWL_D); ctx.restore();
}
/** The rider in his pointed cap, his arms left out. */
export function capped(ctx, lag) { rider(ctx, lag, () => { const h = [-4.6, 5, -6, 0, -5.6, -4, -10 - lag * 0.4, -7, -3, -8.2, 3, -7.4, 5.4, -3.6, 1.2, -3.6, -1.2, -0.6, -1.2, 4.6]; aFill(ctx, h, MOSS, 1.5); aHatch(ctx, h, -2.4, 1.4, 0.4); }); }
/** ... both hands on the owl's neck. */
function reins(ctx, lag) { capped(ctx, lag); arm(ctx, -1.6, -8.4, 2, -5, 8, -3.4, 2, MOSS_L, SKIN); arm(ctx, 2.6, -8.4, 5.6, -6, 10, -3, 2, MOSS_L, SKIN); }
function bowman(ctx, lag, aim, shot) {
  capped(ctx, lag);
  ctx.save(); ctx.translate(7.4, -7); ctx.rotate(0.5); const s = -2 - aim * 7; seg(ctx, -2, -10, s, 0, 0.8, A_INK); seg(ctx, -2, 10, s, 0, 0.8, A_INK); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-2.4, -10.6); ctx.quadraticCurveTo(3.4, 0, -2.4, 10.6); }, 1.7, BIRCH); if (aim > 0) { aLimb(ctx, s, 0, 8, 0, 0.8, BARK_L); leaf(ctx, 7, 0, 0, 4, 1.4, STEEL, 0.9); } if (shot > 0) for (const e of [0, 6]) seg(ctx, 12 + shot * 12 + e, 0, 15 + shot * 12 + e, 0, 1.2, A_INK); ctx.restore();
  const a = 0.5, hx = 7.4 + Math.cos(a) * (-2 - aim * 7), hy = -7 + Math.sin(a) * (-2 - aim * 7); arm(ctx, -1.6, -8.4, -3 - aim * 1.6, -6.4, hx, hy, 2, MOSS_L, SKIN); arm(ctx, 2.6, -8.4, 5, -7, 7.4, -7, 2, MOSS_L, SKIN);
}
/** Live drawing of an owl h px above its ground point; its shadow stays down there. shot 0..1 after the arrow has left. */
export function drawGroveOwl(ctx, x, y, { h = 50, facing = 1, scale = 1, pitch = 0, time = 0, glide = 0, aim = 0, shot = 0 } = {}) {
  const q = Math.max(0.55, 1 - h / 170), flap = wingBeat(time * 4.6, 0.25 + Math.sin(time * 1.3) * 0.14, glide), sp = 0.8 + flap(-Math.PI / 2) * 0.2; ctx.save(); ctx.lineJoin = 'round'; ctx.save(); ctx.translate(x, y); ctx.scale(facing * scale * q, scale * q * 0.5);
  flat(ctx, [22, 0, 18, -8, 9, -9, 6, -30 * sp, -4, -37 * sp, -16, -30 * sp, -19, -10, -26, -5, -26, 5, -19, 10, -16, 30 * sp, -4, 37 * sp, 6, 30 * sp, 9, 9, 18, 8], `rgba(23, 17, 10, ${(0.36 * q).toFixed(2)})`); ctx.restore();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); owlBody(ctx, { flap, aim, shot, lag: Math.sin(time * 3) }); ctx.restore();
}
// OWL RIDER: you do not hear it coming. An archer on its back shoots down over the wall.
function owl(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), aim = isAtk ? (phase < 0.55 ? easeOutCubic(cl((phase - 0.1) / 0.34)) : 0) : 0, shot = isAtk && phase >= 0.55 ? cl((phase - 0.55) / 0.2) : 0;
  ctx.save(); ctx.translate(0, mix(-42 + Math.sin(time * 1.8 + seed) * 1.8, -9, f)); ctx.rotate(d ? 0.4 * Math.sin(cl(d / 0.6) * Math.PI) : 0); owlBody(ctx, { flap: wingBeat(d ? mix(1.5, -0.4, f) : (isWalk || isAtk ? phase * TAU : time * 4) + seed), aim, shot: shot < 1 ? shot : 0, crew: !d, lag: Math.sin(time * 3 + seed), limp: f }); ctx.restore();
  if (d) { const o = cl(d / 0.62); ctx.save(); ctx.translate(-2 - 24 * o, mix(-50, -4, easeInCubic(o)) - Math.sin(o * Math.PI) * 6); ctx.rotate(-1.5 * easeOutCubic(o)); bowman(ctx, 0, 0, 0); ctx.restore(); }
}

// OLD BIRCH: it stood here before the castle did. It has come back for its place.
function birch(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, w = phase * TAU, c = isWalk ? Math.sin(w) : 0, sway = Math.sin(time * 1.1 + seed) * 0.018, up = isAtk ? (phase < 0.38 ? easeOutCubic(phase / 0.38) : phase < 0.55 ? 1 - easeInCubic((phase - 0.38) / 0.17) * 1.7 : -0.7 * (1 - easeOutCubic(cl((phase - 0.62) / 0.38)))) : 0;
  const fall = d ? (d < 0.24 ? Math.sin((d / 0.24) * Math.PI) * 0.05 : easeInCubic(cl((d - 0.24) / 0.42)) * -1.52) : 0, land = cl((d - 0.66) / 0.1), rest = land && d < 0.86 ? Math.sin((d - 0.66) * 30) * 0.03 * (1 - land * 0.5) : 0;
  const root = (x, s, col) => { const f = x * 1.5 + s * 6, u = Math.max(0, s) * 4; taper(ctx, [x, -20, x * 1.1, -10, f, -8 - u, f + (x < 0 ? -2 : 2), -2 - u], 10, 5, col); for (const e of [-7, -1, 6]) taper(ctx, [f, -4 - u, f + e * 0.6, -3 - u, f + e, -2 - u, f + e * 1.5, 0.4 - u], 4, 1.4, col); };
  root(-8, -c, BIRCH_D); root(9, c, BIRCH);
  ctx.save(); ctx.translate(Math.max(0, -up) * 3, (isWalk ? -Math.abs(Math.cos(w)) * 1.6 : 0)); ctx.rotate(fall + rest + sway + c * 0.03 - up * 0.05);
  // far branch arm, crown behind, trunk, face, crown in front, near arm
  taper(ctx, [8, -48, 20, -54, 25, -44 - up * 8, 32 + Math.max(0, up) * 2, -34 - up * 20], 7, 3, BIRCH_D); for (const e of [-0.2, 0.6, 1.3]) taper(ctx, [32 + Math.max(0, up) * 2, -34 - up * 20, 34, -32 - up * 20, 36 + Math.cos(e) * 3, -32 - up * 20 + Math.sin(e) * 5, 38 + Math.cos(e) * 5, -32 - up * 20 + Math.sin(e) * 9], 2.6, 1, BIRCH_D);
  const s1 = Math.sin(time * 1.4 + seed) * 0.05; clump(ctx, -16, -72, 14, GOLD_D, s1); clump(ctx, 17, -74, 13.4, GOLD_D, 1 - s1);
  for (const [x, y] of [[-14, -72], [14, -74], [0, -82]]) taper(ctx, [x * 0.2, -56, x * 0.4, -62, x * 0.8, -64, x, y], 8, 3, BIRCH);
  const t = [-15, -10, -11, -24, -10.4, -42, -12, -58, -6, -63, 6, -63, 12, -57, 10.4, -42, 12, -24, 16, -9, 7, -13, 1, -8, -6, -13]; aFill(ctx, t, BIRCH, 2.1); aHatch(ctx, t, -5, 1.9, 0.3); marks(ctx, [-6, -54, 3, 6.6, -57, 2.6, -7.4, -34, 2.4, 7.6, -25, 3, -6, -21, 3.4, 3, -17.4, 2.4, 8.4, -36.4, 1.6], 1.8);
  aFill(ctx, [-3.6, -48, -0.4, -51, 3, -48.4, 1.6, -45, -2.4, -45], BARK_D, 1.2); aFill(ctx, [5.4, -48.6, 8.6, -50.6, 10.6, -48, 9.4, -45, 6, -45.2], BARK_D, 1.2); if (d < 0.7) { blob(ctx, 0, -47.6, 1.5, GOLD_L); blob(ctx, 8.2, -47.6, 1.4, GOLD_L); } seg(ctx, -5, -52.4, 2, -51.4, 2.2, A_INK, 'butt'); seg(ctx, 5, -51.8, 11, -53, 2.2, A_INK, 'butt'); // brows
  aFill(ctx, [2.6, -45, 6, -45, 7.6, -40.4, 3.4, -40.6], BIRCH_D, 1.1); aFill(ctx, [-1.6, -38, 9.4, -38.4, 7, -34.6 + Math.abs(up) * 2.4, 1, -34.4 + Math.abs(up) * 2.4], BARK_D, 1.3); for (const [x, l] of [[-1, 6], [2.4, 9], [5.8, 7]]) leaf(ctx, x, -34, 1.57 + lag * 0.05, l, 2.2, MOSS_L, 1); // beard of moss
  clump(ctx, 0, -86, 15.6, GOLD, -s1); clump(ctx, -10, -74, 10.6, GOLD, 0.6 + s1); clump(ctx, 11.4, -75, 10, GOLD, 1.7 - s1);
  const A = d ? mix(2.2, 1.45, d * 3) : up >= 0 ? mix(2.2 + c * 0.16, -1.7, up) : mix(2.2, 0.6, -up / 0.7); ctx.save(); ctx.translate(-10.4, -49); ctx.rotate(A * 0.9); if (up < -0.1) aSlash(ctx, 44, -0.7, 0.1, 0.6); taper(ctx, [0, 0, 12, -5, 20, 5, 33, 3], 10, 5.4, BIRCH); marks(ctx, [10, -1.4, 1.8, 22, 3, 1.8], 1.6); for (const e of [-0.75, -0.1, 0.55]) taper(ctx, [32, 3, 36, 3 + e * 3, 39, 3 + e * 9, 43 + Math.cos(e) * 3, 3 + e * 9], 4, 1.2, BIRCH); leaf(ctx, 20, 1, -1.1, 8, 2.6, GOLD, 1.1); leaf(ctx, 26, 6, 1.1, 7, 2.4, GOLD, 1.1); ctx.restore();
  ctx.restore();
  if (isAtk && phase > 0.52) shed(ctx, cl((phase - 0.52) / 0.44), [[-16, -66, 0, 46], [10, -76, 2, 52], [24, -62, 4, 48]]); if (d > 0.3) shed(ctx, cl((d - 0.3) / 0.7), [[-20, -70, 0, 62], [-40, -52, 2, 46], [4, -76, 4, 70], [-58, -30, 1, 26], [-30, -34, 3, 30]]);
}

// ------------------------------------------------------------------ the warlord
// LADY ROWAN: she knows the name of every tree you cut down to build the castle. Her bow has a blade at each end.
function lady(ctx, k) {
  const { isAtk, phase, time, isWalk } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 4 + phase * 6);
  for (const [x, y, a, l, c] of [[-4, -11, 2.44, 15, GOLD_D], [-3, -12, 2.1, 15.4, GOLD], [-5, -15, 2.36, 13, GOLD], [-2.6, -17, 2.0, 12.6, GOLD_L], [-4.4, -18.4, 2.5, 10, GOLD]]) leaf(ctx, x, y, a - lag * 0.08 + w * 0.02, l, 4, c, 1.3); // cloak of leaves
  hBoots(ctx, stride * 0.9, BARK); ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.5, [6.4, -10 + lag * 0.3, isWalk ? 0.55 : 0.72], [-1, -19.6, -2.4], [9, -12, 0.25]), g1 = along(p, 1.8), g2 = along(p, -3), o = isAtk ? ease(phase) : 0; aLimb(ctx, 3.2, -16, g1[0], g1[1], 2.2, MOSS_L);
  const t = [-4.2, -16.4, -3, -18.6, 3.4, -18.6, 4.8, -16, 3, -10.6, 6.2 + stride * 0.8, -1.4, 2.4, -2.8, 0.4, -0.8, -6 + stride * 0.4, -1.4, -3.6, -10.6]; aFill(ctx, t, MOSS, 1.7); aHatch(ctx, t, -1.6, 1.5, 0.4); for (const [x, a] of [[-2.6, 1.8], [1.6, 1.35]]) leaf(ctx, x, -9.6, a + stride * 0.08, 7.6, 2.3, GOLD, 1); aFill(ctx, [-3.8, -11.6, 3.4, -11.6, 3.4, -9.4, -3.8, -9.4], BIRCH, 1);
  head(ctx, 0.4, -23.6, () => {
    hairdo(ctx, lag, HAIR); for (const [x, y, e, l, c] of [[4.6, -4.8, -2.3, 6.4, GOLD_D], [2.4, -5.6, -2.55, 7.4, GOLD], [-0.4, -5.6, -2.7, 8, GOLD_L], [-3, -4.8, -2.85, 8.6, GOLD]]) leaf(ctx, x, y, e - lag * 0.04, l, 2.3, c, 1.1); aFill(ctx, [-4.9, -3.4, 4.8, -4.6, 4.6, -6.4, -4.6, -5.4], BARK_L, 1); for (const [x, y] of [[-3.4, -4.4], [-0.6, -5], [0.8, -6.4], [2.2, -5.2], [4.4, -5.6]]) disc(ctx, x, y, 1.35, BERRY, 0.8); // a wreath of leaves and berries
  }, () => { aFill(ctx, [-1, -4, -4.8, -4, -7.6 - lag * 0.5, 3, -8.4 - lag, 12, -5 - lag * 0.6, 9.4, -3, 12.4, -1, 4], HAIR, 1.4); });
  if (!isAtk) arm(ctx, -3.4, -16, -3.4, -11.4, g2[0], g2[1], 2.2, MOSS_L, SKIN);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 27, -1.1, 0.1, p.slash); seg(ctx, -15, 3.4, 18, 3.4, 0.8, A_INK); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-15, 3.6); ctx.bezierCurveTo(-9, -3.4, -4, 0.6, 0, 0); ctx.bezierCurveTo(5, 0.6, 11, -3.4, 18, 3.4); }, 2, BIRCH); marks(ctx, [-8, -0.6, 0.8, 9, -0.6, 0.8]); leaf(ctx, 16.6, 2.4, 0.3, 11, 2.5, STEEL, 1.3); leaf(ctx, -13.6, 2.6, Math.PI - 0.3, 9, 2.2, STEEL, 1.2); aFill(ctx, [-3.6, -1.8, 2.6, -1.8, 2.6, 1.6, -3.6, 1.6], MOSS_D, 1); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.7, SKIN); disc(ctx, g2[0], g2[1], 1.7, SKIN); if (isAtk) arm(ctx, -3.4, -16, mix(-3.4, -2, o), -11, g2[0], g2[1], 2.2, MOSS_L, SKIN);
  ctx.restore();
}

// ------------------------------------------------------------------ what grows in your courtyard
function twigs(ctx, list, w, col) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [q, c] of [[w + 2.6, A_INK], [w, col]]) { ctx.strokeStyle = c; for (const [x0, y0, cx, cy, x1, y1, f = 1] of list) { ctx.lineWidth = q * (c === A_INK ? 1 : f) - (c === A_INK ? w * (1 - f) : 0); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); } }
  ctx.restore();
}
/** What an owl let fall: 0 an acorn in the paving, 1 a sapling, 2 a young birch that begins to look round. */
export function sprout(ctx, x, y, stage, time = 0, s = 1, fall = 0) {
  ctx.save(); ctx.translate(x, y); const R = [13, 19, 27][stage]; flat(ctx, Array.from({ length: 24 }, (_, i) => (i % 2 ? Math.sin((i >> 1) / 12 * TAU) * R * 0.5 * (i % 4 === 1 ? 1 : 0.76) : Math.cos((i >> 1) / 12 * TAU) * R * (i % 4 ? 1 : 0.76))), '#6b4e35');
  for (let i = 0; i < 7 + stage * 2; i++) { const a = i / (7 + stage * 2) * TAU + 0.3, q = R * 1.05; ctx.save(); ctx.translate(Math.cos(a) * q, Math.sin(a) * q * 0.52); ctx.rotate(a * 1.7); aFill(ctx, [-3.6, -2.4, 3, -3, 3.8, 1.8, -2.6, 2.8], '#cfc3a4', 1.1); ctx.restore(); }
  ctx.rotate(-1.4 * fall); ctx.scale(s, s);
  if (stage === 0) { ctx.save(); ctx.translate(0, -5); ctx.rotate(0.35); aFill(ctx, [-5, -2, -4.4, 4, 0, 8.4, 4.4, 4, 5, -2], GOLD, 1.5); aFill(ctx, [-6, -1.6, -5, -6, 0, -8, 5, -6, 6, -1.6], BARK_L, 1.5); seg(ctx, 0, -8, -1, -11, 2, A_INK); seg(ctx, -2, 0, -1.6, 4, 1.4, GOLD_L); ctx.restore(); for (const a of [-2.6, -1.9, -1.2, -0.5]) seg(ctx, Math.cos(a) * 14, -6 + Math.sin(a) * 14, Math.cos(a) * 19, -6 + Math.sin(a) * 19, 2, GOLD_L); }
  if (stage === 1) { taper(ctx, [0, 2, 1, -6, -1, -14, 1, -22], 3.6, 1.8, BIRCH); for (const [Y, a, l] of [[-8, -0.5, 11], [-12, -2.6, 12], [-17, -0.7, 10], [-20, -2.3, 10], [-21, -1.5, 11]]) leaf(ctx, 0, Y, a + Math.sin(time * 2 + Y) * 0.05, l, 3.6, Y % 2 ? GOLD : MOSS_L, 1.2); }
  if (stage === 2) { for (const q of [-13, -5, 6, 14]) taper(ctx, [0, -8, q * 0.5, -5, q, -3, q * 1.5, 3], 6, 1.8, BIRCH_D); clump(ctx, -9, -45, 10, GOLD_D, 1); clump(ctx, 10, -46, 10, GOLD_D, 2); taper(ctx, [0, 0, 2, -14, -1, -26, 0, -42], 12, 7, BIRCH); marks(ctx, [-1, -10, 2.4, 2, -17, 2.2, -1, -34, 2], 1.5); for (const e of [-2.4, 3]) { aFill(ctx, [e - 2, -27.4, e + 2, -27, e + 1.4, -24.4, e - 1.6, -24.6], BARK_D, 0.8); blob(ctx, e, -26, 0.9, GOLD_L); } twigs(ctx, [-1, 1].map((e) => [e * 5, -29, e * 13, -27, e * 17, -34]), 2, BIRCH); clump(ctx, 0, -53, 12, GOLD, 0.4); }
  ctx.restore();
}

/** A sapling, k 0..1 grown, with the time it has left over it. fall 0..1: cut down. */
export function drawSapling(ctx, x, y, k, time = 0, fall = 0) {
  if (k < 0.16) sprout(ctx, x, y, 0, time, 0.8 + k, fall); else if (k < 0.6) sprout(ctx, x, y, 1, time, 0.7 + (k - 0.16) * 1.5, fall); else sprout(ctx, x, y, 2, time, 0.72 + (k - 0.6) * 0.75 + (k > 0.88 ? Math.sin(time * 26) * 0.012 : 0), fall);
  if (fall) return;
  const Y = y - [32, 48, 86][k < 0.16 ? 0 : k < 0.6 ? 1 : 2] - k * 6; ctx.beginPath(); ctx.arc(x, Y, 8.4, 0, TAU); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.beginPath(); ctx.moveTo(x, Y); ctx.arc(x, Y, 6.8, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.closePath(); ctx.fillStyle = k > 0.7 && Math.sin(time * 9) > 0 ? '#ff7a4a' : '#d8323c'; ctx.fill(); ctx.beginPath(); ctx.arc(x, Y, 8.4, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.8; ctx.stroke();
}
/** A golden acorn, its cap at (x, y). */
export function drawAcorn(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-5, 0, -4.4, 6, 0, 10.4, 4.4, 6, 5, 0], GOLD, 1.5); seg(ctx, -2, 2, -1.6, 6, 1.4, GOLD_L); aFill(ctx, [-6, 0.4, -5, -4, 0, -6, 5, -4, 6, 0.4], BARK_L, 1.5); ctx.restore(); }

// ------------------------------------------------------------------ Old Yew, and the woods that nobody saw move
const YEW = '#85503a', YEW_L = '#a96b4c', YEW_D = '#4b2c22', NEEDLE = '#2f4a2c', NEEDLE_L = '#4a6b35';
const swing = (isAtk, phase) => (isAtk ? (phase < 0.38 ? easeOutCubic(phase / 0.38) : phase < 0.55 ? 1 - easeInCubic((phase - 0.38) / 0.17) * 1.7 : -0.7 * (1 - easeOutCubic(cl((phase - 0.62) / 0.38)))) : 0);
// OLD YEW: he has not moved. You are nearly sure of it.
function yew(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, c = isWalk ? Math.sin(w) : 0, up = swing(isAtk, phase), s1 = Math.sin(time * 1.2 + seed) * 0.05, hi = Math.max(0, up), lo = Math.max(0, -up);
  const root = (x, s, col) => { const f = x * 1.5 + s * 6, u = Math.max(0, s) * 4; taper(ctx, [x, -20, x * 1.1, -10, f, -8 - u, f + (x < 0 ? -2 : 2), -2 - u], 12, 6, col); for (const e of [-8, -1, 7]) taper(ctx, [f, -4 - u, f + e * 0.6, -3 - u, f + e, -2 - u, f + e * 1.6, 0.4 - u], 4.4, 1.4, col); };
  const hand = (x, y, a, col) => twigs(ctx, [-0.85, -0.3, 0.25, 0.8].map((e) => [x, y, x + Math.cos(a + e * 1.5) * 7, y + Math.sin(a + e * 1.5) * 7, x + Math.cos(a + e * 0.8) * 13, y + Math.sin(a + e * 0.8) * 13]), 2.2, col);
  root(-10, -c, YEW_D); root(7, c, YEW);
  ctx.save(); ctx.translate(lo * 5 - hi * 3, isWalk ? -Math.abs(Math.cos(w)) * 1.6 : 0); ctx.rotate(c * 0.02 - up * 0.06);
  { const x = 34 + hi * 2 + c * 4, y = -8 - hi * 40; taper(ctx, [14, -44, 28, -46 - hi * 6, 33 + hi * 4, -28 - hi * 22, x, y], 9, 4.4, YEW_D); hand(x, y, 1.4 - hi * 1.6, YEW_D); } // the far arm: he leans on it
  for (const [x, y, r, q] of [[-24, -36, 13, 0], [-19, -54, 14.4, 1], [-5, -68, 15, 2], [11, -73, 12, 3], [-29, -22, 9, 4]]) clump(ctx, x, y, r, NEEDLE, q + s1, 1.8); // needles down his back like a cloak
  const t = [-16, -9, -15, -28, -11, -46, 0, -58, 13, -64, 24, -58, 27, -47, 21, -37, 11, -31, 10, -19, 14, -8, 4, -13, -3, -8, -9, -13]; aFill(ctx, t, YEW, 2.1); aHatch(ctx, t, -6, 2, 0.32);
  for (const [a, b, e, f] of [[-9, -40, -9.6, -20], [-3, -48, -5, -26], [6, -28, 5.6, -16], [2, -52, 0, -42]]) seg(ctx, a, b, e, f, 1.4, A_INK, 'butt');
  aFill(ctx, [-1.6, -36, 2.4, -40, 5.4, -34, 4, -20, 0.6, -18], YEW_D, 1.3); blob(ctx, 1.8, -31, 1, GOLD_D); blob(ctx, 3.4, -31.4, 1, GOLD_D); // somebody in the hollow
  // a face like a split log: brows that hang over the eyes, a crack for a mouth
  aFill(ctx, [9.4, -54, 14, -56.6, 16.6, -53, 14, -49.8, 10.6, -50], YEW_D, 1.1); aFill(ctx, [19.4, -54.4, 23, -56, 25.2, -52.6, 22.6, -50, 19.8, -50.6], YEW_D, 1.1);
  aFill(ctx, [11.4, -52.8, 15.8, -52, 12, -51], GOLD_L, 0.2); aFill(ctx, [20.4, -52.4, 24.4, -52.6, 21.2, -51], GOLD_L, 0.2); seg(ctx, 8, -57, 17, -54, 3, A_INK, 'butt'); seg(ctx, 18.6, -54.4, 26, -57.4, 3, A_INK, 'butt');
  aFill(ctx, [16, -52, 19.4, -52, 21.8, -45.4, 17, -45.6], YEW_L, 1.1); if (lo > 0.1) aFill(ctx, [11, -40, 17, -42.6, 23, -40.4, 21, -36.4, 13.6, -36], A_INK, 0.8); else for (const [q, r, e, f] of [[10.4, -38.6, 14.6, -41.8], [14.6, -41.8, 17.4, -40.8], [17.4, -40.8, 20, -42.2], [20, -42.2, 23.8, -39.8]]) seg(ctx, q, r, e, f, 1.9, A_INK, 'butt');
  for (const [x, y, r, q, m] of [[-13, -57, 10, 0.4, NEEDLE_L], [1, -70, 12.6, 1.4, NEEDLE_L], [14, -70, 10.4, 2, NEEDLE], [-22, -40, 9, 3, NEEDLE_L]]) clump(ctx, x, y, r, m, q - s1, 1.7);
  for (const [x, y] of [[-15, -60], [-9, -52], [-1, -74], [6, -67], [17, -72], [11, -76], [-24, -43], [-19, -35], [-22, -52]]) disc(ctx, x, y, 1.8, BERRY, 0.9);
  const A = up >= 0 ? mix(1.25 + c * 0.14, -1.5, up) : mix(1.25, 0.35, lo / 0.7); ctx.save(); ctx.translate(-4, -46); ctx.rotate(A); if (lo > 0.1) aSlash(ctx, 46, -0.8, 0.1, 0.6); taper(ctx, [0, 0, 14, -6, 24, 5, 38, 0], 11, 5.4, YEW); for (const x of [10, 20, 29]) seg(ctx, x, -2, x + 5, 0, 1.2, A_INK, 'butt'); hand(38, 0, 0.1, YEW); clump(ctx, 17, 2, 6, NEEDLE_L, s1, 1.3); disc(ctx, 18, 5, 1.6, BERRY, 0.8); ctx.restore();
  ctx.restore();
}

/** A wood of Old Yew's round (x, y). walk: it lifts its roots; eyes: who is in it looks out; hp 0..1: how many of its trees stand. */
export function movingWood(ctx, x, y, { walk = 0, eyes = 1, time = 0, seed = 1, hp = 1, s = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath(); ctx.ellipse(0, 3, 60, 21, 0, 0, TAU); ctx.fillStyle = 'rgba(23,17,10,.34)'; ctx.fill();
  const T = [[-22, -12, 0, 46], [16, -14, 1, 54], [-42, -5, 2, 38], [40, -6, 0, 42], [-4, -4, 3, 60], [-28, 5, 1, 44], [24, 6, 2, 48], [48, 5, 3, 33], [-50, 8, 3, 30], [-3, 12, 0, 40]].filter((_, i) => [1, 0.45, 0.8, 0.7, 0, 0.6, 0.3, 0.9, 0.95, 0.15][i] <= hp + 0.001), C = [[GOLD_D, GOLD, BIRCH], [MOSS_D, MOSS, BARK], [NEEDLE, NEEDLE_L, YEW], [MOSS, MOSS_L, BARK_L]];
  T.forEach(([tx, ty, c, h], i) => { const u = walk ? Math.max(0, Math.sin(time * 6 + i * 2)) * 4 : 0, lean = walk ? 0.06 : 0, [a, b, bark] = C[c]; ctx.save(); ctx.translate(tx, ty - u); ctx.rotate(lean + Math.sin(time + i) * 0.02); const e = i % 2 ? 1 : -1;
    for (const q of [-8, 0, 8]) taper(ctx, [0, -10, q * 0.4, -5, q * 0.9, -3, q * (walk ? 1.3 : 1.1), 1 + u * 0.8], 5, 1.6, bark); taper(ctx, [0, -4, e, -h * 0.3, -e * 2, -h * 0.5, 0, -h * 0.7], 8, 5, bark); if (bark === BIRCH) marks(ctx, [0, -h * 0.25, 1.8, -1, -h * 0.42, 1.8], 1.4);
    clump(ctx, -h * 0.17, -h * 0.68, h * 0.24, a, i + seed, 1.6); clump(ctx, h * 0.18, -h * 0.72, h * 0.23, a, i * 2 + seed, 1.6); clump(ctx, 0, -h * 0.94, h * 0.3, b, i * 3 + seed, 1.7); ctx.restore(); });
  if (eyes) for (const [a, b] of [[-34, -8], [-13, -13], [9, -10], [33, -9], [-22, -20], [22, -22], [44, -6]]) { ctx.beginPath(); ctx.ellipse(a, b - 1, 8, 6, 0, 0, TAU); ctx.fillStyle = 'rgba(18,14,8,.85)'; ctx.fill(); for (const e of [-2.2, 2.6]) blob(ctx, a + e, b - 1, 1.3, GOLD_L); }
  ctx.restore();
}

// ------------------------------------------------------------------ Hern, and the White Stag
const FUR = '#5b4638', FUR_L = '#7c6350', BONE = '#efe6d2', BONE_D = '#b8ab93';
/** One antler from (x, y): s 1 leans forward, -1 back. */
function antler(ctx, x, y, s, k = 1, col = BONE, w = 2.4) {
  twigs(ctx, [[0, 0, 10, -5, 13, -13], [13, -13, 15, -19, 12, -26, 0.8], [4, -3, 5, -9, 3, -13, 0.8], [9, -6, 17, -8, 21, -14, 0.8], [13, -13, 19, -16, 21, -23, 0.7]].map((p) => p.map((v, i) => (i === 6 ? v : i % 2 ? y + v * k : x + v * k * s))), w * k, col);
}

// HERN THE HUNTSMAN: nobody has seen his face, and nobody has outrun him. The antlers are his. So was the stag they came from.
function hernTop(ctx, k, lag) { // from the belt up
  aFill(ctx, [-3.6, -19.4, -9, -18, -12 - lag * 0.6, -9, -15 - lag, 2, -9 - lag, 0, -6, 4, -2, -1, 0, -12], FUR, 1.7); for (const [x, y] of [[-10, -9], [-7, -4], [-11, -3]]) seg(ctx, x, y, x - 1.6, y + 4, 1.1, A_INK, 'butt');
  const t = [-4.4, -8, -4.8, -17, -3, -19.6, 3.6, -19.6, 5, -16.6, 4, -8]; aFill(ctx, t, MOSS_D, 1.6); aHatch(ctx, t, -1.6, 1.5, 0.4); seg(ctx, -4, -17.4, 4, -9.6, 2.6, BARK, 'butt'); aFill(ctx, [-4.8, -9.8, 4.2, -9.8, 4.4, -7.4, -4.8, -7.4], BARK_L, 1); leaf(ctx, -0.4, -10.4, 1.57, 5, 2, GOLD, 0.9);
  aFill(ctx, [-6.4, -16, -5, -21.6, 0, -22.6, 5.4, -21, 6.4, -17.4, 2.4, -18.8, -2, -16.8], FUR_L, 1.5); // wolf's collar
}
function hernHead(ctx, x, y) { // a stag's skull, worn low over the face
  ctx.save(); ctx.translate(x, y); antler(ctx, -1.6, -5, -1, 0.92, BONE_D, 2.8);
  aFill(ctx, [-4.8, 5, -6.4, -1, -4.4, -5.8, 1, -7.4, 4, -5, 2, 0, 1.6, 6], MOSS_D, 1.5); aFill(ctx, [0.4, 2, 5, 3, 4.4, 6.4, 0.6, 6.8, -2, 5], SKIN, 1.1);
  aFill(ctx, [-3.4, -4.4, 0, -7, 4, -5.6, 6.6, -1.4, 10.4, 2.6, 9.4, 4.8, 4.6, 3.6, 1.4, 1.6, -2.4, 0.4], BONE, 1.5); aFill(ctx, [2, -3, 5, -2.4, 4.4, 0, 1.8, -0.6], A_INK, 0.3); blob(ctx, 3.6, -1.4, 0.9, GOLD); seg(ctx, 7.6, 2.2, 8.6, 3, 1, A_INK, 'butt');
  antler(ctx, 0.6, -6, 1, 0.96, BONE, 2.8); antler(ctx, -2.4, -5.6, -1, 0.62, BONE, 3); ctx.restore();
}
function spear(ctx, p, slash) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 34, -1, 0.1, slash); aLimb(ctx, -16, 0, 25, 0, 1.8, BARK_L); leaf(ctx, 24, 0, 0, 15, 3.8, STEEL, 1.4); aFill(ctx, [21, -4.6, 24.4, -1.6, 24.4, 1.6, 21, 4.6, 22.4, 0], GOLD, 1); leaf(ctx, 19, 1, 1.9, 7, 2, GOLD_D, 1); leaf(ctx, 16, 1, 2.1, 6, 1.8, MOSS_L, 1); ctx.restore();
}
function hern(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k); hBoots(ctx, stride, BARK_D); ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.5, [6.8, -11, isWalk ? -1.05 : -1.2], [0, -21, -2.3], [10, -13, 0.2]), a = along(p, 3), b = along(p, -4); arm(ctx, 3.4, -17, 7, -14, a[0], a[1], 2.3, MOSS_D, BARK);
  hernTop(ctx, k, lag); spear(ctx, p, p.slash); arm(ctx, -3.4, -17, -5, -12, b[0], b[1], 2.3, MOSS_D, BARK); hernHead(ctx, 0.6, -26.4); ctx.restore();
}
// THE WHITE STAG: goes where it is quiet, and the hunt goes where it goes.
function stagBody(ctx, k, ride) {
  const push = -swing(k.isAtk, k.phase) * 5; ctx.save(); ctx.scale(1.16, 1.16);
  const s = steed(ctx, k, { col: BIRCH, dark: '#c4b9a3', hoof: '#6b5844', push, eye: '#3a2a20',
    tail: (c, x, y) => aFill(c, [x + 3, y - 2, x - 4, y - 5, x - 6, y + 1, x - 2, y + 4, x + 3, y + 2], '#fffdf6', 1.3),
    mane: (c, x, y) => { for (const [e, m] of [[-1, GOLD_D], [1, GOLD]]) antler(c, x + 5, y - 7, e, 1.12, m, 3); for (const [a, b, q] of [[-10, -28, -2.4], [15, -30, -0.8], [22, -23, -0.3], [-14, -16, 2.8]]) leaf(c, x + 5 + a, y - 5 + b * 0.92, q, 7, 2.2, a > 0 ? MOSS_L : GOLD_L, 1); aFill(c, [x + 1, y + 2, x - 2, y + 14, x - 8, y + 19, x - 3, y + 10, x - 6, y + 5], '#fffdf6', 1.2); },
    over: (c, Y) => { if (ride) aFill(c, [-7, Y - 6, 6, Y - 6.6, 7, Y + 2, 0, Y + 6, -7.6, Y + 2], MOSS_D, 1.4); else leaf(c, -3, Y - 1, 0.2, 9, 2.6, '#e2d8c2', 0.1); } });
  if (ride) { ctx.save(); ctx.translate(-1 + s.push, -15.4 + s.bob); ride(ctx); ctx.restore(); } ctx.restore();
}
const stag = (ctx, k) => stagBody(ctx, k);
function hernUp(ctx, k) {
  const { lag } = gait(k); stagBody(ctx, k, (c) => { aLimb(c, 0, -8, 5, -4.6, 2.6, BARK); aLimb(c, 5, -4.6, 3.6, 1.6, 2.2, BARK_D); const p = pole(k.isAtk, k.phase, 0.5, [7, -12, -0.35], [2, -20, -1.6], [11, -12, 0.35]), a = along(p, 3), b = along(p, -4); arm(c, 3.4, -17, 7, -15, a[0], a[1], 2.2, MOSS_D, BARK); hernTop(c, k, lag); spear(c, p, p.slash); arm(c, -3.4, -17, -4, -12, b[0], b[1], 2.2, MOSS_D, BARK); hernHead(c, 0.6, -26.4); });
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: GROVE_UNIT_TYPES[id], wide: true, shadow: [8, 4], ...def });
reg('grove_guard', { paint: guard, reach: [32, -11] });
reg('grove_archer', { paint: archer, ranged: true });
reg('grove_twigling', { paint: twigling, reach: [18, -11] });
reg('grove_gardener', { paint: gardener, reach: [14, -2] });
reg('grove_fox', { paint: fox, shadow: [20, 5], reach: [38, -20], customDeath: true, box: { w: 136, h: 108, ax: 66, ay: 82 } });
reg('grove_owl', { paint: owl, ranged: true, shadow: [20, 5.6], customDeath: true, box: { w: 124, h: 150, ax: 60, ay: 114 } });
reg('grove_birch', { paint: birch, heavy: true, shadow: [26, 7], reach: [36, -20], customDeath: true, box: { w: 200, h: 156, ax: 130, ay: 124 } });
reg('grove_yew', { paint: yew, wide: true, shadow: [27, 8], box: { w: 170, h: 170, ax: 76, ay: 134 } });
const RIDE = { shadow: [22, 6], box: { w: 170, h: 170, ax: 76, ay: 134 } };
reg('grove_stag', { paint: stag, ...RIDE });
reg('grove_hern_up', { paint: hernUp, ...RIDE });
reg('grove_hern', { paint: hern, reach: [34, -12], shadow: [9, 4.4], box: { w: 130, h: 130, ax: 58, ay: 100 } });
reg('grove_sapling', { paint: (ctx, k) => sprout(ctx, 0, 0, 2, k.time, 0.9, k.state === 'death' ? Math.min(1, k.phase * 2) : 0), shadow: [14, 5], box: { w: 120, h: 120, ax: 60, ay: 96 } });
reg('grove_lady', { paint: lady, reach: [28, -8], box: { w: 108, h: 104, ax: 50, ay: 78 } });
