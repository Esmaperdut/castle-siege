// Proposals (tests/dynasty-proposals.html): two Commanders, the builder and two warlords for the Patient Dynasty. Not used by the game.
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { mix, disc, gait, blow, arm, pole, along } from '../js/leanKit.js';
import { maskHead, openEye, BONE, BONE_D, LINEN, LINEN_D, GOLD, GOLD_L, GOLD_D, VIOLET, VIOLET_L, VIOLET_D, LACQ, SAND, SAND_D, BRONZE } from '../js/tombArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
export const AZ = '#33558c', AZ_D = '#223a63', AZ_L = '#7f9fd0';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, low, down = 0.3) => (phase < 0.56 ? blow(phase, 0.48, low, -2.2 + TAU, down + TAU) : blow(phase, 0.48, low, -2.2, down));

function legs(ctx, k, c, cd, w = 2.2, shoe = c) {
  const { stride } = gait(k);
  for (const s of [-1, 1]) {
    const fx = s * 2.8 + s * stride * 5, up = k.isWalk ? Math.max(0, Math.cos(k.phase * TAU) * s) * 2.6 : 0, kx = (s * 1.6 + fx) / 2 + 1.2, ky = -6 - up * 0.6, col = s < 0 ? cd : c;
    aLimb(ctx, s * 1.6, -11, kx, ky, w, col); aLimb(ctx, kx, ky, fx, -1.4 - up, w, col);
    aFill(ctx, [fx - 1.9, -2 - up, fx + 1.4, -2.2 - up, fx + 4.6, -0.6 - up, fx + 4.6, 0.4 - up, fx - 1.9, 0.4 - up], s < 0 ? cd : shoe, 1.1);
  }
}
const collar = (ctx, col = AZ) => { aFill(ctx, [-6.4, -17, -4.6, -21, 3.8, -21.4, 6.2, -17.8, 3.2, -14.6, -2.6, -14.4], GOLD, 1.4); aFill(ctx, [-4.2, -17.4, -3, -19.4, 2.8, -19.8, 4.2, -17.8, 2, -16.2, -1.8, -16], col, 0.9); };
/** Sickle sword, longer than a soldier's; grip at (0, 0). */
function khopesh(ctx) { aLimb(ctx, -3, 0, 6, 0, 1.5, AZ); disc(ctx, -3.4, 0, 1.6, GOLD, 1); aFill(ctx, [6, -1.8, 10, -2.2, 13.4, -6.8, 20, -7.6, 25, -2, 23.6, 2.8, 19, -2.6, 15.4, -2.2, 12, 2.1, 6, 1.8], GOLD, 1.5); seg(ctx, 14.8, -5, 20.6, -4.9, 1.1, GOLD_L, 'butt'); }

