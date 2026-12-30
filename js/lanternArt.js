// js/lanternArt.js
// The Thousand Lanterns, drawn simple and bold: black lacquer laced with cherry pink, paper white, straw and old gold.
// Badge: a five-petal plum blossom. Meta: js/lanternMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { LANTERN_UNIT_TYPES } from './lanternMeta.js';
import { mix, disc, gait, blow, arm, pole, along, taper, steed } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash } = WOODCUT_KIT;
export const LACQ = '#2f2731', LACQ_L = '#64566a', CHERRY = '#e2608a', CHERRY_D = '#a63c63', CHERRY_L = '#f6b3c8', PAPER = '#f8f0de', PAPER_D = '#cfc1a4', STRAW = '#ddb865', STRAW_D = '#a27e3a', GOLD = '#edb93e', GOLD_L = '#ffe8a4', JADE = '#4ea98a', JADE_D = '#2b6e5a', STEEL = '#d5dce0', STEEL_D = '#8b959c', SKIN = '#e9bf93', SKIN_D = '#b98a60', BAMBOO = '#b79a4f', GLOW = '#ffcf6a', BRONZE = '#b0803e';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);

/** The badge: a plum blossom. */
export function blossom(ctx, x, y, r, c = CHERRY, mid = GOLD) { for (const pass of [0, 1]) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU) / 5; blob(ctx, x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * (pass ? 0.42 : 0.42) + (pass ? 0 : 1), pass ? c : A_INK); } blob(ctx, x, y, r * 0.3, mid); }
/** A paper lantern hanging from (x, y). */
export function lantern(ctx, x, y, r, sway = 0, c = CHERRY) { ctx.save(); ctx.translate(x, y); ctx.rotate(sway); seg(ctx, 0, 0, 0, r * 0.5, 1, A_INK); const q = r * 0.5; blob(ctx, 0, q + r, r * 1.7, 'rgba(255, 207, 106, 0.22)'); aFill(ctx, [-r * 0.5, q, r * 0.5, q, r * 0.95, q + r * 0.6, r * 0.95, q + r * 1.4, r * 0.5, q + r * 2, -r * 0.5, q + r * 2, -r * 0.95, q + r * 1.4, -r * 0.95, q + r * 0.6], c, 1.2); flat(ctx, [-r * 0.3, q + r * 0.4, r * 0.4, q + r * 0.4, r * 0.4, q + r * 1.6, -r * 0.3, q + r * 1.6], GLOW); for (const e of [0.7, 1.3]) seg(ctx, -r * 0.9, q + r * e, r * 0.9, q + r * e, 0.7, A_INK, 'butt'); for (const e of [0, 2]) seg(ctx, -r * 0.5, q + r * e, r * 0.5, q + r * e, 1.6, LACQ, 'butt'); ctx.restore(); }
/** A narrow flag on a pole behind the shoulder, foot at (x, y), h high. */
function backFlag(ctx, x, y, h, wv, c = CHERRY, w = 7) { seg(ctx, x, y, x - 1, y - h, 2.6, A_INK); seg(ctx, x, y, x - 1, y - h, 1, BAMBOO); aFill(ctx, [x - 1, y - h, x - 1 - w, y - h + 0.6 + wv * 0.3, x - 1.4 - w + wv, y - h * 0.42, x - 1, y - h * 0.44], c, 1.2); seg(ctx, x + 0.6, y - h, x - 1.6 - w, y - h + 0.6 + wv * 0.3, 1.1, LACQ, 'butt'); blossom(ctx, x - 0.8 - w / 2, y - h * 0.76, w * 0.36, PAPER, CHERRY_D); }

