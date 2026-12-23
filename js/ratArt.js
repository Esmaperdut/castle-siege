// js/ratArt.js
// The Undercity, drawn simple and bold: hunched, quick little rats with round ears and pink tails, in plum
// rags. Everything they carry is stolen from a kitchen, a drain or a washing line, and lit by glowcaps, the
// yellow mushrooms they farm in the dark. Meta: js/ratMeta.js.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { RAT_UNIT_TYPES } from './ratMeta.js';
import { mix, disc, gait, blow, arm } from './leanKit.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve, STEEL_L } = WOODCUT_KIT;
export const FUR = '#94704f', GREY = '#8f8a86', DARK = '#51453f', TAN = '#b8946a', PINK = '#e8a199', PLUM = '#84508a', PLUM_D = '#5c3563', RAG = '#cdb98c', TIN = '#9ba2a8', TIN_D = '#666c73', BRASS = '#d9a63e', WOOD = '#8a6239', LEATHER = '#74502f', SHEET = '#efe7d3', GLOW = '#ffdf3d', GLOW_L = '#fffbc9', GLOW_D = '#d9a520';
const cl = (v) => Math.max(0, Math.min(1, v));
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export const blob = (ctx, x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); };
const ease = (phase, a = 0.14) => Math.min(1, phase / a, (1 - phase) / a);
const lowSwing = (phase, hit, low) => (phase < hit + 0.08 ? blow(phase, hit, low, -2.2 + TAU, 0.3 + TAU) : blow(phase, hit, low, -2.2, 0.3));

/** A glowcap: a yellow mushroom standing on (x, y). */
export function glowcap(ctx, x, y, s = 1, halo = 1) {
  if (halo) blob(ctx, x, y - 4 * s, 6.4 * s, 'rgba(255, 223, 61, 0.22)');
  aFill(ctx, [x - 1.1 * s, y, x - 0.9 * s, y - 4 * s, x + 0.9 * s, y - 4 * s, x + 1.1 * s, y], GLOW_L, 0.9);
  aFill(ctx, [x - 4 * s, y - 3.4 * s, x - 2.8 * s, y - 6.4 * s, x, y - 7.8 * s, x + 2.8 * s, y - 6.4 * s, x + 4 * s, y - 3.4 * s], GLOW, 1.1); blob(ctx, x - 1.2 * s, y - 5.4 * s, 0.8 * s, GLOW_L); blob(ctx, x + 1.6 * s, y - 4.8 * s, 0.6 * s, GLOW_L);
}
/** Yellow spore cloud: one puff, q 0..1, drifting along +x. */
export function spores(ctx, x, y, q, s = 1, a = 0) {
  if (q < 0 || q > 1) return; const e = easeOutCubic(q), z = Math.min(1, (1 - q) * 2.2); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  for (const [w, c] of [[1, A_INK], [0, GLOW_D], [-1.5, GLOW]]) for (const [d, o, r] of [[4, 0, 3], [9, -3, 4.6], [11, 3, 4], [17, -1.6, 5.4], [18, 4, 3.6], [24, 0.4, 4]]) { const R = r * s * (0.5 + e * 0.7) * z + w * z; if (R > 0.2) blob(ctx, (d * (0.45 + e * 0.75)) * s, o * s * (0.6 + e) - q * 3 * s, R, c); }
  ctx.restore();
}
/** How far the rat being painted has fallen, 0..1: its tail drops flat instead of swinging under the ground. */
let fallen = 0;
/** Pink tail from the rump, whipping with the step. */
function tail(ctx, x, y, lag, s = 1, w = 1.7) {
  const f = fallen, L = (a, c) => mix(a, c, f); // the body falls on its back, so "flat" is straight out past the feet
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(L(x - 7 * s, x - 1), L(y + 5 * s, y + 5 * s), L(x - 11 * s, x - 1), L(y + 3 * s, y + 9 * s), L(x - 12.6 * s, x + 1), L(y - 2 * s + lag, y + 12 * s)); ctx.quadraticCurveTo(L(x - 13.4 * s, x + 2.4), L(y - 6 * s + lag * 1.6, y + 15 * s), L(x - 17 * s, x + 1), L(y - 6.4 * s + lag * 2, y + 18 * s)); }, w, PINK);
}
/** Long pink feet on short bent legs. */
function legs(ctx, stride, fur, hip = -5.6) {
  for (const e of [-1, 1]) { const fx = e * 3 - e * stride * 5, fy = -Math.max(0, e * -stride) * 2.4; aLimb(ctx, e * 2 - 0.6, hip, fx - 1, fy - 2, 2.6, fur); aFill(ctx, [fx - 2.8, fy, fx + 5, fy, fx + 3.6, fy - 2.1, fx - 1.6, fy - 2.6], PINK, 1.2); }
}
/** Head in profile, jaw at (x, y): round ears, long snout, buck teeth. */
function head(ctx, x, y, fur, { s = 1, rot = 0, hat, ears = true, open = 0, eye = A_INK } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  if (ears) { disc(ctx, 1.4, -6.4, 3, fur, 1.3); }
  if (open) aFill(ctx, [-1, 2.4, 5, 3, 8.4, 3.4 + open, 3, 5.6 + open * 0.7], '#7b2f37', 1.1);
  aFill(ctx, [7, 2.4, 9, 2.2, 8.9, 5.2, 7.4, 5.2], '#fbf5df', 0.8); // teeth
  const h = [-5.4, 0, -4.4, -4, -0.6, -5.8, 3, -4.8, 6.6, -2, 11, 0.4, 11, 2.6, 5.6, 3.8, 0, 4.8, -4.6, 3.6]; aFill(ctx, h, fur, 1.5); aHatch(ctx, h, -1.6, 1.4, 0.4);
  disc(ctx, 11, 1, 1.5, PINK, 1); ctx.fillStyle = eye; ctx.fillRect(3, -2.4, 1.9, 2);
  seg(ctx, 7.4, 1.6, 4.4, 4.8, 0.6, A_INK, 'butt'); seg(ctx, 7, 1.2, 3.4, 2.8, 0.6, A_INK, 'butt');
  if (ears) { disc(ctx, -3.2, -5.8, 3.7, fur, 1.4); blob(ctx, -3, -5.5, 2.2, PINK); }
  if (hat) hat(); ctx.restore();
}
/** Hunched body, belly to the front. */
function body(ctx, col, hatch = 0.4) { const b = [-6.4, -4, -7, -8.4, -4.2, -13, 1.4, -14.6, 5, -12, 5, -7.4, 3.4, -3.6]; aFill(ctx, b, col, 1.6); aHatch(ctx, b, -2.4, 1.5, hatch); }
/** Ragged tunic over the body. */
function rags(ctx, col, lag = 0) { const r = [-6.8, -9, -4.2, -13, 1.4, -14.6, 5, -12, 5.2, -5, 3.4, -2.4, 1.4, -4.4, -0.8, -1.8 + lag * 0.3, -3, -4, -6 + lag * 0.4, -2, -7.4, -5]; aFill(ctx, r, col, 1.5); aHatch(ctx, r, -2.4, 1.5, 0.4); }
const STEP = (k) => { const g = gait(k); g.bob *= 1.15; return g; };

