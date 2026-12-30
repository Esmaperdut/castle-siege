// js/drownedArt.js
// The Black Court (dark elves), drawn simple and bold: tall and narrow, in spiked black armour with purple cloth and silver
// blades; red eyes, white hair, and dragons: no other animal follows them. Badge: a dagger of a star. Meta: js/drownedMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { mix, disc, gait, blow, arm, pole, along, taper, wingBeat } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots } = WOODCUT_KIT;
export const IRON = '#37323f', IRON_L = '#6d6580', IRON_D = '#211d28', WINE = '#8440a8', WINE_L = '#b57bd4', WINE_D = '#55266f', STEEL = '#d3d8e0', STEEL_D = '#8f96a5', BLOOD = '#d8323c', BONE = '#ece4dc', BONE_D = '#b5aaa8', SKIN = '#ddd3dd', HAIR = '#f4f0f4', WOOD = '#2f2932';
export const HIDE = '#35313d', HIDE_L = '#605a70', HIDE_D = '#221f29';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** The badge: a four-pointed star with a long lower point, like a dagger. */
export function badge(ctx, x, y, r, c = STEEL) { aFill(ctx, [0, -1, 0.26, -0.26, 0.9, 0, 0.26, 0.26, 0, 1.5, -0.26, 0.26, -0.9, 0, -0.26, -0.26].map((v, i) => (i % 2 ? y : x) + v * r), c, 0.9); }
/** Shoulder plate that ends in a spike, up and back. */
export function spike(ctx, x, y, s = 1, c = IRON) { aFill(ctx, [3, 2.2, 2.8, -1.8, -0.6, -3.6, -6.6, -8.4, -4.2, -2, -4, 2].map((v, i) => (i % 2 ? y : x) + v * s), c, 1.4); seg(ctx, x - 3.4 * s, y - 3 * s, x + 2.4 * s, y - 0.6 * s, 1.2, STEEL_D, 'butt'); }
/** Closed black helmet, swept back into one long blade; two pale slits of face. crest: colour of the blade's plume. */
function helmed(ctx, x, y, { s = 0.94, plume = WINE, lag = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (plume) aFill(ctx, [-2.6, -8.4, -8.6, -12.4, -13.4 - lag * 0.6, -9.6, -15.4 - lag * 1.2, -2.4, -11.4 - lag * 0.6, -5.4, -7.6, -5.4, -4, -4], plume, 1.3);
  aFill(ctx, [-3, -2, 4.6, -3, 5.8, 1, 4.6, 5.2, 0, 5], SKIN, 1.2); aFill(ctx, [1.8, -1.8, 5.2, -0.4, 4.8, 0.7, 2.2, 0.2], A_INK, 0.2); blob(ctx, 3.9, -0.3, 0.75, BLOOD); // the eye
  aFill(ctx, [-4.4, 6.4, -5, 0, -4.6, -4.6, -7.4, -9.4, -13.6, -15, -4.6, -11.6, 0.6, -9.2, 4.2, -6.4, 6.2, -2.2, 6, -1.2, 1.6, -2.6, 0.4, 0.8, 1.6, 1.8, 5.6, 1.8, 4.6, 7.6, 1.4, 5.8, -1.4, 7], IRON, 1.6); flat(ctx, [-9.4, -12.4, -4, -10, 0.4, -7.8, 3.4, -5.4, -0.6, -5.8, -4, -7.8], IRON_L); seg(ctx, -4.2, -3.6, 5.8, -2.2, 1.3, STEEL, 'butt');
  aFill(ctx, [0, 1.6, -2.4, 2.2, -10.4, -4.6, -2.4, -1.8], STEEL_D, 1.1); ctx.restore(); // a blade where the long ear is
}
/** Long bare face with the long ear over the hair. hair(): drawn first, behind. */
export function face(ctx, x, y, hat, back) { ctx.save(); ctx.translate(x, y); if (back) back(); aFill(ctx, [-3.8, -2, -2.4, -5, 3.2, -5, 4.6, -1, 6, 1, 4.8, 1.8, 4, 4, 2.4, 6.4, -1.4, 4.6, -3.8, 2], SKIN, 1.3); aFill(ctx, [1.4, -2.4, 4.8, -0.7, 4.4, 0.4, 1.8, -0.4], A_INK, 0.2); blob(ctx, 3.6, -0.5, 0.75, BLOOD); seg(ctx, 2.6, 3.4, 4.4, 2.9, 0.8, A_INK, 'butt'); hat(); aFill(ctx, [0.6, 1.8, -1.6, 1.6, -9.6, -5.4, -1.6, -2.4, 0.8, -0.6], SKIN, 1.1); ctx.restore(); }
/** Narrow breastplate over a long split robe. Shoulders at y -22: a head taller than the garrison. */
export function body(ctx, stride, lag, cloth = WINE, dark = WINE_D) {
  const r = [-3.2, -13.4, 3.2, -13.4, 4.4, -7, 6 + stride * 1.2, -1.2, 2.4, -2.6, 0.6, -0.6, -2, -2.6, -6.2 + lag * 0.4 - stride * 0.5, -1, -4.2, -7]; aFill(ctx, r, cloth, 1.6); aFill(ctx, [-1, -12, 1.6, -12, 2.2 + stride * 0.6, -2.6, 0.6, -0.8, -1.4, -2.8], dark, 0.8); aHatch(ctx, r, -2.6, 1.5, 0.4);
  const t = [-4.6, -19.8, -3, -22.6, 3.2, -22.6, 4.8, -19.8, 3.2, -13.6, 0.4, -10.8, -3.2, -13.6]; aFill(ctx, t, IRON, 1.6); flat(ctx, [0.8, -21.4, 3, -21.4, 3.8, -19.6, 3, -16.6, 0.8, -16.4], IRON_L); for (const y of [-16, -13.8]) seg(ctx, -3.6, y, 3.6, y, 1.1, STEEL_D, 'butt');
}
const saw = (ctx, L = 22) => { aLimb(ctx, -4, 0, 1, 0, 1.3, WOOD); aFill(ctx, [1.8, -1.4, L * 0.62, -2, L, -4.6, L * 0.8, 0.6, L * 0.66, 0.6, L * 0.6, 2.8, L * 0.5, 0.9, L * 0.4, 0.9, L * 0.34, 3, L * 0.24, 1.2, 1.8, 1.4], STEEL, 1.2); aFill(ctx, [0.8, -4, 2.4, -1.6, 2.4, 1.6, 0.8, 4, -0.2, 0], IRON_L, 1); };

// SPITE BLADE: the line soldier. A shield like a spearhead, pale, so that a crowd of them shows on dark ground, and a saw-edged sword.
export function blade(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), p2 = phase < 0.55 ? phase / 0.55 * 0.92 : 1; hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(0, bob);
  let a = 0.55, slash = 0; if (isAtk) { const b = blow(p2, 0.78, 0.55, -2.1, 0.9); a = b.a; slash = b.slash; if (phase >= 0.55) { const t = (phase - 0.55) / 0.2; a = t < 1 ? mix(0.9, -1.5, easeOutCubic(t)) : mix(-1.5, 0.55, easeOutCubic((phase - 0.75) / 0.25)); slash = Math.max(0, 0.8 - t * 0.8); } }
  const o = isAtk ? ease(phase) : 0, hx = mix(-6.6, -1, o), hy = mix(-12.4, -18.4, o); body(ctx, stride, lag); arm(ctx, -3.6, -19.6, mix(-6.4, -4, o), mix(-16, -17, o), hx, hy, 2.2, IRON_L, IRON_D);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(isAtk ? a : 2.62 + stride * 0.16); if (!isAtk) ctx.scale(1, -1); aSlash(ctx, 23, -1, 0.3, slash); saw(ctx); disc(ctx, 0, 0, 1.6, IRON_D); ctx.restore();
  spike(ctx, -3.6, -20.4); helmed(ctx, 0.4, -27, { lag });
  ctx.translate(6.8 + (isAtk ? Math.sin(phase * Math.PI) * 1.6 : 0), -13.4 + lag * 0.2); aFill(ctx, [0, -11.6, 1.6, -7, 5.4, -8.6, 4.6, 0, 0, 12, -4.6, 0, -5.4, -8.6, -1.6, -7], STEEL, 1.7); flat(ctx, [0.6, -8, 1.8, -5.6, 4.2, -6.6, 3.6, -0.4, 0.6, 8.4], WINE); badge(ctx, 0, -1.4, 3.6); ctx.restore();
}
// BARB BOW: a crossbow that loads itself. Three at a time, and every one is poisoned.
function barb(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), up = isAtk ? cl(phase / 0.22) * (1 - cl((phase - 0.86) / 0.14)) : 0; let kick = 0, shot = -1; if (isAtk) [0.5, 0.62, 0.74].forEach((h) => { const t = (phase - h) / 0.11; if (t >= 0 && t < 1) { kick = 1 - t; shot = t; } });
  hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(-kick * 0.7, bob); const gx = mix(4.6, 6.4, up) - kick * 1.6, gy = mix(-13, -19.4, up);
  aFill(ctx, [-2.4, -22, -6.4, -19, -9.4 - lag * 0.6, -4, -5.4, -6.4, -1.4, -14], WINE_D, 1.4); body(ctx, stride, lag);
  ctx.save(); ctx.translate(0.4, -27); ctx.scale(0.94, 0.94); aFill(ctx, [-3, -2, 4.6, -3, 5.8, 1, 4.6, 5.2, 0, 5], SKIN, 1.2); aFill(ctx, [1.8, -1.8, 5.2, -0.4, 4.8, 0.7, 2.2, 0.2], A_INK, 0.2); blob(ctx, 3.9, -0.3, 0.75, BLOOD);
  aFill(ctx, [0.4, 1.6, 5.8, 1.8, 4.6, 6.8, 0.6, 7.4], WINE, 1.1); const h = [-5.4, 7.6, -5.4, -1, -7.4, -6.6, -11.4 - lag * 0.4, -10.6, -3, -9.4, 2.6, -8, 6.6, -2.8, 1.8, -3, 0.4, 0.6, 0.6, 5.6, 3, 8.4, -1.4, 9]; aFill(ctx, h, WINE, 1.6); aHatch(ctx, h, -2.4, 1.4, 0.45); seg(ctx, 6, -2.9, 1.8, -2.7, 1.3, STEEL, 'butt'); ctx.restore(); // hood and scarf
  aLimb(ctx, -3, -19.6, gx - 6, gy + 2.6, 2.1, IRON_L); ctx.save(); ctx.translate(gx, gy); ctx.rotate(mix(0.5, -0.03, up));
  aFill(ctx, [-9, -1.2, 12, -1.6, 14.4, 0, 12, 1.4, -4, 1.8, -9, 4.6], WOOD, 1.4); aFill(ctx, [-3.4, -1.4, -3, -7.4, 3.4, -7.4, 4, -1.4], IRON_L, 1.3); seg(ctx, -3, -4.4, 3.6, -4.4, 1.2, STEEL, 'butt');
  for (const [q, w] of [[-1, 1.8], [1, 2.4]]) { inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(10, q * 5.4, 4, q * 6.6 - 1); }, w, STEEL); seg(ctx, 4, q * 6.6 - 1, mix(5, 1, up) + kick * 3, 0, 0.8, BONE); }
  if (shot >= 0) for (const [e, l] of [[-1.6, 5], [0, 8], [1.6, 5]]) seg(ctx, 16 + shot * 8, e, 16 + shot * 8 + l * (1 - shot), e, 1.1, A_INK); ctx.restore();
  disc(ctx, gx - 6, gy + 2.6, 1.5, IRON_D); arm(ctx, 3, -19.6, mix(5.6, 6.8, up), mix(-15.4, -16, up), gx + 3.6, gy + mix(3, 1.8, up), 2.1, IRON_L, IRON_D); ctx.restore();
}
// KNIFE DANCER: no shield, no armour, a storm of white hair and two saw-edged knives.
function dancer(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), sp = isAtk ? cl((phase - 0.16) / 0.62) : 0, turn = sp * sp * (3 - 2 * sp) * TAU, o = isAtk ? ease(phase, 0.16) : 0; let sx = Math.cos(turn); sx = Math.abs(sx) < 0.45 ? 0.45 * (sx < 0 ? -1 : 1) : sx; const fly = Math.sin(sp * Math.PI), w = Math.sin(k.time * 4 + k.seed);
  ctx.save(); ctx.translate(fly * 3, -fly * 3.4); hBoots(ctx, isAtk ? fly * 0.7 : stride, IRON_D); ctx.translate(0, bob); ctx.scale(sx, 1); const lx = mix(-7 - stride * 1.6, -11, o), ly = mix(-12.4, -19, o), rx = mix(7 - stride * 1.4, 11, o), ry = mix(-12.4, -18.4, o);
  arm(ctx, -3, -19.6, mix(-6, -7, o), mix(-16, -19.6, o), lx, ly, 2, WINE_D, SKIN); ctx.save(); ctx.translate(lx, ly); ctx.rotate(mix(2.3, 3.3, o)); ctx.scale(1, -1); saw(ctx, 15); ctx.restore();
  const t = [-3.8, -20, -2.8, -22.2, 2.8, -22.2, 4, -20, 2.6, -13.6, 5.4 + stride, -5, 2, -7, 0, -2.4, -2.4, -7, -6 - lag * 0.6, -4.4, -3, -13.6]; aFill(ctx, t, WINE, 1.6); aHatch(ctx, t, -1, 1.4, 0.4); aFill(ctx, [-3.4, -14.6, 3, -14.6, 3.2, -12, -3.4, -12], IRON, 1); seg(ctx, -3, -20.6, 3, -15.4, 1.6, IRON, 'butt'); badge(ctx, 0, -13.4, 1.8);
  face(ctx, 0.2, -27, () => aFill(ctx, [-4.2, 1.4, -4.6, -3, -2.4, -6.6, 2.4, -6.8, 5, -3.4, 1, -3.2, -1.6, -0.8], HAIR, 1.3), () => aFill(ctx, [1, -6, -3, -11 - fly * 2, -4.4, -8.6, -10 - lag, -13 + w, -9, -8.6, -16.4 - lag * 1.6 - fly * 3, -8.4 + w, -11.4, -4.4, -17 - lag * 1.8 - fly * 3, 0.6 + w, -10, 0.6, -12.4 - lag * 1.4, 8 + w - fly * 5, -5, 4, -2, 0], HAIR, 1.4)); // wild hair
  arm(ctx, 3, -19.6, mix(6, 7.4, o), mix(-16, -19.2, o), rx, ry, 2, WINE_D, SKIN); ctx.save(); ctx.translate(rx, ry); ctx.rotate(mix(0.75, -0.1, o)); saw(ctx, 15); ctx.restore();
  ctx.restore(); if (fly > 0.25) { ctx.save(); ctx.translate(fly * 3, -20); ctx.scale(1, 0.34); ctx.beginPath(); ctx.arc(0, 0, 24, turn - 2.4, turn - 0.3); ctx.strokeStyle = `rgba(23, 17, 10, ${(0.5 * fly).toFixed(2)})`; ctx.lineWidth = 2.2; ctx.stroke(); ctx.restore(); }
}
// HEADSMAN: a silver skull for a face, and one very long sword. He only needs to be asked once.
function headsman(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = gait(k), p = pole(isAtk, phase, 0.52, [7.4, -13 + lag * 0.3, -1.32], [-3, -29, -2.6], [10.6, -14, 0.42]), g1 = along(p, 2), g2 = along(p, -5);
  hBoots(ctx, stride, IRON_D); ctx.save(); ctx.translate(0, bob); arm(ctx, 3.8, -20.4, 7.4, -16.8, g1[0], g1[1], 2.4, IRON_L, IRON_D); ctx.save(); ctx.scale(1.14, 1.04); body(ctx, stride, lag, IRON, WINE); ctx.restore(); aFill(ctx, [-5, -14.4, 4.8, -14.4, 4.8, -11.6, -5, -11.6], STEEL, 1.1); spike(ctx, 5.4, -20.6, 0.8);
  ctx.save(); ctx.translate(0.6, -28); aFill(ctx, [-5, -5, -8.6 - lag * 0.6, 4, -10 - lag, 12, -5, 9, -1, 10, 1, 2], WINE, 1.4); const s = [-4.6, 1.6, -4.6, -4, -1.6, -7.6, 3, -7.4, 6, -3.6, 6, 0.6, 4.8, 2.4, 4.6, 6.6, 0.4, 7, -1.4, 3.4]; aFill(ctx, s, STEEL, 1.6); aHatch(ctx, s, -1.6, 1.4, 0.45); aFill(ctx, [1.2, -2.6, 5, -1.2, 4.6, 1, 1.4, 0.6], IRON_D, 0.4); blob(ctx, 3.4, -0.6, 0.8, BLOOD); for (const x of [1.6, 3.2]) seg(ctx, x, 4, x, 6.6, 0.9, A_INK, 'butt');
  aFill(ctx, [-5.2, 4, -5.8, -4, -3.6, -8.6, -9.4, -15.4, 0.4, -11.2, 5, -7.4, 6.8, -3.4, 1.4, -5, -1.6, -3.2, -2.4, 3.4], WINE, 1.5); aFill(ctx, [-2, -9.4, 2.2, -17.6, 3.4, -7.6], STEEL_D, 1.2); ctx.restore();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 34, -1.1, 0.1, p.slash); aLimb(ctx, -10, 0, 4, 0, 1.6, WOOD); disc(ctx, -10.4, 0, 1.6, STEEL_D, 1); aFill(ctx, [5, -1.6, 20, -2.8, 33, -7.4, 31.4, -0.4, 24, 3.6, 14, 3, 5, 1.8], STEEL, 1.4); seg(ctx, 7, 0.6, 24, 1, 1, STEEL_D, 'butt'); aFill(ctx, [3, -5.4, 5.4, -1.8, 5.4, 1.8, 3, 5.4, 2.6, 0], IRON_L, 1.1); ctx.restore();
  arm(ctx, -4.2, -20.2, isAtk ? -4 : -3, -14.6, g2[0], g2[1], 2.6, IRON_L, IRON_D); spike(ctx, -4.4, -20.8, 1.14); ctx.restore();
}

