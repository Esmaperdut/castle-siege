// js/pitArt.js
// The Brimstone Host, drawn simple and bold: wine-red demons in black iron, bone horns, and fire that is always burning
// somewhere on them. Badge: a horned flame. Meta: js/pitMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { PIT_UNIT_TYPES } from './pitMeta.js';
import { mix, disc, gait, blow, arm, pole, along, taper, steed } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
export const SKIN = '#a92a45', SKIN_D = '#6b1a35', SKIN_L = '#d4596a', ASH = '#54434f', ASH_D = '#352a35', ASH_L = '#7d6876', HORN = '#e8d6a8', HORN_D = '#a88f62', IRON = '#3d3742', IRON_L = '#776d80', FIRE = '#ff8420', FIRE_L = '#ffd64f', FIRE_W = '#fff4bd', HIDE = '#6a4636', COAL = '#2a2028';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** Fire standing on (x, y), s px high; lean: which way the wind takes it. */
export function fire(ctx, x, y, s, t = 0, lean = 0, lw = 1.4) {
  const a = Math.sin(t * 9) * 0.07, b = Math.sin(t * 11 + 2) * 0.08, L = lean, P = (q) => q.map((v, i) => (i % 2 ? y + v * s : x + v * s + L * s * Math.min(0, q[i]) * -1));
  aFill(ctx, P([-0.4, 0, -0.52, -0.36, -0.36 + a, -0.74, -0.2, -0.5, -0.02 + b, -1.06, 0.18, -0.56, 0.34 - a, -0.8, 0.5, -0.34, 0.38, 0]), FIRE, lw);
  flat(ctx, P([-0.24, -0.04, -0.28, -0.3, -0.12, -0.34, 0.02 + b, -0.68, 0.14, -0.34, 0.28, -0.36, 0.24, -0.04]), FIRE_L);
}
/** The badge: a flame with horns. */
export function hornFlame(ctx, x, y, r) { aFill(ctx, [x - r, y - r, x - r * 0.62, y - r * 0.1, x, y + r * 0.1, x + r * 0.62, y - r * 0.1, x + r, y - r, x + r * 0.95, y + r * 0.1, x + r * 0.4, y + r * 0.7, x - r * 0.4, y + r * 0.7, x - r * 0.95, y + r * 0.1], HORN, 1); aFill(ctx, [x - r * 0.42, y + r * 0.5, x - r * 0.36, y - r * 0.1, x, y - r * 0.8, x + r * 0.36, y - r * 0.1, x + r * 0.42, y + r * 0.5, x, y + r], FIRE, 1); }
/** One goat's leg: hip (x, y), hoof at fx lifted by up. */
function hoofLeg(ctx, x, y, fx, up, w, c) {
  const kx = (x + fx) / 2 + 2.8, ky = y * 0.6 - up * 0.4, ax = fx - 1.4, ay = -5 - up; aLimb(ctx, x, y, kx, ky, w * 1.25, c); aLimb(ctx, kx, ky, ax, ay, w * 0.9, c); aLimb(ctx, ax, ay, fx, -2.4 - up, w * 0.7, c);
  aFill(ctx, [fx - 1.8, -2.8 - up, fx + 1.8, -2.8 - up, fx + 3.4, 0.4 - up, fx - 2.4, 0.4 - up], COAL, 1.1);
}
function hoofLegs(ctx, k, c = SKIN, dark = SKIN_D, w = 2.6, y = -10) {
  const { stride } = gait(k), up = (s) => (k.isWalk ? Math.max(0, Math.cos(k.phase * TAU) * s) * 2.4 : 0); hoofLeg(ctx, -1.6, y, -3.6 - stride * 5, up(-1), w, dark); hoofLeg(ctx, 1.6, y, 3 + stride * 5, up(1), w, c);
}
/** Tail with a barb on its end, root at (x, y). */
const barb = (ctx, x, y, lag, k = 1, c = SKIN) => { const ex = x - 15 * k - lag, ey = y - 5 * k - lag * 1.6; taper(ctx, [x, y, x - 6 * k, y + 5 * k, x - 12 * k, y + 5 * k, ex, ey], 3.4 * k, 1.2, c); aFill(ctx, [ex - 3 * k, ey + 0.6, ex + 0.6, ey - 5 * k, ex + 3 * k, ey + 0.4, ex, ey - 0.6], c, 1); };
/** A horn rooted at (x, y): 'back' (swept), 'up' (curving in) or 'bull' (forward). */
function hornAt(ctx, x, y, c, kind = 'back') {
  const P = { back: [2, 0.6, 1, -5, -4.6, -8.4, -12, -13.6, -9.4, -5.8, -3.8, -2, -2.8, 1.6], up: [2.2, 0.6, -1.6, -5, -0.6, -9.4, 4, -14.4, -4.4, -11, -6.4, -5, -2.6, 1.6], bull: [2.4, 1, 0.6, -4, 3.4, -7, 9.4, -9.6, 1.4, -11, -4, -5.4, -2.6, 1.6] }[kind];
  aFill(ctx, P.map((v, i) => v + (i % 2 ? y : x)), c, 1.2);
}
/** Demon's head, looking to +X, neck at (0, 4). o: { s, skin, dark, open 0..1, horn: 'back' | 'ram' | 'up' | null } */
function head(ctx, x, y, { s = 1, skin = SKIN, dark = SKIN_D, open = 0, horn = 'back', beard = false } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const H = (ox, oy, c) => horn && horn !== 'ram' && hornAt(ctx, ox, oy, c, horn);
  H(3, -4.4, HORN_D);
  aFill(ctx, [-3.8, 0.4, -9, -2.6, -4.4, -2.4], skin, 1.1); // the ear
  ctx.save(); ctx.translate(0, 2.4); ctx.rotate(open * 0.55); aFill(ctx, [-1.6, 0, 6.2, 0, 6.4, 2, 3.4, 4.4, -0.4, 3.4], dark, 1.2); aFill(ctx, [4, 0.4, 6, 0.4, 5.4, -2.2], HORN, 0.7); if (beard) aFill(ctx, [1.4, 3.6, 5, 3.4, 4.4, 9.4], COAL, 1); ctx.restore();
  if (open > 0.2) flat(ctx, [0.6, 2.2, 6.4, 1.8, 5.4 - open, 2.6 + open * 3], FIRE_L);
  aFill(ctx, [-4.4, 4, -5.2, -1.6, -3.2, -5.4, 2, -6, 5.6, -3.6, 5.6, -1.4, 8.4, 0.6, 7.2, 2.6, 1.4, 2.6, -0.6, 4.8], skin, 1.5); for (const e of [6, 3.8]) aFill(ctx, [e - 0.9, 2.2, e + 0.9, 2.2, e, 4.8], HORN, 0.7);
  aFill(ctx, [0.8, -2.6, 5.4, -1.2, 4, 0.5, 1.2, 0], FIRE_L, 0.8); flat(ctx, [3, -1.7, 4.2, -1.3, 3.6, 0.2, 2.9, 0], A_INK); aFill(ctx, [-0.6, -4.2, 5.6, -3.4, 6, -1.3, 1, -2.8], dark, 1);
  H(-0.6, -4.8, HORN); if (horn === 'ram') for (const [w, c] of [[5.6, A_INK], [3.2, HORN]]) { ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = -2.2 - i * 0.28, r = 5.4 - i * 0.16; ctx[i ? 'lineTo' : 'moveTo'](-2.6 + Math.cos(a) * r, -1.8 + Math.sin(a) * r); } ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
  ctx.restore();
}
/** Bare chest, ribs and all. */
function chest(ctx, { w = 1, skin = SKIN, light = SKIN_L } = {}) { const t = [-4.4 * w, -9, -6 * w, -15, -5 * w, -19.6, 1, -21, 5.6 * w, -18.6, 5.4 * w, -14, 4 * w, -9]; aFill(ctx, t, skin, 1.6); flat(ctx, [0.6, -18.8, 4.6 * w, -17.4, 4.4 * w, -15, 1, -14.6], light); for (const y of [-12.8, -11]) seg(ctx, 1, y, 4.4 * w, y - 0.4, 0.9, A_INK, 'butt'); aHatch(ctx, t, -2.4, 1.4, 0.4); }
/** Black iron over it, with a hot seam. */
function cuirass(ctx, w = 1) { const t = [-5 * w, -9.6, -6 * w, -14.6, -5.4 * w, -19.4, 0, -21, 5.4 * w, -19, 6.2 * w, -14, 4.8 * w, -9.6]; aFill(ctx, t, IRON, 1.6); flat(ctx, [1.6, -18.8, 4.6 * w, -17.6, 5 * w, -14.4, 2.4, -14], IRON_L); seg(ctx, -5.4 * w, -13.4, 5.6 * w, -12.6, 1.1, FIRE, 'butt'); }
const apron = (ctx, stride, c = HIDE) => { aFill(ctx, [-5, -11, 5, -11, 5, -8.8, -5, -8.8], COAL, 1); aFill(ctx, [-2.6, -9, 3.6, -9, 4 + stride, -3.4, 0.6 + stride, -2, -2.4 + stride, -3.6], c, 1.1); };

