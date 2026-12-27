// js/orkWarriorArt.js
// The four orks, lean and simple so that a horde of them stays readable: Orc Boyz, Savage Ork,
// Black Ork, Shaman. Few, large shapes; painter contract as in js/woodcutArt.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { ORK_UNIT_TYPES } from './orkArt.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';

const { A_INK, A_OR, A_GULES, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve } = WOODCUT_KIT;
const CREAM = '#f3ecd6', WOOD = '#74502b', IRON = '#b4b8b6', BONE = '#efe6c8';
const GR = '#6c9340', GR_D = '#4d6d2c', HIDE = '#6d4a2c', HIDE_D = '#45301f';

/** One plain ork head in profile: brow, eye, jaw, tusk, ear. */
function head(ctx, x, y, s, o = {}) {
  const g = o.gape || 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(o.rot || 0);
  if (o.back) o.back();
  const h = [-4.8, -1.6, -3.4, -5, 1.6, -5.6, 4.6, -3.8, 5, -0.8, 6.8, 0.6, 7.2, 4 + g, 4.4, 6 + g, -1.6, 5.2, -4.8, 2.4];
  aFill(ctx, h, GR, 1.5); aHatch(ctx, h, -1.8, 1.4, 0.45);
  ctx.fillStyle = '#ff4a26'; ctx.fillRect(2.4, -1.7, 2.1, 1.6);
  seg(ctx, 0.8, -2.6, 5, -1.8, 1.5, A_INK, 'butt');
  seg(ctx, 1.4, 2.6 + g * 0.5, 7, 2.2 + g * 0.3, 1 + g, A_INK, 'butt');
  aFill(ctx, [3.6, 3.8 + g, 4.6, -0.6 + g * 0.6, 6, 3.6 + g], BONE, 0.9);
  aFill(ctx, [-1.4, -2, -8.6, -5, -6.6, -0.4, -1.2, 1.4], GR, 1.3);
  if (o.cover) o.cover();
  ctx.restore();
}
function legs(ctx, stride, o = {}) {
  const { hip = -8, sp = 3.4, w = 2.8, col = GR, cold = GR_D, foot = HIDE_D, lift = 2 } = o;
  for (const s of [1, -1]) {
    const fx = s * sp - s * stride * sp * 1.25, fy = -Math.max(0, s * -stride) * lift;
    aLimb(ctx, s * 1.6, hip, fx, fy - 2.6, w, s > 0 ? cold : col);
    aFill(ctx, [fx - 2.4, fy, fx + 4, fy, fx + 3.2, fy - 2.4, fx - 2.2, fy - 3], foot, 1.2);
  }
}
/** Arm swung from the shoulder; weapon() is drawn from the fist, along the arm. */
function swingArm(ctx, x, y, a, len, w, slash, R, weapon, wrist = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  aSlash(ctx, R, -1, 0.2, slash);
  aLimb(ctx, 0, 0, len, 0, w, GR);
  ctx.save(); ctx.translate(len, 0); ctx.rotate(wrist); weapon(); ctx.restore();
  disc(ctx, len, 0, w * 0.72, GR);
  ctx.restore();
}

