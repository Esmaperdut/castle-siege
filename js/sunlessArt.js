// js/sunlessArt.js
// The Sunless, drawn simple and bold: tall, few and dangerous. Black iron, pale fur and bone antlers, and one
// colour, the hot pink ring of a sun gone dark, which is their badge. Meta: js/sunlessMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { SUNLESS_UNIT_TYPES } from './sunlessMeta.js';
import { mix, disc, gait, blow, arm, pole, along, wingBeat } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots } = WOODCUT_KIT;
export const IRON = '#444753', IRON_L = '#6a6e7d', IRON_D = '#2b2c35', FUR = '#dcd6ca', FUR_D = '#a49c90', BONE = '#ecdfbd', HOT = '#ee4b93', HOT_L = '#ffd0e4', HIDE = '#66534a', WOOD = '#4c3d37', STEEL = '#bcc2cb';
const SKIN = '#e0bfa9', PELT = '#4b3f42', PELT_D = '#352c30', HAIR = '#cfc7b4', WHITE = '#f7f3ea';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);
const lowSwing = (phase, hit, low) => (phase < hit + 0.08 ? blow(phase, hit, low, -2.2 + TAU, 0.2 + TAU) : blow(phase, hit, low, -2.2, 0.2));

/** The badge: a black sun with a burning rim. */
export function eclipse(ctx, x, y, r, halo = 0) {
  if (halo) blob(ctx, x, y, r * 1.45, `rgba(238, 75, 147, ${0.22 * halo})`);
  disc(ctx, x, y, r, HOT, 1.4); disc(ctx, x + r * 0.08, y + r * 0.04, r * 0.7, '#17141b', 0.8);
}
/** One antler growing from (x, y), leaning by e (+1 forward, -1 back). */
export function antler(ctx, x, y, e, s = 1, c = BONE) { aFill(ctx, [0, 0, 1, -4, 4.4, -7, 3.8, -11, 6, -7.6, 8.4, -9.6, 9, -14.4, 10.4, -9.4, 7, -5, 3.4, -2.2, 2.2, 0.6].map((v, i) => (i % 2 ? y + v * s : x + v * e * s)), c, 1.2); }
/** Ragged fur over the shoulders. */
function mantle(ctx, y = -17, w = 7, c = FUR, lag = 0) { const m = [-w, y + 4.4, -w - 0.6, y + 1, -w + 2, y - 1.6, w - 2, y - 1.6, w, y + 1, w - 0.4, y + 4, w - 3, y + 2.8, w - 4.6, y + 5.4, 0, y + 3.2, -2.4, y + 6 + lag * 0.2, -4.4, y + 3.8]; aFill(ctx, m, c, 1.4); aHatch(ctx, m, -1.4, 1.5, 0.35); }
function jerkin(ctx, col, w = 5.6, lag = 0) {
  const t = [-w, -14.8, -w + 1.6, -16.8, w - 1.6, -16.8, w - 0.2, -14.8, w + 0.5, -5, w - 1.8, -2.6, 1.4, -4.6, -1.6 + lag * 0.2, -2, -4, -4, -w - 0.7 + lag * 0.2, -2.8];
  aFill(ctx, t, col, 1.6); aHatch(ctx, t, -1.6, 1.5, 0.4); aFill(ctx, [-w - 0.1, -9.4, w, -9.4, w + 0.2, -7.2, -w - 0.2, -7.2], IRON_L, 1);
}
/** Pale face with a band of soot across the eyes. */
function head(ctx, x, y, hat, back, beard = HAIR) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7, 1.6, 5.8, 2.6, 5.3, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4);
  flat(ctx, [-1.4, -2.2, 5.6, -2, 5.9, 0.6, -1.4, 0.6], '#241f26'); ctx.fillStyle = HOT_L; ctx.fillRect(3, -1.4, 1.7, 1.4);
  if (beard) aFill(ctx, [-3.6, 1.4, -0.4, 2.6, 2, 3.4, 6.2, 3, 6.6, 6, 4, 10.4, 1.4, 7.8, -2.6, 6.4], beard, 1.2);
  hat(); ctx.restore();
}