// GUTTER RAT: the swarm. A plum scarf and a kitchen knife.
function gutter(ctx, k) {
  const { isAtk, phase, isWalk } = k, { stride, bob, lag } = STEP(k), low = isWalk ? 1.4 : 0; // runs lower than it stands
  tail(ctx, -5.4, -5 + bob, lag); legs(ctx, stride * 1.2, FUR); ctx.save(); ctx.translate(isAtk ? Math.sin(phase * Math.PI) * 3 : 0, bob + low * 0.6);
  const b = isAtk ? blow(phase, 0.45, 0.9, -1.9, 0.5) : { a: 0.95 + stride * 0.3, slash: 0 };
  body(ctx, FUR); flat(ctx, [1, -12, 4.4, -11.4, 4.4, -7.4, 3, -4.4, 0.6, -5], TAN);
  head(ctx, 5.4, -15 + low, FUR, { rot: 0.1, open: isAtk ? 1.6 : 0 });
  aFill(ctx, [-3.4, -14.6, 5.6, -12.8, 5, -9.8, -0.4, -10.4, -4, -12], PLUM, 1.2); aFill(ctx, [-3, -13, -8 - lag, -13.4, -9.4 - lag * 1.4, -9.8, -5.6 - lag, -10.6, -3.4, -10.6], PLUM, 1.1);
  ctx.save(); ctx.translate(2.2, -9.6); ctx.rotate(b.a); aSlash(ctx, 15, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 5.4, 0, 2.2, FUR);
  ctx.save(); ctx.translate(5.4, 0); ctx.rotate(isAtk ? 0 : -0.3); aFill(ctx, [-1.8, -1, 2, -1, 2, 1, -1.8, 1], WOOD, 1); aFill(ctx, [2, -1.6, 9.6, -1.6, 11.6, 0.4, 9, 2, 2, 2], STEEL_L, 1.2); ctx.restore(); disc(ctx, 5.4, 0, 1.6, PINK, 1); ctx.restore();
  ctx.restore();
}
// DRAIN GUARD: the line soldier. A cooking pot on his head, a drain cover for a shield, a fence rail for a spear.
function guard(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = STEP(k), w = isAtk ? ease(phase, 0.25) : 0;
  const jab = isAtk ? (phase < 0.32 ? -4 * easeOutCubic(phase / 0.32) : phase < 0.52 ? mix(-4, 8, easeInCubic((phase - 0.32) / 0.2)) : mix(8, 0, easeOutCubic((phase - 0.52) / 0.48))) : 0;
  tail(ctx, -5.6, -5 + bob, lag); legs(ctx, stride, GREY); ctx.save(); ctx.translate(jab * 0.25, bob);
  const hx = -1.6 + jab, hy = -8.6, a = mix(0.32, -0.02, w); // carried low, points forward
  body(ctx, GREY); rags(ctx, PLUM, lag);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); aLimb(ctx, -9, 0, 17, 0, 1.5, TIN_D); aFill(ctx, [17, -1.2, 19, -3.2, 25, 0, 19, 3.2, 17, 1.2], TIN, 1.2); seg(ctx, 15.4, -2.8, 15.4, 2.8, 1.8, A_INK, 'butt'); ctx.restore();
  head(ctx, 5, -16, GREY, { hat: () => {
    seg(ctx, -5.4, -6.6, -13, -8.4 + lag * 0.3, 3.6, A_INK); seg(ctx, -5.4, -6.6, -12.8, -8.3 + lag * 0.3, 1.7, TIN_D); // pot handle
    const p = [-5.6, -4, -5.2, -11, 4.4, -11, 5.2, -3.8]; aFill(ctx, p, TIN, 1.5); aHatch(ctx, p, -1.4, 1.4, 0.45); aFill(ctx, [-6.4, -5.2, 6.2, -5, 6.2, -3, -6.4, -3.2], TIN_D, 1.1); disc(ctx, -4.4, -2.4, 2.6, GREY, 1.2); blob(ctx, -4.3, -2.2, 1.4, PINK);
  } });
  arm(ctx, -2.6, -11.4, -4.6, -8, hx, hy, 2.5, GREY, PINK);
  ctx.translate(6.6 - jab * 0.1, -7 + lag * 0.2); ctx.scale(0.86, 1); disc(ctx, 0, 0, 6.2, '#b9803c', 1.7); disc(ctx, 0, 0, 4.5, TIN_D, 0.8); for (const y of [-2.6, 0, 2.6]) { const h = Math.sqrt(14 - y * y) - 0.6; seg(ctx, -h, y, h, y, 1.5, '#1c1a1d', 'butt'); }
  ctx.restore();
}
// SLINGER: a pouch of glowcaps and a sling that hums round his head.
function slinger(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = STEP(k), R = 0.62, up = isAtk ? (phase < R ? easeOutCubic(cl(phase / 0.16)) : 1 - easeOutCubic(cl((phase - R - 0.1) / 0.26))) : 0;
  tail(ctx, -5.4, -5 + bob, lag); legs(ctx, stride, TAN); ctx.save(); ctx.translate(0, bob);
  body(ctx, TAN); rags(ctx, RAG, lag); seg(ctx, -4.4, -13, 4.4, -6.4, 2, LEATHER, 'butt');
  head(ctx, 5, -15.4, TAN, { rot: -0.12 * up, hat: () => { aFill(ctx, [-5.6, -1.4, -4.8, -4.4, 3.4, -5, 4.6, -3, -1, -2.6], PLUM, 1.2); aFill(ctx, [-5, -3.4, -10 - lag, -4, -9 - lag, -0.6, -5.4, -1.2], PLUM, 1.1); } });
  aFill(ctx, [-6.8, -8.4, -1.4, -8.4, -0.8, -3.6, -7.2, -3.4], LEATHER, 1.3); blob(ctx, -4, -8.8, 4, 'rgba(255, 223, 61, 0.25)'); for (const x of [-5.6, -2.8]) disc(ctx, x, -8.6, 1.9, GLOW, 1);
  const hx = mix(6.4, 1.6, up), hy = mix(-6 + lag * 0.3, -23, up);
  if (up > 0.4) { const q = Math.min(phase, R) * 26, L = 10, c = Math.cos(q), s = Math.sin(q); if (phase < R) { ctx.strokeStyle = 'rgba(23, 17, 10, 0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(hx, hy - 1, L, 3.4, 0, 0, TAU); ctx.stroke(); seg(ctx, hx, hy, hx + c * L, hy - 1 + s * 3.4, 1.4, A_INK); disc(ctx, hx + c * L, hy - 1 + s * 3.4, 2.2, GLOW, 1.1); } else seg(ctx, hx, hy, hx + 9, hy + 3, 1.3, A_INK); }
  else { seg(ctx, hx, hy, hx + 0.6 + lag, -1.6, 1.3, A_INK); disc(ctx, hx + 0.6 + lag, -2.4, 2.1, GLOW, 1.1); }
  arm(ctx, 2.6, -11.4, mix(5.6, 4.6, up), mix(-9, -17, up), hx, hy, 2.3, TAN, PINK);
  ctx.restore();
}
// DRAINPIPE THIEF: climbs bare walls. Black fur, a plum hood and cloak, a stolen dinner knife and fork.
function climber(ctx, k) {
  const { isAtk, phase } = k, { stride, bob, lag } = STEP(k);
  tail(ctx, -5.6, -5 + bob, lag, 1.05); legs(ctx, stride * 1.25, DARK); ctx.save(); ctx.translate(isAtk ? Math.sin(phase * Math.PI) * 4 : 0, bob + 0.8);
  const b = isAtk ? lowSwing(phase, 0.45, 2.2) : { a: 2.3 + stride * 0.35, slash: 0 }, c = isAtk ? blow((phase + 0.7) % 1, 0.5, 0.6, -1.8, 0.4) : { a: 0.7 - stride * 0.35, slash: 0 };
  const tool = (x, y, q, slash, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(q); aSlash(ctx, 15, -1, 0.2, slash); aLimb(ctx, 0, 0, 5, 0, 2.2, DARK); ctx.save(); ctx.translate(5, 0); f(); ctx.restore(); disc(ctx, 5, 0, 1.6, PINK, 1); ctx.restore(); };
  tool(-2.6, -10, b.a, b.slash, () => { seg(ctx, 0, 0, 7, 0, 3, A_INK); seg(ctx, 0, 0, 7, 0, 1.2, STEEL_L); for (const e of [-2, 0, 2]) { seg(ctx, 7, e, 11.4, e, 2.4, A_INK); } seg(ctx, 7, -2, 7, 2, 2.6, A_INK); for (const e of [-2, 0, 2]) seg(ctx, 7, e, 11.2, e, 0.9, STEEL_L); }); // the fork
  body(ctx, DARK);
  const cp = [2.4, -14.6, -3.4, -14.8, -8 - lag * 0.6, -9, -11.6 - lag * 1.4, -2.4, -7.6 - lag, -3.2, -5, -1.4, -2.4, -4.4, 1.6, -7]; aFill(ctx, cp, PLUM_D, 1.5); aHatch(ctx, cp, -4, 1.5, 0.4);
  head(ctx, 5.8, -14.4, DARK, { rot: 0.08, eye: GLOW, hat: () => { const h = [-6, 4, -7, -1.6, -5, -6, -0.4, -7.6, 3.6, -5.2, 2.6, -3, 0.4, -0.6, -0.6, 4.4]; aFill(ctx, h, PLUM, 1.4); aHatch(ctx, h, -2.6, 1.4, 0.4); for (const [x, y] of [[1, -7], [-4, -6.4]]) { disc(ctx, x, y, 2.9, DARK, 1.2); blob(ctx, x, y + 0.2, 1.6, PINK); } } });
  tool(2.6, -9.6, c.a, c.slash, () => { aFill(ctx, [1, -1.2, 9, -1.2, 11.4, 0.4, 8.6, 1.6, 1, 1.6], STEEL_L, 1.1); });
  ctx.restore();
}
// BELLOWS RAT: a fireplace bellows on his back, stuffed with glowcaps. He squeezes, everyone coughs.
function bellows(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = STEP(k), sq = isAtk ? (phase < 0.4 ? -easeOutCubic(phase / 0.4) * 0.5 : phase < 0.56 ? mix(-0.5, 1, easeInCubic((phase - 0.4) / 0.16)) : 1 - easeOutCubic((phase - 0.56) / 0.44)) : Math.sin(time * 2 + seed) * 0.1;
  tail(ctx, -5.6, -4.6 + bob, lag); legs(ctx, stride, FUR); ctx.save(); ctx.translate(0, bob);
  // the bellows: two boards with a pleated bag between them, mushrooms growing on the lid
  ctx.save(); ctx.translate(-8.4, -4.6); ctx.rotate(-0.2); const H = 13 - sq * 5.4, n = 4, L = [], Rr = [];
  for (let i = 0; i <= n * 2; i++) { const y = -1.6 - (H * i) / (n * 2), o = i % 2 ? 4.2 : 6.4; L.push(-o, y); Rr.unshift(o, y); }
  aFill(ctx, [...L, ...Rr], '#a34f45', 1.5); for (let i = 1; i < n; i++) { const y = -1.6 - (H * i) / n; seg(ctx, -6, y, 6, y, 0.9, A_INK, 'butt'); }
  aFill(ctx, [-7.4, 0.6, 7.4, 0.6, 7.4, -2, -7.4, -2], WOOD, 1.4); aFill(ctx, [-7.4, -H - 1, 7.4, -H - 1, 7.4, -H - 3.6, -7.4, -H - 3.6], WOOD, 1.4);
  glowcap(ctx, -3, -H - 3.4, 1); glowcap(ctx, 3.8, -H - 3.4, 0.72); ctx.restore();
  body(ctx, FUR); rags(ctx, PLUM, lag);
  head(ctx, 5, -15.4, FUR, { hat: () => { aFill(ctx, [0.4, -1, 6, -1, 9.4, 0.6, 9.6, 4.6, 3, 5.4, 0, 3], RAG, 1.2); seg(ctx, 0.6, 0.6, -5, -1.6, 1.6, RAG, 'butt'); } }); // a rag over his own nose
  const nx = 7.6 + sq * 1.4, ny = -8; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-4, -7); ctx.quadraticCurveTo(-1, -4.6, nx, ny); }, 2, '#a34f45'); aFill(ctx, [nx, ny - 1.8, nx + 6.4, ny - 3.2, nx + 6.4, ny + 2.8, nx, ny + 1.6], BRASS, 1.3);
  arm(ctx, -2, -11, 0, -6.6, nx + 0.6, ny + 1, 2.4, FUR, PINK);
  if (isAtk && phase > 0.44) spores(ctx, nx + 7, ny, (phase - 0.44) / 0.56, 1);
  ctx.restore();
}
// GNAWER: a big rat on all fours with a hunter's trap for a jaw. It eats gates.
function gnawer(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), c = isWalk ? Math.sin(phase * TAU) : 0, bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.6 : Math.sin(time * 2 + seed) * 0.3, bite = isAtk ? (phase < 0.36 ? easeOutCubic(phase / 0.36) : phase < 0.5 ? 1 - easeInCubic((phase - 0.36) / 0.14) : 0) : 0.12;
  const lunge = isAtk ? (phase < 0.36 ? -3 * easeOutCubic(phase / 0.36) : phase < 0.5 ? mix(-3, 5, (phase - 0.36) / 0.14) : 5 * (1 - easeOutCubic((phase - 0.5) / 0.5))) : 0;
  const leg = (x, sw, col) => { aLimb(ctx, x, -8 + bob, x + sw * 0.5 - 1, -4, 3, col); aLimb(ctx, x + sw * 0.5 - 1, -4, x + sw, -1.6 - Math.max(0, sw) * 0.3, 2.2, col); aFill(ctx, [x + sw - 2, 0, x + sw + 4.8, 0, x + sw + 3.4, -2, x + sw - 1.4, -2.4], PINK, 1.1); };
  ctx.save(); ctx.translate(lunge * 0.4, 0); leg(-9, -c * 6, '#6d533c'); leg(8, c * 6, '#6d533c'); ctx.translate(lunge * 0.6, 0);
  ctx.save(); ctx.translate(0, bob); tail(ctx, -14, -9, lag * 1.6, 1.15, 2.3);
  const b = [-15.4, -7, -15.6, -12, -11, -17.4, -3, -18.4, 6, -15.6, 12, -14.6, 12.6, -8, 8, -4.6, -2, -5.4, -11, -4]; aFill(ctx, b, FUR, 1.8); aHatch(ctx, b, -6, 1.7, 0.4);
  aFill(ctx, [-6.4, -18, 1.4, -17.4, 2.4, -4.8, -5, -4.8], PLUM, 1.3); seg(ctx, -5.8, -10.6, 2, -10.4, 1.6, BRASS, 'butt');
  // head: the trap's two toothed bars around the snout
  ctx.save(); ctx.translate(12.6, -13); ctx.rotate(-bite * 0.3 + 0.08); disc(ctx, 0.6, -6.6, 3.4, FUR, 1.4);
  ctx.save(); ctx.rotate(bite * 0.75); aFill(ctx, [-1, 2, 12, 3, 12.6, 5.4, -1, 6.4], TIN_D, 1.4); for (const x of [3, 6.4, 9.8]) aFill(ctx, [x - 1.6, 3.2, x, -0.4, x + 1.6, 3.2], TIN, 0.9); ctx.restore();
  const h = [-6, 1, -5, -5, 0, -7, 5, -5, 12, -0.8, 12, 1.8, 4, 3, -4, 4]; aFill(ctx, h, FUR, 1.6); aHatch(ctx, h, -1.4, 1.5, 0.4); disc(ctx, 12.4, -0.4, 1.7, PINK, 1.1);
  aFill(ctx, [-1, 0.6, 12.4, 1.2, 12.4, 3.2, -1, 3.4], TIN, 1.3); for (const x of [2.4, 5.8, 9.2]) aFill(ctx, [x - 1.6, 2.8, x, 6.4, x + 1.6, 2.8], TIN, 0.9); disc(ctx, -0.6, 2.8, 2.2, BRASS, 1.1);
  ctx.fillStyle = A_INK; ctx.fillRect(3, -3.6, 2.2, 2.2); disc(ctx, -3.6, -6.4, 4.2, FUR, 1.5); blob(ctx, -3.4, -6, 2.5, PINK); ctx.restore(); ctx.restore();
  leg(-12, c * 6, FUR); leg(5, -c * 6, FUR); ctx.restore();
}
// ------------------------------------------------------------------ the glider
/** Rat and bedsheet around (0, 0), his paws on the bar. o: { time, flap, legs: 0 trailing..1 down to land } */
function gliderBody(ctx, { time = 0, flap = 0, land = 0, pod = true }) {
  const w = Math.sin(time * 6) * 1.1 + flap * 3, u = Math.sin(time * 6 + 1.2) * 1.2;
  // far half of the sheet, then the rat, then the near half
  ctx.save(); ctx.translate(0, -8);
  aFill(ctx, [15, -14, -2, -24 - w, -27, -20 - w * 1.4, -22, -16 - w, -24, -11 + u, -12, -12], '#d6cbb0', 1.6);
  seg(ctx, 15, -14, -24, -11 + u, 3.4, A_INK); seg(ctx, 15, -14, -24, -11 + u, 1.5, WOOD);
  ctx.restore(); for (const x of [10, -8]) seg(ctx, x, -19, 3, -7, 1.1, A_INK, 'butt'); seg(ctx, -1, -7, 7, -7, 3.4, A_INK); seg(ctx, -1, -7, 7, -7, 1.5, WOOD); // the bar he hangs from
  ctx.save(); ctx.translate(0, 7); ctx.rotate(mix(0.8, 0.1, land));
  tail(ctx, -2, 6, Math.sin(time * 5) * 1.6, 1.1); for (const e of [-1, 1]) { const q = Math.sin(time * 9 + e) * 1.2; aLimb(ctx, e * 1.6, 7, e * 1.8 + q * 0.5, 12, 2.4, GREY); aFill(ctx, [e * 1.8 - 2.2 + q * 0.5, 14, e * 1.8 + 4.6 + q * 0.5, 14, e * 1.8 + 3.4 + q * 0.5, 11.8, e * 1.8 - 1.4 + q * 0.5, 11.6], PINK, 1.1); }
  ctx.translate(0, 13); body(ctx, GREY); rags(ctx, PLUM, Math.sin(time * 8)); ctx.restore();
  if (pod) { ctx.save(); ctx.translate(2, 13); ctx.rotate(Math.sin(time * 4) * 0.12); seg(ctx, 0, -6, 0, 0, 1.1, A_INK); glowcap(ctx, 0, 7, 0.86); ctx.restore(); }
  head(ctx, 7.6, 1, GREY, { rot: 0.06, hat: () => { disc(ctx, 3.8, -1.6, 2.3, BRASS, 1); blob(ctx, 4, -1.6, 1.2, '#cfe6e4'); seg(ctx, 1.6, -2, -5, -2.6, 1.4, A_INK, 'butt'); } });
  arm(ctx, 0.6, 5, -2.4, -0.6, 0.6, -7, 2.3, GREY, PINK);
  ctx.save(); ctx.translate(0, -8);
  const near = [15, -14, -2, -13, -25, -10 + u, -20, -5 + w, -25, 1 + w * 1.6, -6, -1 + w * 1.2, 4, 0 + w, 10, -8]; aFill(ctx, near, SHEET, 1.8); aHatch(ctx, near, -12, 1.8, 0.25);
  aFill(ctx, [-13, -9, -6, -9.4, -5.4, -3.6 + w * 0.6, -12.4, -3.4 + w * 0.8], PLUM, 1.1); for (const [x, y] of [[-10, -10], [-6.2, -7], [-9, -2.6]]) seg(ctx, x - 1.4, y, x + 1.4, y, 0.8, A_INK, 'butt'); // a patch and its stitches
  aFill(ctx, [2, -11.4, 7, -11.6, 6, -6, 2.6, -5.4], RAG, 1); ctx.restore();
}
/** Live drawing of a glider h px above its ground point; the shadow stays down there. */
export function drawRatGlider(ctx, x, y, { h = 40, facing = 1, scale = 1, pitch = 0, time = 0, flap = 0, land = 0, pod = true } = {}) {
  const q = Math.max(0.5, 1 - h / 150); ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = `rgba(23, 17, 10, ${0.38 * q})`; ctx.beginPath(); ctx.ellipse(x, y + 1, 20 * scale * q, 5 * scale * q, 0, 0, TAU); ctx.fill();
  ctx.translate(x, y - h - 18 * scale); ctx.scale(facing * scale, scale); ctx.rotate(pitch); gliderBody(ctx, { time, flap, land, pod }); ctx.restore();
}
function glider(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeInCubic(cl(d / 0.55)), t = time + (isWalk || isAtk ? phase : 0);
  ctx.save(); ctx.translate(0, mix(-34 + Math.sin(t * TAU) * 1.4, -12, f)); ctx.rotate(d ? 0.7 * Math.sin(cl(d / 0.55) * Math.PI) - 0.1 * f : isWalk ? 0.08 : 0);
  gliderBody(ctx, { time: t, flap: isAtk ? Math.sin(phase * Math.PI) : 0, pod: !d && !(isAtk && phase > 0.5) }); ctx.restore();
  if (isAtk && phase > 0.5) { const q = (phase - 0.5) / 0.3; if (q < 1) glowcap(ctx, 2, mix(-16, -1, q * q), 0.86); else spores(ctx, 0, -4, (q - 1) / 0.67, 0.7, -Math.PI / 2); }
}

