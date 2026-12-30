// js/noonArt.js
// The Long Noon, drawn simple and bold: brick-red lizards with turquoise crests, pale stone and black glass.
// The stalkers, who climb and ride, are turquoise. Badge: a sun with a lizard's pupil. Meta: js/noonMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { NOON_UNIT_TYPES } from './noonMeta.js';
import { mix, disc, gait, blow, arm, pole, along, taper, wingBeat } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
export const RED = '#c94d31', RED_D = '#8f3324', BELLY = '#f1dbab', TURQ = '#37b0a3', TURQ_L = '#93dfcf', TURQ_D = '#1f6d69', STONE = '#e0d7c0', STONE_D = '#a59a84', GLASS = '#322f3e', GLASS_L = '#7d789a', GOLD = '#f2bb3f', GOLD_L = '#fff0bf', REED = '#b48d4c', REED_D = '#7d5d30', SAND = '#edb95a', SAND_D = '#b27d35', OLD = '#7fc4b2';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** The badge: a golden sun with a slit pupil. */
export function sunEye(ctx, x, y, r, rim = TURQ) { disc(ctx, x, y, r, rim, 1.3); disc(ctx, x, y, r * 0.68, GOLD, 0.9); aFill(ctx, [x, y - r * 0.56, x + r * 0.2, y, x, y + r * 0.56, x - r * 0.2, y], A_INK, 0.4); }
/** Leg that bends backwards: hip (x, y), foot at fx lifted by up. */
function leg(ctx, x, y, fx, up, w, c, toe = STONE) {
  const kx = (x + fx) / 2 + 3, ky = y * 0.56 - up * 0.5, ax = fx - 2.2, ay = -3.4 - up; aLimb(ctx, x, y, kx, ky, w * 1.2, c); aLimb(ctx, kx, ky, ax, ay, w * 0.85, c); aFill(ctx, [ax - 1.6, ay - 1, ax + 2, ay - 1, fx + 4.6, -1 - up, fx + 4.4, 0.4 - up, fx - 3, 0.4 - up], c, 1.2);
  if (toe) for (const e of [1.4, 3.8]) seg(ctx, fx + e, -0.5 - up, fx + e + 1.5, 0.3 - up, 1.3, toe);
}
/** Lizard's head, snout to +X, neck at (0, 3). o: { skin, crest, open 0..1, crestUp 0..1 } */
function head(ctx, x, y, { skin = RED, crest = TURQ, open = 0, lift = 0, s = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (crest) aFill(ctx, [1.6, -4.6, -1, -10 - lift * 3, -3, -6, -6.6, -9.4 - lift * 2, -6.4, -4.4, -10.4, -5 - lift, -7.6, -0.6, -9.6, 1.6, -4.4, 3], crest, 1.3);
  ctx.save(); ctx.translate(-0.6, 1.6); ctx.rotate(open * 0.6); aFill(ctx, [-2.4, 0.4, 5, -0.6, 11.2, -0.6, 10, 2.2, 4, 3.2, -2, 3.6], BELLY, 1.2); ctx.restore(); if (open > 0.2) flat(ctx, [0, 1.4, 10, 1.2, 8 - open * 2, 2 + open * 5], '#7d2433');
  aFill(ctx, [-5, 2.6, -4.8, -2.6, -1.4, -5.6, 3.6, -5.4, 6.4, -3, 11, -2.2, 12.6, 0, 11.4, 1.8, 4.4, 1.7, 0.4, 3.4, -3, 4.8], skin, 1.5); disc(ctx, 2.4, -2.4, 1.9, GOLD, 1); seg(ctx, 2.6, -3.6, 2.6, -1.2, 0.9, A_INK, 'butt'); blob(ctx, 10.6, -0.7, 0.6, A_INK); ctx.restore();
}
/** Upright lizard body leaning forward a little: tail, far leg, trunk, near leg. */
function body(ctx, stride, lag, { skin = RED, dark = RED_D, crest = TURQ, tail = 1, w = 1 } = {}) {
  taper(ctx, [-2, -8.4, -9 * tail, -8, -12 * tail, -0.6, -20 * tail - lag, -3.4 - lag * 1.4], 7 * w, 1.2, skin, -1, null, BELLY);
  leg(ctx, -1.6, -9, -4.4 + stride * 5, Math.max(0, -stride) * 1.6, 2.7, dark);
  const t = [-4.6 * w, -8, -5.4 * w, -13, -3.4 * w, -17.6, 2.6 * w, -18, 5 * w, -14.4, 4.4 * w, -8, 1, -5.4, -3, -5.6]; aFill(ctx, t, skin, 1.6); flat(ctx, [1, -16.6, 3.6 * w, -15.6, 4.2 * w, -13, 3.6 * w, -8.2, 0.8, -6.2, -0.4, -9], BELLY); for (const y of [-13.4, -10.6, -8]) seg(ctx, 0.4, y, 4 * w, y - 0.4, 0.8, A_INK, 'butt'); aHatch(ctx, t, -2.2, 1.4, 0.35);
  leg(ctx, 1.4, -8.4, 4.4 - stride * 5, Math.max(0, stride) * 1.6, 3, skin);
}
const loin = (ctx, stride, c = REED) => { aFill(ctx, [-4.8, -9.6, 4.8, -9.6, 4.8, -7.4, -5, -7.4], c, 1); aFill(ctx, [-1.6, -7.6, 3.4, -7.6, 3.4 + stride, -2.8, -1 + stride, -2.4], TURQ, 1); };

// BASKER: the line soldier. Thick skin, a stone axe, and a shield that he has been lying on all morning.
function axe(ctx) { aLimb(ctx, -4, 0, 12, 0, 1.6, REED); aFill(ctx, [8, -0.8, 6.6, -5.4, 10.4, -6.6, 14.4, -5, 15, 0.4, 13, 3, 9.4, 2.6], GLASS, 1.4); seg(ctx, 8.6, -4.6, 12.6, -5, 1, GLASS_L, 'butt'); for (const e of [7.6, 10.4]) seg(ctx, e, -1.6, e, 1.8, 1.2, TURQ_L, 'butt'); }
function basker(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), b = isAtk ? (phase < 0.58 ? blow(phase, 0.5, 2.7, -2.2 + TAU, 0.2 + TAU) : blow(phase, 0.5, 2.7 - TAU, -2.2, 0.2)) : { a: k.state === 'death' ? mix(2.7, 1.9, cl(phase * 3)) : 2.7 + stride * 0.14, slash: 0 };
  ctx.save(); ctx.translate(0, bob * 0.6);
  ctx.save(); ctx.translate(-3.6, -15.4); ctx.rotate(b.a); aSlash(ctx, 20, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6, 0, 2.5, RED_D); ctx.save(); ctx.translate(6, 0); ctx.rotate(isAtk ? 0.3 * (1 - ease(phase)) : 0.3); axe(ctx); ctx.restore(); disc(ctx, 6, 0, 1.8, RED_D); ctx.restore();
  body(ctx, stride, lag); loin(ctx, stride); head(ctx, 2.4, -21.6, { open: isAtk ? ease(phase) * 0.7 : 0, lift: isAtk ? ease(phase) : 0 });
  ctx.translate(8.6 + (isAtk ? Math.sin(phase * Math.PI) * 1.6 : 0), -11 + lag * 0.2); disc(ctx, 0, 0, 7.4, STONE_D, 1.7); disc(ctx, -0.6, -0.7, 6.2, STONE, 0.8); sunEye(ctx, -0.2, -0.2, 3.6); ctx.restore();
}
// WALL STALKER: lean, silent, and as much at home on a wall as on the ground. Two hooked blades of black glass.
function stalkerHead(ctx, x, y, { open = 0, s = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [2.4, -4, -1, -10.6 - open, -3.4, -5.8, -7.6, -10.4 - open, -7.6, -4.6, -12.6, -6, -8.6, 0.6, -5, 3], RED, 1.4);
  ctx.save(); ctx.translate(-1.6, 2.2); ctx.rotate(open * 0.62); aFill(ctx, [-2, -0.6, 6, 0, 13.4, -0.8, 12, 1.8, 5, 3, -1.6, 2.8], BELLY, 1.3); ctx.restore(); if (open > 0.15) flat(ctx, [0, 2, 12.4, 1.6, 9.4 - open * 2, 2.4 + open * 5, 1, 3.4], '#7d2433');
  for (const [e, l] of [[11.8, 2.8], [8.8, 2], [6, 2]]) aFill(ctx, [e - 1, 1.2, e + 1, 1.2, e, 1.4 + l], STONE, 0.8); // teeth, always showing
  aFill(ctx, [-6.6, 3.4, -7, -1.8, -3.4, -5, 2.6, -5, 6, -2.8, 12.6, -1.8, 14.6, 0, 13.6, 1.9, 5, 1.7, 0.6, 3.6, -3.4, 5], TURQ, 1.6); flat(ctx, [-6, 1.8, -5.8, -0.8, 1.6, -1, 1.4, 0.8, -2, 2.4], TURQ_D);
  aFill(ctx, [0, -2.4, 5.4, -1, 3.4, 0.9, 0.8, 0.4], GOLD, 0.9); seg(ctx, 2.7, -1.7, 2.6, 0.6, 1, A_INK, 'butt'); aFill(ctx, [-2.4, -4.8, 2.6, -5, 6.8, -2, 5.6, -0.9, 0, -2.6], TURQ_D, 1.1); blob(ctx, 12.4, -0.6, 0.7, A_INK); ctx.restore(); // the brow hangs over the eye
}
/** Hooked blade of black glass, grip at (0, 0), point to +X. */
function hook(ctx) { aLimb(ctx, -2.6, 0, 3, 0, 1.5, REED); aFill(ctx, [2.4, -1.9, 9, -3.6, 15, -1.6, 18.4, 4.4, 12.6, 1.6, 8, 1.2, 2.4, 1.8], GLASS, 1.4); seg(ctx, 5, -1.6, 13, -1.4, 1, GLASS_L, 'butt'); }
const bands = (ctx, L) => { for (const [x, y, h] of L) seg(ctx, x, y - h, x - 0.9, y + h, 1.9, RED, 'butt'); };
function stalker(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), o = isAtk ? ease(phase, 0.18) : 0, b = isAtk ? blow(phase, 0.46, 0.98, -1.9, 0.35) : { a: 0.98 + stride * 0.16, slash: 0 }, lean = isAtk ? Math.sin(cl((phase - 0.3) / 0.5) * Math.PI) * 3 : 0;
  const held = (x, y, a, rel, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aLimb(ctx, 0, 0, 7.4, 0, 2, c); ctx.save(); ctx.translate(7.4, 0); ctx.rotate(rel); hook(ctx); ctx.restore(); disc(ctx, 7.4, 0, 1.6, c, 1); ctx.restore(); };
  ctx.save(); ctx.translate(0, bob * 0.6); taper(ctx, [-2, -9.4, -10, -9, -15, -13 - lag, -25, -8 - lag * 2], 6.6, 1.2, TURQ, 0, null); bands(ctx, [[-9.6, -10, 2.4], [-13.4, -10.8 - lag * 0.5, 2], [-17.2, -11 - lag, 1.6]]); leg(ctx, -1.8, -9.6, -5 + stride * 6, Math.max(0, -stride) * 2.2, 2.3, TURQ_D);
  ctx.translate(lean, 0); held(4, -17, isAtk ? mix(0.24, -0.12, o) : 0.24 - stride * 0.12, -0.3, TURQ_D);
  const t = [-5, -8, -5.8, -12, -2.4, -17.6, 2.6, -20, 6.4, -17.4, 5.2, -12, 2, -7, -2.4, -6]; aFill(ctx, t, TURQ, 1.6); flat(ctx, [3, -18, 5.6, -16.4, 4.4, -12, 1.6, -7.8, -0.4, -7.8, 1.6, -12.4], BELLY); for (const y of [-14.6, -11.6]) seg(ctx, 1.6, y, 5, y - 0.6, 0.8, A_INK, 'butt'); aHatch(ctx, t, -3, 1.4, 0.3);
  taper(ctx, [1.4, -17, 4, -18.4, 4, -21, 6.4, -23], 7, 5.4, TURQ, 0, null); aFill(ctx, [-5, -10, 3.8, -10, 3.4, -7.4, -5, -7.4], RED, 1.1); aFill(ctx, [-2.2, -7.6, 2, -7.6, 2 + stride, -2.4, -0.6, -3.6, -2.4 + stride, -2], RED, 1.1); leg(ctx, 0.6, -9, 4.4 - stride * 6, Math.max(0, stride) * 2.2, 2.6, TURQ);
  stalkerHead(ctx, 7.4, -24.4, { open: o }); aSlash(ctx, 24, -1, 0.3, b.slash); held(-1, -16.4, b.a, isAtk ? mix(-0.5, 0.05, o) : -0.5, TURQ);
  aFill(ctx, [-5.6, -14.2, -4.8, -18.6, 0.2, -20.6, 3, -18.2, 1.6, -14.6, -2, -13], STONE, 1.5); for (const x of [-2.8, 0.2]) seg(ctx, x, -18.8, x - 0.6, -15, 0.9, A_INK, 'butt'); ctx.restore();
}
const CHAM = [[RED, RED_D, TURQ], [TURQ, TURQ_D, GOLD], ['#dba23e', '#9a6b22', RED]];
// CHAMELEON: you cannot see him until he shoots. No two of them agree on a colour.
function chameleon(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), [skin, dark, spot] = CHAM[Math.abs(Math.floor(seed)) % 3], up = isAtk ? cl(phase / 0.22) * (1 - cl((phase - 0.82) / 0.18)) : 0, puff = isAtk ? Math.sin(cl((phase - 0.3) / 0.3) * Math.PI) : 0, shot = isAtk && phase > 0.55 && phase < 0.72 ? (phase - 0.55) / 0.17 : -1;
  ctx.save(); ctx.translate(0, bob * 0.6);
  // the tail is a spiral
  ctx.save(); ctx.translate(-10.4 - lag * 0.4, -8.6); const sp = (w, c) => { ctx.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26, a = -0.5 + t * 8.4, r = 5.8 * (1 - t * 0.86); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }; sp(4.6, A_INK); sp(2.4, skin); ctx.restore(); taper(ctx, [-2, -8, -4.4, -7.4, -5.4, -9.6, -5.6, -12], 6, 3, skin);
  leg(ctx, -1.6, -8, -4 + stride * 4.4, Math.max(0, -stride) * 1.6, 2.2, dark, null);
  const t = [-4.6, -6.6, -6, -12, -3.4, -17, 1.4, -17.4, 4.2, -13.4, 3.6, -7, 0.4, -5]; aFill(ctx, t, skin, 1.6); for (let i = 0; i < 5; i++) aFill(ctx, [-5.4 + i * 0.5, -8 - i * 2.2, -8.2 + i * 0.7, -10.4 - i * 2.2, -5.2 + i * 0.6, -10.6 - i * 2], spot, 0.9); for (const [x, y] of [[-2.4, -13], [-1.6, -9.4], [1.4, -11.4]]) disc(ctx, x, y, 1.3, spot, 0.8); aFill(ctx, [-4.8, -8.4, 3.9, -8.4, 3.8, -6.6, -4.4, -6.6], REED, 1);
  leg(ctx, 1.2, -7.4, 4 - stride * 4.4, Math.max(0, stride) * 1.6, 2.4, skin, null);
  ctx.save(); ctx.translate(1.6, -20.4); aFill(ctx, [-5, 3.4, -6.4, -3, -8.4, -9.4, -2, -7.4, 3.6, -4.6, 8, -0.4, 7.6, 2.4, 2, 4.4 + puff * 1.6], skin, 1.6); seg(ctx, -7.6, -8.4, 0.6, -4.4, 1.3, spot, 'butt'); seg(ctx, 7.4, 1.4, 0.4, 2.2 + puff, 1, A_INK, 'butt'); disc(ctx, 1.4, -1.6, 3.3, dark, 1.3); disc(ctx, 1.4, -1.6, 2.1, skin, 0.8); const ea = isAtk ? 0 : Math.sin(time * 0.9 + seed) * 1.5; blob(ctx, 1.4 + Math.cos(ea) * 1.2, -1.6 + Math.sin(ea) * 1.2, 1.1, A_INK); ctx.restore();
  const hx = mix(5.6 + stride, 11.4, up), hy = mix(-9.4, -18.4, up), a = mix(1.1, -0.03, up); ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); aLimb(ctx, mix(-9, -2.6, up), 0, mix(12, 17, up), 0, 1.7, REED); for (const e of [3, 8]) seg(ctx, e, -1.4, e, 1.4, 1.6, TURQ_L, 'butt'); aFill(ctx, [mix(12, 17, up), -1.8, mix(14, 19, up), -2.2, mix(14, 19, up), 2.2, mix(12, 17, up), 1.8], REED_D, 1); if (shot >= 0) { const q = 21 + shot * 16; seg(ctx, q, 0, q + 6, 0, 1.3, A_INK); seg(ctx, q - 1.6, -1.6, q, 0, 1.2, RED); seg(ctx, q - 1.6, 1.6, q, 0, 1.2, RED); } ctx.restore();
  arm(ctx, 2, -14, mix(4.6, 5.6, up), mix(-10.6, -13.4, up), hx, hy, 1.9, skin, dark); ctx.restore();
}
/** Neck frill behind a head at (x, y), open 0..1. */
function frill(ctx, x, y, o, r = 13) {
  const p = [], n = 9, sp = mix(0.42, 1.72, o), q = r * mix(0.8, 1, o); for (let i = 0; i <= n; i++) { const a = Math.PI - 0.25 - sp + (2 * sp * i) / n; p.push(x + Math.cos(a) * q * (i % 2 ? 0.9 : 1.06), y + Math.sin(a) * q * (i % 2 ? 0.9 : 1.06)); if (i < n) { const b = a + sp / n; p.push(x + Math.cos(b) * q * 0.94, y + Math.sin(b) * q * 0.94); } } p.push(x + 1.4, y + 3.4, x + 1.4, y - 3.6); aFill(ctx, p, TURQ, 1.6);
  for (let i = 1; i < n; i += 2) { const a = Math.PI - 0.25 - sp + (2 * sp * i) / n; seg(ctx, x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a) * q * 0.8, y + Math.sin(a) * q * 0.8, 1.8, o > 0.3 ? GOLD : TURQ_D, 'butt'); }
}
// FRILL GUARD: quiet until he hits you. Then the frill opens, and brave men take a step back.
function frillGuard(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = gait(k), o = isAtk ? cl(phase / 0.2) * (1 - cl((phase - 0.78) / 0.22)) : 0; ctx.save(); ctx.translate(0, bob * 0.6);
  const p = pole(isAtk, phase, 0.5, [7, -10 + lag * 0.3, isWalk ? 0.4 : 0.6], [-1, -20, -2.4], [9.6, -12, 0.3]), g1 = along(p, 1.4), g2 = along(p, -4); frill(ctx, 1, -22.6, o); aLimb(ctx, 3.6, -15.6, g1[0], g1[1], 2.7, RED_D);
  body(ctx, stride, lag, { w: 1.14 }); aFill(ctx, [-6.4, -13.6, -6, -17.4, -2, -19.6, 3.4, -19, 5.4, -16, 4.6, -13.6, 0, -15, -3.4, -12.6], STONE, 1.5); for (const x of [-3.4, 0.4]) seg(ctx, x, -18.6, x - 0.6, -14.6, 0.9, A_INK, 'butt'); loin(ctx, stride, STONE_D);
  head(ctx, 2.8, -22.6, { crest: null, open: o, s: 1.06 }); if (!isAtk) arm(ctx, -4.2, -15.6, -3.4, -11, g2[0], g2[1], 2.7, RED, RED_D);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 26, -1.1, 0.1, p.slash); aLimb(ctx, -8, 0, 17, 0, 1.8, REED); aFill(ctx, [13.4, -5.6, 21, -6, 23, -3, 23, 3, 21, 6, 13.4, 5.6, 12.4, 0], STONE, 1.6); aHatch(ctx, [13.4, 0, 23, 0, 23, 3, 21, 6, 13.4, 5.6], 13, 1.6, 0.4); for (const e of [15.4, 19]) seg(ctx, e, -5.6, e, 5.6, 1.4, TURQ, 'butt'); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.9, RED_D); disc(ctx, g2[0], g2[1], 1.9, RED_D); if (isAtk) arm(ctx, -4.2, -15.6, -2.4, -11, g2[0], g2[1], 2.7, RED, RED_D); ctx.restore();
}