// CINDER IMP: the crowd. Ash and teeth, long arms, a hooked knife, and hair that is on fire. Three kinds, so that a pack of them does not march in step.
function imp(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), v = ((Math.floor(seed) % 3) + 3) % 3, skin = [ASH, SKIN, ASH][v], dark = [ASH_D, SKIN_D, ASH_D][v], o = isAtk ? ease(phase) : 0, b = isAtk ? blow(phase, 0.46, 1.1, -2, 0.4) : { a: 1.1 + stride * 0.3, slash: 0 };
  ctx.save(); ctx.translate(o * 2, bob * 0.8 + (k.isWalk ? -1 : 0)); barb(ctx, -3, -8, lag, 0.72, skin);
  hoofLeg(ctx, -1.8, -7.4, -3.4 - stride * 5.4, k.isWalk ? Math.max(0, -Math.cos(phase * TAU)) * 2.4 : 0, 1.9, dark);
  arm(ctx, 3.6, -13, 8 + stride, -10.6, 9.4 + stride * 2, -6 - o * 5, 1.6, dark, dark); for (const e of [-0.5, 0.1, 0.7]) seg(ctx, 9.4 + stride * 2, -6 - o * 5, 9.4 + stride * 2 + Math.cos(e + 0.7) * 3.6, -6 - o * 5 + Math.sin(e + 0.7) * 3.6, 1.2, HORN);
  const t = [-4.4, -6.6, -5.8, -11, -2.6, -15.4, 3.6, -16, 5.4, -13, 3.4, -9, 1.6, -6]; aFill(ctx, t, skin, 1.5); aHatch(ctx, t, -1.6, 1.3, 0.4); for (const [a, c, d, e] of [[-1, -13.6, 1.4, -11.4], [1.4, -11.4, 0.2, -8.6], [1.4, -11.4, 3.6, -12.4]]) seg(ctx, a, c, d, e, 1.1, FIRE, 'butt'); // it is still hot inside
  hoofLeg(ctx, 0.8, -7.2, 3 + stride * 5.4, k.isWalk ? Math.max(0, Math.cos(phase * TAU)) * 2.4 : 0, 2, skin);
  fire(ctx, 2.4, -22.4, v === 2 ? 13 : 11, time + seed, 0.5 + (k.isWalk ? 0.35 : 0)); head(ctx, 4.6, -19.4, { s: 0.8, skin, dark, open: Math.max(o, v === 1 ? 0.25 : 0), horn: v === 1 ? 'up' : null }); if (v !== 1) aFill(ctx, [2.6, -23.6, 3.4, -28, 5.6, -23.4], HORN, 1);
  ctx.save(); ctx.translate(-2.4, -13.6); ctx.rotate(b.a); aSlash(ctx, 17, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 4.6, 0, 1.7, skin); ctx.translate(4.6, 0); ctx.rotate(-0.4); aLimb(ctx, 0, 0, 4.4, 0, 1.5, skin); ctx.translate(4.4, 0); aLimb(ctx, -1.6, 0, 2, 0, 1.2, HIDE); aFill(ctx, [1.8, -1.6, 8, -2.6, 11.6, 0.6, 11, 4.4, 8, 1.4, 1.8, 1.4], IRON_L, 1.2); disc(ctx, 0, 0, 1.3, skin, 0.9); ctx.restore(); ctx.restore();
}

