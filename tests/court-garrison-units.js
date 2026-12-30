// Art for tests/court-garrison-proposal.html, the page the Black Court's garrison was chosen from. The Merciful Queen, the builder and
// the dragon are in the game now (js/courtGarrisonArt.js); the Black Warden was not chosen and stays here.
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { queen, wright, resting } from '../js/courtGarrisonArt.js';
import { mix, disc, gait, blow, arm, taper } from '../js/leanKit.js';
import { badge, spike, body, face, dragonHead, IRON, IRON_L, IRON_D, STEEL, STEEL_D, BLOOD, BONE, BONE_D, SKIN, HAIR, HIDE, HIDE_L, HIDE_D } from '../js/drownedArt.js';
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

// THE BLACK WARDEN: has never raised his voice, because the helmet is shut.
function warden(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 3 + phase * 6 + seed) * 0.8, f = (i) => Math.sin(time * 5 + phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  wingCloak(ctx, lag, AZ, w, 1.08); hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(0, bob);
  aLimb(ctx, -5, -8, -7.4, -47, 1.4, WOOD); aFill(ctx, [-9.4, -46, -7.6, -54, -5.4, -46], STEEL, 1.1); // the banner on his back
  aFill(ctx, [-7.4, -45.6, -15, -45 + f(1), -25, -44.6 + f(2), -20.4, -37.6 + f(2), -25, -30.4 + f(2), -15, -30.6 + f(1), -6.6, -29.6], AZ, 1.6); badge(ctx, -13.4, -38.6 + f(1), 4.4);
  body(ctx, stride, lag, IRON_D, AZ); aFill(ctx, [-3.8, -14.6, 3.8, -14.6, 3.8, -12, -3.8, -12], STEEL, 1); badge(ctx, 0.8, -18, 3);
  aLimb(ctx, 3.4, -19.6, 7.4, -15.6, 2.4, IRON_L); aLimb(ctx, 7.4, -15.6, 5.2, -11.6, 2.2, IRON_L); disc(ctx, 4.8, -11.4, 1.7, IRON_D); spike(ctx, 4.8, -20.6, 0.9); spike(ctx, -4.2, -21, 1.3);
  ctx.save(); ctx.translate(0.6, -27.6); // shut helmet, low, its beak forward, two blades swept back
  aFill(ctx, [-1, -5, -7, -9, -17, -13.6, -11, -6.6, -4, -2], STEEL, 1.3); aFill(ctx, [-3.8, 5.6, -4.6, 0.6, -4.2, -3.4, -8, -5.4, -15.4, -7, -8, -1.2, -4.6, 0], STEEL_D, 1.2);
  aFill(ctx, [-4.2, 5.6, -4.8, -0.6, -3.4, -4.6, 0.6, -6.4, 3.8, -4.8, 7.6, 1, 4.8, 3, 4, 6.6, 0.6, 7], IRON, 1.6); flat(ctx, [-2.6, -4.2, 0.6, -5.4, 3.2, -4, 4.8, -1.6, 0.6, -2.8], IRON_L);
  aFill(ctx, [0.8, -1.4, 5.6, 0.2, 5, 1.4, 1.6, 0.6], A_INK, 0.3); disc(ctx, 3.9, 0.3, 0.8, BLOOD, 0.3); seg(ctx, -1, 1.4, 3.6, 4.6, 1.1, STEEL, 'butt'); ctx.restore();
  const b = isAtk ? lowSwing(phase, 2.0) : { a: 2.0 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(-4, -19.6); ctx.rotate(b.a); aSlash(ctx, 34, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.6, 0, 2.5, IRON_L); ctx.translate(6.6, 0); ctx.rotate(isAtk ? mix(0.42, 0, phase / 0.3) : 0.42);
  aLimb(ctx, -6, 0, 1, 0, 1.6, WOOD); aFill(ctx, [2, -2, 24, -2.4, 31, 0, 24, 2.4, 2, 2], STEEL, 1.4); seg(ctx, 4, 0, 24, 0, 1.6, AZ, 'butt'); aFill(ctx, [0.4, -6.4, 3, -2, 3, 2, 0.4, 6.4, -0.8, 0], IRON_L, 1.1); disc(ctx, 0, 0, 1.8, IRON_D); ctx.restore();
  ctx.restore();
}

const reg = (id, name, paint, baseScale, o = {}) => registerWoodcutUnit(id, { meta: { id, name, faction: 'defender', hitPhase: 0.48, baseScale, barY: -60, barW: 30 }, paint, wide: true, shadow: [9, 4.4], box: { w: 150, h: 134, ax: 70, ay: 108 }, ...o });
reg('bc_queen', 'The Merciful Queen', queen, 1.2); reg('bc_warden', 'The Black Warden', warden, 1.2);
reg('bc_wright', 'Thorn Wright', wright, 1.12); reg('drowned_rest', 'Court Dragon', resting, 1.2, { shadow: [24, 8], box: { w: 170, h: 120, ax: 90, ay: 96 } });
