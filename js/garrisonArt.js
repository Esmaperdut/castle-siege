// js/garrisonArt.js
// The garrison and its Commander, kept simple: small bodies, a few large shapes, every face
// open and every weapon held clear of the body. Painter contract as in js/woodcutArt.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { UNIT_TYPES } from './unitArt.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';

const { A_INK, A_OR, A_AZURE, easeOutCubic, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const AZ = '#33558c', CREAM = '#f3ecd6', LEATHER = '#6b4a2a', WOOD = '#74502b';

// LONGBOWMAN: three reads only: open face in a blue hood, a bow held out clear
// of the body, white feathers over the shoulder.
function archer(ctx, k) {
  const { isWalk, isAtk, phase } = k;
  const { stride, bob, lag } = gait(k);
  const draw = isAtk && phase < 0.65 ? easeOutCubic(Math.min(1, phase / 0.45)) : 0;
  const nocked = isAtk && phase < 0.65;
  hBoots(ctx, stride);
  ctx.save(); ctx.translate(0, bob);
  // quiver
  ctx.save(); ctx.translate(-5.6, -13); ctx.rotate(-0.45);
  for (const x of [-1.9, 0.9]) aFill(ctx, [x - 1.3, -4, x + 1.5, -4, x + 1.5, -9.4, x - 1.3, -9.4], CREAM, 1);
  aFill(ctx, [-3, -5, 3, -5, 2.4, 6, -2.4, 6], LEATHER, 1.3);
  ctx.restore();
  // tunic, one belt
  const tn = [-5.6, -14.6, -4, -16.4, 4, -16.4, 5.4, -14.6, 5.8, -3.6, -6, -3.6];
  aFill(ctx, tn, AZ, 1.6); aHatch(ctx, tn, -1.8, 1.5, 0.5);
  aFill(ctx, [-5.7, -9, 5.6, -9, 5.7, -6.6, -5.8, -6.6], LEATHER, 1);
  // bow at arm's length
  const gx = 13, gy = isAtk ? -13.6 : -11.6 + lag * 0.3, H = 17;
  aLimb(ctx, 3.4, -13.4, gx - 1, gy, 2.6, AZ);
  const bend = draw * 2.4, px = gx - 3.4 - draw * 10.6;
  seg(ctx, gx - 3.4 - bend, gy - H + draw, px, gy, 0.9, CREAM); seg(ctx, px, gy, gx - 3.4 - bend, gy + H - draw, 0.9, CREAM);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(gx - 3.6 - bend, gy - H + draw); ctx.quadraticCurveTo(gx + 4.4, gy, gx - 3.6 - bend, gy + H - draw); }, 2, '#9a6a34');
  if (nocked) { seg(ctx, px, gy, gx + 5, gy, 1.5, A_INK, 'butt'); aFill(ctx, [gx + 4, -2.2 + gy, gx + 9, gy, gx + 4, 2.2 + gy], STEEL_L, 0.9); }
  disc(ctx, gx, gy, 1.8, SKIN);
  // head: face, one eye, hood
  ctx.save(); ctx.translate(0.4, -21 + (isWalk ? lag * 0.3 : 0));
  aFill(ctx, [-4, -4.6, -11 - draw, -2 + lag, -9.6, 0.8 + lag, -4, 1.6], AZ, 1.3);
  aFill(ctx, [-3, -4.6, 4.6, -4.8, 6, -0.6, 7.4, 1.6, 6, 2.6, 5.4, 5.2, -2, 5.6], SKIN, 1.4);
  ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.5, 2.2);
  const hd = [-6.6, 6, -7, -2.4, -4.4, -7, 1, -8.2, 6, -6, 7, -3.2, 2, -3.6, 0.2, -0.6, 0.6, 5.4, -1.4, 7.4];
  aFill(ctx, hd, AZ, 1.6); aHatch(ctx, hd, -2, 1.4, 0.5);
  ctx.restore();
  // drawing hand
  const hx = nocked ? px : isAtk ? mix(-6, -4.2, (phase - 0.65) / 0.3) : -4.2 - stride * 2.6, hy = nocked ? gy : isAtk ? mix(gy, -6.2, (phase - 0.65) / 0.3) : -6.2;
  const ex = nocked ? mix(-1, -7.4, draw) : -6, ey = nocked ? mix(-10, -15.4, draw) : -9.6;
  aLimb(ctx, -3.8, -13.6, ex, ey, 2.6, AZ); aLimb(ctx, ex, ey, hx, hy, 2.4, AZ); disc(ctx, hx, hy, 1.7, SKIN);
  ctx.restore();
}