// ORC BOY: the soldier of the Horde. Iron cap, hide vest, round shield, chopper. Three shields
// and three heads, so a mob does not look stamped out.
function boy(ctx, k) {
  const { isAtk, phase, seed } = k, v = ((seed % 3) + 3) % 3;
  const { stride, bob, lag } = gait(k);
  legs(ctx, stride, { col: HIDE, cold: HIDE_D, hip: -7.4, sp: 3.7, w: 3 });
  ctx.save(); ctx.translate(0, bob); ctx.rotate(0.04);
  const c = isAtk ? blow(phase, 0.48, -2.6, -2.15, 0.35) : { a: -2.6 + stride * 0.1, slash: 0 };
  swingArm(ctx, -5, -16, c.a, 6.6, 3.2, c.slash, 19, () => { aLimb(ctx, -2.4, 0, 4, 0, 1.4, WOOD); aFill(ctx, [3, -2, 11.6, -4.4, 12.6, 2.6, 3, 2.2], IRON, 1.3); }, isAtk ? mix(0.9, 0, phase / 0.3) : 0.9);
  const t = [-6.8, -16, -4.8, -19, 5, -19, 6.6, -15.8, 5, -6, -5, -6];
  aFill(ctx, t, HIDE, 1.6); aHatch(ctx, t, -2, 1.5, 0.5);
  aFill(ctx, [-5.6, -9.2, 5.4, -9.2, 5.1, -6.4, -5.2, -6.4], HIDE_D, 1);
  head(ctx, 1.6, -21.6, 1.02, { gape: isAtk ? 0.8 : 0, back: () => {
    if (v === 1) aFill(ctx, [-1.4, -5, -0.4, -9.4, -4.6 + lag, -10.8, -8 + lag * 1.5, -7.4, -4.6 + lag, -7.6, -3.2, -5], '#231d18', 1.2);
  }, cover: () => {
    if (v === 0) { aFill(ctx, [-5.4, -2.4, -4, -6.4, 1.4, -7.6, 5.2, -5, 5.6, -2.6], IRON, 1.4); aFill(ctx, [-0.6, -7, 0.8, -11, 2, -7], BONE, 1); }
    if (v === 2) aFill(ctx, [-5.4, -2.6, -3.8, -5.8, 1.6, -6.6, 5, -4.6, 5.4, -2.8], A_GULES, 1.3);
  } });
  const push = isAtk ? Math.sin(phase * Math.PI) * 1.4 : 0;
  ctx.save(); ctx.translate(7.4 + push, -9.4 + lag * 0.2);
  const [f, m] = [[A_GULES, CREAM], ['#33353c', A_OR], ['#d9cfae', A_GULES]][v];
  disc(ctx, 0, 0, 6.6, f, 1.7);
  aFill(ctx, [-5, 0.4, -3.4, 2.8, -1.8, 0.8, 0, 3.4, 1.8, 0.8, 3.4, 2.8, 5, 0.4, 0, -0.8], m, 0.8); // a row of teeth
  ctx.fillStyle = m; ctx.fillRect(-3.4, -3.6, 2.2, 1.6); ctx.fillRect(1.2, -3.6, 2.2, 1.6);
  ctx.restore(); ctx.restore();
}

// SAVAGE ORK: no armour, no shield. Tall and fit, blue paint, red mane, an axe in each fist.
function savage(ctx, k) {
  const { isAtk, phase } = k;
  const { stride, bob, lag } = gait(k);
  const S = '#7da04a', SD = '#587634', BL = '#3f6fb0';
  legs(ctx, stride, { hip: -10, sp: 4.2, w: 2.9, col: S, cold: SD, foot: SD, lift: 3 });
  ctx.save(); ctx.translate(0, bob); ctx.rotate(0.1);
  const stone = () => { aLimb(ctx, -2.2, 0, 7.6, 0, 1.3, WOOD); aFill(ctx, [4.4, -1, 5.4, -5, 10, -4.4, 10, 0.8, 4.6, 1], '#a5a093', 1.2); };
  const f = isAtk ? blow(Math.max(0, phase - 0.12) / 0.88, 0.5, 0.5, -1.6, 0.6) : { a: 0.5 - stride * 0.2, slash: 0 };
  ctx.save(); ctx.translate(5, -19); ctx.rotate(f.a); aLimb(ctx, 0, 0, 6.6, 0, 2.7, SD); ctx.save(); ctx.translate(6.6, 0); ctx.rotate(isAtk ? mix(-1.6, 0, phase / 0.4) : -1.6); stone(); ctx.restore(); disc(ctx, 6.6, 0, 2, SD); ctx.restore();
  const t = [-7, -18.6, -4.8, -21.8, 5, -21.8, 7, -18.4, 3.6, -9.6, -3.4, -9.6];
  aFill(ctx, t, S, 1.6); aHatch(ctx, t, -2.4, 1.5, 0.45);
  for (const x of [-2.6, 0.6, 3.8]) seg(ctx, x, -18.6, x - 0.8, -13.4, 1.5, BL, 'butt');
  const lo = [-4.4, -11, 4.6, -11, 5.4 + lag * 0.5, -4.6, 2, -6.4, 0.2 + lag * 0.5, -4, -2, -6.4, -5.2 + lag * 0.5, -4.6];
  aFill(ctx, lo, '#a0703c', 1.3);
  ctx.save(); ctx.translate(2, -25.2); ctx.scale(1, 1);
  const g = isAtk ? 1.2 : 0.5;
  aFill(ctx, [2, -5, 0.4 + lag * 0.5, -10.4, -2, -6.2, -5.6 + lag * 0.7, -10, -5, -4.4, -10.4 + lag * 0.8, -6.4, -7.4, -1, -12 + lag * 0.8, 1, -8, 3.4, -10 + lag * 0.8, 7.6, -3.4, 5], A_GULES, 1.3);
  const h = [-4.8, -1.6, -3.4, -5, 1.6, -5.6, 4.6, -3.8, 5, -0.8, 6.8, 0.6, 7.2, 4 + g, 4.4, 6 + g, -1.6, 5.2, -4.8, 2.4];
  aFill(ctx, h, S, 1.5); seg(ctx, -3.4, 2.6, 0.6, 3.4, 1.7, BL, 'butt');
  ctx.fillStyle = '#ffd92e'; ctx.fillRect(2.2, -1.8, 2.5, 2); seg(ctx, 0.8, -2.8, 5, -2, 1.5, A_INK, 'butt');
  seg(ctx, 1.6, 3, 7, 2.6, 1 + g, A_INK, 'butt'); aFill(ctx, [3.6, 3.8 + g, 4.6, -0.8 + g * 0.6, 6, 3.6 + g], BONE, 0.9);
  aFill(ctx, [-1.4, -2, -7.4, -4.4, -6, -0.2, -1.2, 1.4], S, 1.2);
  ctx.restore();
  const c = isAtk ? blow(Math.min(1, phase / 0.8), 0.52, 2.2, -2.2, 0.4) : { a: 2.2 + stride * 0.3, slash: 0 };
  ctx.save(); ctx.translate(-5.4, -18.6); ctx.rotate(c.a); aSlash(ctx, 17, -1, 0.2, c.slash); aLimb(ctx, 0, 0, 7.4, 0, 3, S);
  ctx.save(); ctx.translate(7.4, 0); ctx.rotate(isAtk ? mix(1.2, 0, phase / 0.25) : 1.2); stone(); ctx.restore(); disc(ctx, 7.4, 0, 2.1, S); ctx.restore();
  ctx.restore();
}

