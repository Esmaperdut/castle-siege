// tests/parked-defenders.js — PARKED proposal (not used by the game)
// The garrison, drawn around one shared anatomy: Shieldbearer, Longbowman, Crossbowman,
// Halberdier, Castle Mason and the Commander. One idea per silhouette; azure, gold and cream
// throughout, and the castle's own battlement as the house sign.
// Painter contract as in js/woodcutArt.js: feet at (0,0), facing +X.

import { registerWoodcutUnit, WOODCUT_KIT } from '../js/woodcutArt.js';
import { UNIT_TYPES } from '../js/unitArt.js';

const {
  TAU, A_INK, A_OR, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve,
} = WOODCUT_KIT;

const AZ = '#2f5594', AZ_L = '#5a82bf', AZ_D = '#1f3a68';
const STEEL = '#aab1b8', STEEL_L = '#d5dade', STEEL_D = '#6d747c';
const CREAM = '#ece2c6', SKIN = '#dcae86', SKIN_D = '#b98760';
const LEATHER = '#6f4a2a', LEATHER_D = '#4a3120', WOOD = '#7a5229', OR_L = '#e8cb62';

const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const mul = (pts, r) => pts.map((v) => v * r);
const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function disc(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}

// ---------------------------------------------------------------- the shared anatomy
/** Step, bob and a beat-late lag for everything that hangs or flutters. */
function gait(k, heavy = 1) {
  const { isWalk, phase, time, seed } = k;
  return {
    stride: isWalk ? Math.sin(phase * TAU) : 0,
    bob: isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 / heavy : Math.sin(time * 2.4 + seed) * 0.4,
    lag: isWalk ? Math.sin(phase * TAU - 1.1) : Math.sin(time * 2.2 + seed) * 0.4,
  };
}
function legs(ctx, stride, c, cd, boot, { spread = 3.9, hip = -9.5, bob = 0, w = 3.4, lift = 2, greave = null } = {}) {
  for (const s of [1, -1]) {
    const fx = s * spread - s * stride * spread * 1.05, fy = -Math.max(0, s * -stride) * lift;
    aLimb(ctx, s * 2.2, hip + bob, fx, fy - 2.8, w, s > 0 ? cd : c);
    if (greave) aFill(ctx, [fx - 2.4, fy - 7, fx + 2.4, fy - 7, fx + 2.2, fy - 2, fx - 2.2, fy - 2], s > 0 ? STEEL_D : greave, 1);
    aFill(ctx, [fx - 2.8, fy + 0.2, fx + 4.6, fy + 0.2, fx + 4, fy - 2, fx + 1.8, fy - 3.4, fx - 2.6, fy - 3.4], boot, 1.3);
  }
}
/** A two-joint arm from shoulder to hand; bend pushes the elbow off the line. */
function arm(ctx, sx, sy, hx, hy, w, col, bend, o = {}) {
  const dx = hx - sx, dy = hy - sy, L = Math.hypot(dx, dy) || 1;
  const ex = (sx + hx) / 2 - (dy / L) * bend, ey = (sy + hy) / 2 + (dx / L) * bend;
  aLimb(ctx, sx, sy, ex, ey, w, col);
  aLimb(ctx, ex, ey, hx, hy, w * 0.86, o.fore || col);
  disc(ctx, hx, hy, w * 0.66, o.glove || SKIN, 1.1);
  return [ex, ey];
}
/** A soldier's face in three-quarter view; o.cover(r) puts on the headgear, o.beard(r) the whiskers. */
function face(ctx, x, y, r, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0);
  const f = mul([-0.86, -0.7, 0.66, -0.86, 0.98, -0.2, 1.02, 0.42, 0.62, 1.08, -0.16, 1.12, -0.84, 0.5], r);
  aFill(ctx, f, SKIN, 1.4);
  aHatch(ctx, f, -r * 0.12, 1.3, 0.4);
  if (o.beard) o.beard(r);
  // eyes under one straight brow
  ctx.fillStyle = A_INK;
  ctx.fillRect(r * 0.12, r * -0.1, r * 0.2, r * 0.3); ctx.fillRect(r * 0.7, r * -0.1, r * 0.18, r * 0.3);
  seg(ctx, r * 0.0, r * -0.28, r * 0.42, r * -0.2, 1, o.brow || '#4a3320', 'butt'); seg(ctx, r * 0.62, r * -0.2, r * 0.96, r * -0.28, 1, o.brow || '#4a3320', 'butt');
  aFill(ctx, mul([0.46, -0.08, 0.66, 0.36, 0.36, 0.38], r), SKIN_D, 0.7);
  if (o.lip) o.lip(r);
  if (o.cover) o.cover(r);
  ctx.restore();
}
/** The house sign: a little gold tower. */
function towerSign(ctx, x, y, s, col = A_OR) {
  aFill(ctx, [x - 2.6 * s, y + 3 * s, x - 2 * s, y - 0.6 * s, x - 2.8 * s, y - 0.6 * s, x - 2.8 * s, y - 3.2 * s, x - 1.5 * s, y - 3.2 * s, x - 1.5 * s, y - 2.1 * s, x - 0.65 * s, y - 2.1 * s, x - 0.65 * s, y - 3.2 * s,
    x + 0.65 * s, y - 3.2 * s, x + 0.65 * s, y - 2.1 * s, x + 1.5 * s, y - 2.1 * s, x + 1.5 * s, y - 3.2 * s, x + 2.8 * s, y - 3.2 * s, x + 2.8 * s, y - 0.6 * s, x + 2 * s, y - 0.6 * s, x + 2.6 * s, y + 3 * s], col, 0.7);
  ctx.fillStyle = A_INK; ctx.fillRect(x - 0.7 * s, y + 0.6 * s, 1.4 * s, 2.4 * s);
}
/** Wind up slowly, strike fast, recover: angle from rest over the top to down. */
function blow(phase, hit, rest, up, down) {
  const wind = hit * 0.64;
  if (phase < wind) return { a: mix(rest, up, easeOutCubic(phase / wind)), slash: 0, t: 0 };
  if (phase < hit + 0.08) { const t = (phase - wind) / (hit + 0.08 - wind); return { a: mix(up, down, easeInCubic(Math.min(1, t * 1.15))), slash: 0.8 * t, t }; }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: mix(down, rest, t < 0.18 ? 0 : easeOutCubic((t - 0.18) / 0.82)), slash: t < 0.4 ? 0.7 * (1 - t * 2.5) : 0, t: 1 - t };
}
function sword(ctx, len, w = 1.8) {
  aFill(ctx, [2, -w, len - 3.6, -w * 0.86, len + 1, 0, len - 3.6, w * 0.86, 2, w], STEEL_L, 1.2);
  seg(ctx, 3, 0.1, len - 4, 0.1, 0.6, STEEL_D, 'butt');
  aLimb(ctx, -3, 0, 1.4, 0, 1.2, LEATHER_D);
  aFill(ctx, [0.8, -4.2, 2.8, -4.4, 2.8, 4.4, 0.8, 4.2], A_OR, 1);
  disc(ctx, -4.4, 0, 1.5, A_OR, 0.9);
}

