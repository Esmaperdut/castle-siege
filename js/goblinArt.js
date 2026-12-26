// js/goblinArt.js
// Woodcut art for the four goblins (Night, Forest, Cave, Wolf Rider), built on one shared
// goblin anatomy: wide head, both ears, drooping nose, big grin, bow legs. Painter contract
// as in js/woodcutArt.js: feet at (0,0), facing +X.

import { registerWoodcutUnit, WOODCUT_KIT, shooter } from './woodcutArt.js';
import { ORK_UNIT_TYPES } from './orkArt.js';

const {
  TAU, A_INK, A_GULES, easeOutCubic, trace, seg, aFill, aHatch, aLimb, aSlash, swingCurve, spearJab, bowDraw,
} = WOODCUT_KIT;

const BONE = '#efe6c8', IRON = '#a4a8a6', IRON_D = '#6b6e70', WOOD = '#74502b';
const GREEN = { base: '#86b03a', light: '#a9cf55', dark: '#5f8429', ear: '#c8745a' };
const LEAFY = { base: '#a0b43c', light: '#c3d35e', dark: '#74862a', ear: '#c8745a' };
const PALE = { base: '#c6cbb9', light: '#e2e5d6', dark: '#959c8b', ear: '#a08a94' };

function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1], [t1, v1] = ks[i];
      const u = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
    }
  }
  return ks[ks.length - 1][1];
}
function disc(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}
function flat(ctx, pts, fill) { trace(ctx, pts); ctx.fillStyle = fill; ctx.fill(); }
const mul = (pts, r) => pts.map((v) => v * r);

// ---------------------------------------------------------------- the shared goblin anatomy
/**
 * Goblin head, three-quarter view: wide flat skull, BOTH ears, two eyes, drooping nose and a
 * grin from ear to ear. o.cover(r) paints headgear after the face and before the near ear, so
 * the ear always pokes out through it. o.kind: 'long' (surface goblins) or 'bat' (cave).
 */
