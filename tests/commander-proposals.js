// Proposals (tests/commander-proposals.html): two Commanders, a builder and a garrison for each of the
// three armies that cannot be played as defenders yet. Not used by the game.
import { drawAnyUnit } from '../js/artStyle.js';
import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { mix, disc, gait, blow, arm, pole, along } from '../js/leanKit.js';
import { boneLegs, ribs, skull } from '../js/undeadArt.js';
import { coat, head, dome, rune, PINE, COPPER, COPPER_L, COPPER_D, BRASS } from '../js/dwarfArt.js';
import { greatHelm, lily } from '../js/lilyArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, aLimb, aSlash, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const AZ = '#33558c', AZ_D = '#26406b', AZ_OLD = '#4a6079', GOLD = '#e0b13c', OLD_GOLD = '#b98f3a', BONE = '#f4efde', BONE_D = '#cfc9b4', GLOW = '#7dffb4', SABLE = '#30313b', SABLE_D = '#1f2027', SABLE_L = '#5a5d6b';
const IRON = '#a3a8ad', RUST = '#a5562c', WOOD = '#6d4c2c', CREAM = '#f5eedb', HAIR = '#e2b552', WHITE = '#f6f1e4', GINGER = '#dd6f26', LEATHER = '#6b4a2a', STONE = '#aca897';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, low, down = 0.3) => (phase < 0.56 ? blow(phase, 0.48, low, -2.2 + TAU, down + TAU) : blow(phase, 0.48, low, -2.2, down));

/** A flag in the garrison's blue at the top of its pole, flying to the left (s 1) or right (-1). */
function flag(ctx, x, y, k, badge, col = AZ, s = 1, rag = 0) {
  const w = (i) => Math.sin(k.time * 5 + k.phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, 1);
  aFill(ctx, rag ? [0, 0, -8, w(1), -16, 1 + w(2), -13, 4 + w(2), -18, 6.4 + w(2), -12.4, 8 + w(2), -15, 12.6 + w(2), -9, 10.6 + w(1), -6, 14 + w(1), 0, 11.6]
    : [0, 0, -8, w(1), -17, 0.6 + w(2), -13.4, 6.6 + w(2), -17, 13.4 + w(2), -8, 12.6 + w(1), 0, 13], col, 1.6);
  ctx.translate(-6.6, 6.4 + w(0.8)); badge(); ctx.restore();
}
const poleBack = (ctx, x0, y0, x1, y1, tip) => { aLimb(ctx, x0, y0, x1, y1, 1.4, WOOD); aFill(ctx, [x1 - 1.9, y1 - 0.4, x1, y1 - 5, x1 + 1.9, y1 - 0.4], tip, 1); };
function cloak(ctx, lag, y, col, hem, back = -15, rag = false) {
  const c = rag ? [-1, y, -7, y + 1, -11 - lag * 0.6, y * 0.5, back - lag * 1.6, -3, back + 3 - lag, -5.4, back + 3.6 - lag, -0.4, back + 6.6 - lag, -4.4, back + 8 - lag * 0.6, 0, back + 10.4, -4, -2, -1, -1, -5]
    : [-1, y, -8, y + 1, -12 - lag * 0.6, y * 0.5, back - lag * 1.6, -2.2, back + 5 - lag, -0.4, -3.6, -0.6, -1, -3];
  aFill(ctx, c, col, 1.7); aHatch(ctx, c, -6.4, 1.6, 0.45); if (hem) seg(ctx, back + 1 - lag * 1.5, -4.6, back + 6 - lag, -2.9, 1.8, hem, 'butt');
}
const crown = (ctx, x, y, s, col, gem) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-5, 0.6, -5.8, -6, -2.8, -3.2, 0, -7.6, 2.8, -3.2, 5.8, -6, 5, 0.6], col, 1.4); disc(ctx, 0, -1.4, 1.1, gem, 0.7); ctx.restore(); };
const skullBadge = (ctx, c = BONE) => { aFill(ctx, [-4.2, -1.6, -2.4, -4, 2.4, -4, 4.2, -1.6, 3, 1.8, 1.8, 4.2, -1.8, 4.2, -3, 1.8], c, 0.9); ctx.fillStyle = A_INK; ctx.fillRect(-2.8, -1.2, 2, 1.9); ctx.fillRect(0.7, -1.2, 2, 1.9); };
const anvilBadge = (ctx) => { aFill(ctx, [-5, -3, 4.6, -3, 4.6, -0.6, 1.6, 0.4, 1.6, 2, 3.4, 4, -3.4, 4, -1.6, 2, -1.6, 0.4, -5, -1.4], COPPER_L, 0.9); };