// =====================================================================================
// 1. SHIELDBEARER — the living wall. A door of a shield cut along the top like the
//    castle's own battlements, planted on the stones, and one steel face over it.
// =====================================================================================
function shieldbearer(ctx, k) {
  const { isWalk, isAtk, phase, state } = k;
  const { stride, bob, lag } = gait(k, 1.3);
  legs(ctx, stride, '#4b5a70', '#36435a', LEATHER_D, { spread: 4.4, bob, greave: STEEL, w: 3.6, lift: 1.6 });
  ctx.save(); ctx.translate(0, bob);
  const s = isAtk ? blow(phase, 0.5, -2.5, -2.2, -0.12) : { a: -2.5 + stride * 0.08, slash: 0, t: 0 };
  // mail skirt, surcoat
  const skirt = [-6.8, -11, 6, -11, 6.8, -5.4, -7.6, -5.4];
  aFill(ctx, skirt, STEEL_D, 1.3);
  const torso = [-8, -18.6, -5.6, -22, 5.6, -22, 7.6, -18.4, 6.2, -9.4, -6.6, -9.4];
  aFill(ctx, torso, AZ, 1.7);
  aHatch(ctx, torso, -1.6, 1.5, 0.55);
  aFill(ctx, [-6.8, -11.4, 6.4, -11.4, 6.4, -9.2, -6.8, -9.2], LEATHER, 1);
  // helm: one steel bucket with a cross-shaped slit and a stiff blue brush
  ctx.save(); ctx.translate(1.4, -25.6); ctx.rotate(lag * 0.03);
  aFill(ctx, [-6.6, -2.6, -6.2, -7, -2.6, -10.2, 2, -10, 4.4, -7.2, 2.6, -5.4, -2.4, -5.6, -4.4, -2.4], AZ, 1.3);
  aHatch(ctx, [-6.6, -2.6, -6.2, -7, -2.6, -10.2, 2, -10, 4.4, -7.2, 2.6, -5.4, -2.4, -5.6, -4.4, -2.4], 0, 1.3, 0.5);
  const helm = [-5, 4.6, -5.2, -3, -2.8, -6.2, 2.4, -6.6, 5.2, -3.4, 5.6, 3.4, 3, 5.6, -2.6, 5.8];
  aFill(ctx, helm, STEEL, 1.6);
  flat(ctx, [2.8, -5.4, 4.6, -3, 4.9, 3, 3, 4.6], STEEL_L);
  aHatch(ctx, helm, -0.8, 1.4, 0.55);
  aFill(ctx, [-2, -1.8, 5.4, -1.8, 5.4, 0.2, 2.8, 0.4, 2.4, 4.4, 1.2, 4.4, 0.9, 0.4, -2, 0.4], '#120d09', 0.7);
  ctx.fillStyle = CREAM; ctx.fillRect(0.2, -1.3, 1, 1.2); ctx.fillRect(3.6, -1.3, 0.9, 1.2);
  seg(ctx, 1.8, -6.2, 1.8, -2.2, 1.3, A_OR, 'butt');
  ctx.restore();
  // sword arm, over and behind
  const hx = -6.6 + Math.cos(s.a) * 7.6 + s.t * 8, hy = -18.6 + Math.sin(s.a) * 7.6 - s.t * 4;
  arm(ctx, -6.4, -19, hx, hy, 3.4, STEEL_D, -1.6, { glove: LEATHER });
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(isAtk ? s.a + 0.12 : -2.05 + stride * 0.06);
  aSlash(ctx, 17, -0.9, 0.2, s.slash); sword(ctx, 15.5);
  ctx.restore();
  disc(ctx, -6.8, -19.4, 3.4, STEEL, 1.4);
  seg(ctx, -9.2, -18.8, -4.8, -17.6, 0.8, A_INK);
  ctx.restore();

  // the shield: planted at rest, lifted a hand's breadth on the march, driven forward in a blow
  let push = 0;
  if (isAtk) push = phase < 0.3 ? -phase * 4 : phase < 0.6 ? mix(-1.2, 2.6, (phase - 0.3) / 0.2) : mix(2.6, 0, (phase - 0.6) / 0.4);
  ctx.save();
  ctx.translate(7.4 + push, isWalk ? -1.6 + bob * 0.7 : state === 'death' ? -0.6 : 0);
  ctx.rotate(isAtk ? push * 0.02 : 0.02 + stride * 0.02);
  const sh = [-7, -1.6, -7.2, -22, -4.4, -22.6, -4.4, -20.4, -1.7, -20.8, -1.7, -23, 1.5, -23, 1.5, -20.8, 4, -20.4, 4, -22.6, 6.6, -22, 6.4, -1.6, 0, 0.6];
  aFill(ctx, sh, A_OR, 1.8);
  const fld = [-5.4, -2.6, -5.6, -18.8, 0, -19.4, 5, -18.8, 4.8, -2.6, 0, -1];
  aFill(ctx, fld, AZ, 1);
  flat(ctx, [0.4, -18.8, 4.5, -18.2, 4.3, -3, 0.4, -1.8], '#3c66a8');
  aHatch(ctx, fld, -2.2, 1.5, 0.5);
  towerSign(ctx, -0.1, -10.8, 1.32);
  for (const [bx, by] of [[-6.2, -17.4], [-6, -6], [5.7, -17.4], [5.6, -6]]) disc(ctx, bx, by, 0.7, OR_L, 0);
  seg(ctx, 1.8, -5.6, 4, -3.8, 0.8, A_INK); seg(ctx, -4.6, -16.6, -3.2, -14.6, 0.8, A_INK); // old scars
  ctx.restore();
}