function gobHead(ctx, x, y, r, sk, o = {}) {
  const { flop = 0, gape = 0, kind = 'long', blink = 1, look = 0, rot = 0 } = o;
  const f = flop / r;
  const bat = kind === 'bat';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // far ear
  const far = bat ? [0.5, -0.75, 2.05, -2.05 + f, 1.95, -1.2 + f, 2.3, -0.75 + f, 0.95, -0.1]
    : [0.5, -0.72, 2.25, -1.4 + f, 1.7, -0.62 + f * 0.5, 0.95, -0.1];
  aFill(ctx, mul(far, r), sk.dark, 1.2);
  // skull: wide cheeks, pointed chin
  const skull = mul([-1.0, -0.25, -0.62, -0.88, 0.1, -1.04, 0.78, -0.84, 1.1, -0.25, 1.04, 0.4, 0.62, 0.98, 0.2, 1.12, -0.5, 0.86, -0.98, 0.35], r);
  aFill(ctx, skull, sk.base, 1.6);
  flat(ctx, mul([-0.5, -0.72, 0.1, -0.9, 0.7, -0.72, 0.9, -0.42, 0.1, -0.5], r), sk.light);
  aHatch(ctx, skull, -r * 0.42, 1.35, 0.5);
  // grin
  const g = gape;
  aFill(ctx, mul([-0.62, 0.28, -0.1, 0.5, 0.45, 0.56, 1.02, 0.4, 0.84, 0.74 + g, 0.3, 0.92 + g, -0.3, 0.72 + g * 0.8], r), '#3a1512', 0.9);
  ctx.fillStyle = BONE;
  ctx.beginPath();
  for (const [tx, ty] of [[-0.36, 0.38], [-0.04, 0.5], [0.3, 0.55], [0.64, 0.51], [0.9, 0.44]]) {
    ctx.moveTo((tx - 0.15) * r, ty * r); ctx.lineTo(tx * r, (ty + 0.27) * r); ctx.lineTo((tx + 0.15) * r, ty * r);
  }
  ctx.fill();
  // eyes
  for (const [ex, ey, er] of bat ? [[-0.2, -0.26, 0.44], [0.72, -0.3, 0.36]] : [[-0.1, -0.22, 0.31], [0.7, -0.26, 0.27]]) {
    ctx.save();
    ctx.translate(ex * r, ey * r);
    ctx.scale(1, blink);
    disc(ctx, 0, 0, er * r, bat ? '#fbf3c4' : '#ffd92e', 1);
    disc(ctx, (0.08 + look) * r, 0.03 * r, er * r * (bat ? 0.55 : 0.4), A_INK, 0);
    if (bat) { ctx.fillStyle = '#fff'; ctx.fillRect(-0.06 * r, -0.2 * r, 0.9, 0.9); }
    ctx.restore();
  }
  if (!bat) {
    // scowl
    seg(ctx, -0.5 * r, -0.62 * r, 0.24 * r, -0.36 * r, 1.4, A_INK, 'butt');
    seg(ctx, 0.46 * r, -0.4 * r, 1.0 * r, -0.62 * r, 1.4, A_INK, 'butt');
  }
  // nose
  const nose = bat ? [0.26, -0.1, 0.56, -0.1, 1.15, 0.12, 1.6, 0.66, 1.05, 0.5, 0.42, 0.42, 0.18, 0.24]
    : [0.24, -0.26, 0.6, -0.26, 1.2, 0.04, 1.72, 0.62, 1.12, 0.46, 0.4, 0.34, 0.16, 0.16];
  aFill(ctx, mul(nose, r), sk.light, 1.1);
  if (o.paint) o.paint(r);
  if (o.cover) o.cover(r);
  // near ear, always on top
  const near = bat ? [-0.6, -0.7, -2.55, -2.1 + f, -2.35, -1.25 + f, -2.85, -0.8 + f, -2.05, -0.45 + f * 0.6, -2.0, 0.1 + f * 0.4, -0.75, 0.3]
    : [-0.62, -0.6, -1.5, -0.98 + f * 0.5, -2.85, -1.2 + f, -2.1, -0.42 + f * 0.7, -1.75, -0.4 + f * 0.6, -1.4, 0.06, -0.72, 0.26];
  aFill(ctx, mul(near, r), sk.base, 1.3);
  flat(ctx, mul(bat ? [-0.9, -0.5, -2.1, -1.5 + f, -1.95, -0.9 + f, -1.7, -0.3 + f * 0.5, -0.95, 0.02]
    : [-0.86, -0.4, -1.55, -0.72 + f * 0.5, -2.25, -0.92 + f, -1.6, -0.36 + f * 0.5, -0.9, -0.02], r), sk.ear);
  ctx.restore();
}
/** Bow legs: knees out, big splayed two-toed feet. */
function bowLegs(ctx, stride, sk, { spread = 3.2, hip = -6.5, lift = 2.2, bob = 0, knee = 1.7 } = {}) {
  for (const s of [-1, 1]) {
    const fx = s * spread - s * stride * spread * 0.95;
    const fy = -Math.max(0, s * -stride) * lift;
    const c = s < 0 ? sk.dark : sk.base;
    const kx = fx * 0.75 + knee, ky = (hip + bob) * 0.52 + fy * 0.6;
    aLimb(ctx, s * 1.4, hip + bob, kx, ky, 1.7, c);
    aLimb(ctx, kx, ky, fx, fy - 1, 1.5, c);
    aFill(ctx, [fx - 2, fy + 0.2, fx + 2.2, fy + 0.2, fx + 2.6, fy - 0.5, fx + 3, fy + 0.2, fx + 5, fy + 0.2, fx + 4, fy - 1.5, fx + 0.8, fy - 2.4, fx - 1.6, fy - 1.9], c, 1);
  }
}
function fist(ctx, x, y, c, r = 1.7) { disc(ctx, x, y, r, c, 1); }
const blinkOf = (t, s) => (Math.sin(t * 1.7 + s * 3.1) > 0.97 ? 0.2 : 1);

