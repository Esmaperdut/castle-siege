// js/dwarfArt.js
// The Grudge Hold, drawn simple and bold: tiny stout bodies, a big nose and a bigger beard. Pine green,
// copper and steel; runes glow like hot iron. Each unit has its own beard. Meta: js/dwarfMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { DWARF_UNIT_TYPES } from './dwarfMeta.js';
import { mix, disc, gait, blow, arm, pole, along } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
export const PINE = '#33694d', PINE_D = '#234a37', COPPER = '#cf7d3a', COPPER_L = '#e8a862', COPPER_D = '#96532a', BRASS = '#e6b54a', IRON = '#6b7078', IRON_D = '#474b53', GLOW = '#ffb53d', GLOW_L = '#fff0b8', WOOD = '#8a5f35', LEATHER = '#6b4a2a', CREAM = '#efe6cf';
const GINGER = '#dd6f26', BROWN = '#8f5426', SOOT = '#3d3431', GREY = '#c3beb2', WHITE = '#f6f1e4', FLAME = '#f5791a', STONE = '#aca897', STONE_L = '#c8c3b1', STONE_D = '#827e70';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const lowSwing = (phase, hit, low) => (phase < hit + 0.08 ? blow(phase, hit, low, -2.2 + TAU, 0.25 + TAU) : blow(phase, hit, low, -2.2, 0.25));
const step = (k) => { const g = gait(k); g.stride *= 0.8; return g; };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** One angular rune, glowing like hot iron. */
export function rune(ctx, x, y, s, n = 0, glow = 1) {
  const R = [[0, -1, 0, 1, 0, -1, 0.7, -0.4, 0, 0.1, 0.7, -0.4], [-0.5, 1, 0, -1, 0, -1, 0.5, 1, -0.3, 0.2, 0.3, 0.2], [0, -1, 0, 1, -0.6, -0.4, 0, -1, 0, -1, 0.6, -0.4], [-0.5, -1, -0.5, 1, 0.5, -1, 0.5, 1, -0.5, -0.4, 0.5, 0.4]][n % 4];
  for (const [w, c] of [[s * 0.5 + 1.6, A_INK], [s * 0.5, glow > 0.05 ? GLOW : STONE_D]]) for (let i = 0; i < R.length; i += 4) seg(ctx, x + R[i] * s, y + R[i + 1] * s, x + R[i + 2] * s, y + R[i + 3] * s, w, c);
  if (glow > 0.6) for (let i = 0; i < R.length; i += 4) seg(ctx, x + R[i] * s, y + R[i + 1] * s, x + R[i + 2] * s, y + R[i + 3] * s, s * 0.18, GLOW_L);
}
/** Short tunic: a hem in a second colour, one belt. */
export function coat(ctx, col = PINE, w = 5.8, hem = CREAM) {
  const t = [-w, -9.8, -w + 1.6, -11.8, w - 1.6, -11.8, w - 0.2, -9.8, w + 0.6, -2.2, -w - 0.7, -2.2];
  aFill(ctx, t, col, 1.6); if (hem) flat(ctx, [-w - 0.3, -4.2, w + 0.2, -4.2, w + 0.3, -2.9, -w - 0.4, -2.9], hem); aHatch(ctx, t, -2, 1.5, 0.4);
  aFill(ctx, [-w - 0.2, -7, w, -7, w + 0.1, -5, -w - 0.3, -5], LEATHER, 1);
}
const BEARDS = {
  long: [-4.4, -0.8, -1.4, 0.4, 1.4, 2, 6.8, 1.8, 8.8, 4.6, 7.6, 9, 3.4, 13, 0.2, 10.6, -2.6, 6],
  square: [-5, -0.8, -1.4, 0.4, 1.4, 2, 6.8, 1.8, 8.6, 4.4, 7.6, 11.4, -2.8, 11.4, -4.6, 6.4],
  short: [-4.4, -0.8, -1.4, 0.4, 1.4, 2, 6.8, 1.8, 8.4, 4.4, 6.6, 8.6, 3, 8, -1.4, 4.6],
  braids: [-4.4, -0.8, -1.4, 0.4, 1.4, 2, 6.8, 1.8, 8.4, 4.4, 8, 11.6, 5, 11.6, 4.4, 6.6, 3, 11.6, 0.2, 11.6, -0.8, 4.8],
};
/** Face, nose, beard and moustache at (x, y); hat() over them. */
export function head(ctx, x, y, hair, style, hat, back, extra) {
  ctx.save(); ctx.translate(x, y); if (back) back();
  aFill(ctx, [-5, -2, -3.4, -5, 4.2, -5, 5.6, -1, 5.6, 4, -2, 5, -5, 2.4], SKIN, 1.4);
  ctx.fillStyle = A_INK; ctx.fillRect(2.6, -2.2, 1.7, 2.3);
  const b = BEARDS[style]; aFill(ctx, b, hair, 1.5); aHatch(ctx, b, 0.4, 1.7, 0.3);
  if (extra) extra();
  aFill(ctx, [1, 2.2, 4.4, 0.8, 7.6, 1.6, 9.6, 4.2, 6.2, 4, 3.6, 4.6], hair, 1.1); // moustache
  disc(ctx, 6.4, 0.2, 2.1, '#e59d78', 1.2);
  ctx.translate(0, -1.3); hat(); ctx.translate(0, 1.3); seg(ctx, 1.4, -3.5, 5.2, -2.9, 1.7, hair, 'butt'); ctx.restore();
}
/** Round helmet with a band and a crest ridge. */
export function dome(ctx, col = STEEL, band = BRASS, ridge = band) {
  const h = [-6.2, 1.4, -6.6, -3, -4.8, -7.4, -0.4, -9.4, 3.8, -7.8, 6, -4.4, 6.2, -2.8, -1.8, -2.8, -2.8, 1.4];
  aFill(ctx, h, col, 1.6); aHatch(ctx, h, -1.6, 1.4, 0.45); aFill(ctx, [-6.8, -4.6, 6.4, -4.8, 6.6, -2.6, -6.8, -2.4], band, 1);
  if (ridge) aFill(ctx, [-1, -9.8, 1.2, -9.8, 1.6, -4.6, -0.8, -4.6], ridge, 0.9);
}
/** Hand axe along +x from the grip, the edge on the +y side (it leads the swing). */
function axe(ctx, l = 9, s = 1) {
  aLimb(ctx, -2.4, 0, l, 0, 1.6, WOOD);
  aFill(ctx, [l - 3.4, 0.6, l - 5.4 * s, 6.4 * s, l - 0.6, 8 * s, l + 4 * s, 5.8 * s, l + 1.4, 0.6], STEEL_L, 1.4); aFill(ctx, [l - 3.2, -2.4, l + 1.2, -2.4, l + 1.2, 1.2, l - 3.2, 1.2], COPPER, 1);
}
/** One-handed swing from shoulder (x, y); weapon() is drawn along +x from the fist. */
function swingArm(ctx, x, y, a, slash, rest, sleeve, hand, weapon, l = 5) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); aSlash(ctx, 17, -1, 0.2, slash); aLimb(ctx, 0, 0, l, 0, 2.8, sleeve);
  ctx.save(); ctx.translate(l, 0); ctx.rotate(rest); weapon(); ctx.restore(); disc(ctx, l, 0, 1.9, hand, 1.1); ctx.restore();
}

