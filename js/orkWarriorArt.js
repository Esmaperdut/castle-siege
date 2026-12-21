// js/orkWarriorArt.js
// The four orks, drawn around one shared anatomy: Orc Boyz, Savage Ork, Black Ork, Shaman.
// Painter contract as in js/woodcutArt.js: feet at (0,0), facing +X.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';
import { ORK_UNIT_TYPES } from './orkArt.js';

const {
  TAU, A_INK, A_OR, A_GULES, A_AZURE, easeOutCubic, easeInCubic, trace, seg, aFill, aHatch, aLimb, aSlash, inkCurve,
} = WOODCUT_KIT;

const BONE = '#efe6c8', IRON = '#a4a8a6', IRON_D = '#6b6e70', WOOD = '#74502b', HIDE = '#5a3d24';
// deeper and mossier than the goblins' lime, so the two never blur together in a mob
const ORK = { base: '#5e8038', light: '#83a64c', dark: '#435c28' };
const SAVAGE = { base: '#6f933f', light: '#96b957', dark: '#4e6a2c' };
const BLACK = { base: '#4a6a34', light: '#6b8b48', dark: '#344b25' };
const ELDER = { base: '#6d8a52', light: '#92ab6f', dark: '#4e643b' };

const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const mul = (pts, r) => pts.map((v) => v * r);
const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function disc(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}

// ---------------------------------------------------------------- the shared ork anatomy
/**
 * Ork head, three-quarter view: small skull, slab brow, flat snout and a jaw wider than the
 * skull with two big tusks. o.cover(r) paints headgear over the skull; tusks go on last.
 */