// PIT GUARD: the line soldier. Hooves, black iron and a trident; fire is the only weather he knows.
function trident(ctx, L = 20) { aLimb(ctx, -10, 0, L, 0, 1.6, HIDE); aFill(ctx, [L - 1, -1.6, L + 1, -5.6, L + 9, -6.4, L + 3, -3.4, L + 2.6, -1.4, L + 12, 0, L + 2.6, 1.4, L + 3, 3.4, L + 9, 6.4, L + 1, 5.6, L - 1, 1.6], IRON_L, 1.3); }
function guard(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), th = isAtk ? (phase < 0.32 ? -easeOutCubic(phase / 0.32) : phase < 0.52 ? mix(-1, 1.5, easeInCubic((phase - 0.32) / 0.2)) : 1.5 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0, hx = -0.6 + th * 5.4, hy = -13.6, a = mix(-0.92, -0.06, isAtk ? ease(phase, 0.2) : 0);
  ctx.save(); ctx.translate(0, bob * 0.6); barb(ctx, -4, -10, lag); hoofLegs(ctx, k, SKIN, SKIN_D, 2.8); cuirass(ctx); apron(ctx, stride, '#8c2a22');
  head(ctx, 1.6, -26, { open: isAtk ? ease(phase) * 0.8 : 0, horn: 'back' }); aFill(ctx, [-4.6, -26.6, -4.6, -30.4, -0.6, -33, 5, -31.6, 7.6, -28.8, 1.6, -29.6, -0.4, -26.4], IRON, 1.3); seg(ctx, -3.4, -29.8, 4.8, -30.6, 1, IRON_L, 'butt');
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); trident(ctx, 17); ctx.restore(); arm(ctx, -4.2, -18, -6 + th * 2.4, -12.8, hx, hy, 2.5, SKIN, SKIN_D); aFill(ctx, [-8.2, -15.8, -7.4, -20.6, -4, -22.4, -0.8, -20, -1.6, -16.6], IRON, 1.4); aFill(ctx, [-7.4, -20.6, -9, -25, -4.6, -22], HORN, 1);
  ctx.translate(9 + (isAtk ? Math.sin(phase * Math.PI) * 1.2 : 0), -11.4 + lag * 0.2); aFill(ctx, [-5.6, -9.4, 0, -7.4, 5.6, -9.4, 6.4, -1, 3.6, 6.6, 0, 11, -3.6, 6.6, -6.4, -1], IRON, 1.8); aFill(ctx, [-3.8, -6.2, 0, -4.6, 3.8, -6.2, 4.2, -0.6, 2.4, 5, 0, 7.6, -2.4, 5, -4.2, -0.6], '#8c2a22', 1); hornFlame(ctx, 0, 0, 3.6); ctx.restore();
}

// COAL THROWER: a brazier on his back, and he picks the hottest one with his bare hand.
function thrower(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), take = isAtk ? cl(phase / 0.2) * (1 - cl((phase - 0.26) / 0.12)) : 0, up = isAtk ? cl((phase - 0.2) / 0.16) : 0, go = isAtk ? easeInCubic(cl((phase - 0.4) / 0.15)) * (1 - easeOutCubic(cl((phase - 0.7) / 0.3))) : 0, has = !isAtk || (phase > 0.16 && phase < 0.54);
  const body = () => { hoofLegs(ctx, k, SKIN, SKIN_D, 2.4); fire(ctx, -8.6, -21.6, 10, time + seed, k.isWalk ? 0.3 : 0.1); aFill(ctx, [-13.6, -22.4, -3.6, -22.4, -5, -11.6, -12, -11.6], IRON, 1.6); for (const x of [-11, -8.6, -6.2]) aFill(ctx, [x - 0.8, -19.8, x + 0.8, -19.8, x + 0.6, -14, x - 0.6, -14], FIRE, 0.6); chest(ctx, { w: 0.92 }); aFill(ctx, [-4.6, -19, -2, -20.6, 4.6, -11.6, 2.4, -10.6], HIDE, 1); apron(ctx, stride); };
  const top = () => { head(ctx, 2, -25.4, { open: go * 0.8, horn: 'up', s: 0.96 }); aFill(ctx, [-3.8, -27, 7.4, -26.6, 7.2, -24.8, -4, -24.6], COAL, 0.9); aFill(ctx, [3, -26.8, 6.6, -26.6, 6.2, -24.9, 3.4, -25], FIRE_L, 0.7); };
  const wield = () => { const hx = mix(mix(4.6 + stride, -7, take), mix(-7.6, 11.4, go), up), hy = mix(mix(-9, -24, take), mix(-24, -15.4, go), up), ex = mix(-6.6, 1.6, go * up), ey = mix(-13.4, -19, Math.max(up, take)); arm(ctx, -3.6, -18, ex, ey, hx, hy, 2.2, SKIN, SKIN_D); if (has) { fire(ctx, hx + 0.4, hy + 0.4, 7.6, time * 1.3, up ? 0.3 : 0, 1.2); disc(ctx, hx + 0.8, hy - 1, 2.5, '#7a2a18', 1.1); blob(ctx, hx + 1.2, hy - 1.4, 1.1, FIRE_L); } };
  ctx.save(); ctx.translate(0, bob * 0.6 + lag * 0.1); arm(ctx, 3.8, -17.4, 8.4, -14 + take * 2, mix(9.4 - stride, 12.6, up * (1 - go)), mix(-9.6, -18, up * (1 - go)), 2, SKIN_D, SKIN_D); shooter(k, body, wield, top); ctx.restore();
}