// BLACK ORK: the elite. Dark plate from horns to boots, one great axe; only the jaw is green.
function black(ctx, k) {
  const { isAtk, phase } = k;
  const { stride, bob, lag } = gait(k);
  const P = '#454954', PD = '#2a2c34', PL = '#737885', G = '#55763a';
  legs(ctx, stride, { hip: -9, sp: 4, w: 3.6, col: P, cold: PD, foot: PD, lift: 1.5 });
  ctx.save(); ctx.translate(0, bob);
  const p = pole(isAtk, phase, 0.55, [14.6, -12 + stride * 0.4, -1.48], [-2, -21, -2.45], [10, -12.6, 0.42]);
  const g1 = along(p, 2.6), g2 = along(p, -4.4);
  arm(ctx, 5.4, -18.4, (5.4 + g1[0]) / 2 + 0.6, -14.4, g1[0], g1[1], 3, PD, PD);
  const t = [-7.2, -17.8, -5, -21.4, 5.2, -21.4, 7.4, -17.6, 5.6, -8.4, -5.6, -8.4];
  aFill(ctx, t, P, 1.7); aHatch(ctx, t, -2, 1.5, 0.6);
  aFill(ctx, [2.2, -19.6, 5.4, -18, 4.4, -11.6, 2.2, -11.6], PL, 0);
  aFill(ctx, [-6, -10.4, 6, -10.4, 5.8, -8, -5.8, -8], A_GULES, 1.1);
  aFill(ctx, [-1.8, -8.6, 3, -8.6, 3.4 + lag * 0.5, -2.6, -1.8 + lag * 0.5, -3.6], A_GULES, 1.1);
  // horned helm over a tusked jaw
  ctx.save(); ctx.translate(1.4, -24.4);
  aFill(ctx, [1.6, 0.4, 7.2, 0.6, 7.4, 4.6, 4.4, 6.2, -1.8, 5.4], G, 1.4);
  aFill(ctx, [-3.4, -3.4, -8.6, -4.4, -10, -10, -6.4, -7.2, -2, -6.6], BONE, 1.3); aFill(ctx, [3.6, -5, 7.2, -5.8, 9.4, -10.4, 9, -4.6, 5, -2], BONE, 1.3);
  const h = [-5.4, 4.6, -5.6, -2.8, -3, -6.6, 2, -7.4, 5.6, -4.6, 6.6, 1, 1.6, 1.4, 0.6, 5.4];
  aFill(ctx, h, P, 1.6); aHatch(ctx, h, -1.6, 1.4, 0.6);
  aFill(ctx, [0.4, -2.2, 6.2, -2, 6.4, 0, 0.6, -0.2], '#0d0b0a', 0.6); ctx.fillStyle = '#ff4a26'; ctx.fillRect(3, -1.8, 2.2, 1.4);
  aFill(ctx, [3.6, 4.4, 4.7, 0.2, 6, 4.2], BONE, 0.9);
  ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 22, -1.1, 0.1, p.slash);
  aLimb(ctx, -10, 0, 18.4, 0, 1.6, '#4a321e');
  for (const s of [-1, 1]) aFill(ctx, [12, s, 11, s * 6, 18.6, s * 6.6, 17.4, s], IRON, 1.3);
  ctx.restore();
  disc(ctx, g1[0], g1[1], 2.1, PD);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -6, -17.8, mix(-8.6, -4, o), mix(-13, -13.6, o), mix(-5.4, g2[0], o), mix(-9.6, g2[1], o), 3.2, P, PD);
  aFill(ctx, [-9.8, -16.2, -9, -20.4, -5.6, -22.2, -2.4, -20, -2.8, -16.2], P, 1.5); seg(ctx, -9, -16.8, -3.4, -16.8, 1.2, A_OR, 'butt');
  ctx.restore();
}