function orkHead(ctx, x, y, r, sk, o = {}) {
  const { gape = 0, eye = '#ff4a26', tusk = 1, ears = true, rot = 0 } = o;
  const g = gape;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (ears) aFill(ctx, mul([0.75, -0.42, 1.6, -0.72, 1.3, -0.1, 0.85, 0.05], r), sk.dark, 1.1);
  const skull = mul([-0.82, 0.1, -0.78, -0.66, -0.34, -1.0, 0.46, -1.02, 0.88, -0.7, 0.98, 0.1], r);
  aFill(ctx, skull, sk.base, 1.5);
  // jaw
  const jaw = mul([-0.98, 0.04, 1.12, 0, 1.4, 0.5, 1.2, 1.12 + g, 0.3, 1.36 + g, -0.72, 1.16 + g, -1.16, 0.55], r);
  aFill(ctx, jaw, sk.base, 1.6);
  flat(ctx, mul([-0.4, 0.92 + g, 0.3, 1.0 + g, 1.08, 0.86 + g, 0.98, 1.06 + g, 0.3, 1.22 + g, -0.5, 1.06 + g], r), sk.light);
  aHatch(ctx, jaw, -r * 0.42, 1.4, 0.5);
  // mouth
  aFill(ctx, mul([-0.72, 0.5, 0.25, 0.58, 1.1, 0.46, 1.04, 0.66 + g, 0.25, 0.82 + g, -0.64, 0.7 + g], r), '#3a1512', 0.9);
  if (g > 0.12) flat(ctx, mul([-0.3, 0.7 + g, 0.3, 0.5 + g, 0.8, 0.68 + g, 0.25, 0.8 + g], r), '#b8483a');
  // eyes sunk under one heavy brow
  flat(ctx, mul([-0.62, -0.3, 0.92, -0.32, 0.88, 0.12, -0.56, 0.12], r), '#1c140c');
  flat(ctx, mul([-0.48, -0.2, 0.0, 0.0, -0.06, 0.12, -0.42, 0.06], r), eye);
  flat(ctx, mul([0.4, 0.0, 0.8, -0.2, 0.76, 0.06, 0.44, 0.12], r), eye);
  aFill(ctx, mul([-0.78, -0.6, 0.16, -0.36, 1.0, -0.64, 1.02, -0.34, 0.18, -0.02, -0.76, -0.28], r), sk.light, 1);
  // flat snout
  aFill(ctx, mul([0.02, -0.02, 0.36, -0.02, 0.62, 0.36, 0.2, 0.46, -0.16, 0.36], r), sk.light, 1);
  ctx.fillStyle = A_INK;
  ctx.fillRect(r * 0.0, r * 0.26, 0.9, 0.7); ctx.fillRect(r * 0.32, r * 0.26, 0.9, 0.7);
  if (o.paint) o.paint(r);
  if (o.cover) o.cover(r);
  if (ears) aFill(ctx, mul([-0.72, -0.34, -1.75, -0.72, -1.4, -0.3, -1.5, 0.02, -0.82, 0.22], r), sk.base, 1.2);
  // tusks
  const T = tusk;
  aFill(ctx, mul([-0.6, 0.78 + g, -0.74, 0.3 + g * 0.5, -0.56, -0.02 * T - 0.1 * (T - 1) + g * 0.5, -0.34, 0.36 + g * 0.6, -0.22, 0.82 + g], r), BONE, 1);
  aFill(ctx, mul([0.72, 0.78 + g, 0.86, 0.34 + g * 0.6, 1.12, -0.06 * T - 0.1 * (T - 1) + g * 0.5, 1.18, 0.34 + g * 0.5, 1.04, 0.74 + g], r), BONE, 1);
  ctx.restore();
}
/** Short tree-trunk legs under all that shoulder. */
function trunkLegs(ctx, stride, c, foot, { spread = 4.8, hip = -8, lift = 2, bob = 0, w = 3.8, toes = true } = {}) {
  for (const s of [1, -1]) {
    const fx = s * spread - s * stride * spread * 0.9, fy = -Math.max(0, s * -stride) * lift;
    aLimb(ctx, s * 2.6, hip + bob, fx, fy - 2.6, w, s > 0 ? c.dark : c.base);
    aFill(ctx, [fx - 3.2, fy + 0.2, fx + 5, fy + 0.2, fx + 4.6, fy - 2, fx + 2, fy - 3.4, fx - 3, fy - 3.2], foot, 1.4);
    if (toes) { seg(ctx, fx + 1.8, fy, fx + 1.8, fy - 1.5, 0.7, A_INK); seg(ctx, fx + 3.4, fy, fx + 3.4, fy - 1.3, 0.7, A_INK); }
  }
}
/** Gorilla arm along +X: bicep, flaring forearm, fist at x = 11.5. weapon() draws in the fist's space. */
function bigArm(ctx, x, y, a, wrist, c, weapon, o = {}) {
  const { w = 4, slash = 0, cuff = HIDE, R = 20 } = o;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  if (slash) aSlash(ctx, R, -1.0, 0.2, slash);
  if (weapon) { ctx.save(); ctx.translate(11.5, 0); ctx.rotate(wrist); weapon(); ctx.restore(); }
  aLimb(ctx, 0.5, 0, 5, 0, w, c.base);
  const fore = [4.6, -w * 0.45, 10.4, -w * 0.72, 10.4, w * 0.72, 4.6, w * 0.45];
  aFill(ctx, fore, c.base, 1.3);
  if (cuff) aFill(ctx, [7.4, -w * 0.72, 10, -w * 0.78, 10, w * 0.78, 7.4, w * 0.72], cuff, 1);
  if (o.arm) o.arm();
  disc(ctx, 11.8, 0, w * 0.62, o.fist || c.base, 1.2);
  ctx.restore();
}
/** Overhead chop: hangs behind the hip, comes over the top, lands in front. */
const REST = -3.95, UP = -2.35, HIT = 0.42;
function chop(phase, hit) {
  const wind = hit * 0.62;
  if (phase < wind) return { a: mix(REST, UP, easeOutCubic(phase / wind)), slash: 0 };
  if (phase < hit + 0.08) { const t = (phase - wind) / (hit + 0.08 - wind); return { a: mix(UP, HIT, easeInCubic(Math.min(1, t * 1.15))), slash: 0.8 * t }; }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: mix(HIT, REST, t < 0.2 ? 0 : easeOutCubic((t - 0.2) / 0.8)), slash: 0.7 * (1 - t) * (t < 0.4 ? 1 : 0) };
}
const wristFor = (a) => (a < UP ? mix(2.1, 0.3, (a - REST) / (UP - REST)) : mix(0.3, -0.12, (a - UP) / (HIT - UP)));

