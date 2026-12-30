// js/garrisonArt.js
// The garrison and its Commander: bright azure with white and gold trim, the castle's tower as their
// badge. One idea per man, small bodies, a few large shapes, faces open, weapons low at rest.
// Painter contract as in js/woodcutArt.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const AZ = '#3b74c4', AZ_D = '#28549a', WHITE = '#f8f3e4', GOLD = '#ecbd3f', LEATHER = '#6b4a2a', WOOD = '#8a5f35', HOT = '#f2902c', MAIL = '#9aa1a8', NIGHT = '#17131a';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, hit, low = 1.95) => (phase < hit + 0.08 ? blow(phase, hit, low, -2.2 + TAU, 0.15 + TAU) : blow(phase, hit, low, -2.2, 0.15));

/** The badge: a castle tower, about 2s tall. */
function keep(ctx, x, y, s, col, lw = 0.7) {
  aFill(ctx, [-0.72, 1, -0.6, -0.2, -0.95, -0.35, -0.95, -1, -0.5, -1, -0.5, -0.66, -0.22, -0.66, -0.22, -1, 0.22, -1, 0.22, -0.66, 0.5, -0.66, 0.5, -1, 0.95, -1, 0.95, -0.35, 0.6, -0.2, 0.72, 1].map((v, i) => (i % 2 ? y : x) + v * s), col, lw);
}
/** Azure tunic with a white hem and one belt. */
function tunic(ctx, w = 5.6, belt = LEATHER, col = AZ, hem = WHITE) {
  const t = [-w, -14.6, -w + 1.6, -16.6, w - 1.6, -16.6, w - 0.2, -14.6, w + 0.4, -3, -w - 0.6, -3];
  aFill(ctx, t, col, 1.6); flat(ctx, [-w - 0.1, -5.4, w, -5.4, w + 0.1, -3.7, -w - 0.2, -3.7], hem); aHatch(ctx, t, -1.8, 1.5, 0.4);
  aFill(ctx, [-w - 0.1, -9.4, w, -9.4, w + 0.1, -7.2, -w - 0.2, -7.2], belt, 1);
}
function man(ctx, x, y, hat, beard, back) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7.2, 1.6, 5.9, 2.6, 5.4, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4);
  if (beard) beard();
  ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.5, 2.2); hat(); ctx.restore();
}
const sword = (ctx, L, w = 1.9) => { aFill(ctx, [1, -w, L - 3.4, -w * 0.9, L, 0, L - 3.4, w * 0.9, 1, w], STEEL_L, 1.3); aLimb(ctx, -3, 0, 0, 0, 1.3, LEATHER); aFill(ctx, [-0.4, -4.2, 1.6, -4.2, 1.6, 4.2, -0.4, 4.2], GOLD, 1); };