// NIGHT REAVER: the line soldier. Bare arms, a wolf's fur, an axe, and the black sun on his shield.
function reaver(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride, HIDE); ctx.save(); ctx.translate(0, bob);
  const b = isAtk ? lowSwing(phase, 0.5, 1.95) : { a: 1.95 + stride * 0.22, slash: 0 };
  ctx.save(); ctx.translate(-4.4, -13.8); ctx.rotate(b.a); aSlash(ctx, 20, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6, 0, 2.7, SKIN);
  ctx.save(); ctx.translate(6, 0); ctx.rotate(isAtk ? 0.4 * (1 - ease(phase)) : 0.4); aLimb(ctx, -3, 0, 11, 0, 1.6, WOOD); aFill(ctx, [7, 0.8, 5, 4.4, 5.6, 9, 9.4, 7.6, 13.4, 8, 12.6, 3.6, 11.6, 0.8], STEEL, 1.4); ctx.restore(); disc(ctx, 6, 0, 1.9, SKIN); ctx.restore();
  jerkin(ctx, HIDE, 5.6, lag); mantle(ctx, -17, 7, FUR, lag);
  head(ctx, 0.2, -21.4, () => {
    aFill(ctx, [-5.6, 1, -6, -3, -4, -6.6, 1, -7.6, 5, -5.2, 4.8, -3.4, -1.4, -3.4, -2.6, 1.6], HAIR, 1.3); aFill(ctx, [-3, -6.4, -7.6 - lag * 0.5, -10, -12.6 - lag, -7, -10 - lag, -5.4, -11.6 - lag, -1, -7 - lag * 0.4, -4.6], HAIR, 1.2); disc(ctx, -5.4, -7, 1.5, HOT, 1); // horse tail, tied
  });
  ctx.translate(8 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0), -10 + lag * 0.2); disc(ctx, 0, 0, 7, IRON_L, 1.7); eclipse(ctx, 0, 0, 5.2);
  ctx.restore();
}
/** Barbed harpoon along +x, the hand at 0. */
export function harpoon(ctx) { aLimb(ctx, -13, 0, 12, 0, 1.4, WOOD); aFill(ctx, [12, -1.4, 16, -1.4, 14.6, -4.4, 23, 0, 14.6, 4.4, 16, 1.4, 12, 1.4], STEEL, 1.3); seg(ctx, -12.6, -2, -12.6, 2, 2, HOT, 'butt'); }
/** Where the thrown harpoon is, in the painter's own space, when a live drawing decides it (null: the art's own throw). */
let tip = null;
// HARPOONER: a whale hunter in a sealskin hood. His harpoon has a rope on it.
function harpooner(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), R = 0.55, up = isAtk ? (phase < R ? easeOutCubic(cl(phase / 0.24)) : 1 - easeInCubic(cl((phase - R) / 0.1))) : 0, th = isAtk && phase >= R ? cl((phase - R) / 0.12) : 0, gone = isAtk && phase > R + 0.05 && phase < 0.93;
  hBoots(ctx, stride, HIDE); ctx.save(); ctx.translate(th * (1 - cl((phase - 0.7) / 0.25)) * 2, bob);
  const back = isAtk ? cl(phase / 0.3) * (1 - th) : 0, hx = mix(-6.4 - stride * 2, -6 - back * 3, up) + th * (1 - cl((phase - 0.7) / 0.2)) * 17, hy = mix(-7.4, -23, up) - th * (1 - cl((phase - 0.7) / 0.2)) * 8, a = mix(0.5, -0.14, Math.max(up, th));
  jerkin(ctx, IRON, 5.6, lag);
  for (const r of [4.4, 2.6]) { ctx.beginPath(); ctx.ellipse(-3.6, -6, r, r * 1.05, 0, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#b8995f'; ctx.lineWidth = 1.4; ctx.stroke(); } // coil of rope
  mantle(ctx, -17, 6.8, PELT, lag);
  head(ctx, 0.2, -21.4, () => { const h = [-6, 5.4, -7, -1.4, -5.4, -6.4, -1, -8.6, 4, -7, 6, -3.6, 1, -3.4, -1.6, 0.6, -1.6, 5.4]; aFill(ctx, h, PELT, 1.5); aHatch(ctx, h, -2.4, 1.4, 0.4); aFill(ctx, [-2, 5, -2.2, 0.2, 0.8, -4.2, 6.2, -4.4, 6.4, -2.6, 1.8, -2.4, 0.2, 0.8, 0, 5], FUR, 1.1); });
  if (gone) { const q = tip ? 1 : cl((phase - R - 0.05) / 0.3), tx = tip ? tip[0] : mix(18, 74, q), ty = tip ? tip[1] : mix(-26, -21, q); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3, -7); ctx.quadraticCurveTo(tx * 0.45, tip ? ty * 0.6 : mix(-26, -14, q), tx, ty); }, 0.9, '#b8995f'); if (q < 1 || (tip && tip[2])) { ctx.save(); ctx.translate(tx - 4, ty); ctx.rotate(0.05); harpoon(ctx); ctx.restore(); } } else { ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); harpoon(ctx); ctx.restore(); }
  arm(ctx, -4, -14, mix(-6.4, mix(-10, 2, th), Math.max(up, th)), mix(-10.6, -19, Math.max(up, th)), hx, hy, 2.6, IRON, SKIN);
  const p = Math.max(up, 0); arm(ctx, 3.6, -14, mix(6, 8, p), mix(-10, -15, p), mix(5.4, 13, p), mix(-6.6, -17, p), 2.5, IRON, SKIN);
  ctx.restore();
}
/** Live drawing of a harpooner whose harpoon is at (tx, ty) on screen; flying: draw the harpoon itself, not only its rope. */
export function drawSunlessHarpooner(ctx, x, y, { tx, ty, flying = true, time = 0 }) {
  const S = SUNLESS_UNIT_TYPES.sunless_harpooner.baseScale; tip = [(tx - x) / S, (ty - y) / S, flying];
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(24, 18, 12, 0.3)'; ctx.beginPath(); ctx.ellipse(0, 1, 8.5 * S, 4.2 * S, 0, 0, TAU); ctx.fill(); ctx.scale(S, S); ctx.lineJoin = 'round'; harpooner(ctx, { state: 'attack', phase: 0.85, time, seed: 1, isWalk: false, isAtk: true, fx: true }); ctx.restore(); tip = null;
}
// ANTLER SWORN: gave his face to the dark and grew antlers for it. Black iron, a sword as long as he is.
function sworn(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k);
  const cp = [-1, -17, -6.6, -16, -10.6 - lag * 0.6, -9, -13 - lag * 1.4, -2.6, -9 - lag, -4, -6, -1, -1, -4]; aFill(ctx, cp, FUR_D, 1.5); aHatch(ctx, cp, -5, 1.6, 0.4);
  hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.5, [7.4, -9.4 + lag * 0.3, isWalk ? 0.42 : 0.62], [-1.6, -20, -2.5], [9.4, -12, 0.3]), g1 = along(p, 1.4), g2 = along(p, -3.4), o = isAtk ? ease(phase) : 0;
  aLimb(ctx, 3.8, -14, g1[0], g1[1], 2.8, IRON_L);
  const t = [-6, -14.8, -4.4, -17.2, 4.4, -17.2, 6, -14.8, 5.2, -9, 6.8 + lag * 0.3, -2.6, 1, -4, 0, -2.4, -7 + lag * 0.3, -2.6, -5.4, -9]; aFill(ctx, t, IRON, 1.7); aHatch(ctx, t, -2, 1.5, 0.45); aFill(ctx, [-5.6, -9.8, 5.4, -9.8, 5.6, -7.6, -5.8, -7.6], HOT, 1.1); eclipse(ctx, 1, -13.2, 2.6);
  mantle(ctx, -17.6, 6.8, FUR, lag);
  head(ctx, 0.4, -22.6, () => {
    antler(ctx, 1.8, -6.4, 1, 1.02, FUR_D); antler(ctx, -2.4, -6.4, -1, 1.1);
    const h = [-6.2, 4.8, -6.6, -2.6, -4.6, -7, 0.4, -8.8, 5, -6.6, 6.6, -3, 6.8, -1.6, -0.6, -1.8, -1.6, 4.8]; aFill(ctx, h, IRON, 1.6); aHatch(ctx, h, -2, 1.4, 0.45); aFill(ctx, [4.4, -3, 6.8, -2.6, 7.6, 2.4, 5.6, 2.4], IRON, 1.1); seg(ctx, -6, -3.4, 6.2, -3.6, 1.4, IRON_L, 'butt');
  }, null, null);
  if (!isAtk) arm(ctx, -4.6, -14, -3.4, -9.6, g2[0], g2[1], 2.9, IRON_L, IRON_D);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 27, -1.1, 0.1, p.slash); aLimb(ctx, -5.6, 0, 1.6, 0, 1.7, HIDE); aFill(ctx, [2.6, -2.2, 21, -1.9, 26, 0, 21, 1.9, 2.6, 2.2], IRON_L, 1.4); seg(ctx, 4.4, 0, 22, 0, 1.3, HOT, 'butt'); aFill(ctx, [1.4, -5, 3.4, -5, 3.4, 5, 1.4, 5], BONE, 1.1); disc(ctx, -6.4, 0, 1.6, HOT, 1); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.9, IRON_D); disc(ctx, g2[0], g2[1], 1.9, IRON_D); if (isAtk) arm(ctx, -4.6, -14, mix(-3.4, -2, o), -10, g2[0], g2[1], 2.9, IRON_L, IRON_D);
  ctx.restore();
}
// HALF-BEAR: the change has started. A man on the right, a bear on the left, and the bear is winning.
function halfbear(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), up = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.52 ? 1 - easeInCubic((phase - 0.32) / 0.2) * 1.5 : -0.5 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0;
  hBoots(ctx, stride, HIDE); ctx.save(); ctx.translate(isAtk ? Math.max(0, -up) * 7 : 0, bob);
  aLimb(ctx, 3.4, -14.6, 6.4, -10 + lag * 0.2, 2.6, SKIN); disc(ctx, 6.6, -8.6 + lag * 0.3, 1.9, SKIN); // the arm that is still his
  const t = [-6.4, -13, -5, -17.4, 2.6, -17.6, 5.2, -15.4, 4.6, -6, -5.6, -6]; aFill(ctx, t, SKIN, 1.6); flat(ctx, [-6, -13, -4.6, -17, 0.4, -17, -1, -14, 0.6, -11.6, -1.6, -9.6, -0.6, -6.4, -5.2, -6.4], PELT);
  aFill(ctx, [-6, -7.4, 5, -7.4, 6, -2, 2.6, -3.6, 0.4, -1.6, -2.4, -3.8, -6.6, -1.8], HIDE, 1.5); aFill(ctx, [-6, -8.6, 5, -8.6, 5.2, -6.6, -6.1, -6.6], HOT, 1);
  ctx.save(); ctx.translate(2.4, -22);
  aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7, 1.6, 5.8, 2.6, 5.3, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4); flat(ctx, [-1.4, -2.2, 5.6, -2, 5.9, 0.6, -1.4, 0.6], '#241f26'); ctx.fillStyle = HOT; ctx.fillRect(3, -1.6, 1.9, 1.7);
  aFill(ctx, [2.4, 3.4, 5.4, 3, 5, 5 + Math.abs(up) * 1.4, 3, 5 + Math.abs(up) * 1.4], '#5e1f33', 0.9);
  const m = [-6, 6, -8, -1, -6, -6.4, -1, -8.6, 4.4, -6.6, 5, -4.6, 0.8, -4, -1, -1.4, -0.4, 2, -2.4, 6.6]; aFill(ctx, m, PELT, 1.5); aHatch(ctx, m, -3, 1.5, 0.4); disc(ctx, -4.6, -8, 2.7, PELT, 1.3); blob(ctx, -4.4, -7.7, 1.3, '#7a6466'); ctx.restore();
  // the bear's arm: shoulder hump, forearm like a log, bone claws
  const A = up >= 0 ? mix(0.35 + stride * 0.14, 2.7, up) : mix(0.35, -1.1, -up / 0.5);
  ctx.save(); ctx.translate(-4, -15.4); ctx.rotate(A); if (up < -0.05) aSlash(ctx, 21, 0.4, 1.7, 0.7);
  aFill(ctx, [-4.4, -3, 4, -3.4, 4.4, 6, 6, 14.6, 3, 17.4, -4, 17, -6.4, 12, -5.2, 5], PELT, 1.8); aHatch(ctx, [-4.4, -3, 0, -3.4, 0, 17, -4, 17, -6.4, 12, -5.2, 5], -0.6, 1.6, 0.4); for (const e of [-3.4, 0, 3.4]) aFill(ctx, [e - 1.5, 15.4, e + 1.5, 15.4, e + 1.6, 21], BONE, 1.1); ctx.restore();
  aFill(ctx, [-9.4, -14, -9, -18.6, -4.6, -21.4, 0.6, -18.8, 1, -15, -3.4, -12.4], PELT, 1.6);
  ctx.restore();
}