// ------------------------------------------------------------------ the big one
// THE TANGLE: dozens of rats knotted together by their tails, rolling along as one angry hill, and one crown to fight over.
function tangle(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, d = k.state === 'death' ? phase : 0, f = easeOutCubic(cl(d / 0.6)), T = time * 5 + (isWalk || isAtk ? phase * TAU : 0), W = (i) => Math.sin(T + i * 1.9);
  const surge = isAtk ? (phase < 0.36 ? -easeOutCubic(phase / 0.36) : phase < 0.52 ? mix(-1, 1, easeInCubic((phase - 0.36) / 0.16)) : 1 - easeOutCubic((phase - 0.52) / 0.48)) : 0, roll = isWalk ? Math.sin(phase * TAU) * 0.05 : 0;
  // feet scurrying under the hem
  for (let i = 0; i < 6; i++) { const s = isWalk ? Math.sin(phase * TAU * 2 + i * 2.1) * 3 : 0, x = -17 + i * 6.8 + s; aFill(ctx, [x - 2.6, 0, x + 4.6, 0, x + 3, -2.4, x - 1.6, -3], PINK, 1.1); }
  if (d < 0.9) tail(ctx, -19, -6, W(0) * 1.4, 0.9, 2.1);
  ctx.save(); ctx.scale(1 + f * 0.35, 1 - f * 0.72); ctx.rotate(roll + surge * 0.16); ctx.translate(surge * 4, isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : 0);
  const face = (x, y, s, fur, flip, i, o = {}) => { ctx.save(); ctx.translate(x + W(i) * 0.7, y + W(i + 2) * 0.8); ctx.scale(flip, 1); head(ctx, 0, 0, fur, { s, rot: W(i + 1) * 0.09 + (o.rot || 0), open: Math.max(0, W(i + 3)) * 1.6 + Math.max(0, surge) * 1.6, eye: GLOW, ...o }); ctx.restore(); };
  const lump = (p, c, m) => { aFill(ctx, p, c, 1.8); aHatch(ctx, p, m, 1.8, 0.4); };
  face(-15, -21, 1, DARK, -1, 5, { rot: -0.15 });
  lump([-21, -3, -22, -14, -17, -25, -8, -32, 2, -33, 4, -4], DARK, -10); // three backs: black, grey, brown
  face(9, -32, 0.98, TAN, 1, 4, { rot: -0.3 });
  lump([-10, -22, -6, -34, 3, -39, 12, -34, 17, -24, 14, -12, -6, -12], GREY, -1);
  // the knot of tails, tied across the back
  for (const [a, b, c, e, g, h2] of [[-15, -24, -4, -14, 8, -24], [-16, -14, 0, -30, 13, -15], [-4, -33, 6, -20, -7, -10]]) inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(c, e + W(1), g, h2); }, 2, PINK);
  lump([-18, -2, -16, -12, -7, -18, 4, -18, 15, -20, 22, -11, 21, -2], FUR, -4);
  aFill(ctx, [-6, -18, 1, -18.4, 3, -8, -1, -9.6, -4, -7.6], PLUM, 1.2); aFill(ctx, [11, -33.6, 16, -26, 12, -24.6, 9, -27.4], PLUM_D, 1.1);
  disc(ctx, -1.4, -21.6, 3, PINK, 1.5); inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(-1.4, -21.6, 5, 0.4, 3.4); }, 1.6, PINK);
  face(17, -12, 1.2, FUR, 1, 1); face(-11, -9, 1.02, GREY, -1, 2, { rot: 0.1 }); face(6, -8, 0.95, TAN, 1, 3, { rot: 0.16 });
  face(-1, -41, 1.08, FUR, 1, 0, { rot: -0.08, hat: () => { aFill(ctx, [-3.6, -7.4, -5, -14, -1.6, -11.4, 0.8, -15.6, 3, -11, 6.4, -13, 5, -6.4], BRASS, 1.3); disc(ctx, 1, -8.6, 1.1, GLOW, 0.7); } }); // the crown
  ctx.restore();
  if (d > 0.25) { const q = cl((d - 0.25) / 0.75); for (const [e, y, s] of [[1, 1, 0.8], [-1, 2, 0.75], [1, -3, 0.65], [-1, -4, 0.7]]) { const x = e * (12 + q * (30 + s * 14)); ctx.save(); ctx.globalAlpha *= 1 - cl((q - 0.7) / 0.3); ctx.translate(x, y); ctx.scale(e * s, s); const st = Math.sin(q * 30 + s * 9); tail(ctx, -5, -5, st); legs(ctx, st, s > 0.72 ? FUR : GREY); body(ctx, s > 0.72 ? FUR : GREY); head(ctx, 5.4, -13, s > 0.72 ? FUR : GREY, { rot: 0.1 }); ctx.restore(); } } // the survivors run
}

