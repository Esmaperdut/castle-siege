// js/tombArt.js
// The Patient Dynasty, drawn simple and bold: old yellow bone, linen, gold and royal violet, black lacquer.
// Badge: a golden eye. Unlike the Undead Host they are dressed for eternity: masks, headcloths, painted lids.
// Meta: js/tombMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { TOMB_UNIT_TYPES } from './tombMeta.js';
import { mix, disc, gait, blow, arm, pole, along, crumble, wingBeat } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
export const BONE = '#e9d8a6', BONE_D = '#bda670', LINEN = '#f5eeda', LINEN_D = '#cdbf9c', GOLD = '#f0b532', GOLD_L = '#ffe9a6', GOLD_D = '#b27a1f', VIOLET = '#6d50a4', VIOLET_L = '#b9a3e6', VIOLET_D = '#453070', LACQ = '#2c2834', LACQ_L = '#6c6580', SAND = '#dcbc7e', SAND_D = '#ab884b', SAND_L = '#f2dcaa', BRONZE = '#cf8f45';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** The badge: a painted eye that does not close. */
export function openEye(ctx, x, y, r) { aFill(ctx, [x - r, y, x - r * 0.4, y - r * 0.55, x + r * 0.4, y - r * 0.55, x + r, y, x + r * 0.4, y + r * 0.45, x - r * 0.4, y + r * 0.45], LINEN, 1.1); disc(ctx, x, y - r * 0.05, r * 0.36, VIOLET, 0.8); seg(ctx, x - r * 0.2, y + r * 0.5, x - r * 0.5, y + r * 1.05, 1.2, A_INK, 'butt'); seg(ctx, x - r * 0.9, y - r * 0.75, x + r * 0.9, y - r * 0.75, 1.3, A_INK, 'butt'); }
/** Striped headcloth and golden death mask, face to +X. o: { face, cloth, stripe, snake, beard } */
export function maskHead(ctx, x, y, { s = 1, face = GOLD, cloth = VIOLET, stripe = GOLD, snake = true, beard = true, rot = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); if (beard) aFill(ctx, [3, 4.6, 5.4, 4.6, 5.8, 9.4, 4, 10], LACQ, 1);
  aFill(ctx, [-0.6, -4.6, 4.6, -5, 5.6, -2, 7.4, 0.8, 5.8, 1.6, 6, 3.6, 4.4, 5.6, 0, 5.4], face, 1.4); aFill(ctx, [1.6, -1.6, 3.6, -2.8, 5.4, -1.4, 3.6, -0.6], LINEN, 0.7); blob(ctx, 3.8, -1.6, 0.8, A_INK); seg(ctx, 0.2, -1.4, 2, -1.5, 1.1, A_INK, 'butt'); seg(ctx, 1.4, -3.8, 5.2, -3.9, 1.1, A_INK, 'butt'); seg(ctx, 3.6, 3.5, 5.8, 3.4, 0.9, A_INK, 'butt');
  const c = [-1.4, -8.4, 3.4, -7.6, 5.4, -4.6, 1, -4, 0.2, 1.6, 1.6, 8.6, -5.4, 8.6, -8, 3, -6.4, -5]; aFill(ctx, c, cloth, 1.5); for (const [a, b, e, f] of [[-3.8, -7, 1.6, -4.4], [-6.4, -3.4, 0, -1.8], [-7, 0.4, -0.2, 1.2], [-6.8, 4, 0.4, 4.2], [-5.4, 7, 1, 6.8]]) seg(ctx, a, b, e, f, 1.4, stripe, 'butt');
  if (snake) aFill(ctx, [3.6, -7, 5.2, -11.4, 7.8, -10.4, 6.6, -8.8, 6.2, -5.4], GOLD, 1); ctx.restore();
}
/** Yellow skull under a linen headcloth. */
function skullHead(ctx, x, y, { s = 1, gape = 0, cloth = LINEN, stripe = VIOLET, rot = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); aFill(ctx, [0, 3, 5, 3, 4.4, 6.4 + gape, 1.2, 6.4 + gape], BONE, 1.2); aFill(ctx, [-3, -5, 3.6, -6, 6, -2.6, 5.4, 0.2, 6.6, 2.4, 5.4, 4, 0, 4, -3, 2], BONE, 1.4); aFill(ctx, [0.8, -3, 4.4, -3.2, 4.4, 0.2, 1.6, 0.6], A_INK, 0.4); blob(ctx, 2.9, -1.3, 1, GOLD_L); for (const e of [2, 3.8]) seg(ctx, e, 2.8, e, 4.8 + gape * 0.3, 0.8, A_INK, 'butt');
  const c = [-1.8, -8.2, 3.4, -7.6, 6, -4.4, 0.6, -3.8, -0.8, 1.4, 0.2, 8, -5.6, 7.6, -7.8, 2.6, -6.4, -5]; aFill(ctx, c, cloth, 1.4); for (const [a, b, e, f] of [[-4.4, -6.6, 1, -4], [-6.8, -1.6, -0.6, -0.4], [-7, 3.4, -0.6, 3.6]]) seg(ctx, a, b, e, f, 1.7, stripe, 'butt'); ctx.restore();
}
function boneLegs(ctx, k, c = BONE, w = 2) {
  const { stride } = gait(k); for (const s of [-1, 1]) { const fx = s * 2.6 + s * stride * 5, up = k.isWalk ? Math.max(0, Math.cos(k.phase * TAU) * s) * 2.6 : 0, kx = (s * 1.4 + fx) / 2 + 1.2, ky = -6 - up * 0.6; aLimb(ctx, s * 1.4, -11, kx, ky, w, s < 0 ? BONE_D : c); aLimb(ctx, kx, ky, fx, -1.4 - up, w, s < 0 ? BONE_D : c); aFill(ctx, [fx - 1.8, -2 - up, fx + 1.4, -2.2 - up, fx + 4.4, -0.6 - up, fx + 4.4, 0.4 - up, fx - 1.8, 0.4 - up], s < 0 ? BONE_D : c, 1.1); }
}
/** Ribs, a wide gold collar, and a pleated kilt. */
function trunk(ctx, stride, { kilt = LINEN, sash = VIOLET } = {}) {
  aFill(ctx, [-4.4, -17.6, 3.8, -18.4, 4.6, -15.4, 3.4, -11.6, -3, -11.6], BONE, 1.4); for (const y of [-14.6, -12.8]) seg(ctx, -0.8, y, 4, y, 1, A_INK, 'butt'); aFill(ctx, [-5.4, -16.6, -4, -19.4, 3.4, -19.8, 5.2, -17.2, 3, -15.2, -2.4, -14.8], GOLD, 1.3); for (const x of [-2.4, 0.4, 3]) seg(ctx, x, -18.8, x, -15.8, 0.9, A_INK, 'butt');
  aFill(ctx, [-4.2, -12, 4.2, -12, 6 + stride, -5.4, -5.6 + stride, -5.4], kilt, 1.4); for (const x of [-2, 0.4]) seg(ctx, x, -10.4, x * 1.3 + stride * 0.8, -6, 0.8, A_INK, 'butt'); aFill(ctx, [1.6, -12, 4, -12, 5.6 + stride, -4, 2.4 + stride, -4], sash, 1);
}
/** Sickle sword, grip at (0, 0), blade to +X. */
function sickle(ctx, s = 1) { ctx.save(); ctx.scale(s, s); aLimb(ctx, -2.4, 0, 5, 0, 1.3, LACQ); aFill(ctx, [5, -1.5, 9, -1.8, 12, -5.6, 17.4, -6, 21, -1.6, 20, 2, 16.4, -1.8, 13.6, -1.6, 10.4, 1.7, 5, 1.5], BRONZE, 1.4); seg(ctx, 13, -4, 18, -3.8, 1, GOLD_L, 'butt'); ctx.restore(); }