// SHIELDBEARER: the living wall. A shield from chin to boots, azure and gold chevron, white rim.
function shieldman(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const b = isAtk ? lowSwing(phase, 0.5) : { a: 1.95 + stride * 0.2, slash: 0 };
  ctx.save(); ctx.translate(-4, -13.8); ctx.rotate(b.a); aSlash(ctx, 20, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6, 0, 2.7, AZ);
  ctx.save(); ctx.translate(6, 0); ctx.rotate(isAtk ? 0 : 0.5); sword(ctx, 13.4); ctx.restore(); disc(ctx, 6, 0, 1.8, SKIN); ctx.restore();
  tunic(ctx);
  man(ctx, 0, -21.6, () => { // round helm, mail at the neck
    aFill(ctx, [-6.4, -2, -1.4, -2, -1.6, 5.8, -6.6, 5.4], '#8b929a', 1.2);
    const h = [-6.8, -1.4, -6, -5.4, -2.6, -8.6, 1.8, -8.8, 5.4, -5.8, 6.4, -1.8]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -1.8, 1.4, 0.45);
    aFill(ctx, [-7, -3, 6.6, -3.4, 6.8, -1.2, -7, -0.8], GOLD, 1);
  });
  const x = 7.4 + (isAtk ? Math.sin(phase * Math.PI) * 2 : 0); ctx.translate(x, lag * 0.2);
  const s = [-6.4, -15.4, -4.4, -18, 0, -19, 4.4, -18, 6.4, -15.4, 6.2, -6, 3.6, -1.4, 0, 0.8, -3.6, -1.4, -6.2, -6]; aFill(ctx, s, WHITE, 1.8);
  const q = [-4.7, -14.7, -3.2, -16.4, 0, -17.2, 3.2, -16.4, 4.7, -14.7, 4.5, -6.4, 2.6, -2.8, 0, -1.2, -2.6, -2.8, -4.5, -6.4]; aFill(ctx, q, AZ, 0.8);
  aFill(ctx, [-4.6, -7.4, 0, -12.4, 4.6, -7.4, 4.3, -4.8, 3.6, -4, 0, -8.2, -3.6, -4, -4.3, -4.8], GOLD, 0.8);
  ctx.restore();
}
// LONGBOWMAN: a forester. Peaked cap with one long white feather, tall bow, arrows at the hip.
function archer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), nock = isAtk && phase < 0.65, dr = nock ? easeOutCubic(Math.min(1, phase / 0.45)) : 0;
  if (!k.layer) hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const gx = 13, gy = isAtk ? -13.6 : -11.6 + lag * 0.3, H = 18, bend = dr * 2.4, px = gx - 3.4 - dr * 10.6;
  shooter(k, () => {
  ctx.save(); ctx.translate(-5.6, -9.4); ctx.rotate(-0.55); for (const x of [-1.8, 1.2]) aFill(ctx, [x - 1.4, -3, x + 1.4, -3, x + 1.4, -9, x - 1.4, -9], WHITE, 1); aFill(ctx, [-3.2, -4, 3.2, -4, 2.4, 6, -2.4, 6], LEATHER, 1.3); ctx.restore();
  tunic(ctx, 5.4);
  }, () => {
  aLimb(ctx, 3.4, -13.4, gx - 1, gy, 2.6, AZ);
  seg(ctx, gx - 3.4 - bend, gy - H + dr, px, gy, 0.9, WHITE); seg(ctx, px, gy, gx - 3.4 - bend, gy + H - dr, 0.9, WHITE);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(gx - 3.6 - bend, gy - H + dr); ctx.quadraticCurveTo(gx + 4.8, gy, gx - 3.6 - bend, gy + H - dr); }, 2.2, '#b5783a');
  if (nock) { seg(ctx, px, gy, gx + 5, gy, 1.5, A_INK, 'butt'); aFill(ctx, [gx + 4, gy - 2.2, gx + 9, gy, gx + 4, gy + 2.2], STEEL_L, 0.9); } disc(ctx, gx, gy, 1.8, SKIN);
  }, () => {
  man(ctx, 0.2, -21, () => {
    aFill(ctx, [-3.4, -5.4, -7, -11 + lag * 0.4, -13.6, -14.4 + lag, -12, -8.6 + lag * 0.7, -6, -3.8], WHITE, 1.2); // feather
    const h = [-6.6, -1.6, -6.2, -5.4, -2.4, -9.6, 1.4, -9, 4.6, -5.6, 11.6, -2.6, 5, -2.6]; aFill(ctx, h, AZ, 1.6); aHatch(ctx, h, -2, 1.4, 0.4);
    aFill(ctx, [-7.2, -1, -6.6, -4.2, 4.4, -4.2, 11.8, -2.4, 4.6, -1.6], AZ_D, 1.1);
  }, null, () => aFill(ctx, [-5, -2, -6.2, 4, -3, 5, -2, -2], '#7a4a26', 1.1));
  }, () => {
  const hx = nock ? px : isAtk ? mix(-6, -4.2, (phase - 0.65) / 0.3) : -4.2 - stride * 2.6, hy = nock ? gy : isAtk ? mix(gy, -6.2, (phase - 0.65) / 0.3) : -6.2;
  arm(ctx, -3.8, -13.6, nock ? mix(-1, -7.4, dr) : -6, nock ? mix(-10, -15.4, dr) : -9.6, hx, hy, 2.6, AZ, SKIN);
  });
  ctx.restore();
}
// CROSSBOWMAN: the marksman. A flat-topped great helm with a gold cross, a long white war coat, a big crossbow with
// gold tips. Nothing of the Longbowman's: no brim, no feather, hardly any blue (tests/crossbow-proposals.html, number 11).
function xbow(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k);
  if (!k.layer) hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const loaded = !isAtk || phase < 0.35 || phase > 0.8, kick = isAtk && phase >= 0.35 && phase < 0.52 ? Math.sin(((phase - 0.35) / 0.17) * Math.PI) : 0, down = isAtk && phase > 0.52 ? Math.sin(Math.min(1, (phase - 0.52) / 0.42) * Math.PI) : 0, up = isAtk ? Math.min(1, phase / 0.12) * (1 - down) : 0;
  shooter(k, () => {
  const t = [-6, -14.6, -4.4, -16.8, 4.4, -16.8, 5.8, -14.6, 6.8, -1.8, 0.8, -3, -7.6 - lag * 0.4, -1.8]; aFill(ctx, t, WHITE, 1.6); aHatch(ctx, t, -2.6, 1.5, 0.35);
  flat(ctx, [-6.2, -6.4, 6, -6.4, 6.2, -3.9, -6.6, -3.9], AZ); aFill(ctx, [-6.1, -9.2, 6, -9.2, 6.1, -7, -6.2, -7], LEATHER, 1);
  for (const x of [-9.4, -7, -4.6]) { seg(ctx, x, -9, x - 1, -14, 2.4, A_INK); seg(ctx, x, -9, x - 1, -14, 1.1, GOLD, 'butt'); } aFill(ctx, [-11, -10.4, -3.4, -10.4, -3.8, -2.4, -10, -2.4], LEATHER, 1.4); // bolts at the hip
  ctx.save(); ctx.translate(0.6, -22.2); ctx.scale(0.88, 0.88);
  aFill(ctx, [-6, 5, 5.6, 5, 7, 9, 0, 11, -7.4, 9.4], AZ, 1.3); // collar
  const h = [-6.4, -7.6, -3.8, -9.4, 4.4, -9.4, 6.4, -7.4, 7.6, -1.6, 7.2, 6, 4, 8.6, -3.4, 7.8, -6.6, 5]; aFill(ctx, h, STEEL_L, 1.7); aHatch(ctx, h, -2.6, 1.5, 0.5); flat(ctx, [-5.6, -7.4, -3.4, -8.6, 4.2, -8.6, 5.7, -7.2], MAIL); seg(ctx, -6.2, -6.9, 6.4, -6.9, 1, A_INK, 'butt');
  aFill(ctx, [3, -6.4, 5, -6.4, 5.4, 7.6, 3.2, 8.2], GOLD, 0.9); aFill(ctx, [-1.6, -3.4, 7.4, -3.4, 7.7, 0.4, -1.6, 0.4], GOLD, 0.9); flat(ctx, [-0.4, -2.2, 7.6, -2.2, 7.8, -0.8, -0.4, -0.8], NIGHT); // the cross, and the slit he aims through
  ctx.fillStyle = NIGHT; for (const [x, y] of [[0.4, 3], [0.4, 5.2], [6.4, 3]]) ctx.fillRect(x, y, 1.1, 1.1); ctx.restore();
  }, () => {
  ctx.save(); ctx.translate(2.4 - kick * 2.4, -11.2 - up * 2 + down * 1.4); ctx.rotate((isWalk || !isAtk ? 0.14 : 0) + down * 0.95 - kick * 0.18);
  aFill(ctx, [-5.4, -1.7, 14, -1.7, 14, 1.6, 2, 2, -5.4, 3.6], WOOD, 1.4);
  const n = loaded ? 4 : 11; seg(ctx, 9.8, -9, n, 0, 0.9, WHITE); seg(ctx, n, 0, 9.8, 9, 0.9, WHITE);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(9.4, -9.4); ctx.quadraticCurveTo(17.4, 0, 9.4, 9.4); }, 2.5, STEEL_L); for (const e of [-1, 1]) disc(ctx, 9.4, e * 9.4, 1.3, GOLD, 0.9);
  if (loaded) aFill(ctx, [4, -1, 17, -1, 20.4, 0, 17, 1, 4, 1], STEEL_L, 0.8);
  disc(ctx, 6.6, 1.8, 1.8, SKIN); ctx.restore();
  arm(ctx, -3.8, -13.4, -5, -9, 0.4 - kick * 2, -9.2 - up * 1.6 + down, 2.7, MAIL, SKIN);
  });
  ctx.restore();
}
// HALBERDIER: the gate guard. Breastplate, tall white plume, a big axe head, the oil pot on his back.
function halberd(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride, '#7f868d'); ctx.save(); ctx.translate(0, bob);
  const g = 1 + Math.sin(time * 5 + seed) * 0.12; aFill(ctx, [-13.4, -11.4, -5, -11.4, -4.6, -5.4, -6.8, -2.6, -11.6, -2.6, -13.8, -5.4], '#35343b', 1.4); aFill(ctx, [-13.8, -13, -4.6, -13, -5, -10.8, -13.4, -10.8], HOT, 1); flat(ctx, [-12, -13, -10.4, -13 - 3.4 * g, -9, -13], HOT);
  const p = pole(isAtk, phase, 0.45, [10.6, -11 + stride * 0.4, -1.5], [-1, -19.6, -2.4], [9.4, -12, 0.42]), g1 = along(p, 2.4), g2 = along(p, -4);
  aLimb(ctx, 3.6, -13.6, g1[0], g1[1], 2.7, AZ); tunic(ctx, 6);
  const b = [-6.4, -14.6, -4.6, -17, 4.8, -17, 6.4, -14.6, 6.2, -9.6, 0.4, -7.4, -6.4, -9.6]; aFill(ctx, b, STEEL_L, 1.6); aHatch(ctx, b, -1.6, 1.4, 0.45); keep(ctx, 0.6, -12.6, 2.9, AZ, 0.8);
  man(ctx, 0.4, -22, () => {
    aFill(ctx, [-1.4, -7, 0.4, -12, -2.6, -15.4 + lag * 0.4, -7.6, -15.4 + lag * 0.6, -12, -11 + lag, -13, -5 + lag, -8.4, -8.8 + lag * 0.6, -5, -5.8], WHITE, 1.4);
    const h = [-9.4, 3.8, -6.8, 0.4, -6.8, -3.4, -3.8, -7.6, 1.6, -8.4, 5.6, -5.6, 6.8, -2.2, -0.6, -2.4, -1.6, 2.8, -5, 4.4]; aFill(ctx, h, STEEL, 1.6); aHatch(ctx, h, -2, 1.4, 0.45); seg(ctx, -6.4, -3.2, 6, -3, 1.4, GOLD, 'butt');
  });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 22, -1.1, 0.1, p.slash); aLimb(ctx, -10.4, 0, 18, 0, 1.6, WOOD);
  aFill(ctx, [12, 1, 9.6, 5.4, 10.4, 9.6, 15, 8.2, 19.6, 9.6, 20, 4.8, 17.6, 1], STEEL_L, 1.5); aFill(ctx, [12.6, -1, 14.4, -6, 17, -1], STEEL_L, 1.1); aFill(ctx, [17.6, -1.8, 26, 0, 17.6, 1.8], STEEL_L, 1.2); aFill(ctx, [9.4, -1.5, 11.4, -1.5, 11.4, 1.5, 9.4, 1.5], AZ, 0.9); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.8, SKIN);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0; arm(ctx, -4.6, -13.8, mix(-6.6, -3, o), mix(-10, -10.6, o), mix(-4.4, g2[0], o), mix(-6.6, g2[1], o), 2.8, AZ, SKIN);
  ctx.restore();
}
// CASTLE MASON: always carrying the next stones. Basket of blocks, ginger beard, a big maul.
function mason(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), ST = '#c9c2ae', GINGER = '#c2682c';
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const j = lag * 0.4; aFill(ctx, [-13.4, -20.4 + j, -8.2, -21.4 + j, -7.4, -16, -13, -15], ST, 1.3); aFill(ctx, [-9, -19.6 + j, -4, -20 + j, -3.6, -15, -9, -15], '#aaa592', 1.3);
  aFill(ctx, [-14, -16.4, -3.6, -16.4, -4.6, -5, -12, -5], '#b98a4a', 1.5); for (const y of [-12.8, -9]) seg(ctx, -13, y, -5, y, 1, 'rgba(60, 36, 14, 0.65)', 'butt');
  const p = pole(isAtk, phase, 0.45, [10.4, -8.4 + stride * 0.4, -1.4], [0, -17.6, -2.3], [9.4, -9.6, 0.3]), g2 = along(p, -3.4);
  aLimb(ctx, 3.8, -13.4, p.x, p.y, 2.8, SKIN); tunic(ctx, 6, LEATHER, WHITE, WHITE);
  const a = [-2.8, -14.8, 5, -14.8, 6.4, -9, 6.4 + lag * 0.2, -2.6, -4.6 + lag * 0.2, -2.6, -4.6, -9]; aFill(ctx, a, '#a5672f', 1.5); aHatch(ctx, a, -1, 1.5, 0.4); seg(ctx, -5.4, -8.2, 6.2, -8.2, 1.8, LEATHER, 'butt'); seg(ctx, -4.4, -16, -3, -8.6, 1.7, LEATHER, 'butt');
  man(ctx, 0.4, -21, () => {
    const c = [-6, -1.2, -5.6, -5.4, -1, -7.8, 4.6, -6.4, 6.2, -2.6]; aFill(ctx, c, AZ, 1.5); aHatch(ctx, c, -1, 1.3, 0.4); aFill(ctx, [-5.6, -2.8, -9.8 - lag, -3, -9 - lag, 1, -5, -0.4], AZ, 1.1); seg(ctx, -5.6, -2, 6, -3, 1.4, WHITE, 'butt');
  }, () => aFill(ctx, [-4, 1, 0.4, 2.4, 6.6, 2, 7.4, 6, 4.4, 10.6, 0, 9.6, -3, 7], GINGER, 1.3));
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 15, -1.1, 0.2, p.slash); aLimb(ctx, -5.8, 0, 7.4, 0, 1.6, WOOD);
  const h = [6.4, -5.4, 12.4, -5.4, 12.4, 5.4, 6.4, 5.4]; aFill(ctx, h, '#8b9299', 1.5); aHatch(ctx, h, 9.4, 1.3, 0.45); ctx.restore();
  disc(ctx, p.x, p.y, 1.9, SKIN);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0; arm(ctx, -4.6, -13.4, mix(-6.4, -3, o), mix(-9.6, -10, o), mix(-3.4, g2[0], o), mix(-6.2, g2[1], o), 2.8, WHITE, SKIN, SKIN);
  ctx.restore();
}
// COMMANDER: the king on his own walls. Gold crown, white beard, fur collar, a great azure cloak,
// longsword, and the azure banner with the tower.
function king(ctx, k) {
  const { isAtk, phase, time, isWalk } = k, { stride, bob, lag } = gait(k), f = Math.sin(time * 6 + phase * 6);
  const cp = [-1, -18, -7.6, -17, -13 - lag * 0.6, -9, -17.6 + f - lag * 1.6, -0.6, -11.4 + f * 0.5 - lag, -1.6, -6, 0.6, -1, -2]; aFill(ctx, cp, AZ, 1.7); aHatch(ctx, cp, -8, 1.6, 0.45); seg(ctx, -16.2 + f - lag * 1.6, -2.2, -11.2 + f * 0.5 - lag, -3, 2, GOLD, 'butt'); seg(ctx, -11.2 + f * 0.5 - lag, -3, -6, -1, 2, GOLD, 'butt');
  hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob);
  const lift = isAtk ? Math.sin(phase * Math.PI) * 3 : 0, px = 11.4, top = -36 - lift, w = (i) => Math.sin(time * 5 + phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  aLimb(ctx, px, isWalk ? -2 : -bob, px, top, 1.4, WOOD);
  const fg = [px + 0.8, top + 1, px + 9, top + 0.4 + w(1), px + 18, top + 1 + w(2), px + 13.4, top + 7 + w(1.6), px + 18, top + 13 + w(2), px + 9, top + 12.6 + w(1), px + 0.8, top + 13]; aFill(ctx, fg, AZ, 1.7);
  flat(ctx, [px + 1.6, top + 10.4, px + 9, top + 10 + w(1), px + 14.6, top + 10.4 + w(1.8), px + 16, top + 12.2 + w(2), px + 9, top + 11.8 + w(1), px + 1.6, top + 12.2], GOLD); keep(ctx, px + 7.2, top + 5.6 + w(0.8), 3.7, WHITE, 0.9);
  aFill(ctx, [px - 1.8, top, px, top - 5.4, px + 1.8, top], GOLD, 1.1);
  aLimb(ctx, 3.8, -13.8, px, -11.4 - lift, 2.8, STEEL); disc(ctx, px, -11.4 - lift, 2, LEATHER);
  tunic(ctx, 6.2, GOLD); const b = [-6, -14.6, -4.6, -16.6, 4.8, -16.6, 6.2, -14.6, 6, -9.4, -6, -9.4]; aFill(ctx, b, STEEL_L, 1.5); keep(ctx, 1.2, -12.2, 2.6, GOLD, 0.8);
  aFill(ctx, [-7.4, -15, -5.4, -18.4, 5.4, -18.4, 7, -15.4, 4.4, -14, 1.4, -15, -1.6, -13.6, -4.6, -14.6], WHITE, 1.3); // fur collar
  man(ctx, 0.4, -22.6, () => {
    aFill(ctx, [-5.6, -4, -6.8, 3.6, -3.4, 5.4, -2, -1, -1.4, -4], '#e4e0d4', 1.2);
    aFill(ctx, [-6.2, -2.4, -7.6, -10, -3.4, -6.8, -0.2, -11.6, 3, -7, 7.4, -10.2, 6.6, -2.8], GOLD, 1.5); flat(ctx, [-5.4, -3.2, 5.8, -3.6, 5.9, -4.8, -5.6, -4.4], '#b9862a'); disc(ctx, 1.4, -4, 1.1, '#c23a30', 0.7);
  }, () => aFill(ctx, [-3, 1.2, 0.4, 2.6, 6.6, 2.2, 6.8, 6, 3.6, 9.6, -1.4, 7.4], '#e4e0d4', 1.3));
  const c = isAtk ? lowSwing(phase, 0.48) : { a: 1.95 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(-4.8, -14); ctx.rotate(c.a); aSlash(ctx, 25, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 6.6, 0, 2.9, STEEL);
  ctx.save(); ctx.translate(6.6, 0); ctx.rotate(isAtk ? 0 : 0.55); sword(ctx, 17.4, 2.2); ctx.restore(); disc(ctx, 6.6, 0, 2, LEATHER); ctx.restore();
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit('defender_' + id, { meta: UNIT_TYPES['defender_' + id], wide: true, shadow: [8.5, 4.2], ...def });
reg('shieldbearer', { paint: shieldman, reach: [18, -11] });
reg('longbowman', { paint: archer, ranged: true, aim: -13.6 });
reg('crossbowman', { paint: xbow, ranged: true, aim: -11.2, over: true });
reg('halberdier', { paint: halberd, reach: [26, -5] });
reg('mason', { paint: mason, reach: [19, -7] });
reg('commander', { paint: king, reach: [21, -11] });
