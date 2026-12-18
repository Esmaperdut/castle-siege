// js/woodcutArt.js
// "Ironwood Woodcut" art style (A) for all 16 units: the Ork Horde (7) and the human
// defenders (6) and invaders (3). Manuscript-marginalia look: faceted shapes, heavy ink,
// hatch shading on the back half, heraldic accents (defenders azure + or, invaders gules +
// sable, orks earthy with gules / or / azure / vert). Painters share the contract of
// js/orkArt.js and js/unitArt.js (feet at the origin, facing +X), so render.js can swap
// styles per frame. drawWoodcutUnit(..., { fx: true }) adds the improved-animation layer.

import { ORK_UNIT_TYPES } from './orkArt.js';
import { UNIT_TYPES } from './unitArt.js';

const TAU = Math.PI * 2;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;

function spearJab(isAtk, phase) {
  if (!isAtk) return 0;
  if (phase < 0.28) return -3.5 * (phase / 0.28);
  if (phase < 0.48) return -3.5 + 11 * easeOutCubic((phase - 0.28) / 0.2);
  return 7.5 * (1 - (phase - 0.48) / 0.52);
}
function bowDraw(isAtk, phase) {
  return isAtk ? (phase < 0.62 ? phase / 0.62 : Math.max(0, 1 - (phase - 0.62) * 4)) : 0;
}
/** Generic attack swing curve (same pacing as js/orkArt.js). */
function swingCurve(phase, hit, from = 0.25, back = -1.35, through = 0.95) {
  const wind = hit * 0.62;
  if (phase < wind) return { a: from + (back - from) * easeOutCubic(phase / wind), slash: 0 };
  if (phase < hit + 0.08) {
    const t = (phase - wind) / (hit + 0.08 - wind);
    return { a: back + (through - back) * easeInCubic(Math.min(1, t * 1.15)), slash: 0.8 * t };
  }
  const t = (phase - hit - 0.08) / (1 - hit - 0.08);
  return { a: through + (from - through) * easeOutCubic(t), slash: 0.7 * (1 - t) * (t < 0.4 ? 1 : 0) };
}
function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}
function seg(ctx, x1, y1, x2, y2, w, color, cap = 'round') {
  ctx.lineCap = cap;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.lineCap = 'butt';
}


// =====================================================================================
// STYLE A — "Ironwood Woodcut": manuscript-marginalia goblins. Angular faceted shapes,
// heavy ink, a limited earthy palette with heraldic accent tinctures (or / gules / azure),
// and hatch-line shading instead of colour shading. Matches the parchment + gold-serif HUD.
// =====================================================================================
const A_INK = '#17110a';

function aFill(ctx, pts, fill, lw = 1.6) {
  trace(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.lineJoin = 'round';
}
/** Keep the part of a polygon left of x = maxX (Sutherland-Hodgman, one edge). */
const _clipOut = [];
function clipLeft(pts, maxX) {
  const out = (_clipOut.length = 0, _clipOut);
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = pts[i * 2], ay = pts[i * 2 + 1];
    const j = (i + 1) % n;
    const bx = pts[j * 2], by = pts[j * 2 + 1];
    const aIn = ax <= maxX, bIn = bx <= maxX;
    if (aIn) out.push(ax, ay);
    if (aIn !== bIn) out.push(maxX, ay + (by - ay) * ((maxX - ax) / (bx - ax)));
  }
  return out;
}
// Hatching: the diagonal lines are clipped to the shape analytically (scanline style) and
// stroked as one path, so there is no clip region, no save/restore and no pattern fill.
const hatchPts = [];
function hatchPath(ctx, q, d, gap) {
  let cMin = Infinity, cMax = -Infinity;
  const n = q.length / 2;
  for (let i = 0; i < n; i++) {
    const c = q[i * 2] + d * q[i * 2 + 1];
    if (c < cMin) cMin = c;
    if (c > cMax) cMax = c;
  }
  ctx.beginPath();
  for (let c = Math.ceil(cMin / gap) * gap; c < cMax; c += gap) {
    hatchPts.length = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = q[i * 2], ay = q[i * 2 + 1], bx = q[j * 2], by = q[j * 2 + 1];
      const fa = ax + d * ay - c, fb = bx + d * by - c;
      if ((fa < 0) !== (fb < 0)) {
        const t = fa / (fa - fb);
        hatchPts.push(ay + (by - ay) * t);
      }
    }
    if (hatchPts.length < 2) continue;
    hatchPts.sort((p1, p2) => p1 - p2);
    for (let k = 0; k + 1 < hatchPts.length; k += 2) {
      const y0 = hatchPts[k], y1 = hatchPts[k + 1];
      ctx.moveTo(c - d * y0, y0);
      ctx.lineTo(c - d * y1, y1);
    }
  }
}
/** Diagonal hatch inside the polygon, only left of maxX (the shadow side). */
function aHatch(ctx, pts, maxX = 0, gap = 1.6, alpha = 0.6) {
  const q = clipLeft(pts, maxX);
  if (q.length < 6) return;
  hatchPath(ctx, q, 1, gap);
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = 0.55;
  ctx.stroke();
}
function aLimb(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'square');
  seg(ctx, x1, y1, x2, y2, w, color, 'square');
}
function aShoes(ctx, stride, spread, color, lift) {
  const lx = -spread + stride * spread * 0.95, rx = spread - stride * spread * 0.95;
  const ly = -Math.max(0, stride) * lift, ry = -Math.max(0, -stride) * lift;
  aFill(ctx, [lx - 2.4, ly, lx + 3.6, ly - 0.2, lx - 0.8, ly - 2.6], color, 1.2);
  aFill(ctx, [rx - 2.4, ry, rx + 3.6, ry - 0.2, rx - 0.8, ry - 2.6], color, 1.2);
}

function aGoblinHead(ctx, x, y, r, skin, o = {}) {
  const { earFlop = 0, eye = '#ffd640', grin = 0 } = o;
  ctx.save();
  ctx.translate(x, y);
  // long notched ear swept back
  aFill(ctx, [-r * 0.3, -r * 0.45, -r * 2.5, -r * 1.15 + earFlop, -r * 1.35, -r * 0.35,
    -r * 1.7, -r * 0.05, -r * 0.3, r * 0.3], skin, 1.1);
  // faceted skull with jutting chin
  const skull = [-r * 0.85, -r * 0.45, -r * 0.15, -r * 1.0, r * 0.75, -r * 0.8, r * 1.05, -r * 0.1,
    r * 0.95, r * 0.6, r * 0.25, r * 1.0, -r * 0.7, r * 0.6];
  aFill(ctx, skull, skin, 1.5);
  aHatch(ctx, skull, -r * 0.15, 1.3, 0.55);
  // long hooked nose
  aFill(ctx, [r * 0.7, -r * 0.35, r * 2.05, r * 0.4, r * 1.55, r * 0.6, r * 0.85, r * 0.32], skin, 1.1);
  // sawtooth mouth
  ctx.fillStyle = '#e9dfc2';
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(r * 0.05, r * 0.5);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(r * (0.18 + i * 0.22), r * (0.78 + grin));
    ctx.lineTo(r * (0.29 + i * 0.22), r * 0.52);
  }
  ctx.lineTo(r * 0.98, r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // slanted almond eye + slit pupil, heavy brow stroke
  trace(ctx, [r * 0.15, -r * 0.3, r * 0.55, -r * 0.48, r * 0.82, -r * 0.18, r * 0.42, -r * 0.08]);
  ctx.fillStyle = eye;
  ctx.fill();
  seg(ctx, r * 0.5, -r * 0.4, r * 0.48, -r * 0.14, 0.8, A_INK);
  seg(ctx, r * 0.0, -r * 0.55, r * 0.95, -r * 0.42, 1.2, A_INK, 'square');
  ctx.restore();
}

function aNightGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.sin(phase * TAU * 2)) * 1.6 : Math.sin(time * 9 + seed) * 0.3;
  aShoes(ctx, stride, 3.5, '#211d26', 1.8);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.17 : 0.07);
  const jab = spearJab(isAtk, phase);
  const robe = seed % 2 ? '#2b2531' : '#25222b';

  // spear with barbed head + or pennant
  ctx.save();
  ctx.translate(jab, 0);
  aLimb(ctx, -11, -8, 12, -9.6, 1.1, '#6a4a28');
  aFill(ctx, [11.4, -12, 19.4, -9.9, 11.4, -7.4, 13.2, -9.7], '#b9b6a6', 1.1);
  const fl = Math.sin(time * 10 + seed) * 1.1 * (k.fx ? 1.5 : 1) + (k.fx && isWalk ? Math.sin(phase * TAU * 2 - 1.2) * 1.3 : 0);
  aFill(ctx, [9.2, -9.5, 4.4 + fl, -6.2, 9.4, -7.2], '#c9a227', 0.9);
  ctx.restore();

  // faceted robe with sawtooth hem, hatched back half
  const robePts = [-4.4, -15, 4.6, -15, 7.4, -2.2, 5.2, -3.8, 3.4, -1.4, 1.2, -3.6,
    -1.2, -1.4, -3.4, -3.6, -5.4, -1.6, -7.2, -3.0];
  aFill(ctx, robePts, robe, 1.7);
  aHatch(ctx, robePts, -0.5);
  // rope belt with an or buckle
  seg(ctx, -5, -8.4, 5.4, -8.8, 1.1, '#8a6a3a', 'butt');
  aFill(ctx, [-0.6, -9.8, 1.4, -9.9, 1.4, -7.6, -0.6, -7.6], '#c9a227', 0.7);
  aLimb(ctx, 1.5, -11.5, 6 + jab * 0.6, -9.8, 1.6, '#8b9a3a');

  // tall faceted hood with a bent-back spike
  const flop = Math.sin(time * 5 + seed) * 1.2 + stride + (k.fx ? Math.sin(phase * TAU * 2 - 1) * (isWalk ? 1.2 : 0.4) : 0);
  const hood = [-6, -13.5, -5.4, -22, -1.6, -28.2, -9.5 + flop, -31.8, -2.2, -31.2, 3.6, -25.2,
    6.6, -19.5, 6.4, -13.5];
  aFill(ctx, hood, robe, 1.7);
  aHatch(ctx, hood, -0.6);
  seg(ctx, -1.6, -28.2, 0.2, -14.5, 0.7, A_INK);
  // face recess
  ctx.fillStyle = '#0b090d';
  trace(ctx, [0.6, -22.6, 6.1, -21.6, 6.2, -15.6, 0.8, -15.2]);
  ctx.fill();
  // hooked nose, slit eyes, sawtooth grin
  aFill(ctx, [3, -19.6, 10.6, -16.8, 8.8, -15.5, 3.4, -17.2], '#8b9a3a', 1);
  const blink = Math.sin(time * 1.7 + seed * 3.1) > 0.97 ? 0.35 : 1;
  ctx.strokeStyle = '#ffd640';
  ctx.lineWidth = 1.3 * blink;
  ctx.beginPath();
  ctx.moveTo(1.1, -20.8); ctx.lineTo(2.9, -19.9);
  ctx.moveTo(4.0, -21.0); ctx.lineTo(5.7, -20.1);
  ctx.stroke();
  ctx.fillStyle = '#e9dfc2';
  ctx.beginPath();
  ctx.moveTo(1, -16.4);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(1.5 + i * 1.1, -15.1 + (isAtk ? 0.4 : 0));
    ctx.lineTo(2.0 + i * 1.1, -16.2);
  }
  ctx.closePath();
  ctx.fill();

  // heater shield, azure with an or crescent (one in three)
  if (seed % 3 === 0) {
    const sh = [1.4, -13.2, 9.4, -13.2, 9.4, -8.2, 5.4, -3.2, 1.4, -8.2];
    aFill(ctx, sh, '#2c4b80', 1.5);
    ctx.save();
    trace(ctx, sh);
    ctx.clip();
    ctx.strokeStyle = 'rgba(23,17,10,0.45)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let y = -12.6; y < -3; y += 1.3) { ctx.moveTo(1, y); ctx.lineTo(10, y); }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#d9b02e';
    ctx.strokeStyle = A_INK;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(5.4, -9.4, 2.8, -1.1, 2.0);
    ctx.arc(6.5, -9.9, 2.3, 2.0, -1.1, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function aForestGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const hop = isWalk ? -Math.abs(Math.sin(phase * TAU)) * 3.2 : Math.sin(time * 4 + seed) * 0.4;
  aShoes(ctx, stride, 3.1, '#5d6e2c', 2.4);
  ctx.save();
  ctx.translate(0, hop);
  ctx.rotate(isWalk ? 0.1 : 0);
  const skin = '#83983f';

  // quiver (hatched leather) with straight shafts, ink-banded fletching
  ctx.save();
  ctx.translate(-4.6, -12.5);
  ctx.rotate(-0.5);
  for (const fx of [-1.1, 0.4, 1.7]) {
    seg(ctx, fx, -4, fx, -8, 0.7, '#5a3a1c');
    aFill(ctx, [fx - 1, -7, fx + 1, -7, fx + 1, -9.6, fx - 1, -9.6], '#e9dfc2', 0.6);
    seg(ctx, fx - 1, -8.4, fx + 1, -8.4, 0.6, '#9e2b1d', 'butt');
  }
  const q = [-2.2, -5, 2.4, -5, 2, 4, -1.8, 4];
  aFill(ctx, q, '#6b4424', 1.2);
  aHatch(ctx, q, 0.2, 1.3, 0.5);
  ctx.restore();

  // angular torso, hatched back, gules chevron tattoos
  const torso = [-4.2, -15, 3.6, -15.4, 4.8, -9.4, 3.2, -5.6, -3.4, -5.4, -4.9, -10];
  aFill(ctx, torso, skin, 1.6);
  aHatch(ctx, torso, -0.8);
  ctx.strokeStyle = '#9e2b1d';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1.8, -13); ctx.lineTo(0.8, -11.6); ctx.lineTo(3.2, -13.2);
  ctx.moveTo(-1.8, -10.4); ctx.lineTo(0.8, -9); ctx.lineTo(3.4, -10.6);
  ctx.stroke();
  // jagged hide kilt
  const kilt = [-4.4, -6.4, 4.2, -6.4, 3.8, -2.2, 2, -3.6, 0.4, -1.8, -1.4, -3.6, -3.2, -2, -4.6, -3.4];
  aFill(ctx, kilt, '#6b4a2a', 1.2);
  aHatch(ctx, kilt, 0, 1.4, 0.45);

  // tall recurve bow
  const draw = bowDraw(isAtk, phase);
  ctx.save();
  ctx.translate(5.6, -11);
  const bow = () => {
    ctx.beginPath();
    ctx.moveTo(-2, -9.5);
    ctx.quadraticCurveTo(0.6, -9, 1.2, -6);
    ctx.quadraticCurveTo(4.4, -1, 3.2, 0);
    ctx.quadraticCurveTo(4.4, 1, 1.2, 6);
    ctx.quadraticCurveTo(0.6, 9, -2, 9.5);
  };
  bow(); ctx.strokeStyle = A_INK; ctx.lineWidth = 2.8; ctx.stroke();
  bow(); ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 1.2; ctx.stroke();
  seg(ctx, -2, -9.5, -1.4 - draw * 5, 0, 0.6, '#e9dfc2');
  seg(ctx, -1.4 - draw * 5, 0, -2, 9.5, 0.6, '#e9dfc2');
  if (draw > 0.05) {
    seg(ctx, -1.4 - draw * 5, 0, 8.4, 0, 1.1, A_INK, 'butt');
    aFill(ctx, [8, -1.4, 10.6, 0, 8, 1.4], '#b9b6a6', 0.6);
  }
  ctx.restore();
  aLimb(ctx, 1, -12, 4.6 - draw * 4, -11, 1.4, skin);

  // crest of three straight quills, banded at the tip
  const sway = Math.sin(time * 6 + seed) * 0.12 + (isWalk ? stride * 0.1 : 0) + (k.fx && isWalk ? Math.sin(phase * TAU - 1.1) * 0.16 : 0);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-1.4 + i * 1.1, -21.2);
    ctx.rotate(-0.85 + i * 0.28 + sway);
    aFill(ctx, [-0.8, 0, 0.8, 0, 0.6, -8.4, 0, -9.6, -0.6, -8.4], '#e9dfc2', 0.8);
    aFill(ctx, [-0.7, -6, 0.7, -6, 0.6, -8.4, 0, -9.6, -0.6, -8.4], i === 1 ? '#9e2b1d' : A_INK, 0.6);
    ctx.restore();
  }
  aGoblinHead(ctx, 0.6, -17.6, 4.1, skin, { earFlop: isWalk ? stride * 1.2 : 0, grin: isAtk ? 0.1 : 0 });
  ctx.restore();
}