// LIDBEARER: the line soldier. He was buried with everything he would need, and he has brought the lid.
function lid(ctx) {
  aFill(ctx, [-3.4, -14.4, 3.4, -14.4, 6, -11, 7.2, -5, 6, 6.6, 4.2, 12, -4.2, 12, -6, 6.6, -7.2, -5, -6, -11], VIOLET, 1.8); aFill(ctx, [-3.2, -12, 3.2, -12, 3.4, -7, 0, -4.4, -3.4, -7], GOLD, 1.2); for (const s of [-1, 1]) seg(ctx, s * 1.7 - 0.9, -9.4, s * 1.7 + 0.9, -9.4, 1.4, A_INK, 'butt'); seg(ctx, -0.9, -6.6, 0.9, -6.6, 0.9, A_INK, 'butt');
  aFill(ctx, [-6.7, -3.6, 0, -1.4, 6.7, -3.6, 6.4, 0, 0, 2.4, -6.4, 0], GOLD, 1.1); for (const y of [5.4, 9]) seg(ctx, -5.6 + (y - 5) * 0.3, y, 5.6 - (y - 5) * 0.3, y, 1.7, GOLD, 'butt'); seg(ctx, 0, 3, 0, 11.4, 1.1, GOLD, 'butt');
}
function lidbearer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), d = k.state === 'death', b = isAtk ? blow(phase, 0.5, 2.7 - TAU, -2.2, 0.2) : { a: 2.7 + stride * 0.14, slash: 0 }, sway = Math.sin(k.time * 1.7 + k.seed) * 0.04;
  const legs = () => boneLegs(ctx, k), ribs = () => trunk(ctx, stride), head = () => skullHead(ctx, 0.8, -25.4, { s: 1.06, gape: isAtk ? ease(phase) * 1.4 : 0, rot: sway }), sword = () => { ctx.save(); ctx.translate(-3.6, -16.4); ctx.rotate(b.a); aSlash(ctx, 23, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7, 0, 1.9, BONE_D); ctx.translate(7, 0); ctx.rotate(isAtk ? 0.3 * (1 - ease(phase)) : 0.3); sickle(ctx, 0.9); disc(ctx, 0, 0, 1.6, BONE_D, 1); ctx.restore(); }, shield = () => { ctx.save(); ctx.translate(10 + (isAtk ? Math.sin(phase * Math.PI) * 1.8 : 0), -10.6 + lag * 0.2); ctx.rotate(0.05); ctx.scale(0.9, 0.84); lid(ctx); ctx.restore(); };
  if (d) { crumble(ctx, phase, [[0, -6, -1, 4.6, 1.4, 0.12, legs], [-6, -14, -10, 12, -1.1, 0.06, sword], [0, -14, -3, 9.6, -1.5, 0.16, ribs], [10, -11, 5, 6.6, 1.42, 0, shield], [1, -23, -13, 19.6, -4.2, 0.2, head]]); return; }
  ctx.save(); ctx.translate(0, bob * 0.6); sword(); legs(); ribs(); head(); shield(); ctx.restore();
}
// TOMB BOWMAN: takes his time. His arrow turns in the air and finds the man behind the shield.
function bow(ctx, pull) { const p = [[-4, -15], [0.4, -13], [4.4, -7], [2, 0], [4.4, 7], [0.4, 13], [-4, 15]]; for (const [w, c] of [[4.4, A_INK], [2.4, VIOLET]]) { ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); } for (const y of [-14, 14]) seg(ctx, -4, y * 1.07, -1, y, 2.6, GOLD, 'butt'); seg(ctx, 2, -2.4, 2, 2.4, 3.4, GOLD, 'butt'); ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(-4 - pull * 9, 0); ctx.lineTo(-4, 15); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke(); }
function bowman(ctx, k) {
  const { isAtk, phase } = k, { stride, bob } = gait(k), up = isAtk ? cl(phase / 0.2) * (1 - cl((phase - 0.8) / 0.2)) : 0, pull = isAtk && phase < 0.55 ? cl((phase - 0.18) / 0.26) : 0, hx = mix(9.6 + stride, 12.6, up), hy = mix(-9.4, -17, up), a = mix(0.86, -0.06, up);
  const legs = () => boneLegs(ctx, k), ribs = () => { aFill(ctx, [-7.6, -20.6, -4.4, -22, -2.4, -11, -5.6, -10], LACQ, 1.3); for (const e of [0, 1.8]) seg(ctx, -7 + e * 1.4, -21 - e * 0.3, -8 + e * 1.4, -25 - e * 0.3, 1.6, GOLD, 'butt'); trunk(ctx, stride, { sash: GOLD }); }, head = () => skullHead(ctx, 0.8, -25, { s: 1.04, cloth: VIOLET, stripe: LINEN, rot: isAtk ? 0 : Math.sin(k.time * 1.4 + k.seed) * 0.05 });
  const arms = () => { arm(ctx, 3, -16.4, (3 + hx) / 2 + 0.6, mix(-11.6, -15.4, up), hx, hy, 1.8, BONE, BONE); ctx.save(); ctx.translate(hx - 2 * Math.cos(a), hy); ctx.rotate(a); ctx.scale(0.88, 0.88); bow(ctx, pull); if (pull > 0) { seg(ctx, -4 - pull * 9, 0, 9, 0, 1.5, A_INK); aFill(ctx, [8, -1.8, 12.6, 0, 8, 1.8], BRONZE, 0.8); } ctx.restore(); const rx = pull > 0 ? hx - 6 - pull * 9 : mix(-2.4 - stride * 2, hx - 8, up), ry = mix(-10, hy + 0.4, up); arm(ctx, -3, -16.4, mix(-5, -5.4, up), mix(-12.6, -13.6, up), rx, ry, 1.8, BONE, BONE); };
  if (k.state === 'death') { crumble(ctx, phase, [[0, -6, 1, 4.6, -1.4, 0.12, legs], [0, -14, -3, 9.6, -1.5, 0.16, ribs], [9, -12, 6, 9.4, 1.3, 0.04, arms], [1, -23, 11, 19.6, 4.2, 0.2, head]]); return; }
  ctx.save(); ctx.translate(0, bob * 0.6); shooter(k, () => { legs(); ribs(); head(); }, arms); ctx.restore();
}
// MUMMY: the crowd. Servants, cooks and clerks, all buried with their king; nobody counted them. Three kinds, so that a
// hundred of them do not march in step: reaching, one arm lost, jaw hanging.
let WRAP = '#f3ebd3', WRAP_D = '#b5a274';
function mummy(ctx, k) {
  const { isAtk, isWalk, phase, time, seed } = k, v = ((Math.floor(seed) % 3) + 3) % 3, w = phase * TAU, st = isWalk ? Math.sin(w) : 0, sway = isWalk ? Math.sin(w) * 0.07 : Math.sin(time * 1.3 + seed * 2) * 0.05, fl = Math.sin(time * 2.2 + seed) * 1.2 - st;
  const up = isAtk ? (phase < 0.34 ? easeOutCubic(phase / 0.34) : phase < 0.54 ? mix(1, -0.7, easeInCubic((phase - 0.34) / 0.2)) : -0.7 * (1 - easeOutCubic((phase - 0.54) / 0.46))) : 0, band = (...p) => seg(ctx, ...p, 1.1, WRAP_D, 'butt');
  const leg = (s, c) => { const f = s * 2.6 + s * st * (s > 0 ? 5 : 3.4), l = isWalk && s > 0 ? Math.max(0, Math.cos(w)) * 2 : 0; aLimb(ctx, s * 1.8, -10, (s * 1.8 + f) / 2 + 1, -5.4 - l * 0.5, 2.9, c); aLimb(ctx, (s * 1.8 + f) / 2 + 1, -5.4 - l * 0.5, f, -1.8 - l, 2.6, c); aFill(ctx, [f - 2.2, -2.8 - l, f + 1.8, -2.8 - l, f + 4.8, -0.8 - l, f + 4.8, 0.4 - l, f - 2.2, 0.4 - l], c, 1.1); if (s > 0) band(f - 1.4, -4.4 - l, f + 2, -3.4 - l); };
  const legs = () => { leg(-1, WRAP_D); leg(1, WRAP); }, claw = (x, y, a) => { for (const e of [-0.5, 0, 0.5]) seg(ctx, x, y, x + Math.cos(a + e) * 4.6, y + Math.sin(a + e) * 4.6, 1.8, A_INK); disc(ctx, x, y, 1.7, BONE, 1); };
  const far = () => { const x = 11 - up * 1.4, y = -15.4 - up * 8; arm(ctx, 2.6, -18, 6.8, -15.4 - up * 3, x, y, 2.2, WRAP_D, WRAP_D); claw(x + 1, y, 0.3 - up * 0.5); };
  const trunk = () => { const t = [-4.6, -8.6, -5.6, -14.6, -3, -20.4, 3, -21, 5.6, -16, 4, -8.6, 0, -7.4]; aFill(ctx, [-4, -18, -7.4, -14, -9.6 + fl, -7, -7.8 + fl, -6.6, -4.4, -11], WRAP_D, 1); aFill(ctx, t, WRAP, 1.6); aHatch(ctx, t, -3, 1.5, 0.35); for (const [a, b, c, d] of [[-4.6, -17.6, 4.6, -19.2], [-5.4, -14.4, 5.2, -16], [-5, -11, 4.8, -12.6]]) band(a, b, c, d); if (v !== 2) { aFill(ctx, [0.6, -15.4, 4.4, -15.8, 4, -11.8, 1.2, -11.6], A_INK, 0.4); for (const y of [-14.4, -12.8]) seg(ctx, 0.8, y, 4.2, y - 0.2, 1.1, BONE, 'butt'); } aFill(ctx, [-5, -10, 4.4, -10, 4.2, -7.8, -4.8, -7.8], VIOLET, 1); };
  const head = () => { const g = isAtk ? ease(phase) * 1.8 : v === 2 ? 1.4 : 0; ctx.save(); ctx.translate(3.4, -25); ctx.rotate((v === 1 ? 0.2 : v === 2 ? -0.08 : 0.06) + sway); aFill(ctx, [-3.6, 1, -8, 3 + fl * 0.4, -10.6, 7.4 + fl, -8.6, 8 + fl, -3, 4], WRAP, 1); aFill(ctx, [-1.4, 3, 4.4, 3, 3.8, 6 + g, 0, 6 + g], A_INK, 1); aFill(ctx, [-0.8, 4.4 + g, 4, 4.4 + g, 3.4, 6.8 + g, 0, 6.8 + g], WRAP, 1); aFill(ctx, [-5, 3.4, -5.8, -2.6, -2.6, -6.6, 2.8, -6.6, 5.6, -3, 5.4, 1.4, 4.4, 3.4], WRAP, 1.5); band(-5.4, -3.4, 3.6, -5.4); band(-5.2, 1.6, 5, 2.4); aFill(ctx, [-1, -2.6, 5.4, -3, 5.4, 0.2, -0.4, 0.4], A_INK, 0.5); disc(ctx, 3, -1.3, 1.25, VIOLET_L, 0.4); blob(ctx, 3.2, -1.4, 0.6, '#ffffff'); ctx.restore(); };
  const near = () => { if (v === 1) { aLimb(ctx, -2.8, -18, -5.4, -13.4, 2.4, WRAP); seg(ctx, -5.4, -13, -6.4, -10.4, 1.8, A_INK); seg(ctx, -5.4, -13, -6.2, -10.8, 0.9, BONE, 'butt'); return; } const x = 9.4 - up * 2, y = -11 - up * 11; aFill(ctx, [2, -14 - up * 4, 5, -13 - up * 5, 4 + fl * 0.6, -4 - up * 3, 2.4 + fl * 0.6, -4.4 - up * 3], WRAP_D, 0.9); arm(ctx, -2.4, -18, 2.6, -13.6 - up * 5, x, y, 2.4, WRAP, WRAP); band(4.6, -14.6 - up * 7, 5.8, -10.4 - up * 7); claw(x + 1, y, 0.4 - up * 0.6); };
  if (k.state === 'death') { crumble(ctx, phase, [[8, -15, 6, 12, 1.1, 0.04, far], [0, -6, -1, 4.6, 1.35, 0.12, legs], [0, -14, -4, 9.6, -1.45, 0.16, () => { trunk(); near(); }], [3, -25, -15, 21, -3.8, 0.2, head]]); return; }
  ctx.save(); ctx.translate(0, isWalk ? -Math.abs(Math.cos(w)) * 1 : 0); far(); legs(); ctx.rotate(sway * 0.5); trunk(); head(); near(); ctx.restore();
}
// GRAVE BEETLE: digs. What your wall is built on does not interest it.
function beetle(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, w = phase * TAU, bite = isAtk ? (phase < 0.3 ? -easeOutCubic(phase / 0.3) : phase < 0.48 ? mix(-1, 1, easeInCubic((phase - 0.3) / 0.18)) : 1 - easeOutCubic((phase - 0.48) / 0.52)) : 0, jaw = isAtk ? Math.max(0, -bite) : 0.25 + Math.sin(time * 3 + seed) * 0.15, f = cl(d / 0.5);
  ctx.save(); if (d) { ctx.translate(-4 * f, -Math.sin(f * Math.PI) * 12 - 13 * easeInCubic(f)); ctx.rotate(-Math.PI * easeOutCubic(f)); } ctx.translate(bite * 4, 0);
  const L = (i, near) => { const s = isWalk ? Math.sin(w * 2 + i * 2.1 + (near ? 0 : Math.PI)) : 0, x = -8 + i * 7, up = Math.max(0, isWalk ? Math.cos(w * 2 + i * 2.1 + (near ? 0 : Math.PI)) : 0) * 2, fx = x + (i - 1) * 10 + s * 3.4 + (near ? 0 : 2.4), c = near ? LACQ : '#1d1a24', lift = d > 0.4 ? 4 + Math.sin(time * 14 + i) * 1.2 * (1 - d) : 0; const kx = x + (i - 1) * 6 + s * 1.6, ky = -8.6 + (near ? 1.4 : -1) - up; aLimb(ctx, x, -5, kx, ky, 1.7, c); aLimb(ctx, kx, ky, fx, -0.4 - up - lift, 1.3, c); seg(ctx, fx, -0.2 - up - lift, fx + 2.6, 0.2 - up - lift, 1.3, A_INK); };
  for (const i of [0, 1, 2]) L(i, false); const br = isWalk ? Math.sin(w * 2) * 0.5 : Math.sin(time * 2.4 + seed) * 0.4; ctx.translate(0, br - 2);
  aFill(ctx, [7, -4.4, 6.4, -12, 11, -14, 16.4, -10.6, 17.6, -6, 14, -3.4], LACQ, 1.6); aFill(ctx, [13, -11.6, 15, -19, 21.6, -22.4, 19.4, -17, 17.6, -9], GOLD, 1.4); // the horn
  for (const s of [0, 1]) { ctx.save(); ctx.translate(16, -6 + s * 1.4); ctx.rotate((s ? 1 : -1) * jaw * 0.7); aFill(ctx, [0, -1.4, 5.4, s ? 0.4 : -3, 9.6, s ? -1.4 : 1.4, 5, s ? 2.6 : -0.2, 0, 1.6], GOLD_D, 1.1); ctx.restore(); }
  blob(ctx, 14, -8.4, 1.5, GOLD_L);
  const sh = [-16, -5, -15.4, -11.6, -10, -17.6, -1, -19.4, 6, -16.6, 9, -10, 8, -4.4, -6, -2.8]; aFill(ctx, sh, VIOLET_D, 1.8); flat(ctx, [-12, -13, -7, -16.6, -0.6, -17.6, 3, -15.8, -4, -14, -10, -9], VIOLET); flat(ctx, [-9, -14, -5.4, -16, -1.4, -16.4, -6, -13.6], VIOLET_L); aFill(ctx, [-16, -5, -6, -2.8, 8, -4.4, 8.6, -7, -6, -5.6, -15.8, -8], GOLD, 1.2); seg(ctx, -15, -11, 8, -10.4, 1.1, A_INK, 'butt'); aFill(ctx, [4, -17.4, 7.6, -15.6, 10.4, -9.4, 9.4, -4.6, 6.4, -4.6, 7, -10], GOLD, 1.2);
  ctx.translate(0, 2 - br); for (const i of [0, 1, 2]) L(i, true); ctx.restore();
}
/** The jackal's face of the Embalmer; nobody has seen what is under it. */
function jackal(ctx, x, y, open = 0) { ctx.save(); ctx.translate(x, y); for (const [e, c] of [[-1.6, '#1d1a24'], [1.4, LACQ]]) { aFill(ctx, [e - 3.4, -3, e - 2.4, -13.6, e + 2.4, -4.6], c, 1.4); if (e > 0) flat(ctx, [e - 1.8, -5, e - 1.6, -10.4, e + 0.8, -5], GOLD); } ctx.save(); ctx.rotate(open * 0.3); aFill(ctx, [0, 1.6, 10, 1.6, 9, 3.8, 1, 4], LACQ, 1.1); ctx.restore(); aFill(ctx, [-5.6, 3, -5.4, -3, -1.6, -6, 3.2, -5.4, 6, -2.6, 13.4, -1, 13.6, 1.4, 4.4, 2.2, 0, 4.6], LACQ, 1.5); aFill(ctx, [0.6, -2.4, 3.4, -3, 5, -1.6, 2.4, -1], GOLD, 0.6); seg(ctx, 5.4, -1.4, 12.4, 0, 1.1, GOLD, 'butt'); blob(ctx, 13, -0.6, 1, GOLD_L); aFill(ctx, [-6.4, 1, -1.6, 4.4, -1, 8.4, -7, 8], VIOLET, 1.2); seg(ctx, -6.4, 4.4, -1.4, 6.4, 1.3, GOLD, 'butt'); ctx.restore(); }
/** Jar with a lid shaped like a head. */
export function jar(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-3.4, -4, 3.4, -4, 4.4, 0, 2.6, 6, -2.6, 6, -4.4, 0], LINEN, 1.3); seg(ctx, -4, 0.6, 4, 0.6, 1.6, VIOLET, 'butt'); aFill(ctx, [-3, -4, -3.4, -8, 0, -10, 3.4, -8, 3, -4], GOLD, 1.2); for (const e of [-1.2, 1.2]) blob(ctx, e, -6.8, 0.7, A_INK); ctx.restore(); }
// EMBALMER: picks up the pieces. As long as he works, the fallen are only waiting.
function embalmer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), b = isAtk ? blow(phase, 0.5, 0.9, -1.9, 0.3) : { a: 0.9 + stride * 0.12, slash: 0 }; ctx.save(); ctx.translate(0, bob * 0.6);
  arm(ctx, 2.6, -17.4, 6.6, -15, 9.4, -14 + lag * 0.4, 2.2, LINEN_D, LINEN_D); jar(ctx, 11, -14.6 + lag * 0.4, 0.94);
  for (const s of [-1, 1]) { const fx = s * 2.4 + s * stride * 4, up = k.isWalk ? Math.max(0, Math.cos(phase * TAU) * s) * 2 : 0; aFill(ctx, [fx - 2.4, -5 - up, fx + 2, -5 - up, fx + 4.6, -0.8 - up, fx + 4.6, 0.4 - up, fx - 2.4, 0.4 - up], s < 0 ? LINEN_D : LINEN, 1.2); }
  const t = [-5.2, -18.4, 3.6, -19.4, 5.4, -15, 5.2, -8, 6.6 + stride, -3, -5.8 + stride, -3, -5.6, -10]; aFill(ctx, t, LINEN, 1.6); for (const [a, c, e, f] of [[-5, -16, 5, -13.6], [-5.4, -11.6, 5, -14.4], [-5.4, -10, 5.2, -7.4], [-5.6, -5.4, 5.6, -8.4]]) seg(ctx, a, c, e, f, 1, LINEN_D, 'butt'); aHatch(ctx, t, -3, 1.6, 0.3); aFill(ctx, [-5.6, -10.6, 5.3, -10.8, 5.3, -8.4, -5.6, -8.2], VIOLET, 1.1); aFill(ctx, [0, -8.6, 3, -8.6, 4 + stride, -2, 0.8 + stride, -2.4], VIOLET, 1.1); aFill(ctx, [-5.8, -17, -4, -20.4, 3.6, -20.6, 5.6, -17.4, 0, -15], GOLD, 1.3); for (const x of [-2.6, 0.2, 3]) seg(ctx, x, -19.6, x, -16.4, 0.9, A_INK, 'butt');
  aFill(ctx, [-5.4, -13, -8.6 - lag, -8, -10 - lag * 2, -3, -7.4 - lag * 2, -3.6, -5, -9], LINEN, 1.1); jackal(ctx, 0.8, -24.8, isAtk ? ease(phase) : 0);
  ctx.save(); ctx.translate(-3.4, -16.8); ctx.rotate(b.a); aSlash(ctx, 26, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 7.4, 0, 2.3, LINEN); ctx.translate(7.4, 0); ctx.rotate(isAtk ? -0.4 * (1 - ease(phase)) : -0.4); aLimb(ctx, -7, 0, 14, 0, 1.4, BRONZE); aFill(ctx, [13, -1.3, 19.6, -1.6, 22.4, 2, 20.6, 6.6, 15.8, 7, 18.6, 4.6, 18.6, 2, 13, 1.3], BRONZE, 1.3); disc(ctx, 0, 0, 1.9, LINEN, 1.1); ctx.restore(); ctx.restore();
}

