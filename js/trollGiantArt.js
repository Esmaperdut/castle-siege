// js/trollGiantArt.js
// Troll and Giant: gangly, grotesque folk-tale brutes.
// Painter contract as in js/woodcutArt.js: feet at (0,0), facing +X.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { ORK_UNIT_TYPES } from './orkArt.js';

const {
  TAU, A_INK, A_OR, A_GULES, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve,
} = WOODCUT_KIT;

const BONE = '#efe6c8', ROPE = '#c2a469', IRON = '#a4a8a6', IRON_D = '#5c6064';

const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const mul = (pts, r) => pts.map((v) => v * r);
const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function disc(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}
function lines(ctx, w, ...paths) {
  ctx.strokeStyle = A_INK; ctx.lineWidth = w; ctx.beginPath();
  for (const p of paths) for (let i = 0; i < p.length; i += 2) { if (i) ctx.lineTo(p[i], p[i + 1]); else ctx.moveTo(p[0], p[1]); }
  ctx.stroke();
}
/** Long sinewy arm: thin upper arm, knobbly elbow, thick forearm, oversized hand. */
function longArm(ctx, sx, sy, hx, hy, bend, w, c, hand = 1) {
  const dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1;
  const ex = (sx + hx) / 2 - (dy / d) * bend, ey = (sy + hy) / 2 + (dx / d) * bend;
  aLimb(ctx, sx, sy, ex, ey, w, c.base);
  const a = Math.atan2(hy - ey, hx - ex), L = Math.hypot(hx - ex, hy - ey);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
  aFill(ctx, [-0.6, -w * 0.5, L * 0.4, -w * 0.78, L, -w * 0.5, L, w * 0.5, L * 0.4, w * 0.72, -0.6, w * 0.5], c.base, 1.4);
  const q = w * 0.86 * hand;
  aFill(ctx, [L - q * 0.7, -q * 0.7, L + q * 0.3, -q, L + q * 1.1, -q * 0.7, L + q * 1.3, q * 0.1, L + q * 0.9, q * 0.95, L - q * 0.3, q * 0.9, L - q * 0.9, q * 0.3], c.base, 1.4);
  for (const o of [-0.35, 0.05, 0.45]) seg(ctx, L + q * 0.35, q * o, L + q * 1.05, q * o * 0.95, 0.8, A_INK);
  ctx.restore();
}
/** Long bandy leg: knobbly knee pushed out, big flat bare foot. */
function longLeg(ctx, hx, hy, fx, fy, knee, w, c, foot = 1) {
  const kx = (hx + fx) / 2 + knee, ky = mix(hy, fy - 2, 0.5);
  aLimb(ctx, hx, hy, kx, ky, w * 1.15, c.base);
  aLimb(ctx, kx, ky, fx, fy - 2.6, w * 0.85, c.base);
  disc(ctx, kx + 0.3, ky, w * 0.62, c.joint || c.base, 1.1);
  const f = foot;
  aFill(ctx, [fx - 2.8 * f, fy + 0.2, fx + 6.4 * f, fy + 0.2, fx + 6.8 * f, fy - 1.8 * f, fx + 4 * f, fy - 2.6 * f, fx + 1.2 * f, fy - 4 * f, fx - 2.4 * f, fy - 3.4 * f], c.base, 1.4);
  for (const q of [2.6, 4.2, 5.6]) seg(ctx, fx + q * f, fy, fx + q * f, fy - 1.4 * f, 0.7, A_INK);
}
function heavySwing(phase, hit, rest, up, land) {
  const lerp = (p, q, t) => p.map((v, i) => mix(v, q[i], t));
  const wind = hit * 0.66;
  if (phase < wind) return { pose: lerp(rest, up, easeOutCubic(phase / wind)), slash: 0 };
  if (phase < hit + 0.07) { const t = easeInCubic(Math.min(1, ((phase - wind) / (hit + 0.07 - wind)) * 1.1)); return { pose: lerp(up, land, t), slash: 0.8 * t }; }
  const t = (phase - hit - 0.07) / (1 - hit - 0.07);
  return { pose: lerp(land, rest, t < 0.25 ? 0 : easeOutCubic((t - 0.25) / 0.75)), slash: Math.max(0, 0.7 - t * 2.4) };
}
/** Body pitch that goes with heavySwing: rears back, throws itself forward, recovers. */
function pitch(phase, hit, back, fwd) {
  const w = hit * 0.66, h = hit + 0.07;
  if (phase < w) return mix(0, back, easeOutCubic(phase / w));
  if (phase < h) return mix(back, fwd, easeInCubic((phase - w) / (h - w)));
  return mix(fwd, 0, (phase - h - 0.08) / (0.9 - h));
}