// TWO-HEADED HOUND: two heads and one dinner.
function houndHead(ctx, x, y, o, c, dark, r = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(r); aFill(ctx, [-3.6, -3.6, -8.4, -8, -0.6, -5.6], dark, 1.2);
  ctx.save(); ctx.translate(0.4, 2); ctx.rotate(o * 0.62); aFill(ctx, [-2.4, -0.6, 10.4, 0.2, 9, 2.6, 2, 3.6, -2.6, 2.6], dark, 1.2); for (const e of [8.6, 5.6]) aFill(ctx, [e - 1, 0.4, e + 1, 0.4, e + 0.3, -2.6], HORN, 0.7); ctx.restore(); if (o > 0.15) flat(ctx, [0, 2, 10, 1.6, 7.6 - o, 2.6 + o * 4.6], FIRE);
  aFill(ctx, [-5, 3.4, -5.4, -2.4, -1.8, -5.4, 3, -4.6, 5.8, -2, 11.4, -1.2, 12.6, 0.4, 11.4, 2.2, 2, 2.2, -2, 4.6], c, 1.5); for (const e of [10.4, 7.6, 5]) aFill(ctx, [e - 0.9, 1.8, e + 0.9, 1.8, e, 4.6], HORN, 0.7);
  aFill(ctx, [1.4, -2.6, 5.4, -1.3, 2.4, 0], FIRE_L, 0.8); disc(ctx, 11.6, -0.4, 1.1, COAL, 0.8); ctx.restore();
}
function hound(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, g = isWalk ? Math.sin(w) : 0, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.5)), bite = isAtk ? (phase < 0.3 ? -easeOutCubic(phase / 0.3) : phase < 0.5 ? mix(-1, 1, easeInCubic((phase - 0.3) / 0.2)) : 1 - easeOutCubic((phase - 0.5) / 0.5)) : 0, Y = -13.4 + (isWalk ? -Math.abs(Math.cos(w)) * 3 : Math.sin(time * 3 + seed) * 0.4) + f * 8, P = bite * 6;
  const leg = (x, s, c) => { const fx = x + s * g * 9 + P * (x > 0 ? 0.8 : 0) + (isWalk ? 0 : s) + f * (x > 0 ? 7 : -7), up = isWalk ? Math.max(0, Math.cos(w) * s) * 3.6 : 0; aLimb(ctx, x + P * 0.5, Y + 2, (x + fx) / 2 + (x > 0 ? -1.4 : 2.4), -6.4 - up + f * 3, 3.2, c); aLimb(ctx, (x + fx) / 2 + (x > 0 ? -1.4 : 2.4), -6.4 - up + f * 3, fx, -1.6 - up, 2.1, c); aFill(ctx, [fx - 1.6, -2.4 - up, fx + 2, -2.4 - up, fx + 5, 0.4 - up, fx - 2, 0.4 - up], c, 1.1); for (const e of [2.4, 4.2]) seg(ctx, fx + e, -0.4 - up, fx + e + 1.4, 0.4 - up, 1.1, HORN); };
  leg(-10, -1, ASH_D); leg(8, 1, ASH_D); ctx.save(); ctx.translate(P * 0.6, 0);
  barb(ctx, -12, Y - 2, Math.sin(time * 4 + seed) * 2, 0.9, ASH); const o1 = isAtk ? cl(-bite) * 0.4 + (phase > 0.28 && phase < 0.5 ? 0.9 : 0.1) : 0.2 + Math.sin(time * 2.4 + seed) * 0.14, o2 = isAtk ? (phase > 0.4 && phase < 0.62 ? 1 : 0.2) : 0.55 + Math.sin(time * 3.1 + seed) * 0.2;
  // the far head, always complaining
  taper(ctx, [6, Y - 2, 10, Y - 6, 11, Y - 11 + f * 10, 15, Y - 14 + f * 16], 9, 6, ASH_D); houndHead(ctx, 16, Y - 15 + f * 18, o2, ASH_D, COAL, -0.24 + f * 0.6);
  const b = [-14, Y - 1, -11.4, Y - 5.4, -2, Y - 4.4, 7, Y - 8, 12.6, Y - 4.6, 12, Y + 3, 6, Y + 6.4, -3, Y + 3.4, -11, Y + 4.4]; for (let i = 0; i < 5; i++) if (!d || i % 2) fire(ctx, 9 - i * 4.8, Y - 5.6 + (i ? 1.2 : 0), 8.6 - i * 1.1, time + i * 1.7 + seed, 0.7); aFill(ctx, b, ASH, 1.7); aHatch(ctx, b, -2, 1.5, 0.45); for (const [p, q, r, s] of [[-3, -1.6, -1.6, 2.4], [0.6, -2.4, 1.8, 2.8], [4.2, -3.2, 5.2, 3]]) seg(ctx, p, Y + q, r, Y + s, 1.2, FIRE, 'butt');
  taper(ctx, [7, Y - 1, 12, Y - 2, 14, Y - 4 + f * 4, 18, Y - 4 + bite * 2 + f * 9], 10, 7, ASH); aFill(ctx, [9.6, Y - 6.6, 13.4, Y - 7.4 + f * 3, 14.4, Y + 1.6, 10.4, Y + 3.4], IRON, 1.2); for (const q of [-4.4, -1, 2]) aFill(ctx, [12, Y + q - 1.2, 12, Y + q + 1.2, 16, Y + q], IRON_L, 0.8); houndHead(ctx, 20, Y - 4.4 + bite * 2 + f * 12, o1, ASH, ASH_D, 0.1 + f * 0.3); ctx.restore(); leg(-8.4, 1, ASH); leg(9.6, -1, ASH);
}