// ------------------------------------------------------------------ CHARIOT
export function spokes(ctx, x, y, r, rot, sq = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(sq, 1); for (const [w, c] of [[4.6, A_INK], [2.2, GOLD]]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); } for (let i = 0; i < 6; i++) { const a = rot + (i / 6) * TAU; seg(ctx, 0, 0, Math.cos(a) * (r - 1.6), Math.sin(a) * (r - 1.6), 2.6, A_INK, 'butt'); seg(ctx, 0, 0, Math.cos(a) * (r - 1), Math.sin(a) * (r - 1), 1, GOLD_L, 'butt'); } disc(ctx, 0, 0, 2.6, VIOLET, 1.1); ctx.restore(); }
function boneHorse(ctx, k, X, fold, lunge) {
  const { isWalk, phase, time, seed } = k, w = phase * TAU, g = (o) => (isWalk ? Math.sin(w + o) : 0), Y = -20 + fold * 13 + (isWalk ? Math.sin(w * 2) * 1 : 0), leg = (x, o, c) => { const s = g(o), up = isWalk ? Math.max(0, Math.cos(w + o)) * 4 : 0, F = x + s * 8 + fold * (x > X ? 8 : -7), kx = x + s * 4 + 2 * (x > X ? 1 : -1) + fold * 4; aLimb(ctx, x, Y + 4, kx, (Y + 4) * 0.5 - up * 0.6, 2.3, c); aLimb(ctx, kx, (Y + 4) * 0.5 - up * 0.6, F, -2 - up, 1.8, c); aFill(ctx, [F - 1.8, -3 - up, F + 1.6, -3 - up, F + 3.4, 0.4 - up, F - 2, 0.4 - up], LACQ, 1); };
  leg(X - 9, 0.4, BONE_D); leg(X + 9, 3.4, BONE_D); const sw = Math.sin(time * 2 + seed);
  aFill(ctx, [X - 12, Y - 3, X - 17, Y - 2 + sw, X - 20, Y + 8 + sw, X - 16.4, Y + 7, X - 12.4, Y + 1], LACQ, 1.2); aFill(ctx, [X - 13, Y + 3, X - 12.6, Y - 4, X - 6, Y - 6.4, X + 7, Y - 6, X + 12.6, Y - 3, X + 12, Y + 3.6, X + 4, Y + 5.6, X - 8, Y + 5], BONE, 1.6); for (const e of [5.4, 8.6]) seg(ctx, X + e, Y - 3.6, X + e - 0.6, Y + 4.2, 1.3, A_INK, 'butt');
  aFill(ctx, [X - 12, Y - 5, X - 4, Y - 7, X + 3.6, Y - 6.6, X + 3.6, Y + 5, X + 0.6, Y + 8.6, X - 2.6, Y + 5.4, X - 6, Y + 8.6, X - 9.4, Y + 5, X - 12.6, Y + 7], VIOLET, 1.5); seg(ctx, X - 12, Y + 3, X + 3.6, Y + 2.6, 1.7, GOLD, 'butt'); openEye(ctx, X - 4, Y - 1.6, 3.6);
  const hx = X + 20 + lunge * 4, hy = Y - 15 + lunge * 8 + fold * 15 + (isWalk ? Math.sin(w * 2 + 1) * 1.4 : sw * 0.6); aFill(ctx, [X + 6, Y - 5, X + 12.6, Y, hx + 0.4, hy + 4.4, hx - 5, hy - 3], BONE, 1.5); for (const t of [0.42]) seg(ctx, mix(X + 6.6, hx - 5, t), mix(Y - 5, hy - 2, t), mix(X + 12, hx, t), mix(Y, hy + 4, t), 1.2, A_INK, 'butt'); aFill(ctx, [X + 4, Y - 6, hx - 5.4, hy - 4, hx - 8.6, hy - 1.6, X, Y - 6], LACQ, 1.2);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.42 + lunge * 0.25); aFill(ctx, [-6, 2.6, -5.6, -3, -1, -4.8, 6, -2.4, 13.6, -1, 14, 2.4, 8, 3.4, 0, 4.6], BONE, 1.5); aFill(ctx, [-3.6, -4, 1, -5.2, 13, -1.6, 12, 0.6, 3, -1.4], GOLD, 1.2); blob(ctx, 1, 0.2, 1.7, A_INK); blob(ctx, 1.3, 0, 0.8, GOLD_L); seg(ctx, 6, 3.4, 13, 1.6, 1, A_INK, 'butt'); for (const [e, h, c] of [[-9, 11, VIOLET_D], [-5, 15, VIOLET], [0, 13.4, VIOLET_L]]) aFill(ctx, [-3.4, -5, e - 2.6 - sw, -h, e - 0.6 - sw, -h - 3, e + 2.2 - sw, -h - 0.6, -0.8, -5], c, 1.2); aFill(ctx, [-4.6, -4, -4, -7.4, 0, -7.8, 0.6, -4.6], GOLD, 1.1); ctx.restore();
  leg(X - 7.4, 0, BONE); leg(X + 10.4, 3, BONE);
}
// It was the fastest thing in the world when it was built. It still thinks so.
function driver(ctx, k, q, spear) {
  aFill(ctx, [-4.4, 0, -4.8, -7, -3, -10.4, 3.4, -11, 5, -8, 4, 0], BONE, 1.4); for (const y of [-6, -3.8]) seg(ctx, 0, y, 4.2, y, 1, A_INK, 'butt'); aFill(ctx, [-5.6, -8.4, -4, -11.6, 3.6, -12, 5.4, -9.4, 2, -6.6, -2.6, -6.4], GOLD, 1.3); for (const x of [-2.2, 0.6, 3]) seg(ctx, x, -11, x, -7.6, 0.9, A_INK, 'butt'); maskHead(ctx, 0.6, -17, { s: 0.96, beard: false });
  if (spear) { ctx.save(); ctx.translate(6 + q * 5, -5.4); aLimb(ctx, -14, 0, 24, 0, 1.4, LACQ); aFill(ctx, [23, -1.4, 27, -3.4, 35, 0, 27, 3.4, 23, 1.4], BRONZE, 1.3); seg(ctx, 26, -0.4, 32, -0.2, 0.9, GOLD_L, 'butt'); ctx.restore(); } arm(ctx, -2.6, -9, 0.4 + q, -5, 6 + q * 5, -5.4, 1.9, BONE, BONE);
}
function chariot(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.45)), q = isAtk ? (phase < 0.3 ? -0.5 * easeOutCubic(phase / 0.3) : phase < 0.5 ? mix(-0.5, 1, easeInCubic((phase - 0.3) / 0.2)) : 1 - easeOutCubic(cl((phase - 0.56) / 0.44))) : 0, hop = isWalk ? Math.abs(Math.sin(phase * TAU * 2)) * 1.1 : 0, CX = -20, rot = isWalk ? phase * TAU / 6 * 4 : 0.2;
  if (!d) { ctx.save(); ctx.translate(-17 + q * 8, -24.4 - hop); ctx.rotate(-0.09 + Math.max(0, q) * 0.06); aLimb(ctx, -12, 0, 56, 0, 1.6, LACQ); aFill(ctx, [54, -1.6, 58, -4, 69, 0, 58, 4, 54, 1.6], BRONZE, 1.4); seg(ctx, 57, -0.5, 65, -0.2, 1, GOLD_L, 'butt'); ctx.restore(); } // a very long spear, past the horse's neck
  seg(ctx, CX + 6, -12, 6, -17 + f * 12, 4.2, A_INK); seg(ctx, CX + 6, -12, 6, -17 + f * 12, 2.2, GOLD_D); boneHorse(ctx, k, 14, f, Math.max(0, q)); ctx.save(); ctx.translate(CX, -9 - hop); ctx.rotate(-f * 0.42);
  spokes(ctx, 3.4, -1.6, 8.4, rot, 0.9); ctx.save(); if (d) { const o = cl((d - 0.1) / 0.5), e = easeOutCubic(o); ctx.translate(-14 * e, 4 * o * o - Math.sin(o * Math.PI) * 12); ctx.rotate(-1.5 * e); } ctx.translate(-2, -8.6); ctx.scale(1.16, 1.16); driver(ctx, k, Math.max(0, q), d > 0); ctx.restore();
  aFill(ctx, [-13, -3, -13.6, -9, -9, -7.4, 0, -8, 7, -14, 11.4, -17, 12.6, -12, 11, -2, 8, 1, -11, 1], VIOLET, 1.8); aFill(ctx, [-13.6, -9, -9, -7.4, 0, -8, 7, -14, 11.4, -17, 12.4, -14, 7.4, -10, 1, -5, -9, -4.6, -13.4, -6], GOLD, 1.3); openEye(ctx, 5, -4.4, 4.4); aFill(ctx, [-12, 1, 9, 1, 9, 3.4, -12, 3.4], GOLD_D, 1.2); ctx.restore();
  const off = cl((d - 0.15) / 0.7); spokes(ctx, CX - 1 - off * 16, -10 - Math.abs(Math.sin(off * Math.PI * 1.5)) * 5 * (1 - off), 9.4, rot - off * 5, d > 0.8 ? mix(1, 0.9, (d - 0.8) / 0.2) : 1);
}