// =====================================================================================
// 1. TROLL — hunger on long legs. A stooped rack of bones hung with a pot belly; arms to
//    the ground, a nose that drips past the chin, stony scutes down the spine, and nobody
//    home behind the eyes. Drags a boulder lashed to a branch.
// =====================================================================================
const TR = { base: '#6c9690', light: '#a3c0ac', dark: '#48696a', joint: '#8bb0a4' };
const TR_D = { base: '#48696a', joint: '#587c7a' };
const PALE = '#cfd0a2', STONE = '#8f8d85', STONE_L = '#bab7aa';
function troll(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const breath = Math.sin(time * 1.7 + seed);
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.8 : breath * 0.4;
  const lag = isWalk ? Math.sin(phase * TAU - 1.1) : Math.sin(time * 1.7 + seed - 0.9) * 0.5;

  const rest = [-10.6 - stride * 1.4, -7.6 - bob * 0.4, -3.86 + stride * 0.04];
  let pose = rest, slash = 0;
  if (isAtk) ({ pose, slash } = heavySwing(phase, 0.58, rest, [-7, -42, -2.2], [15, -16.4, 0.54]));
  const [hx, hy, a] = pose;
  const lean = isAtk ? pitch(phase, 0.58, -0.16, 0.16) : stride * 0.05;

  const club = () => {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    aSlash(ctx, 24, -1.1, 0.1, slash);
    aLimb(ctx, -4.6, 0.2, 13, 0, 2, '#6d4a2b');
    const st = [8.4, -3, 11, -6, 16.4, -6.4, 20.4, -3.6, 21, 1.4, 18.4, 5.4, 12.6, 6, 8.8, 3.2];
    aFill(ctx, st, STONE, 1.6);
    flat(ctx, [11.4, -4.8, 16, -5.2, 19, -3, 14, -1.6], STONE_L);
    aHatch(ctx, st, 14, 1.6, 0.5);
    lines(ctx, 3.2, [9.4, -4.6, 17, 5.4], [10, 4.4, 16, -6]);
    for (const p of [[9.4, -4.6, 17, 5.4], [10, 4.4, 16, -6]]) seg(ctx, ...p, 1.5, ROPE, 'butt');
    ctx.restore();
  };

  // legs
  longLeg(ctx, 3.4, -15 + bob, 6 - stride * 5.4, -Math.max(0, -stride) * 2.4, 2.4, 3.2, TR_D);
  longLeg(ctx, -2.8, -15 + bob, -5 + stride * 5.4, -Math.max(0, stride) * 2.4, 2, 3.4, TR);

  ctx.save();
  ctx.translate(0, bob - 3.2); ctx.rotate(lean);
  // far arm hangs to the grass
  longArm(ctx, 6, -26, 13.6 - stride * 3.4 + (isAtk ? lean * -14 : 0), -4.4 + lag * 0.5, -3, 3.2, TR_D, 1.15);

  // scutes standing off the spine, then the stooped body
  for (const [x, y, s, r] of [[-7.6, -13.6, 2.6, -1.9], [-9.4, -18.6, 3.2, -1.7], [-9.4, -24, 3.6, -1.4], [-6.4, -28.8, 3.8, -0.8], [-1.6, -31.8, 3.2, -0.3]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(r);
    aFill(ctx, [-s * 0.8, 1.6, -s * 0.3, -s * 1.25, s * 0.9, 1.6], STONE, 1.2); flat(ctx, [0, 0.6, -s * 0.2, -s * 0.7, s * 0.5, 0.8], STONE_L);
    ctx.restore();
  }
  const body = [-5.4, -10.6, -9, -16, -10, -23, -7, -29, -1, -32, 5.6, -30.6, 7.8, -26, 6.4, -21.6, 10, -18.2, 11, -13.4, 8, -9.8, 1, -8.8];
  aFill(ctx, body, TR.base, 1.8);
  const belly = [0, -20, 5.4, -20.6, 9.2, -17.6, 10, -13.4, 7.4, -10.6, 2, -10, -1.4, -13, -1.8, -17];
  flat(ctx, belly, PALE);
  lines(ctx, 1, [-1.8, -17, 1.6, -15.8], [0, -20, 3, -19.2, 6.4, -20.8]);
  aHatch(ctx, body, -3.6, 1.6, 0.55);
  // ribs, slack chest, navel, warts
  lines(ctx, 0.9, [-3, -25.4, 0.6, -24.2], [-3.2, -23, 0.2, -21.8], [2, -23.4, 4.4, -22.4, 6.8, -23.6], [5.6, -14.6, 6.8, -15], [2.4, -12, 6, -11.4]);
  for (const [x, y] of [[-5.6, -20], [-6.8, -16.4], [-3.4, -14.4], [3, -27.4]]) disc(ctx, x, y, 0.9, TR.light, 0.7);
  // loin rag and rope, gnawed skull
  aFill(ctx, [-6, -11.6, 9, -11.6, 8.4, -8, 5.4, -8.6, 3.4 + lag * 0.6, -5, 0, -8.2, -3 + lag * 0.5, -6, -6.4, -8.6], '#7b5735', 1.4);
  aHatch(ctx, [-6, -11.6, 9, -11.6, 8.4, -8, 5.4, -8.6, 3.4, -5, 0, -8.2, -3, -6, -6.4, -8.6], 0, 1.4, 0.5);
  seg(ctx, -6.2, -11.4, 9.2, -11.4, 1.8, ROPE, 'butt');
  ctx.save(); ctx.translate(-4.4, -11.4); ctx.rotate(-lag * 0.2);
  aFill(ctx, [-2, 0.4, 2, 0.4, 2.2, 3, 1.2, 4.8, -1.2, 4.8, -2.2, 3], BONE, 1);
  ctx.fillStyle = A_INK; ctx.fillRect(-1.3, 2, 1, 1.1); ctx.fillRect(0.4, 2, 1, 1.1); ctx.restore();

  if (a < -1.2 && a > -3.2) club();

  // head on a long neck, pushed out in front
  const g = isAtk ? (phase > 0.2 && phase < 0.78 ? 0.5 : 0.15) : 0.12 + 0.05 * breath;
  const r = 6.5;
  aLimb(ctx, 1, -28.4, 7.4, -28.6 + breath * 0.2, 6, TR.base);
  ctx.save();
  ctx.translate(9.6, -31.6 + breath * 0.3 + (isWalk ? stride * 0.5 : 0));
  ctx.rotate(0.06 + lag * 0.04 - lean * 0.6);
  aFill(ctx, mul([0.7, -0.44, 1.5, -0.72, 2.0, -0.52, 1.44, -0.24, 0.86, 0.1], r), TR.dark, 1.2);
  aFill(ctx, mul([-0.92, 0.2, -0.98, -0.5, -0.56, -1.0, 0.3, -1.08, 0.84, -0.66, 0.92, 0.2], r), TR.base, 1.5);
  const jaw = mul([-1.0, 0, 0.94, 0.06, 1.14, 0.64, 0.98, 1.24 + g, 0.3, 1.52 + g, -0.62, 1.34 + g, -1.14, 0.7], r);
  aFill(ctx, jaw, TR.base, 1.5);
  aHatch(ctx, jaw, -r * 0.46, 1.4, 0.5);
  flat(ctx, mul([-0.4, 1.16 + g, 0.86, 1.06 + g, 0.76, 1.24 + g, 0.24, 1.4 + g, -0.5, 1.22 + g], r), TR.light);
  aFill(ctx, mul([-0.92, 0.5, 0, 0.72, 1.02, 0.52, 0.94, 0.86 + g, 0.2, 1.08 + g, -0.68, 0.9 + g], r), '#3b1a20', 1);
  flat(ctx, mul([-0.4, 0.9 + g, 0.1, 0.74 + g, 0.5, 0.9 + g, 0.1, 1.0 + g], r), '#b4636a');
  for (const [x, y, h, w] of [[-0.66, 0.9, -0.42, 0.13], [-0.18, 1.0, -0.26, 0.11], [0.72, 0.9, -0.34, 0.12]]) aFill(ctx, mul([x - w, y + g, x + w * 0.3, y + h + g, x + w, y + g], r), BONE, 0.8);
  aFill(ctx, mul([-0.36, 0.62, -0.26, 0.94, -0.12, 0.68], r), BONE, 0.8);
  // mismatched eyes, sagging lids
  flat(ctx, mul([-0.78, -0.42, 0.9, -0.46, 0.88, 0.14, -0.7, 0.2], r), TR.dark);
  disc(ctx, -0.36 * r, -0.12 * r, 2.2, '#ffe98a', 1.1); disc(ctx, 0.58 * r, -0.16 * r, 1.6, '#ffe98a', 1.1);
  disc(ctx, -0.26 * r, -0.02 * r, 0.8, A_INK, 0); disc(ctx, 0.66 * r, -0.24 * r, 0.7, A_INK, 0);
  aFill(ctx, mul([-0.86, -0.46, -0.4, -0.74, 0.1, -0.5, 0.5, -0.68, 0.9, -0.54, 0.86, -0.36, 0.1, -0.28, -0.3, -0.42, -0.8, -0.26], r), TR.light, 1);
  // the nose
  const nose = mul([-0.04, -0.4, 0.26, -0.4, 0.44, 0.08, 0.98, 0.4, 1.36 + lag * 0.03, 0.96, 1.34 + lag * 0.05, 1.5, 0.98 + lag * 0.04, 1.62, 0.76, 1.34, 0.72, 0.94, 0.14, 0.6, -0.14, 0.3], r);
  aFill(ctx, nose, TR.light, 1.4);
  flat(ctx, mul([0.96, 0.8, 1.26, 1.0, 1.24, 1.42, 1.0, 1.5, 0.86, 1.28], r), '#c98f86');
  disc(ctx, 0.56 * r, 0.36 * r, 0.85, '#c98f86', 0.8);
  // ears and lank hair
  aFill(ctx, mul([0.4, -1.0, 0.1, -1.3, -0.5, -1.36, -1.1, -1.0, -1.46 - lag * 0.08, -0.3, -1.6 - lag * 0.12, 0.5, -1.24 - lag * 0.06, 0.1, -1.1 - lag * 0.08, 0.7, -0.9, 0, -0.76, -0.5, -0.3, -0.84], r), '#2b2723', 1);
  aFill(ctx, mul([-0.72, -0.36, -1.5, -1.0, -2.5, -1.06 - lag * 0.05, -1.86, -0.62, -2.0, -0.36, -1.5, -0.26, -1.4, 0.06, -0.8, 0.24], r), TR.base, 1.3);
  flat(ctx, mul([-0.96, -0.3, -1.5, -0.72, -1.96, -0.82, -1.5, -0.46, -1.1, -0.1], r), '#c08a83');
  const drip = (time * 0.6 + seed * 0.13) % 1;
  seg(ctx, 0.86 * r, (1.0 + g) * r, 0.88 * r, (1.0 + g) * r + 1 + drip * 4.4, 0.9, '#c9e6d0');
  ctx.restore();

  if (!(a < -1.2 && a > -3.2)) club();
  longArm(ctx, -5.4, -26.4, hx, hy, isAtk ? 2 : 3, 3.6, TR, 1.15);
  aFill(ctx, [-10, -23, -9.4, -28, -5.4, -30, -1.8, -27, -2.6, -23.2, -6, -21.6], STONE, 1.4);
  flat(ctx, [-8, -27, -5.4, -28.6, -3.2, -26.6, -5.8, -25.4], STONE_L);
  aHatch(ctx, [-10, -23, -9.4, -28, -5.4, -30, -1.8, -27, -2.6, -23.2, -6, -21.6], -6, 1.4, 0.55);
  ctx.restore();
}

// =====================================================================================
// 2. GIANT — the village drunk, forty feet tall. Bandy legs, sagging gut, stooped neck and a
//    lantern jaw with three teeth; dressed in stitched hides and rope. Club on the shoulder,
//    ale keg in the other fist.
// =====================================================================================
const GI = { base: '#d6a27e', light: '#efc8a2', dark: '#a87657', joint: '#cf7f63' };
const GI_D = { base: '#a87657', joint: '#a3614c' };
const HAIR = '#4a2d1c', RUDDY = '#cc6a54', HIDE = '#7d5735', HIDE_L = '#a07848';
function giant(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const breath = Math.sin(time * 1.2 + seed);
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : breath * 0.4;
  const lag = isWalk ? Math.sin(phase * TAU - 1.2) : Math.sin(time * 1.2 + seed - 1) * 0.5;

  const rest = [-2.6, -25.4, -2.3 + lag * 0.02];
  let pose = rest, slash = 0;
  if (isAtk) ({ pose, slash } = heavySwing(phase, 0.6, rest, [-9, -45, -2.3], [15, -22, 0.62]));
  const [hx, hy, a] = pose;
  const lean = isAtk ? pitch(phase, 0.6, -0.14, 0.17) : isWalk ? stride * 0.06 : breath * 0.015;

  const club = () => {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    aSlash(ctx, 32, -1, 0.1, slash);
    const tr = [-5, -1.7, 8, -2, 18, -3.8, 27, -5.4, 31, -3.4, 31.6, 1.4, 29, 5, 19, 4.4, 8, 2.2, -5, 1.7];
    aFill(ctx, tr, '#76502d', 1.6);
    flat(ctx, [10, -1.4, 26, -4, 29, -2.6, 14, -0.4], '#97703f');
    aHatch(ctx, tr, 40, 1.8, 0.35);
    aFill(ctx, [19, -4.6, 21.6, -5, 21.8, 5, 19.2, 4.8], IRON_D, 1);
    for (const [x, y, d] of [[15.6, -3.2, -1], [25, -5, -1], [16.4, 3.8, 1], [24.6, 4.8, 1], [29.6, -4.2, -1]]) aFill(ctx, [x - 1.3, y, x + 0.5, y + d * 4.4, x + 1.5, y], IRON, 1);
    disc(ctx, 26, 0.4, 1, IRON, 0.8);
    for (const q of [-3, -1]) seg(ctx, q, -2, q + 0.6, 2, 1.2, ROPE, 'butt');
    ctx.restore();
  };

  // bandy legs: one in a rag stocking, both bare-footed
  longLeg(ctx, 4, -18 + bob, 6 - stride * 6, -Math.max(0, -stride) * 2.6, 2.6, 3.8, GI_D, 1);
  const nx = -5 + stride * 6, ny = -Math.max(0, stride) * 2.6;
  longLeg(ctx, -3, -18 + bob, nx, ny, 1.8, 4, GI, 1.05);
  aFill(ctx, [nx - 2.6, ny - 3.6, nx + 2, ny - 4, nx + 2.4, ny - 7.6, nx - 1.6, ny - 7.6], '#b9ab84', 1.1);
  seg(ctx, nx - 2, ny - 5.8, nx + 2.2, ny - 5, 0.8, A_INK, 'butt');

  ctx.save();
  ctx.translate(0, bob - 2.4); ctx.rotate(lean);

  // far arm with the keg
  const kx = 15.4 - stride * 2 - (isAtk ? lean * 24 : 0), ky = -19 + lag * 0.6 - (isAtk ? Math.abs(lean) * 14 : 0);
  ctx.save(); ctx.translate(kx + 0.6, ky + 1); ctx.rotate(-lag * 0.16 - lean);
  const keg = [-4, 0.6, 4, 0.6, 5, 4.6, 4, 8.8, -4, 8.8, -5, 4.6];
  aFill(ctx, keg, '#9a6b3a', 1.5); aHatch(ctx, keg, -1, 1.4, 0.45);
  for (const q of [2.4, 7]) seg(ctx, -4.6, q, 4.6, q, 1.5, IRON_D, 'butt');
  disc(ctx, 1, 4.7, 1, A_INK, 0);
  if (isWalk || isAtk) { disc(ctx, 3.4, -1.6 - Math.abs(lag) * 1.6, 0.9, '#f3d98a', 0.7); disc(ctx, 5.4, 0.2 - Math.abs(lag), 0.7, '#f3d98a', 0.6); }
  ctx.restore();
  longArm(ctx, 6, -30, kx, ky, -2.4, 3.6, GI_D, 1.05);

  // body: narrow shoulders sliding into an enormous gut
  const body = [-6, -14.4, -9, -19.6, -9, -27, -6.6, -32.4, -1, -34.6, 4.8, -33.4, 7.4, -29, 8, -26.4, 13.4, -22.4, 15, -17, 11.4, -13, 0, -12.6];
  aFill(ctx, body, GI.base, 1.8);
  flat(ctx, [3.4, -24, 8, -24.6, 12.6, -21, 13.4, -17.4, 10, -14.8, 4, -16], GI.light);
  // hide jerkin on one strap, bursting open over the gut
  const jerkin = [-6.2, -14.6, -9, -19.8, -9, -27, -6.6, -32.4, -2, -34.2, 1.4, -31.6, 2.6, -27, 0.4, -23, 0.2, -18, 2, -13.4];
  aFill(ctx, jerkin, HIDE, 1.5);
  flat(ctx, [-2.4, -32.4, 0.6, -31, 1.4, -27.2, -1, -25.6], HIDE_L);
  aHatch(ctx, jerkin, -3.2, 1.6, 0.6);
  lines(ctx, 1.1, [-8.4, -22.4, -0.6, -21]);
  for (const q of [-7.4, -5.2, -3, -1]) seg(ctx, q, -23.6 + (q + 8) * 0.18, q + 0.4, -20.4 + (q + 8) * 0.18, 0.9, ROPE);
  for (const q of [-29.4, -26, -18, -15]) seg(ctx, 0.2, q, 3.4, q + 0.6, 0.9, ROPE);
  lines(ctx, 0.9, [9, -17.4, 10.4, -17.9], [4.6, -24.6, 7.4, -25.2], [5, -14.6, 9.6, -15]);
  for (const [x, y] of [[4, -29.6], [5.4, -28.4], [4.4, -27.4]]) seg(ctx, x, y, x + 0.7, y + 1.2, 0.8, HAIR);
  // patched kilt, rope belt, trophies: a knight's shield and a skull
  const kilt = [-7, -14.4, 10.4, -14.4, 10.6, -9.4, 7, -10.4, 4.4 + lag * 0.5, -8, 0.4, -10.4, -3.4 + lag * 0.5, -8, -8, -10];
  aFill(ctx, kilt, '#c9b98d', 1.5); aHatch(ctx, kilt, -1, 1.5, 0.45);
  aFill(ctx, [5.6, -13, 9, -13, 9, -10.6, 6, -10.8], A_GULES, 0.9);
  seg(ctx, -7.2, -14.6, 11, -14.6, 2.2, ROPE, 'butt');
  lines(ctx, 0.7, [-5, -15.6, -4, -13.6], [-2, -15.6, -1, -13.6], [1, -15.6, 2, -13.6], [4, -15.6, 5, -13.6], [7, -15.6, 8, -13.6]);
  ctx.save(); ctx.translate(-3, -14.4); ctx.rotate(-lag * 0.18);
  aFill(ctx, [-3.4, 0.2, 3.4, 0.2, 3.4, 4.6, 0, 8.6, -3.4, 4.6], '#3a63a8', 1.3);
  flat(ctx, [-2.4, 4.2, 0, 1.8, 2.4, 4.2, 2.4, 5.6, 0, 3.4, -2.4, 5.6], A_OR);
  ctx.restore();
  ctx.save(); ctx.translate(3.2, -14); ctx.rotate(-lag * 0.25);
  aFill(ctx, [-1.7, 0.4, 1.7, 0.4, 1.9, 2.6, 1, 4.2, -1, 4.2, -1.9, 2.6], BONE, 0.9);
  ctx.fillStyle = A_INK; ctx.fillRect(-1.1, 1.8, 0.9, 0.9); ctx.fillRect(0.3, 1.8, 0.9, 0.9); ctx.restore();

  const behind = a < -1.2;
  if (behind) club();

  // stooped neck, lantern-jawed head
  const g = isAtk ? (phase > 0.2 && phase < 0.8 ? 0.42 : 0.1) : 0.04 + 0.04 * breath;
  const r = 6;
  aLimb(ctx, 0.6, -31, 6, -33.6, 6, GI.base);
  ctx.save();
  ctx.translate(7.4, -38 + breath * 0.3 + (isWalk ? stride * 0.5 : 0));
  ctx.rotate(0.07 + lag * 0.05 - lean * 0.5);
  aFill(ctx, mul([0.84, -0.3, 1.3, -0.46, 1.34, 0.02, 0.9, 0.2], r), GI.dark, 1.1);
  aFill(ctx, mul([-0.86, 0.2, -0.94, -0.6, -0.56, -1.14, 0.2, -1.24, 0.74, -0.86, 0.9, 0.2], r), GI.base, 1.5);
  const jaw = mul([-0.96, 0, 0.96, 0, 1.3, 0.66, 1.28, 1.3 + g, 0.7, 1.66 + g, -0.4, 1.56 + g, -1.08, 0.94], r);
  aFill(ctx, jaw, GI.base, 1.5);
  flat(ctx, mul([-0.9, 0.7, -0.5, 0.86, 0.3, 1.12 + g, 1.16, 0.9 + g, 1.16, 1.24 + g, 0.66, 1.54 + g, -0.36, 1.44 + g, -0.94, 0.92], r), '#b98c70');
  aHatch(ctx, jaw, -r * 0.36, 1.4, 0.5);
  for (const [x, y] of [[0.1, 1.3], [0.42, 1.42], [0.74, 1.34], [0.98, 1.14], [-0.2, 1.24]]) seg(ctx, x * r, (y + g) * r, x * r + 0.3, (y + g) * r + 0.8, 0.7, HAIR);
  // crooked grin, three good teeth
  aFill(ctx, mul([-0.66, 0.46, 0.2, 0.7, 1.12, 0.5, 1.06, 0.84 + g, 0.34, 1.04 + g, -0.42, 0.86 + g], r), '#43181a', 1);
  aFill(ctx, mul([-0.36, 0.56, -0.04, 0.64, -0.08, 0.9, -0.34, 0.82], r), BONE, 0.8);
  aFill(ctx, mul([0.28, 1.0 + g, 0.3, 0.72 + g * 0.8, 0.58, 0.7 + g * 0.8, 0.6, 0.98 + g], r), BONE, 0.8);
  aFill(ctx, mul([0.8, 0.94 + g, 0.8, 0.64 + g * 0.8, 1.02, 0.62 + g * 0.8, 1.04, 0.86 + g], r), BONE, 0.8);
  // one wide eye, one squint
  disc(ctx, -0.32 * r, -0.2 * r, 1.9, '#f7f0da', 1.1); disc(ctx, -0.2 * r, -0.14 * r, 0.7, A_INK, 0);
  disc(ctx, 0.56 * r, -0.16 * r, 1.4, '#f7f0da', 1); disc(ctx, 0.5 * r, -0.12 * r, 0.6, A_INK, 0);
  lines(ctx, 0.8, [-0.6 * r, 0.22 * r, -0.2 * r, 0.24 * r], [0.5 * r, 0.14 * r, 0.84 * r, 0.1 * r]);
  aFill(ctx, mul([-0.78, -0.56, -0.3, -0.8, 0.1, -0.54, 0.86, -0.56, 0.86, -0.36, 0.12, -0.32, -0.3, -0.6, -0.74, -0.36], r), HAIR, 0.9);
  // broken red nose
  aFill(ctx, mul([0.0, -0.26, 0.32, -0.26, 0.36, 0.0, 0.76, 0.24, 0.68, 0.54, 0.24, 0.62, -0.12, 0.46, -0.02, 0.1], r), RUDDY, 1.3);
  flat(ctx, mul([0.34, 0.12, 0.6, 0.24, 0.5, 0.36, 0.3, 0.28], r), '#ea9a7e');
  // jug ear with a ring, greasy topknot
  aFill(ctx, mul([-0.76, -0.34, -1.3, -0.62, -1.5, -0.2, -1.24, 0.3, -0.8, 0.26], r), GI.base, 1.2);
  flat(ctx, mul([-0.92, -0.2, -1.22, -0.36, -1.28, -0.12, -1.06, 0.1], r), RUDDY);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.arc(-1.2 * r, 0.52 * r, 1.4, 0, TAU); }, 0.9, A_OR);
  aFill(ctx, mul([-0.3, -1.4, 0.06, -1.44, 0.1, -1.86, -0.3 - lag * 0.06, -2.3, -1.0 - lag * 0.16, -2.26, -1.9 - lag * 0.3, -1.5, -1.76 - lag * 0.26, -1.1, -1.3 - lag * 0.16, -1.6, -0.7, -1.76], r), HAIR, 1.3);
  aFill(ctx, mul([-0.4, -1.06, 0.1, -1.12, 0.12, -1.5, -0.36, -1.44], r), ROPE, 1);
  lines(ctx, 0.9, [0.3 * r, -1.0 * r, 0.56 * r, -0.72 * r], [0.24 * r, -0.76 * r, 0.6 * r, -0.94 * r]);
  ctx.restore();

  if (!behind) club();
  longArm(ctx, -5.8, -29.6, hx, hy, isAtk && phase > 0.12 && phase < 0.88 ? 2.4 : 5.4, 4.2, GI, 1.05);
  // wolf-pelt scrap tied on the shoulder
  const fur = [-10.6, -25, -9.8, -30.6, -6, -33.6, -1.6, -31.6, -1.8, -27.4, -3.6, -28, -4.4, -25, -6.2, -26.6, -7.8, -23.6, -8.8, -25.8];
  aFill(ctx, fur, '#8b8478', 1.4); aHatch(ctx, fur, -5.6, 1.4, 0.55);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: ORK_UNIT_TYPES[id], wide: true, heavy: true, toppleFwd: true, ...def });
reg('ork_troll', { paint: troll, shadow: [12, 5.2], reach: [33, -6] });
reg('ork_giant', { paint: giant, shadow: [12, 5.2], reach: [40, -2] });
