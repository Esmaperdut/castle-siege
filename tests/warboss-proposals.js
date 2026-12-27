// Proposals for the Ork Commander (tests/warboss-proposals.html). Not used by the game.
import { drawAnyUnit } from '../js/artStyle.js';
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { mix, disc, gait, blow, arm, pole, along } from '../js/leanKit.js';

const { A_INK, seg, aFill, aHatch, aLimb, aSlash, inkCurve } = WOODCUT_KIT;
const GR = '#6c9340', GR_D = '#4d6d2c', DK = '#55763a', AZ = '#33558c', AZ_D = '#26406b', GOLD = '#d9a83a', BONE = '#efe6c8', BONE_D = '#cbbd92';
const IRON = '#b4b8b6', P = '#454954', PD = '#2a2c34', PL = '#737885', WOOD = '#74502b', HIDE = '#6d4a2c', HIDE_D = '#45301f', WHITE = '#efe9da', EYE = '#ff4a26';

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

// 1. IRON JAW: the biggest Black Ork of all, with a jaw of iron.
function ironJaw(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -21);
  legs(ctx, stride, { hip: -10, sp: 4.8, w: 4, col: P, cold: PD, foot: PD });
  ctx.save(); ctx.translate(0, bob);
  aLimb(ctx, -7, -10, -8.6, -43, 1.5, WOOD); flag(ctx, -8.4, -43, k); aFill(ctx, [-10.6, -43.4, -8.7, -48, -6.8, -43.4], BONE, 1);
  const off = isAtk ? Math.sin(phase * Math.PI) * 2 : 0;
  arm(ctx, 6, -19, 10.4, -15.4, 11 + off, -11 - off, 3.8, P, PD);
  const t = [-8.4, -19, -6, -23.4, 6, -23.4, 8.6, -18.8, 6.8, -8.8, -6.6, -8.8]; aFill(ctx, t, P, 1.8); aHatch(ctx, t, -2, 1.5, 0.6);
  aFill(ctx, [2.4, -21.4, 6.2, -19.4, 5.2, -12.4, 2.4, -12.4], PL, 0);
  aFill(ctx, [-7, -11.2, 7.2, -11.2, 7, -8.2, -6.8, -8.2], AZ, 1.2); disc(ctx, 1.6, -9.7, 2.2, GOLD, 1.1);
  fur(ctx, '#8d8576', 0.4);
  ctx.save(); ctx.translate(1.8, -27);
  for (const [a, b] of [[-3.6, -1], [4.2, 1]]) aFill(ctx, [a, -3.4, a + b * 5.6, -4.6, a + b * 8, -13, a + b * 3.4, -8, a - b * 1, -7.6], BONE, 1.4); // horns
  face(ctx, isAtk ? 0.6 : 0, DK, 0);
  aFill(ctx, [-5.8, -1.6, -5, -6, 0, -8.2, 5, -6, 6, -2.8, 0.6, -3, -1.4, 2.4], P, 1.5);
  const j = [-2, 2.6, 8.8, 2.2, 10.6, 5.6, 7.4, 9.6, -0.6, 8.8]; aFill(ctx, j, IRON, 1.6); aHatch(ctx, j, 1, 1.4, 0.45); // the jaw
  for (const x of [1.4, 4.4, 7.4]) aFill(ctx, [x - 1.3, 3, x + 0.1, -1.4, x + 1.4, 3], IRON, 1);
  ctx.restore();
  const c = isAtk ? blow(phase, 0.48, 2.1, -2.3, 0.35) : { a: 2.1 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(-6.4, -20); ctx.rotate(c.a); aSlash(ctx, 28, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 7.4, 0, 3.8, P);
  ctx.save(); ctx.translate(7.4, 0); ctx.rotate(isAtk ? mix(-0.9, 0, phase / 0.25) : -0.9); aLimb(ctx, -3, 0, 5, 0, 1.7, WOOD);
  const b = [4.6, -2.4, 7, -7.6, 18, -8, 21, -2, 18.6, 2.4, 4.6, 2.2]; aFill(ctx, b, IRON, 1.6); seg(ctx, 7.8, -5.6, 17.4, -6, 1.2, '#e9ecea', 'butt'); ctx.restore();
  disc(ctx, 7.4, 0, 2.6, PD); ctx.restore();
  aFill(ctx, [-11.4, -18, -10.6, -23, -6.4, -25.2, -2.6, -22.4, -3, -18], P, 1.6); for (const [x, y] of [[-9.6, -24], [-6, -25.2]]) aFill(ctx, [x - 1.3, y + 0.8, x - 0.6, y - 4.2, x + 1.4, y], BONE, 1);
  ctx.restore();
}