// ------------------------------------------------------------------ SOUL BIRD
/** Feathered wing, three rows. up -1..1; side +1 near, -1 far. */
function featherWing(ctx, x, y, up, tip, side, s) {
  const V = (r, u) => (-r * Math.sin(u * 1.05) + side * r * Math.cos(u * 1.05) * 0.46) * s, P = (r, c) => [x + c * s, y + V(Math.min(r, 20), up) + (r > 20 ? V(r - 20, tip) : 0)], near = side > 0;
  const F = [[2, -19], [8, -21], [14, -21], [20, -22], [26, -23], [32, -23], [38, -22], [44, -20], [49, -15]], o = [...P(0, 7), ...P(12, 9), ...P(22, 9), ...P(34, 4), ...P(47, -7)]; for (let i = F.length - 1; i >= 0; i--) { const [r, c] = F[i]; o.push(...P(r + 1.6, c), ...P(r - 3, c + 6)); }
  aFill(ctx, o, near ? VIOLET : VIOLET_D, 1.7); for (const [r, c] of F.slice(1, 8)) seg(ctx, ...P(r - 1, c + 2), ...P(r - 2, c + 12), 1, A_INK, 'butt'); aFill(ctx, [...P(0, 7), ...P(12, 9), ...P(22, 9), ...P(34, 4), ...P(45, -6), ...P(34, -6), ...P(23, -4), ...P(12, -5), ...P(1, -6)], near ? GOLD : GOLD_D, 1.4); for (const r of [8, 16, 24, 32]) seg(ctx, ...P(r, r > 28 ? 3 : 6), ...P(r, -3.6), 1, A_INK, 'butt');
}
/** The bird round (0, 0), face to +X. o: { flap, lag, claws (0..1, reaching down), limp } */
function birdBody(ctx, { flap = wingBeat(0), lag = 0, claws = 0, limp = 0 }) {
  const up = flap() * 0.75 + 0.15, tip = flap(0.9) * 0.9; ctx.save(); ctx.translate(0, flap(0.5) * 1.8); featherWing(ctx, 1, -3, up, tip, -1, 0.88);
  aFill(ctx, [-8, -2, -20, -3 + lag, -30, -5 + lag * 1.6, -29, -1 + lag * 1.6, -31, 2 + lag * 1.8, -28, 4 + lag * 1.6, -28, 7 + lag * 1.6, -18, 5 + lag, -7, 4], VIOLET, 1.5); for (const e of [0, 3.6]) seg(ctx, -27, -0.6 + e + lag * 1.5, -12, 0 + e * 0.7, 1.1, A_INK, 'butt'); seg(ctx, -22.4, -3 + lag, -22, 5.4 + lag, 2, GOLD, 'butt');
  for (const e of [-3, 2]) { const X = e + claws * 6, Y = 10 + claws * 5; aLimb(ctx, e, 4, X, Y, 2.2, GOLD_D); for (const q of [-2.6, 0, 2.8]) seg(ctx, X, Y, X + q + claws * 1.4, Y + 4.4, 1.7, A_INK); disc(ctx, X, Y + 0.6, 1.6, GOLD, 1); }
  const b = [-12, 0, -8, -5.6, 2, -7, 10, -6.4, 12.6, -1, 8, 5.6, -3, 6.4]; aFill(ctx, b, GOLD, 1.7); aHatch(ctx, b, -3, 1.6, 0.4); flat(ctx, [0, 2.4, 11, -0.6, 7.4, 4.4, -1.6, 5.2], LINEN); for (const e of [0, 4, 8]) seg(ctx, e, 0.4, e - 1, 4, 0.9, A_INK, 'butt');
  maskHead(ctx, 13.4, -11.6 + limp * 9, { s: 1.24, face: LINEN, rot: limp * 0.9 }); featherWing(ctx, -1, -2, up, tip, 1, 1); ctx.restore();
}
/** Live drawing of a Soul Bird h px above its ground point; its shadow stays down there. */
export function drawSoulBird(ctx, x, y, { h = 50, facing = 1, scale = 1, pitch = 0, time = 0, glide = 0, claws = 0 } = {}) {
  const q = Math.max(0.55, 1 - h / 170), flap = wingBeat(time * 4.6, 0.3 + Math.sin(time * 1.5) * 0.18, glide), sp = 0.8 + flap(-Math.PI / 2) * 0.2; ctx.save(); ctx.lineJoin = 'round'; ctx.save(); ctx.translate(x, y); ctx.scale(facing * scale * q, scale * q * 0.5);
  flat(ctx, [22, 0, 12, -6, 10, -24 * sp, -6, -48 * sp, -20, -40 * sp, -22, -20 * sp, -14, -8, -30, -6, -30, 6, -14, 8, -22, 20 * sp, -20, 40 * sp, -6, 48 * sp, 10, 24 * sp, 12, 6], `rgba(23, 17, 10, ${(0.36 * q).toFixed(2)})`); ctx.restore();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); birdBody(ctx, { flap, lag: Math.sin(time * 3), claws }); ctx.restore();
}
/** A soul on its way up: a small violet flame with a face. k 0..1 fades it. */
export function soul(ctx, x, y, k, time) { if (k <= 0) return; const w = Math.sin(time * 6) * 1.6; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = k; aFill(ctx, [-4, 0, -4.4, -5, 0, -8, 4.4, -5, 4, 0, 2 + w * 0.5, 6, w, 12, -1.6 + w * 0.5, 6], VIOLET_L, 1.3); for (const e of [-1.5, 1.7]) blob(ctx, e, -3.4, 0.9, A_INK); blob(ctx, 0, -0.4, 0.9, A_INK); ctx.restore(); }
// It has the face of whoever died last. It is looking for the next one.
function soulbird(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), dive = isAtk ? (phase < 0.3 ? -0.2 * easeOutCubic(phase / 0.3) : phase < 0.5 ? mix(-0.2, 1, easeInCubic((phase - 0.3) / 0.2)) : 1 - easeOutCubic((phase - 0.5) / 0.5)) : 0, Y = mix(-44 + Math.sin(time * 1.9 + seed) * 1.8 + dive * 22, -8, f);
  ctx.save(); ctx.translate(Math.max(0, dive) * 7, Y); ctx.rotate(d ? 0.42 * Math.sin(cl(d / 0.6) * Math.PI) : Math.max(0, dive) * 0.14); birdBody(ctx, { flap: wingBeat(d ? mix(1.5, -0.3, f) : isAtk ? mix(phase * TAU, 1.5, ease(phase, 0.3)) : (isWalk ? phase * TAU : time * 4.2) + seed), claws: Math.max(0, dive), lag: Math.sin(time * 3 + seed), limp: f }); ctx.restore();
}

