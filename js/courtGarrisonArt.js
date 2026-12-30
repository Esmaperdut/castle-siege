// js/courtGarrisonArt.js
// What the Black Court has only when it defends the castle: its Commander, its builder, and the dragon in the yard, on its
// feet and in the air. (The rest are the attackers' own, js/drownedArt.js, in the castle's blue: wearBlue, js/woodcutArt.js.)
import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { mix, disc, gait, blow, arm, taper } from './leanKit.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { UNIT_TYPES } from './unitArt.js';
import { dragon, badge, spike, body, face, dragonHead, IRON, IRON_L, IRON_D, STEEL, STEEL_D, BLOOD, BONE, BONE_D, SKIN, HAIR, HIDE, HIDE_L, HIDE_D } from './drownedArt.js';
const { TAU, A_INK, trace, seg, aFill, aHatch, aLimb, aSlash, hBoots } = WOODCUT_KIT;
const AZ = '#33558c', AZ_D = '#223a63', AZ_L = '#7f9fd0', WOOD = '#4a3c36', GOLD = '#e0b13c', LEATHER = '#5a4334';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, low, down = 0.3) => (phase < 0.56 ? blow(phase, 0.48, low, -2.2 + TAU, down + TAU) : blow(phase, 0.48, low, -2.2, down));
/** A cloak with a hem cut like a dragon's wing. */
function wingCloak(ctx, lag, col, w = 0, s = 1) {
  const c = [1, -22, -6, -22, -10 - lag * 0.6, -14, -14 * s - lag, -7, -19 * s + w - lag * 1.6, -2.6, -14 * s - lag, -3.4, -12.6 * s + w - lag, 0.8, -8.6 - lag * 0.5, -2.4, -5.4, 0.8, -1, -4];
  aFill(ctx, c, col, 1.7); for (const [x, y] of [[-14 * s, -4.6], [-9, -3], [-5, -2]]) seg(ctx, -3, -20, x - lag + w * 0.4, y, 1, A_INK, 'butt');
}
/** One upright blade of a fan: root (x, y), length, angle. */
function finial(ctx, x, y, l, a, w, c) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [0, -w * 0.5, l * 0.72, -w, l, 0, l * 0.72, w * 0.7, 0, w * 0.5], c, 1.4); seg(ctx, l * 0.2, 0, l * 0.78, -0.1, 0.9, STEEL_D, 'butt'); ctx.restore(); }

// THE MERCIFUL QUEEN: nobody near her stays wounded for long.
export function queen(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 3 + phase * 6 + seed) * 0.8;
  wingCloak(ctx, lag, AZ, w); hBoots(ctx, stride * 0.8, IRON_D); ctx.save(); ctx.translate(0, bob);
  for (const [a, l, c] of [[-2.72, 21, STEEL_D], [-2.3, 27, STEEL], [-1.9, 32, STEEL], [-0.42, 19, STEEL_D], [-0.86, 26, STEEL], [-1.26, 32, STEEL]]) finial(ctx, 0.4 + Math.cos(a) * 3, -19 + Math.sin(a) * 2, l, a, 2.4, c); // the fan of blades
  body(ctx, stride * 0.8, lag, IRON_D, AZ); aFill(ctx, [-3.6, -14.4, 3.6, -14.4, 3.6, -12, -3.6, -12], STEEL, 1); badge(ctx, 0.6, -18, 3);
  aFill(ctx, [-3, -21.4, -5.4, -25.6, -1, -23.4, 3, -23.4, 6, -25, 3.6, -21.2], IRON, 1.2); // collar
  face(ctx, 0.6, -28, () => { aFill(ctx, [-4.2, 1.4, -4.8, -3, -2.2, -6.2, 3.2, -6.2, 5, -3.2, 1, -3.4, -1.8, -0.6], HAIR, 1.3); aFill(ctx, [-3.6, -3.6, 5.4, -3.4, 3.6, -5.2, 2.4, -9.6, 0.4, -5.8, -3, -5.8], STEEL, 1.1); disc(ctx, 2.2, -4.5, 1, BLOOD, 0.7); },
    () => aFill(ctx, [-1, -4, -4.6, -4, -7.6 - lag * 0.5, 2, -12.4 - lag * 1.4, 9, -10.4 - lag, 9.4, -11.4 - lag * 1.4, 17, -7.4 - lag, 14, -6, 18.6, -2.4, 12, -1, 4], HAIR, 1.4));
  // the misericorde: the small knife that is given to the wounded
  { const q = isAtk ? Math.sin(phase * Math.PI) : 0, hx = 9 + q * 2, hy = -15.6 - q * 2; arm(ctx, 3.4, -19.6, 7.4, -15, hx, hy, 2.1, IRON_L, SKIN); aFill(ctx, [hx - 0.9, hy - 1.6, hx + 0.5, hy - 12, hx + 1.7, hy - 1.6], STEEL, 1.1); seg(ctx, hx - 2.4, hy - 1.4, hx + 3.2, hy - 1.4, 1.6, GOLD, 'butt'); }
  const b = isAtk ? lowSwing(phase, 2.0) : { a: 2.0 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(-3.8, -19.4); ctx.rotate(b.a); aSlash(ctx, 31, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.8, 0, 2.2, IRON_L); ctx.translate(6.8, 0); ctx.rotate(isAtk ? mix(0.42, 0, phase / 0.3) : 0.42);
  aLimb(ctx, -4, 0, 1, 0, 1.4, WOOD); aFill(ctx, [2, -1.4, 14, -2.6, 22, -5.4, 27, -9.6, 25.6, -3, 20, 1.2, 12, 2.2, 2, 1.6], STEEL, 1.4); seg(ctx, 4, 0.2, 18, -1.4, 1, STEEL_D, 'butt'); aFill(ctx, [0.6, -4.6, 2.8, -1.6, 2.8, 1.6, 0.6, 4.6, -0.4, 0], GOLD, 1); disc(ctx, 0, 0, 1.6, SKIN, 1); ctx.restore();
  spike(ctx, -4, -20.6, 1.05); ctx.restore();
}