// 2. STOLEN CROWN: he ate the king's dinner, and he is wearing the king's clothes.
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

// 3. OLD SKULL: he has buried every boss before him, and wears the thing that killed the last one.
function oldSkull(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), S = '#7f9b5c', SD = '#5b7540';
  const c = [-1, -22, -8, -21, -12 - lag, -12, -16 - lag * 1.8, -1.6, -13 - lag, -3.6, -11.6 - lag, 0.4, -8.4 - lag, -2.4, -6.4, 0.6, -3.4, -3, -1, -2]; aFill(ctx, c, HIDE, 1.7); aHatch(ctx, c, -7, 1.6, 0.5);
  legs(ctx, stride, { hip: -11, sp: 4.4, w: 3.2, col: S, cold: SD, foot: SD, lift: 2.4 });
  ctx.save(); ctx.translate(0, bob); ctx.rotate(0.05);
  aLimb(ctx, -6, -12, -9, -40, 1.4, WOOD); aLimb(ctx, -14, -37.4, -4, -39.6, 1.3, WOOD); // the bosses before him
  for (const [x, y] of [[-13.4, -34.4], [-4.8, -36]]) { aFill(ctx, [x - 2.6, y - 2.4, x + 2.6, y - 2.6, x + 2.8, y + 1, x + 1.4, y + 3.8, x - 1.4, y + 3.8, x - 2.8, y + 1], BONE_D, 1.1); ctx.fillStyle = A_INK; ctx.fillRect(x - 1.8, y - 0.8, 1.4, 1.4); ctx.fillRect(x + 0.6, y - 0.8, 1.4, 1.4); }
  const p = pole(isAtk, phase, 0.48, [14.6, -15 + stride * 0.4, -1.4], [-1, -24, -2.4], [11, -14, 0.42]), g1 = along(p, 3), g2 = along(p, -5);
  arm(ctx, 5, -21, (5 + g1[0]) / 2 + 1, -16.6, g1[0], g1[1], 3.2, SD, SD);
  const t = [-7, -20.6, -5, -24, 5.4, -24, 7.2, -20.4, 4.4, -11, -4.4, -11]; aFill(ctx, t, S, 1.7); aHatch(ctx, t, -2.4, 1.5, 0.45);
  for (const y of [-19.4, -16.8, -14.2]) seg(ctx, -1, y, 5.2, y - 0.4, 1.4, BONE, 'butt'); // a rib cage for a breastplate
  aFill(ctx, [-5.2, -12.6, 5.2, -12.6, 6 + lag * 0.4, -4.6, 2, -6.6, 0, -4, -2.4, -6.6, -6 + lag * 0.4, -4.4], AZ, 1.4); seg(ctx, -5, -12, 5.2, -12, 1.8, GOLD, 'butt');
  ctx.save(); ctx.translate(2.4, -27);
  aFill(ctx, [0.4, 5, 8.6, 5, 7, 10, 5, 15 + lag * 0.5, 2, 10], '#e4e2d2', 1.2); // a white beard
  face(ctx, isAtk ? 1 : 0, S, 1);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-2, -6); ctx.bezierCurveTo(-9, -8, -12, -14, -8, -19); }, 2.4, BONE_D); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(4, -7); ctx.bezierCurveTo(10, -9, 13, -14, 10, -20); }, 2.4, BONE);
  const h = [-6.6, 4.4, -7, -3.6, -4, -8.6, 3, -9.4, 9, -6.4, 14, -3.6, 13.4, -1, 8.6, -1.4, 3, -2.6, -1.4, 0.6, -2.4, 5]; aFill(ctx, h, BONE, 1.6); aHatch(ctx, h, -1.6, 1.4, 0.45); aFill(ctx, [4, -6.6, 7.2, -5.6, 5.4, -3.6], A_INK, 0);
  for (const x of [8.4, 11.4]) aFill(ctx, [x - 1, -1.4, x + 0.2, 1.8, x + 1.2, -1.2], BONE, 0.8);
  ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 25, -1.1, 0.1, p.slash); aLimb(ctx, -13, 0, 25, 0, 1.9, BONE_D);
  for (const [d, c] of [[1, IRON], [-1, BONE]]) aFill(ctx, d > 0 ? [19, 1.4, 17, 8, 22, 11, 28, 7.4, 26, 1] : [20, -1.4, 19, -5.6, 24, -4.8, 25, -1], c, 1.5); ctx.restore();
  disc(ctx, g1[0], g1[1], 2.3, SD);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -5.4, -20.6, mix(-8.8, -4, o), mix(-15.4, -16, o), mix(-4.4, g2[0], o), mix(-11.4, g2[1], o), 3.4, S, S);
  ctx.restore();
}