// =====================================================================================
// 1. ORC BOYZ — the shield wall. A huge round shield painted with a snarling face, and a
//    cleaver held ready behind. Three shields and three heads, so a mob never repeats.
// =====================================================================================
function orcBoy(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, state } = k;
  const v = ((seed % 3) + 3) % 3;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.8 : Math.sin(time * 2.6 + seed) * 0.45;
  const lag = isWalk ? Math.sin(phase * TAU - 1.1) : Math.sin(time * 2.4 + seed) * 0.4;
  trunkLegs(ctx, stride, { base: '#6d4a33', dark: '#503524' }, '#3a2c20', { bob, toes: false });
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.05 + stride * 0.06);

  const torso = [-9.6, -18.6, -7, -23.6, 1, -25.4, 8.4, -22, 9.4, -15, 6.4, -6.6, -5.8, -6.6, -8.6, -12];
  aFill(ctx, torso, ORK.base, 1.8);
  aHatch(ctx, torso, -3.6, 1.6, 0.55);
  // hide vest and belt
  aFill(ctx, [-8.6, -21.4, -3.4, -24.4, 0.4, -14, -0.6, -6.8, -5.8, -6.8, -8.4, -12.6], HIDE, 1.3);
  aHatch(ctx, [-8.6, -21.4, -3.4, -24.4, 0.4, -14, -0.6, -6.8, -5.8, -6.8, -8.4, -12.6], -4, 1.5, 0.5);
  aFill(ctx, [-6.4, -8.8, 6.8, -8.8, 6.6, -6, -6, -6], '#33241a', 1.1);
  aFill(ctx, [-3, -6.4, 2.6, -6.4, 3.4 + lag * 0.4, -1.2, 0.2, -2.6, -3.4 + lag * 0.3, -0.8], A_GULES, 1.1);

  // head low between the shoulders
  const beat = state === 'idle' ? Math.pow(Math.max(0, Math.sin(time * 4.2 + seed)), 8) : 0;
  orkHead(ctx, 3, -23, 5.5, ORK, {
    gape: isAtk ? 0.35 : beat * 0.12,
    cover: (r) => {
      if (v === 0) { // topknot
        aFill(ctx, mul([-0.2, -1.2, 0.22, -1.22, 0.36, -1.66, -0.1 + lag * 0.08, -2.2, -0.9 + lag * 0.2, -2.1, -1.7 + lag * 0.3, -1.35, -1.0 + lag * 0.18, -1.55, -0.45, -1.6], r), '#201c18', 1.2);
        aFill(ctx, mul([-0.26, -0.94, 0.28, -0.96, 0.26, -1.34, -0.24, -1.32], r), A_GULES, 0.9);
      } else if (v === 1) { // spiked iron pot
        aFill(ctx, mul([-0.14, -1.2, 0.08, -1.95, 0.3, -1.2], r), IRON, 1);
        const pot = mul([-0.98, -0.44, -0.86, -1.02, -0.36, -1.36, 0.5, -1.38, 0.98, -1.02, 1.12, -0.5, 0.18, -0.36], r);
        aFill(ctx, pot, IRON_D, 1.4);
        aHatch(ctx, pot, 0, 1.4, 0.5);
      } else { // rag
        aFill(ctx, mul([-0.8, -0.8, -1.9, -1.0 + lag * 0.12, -1.7, -0.5 + lag * 0.12, -0.7, -0.5], r), A_GULES, 1);
        aFill(ctx, mul([-0.9, -0.46, -0.74, -0.98, -0.3, -1.22, 0.5, -1.24, 0.94, -0.92, 1.06, -0.56, 0.16, -0.42], r), A_GULES, 1.2);
      }
    },
  });

  // the shield: a face of its own
  let push = 0;
  if (isAtk) push = phase < 0.3 ? -phase * 5 : phase < 0.62 ? -1.5 : Math.sin(((phase - 0.62) / 0.38) * Math.PI) * 3.4;
  ctx.save();
  ctx.translate(8 + push, -10 + beat * 0.6);
  ctx.scale(0.88, 1);
  const [field, ink2, eye] = [[A_GULES, BONE, A_OR], ['#d9cfae', A_GULES, A_GULES], ['#33353c', A_OR, A_OR]][v];
  disc(ctx, 0, 0, 8.4, IRON_D, 1.7);
  disc(ctx, 0, 0, 6.8, field, 1);
  for (const px of [-2.6, 2.6]) seg(ctx, px, -6, px, 6, 0.6, 'rgba(23,17,10,0.45)', 'butt');
  aFill(ctx, [-4.8, -3.8, -0.8, -1.4, -3.8, -0.4], eye, 0.8);
  aFill(ctx, [4.8, -3.8, 0.8, -1.4, 3.8, -0.4], eye, 0.8);
  aFill(ctx, [-5.2, 1, -3.6, 3.6, -2.2, 1.6, -0.8, 4.2, 0.6, 1.6, 2, 4.2, 3.4, 1.6, 4.6, 3.4, 5.4, 0.8, 0, 0.6], ink2, 0.8);
  for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + 0.5; disc(ctx, Math.cos(q) * 7.6, Math.sin(q) * 7.6, 0.6, BONE, 0); }
  ctx.restore();

  // cleaver arm
  const c = isAtk ? chop(phase, 0.48) : { a: REST + stride * 0.12, slash: 0 };
  bigArm(ctx, -6.6, -19.8, c.a, wristFor(c.a), ORK, () => {
    aLimb(ctx, -2, 0, 5, 0, 1.4, WOOD);
    const bl = [4, -2, 14.6, -4.4, 15.4, -1.2, 14.2, 0, 15.6, 1.4, 14.2, 4.4, 4, 2.6];
    aFill(ctx, bl, IRON, 1.4);
    aHatch(ctx, bl, 8, 1.4, 0.45);
    seg(ctx, 5, 1.8, 13.6, 3.2, 0.9, '#f4f2e6', 'butt');
  }, { slash: c.slash, R: 24 });
  // shoulder plate
  aFill(ctx, [-11.4, -18.4, -10.4, -23, -6, -25, -2, -22.6, -2.6, -18.6, -7, -17], IRON_D, 1.4);
  aFill(ctx, [-9.4, -23.4, -9.6, -27.4, -6.4, -24.6], BONE, 1);
  ctx.restore();
}

