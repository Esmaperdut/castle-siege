// js/lilyLordsArt.js
// The Lily Kingdom's three warlords in person, on the same small bodies and in the same colours as their people (js/lilyArt.js).
import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { mix, disc, gait, arm } from './leanKit.js';
import { lily } from './lilyArt.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';

const { TAU, A_INK, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, inkCurve, hBoots, SKIN, STEEL, STEEL_L } = WOODCUT_KIT;
const RED = '#b03328', RED_D = '#7f2119', CREAM = '#f5eedb', GOLD = '#e0b13c', TEAL = '#1f7f86', WHITE = '#f7f4ea', SHADE = '#d3cfbf', HAIR = '#e2b552', LEATHER = '#6b4a2a', WOOD_L = '#8a6236';
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
// (a lance drawn back, and thrust)
const jab = (p, hit) => { const w = hit * 0.6; return p < w ? -easeOutCubic(p / w) * 0.45 : p < hit + 0.05 ? mix(-0.45, 1, easeInCubic((p - w) / (hit + 0.05 - w))) : mix(1, 0, easeOutCubic((p - hit - 0.05) / (0.95 - hit))); };

// DUKE VALMONT: sixty, and still the first through the gap. No helmet, he would have to take it off to greet you: a duke's cap with
// one enormous plume, a white moustache, a cloak that never catches up with him, and the biggest horse in the kingdom.
function valmont(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), low = isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.2) : 0, w = Math.sin(time * 2.6 + seed), can = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.8 : isAtk ? -low * 2 : w * 0.4, H = '#efe9da', HD = '#cfc7b2', fly = low + (isWalk ? 0.35 : 0);
  ctx.save(); ctx.rotate(-low * 0.05);
  for (const [hx, sg, n] of [[-11, 1, 0], [10, -1, 0], [-7, 1, 1], [13.6, -1, 1]]) { const sw = can * sg * 8 * (n ? 1 : 0.8) + low * (hx < 0 ? -11 : 11) * (n ? 1 : 0.75), up = isWalk ? Math.max(0, Math.cos(phase * TAU) * sg) * 3.4 : low * 3; aLimb(ctx, hx, -13 + bob, hx + sw * 0.55, -7.4 - up * 0.6, 4, n ? H : HD); aLimb(ctx, hx + sw * 0.55, -7.4 - up * 0.6, hx + sw, -2.6 - up, 3.2, n ? H : HD); aFill(ctx, [hx + sw - 3, -4 - up, hx + sw + 2.6, -4 - up, hx + sw + 3.8, 0.4 - up, hx + sw - 3.4, 0.4 - up], '#4b3a29', 1); }
  ctx.translate(0, bob);
  aFill(ctx, [-14, -23, -20 - lag - fly * 4, -22, -29 - lag * 1.6 - fly * 8, -14 + w, -23 - lag - fly * 4, -13, -27 - fly * 6, -7 + can, -14, -14], '#d8cfb6', 1.5); // tail
  aFill(ctx, [7.6, -22, 13.6, -38, 21.4, -35.4, 19, -15], RED, 1.8);
  ctx.save(); ctx.translate(18.4, -36); ctx.rotate(0.42 - low * 0.28 + (isWalk ? lag * 0.06 : 0)); aFill(ctx, [-3, -5, -1.6, -10.6, 1.4, -5.6], H, 1.2); aFill(ctx, [-4.4, -4, 2.2, -5.6, 12.8, -2.4, 14.4, 1.4, 12.2, 4, 3.2, 5, -4, 4.4], H, 1.7); aFill(ctx, [-1, -5, 8.6, -3.6, 9.4, -0.4, 3, -0.6, -0.6, -1.8], GOLD, 1.1); ctx.fillStyle = A_INK; ctx.fillRect(3.4, -0.4, 1.8, 1.8); seg(ctx, 8.8, -2.8, 8.2, 4.4, 1.5, GOLD, 'butt'); aFill(ctx, [-1, -5.4, -4 - lag - fly * 3, -14, -9 - lag * 1.4 - fly * 5, -13, -5 - fly * 3, -7.4, -2.6, -4], CREAM, 1.2); ctx.restore();
  const hem = [17.4, -9, 13, -5.6, 9, -9, 5, -5.6, 1, -9, -3, -5.6, -7, -9, -11, -5.6, -15, -9, -18 - fly * 3, -6.6]; aFill(ctx, [-16, -22, -11, -25.4, 12, -25.4, 18, -20, ...hem], RED, 1.8); aHatch(ctx, [-16, -22, -11, -25.4, -5, -25.4, -5, -7, -17, -7.4], -6, 1.7, 0.4);
  aFill(ctx, [-16.6, -12.8, 17.6, -12.8, 17.4, -10.2, -17, -10.2], GOLD, 1); lily(ctx, -10, -18, 4, GOLD, 0.8); lily(ctx, 11.4, -18, 4, GOLD, 0.8);
  // he
  aFill(ctx, [-2, -40, -8 - lag - fly * 4, -37 - fly * 2, -19 - lag * 1.6 - fly * 15, -27 - fly * 6 + w, -15 - fly * 12, -23 - fly * 3, -20 - fly * 16, -17 - fly * 4 + w, -10 - fly * 5, -19, -5, -26], RED, 1.6); flat(ctx, [-6 - fly * 3, -35, -17 - fly * 13, -25.4 - fly * 5, -14 - fly * 11, -23.6 - fly * 3, -8, -27], RED_D);
  aLimb(ctx, 1, -25, 5.4, -17, 3.6, STEEL_L); aFill(ctx, [3.4, -16.4, 7.4, -16.4, 10.4, -13.4, 3.6, -13], STEEL, 1.2);
  const t = [-5.2, -38.6, -3.4, -41, 3.8, -41, 5.8, -38.4, 4.8, -26, -4.8, -26]; aFill(ctx, t, STEEL_L, 1.7); aHatch(ctx, t, -2, 1.5, 0.4); lily(ctx, 1, -35, 3.2, GOLD, 0.6); aFill(ctx, [-5.2, -30, 5.2, -30, 5.2, -27.8, -5.2, -27.8], GOLD, 1); aFill(ctx, [-3.8, -42, 4.8, -42, 6.2, -39.2, 1, -38, -4.6, -39.4], CREAM, 1.1);
  ctx.save(); ctx.translate(0.8, -46.6);
  aFill(ctx, [-3.4, -3.4, -6.2, -1, -7, 3.4, -4.6, 5.2, -2, 3.6], '#ece7da', 1.2);
  aFill(ctx, [-4.4, -2, -3, -5, 3.8, -5, 5.2, -0.8, 6.8, 1.6, 5.4, 2.6, 4.8, 5, -1.6, 5.2, -4.4, 2.6], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(2.8, -1.2, 1.5, 2); seg(ctx, 1.8, -2.8, 5, -2.4, 1.2, '#ece7da', 'butt');
  aFill(ctx, [2, 4.6, 5.2, 4.2, 4.4, 9.6], '#f2eee2', 1); aFill(ctx, [0.6, 2.6, 5.6, 2, 9.4, -0.8, 8.4, 3, 4.6, 4.2, 0.2, 4.4], '#f2eee2', 1.1);
  const p = lag * 1.2 + w * 0.6, q = fly * 6, d = fly * 5;
  aFill(ctx, [-3, -7, -6.6 - q, -15 + d, -13 - p - q, -20.6 + d, -21 - p * 1.4 - q, -21 + d, -27 - p * 1.8 - q, -15.4 + d, -26 - p * 1.6 - q, -10.6 + d, -21.6 - p - q, -14 + d, -17.4 - p - q, -11.4 + d, -14 - p, -14 + d, -10, -9.4 + d * 0.5, -5, -4.8], CREAM, 1.5);
  aFill(ctx, [-6.2, -4.2, -7.6, -8.4, -2.4, -11, 4.4, -9.6, 6.8, -4.6], RED, 1.5); aFill(ctx, [-6.4, -3, -6.6, -6.6, -4.4, -5.4, -2.8, -8, -0.6, -5.6, 1.4, -8.2, 3, -5.6, 5.6, -7.4, 6.6, -3.4], GOLD, 1.1); ctx.restore();
  // his lance: twice as thick as anybody else's
  const hx = 7.4, hy = -30.6; ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(-1.05, 0.05, low)); aLimb(ctx, -13, 0, 34, 0, 3.2, CREAM); for (let i = 0; i < 6; i++) flat(ctx, [6 + i * 5, -1.6, 8.6 + i * 5, -1.6, 9.8 + i * 5, 1.6, 7.2 + i * 5, 1.6], RED); aFill(ctx, [2, -2, 4.4, -5.4, 5.4, 0, 4.4, 5.4, 2, 2], GOLD, 1.2); aFill(ctx, [34, -2.6, 42, 0, 34, 2.6], STEEL_L, 1.3); ctx.restore();
  arm(ctx, -2.8, -37.6, 0.4, -31.6, hx, hy, 3.1, STEEL_L, STEEL); disc(ctx, -2.8, -38, 3, STEEL, 1.2);
  ctx.restore();
}