// ------------------------------------------------------------------ COLOSSUS
/** Obelisk used as a club, grip at (0, 0), gold point to +X. */
function needle(ctx) { aFill(ctx, [-9, -4.6, 34, -3, 40, 0, 34, 3, -9, 4.6], LACQ, 2); aFill(ctx, [33, -3.2, 41, 0, 33, 3.2], GOLD, 1.5); flat(ctx, [-7, -3.4, 32, -2, 32, -0.8, -7, -1.4], LACQ_L); for (const e of [8, 14, 20, 26]) seg(ctx, e, 0, e, 2.4, 1.7, GOLD, 'butt'); aFill(ctx, [-11, -5.8, -7.4, -5.8, -7.4, 5.8, -11, 5.8], GOLD, 1.4); }
// COLOSSUS: sat at the door of the tomb for four thousand years. Somebody knocked.
function colossus(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, w = phase * TAU, st = isWalk ? Math.sin(w) : 0, bob = isWalk ? -Math.abs(Math.cos(w)) * 1.6 : 0, p = pole(isAtk, phase, 0.56, [15, -31, 0.52], [-3, -58, -2.3], [19, -32, 0.34]), g1 = along(p, 2), g2 = along(p, -5), br = Math.sin(time * 1.2 + seed) * 0.4;
  const leg = (s) => { const x = s * 7 + s * st * 6, up = isWalk ? Math.max(0, Math.cos(w) * s) * 3.4 : 0, c = s < 0 ? SAND_D : SAND; aFill(ctx, [s * 6 - 5, -30, s * 6 + 5.4, -30, x + 5.6, -5 - up, x - 5.4, -5 - up], c, 2); if (s > 0) aHatch(ctx, [s * 6 - 5, -30, s * 6, -30, x, -5 - up, x - 5.4, -5 - up], x - 5, 1.8, 0.35); aFill(ctx, [x - 6.4, -6 - up, x + 6, -6 - up, x + 13, -2.4 - up, x + 13, 0.8 - up, x - 6.4, 0.8 - up], c, 1.9); for (const e of [8.6, 11]) seg(ctx, x + e, -3 - up, x + e, 0.4 - up, 1, A_INK, 'butt'); aFill(ctx, [x - 5.6, -10 - up, x + 5.6, -10 - up, x + 5.6, -6.6 - up, x - 5.6, -6.6 - up], GOLD, 1.3); };
  const hips = () => { const q = st * 2; aFill(ctx, [-12.4, -40, 12.4, -40, 16 + q, -20, -14 + q, -20], LINEN, 2); for (const e of [-8, -4, 8, 11]) seg(ctx, e, -37, e * 1.16 + q, -22, 1.1, LINEN_D, 'butt'); aFill(ctx, [-2.4, -40, 6, -40, 8.4 + q, -15, 2 + q, -12, -4 + q, -15], VIOLET, 1.7); for (const y of [-32, -26, -20]) seg(ctx, -2.8 + q * 0.6, y, 7.2 + q * 0.6, y, 1.8, GOLD, 'butt'); aFill(ctx, [-12.8, -42.4, 12.8, -42.4, 12.8, -37.8, -12.8, -37.8], GOLD, 1.6); openEye(ctx, 2, -39.6, 3.4); };
  const chest = () => { const t = [-16, -60, 14, -61, 17.4, -55, 11.6, -41.6, -11.4, -41.6]; aFill(ctx, t, SAND, 2.1); aHatch(ctx, t, -10, 1.9, 0.4); flat(ctx, [6, -52, 14.4, -54, 11, -44, 6, -43], SAND_L); seg(ctx, 2, -50, 13, -51, 1.3, A_INK, 'butt'); for (const [a, b, e, f] of [[-8, -48, -4, -44], [-4, -44, -6, -41.8]]) seg(ctx, a, b, e, f, 1.3, A_INK, 'butt'); aFill(ctx, [-16.6, -58, -12, -64.6, 11, -65, 17, -58.6, 9, -51.6, -8, -51], GOLD, 1.9); aFill(ctx, [-12.4, -58, -9, -62, 9, -62.4, 13, -58.4, 7, -54.6, -6, -54], VIOLET, 1.2); for (const e of [-7, -1.6, 4, 9]) seg(ctx, e, -61.6, e * 0.9, -55, 1.1, GOLD, 'butt'); };
  const head = () => maskHead(ctx, 2, -74 + br * 0.5, { s: 1.72, face: SAND_L, rot: Math.sin(time * 0.9 + seed) * 0.03 });
  const farArm = () => { aLimb(ctx, 11, -57, g1[0] + 3, (g1[1] - 57) / 2 + 3, 5.4, SAND_D); aLimb(ctx, g1[0] + 3, (g1[1] - 57) / 2 + 3, g1[0], g1[1], 4.8, SAND_D); }, club = () => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 48, -1, 0.1, p.slash); needle(ctx); ctx.restore(); disc(ctx, g1[0], g1[1], 4.4, SAND_D, 1.6); };
  const nearArm = () => { const ex = (g2[0] - 14) / 2 - 3, ey = (g2[1] - 56) / 2 + 4; aLimb(ctx, -13, -56, ex, ey, 6, SAND); aLimb(ctx, ex, ey, g2[0], g2[1], 5.4, SAND); const m = [mix(ex, g2[0], 0.55), mix(ey, g2[1], 0.55)]; disc(ctx, m[0], m[1], 5, GOLD, 1.5); disc(ctx, g2[0], g2[1], 4.8, SAND, 1.7); aFill(ctx, [-20, -54, -19, -61, -12, -63.6, -6, -60, -7.4, -53.4, -13, -51.4], SAND_L, 1.8); seg(ctx, -16, -60, -13, -54, 1.2, A_INK, 'butt'); };
  if (k.state === 'death') { crumble(ctx, phase, [[-7, -16, -9, 10, -1.3, 0.1, () => leg(-1)], [7, -16, 5, 10.6, 1.35, 0.14, () => leg(1)], [0, -31, -3, 20, 0.28, 0.1, hips], [20, -34, 14, 30, -0.36, 0.02, club], [2, -53, 4, 32, -0.4, 0.14, chest], [-13, -50, -16, 42, -1.2, 0.18, nearArm], [2, -74, 23, 60, 2.2, 0.2, head]]); if (phase > 0.4) for (let i = 0; i < 6; i++) { const q = cl((phase - 0.4) / 0.6), a = -30 + i * 12; blob(ctx, a * (1 + q * 0.4), -2 - q * 9 - (i % 2) * 3, (4 + (i % 3) * 2) * (1 - q), 'rgba(214, 186, 130, 0.7)'); } return; }
  ctx.save(); farArm(); leg(-1); leg(1); ctx.translate(0, bob); hips(); ctx.translate(0, br); chest(); head(); club(); nearArm(); ctx.restore();
}