// =====================================================================================
// 2. SAVAGE ORK — the berserker. No armour at all: bare muscle, blue war-paint, a red mane
//    from brow to spine, and two stone axes flung wide. Always mid-roar.
// =====================================================================================
function savageOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.4 : Math.sin(time * 3.4 + seed) * 0.6;
  const lag = isWalk ? Math.sin(phase * TAU * 2 - 1) : Math.sin(time * 5 + seed) * 0.5;
  trunkLegs(ctx, stride, SAVAGE, SAVAGE.base, { spread: 5.4, bob, lift: 2.8 });
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.17 : 0.09);

  const axe = () => {
    aLimb(ctx, -3, 0, 9, 0, 1.4, WOOD);
    const h = [5.6, -1.6, 7.2, -6.4, 11.8, -5.8, 12.4, -2, 11.4, 1.8, 6, 1.8];
    aFill(ctx, h, '#9a968a', 1.3);
    aHatch(ctx, h, 8.6, 1.4, 0.45);
    seg(ctx, 6.4, -1.6, 9.6, 1.4, 0.9, BONE); seg(ctx, 9.6, -1.6, 6.4, 1.4, 0.9, BONE);
  };
  const rings = () => { seg(ctx, 2.4, -2, 2.4, 2, 1.1, A_AZURE, 'butt'); seg(ctx, 4.4, -2, 4.4, 2, 1.1, A_AZURE, 'butt'); };

  // far arm: thrown up and forward; second blow of the pair
  let fa = -0.5 - stride * 0.2 + (isWalk ? 0 : Math.sin(time * 3 + seed) * 0.06), fw = -1.1;
  if (isAtk) {
    const p = phase;
    if (p < 0.5) { fa = mix(-0.5, -1.5, p / 0.5); } else if (p < 0.72) { const t = easeInCubic((p - 0.5) / 0.22); fa = mix(-1.5, 0.6, t); fw = mix(-1.1, 0.1, t); } else { const t = (p - 0.72) / 0.28; fa = mix(0.6, -0.5, t); fw = mix(0.1, -1.1, t); }
  }
  bigArm(ctx, 6.4, -20.4, fa, fw, { base: SAVAGE.dark }, axe, { cuff: HIDE, arm: rings });

  // mane down the spine
  const m = lag * 0.9;
  aFill(ctx, [-2, -29, -7 + m, -31.4, -6.6, -27.6, -12 + m, -28, -10, -24.2, -14.6 + m, -22.4, -11.4, -20, -14 + m, -16, -8.4, -15.6, -3, -20], A_GULES, 1.4);
  const torso = [-10.2, -19.4, -7, -24.6, 1.6, -26, 9.6, -22, 9, -14.4, 5.4, -6.8, -4.6, -6.8, -8, -13];
  aFill(ctx, torso, SAVAGE.base, 1.8);
  flat(ctx, [-1, -17.4, 7.4, -17.6, 7.8, -14.4, 3.4, -12.8, -0.6, -13.8], SAVAGE.light);
  aHatch(ctx, torso, -4, 1.6, 0.55);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.beginPath();
  ctx.moveTo(-4, -14.4); ctx.lineTo(-0.4, -12.8); ctx.lineTo(2.6, -13.8); ctx.lineTo(5.4, -12.6); ctx.lineTo(8, -14.2);
  ctx.moveTo(2, -12.6); ctx.lineTo(1.4, -7.4); ctx.moveTo(-1.8, -10.4); ctx.lineTo(5, -10.2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) aFill(ctx, [-6.4 + i * 2.4, -17 + i, -5.2 + i * 2.4, -17.2 + i, -3.4 + i * 2.2, -10.2 + i, -4 + i * 2.2, -10 + i], A_AZURE, 0.6);
  // hide loincloth
  const loin = [-6, -8.2, 6.4, -8.2, 6.8, -2.4, 4, -4, 2, -1, -0.4, -3.6, -3, -1.2 + lag * 0.3, -6.4, -3.4];
  aFill(ctx, loin, '#a0703c', 1.4);
  aHatch(ctx, loin, 0, 1.4, 0.5);
  aFill(ctx, [-6.2, -9, 6.4, -9, 6.4, -7, -6.2, -7], HIDE, 1);
  aFill(ctx, [-0.8, -9.6, 3, -9.6, 3, -7.4, 2, -6, 0.2, -6, -0.8, -7.4], BONE, 0.9);

  const roar = 0.22 + (isAtk ? 0.3 : 0.06 * Math.sin(time * 9 + seed));
  orkHead(ctx, 3.4, -24, 5.5, SAVAGE, {
    gape: roar, tusk: 1.6, eye: '#ffd92e',
    paint: (r) => {
      aFill(ctx, mul([-1.08, 0.24, -0.66, 0.2, -0.76, 0.46, -1.1, 0.5], r), A_AZURE, 0.6);
      aFill(ctx, mul([0.16, -0.98, 0.4, -0.98, 0.3, -0.4, 0.1, -0.4], r), A_AZURE, 0.6);
    },
    cover: (r) => aFill(ctx, mul([-0.72, -0.66, -1.5 + m * 0.1, -1.2, -0.86, -1.18, -1.15 + m * 0.12, -1.75, -0.42, -1.4, -0.4 + m * 0.12, -2.0, 0.06, -1.3, 0.4 + m * 0.1, -1.85, 0.5, -1.0, -0.3, -0.92], r), A_GULES, 1.2),
  });

  const c = isAtk ? chop(Math.min(1, phase / 0.75), 0.5) : { a: REST - 0.15 - stride * 0.35, slash: 0 };
  bigArm(ctx, -7, -20.4, c.a, isAtk ? wristFor(c.a) : 1.75, SAVAGE, axe, { slash: c.slash, arm: rings });
  ctx.restore();
}