// ------------------------------------------------------------------ in the saddle
function mountFall(k) { const p = k.state === 'death' ? k.phase : 0; return { p, fold: easeInCubic(cl(p / 0.45)), off: cl((p - 0.12) / 0.5) }; }
function thrown(ctx, d) { if (!d.p) return; const t = easeOutCubic(d.off); ctx.translate(-20 * t, (-d.fold * 8 + 14) * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.translate(0, -22); ctx.rotate(-1.5 * t); ctx.translate(0, 22); }
// ELK RIDER: a black elk with antlers wider than a gate. It does not gallop, it leaps.
function elk(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = mountFall(k), c = isWalk ? Math.sin(phase * TAU) : 0, leap = isWalk ? Math.max(0, Math.sin(phase * TAU)) * 5 : 0, bob = isWalk ? -leap : Math.sin(time * 2 + seed) * 0.4;
  const w = isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.2) : 0, push = isAtk ? (phase < 0.3 ? -4 * easeOutCubic(phase / 0.3) : phase < 0.52 ? mix(-4, 9, easeInCubic((phase - 0.3) / 0.22)) : mix(9, 0, easeOutCubic((phase - 0.52) / 0.48))) : 0, toss = isAtk ? Math.sin(cl((phase - 0.3) / 0.4) * Math.PI) : 0;
  ctx.save(); ctx.translate(push * 0.4, 0); ctx.rotate(isWalk ? -c * 0.07 : 0);
  for (const [hx, sg, n] of [[-9.6, 1, 0], [9, -1, 0], [-6, 1, 1], [12, -1, 1]]) { const sw = c * sg * 6 - sg * d.fold * 7, up = leap * 0.8; aLimb(ctx, hx, -12 + bob + d.fold * 8, hx + sw * 0.5 + 0.6, -7 - up * 0.6 + d.fold * 3, 2.7, n ? PELT : PELT_D); aLimb(ctx, hx + sw * 0.5 + 0.6, -7 - up * 0.6 + d.fold * 3, hx + sw, -2 - up, 2, n ? PELT : PELT_D); aFill(ctx, [hx + sw - 1.8, -2.6 - up, hx + sw + 1.8, -2.6 - up, hx + sw + 2.8, 0.4 - up, hx + sw - 2, 0.4 - up], A_INK, 0.8); }
  ctx.translate(0, bob + d.fold * 7);
  const b = [-14, -17, -12.6, -21.6, -4, -22.4, 6, -24.6, 13, -22, 14.4, -15, 8, -10.6, -2, -12, -10, -10.6]; aFill(ctx, b, PELT, 1.7); aHatch(ctx, b, -6, 1.7, 0.4); aFill(ctx, [-13.4, -20.6, -16.6, -22, -16, -17.4, -13.6, -16], FUR_D, 1.1);
  const n = [6, -24, 13, -36, 19.6, -34, 17.6, -24, 18.4, -16, 14.4, -18.4, 12.4, -13.6, 9.6, -17.4]; aFill(ctx, n, FUR_D, 1.6); aHatch(ctx, n, 11, 1.6, 0.35); // pale shaggy neck
  ctx.save(); ctx.translate(17, -35); ctx.rotate(0.35 + toss * 0.5 + d.fold * 0.5 + (isWalk ? lag * 0.04 : 0)); antler(ctx, 0.4, -4, 1, 1.35, FUR_D);
  aFill(ctx, [-3.4, -3.6, 2, -4.8, 9.6, -1.4, 12.4, 0.6, 12, 4, 8, 4.6, 2.6, 4, -3, 3.6], PELT, 1.6); ctx.fillStyle = HOT; ctx.fillRect(3, -2.2, 2, 1.8); aFill(ctx, [-3, -3, -8, -4.4, -4.6, -0.6], PELT, 1.1); antler(ctx, -1, -4, -1, 1.5); ctx.restore();
  aFill(ctx, [-6.4, -23, 5.4, -24.6, 7, -14, 3.6, -11.6, 0, -14.4, -3.6, -11.6, -7, -14.4], IRON, 1.4); eclipse(ctx, 0, -17.8, 3.2);
  thrown(ctx, d);
  const hx = 6 + push * 0.6, hy = -29; aLimb(ctx, 0.6, -23, 4.2, -16, 3, HIDE); aFill(ctx, [2.8, -15.6, 6.2, -15.6, 8.6, -13.2, 3, -12.8], IRON_D, 1.1);
  ctx.save(); ctx.translate(0, -21); aFill(ctx, [-5.2, -14.6, -3.6, -16.6, 3.6, -16.6, 5.2, -14.4, 4.6, -2, -5, -2], IRON, 1.5); seg(ctx, -5, -6, 4.8, -6, 1.8, HOT, 'butt'); mantle(ctx, -17, 6.6, FUR, lag); head(ctx, 0.2, -21, () => { const h = [-6, 3.4, -6.4, -2.6, -4.4, -6.8, 0.6, -8.2, 5, -6, 6.2, -2.8, -0.8, -2.6, -2, 3.4]; aFill(ctx, h, IRON, 1.5); aHatch(ctx, h, -2, 1.4, 0.45); aFill(ctx, [-1, -7.8, 1.4, -8.2, 0.6, -13.4], BONE, 1.1); }); ctx.restore();
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(0.5, 0.08, w)); aLimb(ctx, -13, 0, 20, 0, 1.6, WOOD); aFill(ctx, [20, -1.8, 22.4, -3.4, 30, 0, 22.4, 3.4, 20, 1.8], STEEL, 1.3); seg(ctx, 16.4, -2, 16.4, 2, 2.4, HOT, 'butt'); ctx.restore();
  arm(ctx, -2.6, -34.4, -0.6, -28.6, hx, hy, 2.8, SKIN, SKIN);
  ctx.restore();
}