// 4. BOAR BOSS: too important to walk.
function boarBoss(ctx, k) {
  const { isAtk, isWalk, phase, time } = k, { stride, bob, lag } = gait(k), B = '#5c4632', BD = '#3d2e21', charge = isAtk ? Math.sin(phase * Math.PI) * 2.4 : 0;
  for (const [x, s, far] of [[9, 1, 1], [-8, -1, 1], [6, -1, 0], [-11, 1, 0]]) { const f = x + (isWalk ? s * stride * 4 : 0); aLimb(ctx, x, -8, f, -2.4, 3, far ? BD : B); aFill(ctx, [f - 2.2, 0, f + 2.8, 0, f + 2.2, -2.6, f - 2, -2.6], A_INK, 1); }
  ctx.save(); ctx.translate(charge, bob);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-15, -13); ctx.quadraticCurveTo(-20, -15 + lag, -18.4, -10 + lag); }, 1.3, BD);
  const y = [-16, -8, -16.4, -14.6, -12, -18.6, 2, -19.4, 10, -19.6, 14, -14, 12, -6.4, 2, -4.6, -11, -5]; aFill(ctx, y, B, 1.8); aHatch(ctx, y, -6, 1.6, 0.5);
  aFill(ctx, [-13, -18, -12, -21.4, -8.4, -19.6, -7, -22.4, -3, -20, 6, -20.4, 8, -24, 10.4, -20.6, 13.4, -23, 14, -18], BD, 1.3); // bristles
  ctx.save(); ctx.translate(12, -13); ctx.rotate(0.14 + (isAtk ? charge * 0.04 : 0));
  const h = [-4, -5.4, 3, -6.6, 9, -2.4, 14, -1, 14.4, 3, 8.6, 5.4, -1, 6]; aFill(ctx, h, B, 1.7); aHatch(ctx, h, -0.4, 1.4, 0.45); aFill(ctx, [12.4, -1.6, 15, -1.2, 15.2, 3.2, 12.8, 3], '#8d6a55', 1.1);
  aFill(ctx, [-2, -5.8, -4.6, -11, 1.6, -7.4], BD, 1.2); ctx.fillStyle = EYE; ctx.fillRect(4.2, -2.8, 2, 1.7); aFill(ctx, [7.4, 3, 11.4, -3.8, 11, 3.4], BONE, 1.2);
  aFill(ctx, [0.6, -7, 7.6, -4.4, 7, -2.6, 0, -4.8], IRON, 1.1); ctx.restore();
  aFill(ctx, [-8, -19.4, 4.4, -19.8, 5.8, -7.4, 1, -9.4, -2, -6.4, -5, -9.4, -9.6, -7.4], AZ, 1.5); seg(ctx, -9, -10.4, 5.2, -10.4, 1.5, GOLD, 'butt'); // saddle cloth
  // the boss
  ctx.save(); ctx.translate(-2.4, -10.6 + lag * 0.3);
  aLimb(ctx, -10.4, -6, -12.4, -37, 1.4, WOOD); flag(ctx, -12.2, -37, k, 0.9);
  aLimb(ctx, 1, -9, 6, -4.4, 3.6, HIDE); aFill(ctx, [3.6, -0.6, 10, -0.6, 9, -3.6, 4, -4], HIDE_D, 1.2);
  const t = [-7, -17.6, -5, -21, 5, -21, 7, -17.4, 5.2, -8.4, -5.4, -8.4]; aFill(ctx, t, HIDE, 1.7); aHatch(ctx, t, -2, 1.5, 0.5); aFill(ctx, [-5.6, -11, 5.6, -11, 5.4, -8.2, -5.4, -8.2], AZ_D, 1.1);
  arm(ctx, 5, -17, 9.4, -13.4, 13, -10.4, 3, GR_D, GR_D); seg(ctx, 13, -10.4, 18, -6, 1.2, A_INK);
  fur(ctx, '#8d8576', 2.6);
  ctx.save(); ctx.translate(1.6, -23.6); face(ctx, isAtk ? 1.2 : 0.2); ear(ctx); aFill(ctx, [-5.2, -3, -4.4, -7, 1.4, -8.4, 5.6, -5.6, 5.8, -3.2], IRON, 1.4); aFill(ctx, [-1, -7.8, 0.6, -14, 2.6, -7.8], BONE, 1.2); ctx.restore();
  const c = isAtk ? blow(phase, 0.48, -1.75, -2.6, 0.55) : { a: -1.75 + Math.sin(time * 2) * 0.03, slash: 0 };
  ctx.save(); ctx.translate(-5, -17.4); ctx.rotate(c.a); aSlash(ctx, 28, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 7, 0, 3.3, GR); aLimb(ctx, 4, 0, 19, 0, 1.7, WOOD);
  for (const s of [-1, 1]) aFill(ctx, [13, s, 12, s * 6.6, 20.4, s * 7.2, 19, s], IRON, 1.4); disc(ctx, 7, 0, 2.3, GR); ctx.restore();
  ctx.restore(); ctx.restore();
}

