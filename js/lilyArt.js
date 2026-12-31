// js/lilyArt.js
// The Lily Kingdom, drawn simple and bold: crimson, cream and gold, the lily as its badge, on the
// same small bodies as the garrison. Knights ride, peasants walk; the pegasus and the griffin fly
// (drawLilyFlyer). Meta and stats: js/lilyMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';
import { perrin } from './lilyLordsArt.js';
import { mix, disc, gait, blow, arm } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const RED = '#b03328', CREAM = '#f5eedb', GOLD = '#e0b13c', WOOD = '#7d5730', LEATHER = '#6b4a2a', STRAW = '#dcb962', AQUA = '#8cc4c6', AQUA_D = '#5f9aa0', HAIR = '#e2b552';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); }; // no outline
const look = (seed) => ((seed % 3) + 3) % 3;
const lowSwing = (phase, hit, low = 1.95) => (phase < hit + 0.08 ? blow(phase, hit, low, -2.2 + TAU, 0.15 + TAU) : blow(phase, hit, low, -2.2, 0.15));
function jab(phase, hit) {
  const w = hit * 0.6;
  if (phase < w) return -4 * easeOutCubic(phase / w);
  if (phase < hit + 0.05) return mix(-4, 8, easeInCubic((phase - w) / (hit + 0.05 - w)));
  return mix(8, 0, easeOutCubic((phase - hit - 0.05) / (0.95 - hit)));
}
/** The lily badge, about 2s tall. */
export function lily(ctx, x, y, s, col, lw = 0.6) {
  const P = (...p) => p.map((v, i) => (i % 2 ? y : x) + v * s);
  for (const e of [-1, 1]) aFill(ctx, P(e * 0.1, 0.3, e * 0.35, -0.35, e * 0.85, -0.5, e * 1, 0, e * 0.7, 0.25, e * 0.65, -0.08, e * 0.35, 0.35), col, lw);
  aFill(ctx, P(0, -1.1, 0.38, -0.35, 0.2, 0.4, 0.36, 1, -0.36, 1, -0.2, 0.4, -0.38, -0.35), col, lw);
  aFill(ctx, P(-0.6, 0.28, 0.6, 0.28, 0.6, 0.58, -0.6, 0.58), col, lw);
}
/** Tunic halved in two colours, one belt. */
function halved(ctx, a, b, w = 5.6, hem = -3.6) {
  const t = [-w, -14.6, -w + 1.6, -16.6, w - 1.6, -16.6, w - 0.2, -14.6, w + 0.3, hem, -w - 0.5, hem];
  aFill(ctx, t, a, 1.6); flat(ctx, [0.4, -16.4, w - 1.8, -16.4, w - 0.6, -14.4, w - 0.3, hem - 0.4, 0.4, hem - 0.4], b); aHatch(ctx, t, -2, 1.5, 0.45);
  aFill(ctx, [-w - 0.1, -9, w, -9, w + 0.1, -6.8, -w - 0.2, -6.8], LEATHER, 1);
}
function face(ctx, x, y, hat, back) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7.2, 1.6, 5.9, 2.6, 5.4, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4);
  ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.5, 2.2); hat(); ctx.restore();
}
/** Great helm: flat top, gold cross over the slit. crest() is drawn behind it, standing on top. */
export function greatHelm(ctx, x, y, crest, metal = STEEL) {
  ctx.save(); ctx.translate(x, y); crest();
  const h = [-6, 5.4, -6.4, -5.6, -4.6, -7.8, 4.8, -7.8, 6.6, -5.4, 7.4, 1, 5.4, 6.2]; aFill(ctx, h, metal, 1.6); aHatch(ctx, h, -1.8, 1.4, 0.45);
  aFill(ctx, [0, -2.6, 7.2, -2.4, 7.3, -0.4, 0, -0.6], '#141216', 0.5); aFill(ctx, [2.6, -7.2, 4.4, -7.2, 4.6, 5.6, 2.8, 5.8], GOLD, 0.8); seg(ctx, 0, -3.3, 7, -3.1, 1.2, GOLD, 'butt');
  ctx.restore();
}
const torse = (ctx, a, b) => { for (let i = 0; i < 4; i++) aFill(ctx, [-5 + i * 2.5, -9.4, -2.5 + i * 2.5, -9.4, -2.5 + i * 2.5, -7.2, -5 + i * 2.5, -7.2], i % 2 ? a : b, 0.8); };