// ------------------------------------------------------------------ A: orks
const A_OR = '#c9a227';
const A_GULES = '#9e2b1d';
const A_AZURE = '#2c4b80';

/** Engraved slash: two thin parallel ink arcs instead of a soft glow. */
function aSlash(ctx, r, a0, a1, alpha) {
  if (alpha <= 0.05) return;
  ctx.strokeStyle = `rgba(23, 17, 10, ${(alpha * 0.8).toFixed(2)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, a0, a1);
  ctx.moveTo(Math.cos(a0) * (r - 2.6), Math.sin(a0) * (r - 2.6));
  ctx.arc(0, 0, r - 2.6, a0, a1 - 0.25);
  ctx.stroke();
}
function aFeet(ctx, stride, spread, w, color, lift) {
  for (const side of [-1, 1]) {
    const x = side * spread - side * stride * spread * 0.95;
    const y = -Math.max(0, side * -stride) * lift;
    aFill(ctx, [x - w * 0.7, y, x + w, y, x + w * 0.7, y - w * 0.7, x - w * 0.6, y - w * 0.75], color, 1.3);
  }
}

/** Faceted ork head facing +X: slab brow, jutting underbite, tusks, notched ear. */
function aOrkHead(ctx, x, y, r, skin, o = {}) {
  const { eye = '#d8341f', jawOpen = 0, tusk = 3.2, ear = 6, dark = '#3c4a1c' } = o;
  ctx.save();
  ctx.translate(x, y);
  aFill(ctx, [-r * 0.45, -r * 0.3, -r * 0.5 - ear, -r * 0.75, -r * 0.5 - ear * 0.5, -r * 0.2, -r * 0.35, r * 0.3], skin, 1.1);
  const skull = [-r * 0.95, -r * 0.2, -r * 0.5, -r * 0.95, r * 0.45, -r * 0.98, r * 1.0, -r * 0.45,
    r * 1.05, r * 0.25, -r * 0.1, r * 0.4, -r * 0.85, r * 0.5];
  aFill(ctx, skull, skin, 1.5);
  aHatch(ctx, skull, -r * 0.3, 1.4, 0.55);
  const jaw = [-r * 0.45, r * 0.2, r * 1.32, r * 0.28 + jawOpen, r * 1.2, r * 1.0 + jawOpen,
    -r * 0.1, r * 1.18 + jawOpen * 0.6, -r * 0.6, r * 0.7];
  aFill(ctx, jaw, skin, 1.4);
  aHatch(ctx, jaw, r * 0.15, 1.4, 0.5);
  for (const tx of [r * 0.45, r * 0.98]) {
    const by = r * 0.38 + jawOpen * 0.9;
    aFill(ctx, [tx - 1.1, by, tx + 0.3, by - tusk, tx + 1.1, by], '#e9dfc2', 0.8);
  }
  aFill(ctx, [r * 0.05, -r * 0.52, r * 1.12, -r * 0.34, r * 1.06, -r * 0.06, r * 0.1, -r * 0.2], dark, 1);
  trace(ctx, [r * 0.5, -r * 0.03, r * 0.7, -r * 0.16, r * 0.9, -r * 0.03, r * 0.7, r * 0.08]);
  ctx.fillStyle = eye;
  ctx.fill();
  ctx.restore();
}

function aSavageOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.2 : Math.sin(time * 3 + seed) * 0.6;
  const br = isWalk ? 0 : Math.sin(time * 3 + seed) * 0.35;
  aFeet(ctx, stride, 4.6, 3.6, '#4a5a26', 2);
  const skin = '#6f8f3a', skinD = '#566f2c';
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.2 : 0.1);

  let aFront = 0.6 + stride * 0.5, aBack = -0.2 - stride * 0.5, slash = 0;
  if (isAtk) {
    const c1 = swingCurve(Math.min(1, phase / 0.6), 0.7, 0.6, -1.7, 1.25);
    aFront = c1.a; slash = c1.slash;
    aBack = swingCurve(Math.max(0, (phase - 0.38) / 0.62), 0.55, -0.2, -2.0, 1.1).a;
  }
  const stoneAxe = (hx, len, head) => {
    aLimb(ctx, hx, 2, hx + len, 2, 1.4, '#6a4626');
    const h = [hx + len - 2.5, -2.8, hx + len + 3.5, -4.6, hx + len + 4.6, 1.8, hx + len + 3.2, 7.4, hx + len - 2.5, 5.2];
    aFill(ctx, h, head, 1.2);
    aHatch(ctx, h, hx + len + 0.6, 1.3, 0.5);
    seg(ctx, hx + len + 3.4, -3.6, hx + len + 4, 6.2, 0.6, A_INK);
    ctx.strokeStyle = '#d8c79a';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(hx + len - 3, -0.6); ctx.lineTo(hx + len - 1, 4.4);
    ctx.moveTo(hx + len - 1.4, -1.2); ctx.lineTo(hx + len + 0.6, 4);
    ctx.stroke();
  };

  ctx.save();
  ctx.translate(-3, -15.5);
  ctx.rotate(aBack);
  aLimb(ctx, 0, 0, 7, 3, 3.2, skinD);
  ctx.translate(0, 1);
  stoneAxe(5.5, 8, '#86837a');
  ctx.restore();

  // faceted V torso
  const torso = [-7.8, -19.8 - br, -3, -22.8 - br, 3.6, -23 - br, 8.8, -19.6 - br, 7.4, -12, 4.6, -5.2, -4.6, -5.2, -7.2, -12];
  aFill(ctx, torso, skin, 1.7);
  aHatch(ctx, torso, -3.2);
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-3.4, -16); ctx.lineTo(-0.6, -14.2); ctx.lineTo(1.8, -15.8);
  ctx.lineTo(4.2, -14.2); ctx.lineTo(6.8, -16);
  ctx.moveTo(1.6, -13); ctx.lineTo(1.4, -6.8);
  ctx.moveTo(-1.2, -11); ctx.lineTo(4.4, -11);
  ctx.moveTo(-1, -8.6); ctx.lineTo(4.2, -8.6);
  ctx.stroke();
  // azure woad: three claw-rakes
  for (let i = 0; i < 3; i++) {
    const x0 = -5.4 + i * 2.6, x1 = -2.4 + i * 3;
    aFill(ctx, [x0 - 0.7, -19 - br, x0 + 0.7, -19.2 - br, x1 + 0.6, -12.6, x1 - 0.2, -12.2], A_AZURE, 0.6);
  }
  // tooth necklace on a thong
  seg(ctx, -4.6, -19.2, 1, -16.4, 0.8, A_INK, 'butt');
  seg(ctx, 1, -16.4, 6.4, -19, 0.8, A_INK, 'butt');
  for (let i = 0; i < 5; i++) {
    const tx = -3.2 + i * 2.3, ty = -18.2 + Math.sin((i / 4) * Math.PI) * 1.8;
    aFill(ctx, [tx - 0.7, ty, tx, ty + 2.2, tx + 0.7, ty], '#e9dfc2', 0.6);
  }
  // hatched fur loincloth, hide belt, skull buckle
  const loin = [-5.6, -6.6, 5.6, -6.6, 6.2, -1.4, 3.6, -3.1, 1.6, -0.6, -0.6, -2.8, -3, -0.9, -5.9, -2.6];
  aFill(ctx, loin, '#7a5530', 1.3);
  aHatch(ctx, loin, 1, 1.3, 0.55);
  aFill(ctx, [-5.6, -7.8, 5.8, -7.8, 5.8, -5.9, -5.6, -5.9], '#4b3220', 1);
  aFill(ctx, [0.2, -7.9, 2.6, -7.9, 2.8, -6.4, 1.4, -5.4, 0, -6.4], '#e9dfc2', 0.8);

  // head, woad bars, nose bone, gules mohawk
  const hy = -24.4 - br;
  aOrkHead(ctx, 2.6, hy, 4.9, skin, { jawOpen: isAtk ? 1.4 : 0.3, ear: 6.5 });
  ctx.save();
  ctx.translate(2.6, hy);
  aFill(ctx, [1.2, -1.9, 5.6, -1.2, 5.6, -0.5, 1.2, -1.1], A_AZURE, 0.5);
  aFill(ctx, [1.2, 0.3, 5.0, 0.9, 5.0, 1.6, 1.2, 1.1], A_AZURE, 0.5);
  aFill(ctx, [3.2, 0.2, 7.4, 1.6, 7.2, 2.3, 3.0, 0.9], '#e9dfc2', 0.6);
  const whip = Math.sin(time * 7 + seed) * 0.8 * (k.fx ? 1.4 : 1) + (isWalk ? (k.fx ? Math.sin(phase * TAU - 0.9) * 1.5 : stride * 0.9) : 0);
  const crest = [[-3.6, -2.6], [-2, -4.2], [0, -4.8], [2, -4.4], [3.6, -3.2]];
  crest.forEach(([cx, cy], i) => {
    const h = 3.8 + (i === 1 || i === 2 ? 1.2 : 0);
    aFill(ctx, [cx - 1.3, cy + 0.6, cx - 2.3 + whip * (1 - i * 0.15), cy - h, cx + 1.3, cy + 0.4], A_GULES, 0.9);
  });
  ctx.restore();

  // front arm with leather wraps + killing axe
  ctx.save();
  ctx.translate(3, -16.5);
  ctx.rotate(aFront);
  aSlash(ctx, 17, -0.9, 0.5, slash);
  aLimb(ctx, 0, 0, 7, 2, 3.4, skin);
  seg(ctx, 4.2, -0.6, 4.8, 3.6, 1.1, '#4b3220', 'butt');
  seg(ctx, 5.6, -0.4, 6.2, 3.8, 1.1, '#4b3220', 'butt');
  stoneAxe(6, 8.5, '#94918a');
  ctx.restore();
  ctx.restore();
}

function aBlackOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.1 : Math.sin(time * 2 + seed) * 0.4;
  aFeet(ctx, stride, 5, 4.4, '#26262b', 1.2);
  const iron = '#2a2a30', ironLt = '#5a5d64';
  ctx.save();
  ctx.translate(0, bob);

  let a = -0.55 + stride * 0.08, slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.55, -0.55, -2.35, 0.85);
    a = c.a; slash = c.slash;
  }

  // mail skirt drawn as engraved scallops
  const skirt = [-6.8, -9.2, 6.8, -9.2, 7.4, -2.4, -7.4, -2.4];
  aFill(ctx, skirt, iron, 1.4);
  ctx.save();
  trace(ctx, skirt);
  ctx.clip();
  ctx.strokeStyle = ironLt;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let ry = -8.4, row = 0; ry <= -2.6; ry += 1.4, row++) {
    for (let rx = -7.4 + (row % 2) * 0.8; rx <= 7.6; rx += 1.6) {
      ctx.moveTo(rx + 0.8, ry);
      ctx.arc(rx, ry, 0.8, 0, Math.PI);
    }
  }
  ctx.stroke();
  ctx.restore();
  // skull trophy
  const tsw = Math.sin(time * 4 + seed) * 0.6 + (k.fx && isWalk ? Math.sin(phase * TAU - 1) * 1.1 : 0);
  seg(ctx, -4, -9, -4.4 + tsw, -6.4, 0.7, A_INK);
  aFill(ctx, [-6 + tsw, -6.4, -2.8 + tsw, -6.4, -2.9 + tsw, -4.6, -3.8 + tsw, -3.6, -5.1 + tsw, -3.6, -6 + tsw, -4.6], '#e9dfc2', 0.8);
  ctx.fillStyle = A_INK;
  ctx.fillRect(-5.3 + tsw, -5.6, 0.8, 0.8);
  ctx.fillRect(-4.0 + tsw, -5.6, 0.8, 0.8);
  // gules war banner-rag with an or border
  const rag = Math.sin(time * 4 + seed) * 0.8 * (k.fx ? 1.4 : 1) + (k.fx && isWalk ? Math.sin(phase * TAU - 1.3) * 1 : 0);
  aFill(ctx, [2, -9.2, 5.6, -9.2, 4.8 + rag, 0, 3.8 + rag * 0.5, -1.6, 2.8, -1.2], A_GULES, 1);
  seg(ctx, 2.2, -8.4, 5.4, -8.4, 0.7, A_OR, 'butt');

  // faceted plate cuirass, hatched back, ridge, or trim
  const cuir = [-7.6, -23.4, -3, -25, 3.4, -25, 7.6, -23.2, 7.2, -12, 4.4, -8.4, -4.4, -8.4, -7.2, -12];
  aFill(ctx, cuir, iron, 1.8);
  aHatch(ctx, cuir, -2.6, 1.4, 0.7);
  seg(ctx, 0.4, -24.6, 0.2, -8.8, 0.7, ironLt, 'butt');
  ctx.strokeStyle = A_OR;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6.6, -22.8); ctx.lineTo(-2.8, -24.2); ctx.lineTo(3.2, -24.2); ctx.lineTo(6.6, -22.6);
  ctx.moveTo(-4.2, -9.4); ctx.lineTo(4.2, -9.4);
  ctx.stroke();
  ctx.fillStyle = A_OR;
  for (const [rx, ry] of [[-4.6, -20], [4.6, -20], [-4.4, -12.4], [4.4, -12.4]]) ctx.fillRect(rx - 0.6, ry - 0.6, 1.2, 1.2);
  // gules tusked-skull charge
  aFill(ctx, [-4.4, -17.6, -1.2, -17.6, -0.8, -15.2, -2.0, -13.8, -3.6, -13.8, -4.8, -15.2], A_GULES, 0.8);
  aFill(ctx, [-4.2, -14.2, -3.7, -14.2, -4.4, -12.2], '#e9dfc2', 0.5);
  aFill(ctx, [-1.9, -14.2, -1.4, -14.2, -1.2, -12.2], '#e9dfc2', 0.5);

  // faceted great-helm, tusked jaw under the visor, horns, or brow band
  ctx.save();
  ctx.translate(1.5, -28.5);
  aFill(ctx, [-3.5, -3.5, -7.2, -7.6, -10.6, -10.4, -7.4, -5.6, -2.2, -5.2], '#e0d6b8', 1.1);
  aFill(ctx, [1.6, -5, 1.4, -9.6, 2.6, -12.4, 4.4, -8.4, 5.4, -4.4], '#e0d6b8', 1.1);
  const helm = [-5.8, -1.6, -4.8, -5.2, 0, -6.4, 4.8, -5.2, 6.6, -1.2, 6.4, 1.6, 1.0, 2.2, -5.2, 3.2];
  aFill(ctx, helm, '#1f1f25', 1.6);
  aHatch(ctx, helm, -0.4, 1.3, 0.75);
  aFill(ctx, [1.2, 1.8, 7.4, 1.6, 6.6, 5.4, 1.4, 5.2], '#4f6e2f', 1.2);
  aFill(ctx, [3, 2.4, 3.6, -0.6, 4.4, 2.4], '#e9dfc2', 0.8);
  aFill(ctx, [5.6, 2.3, 6.2, -0.4, 6.9, 2.2], '#e9dfc2', 0.8);
  seg(ctx, -5.2, -3.2, 5.6, -3.4, 0.9, A_OR, 'butt');
  ctx.fillStyle = '#060606';
  ctx.fillRect(1.2, -1.8, 5.2, 1.6);
  ctx.fillStyle = 'rgba(255, 60, 30, 0.3)';
  ctx.beginPath();
  ctx.arc(4.4, -1, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff3020';
  ctx.fillRect(3.7, -1.6, 1.4, 0.9);
  ctx.restore();

  // heater-shaped pauldron with or edging and spikes
  aFill(ctx, [1.2, -22.6, 1.6, -27.6, 3.4, -23.2], '#b9b6a6', 0.9);
  aFill(ctx, [-1.6, -22.4, -2.6, -26.6, 0.2, -22.8], '#b9b6a6', 0.9);
  const pd = [-2.2, -23.2, 5.8, -23.6, 6.8, -19.2, 3.6, -16.8, -1.6, -18.2];
  aFill(ctx, pd, '#3a3c42', 1.4);
  aHatch(ctx, pd, 1, 1.3, 0.6);
  seg(ctx, -1.4, -22.2, 5.6, -22.6, 0.7, A_OR, 'butt');

  // two-handed cleaver, engraved edge
  ctx.save();
  ctx.translate(3, -19);
  ctx.rotate(a);
  aSlash(ctx, 21, -1.0, 0.6, slash);
  aLimb(ctx, 0, 0, 6, 2.5, 3.2, iron);
  aLimb(ctx, 4, 2, 13, 2, 1.6, '#4a321e');
  const blade = [11, -2.5, 23, -5.5, 24.5, 2, 22, 7.5, 19, 5.5, 17, 7.2, 11, 5];
  aFill(ctx, blade, '#4a4e55', 1.4);
  aHatch(ctx, blade, 16, 1.3, 0.55);
  seg(ctx, 22.4, -4.6, 23.6, 2, 0.8, '#d8dde2', 'butt');
  seg(ctx, 12.4, 0.6, 21, -1.2, 0.5, A_INK, 'butt');
  ctx.restore();
  ctx.restore();
}


/** Second hatch direction, for cross-hatching the darkest side of big masses. */
function aXHatch(ctx, pts, maxX = 0, gap = 1.8, alpha = 0.45) {
  const q = clipLeft(pts, maxX);
  if (q.length < 6) return;
  hatchPath(ctx, q, -1, gap);
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = 0.5;
  ctx.stroke();
}
/** Ink-outlined curved stroke (horns, staffs, bows). */
function inkCurve(ctx, build, w, color) {
  ctx.lineCap = 'round';
  build(); ctx.strokeStyle = A_INK; ctx.lineWidth = w + 2; ctx.stroke();
  build(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  ctx.lineCap = 'butt';
}

// =====================================================================================
// ORKS: Troll, Giant, Shaman
// =====================================================================================
function aTroll(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const sway = isWalk ? Math.sin(phase * TAU) * 0.07 : Math.sin(time * 1.3 + seed) * 0.03;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.6 : 0;
  const skin = '#7d9286', back = '#5f7268', moss = '#5a7430', stone = '#8d8a80';
  aFeet(ctx, stride, 5.2, 4.6, '#55665d', 1.6);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(sway);

  let a = 1.05 + stride * 0.12, slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.58, 1.05, -2.5, 1.2);
    a = c.a; slash = c.slash;
  }

  // off arm, knuckles dragging
  const swingB = isWalk ? (k.fx ? -Math.sin(phase * TAU - 0.6) * 0.26 : -stride * 0.18) : Math.sin(time * 1.3 + seed) * 0.05;
  ctx.save();
  ctx.translate(-4, -20);
  ctx.rotate(swingB);
  aLimb(ctx, 0, 0, -1.5, 9, 3.6, back);
  aLimb(ctx, -1.5, 9, 0.5, 17, 3.0, back);
  aFill(ctx, [-2, 16.6, 3.6, 16.6, 4, 19.6, -1.6, 20.2], back, 1.2);
  ctx.restore();
  aLimb(ctx, -3, -8, -4 + stride * 2, -2, 4.2, back);
  aLimb(ctx, 3, -8, 4 - stride * 2, -2, 4.2, skin);

  // boulder back: hatched, cross-hatched on the shadow side
  const body = [-8, -9, -11.4, -16, -10.6, -22, -6, -26, -1.6, -27.2, 4, -27.4, 8.2, -24, 9.8, -17.6, 8.6, -10.6, 4, -6, -3, -5.4];
  aFill(ctx, body, back, 1.8);
  aHatch(ctx, body, 2.4, 1.5, 0.55);
  aXHatch(ctx, body, -4.4);
  for (const [sx, sy, sr] of [[-7.4, -19, 2.3], [-4.4, -24, 1.9], [-9, -13.5, 1.7], [-0.8, -25.6, 1.4]]) {
    const st = [sx - sr, sy, sx - sr * 0.4, sy - sr * 0.8, sx + sr * 0.6, sy - sr * 0.7, sx + sr, sy + sr * 0.1, sx + sr * 0.2, sy + sr * 0.7, sx - sr * 0.7, sy + sr * 0.6];
    aFill(ctx, st, stone, 1);
    aHatch(ctx, st, sx - sr * 0.1, 1.1, 0.5);
  }
  // jagged moss mantle with gules toadstools
  aFill(ctx, [-10.6, -17, -10, -22.2, -6.2, -26.2, -1.4, -27.4, 2.2, -26.8, 0, -25, -1.6, -23.4, -3.4, -24.6,
    -4.8, -22, -6.8, -22.8, -7.8, -20, -9.2, -19.8], moss, 1.1);
  for (const [mx, my] of [[-6.2, -25.4], [-2.6, -27.6]]) {
    seg(ctx, mx, my + 1.8, mx, my, 0.7, '#e9dfc2');
    aFill(ctx, [mx - 1.6, my, mx - 0.8, my - 1.4, mx + 0.8, my - 1.4, mx + 1.6, my], A_GULES, 0.7);
  }
  // pot belly
  const belly = [-2.6, -16.6, 3, -18.2, 8.2, -16, 9.2, -11.4, 7, -7.4, 2, -6.4, -2.4, -8.6, -3.4, -12.8];
  aFill(ctx, belly, '#93a69a', 1.4);
  aHatch(ctx, belly, 0.8, 1.5, 0.5);
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-1.4, -15); ctx.lineTo(2.6, -13.8); ctx.lineTo(7.2, -15.2);
  ctx.moveTo(3.2, -11); ctx.lineTo(4.2, -11); ctx.lineTo(3.7, -10.2); ctx.closePath();
  ctx.stroke();
  // hide loincloth on a rope
  const loin = [-6, -9, 6.4, -8, 5.4, -3.4, 2.6, -5, 0.8, -2.6, -2.6, -4.6, -6.5, -4.4];
  aFill(ctx, loin, '#6e5236', 1.1);
  aHatch(ctx, loin, 0.5, 1.3, 0.5);
  seg(ctx, -6.2, -8.6, 6.6, -7.8, 1.1, '#a58d5c', 'butt');

  // head jutting forward
  ctx.save();
  ctx.translate(8, -22.5);
  aFill(ctx, [-2.6, -1.6, -6.4, -4.4, -5, -2.4, -6.2, -1.4, -3, 0.6], skin, 1);
  const cran = [-4.6, -1.4, -3, -4.4, 1.6, -5, 4.8, -3.4, 5.4, -0.6, 3, 1.6, -3.2, 2.6];
  aFill(ctx, cran, skin, 1.4);
  aHatch(ctx, cran, -0.6, 1.3, 0.55);
  const jaw = [-1.8, 1, 6.8, 0.4, 7.4, 3.4, 4.4, 6.2, -1.8, 4.6];
  aFill(ctx, jaw, '#86998d', 1.3);
  aHatch(ctx, jaw, 1.6, 1.3, 0.5);
  aFill(ctx, [3.4, 1.4, 4.2, -2.2, 5, 1.2], '#e9dfc2', 0.8);
  aFill(ctx, [5.6, 1.2, 6.6, -1.2, 6.9, 1.4], '#e9dfc2', 0.8);
  aFill(ctx, [3.4, -2.6, 6.2, -1.6, 6.4, 0.4, 4, 0.6], '#8a9e92', 0.9);
  aFill(ctx, [-0.6, -3.6, 4.6, -3.2, 4.2, -2, 0, -2.4], '#3e4c42', 0.8);
  trace(ctx, [1.8, -1.4, 2.4, -1.9, 3.0, -1.4, 2.4, -0.9]);
  ctx.fillStyle = '#e0c02a';
  ctx.fill();
  const drip = (time * 0.6 + seed * 0.13) % 1;
  seg(ctx, 2.4, 5.6, 2.5, 5.6 + drip * 4.5, 0.7, 'rgba(200, 230, 210, 0.8)');
  ctx.restore();

  // arm + nail-studded log club
  ctx.save();
  ctx.translate(4, -19);
  ctx.rotate(a);
  aSlash(ctx, 23, -0.9, 0.7, slash);
  aLimb(ctx, 0, 0, 9.5, 0, 3.8, skin);
  const club = [8, -2, 23.5, -4.6, 26.4, -1.6, 26, 2, 23.5, 4.6, 8, 2];
  aFill(ctx, club, '#5b3e22', 1.4);
  aHatch(ctx, club, 30, 1.6, 0.4);
  seg(ctx, 11, -0.6, 19, -1.6, 0.6, A_INK);
  seg(ctx, 13, 1.2, 21, 1.8, 0.6, A_INK);
  for (const [nx, ny] of [[16, -3.4], [20, 3.8], [22.8, -4], [18.5, 0], [24.6, 1.4]]) {
    aFill(ctx, [nx - 0.7, ny - 1.6, nx + 0.7, ny - 1.6, nx + 0.7, ny + 1.4, nx - 0.7, ny + 1.4], '#b9b6a6', 0.6);
  }
  ctx.restore();
  ctx.restore();
}

function aGiant(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.4 : Math.sin(time * 0.9 + seed) * 0.4;
  const skin = '#d2a27a', skinD = '#b3855f', beard = '#9a4f26';
  aFeet(ctx, stride, 5.5, 4.6, '#6d5136', 1.6);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? stride * 0.04 : 0);

  let a = -2.45 + stride * 0.05, slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.6, -2.45, -3.25, 0.55);
    a = c.a; slash = c.slash;
  }

  // rag-wrapped legs
  aLimb(ctx, -3, -10, -3.5 + stride * 2.4, -2, 3.6, '#9c8664');
  aLimb(ctx, 3, -10, 3.5 - stride * 2.4, -2, 3.6, '#a8916c');
  seg(ctx, 1.6, -6.4, 4.8, -5.8, 0.6, A_INK, 'butt');
  seg(ctx, 1.8, -4.4, 4.8, -3.8, 0.6, A_INK, 'butt');
  // patched sailcloth kilt
  const kilt = [-7.4, -12.4, 7.4, -12.4, 8.6, -5.6, 4, -6.6, 0, -5.2, -4.2, -6.6, -8.6, -5.6];
  aFill(ctx, kilt, '#c4b896', 1.3);
  aHatch(ctx, kilt, -2, 1.5, 0.5);
  aFill(ctx, [1.4, -10.8, 4.8, -10.8, 4.8, -7.6, 1.4, -7.6], '#8e5b3c', 0.8);
  aFill(ctx, [-5.6, -11.2, -3, -11.2, -3, -8.8, -5.6, -8.8], '#5f6f80', 0.8);

  // big belly + chest
  const torso = [-6.8, -26.4, -2.4, -28.6, 3, -28.6, 6.8, -26.4, 9.6, -21, 9.4, -15.4, 7, -11, -6.6, -11, -8.8, -16, -8.6, -21.6];
  aFill(ctx, torso, skin, 1.7);
  aHatch(ctx, torso, -2.6, 1.6, 0.55);
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-3, -18.4); ctx.lineTo(2.6, -16.8); ctx.lineTo(8.6, -18.6);
  ctx.moveTo(3, -14.4); ctx.lineTo(3.9, -14.4); ctx.lineTo(3.4, -13.6); ctx.closePath();
  for (const [hx, hy] of [[0.6, -24], [2.6, -23.4], [4.6, -24.2], [1.6, -21.8], [3.8, -21.6]]) {
    ctx.moveTo(hx, hy); ctx.lineTo(hx + 0.6, hy + 1.1);
  }
  ctx.stroke();
  seg(ctx, -7.2, -12.6, 7.6, -12.6, 1.6, '#7b6440', 'butt');
  // iron-banded keg
  const keg = [-10.6, -13.8, -5.8, -13.8, -5.4, -11.2, -5.8, -8.4, -10.6, -8.4, -11, -11.2];
  aFill(ctx, keg, '#7a5532', 1);
  aHatch(ctx, keg, -8.8, 1.2, 0.5);
  seg(ctx, -11, -12.6, -5.4, -12.6, 0.9, '#4c4a48', 'butt');
  seg(ctx, -11, -9.8, -5.4, -9.8, 0.9, '#4c4a48', 'butt');

  // back arm + iron-banded tree trunk
  ctx.save();
  ctx.translate(-3.6, -25.6);
  ctx.rotate(a);
  aSlash(ctx, 31, -1.1, 0.5, slash);
  aLimb(ctx, 0, 0, 7.5, 0, 4, skinD);
  const trunk = [5.5, -2.4, 29.5, -5.2, 33.4, -2, 33.4, 2, 29.5, 5.2, 5.5, 2.4];
  aFill(ctx, trunk, '#6a4a2b', 1.5);
  aHatch(ctx, trunk, 40, 1.6, 0.4);
  seg(ctx, 9, -0.8, 20, -2.2, 0.6, A_INK);
  seg(ctx, 11, 1.2, 24, 2.4, 0.6, A_INK);
  aFill(ctx, [13.2, -0.6, 14.2, -1.6, 15.2, -0.6, 14.2, 0.4], '#3a2614', 0.6);
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(33, -3); ctx.lineTo(36.6, -6.4);
  ctx.moveTo(33.2, 2.2); ctx.lineTo(36.8, 5);
  ctx.moveTo(33.4, -0.4); ctx.lineTo(37.4, -1);
  ctx.stroke();
  aFill(ctx, [22.5, -4.8, 24.9, -5.1, 24.9, 5.1, 22.5, 4.8], '#5e6569', 0.8);
  aFill(ctx, [17.5, -4.2, 19.3, -4.4, 19.3, 4.4, 17.5, 4.2], '#5e6569', 0.8);
  ctx.restore();

  // head: braided beard, red nose, cauldron helmet with a ladle
  ctx.save();
  ctx.translate(1.4, -31.4);
  const head = [-4.6, -1.6, -3.2, -4.4, 1.8, -4.8, 4.8, -2.6, 5.2, 1.4, 3, 4.4, -2.6, 4.4, -4.8, 1.6];
  aFill(ctx, head, skin, 1.4);
  aHatch(ctx, head, -1.6, 1.3, 0.5);
  aFill(ctx, [-4.6, -0.6, -2.6, -0.8, -2.4, 2, -4.4, 2.2], skinD, 0.8);
  const bd = [-3.8, 0.4, -2.4, 6.8, 1.4, 8.6, 5.2, 7, 6, 1.2, 3.4, 2.6, 0, 2.2];
  const bsw = k.fx ? (isWalk ? Math.sin(phase * TAU - 1.1) * 0.16 : isAtk ? -swingCurve(phase, 0.6, 0, -0.25, 0.3).a * 0.5 : Math.sin(time * 1.1 + seed) * 0.04) : 0;
  ctx.save();
  ctx.translate(1, 2);
  ctx.rotate(bsw);
  ctx.translate(-1, -2);
  aFill(ctx, bd, beard, 1.2);
  aHatch(ctx, bd, 1, 1.2, 0.5);
  ctx.save();
  ctx.translate(1.4, 8.2);
  ctx.rotate(bsw * 1.6);
  aLimb(ctx, 0, 0, 0.2, 3.2, 1.4, beard);
  aFill(ctx, [-0.8, 3.2, 1.2, 3.2, 1, 4.6, -0.6, 4.6], A_OR, 0.6);
  ctx.restore();
  ctx.restore();
  aFill(ctx, [1.6, 2.8, 4.8, 2.6, 4.4, 4.0, 2.0, 4.0], '#3a1410', 0.5);
  ctx.fillStyle = '#e9dfc2';
  ctx.fillRect(2.2, 2.8, 0.8, 0.7);
  ctx.fillRect(3.8, 2.7, 0.8, 0.7);
  aFill(ctx, [3.6, -1.2, 6.2, -0.8, 6.8, 1.2, 4.8, 2.0, 3.4, 1.2], '#d27a62', 1);
  aFill(ctx, [0.4, -2.6, 4.4, -2.8, 4.2, -1.4, 0.6, -1.4], beard, 0.7);
  ctx.fillStyle = A_INK;
  ctx.fillRect(2.4, -1.1, 0.9, 0.8);
  ctx.save();
  ctx.rotate(-0.12);
  aLimb(ctx, -2, -6, -6.5, -11.5, 1, '#6b4a2a');
  aFill(ctx, [-8.2, -12.4, -6.6, -13.4, -5.4, -12, -7, -11], '#6b4a2a', 0.8);
  const pot = [-5.8, -1.8, 5.8, -2.6, 5.4, -6.6, 2.6, -8.8, -2.6, -8.8, -5.6, -6.4];
  aFill(ctx, pot, '#3c3a38', 1.4);
  aHatch(ctx, pot, -0.6, 1.3, 0.6);
  aFill(ctx, [-6.6, -3.0, 6.8, -3.6, 6.8, -1.4, -6.6, -0.8], '#2c2a28', 1.1);
  seg(ctx, 1.8, -6.8, 3.4, -5.0, 0.7, A_INK);
  ctx.strokeStyle = A_INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, -9.2, 2.4, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // front arm clutching a gnawed ham bone
  const hand = isWalk ? stride * 1.6 : Math.sin(time * 0.9 + seed) * 0.3;
  aLimb(ctx, 5, -24, 8.4, -16 + hand, 3.6, skin);
  ctx.save();
  ctx.translate(9, -15 + hand);
  ctx.rotate(0.5);
  const ham = [-0.6, -1.6, 3.4, -2.4, 6, 0, 3.4, 2.4, -0.6, 1.6];
  aFill(ctx, ham, '#9b4a36', 1);
  aHatch(ctx, ham, 2.4, 1.2, 0.5);
  aLimb(ctx, -2.6, 0, -0.4, 0, 1, '#e9dfc2');
  aFill(ctx, [-4, -0.9, -3, -1.4, -2.4, 0, -3, 1.4, -4, 0.9], '#e9dfc2', 0.7);
  ctx.restore();
  aFill(ctx, [6.8, -17, 10.2, -17, 10.4, -14, 7, -13.8], skin, 1);
  ctx.restore();
}

function aShaman(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.0 : Math.sin(time * 2.4 + seed) * 0.7;
  const skin = '#6f8f3a';
  const VERT = '#3f8a3a';
  aFeet(ctx, stride * 0.7, 3.6, 3.2, '#4a3a28', 1.2);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.14);

  const charge = isAtk ? (phase < 0.6 ? phase / 0.6 : Math.max(0, 1 - (phase - 0.6) * 3)) : 0;
  const staffA = isAtk ? -0.25 - charge * 0.45 : -0.12 + stride * 0.08;
  const glowA = 0.55 + 0.45 * charge;

  // gnarled staff, horned skull, vert crystal with engraved rays
  ctx.save();
  ctx.translate(5, -6);
  ctx.rotate(staffA);
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(1.4, -6); ctx.lineTo(-0.8, -16); ctx.lineTo(1.0, -21); ctx.lineTo(0, -26);
  }, 1.6, '#5d4126');
  const dsw = Math.sin(time * 3.4 + seed) * 1.4 * (k.fx ? 1.5 : 1) + (k.fx && isWalk ? Math.sin(phase * TAU - 1) * 1.2 : 0);
  seg(ctx, 0.4, -23, 3 + dsw, -17.5, 0.6, A_INK);
  seg(ctx, -0.4, -23, -2.4 + dsw, -18.6, 0.6, A_INK);
  aFill(ctx, [2.2 + dsw, -17.8, 3.8 + dsw, -17.4, 3.4 + dsw, -15.6, 2.4 + dsw, -16], '#e9dfc2', 0.6);
  aFill(ctx, [-2.4 + dsw, -18.6, -3.6 + dsw, -14.2, -1.8 + dsw, -15.4], A_GULES, 0.6);
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-1.8, -28.4); ctx.lineTo(-4.4, -29.2); ctx.lineTo(-4.6, -32);
    ctx.moveTo(1.8, -28.4); ctx.lineTo(4.4, -29.2); ctx.lineTo(4.6, -32);
  }, 1, '#e0d6b8');
  aFill(ctx, [-2.6, -27.4, -1.8, -29.2, 1.8, -29.2, 2.6, -27.4, 1.4, -25, -1.4, -25], '#e9dfc2', 1);
  ctx.fillStyle = `rgba(120, 230, 80, ${glowA.toFixed(2)})`;
  ctx.fillRect(-1.4, -28, 1, 1);
  ctx.fillRect(0.4, -28, 1, 1);
  // engraved rays instead of a soft glow
  const rr = 4 + charge * 4 + Math.sin(time * 7 + seed) * (k.fx ? 0.9 : 0.4);
  ctx.strokeStyle = `rgba(63, 138, 58, ${glowA.toFixed(2)})`;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const an = (i / 14) * TAU + time * 0.6;
    const r1 = 2.8, r2 = rr + (i % 2 ? 0 : 2);
    ctx.moveTo(Math.cos(an) * r1, -31.5 + Math.sin(an) * r1);
    ctx.lineTo(Math.cos(an) * r2, -31.5 + Math.sin(an) * r2);
  }
  ctx.stroke();
  aFill(ctx, [0, -35.8, 2, -31.5, 0, -28.8, -2, -31.5], '#7bea4f', 0.9);
  aFill(ctx, [0, -35.8, 2, -31.5, 0, -31.5], '#c8f5a8', 0.5);
  ctx.restore();

  // long hide robe, sawtooth hem
  const robe = [-5.6, -21, 5.2, -21, 7.8, -1.6, 5.6, -3.2, 4.2, -0.6, 2.2, -2.8, 0.2, -0.4, -1.8, -2.8, -3.8, -0.6, -5.6, -3, -8.2, -1.4];
  aFill(ctx, robe, '#6e5034', 1.6);
  aHatch(ctx, robe, -1.6, 1.5, 0.55);
  // vert eye-rune
  ctx.strokeStyle = `rgba(90, 190, 70, ${(0.6 + 0.4 * charge).toFixed(2)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1.8, -11); ctx.lineTo(1, -13.4); ctx.lineTo(3.8, -11); ctx.lineTo(1, -8.6); ctx.closePath();
  ctx.moveTo(1, -8); ctx.lineTo(1, -5.4);
  ctx.moveTo(-0.6, -6.4); ctx.lineTo(2.6, -6.4);
  ctx.stroke();
  aFill(ctx, [1, -11.9, 1.9, -11, 1, -10.1, 0.1, -11], VERT, 0.4);
  // zigzag fur mantle
  const fur = [-6.8, -20.4];
  for (let i = 0; i <= 6; i++) {
    const fx = -6.8 + i * 2.3;
    fur.push(fx + 1.1, -16.8 + (i % 2) * 0.9, fx + 2.3, -19.2);
  }
  fur.push(4, -22.6, -2, -23.4);
  aFill(ctx, fur, '#a48a66', 1.2);
  aHatch(ctx, fur, -2, 1.3, 0.5);
  for (let i = 0; i < 4; i++) {
    const tx = -1.8 + i * 1.8;
    aFill(ctx, [tx - 0.6, -18.6, tx, -16.6, tx + 0.6, -18.6], '#e9dfc2', 0.5);
  }

  // head with skull face-paint, glowing vert eye
  aOrkHead(ctx, 2.6, -24.6, 4.2, skin, { eye: '#8cff5a', tusk: 2.4, jawOpen: charge * 1.6, ear: 5 });
  ctx.save();
  ctx.translate(2.6, -24.6);
  aFill(ctx, [1.6, -0.4, 2.9, -1.4, 4.2, -0.4, 2.9, 0.8], '#efe9d6', 0.5);
  aFill(ctx, [2.5, -0.4, 2.9, -0.8, 3.3, -0.4, 2.9, 0], '#5aff3a', 0.3);
  seg(ctx, 1.6, 2.6, 1.6, 3.8, 0.6, '#efe9d6', 'butt');
  seg(ctx, 2.7, 2.6, 2.7, 3.8, 0.6, '#efe9d6', 'butt');
  seg(ctx, 3.8, 2.6, 3.8, 3.8, 0.6, '#efe9d6', 'butt');
  ctx.restore();
  // beast-skull cap, curling horn, three quills (gules, sable, or)
  ctx.save();
  ctx.translate(2.1, -28);
  const fsw = Math.sin(time * 4 + seed) * 0.12 + (k.fx && isWalk ? Math.sin(phase * TAU - 1.2) * 0.14 : 0);
  [A_GULES, A_INK, A_OR].forEach((col, i) => {
    ctx.save();
    ctx.translate(-3.4 + i * 0.9, -1.8);
    ctx.rotate(-1.0 + i * 0.25 + fsw);
    aFill(ctx, [-0.8, 0, 0.8, 0, 0.6, -6.6, 0, -7.8, -0.6, -6.6], col, 0.7);
    ctx.restore();
  });
  aFill(ctx, [-4.6, 1.5, -3.6, -2.9, 3.9, -3.1, 5.7, 0.6, 1, 1.9], '#e9dfc2', 1.1);
  aHatch(ctx, [-4.6, 1.5, -3.6, -2.9, 3.9, -3.1, 5.7, 0.6, 1, 1.9], -0.6, 1.2, 0.5);
  aFill(ctx, [2, -1.6, 3.4, -1.6, 3.2, -0.2, 2.2, -0.2], A_INK, 0.4);
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-3.2, -2.4); ctx.lineTo(-6.6, -5.4); ctx.lineTo(-9.2, -3.6); ctx.lineTo(-8.2, -1.8);
  }, 1.4, '#e0d6b8');
  ctx.restore();

  aLimb(ctx, 1.5, -15, 4.8 + staffA * 2, -10.5, 1.8, skin);
  // orbiting vert lozenges
  const motes = isAtk ? 5 : 3;
  for (let i = 0; i < motes; i++) {
    const ang = time * 2.4 + i * (TAU / motes) + seed;
    const r = 8 + charge * 3, m = 0.9 + charge * 0.6;
    const mx = Math.cos(ang) * r, my = -14 + Math.sin(ang) * r * 0.45;
    aFill(ctx, [mx, my - m * 1.4, mx + m, my, mx, my + m * 1.4, mx - m, my], '#7bea4f', 0.5);
  }
  ctx.restore();
}