// GAOLER: a cellar's worth of keys, no neck, and a hook on a chain for whoever stands at the edge of the wall.
const chain = (ctx, x0, y0, x1, y1, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n; disc(ctx, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag, 1.3, i % 2 ? IRON_L : IRON, 0.9); } };
const hook = (ctx, x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-1, -1.3, 5, -1.7, 9.4, -5, 12, -0.6, 9, 4.8, 4, 5.4, 7.6, 1.6, 8.2, -0.6, 5, 1.6, -1, 1.4], IRON_L, 1.2); ctx.restore(); };
function gaoler(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), sp = k.isWalk ? phase * TAU : 0, out = isAtk ? (phase < 0.36 ? 0 : phase < 0.52 ? easeOutCubic((phase - 0.36) / 0.16) : phase < 0.86 ? 1 - easeInCubic((phase - 0.52) / 0.34) : 0) : 0, whirl = isAtk && phase < 0.36;
  ctx.save(); ctx.translate(0, bob * 0.5); ctx.rotate(Math.sin(sp) * 0.04); hoofLegs(ctx, k, SKIN, SKIN_D, 3.6, -9); arm(ctx, 7, -17, 11 - stride, -12.4, 9.8 - stride * 2, -7.4, 3, SKIN_D, SKIN_D);
  const t = [-7.6, -7, -10.4, -12, -9, -18.6, -4, -22.6, 4.4, -22.6, 9.4, -18.6, 11.4, -12, 8.6, -7, 0, -5.4]; aFill(ctx, t, SKIN, 1.8); flat(ctx, [2.4, -14.6, 9.6, -13.6, 8.4, -8.4, 2, -7.2, -0.6, -10], SKIN_L); aHatch(ctx, t, -4, 1.6, 0.4); seg(ctx, 5, -10.6, 6, -9.6, 1.4, A_INK); // the belly
  aFill(ctx, [-9.8, -18, -5.6, -22.4, 8.8, -11, 9.6, -8.4, 7, -8], HIDE, 1.2); aFill(ctx, [-9.4, -9.6, 10.6, -9.6, 9, -6.4, -8.4, -6.4], COAL, 1.2); disc(ctx, 3.4, -5.4, 2.6, 'rgba(0,0,0,0)', 2.8); disc(ctx, 3.4, -5.4, 2.6, 'rgba(0,0,0,0)', 0.9); for (const [x, y] of [[1.4, -2.6], [4, -1.8], [6.4, -2.8]]) { seg(ctx, 3.4, -4, x + lag * 0.4, y + 1.6, 2.4, A_INK); seg(ctx, 3.4, -4, x + lag * 0.4, y + 1.6, 1.1, FIRE_L); }
  head(ctx, 3, -24.6, { horn: 'ram', s: 1.02, open: isAtk ? ease(phase) * 0.6 : 0 }); aFill(ctx, [1.6, -28.8, 9.4, -26.6, 9.6, -23, 7.6, -20.8, 2, -21.8], IRON, 1.3); aFill(ctx, [4, -27, 8.4, -25.8, 7.6, -24.4, 4.2, -25], FIRE_L, 0.7); for (const x of [4, 6, 8]) seg(ctx, x, -23.4, x, -21.6, 0.9, A_INK, 'butt'); // an iron mask
  const hx = mix(-7.4 - stride, 6.4, out), hy = mix(-8, -16.4, isAtk ? ease(phase, 0.12) : 0); if (whirl) { const a = phase * 34; chain(ctx, hx, hy - 1, hx + Math.cos(a) * 12, hy - 16 + Math.sin(a) * 5, 0, 5); hook(ctx, hx + Math.cos(a) * 12, hy - 16 + Math.sin(a) * 5, a + 1); } else if (out > 0.02) { chain(ctx, hx, hy, hx + 12 + out * 34, hy + 2, 3 * (1 - out), 9 + Math.round(out * 8)); hook(ctx, hx + 13 + out * 34, hy + 2, 0.1); } else { chain(ctx, hx, hy, hx - 1 + lag, -2.6, 0, 3); hook(ctx, hx - 1 + lag, -3, 1.5); }
  arm(ctx, -7.6, -18.4, mix(-11, -3, out), mix(-13, -14.6, isAtk ? 1 : 0), hx, hy, 3.4, SKIN, SKIN_D); aFill(ctx, [-12, -16.4, -11, -21.4, -6.4, -23.4, -3.4, -20.4, -5, -16.4], IRON, 1.5); ctx.restore();
}