// ------------------------------------------------------------------ the beasts
function fallOf(k) { const p = k.state === 'death' ? k.phase : 0; return { p, fold: easeInCubic(cl(p / 0.45)), off: cl((p - 0.12) / 0.5) }; }
function thrown(ctx, d, h) { if (!d.p) return; const t = easeOutCubic(d.off); ctx.translate(-19 * t, h * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
/** Stalker in the saddle, seat at (0, 0): the best of them, with a plate of stone on each shoulder. */
function rider(ctx, lag, o = 0) {
  taper(ctx, [-1, -1, -6, 0, -9, -3 - lag, -17, 2 - lag * 1.4], 5, 1.2, TURQ, 0, null); bands(ctx, [[-6.4, -1.4, 1.8], [-10, -1.4 - lag * 0.6, 1.4]]); const t = [-4, 0.8, -4.8, -5, -2.4, -11, 2.4, -12.4, 5, -9.4, 4, -4, 3, 1]; aFill(ctx, t, TURQ, 1.5); flat(ctx, [2.4, -10.6, 4.2, -9, 3.2, -4, 2, 0, 0.4, -0.6, 1.4, -6], BELLY); aHatch(ctx, t, -2, 1.4, 0.3); aFill(ctx, [-4.4, -3, 3.8, -3, 3.4, -0.6, -4.2, -0.6], RED, 1);
  taper(ctx, [0.6, -10, 2.4, -11, 2, -13, 3.4, -15], 6.4, 5, TURQ, 0, null); stalkerHead(ctx, 4, -16.4, { open: o, s: 0.92 }); aLimb(ctx, 0.4, 0, 5, 2.4, 2.1, TURQ); aLimb(ctx, 5, 2.4, 3, 7, 1.8, TURQ); aFill(ctx, [2, 6, 4.4, 6, 7.4, 8.6, 2, 8.6], TURQ, 1.1); }
/** Stone plate over the arm that holds something; drawn last. */
const plate = (ctx) => { aFill(ctx, [-5, -7, -4.4, -10.6, -0.6, -12.6, 2.4, -10.8, 1.4, -7, -1.8, -5.8], STONE, 1.4); seg(ctx, -1.6, -11.4, -2, -7.2, 0.9, A_INK, 'butt'); };
// SPRINTER: two legs, no brakes. It is past your first line before they have lowered their spears.
function sprinter(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = fallOf(k), w = phase * TAU, g = isWalk ? Math.sin(w) : 0, bob = isWalk ? -Math.abs(Math.cos(w)) * 3 : Math.sin(time * 2 + seed) * 0.5, Y = -22 + bob + d.fold * 15;
  const back = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.5 ? 1 - easeInCubic((phase - 0.32) / 0.18) * 2 : -1 + easeOutCubic(cl((phase - 0.56) / 0.44))) : 0, push = Math.max(0, -back) * 7 - Math.max(0, back) * 4;
  const L = (s, c) => { const f = s * g * 11 + push * 0.3 + (isWalk ? 0 : s * 3.4) + d.fold * s * 7, u = Math.max(0, Math.cos(w) * s) * (isWalk ? 5 : 0), hx = -1 + push; aLimb(ctx, hx, Y + 3, hx + 5 + s * g * 3, Y + 10 - d.fold * 4, 4, c); aLimb(ctx, hx + 5 + s * g * 3, Y + 10 - d.fold * 4, f - 1 + push * 0.4, -5 - u, 2.5, c); aFill(ctx, [f - 3, -5.4 - u, f + 1, -6 - u, f + 7, -1 - u, f + 7, 0.4 - u, f - 2, 0.4 - u], c, 1.3); for (const e of [3, 6]) seg(ctx, f + e, -0.6 - u, f + e + 2, 0.4 - u, 1.4, STONE); };
  L(-1, RED_D); ctx.save(); ctx.translate(push, 0); ctx.rotate(isWalk ? g * 0.03 : 0); taper(ctx, [-8, Y + 1, -20, Y + 2, -27, Y - 3 + d.fold * 5, -41, Y - 5 + lag * 2 + d.fold * 9], 11, 1.4, RED, 0); for (const [x, e] of [[-15, 4.4], [-21, 3.4], [-27, 2.6]]) seg(ctx, x, Y + 0.6 - e + (x < -20 ? -2 : 0) + d.fold * 3, x - 1.4, Y + 0.6 + e * 0.5 + (x < -20 ? -2 : 0) + d.fold * 3, 2.2, TURQ, 'butt');
  const hx = 22 + Math.max(0, -back) * 5 - Math.max(0, back) * 3, hy = Y - 10 + Math.max(0, -back) * 7 + lag * 0.7 + d.fold * 10; taper(ctx, [6, Y, 16, Y + 1, 15, Y - 9 + d.fold * 7, hx, hy], 11, 5.6, RED, 1, TURQ, BELLY);
  const b = [-12, Y + 2, -10, Y - 5, -2, Y - 7, 8, Y - 5.6, 11.4, Y, 8, Y + 5, -3, Y + 6.4]; aFill(ctx, b, RED, 1.7); aHatch(ctx, b, -4, 1.6, 0.4); flat(ctx, [-6, Y + 3.4, 10, Y + 1.4, 7, Y + 4.2, -2.6, Y + 5.4], BELLY); arm(ctx, 8, Y + 1, 12, Y + 4, 14.4, Y + 1.6, 1.7, RED_D, RED_D);
  head(ctx, hx + 1.6, hy - 1.4, { open: isAtk ? Math.max(0.1, back) : 0.05, s: 0.96, lift: isWalk ? 0.5 : 0 }); ctx.save(); ctx.translate(-2, Y - 6.6); aFill(ctx, [-6, -0.8, 5.4, -0.8, 6, 4, 0, 7, -6.4, 4], REED, 1.3); sunEye(ctx, -0.2, 2.6, 2.6); ctx.translate(-4.6, -0.6); ctx.scale(1.14, 1.14); thrown(ctx, d, 22); rider(ctx, lag, isAtk ? ease(phase, 0.2) : 0);
  const q = isAtk ? ease(phase, 0.25) : 0; ctx.save(); ctx.translate(7 + q * 4, -4.6); ctx.rotate(mix(0.36, 0.22, q)); aLimb(ctx, -15, 0, 20, 0, 1.6, REED); aFill(ctx, [18, -2.4, 21, -4.4, 24, -2.6, 33, 0, 24, 2.6, 21, 4.4, 18, 2.4], GLASS, 1.4); seg(ctx, 20, -0.8, 29, -0.3, 1, GLASS_L, 'butt'); aFill(ctx, [15, -2, 17, -2, 17, 2, 15, 2], RED, 0.9); ctx.restore(); arm(ctx, -0.6, -9, 1.4 + q, -4.6, 7 + q * 4, -4.6, 2, TURQ, TURQ); plate(ctx); ctx.restore(); ctx.restore(); L(1, RED);
}

/** Skin wing on one long finger. up -1..1, side +1 near, -1 far. */
function wing(ctx, x, y, up, tip, side, s, bone, skin, dot) {
  const V = (r, u) => (-r * Math.sin(u * 1.05) + side * r * Math.cos(u * 1.05) * 0.46) * s, P = (r, c) => [x + c * s, y + V(Math.min(r, 20), up) + (r > 20 ? V(r - 20, tip) : 0)], W = P(20, 9), T = P(48, -9);
  aFill(ctx, [x + 5 * s, y, ...P(10, 8), ...W, ...P(35, 3), ...T, ...P(38, -9), ...P(29, -13), ...P(20, -13), ...P(11, -16), ...P(3, -17), x - 9 * s, y + 2], skin, 1.7); for (const [r, c] of [[12, -4], [21, -4], [29, -5]]) { const p = P(r, c); disc(ctx, p[0], p[1], 2.2 * s, dot, 0.9); }
  aLimb(ctx, x + 2, y, ...W, 2.3 * s, bone); aLimb(ctx, ...W, ...T, 1.4 * s, bone); for (const e of [-1.6, 1]) seg(ctx, ...W, W[0] + 3.4, W[1] + e * 1.6 - 1, 1.4, A_INK);
}
export function stone(ctx, x, y, r = 5.4) { aFill(ctx, [x - r, y + r * 0.3, x - r * 0.7, y - r * 0.7, x + r * 0.2, y - r, x + r, y - r * 0.3, x + r * 0.8, y + r * 0.6, x, y + r * 0.9], STONE_D, 1.5); flat(ctx, [x - r * 0.6, y - r * 0.5, x + r * 0.1, y - r * 0.8, x + r * 0.5, y - r * 0.3, x - r * 0.2, y], STONE); }
/** The flying lizard around (0, 0), beak to +X. o: { flap, crew, carry (it holds a stone), lag, limp } */
function kiteBody(ctx, { flap = wingBeat(0), crew = true, carry = true, lag = 0, limp = 0 }) {
  const up = flap() * 0.75 + 0.15, tip = flap(0.9) * 0.9; ctx.save(); ctx.translate(0, flap(0.5) * 1.8); wing(ctx, 1, -3, up, tip, -1, 0.88, RED_D, SAND_D, RED_D);
  taper(ctx, [-9, 1, -14, 2, -18, 2 + lag, -23, 0 + lag * 2], 5, 1.4, RED); aFill(ctx, [-22, lag * 2, -27, -3 + lag * 2, -29, 1 + lag * 2, -25, 3.4 + lag * 2], TURQ, 1);
  for (const e of [-6, -2]) { aLimb(ctx, e, 4, e + 1.4, 9, 1.8, RED_D); for (const q of [-1.6, 1.6]) seg(ctx, e + 1.4, 9, e + 1.4 + q, 12, 1.4, A_INK); } if (carry) stone(ctx, -2.4, 15, 6);
  taper(ctx, [7, -1, 13, -2, 12, -9 + limp * 7, 18, -10 + limp * 11], 7.6, 4.4, RED, 1, null, BELLY); const b = [-12, 0, -8, -5, 2, -5.8, 9.4, -4, 11, 0, 6, 4.4, -4, 5]; aFill(ctx, b, RED, 1.7); aHatch(ctx, b, -3, 1.6, 0.4); flat(ctx, [-6, 1.6, 9.6, 0.6, 5.6, 3.4, -3, 4], BELLY);
  ctx.save(); ctx.translate(19, -11 + limp * 11); ctx.rotate(0.12 + limp * 0.6); aFill(ctx, [0, -2.6, -6, -5, -14, -9.4, -7, -1.4], TURQ, 1.3); aFill(ctx, [-3.4, 0.6, -2, -3.6, 3, -4, 8, -1.8, 19, 1.4, 8, 2.6, 2, 3.4, -2, 3.2], RED, 1.5); aFill(ctx, [6, -1.6, 19, 1.4, 7, 2.2], STONE, 1.1); seg(ctx, 6, 0.8, 16, 1.4, 0.8, A_INK, 'butt'); disc(ctx, 2.2, -1.2, 1.6, GOLD, 0.9); seg(ctx, 2.3, -2.2, 2.3, -0.2, 0.8, A_INK, 'butt'); ctx.restore();
  if (crew) { ctx.save(); ctx.translate(-3.4, -5.4); ctx.scale(1.12, 1.12); rider(ctx, lag); arm(ctx, -0.6, -9, 3, -5, 8.4, -4.4, 2, TURQ, TURQ); plate(ctx); ctx.restore(); } wing(ctx, -1, -2, up, tip, 1, 1, RED, SAND, RED); ctx.restore();
}
/** Live drawing of a flying lizard h px above its ground point; its shadow stays down there. */
export function drawNoonKite(ctx, x, y, { h = 50, facing = 1, scale = 1, pitch = 0, time = 0, glide = 0, carry = true } = {}) {
  const q = Math.max(0.55, 1 - h / 170), flap = wingBeat(time * 5.4, 0.3 + Math.sin(time * 1.5) * 0.18, glide), sp = 0.8 + flap(-Math.PI / 2) * 0.2; ctx.save(); ctx.lineJoin = 'round'; ctx.save(); ctx.translate(x, y); ctx.scale(facing * scale * q, scale * q * 0.5);
  flat(ctx, [34, 0, 12, -5, 9, -22 * sp, -9, -48 * sp, -13, -28 * sp, -16, -8, -26, 0, -16, 8, -13, 28 * sp, -9, 48 * sp, 9, 22 * sp, 12, 5], `rgba(23, 17, 10, ${(0.36 * q).toFixed(2)})`); ctx.restore();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); kiteBody(ctx, { flap, carry, lag: Math.sin(time * 3) }); ctx.restore();
}
// STONE DROPPER: carries one hot stone at a time. It aims at engines, and it is patient.
function kite(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), Y = mix(-44 + Math.sin(time * 1.9 + seed) * 1.8, -8, f), rel = 0.32, fallT = isAtk ? cl((phase - rel) / 0.2) : 0;
  if (isAtk && phase > rel && phase < 0.58) stone(ctx, -2.4, mix(Y + 15, -4, fallT * fallT), 6); else if (isAtk && phase >= 0.58 && phase < 0.8) for (const e of [-1, -0.3, 0.4, 1]) stone(ctx, -2.4 + e * (phase - 0.5) * 60, -2 - Math.sin(((phase - 0.58) / 0.22) * Math.PI) * 6, 2.4);
  ctx.save(); ctx.translate(0, Y); ctx.rotate(d ? 0.42 * Math.sin(cl(d / 0.6) * Math.PI) : 0); kiteBody(ctx, { flap: wingBeat(d ? mix(1.5, -0.3, f) : (isWalk || isAtk ? phase * TAU : time * 4.6) + seed), carry: !d && (!isAtk || phase < rel || phase > 0.92), crew: !d, lag: Math.sin(time * 3 + seed), limp: f }); ctx.restore();
  if (d) { const o = cl(d / 0.62); ctx.save(); ctx.translate(2 - 26 * o, mix(-50, -3, easeInCubic(o)) - Math.sin(o * Math.PI) * 6); ctx.rotate(-1.5 * easeOutCubic(o)); rider(ctx, 0); plate(ctx); ctx.restore(); }
}