// HOLD WARRIOR: round helmet, ginger beard, hand axe, a round copper shield.
function warrior(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = step(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  const b = isAtk ? lowSwing(phase, 0.5, 2.1) : { a: 2.1 + stride * 0.2, slash: 0 };
  swingArm(ctx, -4.4, -9.6, b.a, b.slash, isAtk ? 0.55 * (1 - ease(phase)) : 0.55, PINE, SKIN, () => axe(ctx, 8.4, 0.9));
  coat(ctx); head(ctx, 0, -14.8, GINGER, 'long', () => dome(ctx));
  ctx.translate(10.6 + (isAtk ? Math.sin(phase * Math.PI) * 1.4 : 0), -5.8 + lag * 0.25); ctx.scale(0.88, 1);
  disc(ctx, 0, 0, 5.8, COPPER, 1.7); ctx.beginPath(); ctx.arc(0, 0, 3.9, 0, TAU); ctx.fillStyle = PINE; ctx.fill(); disc(ctx, 0, 0, 1.9, BRASS, 1);
  ctx.restore();
}
/** Handgun along +x, the hand on the trigger at 0. */
function gun(ctx) {
  aFill(ctx, [-7.4, 0, -6.6, 4.4, -1, 1.8, 6, 1.6, 6, -1, -1, -1.2], WOOD, 1.3);
  aFill(ctx, [0.6, -2.2, 18, -2.2, 20.4, -3.6, 20.4, 1.6, 18, 0.4, 0.6, 0.4], '#8d939b', 1.3); for (const x of [4.6, 12]) aFill(ctx, [x, -2.6, x + 1.8, -2.6, x + 1.8, 1.2, x, 1.2], COPPER, 0.8);
}
/** A puff of powder smoke and the flash, q seconds-ish (0..1) after the shot, blowing along +x. */
export function powder(ctx, x, y, q, s = 1, a = 0) {
  if (q < 0 || q > 1) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const C = [[3, 0, 3], [8, -3, 4.4], [9, 3, 4], [15, -1.4, 4.8], [15, 4, 3], [21, 0.6, 3.4]], e = easeOutCubic(q);
  const z = Math.min(1, (1 - q) * 2.2); // it thins out by shrinking. One cloud: every rim first, then every fill
  for (const [w, c] of [[1, A_INK], [0, '#f3eee0']]) for (const [d, o, r] of C) blob(ctx, (d * (0.5 + e * 0.75) + 1) * s, (o * (0.6 + e * 0.8) - q * 7 * Math.cos(a)) * s, r * s * (0.55 + e * 0.6) * z + w * z, c);
  if (q < 0.22) { const f = s * (1 - q * 2); aFill(ctx, [0, -2 * f, 5 * f, -5 * f, 6 * f, -2 * f, 14 * f, 0, 6 * f, 2 * f, 5 * f, 5 * f, 0, 2 * f], GLOW, 1.2); flat(ctx, [0, -1 * f, 8 * f, 0, 0, 1 * f], GLOW_L); }
  ctx.restore();
}
// HANDGUNNER: leather cap and brass goggles, a square brown beard, a long copper-banded gun.
function gunner(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = step(k), F = 0.55;
  const up = isAtk ? (phase < F + 0.12 ? easeOutCubic(cl(phase / 0.26)) : 1 - easeOutCubic(cl((phase - F - 0.12) / 0.24))) : 0, q = isAtk && phase >= F ? (phase - F) / 0.42 : -1, kick = q >= 0 ? Math.max(0, 1 - q * 3) * 2.6 : 0;
  if (!k.layer) hBoots(ctx, stride); ctx.save(); ctx.translate(-kick * 0.4, bob);
  const gx = mix(2, 4.6, up) - kick, gy = mix(-4.6, -10.4, up) + lag * 0.2 * (1 - up), a = mix(0.34, -0.03, up) - kick * 0.03;
  const [fx, fy] = along({ x: gx, y: gy, a }, 7.6);
  shooter(k, () => { coat(ctx, PINE); seg(ctx, -5.2, -10.6, 4.6, -4.8, 2, LEATHER, 'butt'); }, () => {
  arm(ctx, -4.4, -9.6, mix(-4.6, -5, up), mix(-6, -8, up), gx, gy + 1, 2.7, PINE, SKIN);
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(a); gun(ctx); ctx.restore();
  arm(ctx, 3, -9.6, mix(5.4, 7, up), mix(-6.4, -7.4, up), fx, fy + 0.6, 2.6, PINE, SKIN);
  }, () => {
  head(ctx, -0.4, -14.8, BROWN, 'braids', () => {
    const h = [-6, 1.6, -6.4, -3, -4.4, -6.8, 0.8, -7.8, 5, -5.8, 5.8, -3.2, -1.8, -3, -2.8, 1.6]; aFill(ctx, h, PINE, 1.5); aHatch(ctx, h, -2, 1.4, 0.4);
    seg(ctx, -6, -4.6, 5.6, -5.2, 1.8, LEATHER, 'butt'); disc(ctx, 3.6, -5.6, 2.3, BRASS, 1.1); disc(ctx, 3.8, -5.6, 1.1, '#bfe0e4', 0.5);
  }, null, () => { for (const x of [1.6, 6.5]) aFill(ctx, [x - 1.8, 8.4, x + 1.8, 8.4, x + 1.8, 10, x - 1.8, 10], BRASS, 0.7); });
  }, () => {
  if (q >= 0) { const [mx, my] = along({ x: gx, y: gy, a }, 21.4); powder(ctx, mx, my - 1, q, 0.8); }
  });
  ctx.restore();
}
// HAMMER GUARD: the king's own. Winged helmet, grey beard, breastplate, a hammer as big as he is.
function hammer(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = step(k);
  hBoots(ctx, stride, '#7f868d'); ctx.save(); ctx.translate(0, bob);
  const rest = isWalk ? [6.6, -6.6 + lag * 0.3, 0.3] : [11, -12.6, 1.5], p = pole(isAtk, phase, 0.52, rest, [-2, -17, -2.5], [9.4, -8.6, 0.42]), g1 = along(p, 2.6), g2 = along(p, -3.2);
  const o = isAtk ? ease(phase) : isWalk ? 1 : 0;
  aLimb(ctx, 3.6, -9.8, g1[0], g1[1], 2.9, STEEL); coat(ctx, PINE, 6.4);
  const br = [-6.6, -9.6, -4.8, -12.2, 4.8, -12.2, 6.4, -9.6, 6.2, -6, -6.6, -6]; aFill(ctx, br, STEEL_L, 1.5); aHatch(ctx, br, -2, 1.4, 0.45);
  if (!isAtk) arm(ctx, -4.8, -10, mix(-3, -2, o), mix(-8, -7, o), g2[0], g2[1], 2.9, STEEL, LEATHER);
  head(ctx, 0, -15.6, GREY, 'long', () => {
    dome(ctx, COPPER, BRASS);
    aFill(ctx, [-3.6, -4.2, -7.6, -6.4, -12 - lag * 0.3, -14.4, -7.6, -12.4, -6.6, -15.6, -3.6, -11, -1.4, -5.4], WHITE, 1.4);
  }, null, () => { for (const y of [7, 9.6]) aFill(ctx, [1, y - 1, 6.4 - (y - 7) * 0.6, y - 1, 6 - (y - 7) * 0.6, y + 0.8, 1, y + 0.8], BRASS, 0.8); });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 19, -1.1, 0.2, p.slash); aLimb(ctx, -6, 0, 10, 0, 1.8, WOOD);
  const h = [6.6, -7, 13.6, -7, 13.6, 7, 6.6, 7]; aFill(ctx, h, IRON, 1.7); aHatch(ctx, h, 8.8, 1.3, 0.45); for (const y of [-7.4, 4.4]) aFill(ctx, [6, y, 14.2, y, 14.2, y + 3, 6, y + 3], COPPER, 1.1); rune(ctx, 10.2, 0, 2.3, 0); ctx.restore();
  disc(ctx, g1[0], g1[1], 2, LEATHER); disc(ctx, g2[0], g2[1], 2, LEATHER); if (isAtk) arm(ctx, -4.8, -10, mix(-3, -2, o), mix(-8, -7, o), g2[0], g2[1], 2.9, STEEL, LEATHER);
  ctx.restore();
}
// OATHLESS BERSERKER: no armour, no shirt. A tall orange crest, woad stripes, an axe in each fist.
function berserker(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = step(k), W = '#3f7fa6';
  hBoots(ctx, stride * 1.2); ctx.save(); ctx.translate(isAtk ? Math.sin(phase * Math.PI) * 2.4 : 0, bob);
  const b = isAtk ? lowSwing(phase, 0.45, 2.1) : { a: 2.1 + stride * 0.4, slash: 0 }, c = isAtk ? blow((phase + 0.72) % 1, 0.5, 0.7, -1.9, 0.5) : { a: 0.75 - stride * 0.4, slash: 0 };
  swingArm(ctx, -4.8, -10.4, b.a, b.slash, isAtk ? 0.5 * (1 - ease(phase)) : 0.5, SKIN, SKIN, () => axe(ctx, 9, 1.05), 5.4);
  const t = [-5.4, -11, -4, -13, 4, -13, 5.6, -10.8, 5, -5, -5, -5]; aFill(ctx, t, SKIN, 1.6); for (const y of [-10.8, -8.2]) seg(ctx, -4.8, y, -1.6, y + 1.4, 1.4, W, 'butt');
  aFill(ctx, [-5.6, -6, 5.6, -6, 6, -2, 0.6, -2.6, 0, -3.4, -0.6, -2.6, -6, -2], PINE, 1.5); aFill(ctx, [-5.6, -7.2, 5.4, -7.2, 5.6, -5.2, -5.7, -5.2], BRASS, 1);
  const front = () => swingArm(ctx, 5, -10, c.a, c.slash, isAtk ? 0 : -0.1, SKIN, SKIN, () => axe(ctx, 8.4, 0.95), 5); if (!isAtk) front();
  head(ctx, 0.2, -16, FLAME, 'long', () => {
    aFill(ctx, [-4.8, -4.4, -8.6 - lag * 0.6, -9, -6.6 - lag * 0.5, -10.6, -8 - lag * 0.8, -15, -3.6 - lag * 0.5, -14.6, -2.4 - lag * 0.4, -18.4, 1.2, -14.8, 4.4, -16.6, 4, -11.6, 6.4, -10.8, 4, -5.2], FLAME, 1.5);
    seg(ctx, -2.4, -14, -1.6, -6.4, 1, '#b34a0d', 'butt'); seg(ctx, 1.8, -12.6, 1.4, -6.4, 1, '#b34a0d', 'butt'); seg(ctx, -3.4, -1.6, -1, 1, 1.4, W, 'butt');
  }, null, () => aFill(ctx, [0.8, 8.6, 5.6, 8.6, 5, 10.4, 1.4, 10.4], BRASS, 0.8));
  if (isAtk) front();
  ctx.restore();
}
/** Upright powder keg, base centre at (x, y). lit: its fuse burns. */
export function keg(ctx, x, y, s = 1, lit = 0, time = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const b = [-4, 0, -5, -5.5, -4, -11, 4, -11, 5, -5.5, 4, 0]; aFill(ctx, b, '#a5672f', 1.5); aHatch(ctx, b, -1.4, 1.5, 0.45); for (const h of [-9.6, -3.4]) aFill(ctx, [-4.6, h, 4.6, h, 4.7, h + 2, -4.7, h + 2], COPPER_L, 0.9);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(0.4, -14, -2.4, -14.6); }, 0.9, CREAM);
  if (lit) { const f = 1 + Math.sin(time * 23) * 0.3; for (let i = 0; i < 5; i++) { const a = i * 1.26 + Math.floor(time * 12); seg(ctx, -2.4 + Math.cos(a) * 1.6, -14.6 + Math.sin(a) * 1.6, -2.4 + Math.cos(a) * 3.8 * f, -14.6 + Math.sin(a) * 3.8 * f, 1.1, GLOW); } blob(ctx, -2.4, -14.6, 1.4, GLOW_L); }
  ctx.restore();
}
// TUNNELLER: a candle on his helmet, a soot-black beard, a pickaxe, and a powder keg on his back.
function miner(ctx, k, loaded = true) {
  const { isAtk, phase, time, isWalk } = k, { stride, bob, lag } = step(k);
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  if (loaded) { ctx.save(); ctx.translate(-9, -5 + lag * 0.3); ctx.rotate(-0.16); keg(ctx, 0, 0, 0.98); ctx.restore(); }
  const p = pole(isAtk, phase, 0.5, isWalk ? [7, -6.4 + lag * 0.3, 0.2] : [9.6, -7.6, 0.95], [-1, -16, -2.4], [8.6, -7.8, 0.35]), g1 = along(p, 2.4), g2 = along(p, -3);
  aLimb(ctx, 3.6, -9.6, g1[0], g1[1], 2.7, CREAM); coat(ctx, CREAM, 5.8, null);
  const a = [-3.4, -10.4, 5, -10.4, 6, -2.4, -4.4, -2.4]; aFill(ctx, a, '#a5672f', 1.4); seg(ctx, -4.6, -11.4, -3.4, -4, 1.8, LEATHER, 'butt');
  if (!isAtk) arm(ctx, -4.4, -9.6, -3.4, -6.4, g2[0], g2[1], 2.7, CREAM, SKIN);
  head(ctx, 0, -14.8, SOOT, 'short', () => {
    dome(ctx, IRON, COPPER, null); aFill(ctx, [2.2, -5, 5.4, -5.4, 5.2, -9.6, 2.4, -9.4], WHITE, 1);
    const f = Math.sin(time * 9) * 0.6; ctx.fillStyle = 'rgba(255, 196, 80, 0.22)'; ctx.beginPath(); ctx.arc(3.8, -12, 4.6, 0, TAU); ctx.fill(); aFill(ctx, [2.2, -10.2, 3.8 + f, -15, 5.4, -10.2, 3.8, -9.2], GLOW, 1);
  });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 17, -1.1, 0.2, p.slash); aLimb(ctx, -5.4, 0, 9, 0, 1.6, WOOD);
  aFill(ctx, [7.4, -2, 6, -7, 2.4, -11, 8.6, -8.4, 11.4, -3, 11.4, 3, 8.6, 8.4, 2.4, 11, 6, 7, 7.4, 2], STEEL_L, 1.4); ctx.restore();
  disc(ctx, g1[0], g1[1], 1.9, SKIN); disc(ctx, g2[0], g2[1], 1.9, SKIN); if (isAtk) arm(ctx, -4.4, -9.6, -3.4, -6.4, g2[0], g2[1], 2.7, CREAM, SKIN);
  ctx.restore();
}
// CANNON CREW: bald, bare arms, a leather apron, and the long ramrod.
function crew(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = step(k), j = isAtk ? Math.sin(phase * TAU * 2) * 3 : 0;
  hBoots(ctx, stride); ctx.save(); ctx.translate(0, bob);
  coat(ctx, CREAM, 5.8, null); aFill(ctx, [-3.4, -10.4, 5, -10.4, 6, -2.4, -4.4, -2.4], '#5c4431', 1.4);
  head(ctx, 0, -14.8, BROWN, 'short', () => { flat(ctx, [-4.6, -2.6, -3.2, -6, 0.4, -7, 4, -5.6, 4.8, -3], SKIN); inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(0, -2.4, 4.7, Math.PI, TAU - 0.1); }, 0.01, SKIN); aFill(ctx, [-5.4, 1.6, -5.6, -2, -3.6, -3, -2.4, 0.6], BROWN, 1.1); });
  const a = isAtk ? 0 : 0.5, p = { x: 5 + j, y: -7 + lag * 0.3, a };
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); aLimb(ctx, -9, 0, 12, 0, 1.4, WOOD); aFill(ctx, [11, -2.4, 16, -2.4, 16, 2.4, 11, 2.4], CREAM, 1.2); ctx.restore();
  arm(ctx, 3.4, -9.4, 6, -5.4, ...along(p, 4), 2.6, SKIN, SKIN); arm(ctx, -4.4, -9.4, -5, -5.6, ...along(p, -4), 2.6, SKIN, SKIN);
  ctx.restore();
}