// ------------------------------------------------------------------ the dragons
function fallOf(k) { const p = k.state === 'death' ? k.phase : 0; return { p, fold: easeInCubic(cl(p / 0.45)), off: cl((p - 0.12) / 0.5) }; }
function thrown(ctx, d, h) { if (!d.p) return; const t = easeOutCubic(d.off); ctx.translate(-19 * t, h * d.off * d.off - Math.sin(d.off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
/** Seated rider from the waist up, waist at (0, 0). */
function rider(ctx) {
  const t = [-4, -8.8, -2.8, -11, 3, -11, 4.4, -8.8, 3.6, 1.4, -4, 1.4]; aFill(ctx, t, IRON, 1.5); seg(ctx, -2.8, -6.4, 3.4, -6.4, 1, IRON_L, 'butt'); aFill(ctx, [-3.9, -3.2, 3.8, -3.2, 3.8, -1, -4, -1], STEEL, 1); spike(ctx, -3.6, -9.4, 0.9); helmed(ctx, 0.4, -15.6);
}
const BELLY = '#a59a97';
/** Dragon's head at (x, y), turned by a; open 0..1; s size. */
export function dragonHead(ctx, x, y, a, open, s = 1, col = HIDE, asleep = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); const w = 1.6 / s;
  for (const [e, c] of [[-1.4, BONE_D], [0.6, BONE]]) aFill(ctx, [e - 1.6, -3, e + 2, -4.2, e - 4, -8.6, e - 12, -9.4, e - 6, -6], c, w * 0.8); // horns
  ctx.save(); ctx.translate(1, 1.6); ctx.rotate(open * 0.75); aFill(ctx, [-3, -1, 5, -0.6, 12.4, 0.2, 11.6, 2.4, 4, 3.4, -2.4, 3], BELLY, w); ctx.restore(); if (open > 0.15) flat(ctx, [1, 1, 11, 1, 1 + Math.cos(open * 0.75) * 9, 1.6 + Math.sin(open * 0.75) * 9, 1.6, 2.6], '#7a2630');
  aFill(ctx, [-5.4, -0.4, -4, -4.4, 1.6, -5.6, 5.4, -3.4, 10.6, -3.8, 14.4, -1.4, 13.8, 1.4, 4.6, 1.8, 0.4, 3.4, -4, 3.2], col, w * 1.05); if (open > 0.15) for (const q of [6.4, 10, 13]) flat(ctx, [q - 0.9, 1.2, q + 0.9, 1.2, q, 3.8], BONE);
  aFill(ctx, [-3.4, 2.6, -8.4, 5.4, -7.6, 1.4, -10, -0.8, -4.6, -1.6], WINE, w * 0.8); // cheek frill
  if (asleep) seg(ctx, 2, -2, 5, -1.6, 1.1, A_INK); else { aFill(ctx, [1.6, -3, 5.6, -1.6, 2.6, -0.8], GOLD, w * 0.6); } blob(ctx, 12, -1.6, 0.7, A_INK); ctx.restore();
}
const GOLD = '#ff5a3c';
/** A finger of a wing, from a to b: a long thin point. */
function bone(ctx, a, b, w, col) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, mx = mix(a[0], b[0], 0.6), my = mix(a[1], b[1], 0.6);
  aFill(ctx, [a[0] + nx, a[1] + ny, mx + nx * 0.75, my + ny * 0.75, ...b, mx - nx * 0.75, my - ny * 0.75, a[0] - nx, a[1] - ny], col, 1.1);
}
/** A wing put away: it hangs over the flank like a cloak. (x, y) is the middle of the body, s its size, near the one on this side; f 0..1 how far it has sunk in death, b its breath. */
export function cloakWing(ctx, x, y, s, near, f = 0, b = 0) {
  const q = (a, c) => [x + a * s, y + c * s * (1 - f * 0.55)], S = q(12, -5), E = q(3, -13), W = q(7, -24 - b), T = [q(-31, -11 - b), q(-27, 4), q(-16, 11), q(-4, 12), q(6, 2)], col = near ? HIDE : HIDE_D;
  const notch = (i) => { const t = i === 3 ? 0.12 : 0.2; return [(T[i][0] + T[i + 1][0]) / 2 * (1 - t) + W[0] * t, (T[i][1] + T[i + 1][1]) / 2 * (1 - t) + W[1] * t]; };
  aFill(ctx, [...S, ...E, ...W, ...T.flatMap((t, i) => (i < 4 ? [...t, ...notch(i)] : t))], near ? WINE : WINE_D, 1.7);
  if (near) for (let i = 0; i < 4; i++) flat(ctx, [...W, ...T[i], ...notch(i)], FOLD); // (each fold has one side in the shade)
  for (let i = 1; i < 4; i++) bone(ctx, W, T[i], 0.95 * s, near ? HIDE_L : HIDE_D);
  aLimb(ctx, ...S, ...E, 3.8 * s, col); aLimb(ctx, ...E, ...W, 3 * s, col); bone(ctx, W, T[0], 1.7 * s, col);
  aFill(ctx, [W[0] - 2 * s, W[1] + s, W[0] + 1.4 * s, W[1] - 7.4 * s, W[0] + 3 * s, W[1] + 0.6 * s], BONE, 1); // the thumb claw
}
const FOLD = '#6d338c';
/** The end of every dragon's tail: a small dart with two barbs. a: the way the tail points. */
export function dart(ctx, x, y, a, s = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-2, -1.2, -3.6, -4.4, 2.6, -2.7, 10, 0, 2.6, 2.7, -3.6, 4.4, -2, 1.2].map((v) => v * s), WINE, 1.3); ctx.restore(); }
/** Wing with its shoulder at (x, y). up -1..1, tip: the same a beat later; side +1 near the viewer, -1 far. */
function wing(ctx, x, y, up, tip, side, s, col, skin) {
  const Y = (r, u) => (-r * Math.sin(u * 1.15) + side * r * Math.cos(u * 1.15) * 0.42) * s, pt = (r, c, k) => [x + c * s, y + Y(Math.min(r, 24), up) + (r > 24 ? Y(r - 24, tip) : 0) * (k ?? 1)];
  const W = pt(25, 7), F = [pt(44, -8), pt(38, -22), pt(24, -30), pt(9, -25)], S = (a, b, q) => [(a[0] + b[0]) / 2 * (1 - q) + W[0] * q, (a[1] + b[1]) / 2 * (1 - q) + W[1] * q], b0 = [x - 13 * s, y + 1];
  aFill(ctx, [x + 4 * s, y, ...W, ...F[0], ...S(F[0], F[1], 0.2), ...F[1], ...S(F[1], F[2], 0.2), ...F[2], ...S(F[2], F[3], 0.2), ...F[3], ...S(F[3], b0, 0.1), ...b0], skin, 1.7);
  if (side > 0) F.forEach((f, i) => flat(ctx, [...W, ...f, ...(F[i + 1] ? S(f, F[i + 1], 0.2) : S(f, b0, 0.1))], FOLD));
  for (const f of F.slice(1)) bone(ctx, W, f, 0.85 * s, side > 0 ? HIDE_L : HIDE_D); aLimb(ctx, x + 1, y, ...W, 2.6 * s, col); bone(ctx, W, F[0], 1.5 * s, col); aFill(ctx, [W[0] - 1.4, W[1], W[0] + 4.6, W[1] - 3.4, W[0] + 1.6, W[1] + 1.6], BONE, 0.9);
}
/** Poison breath from (x, y) along a, n puffs out to len. k 0..1 how far it has got. */
export function steam(ctx, x, y, a, len, k, time = 0, s = 1) {
  if (k <= 0) return; const P = []; for (let i = 0; i < 9; i++) { const t = ((i / 9 + time * 1.4) % 1) * k; P.push([x + Math.cos(a) * len * t + Math.sin(i * 5 + time * 3) * 3 * t * s, y + Math.sin(a) * len * t + Math.cos(i * 3.1) * 5 * t * s, (1.6 + t * 7.4) * s * Math.min(1, (1 - t) * 4 + 0.35)]); }
  for (const [X, Y, r] of P) blob(ctx, X, Y, r + 1.1, '#4b3560'); for (const [X, Y, r] of P) blob(ctx, X, Y, r, '#a988c9');
}
/** Clawed leg: hip (x, y), foot at fx, lifted by up. */
function dleg(ctx, x, y, fx, up, w, col, bend = 3) {
  const kx = (x + fx) / 2 + bend, ky = y * 0.48 - up * 0.6; aLimb(ctx, x, y, kx, ky, w * 1.15, col); aLimb(ctx, kx, ky, fx - 1, -2.4 - up, w * 0.8, col); aFill(ctx, [fx - 3.4, -3 - up, fx + 2.4, -3.4 - up, fx + 5.6, -0.6 - up, fx - 3, 0.4 - up], col, 1.3); for (const e of [1.6, 4.4]) seg(ctx, fx + e, -1 - up, fx + e + 1.8, 0.2 - up, 1.4, BONE);
}