// ------------------------------------------------------------------ the warlord
// MORLO THE PIPER: tall, thin, in a dead mayor's coat, with a crown of forks and a long brass pipe. When he plays, they run.
function piper(ctx, k) {
  const { isAtk, phase, time, seed, isWalk } = k, { stride, bob, lag } = gait(k), play = isAtk ? 0 : 1, fing = Math.sin(time * 9 + seed);
  tail(ctx, -5, -6 + bob, lag * 1.3, 1.25, 1.9);
  for (const e of [-1, 1]) { const fx = e * 3 - e * stride * 5.6, fy = -Math.max(0, e * -stride) * 2.4; aLimb(ctx, e * 1.8 - 0.6, -9, fx - 1.4, fy - 2, 2.4, DARK); aFill(ctx, [fx - 3, fy, fx + 5.4, fy, fx + 3.8, fy - 2.2, fx - 1.8, fy - 2.8], PINK, 1.2); }
  ctx.save(); ctx.translate(0, bob);
  // long coat, open at the front, two ragged tails
  const c = [-4.6, -19, -1, -21.6, 3.8, -20.6, 5.4, -17, 4.4, -10.6, 6.4 + lag * 0.3, -4, 2, -5.4, 0, -8.6, -3, -2.4 + lag * 0.3, -6.6 - lag * 0.6, -4.4, -11 - lag * 1.4, -1.6, -7.4, -10.6]; aFill(ctx, c, PLUM, 1.7); aHatch(ctx, c, -3, 1.6, 0.4);
  flat(ctx, [1.4, -20, 4, -19, 4.4, -15.6, 3.4, -10.4, 1.2, -9.4, 0.6, -15], RAG); for (const y of [-17, -13.6, -10.6]) blob(ctx, 0.2, y, 0.9, BRASS); aFill(ctx, [-7, -9, -4, -9.6, -3.6, -6.4, -6.8, -5.8], RAG, 0.9);
  aFill(ctx, [-6, -17.6, -5.4, -24.4, -1.6, -21.6, 4.6, -20.4, 5.6, -17.8, 0, -17.2], PLUM_D, 1.3); // collar
  const b = isAtk ? blow(phase, 0.5, 0.55, -2.1, 0.45) : null;
  const crown = () => { for (const [x, a] of [[-4.2, -0.42], [-0.6, -0.06], [3, 0.3]]) { ctx.save(); ctx.translate(x, -6); ctx.rotate(a); aFill(ctx, [-0.7, 1, -0.7, -2.6, -2.3, -4.4, -2.3, -9.4, -1, -9.4, -1, -5.4, 1, -5.4, 1, -9.4, 2.3, -9.4, 2.3, -4.4, 0.7, -2.6, 0.7, 1], STEEL_L, 1.1); ctx.restore(); } aFill(ctx, [-5.8, -4, 4.4, -5, 4.6, -7.4, -6, -6.6], BRASS, 1.2); };
  head(ctx, 4.2, -25, DARK, { rot: play ? 0.12 : 0, eye: GLOW, hat: crown });
  const pipe = () => { aLimb(ctx, 0, 0, 17, 0, 1.6, BRASS); aFill(ctx, [16, -1.6, 21, -4, 21, 4, 16, 1.6], BRASS, 1.3); for (const x of [5, 8, 11]) blob(ctx, x, 0, 0.8, A_INK); };
  if (play) {
    const px = 14.4, py = -23; ctx.save(); ctx.translate(px, py); ctx.rotate(0.62 + fing * 0.02); pipe(); ctx.restore();
    arm(ctx, -2.6, -18, 3, -13, px + 3.6, py + 3.4 + fing * 0.4, 2.3, PLUM, PINK); arm(ctx, 3, -18, 8, -13.6, px + 8, py + 6.4 - fing * 0.4, 2.3, PLUM, PINK);
    for (const o of [0, 0.5]) { const q = (time * 0.8 + o) % 1; ctx.strokeStyle = `rgba(217, 165, 32, ${(0.9 * (1 - q)).toFixed(2)})`; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(px + 15, py + 11, 4 + q * 9, -0.5, 1.4); ctx.stroke(); }
  } else {
    ctx.save(); ctx.translate(2.4, -17.4); ctx.rotate(b.a); aSlash(ctx, 24, -1, 0.2, b.slash); aLimb(ctx, 0, 0, 6.4, 0, 2.4, PLUM); ctx.save(); ctx.translate(5, 0); pipe(); ctx.restore(); disc(ctx, 6.6, 0, 1.8, PINK, 1.1); ctx.restore();
    arm(ctx, -3, -18, -7, -14, -6, -9.6, 2.3, PLUM, PINK);
  }
  ctx.restore();
}

const falls = (paint) => (ctx, k) => { fallen = k.state === 'death' ? easeOutCubic(cl(k.phase / 0.5)) : 0; paint(ctx, k); fallen = 0; };
const reg = (id, def) => registerWoodcutUnit(id, { meta: RAT_UNIT_TYPES[id], wide: true, shadow: [8, 3.8], ...def, paint: def.customDeath ? def.paint : falls(def.paint) });
reg('rat_gutter', { paint: gutter, reach: [17, -8] });
reg('rat_guard', { paint: guard, reach: [30, -9] });
reg('rat_slinger', { paint: slinger, ranged: true });
reg('rat_climber', { paint: climber, reach: [18, -8] });
reg('rat_bellows', { paint: bellows, ranged: true });
reg('rat_gnawer', { paint: gnawer, shadow: [16, 4.6], reach: [27, -9] });
reg('rat_glider', { paint: glider, shadow: [17, 4.6], ranged: true, customDeath: true });
reg('rat_tangle', { paint: tangle, heavy: true, shadow: [22, 6.4], reach: [30, -10], customDeath: true });
reg('rat_piper', { paint: piper, reach: [22, -10] });