// =====================================================================================
// 1. NIGHT GOBLIN — the sneak-thief mob. Ears stabbing out through a stolen night-blue cowl,
//    huge grin, farm tools for weapons. Variants: sickle, sickle + pot lid, pitchfork.
// =====================================================================================
function nightGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const v = seed % 3;
  const cloth = ['#3b3a63', '#33355a', '#443b66'][(seed >> 1) % 3], clothD = '#25243f';
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.sin(phase * TAU)) * 1.7 : Math.sin(time * 6 + seed) * 0.35;
  const lag = isWalk ? Math.sin(phase * TAU * 2 - 1.1) : Math.sin(time * 3 + seed) * 0.4;
  bowLegs(ctx, stride, GREEN, { bob });
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.13 : 0.05);

  if (v === 1) { // looted pot lid, far hand
    disc(ctx, 6.6, -8.4, 4.5, IRON, 1.5);
    disc(ctx, 6.6, -8.4, 2.9, IRON_D, 0.7);
    disc(ctx, 7, -8.6, 1.1, '#c9a227', 0.8);
  }
  // ragged cloak over a pot belly
  const cloak = [-3.6, -14.5, 3.6, -14.5, 5.6, -9.5, 5.2, -5.4, 3.4, -6.4, 2.2, -4, 0.4, -6, -1.8, -3.4, -3.2, -5.4, -5.6, -3.4 + lag * 0.5, -7.6, -4.6 + lag, -6, -10];
  aFill(ctx, cloak, cloth, 1.6);
  aHatch(ctx, cloak, -1);
  aFill(ctx, [0.2, -12.8, 3.4, -12.4, 5.1, -9.2, 4.8, -7, 1.2, -7.2, -0.2, -9.6], GREEN.base, 1);
  seg(ctx, -5.8, -7.4, 5.2, -7, 1.3, '#a8854a', 'butt');

  // near arm + farm tool; wound back, it passes behind the head so the face stays visible
  const sw = isAtk ? swingCurve(phase, 0.45, -0.1, -1.5, 0.75) : { a: -0.1 + (isWalk ? stride * 0.12 : Math.sin(time * 2 + seed) * 0.04), slash: 0 };
  const behind = sw.a < -0.55;
  const drawArm = () => {
    ctx.save();
    ctx.translate(-0.4, -11.2);
    ctx.rotate(sw.a);
    aSlash(ctx, 18, -1.1, 0.2, sw.slash);
    if (v === 2) {
      aLimb(ctx, -3, 3.4, 15, 1.6, 1.1, WOOD);
      aLimb(ctx, 15, -1.6, 15, 4.6, 1, IRON_D);
      for (const ty of [-2, 1.5, 5]) aFill(ctx, [15, ty - 0.8, 20.6, ty - 0.1, 15, ty + 0.8], IRON, 0.8);
    } else {
      aLimb(ctx, 2.4, 3.2, 13.6, 0.4, 1.2, WOOD);
      const blade = [12.6, -0.8, 14.4, -4.6, 18.6, -5.4, 21.6, -2.2, 21.8, 3.4, 19.6, 0, 17, -1.8, 14.8, -0.6, 14, 1.6];
      aFill(ctx, blade, IRON, 1.2);
      seg(ctx, 15.4, -3.6, 18.6, -4, 0.7, '#f4f2e6');
    }
    aLimb(ctx, 0, 0, 6, 2, 1.9, GREEN.base);
    fist(ctx, 6.8, 2.2, GREEN.base);
    ctx.restore();
  };
  if (behind) drawArm();

  // cowl tail behind the head
  aFill(ctx, [-4.4, -14, -5.2, -20, -2.4, -25.4, -6, -28.4 + lag * 0.5, -11 + lag, -26.4 + lag, -8.4, -30.8 + lag * 0.4, -1.6, -29.6, 4.6, -24.6, 5, -14], clothD, 1.6);
  gobHead(ctx, 1.6, -18.3, 5.5, GREEN, {
    flop: lag * 1.1, gape: isAtk ? 0.2 : 0, blink: blinkOf(time, seed),
    cover: (r) => {
      const hood = mul([-0.35, 1.0, -1.05, 0.62, -1.28, -0.4, -0.86, -1.18, 0.1, -1.5, 0.95, -1.2, 1.24, -0.5, 0.8, -0.78, 0.1, -0.86, -0.5, -0.62, -0.72, 0.0, -0.62, 0.5], r);
      aFill(ctx, hood, cloth, 1.5);
      aHatch(ctx, hood, -r * 0.3, 1.35, 0.5);
    },
  });

  if (!behind) drawArm();
  ctx.restore();
}