// DRAKE RIDER: a young dragon, its wings still too small to fly. It runs low, and it can climb.
function drake(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = fallOf(k), w = phase * TAU, bob = isWalk ? -Math.abs(Math.sin(w)) * 2 : Math.sin(time * 2 + seed) * 0.4;
  const back = isAtk ? (phase < 0.32 ? easeOutCubic(phase / 0.32) : phase < 0.5 ? 1 - easeInCubic((phase - 0.32) / 0.18) * 2 : -1 + easeOutCubic(cl((phase - 0.56) / 0.44))) : 0, push = Math.max(0, -back) * 7 - Math.max(0, back) * 4, Y = -15 + bob + d.fold * 9, sw = Math.sin(isWalk ? w : time * 1.8 + seed) * 3;
  const L = (x, ph, col) => { const q = isWalk ? Math.sin(w + ph) : 0, u = isWalk ? Math.max(0, Math.cos(w + ph)) * 3.4 : 0; dleg(ctx, x + push * 0.7, Y + 2, x + q * 6 + push * 0.3 + d.fold * (x > 0 ? 6 : -4), u, 3, col, x > 0 ? 2.4 : -2.6); };
  L(-10, 2.6, HIDE_D); L(12, 5.6, HIDE_D); ctx.save(); ctx.translate(push, 0);
  taper(ctx, [-10, Y - 1, -24, Y - 2, -30, Y + 9 + d.fold * 3, -43, Y + 1 + sw + d.fold * 9], 10, 1.4, HIDE, -1, WINE); dart(ctx, -43, Y + 1 + sw + d.fold * 9, Math.atan2(sw - 8 + d.fold * 6, -13), 0.8);
  cloakWing(ctx, -6, Y - 4, 0.72, false, d.fold);
  const nx = 27 + Math.max(0, -back) * 5 - Math.max(0, back) * 5, ny = Y - 14 + Math.max(0, -back) * 6 - Math.max(0, back) * 3 + lag * 0.6 + d.fold * 16;
  taper(ctx, [9, Y - 1, 19, Y + 1 + d.fold * 3, 18, Y - 14 + d.fold * 14, nx, ny], 12, 6.4, HIDE, 1, WINE);
  const b = [-15, Y + 2, -13, Y - 5.4, -4, Y - 7.4, 8, Y - 7.4, 15, Y - 4, 15, Y + 3, 8, Y + 6.4, -8, Y + 5.6]; aFill(ctx, b, HIDE, 1.8); aHatch(ctx, b, -5, 1.7, 0.4); flat(ctx, [-9, Y + 2.8, 13.6, Y + 2, 7.6, Y + 5.4, -7.6, Y + 4.8], BELLY);
  cloakWing(ctx, -11, Y - 1, 0.72, true, d.fold); // still too small to carry it
  dragonHead(ctx, nx + 2, ny - 0.6, 0.18 + Math.max(0, -back) * 0.1 + d.fold * 0.2, back > 0 ? back : isAtk && phase < 0.6 ? 0.1 : 0.08, 0.92, HIDE, d.p > 0.5);
  ctx.save(); ctx.translate(-1, Y - 7); aFill(ctx, [-7, -0.8, 6.4, -0.8, 6.6, 6, 2.6, 4.6, 0, 8.4, -3, 4.6, -7.4, 6], WINE, 1.4); thrown(ctx, d, 20);
  aLimb(ctx, 0, -0.4, 5, 2.4, 2.6, HIDE_D); aLimb(ctx, 5, 2.4, 3.4, 7.6, 2.1, HIDE_D); rider(ctx);
  const o = isAtk ? ease(phase, 0.25) : 0; ctx.save(); ctx.translate(5, -4.6); ctx.rotate(mix(0.2, 0.05, o)); aLimb(ctx, -14, 0, 23, 0, 1.4, WOOD); aFill(ctx, [22, -1.4, 24, -4.6, 26.4, -2, 28.4, -3.8, 35, 0, 28.4, 2.4, 24, 1.6], STEEL, 1.2); seg(ctx, 20, -1.8, 20, 1.8, 2.2, WINE, 'butt'); ctx.restore(); arm(ctx, -1.6, -8.4, 0.4, -3.6, 5, -4.6, 2.2, HIDE_L, SKIN); ctx.restore(); ctx.restore();
  L(-7, 0, HIDE); L(9, 3.1, HIDE);
}