// =====================================================================================
// 2. LONGBOWMAN — the tall bow. A lean hooded yeoman leaning back into a yew bow longer
//    than he is, with a sheaf of white goose feathers at his shoulder.
// =====================================================================================
function longbowman(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const { stride, bob, lag } = gait(k);
  const draw = isAtk ? (phase < 0.12 ? 0 : phase < 0.65 ? easeOutCubic((phase - 0.12) / 0.4) : 0) : 0;
  const loosed = isAtk && phase >= 0.65;
  const twang = loosed && phase < 0.9 ? Math.sin((phase - 0.65) * 140) * (1 - (phase - 0.65) / 0.25) * 1.5 : 0;
  legs(ctx, stride, '#6a5137', '#4d3a28', LEATHER_D, { spread: isAtk ? 5 : 3.8, bob, w: 3, lift: 2.4 });
  ctx.save(); ctx.translate(0, bob); ctx.rotate(isWalk ? 0.07 : -0.1 * draw);
  // sheaf of arrows on the back
  ctx.save(); ctx.translate(-6.2, -17); ctx.rotate(-0.5);
  for (const [fx, h] of [[-2, 0], [-0.4, -1.6], [1.2, -0.6], [2.4, 0.8]]) { seg(ctx, fx, -5, fx, -9 + h, 0.9, WOOD); aFill(ctx, [fx - 1.2, -8 + h, fx, -9 + h, fx + 1.2, -8 + h, fx + 1.1, -12.6 + h, fx - 1.1, -12.6 + h], '#f6f0dc', 0.8); }
  aFill(ctx, [-3.4, -6, 3.6, -6, 2.8, 7, -2.6, 7], LEATHER, 1.4); aFill(ctx, [-3.5, -6, 3.7, -6, 3.5, -3.8, -3.3, -3.8], A_OR, 0.9);
  ctx.restore();
  // long tunic split at the thigh, leather jerkin
  const tunic = [-6.4, -18.4, -4.4, -21.6, 4.4, -21.6, 6, -18, 4.8, -11.6, 6.4 + lag * 0.5, -5, 1.2, -6.2, 0.4, -8, -0.6, -6, -6 + lag * 0.6, -4.8, -5, -11.6];
  aFill(ctx, tunic, AZ, 1.6);
  aHatch(ctx, tunic, -1.4, 1.5, 0.5);
  aFill(ctx, [-4.6, -21.2, 3.8, -21.2, 4.4, -12.2, -4.8, -12.2], LEATHER, 1.2);
  for (const y of [-18.8, -16.6, -14.4]) seg(ctx, -0.8, y, 1.4, y, 0.8, CREAM, 'butt');
  aFill(ctx, [-5.2, -12.6, 4.8, -12.6, 4.8, -10.6, -5.2, -10.6], LEATHER_D, 1);
  aFill(ctx, [-0.8, -13, 1.6, -13, 1.6, -10.2, -0.8, -10.2], A_OR, 0.8);
  seg(ctx, -4, -21, 4, -13, 1.6, LEATHER_D, 'butt');

  // the bow, its archer's far arm locked straight behind it
  const gx = isAtk ? 11 : 9.4 + stride * 0.5, gy = isAtk ? -19 : -14.4, lean = isAtk ? -0.12 : isWalk ? 0.1 + lag * 0.02 : 0.34 + lag * 0.02;
  arm(ctx, 4, -19.4, gx, gy, 2.7, AZ_D, isAtk ? 0 : 1.6, { fore: LEATHER });
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(lean);
  const flex = draw * 3.2, px = -4.6 - draw * 9 + twang, py = 0;
  seg(ctx, -3.2 - flex, -20.6 + draw, px, py, 0.8, '#f3ecd6'); seg(ctx, px, py, -3.2 - flex, 20.6 - draw, 0.8, '#f3ecd6');
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-4.4 - flex, -21.4 + draw); ctx.quadraticCurveTo(-1.6 - flex * 0.6, -17, 0, -8); ctx.quadraticCurveTo(1.8, 0, 0, 8); ctx.quadraticCurveTo(-1.6 - flex * 0.6, 17, -4.4 - flex, 21.4 - draw); }, 1.9, '#a8743a');
  seg(ctx, 0.7, -3, 0.7, 3, 2.6, LEATHER_D, 'butt');
  if (!loosed && (isAtk || !isWalk)) {
    seg(ctx, px, 0, px + 17, 0, 1.3, A_INK, 'butt'); seg(ctx, px + 1, 0, px + 16, 0, 0.5, '#c9a878', 'butt');
    aFill(ctx, [px + 16, -2, px + 21, 0, px + 16, 2], STEEL_L, 0.8); aFill(ctx, [px, -1.8, px + 4, -1.4, px + 4, 1.4, px, 1.8], '#f6f0dc', 0.6);
  }
  const hand = [gx + Math.cos(lean) * px, gy + Math.sin(lean) * px];
  ctx.restore();

  // hood with a long tail, gold hem; stubbled chin
  const w = lag * 1.6 + Math.sin(time * 3 + seed) * 0.5;
  aFill(ctx, [-4.6, -27.4, -8.6, -25.6 + w * 0.3, -12.4, -20.6 + w, -11, -19.8 + w, -6.8, -22.6 + w * 0.4, -3.6, -22.6], AZ_D, 1.3);
  face(ctx, 1.4, -25.2, 4.4, {
    beard: (r) => flat(ctx, mul([-0.3, 0.6, 0.94, 0.56, 0.6, 1.04, -0.12, 1.06], r), 'rgba(74, 51, 32, 0.5)'),
    lip: (r) => seg(ctx, r * 0.3, r * 0.68, r * 0.78, r * 0.62, 0.8, A_INK, 'butt'),
    cover: (r) => {
      const hood = mul([-1.24, 1.4, -1.34, -0.4, -0.86, -1.24, 0.1, -1.62, 1.0, -1.16, 1.34, -0.56, 0.7, -0.66, 0.06, -0.5, -0.22, 0.3, -0.06, 1.24, 0.6, 1.36, 0.5, 1.75, -0.9, 1.8], r);
      aFill(ctx, hood, AZ, 1.5);
      aHatch(ctx, hood, -r * 0.2, 1.35, 0.5);
      seg(ctx, r * 1.24, r * -0.5, r * 0.06, r * -0.42, 1.2, A_OR, 'butt'); seg(ctx, r * 0.02, r * -0.44, r * -0.18, r * 0.3, 1.2, A_OR, 'butt');
    },
  });
  // drawing arm, elbow high
  const [dx, dy] = isAtk && !loosed ? hand : loosed ? [mix(-5, 0, (phase - 0.8) / 0.2), mix(-22, -15, (phase - 0.8) / 0.2)] : isWalk ? [-3 - stride * 3, -11.6] : hand;
  arm(ctx, -4.6, -19, dx, dy, 2.9, AZ, isAtk ? 3.2 * (0.3 + draw) : -2, { fore: AZ, glove: SKIN });
  ctx.restore();
}