const BOSSES = [
  { id: 'wb_jaw', name: '1. Iron Jaw', paint: ironJaw, scale: 1.22, shadow: [11, 5], say: 'The biggest Black Ork of all. Somebody took his jaw off once, so he had an iron one made, with better teeth.', note: 'Reads at once as the boss, and matches the scrap-iron HUD. Closest to a Black Ork in shape: the flag, cloak and iron jaw tell them apart.' },
  { id: 'wb_crown', name: '2. Stolen Crown', paint: stolenCrown, scale: 1.2, shadow: [11, 5], say: 'He ate the king\'s dinner, and he is wearing the king\'s clothes: the crown is two sizes too small and the tunic will not close.', note: 'The funniest, and it says why orks hold this castle. The gold crown keeps the king\'s place in the picture: you find your Commander the same way with either race.' },
  { id: 'wb_skull', name: '3. Old Skull', paint: oldSkull, scale: 1.18, shadow: [10, 4.6], say: 'He has buried every boss before him and carries two of their heads on a stick. The skull on his own belongs to what killed the last one.', note: 'The most menacing, and the tallest outline. Horns and bone are also the Shaman\'s signs, so the two are a little alike from far off.' },
  { id: 'wb_boar', name: '4. Boar Boss', paint: boarBoss, scale: 1.1, shadow: [18, 5.4], say: 'Too important to walk.', note: 'Impossible to lose in a crowd. But he is twice as wide as the king, and he would have to squeeze along walls and up stairs: the only one that would change how the Commander moves.' },
];
for (const b of BOSSES) registerWoodcutUnit(b.id, { meta: { id: b.id, name: b.name, faction: 'defender', hitPhase: 0.48, baseScale: b.scale, barY: -58, barW: 30 }, paint: b.paint, shadow: b.shadow, reach: [22, -10], wide: true, box: { w: 150, h: 116, ax: 70, ay: 94 } });