// ------------------------------------------------------------------ the steam-copter
/** Round black bomb hanging or falling at (x, y). */
export function bomb(ctx, x, y, s = 1, a = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); aFill(ctx, [-2, -3.4, -3.4, -7, 3.4, -7, 2, -3.4], COPPER, 1.1); disc(ctx, 0, 0, 3.9, '#3a3a42', 1.4); blob(ctx, -1.3, -1.3, 1, '#8a8d96'); ctx.restore(); }
/** The machine around (0, 0), the middle of its tub. o: { time, spin (0..1), bombs, pitch, fire }. */
function copterBody(ctx, { time = 0, spin = 1, bombs = 2, seed = 0 }) {
  const q = time * 17 * spin + seed;
  // tail: boom, fin, little screw
  aFill(ctx, [-8, -4.4, -25, -7.6, -25.6, -4.6, -9, 3], COPPER_D, 1.5); aFill(ctx, [-20, -6.6, -28.4, -15, -29.6, -4.4, -24, -4.6], PINE, 1.5);
  { const e = Math.cos(q * 1.4) * 6.4; ctx.fillStyle = 'rgba(243, 238, 224, 0.35)'; ctx.beginPath(); ctx.ellipse(-31, -7.4, 2, 6.6, 0, 0, TAU); ctx.fill(); seg(ctx, -31, -7.4 - e, -31, -7.4 + e, 3.4, A_INK); seg(ctx, -31, -7.4 - e, -31, -7.4 + e, 1.6, BRASS); disc(ctx, -31, -7.4, 1.5, IRON, 1); }
  // skids and bombs
  for (const x of [-6, 6.4]) seg(ctx, x, 6, x + 1, 13, 1.8, A_INK, 'butt'); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-12, 13.4); ctx.lineTo(12, 13.4); ctx.quadraticCurveTo(15, 13.2, 15.6, 10.4); }, 1.5, IRON);
  if (bombs > 1) bomb(ctx, -3, 11.4, 0.86); if (bombs > 0) bomb(ctx, 5, 11.4, 0.86);
  // boiler behind the pilot, its pipe, the mast
  aFill(ctx, [-13, -5, -12, -12.6, -9.6, -14.6, -5.6, -14.6, -3.6, -12.4, -3, -4], IRON, 1.5); aHatch(ctx, [-13, -5, -12, -12.6, -9.6, -14.6, -7, -14.6, -7, -4], -8, 1.4, 0.45); aFill(ctx, [-12.6, -10.4, -3.4, -10.4, -3.2, -8.4, -12.8, -8.4], COPPER, 0.9);
  aFill(ctx, [-13.6, -13, -16.6, -13.4, -16.6, -19, -13, -19, -13, -16, -11, -14], COPPER, 1.2);
  aLimb(ctx, -2.6, -8, -2.6, -30, 1.8, IRON);
  // pilot: goggles, and the beard blown back
  const fl = Math.sin(time * 15) * 0.8;
  ctx.save(); ctx.translate(4, -12.6); ctx.rotate(0.05);
  aFill(ctx, [-4.6, 3, 4.6, 3, 5.4, 9, -5.4, 9], PINE, 1.4); aFill(ctx, [-5, -2, -3.4, -5, 4.2, -5, 5.6, -1, 5.6, 4, -2, 5, -5, 2.4], SKIN, 1.4);
  aFill(ctx, [1, 1.8, 6.6, 1.6, 7.4, 4.4, 3, 6.6, -3, 7 + fl, -9.4, 9.6 + fl * 1.6, -6.6, 5 + fl, -10.4, 3.6 + fl * 1.4, -3.4, 2.2], GINGER, 1.4); disc(ctx, 6.4, 0.2, 2, '#e59d78', 1.1);
  const h = [-6, 2.6, -6.4, -3, -4.4, -6.6, 0.8, -7.6, 5, -5.6, 5.4, -3.6, -1, -3, -2.6, 2.6]; aFill(ctx, h, '#a56a38', 1.5); disc(ctx, 3.8, -2, 2.4, BRASS, 1.1); disc(ctx, 4.2, -2, 1.2, '#bfe0e4', 0.5); seg(ctx, 1.4, -2.2, -5.8, -1.8, 1.4, A_INK, 'butt'); ctx.restore();
  // the tub: copper plates, a pine nose
  const t = [-13.4, -5.4, 13, -5.4, 17.4, -1.6, 15.4, 3.6, 9, 7.4, -8, 7.4, -13.4, 2]; aFill(ctx, t, COPPER, 1.8); aHatch(ctx, t, -5, 1.6, 0.4);
  aFill(ctx, [10.6, -5.2, 13, -5.4, 17.4, -1.6, 15.4, 3.6, 10.6, 6.6], PINE, 1.2); seg(ctx, -12.6, -3.8, 13.6, -3.8, 1.8, COPPER_L, 'butt'); aFill(ctx, [2.4, -5.2, 4.6, -5.2, 4.6, 7.2, 2.4, 7.2], BRASS, 0.9);
  for (const x of [-9.4, -4.6, 0]) blob(ctx, x, 4.6, 0.7, A_INK); rune(ctx, -4.6, 0.4, 2.2, 3, 1);
  arm(ctx, 1.4, -7.6, 5.4, -5.4, 9.6, -8.4, 2.3, PINE, LEATHER); seg(ctx, 10.4, -4.6, 9.6, -8.4, 1.4, A_INK);
  // rotor: a pale disc and two blades sweeping round it
  ctx.save(); ctx.translate(-2.6, -30.6); if (spin > 0.4) { ctx.fillStyle = `rgba(243, 238, 224, ${0.32 * spin})`; ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(0, 0, 29, 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  for (const e of [0, Math.PI]) { const c = Math.cos(q + e), s = Math.sin(q + e), n = [-s * 1, c * 0.35 + 0.3], w = 2.3; aFill(ctx, [c * 3 - n[0] * w, s * 0.6 - n[1] * w - 0.6, c * 29 - n[0] * w, s * 5 - n[1] * w - 0.6, c * 29 + n[0] * w, s * 5 + n[1] * w + 0.6, c * 3 + n[0] * w, s * 0.6 + n[1] * w + 0.6], WOOD, 1.1); }
  disc(ctx, 0, 0, 2.6, BRASS, 1.2); ctx.restore();
}
export function steam(ctx, x, y, time, s = 1, n = 5, dx = -9) {
  for (const [w, c] of [[0.9, A_INK], [0, '#f3eee0']]) for (let i = 0; i < n; i++) { const q = (time * 0.9 + i / n) % 1, r = (1.4 + Math.sin(q * 2.4) * 3.2) * s * (q > 0.7 ? (1 - q) / 0.3 : 1); if (r > 0.3) blob(ctx, x + q * dx * 1.9 * s, y - q * 11 * s + Math.sin(q * 7 + i) * 1.2, r + w, c); }
}
/** Live drawing of the copter h px above its ground point; the shadow stays down there. */
export function drawDwarfCopter(ctx, x, y, { h = 40, facing = 1, scale = 1, pitch = 0, time = 0, spin = 1, bombs = 2 } = {}) {
  const q = Math.max(0.5, 1 - h / 150); ctx.save(); ctx.lineJoin = 'round';
  ctx.fillStyle = `rgba(23, 17, 10, ${0.4 * q})`; ctx.beginPath(); ctx.ellipse(x, y + 1, 19 * scale * q, 5.4 * scale * q, 0, 0, TAU); ctx.fill();
  ctx.translate(x, y - h - 14 * scale); ctx.scale(facing * scale, scale); ctx.rotate(pitch); if (spin > 0.3) steam(ctx, -15, -20, time); copterBody(ctx, { time, spin, bombs }); ctx.restore();
}
function copter(ctx, k) {
  const { isAtk, phase, time, seed, isWalk } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.55)), t = time + (isWalk || isAtk ? phase * 0.7 : 0);
  ctx.save(); ctx.translate(0, mix(-32 + Math.sin(time * 2.6 + seed) * 1.6, -13, f)); ctx.rotate(isWalk ? 0.09 : d ? -0.3 * Math.sin(cl(d / 0.55) * Math.PI) + 0.2 * f : 0);
  if (d < 0.5) steam(ctx, -15, -20, t); copterBody(ctx, { time: t, spin: 1 - f, bombs: d ? 0 : isAtk && phase > 0.5 ? 1 : 2, seed }); ctx.restore();
  if (isAtk && phase > 0.5 && phase < 0.85) bomb(ctx, 5, mix(-20, -3, easeInCubic((phase - 0.5) / 0.35) * 0.6 + (phase - 0.5) / 0.35 * 0.4), 0.86);
  if (d > 0.5) for (let i = 0; i < 6; i++) { const q = (d - 0.5) * 2, a = Math.PI + (i / 5) * Math.PI; ctx.globalAlpha = 1 - q; disc(ctx, Math.cos(a) * (8 + q * 18), -3 + Math.sin(a) * (3 + q * 9), 4.4 * (1 - q * 0.5), '#efe6cc', 1); ctx.globalAlpha = 1; }
}