/** The flying dragon around (0, 0), nose to +X. o: { flap (angle), breath 0..1 (mouth and steam), crew, aim (how far the head looks down) } */
function dragonBody(ctx, { flap = wingBeat(0), breath = 0, crew = true, lag = 0, aim = 0, time = 0, len = 26, limp = 0 }) {
  const up = flap() * 0.85 + 0.12, tip = flap(0.9) * 0.95, by = -flap(0.5) * -1.8; ctx.save(); ctx.translate(0, by);
  wing(ctx, 1, -4, up, tip, -1, 0.9, HIDE_D, WINE_D);
  taper(ctx, [-10, 0, -22, 2, -30, -7 + lag, -45, 3 + lag * 2], 8.4, 1.2, HIDE, -1, WINE); dart(ctx, -45, 3 + lag * 2, Math.atan2(10 + lag, -15), 0.9);
  const hx = 28 - aim * 1, hy = -13 + aim * 13 + lag * 0.5 + limp * 14, a = 0.1 + aim * 0.75 + limp * 0.4;
  if (breath > 0.3) steam(ctx, hx + 2 + Math.cos(a + 0.2) * 14, hy + Math.sin(a + 0.2) * 14, a + 0.2, len, cl((breath - 0.3) / 0.5), time);
  taper(ctx, [8, -1, 20, 1, 17, -13 + aim * 8 + limp * 12, hx, hy], 9.6, 5.4, HIDE, 1, WINE);
  for (const e of [-7, -3]) { aLimb(ctx, e, 4, e - 5, 8, 2, HIDE_D); for (const q of [0, 2.2]) seg(ctx, e - 5, 8, e - 8 + q, 10.6, 1.4, BONE_D); } // hind legs tucked back
  const b = [-13, -1, -8, -5.6, 3, -6.6, 11, -5, 13.4, 0, 8, 5.4, -4, 5.6]; aFill(ctx, b, HIDE, 1.8); aHatch(ctx, b, -3, 1.6, 0.4); flat(ctx, [-8, 1.8, 12, 0.6, 7.6, 4.4, -4, 4.6], BELLY);
  dragonHead(ctx, hx + 2, hy, a, Math.max(breath, 0.06), 0.95, HIDE, limp > 0.6);
  if (crew) { ctx.save(); ctx.translate(6, -6); aFill(ctx, [-5, -0.6, 5, -0.6, 5.4, 4, -5.4, 4], WINE, 1.2); aLimb(ctx, 0, 0, 4.4, 2.4, 2.4, HIDE_D); aLimb(ctx, 4.4, 2.4, 2.4, 6.4, 2, HIDE_D); typeof crew === 'function' ? crew(ctx, lag) : crewman(ctx, lag); ctx.restore(); }
  wing(ctx, -1, -3, up, tip, 1, 1, HIDE, WINE); ctx.restore();
}
function crewman(ctx, lag) { ctx.save(); ctx.rotate(0.14); rider(ctx); arm(ctx, -1.4, -8.4, 1.4, -4.6, 5.4, -5.4, 2.1, HIDE_L, SKIN); ctx.restore(); }
/** Live drawing of a dragon h px above its ground point; its shadow, wings and all, stays down there. */
export function drawDrownedDragon(ctx, x, y, { h = 48, facing = 1, scale = 1, pitch = 0, time = 0, glide = 0, breath = 0, aim = 0, len = 26, crew = true } = {}) {
  const q = Math.max(0.55, 1 - h / 170), flap = wingBeat(time * 6, 0.45 + Math.sin(time * 1.7) * 0.16, glide), sp = 0.75 + flap(-Math.PI / 2) * 0.25; ctx.save(); ctx.lineJoin = 'round'; ctx.save(); ctx.translate(x, y); ctx.scale(facing * scale * q, scale * q * 0.5);
  flat(ctx, [30, 0, 12, -5, 7, -26 * sp, -8, -38 * sp, -13, -24 * sp, -24, -16 * sp, -14, -4, -42, 0, -14, 4, -24, 16 * sp, -13, 24 * sp, -8, 38 * sp, 7, 26 * sp, 12, 5], `rgba(23, 17, 10, ${(0.36 * q).toFixed(2)})`); ctx.restore();
  ctx.translate(x, y - h); ctx.scale(facing * scale, scale); ctx.rotate(pitch); dragonBody(ctx, { flap, breath, aim, crew, lag: Math.sin(time * 3), time, len }); ctx.restore();
}
// DRAGON RIDER: flies along the rampart and poisons the men on it. What it breathes is not fire.
export function dragon(ctx, k, crew = true) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), br = isAtk ? cl((phase - 0.3) / 0.16) * (1 - cl((phase - 0.82) / 0.14)) : 0, aim = isAtk ? Math.sin(cl(phase / 0.9) * Math.PI) : 0;
  ctx.save(); ctx.translate(0, mix(-44 + Math.sin(time * 2 + seed) * 1.6 + aim * 3, -8, f)); ctx.rotate(d ? 0.4 * Math.sin(cl(d / 0.6) * Math.PI) : isWalk ? 0.04 : 0);
  dragonBody(ctx, { flap: wingBeat(d ? mix(1.5, -0.35, f) : (isWalk || isAtk ? phase * TAU : time * 5) + seed), breath: br, aim, crew: d ? false : crew, lag: Math.sin(time * 3 + seed), time, limp: f }); ctx.restore();
  if (d) { const o = cl(d / 0.62); ctx.save(); ctx.translate(6 - 32 * o, mix(-50, -4, easeInCubic(o)) - Math.sin(o * Math.PI) * 6); ctx.rotate(-1.5 * easeOutCubic(o)); if (crew) crewman(ctx, 0); ctx.restore(); }
}