// ============================================================== UNDEAD
// 1. THE LATE KING: he was king of this castle. Nobody has told him.
function lateKing(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), c = BONE;
  cloak(ctx, lag, -21, AZ_OLD, null, -16, true); boneLegs(ctx, k, c);
  ctx.save(); ctx.translate(0, bob - 3.4);
  poleBack(ctx, -6, -6, -8, -39, OLD_GOLD); flag(ctx, -7.8, -39, k, () => skullBadge(ctx), AZ_OLD, 1, 1);
  arm(ctx, 3.6, -17, 9, -13.6, 7.6 + lag * 0.3, -8.6, 2.1, c, c);
  ribs(ctx, c);
  aFill(ctx, [-4.4, -9.4, 4.4, -9.4, 5.4 + lag * 0.4, -1.4, 2.6, -4, 0.6, 0.4, -1.8, -3.4, -5 + lag * 0.4, -0.6], AZ_OLD, 1.4); seg(ctx, -4.2, -9, 4.4, -9, 1.9, OLD_GOLD, 'butt');
  aFill(ctx, [-8.6, -16.6, -7, -20.6, -3, -21.8, 4, -21.8, 7.4, -19.8, 8, -16.4, 5, -17.6, 3.4, -15, 0.8, -17.2, -2, -14.8, -4.4, -17.2, -6.6, -14.6], '#e8e2d0', 1.4); for (const [x, y] of [[-6, -19], [-1, -19.6], [4.4, -19]]) { ctx.fillStyle = A_INK; ctx.fillRect(x, y, 1.1, 2); }
  ctx.save(); ctx.translate(0.6, -25.6);
  aFill(ctx, [0.4, 4, 6, 3.6, 7.6, 8, 5.6, 14 + lag * 0.6, 3, 11, 1.4, 13], '#dedccb', 1.3); // the beard stayed
  skull(ctx, 0, 0, 1, c, { crack: true, gape: isAtk ? 1.6 * Math.sin(phase * Math.PI) : 0 }); ctx.rotate(-0.12); crown(ctx, -0.4, -6.4, 0.98, GOLD, GLOW); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-4.6, -17); ctx.rotate(b.a); aSlash(ctx, 25, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7, 0, 2.2, c);
  ctx.save(); ctx.translate(7, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aFill(ctx, [1, -2.2, 14.6, -2.2, 12.6, -0.4, 16.8, 0.6, 13.4, 2.2, 1, 2.2], IRON, 1.4); aFill(ctx, [-0.2, -4.8, 2, -4.8, 2, 4.8, -0.2, 4.8], OLD_GOLD, 1.1); ctx.restore(); disc(ctx, 7, 0, 1.8, c); ctx.restore();
  ctx.restore();
}
// 2. THE HEADLESS MARSHAL: he lost it in the war, and found it again.
function headless(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -20, AZ_D, null, -16, true);
  for (const s of [1, -1]) { const x = s * 3.8 - s * stride * 4.6; aLimb(ctx, s * 1.8, -9, x, -3, 3.6, s > 0 ? SABLE_D : SABLE); aFill(ctx, [x - 2.6, 0, x + 5, 0, x + 3.4, -3, x - 2.4, -3.4], SABLE_D, 1.3); }
  ctx.save(); ctx.translate(0, bob);
  poleBack(ctx, -6.4, -8, -8, -42, IRON); flag(ctx, -7.8, -42, k, () => skullBadge(ctx, GLOW), AZ_D, 1, 1);
  // what burns where his head was
  const f = (i) => Math.sin(time * 9 + seed + i * 2.1) * 1.3;
  aFill(ctx, [-4.4, -20, -5.4, -25 + f(0), -2.6, -24, -1.6, -31 + f(1), 1.2, -26, 3.6, -33.6 + f(2), 4, -26, 6.4, -27 + f(3), 5, -20], GLOW, 1.4); flat(ctx, [-2, -20, -1.6, -24, 0.6, -23, 2.4, -27.6 + f(2), 3, -20], '#e6fff1');
  const t = [-7.8, -17.4, -5.6, -20.6, 5.8, -20.6, 8, -17.2, 6, -8, -5.8, -8]; aFill(ctx, t, SABLE, 1.8); aHatch(ctx, t, -2, 1.5, 0.5); aFill(ctx, [2, -18.8, 5.8, -17.2, 4.6, -11, 2, -11], SABLE_L, 0);
  aFill(ctx, [-4, -22.4, 4.8, -22.4, 5.8, -19.4, -5, -19.4], IRON, 1.3);
  aFill(ctx, [-6.2, -10, 6.4, -10, 7.4 + lag * 0.4, -3, 3, -5, 0.6, -2.4, -2.6, -5, -7 + lag * 0.4, -3], AZ, 1.4); seg(ctx, -6, -9.6, 6.2, -9.6, 2, IRON, 'butt');
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-6, -17); ctx.rotate(b.a); aSlash(ctx, 27, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7, 0, 3.4, SABLE);
  ctx.save(); ctx.translate(7, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aFill(ctx, [1, -2.3, 17, -1.8, 21, 0, 17, 1.8, 1, 2.3], '#ccd3d3', 1.4); seg(ctx, 3, 0, 16, 0, 1, '#4fae82', 'butt'); aFill(ctx, [-0.4, -5, 2, -5, 2, 5, -0.4, 5], IRON, 1.1); ctx.restore(); disc(ctx, 7, 0, 2.4, SABLE_D); ctx.restore();
  aFill(ctx, [-10.6, -15.6, -9.6, -20, -5.6, -21.8, -2.4, -19, -3, -15.4], SABLE, 1.5);
  // his head, held out to see with
  const o = isAtk ? Math.sin(phase * Math.PI) : 0, hx = 10.4 + o * 3, hy = -11 - o * 6 + lag * 0.3;
  arm(ctx, 6, -17, 10.6, -13.4, hx - 2, hy + 4.6, 3.2, SABLE, SABLE_D);
  ctx.save(); ctx.translate(hx, hy - 1.4); skull(ctx, 0, 0, 0.98, BONE, { gape: o * 1.6 }); crown(ctx, -0.6, -6.4, 0.86, GOLD, GLOW); ctx.restore();
  ctx.restore();
}
// GRAVEDIGGER: the dead man who sees to the walls.
function gravedigger(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), c = BONE;
  boneLegs(ctx, k, c); ctx.save(); ctx.translate(0, bob - 3.4);
  ctx.save(); ctx.translate(-6.4, -13); ctx.rotate(-0.16); aFill(ctx, [-4, 9, -5.4, -7, -2.6, -11.6, 2.6, -11.6, 5, -7, 4, 9], '#8a6238', 1.6); seg(ctx, 0, -9, 0, 6, 1.1, '#4d3418', 'butt'); seg(ctx, -3, -5, 3, -5, 1.1, '#4d3418', 'butt'); ctx.restore();
  const p = pole(isAtk, phase, 0.48, [10, -11 + stride * 0.5, -1.45], [0, -18, -2.3], [9, -9, 0.7]), a = along(p, 3), b = along(p, -5);
  arm(ctx, 3.4, -16.8, 7.6, -14, a[0], a[1], 2, c, c); ribs(ctx, c);
  aFill(ctx, [-4.4, -9.6, 4.6, -9.6, 5.2 + lag * 0.4, -1, -4.8 + lag * 0.4, -1], AZ_OLD, 1.4);
  ctx.save(); ctx.translate(0.8, -23.4); skull(ctx, 0, 0, 0.84, c, {}); aFill(ctx, [-8.4, -3.4, 8.6, -4.4, 8.6, -2.6, -8.2, -1.6], SABLE, 1.3); aFill(ctx, [-4.8, -3.6, -4.4, -10.6, 4, -11, 4.8, -4.2], SABLE, 1.4); seg(ctx, -4.6, -5, 4.6, -5.4, 1.6, AZ, 'butt'); ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 22, -1, 0.1, p.slash); aLimb(ctx, -10, 0, 13, 0, 1.5, WOOD); aFill(ctx, [12, -3.8, 18, -4, 21.6, 0, 18, 4, 12, 3.8], IRON, 1.4); ctx.restore();
  disc(ctx, a[0], a[1], 1.7, c); arm(ctx, -3.8, -17, -5, -12.4, mix(b[0], -2, isAtk ? 0 : 0.5), b[1], 2, c, c);
  ctx.restore();
}