// =====================================================================================
// HUMANS: defenders (azure + or) and invaders (gules + sable)
// =====================================================================================
const SKIN = '#dcae86';
const STEEL = '#a9b0b6', STEEL_D = '#6e747b', STEEL_L = '#ccd2d7';
const AZ = '#33558c', AZ_L = '#5577b0';
const GU_D = '#6d2520';
const SABLE = '#2a2a30';
const LEATHER = '#6b4a2a';

function hBoots(ctx, stride, color = '#4a3525') {
  for (const fx of [-4.5 + stride * 4.2, 4.5 - stride * 4.2]) {
    const fy = -Math.abs(stride) * 1.4;
    aFill(ctx, [fx - 3.2, fy, fx + 4.2, fy, fx + 3.4, fy - 2.2, fx + 0.6, fy - 2.8, fx - 2.8, fy - 3.4], color, 1.3);
  }
}

function hTorso(ctx, y, w, h, main, trim, o = {}) {
  const t = y - h, hw = w / 2;
  const pts = [-hw - 0.8, t + 1.8, -hw + 1.4, t, hw - 1.4, t, hw + 0.8, t + 1.8, hw - 0.2, y, -hw + 0.2, y];
  aFill(ctx, pts, main, 1.6);
  if (o.mail || o.quilt) {
    ctx.save();
    trace(ctx, pts);
    ctx.clip();
    ctx.strokeStyle = o.mail ? 'rgba(23,17,10,0.45)' : 'rgba(23,17,10,0.35)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    if (o.mail) {
      for (let ry = t + 1, row = 0; ry <= y; ry += 1.4, row++) {
        for (let rx = -hw - 1 + (row % 2) * 0.8; rx <= hw + 1; rx += 1.6) {
          ctx.moveTo(rx + 0.8, ry);
          ctx.arc(rx, ry, 0.8, 0, Math.PI);
        }
      }
    } else {
      for (let d = -w - h; d < w + h; d += 3) {
        ctx.moveTo(-hw + d, t); ctx.lineTo(-hw + d + h, y);
        ctx.moveTo(-hw + d, y); ctx.lineTo(-hw + d + h, t);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  aHatch(ctx, pts, -hw * 0.35, 1.5, 0.55);
  if (trim) aFill(ctx, [-hw + 0.3, y - 3, hw - 0.3, y - 3, hw - 0.2, y, -hw + 0.2, y], trim, 1);
  const by = y - h * 0.38;
  aFill(ctx, [-hw + 0.3, by, hw - 0.3, by, hw - 0.3, by + 2.4, -hw + 0.3, by + 2.4], o.belt || '#4a321e', 1);
  aFill(ctx, [-1.4, by - 0.3, 1.4, by - 0.3, 1.4, by + 2.7, -1.4, by + 2.7], A_OR, 0.8);
}

/** Faceted human head in profile + one of the helmet styles of js/unitArt.js. */
function hHead(ctx, y, style, o = {}) {
  ctx.save();
  ctx.translate(0, y);
  const fl = o.flutter || 0;
  if (style === 'hood') {
    aFill(ctx, [-5.4, -4.6, -12.6, -1.4 + fl, -11.4, 0.6 + fl, -6.4, -1.0], o.hoodColor, 1.2);
  }
  if (style === 'commander' || style === 'knight') {
    const plume = [-1.4, -7.2, -6, -12.6, -11.8, -10.4, -8.4, -7.6, -12.2, -5.2 + fl * 0.4, -6.4, -4.6, -1.6, -4.8];
    aFill(ctx, plume, style === 'commander' ? A_AZURE : A_GULES, 1.2);
    aHatch(ctx, plume, -5, 1.3, 0.5);
  }
  const face = [-5.6, -2.4, -3.6, -5.8, 1.8, -6.2, 5.2, -3.8, 6.1, 0, 7.4, 1.8, 5.9, 2.5, 5.5, 4.4, 2.8, 6, -2.4, 5.8, -5.8, 2.6];
  aFill(ctx, face, SKIN, 1.5);
  aHatch(ctx, face, -1.8, 1.4, 0.5);
  aFill(ctx, [-1.6, -1.6, 0.2, -1.2, 0.4, 1.8, -1.4, 2.2], SKIN, 0.9);
  seg(ctx, 3.0, -0.6, 4.6, -0.4, 0.9, A_INK, 'butt');
  seg(ctx, 3.4, 3.8, 5.2, 3.6, 0.7, A_INK, 'butt');

  if (style === 'kettle') {
    const dome = [-6.6, -3, -5.6, -6.4, -1.8, -8.2, 2.4, -8.2, 5.8, -6.4, 6.8, -3];
    aFill(ctx, dome, STEEL, 1.5);
    aHatch(ctx, dome, -1.5, 1.3, 0.55);
    const brim = [-9.4, -3.8, 9.6, -4.2, 8.4, -1.6, -8.4, -1.2];
    aFill(ctx, brim, STEEL_L, 1.4);
    aHatch(ctx, brim, -3, 1.3, 0.5);
  } else if (style === 'nasal') {
    const cap = [-6.6, -1.4, -5, -5.8, 0.4, -9.4, 4.8, -6.2, 6.8, -1.6];
    aFill(ctx, cap, '#8e959c', 1.5);
    aHatch(ctx, cap, -1, 1.3, 0.55);
    aFill(ctx, [-6.8, -2.6, 6.9, -2.8, 6.8, -1.0, -6.6, -0.8], STEEL_L, 1);
    aFill(ctx, [5.6, -2.4, 7.0, -2.6, 7.2, 2.8, 5.8, 3.0], STEEL_L, 1);
  } else if (style === 'visor' || style === 'commander' || style === 'knight') {
    const helm = [-6.8, -4.6, -3, -7.8, 3.6, -7.8, 6.8, -5.2, 7.2, 4, 4.8, 6.6, -4.8, 6.6, -7, 2.4];
    aFill(ctx, helm, style === 'knight' ? STEEL_D : STEEL, 1.6);
    aHatch(ctx, helm, -1.4, 1.4, style === 'knight' ? 0.7 : 0.55);
    if (style === 'commander') {
      aFill(ctx, [2.6, -7.8, 3.8, -7.8, 3.8, 6.6, 2.6, 6.6], A_OR, 0.6);
      seg(ctx, -6.6, -4.4, 6.6, -5.0, 0.9, A_OR, 'butt');
    }
    aFill(ctx, [0.4, -1.8, 7.1, -2.0, 7.1, -0.2, 0.4, 0], '#141518', 0.6);
    ctx.fillStyle = A_INK;
    for (const [bx, by] of [[4.4, 2.2], [5.8, 2.2], [4.4, 3.8], [5.8, 3.8]]) ctx.fillRect(bx, by, 0.7, 0.7);
  } else if (style === 'hood') {
    const cowl = [-7.2, 5.4, -7.4, -1.6, -5, -6.8, 0.6, -8.2, 5.2, -6.4, 7, -2.8, 4.6, -3.2, 2.6, -1.6, 1.8, 2.4, 2.6, 6.2, -1.2, 7.4];
    aFill(ctx, cowl, o.hoodColor, 1.5);
    aHatch(ctx, cowl, -1, 1.4, 0.55);
  } else if (style === 'skullcap') {
    const cap = [-6.6, -1.8, -5, -6, 0, -7.8, 5, -6, 6.6, -1.8];
    aFill(ctx, cap, '#929aa1', 1.5);
    aHatch(ctx, cap, -1, 1.3, 0.55);
    aFill(ctx, [-6.8, -2.8, 6.8, -2.8, 6.8, -1.2, -6.8, -1.2], STEEL_L, 0.9);
    ctx.fillStyle = A_INK;
    for (const rx of [-3.6, 0, 3.6]) ctx.fillRect(rx - 0.3, -2.3, 0.6, 0.6);
  } else if (style === 'bandana') {
    aFill(ctx, [-6, -2.6, -10.2, -1.0 + fl * 0.4, -9, 1.4 + fl * 0.4, -5.8, -0.6], '#cbbca0', 1);
    const cap = [-6.6, -1.4, -5.2, -6, 0, -7.4, 5, -5.8, 6.4, -2];
    aFill(ctx, cap, '#d6c7a6', 1.4);
    aHatch(ctx, cap, -1, 1.3, 0.5);
  }
  ctx.restore();
}

function hSword(ctx, x, y, angle, len, slash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  aSlash(ctx, len + 2, -0.75, 0.35, slash);
  aFill(ctx, [0, -1.7, len - 3, -1.4, len + 1.2, 0, len - 3, 1.4, 0, 1.7], STEEL_L, 1.2);
  seg(ctx, 1.4, 0, len - 3.4, 0, 0.5, A_INK, 'butt');
  aFill(ctx, [-5.6, -1.2, -1.6, -1.2, -1.6, 1.2, -5.6, 1.2], '#5a3b22', 0.9);
  aFill(ctx, [-7.6, 0, -6.2, -1.5, -5, 0, -6.2, 1.5], A_OR, 0.8);
  aFill(ctx, [-1.6, -4.2, 1.0, -4.2, 1.0, 4.2, -1.6, 4.2], A_OR, 1);
  ctx.restore();
}

function hHeater(ctx, x, y, w, h, field, charge) {
  ctx.save();
  ctx.translate(x, y);
  const pts = [-w / 2, -h / 2, w / 2, -h / 2, w / 2, h * 0.08, 0, h / 2, -w / 2, h * 0.08];
  aFill(ctx, pts, field, 1.6);
  if (charge) {
    ctx.save();
    trace(ctx, pts);
    ctx.clip();
    charge(w, h);
    ctx.restore();
    trace(ctx, pts);
    ctx.strokeStyle = A_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  aHatch(ctx, pts, -w * 0.12, 1.4, 0.45);
  ctx.restore();
}

function hRoundShield(ctx, x, y, r, field) {
  ctx.save();
  ctx.translate(x, y);
  const rim = [], inner = [];
  for (let i = 0; i < 8; i++) {
    const an = i * Math.PI / 4 + Math.PI / 8;
    rim.push(Math.cos(an) * r * 0.85, Math.sin(an) * r);
    inner.push(Math.cos(an) * r * 0.66, Math.sin(an) * r * 0.8);
  }
  aFill(ctx, rim, '#8e949a', 1.5);
  aFill(ctx, inner, field, 0.8);
  ctx.save();
  trace(ctx, inner);
  ctx.clip();
  ctx.fillStyle = '#e9dfc2';
  trace(ctx, [-r, -r * 0.2, r, r * 0.6, r, r * 0.95, -r, r * 0.15]);
  ctx.fill();
  ctx.restore();
  aHatch(ctx, rim, -r * 0.2, 1.4, 0.45);
  aFill(ctx, [-r * 0.26, 0, 0, -r * 0.3, r * 0.26, 0, 0, r * 0.3], STEEL_L, 1);
  ctx.restore();
}

function hBow(ctx, x, y, drawAmt, bh, twang = 0) {
  ctx.save();
  ctx.translate(x, y);
  const flex = drawAmt * 2.5, pullX = -3.5 - drawAmt * 6.5 + twang;
  seg(ctx, 2 - flex, -bh / 2, pullX, 0, 0.8, '#efe7d2');
  seg(ctx, pullX, 0, 2 - flex, bh / 2, 0.8, '#efe7d2');
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(2 - flex, -bh / 2);
    ctx.quadraticCurveTo(8 - flex * 0.5, 0, 2 - flex, bh / 2);
  }, 1.6, '#7a5228');
  if (drawAmt > 0.12) {
    seg(ctx, pullX, 0, pullX + 15, 0, 1.2, A_INK, 'butt');
    aFill(ctx, [pullX + 14, -2, pullX + 18.5, 0, pullX + 14, 2], STEEL_L, 0.7);
    aFill(ctx, [pullX - 0.6, -1.6, pullX + 2.4, -0.4, pullX + 2.4, 0.4, pullX - 0.6, 1.6], '#e9dfc2', 0.5);
  }
  ctx.restore();
}

function hQuiver(ctx, y) {
  ctx.save();
  ctx.translate(-5.5, y - 10);
  ctx.rotate(-0.42);
  for (const fx of [-1.4, 0.2, 1.6]) {
    seg(ctx, fx, -5, fx, -8, 0.6, '#5a3a1c');
    aFill(ctx, [fx - 0.9, -7, fx + 0.9, -7, fx + 0.7, -9.4, fx - 0.7, -9.4], '#e9dfc2', 0.5);
  }
  const q = [-2.5, -5, 2.5, -5, 2.2, 4, -2.2, 4];
  aFill(ctx, q, LEATHER, 1.2);
  aHatch(ctx, q, 0.4, 1.3, 0.5);
  ctx.restore();
}

function hCrossbow(ctx, x, y, recoil, hasBolt) {
  ctx.save();
  ctx.translate(x - recoil * 3, y);
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(6, -7.5);
    ctx.quadraticCurveTo(10.5, 0, 6, 7.5);
  }, 1.4, '#8e959c');
  seg(ctx, 6, -7.5, hasBolt ? 1 : 6, 0, 0.7, '#e8dfc9');
  seg(ctx, hasBolt ? 1 : 6, 0, 6, 7.5, 0.7, '#e8dfc9');
  const stock = [-4.6, -1.8, 11, -1.8, 11, 1.4, 2, 1.8, -1.6, 3.6, -4.6, 2.2];
  aFill(ctx, stock, '#6b4423', 1.2);
  aHatch(ctx, stock, 3, 1.2, 0.5);
  if (hasBolt) aFill(ctx, [1, -0.7, 12.6, -0.7, 14.2, 0, 12.6, 0.7, 1, 0.7], STEEL_L, 0.5);
  ctx.restore();
}