/** Straw sandals, shin wraps, and wide trousers over them (c) down to the knee, or to the ankle when long. */
function legs(ctx, k, { c = PAPER, dark = PAPER_D, wrap = LACQ, long = false, y = -11 } = {}) {
  const { stride } = gait(k);
  for (const s of [-1, 1]) {
    const fx = s * 2.8 + s * stride * 5, up = k.isWalk ? Math.max(0, Math.cos(k.phase * TAU) * s) * 2.4 : 0, kx = (s * 1.6 + fx) / 2 + 1.1, ky = -5.6 - up * 0.6, q = s < 0 ? dark : c;
    aLimb(ctx, kx, ky, fx, -1.8 - up, 2, s < 0 ? LACQ : wrap); aFill(ctx, [fx - 1.9, -1.6 - up, fx + 1.8, -1.6 - up, fx + 4.4, -0.2 - up, fx + 4.2, 0.6 - up, fx - 2, 0.6 - up], STRAW_D, 1);
    if (long) aFill(ctx, [s * 1.4 - 3, y, s * 1.4 + 3, y, fx + 3.6, -2.4 - up, fx - 3.4, -2 - up], q, 1.3); else aFill(ctx, [s * 1.4 - 2.8, y, s * 1.4 + 2.8, y, kx + 2.8, ky + 0.6, kx - 2.6, ky + 1], q, 1.3); if (long) seg(ctx, s * 1.4 + 0.4, y + 2, fx + 0.4, -3.4 - up, 0.8, A_INK, 'butt');
  }
}
/** Chest in black lacquer, rows laced in cherry; the skirt of plates below. */
function armour(ctx, stride, { w = 1, lace = CHERRY, skirt = true } = {}) {
  const t = [-4.6 * w, -10.6, -5.6 * w, -15.6, -4.6 * w, -19.6, 0.6, -20.6, 4.8 * w, -19, 5.6 * w, -15, 4.6 * w, -10.6]; aFill(ctx, t, LACQ, 1.6); flat(ctx, [1.4, -18.8, 4 * w, -17.8, 4.4 * w, -15.8, 1.6, -15.6], LACQ_L); for (const y of [-14.6, -12]) seg(ctx, -5 * w, y, 5 * w, y, 1.3, lace, 'butt');
  if (skirt) for (const [x, q] of [[-3.6, -1], [3.6, 1], [0, 0]]) { const e = stride * 0.8; aFill(ctx, [x * w - 2.2, -11, x * w + 2.2, -11, x * 1.3 * w + 2.7 + e, -5.4 + Math.abs(q) * 0.6, x * 1.3 * w - 2.7 + e, -5.4 + Math.abs(q) * 0.6], LACQ, 1.2); seg(ctx, x * 1.2 * w - 2.3 + e * 0.6, -8, x * 1.2 * w + 2.3 + e * 0.6, -8, 1.2, lace, 'butt'); }
}
/** Square plate hung from the shoulder at (x, y). */
function sode(ctx, x, y, a = 0, s = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); aFill(ctx, [-3.6, -2, 2.6, -2.6, 3.6, 5.6, -4.2, 6.2], LACQ, 1.4); for (const e of [0.4, 3.2]) seg(ctx, -3.8, e, 3, e - 0.5, 1.3, CHERRY, 'butt'); seg(ctx, -3.4, -1.9, 2.4, -2.4, 1.4, GOLD, 'butt'); ctx.restore(); }
/** Plain face looking to +X, neck at (0, 4). o: { hair, tache } */
function face(ctx, x, y, { s = 1, skin = SKIN, hair = null, tache = false, shout = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-3.4, 3.8, -4, -2.4, -1.4, -4.6, 3.4, -4.4, 4.6, -1.6, 5.8, 0.6, 4.6, 1.4, 4.2, 3.6 + shout, 0.6, 5 + shout], skin, 1.4); if (shout > 0.3) seg(ctx, 2.4, 2.8, 4.4, 2.6, 1 + shout, A_INK, 'butt');
  seg(ctx, 1.6, -1.8, 4.4, -1.1, 1.3, A_INK, 'butt'); seg(ctx, 1.2, -3.2, 4.2, -2.6, 1, A_INK, 'butt'); if (tache) { seg(ctx, 4.4, 1.6, 1.2, 3, 1.1, A_INK, 'butt'); aFill(ctx, [1.4, 4, 4, 3.6, 2.8, 7], LACQ, 0.8); } if (hair) { aFill(ctx, [-4.2, 1, -5, -2.6, -3, -5.8, 2.6, -6, 4, -4, -0.8, -3.6, -2.2, 0.6], hair, 1.1); aFill(ctx, [-3.6, -5, -5.6, -8.6, -1.6, -9, -0.8, -5.6], hair, 1.1); } ctx.restore();
}
/** Helmet: bowl, neck plates flaring out behind, and a crest. crest: 'moon' | 'sun' | 'horns' | 'blossom' */
function kabuto(ctx, x, y, { s = 1, crest = 'moon', mask = true, shout = 0 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); face(ctx, 0, 0, { shout });
  if (mask) { aFill(ctx, [0.4, 0, 5, -0.6, 6.6, 1, 5.4, 2.4, 5, 5 + shout, 1.8, 6.4 + shout, -1, 4], CHERRY_D, 1.2); seg(ctx, 2.6, 3 + shout * 0.4, 5.2, 2.6 + shout * 0.4, 1 + shout, A_INK, 'butt'); seg(ctx, 5, 1.6, 1.4, 1.8, 1, PAPER, 'butt'); }
  for (const [e, q] of [[4.4, 0], [1.6, 1]]) aFill(ctx, [-1, -3 + q, -4.4, -2.4 + q, -9 + q * 1.4, e, -7.6 + q * 1.2, e + 2.4, -1.6, 1.6 + e * 0.5], LACQ, 1.2); seg(ctx, -7.8, 4.6, -2, 2.4, 1.1, CHERRY, 'butt'); seg(ctx, -6.4, 1.8, -1.6, 0.4, 1.1, CHERRY, 'butt');
  aFill(ctx, [-5, -2.4, -4.8, -6.4, -1.6, -9.6, 2.8, -9.2, 5, -6, 5.2, -3.8, 8.4, -2.4, 8, -1.2, 4, -2.6], LACQ, 1.5); flat(ctx, [-0.6, -8.4, 2.2, -8, 3.8, -5.6, 0.4, -5.6], LACQ_L); for (const e of [-2.6, 0.6]) seg(ctx, e, -8.8, e - 0.6, -4, 0.8, A_INK, 'butt'); seg(ctx, -4.6, -3.4, 5, -4, 1.5, GOLD, 'butt');
  if (crest === 'moon') aFill(ctx, [3.4, -5, 0, -9.6, 0.4, -15, 2, -10.6, 4.8, -8, 8, -9.4, 11.6, -13.6, 10, -7.6, 6, -4.4], GOLD, 1.2); else if (crest === 'sun') { for (const [a, l] of [[-2.75, 10.6], [-2.16, 13], [-1.57, 15], [-0.98, 13], [-0.39, 10.6]]) aFill(ctx, [4 + Math.cos(a - 0.32) * 3, -7 + Math.sin(a - 0.32) * 3, 4 + Math.cos(a - 0.2) * l, -7 + Math.sin(a - 0.2) * l, 4 + Math.cos(a + 0.2) * l, -7 + Math.sin(a + 0.2) * l, 4 + Math.cos(a + 0.32) * 3, -7 + Math.sin(a + 0.32) * 3], GOLD, 1); disc(ctx, 4, -7, 2.9, CHERRY, 1.1); } else if (crest === 'horns') { aFill(ctx, [2.6, -5, -3, -9, -5.4, -16, -0.6, -11, 4, -7], GOLD, 1.1); aFill(ctx, [4, -5, 7.6, -9.4, 13.4, -12.4, 9, -6.6, 5.4, -3.8], GOLD, 1.1); }
  ctx.restore();
}
/** Straw hat seen from the side. */
function coneHat(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-9.6, 1.6, 0.6, -7.6, 10.8, 0.6, 1, 3], STRAW, 1.5); flat(ctx, [-8.4, 1.4, 0, -6, -2.4, 2], STRAW_D); for (const e of [-4, 1.4, 6]) seg(ctx, 0.6, -6.6, e, 2, 0.8, A_INK, 'butt'); ctx.restore(); }
/** Long sword, grip at (0, 0), edge down, slightly curved. */
function katana(ctx, L = 24) { aLimb(ctx, -7, 0, 0.6, 0, 1.4, CHERRY_D); for (const e of [-5, -2.4]) seg(ctx, e, -1, e + 1, 1, 0.8, PAPER, 'butt'); aFill(ctx, [1.6, -1.4, L * 0.5, -2.6, L, -5.4, L + 1.6, -4.4, L * 0.55, 0.4, 1.6, 1.2], STEEL, 1.2); seg(ctx, 3, 0, L * 0.52, -0.9, 0.8, STEEL_D, 'butt'); aFill(ctx, [0.6, -2.8, 2.2, -2.8, 2.2, 2.8, 0.6, 2.8], GOLD, 1); }

// STRAW SPEAR: the crowd. A farmer until spring. Three kinds of flag and lean, so that they do not march in step.
function spearman(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), v = ((Math.floor(seed) % 3) + 3) % 3, th = isAtk ? (phase < 0.32 ? -easeOutCubic(phase / 0.32) : phase < 0.52 ? mix(-1, 1.4, easeInCubic((phase - 0.32) / 0.2)) : 1.4 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0, dn = isAtk ? ease(phase, 0.18) : 0, wv = Math.sin(time * 4 + seed) * 1.2;
  ctx.save(); ctx.translate(0, bob * 0.6); if (v !== 2) backFlag(ctx, -5, -13, 25, wv, v ? PAPER : CHERRY, 6); legs(ctx, k, { c: ['#b9a98c', PAPER, '#c9b28a'][v], dark: '#8e7f64' });
  const hx = 8.2 * (1 - dn) + 5.4 * dn + th * 5, hy = -12.6; arm(ctx, 3.4, -17.4, 6.8, -13.8, hx + 4 * (1 - dn) * 0.2 + 5 * dn, hy - 3 * (1 - dn), 1.9, PAPER_D, SKIN_D);
  const t = [-4.2, -10, -5, -15, -3.6, -19, 2.6, -19.6, 4.8, -16, 4.2, -10]; aFill(ctx, t, PAPER, 1.5); aHatch(ctx, t, -1.6, 1.4, 0.35); aFill(ctx, [-4.8, -17.4, 4.6, -18, 5, -12, -4.8, -11.4], LACQ, 1.3); seg(ctx, -4.8, -14.6, 5, -15, 1.3, CHERRY, 'butt'); aFill(ctx, [-4.6, -11.6, 4.6, -11.8, 4.6, -9.6, -4.6, -9.4], STRAW_D, 1); // paper-thin breastplate
  face(ctx, 1, -23.4, { s: 0.96, tache: v === 1, shout: isAtk ? ease(phase) * 1.2 : 0 }); coneHat(ctx, 1, -26.4);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(k.isWalk ? -1.2 : -1.42, -0.04, dn)); aLimb(ctx, -14, 0, 28, 0, 1.3, BAMBOO); for (const e of [-6, 6, 18]) seg(ctx, e, -1, e, 1, 1, A_INK, 'butt'); aFill(ctx, [27, -1.6, 31, -2.4, 37, 0, 31, 2.4, 27, 1.6], STEEL, 1.2); seg(ctx, 26.4, -1.8, 26.4, 1.8, 2, CHERRY, 'butt'); ctx.restore(); arm(ctx, -3.4, -17, -4.4 + th * 2, -12.4, hx - 4 * dn, hy + 1.6 * (1 - dn), 2, PAPER, SKIN); ctx.restore();
}