// =====================================================================================
// 2. FOREST GOBLIN — the bush that bites. Crouched like a frog under a cape of leaves, tall
//    red feathers, war-paint across the eyes, and an arrow dripping bright poison.
// =====================================================================================
const POISON = '#c9ff3d';
function forestGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const hopT = Math.abs(Math.sin(phase * TAU));
  const hop = isWalk ? -hopT * 4 : Math.sin(time * 4 + seed) * 0.3;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const lag = isWalk ? Math.cos(phase * TAU * 2) : Math.sin(time * 3 + seed) * 0.4;
  ctx.save();
  ctx.translate(0, isWalk ? hop * 0.45 : 0);
  if (!k.layer) bowLegs(ctx, stride * 0.7, LEAFY, { spread: 4.1, hip: -5.6, knee: 2.6, bob: hop * 0.4, lift: 1.4 });
  ctx.restore();
  ctx.save();
  ctx.translate(0, hop);
  ctx.rotate(isWalk ? 0.12 : 0.03);

  shooter(k, () => {
  // leaf cape: big overlapping leaves down the hunched back
  const leaf = (x, y, a, l, w, c) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    aFill(ctx, [0, -w * 0.4, l * 0.4, -w, l, 0, l * 0.4, w, 0, w * 0.4], c, 1.2);
    seg(ctx, 0.6, 0, l * 0.75, 0, 0.7, A_INK, 'butt');
    ctx.restore();
  };
  leaf(-0.6, -8, 2.35 + lag * 0.05, 9.6, 2.9, '#3f6130');
  leaf(-1.6, -10.4, 2.8 + lag * 0.07, 10, 3, '#55793a');
  leaf(-1.4, -13, 3.25 + lag * 0.09, 9.4, 2.7, '#3f6130');
  const torso = [-4.2, -13, 2.6, -13.6, 4.8, -8.8, 3.8, -4.8, -3, -4.4, -5, -8];
  aFill(ctx, torso, LEAFY.base, 1.6);
  aHatch(ctx, torso, -1);
  leaf(-2.8, -6, 1.75, 5.4, 1.9, '#55793a');
  leaf(0.4, -6, 1.6, 5.4, 1.9, '#6d9043');
  leaf(3.2, -6, 1.35, 4.8, 1.8, '#55793a');
  // poison gourd
  disc(ctx, -3.4, -6.4, 2.1, '#b3742c', 1.1);
  disc(ctx, -3.4, -8.6, 1.1, POISON, 0.8);

  // two tall feathers
  for (const [a, l, c] of [[-0.95, 11, '#c8452c'], [-0.42, 13, '#c8452c']]) {
    ctx.save(); ctx.translate(-0.8, -20.4); ctx.rotate(a + lag * 0.1);
    aFill(ctx, [-0.7, 0, -1.9, -l * 0.55, 0.2, -l, 1.7, -l * 0.5, 0.7, 0], c, 1.2);
    aFill(ctx, [-1.3, -l * 0.72, 0.2, -l, 1.1, -l * 0.7], BONE, 0.7);
    ctx.restore();
  }
  gobHead(ctx, 0.2, -17, 5.3, LEAFY, {
    flop: lag * 1.2, gape: isAtk && phase > 0.6 ? 0.2 : 0, blink: blinkOf(time, seed),
    paint: (r) => { // war-paint slashes on the cheek
      seg(ctx, -0.82 * r, -0.12 * r, -0.5 * r, 0.12 * r, 1.3, A_GULES, 'butt');
      seg(ctx, -0.9 * r, 0.14 * r, -0.56 * r, 0.36 * r, 1.3, A_GULES, 'butt');
    },
    cover: (r) => {
      const band = mul([-0.98, -0.34, -0.66, -0.94, 0.1, -1.12, 0.82, -0.92, 1.04, -0.5, 0.72, -0.68, 0.1, -0.82, -0.5, -0.64, -0.8, -0.2], r);
      aFill(ctx, band, A_GULES, 1.1);
    },
  });

  }, () => {
  // bow held low and forward, clear of the face
  const d = bowDraw(isAtk, phase);
  ctx.save();
  ctx.translate(10.6, -8);
  ctx.rotate(-0.16 - d * 0.1);
  const bow = () => {
    ctx.beginPath(); ctx.moveTo(-2.4, -7.4);
    ctx.quadraticCurveTo(0.8, -7.6, 1.6, -4.8); ctx.quadraticCurveTo(4.6, -1, 3, 0);
    ctx.quadraticCurveTo(4.6, 1, 1.6, 4.8); ctx.quadraticCurveTo(0.8, 7.6, -2.4, 7.4);
  };
  bow(); ctx.strokeStyle = A_INK; ctx.lineWidth = 3.4; ctx.stroke();
  bow(); ctx.strokeStyle = '#b07a3a'; ctx.lineWidth = 1.6; ctx.stroke();
  const sx = -2 - d * 6;
  seg(ctx, -2.4, -7.4, sx, 0, 0.7, BONE); seg(ctx, sx, 0, -2.4, 7.4, 0.7, BONE);
  if (!isAtk || phase < 0.62) {
    seg(ctx, sx, 0, 8, 0, 1.2, A_INK, 'butt');
    aFill(ctx, [7, -2, 11.8, 0, 7, 2], POISON, 1);
    const drip = (time * 0.9 + seed * 0.37) % 1;
    disc(ctx, 8.6, 2 + drip * 5, 0.95 * (1 - drip * 0.5), POISON, 0.6);
  }
  aLimb(ctx, -8.4, -2, 2, 0, 1.7, LEAFY.base);
  fist(ctx, 2.8, 0, LEAFY.base, 1.6);
  aLimb(ctx, -11.2, -2.2, sx - 0.4, 0.4, 1.6, LEAFY.base);
  fist(ctx, sx, 0.2, LEAFY.base, 1.5);
  ctx.restore();
  });
  ctx.restore();
}