// =====================================================================================
// 3. CROSSBOWMAN — the tortoise. A steel arbalest at the shoulder, a brimmed iron hat, and
//    a cream pavise strapped to his back that makes him as deep as he is tall.
// =====================================================================================
function crossbowman(ctx, k) {
  const { isWalk, isAtk, phase } = k;
  const { stride, bob, lag } = gait(k, 1.1);
  // the pavise
  ctx.save(); ctx.translate(-8.4, -15 + bob * 0.8); ctx.rotate(-0.1 + lag * 0.03);
  const pv = [-5.4, 10.6, -6, -8.6, -4, -11.6, 3, -12.2, 5, -9.4, 5, 10.6];
  aFill(ctx, pv, CREAM, 1.8);
  flat(ctx, [-2, -11, 0.8, -11.2, 1, 10, -1.8, 10], AZ); flat(ctx, [-5.3, -4.4, 4.4, -4.8, 4.4, -1.8, -5.2, -1.4], AZ);
  trace(ctx, pv); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.8; ctx.stroke();
  aHatch(ctx, pv, -1.4, 1.5, 0.45);
  ctx.restore();
  legs(ctx, stride, '#59616c', '#414852', LEATHER_D, { spread: 4.2, bob, w: 3.4 });
  ctx.save(); ctx.translate(0, bob);
  // quilted coat to the knee
  const coat = [-6.6, -18.4, -4.6, -21.8, 4.8, -21.8, 6.6, -18, 5.6, -11.4, 7 + lag * 0.4, -4.6, -6.8 + lag * 0.4, -4.6, -5.8, -11.4];
  aFill(ctx, coat, AZ, 1.7);
  ctx.save(); trace(ctx, coat); ctx.clip();
  ctx.strokeStyle = 'rgba(23,17,10,0.55)'; ctx.lineWidth = 0.7; ctx.beginPath();
  for (let i = -8; i < 9; i++) { ctx.moveTo(i * 3.2, -23); ctx.lineTo(i * 3.2 + 19, -4); ctx.moveTo(i * 3.2, -23); ctx.lineTo(i * 3.2 - 19, -4); }
  ctx.stroke(); ctx.restore();
  aHatch(ctx, coat, -2.6, 1.5, 0.45);
  aFill(ctx, [-6, -12.2, 5.8, -12.2, 5.8, -10, -6, -10], LEATHER_D, 1);
  // bolt case on the hip
  for (const x of [-4.4, -3, -1.6]) seg(ctx, x, -12, x, -14.4, 1.4, CREAM, 'butt');
  aFill(ctx, [-5.8, -12.4, -0.4, -12.4, -0.8, -5.4, -5.2, -5.4], LEATHER, 1.2); aFill(ctx, [-5.8, -12.4, -0.4, -12.4, -0.5, -10.8, -5.7, -10.8], A_OR, 0.8);

  // the arbalest: levelled, kicked, then stood on its nose to span it again
  let aim = isAtk ? Math.min(1, phase / 0.12) : 0, down = 0, kick = 0;
  const loaded = !isAtk || phase < 0.35 || phase > 0.82;
  if (isAtk) {
    if (phase >= 0.35 && phase < 0.52) kick = Math.sin(((phase - 0.35) / 0.17) * Math.PI);
    if (phase >= 0.5) { down = phase < 0.62 ? (phase - 0.5) / 0.12 : phase < 0.84 ? 1 : 1 - (phase - 0.84) / 0.16; aim = 1 - down * 0.6; }
  }
  const ang = mix(0.3, 0, aim) + down * 1.15 - kick * 0.22 + (isWalk ? stride * 0.03 : 0);
  const cx = mix(3, 4.4, aim) - kick * 2.6 - down * 0.5, cy = mix(-15.6, -20.4, aim) + down * 2;
  const pull = isAtk && phase > 0.6 && phase < 0.84 ? (phase - 0.6) / 0.24 : 0;
  const at = (d, o = 0) => [cx + Math.cos(ang) * d - Math.sin(ang) * o, cy + Math.sin(ang) * d + Math.cos(ang) * o];
  const fh = at(9, 1.6);
  arm(ctx, 4.4, -18.6, fh[0], fh[1], 2.9, AZ_D, 2.2, { fore: AZ_D, glove: LEATHER });

  face(ctx, 1.4, -25, 4.5, {
    lip: (r) => aFill(ctx, mul([0.5, 0.36, 1.24, 0.42, 1.2, 0.84, 0.62, 0.66, 0.1, 0.92, -0.34, 0.74, 0.0, 0.42], r), '#8a4a22', 0.9),
    cover: (r) => {
      aFill(ctx, mul([-0.98, -0.3, -0.7, -0.4, -0.56, 0.9, -0.9, 0.7], r), LEATHER, 0.9);
      const bowl = mul([-0.96, -0.62, -0.74, -1.42, 0.06, -1.86, 0.84, -1.46, 1.1, -0.66], r);
      aFill(ctx, bowl, STEEL, 1.4); aHatch(ctx, bowl, 0, 1.3, 0.5);
      flat(ctx, mul([0.3, -1.6, 0.76, -1.36, 0.94, -0.76, 0.44, -0.72], r), STEEL_L);
      const brim = mul([-1.86, -0.34, -0.96, -0.8, 1.06, -0.84, 2.0, -0.42, 1.1, -0.36, 0, -0.26, -1.0, -0.26], r);
      aFill(ctx, brim, STEEL, 1.4); aHatch(ctx, brim, -r * 0.4, 1.2, 0.5);
    },
  });

  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.ellipse(18.4, 0, 2.6, 2.4, 0, 0, TAU); }, 1, STEEL_D);
  const st = [-6.4, -1.2, -5.6, -2.2, 16.6, -1.8, 16.6, 1.6, 3.4, 1.9, 1, 3.8, -6, 3.4];
  aFill(ctx, st, WOOD, 1.4); aHatch(ctx, st, 3, 1.3, 0.45);
  const nock = loaded ? 5.4 : mix(12.4, 5.4, pull);
  seg(ctx, 11.6, -9, nock, 0, 0.9, '#f3ecd6'); seg(ctx, nock, 0, 11.6, 9, 0.9, '#f3ecd6');
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(11, -9.6); ctx.quadraticCurveTo(17.6, -4.4, 15.4, 0); ctx.quadraticCurveTo(17.6, 4.4, 11, 9.6); }, 2.3, STEEL_L);
  aFill(ctx, [13.4, -2.4, 16.4, -2.4, 16.4, 2.4, 13.4, 2.4], A_OR, 0.9);
  if (loaded) { aFill(ctx, [5.4, -1, 19, -0.9, 22, 0, 19, 0.9, 5.4, 1], STEEL_L, 0.7); aFill(ctx, [5.2, -1.8, 8.4, -1, 8.4, 1, 5.2, 1.8], AZ_L, 0.5); }
  ctx.restore();
  const nh = down > 0.4 ? at(mix(11, 4, pull), -1) : at(-0.4, 2.8);
  arm(ctx, -5, -18.6, nh[0], nh[1], 3.2, AZ, down > 0.4 ? -1 : -2.4, { fore: AZ, glove: LEATHER });
  ctx.restore();
}