// =====================================================================================
// 3. BLACK ORK — the walking anvil. Slab plate, shoulders like battering rams, bull horns
//    and a double-headed great axe carried upright. The only green is the jaw.
// =====================================================================================
const PLATE = '#3b3e48', PLATE_L = '#6d727e', PLATE_D = '#25272e';
function blackOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.1 : Math.sin(time * 2 + seed) * 0.35;
  const lag = isWalk ? Math.sin(phase * TAU - 1.2) : Math.sin(time * 2 + seed) * 0.4;
  trunkLegs(ctx, stride, { base: PLATE, dark: PLATE_D }, PLATE_D, { spread: 5.2, bob, w: 4.4, lift: 1.3, toes: false });
  ctx.save();
  ctx.translate(0, bob);

  // two-handed axe: pivot (px,py) and angle
  let px = 16, py = -11 + stride * 0.4, a = -1.3, slash = 0;
  if (isAtk) {
    const w = 0.34, h = 0.62;
    if (phase < w) { const t = easeOutCubic(phase / w); px = mix(16, -6, t); py = mix(-11, -21, t); a = mix(-1.3, -2.5, t); } else if (phase < h) {
      const t = easeInCubic(Math.min(1, ((phase - w) / (h - w)) * 1.1)); px = mix(-6, 11, t); py = mix(-21, -13, t); a = mix(-2.5, 0.45, t); slash = 0.8 * t;
    } else { const t = Math.max(0, (phase - h - 0.1) / (0.9 - h)); px = mix(11, 16, t); py = mix(-13, -11, t); a = mix(0.45, -1.3, easeOutCubic(Math.min(1, t))); slash = Math.max(0, 0.7 - t * 2); }
  }
  const at = (d) => [px + Math.cos(a) * d, py + Math.sin(a) * d];

  // far shoulder and arm
  const [g1x, g1y] = at(3.4), [g2x, g2y] = at(-3.4);
  aLimb(ctx, 8, -19, (8 + g1x) / 2 + 2.4, (-19 + g1y) / 2 + 1, 4, PLATE_D);
  aLimb(ctx, (8 + g1x) / 2 + 2.4, (-19 + g1y) / 2 + 1, g1x, g1y, 3.8, PLATE_D);
  aFill(ctx, [4.6, -25.4, 10.4, -25, 13.4, -20.4, 12, -16.8, 6, -17.6], PLATE_D, 1.6);

  // skirt with a red war-rag
  const skirt = [-7.4, -10, 7.6, -10, 8.6, -3.4, 4.6, -2.4, 0.6, -3.4, -4, -2.4, -8.4, -3.4];
  aFill(ctx, skirt, PLATE_D, 1.5);
  aFill(ctx, [-2, -9.4, 4, -9.4, 4.8 + lag * 0.6, -0.8, 1.4 + lag * 0.4, -2.4, -2.4 + lag * 0.5, -0.4], A_GULES, 1.2);
  // cuirass: one slab, one ridge, one rim of gold
  const cu = [-10, -18.4, -7.4, -24.6, 7.6, -24.8, 10, -18.6, 7.8, -9, -7.4, -9];
  aFill(ctx, cu, PLATE, 1.9);
  flat(ctx, [1.6, -17, 8.6, -18, 7, -10.2, 1.6, -10.2], PLATE_L);
  aHatch(ctx, cu, -2, 1.5, 0.7);
  seg(ctx, 1.4, -18, 1.4, -9.4, 0.9, A_INK, 'butt');
  aFill(ctx, [-7.6, -10.8, 8, -10.8, 7.8, -8.6, -7.4, -8.6], A_OR, 1.1);

  // helm over a bare tusked jaw
  orkHead(ctx, 2.8, -23.6, 5.6, BLACK, {
    ears: false, tusk: 1.8, gape: isAtk ? 0.22 : 0,
    cover: (r) => {
      aFill(ctx, mul([-0.7, -0.62, -1.9, -0.8, -2.15, -1.75, -1.55, -1.3, -0.66, -1.16], r), BONE, 1.3);
      aFill(ctx, mul([0.78, -0.7, 1.75, -0.86, 2.1, -1.8, 1.42, -1.34, 0.72, -1.18], r), BONE, 1.3);
      const helm = mul([-1.06, 0.3, -1.04, -0.62, -0.66, -1.24, 0.12, -1.48, 0.84, -1.24, 1.14, -0.6, 1.14, 0.22, 0.56, 0.08, 0.2, 0.42, -0.2, 0.12], r);
      aFill(ctx, helm, PLATE, 1.6);
      aHatch(ctx, helm, -r * 0.16, 1.4, 0.65);
      flat(ctx, mul([0.3, -1.3, 0.76, -1.1, 0.98, -0.62, 0.36, -0.58], r), PLATE_L);
      flat(ctx, mul([-0.82, -0.44, 0.16, -0.2, 1.0, -0.46, 0.96, -0.08, 0.2, 0.06, -0.78, -0.08], r), '#0a0808');
      flat(ctx, mul([-0.56, -0.28, -0.06, -0.12, -0.12, 0.0, -0.52, -0.1], r), '#ff4a26');
      flat(ctx, mul([0.44, -0.14, 0.86, -0.3, 0.82, -0.12, 0.46, -0.02], r), '#ff4a26');
      seg(ctx, 0.12 * r, -1.3 * r, 0.18 * r, -0.26 * r, 1.4, A_OR, 'butt');
    },
  });

  // great axe
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(a);
  aSlash(ctx, 23, -1.1, 0.1, slash);
  aLimb(ctx, -9, 0, 21, 0, 1.7, '#4a321e');
  for (const s of [1, -1]) {
    const bl = [14, s * 0.6, 12.4, s * 5.2, 11, s * 7.8, 16, s * 6.8, 21.4, s * 7.4, 20.4, s * 5, 19.2, s * 0.6];
    aFill(ctx, bl, s > 0 ? PLATE_L : IRON, 1.5);
    seg(ctx, 12.2, s * 7, 20.4, s * 6.6, 1, '#f4f2e6', 'butt');
  }
  aFill(ctx, [13.6, -1.8, 19.6, -1.8, 19.6, 1.8, 13.6, 1.8], A_OR, 1);
  ctx.restore();

  // near arm + the great pauldron
  const ex = (-8 + g2x) / 2 - 1, ey = (-18 + g2y) / 2 + 4;
  aLimb(ctx, -8, -18, ex, ey, 4.4, PLATE);
  aLimb(ctx, ex, ey, g2x, g2y, 4.2, PLATE);
  disc(ctx, g1x, g1y, 2.5, PLATE_D, 1.2);
  disc(ctx, g2x, g2y, 2.8, PLATE_L, 1.3);
  for (const [sx, sy, tx, ty] of [[-11.4, -22.4, -15.6, -26.4], [-8, -25, -9.6, -30.6], [-4.4, -25, -3.8, -30]]) aFill(ctx, [sx - 1.6, sy + 0.8, tx, ty, sx + 1.6, sy - 0.2], IRON, 1);
  const pd = [-14.4, -15.6, -13.4, -22.4, -8.6, -26, -2.8, -24.6, -1, -19.4, -3, -15.4, -9, -13.6];
  aFill(ctx, pd, PLATE, 1.8);
  flat(ctx, [-9.4, -24.4, -4, -23.4, -2.8, -20, -8, -21], PLATE_L);
  aHatch(ctx, pd, -8, 1.4, 0.65);
  ctx.strokeStyle = A_OR; ctx.lineWidth = 1.4; ctx.beginPath();
  ctx.moveTo(-13.4, -16.2); ctx.lineTo(-8.8, -14.8); ctx.lineTo(-3.6, -16.4); ctx.stroke();
  ctx.restore();
}