/** Human painter: local space, feet at (0,0), facing +X. The wrapper handles shadow/death/scale. */
function paintHuman(ctx, type, k) {
  const { state, phase, time, seed, fx } = k;
  const isWalk = state === 'walk', isAtk = state === 'attack';
  const idleBob = state === 'idle' ? Math.sin(phase * TAU) * 0.9 : 0;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const walkBob = isWalk ? Math.abs(Math.cos(phase * TAU)) * -1.8 : 0;
  // archers barely step into the shot; the crossbowman stands planted and takes the kick
  const lungeAmt = type === 'defender_longbowman' ? 1.5 : type === 'defender_crossbowman' ? 0 : 3.5;
  const lungeX = isAtk ? Math.sin(phase * Math.PI) * lungeAmt : 0;
  const bodyY = -4 + idleBob + walkBob;
  // fx: the head rides the bob a beat late (secondary motion); cloth flutters harder on the march
  const headLag = fx && isWalk ? (Math.abs(Math.cos(phase * TAU - 0.7)) - Math.abs(Math.cos(phase * TAU))) * -1.1 : 0;
  const flut = Math.sin(time * 6 + phase * 6) * 1.4 * (fx && isWalk ? 1.8 : 1);
  ctx.translate(lungeX, 0);
  hBoots(ctx, state === 'death' ? 0.2 : stride);

  let swing = 0.25, slash = 0;
  if (isAtk) {
    if (phase < 0.35) swing = 0.25 - (phase / 0.35) * 1.55;
    else if (phase < 0.62) {
      const t = (phase - 0.35) / 0.27;
      swing = -1.3 + easeOutCubic(t) * 2.2;
      slash = 0.72 * (1 - t);
    } else swing = 0.9 - ((phase - 0.62) / 0.38) * 0.65;
  }
  if (fx && state === 'idle') swing += Math.sin(time * 1.5 + seed) * 0.08;
  const bowAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;
  // fx: the bowstring keeps twanging for a moment after the loose
  const twang = fx && isAtk && phase > 0.65 && phase < 0.9 ? Math.sin((phase - 0.65) * 140) * (1 - (phase - 0.65) / 0.25) * 1.6 : 0;

  switch (type) {
    case 'defender_commander': {
      const f = Math.sin(time * 6 + phase * 6) * 2.2 * (fx && isWalk ? 1.6 : 1);
      const cape = [-5, bodyY - 11, -10.6, bodyY - 8 + f * 0.5, -14, bodyY - 3 + f, -13.4, bodyY + 1 + f * 0.5,
        -10.4, bodyY - 0.6, -7.2, bodyY + 0.4, -4, bodyY - 1];
      aFill(ctx, cape, A_AZURE, 1.4);
      aHatch(ctx, cape, -7, 1.4, 0.55);
      // banner: azure swallowtail, or border, or tower charge
      const lift = isAtk ? -Math.sin(phase * Math.PI) * 5 : 0;
      const bx = 7, by = bodyY - 4 + lift, fw = Math.sin(time * 7) * 2.5;
      aLimb(ctx, bx, by + 6, bx, by - 25, 1.2, '#5a3d20');
      const flag = [bx + 1, by - 24, bx + 9, by - 25.6 + fw, bx + 18, by - 21 - fw * 0.5, bx + 14, by - 17,
        bx + 18, by - 13 - fw * 0.5, bx + 9, by - 14.6 + fw, bx + 1, by - 13];
      aFill(ctx, flag, A_AZURE, 1.4);
      aHatch(ctx, flag, bx + 4, 1.3, 0.45);
      trace(ctx, flag);
      ctx.strokeStyle = A_OR;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      const tx = bx + 8, ty = by - 18.6 + fw * 0.5;
      aFill(ctx, [tx - 1.8, ty + 2.4, tx - 1.8, ty - 2, tx - 1.1, ty - 2, tx - 1.1, ty - 1.2, tx - 0.4, ty - 1.2,
        tx - 0.4, ty - 2, tx + 0.4, ty - 2, tx + 0.4, ty - 1.2, tx + 1.1, ty - 1.2, tx + 1.1, ty - 2, tx + 1.8, ty - 2, tx + 1.8, ty + 2.4], A_OR, 0.5);
      aFill(ctx, [bx, by - 29.5, bx + 2, by - 24.4, bx - 2, by - 24.4], STEEL_L, 1);
      hTorso(ctx, bodyY, 13.5, 12.5, STEEL, A_OR);
      // azure surcoat panel with an or chevron
      const sc = [-3.4, bodyY - 11.6, 4, bodyY - 11.6, 4, bodyY - 3, -3.4, bodyY - 3];
      aFill(ctx, sc, A_AZURE, 1);
      aFill(ctx, [-3.4, bodyY - 5.4, 0.3, bodyY - 8.8, 4, bodyY - 5.4, 4, bodyY - 3.8, 0.3, bodyY - 7.2, -3.4, bodyY - 3.8], A_OR, 0.5);
      hSword(ctx, -4, bodyY - 5, swing + 0.25, 16, slash);
      hHead(ctx, headLag + bodyY - 15.5, 'commander', { flutter: flut });
      break;
    }
    case 'defender_shieldbearer': {
      hTorso(ctx, bodyY, 12.5, 11.5, AZ, STEEL, { mail: false });
      hSword(ctx, -3, bodyY - 5, swing + 0.2, 13.5, slash);
      hHeater(ctx, 6.6, bodyY - 6.4, 10, 13.6, A_AZURE, (w, h) => {
        trace(ctx, [-w / 2, h * 0.16, 0, -h * 0.2, w / 2, h * 0.16, w / 2, h * 0.4, 0, h * 0.04, -w / 2, h * 0.4]);
        ctx.fillStyle = A_OR;
        ctx.fill();
        ctx.strokeStyle = A_INK;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });
      hHead(ctx, headLag + bodyY - 14.5, 'kettle');
      break;
    }
    case 'defender_longbowman': {
      // the bow stands taller than the man: read 1 is a tall vertical arc
      hQuiver(ctx, bodyY);
      hTorso(ctx, bodyY, 11.5, 11.5, AZ, AZ_L);
      hBow(ctx, 6.5, bodyY - 11, bowAmt, 34, twang);
      hHead(ctx, headLag + bodyY - 14.5, 'hood', { hoodColor: A_AZURE, flutter: flut * 1.4 });
      break;
    }
    case 'defender_crossbowman': {
      // crossbow held level at the cheek, prod seen from above as a flat bar:
      // read 1 is a flat horizontal line at head height
      hTorso(ctx, bodyY, 12, 11.5, AZ, '#5b728f', { quilt: true });
      hHead(ctx, headLag + bodyY - 14.5, 'kettle');
      const recoil = isAtk && phase >= 0.32 && phase <= 0.55 ? Math.sin(((phase - 0.32) / 0.23) * Math.PI) : 0;
      const loaded = !isAtk || phase < 0.35 || phase > 0.85;
      // fx: harder kick, then the stock tips up while the string is spanned again
      const reload = fx && isAtk && phase > 0.55 ? Math.sin(Math.min(1, (phase - 0.55) / 0.35) * Math.PI) : 0;
      ctx.save();
      ctx.translate(2.5 - recoil * (fx ? 3 : 2), bodyY - 11);
      ctx.rotate(-0.6 * reload);
      const stock = [-3, -1.6, 17, -1.6, 17, 1.4, 6, 1.6, 2.5, 3.8, -3, 2];
      aFill(ctx, stock, '#6b4423', 1.3);
      aHatch(ctx, stock, 6, 1.2, 0.5);
      aFill(ctx, [13.6, -6.2, 15.8, -6.2, 16.2, 6.2, 14, 6.2], '#8e959c', 1.3);
      seg(ctx, 15, -6, loaded ? 7 : 15, 0, 0.7, '#e8dfc9');
      seg(ctx, loaded ? 7 : 15, 0, 15, 6, 0.7, '#e8dfc9');
      inkCurve(ctx, () => { ctx.beginPath(); ctx.ellipse(19, 0, 2.2, 2.8, 0, 0, TAU); }, 0.9, '#8e959c');
      if (loaded) aFill(ctx, [6, -0.7, 18.4, -0.7, 20.2, 0, 18.4, 0.7, 6, 0.7], STEEL_L, 0.5);
      ctx.restore();
      break;
    }
    case 'defender_halberdier': {
      // boiling-oil pot slung behind (drawn first so the body overlaps it); the weapon side reads clean
      const pot = [-11.6, bodyY - 6, -5.2, bodyY - 6, -5.6, bodyY - 2.2, -6.8, bodyY + 0.2, -10.2, bodyY + 0.2, -11.2, bodyY - 2.2];
      aFill(ctx, pot, SABLE, 1.3);
      aHatch(ctx, pot, -8.5, 1.2, 0.5);
      aFill(ctx, [-10.8, bodyY - 6.2, -6, bodyY - 6.2, -6.4, bodyY - 5, -10.4, bodyY - 5], '#e0912a', 0.6);
      ctx.fillStyle = '#f6d36a';
      ctx.fillRect(-9.4 + Math.sin(time * 5) * 0.8, bodyY - 6, 0.8, 0.6);
      ctx.fillRect(-7.4, bodyY - 5.9 + Math.sin(time * 7) * 0.2, 0.6, 0.6);
      hTorso(ctx, bodyY, 14, 12.5, STEEL, A_AZURE);
      aFill(ctx, [-2.4, bodyY - 12, 2.8, bodyY - 12, 2.8, bodyY - 3, -2.4, bodyY - 3], A_AZURE, 1);
      seg(ctx, 0.2, bodyY - 11.6, 0.2, bodyY - 3.4, 0.8, A_OR, 'butt');
      ctx.save();
      ctx.translate(0, bodyY - 7);
      ctx.rotate(isAtk ? swing - 0.25 : -0.45 + idleBob * 0.04);
      aSlash(ctx, 21, -0.7, 0.5, slash);
      aLimb(ctx, -11, 0, 17, 0, 1.4, '#5c3c20');
      const blade = [11, -1, 17, -6.8, 19.2, -1.4, 16, 4.8, 11, 1];
      aFill(ctx, blade, STEEL_L, 1.2);
      aHatch(ctx, blade, 15, 1.2, 0.45);
      aFill(ctx, [16, -1.2, 22.6, 0, 16, 1.2], STEEL_L, 1);
      aFill(ctx, [11.4, 0.8, 9.6, 4.6, 12.6, 1.2], STEEL_L, 0.9);
      ctx.restore();
      hHead(ctx, headLag + bodyY - 15, 'visor');
      break;
    }
    case 'defender_mason': {
      hTorso(ctx, bodyY, 12, 11.5, '#3b6ea5', null);
      const apron = [-4.2, bodyY - 8.5, 4.2, bodyY - 8.5, 4.6, bodyY, -4.6, bodyY];
      aFill(ctx, apron, '#7b5536', 1.2);
      aHatch(ctx, apron, -0.6, 1.3, 0.5);
      ctx.save();
      ctx.translate(-4.5, bodyY - 8);
      ctx.rotate(isAtk ? swing - 0.5 : -0.7 + idleBob * 0.06);
      aLimb(ctx, 0, 2, 0, -10, 1.2, '#684424');
      const head = [-4.4, -13.6, 4.4, -13.6, 4.6, -8.8, -4.6, -8.8];
      aFill(ctx, head, '#8b9299', 1.2);
      aHatch(ctx, head, -0.6, 1.2, 0.55);
      ctx.restore();
      aFill(ctx, [5, bodyY - 5, 10.6, bodyY - 3, 6.6, bodyY - 0.8], STEEL_L, 1.1);
      hHead(ctx, headLag + bodyY - 14.5, 'bandana', { flutter: flut });
      break;
    }
    case 'invader_raider': {
      hTorso(ctx, bodyY, 12.5, 11.5, A_GULES, GU_D);
      hSword(ctx, -3, bodyY - 5, swing + 0.2, 13.5, slash);
      hRoundShield(ctx, 6.5, bodyY - 6, 7.4, A_GULES);
      hHead(ctx, headLag + bodyY - 14.5, 'nasal');
      break;
    }
    case 'invader_knight': {
      hTorso(ctx, bodyY, 14.5, 13, STEEL_D, A_GULES, { mail: true });
      aFill(ctx, [-3, bodyY - 11, 3, bodyY - 11, 3, bodyY - 1, -3, bodyY - 1], A_GULES, 1);
      ctx.save();
      ctx.translate(-3, bodyY - 6);
      ctx.rotate(isAtk ? swing + 0.1 : 0.35);
      aSlash(ctx, 17, -0.7, 0.45, slash);
      aLimb(ctx, -5, 0, 14, 0, 1.4, '#5a3a1e');
      const axe = [9, -1, 15, -6.8, 17.2, 0, 15, 6.8, 9, 1];
      aFill(ctx, axe, STEEL_L, 1.2);
      aHatch(ctx, axe, 13.4, 1.2, 0.45);
      ctx.restore();
      // kite shield: gules with a sable bend, or rim
      const kite = [3, bodyY - 12, 11, bodyY - 10, 10, bodyY - 1, 6.5, bodyY + 2, 3, bodyY - 2];
      aFill(ctx, kite, A_GULES, 1.6);
      ctx.save();
      trace(ctx, kite);
      ctx.clip();
      ctx.fillStyle = SABLE;
      trace(ctx, [2, bodyY - 9, 4, bodyY - 12, 12, bodyY - 1, 10, bodyY + 2]);
      ctx.fill();
      ctx.restore();
      trace(ctx, kite);
      ctx.strokeStyle = A_OR;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      aHatch(ctx, kite, 5, 1.4, 0.45);
      hHead(ctx, headLag + bodyY - 15.5, 'knight', { flutter: flut });
      break;
    }
    case 'invader_archer': {
      hQuiver(ctx, bodyY);
      hTorso(ctx, bodyY, 11.5, 11.5, '#9d2d25', GU_D);
      hBow(ctx, 5.5, bodyY - 7, bowAmt, 17, twang);
      hHead(ctx, headLag + bodyY - 14.5, 'hood', { hoodColor: A_GULES, flutter: flut });
      break;
    }
  }
}