// HAMMERTAIL: does its fighting backwards. Arrows bounce off it, and the old one on its back sleeps through everything.
function hammertail(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.5)), w = phase * TAU, c = isWalk ? Math.sin(w) : 0, bob = isWalk ? -Math.abs(Math.cos(w)) * 1.4 : Math.sin(time * 1.5 + seed) * 0.4;
  const turn = isAtk ? (phase < 0.2 ? easeOutCubic(phase / 0.2) : phase < 0.8 ? 1 : 1 - easeOutCubic((phase - 0.8) / 0.2)) : 0, up = isAtk ? (phase < 0.2 ? 0 : phase < 0.42 ? easeOutCubic((phase - 0.2) / 0.22) : phase < 0.55 ? mix(1, -0.35, easeInCubic((phase - 0.42) / 0.13)) : mix(-0.35, 0, cl((phase - 0.62) / 0.2))) : 0; let sx = Math.cos(turn * Math.PI); if (Math.abs(sx) < 0.3) sx = 0.3 * (sx < 0 ? -1 : 1);
  ctx.save(); ctx.scale(sx, 1); const L = (x, s, col) => { const F = x + s * 4.6 + (x > 0 ? 3 : -3) * f, u = Math.max(0, s) * 2.4; aFill(ctx, [x - 5.6, -20 + f * 12, x + 5.6, -20 + f * 12, F + 5, -4 - u, F + 6.4, 0.6 - u, F - 5.6, 0.6 - u, F - 4.6, -4 - u], col, 1.7); for (const e of [-3, 0.6, 4.2]) aFill(ctx, [F + e - 1.4, 0.6 - u, F + e + 1.7, 0.6 - u, F + e + 1.2, -2 - u, F + e - 1, -2 - u], STONE, 0.8); };
  L(-14, -c, RED_D); L(17, c, RED_D); ctx.save(); ctx.translate(0, bob + f * 12);
  const ty = Math.sin(time * 1.3 + seed) * 1.6 + lag, T = [-20, -22, -34, -22 - up * 8, -42, -16 - up * 32 + ty, -54, -20 - up * 38 + ty + f * 4]; taper(ctx, T, 15, 5, RED); { const X = -57, Y = T[7]; aFill(ctx, [X - 10, Y - 2, X - 7, Y - 9.4, X + 1, Y - 11, X + 7, Y - 6, X + 7.4, Y + 4, X + 1, Y + 9.6, X - 7, Y + 7.4], STONE, 2); aHatch(ctx, [X - 10, Y - 2, X, Y, X + 7.4, Y + 4, X + 1, Y + 9.6, X - 7, Y + 7.4], X - 8, 1.8, 0.4); for (const [a, b] of [[-3.4, -4], [3, -1], [-3, 3]]) disc(ctx, X + a, Y + b, 1.7, STONE_D, 0.9); }
  ctx.save(); ctx.translate(28, -22 + f * 4); ctx.rotate(0.1 + f * 0.25 + Math.sin(time * 1.2 + seed) * 0.03); taper(ctx, [-8, -3, 0, -3, 2, -1, 8, 0], 15, 10, RED); aFill(ctx, [4, -8, 1, -14, 8.6, -7.6], STONE, 1.1); aFill(ctx, [2, 5, 1, -5, 6, -8.4, 12, -7, 19, -2, 20, 3, 16, 5.6, 8, 6.6], RED, 1.8); aFill(ctx, [3, -5, 7, -9.6, 13, -8, 11, -4], STONE, 1.2); aFill(ctx, [16, -3.4, 21, -1, 20.4, 4.4, 16.6, 4.6], STONE_D, 1.3); seg(ctx, 17, 3.4, 9, 4, 1, A_INK, 'butt'); if (d > 0.5) seg(ctx, 9, -1, 13, -0.6, 1.4, A_INK); else { disc(ctx, 11.4, -1.4, 2, GOLD, 1); seg(ctx, 11.6, -2.8, 11.6, 0, 0.9, A_INK, 'butt'); } ctx.restore();
  const b = [-28, -18, -26, -28, -18, -36, -4, -40, 12, -39, 23, -32, 28, -22, 24, -14, 10, -10, -12, -10, -23, -13]; aFill(ctx, b, RED, 2.1); flat(ctx, [-20, -13.6, 0, -15, 25, -17, 22.4, -14.4, 10, -11.2, -12, -11.2], BELLY); for (const [x, y] of [[-14, -17], [0, -18.4], [13, -18.6]]) seg(ctx, x, y, x + 0.8, y + 5, 1, A_INK, 'butt');
  // plates: three rows of stone knobs, and a row of spikes along the side
  aFill(ctx, [-27, -24, -25, -29.4, -18, -36.6, -4, -40.8, 12, -39.8, 23, -33, 27.4, -25, 14, -29, -6, -30, -18, -27], STONE, 1.8); for (const [x, y, r] of [[-19, -30.4, 2.6], [-11, -33.6, 3], [-2, -35, 3.1], [7.4, -34.8, 3], [16, -32, 2.7]]) disc(ctx, x, y, r, STONE_D, 1.1); for (const x of [-22, -13, -4, 5, 14, 22]) aFill(ctx, [x - 3.4, -27.4 + Math.abs(x + 1) * 0.03, x + 3.4, -27.8 + Math.abs(x) * 0.03, x - 0.8, -20.4], STONE, 1.3);
  L(-6, c, RED); L(9.4, -c, RED);
  // the elder on his warm stone
  ctx.save(); const off = easeOutCubic(cl((d - 0.16) / 0.5)), br = Math.sin(time * 1.4) * 0.6; ctx.translate(-3 - off * 8, -41); aFill(ctx, [-17, 1.6, -15, -3.4, 15, -3.8, 17, 1], '#c77a55', 1.7); ctx.save(); ctx.translate(-off * 26, off * off * 34 - Math.sin(off * Math.PI) * 8); ctx.rotate(-off * 0.5);
  taper(ctx, [-8, -7, -15, -6, -19, -4, -24 - lag, 4 + lag], 6, 1.4, OLD); aFill(ctx, [-11, -3.6, -10, -9.4 - br, -3, -13.4 - br, 5, -11.4 - br, 8, -3.6], OLD, 1.7); aFill(ctx, [-9, -10 - br, -3, -13.2 - br, 3, -12 - br, 2, -3.6, -7, -3.6], RED, 1.3); sunEye(ctx, -3, -8 - br * 0.6, 3, STONE); aLimb(ctx, 7, -5, 12, -4.4, 2.2, TURQ_D);
  aFill(ctx, [6, -4.6, 5.4, -11, 10, -13.4, 15, -11, 20, -7.6, 19.4, -5, 12, -4.4], OLD, 1.6); seg(ctx, 10.6, -9.2, 14.2, -8.4, 1.5, A_INK); seg(ctx, 19, -6.4, 13, -5.8, 0.9, A_INK, 'butt'); aFill(ctx, [11, -4.6, 17.6, -5, 15, 4.4, 12.4, 2], STONE, 1.1); ctx.restore(); ctx.restore();
  ctx.restore(); ctx.restore(); if (isAtk && phase > 0.54 && phase < 0.8) { const q = (phase - 0.54) / 0.26; for (const e of [0, 1, 2]) seg(ctx, 66 + e * 3 + q * 5, -20 + e * 7, 71 + e * 4 + q * 7, -22 + e * 9, 2 * (1 - q), A_INK, 'butt'); }
}