/** Prince Nerion in the saddle, for dragonBody's `crew`. */
export function nerionUp(ctx, lag) {
  ctx.save(); ctx.rotate(0.12); aFill(ctx, [-1, -10.6, -6, -9.6, -14 - lag, -4, -20 - lag, 2.4, -13, 1.6, -9, 5, -3, 0], WINE, 1.6);
  aFill(ctx, [-4, -8.8, -2.8, -11, 3, -11, 4.4, -8.8, 3.6, 1.4, -4, 1.4], IRON, 1.5); aFill(ctx, [-3.9, -3.2, 3.8, -3.2, 3.8, -1, -4, -1], STEEL, 1); spike(ctx, -3.6, -9.4, 1.1);
  ctx.save(); ctx.translate(3, -6); ctx.rotate(-0.9); aFill(ctx, [2, -2, 14, -2.4, 21, -2.4, 28, -6, 25, 0.2, 21, 2.6, 15, 4, 8.6, 4, 2, 2], IRON, 1.4); seg(ctx, 4, -0.4, 22, -0.8, 1.8, BLOOD, 'butt'); ctx.restore(); arm(ctx, -1.4, -8.4, 1.4, -4.6, 5, -7, 2.1, HIDE_L, IRON_D);
  face(ctx, 0.6, -16.4, () => { for (const [x, y, l, a] of [[-3.6, -4.8, 9, -2.5], [-1.6, -5.6, 13, -2.05], [3.8, -5.2, 9, -1.2], [1.2, -5.8, 16, -1.66]]) aFill(ctx, [x - 1.5, y + 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l, x + 1.6, y + 0.4], l > 12 ? STEEL : STEEL_D, 1.2); aFill(ctx, [-4.8, -3.4, 5, -4.4, 5, -6.8, 0.8, -6.2, -4.6, -5.8], IRON, 1.2); }, () => aFill(ctx, [-1, -4, -4.6, -4, -9 - lag, 3, -13 - lag * 1.6, 8, -5, 6, -1, 4], HAIR, 1.4)); ctx.restore();
}