// =====================================================================================
// Public API: one wrapper for all 16 units (orks + humans), with the optional
// improved-animation layer ("fx"): squash & stretch, lean, anticipation, impact hold,
// impact bursts, heavy footfall dust, hit recoil, frenzy tremble and a staged death.
// =====================================================================================
const ORK_PAINTERS = {
  ork_night_goblin: aNightGoblin, ork_forest_goblin: aForestGoblin, ork_savage: aSavageOrk,
  ork_black: aBlackOrk, ork_troll: aTroll, ork_giant: aGiant, ork_shaman: aShaman,
};
const ORK_SHADOW = {
  ork_night_goblin: [6.5, 3.2], ork_forest_goblin: [6.5, 3.2], ork_savage: [9, 4.4],
  ork_black: [10, 4.8], ork_troll: [11, 5.2], ork_giant: [10, 4.8], ork_shaman: [8.5, 4.2],
};
const RANGED = new Set(['ork_forest_goblin', 'ork_shaman', 'defender_longbowman', 'defender_crossbowman', 'invader_archer']);
const HEAVY = new Set(['ork_troll', 'ork_giant', 'ork_black']);
const TOPPLE_FWD = new Set(['ork_troll', 'ork_giant']);
/** Where a melee blow lands, in unit-local space (feet origin, facing +X). */
const REACH = {
  ork_night_goblin: [17, -10], ork_savage: [18, -16], ork_black: [24, -18], ork_troll: [22, -9], ork_giant: [28, -5],
  defender_commander: [17, -10], defender_shieldbearer: [15, -10], defender_halberdier: [21, -12],
  defender_mason: [11, -12], invader_raider: [15, -10], invader_knight: [17, -10],
};