// JEHANNE THE SHEPHERDESS: a farmer's daughter in armour that was made for somebody else. She has the biggest banner on the field,
// and she is always the first one up the ladder.
function jehanne(ctx, k) {
  const { isAtk, phase, time, seed } = k, { stride, bob, lag } = gait(k), w = Math.sin(time * 2.4 + seed), w2 = Math.sin(time * 2.4 + seed - 1.2), c = isAtk ? Math.sin(Math.min(1, phase / 0.8) * Math.PI) : 0;
  hBoots(ctx, stride, '#8d949b'); ctx.save(); ctx.translate(0, bob - 3.4);
  // the banner, behind her: tall pole, white silk, a red edge and one great lily
  const px = -5.4, top = -66 - c * 5; aLimb(ctx, px, -2, px, top, 1.7, WOOD_L); aFill(ctx, [px - 2.4, top, px, top - 7, px + 2.4, top], GOLD, 1.2);
  const fl = (a, b) => [px, top + 2 + a, px - 12, top + 1 + w * 1.4 + a, px - 24, top + 4 + w2 * 1.8 + a, px - 37 + a, top + 1.4 + w * 2 + a * 1.6, px - 29, top + 12 + w * 1.6, px - 36 + a, top + 23.4 + w2 * 2 - b * 1.6, px - 24, top + 22.6 + w2 * 1.8 - b, px - 12, top + 21.6 + w * 1.4 - b, px, top + 22.6 - b]; aFill(ctx, fl(0, 0), RED, 1.7); flat(ctx, fl(2.6, 2.6), WHITE); lily(ctx, px - 14.4, top + 11.6 + w, 7, GOLD, 1);
  // a long tabard over plate
  const t = [-4.8, -17.8, -3.2, -20.4, 3.6, -20.4, 5.2, -17.6, 5.9 + lag * 0.3, -0.4, 2.6, -1.8, 0.4, 0.4, -2.4, -1.8, -6.1 + lag * 0.3, 0]; aFill(ctx, t, WHITE, 1.6); aHatch(ctx, t, -2.2, 1.5, 0.4); lily(ctx, 0.8, -14.6, 3, GOLD, 0.7); aFill(ctx, [-5, -11.4, 5.2, -11.4, 5.4, -9.2, -5.2, -9.2], LEATHER, 1);
  arm(ctx, -3.4, -18.2, -7.4, -16.4 - c * 2, px + 0.2, -21.4 - c * 5, 2.6, STEEL_L, STEEL); disc(ctx, -3.4, -18.6, 2.7, STEEL_L, 1.2);
  ctx.save(); ctx.translate(0.6, -26);
  aFill(ctx, [-4.4, -2, -3, -5, 3.8, -5, 5.2, -0.8, 6.8, 1.5, 5.4, 2.5, 4.8, 5, -1.6, 5.2, -4.4, 2.6], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(2.8, -1.3, 1.5, 2.2); seg(ctx, 1.8, -2.8, 5, -2.2, 1.2, '#54311c', 'butt'); seg(ctx, 3.4, 3, 5.6, 3, 1, A_INK, 'butt');
  aFill(ctx, [-5, 4.6, -6.6 - lag * 0.4, 1, -6, -4.6, -2.8, -8.2, 3.2, -8, 6, -4.6, 5.4, -2.6, 2, -4, -0.6, -3.6, -1.6, 0.4, -1.2, 4.4], '#6e4426', 1.5); ctx.restore(); // cropped at the ear with sheep shears
  aFill(ctx, [-4.2, -21.4, 5, -21.2, 4.4, -18.2, 0.4, -17.2, -4, -18.6], RED, 1.1); aFill(ctx, [-3.4, -20, -9 - lag - w * 0.6, -18, -13 - lag * 1.6 - w, -13.6, -8 - lag, -14.6, -3, -17.4], RED, 1.1); // the peasants' scarf
  // a plain sword, pointing the way
  const a = isAtk ? mix(-1.5, 0.1, Math.min(1, Math.max(0, (phase - 0.25) / 0.3))) : -0.5 + stride * 0.06, hx = 10, hy = isAtk ? mix(-22, -16, phase) : -16.4 + lag * 0.3; ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); aFill(ctx, [1.4, -1.8, 14, -1.5, 17.6, 0, 14, 1.5, 1.4, 1.8], STEEL_L, 1.3); aFill(ctx, [0, -4.2, 1.8, -4.2, 1.8, 4.2, 0, 4.2], GOLD, 1); ctx.restore(); arm(ctx, 3.8, -18.2, 7, -14.4, hx, hy, 2.6, STEEL_L, STEEL); disc(ctx, 4, -18.4, 2.8, STEEL_L, 1.2);
  ctx.restore();
}