// MAN-AT-ARMS: a peasant in the lord's colours; padded cap, big lily shield, mace.
function manAtArms(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const b = isAtk ? lowSwing(phase, 0.5) : { a: 1.95 + stride * 0.22, slash: 0 };
  ctx.save(); ctx.translate(-3.8, -13.8); ctx.rotate(b.a); aSlash(ctx, 17, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6, 0, 2.6, RED);
  ctx.save(); ctx.translate(6, 0); ctx.rotate(isAtk ? 0 : 0.45); aLimb(ctx, -2, 0, 8, 0, 1.5, WOOD); disc(ctx, 10, 0, 3.1, '#8d9299', 1.3); for (const a of [-1.2, 0, 1.2]) seg(ctx, 10 + Math.cos(a) * 3, Math.sin(a) * 3, 10 + Math.cos(a) * 4.8, Math.sin(a) * 4.8, 1.6, A_INK, 'butt'); ctx.restore(); disc(ctx, 6, 0, 1.8, SKIN); ctx.restore();
  halved(ctx, RED, CREAM);
  face(ctx, 0.2, -21, () => {
    const cp = [-6, 4.6, -6.4, -2.4, -3.8, -6.8, 1.8, -7.6, 5.6, -5, 6, -2.4, -0.6, -2.4, -1.4, 5]; aFill(ctx, cp, '#c9a878', 1.5); aHatch(ctx, cp, -1.6, 1.4, 0.45);
    aFill(ctx, [-6.6, -3.6, 6.4, -3.8, 6.4, -1.8, -6.6, -1.6], LEATHER, 0.9);
  });
  const x = 7.4 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0); ctx.translate(x, lag * 0.2);
  aFill(ctx, [-5, -16.4, 0, -17.4, 5, -16.4, 4.8, -8.4, 0, -2.6, -4.8, -8.4], RED, 1.7); lily(ctx, 0, -10.6, 4, GOLD, 0.7);
  ctx.restore();
}
// KNIGHT OF THE LILY: great helm with a tall crest, long surcoat, longsword.
function lilyKnight(ctx, k) {
  const { isAtk, phase } = k, f = CREAM, s = RED, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob);
  const b = isAtk ? lowSwing(phase, 0.5) : { a: 1.95 + stride * 0.2, slash: 0 };
  ctx.save(); ctx.translate(-4.4, -14.4); ctx.rotate(b.a); aSlash(ctx, 22, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.4, 0, 3, STEEL);
  ctx.save(); ctx.translate(6.4, 0); ctx.rotate(isAtk ? 0 : 0.5); aFill(ctx, [1, -1.9, 12, -1.6, 15.4, 0, 12, 1.6, 1, 1.9], STEEL_L, 1.3); aFill(ctx, [-0.4, -4.2, 1.6, -4.2, 1.6, 4.2, -0.4, 4.2], GOLD, 1); ctx.restore(); disc(ctx, 6.4, 0, 2, STEEL); ctx.restore();
  const t = [-6.4, -14.8, -4.6, -17.4, 4.6, -17.4, 6.2, -14.8, 6.8 + lag * 0.3, -2.6, 0.6, -3.4, 0, -2, -7 + lag * 0.3, -2.6]; aFill(ctx, t, f, 1.7); flat(ctx, [0.4, -17, 4.2, -17, 5.6, -14.6, 6 + lag * 0.3, -3.2, 0.8, -3.8], s); aHatch(ctx, t, -2.6, 1.5, 0.45);
  aFill(ctx, [-6.6, -9.6, 6.2, -9.6, 6.4, -7.4, -6.7, -7.4], GOLD, 1);
  greatHelm(ctx, 0.4, -22, () => {
    aFill(ctx, [2, -8, 3.4, -14, 1, -17.4, -2, -15.6, -8 + lag, -18, -6 + lag, -13.6, -11 + lag, -13, -7 + lag, -9.6, -10 + lag, -6.6, -4, -7.4], RED, 1.4);
    torse(ctx, f, s);
  });
  const x = 8 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0); ctx.translate(x, lag * 0.2 - 0.4);
  aFill(ctx, [-5.2, -17, 5.2, -17, 5.2, -9.6, 0, -1.8, -5.2, -9.6], s, 1.8); lily(ctx, 0, -11.2, 4.3, GOLD, 0.7);
  ctx.restore();
}
// VILLAGE BOWMAN: straw hat, patched cream shirt, arrows stuck in his belt.
function bowman(ctx, k) {
  const { isAtk, phase, seed } = k, v = look(seed), { stride, bob, lag } = gait(k), sh = [CREAM, '#c98a5a', '#b9b08c'][v];
  const nock = isAtk && phase < 0.65, dr = nock ? easeOutCubic(Math.min(1, phase / 0.45)) : 0;
  if (!k.layer) hBoots(ctx, stride, LEATHER); ctx.save(); ctx.translate(0, bob);
  const gx = 13, gy = isAtk ? -13.6 : -11.6 + lag * 0.3, H = 16, bend = dr * 2.4, px = gx - 3.4 - dr * 10.6;
  shooter(k, () => {
  ctx.save(); ctx.translate(-5.4, -8); ctx.rotate(-0.5); for (const x of [-1.7, 1]) { seg(ctx, x, 5, x, -5, 1.5, A_INK, 'butt'); aFill(ctx, [x - 1.3, -4, x + 1.3, -4, x + 1.3, -8.4, x - 1.3, -8.4], RED, 0.9); } ctx.restore();
  const t = [-5.6, -14.6, -4, -16.4, 4, -16.4, 5.4, -14.6, 5.8, -4.4, 3.4, -3, 1, -4.6, -1.4, -3, -3.6, -4.6, -6, -3.4]; aFill(ctx, t, sh, 1.6); aHatch(ctx, t, -1.8, 1.5, 0.45);
  aFill(ctx, [-5.8, -9, 5.6, -9, 5.7, -6.8, -5.8, -6.8], LEATHER, 1); aFill(ctx, [-3.8, -17.4, 4.6, -17.4, 3.2, -14.4, -2.6, -14.2], RED, 1.1);
  }, () => {
  aLimb(ctx, 3.4, -13.4, gx - 1, gy, 2.6, sh);
  seg(ctx, gx - 3.4 - bend, gy - H + dr, px, gy, 0.9, CREAM); seg(ctx, px, gy, gx - 3.4 - bend, gy + H - dr, 0.9, CREAM);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(gx - 3.6 - bend, gy - H + dr); ctx.quadraticCurveTo(gx + 4.4, gy, gx - 3.6 - bend, gy + H - dr); }, 2, '#9a6a34');
  if (nock) { seg(ctx, px, gy, gx + 5, gy, 1.5, A_INK, 'butt'); aFill(ctx, [gx + 4, gy - 2.2, gx + 9, gy, gx + 4, gy + 2.2], STEEL_L, 0.9); } disc(ctx, gx, gy, 1.8, SKIN);
  }, () => {
  face(ctx, 0.2, -20.8, () => {
    aFill(ctx, [-5, -3.4, -2.6, -8.6, 0.4, -11.4, 3, -8.8, 5.6, -3.6], STRAW, 1.5); aFill(ctx, [-10, -1.6, -5.4, -4.8, 5.8, -5, 10.4, -2.2, 6, -2.4, -5, -1.4], STRAW, 1.4); seg(ctx, -4.4, -5, 5, -5.2, 1.5, RED, 'butt');
  }, () => aFill(ctx, [-5, -2, -6.4, 4.4, -3, 5, -2, -2], '#7a4a26', 1.1));
  }, () => {
  const hx = nock ? px : isAtk ? mix(-6, -4.2, (phase - 0.65) / 0.3) : -4.2 - stride * 2.6, hy = nock ? gy : isAtk ? mix(gy, -6.2, (phase - 0.65) / 0.3) : -6.2;
  arm(ctx, -3.8, -13.6, nock ? mix(-1, -7.4, dr) : -6, nock ? mix(-10, -15.4, dr) : -9.6, hx, hy, 2.6, sh, SKIN);
  });
  ctx.restore();
}