function hitStop(phase, hit) {
  const hold = 0.08;
  if (phase < hit) return phase;
  if (phase < hit + hold) return hit + (phase - hit) * 0.2;
  return hit + hold * 0.2 + (phase - hit - hold) * ((1 - hit - hold * 0.2) / (1 - hit - hold));
}

function fxPose(type, state, phase, time, seed, hit, flash, buffed, isOrk) {
  let sx = 1, sy = 1, rot = 0, dx = 0, dy = 0;
  const heavy = HEAVY.has(type);
  if (state === 'walk') {
    const c = -Math.cos(phase * TAU * 2); // +1 at each footfall
    const amp = heavy ? 0.055 : 0.035;
    sy = 1 - amp * c;
    sx = 1 + amp * 0.7 * c;
    rot = (heavy ? 0.025 : 0.045) + Math.sin(phase * TAU) * (heavy ? 0.035 : 0.02);
  } else if (state === 'idle') {
    const b = Math.sin(time * 2.2 + seed);
    sy = 1 + 0.018 * b;
    sx = 1 - 0.01 * b;
    rot = Math.sin(time * 0.7 + seed * 1.7) * 0.025;
  } else if (state === 'attack') {
    const wind = hit * 0.7;
    let v;
    if (phase < wind) v = -easeOutCubic(phase / wind);
    else if (phase < hit + 0.06) v = -1 + 2 * easeOutCubic((phase - wind) / (hit + 0.06 - wind));
    else {
      const t = (phase - hit - 0.06) / (1 - hit - 0.06);
      v = Math.cos(t * Math.PI * 2.5) * Math.exp(-t * 4);
    }
    const m = RANGED.has(type) ? 0.35 : heavy ? 1.2 : 1;
    sy = 1 + 0.06 * v * m;
    sx = 1 - 0.045 * v * m;
    rot = 0.1 * v * m;
    dx = 1.8 * v * m;
  }
  if (flash > 0.05) {
    const f = Math.min(1, flash);
    rot -= 0.16 * f;
    dx -= 1.8 * f;
  }
  if (buffed && isOrk) {
    const bp = Math.sin(time * 8 + seed);
    sx *= 1 - 0.014 * bp;
    sy *= 1 + 0.022 * bp;
  }
  return { sx, sy, rot, dx, dy };
}