// 1. THE UNSEALED KING: he got up, and took the coffin with him.
function unsealed(ctx, k) {
  const { isAtk, phase, time } = k, { stride, bob, lag } = gait(k);
  ctx.save(); ctx.translate(-2.4, bob * 0.5 - 1.5); ctx.rotate(-0.07 - lag * 0.02); ctx.scale(0.94, 0.95);
  aFill(ctx, [-7.6, -1.6, -10.6, -12, -13.4, -27, -11.4, -33.6, -8.4, -36.4, -7.8, -42, -3.4, -46.6, 3.4, -46.6, 7.6, -42, 8.4, -36, 10.4, -33, 11.4, -27, 8.4, -12, 5.6, -1.6], GOLD, 1.9);
  aFill(ctx, [-5.8, -4, -8.4, -13, -10.8, -27, -9, -31.8, -5.8, -35.4, -5.2, -41, -2.4, -43.8, 2.6, -43.8, 5.2, -41, 5.8, -35, 8, -31.6, 8.8, -27, 6.2, -13, 4, -4], AZ, 1.3);
  for (const [x, y] of [[-7.8, -28], [-6.8, -20], [-5.4, -12], [-3.2, -40]]) aFill(ctx, [x - 1.5, y, x, y - 1.5, x + 1.5, y, x, y + 1.5], GOLD_L, 0.4); // the night sky, inside the lid
  ctx.restore();
  legs(ctx, k, LINEN, LINEN_D, 2.6); ctx.save(); ctx.translate(0, bob * 0.6);
  const t = [-4.8, -8.4, -5.6, -14.6, -3.4, -20.4, 3.4, -21, 5.6, -16, 4.4, -8.4]; aFill(ctx, t, LINEN, 1.6); for (const [a, b, c, d] of [[-5.2, -13.4, 4.8, -11.6], [-4.8, -10, 4.8, -12.8]]) seg(ctx, a, b, c, d, 1.1, LINEN_D, 'butt');
  aFill(ctx, [-5.2, -11, 5, -11, 5, -8.6, -5.2, -8.6], GOLD, 1.1); aFill(ctx, [0, -9, 3.6, -9, 5 + stride, -2.4, 1.4 + stride, -2], AZ, 1.2);
  collar(ctx);
  // the crook, held to his breast as he lay
  { const q = isAtk ? Math.sin(phase * Math.PI) : 0, hx = 9 + q * 3, hy = -10.4; aLimb(ctx, hx + 2.4, hy + 8, hx + 0.6, hy - 9, 1.5, GOLD); ctx.beginPath(); ctx.arc(hx + 3.8, hy - 9.6, 3.1, Math.PI, TAU + 0.9); ctx.strokeStyle = A_INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = AZ_L; ctx.lineWidth = 1.9; ctx.stroke(); arm(ctx, 3.6, -18, 7.6 + q, -13.4, hx + 1.6, hy, 2.2, LINEN, LINEN); }
  maskHead(ctx, 0.8, -26.6, { s: 1.16, cloth: AZ });
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-4.4, -17.6); ctx.rotate(b.a); aSlash(ctx, 29, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7.4, 0, 2.5, LINEN); disc(ctx, 4.6, 0, 2.5, GOLD, 1); ctx.translate(7.4, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); khopesh(ctx); disc(ctx, 0, 0, 1.9, LINEN, 1.1); ctx.restore();
  { const w = Math.sin(time * 2.2 + k.seed) * 1.2; aFill(ctx, [-4.4, -8.6, -9 - lag, -4.6, -12.4 - lag * 2, -1 + w, -10 - lag * 2, 0.2 + w, -6.4 - lag, -3.4, -3.6, -6.4], LINEN, 1); }
  ctx.restore();
}