// ============================================================== DWARFS
const wing = (ctx, x, y, s, col) => aFill(ctx, [x, y, x - s * 2, y - 5, x - s * 7, y - 11, x - s * 3.4, y - 9, x - s * 5, y - 14, x - s * 0.6, y - 9.4, x + s * 1.6, y - 3], col, 1.3);
// 3. THE KEYWARDEN: nobody comes in. That is the whole job.
function keywarden(ctx, k) {
  const { isAtk, phase } = k, g = gait(k), stride = g.stride * 0.8, { bob, lag } = g;
  cloak(ctx, lag, -13, AZ, BRASS, -13); hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  poleBack(ctx, -5, -5, -7, -35, BRASS); flag(ctx, -6.8, -35, k, () => anvilBadge(ctx));
  const p = pole(isAtk, phase, 0.48, [12, -8 + stride * 0.4, -1.45], [0, -14, -2.4], [10, -8, 0.4]), a = along(p, 3), b = along(p, -4);
  arm(ctx, 4.4, -9.8, 8, -9, a[0], a[1], 3, PINE, SKIN);
  if (!isAtk) arm(ctx, -4.8, -9.6, -7.6, -6.4, -7 - stride * 1.6, -2.8, 3, PINE, SKIN);
  coat(ctx, PINE, 6.6, AZ);
  head(ctx, 0, -15.4, WHITE, 'long', () => { wing(ctx, -4, -4, 1, CREAM); dome(ctx, BRASS, COPPER, COPPER); wing(ctx, 1.4, -5, -0.8, CREAM); }, null, () => { aFill(ctx, [0.6, 11, 6, 11, 5, 15.6, 3, 13.6, 1.6, 15], WHITE, 1.2); aFill(ctx, [0.8, 9.4, 6, 9.4, 6, 11.4, 0.8, 11.4], BRASS, 0.9); });
  // the key of the hold: ring below, two great teeth above
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 26, -1, 0.1, p.slash);
  ctx.beginPath(); ctx.arc(-10, 0, 3.6, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = BRASS; ctx.lineWidth = 2.4; ctx.stroke();
  aLimb(ctx, -6, 0, 22, 0, 2.4, BRASS); aFill(ctx, [11, 1, 11, 9, 14.4, 9, 14.4, 5.4, 16.6, 5.4, 16.6, 10.4, 21.4, 10.4, 21.4, 1], BRASS, 1.5); disc(ctx, 23, 0, 2.6, COPPER, 1.2); ctx.restore();
  disc(ctx, a[0], a[1], 2, SKIN); if (isAtk) arm(ctx, -4.6, -9.8, -6.4, -6.2, b[0], b[1], 3, PINE, SKIN);
  ctx.restore();
}
// 4. THE BOILER THANE: the arm is steam, the temper is his own.
function boilerThane(ctx, k) {
  const { isAtk, phase, time, seed } = k, g = gait(k), stride = g.stride * 0.8, { bob, lag } = g;
  hBoots(ctx, stride, COPPER_D); ctx.save(); ctx.translate(0, bob);
  // boiler and chimney on his back
  for (let i = 0; i < 3; i++) { const q = (time * 0.6 + i / 3 + seed * 0.1) % 1; ctx.globalAlpha = 1 - q; disc(ctx, -11.4 - q * 6, -30.6 - q * 13, 2 + q * 3.4, '#f3eee0', 1); } ctx.globalAlpha = 1;
  aFill(ctx, [-13.4, -20, -13.4, -29, -14.4, -29, -14.4, -31, -8.4, -31, -8.4, -29, -9.4, -29, -9.4, -20], '#4a4643', 1.4);
  const bo = [-15.4, -6, -16, -17, -13, -21, -6, -21, -3, -17, -3, -6]; aFill(ctx, bo, COPPER, 1.8); aHatch(ctx, bo, -9, 1.6, 0.45); for (const y of [-17.4, -8.6]) seg(ctx, -15.4, y, -3.4, y, 1.7, BRASS, 'butt'); aFill(ctx, [-12.6, -14.8, -7.4, -14.8, -7.4, -10.8, -12.6, -10.8], '#ff9a3c', 1.2);
  aLimb(ctx, -3.6, -18, -4.4, -38, 1.4, IRON); aFill(ctx, [-6.2, -38, -4.4, -42.6, -2.6, -38], BRASS, 1); flag(ctx, -4.4, -38, k, () => anvilBadge(ctx), AZ, -1);
  coat(ctx, AZ, 6.4, BRASS);
  arm(ctx, -4.6, -9.8, -7, -6.6, -4.4 - stride * 1.6, -3.4, 2.8, AZ, SKIN);
  head(ctx, 0, -15.4, GINGER, 'braids', () => { dome(ctx, COPPER, BRASS, BRASS); disc(ctx, 3.6, -4.4, 2.6, BRASS, 1.1); disc(ctx, 3.8, -4.4, 1.3, '#ffcf5e', 0.5); });
  // the steam arm
  const w = 0.48 * 0.6, d = !isAtk ? 0 : phase < w ? -phase / w * 0.7 : phase < 0.53 ? mix(-0.7, 1, (phase - w) / (0.53 - w)) : mix(1, 0, (phase - 0.56) / 0.36);
  const fx = 11.4 + d * 10 + lag * 0.2, fy = mix(-6, -11, Math.min(1, Math.abs(d) * 1.4));
  aLimb(ctx, 3.6, -10.4, 8 + d * 3, -9 - Math.max(0, -d) * 3, 3.4, COPPER_D); aLimb(ctx, 8 + d * 3, -9 - Math.max(0, -d) * 3, fx, fy, 2.6, '#c9ced2'); disc(ctx, 8 + d * 3, -9 - Math.max(0, -d) * 3, 2.6, BRASS, 1.2);
  ctx.save(); ctx.translate(fx, fy); aFill(ctx, [-3.4, -5.4, 5, -6, 8.4, -3.4, 8.4, 4, 5, 6.2, -3.4, 5.4], COPPER, 1.8); for (const y of [-2.2, 1.4]) seg(ctx, 3, y, 8, y, 1.2, A_INK, 'butt'); aFill(ctx, [-4.6, -5.6, -1.8, -5.6, -1.8, 5.6, -4.6, 5.6], BRASS, 1.2); rune(ctx, 1, 0, 2.6, 0, 1); ctx.restore();
  if (isAtk && phase > 0.5 && phase < 0.8) { ctx.globalAlpha = (0.8 - phase) / 0.3; for (const [x, y, r] of [[-2, -11, 3], [2, -13, 2.4]]) disc(ctx, fx + x - 6, fy + y + 4, r, '#f3eee0', 1); ctx.globalAlpha = 1; }
  ctx.restore();
}
// HOLD MASON: a course of stone on his back, and the hammer to set it.
function holdMason(ctx, k) {
  const { isAtk, phase } = k, g = gait(k), stride = g.stride * 0.8, { bob, lag } = g;
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  ctx.save(); ctx.translate(-9, -11); ctx.rotate(-0.12); for (const [x, y, w] of [[-4.6, 1, 9], [-4, -5, 8.6], [-3, -11, 7]]) { const s = [x, y, x + w, y, x + w, y + 6, x, y + 6]; aFill(ctx, s, STONE, 1.5); aHatch(ctx, s, x + 3.4, 1.4, 0.4); } seg(ctx, 0, -12, 0, 7.6, 1.6, LEATHER, 'butt'); ctx.restore();
  coat(ctx, AZ, 6, CREAM); aFill(ctx, [-1, -9.6, 5.6, -9.6, 6, -2.4, -1, -2.4], LEATHER, 1.1);
  head(ctx, 0, -14.8, '#8f5426', 'square', () => { const h = [-6, 1.6, -6.4, -3, -4.4, -6.8, 0.8, -7.8, 5, -5.8, 6, -3.2, -1.8, -3, -2.8, 1.6]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -2, 1.4, 0.4); disc(ctx, 3.8, -5, 1.9, '#ffb53d', 1.1); });
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 1.5 + stride * 0.2, slash: 0 };
  ctx.save(); ctx.translate(4, -9.8); ctx.rotate(isAtk ? b.a : 0.7); aSlash(ctx, 17, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 5, 0, 2.8, AZ); ctx.save(); ctx.translate(5, 0); ctx.rotate(isAtk ? 0 : -1.9); aLimb(ctx, -2, 0, 8, 0, 1.6, WOOD); aFill(ctx, [6, -4.4, 11.4, -4.4, 11.4, 4.4, 6, 4.4], '#8d939b', 1.4); ctx.restore(); disc(ctx, 5, 0, 1.9, SKIN); ctx.restore();
  ctx.restore();
}