// =====================================================================================
// 4. HALBERDIER — the tall axe. Slashed blue-and-cream sleeves, a polished breastplate, a
//    sweep of feathers, and at his hip the little cauldron of burning oil.
// =====================================================================================
/** Two-handed pole weapon: where its grip sits and how it leans, through a chop. */
function poleBlow(isAtk, phase, hit, rest, up, down) {
  if (!isAtk) return { x: rest[0], y: rest[1], a: rest[2], slash: 0 };
  const w = hit * 0.6, h = hit + 0.08;
  if (phase < w) { const t = easeOutCubic(phase / w); return { x: mix(rest[0], up[0], t), y: mix(rest[1], up[1], t), a: mix(rest[2], up[2], t), slash: 0 }; }
  if (phase < h) { const t = easeInCubic(Math.min(1, ((phase - w) / (h - w)) * 1.12)); return { x: mix(up[0], down[0], t), y: mix(up[1], down[1], t), a: mix(up[2], down[2], t), slash: 0.8 * t }; }
  const t = Math.max(0, (phase - h - 0.1) / (0.9 - h)), e = easeOutCubic(Math.min(1, t));
  return { x: mix(down[0], rest[0], e), y: mix(down[1], rest[1], e), a: mix(down[2], rest[2], e), slash: Math.max(0, 0.7 - (phase - h) * 5) };
}
/** The off hand: on the hip at rest, on the haft for the blow. */
function offHand(isAtk, phase, haft, hip) {
  const t = isAtk ? Math.min(1, phase / 0.14, (1 - phase) / 0.14) : 0;
  return [mix(hip[0], haft[0], t), mix(hip[1], haft[1], t), mix(-3.4, -2, t)];
}
function puff(ctx, x, y, s) { // slashed sleeve
  const p = [x - 4 * s, y + 1.4, x - 3.6 * s, y - 3, x, y - 4.8, x + 3.8 * s, y - 2.8, x + 4 * s, y + 2, x + 1.4 * s, y + 4.6, x - 2 * s, y + 4.4];
  aFill(ctx, p, AZ, 1.5);
  for (const o of [-1.7, 0.4, 2.4]) aFill(ctx, [x + o * s - 0.7, y - 2.8, x + o * s + 0.6, y - 3, x + o * s + 0.9, y + 2.6, x + o * s - 0.5, y + 2.8], CREAM, 0.6);
}
function halberdier(ctx, k) {
  const { isAtk, phase, time, seed } = k;
  const { stride, bob, lag } = gait(k, 1.1);
  legs(ctx, stride, CREAM, AZ, LEATHER_D, { spread: 4.4, bob, w: 3.5 });
  // garters
  ctx.save(); ctx.translate(0, bob);
  const p = poleBlow(isAtk, phase, 0.45, [11.4, -12.4 + stride * 0.4, -1.5], [-3, -21, -2.45], [10, -13, 0.42]);
  const at = (d) => [p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d];
  const g1 = at(3.2), g2 = at(-4);
  // oil cauldron on its chain
  const sw = lag * 1.1, gl = 0.5 + 0.5 * Math.sin(time * 5 + seed);
  seg(ctx, -6.4, -12, -10.4 + sw, -9.6, 1.2, A_INK); seg(ctx, -5, -11.6, -7 + sw, -9.4, 1, A_INK);
  aFill(ctx, [-13.6 + sw, -9.4, -6.2 + sw, -9.4, -5.6 + sw, -5.6, -7.6 + sw, -2.6, -12.2 + sw, -2.6, -14.2 + sw, -5.6], '#2c2b30', 1.5);
  aFill(ctx, [-14 + sw, -10.6, -5.8 + sw, -10.6, -6.2 + sw, -8.8, -13.6 + sw, -8.8], '#e98a26', 0.9);
  flat(ctx, [-12 + sw, -10.4, -11 + sw, -13.2 - gl * 1.6, -9.8 + sw, -11.4, -8.8 + sw, -13.8 + gl * 1.2, -7.8 + sw, -10.4], '#f6c04a');
  seg(ctx, -12.4 + sw, -6.4, -11.4 + sw, -4, 0.9, '#6b6a72');
  // far arm
  arm(ctx, 5.6, -18.4, g1[0], g1[1], 3, AZ_D, 1.8, { fore: CREAM, glove: LEATHER });
  puff(ctx, 6.2, -18.6, 0.8);
  // pleated skirt of the arming coat, breastplate
  const sk = [-6.2, -11.6, 6.2, -11.6, 7.4 + lag * 0.3, -6, -7.4 + lag * 0.3, -6];
  aFill(ctx, sk, AZ, 1.4);
  for (const x of [-4.4, -0.8, 2.8]) aFill(ctx, [x, -11, x + 1.6, -11, x + 2 + lag * 0.3, -6.4, x - 0.2 + lag * 0.3, -6.4], CREAM, 0.6);
  const br = [-6.8, -18.6, -4.8, -22, 5, -22, 7, -18.4, 6, -13, 0.8, -10.4, -6, -12.6];
  aFill(ctx, br, STEEL, 1.7);
  flat(ctx, [1.4, -20.8, 4.6, -20.8, 5.8, -18, 5, -13.8, 1.4, -11.8], STEEL_L);
  aHatch(ctx, br, -1.8, 1.5, 0.55);
  seg(ctx, 1, -21.6, 1, -11, 0.9, A_INK, 'butt');
  aFill(ctx, [-6.2, -12.6, 0.8, -10.6, 6.2, -12.8, 6, -11, 0.8, -8.8, -6.2, -10.8], A_OR, 0.9);

  // sallet, feathers streaming off the back
  const fl = lag * 1.4;
  for (const [dx, dy, c] of [[-13.6, -5, CREAM], [-12, -9, AZ_L], [-7.6, -12, CREAM]]) {
    const ex = 0.6 + dx, ey = -29 + dy + fl;
    aFill(ctx, [0, -29.6, ex * 0.5 - 0.6, (-29.6 + ey) / 2 - 2.6, ex, ey, ex + 1.6, ey + 2.6, ex * 0.5 + 1.8, (-29.6 + ey) / 2 + 1.6, 1.4, -27.6], c, 1.1);
  }
  face(ctx, 1.6, -25.4, 4.4, {
    beard: (r) => aFill(ctx, mul([-0.5, 0.5, 0.1, 0.62, 0.98, 0.5, 0.9, 1.1, 0.5, 1.5, -0.1, 1.28], r), '#5a3a22', 0.9),
    lip: (r) => seg(ctx, r * 0.3, r * 0.66, r * 0.84, r * 0.6, 0.9, A_INK, 'butt'),
    cover: (r) => {
      const h = mul([-2.1, 0.5, -1.4, -0.1, -1.16, -0.9, -0.5, -1.44, 0.4, -1.5, 1.06, -1.0, 1.24, -0.4, 0.3, -0.5, -0.3, -0.36, -0.5, 0.36, -1.2, 0.62], r);
      aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -r * 0.2, 1.3, 0.5);
      flat(ctx, mul([0.2, -1.36, 0.46, -1.34, 0.96, -0.92, 1.04, -0.54, 0.4, -0.64], r), STEEL_L);
      seg(ctx, r * -0.3, r * -0.5, r * 1.2, r * -0.52, 1.1, A_OR, 'butt');
    },
  });

  // the halberd
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
  aSlash(ctx, 25, -1.1, 0.1, p.slash);
  aLimb(ctx, -11.6, 0, 20, 0, 1.6, WOOD);
  aFill(ctx, [15.4, 1, 14.4, 3.8, 12.6, 8.2, 16.4, 9.8, 21, 8, 21.4, 3, 20.6, 1], STEEL_L, 1.4);
  seg(ctx, 13.8, 8, 20.2, 8, 0.8, STEEL_D, 'butt');
  aFill(ctx, [15.8, -1, 17, -6.6, 19.6, -1], STEEL, 1.2);
  aFill(ctx, [20, -1.8, 29.4, 0, 20, 1.8], STEEL_L, 1.2);
  aFill(ctx, [14.4, -1.7, 21, -1.7, 21, 1.7, 14.4, 1.7], A_OR, 0.9);
  aFill(ctx, [13.6, -1, 10.8 - fl * 0.3, -4.4, 9.6, -1.2, 9.8, 1.2, 10.8 - fl * 0.3, 4, 13.6, 1], AZ, 0.9);
  ctx.restore();
  const o = offHand(isAtk, phase, g2, [-4.6, -11.4]);
  arm(ctx, -6.2, -18.4, o[0], o[1], 3.2, AZ, -o[2], { fore: CREAM, glove: LEATHER });
  disc(ctx, g1[0], g1[1], 2, LEATHER, 1.1);
  puff(ctx, -6.4, -18.6, 1.05);
  ctx.restore();
}