// SIR PERRIN SKYLARK: bareheaded, so that you can see him. His winged horse has a peacock's tail, and he had that done himself.
function feather(ctx, x0, y0, x1, y1, r, bend) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - bend; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); }, 1.9, TEAL);
  const a = Math.atan2(y1 - my, x1 - mx); ctx.save(); ctx.translate(x1, y1); ctx.rotate(a); aFill(ctx, [-r * 1.5, 0, -r * 0.5, -r, r * 0.8, -r * 0.75, r * 1.5, 0, r * 0.8, r * 0.75, -r * 0.5, r], TEAL, 1.2); disc(ctx, r * 0.2, 0, r * 0.52, GOLD, 0.8); disc(ctx, r * 0.35, 0, r * 0.22, '#23306b', 0); ctx.restore();
}
function flyWing(ctx, x, y, side, w, L, [col, tip, line]) {
  const span = L * (1 - 0.24 * w.fold), W = 0.42;
  const P = (px, s) => { const i = Math.min(s, W) * span, o = Math.max(0, s - W) * span, z = i * Math.sin(w.a) + o * Math.sin(w.b), out = i * Math.cos(w.a) + o * Math.cos(w.b); return [x + px - s * s * (9 + 12 * w.fold), y - z + side * out * 0.52]; };
  const lead = [[5, 0], [8, 0.2], [9, W], [7.4, 0.66], [3, 0.86], [-3, 1]], feat = [[-12, 0.99], [-19, 0.8], [-21, 0.58], [-19, 0.36], [-15.4, 0.15]], edge = [];
  feat.forEach(([f, q], i) => { edge.push(...P(f, q)); if (i < 4) edge.push(...P(f * 0.74, (q + feat[i + 1][1]) / 2)); });
  aFill(ctx, [...lead.flatMap(([f, q]) => P(f, q)), ...edge, ...P(-8, 0)], col, 1.7);
  flat(ctx, [...P(-7, 0.12), ...feat.slice(0, 4).reverse().flatMap(([f, q]) => P(f * 0.62, q)), ...feat.slice(0, 4).flatMap(([f, q], i) => [...P(f * 0.88, q), ...(i < 3 ? P(f * 0.68, (q + feat[i + 1][1]) / 2) : [])])], tip);
  for (const [f, q] of feat.slice(0, 4)) seg(ctx, ...P(f * 0.3, q * 0.94), ...P(f * 0.82, q), 1, line, 'butt');
}
export function perrin(ctx, k) {
  const { isAtk, phase, isWalk, time, seed } = k, { lag } = gait(k), A = k.air, W = A ? A.w : k.wings, can = isWalk && !A ? Math.sin(phase * TAU) : 0, j = isAtk ? jab(phase, 0.5) : 0, low = isAtk ? Math.min(1, phase / 0.3, (1 - phase) / 0.2) : 0, w = Math.sin(time * 2 + seed);
  const bob = A ? -A.w.lift * 2.4 : isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.6 : w * 0.4, GW = [GOLD, '#c08f2a', '#8d6418'], GF = ['#c79a35', '#9d7422', '#745213'], X0 = -13, Y0 = -19 + bob;
  // the tail: a train in the air, half open when he trots, a whole fan when he stands and is looked at
  const show = A ? 0 : isWalk ? 0.45 : 1; for (let i = 0; i < 6; i++) { const u = i / 5, a = mix(Math.PI * (0.97 + (u - 0.5) * 0.16), Math.PI * (0.98 + u * 0.5), show), l = mix(30 + (i % 2) * 7, 27, show); feather(ctx, X0, Y0, X0 + Math.cos(a) * l - lag, Y0 + Math.sin(a) * l + w * (1 - show) + can, 4, mix(2, 4, show)); }
  ctx.save(); ctx.translate(j * 4, 0); if (A) ctx.rotate(A.pitch || 0);
  ctx.save(); ctx.translate(0, bob);
  if (W) flyWing(ctx, -3, -23, -1, W, 42, GF); else aFill(ctx, [4, -22, 1, -33, -6, -43, -15, -49, -13.6, -43, -21, -43, -18, -37.4, -24, -35.4, -14, -25, -6, -20.6], GF[0], 1.6);
  for (const [hx, sg, n] of [[-9.6, 1, 0], [9, -1, 0], [-6, 1, 1], [12, -1, 1]]) { if (A) { const e = A.w.lift * (hx < 0 ? 1.4 : -1.4), kx = hx < 0 ? hx - 4 : hx + 5, fx = hx < 0 ? hx - 8 : hx + 3; aLimb(ctx, hx, -12, kx, -9, 3, n ? WHITE : SHADE); aLimb(ctx, kx, -9, fx + e, -3.4, 2.6, n ? WHITE : SHADE); disc(ctx, fx + e, -3.4, 1.9, GOLD, 1.1); } else { const sw = can * sg * 7 * (n ? 1 : 0.8), up = isWalk ? Math.max(0, Math.cos(phase * TAU) * sg) * 3 : 0; aLimb(ctx, hx, -12, hx + sw, -2.6 - up - bob, 2.8, n ? WHITE : SHADE); disc(ctx, hx + sw, -1.6 - up - bob, 1.9, GOLD, 1.1); } }
  const bd = [-13.4, -17, -11, -21.6, 9, -22.4, 14.4, -19, 14, -12.6, 6, -10.4, -9, -10.6]; aFill(ctx, bd, WHITE, 1.7); aHatch(ctx, bd, -7, 1.6, 0.35); aFill(ctx, [7, -20, 11.6, -33.4, 17.6, -31.6, 15.6, -15.4], WHITE, 1.6);
  ctx.save(); ctx.translate(15.8, -31.6); ctx.rotate(0.3); aFill(ctx, [-2.4, -4, -1.2, -9, 1.2, -4.6], WHITE, 1.2); aFill(ctx, [-3.4, -3.4, 2, -4.6, 11.4, -1.8, 12.6, 1.4, 10.6, 3.4, 3, 4, -3, 3.6], WHITE, 1.6); ctx.fillStyle = A_INK; ctx.fillRect(3, -2, 1.7, 2); seg(ctx, 7.4, -3, 7, 3.6, 1.4, GOLD, 'butt'); aFill(ctx, [-2, -4.4, 0, -12, 2, -5], TEAL, 1); ctx.restore();
  aFill(ctx, [12.6, -36, 9, -34.4, 5.4 - lag, -29, 7.6, -28.4, 4 - lag, -23, 8.8, -22.4, 11.6, -30], GOLD, 1.3);
  aFill(ctx, [-6, -23, 6.6, -23, 7.6, -13, 3.6, -10.6, 0.4, -13, -3, -10.6, -7, -13], RED, 1.4); lily(ctx, 0.4, -17, 3.4, GOLD, 0.6);
  // he: silver from the neck down, a short cape, and a great deal of hair
  aFill(ctx, [-3, -37, -8 - lag, -34, -15 - lag * 1.6 + w * 0.6, -26, -10.4 - lag, -26.6, -8 - lag, -22.6, -4, -27], RED, 1.4);
  aLimb(ctx, 0.6, -23, 4.6, -16, 3, STEEL_L); aFill(ctx, [2.8, -15.6, 6.4, -15.6, 9, -13, 3, -12.6], STEEL, 1.1);
  const t = [-4.6, -35.6, -3, -37.8, 3.4, -37.8, 5, -35.2, 4, -24, -4, -24]; aFill(ctx, t, STEEL_L, 1.6); flat(ctx, [0.6, -37.2, 3.2, -37.2, 4.4, -35, 3.6, -27, 0.6, -27], CREAM); aFill(ctx, [-4.6, -28, 4.6, -28, 4.6, -26, -4.6, -26], GOLD, 0.9);
  ctx.save(); ctx.translate(0.8, -42.4); aFill(ctx, [-3.6, -5, -8 - lag * 0.5, -5.6, -7.4, -1.4, -11.4 - lag, -0.6, -8.4, 3, -9.4 - lag, 6.4, -4, 5.4, -2, 0], HAIR, 1.3);
  aFill(ctx, [-4, -2, -3, -5, 3.8, -5, 5.2, -0.8, 6.8, 1.4, 5.4, 2.4, 4.8, 5, -1.6, 5.2, -4, 2.6], SKIN, 1.4); ctx.fillStyle = A_INK; ctx.fillRect(2.8, -1.4, 1.5, 2.1); seg(ctx, 2.8, 3.2, 5.6, 2.4, 1, A_INK, 'butt');
  aFill(ctx, [-4.8, -0.6, -5.6, -6, -1.6, -9.6, 4.4, -9, 8, -5.4, 4.4, -5.6, 1.4, -4.2, -2, -4, -3, 1], HAIR, 1.4); for (const e of [-1.2, 1.8]) aFill(ctx, [e - 1.4, -5.6, e - 6.4, -11.4, e - 7.4, -16, e - 2.6, -12.4, e + 1.6, -6.4], e < 0 ? SHADE : WHITE, 1.1); seg(ctx, -5, -5, 4.6, -6.2, 1.8, GOLD, 'butt'); ctx.restore();
  // his pennant, on a lance: what he plants on your tower
  const hx = 7 + j * 5, hy = -29, a = mix(-1.12, 0.05, low); ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); aLimb(ctx, -12, 0, 38, 0, 1.6, CREAM); aFill(ctx, [38, -2, 45, 0, 38, 2], GOLD, 1.2); const f = w * 1.4 + lag; aFill(ctx, [37, -1, 27, -1, 25 - f * 0.4, -11, 26 + f, -25, 30.4, -19.4, 35 + f, -26, 37.4 - f * 0.4, -12], RED, 1.4); ctx.save(); ctx.translate(31.6, -8.4); ctx.rotate(1.12); lily(ctx, 0, 0, 3.2, GOLD, 0.6); ctx.restore(); ctx.restore();
  arm(ctx, -2.4, -34.6, 1.6, -30, hx, hy, 2.6, STEEL_L, STEEL);
  if (W) flyWing(ctx, -9, -20.5, 1, W, 42, GW); else aFill(ctx, [-0.4, -20.6, -3.4, -31.6, -10.4, -41.6, -19.4, -47.6, -18, -41.6, -25.4, -41.6, -22.4, -36, -28.4, -34, -23.4, -30, -26.4, -26.6, -18.4, -24, -10.4, -19.2], GOLD, 1.6);
  if (!W) for (const [x, y] of [[-16, -40], [-19.4, -34.4], [-19.4, -28.8]]) seg(ctx, -6.4, -26.6, x, y, 1, '#8d6418', 'butt');
  ctx.restore(); ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: LILY_UNIT_TYPES[id], wide: true, ...def });
reg('lily_valmont', { paint: valmont, shadow: [20, 5.4], reach: [48, -30], box: { w: 210, h: 170, ax: 100, ay: 130 } });
reg('lily_jehanne', { paint: jehanne, shadow: [8.5, 4.2], reach: [26, -14], box: { w: 170, h: 170, ax: 94, ay: 136 } });
reg('lily_perrin', { paint: perrin, shadow: [17, 4.8], reach: [40, -34], box: { w: 190, h: 170, ax: 96, ay: 130 } });