// ------------------------------------------------------------------ the stone ancestor
// STONE ANCESTOR: a statue of the first king that got up and walked. Carved beard, burning runes, fists of rock.
function ancestor(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, c = isWalk ? Math.sin(phase * TAU) : 0, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.5)), gl = d ? 1 - cl(d / 0.4) : 1;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.8 : Math.sin(time * 1.6 + seed) * 0.4, up = isAtk ? (phase < 0.38 ? easeOutCubic(phase / 0.38) : phase < 0.54 ? 1 - easeInCubic((phase - 0.38) / 0.16) * 1.35 : -0.35 * (1 - cl((phase - 0.62) / 0.3))) : 0, hit = isAtk && phase > 0.52 ? Math.max(0, 1 - (phase - 0.52) / 0.35) : 0;
  const leg = (x, s, col) => { const y = -Math.max(0, s) * 2.4, X = x + s * 4.6; aFill(ctx, [X - 5, -12 + f * 7, X + 5, -12 + f * 7, X + 5.6, -2.6 + y, X - 5, -2.6 + y], col, 1.6); aFill(ctx, [X - 6, -3.8 + y, X + 6.6, -3.8 + y, X + 8.4, 0.4 + y, X - 6.4, 0.4 + y], STONE_D, 1.6); };
  const limb = (x, y, a, b, col, n) => { // upper arm, then a forearm as thick as a pillar, and the fist
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-3.6, -2, 3.6, -2, 3.4, 11, -3.4, 11], STONE_D, 1.5); ctx.translate(0, 11); ctx.rotate(b); const q = [-4.6, -1, 4.6, -1, 6.4, 13, -6.4, 13]; aFill(ctx, q, col, 1.7); aHatch(ctx, q, -1.6, 1.8, 0.4); aFill(ctx, [-6.6, 11.6, 6.6, 11.6, 6.4, 20, 4, 21.6, -5.4, 21.2, -7, 18], STONE_L, 1.7); for (const e of [-2.4, 1.6]) seg(ctx, e, 16, e, 21, 1.1, A_INK, 'butt'); if (n >= 0) rune(ctx, 0, 6, 3, n, gl); ctx.restore(); };
  leg(-6.6, c, STONE_D); leg(6.4, -c, STONE_D);
  ctx.save(); ctx.translate(isAtk ? Math.max(0, -up) * 5 + hit * 2 : 0, bob + f * 13 + hit * 2); ctx.translate(0, -14); ctx.rotate(-Math.max(0, up) * 0.12 + Math.max(0, -up) * 0.35 + f * 0.12); ctx.translate(0, 14);
  const A = (s) => (up > 0 ? mix(s * 0.5, -2.75, up) : mix(s * 0.5, -0.75, -up / 0.35)); // 0 hangs down, -PI is overhead
  if (d < 0.4) limb(11, -38, A(-0.5) + c * 0.25, -0.3 + Math.max(0, up) * 0.1, STONE_D, -1);
  const b = [-14.6, -34, -11, -42.6, 10, -42.6, 14, -35, 9.6, -11, -9.8, -11]; aFill(ctx, b, STONE, 1.9); aHatch(ctx, b, -4, 1.9, 0.4);
  aFill(ctx, [-10.4, -17, 10.4, -17, 10, -11.4, -10.2, -11.4], COPPER, 1.5); aFill(ctx, [-3.6, -18.4, 4.4, -18.4, 4.4, -10, -3.6, -10], BRASS, 1.3);
  aFill(ctx, [-14.4, -37, -11, -43, -4.6, -43, -6.6, -39.4, -9.4, -39.8, -11, -35.4], '#6f8f4e', 1.1); // moss
  // head: a carved helmet, brow and nose; the beard is a fan of slabs
  ctx.save(); ctx.translate(4 + f * 9, -44 + f * 8 + Math.max(0, d - 0.5) * 0); ctx.rotate(f * 0.7);
  for (const [x0, x1, l, col] of [[-7.4, -1.6, 14, STONE_D], [6, 10.6, 15, STONE], [-3, 3, 20, STONE], [1.6, 7.6, 24, STONE_L]]) aFill(ctx, [x0, 1, x1, 1, x1 - 0.4, l - 4, (x0 + x1) / 2, l, x0 + 0.4, l - 4], col, 1.4);
  aFill(ctx, [-7.6, -5, 8.6, -5, 9.6, 3.4, -7, 4], STONE_L, 1.6);
  if (gl > 0.05) { ctx.fillStyle = `rgba(255, 181, 61, ${0.35 * gl})`; ctx.beginPath(); ctx.arc(5, -1.6, 5, 0, TAU); ctx.fill(); } aFill(ctx, [2.4, -3, 7.4, -2.4, 6.8, 0, 2.8, -0.2], gl > 0.3 ? GLOW : A_INK, 0.9);
  aFill(ctx, [7, -3, 10.6, -2, 12.4, 3.4, 7, 3.6], STONE, 1.3); aFill(ctx, [-1, 3, 8, 2.4, 13, 5.6, 6, 8, 0, 7], STONE_L, 1.3);
  const h = [-9.4, 1, -9.6, -6, -6.4, -12, 0.6, -14.4, 7, -11.6, 10.4, -5.4, 10.6, -2.6, -1, -3.4, -4, 1]; aFill(ctx, h, STONE, 1.8); aHatch(ctx, h, -2, 1.7, 0.45); aFill(ctx, [-10, -6.4, 10.4, -6.4, 11, -3, -10, -3.4], COPPER, 1.3); rune(ctx, 1.6, -9.6, 2.5, 2, gl); ctx.restore();
  if (d < 0.4) limb(-12, -37, A(0.35) - c * 0.25, -0.35 + Math.max(0, up) * 0.1, STONE, 1);
  ctx.restore();
  if (d >= 0.4) { const g = easeOutCubic(cl((d - 0.4) / 0.4)); for (const [x, r, s] of [[-18, -1, 1], [20, 0.8, 0.9], [-26, 0.4, 0.6], [27, -0.5, 0.55]]) { ctx.save(); ctx.translate(x * (0.5 + g * 0.5), -4 * s - Math.sin(g * Math.PI) * 8); ctx.rotate(r * g * 2); aFill(ctx, [-7 * s, -5 * s, 5 * s, -6 * s, 8 * s, 1 * s, 4 * s, 6 * s, -6 * s, 5 * s], STONE, 1.5); ctx.restore(); } }
  if (hit > 0.3) for (const e of [0, 1, 2]) seg(ctx, 27 + e * 3.6, -8 + e, 30 + e * 4.4, -3 + e * 1.4, 1.6 * hit, A_INK, 'butt');
}