// ------------------------------------------------------------------ the warlord
// QUEEN TIARET: has ruled for four thousand years, thirty-one of them alive.
function flail(ctx, whip, time) { aLimb(ctx, -5, 0, 10, 0, 1.6, VIOLET); for (const e of [-3, 1, 5]) seg(ctx, e, -1.5, e, 1.5, 1.8, GOLD, 'butt'); disc(ctx, 10.4, 0, 1.9, GOLD, 1.1); for (let i = 0; i < 3; i++) { const a = mix(1.1 + i * 0.26, -0.24 + i * 0.24, whip) + Math.sin(time * 4 + i) * 0.05 * (1 - whip), L = mix(8.6, 13, whip) + (i === 1 ? 2 : 0), X = 10.4 + Math.cos(a) * L, Y = Math.sin(a) * L; seg(ctx, 10.4, 0, X, Y, 1.4, A_INK, 'butt'); for (const t of [0.35, 0.62]) disc(ctx, mix(10.4, X, t), Y * t, 1.7, i % 2 ? VIOLET_L : GOLD, 0.9); aFill(ctx, [X + Math.cos(a) * 5.4, Y + Math.sin(a) * 5.4, X - Math.sin(a) * 2.6, Y + Math.cos(a) * 2.6, X - Math.cos(a) * 1.6, Y - Math.sin(a) * 1.6, X + Math.sin(a) * 2.6, Y - Math.cos(a) * 2.6], GOLD, 1.1); } }
function queen(ctx, k) {
  const { isAtk, phase, time } = k, { stride, bob, lag } = gait(k), o = isAtk ? ease(phase) : 0, b = isAtk ? blow(phase, 0.5, 2.1 - TAU, -2, 0.16) : { a: 2.1 + stride * 0.12, slash: 0 }, fl = Math.sin(time * 1.6) * 0.8; ctx.save(); ctx.translate(0, bob * 0.6);
  aFill(ctx, [-3, -20, -9, -13, -13 - lag, -4, -16 - lag * 2 + fl, 0.6, -8 - lag, -0.4, -4, 0.4, 2, -8], VIOLET, 1.6); seg(ctx, -13.6 - lag * 1.6 + fl * 0.6, -2, -5, -1.6, 1.7, GOLD, 'butt'); // a cloak
  { const hx = 12, hy = -15 + lag * 0.3; arm(ctx, 3.4, -18, 7.4, -15.6, hx, hy, 1.9, BONE_D, BONE_D); aLimb(ctx, hx - 1, hy + 12, hx + 0.6, hy - 9, 1.6, GOLD); ctx.beginPath(); ctx.arc(hx + 3.8, hy - 9.6, 3.2, Math.PI, TAU + 0.9); ctx.strokeStyle = A_INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.9; ctx.stroke(); disc(ctx, hx, hy, 1.7, BONE_D, 1); } // crook
  for (const s of [-1, 1]) { const fx = s * 2 + s * stride * 3.4; aFill(ctx, [fx - 1.8, -3, fx + 1.6, -3, fx + 4.4, -0.8, fx + 4.4, 0.4, fx - 1.8, 0.4], s < 0 ? GOLD_D : GOLD, 1.1); }
  const t = [-4.4, -19.6, 3.4, -20.2, 4.6, -16.4, 3, -12.4, 5.4 + stride, -2.4, -5 + stride, -2.4, -3.4, -12.4]; aFill(ctx, t, LINEN, 1.6); for (const e of [-1.8, 1]) seg(ctx, e, -11, e * 1.5 + stride * 0.8, -3.4, 0.9, LINEN_D, 'butt'); aHatch(ctx, t, -3, 1.4, 0.3); aFill(ctx, [-3.6, -13.4, 3.4, -13.4, 3.6, -11, -3.8, -11], GOLD, 1.1); aFill(ctx, [0, -11.2, 2.8, -11.2, 4 + stride, -1.6, 0.8 + stride, -1.2], VIOLET, 1.1); for (const y of [-8.4, -5]) seg(ctx, 0.6 + stride * 0.4, y, 3.6 + stride * 0.5, y, 1.4, GOLD, 'butt');
  aFill(ctx, [-6.2, -17.4, -4.4, -21.4, 3.6, -21.8, 6, -18.2, 3, -15, -2.6, -14.8], GOLD, 1.4); aFill(ctx, [-4, -17.8, -2.8, -19.8, 2.6, -20.2, 4, -18.2, 1.8, -16.6, -1.8, -16.4], VIOLET, 0.9);
  // the tall crown, wide at the top, with the sun-coloured band of a queen
  maskHead(ctx, 0.8, -25.8, { s: 1.1, beard: false, snake: false, cloth: LACQ, stripe: GOLD }); ctx.save(); ctx.translate(1, -28.6); ctx.scale(0.86, 0.76); ctx.translate(-0.6, 27.6); aFill(ctx, [6, -30.4, 4.6, -44, -3, -46, -12.4, -42.6, -8.4, -33, -6, -26.6, -1, -28.6], VIOLET, 1.7); flat(ctx, [3, -31, 2.6, -42.6, -1.6, -43.8, -1.4, -30.6], '#8468bd'); aFill(ctx, [5.2, -36.4, 5.5, -39.6, -10.6, -36.8, -9.4, -34], GOLD, 1.2); for (const e of [-7, -3, 1]) disc(ctx, e, -36 - (e + 7) * 0.16, 1.1, VIOLET_L, 0.8); aFill(ctx, [6, -28.8, 6.2, -31.4, -6.8, -26.8, -5.4, -24.4, -1, -26.6], GOLD, 1.2); aFill(ctx, [4.6, -30.6, 6, -35.4, 9, -34.6, 7.6, -32.8, 7.2, -29.6], GOLD, 1.1); ctx.restore();
  ctx.save(); ctx.translate(-3.4, -18); ctx.rotate(b.a); aSlash(ctx, 30, -1, 0.3, b.slash); aLimb(ctx, 0, 0, 7.6, 0, 2, BONE); disc(ctx, 4.6, 0, 2, GOLD, 1); ctx.translate(7.6, 0); ctx.rotate(isAtk ? mix(-2.1, 0.1, o) : -2.1); flail(ctx, isAtk ? cl((phase - 0.3) / 0.15) * (1 - cl((phase - 0.7) / 0.3)) : 0, time); disc(ctx, 0, 0, 1.8, BONE, 1); ctx.restore(); ctx.restore();
}