// ------------------------------------------------------------------ the raven
/** Feathered wing from shoulder (x, y). up: 1 raised .. -1 at the bottom of the stroke. s: depth (far wing smaller). */
function wing(ctx, x, y, up, s, col, tip) {
  const P = (d, c) => { const lift = Math.sin(up * 1.05 + d * up * 0.35) * d * 36, out = Math.cos(up * 0.9) * d * 10; return [x - 5 * d * s - c * 17 * s - out * 0.5, y - lift * s + c * (5 - up * 2.4) * s + (1 - Math.abs(up)) * d * 9 * s]; };
  const pts = [x + 6 * s, y + 1, ...P(0.3, -0.42), ...P(0.62, -0.44), ...P(1, -0.12)]; for (let i = 0; i < 5; i++) { const d = 0.98 - i * 0.19; pts.push(...P(d, 0.95 + i * 0.05), ...P(d - 0.09, 0.68)); } pts.push(x - 7 * s, y + 5);
  aFill(ctx, pts, col, 1.7); for (let i = 0; i < 4; i++) { const d = 0.94 - i * 0.2; seg(ctx, ...P(d, 0.1), ...P(d, 0.76), 1.1, tip, 'butt'); }
}
/** The raven around (0, 0). o: { flap (angle), claw 0 tucked..1 thrown forward, held (draws what it carries) } */
function ravenBody(ctx, { flap = wingBeat(0), claw = 0, held = null }) {
  const up = flap() * 0.95 + 0.12; ctx.save(); ctx.translate(0, flap(0.6) * 1.6);
  wing(ctx, 3, -3, up, 0.86, PELT_D, '#5a4c55');
  aFill(ctx, [-9, -2, -20, -3.4, -26, 0, -22, 2, -25.4, 5, -18, 5.4, -9, 4], IRON_D, 1.5); // tail
  if (held) held(); for (const e of [0, 4]) { const a = mix(0.9, -0.5, claw); aLimb(ctx, -2 + e, 5, -2 + e + Math.sin(-a) * 5, 5 + Math.cos(a) * 5, 1.7, FUR_D); for (const q of [-0.5, 0.1, 0.7]) seg(ctx, -2 + e + Math.sin(-a) * 5, 5 + Math.cos(a) * 5, -2 + e + Math.sin(-a + q) * 9, 5 + Math.cos(a - q) * 9, 1.8, A_INK); }
  const b = [-11, 0, -8, -5.6, 2, -7.4, 10, -5.4, 11.6, 0, 6, 6, -4, 7]; aFill(ctx, b, IRON, 1.7); aHatch(ctx, b, -2, 1.6, 0.45);
  ctx.save(); ctx.translate(12, -5.4); aFill(ctx, [4, -2.8, 9, -3.4, 14.6, 0.6, 13.6, 2.6, 4, 2.6], FUR_D, 1.3); seg(ctx, 5, 0.2, 13, 1, 0.8, A_INK, 'butt'); aFill(ctx, [-7, 2.4, -6.4, -3.4, -2.6, -6.6, 2.6, -6, 5.6, -2.4, 5, 2.4, 1, 4.6, -4.4, 5.6], IRON, 1.6); disc(ctx, 1.8, -2, 1.7, HOT, 1); blob(ctx, 2.2, -2.2, 0.6, HOT_L); ctx.restore();
  aFill(ctx, [5, -8.4, 9, -9.6, 11.4, 1.4, 6.6, 2.8], BONE, 1.1); eclipse(ctx, 8.4, -2.4, 2.2); // collar
  wing(ctx, -1, -3.4, up, 1, IRON, IRON_L); ctx.restore();
}
/** Live drawing of a raven h px above its ground point; the shadow stays down there. */
export function drawSunlessRaven(ctx, x, y, { h = 44, facing = 1, scale = 1, pitch = 0, time = 0, claw = 0, held = null, glide = 0 } = {}) {
  const q = Math.max(0.5, 1 - h / 150); ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = `rgba(23, 17, 10, ${0.38 * q})`; ctx.beginPath(); ctx.ellipse(x, y + 1, 18 * scale * q, 4.8 * scale * q, 0, 0, TAU); ctx.fill();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); ravenBody(ctx, { flap: wingBeat(time * 9, 0.35 + Math.sin(time * 2) * 0.08, glide), claw, held }); ctx.restore();
}
function raven(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.55)), dive = isAtk ? Math.sin(cl((phase - 0.2) / 0.6) * Math.PI) : 0;
  ctx.save(); ctx.translate(dive * 5, mix(-38 + Math.sin(time * 2.6 + seed) * 1.4 + dive * 15, -7, f)); ctx.rotate(d ? -0.9 * Math.sin(cl(d / 0.55) * Math.PI) : isWalk ? 0.06 : dive * 0.3);
  ravenBody(ctx, { flap: wingBeat(d ? mix(1.4, -0.4, f) : isWalk || isAtk ? phase * TAU + 0.6 : time * 8.9 + seed), claw: dive }); ctx.restore();
  if (d > 0.4) for (const [x, y, a] of [[-14, -16, 0.4], [6, -24, -0.7], [18, -12, 1]]) { const q = (d - 0.4) / 0.6; ctx.save(); ctx.globalAlpha *= 1 - q; ctx.translate(x + Math.sin(q * 6 + a) * 4, y + q * 14); ctx.rotate(a + q); aFill(ctx, [-4, 0, 0, -1.6, 5, 0, 0, 1.6], IRON, 0.9); ctx.restore(); }
}