// =====================================================================================
// 3. CAVE GOBLIN — the tunneller. Pale from never seeing the sun, bat ears, lamp eyes, an
//    iron pot with a candle, a sack of rubble and a pick as big as himself.
// =====================================================================================
function caveGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, state } = k;
  const stride = isWalk ? Math.sin(phase * TAU * 2) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU * 2)) * 1.2 : Math.sin(time * 5 + seed) * 0.25;
  const lag = isWalk ? Math.sin(phase * TAU * 2 - 1) : Math.sin(time * 3 + seed) * 0.4;
  bowLegs(ctx, stride, PALE, { spread: 3.6, hip: -5.6, bob, lift: 1.6 });
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.06 + (isWalk ? stride * 0.05 : 0) + (isAtk ? keys(phase, [[0, 0], [0.32, -0.2], [0.47, 0.22], [0.7, 0.1], [1, 0]]) : 0));

  // rubble sack
  const sack = [-3, -15, -7.4, -15.6, -10.6, -11.6, -10, -6.4, -6, -4, -2, -5.4];
  for (const [x, y, r] of [[-7.6, -15.4, 1.8], [-4.8, -16, 1.9]]) disc(ctx, x, y, r, '#8d8a80', 1);
  aFill(ctx, sack, '#8b6a42', 1.5);
  aHatch(ctx, sack, -6, 1.4, 0.55);
  // tunic
  const tunic = [-3.8, -13.4, 3.4, -13.4, 5.4, -8.4, 4.6, -4.2, 2.8, -5.4, 1, -3.6, -0.8, -5.4, -2.8, -3.6, -4.8, -6];
  aFill(ctx, tunic, '#a2552f', 1.6);
  aHatch(ctx, tunic, -0.8);
  seg(ctx, -4.4, -7.6, 5.2, -7.2, 1.4, '#3c2a18', 'butt');

  gobHead(ctx, 1.4, -16.8, 5.4, PALE, {
    kind: 'bat', flop: lag * 0.9, gape: isAtk ? 0.18 : 0, blink: Math.sin(time * 1.3 + seed * 2.7) > 0.975 ? 0.15 : 1,
    rot: state === 'idle' ? Math.sin(time * 1.1 + seed) * 0.05 : 0,
    cover: (r) => {
      const pot = mul([-1.0, -0.72, -0.86, -1.25, -0.4, -1.66, 0.45, -1.72, 0.95, -1.3, 1.12, -0.8], r);
      aFill(ctx, pot, IRON, 1.4);
      aHatch(ctx, pot, -r * 0.1, 1.35, 0.55);
      aFill(ctx, mul([-1.2, -0.86, 1.32, -0.94, 1.32, -0.72, -1.2, -0.62], r), IRON_D, 1);
      // candle
      const cx = 0.06 * r, cy = -1.6 * r, lean = isWalk ? -1.8 : 0;
      const fl = 0.88 + 0.12 * Math.sin(time * 23 + seed);
      aFill(ctx, [cx - 1.4, cy + 0.6, cx + 1.4, cy + 0.6, cx + 1.4, cy - 3, cx - 1.4, cy - 3], BONE, 1);
      ctx.fillStyle = 'rgba(255, 196, 70, 0.3)';
      ctx.beginPath(); ctx.arc(cx + lean * 0.5, cy - 6, 6.4 * fl, 0, TAU); ctx.fill();
      aFill(ctx, [cx - 1.7, cy - 4.6, cx + lean, cy - 10 * fl, cx + 1.7, cy - 4.6, cx, cy - 3], '#f59a1b', 0.8);
      flat(ctx, [cx - 0.7, cy - 4.4, cx + lean * 0.5, cy - 7 * fl, cx + 0.7, cy - 4.4, cx, cy - 3.6], '#fff3b8');
    },
  });

  // two-handed pick: feint, then the real blow
  const a = isAtk ? keys(phase, [[0, -0.12], [0.12, -0.8], [0.24, 0], [0.34, -1.75], [0.47, 0.6], [0.62, 0.5], [1, -0.12]])
    : -0.12 + (isWalk ? stride * 0.1 : Math.sin(time * 1.6 + seed) * 0.04);
  ctx.save();
  ctx.translate(0.8, -8.4);
  ctx.rotate(a);
  aSlash(ctx, 17, -1.1, 0.1, isAtk ? Math.max(0, 1 - Math.abs(phase - 0.46) / 0.08) * 0.9 : 0);
  aLimb(ctx, 1.4, 1.6, 15, 1.6, 1.3, WOOD);
  const pick = [11.6, -7.4, 15.6, -4, 17.6, 1.6, 15.6, 7.2, 11.6, 10.6, 13.6, 5.4, 14, 1.6, 13.6, -2.2];
  aFill(ctx, pick, IRON, 1.3);
  aHatch(ctx, pick, 15, 1.3, 0.45);
  aLimb(ctx, 1.6, -1.6, 7.6, 1.2, 1.7, PALE.dark);
  aLimb(ctx, -1, 0.4, 4, 2.2, 1.8, PALE.base);
  fist(ctx, 8.2, 1.6, PALE.dark, 1.7);
  fist(ctx, 4.2, 1.8, PALE.base, 1.8);
  ctx.restore();
  ctx.restore();
}