// =====================================================================================
// 4. ORK SHAMAN — the old one. Fat, white-bearded and stooped under a stag-skull hood and a
//    fur cloak; green fire on the staff and in the open hand is the brightest thing he owns.
// =====================================================================================
const FIRE = '#7bea4f', FIRE_L = '#e2ffc4';
function greenFire(ctx, x, y, s, t, lean = 0) {
  const f = 1 + 0.1 * Math.sin(t * 17), q = Math.sin(t * 11) * 0.7;
  ctx.fillStyle = 'rgba(123, 234, 79, 0.24)';
  ctx.beginPath(); ctx.arc(x, y - s, s * 2.1 * f, 0, TAU); ctx.fill();
  aFill(ctx, [x - s, y - s * 0.2, x - s * 1.15, y - s * 1.3, x - s * 0.55 + q * 0.4, y - s * 1.1, x + lean + q, y - s * 2.7 * f, x + s * 0.5, y - s * 1.3, x + s * 1.1 + q * 0.3, y - s * 1.7, x + s, y - s * 0.2, x, y + s * 0.6], FIRE, 0.9);
  flat(ctx, [x - s * 0.5, y - s * 0.2, x + lean * 0.5, y - s * 1.5 * f, x + s * 0.5, y - s * 0.2, x, y + s * 0.2], FIRE_L);
}
function shaman(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const t = time + seed;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.1 : Math.sin(time * 2.2 + seed) * 0.5;
  const lag = isWalk ? Math.sin(phase * TAU - 1.1) : Math.sin(time * 2 + seed) * 0.5;
  const ch = isAtk ? (phase < 0.6 ? phase / 0.6 : Math.max(0, 1 - (phase - 0.6) * 4)) : 0;
  const cast = isAtk ? (phase < 0.6 ? -easeOutCubic(phase / 0.6) : mix(1, 0, (phase - 0.6) / 0.4)) : 0;
  trunkLegs(ctx, stride * 0.7, ELDER, ELDER.base, { spread: 4.6, bob, w: 3.2, lift: 1.2 });
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.07);

  // staff in the far hand
  ctx.save();
  ctx.translate(15.6, -8);
  ctx.rotate(0.04 + cast * 0.34 + stride * 0.05);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-0.4, 7); ctx.lineTo(0.8, 0); ctx.lineTo(-0.6, -9); ctx.lineTo(0.4, -17); }, 1.9, WOOD);
  greenFire(ctx, 0.4, -21.4, 3.3 + ch * 1.7, t, isWalk ? -1.4 : 0);
  aFill(ctx, [-3, -20.4, -2, -22.6, 2.6, -22.6, 3.6, -20.4, 2.4, -16.8, -1.6, -16.8], BONE, 1.2);
  ctx.fillStyle = A_INK; ctx.fillRect(-1.6, -20.6, 1.4, 1.4); ctx.fillRect(1, -20.6, 1.4, 1.4);
  seg(ctx, 0.2, -15.6, 3.4 + lag, -11.6, 0.8, A_INK);
  aFill(ctx, [2.6 + lag, -11.8, 4.4 + lag, -11.6, 3.4 + lag * 1.3, -7.6], A_GULES, 0.8);
  ctx.restore();

  // fur cloak behind, bare painted belly in front
  const cloak = [-6, -24.6, 6, -24, 10.4, -17, 11, -6, 8.6, -7.4, 7, -3.4, -5, -2.6, -7, -5, -9.4, -1.8 + lag * 0.4, -10.8, -5, -13 + lag * 0.5, -3.4, -12, -14, -10, -21];
  aFill(ctx, cloak, '#6b4a33', 1.8);
  aHatch(ctx, cloak, -4.6, 1.6, 0.6);
  const belly = [-4, -17.6, 6, -18, 9.2, -12, 7.6, -6, 1.6, -4.4, -4, -6, -5.6, -11.6];
  aFill(ctx, belly, ELDER.base, 1.5);
  flat(ctx, [1.6, -14.6, 6.6, -14, 7.4, -10.6, 3.4, -8.8, 0.6, -10.6], ELDER.light);
  aHatch(ctx, belly, -2.6, 1.5, 0.45);
  ctx.strokeStyle = `rgba(200, 255, 150, ${(0.75 + 0.25 * ch).toFixed(2)})`; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i <= 16; i++) { const q = i * 0.62 + t * 0.4, rr = 0.4 + i * 0.2; const X = 2 + Math.cos(q) * rr, Y = -10.6 + Math.sin(q) * rr; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
  ctx.stroke();
  aFill(ctx, [-4.8, -7.2, 8, -7.2, 8, -5, 5, -1.4 + lag * 0.3, 2, -4, -1.6, -1.2, -4.8, -4.6], '#8f6a3c', 1.2);
  // far fist on the staff
  aLimb(ctx, 8.4, -18, 14 + cast * 1.6, -12, 3, ELDER.dark);
  disc(ctx, 15.6 + cast * 1.4, -11, 2.2, ELDER.dark, 1.2);

  // fur collar
  const fur = [-10.4, -18.6, -8.6, -24.6, 0, -27, 8, -24.4, 10.4, -18.4, 8, -19.4, 6.4, -16.2, 3.8, -18.4, 1, -15.8, -1.4, -18.4, -4, -15.6, -6.4, -18, -8.8, -15.4];
  aFill(ctx, fur, '#b89a6e', 1.4);
  aHatch(ctx, fur, -4, 1.4, 0.5);

  // head: beard, then the stag-skull hood
  orkHead(ctx, 3, -22.6, 5.2, ELDER, {
    eye: '#9dff5e', tusk: 1.2, gape: ch * 0.28, ears: false,
    paint: (r) => {
      const g = ch * 0.28;
      aFill(ctx, mul([-0.9, 0.86 + g, -0.3, 1.0 + g, 0.3, 1.06 + g, 1.2, 0.84 + g, 0.96, 1.7 + g, 0.62, 1.5 + g, 0.3 + lag * 0.1, 2.5 + g, -0.08, 1.7 + g, -0.5, 2.0 + g], r), '#e4e2d2', 1.1);
    },
    cover: (r) => {
      for (const s of [-1, 0.72]) {
        inkCurve(ctx, () => {
          ctx.beginPath();
          ctx.moveTo(0.1 * r + s * 0.5 * r, -1.1 * r); ctx.lineTo(0.1 * r + s * 1.35 * r, -1.6 * r); ctx.lineTo(0.1 * r + s * 1.7 * r, -2.6 * r);
          ctx.moveTo(0.1 * r + s * 1.35 * r, -1.6 * r); ctx.lineTo(0.1 * r + s * 2.25 * r, -1.75 * r);
          ctx.moveTo(0.1 * r + s * 0.95 * r, -1.36 * r); ctx.lineTo(0.1 * r + s * 0.95 * r, -2.2 * r);
        }, 1.5, '#d8c79a');
      }
      const hood = mul([-1.12, 0.3, -1.1, -0.7, -0.66, -1.3, 0.14, -1.46, 0.9, -1.28, 1.2, -0.66, 0.92, -0.42, 0.7, -0.24, 0.46, 0.18, 0.1, 0.26, -0.14, -0.14, -0.5, -0.36, -0.8, -0.3, -0.84, 0.3], r);
      aFill(ctx, hood, BONE, 1.4);
      aHatch(ctx, hood, -r * 0.3, 1.35, 0.5);
      flat(ctx, mul([-0.42, -0.86, -0.02, -0.7, -0.14, -0.42, -0.46, -0.52], r), A_INK);
      flat(ctx, mul([0.4, -0.7, 0.84, -0.88, 0.84, -0.6, 0.5, -0.44], r), A_INK);
    },
  });

  // near hand: open palm with its own fire
  const hx = -11.4 + ch * 1.5 + (cast > 0 ? cast * 12 : 0), hy = -15 - ch * 3 + stride * 0.6;
  aLimb(ctx, -7, -19, -10 + (cast > 0 ? cast * 5 : 0), -13.4, 3.2, ELDER.base);
  aLimb(ctx, -10 + (cast > 0 ? cast * 5 : 0), -13.4, hx, hy + 1, 2.8, ELDER.base);
  aFill(ctx, [hx - 2.8, hy - 0.8, hx - 1.4, hy + 0.4, hx + 1.4, hy + 0.4, hx + 2.8, hy - 0.8, hx + 2, hy + 2.4, hx - 2, hy + 2.4], ELDER.base, 1.2);
  if (!(isAtk && phase > 0.6 && phase < 0.85)) greenFire(ctx, hx, hy - 1.4, 2.7 + ch * 1.4, t + 2, isWalk ? -1 : 0);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: ORK_UNIT_TYPES[id], wide: true, ...def });
reg('ork_boyz', { paint: orcBoy, shadow: [10, 4.6], reach: [21, -12], variants: 3 });
reg('ork_savage', { paint: savageOrk, shadow: [10, 4.6], reach: [20, -13] });
reg('ork_black', { paint: blackOrk, shadow: [11, 5], reach: [26, -7], heavy: true });
reg('ork_shaman', { paint: shaman, shadow: [10, 4.6], ranged: true });