// ------------------------------------------------------------------ the mammoth
// NIGHT MAMMOTH: tall enough to look over the wall, with a harpooner on its back. It needs no ram.
function mammoth(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.5)), c = isWalk ? Math.sin(phase * TAU) : 0;
  const rear = isAtk ? (phase < 0.36 ? easeOutCubic(phase / 0.36) : phase < 0.54 ? 1 - easeInCubic((phase - 0.36) / 0.18) * 1.5 : -0.5 * (1 - easeOutCubic((phase - 0.54) / 0.46))) : 0, bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : Math.sin(time * 1.6 + seed) * 0.5, hit = isAtk && phase > 0.52 ? Math.max(0, 1 - (phase - 0.52) / 0.35) : 0;
  const leg = (x, s, col) => { const X = x + s * 5, y = -Math.max(0, s) * 2.6; aFill(ctx, [x - 5.6, -22 + f * 14, x + 5.6, -22 + f * 14, X + 5.4, -3 + y, X + 6.6, 0.6 + y, X - 6, 0.6 + y, X - 5.2, -3 + y], col, 1.7); for (const e of [-3, 0.4, 3.8]) aFill(ctx, [X + e - 1.4, 0.4 + y, X + e + 1.6, 0.4 + y, X + e + 1.2, -2 + y, X + e - 1, -2 + y], BONE, 0.8); };
  leg(-15, -c, PELT_D); leg(13, c, PELT_D);
  ctx.save(); ctx.translate(-16, 0); ctx.rotate(-Math.max(0, rear) * 0.1 + Math.max(0, -rear) * 0.06 + f * 0.05); ctx.translate(16 + Math.max(0, -rear) * 5, bob + f * 17);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-27, -36); ctx.quadraticCurveTo(-33, -30, -31 - lag, -22); }, 2.2, PELT); aFill(ctx, [-33 - lag, -23, -29 - lag, -23, -31 - lag * 1.4, -16], PELT_D, 1);
  ctx.save(); ctx.translate(0, -f * 17); leg(-20, c, PELT); ctx.restore(); // drawn before the body, so the fur covers its top
  const b = [-29, -22, -29.6, -38, -23, -48, -10, -51, 4, -53, 15, -56, 24, -48, 25, -30, 21, -14, 17, -19, 13, -11, 8.6, -17.6, 4, -11.6, -1, -17.6, -6, -11, -11, -17, -16, -10.6, -20.6, -17, -25.6, -12]; aFill(ctx, b, PELT, 2); aHatch(ctx, b, -12, 2, 0.35);
  for (const [x, y] of [[-20, -24], [-9, -26], [3, -25], [13, -24]]) seg(ctx, x, y, x - 1.4 - lag * 0.4, y + 6, 1.1, A_INK, 'butt');
  // saddle cloth, platform and its harpooner
  aFill(ctx, [-20, -48.6, -1, -52, 1.4, -31, -8.4, -23, -20, -30], IRON, 1.6); eclipse(ctx, -9.4, -37, 6.4, 0.6); for (const [x, y] of [[-15.4, -25.6], [-3, -27.6]]) seg(ctx, x, y, x, y + 4.4, 1.6, HOT, 'butt');
  ctx.save(); const off = easeOutCubic(cl((d - 0.1) / 0.5)); ctx.translate(-10 - off * 24, -50 + off * off * 40 - Math.sin(off * Math.PI) * 10); ctx.rotate(-off * 1.5);
  const th = isAtk ? Math.sin(cl((phase - 0.2) / 0.5) * Math.PI) : 0; aFill(ctx, [-5, -2, -4.6, -11, -3, -13, 3, -13, 4.8, -11, 5, -2], IRON, 1.5); ctx.translate(0, 4); mantle(ctx, -17, 6.4, FUR, lag); head(ctx, 0.2, -21, () => { const h = [-6, 4.4, -6.8, -1.4, -5.2, -6.2, -1, -8.2, 4, -6.8, 5.8, -3.4, 0.6, -3.2, -1.6, 0.6, -1.8, 4.4]; aFill(ctx, h, PELT_D, 1.4); }); const hx = mix(6, 1, th), hy = mix(-12, -20, th); ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(-0.5, 0.1, th)); ctx.scale(0.86, 0.86); harpoon(ctx); ctx.restore(); arm(ctx, -3, -13.4, 0, -11, hx, hy, 2.4, IRON, SKIN); ctx.restore();
  aFill(ctx, [-21, -51, 1.4, -54, 1.8, -49.6, -20.6, -46.4], WOOD, 1.5); for (const x of [-20, -0.4]) { const y = x < -10 ? -50.6 : -53.6; aLimb(ctx, x, y, x, y - 6, 1.5, WOOD); disc(ctx, x, y - 7, 1.6, HOT, 1); }
  // head: high dome, small ear, trunk, and two tusks that lead
  ctx.save(); ctx.translate(23, -44); ctx.rotate(-rear * 0.42 + hit * 0.1 + f * 0.45);
  const tusk = (x, y, col, s) => aFill(ctx, [x, y, x + 3 * s, y + 9 * s, x + 11 * s, y + 13.6 * s, x + 20 * s, y + 9 * s, x + 23 * s, y - 2 * s, x + 18 * s, y + 5 * s, x + 11.4 * s, y + 8 * s, x + 6.4 * s, y + 5 * s, x + 5 * s, y - 1 * s], col, 1.6);
  tusk(8, 8, FUR_D, 0.92); const sw = Math.sin(time * 1.7 + seed) * 2 + lag;
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(11, 3); ctx.bezierCurveTo(17, 12, 11, 20, 12 + sw * 0.4, 27); ctx.quadraticCurveTo(13 + sw, 32, 17 + sw, 30); }, 5.4, PELT);
  const h = [-9, 6, -10, -8, -5, -17, 3, -19.4, 9.4, -14, 13, -3, 14, 6, 9, 11, 2, 12.6, -5, 10]; aFill(ctx, h, PELT, 1.9); aHatch(ctx, h, -2, 1.9, 0.35); aFill(ctx, [-4.6, -16, 1, -23, 6, -20, 8.6, -14, 2, -12.4], PELT_D, 1.3);
  disc(ctx, 7, -3.6, 2, HOT, 1.1); blob(ctx, 7.5, -3.9, 0.7, HOT_L); aFill(ctx, [-9, -6, -2.6, -7, 0, 2, -5.4, 7.4, -9.4, 2], PELT_D, 1.4); tusk(3, 8, BONE, 1.02); aFill(ctx, [4, 8.6, 9.6, 8.6, 10, 12.4, 4.6, 12.4], IRON_L, 1.1); ctx.restore();
  ctx.restore();
  leg(8, -c, PELT);
  if (hit > 0.3) for (const e of [0, 1, 2]) seg(ctx, 49 + e * 3.4, -28 + e * 3, 53 + e * 4, -18 + e * 3, 1.9 * hit, A_INK, 'butt');
}