// 2. THE FALCON REGENT: keeps the throne warm till the king is back. It has been a while.
function falconHead(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  aFill(ctx, [-4.6, 2, -7.4, 5, -6.8, 9.4, 1.2, 9.4, 2.6, 4], AZ, 1.4); for (const [a, b, c, d] of [[-6.8, 5, 1.8, 5], [-6.6, 7.4, 1.4, 7.4]]) seg(ctx, a, b, c, d, 1.3, GOLD, 'butt');
  aFill(ctx, [-5.8, 3.4, -6.6, -2.4, -3.4, -7, 2.4, -7.4, 6, -4.4, 6.4, -0.6, 3.4, 3.8], LINEN, 1.6);
  aFill(ctx, [-6.4, 0.6, -6.6, -2.4, -3.4, -7, 2.4, -7.4, 5.4, -5, 0.6, -3.8, -2.6, -0.6, -3.4, 3.4, -5.8, 3.4], AZ, 1.2);
  aFill(ctx, [5, -4.6, 9.6, -3.6, 11.6, 0.4, 10.6, 3.6, 8.6, 1, 5, 0.8], GOLD, 1.4); // the beak
  disc(ctx, 3, -2.4, 1.9, GOLD_L, 1); disc(ctx, 3.4, -2.4, 0.8, A_INK, 0.2); aFill(ctx, [2.2, 0, 4, 0, 3, 4.6], A_INK, 0.4); seg(ctx, 0.6, -5, 5, -4.4, 1.3, A_INK, 'butt');
  disc(ctx, 0, -12.6, 5.6, GOLD, 1.6); flat(ctx, [-3, -14.6, -1, -16.4, 0.6, -16.6, -2, -13], GOLD_L); aFill(ctx, [3.6, -9, 5.2, -13.4, 7.6, -12.6, 6.6, -10.8, 6, -7], AZ, 1); ctx.restore();
}
function regent(ctx, k) {
  const { isAtk, phase, time } = k, { stride, bob, lag } = gait(k), w = (i) => Math.sin(time * 4.4 + phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  // folded wings for a cloak
  ctx.save(); ctx.translate(-3, -19); for (const [i, a, L, c] of [[2, 0.72, 25, AZ_D], [1, 0.44, 24, AZ], [0, 0.16, 20, AZ_D]]) { ctx.save(); ctx.rotate(a + lag * 0.06 + 0.06 * i); aFill(ctx, [-1.6, 0, -3.4, L * 0.55, -1.6, L, 1.4, L - 2.6, 3, L * 0.5, 2.4, 0], c, 1.3); seg(ctx, 0, 4, -0.8, L - 4, 0.9, A_INK, 'butt'); ctx.restore(); } aFill(ctx, [-9.4, 9.4, -7, 3, -2.6, -2, 3.6, -1.6, 2.6, 4.6, -2, 10, -6, 11.4], GOLD, 1.5); for (const [a, b, c, d] of [[-7, 9.6, -4.4, 3.6], [-3.6, 9.4, -0.8, 2.6]]) seg(ctx, a, b, c, d, 1.1, A_INK, 'butt'); ctx.restore();
  legs(ctx, k, BONE, BONE_D, 2, GOLD); ctx.save(); ctx.translate(0, bob * 0.6);
  const p = pole(isAtk, phase, 0.48, [11.4, -11 + stride * 0.4, -1.5], [0, -19, -2.4], [11, -11, 0.36]), a = along(p, 3), b = along(p, -5);
  arm(ctx, 3.6, -17.4, 8, -14.6, a[0], a[1], 2, BONE_D, BONE_D);
  aFill(ctx, [-4.6, -17.6, 4, -18.4, 4.8, -15.4, 3.6, -11.4, -3.2, -11.4], BONE, 1.4); for (const y of [-14.4, -12.6]) seg(ctx, -0.8, y, 4, y, 1, A_INK, 'butt');
  aFill(ctx, [-4.4, -12, 4.4, -12, 6.8 + stride, -4.4, -6 + stride, -4.4], LINEN, 1.5); for (const x of [-2.2, 0.2]) seg(ctx, x, -10.4, x * 1.4 + stride * 0.8, -5.2, 0.8, LINEN_D, 'butt'); aFill(ctx, [1.2, -12, 4.2, -12, 6 + stride, -3, 2.2 + stride, -3], AZ, 1.1); seg(ctx, -4.4, -11.8, 4.6, -11.8, 1.9, GOLD, 'butt');
  collar(ctx); falconHead(ctx, 1, -25.6);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 31, -1, 0.1, p.slash); aLimb(ctx, -10, 0, 25, 0, 1.5, LACQ); for (const x of [-4, 6]) seg(ctx, x, -1.4, x, 1.4, 1.8, GOLD, 'butt'); aFill(ctx, [24, -1.6, 27, -4.2, 37, 0, 27, 4.2, 24, 1.6], GOLD, 1.4); seg(ctx, 27, -0.5, 33, -0.2, 1, GOLD_L, 'butt');
  aFill(ctx, [22.6, 1, 21, 7 + w(1), 22, 16 + w(2), 16, 12.6 + w(2), 9.4, 16 + w(2), 9, 7 + w(1), 9.4, 1], AZ, 1.5); ctx.save(); ctx.translate(15.6, 6.4 + w(1)); ctx.rotate(Math.PI / 2); openEye(ctx, 0, 0, 3.8); ctx.restore(); ctx.restore();
  disc(ctx, a[0], a[1], 1.7, BONE_D); if (isAtk) arm(ctx, -3.8, -17, -5.4, -13, b[0], b[1], 2, BONE, BONE); else arm(ctx, -3.8, -17, -6, -13, -4.6 - stride * 1.4, -9.4, 2, BONE, BONE);
  ctx.restore();
}