// The two who stay behind the lines: seen on the panel and in the codex only.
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

const reg = (id, def) => registerWoodcutUnit(id, { meta: TOMB_UNIT_TYPES[id], wide: true, shadow: [9, 4.2], ...def });
reg('tomb_lidbearer', { paint: lidbearer, reach: [22, -12], customDeath: true });
reg('tomb_bowman', { paint: bowman, ranged: true, aim: -16.4, over: true, customDeath: true });
reg('tomb_mummy', { paint: mummy, shadow: [8.4, 4], reach: [16, -12], customDeath: true, variants: 3 });
// (the same, woken by a rite or an hourglass: in the violet dusk of the tomb. He pays nothing)
reg('tomb_mummy_woken', { meta: TOMB_UNIT_TYPES.tomb_mummy, paint: (ctx, k) => { const was = [WRAP, WRAP_D]; WRAP = '#b3a2cf'; WRAP_D = '#725e96'; mummy(ctx, k); [WRAP, WRAP_D] = was; }, shadow: [8.4, 4], reach: [16, -12], customDeath: true, variants: 3 });
reg('tomb_beetle', { paint: beetle, shadow: [14, 4.4], reach: [24, -6], customDeath: true });
reg('tomb_embalmer', { paint: embalmer, reach: [24, -10], box: { w: 108, h: 100, ax: 50, ay: 66 } });
reg('tomb_chariot', { paint: chariot, shadow: [30, 5.6], reach: [40, -18], customDeath: true, box: { w: 176, h: 124, ax: 94, ay: 86 } });
reg('tomb_soulbird', { paint: soulbird, shadow: [21, 5.6], reach: [20, -10], customDeath: true, box: { w: 136, h: 160, ax: 68, ay: 120 } });
reg('tomb_colossus', { paint: colossus, heavy: true, shadow: [25, 7.4], reach: [50, -14], customDeath: true, box: { w: 170, h: 150, ax: 78, ay: 126 } });
reg('tomb_architect', { paint: architect, box: { w: 150, h: 134, ax: 70, ay: 108 } });
reg('tomb_keeper', { paint: keeper, box: { w: 150, h: 134, ax: 70, ay: 108 } });
reg('tomb_queen', { paint: queen, reach: [30, -10], box: { w: 116, h: 116, ax: 56, ay: 84 } });