// LACQUER BLADE: bows first.
function blade(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), p = pole(isAtk, phase, 0.5, [7.6, -11 + lag * 0.3, k.isWalk ? -0.5 : -0.95], [-3, -23, -2.5], [10.6, -11.4, 0.42]), g1 = along(p, -0.6), g2 = along(p, -5);
  ctx.save(); ctx.translate(0, bob * 0.6); backFlag(ctx, -4.4, -14, 26, Math.sin(time * 3.4 + seed) * 1.2, PAPER, 6.6); legs(ctx, k, { c: PAPER, dark: PAPER_D, long: true }); aFill(ctx, [-3, -11.4, -14, -5, -14.6, -6.6, -4, -13], CHERRY_D, 1.1); // the scabbard
  arm(ctx, 3.8, -17.8, 7, -14, g1[0], g1[1], 2.2, LACQ_L, SKIN_D); armour(ctx, stride, { w: 1.04 }); sode(ctx, 5.4, -18, -0.3, 0.8);
  kabuto(ctx, 1.4, -25, { crest: 'moon', shout: isAtk ? ease(phase) : 0 }); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 27, -1.1, 0.1, p.slash); katana(ctx, 25); ctx.restore(); arm(ctx, -3.8, -17.6, isAtk ? -2.6 : 0.4, -12, g2[0], g2[1], 2.4, LACQ_L, SKIN); sode(ctx, -4.6, -18, isAtk ? -0.5 : 0.12); ctx.restore();
}

// TALL BOW: the bow is taller than the archer, and older. Its grip is below the middle.
function longBow(ctx, pull) { const p = [[-3.4, -27], [0.6, -24], [3.6, -14], [2, -4], [2.4, 0], [1.6, 4], [2.8, 9], [0.4, 14], [-3, 15.4]]; for (const [w, c] of [[4, A_INK], [2, LACQ_L]]) { ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); } for (const [x, y] of [[2.6, -19], [3, -9], [2.4, 7]]) seg(ctx, x - 1.4, y, x + 1.2, y, 1.6, CHERRY, 'butt'); seg(ctx, 2.2, -2, 2.2, 2.2, 3, PAPER, 'butt'); ctx.beginPath(); ctx.moveTo(-3.4, -27); ctx.lineTo(-3.4 - pull * 10, 0); ctx.lineTo(-3, 15.4); ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.stroke(); }
function bowman(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob } = gait(k), up = isAtk ? cl(phase / 0.2) * (1 - cl((phase - 0.82) / 0.18)) : 0, pull = isAtk && phase < 0.58 ? cl((phase - 0.18) / 0.28) : 0, hx = mix(8 + stride, 12.4, up), hy = mix(-13.4, -17.2, up), a = mix(0.22, -0.04, up);
  const body = () => { legs(ctx, k, { c: PAPER, dark: PAPER_D, long: true }); aFill(ctx, [-9.6, -20, -5.6, -21.6, -3.4, -9.6, -7, -8.6], CHERRY_D, 1.3); for (const e of [0, 1.9]) { seg(ctx, -9 + e * 1.4, -20.4 - e * 0.4, -10.4 + e * 1.4, -25.4 - e * 0.4, 1.9, A_INK); seg(ctx, -9 + e * 1.4, -20.8 - e * 0.4, -10.4 + e * 1.4, -25.4 - e * 0.4, 0.9, PAPER, 'butt'); }
    const t = [-4.8, -10, -5.6, -15.4, -3.8, -19.6, 2.8, -20.2, 5, -16.4, 4.4, -10]; aFill(ctx, t, CHERRY, 1.5); aHatch(ctx, t, -1.6, 1.4, 0.35); aFill(ctx, [-1.6, -20, 3.2, -20.2, 1.8, -13.6], PAPER, 1); aFill(ctx, [-5, -11.6, 4.6, -11.6, 4.6, -9, -5, -9], LACQ, 1); blossom(ctx, -2.2, -15, 2.2, PAPER, CHERRY_D); };
  const top = () => { face(ctx, 1, -24.2, { hair: null }); aFill(ctx, [-4.8, -25, -3.6, -28.6, 0, -30, 3.6, -29, 5, -26.4], LACQ, 1.2); aFill(ctx, [-3.6, -28.4, -4.4, -36, -0.6, -37, 0.8, -29.4], LACQ, 1.2); seg(ctx, -4.6, -26.2, 5, -26.6, 1.4, CHERRY, 'butt'); aFill(ctx, [-4.4, -26, -9.4, -22 + Math.sin(time * 4 + seed), -8, -20.4, -4, -24.2], CHERRY, 0.9); }; // a tall black cap
  const wield = () => { arm(ctx, 3.4, -17.6, (3.4 + hx) / 2 + 0.6, mix(-13, -16.4, up), hx, hy, 2, CHERRY, SKIN); ctx.save(); ctx.translate(hx - 2 * Math.cos(a), hy); ctx.rotate(a); ctx.scale(0.94, 0.94); longBow(ctx, pull); if (pull > 0) { seg(ctx, -3.4 - pull * 10, 0, 10, 0, 1.4, A_INK); aFill(ctx, [9, -1.8, 14, 0, 9, 1.8], STEEL, 0.8); } ctx.restore(); };
  const near = () => { const rx = pull > 0 ? hx - 5.6 - pull * 9.4 : mix(-3 - stride * 2, hx - 8, up), ry = mix(-10, hy + 0.2, up); aFill(ctx, [-5.4, -18.4, -1.6, -18, rx + 2, ry + 0.6, mix(-6, -5, up), mix(-9, -11.6, up)], CHERRY, 1.3); disc(ctx, rx, ry, 1.6, SKIN, 1); }; // a sleeve like a sail
  ctx.save(); ctx.translate(0, bob * 0.6); shooter(k, () => { body(); }, wield, top, near); ctx.restore();
}