// THE THREE SISTERS: one dragon, three heads, and they have not agreed on anything in four hundred years.
function sisters(ctx, k, heads = 3) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, f = easeInCubic(cl((d - 0.12) / 0.5)), w = phase * TAU, c = isWalk ? Math.sin(w) : 0, bob = isWalk ? -Math.abs(Math.cos(w)) * 1.6 : Math.sin(time * 1.5 + seed) * 0.5, lean = isAtk ? Math.sin(cl((phase - 0.2) / 0.7) * Math.PI) * 4 : 0;
  const strike = (at) => { if (!isAtk) return [0, 0.08]; const t = phase - at; return t < -0.26 ? [0, 0.1] : t < 0 ? [-easeOutCubic((t + 0.26) / 0.26) * 0.6, cl((t + 0.26) / 0.2)] : t < 0.09 ? [mix(-0.6, 1, easeInCubic(t / 0.09)), 1 - t * 9] : [1 - easeOutCubic(cl((t - 0.12) / 0.26)), 0.1]; };
  const L = (x, s, col) => dleg(ctx, x + lean * 0.7, -20 + f * 12, x + s * 5 + (x > 0 ? 3 : -3) * f, Math.max(0, s) * 3, 6.4, col, x > 0 ? 3 : -4);
  L(-17, -c, HIDE); L(13, c, HIDE);
  ctx.save(); ctx.translate(lean, bob + f * 15);
  const sway = (i) => Math.sin(time * 1.3 + i * 2.2 + seed) * 1.8 + lag * 0.6;
  taper(ctx, [-20, -24, -36, -20, -40, -6 - f * 4, -57, -11 + sway(4) * 1.5 - f * 6], 17, 1.6, HIDE, -1, WINE); dart(ctx, -57, -11 + sway(4) * 1.5 - f * 6, Math.atan2(sway(4) * 1.5 - 5 - f * 2, -17), 1.3);
  // old wings, folded: too heavy to fly now
  cloakWing(ctx, 0, -38, 1.35, false, f * 0.8, lag * 0.5);
  // three necks, far to near: high, middle, low. In death they give up one after the other.
  const N = [[5, 26, -80, 0.02, 0.36, 12, 16], [9, 46, -60, 0.1, 0.52, 14, 12], [11, 43, -33, 0.16, 0.68, 13, 5]];
  // (alive with `heads` of them left, the first ones hang already)
  const neck = (i) => { const [bx, tx, ty, a0, at, rx, ry] = N[i], gone = i < 3 - heads, [s, o] = gone ? [0, 0.1] : strike(at), g = gone ? 1 : easeInCubic(cl((d - i * 0.12) / 0.42)), X = tx + s * rx + sway(i) * 0.5 + g * (i ? 4 : 18), Y = mix(ty + s * ry + sway(i), -21 + i * 3, g), col = i === 1 ? HIDE_L : HIDE; taper(ctx, [bx, -36 + i * 5, bx + 18, -38 + i * 7 + g * 8, X - 20, Y + 6 + (1 - g) * (i === 2 ? -9 : 3), X, Y], 13, 6.6, col, 1, WINE); dragonHead(ctx, X + 2, Y - 0.4, a0 + s * 0.24 + g * 0.2, d || gone ? 0.4 * (1 - g) + 0.1 : o, 1.16, col, g > 0.8); };
  neck(0);
  const b = [-27, -22, -25, -36, -14, -45, 2, -46, 14, -42, 21, -32, 20, -20, 12, -12, -6, -10, -20, -12]; aFill(ctx, b, HIDE, 2.1); aHatch(ctx, b, -8, 2, 0.35); flat(ctx, [-16, -14.6, 0, -13, 12, -14, 19, -22, 19.4, -28, 9, -20, -6, -17], BELLY); for (const [x, y] of [[-3, -17.4], [5, -18.6], [12.4, -22]]) seg(ctx, x, y, x + 1.6, y + 4.4, 1, A_INK, 'butt');
  neck(1); cloakWing(ctx, -5, -34, 1.35, true, f * 0.8, lag * 0.5); neck(2);
  aFill(ctx, [6, -42, 14, -41, 23, -30, 22, -22, 17, -21, 16.4, -29, 11, -36, 5, -37], PLATE, 1.5); badge(ctx, 18.4, -29.6, 3.4); // the one collar they share
  ctx.restore(); L(-11, c, HIDE_L); L(9, -c, HIDE_L);
}
const PLATE = IRON_L;

// ------------------------------------------------------------------ the warlords
/** A chain along a curve given as points. */
export function links(ctx, pts, w = 1.6) {
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i + 3 < pts.length; i += 4) ctx.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); };
  ctx.save(); ctx.lineCap = 'round'; path(); ctx.strokeStyle = A_INK; ctx.lineWidth = w + 1.5; ctx.stroke(); ctx.lineCap = 'butt'; ctx.setLineDash([3, 1.5]); path(); ctx.strokeStyle = STEEL; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
}