/** Woodcut dust cloud: three faceted puffs, inked, fading as they spread. */
function dustPuff(ctx, x, y, t, size = 1) {
  if (t <= 0 || t >= 1) return;
  const a = (1 - t) * 0.6;
  const r = (2 + t * 6) * size;
  ctx.lineWidth = 0.6;
  for (const [ox, oy, rr] of [[-0.9, -0.2, 0.8], [0, -0.55, 1], [0.95, -0.15, 0.75]]) {
    const cx = x + ox * r, cy = y + oy * r, R = rr * r * 0.6;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const an = i * TAU / 6 + 0.3;
      pts.push(cx + Math.cos(an) * R, cy + Math.sin(an) * R * 0.7);
    }
    trace(ctx, pts);
    ctx.fillStyle = `rgba(214, 200, 166, ${a.toFixed(2)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(23, 17, 10, ${(a * 0.7).toFixed(2)})`;
    ctx.stroke();
  }
}

function impactStar(ctx, type, phase, hit) {
  const t = (phase - hit) / 0.12;
  if (t < 0 || t > 1) return;
  const [rx, ry] = REACH[type];
  const R = (HEAVY.has(type) ? 6.5 : 4.2) * (0.6 + t * 0.8);
  const a = 1 - t;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.strokeStyle = `rgba(23, 17, 10, ${(a * 0.9).toFixed(2)})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const an = i * TAU / 8 + 0.2;
    const r1 = R * 0.45, r2 = R * (i % 2 ? 0.8 : 1.25);
    ctx.moveTo(Math.cos(an) * r1, Math.sin(an) * r1);
    ctx.lineTo(Math.cos(an) * r2, Math.sin(an) * r2);
  }
  ctx.stroke();
  trace(ctx, [0, -R * 0.4, R * 0.25, 0, 0, R * 0.4, -R * 0.25, 0]);
  ctx.fillStyle = `rgba(255, 244, 214, ${a.toFixed(2)})`;
  ctx.fill();
  ctx.restore();
}

function shadowAt(ctx, rx, ry, a) {
  ctx.fillStyle = `rgba(24, 18, 12, ${a})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, rx, ry, 0, 0, TAU);
  ctx.fill();
}

/** Staged death: hit recoil -> knees buckle & topple (gravity) -> bounce -> lie still, with dust. */
function deathFx(ctx, type, p, sx, sy) {
  const dir = TOPPLE_FWD.has(type) ? 1 : -1;
  const big = HEAVY.has(type) ? 1.6 : 1;
  const FLAT = Math.PI * 0.48;
  let rot, dx, dy = 0, sq = 1;
  if (p < 0.16) {
    const t = p / 0.16, e = easeOutCubic(t);
    rot = dir * 0.28 * e; dx = dir * 2.6 * e; sq = 1 + 0.06 * Math.sin(t * Math.PI);
  } else if (p < 0.6) {
    const t = (p - 0.16) / 0.44;
    rot = dir * (0.28 + (FLAT + 0.1 - 0.28) * easeInCubic(t));
    dx = dir * (2.6 + 3 * t); dy = -2 * t; sq = 1 - 0.12 * Math.sin(t * Math.PI);
  } else if (p < 0.8) {
    const t = (p - 0.6) / 0.2, b = Math.sin(t * Math.PI) * (1 - t * 0.4);
    rot = dir * (FLAT + 0.1 - 0.16 * b - 0.1 * t); dx = dir * 5.6; dy = -2 - 1.8 * b;
  } else {
    rot = dir * FLAT; dx = dir * 5.6; dy = -2;
  }
  const spread = Math.min(1, p / 0.6);
  shadowAt(ctx, sx + spread * 6, sy + spread * 1.6, 0.24);
  if (p > 0.55 && p < 0.98) dustPuff(ctx, dir * 10 * big, 0, (p - 0.55) / 0.43, big);
  ctx.translate(dx, dy);
  ctx.rotate(rot);
  ctx.scale(1 + (1 - sq) * 0.6, sq);
}

const WIDE_SPRITES = new Set([
  'ork_wolf_rider', 'defender_halberdier', 'ork_shaman',
  'ork_black', 'ork_savage', 'ork_boyz', 'ork_troll', 'ork_giant',
]);
const _spriteCache = new Map();

/** A cached sprite's box around the feet; a fallen body lies along the ground, so it is wider. */
function spriteBox(type, dead = false) {
  const wide = WIDE_SPRITES.has(type);
  const ay = wide ? 74 : 60;
  if (dead) return { w: 2 * ay + 24, h: wide ? 96 : 76, ax: ay + 12, ay };
  return { w: wide ? 104 : 80, h: wide ? 96 : 76, ax: wide ? 48 : 38, ay };
}