// NIGHTMARE RIDER: the horse has not slept for a thousand years.
function thrown(ctx, d, h) { if (!d) return; const off = cl((d - 0.12) / 0.5), t = easeOutCubic(off); ctx.translate(-20 * t, h * off * off - Math.sin(off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
function nightmare(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, { lag } = gait(k), push = isAtk ? (phase < 0.32 ? -4 * easeOutCubic(phase / 0.32) : phase < 0.52 ? mix(-4, 8, easeInCubic((phase - 0.32) / 0.2)) : 8 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0, T = time + seed;
  const S = steed(ctx, k, { col: ASH_D, dark: COAL, hoof: FIRE, eye: FIRE_L, push, d,
    tail: (c, x, y) => { for (const [i, s] of [[2, 9], [1, 12], [0, 12]]) fire(c, x - 1 - i * 4.4, y + 6 + i * 3, s, T + i, 0.9); },
    mane: (c, x, y) => { for (let i = 3; i >= 0; i--) fire(c, x - 1 - i * 3.2, y + 0.6 + i * 4.6, 14 - i * 1.6, T + i * 1.3, 0.6); },
    mask: (c, x, y) => { aFill(c, [x - 1.6, y - 3.4, x + 3.4, y - 2.6, x + 9.4, y + 2.8, x + 6.4, y + 2.6, x + 2.8, y - 0.6], IRON, 1.1); aFill(c, [x + 2, y - 3, x + 6.6, y - 9, x + 4.4, y - 1.8], HORN, 1); },
    over: (c, Y) => { aFill(c, [-9, Y - 6.8, 5, Y - 7, 7, Y + 3.6, 1.4, Y + 1.6, -2.6, Y + 5, -6.4, Y + 1.8, -10, Y + 3.8], '#8c2a22', 1.4); hornFlame(c, -1.6, Y - 1.4, 3); } });
  ctx.save(); ctx.translate(-2 + S.push, -23.4 + S.bob); thrown(ctx, d, 20);
  aFill(ctx, [-3, -11, -8, -8, -15 - lag * 2, 1 + lag, -11 - lag * 2, 2.4 + lag, -9 - lag, -0.6, -5, 1.4], '#8c2a22', 1.3); ctx.save(); ctx.translate(0, 10); cuirass(ctx, 0.92); ctx.restore(); aLimb(ctx, 0.4, 0, 5, 3.6, 2.7, IRON); aLimb(ctx, 5, 3.6, 3, 9.4, 2.4, IRON); aFill(ctx, [1.6, 8.6, 4.4, 8.6, 7.4, 11.4, 1.6, 11.4], COAL, 1);
  head(ctx, 1.4, -15.4, { s: 0.96, horn: 'up', open: isAtk ? ease(phase) * 0.7 : 0 }); aFill(ctx, [-3.6, -16, -3.8, -20, 0, -22, 5, -20.6, 6.8, -18.4, 1, -19.2, -0.4, -16], IRON, 1.2);
  const q = isAtk ? ease(phase, 0.22) : 0; ctx.save(); ctx.translate(5 + q * 4, -4.4); ctx.rotate(mix(-0.5, 0.2, q) + (isWalk ? -0.05 : 0)); aLimb(ctx, -14, 0, 22, 0, 1.7, HIDE); aFill(ctx, [19, -2.6, 25, -3.4, 36, 0, 25, 3.4, 19, 2.6, 21, 0], IRON_L, 1.4); fire(ctx, 20, -0.6, 6.6, T * 1.2, 0.8, 1.1); ctx.restore(); arm(ctx, -3.4, -8, -1.6 + q, -3.4, 5 + q * 4, -4.4, 2.3, SKIN, SKIN_D); aFill(ctx, [-7, -5.6, -6.2, -10.4, -3, -12, -0.2, -9.8, -1, -6.4], IRON, 1.3); ctx.restore();
}

/** Leather wing, shoulder at (x, y): up -1 (down) .. 1 (up), s its size, c the skin. */
export function batWing(ctx, x, y, up, s, c = SKIN, bone = SKIN_D, back = 1) {
  const P = (px, py) => [x - px * s * back, y - (py * up + Math.abs(px) * 0.18) * s], W = P(9, 20), T = P(30, 28), A = P(34, 8), B = P(27, -6), C = P(15, -10), D = P(5, -7), mid = (p, q, k = 0.72) => [mix(x, (p[0] + q[0]) / 2, 1) * k + W[0] * (1 - k), (p[1] + q[1]) / 2 * k + W[1] * (1 - k)];
  aFill(ctx, [x, y, ...W, ...T, ...mid(T, A), ...A, ...mid(A, B), ...B, ...mid(B, C), ...C, ...mid(C, D, 0.86), ...D], c, 1.7); for (const p of [A, B, C]) seg(ctx, W[0], W[1], p[0], p[1], 1.5, bone, 'butt'); aLimb(ctx, x, y, W[0], W[1], 2.5 * s, bone); aLimb(ctx, W[0], W[1], T[0], T[1], 1.6 * s, bone); aFill(ctx, [W[0] - 1.4, W[1], W[0] + 1.6, W[1] - 5 * s, W[0] + 2, W[1] + 0.6], HORN, 0.9);
}
// FURY: leather wings, a barbed spear, and no patience.
function fury(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), dive = isAtk ? (phase < 0.34 ? -easeOutCubic(phase / 0.34) : phase < 0.54 ? mix(-1, 1, easeInCubic((phase - 0.34) / 0.2)) : 1 - easeOutCubic((phase - 0.54) / 0.46)) : 0, fl = d ? -0.6 : Math.sin((isWalk || isAtk ? phase * TAU : time * 5) + seed), Y = mix(-31 + Math.sin(time * 2 + seed) * 1.6 - fl * 1.8, -4, f) + dive * 11, up = 0.3 + fl * 0.75;
  ctx.save(); ctx.translate(dive * 5, Y); ctx.rotate(dive * 0.2 + 0.12 - f * 1.3); batWing(ctx, 1, -10, up, 0.86, SKIN_D, ASH_D);
  barb(ctx, -3, 1, Math.sin(time * 3 + seed) * 1.6, 0.9); for (const [s, c] of [[-1, SKIN_D], [1, SKIN]]) { aLimb(ctx, s, 0, 1.6 + s * 1.6, 6, 2.6, c); aLimb(ctx, 1.6 + s * 1.6, 6, -4 + s * 1.4, 11, 2, c); aFill(ctx, [-5.4 + s * 1.4, 10.4, -2.6 + s * 1.4, 11.4, -4.6 + s * 1.4, 15, -7 + s * 1.4, 13], COAL, 1); }
  ctx.save(); ctx.translate(0, 10); chest(ctx, { w: 0.86 }); aFill(ctx, [-4.6, -11.4, 4.2, -11.4, 3.8, -8, -4.4, -8], IRON, 1.1); ctx.restore(); head(ctx, 2.4, -16.4, { s: 0.94, horn: 'back', open: Math.max(0.2, dive) });
  batWing(ctx, -2, -9, up, 1, SKIN, SKIN_D); const p = isAtk ? ease(phase, 0.24) : 0; ctx.save(); ctx.translate(7 + dive * 4 * p, -3.6); ctx.rotate(mix(0.5, 0.42, p)); aLimb(ctx, -14, 0, 15, 0, 1.5, HIDE); aFill(ctx, [13, -1.4, 15, -4.6, 18.6, -1.8, 26, 0, 18.6, 1.8, 15, 4.6, 13, 1.4], IRON_L, 1.2); ctx.restore(); arm(ctx, 3.6, -7.4, 8, -7.4, 9.6 + dive * 3 * p, -2.2, 1.9, SKIN_D, SKIN_D); arm(ctx, -3, -7.4, -3.4, -3, 2 + dive * 3 * p, -6, 2.1, SKIN, SKIN_D); ctx.restore();
}

// PIT LORD: wings too small to carry him, an axe, and a whip of fire.
function lash(ctx, x, y, o, t) { // o 0: it trails on the ground behind him; 1: out in front
  const p = [], n = 16; for (let i = 0; i <= n; i++) { const u = i / n; p.push([x + mix(-u * 24, u * 58, o), y + mix(u * u * 32 + Math.sin(u * 9 + t * 3) * 1.6, u * 4 - Math.sin(u * Math.PI) * 16 * (1 - o) - Math.sin(u * 7 + t * 5) * 3 * (1 - u), o)]); }
  for (const [w, c] of [[5.4, A_INK], [3.2, FIRE], [1.3, FIRE_W]]) { ctx.beginPath(); p.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b)); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); } for (const i of [6, 11, 16]) fire(ctx, p[i][0], p[i][1] + 1, 6.4, t + i, 0.3, 1.1);
}
function pitLord(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, g = isWalk ? Math.sin(w) : 0, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.7)), T = time + seed, br = Math.sin(time * 1.6 + seed) * 0.5, bob = isWalk ? -Math.abs(Math.cos(w)) * 1.8 : br;
  const back = isAtk ? (phase < 0.36 ? easeOutCubic(phase / 0.36) : phase < 0.54 ? mix(1, -1, easeInCubic((phase - 0.36) / 0.18)) : -1 + easeOutCubic((phase - 0.54) / 0.46)) : 0, o = isAtk ? (phase < 0.36 ? 0 : phase < 0.54 ? easeInCubic((phase - 0.36) / 0.18) : 1 - easeOutCubic(cl((phase - 0.66) / 0.3))) : 0;
  ctx.save(); ctx.translate(-f * 6, f * 6); ctx.rotate(-f * 1.25);
  const leg = (s, c) => { const F = s * 7 + s * g * 8, u = isWalk ? Math.max(0, Math.cos(w) * s) * 3.4 : 0; aLimb(ctx, s * 5, -27, F + 5, -17 - u * 0.5, 8.4, c); aLimb(ctx, F + 5, -17 - u * 0.5, F - 2.4, -8 - u, 5.6, c); aLimb(ctx, F - 2.4, -8 - u, F + 0.4, -4 - u, 4.4, c); aFill(ctx, [F - 4.4, -5 - u, F + 3.8, -5 - u, F + 7, 0.6 - u, F - 5.4, 0.6 - u], COAL, 1.6); };
  leg(-1, SKIN_D); ctx.translate(0, bob); batWing(ctx, 0, -52, 0.62 + br * 0.08 + back * 0.12, 1.06, SKIN_D, ASH_D); taper(ctx, [-6, -26, -18, -20, -26, -8, -38, -14 - g * 2], 9, 2, SKIN); aFill(ctx, [-37, -11 - g * 2, -45, -13 - g * 2, -39, -20 - g * 2, -35, -15 - g * 2], SKIN, 1.3);
  ctx.save(); ctx.translate(0, -26); ctx.rotate(-back * 0.1); ctx.translate(0, 26);
  { const ax = 25 + g * 2, ay = -31; aLimb(ctx, 11, -48, 20, -40, 6.4, SKIN_D); aLimb(ctx, 20, -40, ax, ay, 5.6, SKIN_D); ctx.save(); ctx.translate(ax, ay); ctx.rotate(-1.02 + back * 0.2); aLimb(ctx, -14, 0, 26, 0, 2.8, HIDE); aFill(ctx, [15, -2, 13, -11, 20, -14, 28, -10.6, 29, -2, 29, 2, 27, 8, 22, 9.4, 16, 6], IRON, 1.8); seg(ctx, 15.4, -11.4, 27, -10, 1.8, FIRE, 'butt'); ctx.restore(); disc(ctx, ax, ay, 4, SKIN_D, 1.4); }
  const t = [-10, -24, -14, -36, -15, -48, -8, -56, 6, -57, 14, -50, 14.6, -40, 10.4, -24]; aFill(ctx, t, SKIN, 2.2); aHatch(ctx, t, -5, 1.9, 0.45); flat(ctx, [2, -52, 11, -48, 11, -42, 3, -40.6], SKIN_L); seg(ctx, 2, -40.4, 11, -42, 1.5, A_INK, 'butt'); for (const y of [-36, -32.4]) seg(ctx, 3, y, 11, y - 0.8, 1.3, A_INK, 'butt'); for (const [a, b, c, e] of [[-6, -50, -2, -44], [-2, -44, -5, -37], [-2, -44, 1, -46], [-5, -37, -2, -31]]) seg(ctx, a, b, c, e, 1.9, FIRE, 'butt'); // the fire in him shows
  aFill(ctx, [-12, -29, 11.6, -29, 11, -23, -11, -23], COAL, 1.6); hornFlame(ctx, 3, -26, 4.6); aFill(ctx, [-6, -23.4, 9, -23.4, 10 + g * 2, -12, 5 + g * 2, -9, 1 + g * 2, -13, -4 + g * 2, -10], '#8c2a22', 1.5);
  // the head, low between the shoulders
  ctx.save(); ctx.translate(10, -57); ctx.rotate(-back * 0.12); fire(ctx, -5.4, -6.6, 15, T, 0.6, 1.8); ctx.scale(1.66, 1.66); { hornAt(ctx, 3.4, -3.6, HORN_D, 'bull'); head(ctx, 0, 0, { horn: null, open: isAtk ? ease(phase) : 0.16 + br * 0.1, beard: true }); hornAt(ctx, -1.6, -4, HORN, 'bull'); } ctx.restore();
  batWing(ctx, -9, -50, 0.66 + br * 0.08 + back * 0.12, 1.16, SKIN, SKIN_D);
  // the whip arm
  const hx = mix(mix(-15 - g * 2, -13, Math.max(0, back)), 19, o), hy = mix(mix(-28, -64, Math.max(0, back)), -46, o), ex = mix(-20, 4, o), ey = mix(mix(-40, -54, Math.max(0, back)), -50, o); if (!d) lash(ctx, hx, hy, o, T); aLimb(ctx, -11, -50, ex, ey, 7, SKIN); aLimb(ctx, ex, ey, hx, hy, 6, SKIN); disc(ctx, hx, hy, 4.2, SKIN_D, 1.5);
  aFill(ctx, [-20, -43, -20.4, -52, -14, -58.4, -5.6, -56, -4, -48, -9.6, -43], IRON, 1.8); for (const [x, y, q] of [[-18.4, -53, -0.5], [-12, -57.4, 0]]) aFill(ctx, [x - 2.6, y + 1.6, x + q * 8, y - 9, x + 3, y], HORN, 1.2); seg(ctx, -18, -47, -6, -47.6, 1.6, FIRE, 'butt'); ctx.restore(); ctx.translate(0, -bob); leg(1, SKIN); ctx.restore();
}