// ------------------------------------------------------------------ the warlord
// QUEEN HRAVNA: she wears the sun she put out. A burning ring at her back, a white braid, a long black sword.
function queen(ctx, k) {
  const { isAtk, phase, time, seed, isWalk } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 5 + phase * 6), gl = 0.75 + Math.sin(time * 3 + seed) * 0.25;
  const cp = [-1, -18, -6.8, -17, -11 - lag * 0.6, -9, -16 + w * 0.6 - lag * 1.5, -0.6, -10 + w * 0.4 - lag, -1.8, -6, 0.6, -1, -2.6]; aFill(ctx, cp, FUR, 1.7); aHatch(ctx, cp, -7, 1.7, 0.35);
  hBoots(ctx, stride * 0.9, IRON_D); ctx.save(); ctx.translate(0, bob);
  // the ring, broken at the top
  const rx = -2.4, ry = -25, ring = (r0, r1, c, lw) => { const p = []; for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + 0.42 + (i / 18) * (TAU - 0.84); p.push(rx + Math.cos(a) * r1, ry + Math.sin(a) * r1); } for (let i = 18; i >= 0; i--) { const a = -Math.PI / 2 + 0.42 + (i / 18) * (TAU - 0.84); p.push(rx + Math.cos(a) * r0, ry + Math.sin(a) * r0); } if (lw) aFill(ctx, p, c, lw); else flat(ctx, p, c); }; ring(9.4, 13.4, IRON, 1.6); ring(9.2, 10.9, gl > 0.7 ? HOT : '#d63f82', 0.9);
  for (const a of [-2.6, -0.54, 0.35, 2.8]) { const c = Math.cos(a), s = Math.sin(a); aFill(ctx, [rx + c * 13 - s * 1.8, ry + s * 13 + c * 1.8, rx + c * 17.4, ry + s * 17.4, rx + c * 13 + s * 1.8, ry + s * 13 - c * 1.8], BONE, 1.1); }
  const p = pole(isAtk, phase, 0.5, [6.4, -9.6 + lag * 0.3, isWalk ? 0.4 : 0.66], [-1, -19.6, -2.5], [9, -12, 0.3]), g1 = along(p, 1.4), g2 = along(p, -3.2), o = isAtk ? ease(phase) : 0;
  aLimb(ctx, 3.4, -14.4, g1[0], g1[1], 2.4, IRON_L);
  const t = [-4.8, -15, -3.6, -17.4, 3.8, -17.4, 5.2, -14.8, 3.6, -10, 7 + stride * 0.8, -1, 2.6, -2.4, 0.4, -0.4, -6.6 + stride * 0.5, -1, -4, -10]; aFill(ctx, t, IRON, 1.7); aHatch(ctx, t, -1.6, 1.5, 0.45); aFill(ctx, [0, -9.4, 2.4, -9.4, 4.2 + stride * 0.6, -1.8, 1, -1.6], HOT, 1); aFill(ctx, [-4.2, -11, 4, -11, 3.8, -9, -4.2, -9], BONE, 1);
  mantle(ctx, -17.6, 6, FUR, lag);
  ctx.save(); ctx.translate(0.6, -22.6);
  aFill(ctx, [-4.4, -2, -2.8, -5, 3.4, -5, 5, -0.8, 6.2, 1.2, 5, 2.2, 4.4, 4.8, -1.4, 5, -4, 2.4], SKIN, 1.3); flat(ctx, [-1.2, -1.8, 5, -1.6, 5.3, 0.4, -1.2, 0.4], '#241f26'); ctx.fillStyle = HOT_L; ctx.fillRect(2.6, -1.3, 1.6, 1.3);
  aFill(ctx, [-5.4, 2, -5.4, -3, -3.4, -6, 1.6, -6.8, 4.8, -4.6, 1, -3.2, -2, -0.8, -2.6, 3], WHITE, 1.3); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-3.6, 1); ctx.quadraticCurveTo(-8 - lag * 0.5, 7, -5.4 - lag, 15); }, 2.6, WHITE); disc(ctx, -5.4 - lag, 15.6, 1.6, HOT, 1); // the braid
  aFill(ctx, [-4.6, -4.2, -5, -8.6, -2, -6.6, 0, -10.6, 1.8, -7, 4.8, -8.4, 5, -4.4, 0, -5.4], IRON_L, 1.2); ctx.restore();
  if (!isAtk) arm(ctx, -3.8, -14.4, -3.4, -9.8, g2[0], g2[1], 2.4, IRON_L, SKIN);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 27, -1.1, 0.1, p.slash); aLimb(ctx, -5, 0, 1.4, 0, 1.5, HIDE); aFill(ctx, [2.4, -1.8, 21, -1.6, 26, 0, 21, 1.6, 2.4, 1.8], IRON_D, 1.4); seg(ctx, 3.4, 1.1, 22, 1, 1.3, HOT, 'butt'); aFill(ctx, [0.8, 0, 2.2, -5.4, 3.6, -4.6, 3, 0, 3.6, 4.6, 2.2, 5.4], BONE, 1.1); disc(ctx, -5.8, 0, 1.4, HOT, 1); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.8, SKIN); disc(ctx, g2[0], g2[1], 1.8, SKIN); if (isAtk) arm(ctx, -3.8, -14.4, mix(-3.4, -2, o), -10, g2[0], g2[1], 2.4, IRON_L, SKIN);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: SUNLESS_UNIT_TYPES[id], wide: true, shadow: [8.5, 4.2], ...def });
reg('sunless_reaver', { paint: reaver, reach: [20, -11] });
reg('sunless_harpooner', { paint: harpooner, ranged: true, box: { w: 172, h: 96, ax: 86, ay: 74 } });
reg('sunless_sworn', { paint: sworn, reach: [27, -8] });
reg('sunless_halfbear', { paint: halfbear, reach: [18, -10] });
reg('sunless_elk', { paint: elk, shadow: [17, 4.8], reach: [38, -26], customDeath: true });
reg('sunless_raven', { paint: raven, shadow: [16, 4.6], reach: [14, -18], customDeath: true, box: { w: 112, h: 116, ax: 56, ay: 100 } });
reg('sunless_mammoth', { paint: mammoth, heavy: true, shadow: [29, 7.4], reach: [50, -26], customDeath: true, box: { w: 160, h: 140, ax: 72, ay: 114 } });
reg('sunless_queen', { paint: queen, reach: [27, -8] });