// SHAMAN: old and thin. A beast-skull hood, a long hide robe, one staff of green fire.
function shaman(ctx, k) {
  const { isAtk, phase, time, seed } = k;
  const { stride, bob, lag } = gait(k);
  const G = '#7f9b5c', cast = isAtk ? Math.sin(Math.min(1, phase / 0.75) * Math.PI) : 0, fl = Math.sin(time * 9 + seed);
  const fire = (x, y, s) => { aFill(ctx, [x - 2.8 * s, y - 1.2 * s, x - 1.6 * s, y - 4.6 * s, x + fl * 0.7, y - 8.4 * s, x + 1.8 * s, y - 4.4 * s, x + 2.8 * s, y - 1.2 * s, x, y + 1.4 * s], '#5fd13f', 1.1); trace(ctx, [x - 1.3 * s, y - 1 * s, x, y - 4.4 * s, x + 1.3 * s, y - 1 * s, x, y + 0.4 * s]); ctx.fillStyle = '#e2ffa8'; ctx.fill(); };
  legs(ctx, stride, { hip: -5, sp: 2.8, w: 2.4, col: G, cold: GR_D });
  ctx.save(); ctx.translate(0, bob);
  const sx = 10.6, sy = -11.6 - cast * 4;
  aLimb(ctx, 4, -15.4, sx, sy, 2.4, G);
  aLimb(ctx, sx + 0.4, sy + 11 - (isAtk ? 0 : 0), sx - 0.6, sy - 13, 1.6, WOOD); fire(sx - 0.6, sy - 13.4, 1.25 + cast * 0.5); disc(ctx, sx, sy, 1.8, G);
  const r = [-5.6, -15, -3.6, -18, 3.8, -18, 5.4, -14.6, 6 + lag * 0.5, -3, 3 + lag * 0.4, -4, 0.4 + lag * 0.5, -2.4, -3 + lag * 0.4, -4, -6.6 + lag * 0.5, -2.8];
  aFill(ctx, r, HIDE, 1.6); aHatch(ctx, r, -1.6, 1.5, 0.5);
  seg(ctx, -5.2, -9.6, 5.2, -9.6, 1.6, BONE, 'butt');
  head(ctx, 2.4, -20, 0.9, { gape: cast * 0.8, cover: () => {
    aFill(ctx, [0.4, 5, 7, 5, 5.4, 9, 4, 12 + lag * 0.5, 1.6, 9], '#e4e2d2', 1.1);
    for (const [a, b] of [[-3.4, -1], [2.6, 1]]) inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(a, -5.6); ctx.lineTo(a + b * 2.4, -10); ctx.lineTo(a + b * 1.6, -14); }, 1.3, '#d8c79a');
    const h = [-6, 3.6, -6, -3, -3.4, -6.8, 2.6, -7.6, 8, -4.4, 9.4, -1.8, 4.6, -2, 1, -2.8, -1.6, 0.4, -2, 4.4]; aFill(ctx, h, BONE, 1.4); aHatch(ctx, h, -2, 1.4, 0.45); aFill(ctx, [3.4, -5, 5.4, -4.4, 4.2, -3.2], A_INK, 0);
  } });
  arm(ctx, -4, -14.6, -7 + cast * 4, -11, -3 + cast * 10, -9.6 - cast * 6, 2.6, HIDE, G);
  ctx.restore();
}