// THORN WRIGHT: what he mends, bites.
export function wright(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k); hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(0, bob);
  ctx.save(); ctx.translate(-5, -14); for (const [a, l] of [[-2.35, 20], [-2.0, 25], [-1.66, 24], [-1.3, 18]]) { ctx.save(); ctx.rotate(a); aFill(ctx, [-3, -1.5, l * 0.7, -1.7, l, 0, l * 0.7, 1.7, -3, 1.5], IRON_L, 1.3); ctx.restore(); } aLimb(ctx, -4.6, -5, 3, -7.4, 1.6, LEATHER); ctx.restore(); // a bundle of iron thorns
  body(ctx, stride, lag, AZ, AZ_D); aFill(ctx, [-3.4, -15.4, 3.6, -15.4, 4.6 + stride * 0.6, -4.4, -3.6, -4.4], LEATHER, 1.3);
  ctx.save(); ctx.translate(0.4, -26.4); aFill(ctx, [-3, -2, 4.6, -3, 6, 1, 4.6, 5.2, 0, 5], SKIN, 1.2); aFill(ctx, [1.8, -1.8, 5.2, -0.4, 4.8, 0.7, 2.2, 0.2], A_INK, 0.2); disc(ctx, 3.9, -0.3, 0.75, BLOOD, 0.2);
  const h = [-5, 7, -5.4, -1, -8.4 - lag * 0.4, -9.4, -2, -8.8, 3, -7.4, 6.4, -2.8, 1.8, -2.8, 0.4, 0.8, 0.8, 6, -1.4, 8]; aFill(ctx, h, AZ, 1.6); aHatch(ctx, h, -2.4, 1.4, 0.45); ctx.restore();
  arm(ctx, -3.4, -19, -1.6, -13.4, 5.4, -12, 2, IRON_L, SKIN); aFill(ctx, [4, -11, 12.4, -13.6, 15.4, -12.4, 12.4, -10.6, 5, -9.4], IRON_L, 1.2);
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 0.7 + stride * 0.1, slash: 0 }; ctx.save(); ctx.translate(3.2, -19); ctx.rotate(isAtk ? b.a : -0.2); aSlash(ctx, 18, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6, 0, 2.1, IRON_L); ctx.translate(6, 0); ctx.rotate(isAtk ? 0 : -1); aLimb(ctx, -2, 0, 8, 0, 1.4, WOOD); aFill(ctx, [6.4, -4.6, 9, -3.6, 11.4, -4.4, 11.4, 3.4, 9, 3, 6.4, 4], STEEL_D, 1.3); disc(ctx, 0, 0, 1.6, SKIN, 1); ctx.restore();
  ctx.restore();
}