// ============================================================== LILY
function maidenFace(ctx) { aFill(ctx, [-4.6, -2, -3.2, -5.6, 4, -5.6, 5.4, -1, 6.6, 1.4, 5.2, 2.4, 4.4, 5, -1.6, 5.2, -4.4, 2.4], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(2.6, -1.4, 1.6, 2.4); seg(ctx, 1.8, -2.9, 5, -2.6, 1, '#a8762c', 'butt'); }
// 5. THE LADY MARSHAL: the king rode out to be a hero. She stayed and won the war.
function ladyMarshal(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -18, AZ, GOLD, -16); hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob);
  const lift = isAtk ? Math.sin(phase * Math.PI) * 2.4 : 0;
  aLimb(ctx, 13, -1 - bob, 13, -40 - lift, 1.5, WOOD); aFill(ctx, [11, -40 - lift, 13, -45.6 - lift, 15, -40 - lift], GOLD, 1.1); flag(ctx, 13, -40 - lift, k, () => lily(ctx, 0, 0, 4.4, GOLD, 0.7), AZ, -1);
  arm(ctx, 4, -14.4, 8.4, -11.4, 13, -12.4 - lift, 2.8, STEEL_L, STEEL);
  aFill(ctx, [-4.8, -9.6, 5, -9.6, 7.4 + lag * 0.4, -2, 1, -1.2, -6.6 + lag * 0.4, -2], CREAM, 1.6); flat(ctx, [0.8, -9, 4.4, -9, 6.4 + lag * 0.4, -2.6, 1.4, -2], AZ);
  const t = [-5.4, -14.8, -3.8, -17, 4, -17, 5.6, -14.6, 4.6, -9, -4.4, -9]; aFill(ctx, t, STEEL_L, 1.6); aHatch(ctx, t, -1.6, 1.4, 0.4); lily(ctx, 1, -12.8, 2.6, GOLD, 0.6); seg(ctx, -4.8, -9, 5, -9, 2, GOLD, 'butt');
  ctx.save(); ctx.translate(0.4, -21.4);
  const h = [-1, -6.4, -5.6, -4.6, -7.4, 1, -10 - lag * 0.6, 8, -7.6 - lag, 14.6, -4.6 - lag * 0.6, 12, -3.4, 6, -2, 2]; aFill(ctx, h, HAIR, 1.5); aHatch(ctx, h, -5, 1.6, 0.4);
  maidenFace(ctx); aFill(ctx, [-5, 0.4, -5.4, -4.6, -2, -7.6, 3, -7.4, 5.4, -4.4, 0.4, -4.6, -2.4, -1.6], HAIR, 1.3); ctx.rotate(-0.06); crown(ctx, 0, -5.6, 0.92, GOLD, '#c23a30'); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  ctx.save(); ctx.translate(-4.2, -14.4); ctx.rotate(b.a); aSlash(ctx, 25, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.4, 0, 2.8, STEEL_L);
  ctx.save(); ctx.translate(6.4, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aFill(ctx, [1, -1.8, 15.6, -1.4, 19, 0, 15.6, 1.4, 1, 1.8], '#eef2f4', 1.3); aFill(ctx, [-0.4, -4.6, 1.8, -4.6, 1.8, 4.6, -0.4, 4.6], GOLD, 1.1); ctx.restore(); disc(ctx, 6.4, 0, 2, STEEL); ctx.restore();
  aFill(ctx, [-7.4, -13, -7, -16.6, -3.6, -17.8, -1.4, -15.4, -2.4, -12.6], STEEL_L, 1.3);
  ctx.restore();
}
// 6. THE SWAN KNIGHT: he swore not to move from this spot. The swan was his own idea.
function swanKnight(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  cloak(ctx, lag, -18, CREAM, AZ, -15); hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob);
  poleBack(ctx, -6, -8, -8.4, -39, GOLD); flag(ctx, -8.2, -39, k, () => lily(ctx, 0, 0, 4.4, GOLD, 0.7));
  const b = isAtk ? lowSwing(phase, 1.95) : { a: 1.95 + stride * 0.18, slash: 0 };
  const t = [-7, -15, -5, -18, 5, -18, 6.8, -15, 7.6 + lag * 0.3, -2.4, 0.6, -3.4, 0, -1.8, -7.6 + lag * 0.3, -2.4]; aFill(ctx, t, AZ, 1.7); flat(ctx, [0.6, -17.4, 4.6, -17.4, 6.2, -14.8, 6.8 + lag * 0.3, -3, 1, -3.8], CREAM); aHatch(ctx, t, -2.6, 1.5, 0.45); aFill(ctx, [-7, -9.8, 6.8, -9.8, 7, -7.4, -7.2, -7.4], GOLD, 1.1);
  greatHelm(ctx, 0.4, -22.6, () => {
    // a swan, wings up, sitting on his head
    const f = Math.sin(k.time * 3) * 0.6 + lag * 0.4;
    aFill(ctx, [-3, -9, -8, -12, -12, -20 + f, -7.6, -17.4 + f, -8, -23.4 + f, -4, -18.6 + f, -2.8, -24 + f, 0, -16, 1, -10], WHITE, 1.4); seg(ctx, -7, -14.6, -4.6, -17.4 + f, 0.9, '#9aa3ab'); seg(ctx, -4.4, -12.6, -2.4, -17 + f, 0.9, '#9aa3ab');
    aFill(ctx, [-5, -7.4, -4, -12, 1, -13, 4, -12, 3.4, -16, 2, -19.6, 3.4, -22.6, 6.6, -23, 8, -20.8, 6, -19.4, 7.4, -15.4, 6.6, -10.4, 4, -7.4], WHITE, 1.5); aFill(ctx, [7.4, -21.8, 11.6, -20, 7.6, -19.4], '#e8862c', 1); ctx.fillStyle = A_INK; ctx.fillRect(5.4, -21.6, 1.3, 1.3);
    aFill(ctx, [-6, -9.6, 5.6, -9.6, 5.6, -7, -6, -7], GOLD, 1.1);
  }, STEEL_L);
  ctx.save(); ctx.translate(-5, -15); ctx.rotate(b.a); aSlash(ctx, 25, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.6, 0, 3, STEEL_L);
  ctx.save(); ctx.translate(6.6, 0); ctx.rotate(isAtk ? mix(0.5, 0, phase / 0.3) : 0.5); aLimb(ctx, -3, 0, 13, 0, 1.8, WOOD); aFill(ctx, [12, -5.6, 17.4, -5.6, 18.6, 0, 17.4, 5.6, 12, 5.6], STEEL, 1.5); aFill(ctx, [13.6, -5.8, 15.6, -5.8, 15.6, 5.8, 13.6, 5.8], GOLD, 0.9); ctx.restore(); disc(ctx, 6.6, 0, 2.1, STEEL); ctx.restore();
  const x = 8.6 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0); ctx.translate(x, lag * 0.2 - 0.4);
  aFill(ctx, [-5.6, -17.4, 5.6, -17.4, 5.6, -9.6, 0, -1.6, -5.6, -9.6], AZ, 1.8); lily(ctx, 0, -11.2, 4.6, GOLD, 0.7);
  ctx.restore();
}
// CATHEDRAL MASON: a pair of compasses on his back, and an opinion about your arches.
function cathedralMason(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride, LEATHER); ctx.save(); ctx.translate(0, bob);
  aLimb(ctx, -7, -29, -12.6, -7, 1.6, GOLD); aLimb(ctx, -7, -29, -2.4, -8, 1.6, GOLD); disc(ctx, -7, -29, 2.4, GOLD, 1.2); seg(ctx, -10.6, -16, -3.8, -16, 1.4, A_INK, 'butt');
  const t = [-5.8, -14.8, -4.2, -16.8, 4.2, -16.8, 5.8, -14.8, 6.4, -3.2, -6.4, -3.2]; aFill(ctx, t, AZ, 1.6); aHatch(ctx, t, -2, 1.5, 0.45); aFill(ctx, [-1.4, -14, 5, -14, 5.8, -3.8, -1.8, -3.8], CREAM, 1.2); seg(ctx, -5.8, -9, 5.8, -9, 1.8, LEATHER, 'butt');
  ctx.save(); ctx.translate(0.2, -21); maidenFace(ctx); aFill(ctx, [-0.6, 3, 5.6, 2.6, 5, 7, 2, 8, -1.4, 5.4], '#8a8378', 1.2); aFill(ctx, [-6.2, -1, -6.4, -5.6, -3, -9.4, 4.4, -9.4, 6.4, -5.6, 5.8, -3.4, -2, -3.6, -3, -0.6], CREAM, 1.5); seg(ctx, -5.6, -4.6, 5.8, -4.9, 1.8, AZ, 'butt'); ctx.restore();
  const b = isAtk ? lowSwing(phase, 1.9) : { a: 0.8 + stride * 0.1, slash: 0 };
  arm(ctx, -4, -13.8, -4.4, -9.6, 3, -8, 2.7, AZ, SKIN); aFill(ctx, [3, -12, 11.4, -12, 11.4, -5.6, 3, -5.6], '#e7e1cf', 1.5); seg(ctx, 5, -9, 9.4, -9, 0.9, '#a8a08a', 'butt');
  ctx.save(); ctx.translate(3.6, -14); ctx.rotate(isAtk ? b.a : -0.5); aSlash(ctx, 18, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 5.6, 0, 2.7, AZ); ctx.save(); ctx.translate(5.6, 0); ctx.rotate(isAtk ? 0 : -0.9); aLimb(ctx, -2, 0, 7, 0, 1.5, WOOD); aFill(ctx, [6, -3.6, 11.4, -4.2, 11.4, 4.2, 6, 3.6], '#a87845', 1.4); ctx.restore(); disc(ctx, 5.6, 0, 1.8, SKIN); ctx.restore();
  ctx.restore();
}