// MISTRESS VELKA: never raises her voice. A fan of black blades behind the head, white hair to the knee, and a chain that comes back when called.
function velka(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 2.2 + seed) * 0.8, o = isAtk ? ease(phase, 0.2) : 0;
  const t = isAtk ? (phase < 0.34 ? -easeOutCubic(phase / 0.34) : phase < 0.52 ? mix(-1, 1, easeInCubic((phase - 0.34) / 0.18)) : 1 - easeOutCubic(Math.min(1, (phase - 0.6) / 0.36))) : 0;
  ctx.save(); ctx.translate(0, bob); // the fan
  for (let i = 0; i < 8; i++) { const a = -3.5 + i * 0.4, L = [17, 20, 22.6, 24, 24, 22, 19, 15][i], b = a + 0.4; if (i < 7) aFill(ctx, [-0.6, -23, -0.6 + Math.cos(a) * L * 0.86, -23 + Math.sin(a) * L * 0.86, -0.6 + Math.cos((a + b) / 2) * L * 0.62, -23 + Math.sin((a + b) / 2) * L * 0.62, -0.6 + Math.cos(b) * L * 0.86, -23 + Math.sin(b) * L * 0.86], WINE, 0.9); }
  for (let i = 0; i < 8; i++) { const a = -3.5 + i * 0.4, L = [17, 20, 22.6, 24, 24, 22, 19, 15][i], c = Math.cos(a), s = Math.sin(a), X = (r, q) => [-0.6 + c * r - s * q, -23 + s * r + c * q]; aFill(ctx, [...X(5, -1), ...X(L * 0.62, -1.3), ...X(L + 1.5, 0), ...X(L * 0.62, 1.3), ...X(5, 1)], i % 2 ? STEEL_D : IRON_L, 1.1); }
  ctx.restore();
  const d = [-3.4, -14, 3.4, -14, 5, -7, 8.4 + stride * 1.4, -0.4, 1, 0.6, -6, 0.4, -14 - lag * 1.2 + w, 1, -8, -4, -4.8, -8]; aFill(ctx, d, WINE, 1.7); aHatch(ctx, d, -5, 1.6, 0.4); aFill(ctx, [-0.6, -13.6, 2.4, -13.6, 4.4 + stride, -0.6, -1.4, 0.2], IRON_D, 1);
  ctx.save(); ctx.translate(0, bob); aFill(ctx, [-4.4, -19.8, -3, -22.6, 3, -22.6, 4.6, -19.8, 2.8, -14, -2.8, -14], IRON, 1.6); flat(ctx, [0.8, -21.4, 2.8, -21.4, 3.6, -19.6, 2.4, -15, 0.8, -15], IRON_L); aFill(ctx, [-3.6, -14.8, 3.6, -14.8, 3.6, -12.4, -3.6, -12.4], STEEL, 1); spike(ctx, -3.8, -20.4, 0.76);
  ctx.beginPath(); ctx.arc(-2.6, -9.6, 2.6, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.8; ctx.stroke(); ctx.strokeStyle = STEEL; ctx.lineWidth = 1.2; ctx.stroke(); for (const [x, y] of [[-4.4, -4], [-1.6, -3.4]]) { seg(ctx, -2.8, -7.4, x, y, 2.6, A_INK, 'butt'); seg(ctx, -2.8, -7.4, x, y, 1.1, STEEL, 'butt'); }
  aLimb(ctx, -3.6, -19.6, -7, -15.4, 2, IRON_L); aLimb(ctx, -7, -15.4, -3.6, -12.8, 1.9, IRON_L); disc(ctx, -3.4, -12.8, 1.5, SKIN);
  const hx = 8 + t * 4, hy = -14 - Math.abs(t) * 6 - (t < 0 ? 4 * -t : 0);
  const H = (x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(8, 0, 7, -6); ctx.quadraticCurveTo(5, -9, 2, -7); }, 2.4, STEEL); ctx.restore(); };
  if (o > 0.3) { if (t < 0) { links(ctx, [hx, hy, -4, -44, -22, -34 - t * 4, -30, -28, -28, -18]); H(-28, -18, 1.8); } else { links(ctx, [hx, hy, 22, -30 + t * 14, 24 + t * 14, -15]); H(24 + t * 14, -15, 0.1); } }
  else { links(ctx, [hx, hy, 8, -1, 14, 0.4 + w * 0.3, 21, 1.6, 18, -4, 14, -7, 12.6, -2.6]); H(20 , -0.4, 0); }
  arm(ctx, 3.4, -19.6, mix(7.4, 8, o), mix(-17, -21, o), hx, hy, 2, IRON_L, SKIN);
  face(ctx, 0.4, -27.4, () => { aFill(ctx, [-4.2, 1.6, -4.8, -3, -2.8, -6.2, 2, -6.6, 4.8, -3.8, 1.4, -3.8, -1.6, -1.2], HAIR, 1.3); aFill(ctx, [-3.4, -4.6, 1, -5, 5.2, -4.2, 3.4, -6.4, 2.8, -10.4, 0.6, -7, -1.6, -9.6, -2, -6.6], STEEL, 1.1); }, () => { const h = [-1.4, -5.6, -4.8, -5, -8, 1, -10.6 - lag * 0.6, 10, -13 - lag * 1.4 + w, 21, -9.6 - lag, 17.6, -7.4 - lag, 22, -5, 13, -2.6, 5]; aFill(ctx, h, HAIR, 1.5); aHatch(ctx, h, -7, 1.5, 0.35); });
  ctx.restore();
}

// ADMIRAL CORVANE: has not set foot on dry land for sixty years, so he is taking some of yours with him. A hat like a
// dragon's two wings, a long coat, and an anchor where others carry an axe.
function corvane(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 2.4 + seed) * 0.6;
  const p = pole(isAtk, phase, 0.52, [12.6 + stride * 0.6, -27.4 + (k.isWalk ? -2 : 0) + lag * 0.3, 1.52], [-2, -33, -2], [9, -14, 0.5]), g1 = along(p, isAtk ? 3 : 9), g2 = along(p, 10);
  const head = () => { // the anchor on its haft
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 32, -0.9, 0.4, p.slash); aLimb(ctx, -1, 0, 24, 0, 2, STEEL_D); ctx.beginPath(); ctx.arc(-3.4, 0, 3, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = STEEL; ctx.lineWidth = 1.6; ctx.stroke();
    aFill(ctx, [3, -5.4, 5.6, -5.4, 5.6, 5.4, 3, 5.4], WINE, 1.2);
    aFill(ctx, [19, -2, 25, -2.6, 23.4, -9.6, 18.4, -11, 20, -14.6, 14, -14.4, 16.6, -8.2, 19, -6, 19, 6, 16.6, 8.2, 14, 14.4, 20, 14.6, 18.4, 11, 23.4, 9.6, 25, 2.6, 28.4, 0, 25, -2.6], STEEL, 1.6); ctx.restore();
  };
  const c = [-4.4, -22, 4.6, -22, 5.6, -12, 9.4 + stride, -1.4, 3, -3, -2, -0.4, -8, -2.4, -14.6 - lag + w, 0.6, -9.4, -11]; aFill(ctx, c, IRON_D, 1.8);
  flat(ctx, [1.8, -13, 3.2, -13, 5.8 + stride, -3, 2.6, -3.8, 0, -1.8, -1.2, -3], WINE); hBoots(ctx, stride * 0.8, IRON_D); aFill(ctx, c.slice(8).concat([-2, -12]), IRON, 1.6); aHatch(ctx, c, -6, 1.7, 0.4);
  seg(ctx, -8, -2.8, -14 - lag + w, -0.2, 1.4, STEEL_D, 'butt'); seg(ctx, 5, -12, 8.6 + stride, -2.4, 1.3, STEEL_D, 'butt');
  ctx.save(); ctx.translate(0, bob); aFill(ctx, [-5, -20, -3.4, -22.8, 3.6, -22.8, 5.2, -20, 4, -12, -4, -12], IRON, 1.6); aFill(ctx, [-0.2, -22.4, 4.2, -21, 2.8, -12.4, -0.2, -12.4], WINE, 1.1); for (const y of [-19, -16.4, -13.8]) disc(ctx, -1.6, y, 0.8, STEEL, 0.6); aFill(ctx, [-4.4, -12.8, 4.2, -12.8, 4.2, -10.4, -4.4, -10.4], STEEL, 1);
  for (const [x, s] of [[5, 0.9], [-4.6, 1.1]]) { aFill(ctx, [x - 4.4 * s, -18.6, x - 3.6 * s, -22.8, x + 3 * s, -22.8, x + 4.2 * s, -18.8], WINE, 1.4); for (let i = -1; i < 2; i++) seg(ctx, x + i * 2.4 * s, -18.8, x + i * 2.6 * s, -16.4, 1.5, STEEL, 'butt'); }
  head();
  arm(ctx, 4, -20, isAtk ? 8 : 8, isAtk ? -16.6 : -15.4, g1[0], g1[1], 2.3, IRON_L, IRON_D); if (isAtk) arm(ctx, -4, -20, 1, -15, g2[0] - 6, g2[1], 2.3, IRON_L, IRON_D); else { aLimb(ctx, -4.4, -19.8, -7.6, -15, 2.3, IRON_L); aLimb(ctx, -7.6, -15, -3.8, -11.6, 2.1, IRON_L); disc(ctx, -3.6, -11.6, 1.6, IRON_D); }
  aFill(ctx, [-6.4, -24, -5.4, -28.6, -2, -23.6, 3.4, -23.6, 5.8, -26.6, 5.6, -22, -4, -21.2], WINE, 1.3); // the collar
  face(ctx, 0.6, -29, () => { // the hat
    const h = [-19 - lag * 0.4, -8.6, -13.4, -9, -8.6, -12.4, -4.6, -10.2, 0.6, -11.6, 5.8, -10.2, 9.8, -12, 13.6, -8.4, 19, -7.4, 12.4, -4.4, 6, -3, 0.6, -4, -5.6, -3, -12, -4.8]; aFill(ctx, h, IRON, 1.7);
    flat(ctx, [-15.6, -7.6, -12.8, -7.8, -8.4, -10.8, -5, -8.8, -3.4, -5, -6, -4.2, -11.6, -5.8], WINE); flat(ctx, [15.4, -6.9, 13, -7.2, 9.6, -10.4, 6.2, -8.8, 4.6, -5, 6.4, -4.2, 11.8, -5.4], WINE);
    for (const [a, b, X, Y] of [[-3.6, -4.8, -8.4, -11], [4.8, -4.8, 9.6, -10.6]]) seg(ctx, a, b, X, Y, 1.1, A_INK, 'butt'); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-11.6, -4.6); ctx.quadraticCurveTo(0.6, -2.4, 12, -4.2); }, 1.4, STEEL); badge(ctx, 0.6, -7.4, 3.4);
  }, () => aFill(ctx, [-2, -3, -5.4, -1, -8.6 - lag * 0.6, 7, -11 - lag, 13, -6.4, 9.4, -3, 4], HAIR, 1.3)); ctx.restore();
}