// ROOF SHADOW: two sickles and no footsteps.
function sickle(ctx) { aLimb(ctx, -3, 0, 5, 0, 1.3, BAMBOO); aFill(ctx, [4, -1.4, 6.4, -4.4, 11.4, -5, 15.4, -1.4, 16.4, 3.6, 12.6, -0.6, 8.4, -1.6, 6.4, 1.4], STEEL, 1.2); }
function shadow(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), o = isAtk ? ease(phase, 0.18) : 0, b = isAtk ? blow(phase, 0.45, 0.9, -2, 0.4) : { a: 0.9 + stride * 0.2, slash: 0 }, lean = (k.isWalk ? 0.26 : 0.12) + o * 0.1, D = '#443c54', DD = '#2b2536';
  const held = (x, y, a, rel, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aLimb(ctx, 0, 0, 6.8, 0, 2, c); ctx.translate(6.8, 0); ctx.rotate(rel); sickle(ctx); disc(ctx, 0, 0, 1.5, c, 1); ctx.restore(); };
  ctx.save(); ctx.translate(o * 2, bob * 0.7 + 1); for (const s of [-1, 1]) { const fx = s * 4 + s * stride * 6, u = k.isWalk ? Math.max(0, Math.cos(phase * TAU) * s) * 3 : 0, c = s < 0 ? DD : D, kx = (s * 1.4 + fx) / 2 + 2, ky = -6 - u * 0.6; aLimb(ctx, s * 1.4, -9.4, kx, ky, 2.9, c); aLimb(ctx, kx, ky, fx, -2 - u, 2.2, c); aFill(ctx, [fx - 1.6, -2.4 - u, fx + 1.6, -2.4 - u, fx + 4.4, -0.8 - u, fx + 4.4, -0.4 - u, fx - 1.8, -0.4 - u], LACQ, 1); }
  ctx.translate(0, -9); ctx.rotate(lean); ctx.translate(0, 9); held(3.6, -15.4, isAtk ? mix(0.5, -0.1, o) : 0.5 - stride * 0.14, -0.7, DD);
  const w = Math.sin(time * 5 + seed) * 1.6; aFill(ctx, [-1.4, -20.6, -9 - lag, -20 + w * 0.4, -17 - lag * 2, -15 + w, -15.4 - lag * 2, -19.4 + w * 0.6, -19 - lag * 2, -21 + w, -9 - lag, -23 + w * 0.3, -1, -23], CHERRY, 1.2); // the scarf
  const t = [-4, -8.4, -5.2, -13.6, -3.4, -18.4, 2.6, -19.4, 4.8, -15.8, 3.8, -8.4]; aFill(ctx, t, D, 1.5); aHatch(ctx, t, -1.4, 1.3, 0.45); seg(ctx, -4, -17.6, 3.8, -11, 1.7, DD, 'butt'); aFill(ctx, [-4.6, -10.8, 4.2, -10.8, 4, -8.4, -4.4, -8.4], CHERRY_D, 1);
  ctx.save(); ctx.translate(2, -23); aFill(ctx, [-4.8, 3.6, -5.4, -2, -2.8, -5.8, 2.4, -6, 5.4, -2.8, 5.6, 1.6, 3.4, 5, -1.4, 5.4], D, 1.5); aFill(ctx, [0, -2.4, 5.4, -2.4, 5.6, 0.2, 0.4, 0.4], SKIN, 0.9); aFill(ctx, [1.8, -1.9, 5, -0.9, 2.4, -0.1], A_INK, 0.3); aFill(ctx, [-4.2, -3.4, -8.4, -7, -4, -6.4], D, 1); ctx.restore();
  aSlash(ctx, 20, -1, 0.2, 0); ctx.save(); ctx.translate(-2.4, -15.6); ctx.rotate(b.a); aSlash(ctx, 20, -1, 0.2, b.slash); ctx.rotate(-b.a); ctx.translate(2.4, 15.6); held(-2.4, -15.6, b.a, isAtk ? mix(-0.7, 0, o) : -0.7, D); ctx.restore(); ctx.restore();
}

// BELL MONK: he carries the temple's bell, and he hits it, or you, with the same log.
function bell(ctx, x, y, s, ring = 0, t = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(ring * Math.sin(t * 26) * 0.07); ctx.scale(s, s); disc(ctx, 0, -1, 1.8, BRONZE, 1.2); aFill(ctx, [-3.6, 0.6, 3.6, 0.6, 6, 3.6, 6.8, 12, 8, 14.6, -8, 14.6, -6.8, 12, -6, 3.6], BRONZE, 1.7); flat(ctx, [1.4, 2.4, 3.8, 3.6, 4.6, 11.4, 2, 11.4], '#dcb06a'); for (const e of [4.4, 11.6]) seg(ctx, -6.2 - (e - 4) * 0.08, e, 6.2 + (e - 4) * 0.08, e, 1.1, A_INK, 'butt'); aHatch(ctx, [-5.6, 4, 0, 4, 0, 11, -6.6, 11], -1.6, 1.4, 0.4); ctx.restore(); }
function monk(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), p = pole(isAtk, phase, 0.5, [8.4, -9.6 + lag * 0.3, -1.42], [-1, -21, -2.5], [10, -12, 0.28]), g1 = along(p, 2.4), g2 = along(p, -4), R = '#d98a35', RD = '#a35f22', ring = isAtk ? cl(1 - Math.abs(phase - 0.62) * 5) : 0;
  ctx.save(); ctx.translate(0, bob * 0.55); aLimb(ctx, -9.4, -26.4, -3, -20, 1.4, BAMBOO); bell(ctx, -9.6, -24.6, 1.02, ring, time); if (ring > 0.1) for (const q of [0, 1]) { ctx.beginPath(); ctx.arc(-10, -17, 13 + q * 4, Math.PI * 0.72, Math.PI * 1.28); ctx.strokeStyle = `rgba(23, 17, 10, ${ring * 0.7})`; ctx.lineWidth = 1.2; ctx.stroke(); }
  legs(ctx, k, { c: PAPER, dark: PAPER_D, wrap: PAPER }); arm(ctx, 4.4, -17.8, 8, -14, g1[0], g1[1], 2.6, SKIN_D, SKIN_D);
  const t = [-6, -5.4 + stride * 0.3, -6.6, -14, -5, -20, 1, -21.6, 6, -19, 6.6, -13.4, 6.2, -5.4 - stride * 0.3]; aFill(ctx, t, R, 1.7); aFill(ctx, [-5.4, -19.4, 0.6, -21.4, 5.8, -19, -4.6, -6, -6, -9], RD, 1.2); aFill(ctx, [1.6, -21, 5.8, -19, 6.2, -14.6, 3, -16], SKIN, 1.1); aHatch(ctx, t, -3, 1.5, 0.35); aFill(ctx, [-6.4, -11.4, 6.4, -11.4, 6.4, -9, -6.2, -9], LACQ, 1);
  for (let i = 0; i < 7; i++) { const a = 0.15 + i * 0.44; disc(ctx, 1.4 + Math.cos(a) * 5, -18.6 + Math.sin(a) * 5.8, 1.5, i === 3 ? CHERRY : '#5a3b28', 0.9); } // beads as big as plums
  face(ctx, 1.8, -25.6, { s: 1.12, shout: isAtk ? ease(phase) : 0 }); seg(ctx, 0.6, -29.4, 3.6, -29, 1, CHERRY, 'butt'); aFill(ctx, [2.6, -21.4, 6.2, -22, 5.2, -17.6], PAPER_D, 0.9);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); aSlash(ctx, 27, -1.1, 0.1, p.slash); aLimb(ctx, -13, 0, 20, 0, 2.4, '#7b5638'); aFill(ctx, [15, -3.6, 24, -3.6, 24, 3.6, 15, 3.6], '#8f6a48', 1.5); for (const e of [17, 22]) seg(ctx, e, -3.6, e, 3.6, 1.5, GOLD, 'butt'); ctx.restore(); arm(ctx, -4.8, -18, isAtk ? -4 : -1, -12.4, g2[0], g2[1], 2.9, SKIN, SKIN); aFill(ctx, [-7.6, -15.6, -7, -19.6, -3.4, -21, -1.6, -17.6, -3.6, -14.4], R, 1.3); ctx.restore();
}