// =====================================================================================
// 5. CASTLE MASON — carries the wall on his back. A barrel of a man with a flour-white
//    dusted beard, a leather apron and a frame of dressed stones, ready to be laid.
// =====================================================================================
function mason(ctx, k) {
  const { isAtk, phase } = k;
  const { stride, bob, lag } = gait(k, 1.2);
  // the frame of stones
  ctx.save(); ctx.translate(-9, -13 + bob * 0.8); ctx.rotate(-0.12 + lag * 0.02);
  aLimb(ctx, 4.4, 5.6, 3.4, -15.4, 1.5, WOOD); aLimb(ctx, -5.8, 5.8, 4.6, 5, 1.5, WOOD);
  const stone = (x, y, w, h, c) => { const q = [x, y, x + w, y - 0.3, x + w - 0.2, y + h, x + 0.3, y + h - 0.2]; aFill(ctx, q, c, 1.3); aHatch(ctx, q, x + w * 0.5, 1.4, 0.45); };
  stone(-6.4, -0.6, 9.6, 5.4, '#bdb6a4'); stone(-5.6, -6, 4.4, 5.2, '#d2ccba'); stone(-0.9, -6.2, 4.2, 5.4, '#a9a392'); stone(-5, -11.2, 7.8, 5, '#c8c1ae');
  seg(ctx, -2.2, -11.6, -1.6, 5, 1.2, '#d8b878', 'butt'); // the rope that holds them
  ctx.restore();
  legs(ctx, stride, '#6a5a44', '#4d4232', LEATHER_D, { spread: 4.6, bob, w: 3.8, lift: 1.7 });
  ctx.save(); ctx.translate(0, bob);
  const p = poleBlow(isAtk, phase, 0.45, [13.4, -9 + stride * 0.4, -1.4], [1, -20.6, -2.35], [11, -10.6, 0.36]);
  const at = (d) => [p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d];
  const g1 = at(1.8), g2 = at(-3.4);
  arm(ctx, 6, -17.8, g1[0], g1[1], 3.2, AZ_D, 1.8, { fore: SKIN_D, glove: SKIN_D });
  const torso = [-8.4, -17.6, -6, -21.6, 5.6, -21.6, 8, -17.4, 8.2, -10.6, 6.4, -7.4, -6.6, -7.4, -8.4, -11];
  aFill(ctx, torso, AZ, 1.7);
  aHatch(ctx, torso, -3, 1.5, 0.5);
  // apron with its pocket, straps and trowel
  const ap = [-3.4, -18.6, 5, -18.6, 7.6, -12, 7 + lag * 0.3, -3.6, -5 + lag * 0.3, -3.6, -5.4, -12];
  aFill(ctx, ap, '#94602f', 1.5);
  aHatch(ctx, ap, -1, 1.5, 0.45);
  seg(ctx, -3.2, -18.4, -4.8, -21.6, 1.3, LEATHER_D, 'butt'); seg(ctx, 4.8, -18.4, 4.4, -21.6, 1.3, LEATHER_D, 'butt');
  aFill(ctx, [-6.8, -11.2, 8, -11.2, 8, -9, -6.8, -9], LEATHER_D, 1);
  aFill(ctx, [2.2, -9.6, 6.6, -8.8, 4, -3.4], STEEL_L, 1); seg(ctx, 4.4, -9.4, 4.6, -12.4, 1.8, WOOD);
  seg(ctx, -3.4, -5.6, 1, -5.6, 0.9, 'rgba(236,226,198,0.7)', 'butt');

  face(ctx, 2, -23.8, 4.7, {
    brow: '#c9bfa8',
    beard: (r) => {
      const b = mul([-0.94, 0.0, -0.4, 0.42, 0.3, 0.42, 1.04, 0.3, 1.24, 1.0, 0.94 + lag * 0.05, 1.9, 0.3, 2.3, -0.5, 1.9, -1.02, 1.0], r);
      aFill(ctx, b, '#e3dcc8', 1.3); aHatch(ctx, b, -r * 0.1, 1.4, 0.4);
      for (const x of [0.0, 0.5]) seg(ctx, x * r, r * 1.2, (x + 0.02) * r, r * 1.86, 0.7, A_INK, 'butt');
    },
    lip: (r) => aFill(ctx, mul([0.56, 0.36, 1.2, 0.5, 1.1, 0.84, 0.56, 0.66, 0.02, 0.86, -0.12, 0.5], r), '#f0eada', 0.8),
    cover: (r) => {
      const cap = mul([-1.06, -0.3, -1.2, -0.96, -0.6, -1.42, 0.5, -1.44, 1.06, -1.0, 1.1, -0.5], r);
      aFill(ctx, cap, LEATHER, 1.4); aHatch(ctx, cap, 0, 1.3, 0.5);
      aFill(ctx, mul([-1.14, -0.22, -1.1, -0.66, 1.1, -0.82, 1.56, -0.46, 1.06, -0.4], r), LEATHER_D, 1);
      seg(ctx, r * 0.1, r * -0.62, r * 0.9, r * -1.6, 1.5, CREAM); // chalk behind the ear
    },
  });
  // the maul
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
  aSlash(ctx, 16, -1.1, 0.2, p.slash);
  aLimb(ctx, -7.4, 0, 9, 0, 1.8, WOOD);
  const h = [8, -5.4, 14.4, -5.4, 14.8, 5.4, 7.8, 5.4];
  aFill(ctx, h, STEEL_D, 1.5); flat(ctx, [12, -4.6, 13.8, -4.6, 14, 4.6, 12, 4.6], STEEL_L); aHatch(ctx, h, 11, 1.3, 0.5);
  aFill(ctx, [7.6, -1.9, 15, -1.9, 15, 1.9, 7.6, 1.9], A_OR, 0.9);
  ctx.restore();
  disc(ctx, g1[0], g1[1], 2.2, SKIN_D, 1.1);
  const o = offHand(isAtk, phase, g2, [-4.8, -10]);
  const e = arm(ctx, -6.8, -17.6, o[0], o[1], 3.8, SKIN, -o[2], { fore: SKIN, glove: SKIN });
  aLimb(ctx, -6.8, -17.6, mix(-6.8, e[0], 0.55), mix(-17.6, e[1], 0.55), 4.2, AZ); // sleeve rolled over the elbow
  ctx.restore();
}