// ------------------------------------------------------------------ the one in charge, and the builder
// DUKE ASMOREL: perfectly polite. He has a list of who sleeps where, and your Keep is on it as "with view".
function duke(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), T = time + seed, p = pole(isAtk, phase, 0.5, [8.4, -9.4 + lag * 0.3, -1.36], [0, -21, -2.3], [10, -12, 0.26]), g1 = along(p, 1.4), wv = Math.sin(time * 1.8) * 0.8;
  ctx.save(); ctx.translate(0, bob * 0.6);
  aFill(ctx, [-3, -20, -8, -17, -12.6 - lag, -8, -15 - lag * 2, 0 + wv * 0.4, -10.6 - lag * 2, -2, -8 - lag, 0.6, -5 - lag, -2, -1, 0.4, 3, -8], '#2b2230', 1.6); aFill(ctx, [-11.6 - lag, -8, -13.6 - lag * 2, -1.4, -10.8 - lag * 2, -3.4, -9.4, -10], FIRE, 0.6); // a cloak, burning at the hem
  fire(ctx, -12.4 - lag * 2, 0.4, 6, T, 0.4, 1.1); batWing(ctx, -2, -20, 0.5 + wv * 0.05, 0.62, SKIN_D, ASH_D);
  hoofLegs(ctx, k, SKIN, SKIN_D, 2.7); cuirass(ctx, 1.02); aFill(ctx, [-2, -19.6, 3.4, -19.8, 4.6, -10.4, -1.6, -10.4], '#8c2a22', 1); hornFlame(ctx, 1.6, -15, 3); aFill(ctx, [-5.2, -11, 5.2, -11, 5.2, -8.6, -5.2, -8.6], FIRE_L, 1.1); aFill(ctx, [-3, -8.8, 4, -8.8, 5 + stride, -1.8, 1.4 + stride, -3, -2.4 + stride, -1.4], '#8c2a22', 1.1);
  aFill(ctx, [-6.6, -17, -7, -23.6, -3.4, -21.4, 3.4, -21.6, 6, -23.4, 6.4, -18.4, 2.6, -18.6, -2.8, -18], '#2b2230', 1.4); // a high collar
  { const H = (x, y, c) => { ctx.save(); ctx.translate(x, y); ctx.scale(1.24, 1.2); hornAt(ctx, 0, 0, c, 'up'); ctx.restore(); }; H(4.8, -30, HORN_D); head(ctx, 1.4, -26.6, { s: 1.04, horn: null, beard: true, open: isAtk ? ease(phase) * 0.6 : 0 }); H(-1.4, -30.8, HORN); } aFill(ctx, [-3.6, -30.6, -4, -34.6, -1.4, -32.6, 0.8, -36, 2.8, -32.6, 5.8, -34, 5.6, -30], FIRE_L, 1.2); // a small crown, between the horns
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 30, -1.1, 0.1, p.slash); aLimb(ctx, -7, 0, 17, 0, 1.7, COAL); disc(ctx, -7.6, 0, 1.9, FIRE_L, 1); aFill(ctx, [15, -1.8, 16, -7.6, 26, -8, 19.6, -4.6, 19, -1.6, 32, 0, 19, 1.6, 19.6, 4.6, 26, 8, 16, 7.6, 15, 1.8], IRON_L, 1.4); disc(ctx, 17, 0, 2, FIRE, 1); if (p.a < -0.8) { ctx.rotate(-p.a); ctx.translate(Math.cos(p.a) * 30, Math.sin(p.a) * 30); fire(ctx, 0, 2, 7, T * 1.1, 0.3, 1.1); } ctx.restore(); arm(ctx, -3.8, -17.6, isAtk ? -2.4 : 1.6, -11.6, g1[0], g1[1], 2.5, SKIN, SKIN_D); aFill(ctx, [-8, -14.8, -7.4, -19.8, -3.6, -21.6, -0.6, -19, -1.6, -15.4], IRON, 1.4); seg(ctx, -6.8, -17, -2, -17.4, 1.1, FIRE, 'butt'); ctx.restore();
}
// SLAG MASON: he does not lay stones, he pours them.
function mason(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), T = time + seed, tip = isAtk ? cl((phase - 0.24) / 0.2) * (1 - cl((phase - 0.78) / 0.2)) : 0;
  ctx.save(); ctx.translate(0, bob * 0.6); barb(ctx, -4, -9, lag, 0.86); hoofLegs(ctx, k, SKIN, SKIN_D, 2.8); chest(ctx, { w: 1.06 }); aFill(ctx, [-2.4, -18.4, 4.4, -18, 5.6, -9.6, 5.4 + stride, -3.4, -2.8 + stride, -3.4, -3.2, -10], HIDE, 1.5); aFill(ctx, [-5.4, -11.4, 5.4, -11.2, 5.4, -9.2, -5.4, -9.4], COAL, 1); aLimb(ctx, -4, -9.6, -5.4, -4.4, 1.4, HIDE); aFill(ctx, [-8, -6, -3.2, -5.4, -3.6, -2.4, -8.2, -3], IRON_L, 1.1); // his hammer
  head(ctx, 1.4, -25.4, { horn: 'ram', s: 0.98 }); aFill(ctx, [-4.2, -27, 8, -26.6, 7.6, -23.8, 3, -23.4, -4, -25], COAL, 1); disc(ctx, 4.8, -25.2, 2.1, FIRE_L, 1.2); blob(ctx, 5.4, -25.8, 0.7, FIRE_W); // goggles
  const hx = 8.6, hy = -13 + lag * 0.3; ctx.save(); ctx.translate(hx, hy); ctx.rotate(tip * 0.8 - 0.1); aLimb(ctx, -14, 1, 8, 0, 1.6, IRON_L); if (tip < 0.4) fire(ctx, 14, -4.6, 7, T, 0.2, 1.1); aFill(ctx, [7.4, -4.8, 20.6, -4.8, 18.4, 4.2, 9.6, 4.2], IRON, 1.6); aFill(ctx, [8, -5.6, 20, -5.6, 20.6, -3.6, 7.4, -3.6], FIRE_L, 1.1); ctx.restore();
  if (tip > 0.5) { aFill(ctx, [25, -3.6, 28, -3.4, 28.6, -0.6, 32, 0.6, 22, 0.6, 25.4, -0.8], FIRE_L, 1.2); aFill(ctx, [24.4, -6, 27, -6, 28, -1, 25, -1], FIRE_L, 0.6); } arm(ctx, 4, -17, 9.4, -16.6, hx + 2.6, hy + tip * 2, 2.2, SKIN_D, COAL); arm(ctx, -4.2, -17.4, -6.4, -12.4, hx - 7, hy + 1.4 - tip * 5, 2.6, SKIN, COAL); ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: PIT_UNIT_TYPES[id], wide: true, shadow: [9, 4.2], ...def });