const W = 914, H = 330, GAME = 1.5; // (a 1920 px wide window)
const rows = BOSSES.map((b) => {
  const art = document.createElement('article'), txt = document.createElement('div'), cv = document.createElement('canvas');
  txt.innerHTML = `<h2>${b.name}</h2><p>${b.say}</p><p class="note">${b.note}</p>`;
  cv.width = W * 2; cv.height = H * 2; art.append(txt, cv); document.getElementById('list').append(art);
  return { b, cx: cv.getContext('2d') };
});
const MEN = [['defender_ork_boyz', -58, -14], ['defender_ork_forest_goblin', -84, 12], ['defender_ork_black', 42, -20], ['defender_ork_night_goblin', -34, 26], ['defender_ork_shaman', 74, 8], ['defender_ork_boyz', 40, 30], ['defender_ork_savage', -14, -34], ['defender_ork_night_goblin', 14, 40]];
const still = new URLSearchParams(location.search).get('t');
function draw(ms) {
  const t = still !== null ? +still : ms / 1000;
  for (const { b, cx } of rows) {
    cx.setTransform(2, 0, 0, 2, 0, 0);
    cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 560, H);
    const at = (type, x, y, s, o) => { cx.save(); cx.translate(x, y); cx.scale(s, s); drawAnyUnit(cx, type, 0, 0, { facing: 1, time: t, seed: 1, ...o }); cx.restore(); };
    at(b.id, 100, 268, 2.8, { state: 'idle', scale: 1.0001 });
    at(b.id, 272, 268, 2.8, { state: 'walk', phase: (t * 0.9) % 1, scale: 1.0001 });
    at(b.id, 436, 268, 2.8, { state: 'attack', phase: (t / 1.1) % 1, scale: 1.0001 });
    // at game size, on a courtyard, with the old king beside for comparison
    cx.fillStyle = '#bfa97c'; cx.fillRect(566, 0, 348, H);
    cx.save(); cx.beginPath(); cx.rect(566, 0, 348, H); cx.clip(); cx.translate(706, 118); cx.scale(GAME, GAME);
    const crowd = [...MEN.map(([type, x, y], i) => ({ type, x, y, i })), { type: b.id, x: 0, y: 4, i: 1 }].sort((p, q) => p.y - q.y);
    cx.strokeStyle = 'rgba(255, 214, 90, .7)'; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(0, 4, 62, 0, 7); cx.stroke();
    for (const u of crowd) drawAnyUnit(cx, u.type, u.x, u.y, { state: 'idle', facing: u.x > 20 ? 1 : -1, time: t, seed: u.i, scale: 1 });
    cx.restore();
    // his face in the HUD, and beside the king at the same size
    cx.save(); cx.translate(586, 226); const frame = new Path2D('M6 4L80 0L84 74L42 84L0 76Z'); cx.fillStyle = '#2c4a63'; cx.fill(frame); cx.save(); cx.clip(frame);
    cx.translate(b.id === 'wb_boar' ? 38 : 40, b.id === 'wb_boar' ? 118 : 116); cx.scale(2.5, 2.5); drawAnyUnit(cx, b.id, 0, 0, { state: 'idle', time: 0.6, seed: 3, scale: 1.0001 }); cx.restore(); cx.strokeStyle = '#17110a'; cx.lineWidth = 3; cx.stroke(frame); cx.restore();
    cx.save(); cx.translate(746, 304); cx.scale(GAME, GAME); drawAnyUnit(cx, 'defender_commander', 0, 0, { state: 'idle', facing: 1, time: t, seed: 1, scale: 1 }); drawAnyUnit(cx, b.id, 56, 0, { state: 'idle', facing: 1, time: t, seed: 1, scale: 1 }); cx.restore();
  }
  if (still === null) requestAnimationFrame(draw); else document.title = 'ready';
}
document.fonts.ready.then(() => requestAnimationFrame(draw));