// PYRAMID MASON: his last job took twenty years, and it is still standing.
function pyramidMason(ctx, k) {
  const { isAtk, phase } = k, { stride, bob } = gait(k); legs(ctx, k, BONE, BONE_D); ctx.save(); ctx.translate(0, bob * 0.6);
  aFill(ctx, [-4.6, -17.6, 4, -18.4, 4.8, -15.4, 3.6, -11.4, -3.2, -11.4], BONE, 1.4); for (const y of [-14.4, -12.6]) seg(ctx, -0.8, y, 4, y, 1, A_INK, 'butt'); aFill(ctx, [-4.4, -12, 4.4, -12, 5.6 + stride, -5.6, -5.2 + stride, -5.6], AZ, 1.5); seg(ctx, -4.4, -11.8, 4.6, -11.8, 1.9, GOLD, 'butt');
  ctx.save(); ctx.translate(0.8, -23.6); aFill(ctx, [-3, -5, 3.6, -6, 6, -2.6, 5.4, 0.2, 6.6, 2.4, 5.4, 4, 4.4, 6.4, 1.2, 6.4, 0, 4, -3, 2], BONE, 1.4); aFill(ctx, [0.8, -3, 4.4, -3.2, 4.4, 0.2, 1.6, 0.6], A_INK, 0.4); aFill(ctx, [-1, 1, -4.4, 4.4, -5.6, 0, -5, -5, 0, -7.4, 5, -5.4, 5.6, -3.6, 0, -3.4], LINEN, 1.3); ctx.restore();
  ctx.translate(0, -3.4); const s = [-8, -35.6, 6, -36.4, 7, -28.6, -7, -28]; aFill(ctx, s, SAND, 1.8); flat(ctx, [-7, -34.6, 5, -35.4, 5.2, -33.6, -6.8, -32.8], '#f2dcaa'); seg(ctx, -3.6, -31.6, 3, -32, 1.1, SAND_D, 'butt'); // the block, on his head
  ctx.translate(0, 3.4); arm(ctx, 3.4, -17, 8.6, -21, 7, -31, 1.9, BONE_D, BONE_D);
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 1.7 + stride * 0.16, slash: 0 }; ctx.save(); ctx.translate(-3.8, -16.8); ctx.rotate(b.a); aSlash(ctx, 19, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.6, 0, 1.9, BONE); ctx.translate(6.6, 0); ctx.rotate(isAtk ? 0 : 0.5); aLimb(ctx, -2, 0, 7, 0, 1.4, BRONZE); aFill(ctx, [6, -3.8, 12, -3.4, 12, 3.4, 6, 3.8], LACQ, 1.4); disc(ctx, 0, 0, 1.6, BONE, 1); ctx.restore(); ctx.restore();
}