const ARMIES = [
  { name: 'The Undead Host', bosses: [
    { id: 'cp_late', name: '1. The Late King', paint: lateKing, scale: 1.2, say: 'He was king of this castle once. He died, he was buried, and he came back up to see what all the noise was. Nobody has told him.', note: 'The clearest Commander of the two: the king you know, gone to bone, under a gold crown and a rag of the same blue flag.' },
    { id: 'cp_headless', name: '2. The Headless Marshal', paint: headless, scale: 1.16, say: 'He lost his head in the last war and found it again. He holds it out in front of him, to see better.', note: 'The most striking shape: nobody else in the game burns where his head should be. Darker, and a little like the Dread Rider\'s armour.' },
  ], men: ['undead_skeleton', 'undead_archer', 'undead_swordsman', 'undead_zombie', 'undead_wraith', 'undead_skeleton', 'cp_grave', 'undead_archer'],
  troops: [
    ['undead_zombie', 'Plague Zombie', 30, 'Slow, soft and cheap. An enemy he kills gets up again on your side.'],
    ['undead_skeleton', 'Skeleton Spearman', 45, 'Long reach. The first time he falls, his bones knit again after a few seconds at half health.'],
    ['undead_archer', 'Barrow Bowman', 55, 'His arrows chill: whoever is hit strikes more slowly.'],
    ['undead_swordsman', 'Skeleton Swordsman', 60, 'Shield against arrows. Gets up once, like the Spearman.'],
    ['undead_wraith', 'Shroud Reaper', 110, 'Arrows pass through him. His scythe hits three and heals him.'],
    ['undead_rider', 'Dread Rider', 140, 'Courtyard only. The first blow after a gallop hits 2.4 times as hard.'],
    ['undead_hulk', 'Charnel Hulk', 270, 'Courtyard only. Cleaves two. When he falls, three of your zombies crawl out.'],
    ['cp_grave', 'Gravedigger (new)', 145, 'Your builder: closes breaches with coffin wood and mends walls.'],
  ] },
  { name: 'The Grudge Hold', bosses: [
    { id: 'cp_key', name: '3. The Keywarden', paint: keywarden, scale: 1.32, say: 'Nobody comes in. That is the whole job. He has had the key for two hundred years and has never once used it to open anything.', note: 'He hits people with the key. Winged brass helmet and white beard: a commander at first glance, and the joke fits a defender.' },
    { id: 'cp_boiler', name: '4. The Boiler Thane', paint: boilerThane, scale: 1.3, say: 'The arm is steam. The temper is his own.', note: 'A smoking chimney over the crowd makes him very easy to find. He punches instead of swinging, so he looks like no other Commander.' },
  ], men: ['dwarf_warrior', 'dwarf_gunner', 'dwarf_hammer', 'dwarf_warrior', 'dwarf_berserker', 'dwarf_gunner', 'cp_hold', 'dwarf_hammer'],
  troops: [
    ['dwarf_warrior', 'Hold Warrior', 50, 'Your line: slow, and very hard to kill.'],
    ['dwarf_berserker', 'Oathless Berserker', 65, 'No armour. Strikes faster the more he is hurt, up to twice as fast.'],
    ['dwarf_gunner', 'Handgunner', 80, 'One heavy shot that ignores armour, then a long reload. Shorter reach than a bow.'],
    ['dwarf_miner', 'Powder Miner', 90, 'Drops small kegs from the wall on whoever crowds below it.'],
    ['dwarf_hammer', 'Hammer Guard', 105, 'Plate armour. Every third blow throws its man back.'],
    ['dwarf_ancestor', 'Stone Ancestor', 300, 'Courtyard only. Hardly feels arrows, cleaves two, breaks engines.'],
    ['cp_hold', 'Hold Mason (new)', 160, 'Your builder: the fastest at mending stone, the slowest on his feet.'],
  ] },
  { name: 'The Lily Kingdom', bosses: [
    { id: 'cp_lady', name: '5. The Lady Marshal', paint: ladyMarshal, scale: 1.22, say: 'The king rode out to be a hero. She stayed behind and won the war.', note: 'Crown, long fair hair and a blue cloak: the closest in shape to the king you play now, so you will find her on the field the same way.' },
    { id: 'cp_swan', name: '6. The Swan Knight', paint: swanKnight, scale: 1.18, say: 'He swore an oath not to be moved from this spot. The swan was his own idea.', note: 'The funniest, and the tallest outline: the white swan shows over any crowd. In the melee he is closer to an ordinary Knight of the Lily.' },
  ], men: ['lily_footman', 'lily_bowman', 'lily_knight', 'lily_peasant', 'lily_maiden', 'lily_footman', 'cp_cathedral', 'lily_bowman'],
  troops: [
    ['lily_peasant', 'Peasant Mob', 20, 'The cheapest body on a wall. Braver in a crowd.'],
    ['lily_footman', 'Man-at-Arms', 40, 'Your line, with a big shield against arrows.'],
    ['lily_bowman', 'Village Bowman', 45, 'A cheaper, frailer Longbowman.'],
    ['lily_knight', 'Knight of the Lily', 85, 'Armoured heavy foot with a longsword.'],
    ['lily_maiden', 'Maiden of the Lake', 90, 'Unarmed. Every 8 seconds she shields everyone near her from the next blows.'],
    ['lily_tourney', 'Tourney Knight', 135, 'Courtyard only. The first blow after a gallop hits 2.4 times as hard.'],
    ['cp_cathedral', 'Cathedral Mason (new)', 150, 'Your builder: like the Castle Mason, and better at mending the Keep.'],
  ] },
];
const reg = (id, name, paint, scale, boss) => registerWoodcutUnit(id, { meta: { id, name, faction: 'defender', hitPhase: 0.48, baseScale: scale, barY: -58, barW: 30 }, paint, shadow: boss ? [11, 5] : [8.5, 4.2], reach: [22, -10], wide: true, box: { w: 150, h: 124, ax: 70, ay: 100 } });
for (const a of ARMIES) for (const b of a.bosses) reg(b.id, b.name, b.paint, b.scale, true);
reg('cp_grave', 'Gravedigger', gravedigger, 1); reg('cp_hold', 'Hold Mason', holdMason, 1); reg('cp_cathedral', 'Cathedral Mason', cathedralMason, 1);