// ------------------------------------------------------------------ the warlord
// KING HESSAK: old enough to remember when the whole world was warm. The sail on his back drinks the sun.
function king(ctx, k) {
  const { isAtk, phase, time, isWalk } = k, { stride, bob, lag } = gait(k), o = isAtk ? ease(phase) : 0, w = Math.sin(time * 2) * 0.4; ctx.save(); ctx.translate(0, bob * 0.6);
  const p = pole(isAtk, phase, 0.5, [7, -10 + lag * 0.3, isWalk ? 0.42 : 0.64], [-1, -20.6, -2.45], [9.6, -12, 0.3]), g1 = along(p, 1.4), g2 = along(p, -4);
  const S = [[-2, -21, -5, -33], [-3.6, -18, -12, -33.4 + w], [-4.4, -15, -18, -28.6 + w], [-5, -12, -20.4, -21 + w], [-5, -9, -19, -13.4 + w]], sail = [0, -20]; S.forEach(([, , x, y], i) => { sail.push(x, y); if (i < 4) { const n = S[i + 1]; sail.push((x + n[2]) / 2 * 0.93, (y + n[3]) / 2 * 0.97); } }); sail.push(-4, -7); aFill(ctx, sail, TURQ, 1.8); for (const [x, y, e, f] of S) seg(ctx, x, y, e * 0.96, f * 0.98, 1.7, RED_D, 'butt'); sunEye(ctx, -11.4, -22.4, 4.4, RED);
  aLimb(ctx, 3.4, -15.8, g1[0], g1[1], 2.5, RED_D); body(ctx, stride, lag, { w: 1.06, tail: 1.1 }); aFill(ctx, [-5.4, -14, -5, -17.6, -1.6, -19.4, 3.6, -19, 5.4, -15.8, 3, -14.4, 0, -15.6, -3, -13], GOLD, 1.4); for (const x of [-2.8, 0.4, 3]) seg(ctx, x, -18.4, x - 0.3, -15.4, 0.9, A_INK, 'butt'); aFill(ctx, [-5, -9.8, 4.9, -9.8, 4.9, -7.4, -5, -7.4], GOLD, 1); aFill(ctx, [-2, -7.6, 3.6, -7.6, 4.4 + stride, -1.4, 1, -2.8, -1.4 + stride, -1], TURQ, 1.1);
  head(ctx, 2.6, -22.4, { open: o * 0.8, crest: null, s: 1.04 }); aFill(ctx, [-2.6, -26.4, -4, -31, -0.6, -29, 1.4, -32.6, 3.4, -29, 6.4, -30.6, 5.6, -26.6, 1.4, -27.6], GOLD, 1.3); aFill(ctx, [1.4, -18.6, 4.4, -18.8, 3.4, -13.6], STONE, 1); // crown and an old man's beard
  if (!isAtk) arm(ctx, -3.8, -15.8, -3, -11, g2[0], g2[1], 2.5, RED, RED_D);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 28, -1.1, 0.1, p.slash); aLimb(ctx, -6, 0, 2, 0, 1.7, REED); const bl = [3, -2.6]; for (let i = 0; i < 5; i++) bl.push(5 + i * 3.6, -4.6, 7.4 + i * 3.6, -2.6); bl.push(27, 0); for (let i = 4; i >= 0; i--) bl.push(7.4 + i * 3.6, 2.6, 5 + i * 3.6, 4.6); bl.push(3, 2.6); aFill(ctx, bl, GLASS, 1.4); seg(ctx, 5, -0.6, 23, -0.4, 1.2, GLASS_L, 'butt'); aFill(ctx, [1.4, -4.6, 3.2, -4.6, 3.2, 4.6, 1.4, 4.6], GOLD, 1.1); disc(ctx, -6.8, 0, 1.6, TURQ, 1); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.9, RED_D); disc(ctx, g2[0], g2[1], 1.9, RED_D); if (isAtk) arm(ctx, -3.8, -15.8, -2.2, -11, g2[0], g2[1], 2.5, RED, RED_D); ctx.restore();
}