// SENU, THE ROYAL ARCHITECT: he has looked at your wall. He has remarks.
function architect(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), q = isAtk ? Math.sin(phase * Math.PI) : 0; ctx.save(); ctx.translate(0, bob * 0.6);
  for (const s of [-1, 1]) { const fx = s * 2.2 + s * stride * 3.4; aFill(ctx, [fx - 1.8, -3, fx + 1.6, -3, fx + 4.4, -0.8, fx + 4.4, 0.4, fx - 1.8, 0.4], s < 0 ? BONE_D : BONE, 1.1); }
  const t = [-4.6, -23, 3.8, -23.8, 5.2, -18, 4.8, -10, 6.6 + stride, -2.6, -6 + stride, -2.6, -5, -12]; aFill(ctx, t, LINEN, 1.7); for (const [a, b, c, d] of [[-3.4, -13, -4.4 + stride, -4], [0.6, -13, 1 + stride, -4]]) seg(ctx, a, b, c, d, 0.9, LINEN_D, 'butt'); aHatch(ctx, t, -3, 1.5, 0.3); aFill(ctx, [-5, -14.4, 5.1, -15, 5, -12.4, -5, -12], VIOLET, 1.1);
  aFill(ctx, [-5.6, -20.6, -4.4, -24.6, 3.6, -25, 5.6, -21.6, 2.6, -19, -2.4, -18.6], GOLD, 1.4); for (const x of [-2.4, 0.4, 3]) seg(ctx, x, -24, x, -20.4, 0.9, A_INK, 'butt');
  ctx.save(); ctx.translate(1, -30); aFill(ctx, [-2.4, -5, 4, -6, 6.4, -2.4, 5.6, 0.4, 7.2, 2.6, 5.4, 4, 4.2, 8, 1.4, 8, 0, 4], BONE, 1.4); aFill(ctx, [1, -3, 4.6, -3.2, 4.6, 0, 1.8, 0.4], A_INK, 0.4); disc(ctx, 3.2, -1.4, 0.9, GOLD_L, 0.2); aFill(ctx, [2.4, 7.4, 5, 7.2, 5.6, 13, 3.4, 13.4], LACQ, 1.1);
  aFill(ctx, [-6.6, 7.6, -7.2, -4, -4.4, -9, 3.4, -9, 6.4, -5, 1, -4.4, 0.4, 7.6], LACQ, 1.6); for (const x of [-4.8, -2.4]) seg(ctx, x, -4, x, 7, 1, '#6c6580', 'butt'); seg(ctx, -6.8, -3.6, 5.6, -4.8, 1.7, GOLD, 'butt'); ctx.restore();
  // plan under one arm, measuring rod with its plumb line in the other hand
  ctx.save(); ctx.translate(-6, -15); ctx.rotate(-0.5); aFill(ctx, [-2.2, -9, 2.2, -9, 2.2, 8, -2.2, 8], '#efe0b4', 1.4); for (const y of [-6, 5]) seg(ctx, -2.2, y, 2.2, y, 1.4, VIOLET, 'butt'); ctx.restore(); arm(ctx, -3.6, -21, -7.4, -16.4, -3, -13.4, 2.1, LINEN, BONE);
  const hx = 11 + q * 3, hy = -17 - q * 6, r = -q * 0.5; arm(ctx, 3.6, -21.4, 7.6, -17.6 - q * 3, hx, hy, 2.1, LINEN, BONE); ctx.save(); ctx.translate(hx, hy); ctx.rotate(r); aLimb(ctx, 0, 16, 0, -19, 1.5, GOLD); for (const y of [-15, -9, -3, 3, 9]) seg(ctx, -1.6, y, 1.6, y, 1.4, A_INK, 'butt'); aLimb(ctx, 0, -18, 8, -18, 1.4, GOLD); disc(ctx, 0, 0, 1.7, BONE, 1); ctx.translate(8, -18); ctx.rotate(-r); const s = lag * 1.2; seg(ctx, 0, 1, s, 11, 1, A_INK, 'butt'); aFill(ctx, [s - 2, 10.6, s + 2, 10.6, s, 16.6], VIOLET, 1.1); ctx.restore();
  ctx.restore();
}