/** Shared soldier: boots, one-colour tunic, one belt. */
function body(ctx, col, w = 5.6, belt = LEATHER) {
  const t = [-w, -14.6, -w + 1.6, -16.6, w - 1.6, -16.6, w - 0.2, -14.6, w + 0.2, -3.6, -w - 0.4, -3.6];
  aFill(ctx, t, col, 1.6); aHatch(ctx, t, -1.8, 1.5, 0.5);
  aFill(ctx, [-w - 0.1, -9, w, -9, w + 0.1, -6.6, -w - 0.2, -6.6], belt, 1);
}
/** Shared head: open face, one eye. hat() goes on last; the origin is the head's centre. */
function man(ctx, x, y, hat, beard) {
  ctx.save(); ctx.translate(x, y);
  aFill(ctx, [-5, -2, -3.4, -5.4, 4.2, -5.4, 5.8, -0.8, 7.2, 1.6, 5.9, 2.6, 5.4, 5.4, -2, 5.6, -5, 2.6], SKIN, 1.4);
  if (beard) aFill(ctx, [-3.6, 1.6, 0.4, 2.8, 6.4, 2.4, 6.6, 6.2, 3.4, 8.8, -1.6, 7], beard, 1.2);
  ctx.fillStyle = A_INK; ctx.fillRect(3, -1.4, 1.5, 2.2);
  hat(); ctx.restore();
}
const blade = (ctx, L) => { aFill(ctx, [1, -1.8, L - 3, -1.6, L, 0, L - 3, 1.6, 1, 1.8], STEEL_L, 1.2); aLimb(ctx, -3, 0, 0, 0, 1.2, LEATHER); aFill(ctx, [-0.4, -3.8, 1.4, -3.8, 1.4, 3.8, -0.4, 3.8], A_OR, 0.9); };