// ------------------------------------------------------------------ the warlord
// KING HARGRIM: carried into battle standing on his shield. Gold crown, white beard, copper cloak, a rune axe.
function king(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.5)), fall = easeOutCubic(cl((d - 0.15) / 0.6));
  const bearer = (x, off, hair, front) => {
    const g = step({ ...k, phase: (phase + off) % 1, isWalk: isWalk && !d }); ctx.save(); ctx.translate(x, 0); ctx.rotate(front * fall * 1.35);
    hBoots(ctx, g.stride); ctx.translate(0, g.bob * 0.5); if (!d) aLimb(ctx, -4.6, -10, -7, -26, 2.8, PINE); coat(ctx); head(ctx, 0, -13.6, hair, 'short', () => dome(ctx, STEEL, COPPER, null)); if (!d) { aLimb(ctx, 4, -10, 9.6, -15, 2.8, PINE); aLimb(ctx, 9.6, -15, 8.6, -26, 2.7, PINE); } ctx.restore();
  };
  const sway = isWalk ? Math.sin(phase * TAU * 2) * 0.8 : Math.sin(time * 1.8 + seed) * 0.3, y = mix(-30, -3, f) + sway;
  bearer(-9.6, 0, BROWN, -1);
  const shield = () => { ctx.save(); ctx.translate(0, y); ctx.rotate(-f * 0.12 + (isWalk ? Math.sin(phase * TAU) * 0.025 : 0)); ctx.beginPath(); ctx.ellipse(0, 1.8, 20, 4.6, 0, 0, TAU); ctx.fillStyle = COPPER_D; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.7; ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 20, 4.6, 0, 0, TAU); ctx.fillStyle = COPPER; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 15.6, 3, 0, 0, TAU); ctx.fillStyle = PINE; ctx.fill(); ctx.restore(); };
  if (f) shield();
  bearer(10, 0.5, GINGER, 1); if (!f) shield();
  ctx.save(); ctx.translate(-14 * fall, y + mix(1.6, 2, f)); ctx.rotate(-1.45 * fall); ctx.scale(1.12, 1.12);
  const w = Math.sin(time * 6 + phase * 6), cp = [-1, -12.4, -6.4, -12, -11 - lag * 0.6, -7, -15 + w - lag * 1.4, 0.4, -9.6 + w * 0.5 - lag, -0.8, -5, 0.6, -1, -1.6]; aFill(ctx, cp, COPPER, 1.7); aHatch(ctx, cp, -7, 1.6, 0.4); seg(ctx, -13.6 + w - lag * 1.4, -1, -9.4 + w * 0.5 - lag, -2.2, 1.9, BRASS, 'butt');
  hBoots(ctx, 0.12, '#8d949b');
  const p = pole(isAtk, phase, 0.5, [7.4, -6.2 + lag * 0.3, -0.3], [-2, -17.4, -2.5], [10.4, -8, 0.5]), g1 = along(p, 3), g2 = along(p, -3.6), o = isAtk ? ease(phase) : 0;
  aLimb(ctx, 3.6, -10, g1[0], g1[1], 2.9, STEEL); coat(ctx, PINE, 6.2, BRASS); aFill(ctx, [-6.2, -9.6, -4.6, -12, 4.6, -12, 6, -9.6, 5.8, -6.6, -6.2, -6.6], STEEL_L, 1.4);
  aFill(ctx, [-7.4, -10.2, -5.4, -13.2, 5.4, -13.2, 7, -10.6, 4.4, -9.4, 1.4, -10.4, -1.6, -9, -4.6, -10], CREAM, 1.2);
  if (!isAtk) arm(ctx, -4.8, -10, -2, -6.4, g2[0], g2[1], 2.9, STEEL, LEATHER);
  head(ctx, 0.2, -15.8, WHITE, 'long', () => {
    aFill(ctx, [-5.4, -3.6, -6.4, 3.6, -3.4, 4.6, -2.2, -1, -1.6, -4], WHITE, 1.2);
    aFill(ctx, [-6.4, -2.6, -7.8, -10.4, -3.6, -7, -0.2, -12.4, 3.2, -7, 7.6, -10.6, 6.6, -3], BRASS, 1.5); flat(ctx, [-5.6, -3.4, 5.8, -3.8, 5.9, -5, -5.8, -4.6], COPPER_D); disc(ctx, 1.2, -4.4, 1.2, GLOW, 0.8);
  }, null, () => { aFill(ctx, [0.2, 7.4, 6.8, 7.4, 6, 9.4, 0.8, 9.4], BRASS, 0.8); });
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 23, -1.1, 0.2, p.slash); aLimb(ctx, -8, 0, 15, 0, 1.8, WOOD);
  for (const e of [1, -1]) aFill(ctx, [8.4, e, 6, e * 8, 11.4, e * 9.6, 17, e * 7.4, 14.6, e], STEEL_L, 1.5); aFill(ctx, [8, -2.4, 15, -2.4, 15, 2.4, 8, 2.4], BRASS, 1.1); rune(ctx, 11.6, 0, 1.7, 1); ctx.restore();
  disc(ctx, g1[0], g1[1], 2, LEATHER); disc(ctx, g2[0], g2[1], 2, LEATHER); if (isAtk) arm(ctx, -4.8, -10, -2, -7, g2[0], g2[1], 2.9, STEEL, LEATHER);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: DWARF_UNIT_TYPES[id], wide: true, shadow: [8.5, 4], ...def });
reg('dwarf_warrior', { paint: warrior, reach: [17, -8] });
reg('dwarf_gunner', { paint: gunner, ranged: true, aim: -9.6 });
reg('dwarf_hammer', { paint: hammer, reach: [21, -4] });
reg('dwarf_berserker', { paint: berserker, reach: [18, -8] });
reg('dwarf_miner', { paint: miner, reach: [19, -5] });
reg('dwarf_miner_bare', { paint: (ctx, k) => miner(ctx, k, false), reach: [19, -5], meta: DWARF_UNIT_TYPES.dwarf_miner }); // (his keg set)
reg('dwarf_crew', { paint: crew });
reg('dwarf_copter', { paint: copter, shadow: [17, 5], ranged: true, customDeath: true });
reg('dwarf_ancestor', { paint: ancestor, heavy: true, shadow: [18, 6], reach: [26, -6], customDeath: true });
reg('dwarf_king', { paint: king, shadow: [18, 5.4], reach: [28, -28], customDeath: true });