// SCRAP MASON (garrison only): a broad old ork who nails castles shut. A cooking pot for a hat, planks
// from somebody's gate on his back, and a tree-stump mallet.
function mason(ctx, k) {
  const { isAtk, phase } = k;
  const { stride, bob, lag } = gait(k), PLANK = '#b98a4a', PLANK_D = '#93682f', POT = '#5b616a';
  legs(ctx, stride, { hip: -8, sp: 4, w: 3.2 });
  ctx.save(); ctx.translate(0, bob);
  // the planks, across his back
  ctx.save(); ctx.translate(-6.8, -17 + lag * 0.3); ctx.rotate(-0.3);
  aFill(ctx, [-1.4, -13.6, 2.4, -12.4, 2.4, 9, -1.4, 8], PLANK_D, 1.4);
  aFill(ctx, [-5.2, -10, -1.2, -11.4, -1.2, 9, -5.2, 10], PLANK, 1.5);
  ctx.fillStyle = '#2b2018'; for (const y of [-7.8, 6.2]) ctx.fillRect(-4, y, 1.5, 1.5);
  ctx.restore();
  const p = pole(isAtk, phase, 0.45, [9.2, -13.4 + stride * 0.4, 1.02], [-0.4, -20, -2.3], [9.8, -11.6, 0.3]), g2 = along(p, -3.8);
  arm(ctx, 4.8, -15, (4.8 + p.x) / 2 + 0.8, -13, p.x, p.y, 3, GR_D, GR_D);
  // a barrel of a body behind a hide apron
  const t = [-7.2, -16.4, -5, -20, 5, -20, 7, -16.6, 7.4, -11, 5.2, -6.8, -5.4, -6.8, -7.6, -11];
  aFill(ctx, t, GR, 1.6); aHatch(ctx, t, -2.6, 1.5, 0.45);
  const a = [-2.4, -17, 5.4, -17, 7.4, -11, 6 + lag * 0.3, -5, -4 + lag * 0.3, -5, -4.8, -10.6];
  aFill(ctx, a, HIDE, 1.5); aHatch(ctx, a, -0.6, 1.5, 0.4);
  aFill(ctx, [-7.4, -11.6, 7.5, -11.6, 7.2, -9, -7.2, -9], A_GULES, 1.1);
  seg(ctx, -4.6, -19.2, -2, -11.6, 1.8, HIDE_D, 'butt');
  head(ctx, 2, -23, 1.06, { cover: () => {
    const pot = [-5, -4.4, -4.6, -9.6, 4, -10.4, 5, -5.2]; // upside down, a little too big
    aFill(ctx, pot, POT, 1.5); aHatch(ctx, pot, -2, 1.4, 0.45);
    aFill(ctx, [-6.2, -4.8, 6.4, -5.8, 6.5, -4, -6.1, -3], '#767d87', 1.1);
    inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(-5.8, -7.4, 1.9, 0.6, 4.8); }, 1.2, POT);
  } });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 17, -1.1, 0.2, p.slash);
  aLimb(ctx, -6.4, 0, 8, 0, 1.7, WOOD);
  const m = [6.6, -6.4, 13.8, -6, 13.8, 6, 6.6, 6.4]; aFill(ctx, m, PLANK, 1.6); aHatch(ctx, m, 10.4, 1.4, 0.4);
  for (const y of [-3.9, 3.9]) seg(ctx, 6.6, y, 13.8, y, 1.5, IRON, 'butt');
  ctx.restore();
  disc(ctx, p.x, p.y, 2.1, GR);
  const o = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  arm(ctx, -5.4, -16.6, mix(-8.2, -3.4, o), mix(-12.4, -12.6, o), mix(-4.8, g2[0], o), mix(-8.8, g2[1], o), 3.2, GR, GR, GR);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: ORK_UNIT_TYPES[id], wide: true, ...def });
reg('ork_boyz', { paint: boy, shadow: [8.4, 4], reach: [18, -10], variants: 3 });
reg('ork_savage', { paint: savage, shadow: [8.4, 4], reach: [18, -10] });
reg('ork_black', { paint: black, shadow: [8.8, 4.2], reach: [23, -6], heavy: true });
reg('ork_shaman', { paint: shaman, shadow: [7.6, 3.6], ranged: true });
reg('ork_mason', { paint: mason, shadow: [9, 4.2], reach: [21, -7] });