// =====================================================================================
// 4. WOLF RIDER — a big hackled wolf, all shoulders and jaws, with a goblin clinging on like a
//    jockey: ears and red scarf streaming, spear levelled over the wolf's head.
// =====================================================================================
const FUR = '#7a7d86', FUR_D = '#4b4d56', FUR_L = '#c4c2b8';
function wolfLeg(ctx, hx, hy, a, lift, c, hind) {
  const kx = hx + Math.sin(a + (hind ? 0.3 : 0)) * 4.8, ky = hy + Math.cos(a) * 4.6;
  const b = hind ? a - 0.45 - lift * 0.9 : a - lift * 1.5;
  const px = kx + Math.sin(b) * 5.4, py = ky + Math.cos(b) * 5.2;
  aFill(ctx, [hx - 3.2, hy - 2.4, hx + 3, hy - 2.4, kx + 1.5, ky + 0.4, kx - 1.5, ky + 0.4], c, 1.3);
  aLimb(ctx, kx, ky, px, py, 1.7, c);
  aFill(ctx, [px - 1.6, py + 0.9, px + 3.4, py + 0.9, px + 2.6, py - 1.2, px - 1.2, py - 1.2], c, 1);
}
function wolfRider(ctx, k) {
  const { isWalk, isAtk, phase: p, time, seed, state } = k;
  const dead = state === 'death', idle = state === 'idle';
  let pitch = 0, lift = 0, lunge = 0, jaw = 0.25, crouch = 0;
  if (isWalk) { pitch = Math.sin(p * TAU) * 0.1; lift = -Math.max(0, Math.sin(p * TAU + 0.5)) * 3.2; } else if (isAtk) {
    lunge = keys(p, [[0, 0], [0.32, -2.6], [0.57, 6.5], [0.75, 4], [1, 0]]);
    pitch = keys(p, [[0, 0], [0.32, 0.08], [0.57, -0.08], [1, 0]]);
    crouch = keys(p, [[0, 0], [0.32, 1.6], [0.5, -1], [0.7, 0], [1, 0]]);
    jaw = keys(p, [[0, 0.25], [0.45, 0.85], [0.57, 0], [0.7, 0.1], [1, 0.25]]);
  } else if (idle) { jaw = 0.32 + Math.sin(time * 8 + seed) * 0.08; lift = Math.sin(time * 4 + seed) * 0.25; }
  const drop = dead ? keys(p, [[0, 0], [0.25, 3], [0.55, 8], [1, 8]]) : 0;
  const roll = dead ? keys(p, [[0, 0], [0.25, -0.12], [0.55, 0.12], [1, 0.1]]) : 0;
  const fold = dead ? Math.min(1, p * 1.6) : 0;
  const S = (o) => (isWalk ? Math.sin((p + o) * TAU) * 0.62 : 0), L = (o) => (isWalk ? Math.max(0, Math.cos((p + o) * TAU)) : 0);
  const wag = isWalk ? Math.sin(p * TAU - 1.2) * 2.2 : Math.sin(time * 3 + seed) * 1.1;

  ctx.save();
  ctx.translate(lunge, lift + crouch + drop);
  ctx.rotate(pitch + roll);
  wolfLeg(ctx, -8.4, -10.4, S(0.12) + 0.3 - fold * 0.2, L(0.12) + fold, FUR_D, true);
  wolfLeg(ctx, 7.2, -10.4, S(0.62) + 0.34 + fold * 0.5, L(0.62) + fold * 1.3, FUR_D, false);
  // brush tail
  const tail = [-11, -15.4, -16, -17.4 + wag * 0.6, -22, -15 + wag, -19.4, -13 + wag, -20.4, -11 + wag, -15, -10.8 + wag * 0.4, -11, -11.4];
  aFill(ctx, tail, FUR, 1.5);
  aHatch(ctx, tail, -15, 1.4, 0.55);
  // body: low rump, massive hackled shoulders
  const body = [-12.4, -14.6, -7, -17, -1, -16.6, 3.4, -19.4, 4.6, -18.6, 7, -21.6, 8, -19.8, 10.6, -21.8, 11.4, -19, 14.4, -19.4, 14.4, -13.6, 11.4, -8.4, 5.4, -7.4, 3, -8.8, -3.4, -10, -8, -8.6, -12.4, -10.4];
  aFill(ctx, body, FUR, 1.8);
  flat(ctx, [4.6, -8.2, 10.8, -9.2, 13.4, -13.2, 10.6, -14.6, 8.6, -12, 6.6, -12.4, 3.6, -9.6], FUR_L);
  aHatch(ctx, body, -3, 1.6, 0.55);

  // head: heavy, low, jaws open
  ctx.save();
  ctx.translate(13, -14.6);
  ctx.scale(1.18, 1.18);
  ctx.rotate(0.1 + (isAtk ? keys(p, [[0, 0], [0.32, 0.12], [0.57, -0.2], [1, 0]]) : dead ? 0.3 * p : isWalk ? Math.sin(p * TAU + 0.8) * 0.06 : Math.sin(time * 1.4 + seed) * 0.05));
  aFill(ctx, [1.4, -4.4, 1.6, -10.4, 4.8, -5.2], FUR_D, 1.2);
  ctx.save(); // lower jaw
  ctx.translate(3.6, 1.4); ctx.rotate(jaw * 0.75);
  aFill(ctx, [-1, -1, 8, -0.8, 8.4, 1, 1, 2.6], FUR_D, 1.2);
  aFill(ctx, [2.6, -0.7, 7, -0.6, 6.6, 0.4, 3, 0.5], A_GULES, 0);
  ctx.fillStyle = BONE; ctx.beginPath();
  for (const tx of [4, 6.8]) { ctx.moveTo(tx - 0.9, -0.6); ctx.lineTo(tx + 0.2, -3); ctx.lineTo(tx + 0.9, -0.6); }
  ctx.fill();
  ctx.restore();
  const skull = [-3, -3.4, 0.6, -6, 5, -5.2, 7, -3, 12.8, -1.8, 13.2, 0.8, 6, 1.8, 3.4, 3.4, -2, 3.6];
  aFill(ctx, skull, FUR, 1.6);
  flat(ctx, [5.4, -0.6, 12.4, -0.4, 12.4, 0.4, 6, 1.2, 3.4, 2.6, -0.6, 2.6, 2.4, 0.4], FUR_L);
  ctx.fillStyle = BONE; ctx.beginPath();
  for (const tx of [7.2, 9.4, 11.6]) { ctx.moveTo(tx - 0.8, 1.2); ctx.lineTo(tx + 0.1, 3.6); ctx.lineTo(tx + 0.9, 0.9); }
  ctx.fill();
  aFill(ctx, [11.4, -2.4, 13.8, -1.8, 13.4, 0, 11.8, -0.4], A_INK, 0.5);
  aFill(ctx, [3.4, -3, 6.4, -2.2, 5.4, -0.8, 3.6, -1.4], '#ffcf2e', 0.7);
  seg(ctx, 2.4, -4, 6.8, -2.6, 1.3, A_INK, 'butt');
  aFill(ctx, [-3.2, -4, -4, -10.6, 1, -5.4], FUR, 1.3);
  ctx.restore();

  wolfLeg(ctx, -7, -10.2, S(0) - 0.12 - fold * 0.3, L(0) + fold * 1.2, FUR, true);
  wolfLeg(ctx, 9, -10.4, S(0.5) - 0.1 + fold * 0.6, L(0.5) + fold * 1.4, FUR, false);
  ctx.restore();

  // ---- rider, half a beat behind the wolf
  let rx = lunge * 0.85, ry = (isWalk ? -Math.max(0, Math.sin(p * TAU - 0.3)) * 3.2 : lift) + crouch * 0.7, rr = pitch * 0.7;
  if (dead) { const t = easeOutCubic(Math.min(1, p / 0.6)); rx += t * 16; ry += keys(p, [[0, 0], [0.25, -6], [0.6, 17], [1, 17]]); rr += t * 1.5; }
  ctx.save();
  ctx.translate(rx - 2.4, ry - 17);
  ctx.rotate(rr);
  // hide jerkin, hunched forward
  const jerkin = [-4, -1, -3.8, -6, 0, -9.4, 4.4, -8.4, 4.4, -3.4, 2.8, 1.2];
  aFill(ctx, jerkin, '#8a5a30', 1.5);
  aHatch(ctx, jerkin, -0.6, 1.3, 0.5);
  aLimb(ctx, -0.4, 0, 3.4, 2.6, 2, GREEN.base);
  aLimb(ctx, 3.4, 2.6, 1.6, 6.4, 1.6, GREEN.base);
  aFill(ctx, [0, 6, 5.6, 7, 5, 8.6, 0, 8.4], GREEN.base, 1);
  // scarf
  aFill(ctx, [0.6, -9.6, -5, -8.4 + wag * 0.4, -11.4, -9.4 + wag, -9.4, -6.8 + wag, -11, -4.6 + wag, -4, -5.4 + wag * 0.3, 1.4, -6.8], A_GULES, 1.2);
  gobHead(ctx, 3.6, -12.4, 4.9, GREEN, { flop: isWalk ? wag * 0.5 : 0, gape: isAtk ? 0.25 : isWalk ? 0.1 : 0, blink: blinkOf(time, seed) });
  // spear
  const jab = isAtk ? spearJab(true, Math.max(0, Math.min(1, (p - 0.1) / 0.75))) * 1.1 : 0;
  ctx.translate(jab, 0);
  aLimb(ctx, -7, -2, 20.6, -8.6, 1.1, WOOD);
  aFill(ctx, [19.4, -11.2, 28, -10.4, 20.8, -6.2, 21.6, -8.8], IRON, 1.1);
  aLimb(ctx, 0.4, -6, 5.4, -4.4, 1.7, GREEN.base);
  fist(ctx, 6.4, -4.9, GREEN.base, 1.7);
  ctx.restore();
}

const reg = (id, def) => registerWoodcutUnit(id, { meta: ORK_UNIT_TYPES[id], ...def });
reg('ork_night_goblin', { paint: nightGoblin, shadow: [7, 3.3], reach: [19, -10] });
reg('ork_forest_goblin', { paint: forestGoblin, shadow: [7.4, 3.4], ranged: true, aim: -9, over: true });
reg('ork_cave_goblin', { paint: caveGoblin, shadow: [7.4, 3.4], reach: [16, -4] });
reg('ork_wolf_rider', { paint: wolfRider, shadow: [15, 4.6], reach: [27, -16], customDeath: true, wide: true });