// PRINCE NERION: exiled for cruelty, by elves who are not squeamish. A crown of blades, a cloak like a wing, and a sword that has never been cleaned.
function prince(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 3 + phase * 6) * 0.8, b = isAtk ? blow(phase, 0.5, 2.1 - TAU, -2.3, 0.35) : { a: 2.1 + stride * 0.1, slash: 0 };
  const c = [0, -22, -6, -22, -10 - lag * 0.6, -14, -14 - lag, -7, -19.4 + w - lag * 1.6, -2.6, -14.4 - lag, -3, -13 + w - lag, 0.8, -8.6 - lag * 0.5, -2, -5.4, 0.8, -1, -4]; aFill(ctx, c, WINE, 1.7); aHatch(ctx, c, -7.6, 1.7, 0.4); for (const [x, y] of [[-14.4, -4.4], [-9, -3], [-5, -2]]) seg(ctx, -3, -20, x - lag + w * 0.4, y, 1, A_INK, 'butt');
  hBoots(ctx, stride * 0.9, IRON_D); ctx.save(); ctx.translate(0, bob);
  ctx.save(); ctx.translate(-4, -19.6); ctx.rotate(b.a); aSlash(ctx, 33, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.6, 0, 2.3, IRON_L); ctx.translate(6.6, 0); ctx.rotate(isAtk ? 0.42 * (1 - ease(phase)) : 0.42); aLimb(ctx, -5, 0, 1, 0, 1.5, WOOD); aFill(ctx, [2, -2, 14, -2.4, 21, -2.4, 28, -6, 25, 0.2, 21, 2.6, 18.6, 1.4, 15, 4, 12.6, 1.8, 8.6, 4, 6.8, 2, 2, 2], IRON, 1.4); seg(ctx, 4, -0.6, 22, -0.8, 1.7, BLOOD, 'butt'); aFill(ctx, [0.6, -6, 3, -2, 3, 2, 0.6, 6, -0.6, 0], STEEL, 1.1); disc(ctx, 0, 0, 1.7, IRON_D); ctx.restore();
  body(ctx, stride, lag, IRON_D, WINE); aFill(ctx, [-3.6, -14.4, 3.6, -14.4, 3.6, -12, -3.6, -12], STEEL, 1); badge(ctx, 1, -18, 3.2);
  aLimb(ctx, 3.4, -19.6, 7, -15.6, 2.2, IRON_L); aLimb(ctx, 7, -15.6, 5, -11.8, 2.1, IRON_L); disc(ctx, 4.6, -11.6, 1.6, IRON_D); spike(ctx, 4.6, -20.4, 0.86); spike(ctx, -4, -20.8, 1.2);
  face(ctx, 0.6, -27.6, () => { aFill(ctx, [-4.2, 1.4, -4.6, -3, -2.2, -5.4, 4.4, -4.6, 1, -3, -1.8, -0.6], HAIR, 1.2);
    for (const [x, y, l, a] of [[-3.6, -4.8, 9, -2.5], [-1.6, -5.6, 13, -2.05], [3.8, -5.2, 9, -1.2], [1.2, -5.8, 16, -1.66]]) aFill(ctx, [x - 1.5, y + 0.6, x + Math.cos(a) * l * 0.5 - 1, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l, x + 1.6, y + 0.4], l > 12 ? STEEL : STEEL_D, 1.2); aFill(ctx, [-4.8, -3.4, 5, -4.4, 5, -6.8, 0.8, -6.2, -4.6, -5.8], IRON, 1.2); disc(ctx, 3, -5.4, 1.2, BLOOD, 0.8); // the crown
  }, () => aFill(ctx, [-1, -4, -4.6, -4, -7.6 - lag * 0.5, 3, -9 - lag, 13, -5.4 - lag * 0.6, 10, -3, 13, -1, 4], HAIR, 1.4)); ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: DROWNED_UNIT_TYPES[id], wide: true, shadow: [8, 4], ...def });
reg('drowned_blade', { paint: blade, reach: [23, -14], box: { w: 116, h: 112, ax: 54, ay: 84 } });
reg('drowned_spiner', { paint: barb, ranged: true, box: { w: 110, h: 104, ax: 50, ay: 80 } });
reg('drowned_dancer', { paint: dancer, reach: [22, -18], box: { w: 116, h: 106, ax: 58, ay: 80 } });
reg('drowned_headsman', { paint: headsman, reach: [34, -10], box: { w: 140, h: 128, ax: 62, ay: 100 } });
reg('drowned_drake', { paint: drake, shadow: [22, 5.2], reach: [46, -20], customDeath: true, box: { w: 146, h: 108, ax: 68, ay: 90 } });
reg('drowned_dragon', { paint: dragon, shadow: [22, 5.8], reach: [44, -8], customDeath: true, box: { w: 150, h: 164, ax: 72, ay: 124 } });
reg('drowned_nerion', { paint: (ctx, k) => dragon(ctx, k, nerionUp), shadow: [22, 5.8], reach: [44, -8], customDeath: true, box: { w: 150, h: 180, ax: 72, ay: 140 } });
const SISTERS = { heavy: true, shadow: [30, 7.6], reach: [58, -40], customDeath: true, box: { w: 176, h: 136, ax: 84, ay: 116 } };
for (const n of [2, 1]) reg(`drowned_sisters_${n}`, { ...SISTERS, meta: DROWNED_UNIT_TYPES.drowned_sisters, paint: (ctx, k) => sisters(ctx, k, n) }); // (with that many heads still up)
reg('drowned_velka', { paint: velka, reach: [40, -14], box: { w: 150, h: 128, ax: 66, ay: 102 } });
reg('drowned_corvane', { paint: corvane, reach: [32, -14], box: { w: 140, h: 128, ax: 66, ay: 102 } });
reg('drowned_sisters', { ...SISTERS, paint: sisters });
reg('drowned_prince', { paint: prince, reach: [32, -14], box: { w: 130, h: 124, ax: 60, ay: 98 } });