// NEBAMUN, KEEPER OF THE HOURS: he knows exactly how long you have left.
function keeper(ctx, k) {
  const { isAtk, phase, time } = k, { stride, bob, lag } = gait(k), q = isAtk ? Math.sin(phase * Math.PI) : 0; ctx.save(); ctx.translate(0, bob * 0.6);
  ctx.save(); ctx.translate(0.6, -27.4); ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke(); for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + (i / 12) * TAU, on = Math.floor(time * 1.2) % 13 > i; disc(ctx, Math.cos(a) * 13, Math.sin(a) * 13, i % 3 ? 1.7 : 2.4, on ? VIOLET_L : LINEN, 1); } ctx.restore(); // the twelve hours
  aFill(ctx, [-3.4, -21, -9, -14, -11.4 - lag, -1.4, 8 + stride, -1.4, 5.4, -14, 4, -21.4], VIOLET_D, 1.8); aFill(ctx, [-1.6, -20, -3 + stride * 0.6, -1.6, 5.4 + stride, -1.6, 4.4, -20], VIOLET, 1.2); seg(ctx, -11 - lag, -3, 7.6 + stride, -3, 1.8, GOLD, 'butt');
  aFill(ctx, [0, -17, 3.4, -17, 4.4 + stride * 0.6, -2.6, 0.6 + stride * 0.6, -2.6], LINEN, 1.1); for (let i = 0; i < 4; i++) disc(ctx, 2 + stride * 0.15 * i, -14.6 + i * 3.4, 0.9, VIOLET, 0.6);
  aFill(ctx, [-6.4, -17.4, -4.6, -21.8, 3.8, -22.2, 6.2, -18.6, 2.8, -15.4, -2.6, -15.2], GOLD, 1.4);
  ctx.save(); ctx.translate(0.8, -26.4); ctx.rotate(0.1); aFill(ctx, [-5, 2, -6, -3.4, -3, -8, 2.4, -8.4, 5.6, -5, 6, -1.4, 7.6, 1.4, 5.4, 3.4, 4.4, 7, 0.8, 7, -1.4, 4], BONE, 1.6); aHatch(ctx, [-5, 2, -6, -3.4, -3, -8, 0, -6, -1.4, 4], -3, 1.4, 0.4); aFill(ctx, [0.8, -3.4, 4.8, -3.6, 4.8, 0, 1.4, 0.4], A_INK, 0.4); disc(ctx, 3, -1.6, 1.2, VIOLET_L, 0.3); seg(ctx, 1.4, 4.4, 5.2, 4, 1, A_INK, 'butt');
  ctx.restore();
  // his own small hourglass, on a stick
  const hx = 15 + q * 2, hy = -11 - q * 5; arm(ctx, 3.8, -19, 8, -15.6 - q * 2, hx, hy, 2.1, VIOLET, BONE); aLimb(ctx, hx, hy + 10 + q * 5, hx, hy - 7, 1.5, LACQ); ctx.save(); ctx.translate(hx, hy - 13); ctx.rotate(q * Math.PI); ctx.scale(0.9, 0.9); aFill(ctx, [-4.6, -6, 4.6, -6, 0.8, 0, 4.6, 6, -4.6, 6, -0.8, 0], '#efe6ff', 1.4); flat(ctx, [-3, 5, 3, 5, 0, 1.6], GOLD); flat(ctx, [-2, -3.4, 2, -3.4, 0, -0.6], GOLD); for (const y of [-6.6, 6.6]) seg(ctx, -5.4, y, 5.4, y, 2.4, GOLD_D, 'butt'); ctx.restore(); disc(ctx, hx, hy, 1.7, BONE, 1);
  arm(ctx, -4, -19, -7.4, -14.6, -3.4 + q, -12.4, 2.1, VIOLET, BONE); ctx.restore();
}
const reg = (id, name, paint, scale) => registerWoodcutUnit(id, { meta: { id, name, faction: 'defender', hitPhase: 0.48, baseScale: scale, barY: -58, barW: 30 }, paint, shadow: [10.5, 4.8], reach: [24, -10], wide: true, box: { w: 150, h: 134, ax: 70, ay: 108 } });
reg('dy_unsealed', 'The Unsealed King', unsealed, 1.16); reg('dy_regent', 'The Falcon Regent', regent, 1.16); reg('dy_mason', 'Pyramid Mason', pyramidMason, 1); reg('dy_architect', 'Senu', architect, 1.14); reg('dy_keeper', 'Nebamun', keeper, 1.16);