// ------------------------------------------------------------------ knights in the saddle
/** Striped lance held at hand (x, y), angle a. */
function lance(ctx, x, y, a, c1, c2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); aLimb(ctx, -12, 0, 24, 0, 2.6, c1); for (let i = 0; i < 4; i++) flat(ctx, [4 + i * 5, -1.3, 6.4 + i * 5, -1.3, 7.6 + i * 5, 1.3, 5.2 + i * 5, 1.3], c2);
  aFill(ctx, [2, -1.6, 4, -4, 4.6, 0, 4, 4, 2, 1.6], STEEL_L, 1); aFill(ctx, [24, -2, 30.6, 0, 24, 2], STEEL_L, 1.2); ctx.restore();
}
/** A mount's death: its legs fold (0..1) and its rider is thrown off backwards. */
function mountFall(k) {
  const p = k.state === 'death' ? k.phase : 0;
  return { p, fold: easeInCubic(Math.min(1, p / 0.45)), off: Math.max(0, Math.min(1, (p - 0.12) / 0.5)) };
}
function thrown(ctx, d) {
  if (!d.p) return;
  const t = easeOutCubic(d.off); ctx.translate(-20 * t, (-d.fold * 8 + 14) * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.translate(0, -22); ctx.rotate(-1.5 * t); ctx.translate(0, 22);
}
function rideMotion(k, hit) {
  const { isAtk, phase, isWalk, time, seed } = k;
  return { can: isWalk ? Math.sin(phase * TAU) : 0, bob: isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.6 : Math.sin(time * 2 + seed) * 0.4, push: isAtk ? jab(phase, hit) : 0, low: isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.2) : 0 };
}
function saddleKnight(ctx, k, f, s, bd, crest, m, y = 0) {
  const { lag } = gait(k), hx = 6 + m.push * 0.6, hy = -29 + y; ctx.save(); ctx.translate(0, y);
  aLimb(ctx, 0.6, -23, 4.4, -16, 3.2, STEEL); aFill(ctx, [2.8, -15.6, 6.4, -15.6, 9, -13, 3, -12.6], STEEL, 1.1);
  aFill(ctx, [-5.4, -35.4, -3.4, -37.6, 3.6, -37.6, 5.4, -35, 4.6, -23, -5, -23], f, 1.6); flat(ctx, [0.4, -37.2, 3.4, -37.2, 4.8, -34.8, 4, -23.6, 0.4, -23.6], s); seg(ctx, -5, -27, 4.8, -27, 1.8, GOLD, 'butt');
  greatHelm(ctx, 0.4, -42, () => { crest(lag); torse(ctx, f, s); });
  ctx.restore();
  lance(ctx, hx, hy, mix(-1.12, 0.06, m.low), s, f);
  arm(ctx, -2.6, -34.4 + y, 0, -28.6 + y, hx, hy, 3, STEEL, STEEL);
  ctx.save(); ctx.translate(-1.6, -27.4 + y); aFill(ctx, [-4.6, -5.4, 4.6, -5.4, 4.6, 1, 0, 7, -4.6, 1], s, 1.5); lily(ctx, 0, -0.2, 3.7, bd, 0.6); ctx.restore();
}
// TOURNEY KNIGHT: a knight on a warhorse dressed head to hoof in his colours, striped lance.
function tourney(ctx, k) {
  const { isAtk, phase, isWalk } = k, f = RED, s = CREAM, bd = RED, m = rideMotion(k, 0.5), { lag } = gait(k), H = '#8a5a34', d = mountFall(k);
  ctx.save(); ctx.translate(m.push * 0.4 - 10, 0); ctx.rotate((isAtk && phase < 0.36 ? Math.sin((phase / 0.36) * Math.PI) * -0.13 : 0) + (isWalk ? m.can * 0.03 : 0)); ctx.translate(10, 0);
  for (const [hx, sg, n] of [[-9.6, 1, 0], [9, -1, 0], [-6, 1, 1], [12, -1, 1]]) { const sw = m.can * sg * 7 * (n ? 1 : 0.8) - sg * d.fold * 7, up = isWalk ? Math.max(0, Math.cos(phase * TAU) * sg) * 3 : 0; aLimb(ctx, hx, -11 + m.bob + d.fold * 8, hx + sw, -2.4 - up, 3, n ? H : '#6d4526'); aFill(ctx, [hx + sw - 2.4, -3 - up, hx + sw + 2, -3 - up, hx + sw + 3, 0.4 - up, hx + sw - 2.6, 0.4 - up], A_INK, 0.8); }
  ctx.translate(0, m.bob + d.fold * 7);
  aFill(ctx, [-13, -21, -17.6 - lag, -19, -20 - lag * 1.6, -8 + m.can, -16 - lag, -9, -12.6, -13], '#4a2f1c', 1.4);
  aFill(ctx, [7, -20, 12.4, -33.6, 19, -31, 17, -14], f, 1.6); // hooded neck
  ctx.save(); ctx.translate(16.4, -31.6); ctx.rotate(0.5 + (isWalk ? lag * 0.06 : 0) + d.fold * 0.5);
  aFill(ctx, [-2.6, -4.6, -1.4, -9.6, 1.2, -5], f, 1.2); aFill(ctx, [-4, -3.6, 2, -5, 11.6, -2.2, 13, 1.2, 11, 3.4, 3, 4.6, -3.6, 4], f, 1.6); aFill(ctx, [8.4, -3, 11.6, -2.2, 13, 1.2, 11, 3.4, 8, 3.8], H, 1.1);
  disc(ctx, 3.6, -1.2, 1.5, CREAM, 0.8); ctx.fillStyle = A_INK; ctx.fillRect(3.4, -1.8, 1.3, 1.3); seg(ctx, 7.6, -3, 7.2, 4, 1.4, GOLD, 'butt'); ctx.restore();
  // the caparison: two colours, scalloped hem, one big badge
  const hem = [15.6, -7.6, 12, -5, 8.4, -7.6, 4.8, -5, 1.2, -7.6, -2.4, -5, -6, -7.6, -9.6, -5, -13, -7.6, -15.4, -6];
  aFill(ctx, [-14, -20, -10, -22.8, 11, -22.8, 16, -18, ...hem], f, 1.7); flat(ctx, [1.2, -22.4, 11, -22.4, 15.4, -17.8, 15, -8, 12, -5.8, 8.4, -8.4, 4.8, -5.8, 1.2, -8.4], s); aHatch(ctx, [-14, -20, -10, -22.8, -4, -22.8, -4, -6, -15, -6.4], -5, 1.6, 0.4);
  seg(ctx, -14.4, -10, 15.2, -10, 1.5, GOLD, 'butt'); lily(ctx, -8.4, -15.4, 3.6, s, 0.7); lily(ctx, 9.6, -15.4, 3.6, f, 0.7);
  thrown(ctx, d);
  saddleKnight(ctx, k, f, s, bd, (l) => aFill(ctx, [2, -8, 3.4, -14, 1, -17.4, -2, -15.6, -8 + l, -18, -6 + l, -13.6, -11 + l, -13, -7 + l, -9.6, -4, -7.4], CREAM, 1.4), m);
  ctx.restore();
}
// ---- flight: one wing for both flyers, bent at the wrist and seen from the game's high side view.
/** Wing pose for a beat at angle th (0 = top of the stroke). The outer half follows late, so the wing bends. */
export function beat(th, amp = 1) {
  const up = Math.max(0, -Math.sin(th));
  return { a: 0.3 + 0.8 * amp * Math.cos(th), b: 0.3 + 1.02 * amp * Math.cos(th - 0.85), fold: up * amp, lift: -Math.cos(th) * amp };
}
export const GLIDE = { a: -0.02, b: 0.16, fold: 0, lift: 0 }, FLARE = { a: 0.95, b: 1.25, fold: 0, lift: 0 }, RAISED = { a: 1.2, b: 1.45, fold: 0.5, lift: 0 }, FOLDED = { a: 1.4, b: 1.3, fold: 1.1, lift: 0 }; // the last pose before the ground wing
export const poseMix = (p, q, t) => ({ a: mix(p.a, q.a, t), b: mix(p.b, q.b, t), fold: mix(p.fold, q.fold, t), lift: mix(p.lift, q.lift, t) });
/** side +1 = the wing on the viewer's side, -1 = the far one. L = span, C = feather length. */
function flyWing(ctx, x, y, side, w, L, C, [col, tip, line]) {
  const span = L * (1 - 0.24 * w.fold), W = 0.42, a = w.a, b = w.b;
  const P = (px, s) => { const i = Math.min(s, W) * span, o = Math.max(0, s - W) * span, z = i * Math.sin(a) + o * Math.sin(b), out = i * Math.cos(a) + o * Math.cos(b); return [x + px - s * s * (9 + 12 * w.fold), y - z + side * out * 0.52]; };
  const lead = [[5, 0], [8, 0.2], [9, W], [7.4, 0.66], [3, 0.86], [-3, 1]], feat = [[-12, 0.99], [-19, 0.8], [-21, 0.58], [-19, 0.36], [-15.4, 0.15]].map(([f, q]) => [f * C, q]);
  const edge = []; feat.forEach(([f, q], i) => { edge.push(...P(f, q)); if (i < feat.length - 1) edge.push(...P(f * 0.74, (q + feat[i + 1][1]) / 2)); });
  aFill(ctx, [...lead.flatMap(([f, q]) => P(f, q)), ...edge, ...P(-8 * C, 0)], col, 1.7);
  flat(ctx, [...P(-7 * C, 0.12), ...feat.slice(0, 4).reverse().flatMap(([f, q]) => P(f * 0.62, q)), ...feat.slice(0, 4).flatMap(([f, q], i) => [...P(f * 0.88, q), ...(i < 3 ? P(f * 0.68, (q + feat[i + 1][1]) / 2) : [])])], tip); // darker flight feathers
  for (const [f, q] of feat.slice(0, 4)) seg(ctx, ...P(f * 0.3, q * 0.94), ...P(f * 0.82, q), 1, line, 'butt');
}
// PEGASUS KNIGHT: a white winged horse. Flies in over the wall (k.air), then trots with half-folded wings.
function pegasus(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), W = '#f7f4ea', WD = '#d3cfbf', A = k.air, m = rideMotion(k, 0.5), d = mountFall(k), fl = -d.fold * 0.5 + Math.sin(time * 2 + seed) * 0.12 + (isWalk ? m.can * 0.16 : 0) + (isAtk ? m.low * 0.35 : 0);
  if (A) Object.assign(m, { can: 0, push: A.push || 0, low: A.low || 0 });
  ctx.save(); ctx.translate(0, -16); ctx.rotate(A ? A.pitch || 0 : isAtk && phase < 0.4 ? Math.sin(phase / 0.4 * Math.PI) * -0.12 : 0); ctx.translate(m.push * 0.45, 16 + (A ? -A.w.lift * 2.4 : m.bob + d.fold * 7));
  const FW = [W, '#dcd7c6', '#b9b39f'], FF = [WD, '#b9b39f', '#98927e'];
  const wing = (bx, by, c, d) => { const u = fl * 7; ctx.save(); ctx.translate(bx, by); aFill(ctx, [4, 2, 1, -9, -6, -19 - u, -15, -25 - u * 1.5, -13.6, -19 - u * 1.2, -21, -19 - u * 1.3, -18, -13.4 - u, -24, -11.4 - u, -19, -7.4 - u * 0.6, -22, -4 - u * 0.4, -14, -1.4, -6, 3.4], c, 1.6); for (const [x, y] of [[-12, -18], [-15, -12], [-15, -6.4]]) seg(ctx, -2, -4, x, y - u * 0.9, 1, d, 'butt'); ctx.restore(); };
  if (A || k.wings) flyWing(ctx, -3, -23, -1, A ? A.w : k.wings, 40, 1, FF); else wing(1.6, -24, WD, '#a8a391');
  if (!A) for (const [hx, sg, n] of [[-9.6, 1, 0], [9, -1, 0], [-6, 1, 1], [12, -1, 1]]) { const sw = m.can * sg * 7 * (n ? 1 : 0.8) - sg * d.fold * 7, up = isWalk ? Math.max(0, Math.cos(phase * TAU) * sg) * 3 : 0; aLimb(ctx, hx, -12, hx + sw, -2.6 - up - m.bob - d.fold * 7, 2.8, n ? W : WD); disc(ctx, hx + sw, -1.6 - up - m.bob - d.fold * 7, 1.9, GOLD, 1.1); }
  else for (const [hx, kx, fx, fy, n] of [[-9.6, -13, -17.6, -4, 0], [9, 14, 11.4, -4.4, 0], [-6, -10, -14.4, -2, 1], [12, 17.4, 15.6, -5, 1]]) { const e = A.w.lift * (hx < 0 ? 1.4 : -1.4), R = A.reach || 0, X = mix(fx + e, hx + 2, R), Y = mix(fy, -1, R); aLimb(ctx, hx, -12, mix(kx, hx + 1, R), mix(-9, -7, R), 3, n ? W : WD); aLimb(ctx, mix(kx, hx + 1, R), mix(-9, -7, R), X, Y, 2.6, n ? W : WD); disc(ctx, X, Y, 1.9, GOLD, 1.1); }
  aFill(ctx, [-12, -20, -18 - lag, -22, -24 - lag * 1.4, -15, -19 - lag, -13, -23 - lag, -8, -13, -14], GOLD, 1.4);
  const bd = [-13.4, -17, -11, -21.6, 9, -22.4, 14.4, -19, 14, -12.6, 6, -10.4, -9, -10.6]; aFill(ctx, bd, W, 1.7); aHatch(ctx, bd, -7, 1.6, 0.35);
  aFill(ctx, [7, -20, 11.6, -33.4, 17.6, -31.6, 15.6, -15.4], W, 1.6);
  ctx.save(); ctx.translate(15.8, -31.6); ctx.rotate(0.45 + d.fold * 0.5); aFill(ctx, [-2.4, -4, -1.2, -9, 1.2, -4.6], W, 1.2); aFill(ctx, [-3.4, -3.4, 2, -4.6, 11.4, -1.8, 12.6, 1.4, 10.6, 3.4, 3, 4, -3, 3.6], W, 1.6); ctx.fillStyle = A_INK; ctx.fillRect(3, -2, 1.7, 2); seg(ctx, 7.4, -3, 7, 3.6, 1.4, RED, 'butt'); ctx.restore();
  aFill(ctx, [12.6, -36, 9, -34.4, 5.4 - lag, -29, 7.6, -28.4, 4 - lag, -23, 8.8, -22.4, 11.6, -30], GOLD, 1.3); // mane
  aFill(ctx, [-6, -23, 6.6, -23, 7.6, -13, 3.6, -10.6, 0.4, -13, -3, -10.6, -7, -13], RED, 1.4); lily(ctx, 0.4, -17, 3.4, GOLD, 0.6);
  ctx.save(); thrown(ctx, d); saddleKnight(ctx, k, CREAM, RED, GOLD, () => lily(ctx, 0, -13.2, 4.3, GOLD, 1.1), m); ctx.restore();
  if (A || k.wings) flyWing(ctx, -9, -20.5, 1, A ? A.w : k.wings, 40, 1, FW); else wing(-4.4, -22.6, W, WD);
  ctx.restore();
}
// MAIDEN OF THE LAKE: unarmed; a tall hat with a veil, a water-blue gown, a shining gold chalice.
function maiden(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), c = isAtk ? Math.sin(Math.min(1, phase / 0.75) * Math.PI) : 0, sh = 0.6 + Math.sin(time * 4 + seed) * 0.4;
  ctx.save(); ctx.translate(0, bob * 0.6);
  aFill(ctx, [-2, -33, -7 - lag, -29, -12.4 - lag * 2, -15, -9 - lag, -16, -8.6 - lag, -10, -4, -20], CREAM, 1.3); // veil
  const g = [-4.2, -15, -3, -17.4, 3, -17.4, 4.4, -14.6, 3.6, -10, 8 + stride, -0.4, 3, 0.4, -2, -0.2, -8.4 + stride * 0.6, 0.4, -4, -10]; aFill(ctx, g, AQUA, 1.6); aHatch(ctx, g, -2, 1.5, 0.4); aFill(ctx, [0, -10, 2.4, -10, 5 + stride, -0.6, 0.4, -0.4], CREAM, 0.9);
  seg(ctx, -4, -10, 3.8, -10, 1.8, GOLD, 'butt');
  const hx = mix(9.4, 7, c), hy = mix(-14.4, -30, c);
  arm(ctx, -2.8, -15, mix(-1, 2, c), mix(-11, -20, c), hx - 1.6, hy + 1.6, 2.3, AQUA_D, SKIN);
  ctx.save(); ctx.translate(0.4, -21.4);
  aFill(ctx, [-4.8, -3, -6.4 - lag * 0.5, 9, -2.4, 8, -1.6, 0], HAIR, 1.3);
  aFill(ctx, [-4, -2, -2.8, -5, 3.4, -5, 5, -0.8, 6.2, 1.2, 5, 2.2, 4.4, 4.8, -1.4, 5, -4, 2.4], SKIN, 1.3); ctx.fillStyle = A_INK; ctx.fillRect(2.6, -1, 1.3, 2);
  aFill(ctx, [-5, -1.6, -3.6, -5.6, 4.4, -5, 1, -3.4, -2.2, 0.6], HAIR, 1.2); aFill(ctx, [-4.8, -4.6, 3.8, -6.2, -5, -18], AQUA_D, 1.5); seg(ctx, -4.6, -5.2, 3.6, -6.6, 1.6, GOLD, 'butt'); ctx.restore();
  ctx.save(); ctx.translate(hx, hy); ctx.strokeStyle = '#fff6cf'; for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.02 + i * 0.16), r = 5.4 + c * 2; seg(ctx, Math.cos(a) * r, -3.4 + Math.sin(a) * r, Math.cos(a) * (r + 2 + sh * 1.6 + c * 4), -3.4 + Math.sin(a) * (r + 2 + sh * 1.6 + c * 4), 1.2, GOLD, 'butt'); }
  aFill(ctx, [-3.4, -4.4, 3.4, -4.4, 2.2, -0.6, 0.8, 0.4, 0.8, 2, 2.4, 3.2, -2.4, 3.2, -0.8, 2, -0.8, 0.4, -2.2, -0.6], GOLD, 1.3); flat(ctx, [-2.4, -4.6, 2.4, -4.6, 1.8, -3.2, -1.8, -3.2], '#fff9dc'); ctx.restore();
  arm(ctx, 2.6, -14.8, 6, -13 - c * 4, hx - 0.4, hy + 2.6, 2.4, AQUA, SKIN);
  ctx.restore();
}
// ROYAL GRIFFIN: half eagle, half lion, no rider; a crown, a gold collar and the lily on its cloth.
function griffin(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), c = isWalk ? Math.sin(phase * TAU) : 0, FUR = '#d6a048', FUR_D = '#b07f34', WING = '#94592c', WING_D = '#6f4120', HEAD = '#f7f1e0';
  const dead = k.state === 'death' ? phase : 0, fold = easeInCubic(Math.min(1, dead / 0.5)), limp = easeOutCubic(Math.max(0, Math.min(1, (dead - 0.3) / 0.4)));
  const A = k.air, rear = A ? 0 : isAtk ? (phase < 0.36 ? easeOutCubic(phase / 0.36) : phase < 0.54 ? 1 - easeInCubic((phase - 0.36) / 0.18) : 0) : 0, hit = isAtk && phase >= 0.5 ? Math.max(0, 1 - (phase - 0.5) / 0.4) : 0;
  const bob = dead ? fold * 11 : isWalk ? -Math.abs(c) * 1.4 : Math.sin(time * 1.8 + seed) * 0.4, fl = -limp * 9 + rear * 9 + (isWalk ? c * 1.5 : Math.sin(time * 1.8 + seed) * 0.8);
  const hind = (x, sw, col) => { sw -= fold * 5; const o = fold * 6; ctx.save(); ctx.translate(0, o * 0.5); aLimb(ctx, x, -15, x - 4.4 + sw * 0.4, -7, 5, col); aLimb(ctx, x - 4.4 + sw * 0.4, -7, x - 1 + sw, -2, 3.6, col); aFill(ctx, [x - 4 + sw, -3.4, x + 2 + sw, -3.6, x + 5 + sw, 0.4, x - 4.4 + sw, 0.4], col, 1.3); ctx.restore(); };
  const fore = (x, sw, up, col) => { ctx.save(); ctx.translate(x, -16); ctx.rotate(-up - fold * 1.35); aLimb(ctx, 0, 0, sw, 12, 3.8, col); aFill(ctx, [sw - 2.6, 11, sw + 2.6, 11, sw + 7, 16, sw + 3.4, 15, sw + 2.6, 17, sw + 0.4, 15, sw - 3, 16.6], GOLD, 1.2); ctx.restore(); };
  const wing = (x, y, col, d) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rear * 0.22 - limp * 0.35); const u = fl; aFill(ctx, [7, 3, 6, -9, 0, -21 - u, -11, -31 - u, -10, -23 - u, -21, -26 - u * 0.9, -17, -17 - u * 0.7, -27, -17 - u * 0.6, -21, -9 - u * 0.4, -28, -6 - u * 0.2, -18, -1, -7, 5], col, 1.7); for (const [a, b] of [[-8, -21], [-15, -15], [-18, -7.6]]) seg(ctx, 0, -3, a, b - u * 0.7, 1.2, d, 'butt'); ctx.restore(); };
  const BR = [WING, '#7d4a24', '#5c361a'], BD = [WING_D, '#5a3419', '#472812'], R = A ? A.reach || 0 : 0;
  const trail = (x, col) => { const kx = mix(x - 9, x + 1, R), ky = mix(-12, -7, R), px = mix(x - 17, x + 4, R), py = mix(-9, -1, R); aLimb(ctx, x, -16, kx, ky, 5, col); aLimb(ctx, kx, ky, px, py, 3.4, col); aFill(ctx, mix(0, 1, R) > 0.5 ? [px - 3, py - 2, px + 3, py - 2, px + 5.4, py + 1.6, px - 3.4, py + 1.6] : [px + 1.6, py - 2, px - 4.6, py - 0.6, px - 5, py + 2.4, px + 1, py + 1.8], col, 1.2); };
  if (A) { ctx.save(); ctx.translate(-4, -20); ctx.rotate(A.pitch || 0); ctx.translate(4, 20 - A.w.lift * 2.6); trail(-10, FUR_D); } else hind(-10, -c * 5, FUR_D);
  ctx.save(); ctx.translate(-18, -8); ctx.rotate(-rear * 0.42 + hit * 0.06 + (A ? 0 : (k.crouch || 0) * 0.12)); ctx.translate(18, 8 + bob + (k.crouch || 0) * 5); // rears up on its hind legs, comes down on the enemy
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-23, -22); ctx.quadraticCurveTo(-37, -20 + lag, -35 - lag, -33); }, 2.6, FUR); aFill(ctx, [-38 - lag, -32, -38.6 - lag, -40, -34 - lag, -43, -31.6 - lag, -36, -33 - lag, -31], WING, 1.3);
  const claw = A ? mix(-0.5, 0.85, R) : 0; // tucked under the chest, thrown forward to land
  fore(13, c * 5, A ? claw + 0.15 : rear * 0.9, FUR_D);
  if (A || k.wings) flyWing(ctx, 4, -29, -1, A ? A.w : k.wings, 52, 1.22, BD); else wing(6, -31, WING_D, '#52301a');
  const bd = [-25, -20, -21, -28, -10, -30, 6, -32, 15, -28, 15, -14, 4, -11, -8, -12, -18, -9, -25, -13]; aFill(ctx, bd, FUR, 1.8); aHatch(ctx, bd, -14, 1.7, 0.4);
  aFill(ctx, [-13, -30.4, 1, -31.4, 2.6, -15, -5.6, -8, -14.4, -15], RED, 1.5); lily(ctx, -5.8, -17.6, 4.6, GOLD, 0.7);
  fore(9, -c * 5, A ? claw : rear * 1.3, FUR);
  // white feathered chest and neck, ragged at the edge
  aFill(ctx, [2, -31, 9, -44, 21, -43, 22, -30, 20, -20, 17, -22, 15.4, -14.6, 11.6, -19, 8, -14.8, 7, -21.6, 2.4, -21, 5, -26], HEAD, 1.7);
  aFill(ctx, [5, -34.6, 22.2, -33.4, 21.8, -29.6, 3.4, -30.8], GOLD, 1.2);
  ctx.save(); ctx.translate(16 + limp * 5, -46 + limp * 13); ctx.rotate(rear * 0.3 + hit * 0.18 + limp * 0.75);
  aFill(ctx, [-6, -5, -13, -11 - lag, -9.6, -2], HEAD, 1.3);
  aFill(ctx, [-3.6, -8, -4.6, -14.6, -1.4, -11.8, 1, -16, 3.2, -12, 6.4, -14.6, 6, -7.6], GOLD, 1.3);
  aFill(ctx, [-8, -3, -4, -8.4, 5, -8.6, 9.4, -4, 9, 3, 2, 6.4, -7, 5], HEAD, 1.7);
  const open = rear * 2.4; aFill(ctx, [7.4, 2, 13, 2.6 + open, 11, 5.4 + open, 5, 4.6], '#c08a24', 1.1);
  aFill(ctx, [7, -6, 13, -5, 17, 0, 15.6, 6, 13, 2.4, 6.6, 2.6], GOLD, 1.4);
  seg(ctx, 0.6, -5, 6.4, -2.8, 1.7, A_INK, 'butt'); ctx.fillStyle = A_INK; ctx.fillRect(2.6, -3.4, 2.4, 2.8); ctx.restore();
  if (A || k.wings) flyWing(ctx, -2, -26, 1, A ? A.w : k.wings, 52, 1.22, BR); else wing(-1, -31, WING, WING_D);
  ctx.restore();
  if (A) { trail(-17, FUR); ctx.restore(); } else hind(-17, c * 5, FUR);
  if (hit > 0.3) for (const e of [0, 1, 2]) seg(ctx, 27 + e * 3.4, -18 + e * 1.4, 24 + e * 3.4, -5 + e, 1.6 * hit, A_INK, 'butt');
}
// PEASANT MOB: three villagers, and any of them may carry any of three farm tools: pitchfork, spade or scythe.
// No armour, no shield, no uniform; a red scarf is all that marks their side.
function peasant(ctx, k) {
  const { isAtk, phase, seed } = k, v = look(seed), T = look(Math.floor(seed / 3)), { stride, bob, lag } = gait(k), shirt = ['#c08a4a', '#8d8a62', '#a9774f'][v];
  const w = isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.25) : 0, push = isAtk && T === 0 ? jab(phase, 0.5) * w : 0;
  hBoots(ctx, stride * 1.15, '#54402c'); ctx.save(); ctx.translate(0, bob);
  const t = [-4.8, -14.2, -3.4, -16, 3.4, -16, 4.8, -14.2, 5.4, -4.6, 3, -3.2, 0.6, -5, -1.8, -3.2, -3.8, -4.8, -5.6, -3.6]; aFill(ctx, t, shirt, 1.5); aHatch(ctx, t, -1.6, 1.5, 0.45);
  aFill(ctx, [-5, -8.8, 5, -8.8, 5, -7, -5.1, -7], '#54402c', 0.9);
  const tool = (x, y, a, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); f(); ctx.restore(); };
  if (T === 0) { // pitchfork: carried upright, lowered to stab
    const hx = 8 + push * 0.8, hy = -11 + lag * 0.3;
    tool(hx, hy, mix(-1.46, 0.02, w), () => { aLimb(ctx, -11, 0, 13, 0, 1.6, WOOD); seg(ctx, 13, -4.2, 13, 4.2, 3.4, A_INK, 'round'); for (const e of [-4, 0, 4]) { seg(ctx, 13, e, 21.6, e, 3, A_INK, 'round'); seg(ctx, 13, e, 21, e, 1.3, STEEL_L, 'round'); } seg(ctx, 13, -4, 13, 4, 1.3, STEEL_L, 'round'); });
    arm(ctx, 3, -13, 6, -9.6, hx, hy, 2.3, shirt, SKIN);
  } else {
    const b = isAtk ? blow(phase, 0.5, -1.3, -2.1, 0.3) : { a: -1.3 + lag * 0.05, slash: 0 }, hx = 3 + Math.cos(b.a * 0.5) * 6.4, hy = -12.6 + Math.sin(b.a * 0.5 + 0.2) * 3;
    tool(hx, hy, b.a, () => {
      if (b.slash) aSlash(ctx, 20, -1, 0.2, b.slash);
      if (T === 1) { // spade: a plain pole and a flat blade
        aLimb(ctx, -10, 0, 12, 0, 1.6, WOOD); aFill(ctx, [11, -3.4, 17, -3.4, 20.6, 0, 17, 3.4, 11, 3.4], '#aab1b7', 1.4);
      } else { // scythe
        aLimb(ctx, -10, 0, 16, 0, 1.6, WOOD); aFill(ctx, [14, -1.4, 18.4, -1.6, 19, 5, 15.6, 12.6, 9.6, 17, 13, 10.4, 14.6, 4], STEEL_L, 1.3);
      }
    });
    arm(ctx, 3, -13, 6.4, -10, hx, hy, 2.3, shirt, SKIN);
  }
  face(ctx, 0.2, -20.2, () => {
    if (v === 0) { aFill(ctx, [-5.8, 2.4, -6, -3, -7, -6, -3.8, -6, -3, -8.6, -0.4, -6.8, 2.4, -8.4, 3, -5.8, 5.4, -5, 4, -3.2, -0.6, -2.8, -1.4, 0.8, -2.8, 3], '#6e4426', 1.4); aFill(ctx, [-2.6, 2, 0.4, 2.8, 6, 2.6, 5.4, 6.6, 1.6, 8, -2.4, 6], '#6e4426', 1.2); }
    if (v === 1) { const h = [-5.8, 5, -6.2, -2.2, -4, -6.4, 1, -7.2, 5.2, -5, 5.2, -3, -0.6, -2.6, -1.6, 4.8]; aFill(ctx, h, CREAM, 1.4); aHatch(ctx, h, -2, 1.5, 0.35); }
    if (v === 2) { aFill(ctx, [-5.4, 1.6, -5.8, -4, -3, -6.4, 3.6, -6, 5.2, -3.6, 0, -3, -1.4, 0.6], '#b5702e', 1.3); aFill(ctx, [2, 1.4, 7.2, 1.8, 6, 3.8, 1.6, 3.2], '#b5702e', 0.9); }
  });
  aFill(ctx, [-4.4, -16.2, 4.8, -16, 4, -13.6, 0, -12.8, -3.8, -13.8], RED, 1.1); aFill(ctx, [-3.4, -15, -7.4 - lag, -13.4, -6.4 - lag, -10.8, -2.8, -13.2], RED, 1.1); // scarf and its tail
  if (T === 0) { const hx = 8 + push * 0.8, hy = -11 + lag * 0.3, a = mix(-1.46, 0.02, w); arm(ctx, -3.2, -12.8, -1.6, -8.4, hx - Math.cos(a) * 6.4, hy - Math.sin(a) * 6.4, 2.3, shirt, SKIN); }
  else arm(ctx, -3.2, -12.8, -5.2 - stride, -9.6, -2.6 - stride * 3, -7, 2.3, shirt, SKIN);
  ctx.restore();
}
/** Live drawing of a flyer h px above its ground point (x, y); the shadow stays down there and shrinks. */
export function drawLilyFlyer(ctx, type, x, y, { h = 0, facing = 1, scale = 1, air = null, state = 'walk', phase = 0, time = 0, seed = 1, wings = null, crouch = 0 }) {
  const g = type === 'lily_griffin', S = scale * LILY_UNIT_TYPES[type].baseScale, q = Math.max(0.5, 1 - h / 130);
  ctx.save(); ctx.fillStyle = `rgba(23, 17, 10, ${0.42 * q})`; ctx.beginPath(); ctx.ellipse(x, y + S, (g ? 24 : 15) * S * q, (g ? 6.4 : 4.4) * S * q, 0, 0, TAU); ctx.fill();
  ctx.translate(x, y - h); ctx.scale(S * facing, S); ctx.lineJoin = 'round'; (g ? griffin : type === 'lily_perrin' ? perrin : pegasus)(ctx, { state, phase, time, seed, isWalk: state === 'walk' && !air, isAtk: state === 'attack' && !air, air, wings, crouch, fx: 0 }); ctx.restore();
}
/** The Maiden's blessing: a gold ring on the ground under a blessed soldier. */
export function drawLilyBlessing(ctx, x, y, t, k = 1) { ctx.save(); ctx.strokeStyle = `rgba(224, 177, 60, ${0.65 + Math.sin(t * 5) * 0.25})`; ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.ellipse(x, y + 1, 12.5 * k, 6 * k, 0, 0, TAU); ctx.stroke(); ctx.restore(); }

const reg = (id, def) => registerWoodcutUnit(id, { meta: LILY_UNIT_TYPES[id], wide: true, shadow: [8.5, 4.2], ...def });
reg('lily_peasant', { paint: peasant, shadow: [7, 3.6], reach: [18, -11], variants: 9 });
reg('lily_footman', { paint: manAtArms, reach: [18, -11] });
reg('lily_bowman', { paint: bowman, ranged: true, aim: -13.6, variants: 3 });
reg('lily_knight', { paint: lilyKnight, reach: [19, -11] });
reg('lily_maiden', { paint: maiden, shadow: [8, 3.6], ranged: true });
reg('lily_tourney', { paint: tourney, shadow: [17, 4.8], reach: [40, -26], customDeath: true });
reg('lily_pegasus', { paint: pegasus, shadow: [15, 4.4], reach: [40, -34], customDeath: true });
reg('lily_griffin', { paint: griffin, heavy: true, shadow: [24, 6.4], reach: [28, -12], customDeath: true, box: { w: 114, h: 92, ax: 65, ay: 81 } });