reg('pit_imp', { paint: imp, shadow: [7.4, 3.4], reach: [17, -10], variants: 3 });
reg('pit_guard', { paint: guard, reach: [34, -14], box: { w: 116, h: 96, ax: 46, ay: 70 } });
reg('pit_thrower', { paint: thrower, ranged: true, aim: -18 });
reg('pit_hound', { paint: hound, shadow: [17, 4.6], reach: [34, -15], box: { w: 120, h: 80, ax: 54, ay: 56 } });
reg('pit_gaoler', { paint: gaoler, shadow: [12.6, 5.2], reach: [56, -14], box: { w: 142, h: 96, ax: 46, ay: 70 } });
reg('pit_nightmare', { paint: nightmare, shadow: [19, 5], reach: [42, -22], customDeath: true, box: { w: 150, h: 124, ax: 66, ay: 90 } });
reg('pit_fury', { paint: fury, shadow: [13, 4.2], reach: [30, -22], customDeath: true, box: { w: 130, h: 136, ax: 66, ay: 102 } });
reg('pit_lord', { paint: pitLord, heavy: true, shadow: [24, 8], reach: [74, -42], customDeath: true, box: { w: 230, h: 170, ax: 104, ay: 128 } });
reg('pit_duke', { paint: duke, shadow: [10, 4.6], reach: [32, -10], box: { w: 124, h: 116, ax: 54, ay: 88 } });
reg('pit_mason', { paint: mason, reach: [28, -4] });