// STORM RIDER: a sail of silk behind him, full of wind and arrows.
function thrown(ctx, d, h) { if (!d) return; const off = cl((d - 0.12) / 0.5), t = easeOutCubic(off); ctx.translate(-20 * t, h * off * off - Math.sin(off * Math.PI) * 9); ctx.rotate(-1.5 * t); }
function rider(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, { lag } = gait(k), push = isAtk ? (phase < 0.32 ? -4 * easeOutCubic(phase / 0.32) : phase < 0.52 ? mix(-4, 8, easeInCubic((phase - 0.32) / 0.2)) : 8 * (1 - easeOutCubic((phase - 0.52) / 0.48))) : 0, w = Math.sin(time * 3 + seed) * 1.2, full = isWalk || isAtk ? 1 : 0.8;
  const S = steed(ctx, k, { col: PAPER, dark: PAPER_D, hoof: LACQ, push, d,
    tail: (c, x, y) => { aFill(c, [x + 1, y - 1.4, x - 5, y - 1, x - 10 - lag * 2, y + 8, x - 8 - lag * 2, y + 14, x - 4, y + 8, x + 1, y + 3], LACQ, 1.3); seg(c, x - 5.6, y - 0.4, x - 3.6, y + 2.6, 1.8, CHERRY, 'butt'); },
    mane: (c, x, y) => aFill(c, [x + 5, y - 7, x - 1, y - 6, x - 6 - lag, y + 2, x - 9 - lag, y + 10, x - 6, y + 14, x + 1, y + 6], LACQ, 1.3),
    mask: (c, x, y) => { aFill(c, [x - 2, y - 3.6, x + 3.6, y - 2.6, x + 9.4, y + 3, x + 6, y + 2.6, x + 2, y - 0.8], LACQ, 1.1); aFill(c, [x + 0.6, y - 3.2, x + 1, y - 8.6, x + 3.6, y - 2.6], GOLD, 1); },
    over: (c, Y) => { aFill(c, [-13, Y - 6.4, -7, Y - 7.4, -5, Y + 4.4, -14.6, Y + 4], LACQ, 1.3); aFill(c, [4, Y - 6.8, 11.4, Y - 6.8, 13, Y + 3, 4.6, Y + 5.4], LACQ, 1.3); for (const e of [-2.6, 1.2]) { seg(c, -13.6, Y + e, -5.4, Y + e, 1.3, CHERRY, 'butt'); seg(c, 4.4, Y + e, 12.4, Y + e - 0.4, 1.3, CHERRY, 'butt'); } aFill(c, [-7, Y - 7, 4.4, Y - 7, 5.4, Y + 3.4, -6.6, Y + 3.4], CHERRY_D, 1.3); } });
  ctx.save(); ctx.translate(-1.6 + S.push, -23.6 + S.bob); thrown(ctx, d, 20);
  { const r = [-2, -13.6, -8, -20 * full - 1, -17 - w, -20 * full, -22.6 - w * 1.4, -10, -20 - w, 0.6, -11, 4, -3, 0]; aFill(ctx, r, CHERRY, 1.7); aFill(ctx, [-3, -11.6, -9, -17.4 * full, -11 - w * 0.6, -8, -10, 2, -4, -1], CHERRY_L, 0.9); seg(ctx, -16.6 - w, -18.4 * full, -17 - w, 0, 1, CHERRY_D, 'butt'); blossom(ctx, -15.4 - w, -8.4, 4.6, PAPER, GOLD); }
  ctx.save(); ctx.translate(0, 10.6); armour(ctx, 0, { w: 0.94, skirt: false }); ctx.restore(); aLimb(ctx, 0.4, 0.4, 5.4, 3.6, 2.9, PAPER); aLimb(ctx, 5.4, 3.6, 3.6, 9, 2.2, LACQ); aFill(ctx, [2.2, 8.6, 5, 8.6, 8, 11, 2, 11], STRAW_D, 1); aFill(ctx, [-3.6, -1, 3, -1.4, 5.6, 4.4, -1.6, 4.4], LACQ, 1.2); seg(ctx, -2.8, 1.8, 4.6, 1.4, 1.2, CHERRY, 'butt');
  kabuto(ctx, 1.2, -14.6, { s: 0.94, crest: 'horns', shout: isAtk ? ease(phase) : 0 }); const q = isAtk ? ease(phase, 0.22) : 0;
  ctx.save(); ctx.translate(5 + q * 4, -4.4); ctx.rotate(mix(-0.75, 0.16, q)); aLimb(ctx, -14, 0, 18, 0, 1.6, CHERRY_D); aFill(ctx, [17, -1.4, 22, -2.8, 28, -3, 34, -7, 32, 0.4, 25, 2.4, 17, 1.6], STEEL, 1.3); aFill(ctx, [15.4, -2.6, 17.4, -2.6, 17.4, 2.6, 15.4, 2.6], GOLD, 1); ctx.restore(); arm(ctx, -3.2, -7.4, -1.2 + q, -3, 5 + q * 4, -4.4, 2.2, LACQ_L, SKIN); sode(ctx, -4, -7.8, -0.1, 0.9); ctx.restore();
}