// SHIELDBEARER: a shield as tall as his body, azure with the gold chevron.
function shieldman(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const c = isAtk ? blow(phase, 0.5, -2.5, -2.1, 0) : { a: -2.5 + stride * 0.08, slash: 0 };
  ctx.save(); ctx.translate(-3.6, -13.6); ctx.rotate(c.a); aSlash(ctx, 19, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 5.6, 0, 2.6, AZ);
  ctx.save(); ctx.translate(5.6, 0); ctx.rotate(isAtk ? mix(0.8, 0, phase / 0.3) : 0.8); blade(ctx, 13); ctx.restore(); disc(ctx, 5.6, 0, 1.8, SKIN); ctx.restore();
  body(ctx, AZ);
  man(ctx, 0.2, -21, () => { const h = [-6.2, 3, -6.4, -2.6, -3.8, -7, 1.6, -8, 5.6, -5, 6.4, -2, -1.4, -2, -1.8, 3.4]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -1.8, 1.4, 0.5); aFill(ctx, [4.8, -2.4, 6.4, -2.4, 6.8, 1.8, 5.4, 1.8], STEEL_L, 0.9); });
  const x = 7.8 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0);
  const s = [x - 5, -17.4, x + 5, -17.4, x + 5, -5, x, -0.6 , x - 5, -5];
  ctx.translate(0, lag * 0.2); aFill(ctx, s, A_AZURE, 1.7);
  aFill(ctx, [x - 4.8, -7.4, x, -12.2, x + 4.8, -7.4, x + 4.8, -3.6, x, -8.4, x - 4.8, -3.6], A_OR, 0.8); aHatch(ctx, s, x - 1.4, 1.4, 0.45);
  ctx.restore();
}
// CROSSBOWMAN: wide iron hat, crossbow held level in front of the chest, below the face.
function xbow(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob); body(ctx, AZ);
  aFill(ctx, [-6.8, -9.6, -2.6, -9.6, -3, -3.6, -6.4, -3.6], LEATHER, 1.1);
  const loaded = !isAtk || phase < 0.35 || phase > 0.8;
  const kick = isAtk && phase >= 0.35 && phase < 0.52 ? Math.sin(((phase - 0.35) / 0.17) * Math.PI) : 0;
  const down = isAtk && phase > 0.52 ? Math.sin(Math.min(1, (phase - 0.52) / 0.42) * Math.PI) : 0;
  const up = isAtk ? Math.min(1, phase / 0.12) * (1 - down) : 0;
  man(ctx, 0.2, -21, () => {
    const d = [-5.4, -2.8, -4.4, -6.4, -1, -8.4, 2.6, -8.4, 5.6, -6.2, 6.2, -2.8]; aFill(ctx, d, STEEL, 1.5); aHatch(ctx, d, -1.4, 1.3, 0.5);
    aFill(ctx, [-9.4, -2.4, -6, -4, 6.8, -4.2, 10, -2.6, 7, -1.8, -6, -1.6], STEEL_L, 1.3);
  });
  ctx.save(); ctx.translate(2.4 - kick * 2.4, -11.4 - up * 1.8 + down * 1.4); ctx.rotate((isWalk || !isAtk ? 0.12 : 0) + down * 0.95 - kick * 0.18);
  aFill(ctx, [-4.6, -1.5, 13, -1.5, 13, 1.4, 2, 1.8, -4.6, 3], WOOD, 1.3);
  const n = loaded ? 4 : 10; seg(ctx, 9.4, -7.6, n, 0, 0.9, CREAM); seg(ctx, n, 0, 9.4, 7.6, 0.9, CREAM);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(9, -8); ctx.quadraticCurveTo(15.4, 0, 9, 8); }, 2, STEEL_L);
  if (loaded) aFill(ctx, [4, -0.9, 16, -0.9, 18.6, 0, 16, 0.9, 4, 0.9], STEEL_L, 0.7);
  disc(ctx, 6.6, 1.6, 1.7, SKIN); ctx.restore();
  arm(ctx, -3.8, -13.4, -4.8, -9, 0.4 - kick * 2, -9.4 - up * 1.6 + down, 2.6, AZ, SKIN);
  ctx.restore();
}
// HALBERDIER: steel breastplate, one blue plume, the long axe upright, the oil pot behind him.
function halberd(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  aFill(ctx, [-12.6, -8.6, -5.8, -8.6, -5.6, -4.4, -7.4, -2, -11, -2, -12.8, -4.4], '#2c2b30', 1.3); aFill(ctx, [-12.8, -9.8, -5.6, -9.8, -5.9, -8, -12.5, -8], '#e98a26', 0.8);
  const p = pole(isAtk, phase, 0.45, [10.6, -11 + stride * 0.4, -1.5], [-1, -19.6, -2.4], [9.4, -12, 0.42]), g1 = along(p, 2.4), g2 = along(p, -4);
  aLimb(ctx, 3.6, -13.6, g1[0], g1[1], 2.6, AZ);
  body(ctx, AZ, 6);
  const b = [-6, -14.6, -4.4, -16.8, 4.6, -16.8, 6, -14.6, 5.8, -9.4, 0.4, -7.8, -6, -9.4]; aFill(ctx, b, STEEL, 1.5); aHatch(ctx, b, -1.6, 1.4, 0.5); seg(ctx, 1, -16.4, 1, -8.2, 0.8, A_INK, 'butt');
  man(ctx, 0.4, -21.4, () => {
    aFill(ctx, [-0.6, -6.8, -4, -11.4 + lag * 0.4, -9.4, -12 + lag * 0.7, -15, -8 + lag, -9.4, -7.8 + lag * 0.7, -4.4, -4.8], '#5577b0', 1.3);
    const h = [-9, 3.6, -6.4, 0.6, -6.4, -3, -3.6, -7, 1.6, -7.8, 5.4, -5.2, 6.6, -2.2, -0.6, -2.4, -1.6, 2.6, -5, 4]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -2, 1.4, 0.5);
  });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 21, -1.1, 0.1, p.slash); aLimb(ctx, -10.4, 0, 17, 0, 1.4, WOOD);
  aFill(ctx, [12, 1, 11, 6.8, 17.6, 6.4, 17.4, 1], STEEL_L, 1.3); aFill(ctx, [12.4, -1, 13.6, -5, 16.4, -1], STEEL_L, 1); aFill(ctx, [17, -1.6, 24.4, 0, 17, 1.6], STEEL_L, 1.1); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.8, SKIN);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -4.6, -13.8, mix(-6.6, -3, o), mix(-10, -10.6, o), mix(-4.4, g2[0], o), mix(-6.6, g2[1], o), 2.7, AZ, SKIN);
  ctx.restore();
}
// CASTLE MASON: leather apron, cream cap, brown beard, one big hammer.
function builder(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.45, [10.4, -8.4 + stride * 0.4, -1.4], [0, -17.6, -2.3], [9.4, -9.6, 0.3]), g2 = along(p, -3.4);
  aLimb(ctx, 3.8, -13.4, p.x, p.y, 2.7, CREAM);
  body(ctx, CREAM, 6.2);
  const a = [-3.2, -14.6, 5, -14.6, 6.4, -9, 6.2 + lag * 0.2, -2.8, -4.6 + lag * 0.2, -2.8, -4.8, -9]; aFill(ctx, a, '#94602f', 1.4); aHatch(ctx, a, -1, 1.5, 0.45); seg(ctx, -5.6, -8.4, 6.2, -8.4, 1.8, LEATHER, 'butt');
  man(ctx, 0.2, -20.8, () => { const c = [-5.8, -1.8, -5, -5.8, -0.4, -7.6, 4.8, -5.8, 6.2, -2.4]; aFill(ctx, c, '#3b6ea5', 1.4); aHatch(ctx, c, -1, 1.3, 0.5); }, '#6b4526');
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 14, -1.1, 0.2, p.slash); aLimb(ctx, -5.6, 0, 7, 0, 1.5, WOOD);
  const h = [6, -4.4, 11, -4.4, 11, 4.4, 6, 4.4]; aFill(ctx, h, '#8b9299', 1.4); aHatch(ctx, h, 9, 1.3, 0.5); ctx.restore();
  disc(ctx, p.x, p.y, 1.9, SKIN);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -4.8, -13.4, mix(-7, -3, o), mix(-9.6, -10, o), mix(-4.4, g2[0], o), mix(-6.2, g2[1], o), 2.8, CREAM, SKIN, SKIN);
  ctx.restore();
}
// COMMANDER: gold crown on a steel helm, short beard, blue cape, sword and the castle banner.
function lord(ctx, k) {
  const { isAtk, phase, time, isWalk } = k, { stride, bob, lag } = gait(k), f = Math.sin(time * 6 + phase * 6);
  const cp = [-3, -16.4, -8.6, -13, -12.4 + f - lag, -2.4, -8.4 + f * 0.5, -3.6, -5, -1.8, 0, -3]; aFill(ctx, cp, AZ, 1.5); aHatch(ctx, cp, -6, 1.5, 0.55);
  hBoots(ctx, stride, '#5c636a'); ctx.save(); ctx.translate(0, bob);
  const lift = isAtk ? Math.sin(phase * Math.PI) * 3 : 0, px = 11, top = -34 - lift;
  aLimb(ctx, px, isWalk ? -2 : 0 - bob, px, top, 1.3, WOOD);
  const w = (i) => Math.sin(time * 5 + phase * 5 - i * 1.4) * (0.5 + i * 0.6);
  const fg = [px + 0.8, top + 1.4, px + 8, top + 0.8 + w(1), px + 16, top + 1.4 + w(2), px + 12.6, top + 6.8 + w(1.6), px + 16, top + 12 + w(2), px + 8, top + 11.6 + w(1), px + 0.8, top + 12]; aFill(ctx, fg, AZ, 1.6);
  const tx = px + 6.6, ty = top + 6.6 + w(1) * 0.7; aFill(ctx, [tx - 2.4, ty + 3, tx - 2.8, ty - 3, tx - 1.4, ty - 3, tx - 1.4, ty - 1.8, tx - 0.6, ty - 1.8, tx - 0.6, ty - 3, tx + 0.6, ty - 3, tx + 0.6, ty - 1.8, tx + 1.4, ty - 1.8, tx + 1.4, ty - 3, tx + 2.8, ty - 3, tx + 2.4, ty + 3], A_OR, 0.7);
  aFill(ctx, [px - 1.6, top, px, top - 5, px + 1.6, top], STEEL_L, 1);
  aLimb(ctx, 3.8, -13.8, px, -11.4 - lift, 2.7, STEEL); disc(ctx, px, -11.4 - lift, 1.9, LEATHER);
  body(ctx, STEEL, 6.2, A_OR);
  aFill(ctx, [-2.6, -16.4, 3.6, -16.4, 3.6, -9, -2.6, -9], AZ, 0.9); aFill(ctx, [-4.8, -6.8, 5.2, -6.8, 5.4 + lag * 0.4, -2.4, -5 + lag * 0.4, -2.4], AZ, 1.1);
  man(ctx, 0.4, -21.6, () => {
    const h = [-6.4, 4.6, -6.6, -2.6, -4, -6.6, 1.6, -7.4, 5.6, -4.8, 6.6, -2, -0.8, -2.2, -1.8, 4.8]; aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -2, 1.4, 0.5);
    aFill(ctx, [-6.8, -3.2, -7.4, -8.6, -4, -6.2, -0.6, -9.4, 2.6, -6.2, 6.8, -8.8, 6.8, -3.4], A_OR, 1.3);
  }, '#8a5a2e');
  const c = isAtk ? blow(phase, 0.48, 2.3, -2.1, 0.15) : { a: 2.3 + stride * 0.1, slash: 0 };
  ctx.save(); ctx.translate(-4.6, -13.8); ctx.rotate(c.a); aSlash(ctx, 22, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 6.6, 0, 2.8, STEEL);
  ctx.save(); ctx.translate(6.6, 0); ctx.rotate(isAtk ? mix(-0.1, 0, phase / 0.3) : -0.1); blade(ctx, 15); ctx.restore(); disc(ctx, 6.6, 0, 1.9, LEATHER); ctx.restore();
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: UNIT_TYPES[id], wide: true, shadow: [8.5, 4.2], ...def });
reg('defender_shieldbearer', { paint: shieldman, reach: [16, -11] });
reg('defender_longbowman', { paint: archer, ranged: true });
reg('defender_crossbowman', { paint: xbow, ranged: true });
reg('defender_halberdier', { paint: halberd, reach: [24, -5] });
reg('defender_mason', { paint: builder, reach: [17, -7] });
reg('defender_commander', { paint: lord, reach: [18, -11] });