// THE COURT DRAGON, in the yard: on four feet, its wings put away.
export function resting(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, bob = isWalk ? -Math.abs(Math.sin(w)) * 1.6 : Math.sin(time * 1.6 + seed) * 0.5, f = k.state === 'death' ? Math.min(1, phase / 0.6) ** 2 : 0, bite = isAtk ? Math.sin(Math.min(1, phase / 0.9) * Math.PI) : 0, Y = -19 + bob * (1 - f) + f * 10, P = '#8440a8', PD = '#55266f', sw = Math.sin(time * 1.6 + seed) * 2.4;
  // (f: it lies down for good: legs out from under it, neck along the ground)
  const L = (x, ph, c, b) => { if (f) x += (x > 0 ? 7 : -5) * f; const q = isWalk ? Math.sin(w + ph) * 6 : 0, u = isWalk ? Math.max(0, Math.cos(w + ph)) * 3.4 : 0, fx = x + q; aLimb(ctx, x, Y + 2, x + b, -9 - u * 0.6, 5, c); aLimb(ctx, x + b, -9 - u * 0.6, fx, -2.4 - u, 3.4, c); aFill(ctx, [fx - 3.4, -3.4 - u, fx + 3, -3.8 - u, fx + 7, -0.6 - u, fx - 3, 0.6 - u], c, 1.4); for (const e of [2, 5]) seg(ctx, fx + e, -1 - u, fx + e + 2, 0.4 - u, 1.5, BONE); };
  const fold = (dx, dy, c, m) => { aFill(ctx, [13 + dx, Y - 6 + dy, 4 + dx, Y - 27 + dy, -4 + dx, Y - 20 + dy, -13 + dx, Y - 23 + dy, -16 + dx, Y - 15 + dy, -30 + dx, Y - 13 + dy, -25 + dx, Y - 7 + dy, -34 + dx, Y - 1 + dy, -14 + dx, Y + 2 + dy, 6 + dx, Y + 1 + dy], m, 1.7); for (const [x, y] of [[-13, -23], [-30, -13], [-34, -1]]) seg(ctx, 5 + dx, Y - 25 + dy, x + dx, Y + y + dy, 1.2, A_INK, 'butt'); aLimb(ctx, 12 + dx, Y - 5 + dy, 4 + dx, Y - 26 + dy, 2.8, c); aFill(ctx, [2 + dx, Y - 25 + dy, 6 + dx, Y - 31 + dy, 7.4 + dx, Y - 25 + dy], BONE, 0.9); };
  L(-11, 2.6, HIDE_D, -3); L(15, 5.6, HIDE_D, 3); fold(4, -3, HIDE_D, PD);
  taper(ctx, [-12, Y, -30, Y - 2, -36, Y + 14, -54, Y + 8 + sw], 13, 1.8, HIDE, -1, P); aFill(ctx, [-51, Y + 7 + sw, -56, Y + 2 + sw, -62, Y + 10 + sw, -55, Y + 12 + sw], P, 1.1);
  const nx = 31 + bite * 7, ny = Y - 25 + bite * 15 + f * 28; taper(ctx, [11, Y - 2, 25, Y - 2, 20, Y - 20 + bite * 8 + f * 20, nx, ny], 14, 7, HIDE, 1, P);
  const b = [-18, Y + 2, -15, Y - 7, -4, Y - 9.4, 10, Y - 9.4, 18, Y - 5, 18, Y + 4, 9, Y + 8.4, -10, Y + 7]; aFill(ctx, b, HIDE, 1.9); aHatch(ctx, b, -6, 1.8, 0.4); flat(ctx, [-10, Y + 3.6, 16, Y + 2.4, 9, Y + 7, -9, Y + 6], '#a59a97');
  dragonHead(ctx, nx + 2, ny, 0.16 + bite * 0.4, 0.08 + bite * 0.6, 1.16, HIDE, f > 0.7); L(-8, 0, HIDE, -3); L(12, 3.1, HIDE, 3); fold(0, 0, HIDE, P);
}
registerWoodcutUnit('defender_queen', { meta: UNIT_TYPES.defender_queen, paint: queen, shadow: [9, 4.4], reach: [27, -12], wide: true, box: { w: 150, h: 134, ax: 70, ay: 108 } });
const reg = (id, def) => registerWoodcutUnit(id, { meta: DROWNED_UNIT_TYPES[id], wide: true, ...def });
reg('drowned_wright', { paint: wright, shadow: [8.5, 4.2], reach: [20, -8] });
reg('drowned_wyrm', { paint: resting, shadow: [24, 8], reach: [46, -14], customDeath: true, box: { w: 170, h: 120, ax: 90, ay: 96 } });
reg('drowned_aloft', { paint: (ctx, k) => dragon(ctx, k, false), shadow: [22, 5.8], customDeath: true, box: { w: 150, h: 164, ax: 72, ay: 124 } });