// PAPER CRANE: folded from one sheet by forty masters, with somebody brave on its back.
function paperWing(ctx, x, y, up, s, near) {
  const P = (px, py) => [x + px * s, y - (py * up + 1) * s], A = P(-8, 32), B = P(-15, 21), C = P(-12, 3), D = P(6, 3), M = P(-5, 14); aFill(ctx, [x + 6 * s, y, ...D, ...A, ...B, ...C, x - 10 * s, y + 1.6], near ? PAPER : PAPER_D, 1.7); flat(ctx, [...M, ...P(-9, 29), ...P(-13.6, 20.6), ...P(-11, 4)], near ? '#e4d5b8' : '#b3a488'); seg(ctx, x + 2 * s, y - 1, A[0], A[1], 1, A_INK, 'butt'); seg(ctx, C[0], C[1], M[0], M[1], 1, A_INK, 'butt'); seg(ctx, ...P(-6, 24), ...P(-13, 16.4), 2.4 * s, CHERRY, 'butt');
}
function cranePot(ctx, x, y, t) { disc(ctx, x, y, 3.8, BRONZE, 1.4); seg(ctx, x - 3.4, y, x + 3.4, y, 1.2, A_INK, 'butt'); seg(ctx, x, y - 3.6, x + 1.6, y - 6, 1.3, A_INK); blob(ctx, x + 1.8, y - 6.6, 1.6 + Math.sin(t * 20) * 0.4, GLOW); }
function crane(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.7)), a = (isWalk || isAtk ? phase * TAU : time * 3.6) + seed, fl = d ? -0.4 : Math.sin(a), Y = mix(-42 + Math.sin(time * 1.8 + seed) * 1.6 - fl * 2, -7, f), up = 0.34 + fl * 0.66, rel = 0.34, fall = isAtk ? cl((phase - rel) / 0.2) : 0;
  if (isAtk && phase > rel && phase < 0.55) cranePot(ctx, 4, mix(Y + 12, -4, fall * fall), time); else if (isAtk && phase >= 0.55 && phase < 0.8) { const q = (phase - 0.55) / 0.25; for (const e of [-1, -0.4, 0.3, 1]) aFill(ctx, [4 + e * 8 * q - 2, 0, 4 + e * 14 * q, -9 * Math.sin(q * Math.PI) - 2, 4 + e * 8 * q + 2.4, 0], GLOW, 1); }
  ctx.save(); ctx.translate(0, Y); ctx.rotate(f * 0.5 + (isWalk ? 0.05 : 0)); paperWing(ctx, 0, -2, up, 0.92, false);
  aFill(ctx, [-9, 0, -24, -9, -34, -15, -20, 3], PAPER, 1.6); aFill(ctx, [-9, 0.4, -34, -15, -18, 5], PAPER_D, 1); // the tail
  if (!d && (!isAtk || phase < rel || phase > 0.9)) { seg(ctx, 2, 4, 4, 9, 1.1, A_INK); cranePot(ctx, 4, 13, time); }
  aFill(ctx, [4, -3, 11, -3, 22, -21, 19, -22.6, 13, -14], PAPER, 1.6); flat(ctx, [6, -3.6, 10, -4, 19.6, -20, 18, -19], '#e4d5b8'); aFill(ctx, [18, -21.6, 21, -26, 25, -23.6, 36, -19.6, 22.6, -19.4], PAPER, 1.5); aFill(ctx, [19, -23, 21, -26.4, 24.4, -24, 21.6, -22.6], CHERRY, 1); blob(ctx, 24.4, -21.8, 0.9, A_INK); // neck, and one more fold for the head
  aFill(ctx, [-12, 0.6, -6, -5, 6, -5.4, 13, -2, 4, 7.4, -4, 7.4], PAPER, 1.7); aFill(ctx, [-12, 0.6, 0, -1, 13, -2, 4, 7.4, -4, 7.4], '#e4d5b8', 1.1); seg(ctx, 0, -1, 0, 7, 1, A_INK, 'butt'); blossom(ctx, -4.4, 3, 2.6);
  if (!d) { ctx.save(); ctx.translate(-3, -5); aLimb(ctx, 0, 0, 5, 2.4, 2.4, LACQ_L); const t = [-3.4, 0.6, -4.2, -5, -2.4, -9.6, 2.6, -10, 4.4, -6, 3.4, 0.6]; aFill(ctx, t, CHERRY, 1.4); aFill(ctx, [-3.8, -3, 3.8, -3, 3.6, -0.8, -3.6, -0.8], LACQ, 1); face(ctx, 0.8, -13.8, { s: 0.88 }); coneHat(ctx, 0.8, -16.4, 0.86); arm(ctx, 0.4, -7.4, 5, -5.4, 10, -6.4, 1.9, CHERRY, SKIN); seg(ctx, 10, -6.4, 15, -9, 1.2, A_INK); ctx.restore(); }
  paperWing(ctx, -1, -1, up, 1.06, true); ctx.restore();
  if (d) { const o = cl(d / 0.62); ctx.save(); ctx.translate(-3 - 20 * o, mix(-47, -3, easeInCubic(o)) - Math.sin(o * Math.PI) * 6); ctx.rotate(-1.5 * easeOutCubic(o)); aFill(ctx, [-3.4, 0.6, -4.2, -5, -2.4, -9.6, 2.6, -10, 4.4, -6, 3.4, 0.6], CHERRY, 1.4); aLimb(ctx, 0, 0, 5, 1.4, 2.4, LACQ_L); face(ctx, 0.8, -13.8, { s: 0.88 }); coneHat(ctx, 0.8, -16.4, 0.86); ctx.restore(); }
}