const _halfW = new Map();
/** How far a unit's art reaches left or right of its feet, in world px (for clipping it). */
export function unitArtHalfWidth(type, dead = false) {
  const key = dead ? type + '|d' : type;
  let r = _halfW.get(key);
  if (r === undefined) {
    const meta = ORK_UNIT_TYPES[type] || (EXTRA[type] && EXTRA[type].meta) || UNIT_TYPES[type];
    const b = spriteBox(type, dead);
    r = meta ? Math.max(b.ax, b.w - b.ax) * meta.baseScale * 1.05 + 4 : 130;
    _halfW.set(key, r);
  }
  return r;
}
let _flashStamp = null;

function getFlashStamp() {
  if (_flashStamp) return _flashStamp;
  const cv = document.createElement('canvas');
  cv.width = 80;
  cv.height = 80;
  const sctx = cv.getContext('2d');
  const g = sctx.createRadialGradient(40, 40, 2, 40, 40, 40);
  g.addColorStop(0, 'rgba(255, 248, 226, 1)');
  g.addColorStop(1, 'rgba(255, 248, 226, 0)');
  sctx.fillStyle = g;
  sctx.beginPath();
  sctx.arc(40, 40, 40, 0, TAU);
  sctx.fill();
  _flashStamp = cv;
  return _flashStamp;
}

function drawFlashOverlay(ctx, flash) {
  if (flash <= 0.05) return;
  const a = Math.min(1, flash);
  const prevA = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = prevA * 0.5 * a;
  ctx.drawImage(getFlashStamp(), -20, -34, 40, 40);
  ctx.globalAlpha = prevA;
  ctx.globalCompositeOperation = 'source-over';
}

function spriteSeedVariant(type, seed) {
  if (type === 'ork_boyz') return ((seed % 3) + 3) % 3;
  if (type === 'ork_night_goblin') return ((seed % 6) + 6) % 6;
  if (type === 'ork_cave_goblin' || type === 'ork_wolf_rider') return ((seed % 2) + 2) % 2;
  const n = EXTRA[type] && EXTRA[type].variants;
  if (n > 1) return ((seed % n) + n) % n;
  return 0;
}

// a fall is drawn in this many frames (death is cached like every other pose)
const DEATH_FRAMES = 16;

function getCachedWoodcutFrame(type, state, phase, time, seed, s, impactAt, ork) {
  const v = spriteSeedVariant(type, seed);
  let q, qPhase, qTime;
  if (state === 'death') {
    q = Math.min(DEATH_FRAMES - 1, Math.floor(Math.max(0, Math.min(1, phase)) * DEATH_FRAMES));
    qPhase = (q + 0.5) / DEATH_FRAMES;
    qTime = 0;
  } else if (state === 'walk') {
    q = Math.floor((((phase % 1) + 1) % 1) * 16) % 16;
    qPhase = q / 16;
    qTime = Math.sin(qPhase * TAU) * 0.25;
  } else if (state === 'attack') {
    const clampedP = Math.max(0, Math.min(0.999, phase));
    q = Math.min(15, Math.floor(clampedP * 16));
    qPhase = (q + 0.5) / 16;
    qTime = Math.sin(qPhase * Math.PI) * 0.35;
  } else {
    const ph = ((((time * 0.5 + seed * 0.37) % 1) + 1) % 1);
    q = Math.floor(ph * 12) % 12;
    qPhase = 0;
    qTime = Math.sin((q / 12) * TAU) * 0.35 + 0.35;
  }
  const key = `${type}|${state}|${v}|${q}|s`;
  let entry = _spriteCache.get(key);
  if (entry) return entry;

  if (_spriteCache.size >= 1400) {
    _spriteCache.delete(_spriteCache.keys().next().value);
  }
  const box = spriteBox(type, state === 'death');
  const { w, h, ax, ay } = box;
  const res = s > 1.6 ? 3 : (s > 1.1 ? 2.5 : 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * res);
  canvas.height = Math.ceil(h * res);
  const octx = canvas.getContext('2d');
  octx.save();
  octx.scale(res, res);
  octx.translate(ax, ay);

  // the unit's ground shadow is part of its sprite (one image per unit, not an image and a shape)
  const extra = EXTRA[type];
  const [shx, shy] = ork ? (ORK_SHADOW[type] || [8, 4]) : [8.5, 4.2];
  if (state === 'death') {
    if (extra && extra.customDeath) shadowAt(octx, shx, shy, 0.24);
    else deathFx(octx, type, qPhase, shx, shy);
    const k = { state, phase: qPhase, time: qTime, seed: v, fx: true, isWalk: false, isAtk: false };
    if (ork) ORK_PAINTERS[type](octx, k);
    else paintHuman(octx, type, k);
    octx.restore();
    entry = { canvas, w, h, ax, ay };
    _spriteCache.set(key, entry);
    return entry;
  }
  shadowAt(octx, shx, shy, 0.3);

  if (state === 'walk' && HEAVY.has(type)) {
    const f = ((qPhase - 0.25) * 2 + 2) % 1;
    if (f < 0.35) dustPuff(octx, (qPhase < 0.25 || qPhase >= 0.75 ? -1 : 1) * 4.5, 0, f / 0.35, type === 'ork_giant' ? 0.8 : 0.55);
  }
  const pose = fxPose(type, state, qPhase, qTime, v, impactAt, 0, false, !!ork);
  octx.translate(pose.dx, pose.dy);
  octx.rotate(pose.rot);
  octx.scale(pose.sx, pose.sy);
  const p = (state === 'attack' && REACH[type]) ? hitStop(qPhase, impactAt) : qPhase;
  const k = { state, phase: p, time: qTime, seed: v, fx: true, isWalk: state === 'walk', isAtk: state === 'attack' };
  if (ork) ORK_PAINTERS[type](octx, k);
  else paintHuman(octx, type, k);
  if (state === 'attack' && REACH[type]) impactStar(octx, type, qPhase, impactAt);
  octx.restore();

  entry = { canvas, w, h, ax, ay };
  _spriteCache.set(key, entry);
  return entry;
}

/**
 * drawWoodcutUnit(ctx, type, x, y, { state, phase, facing, time, buffed, flash, scale, seed, fx })
 * Same contract as js/orkArt.js drawOrkUnit and js/unitArt.js drawUnit. `fx` turns on the
 * improved-animation layer.
 */
export function drawWoodcutUnit(ctx, type, x, y, opts = {}) {
  const extra = EXTRA[type];
  const ork = ORK_UNIT_TYPES[type] || (extra && extra.meta);
  const meta = ork || UNIT_TYPES[type];
  if (!meta) return;
  const {
    state = 'idle', phase = 0, facing = 1, time = 0,
    buffed = false, flash = 0, scale = 1, seed = 0, fx = true,
  } = opts;
  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);
  if (buffed && state !== 'death') {
    if (ork) {
      const glow = 0.4 + 0.3 * Math.sin(time * 11 + seed);
      ctx.strokeStyle = `rgba(232, 62, 38, ${glow.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 1, 10 * s, 5.2 * s, 0, 0, TAU);
    } else {
      const glow = 0.45 + 0.25 * Math.sin(time * 6);
      ctx.strokeStyle = `rgba(252, 218, 102, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 1, 11 * s, 6 * s, 0, 0, TAU);
    }
    ctx.stroke();
  }
  ctx.scale(facing * s, s);
  const [shx, shy] = ork ? (ORK_SHADOW[type] || [8, 4]) : [8.5, 4.2];
  // ork swings (swingCurve) land a beat after hitPhase; human swings land on it
  const impactAt = Math.min(0.9, meta.hitPhase + (ork ? 0.07 : 0));

  if (fx && scale === 1 && type !== 'defender_commander') {
    const dead = state === 'death';
    if (buffed && ork && !dead) {
      const bp = Math.sin(time * 8 + seed);
      ctx.scale(1 - 0.014 * bp, 1 + 0.022 * bp);
    }
    if (flash > 0.05) {
      const f = Math.min(1, flash);
      ctx.translate(-1.8 * f, 0);
      ctx.rotate(-0.16 * f);
    }
    const entry = getCachedWoodcutFrame(type, state, phase, time, seed, s, impactAt, ork);
    if (dead && phase > 0.85) ctx.globalAlpha = Math.max(0.25, 1 - (Math.min(1, phase) - 0.85) * 4);
    ctx.drawImage(entry.canvas, -entry.ax, -entry.ay, entry.w, entry.h);
    drawFlashOverlay(ctx, flash);
    ctx.restore();
    return;
  }

  let p = phase;
  if (state === 'death') {
    p = Math.max(0, Math.min(1, phase));
    if (extra && extra.customDeath) {
      // the painter animates its own fall (e.g. a quadruped dropping onto its side)
      shadowAt(ctx, shx, shy, 0.24);
    } else if (fx) {
      deathFx(ctx, type, p, shx, shy);
    } else {
      const heavy = TOPPLE_FWD.has(type);
      const fall = heavy ? easeInCubic(Math.min(1, p * 1.25)) : easeOutCubic(p);
      const dir = heavy ? 1 : -1;
      shadowAt(ctx, shx + fall * 6, shy + fall * 1.6, 0.24);
      ctx.translate(fall * 5 * dir, -fall * 2);
      ctx.rotate(dir * fall * Math.PI * 0.48);
    }
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    shadowAt(ctx, shx, shy, 0.3);
    if (fx) {
      if (state === 'walk' && HEAVY.has(type)) {
        const f = ((phase - 0.25) * 2 + 2) % 1;
        if (f < 0.35) dustPuff(ctx, (phase < 0.25 || phase >= 0.75 ? -1 : 1) * 4.5, 0, f / 0.35, type === 'ork_giant' ? 0.8 : 0.55);
      }
      const q = fxPose(type, state, phase, time, seed, impactAt, flash, buffed, !!ork);
      ctx.translate(q.dx, q.dy);
      ctx.rotate(q.rot);
      ctx.scale(q.sx, q.sy);
      if (state === 'attack' && REACH[type]) p = hitStop(phase, impactAt);
    }
  }
  const k = { state, phase: p, time, seed, fx, isWalk: state === 'walk', isAtk: state === 'attack' };
  if (ork) ORK_PAINTERS[type](ctx, k);
  else paintHuman(ctx, type, k);
  if (fx && state === 'attack' && REACH[type]) impactStar(ctx, type, phase, impactAt);

  drawFlashOverlay(ctx, flash);
  ctx.restore();
}

/** Round HUD / codex portrait, framed the same way as the classic portraits. */
// per-unit portrait framing for tall or long silhouettes (shrink s, shift dx/dy in portrait sizes)
const PORTRAIT_FRAME = {
  ork_wolf_rider: { s: 0.7, dx: 0.04, dy: 0.04 },
  ork_boyz: { s: 0.84, dx: 0.04, dy: 0.02 },
  undead_zombie: { s: 0.74, dx: 0.02, dy: 0.04 },
  undead_rider: { s: 0.52, dx: 0.08, dy: 0.06 },
  undead_wraith: { s: 0.6, dx: 0.02, dy: 0.1 },
  undead_hulk: { s: 0.58, dx: 0.04, dy: 0.06 },
};
export function drawWoodcutPortrait(ctx, type, cx, cy, size = 34) {
  const ork = ORK_UNIT_TYPES[type] || (EXTRA[type] && EXTRA[type].meta);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, TAU);
  ctx.clip();
  if (ork) {
    const tw = PORTRAIT_FRAME[type] || { s: 1, dx: 0, dy: 0 };
    const fit = (1.12 / ork.baseScale) * tw.s;
    drawWoodcutUnit(ctx, type, cx - size * (0.04 + tw.dx), cy + size * (0.36 + tw.dy) + (ork.baseScale > 1.4 ? size * 0.06 : 0), {
      state: 'idle', phase: 0, facing: 1, time: 0.6, scale: (size / 32) * fit, seed: 3, fx: true,
    });
  } else {
    drawWoodcutUnit(ctx, type, cx, cy + size * 0.36, { state: 'idle', phase: 0, facing: 1, time: 0, scale: size / 32, fx: true });
  }
  ctx.restore();
}

export const WOODCUT_ORK_PAINTERS = ORK_PAINTERS;

// ------------------------------------------------------------------ extension point
// Lets new unit designs plug into the same wrapper (shadow, fx layer, hit-stop, death).
const EXTRA = {};
/**
 * registerWoodcutUnit(type, { meta, paint, shadow, reach, heavy, ranged, customDeath, wide, variants })
 * wide: use the larger cached-sprite box (long weapons, mounts, big bodies);
 * variants: how many looks the painter draws (k.seed is 0..variants-1 in the cached path).
 * meta follows ORK_UNIT_TYPES ({ name, hitPhase, baseScale, barY, barW }); paint(ctx, k) uses
 * the painter contract (feet at the origin, facing +X).
 */
export function registerWoodcutUnit(type, def) {
  EXTRA[type] = def;
  ORK_PAINTERS[type] = def.paint;
  if (def.shadow) ORK_SHADOW[type] = def.shadow;
  if (def.reach) REACH[type] = def.reach;
  if (def.heavy) HEAVY.add(type);
  if (def.ranged) RANGED.add(type);
  if (def.wide) WIDE_SPRITES.add(type);
}
/** The woodcut drawing kit, for painters that live outside this file. */
export const WOODCUT_KIT = {
  TAU, A_INK, A_OR, A_GULES, A_AZURE, easeOutCubic, easeInCubic,
  trace, seg, aFill, aHatch, aXHatch, aLimb, aFeet, aShoes, aSlash, aOrkHead, aGoblinHead,
  swingCurve, spearJab, bowDraw, inkCurve,
  // human kit (used by design-proposal pages and future human painters)
  hBoots, hTorso, hHead, hSword, hHeater, hRoundShield, hBow, hQuiver, hCrossbow,
  SKIN, STEEL, STEEL_D, STEEL_L, AZ, AZ_L, GU_D, SABLE, LEATHER,
};