const W = 914, H = 330, GAME = 1.5, list = document.getElementById('list'), rows = [], icons = []; // (game size in a 1920 px wide window)
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; return c; };
for (const a of ARMIES) {
  const h = document.createElement('h2'); h.className = 'army'; h.textContent = a.name; list.append(h);
  for (const b of a.bosses) {
    const art = document.createElement('article'), txt = document.createElement('div'), cv = canvas(W, H);
    txt.innerHTML = `<h2>${b.name}</h2><p>${b.say}</p><p class="note">${b.note}</p>`;
    art.append(txt, cv); list.append(art); rows.push({ b, men: a.men, cx: cv.getContext('2d') });
  }
  const t = document.createElement('table'); t.className = 'troops';
  t.innerHTML = '<tr><th></th><th>Garrison</th><th>Gold</th><th>What it does for you</th></tr>';
  for (const [type, name, cost, say] of a.troops) { const r = document.createElement('tr'), cv = canvas(74, 66), c = document.createElement('td'); c.append(cv); r.append(c); r.insertAdjacentHTML('beforeend', `<td>${name}</td><td>${cost}</td><td>${say}</td>`); t.append(r); icons.push({ type, cx: cv.getContext('2d') }); }
  list.append(t);
}
const SPOTS = [[-58, -14], [-84, 12], [42, -20], [-34, 26], [74, 8], [40, 30], [-14, -34], [14, 40]];
const still = new URLSearchParams(location.search).get('t');
const FACE = { cp_late: [38, 92], cp_headless: [28, 78], cp_key: [38, 80], cp_boiler: [44, 80], cp_lady: [40, 88], cp_swan: [40, 104] };
const BIG = { lily_knight: 0.82, cp_grave: 0.86, undead_wraith: 0.84, dwarf_hammer: 0.88, cp_cathedral: 0.92, undead_skeleton: 0.9, undead_hulk: 0.56, undead_rider: 0.6, dwarf_ancestor: 0.58, lily_tourney: 0.6 };
function draw(ms) {
  const t = still !== null ? +still : ms / 1000;
  for (const { type, cx } of icons) { cx.setTransform(2, 0, 0, 2, 0, 0); cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 74, 66); cx.translate(35, 59); const s = 1.55 * (BIG[type] || 1); cx.scale(s, s); drawAnyUnit(cx, type, 0, 0, { state: 'idle', facing: 1, time: t, seed: 1, scale: 1.0001 }); }
  for (const { b, men, cx } of rows) {
    cx.setTransform(2, 0, 0, 2, 0, 0); cx.fillStyle = '#d9c896'; cx.fillRect(0, 0, 560, H);
    const at = (type, x, y, s, o) => { cx.save(); cx.translate(x, y); cx.scale(s, s); drawAnyUnit(cx, type, 0, 0, { facing: 1, time: t, seed: 1, ...o }); cx.restore(); };
    const s = 3.05 / b.scale;
    at(b.id, 108, 280, s, { state: 'idle', scale: b.scale }); at(b.id, 284, 280, s, { state: 'walk', phase: (t * 0.9) % 1, scale: b.scale }); at(b.id, 446, 280, s, { state: 'attack', phase: (t / 1.1) % 1, scale: b.scale });
    cx.fillStyle = '#bfa97c'; cx.fillRect(566, 0, 348, H);
    cx.save(); cx.beginPath(); cx.rect(566, 0, 348, H); cx.clip(); cx.translate(712, 114); cx.scale(GAME, GAME);
    cx.strokeStyle = 'rgba(255, 214, 90, .7)'; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(0, 4, 62, 0, 7); cx.stroke();
    for (const u of [...SPOTS.map(([x, y], i) => ({ type: men[i], x, y, i })), { type: b.id, x: 0, y: 4, i: 1 }].sort((p, q) => p.y - q.y)) drawAnyUnit(cx, u.type, u.x, u.y, { state: 'idle', facing: u.x > 20 ? 1 : -1, time: t, seed: u.i, scale: 1 });
    cx.restore();
    cx.save(); cx.translate(582, 232); cx.fillStyle = '#2c4a63'; cx.fillRect(0, 0, 84, 84); cx.save(); cx.beginPath(); cx.rect(0, 0, 84, 84); cx.clip();
    cx.translate(...FACE[b.id]); cx.scale(1.75, 1.75); drawAnyUnit(cx, b.id, 0, 0, { state: 'idle', time: 0.6, seed: 3, scale: b.scale }); cx.restore(); cx.strokeStyle = '#17110a'; cx.lineWidth = 3; cx.strokeRect(0, 0, 84, 84); cx.restore();
    cx.save(); cx.translate(750, 306); cx.scale(GAME, GAME); drawAnyUnit(cx, 'defender_commander', 0, 0, { state: 'idle', facing: 1, time: t, seed: 1, scale: 1 }); drawAnyUnit(cx, b.id, 58, 0, { state: 'idle', facing: 1, time: t, seed: 1, scale: 1 }); cx.restore();
  }
  if (still === null) requestAnimationFrame(draw); else document.title = 'ready';
}
document.fonts.ready.then(() => requestAnimationFrame(draw));