// LANTERN DRAGON: silk, bamboo and five very strong men. The fireworks are real.
function carrier(ctx, k, x, s, top, d, i) {
  const w = k.phase * TAU + i * 1.9, g = k.isWalk ? Math.sin(w) : 0, f = easeInCubic(cl((d - i * 0.05) / 0.4)); ctx.save(); ctx.translate(x - f * 4, 0); ctx.rotate(-f * 1.45);
  for (const q of [-1, 1]) { const fx = q * 3 + q * g * 5, u = k.isWalk ? Math.max(0, Math.cos(w) * q) * 2.4 : 0; aLimb(ctx, q * 1.4, -11, (q + fx) / 2 + 1.2, -6 - u * 0.5, 3, q < 0 ? PAPER_D : PAPER); aLimb(ctx, (q + fx) / 2 + 1.2, -6 - u * 0.5, fx, -1.8 - u, 2.1, LACQ_L); aFill(ctx, [fx - 1.8, -1.6 - u, fx + 1.8, -1.6 - u, fx + 4.2, 0.5 - u, fx - 1.8, 0.5 - u], STRAW_D, 1); }
  aFill(ctx, [-4.6, -10, -5.2, -16, -3, -20, 3, -20, 5, -15.6, 4.4, -10], s, 1.5); aFill(ctx, [-5, -12.4, 4.8, -12.4, 4.8, -10, -4.8, -10], LACQ, 1); face(ctx, 0.8, -23.6, { s: 0.94 }); aFill(ctx, [-3.4, -26.4, 4.8, -26.8, 4.8, -25, -3.4, -24.6], PAPER, 0.9);
  if (!d) { aLimb(ctx, 5.4, -9, 4, top, 1.6, BAMBOO); arm(ctx, 2.6, -17.6, 6.8, -16, 5, -20, 1.9, s, SKIN); arm(ctx, -2.8, -17.4, 0, -12.6, 5.2, -13.4, 2, s, SKIN); } ctx.restore();
}
function dragonHead(ctx, x, y, open, t, r = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(r); const w = Math.sin(t * 5) * 1.4;
  for (const [a, b, l] of [[-8, -9, 15], [-10, -2, 16], [-9, 6, 13]]) aFill(ctx, [a, b - 3, a - l, b - 5 + w, a - l * 0.7, b, a - l, b + 3 + w, a, b + 4], CHERRY, 1.3); // mane
  for (const s of [1, 0]) aFill(ctx, [-1 + s * 5, -10, -6 + s * 5, -18, -13 + s * 5, -21, -7 + s * 5, -21.6, -4 + s * 5, -25, -2 + s * 5, -18, 3 + s * 5, -10.6], s ? STRAW_D : GOLD, 1.3); // antlers
  ctx.save(); ctx.translate(-4, 6); ctx.rotate(open * 0.5); aFill(ctx, [-5, -2, 20, -1, 21, 3, 15, 6.4, -2, 6], JADE_D, 1.6); for (const e of [18, 13.4, 9]) aFill(ctx, [e - 1.6, -0.6, e + 1.6, -0.6, e, -4.6], PAPER, 0.9); aFill(ctx, [6, 6, 15, 6, 10, 14 + w * 0.6], PAPER, 1.1); ctx.restore(); if (open > 0.1) flat(ctx, [-2, 5, 17, 4, 15 - open * 2, 6 + open * 8, 0, 7], GLOW);
  aFill(ctx, [-10, 7, -12, -4, -8, -11, 2, -12.4, 7, -8, 10, -3.6, 18, -5, 21, -1, 20, 4, 6, 4.4, -2, 8], JADE, 2); aHatch(ctx, [-10, 7, -12, -4, -8, -11, 0, -11, -3, 6], -4, 1.8, 0.35); for (const e of [18, 13.6, 9.4]) aFill(ctx, [e - 1.8, 4, e + 1.8, 4, e, 8.6], PAPER, 0.9); disc(ctx, 18, -3, 2, GOLD, 1); aFill(ctx, [-1, -9, 8, -7, 9, -4, 1, -4.6], GOLD, 1.2); disc(ctx, 3.4, -4.4, 3.6, PAPER, 1.4); blob(ctx, 4.6, -4, 1.7, A_INK); aFill(ctx, [-1, -8.4, 7.6, -7.4, 7, -5.6, -0.6, -6.4], CHERRY, 1);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(18, 0.6); ctx.quadraticCurveTo(27, -2 + s * 5, 27 + w, 7 + s * 6); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.8; ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.3; ctx.stroke(); } ctx.restore();
}
function dragon(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.6)), T = time + seed, w = isWalk ? phase * TAU : T * 1.6, back = isAtk ? (phase < 0.36 ? easeOutCubic(phase / 0.36) : phase < 0.52 ? mix(1, -1, easeInCubic((phase - 0.36) / 0.16)) : -1 + easeOutCubic((phase - 0.52) / 0.48)) : 0, X = [30, 10, -10, -30, -48], TOPS = X.map((x, i) => mix(-41 + Math.sin(w - i * 1.25) * (isWalk ? 5 : 3) - (i === 0 ? back * 5 + 2 : 0), -9, f)), S = [CHERRY, PAPER, JADE, PAPER, CHERRY];
  X.forEach((x, i) => carrier(ctx, k, x, S[i], TOPS[i], d, i));
  // the body: one long silk tube over the poles, hoops inside it, a comb along its back
  const pts = [[43 - back * 5, TOPS[0] - 7]]; for (let i = 0; i < 5; i++) { pts.push([X[i] + 4, TOPS[i]]); if (i < 4) pts.push([(X[i] + X[i + 1]) / 2 + 4, (TOPS[i] + TOPS[i + 1]) / 2 + 2.4]); } pts.push([-58, TOPS[4] - 6], [-66, TOPS[4] - 13]); const R = pts.map((_, i) => (i > pts.length - 3 ? [5, 2][i - pts.length + 2] : 8.4 - i * 0.14)), L = [], B = [], N = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  pts.forEach(([x, y], i) => { L.push(x - N[i][0] * R[i] * -1, y - N[i][1] * R[i] * -1); B.unshift(x - N[i][0] * R[i], y - N[i][1] * R[i]); }); const topSide = L[1] < B[B.length - 1] ? L : [...Array(pts.length)].flatMap((_, i) => B.slice(B.length - 2 - i * 2, B.length - i * 2)), low = topSide === L ? [...Array(pts.length)].flatMap((_, i) => B.slice(B.length - 2 - i * 2, B.length - i * 2)) : L;
  for (let i = 1; i < pts.length - 1; i++) { const x = topSide[i * 2], y = topSide[i * 2 + 1]; aFill(ctx, [x + 5.4, y + 1.6, x - 3.4, y - 6.4, x - 4.4, y + 1.6], CHERRY, 1.2); }
  aFill(ctx, [...L, ...B], JADE, 2); { const q = [], r = []; for (let i = 0; i < pts.length; i++) { q.push(low[i * 2], low[i * 2 + 1] - 1); r.unshift(low[i * 2] * 0.55 + pts[i][0] * 0.45, low[i * 2 + 1] * 0.55 + pts[i][1] * 0.45); } flat(ctx, [...q, ...r], GOLD); }
  for (let i = 1; i < pts.length - 1; i++) { seg(ctx, topSide[i * 2], topSide[i * 2 + 1], low[i * 2], low[i * 2 + 1], 1.2, A_INK, 'butt'); if (i % 2) blossom(ctx, pts[i][0] - 5, pts[i][1] - 1.6, 3, PAPER, CHERRY_D); }
  for (const i of [3, 7]) if (!d) lantern(ctx, low[i * 2], low[i * 2 + 1], 3, Math.sin(T * 2 + i) * 0.16 + (isWalk ? Math.sin(w) * 0.1 : 0)); aFill(ctx, [-64, TOPS[4] - 11, -76, TOPS[4] - 14 + Math.sin(T * 3) * 2, -71, TOPS[4] - 18, -76, TOPS[4] - 24 + Math.sin(T * 3) * 2, -65, TOPS[4] - 17], CHERRY, 1.3);
  const open = isAtk ? (phase > 0.3 && phase < 0.8 ? 1 : 0.2) : 0.24 + Math.sin(T * 1.7) * 0.12, hx = 48 - back * 6, hy = TOPS[0] - 9 + (back < 0 ? -back * 3 : 0) + f * 2; dragonHead(ctx, hx, hy, open, T, -back * 0.2 + f * 0.3);
  if (isAtk && phase > 0.42 && phase < 0.86) { const q = (phase - 0.42) / 0.44; for (let i = 0; i < 7; i++) { const a = -0.5 + i * 0.16, r = 14 + q * (30 + (i % 3) * 8), x = hx + 16 + Math.cos(a) * r, y = hy + 6 + Math.sin(a) * r + q * q * 12, c = [GLOW, CHERRY, PAPER][i % 3]; ctx.globalAlpha = 1 - q * 0.8; aFill(ctx, [x - 3.4, y, x - 0.8, y - 0.9, x, y - 3.6, x + 0.9, y - 0.9, x + 3.4, y, x + 0.9, y + 0.9, x, y + 3.6, x - 0.8, y + 0.9], c, 0.9); ctx.globalAlpha = 1; } if (q < 0.4) aFill(ctx, [hx + 14, hy + 5, hx + 24, hy, hx + 34, hy + 5, hx + 25, hy + 13], GLOW, 1.3); }
}