/** A Wall Stalker seen from above, belly to the stone: how it goes up a wall. angle: where its head points. tail: it may have left it behind. */
export function drawNoonCrawl(ctx, x, y, { angle = Math.PI / 2, scale = 1, time = 0, tail = true, still = false } = {}) {
  const w = still ? 0 : Math.sin(time * 12); ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale); ctx.lineJoin = 'round'; flat(ctx, [-10, 4, 10, 7, 17, 4, 10, 10, -7, 10], 'rgba(23, 17, 10, 0.25)');
  for (const [f, b, k] of [[6, -1, 1], [6, 1, -1], [-6, -1, -1], [-6, 1, 1]]) { const X = f + w * k * 3.6 + (f > 0 ? 4.4 : -3.6), Y = b * 11.4, ex = f + w * k * 1.6 + (f > 0 ? -1 : 1.6), ey = b * 7.6; aLimb(ctx, f, b * 2.6, ex, ey, 2.5, TURQ_D); aLimb(ctx, ex, ey, X, Y, 2, TURQ); for (const e of [-0.7, 0, 0.7]) seg(ctx, X, Y, X + Math.cos(e) * 4, Y + Math.sin(e) * 4 + b, 1.5, A_INK, 'butt'); disc(ctx, X, Y, 1.6, TURQ, 0.9); }
  if (tail) { taper(ctx, [-7, 0, -13, -w * 2.4, -18, w * 3.6, -26, -w * 2.4], 6, 1.2, TURQ, 0, null); bands(ctx, [[-11, -w * 0.8, 2.2], [-15, w * 0.4, 1.8]]); } else disc(ctx, -8.6, 0, 2, RED, 1);
  aFill(ctx, [-9, -2, -6, -3.8, 2, -4.6, 7.4, -3, 7.4, 3, 2, 4.6, -6, 3.8, -9, 2], TURQ, 1.5); aFill(ctx, [-7, 0, -4, -1.8, 3, -1.6, 8, 0, 3, 1.6, -4, 1.8], RED, 1); for (const b of [-1, 1]) { aFill(ctx, [-5, b * 2.4, 2, b * 3.4, 6, b * 6.4, 0.6, b * 5.6, -4.6, b * 4.2], GLASS, 1.1); aFill(ctx, [2, b * 2.6, 6.4, b * 1.8, 7, b * 5, 3, b * 5.6], STONE, 1.1); } // its blades on its back
  aFill(ctx, [7, -3, 10.6, -4.8, 14.6, -3, 21, -1.2, 21, 1.2, 14.6, 3, 10.6, 4.8, 7, 3], TURQ, 1.5); aFill(ctx, [6, -1.4, 13, -0.6, 13, 0.6, 6, 1.4], RED, 0.8); for (const b of [-1, 1]) aFill(ctx, [11, b * 3.8, 14.6, b * 2.4, 14, b * 1.4, 11.4, b * 2], GOLD, 0.8); ctx.restore();
}
/** What it leaves in your hand. */
export function stalkerTail(ctx, x, y, time) { const w = Math.sin(time * 16); ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; taper(ctx, [-8, 0, -2, -3.6 * w, 4, 4.6 * w, 11, -3 * w], 5.4, 1.2, TURQ, 0, null); disc(ctx, -8, 0, 2, RED, 1); ctx.restore(); }

const reg = (id, def) => registerWoodcutUnit(id, { meta: NOON_UNIT_TYPES[id], wide: true, shadow: [9, 4.2], ...def });
reg('noon_basker', { paint: basker, reach: [20, -11] });
reg('noon_stalker', { paint: stalker, shadow: [8.6, 4], reach: [24, -10], box: { w: 108, h: 92, ax: 50, ay: 60 } });
reg('noon_chameleon', { paint: chameleon, ranged: true, variants: 3 });
reg('noon_frill', { paint: frillGuard, reach: [27, -8] });
reg('noon_sprinter', { paint: sprinter, shadow: [18, 4.8], reach: [36, -18], customDeath: true, box: { w: 140, h: 130, ax: 68, ay: 88 } });
reg('noon_kite', { paint: kite, ranged: true, shadow: [21, 5.6], customDeath: true, box: { w: 136, h: 160, ax: 62, ay: 120 } });
reg('noon_hammertail', { paint: hammertail, heavy: true, shadow: [32, 7.4], reach: [66, -16], customDeath: true, box: { w: 190, h: 126, ax: 90, ay: 98 } });
reg('noon_king', { paint: king, reach: [28, -8], box: { w: 112, h: 108, ax: 54, ay: 80 } });