// =====================================================================================
// 6. THE COMMANDER — the castle in person. Gilded plate, a cloak with an ermine collar, a
//    crown cut like a battlement, and the great banner flying behind him.
// =====================================================================================
function commander(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const { stride, bob, lag } = gait(k, 1.2);
  const f = Math.sin(time * 5 + phase * 6);
  // cloak, broad and heavy
  const cl = [-3, -21, -9.4, -18, -13 + f * 0.5, -10, -15.6 + f * 1.1 - lag, -2.6, -11.6 + f * 0.6, -3.4, -8.4 + f * 0.6, -1.2, -4.6, -2.6, 5, -2.8, 5, -20];
  ctx.save(); ctx.translate(0, bob * 0.6);
  aFill(ctx, cl, AZ, 1.7); aHatch(ctx, cl, -6.4, 1.5, 0.55);
  ctx.strokeStyle = A_OR; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-15 + f * 1.1 - lag, -4); ctx.lineTo(-11.6 + f * 0.6, -4.8); ctx.lineTo(-8.4 + f * 0.6, -2.7); ctx.lineTo(-4.8, -4.1); ctx.stroke();
  ctx.restore();

  // the banner: a swallowtail flying clear of the crown
  const lift = isAtk ? Math.sin(phase * Math.PI) * 3 : 0;
  const px = 12.6, top = -43 - lift + bob;
  aLimb(ctx, px, isWalk ? -3 + bob : 0, px, top, 1.5, WOOD);
  const w = (i) => Math.sin(time * 4.4 + phase * 5 - i * 1.3 + seed) * (0.4 + i * 0.5);
  const y0 = top + 2, y1 = top + 15;
  const fg = [px + 0.8, y0, px + 8, y0 - 0.6 + w(1), px + 15, y0 + 0.4 + w(2), px + 22, y0 - 0.8 + w(3), px + 17.6, y0 + 6.4 + w(2.5), px + 22, y1 + 0.6 + w(3), px + 15, y1 + w(2), px + 8, y1 - 0.8 + w(1), px + 0.8, y1];
  aFill(ctx, fg, A_OR, 1.6);
  const inn = [px + 1.4, y0 + 1.6, px + 8, y0 + 1.1 + w(1), px + 15, y0 + 2 + w(2), px + 18.8, y0 + 1.3 + w(3), px + 15.6, y0 + 6.4 + w(2.5), px + 18.8, y1 - 1.3 + w(3), px + 15, y1 - 1.7 + w(2), px + 8, y1 - 2.4 + w(1), px + 1.4, y1 - 1.6];
  aFill(ctx, inn, AZ, 0.8); aHatch(ctx, inn, px + 5, 1.5, 0.45);
  towerSign(ctx, px + 8.6, (y0 + y1) / 2 + w(1) * 0.8, 1.35, OR_L);
  disc(ctx, px, top - 0.6, 1.8, A_OR, 1); aFill(ctx, [px - 1.6, top - 2, px, top - 6.4, px + 1.6, top - 2], STEEL_L, 1.1);

  legs(ctx, stride, STEEL, STEEL_D, STEEL_D, { spread: 4.2, bob, w: 3.6, lift: 1.8, greave: STEEL_L });
  ctx.save(); ctx.translate(0, bob);
  arm(ctx, 6, -19, px, -14.6 - lift, 3.2, STEEL_D, 1.8, { fore: STEEL_D, glove: LEATHER });
  // tabard and gilded cuirass
  const tb = [-6, -12.4, 6.4, -12.4, 7 + lag * 0.5, -4.4, 0.6 + lag * 0.4, -6, -6.4 + lag * 0.5, -4.4];
  aFill(ctx, tb, AZ, 1.4); aHatch(ctx, tb, -2, 1.5, 0.5);
  seg(ctx, -6 + lag * 0.5, -5.4, 0.6 + lag * 0.4, -7, 1.2, A_OR, 'butt'); seg(ctx, 0.6 + lag * 0.4, -7, 6.6 + lag * 0.5, -5.4, 1.2, A_OR, 'butt');
  const cu = [-7.6, -18.8, -5.4, -22.4, 5.8, -22.4, 7.8, -18.6, 6.6, -12, -6.4, -12];
  aFill(ctx, cu, STEEL, 1.8);
  flat(ctx, [1.6, -21, 5.2, -21, 6.8, -18.2, 5.8, -12.8, 1.6, -12.8], STEEL_L);
  aHatch(ctx, cu, -2, 1.5, 0.55);
  towerSign(ctx, 1, -16, 0.92);
  aFill(ctx, [-6.8, -13, 7, -13, 6.8, -10.6, -6.6, -10.6], A_OR, 1); aFill(ctx, [-1, -13.6, 2.4, -13.6, 2.4, -10, -1, -10], OR_L, 0.9);
  // ermine collar
  const er = [-9.6, -17.6, -7.8, -22.4, -2, -24.6, 5, -24.4, 8.8, -21.6, 9.4, -17.8, 5, -19.6, 0.8, -18, -4, -19.4];
  aFill(ctx, er, '#f7f1e2', 1.5);
  for (const [ex, ey] of [[-7.2, -19.6], [-4.4, -21.4], [-1.2, -20], [2.6, -20.6], [6, -20.6]]) aFill(ctx, [ex - 0.6, ey + 1.2, ex, ey - 1, ex + 0.6, ey + 1.2], A_INK, 0);

  face(ctx, 1.8, -27, 4.6, {
    brow: '#7a4520', rot: isAtk ? 0.05 : 0,
    beard: (r) => { const b = mul([-0.7, 0.3, 0.0, 0.5, 0.98, 0.4, 1.0, 1.0, 0.5, 1.7, -0.2, 1.36], r); aFill(ctx, b, '#a3622b', 1.1); aHatch(ctx, b, r * 0.1, 1.3, 0.4); },
    lip: (r) => aFill(ctx, mul([0.56, 0.38, 1.16, 0.6, 0.6, 0.66, 0.02, 0.74, 0.14, 0.44], r), '#b8743a', 0.7),
    cover: (r) => {
      // open helm, then the crown of battlements
      const h = mul([-1.24, 1.0, -1.28, -0.6, -0.8, -1.3, 0.1, -1.56, 0.96, -1.26, 1.24, -0.7, 0.2, -0.62, -0.5, -0.56, -0.62, 0.4, -0.5, 1.06, -0.8, 1.4], r);
      aFill(ctx, h, STEEL, 1.5); aHatch(ctx, h, -r * 0.3, 1.3, 0.55);
      flat(ctx, mul([0.3, -1.36, 0.86, -1.14, 1.02, -0.66, 0.4, -0.72], r), STEEL_L);
      const c = mul([-1.36, -0.76, -1.5, -2.1, -0.94, -1.98, -0.9, -1.5, -0.52, -1.46, -0.5, -2.1, 0.3, -2.16, 0.32, -1.52, 0.7, -1.54, 0.76, -2.04, 1.36, -2.16, 1.36, -0.88, 0.0, -0.7], r);
      aFill(ctx, c, A_OR, 1.4); aHatch(ctx, c, -r * 0.4, 1.3, 0.45);
      disc(ctx, r * 0.1, r * -1.12, 0.95, '#b8322a', 0.7); disc(ctx, r * 0.86, r * -1.18, 0.7, CREAM, 0.6); disc(ctx, r * -0.8, r * -1.1, 0.7, CREAM, 0.6);
    },
  });

  // sword arm and gilded pauldrons
  const s = isAtk ? blow(phase, 0.48, -3.7, -2.1, 0.2) : { a: -3.7 + stride * 0.1, slash: 0, t: 0 };
  const hx = -7 + Math.cos(s.a) * 8.4 + s.t * 5, hy = -18.6 + Math.sin(s.a) * 8.4;
  arm(ctx, -7, -18.8, hx, hy, 3.5, STEEL, -1.6, { fore: STEEL_D, glove: LEATHER });
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(isAtk ? s.a + 0.1 : 2.2 + stride * 0.08);
  aSlash(ctx, 21, -1, 0.15, s.slash); sword(ctx, 19, 2);
  ctx.restore();
  aFill(ctx, [5.2, -21, 9.6, -20.6, 11.2, -17, 7.4, -15.8], STEEL, 1.3);
  const pd = [-12, -16.4, -11.2, -20.6, -7.4, -22.6, -3.6, -20.6, -3.8, -16.8, -8, -15.2];
  aFill(ctx, pd, STEEL, 1.6); aHatch(ctx, pd, -7.4, 1.4, 0.55);
  ctx.strokeStyle = A_OR; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-11.4, -17); ctx.lineTo(-8, -16.2); ctx.lineTo(-4.2, -17.6); ctx.stroke();
  ctx.restore();
}

/** Registers the garrison under its own names, or with a suffix for the design page. */
export function registerDefenders(suffix = '') {
  const reg = (id, def) => registerWoodcutUnit(id + suffix, { meta: UNIT_TYPES[id], wide: true, shadow: [9, 4.4], ...def });
  reg('defender_shieldbearer', { paint: shieldbearer, reach: [18, -13] });
  reg('defender_longbowman', { paint: longbowman, ranged: true });
  reg('defender_crossbowman', { paint: crossbowman, ranged: true });
  reg('defender_halberdier', { paint: halberdier, reach: [27, -5], shadow: [9.6, 4.6] });
  reg('defender_mason', { paint: mason, reach: [22, -6], shadow: [10, 4.6] });
  reg('defender_commander', { paint: commander, reach: [22, -12], shadow: [10, 4.8] });
}