// ------------------------------------------------------------------ the one in charge, and the builder
// GENERAL ASAGIRI: has never raised their voice. The fan says when; the sword is for afterwards.
function general(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), wv = Math.sin(time * 1.9 + seed) * 1.1, b = isAtk ? blow(phase, 0.5, 2.5 - TAU, -2.3, 0.3) : { a: 2.5 + stride * 0.12, slash: 0 }, fan = isAtk ? ease(phase, 0.2) : 0;
  ctx.save(); ctx.translate(0, bob * 0.55);
  for (const [x, c, h] of [[-7.4, PAPER, 34], [-3.4, CHERRY, 40]]) backFlag(ctx, x, -13, h, wv + (x + 5) * 0.2, c, 8);
  aFill(ctx, [-2, -20.6, -7.6, -18, -12 - lag, -9, -14.4 - lag * 2, -0.6 + wv * 0.4, -9.6 - lag, -2.6, -6.4 - lag, 0.4, -3, -4, 2, -10], CHERRY, 1.6); aFill(ctx, [-11 - lag, -9.4, -13.6 - lag * 2, -1.8, -10 - lag, -3.6, -8.6, -10.6], CHERRY_D, 0.7); // the war coat
  ctx.save(); ctx.translate(-3.8, -17.4); ctx.rotate(b.a); aSlash(ctx, 31, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.8, 0, 2.4, LACQ_L); ctx.translate(6.8, 0); ctx.rotate(isAtk ? 0.4 * (1 - ease(phase)) : 0.4); katana(ctx, 26); disc(ctx, 0, 0, 1.8, SKIN, 1); ctx.restore();
  legs(ctx, k, { c: PAPER, dark: PAPER_D, long: true }); armour(ctx, stride, { w: 1.12 }); aFill(ctx, [-5.8, -11.8, 5.8, -11.8, 5.8, -9.4, -5.8, -9.4], GOLD, 1.1); blossom(ctx, 1.6, -16.4, 3, GOLD, CHERRY_D); seg(ctx, 0, -9.8, -1.4 + stride, -5, 2, GOLD_L, 'butt'); seg(ctx, 1.4, -9.8, 2.6 + stride, -5.4, 2, GOLD_L, 'butt');
  kabuto(ctx, 1.6, -25.8, { s: 1.14, crest: 'sun', shout: isAtk ? ease(phase) * 0.8 : 0 }); sode(ctx, -5.2, -19, isAtk ? -0.4 : 0.14, 1.14);
  const hx = mix(9.6 - stride, 12, fan), hy = mix(-11.4, -17, fan); aLimb(ctx, 4.4, -17.8, 8.6, mix(-13.4, -15, fan), 2.3, LACQ_L); sode(ctx, 5.8, -18.4, -0.36, 0.9); ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(0.1, 0.5, fan)); { const p = [0, 1]; for (let i = 0; i <= 8; i++) { const a = -2.3 + i * 0.2; p.push(Math.cos(a) * (i % 2 ? 11 : 12), Math.sin(a) * (i % 2 ? 11 : 12)); } aFill(ctx, p, PAPER, 1.4); for (let i = 1; i < 8; i += 2) { const a = -2.3 + i * 0.2; seg(ctx, 0, 0, Math.cos(a) * 10.4, Math.sin(a) * 10.4, 0.8, A_INK, 'butt'); } disc(ctx, Math.cos(-1.5) * 7, Math.sin(-1.5) * 7, 2.7, CHERRY, 0.9); } ctx.restore(); aLimb(ctx, 8.6, mix(-13.4, -15, fan), hx, hy, 2.1, LACQ_L); disc(ctx, hx, hy, 1.7, SKIN, 1); ctx.restore();
}
// JOINER: not one nail. The wall will hold because the pieces want it to.
function joiner(ctx, k) {
  const { isAtk, phase } = k, { stride, bob } = gait(k), b = isAtk ? blow(phase, 0.5, 1.3, -1.9, 0.5) : { a: 1.5 + stride * 0.18, slash: 0 }, C = '#7c8b62', CD = '#56633f';
  ctx.save(); ctx.translate(0, bob * 0.6); legs(ctx, k, { c: PAPER, dark: PAPER_D }); arm(ctx, 3.6, -17.4, 7.6, -20.4, 6.4, -25.6, 2, CD, SKIN_D);
  const t = [-4.4, -9.6, -5.4, -15, -3.8, -19.4, 2.8, -20, 5, -16, 4.6, -9.6]; aFill(ctx, t, C, 1.5); aHatch(ctx, t, -1.6, 1.4, 0.35); aFill(ctx, [-1.4, -19.8, 3, -20, 1.6, -13.4], PAPER, 1); aFill(ctx, [-5, -12, 4.8, -12, 5.2 + stride * 0.4, -5.6, -5 + stride * 0.4, -5.6], '#8a5f3c', 1.4); seg(ctx, -5, -11.6, 4.8, -11.6, 1.8, LACQ, 'butt'); aLimb(ctx, -2.6, -11, -3, -5.4, 1.2, BAMBOO); aFill(ctx, [-4.6, -6, -1.6, -6, -1.8, -3, -4.4, -3], STEEL, 0.9); // chisel in the belt
  face(ctx, 1, -24, { hair: LACQ }); aFill(ctx, [-4.4, -26, 4.8, -26.8, 4.8, -24.9, -4.4, -24], PAPER, 0.9); blob(ctx, 3.2, -25.8, 0.9, CHERRY); aFill(ctx, [-4.2, -25.4, -8.4, -23, -7.4, -26.6], PAPER, 0.9);
  ctx.save(); ctx.translate(1.4, -30.6); ctx.rotate(-0.07); aFill(ctx, [-16, -2.4, 15, -2.4, 15, -0.4, 19, -0.4, 19, 2.6, -16, 2.6], '#d9a868', 1.6); seg(ctx, -14, 0.4, 13, 0.2, 0.9, '#a5763e', 'butt'); aFill(ctx, [-11.6, -2.4, -8.6, -2.4, -8.6, 0.6, -11.6, 0.6], A_INK, 0.4); disc(ctx, -16, 0.1, 1.2, '#a5763e', 0.8); ctx.restore(); // a beam, already cut to fit
  ctx.save(); ctx.translate(-3.8, -17); ctx.rotate(b.a); aSlash(ctx, 20, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.6, 0, 2.1, C); ctx.translate(6.6, 0); ctx.rotate(isAtk ? 0 : -0.4); aLimb(ctx, -2, 0, 9, 0, 1.4, BAMBOO); aFill(ctx, [7, -4.8, 12.4, -4.8, 12.4, 4.8, 7, 4.8], '#a87848', 1.5); for (const e of [-3, 3]) seg(ctx, 7, e, 12.4, e, 1.3, LACQ, 'butt'); disc(ctx, 0, 0, 1.6, SKIN, 1); ctx.restore(); ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: LANTERN_UNIT_TYPES[id], wide: true, shadow: [8.6, 4], ...def });
reg('lantern_spear', { paint: spearman, reach: [44, -13], variants: 3, box: { w: 122, h: 104, ax: 46, ay: 78 } });
reg('lantern_blade', { paint: blade, reach: [30, -8], box: { w: 118, h: 106, ax: 54, ay: 80 } });
reg('lantern_bow', { paint: bowman, ranged: true, aim: -17.4, box: { w: 110, h: 104, ax: 50, ay: 76 } });
reg('lantern_shadow', { paint: shadow, reach: [22, -10] });
reg('lantern_monk', { paint: monk, shadow: [11, 4.8], reach: [28, -8], box: { w: 116, h: 100, ax: 56, ay: 72 } });
reg('lantern_rider', { paint: rider, shadow: [19, 5], reach: [44, -22], customDeath: true, box: { w: 156, h: 128, ax: 70, ay: 94 } });
reg('lantern_crane', { paint: crane, ranged: true, shadow: [18, 5], customDeath: true, box: { w: 140, h: 156, ax: 70, ay: 120 } });
reg('lantern_dragon', { paint: dragon, heavy: true, shadow: [52, 6.4], reach: [92, -34], customDeath: true, box: { w: 250, h: 140, ax: 108, ay: 108 } });
reg('lantern_general', { paint: general, shadow: [10, 4.6], reach: [32, -8], box: { w: 126, h: 122, ax: 58, ay: 94 } });
reg('lantern_joiner', { paint: joiner, reach: [20, -8] });
