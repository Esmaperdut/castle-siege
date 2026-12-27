// js/warbossArt.js
// The Commander of the Ork garrison (g.defenderRace 'ork'): he ate the king's dinner, and he is
// wearing the king's clothes. Looks only: he is the same Commander as the king (sim/commander.js).
// The other designs he was chosen from: tests/warboss-proposals.html.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { mix, disc, gait, blow, arm } from './leanKit.js';

const { A_INK, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
const GR = '#6c9340', GR_D = '#4d6d2c', AZ = '#33558c', GOLD = '#d9a83a', BONE = '#efe6c8', WOOD = '#74502b', HIDE_D = '#45301f', WHITE = '#efe9da', EYE = '#ff4a26';

function legs(ctx, stride, { hip = -9, sp = 4.4, w = 3.6, col = GR, cold = GR_D, foot = HIDE_D, lift = 1.6 } = {}) {
  for (const s of [1, -1]) {
    const x = s * sp - s * stride * sp * 1.2, y = -Math.max(0, s * -stride) * lift;
    aLimb(ctx, s * 1.8, hip, x, y - 2.8, w, s > 0 ? cold : col);
    aFill(ctx, [x - 2.8, y, x + 4.8, y, x + 3.8, y - 2.8, x - 2.6, y - 3.4], foot, 1.3);
  }
}
/** The Warboss's flag: the castle's blue, an ork's skull painted over it. */
function flag(ctx, x, y, k, s = 1) {
  const w = (i) => Math.sin(k.time * 5 + k.phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, 1);
  aFill(ctx, [0, 0, -8, w(1), -17, 0.6 + w(2), -13.4, 4 + w(2), -17.4, 7 + w(2), -14, 10 + w(1.8), -17, 13.4 + w(2), -8, 12.6 + w(1), 0, 13], AZ, 1.6);
  const m = w(0.8); aFill(ctx, [-11, 4 + m, -9, 2 + m, -5, 2 + m, -3, 4 + m, -4, 8 + m, -5.4, 10.6 + m, -8.6, 10.6 + m, -10, 8 + m], BONE, 0.9);
  ctx.fillStyle = A_INK; ctx.fillRect(-9.4, 4.8 + m, 2, 1.8); ctx.fillRect(-6.4, 4.8 + m, 2, 1.8);
  ctx.restore();
}
/** Jaw first: an ork's face with a chin like a shovel. */
function face(ctx, g = 0, col = GR, tusk = 1) {
  const h = [-5.4, -1.8, -3.8, -5.6, 1.8, -6.2, 5, -4.2, 5.2, -1, 7.4, 0.6, 9, 4.4 + g, 6.4, 7.6 + g, -1.4, 7, -5.2, 3];
  aFill(ctx, h, col, 1.6); aHatch(ctx, h, -2, 1.4, 0.45);
  ctx.fillStyle = EYE; ctx.fillRect(2.4, -2, 2.6, 1.9);
  seg(ctx, 0.4, -3, 5.6, -2, 1.8, A_INK, 'butt');
  seg(ctx, 1, 3.4 + g * 0.5, 8.4, 2.8 + g * 0.3, 1.1 + g, A_INK, 'butt');
  for (const [x, t] of [[2.8, 0.75], [6, 1]]) aFill(ctx, [x - 1.3, 5 + g, x + 0.2, 5 + g - 5.6 * t * tusk, x + 1.4, 5 + g], BONE, 1);
}
const ear = (ctx, col = GR) => aFill(ctx, [-1.6, -2.2, -9.8, -5.6, -7.6, -0.4, -1.4, 1.6], col, 1.4);
const fur = (ctx, c, y = 0) => aFill(ctx, [-9.4, -18 + y, -8, -22.4 + y, -4, -24 + y, 4, -24 + y, 7.6, -22 + y, 8.8, -18.4 + y, 6, -19.4 + y, 4.4, -16.6 + y, 1.6, -18.8 + y, -1.4, -16.4 + y, -4, -18.8 + y, -6.8, -16 + y], c, 1.5);
function cloak(ctx, lag, y, col = AZ, hem = GOLD) {
  const c = [-1, y, -8, y + 1, -12.6 - lag * 0.6, y * 0.5, -15.6 - lag * 1.6, -2.4, -12.4 - lag, -3.4, -10.6 - lag, -0.6, -7.6 - lag * 0.6, -2.4, -4, 0, -1, -3];
  aFill(ctx, c, col, 1.7); aHatch(ctx, c, -7, 1.6, 0.45); if (hem) seg(ctx, -14.4 - lag * 1.5, -5, -11.6 - lag, -5.6, 1.8, hem, 'butt');
}

function stolenCrown(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -20);
  legs(ctx, stride, { hip: -7, sp: 4.8, w: 4, foot: GR_D });
  ctx.save(); ctx.translate(0, bob);
  const lift = isAtk ? Math.sin(phase * Math.PI) * 3 : 0;
  aLimb(ctx, 14, -1 - bob, 14, -41 - lift, 1.5, WOOD); ctx.save(); ctx.translate(14, -41 - lift); ctx.scale(-1, 1); flag(ctx, 0, 0, k); ctx.restore(); aFill(ctx, [12.2, -41 - lift, 14, -46 - lift, 15.8, -41 - lift], GOLD, 1.1);
  arm(ctx, 6, -18.4, 11, -15.6, 14, -14 - lift, 3.6, GR_D, GR_D);
  const b = [-7, -18, -5, -22, 5, -22, 9, -18, 13, -11, 10, -4.6, -6.8, -4.6, -9.6, -10.6]; aFill(ctx, b, GR, 1.8); aHatch(ctx, b, -2.6, 1.5, 0.45); // the belly
  aFill(ctx, [-6.8, -20.4, -3, -21, -2.4, -6, -6.4, -5, -8.8, -10.6], AZ, 1.4); aFill(ctx, [5, -21.4, 7.4, -18.6, 9, -14.6, 6.4, -14.6, 3.8, -18], AZ, 1.3); // a tunic that will not close
  aFill(ctx, [-9, -8.4, 12.2, -8, 10, -4.4, -7.2, -4.8], HIDE_D, 1.2); aFill(ctx, [4, -8.8, 8.2, -8.6, 8, -4.2, 4, -4.4], GOLD, 1.1);
  disc(ctx, 7, -11.6, 0.7, GR_D, 0.8);
  fur(ctx, WHITE, 1.4); for (const [x, y] of [[-6, -20], [-1, -20.4], [4.4, -20]]) { ctx.fillStyle = A_INK; ctx.fillRect(x, y, 1.1, 2); }
  ctx.save(); ctx.translate(1.6, -25.6); face(ctx, isAtk ? 1.2 : 0.2); ear(ctx); disc(ctx, -8, -2, 1.5, GOLD, 0.9);
  ctx.save(); ctx.translate(0.6, -5.6); ctx.rotate(-0.2); aFill(ctx, [-4, 0.6, -5, -6.4, -2.2, -3.6, 0, -8, 2.2, -3.6, 5, -6.4, 4, 0.6], GOLD, 1.4); disc(ctx, 0, -1.4, 1, '#c23a30', 0.7); ctx.restore(); // two sizes too small
  ctx.restore();
  const c = isAtk ? blow(phase, 0.48, 1.9, -2.3, 0.4) : { a: 1.9 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(-6, -18.6); ctx.rotate(c.a); aSlash(ctx, 27, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 7.4, 0, 3.6, GR);
  ctx.save(); ctx.translate(7.4, 0); ctx.rotate(isAtk ? mix(-0.7, 0, phase / 0.25) : -0.7);
  aFill(ctx, [2, -1.8, 17, -1.6, 20, 0, 17, 1.6, 2, 1.8], '#dfe3e6', 1.4); aFill(ctx, [0.6, -4.6, 2.8, -4.6, 2.8, 4.6, 0.6, 4.6], GOLD, 1.1); disc(ctx, -3.4, 0, 1.4, GOLD, 0.9); ctx.restore(); // the king's sword
  disc(ctx, 7.4, 0, 2.5, GR); ctx.restore();
  ctx.restore();
}

registerWoodcutUnit('defender_warboss', { meta: UNIT_TYPES.defender_warboss, paint: stolenCrown, shadow: [11, 5], reach: [24, -10], wide: true, box: { w: 124, h: 104, ax: 56, ay: 82 } });
