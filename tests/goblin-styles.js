// tests/goblin-styles.js
// Three candidate art directions for the Ork Horde goblins (Night Goblin + Forest Goblin).
// Each style exposes draw functions with the SAME contract as js/orkArt.js unit painters:
// local space, feet at (0,0), facing +X, k = { isWalk, isAtk, phase, time, seed }.
// So whichever style is picked can be dropped straight into orkArt.js's UNIT_DRAW table.

import { drawOrkUnit, ORK_UNIT_TYPES } from '../js/orkArt.js';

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
/** Diagonal hatch inside the polygon, only left of maxX (the shadow side). */
function aHatch(ctx, pts, maxX = 0, gap = 1.6, alpha = 0.6) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]);
    y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
  }
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(x0 - 1, y0 - 1, maxX - x0 + 1, y1 - y0 + 2);
  ctx.clip();
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`;
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  const h = y1 - y0;
  for (let x = x0; x < maxX + h; x += gap) {
    ctx.moveTo(x, y0);
    ctx.lineTo(x - h, y1);
  }
  ctx.stroke();
  ctx.restore();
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
  const fl = Math.sin(time * 10 + seed) * 1.1;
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
  const flop = Math.sin(time * 5 + seed) * 1.2 + stride;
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
  const sway = Math.sin(time * 6 + seed) * 0.12 + (isWalk ? stride * 0.1 : 0);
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
  const whip = Math.sin(time * 7 + seed) * 0.8 + (isWalk ? stride * 0.9 : 0);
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
  const tsw = Math.sin(time * 4 + seed) * 0.6;
  seg(ctx, -4, -9, -4.4 + tsw, -6.4, 0.7, A_INK);
  aFill(ctx, [-6 + tsw, -6.4, -2.8 + tsw, -6.4, -2.9 + tsw, -4.6, -3.8 + tsw, -3.6, -5.1 + tsw, -3.6, -6 + tsw, -4.6], '#e9dfc2', 0.8);
  ctx.fillStyle = A_INK;
  ctx.fillRect(-5.3 + tsw, -5.6, 0.8, 0.8);
  ctx.fillRect(-4.0 + tsw, -5.6, 0.8, 0.8);
  // gules war banner-rag with an or border
  const rag = Math.sin(time * 4 + seed) * 0.8;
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

// =====================================================================================
// STYLE B — "Chunky Toybox": bright cel-shaded chibis. Big heads (~45% of height), two-tone
// shading with a hard terminator, a white shine dot, a dark-green tinted outline instead of
// black, and a shared crimson TEAM COLOUR scarf on every horde unit so the faction reads at
// a glance on any terrain.
// =====================================================================================
const B_INK = '#1b2a12';
const B_RED = ['#ff5a48', '#c92a22'];

function bBlob(ctx, x, y, rx, ry, light, dark, lw = 1.9, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = dark;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.24, y - ry * 0.2, rx * 0.9, ry * 0.86, rot, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = lw;
  ctx.stroke();
}
function bPoly(ctx, pts, fill, lw = 1.7) {
  trace(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = lw;
  ctx.stroke();
}
function bLimb(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 2.4, B_INK);
  seg(ctx, x1, y1, x2, y2, w, color);
}
function bShine(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.65, -0.5, 0, TAU);
  ctx.fill();
}
function bFeet(ctx, stride, spread, light, dark, lift) {
  const lx = -spread + stride * spread * 0.95, rx = spread - stride * spread * 0.95;
  bBlob(ctx, lx, -1.6 - Math.max(0, stride) * lift, 2.8, 2, light, dark, 1.5);
  bBlob(ctx, rx, -1.6 - Math.max(0, -stride) * lift, 2.8, 2, light, dark, 1.5);
}
/** Crimson team-colour sash tied round the waist, knot tails flapping behind. */
function bSash(ctx, y, halfW, flap) {
  bPoly(ctx, [-halfW + 1, y, -halfW - 4.6 - flap, y + 2.4 - flap * 0.3, -halfW - 3.2 - flap, y + 4.4, -halfW + 1.4, y + 1.6], B_RED[1], 1.4);
  trace(ctx, [-halfW, y - 1.5, halfW, y - 1.9, halfW + 0.2, y + 1.3, -halfW + 0.2, y + 1.7]);
  ctx.fillStyle = B_RED[1];
  ctx.fill();
  ctx.fillStyle = B_RED[0];
  trace(ctx, [-halfW * 0.2, y - 1.6, halfW, y - 1.9, halfW + 0.1, y - 0.1, -halfW * 0.2, y + 0.2]);
  ctx.fill();
  trace(ctx, [-halfW, y - 1.5, halfW, y - 1.9, halfW + 0.2, y + 1.3, -halfW + 0.2, y + 1.7]);
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bNightGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.sin(phase * TAU * 2)) * 1.8 : Math.sin(time * 9 + seed) * 0.35;
  bFeet(ctx, stride, 3.2, '#3a3448', '#201c29', 1.8);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.12 : 0.04);
  const jab = spearJab(isAtk, phase);

  // stubby spear, oversized blade
  ctx.save();
  ctx.translate(jab, 0);
  bLimb(ctx, -8, -8, 11, -9.4, 1.5, '#a86e38');
  bPoly(ctx, [10.4, -12.4, 18.6, -9.6, 10.4, -6.8], '#e4e8ec', 1.5);
  ctx.fillStyle = '#a8b0b8';
  trace(ctx, [10.9, -9.6, 18.0, -9.6, 10.9, -7.4]);
  ctx.fill();
  ctx.restore();

  // round bell robe
  bBlob(ctx, 0, -7.4, 5.6, 6.2, '#4a4462', '#2a2636');
  const flap = Math.sin(time * 8 + seed) * 1 + (isWalk ? stride * 1.2 : 0);
  bSash(ctx, -6.4, 5.4, flap);
  bLimb(ctx, 2, -10.5, 6.2 + jab * 0.6, -9.4, 2.2, '#9cc94a');

  // big dome hood with a floppy tip
  const flop = Math.sin(time * 5 + seed) * 1.4 + (isWalk ? stride * 1.2 : 0);
  bPoly(ctx, [-4.6, -24.2, -10.6 + flop, -28.6 - flop * 0.3, -1.6, -27.2], '#3a3450', 1.7);
  bBlob(ctx, 0.8, -20, 7.4, 7.2, '#4f4868', '#2c2838');
  bShine(ctx, 3.4, -25.4, 1.5);
  // face peeking out of the hood: shadowed green skin, lit lower half
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(3.2, -18.8, 4.6, 4.4, 0, 0, TAU);
  ctx.fillStyle = '#4f6e25';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#7fa83a';
  ctx.beginPath();
  ctx.ellipse(4.4, -15.6, 4.4, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 8, 16, 0.55)'; // hood shadow across the brow
  ctx.fillRect(-2, -24, 12, 3.4);
  ctx.restore();
  // big glowing eyes with slit pupils
  const blink = Math.sin(time * 1.7 + seed * 3.1) > 0.97 ? 0.25 : 1;
  ctx.fillStyle = '#ffe14d';
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(1.9, -19.8, 1.4, 1.5 * blink, 0, 0, TAU);
  ctx.ellipse(5.2, -20.0, 1.4, 1.5 * blink, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (blink > 0.5) {
    ctx.fillStyle = '#1b1a12';
    ctx.fillRect(2.2, -20.9, 0.6, 2.1);
    ctx.fillRect(5.5, -21.1, 0.6, 2.1);
  }
  bPoly(ctx, [5.4, -18.8, 9.4, -17, 5.6, -16.3], '#9cc94a', 1.2);
  // wide grin with two pointy fangs
  ctx.fillStyle = '#3a1410';
  ctx.beginPath();
  ctx.moveTo(1.2, -16.4);
  ctx.quadraticCurveTo(3.8, isAtk ? -13.2 : -14, 6.6, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbf6e4';
  trace(ctx, [2.2, -16.2, 3.0, -16.2, 2.6, -14.9]);
  ctx.fill();
  trace(ctx, [4.6, -16.1, 5.4, -16.1, 5.0, -14.8]);
  ctx.fill();

  // round moon shield (one in three)
  if (seed % 3 === 0) {
    bBlob(ctx, 5.8, -8.4, 4.4, 4.7, '#4a82e0', '#2a55a6');
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath();
    ctx.arc(5.8, -8.4, 2.9, -1.2, 1.9);
    ctx.arc(7.0, -8.9, 2.3, 1.9, -1.2, true);
    ctx.closePath();
    ctx.fill();
    bShine(ctx, 7.6, -11, 1);
  }
  ctx.restore();
}

function bForestGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const hop = isWalk ? -Math.abs(Math.sin(phase * TAU)) * 3.4 : Math.sin(time * 4 + seed) * 0.5;
  const S = ['#a6d34e', '#6f9a2e'];
  bFeet(ctx, stride, 3, S[0], S[1], 2.4);
  ctx.save();
  ctx.translate(0, hop);
  ctx.rotate(isWalk ? 0.08 : 0);

  // chunky quiver
  ctx.save();
  ctx.translate(-4.8, -11.5);
  ctx.rotate(-0.5);
  for (const [fx, col] of [[-1, '#ff5a48'], [1, '#fff3d6']]) {
    bLimb(ctx, fx, -3, fx, -6.4, 0.6, '#7a4c26');
    bPoly(ctx, [fx, -5.4, fx - 1.4, -8, fx + 1.4, -8], col, 1);
  }
  bPoly(ctx, [-2.4, -4.4, 2.4, -4.4, 2.1, 4, -2.1, 4], '#b0743a', 1.6);
  ctx.restore();

  // little round body + leaf skirt
  bBlob(ctx, 0, -8.6, 4.4, 4.9, S[0], S[1]);
  bPoly(ctx, [-4.4, -6, 4.4, -6, 3.4, -2.4, 1.2, -3.8, -1, -2.2, -3.4, -3.6], '#4f8f2a', 1.4);
  const flap = Math.sin(time * 8 + seed) * 1 + (isWalk ? stride * 1.2 : 0);
  bSash(ctx, -6.4, 4.4, flap);

  // chunky bow
  const draw = bowDraw(isAtk, phase);
  ctx.save();
  ctx.translate(5.6, -10);
  const bow = () => {
    ctx.beginPath();
    ctx.moveTo(-1, -6.6);
    ctx.quadraticCurveTo(4.8, -2, 3.4, 0);
    ctx.quadraticCurveTo(4.8, 2, -1, 6.6);
  };
  bow(); ctx.strokeStyle = B_INK; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
  bow(); ctx.strokeStyle = '#c4843e'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.lineCap = 'butt';
  seg(ctx, -1, -6.6, -1 - draw * 5, 0, 0.9, '#fff3d6');
  seg(ctx, -1 - draw * 5, 0, -1, 6.6, 0.9, '#fff3d6');
  if (draw > 0.05) {
    bLimb(ctx, -1 - draw * 5, 0, 8, 0, 0.8, '#7a4c26');
    bPoly(ctx, [7.6, -1.6, 10.4, 0, 7.6, 1.6], '#e4e8ec', 1);
  }
  ctx.restore();
  bLimb(ctx, 1, -10.8, 4.6 - draw * 4, -10, 2, S[0]);

  // big round head
  const hx = 0.9, hy = -18.6, r = 6.2;
  const earFlop = isWalk ? stride * 1.2 : 0;
  bPoly(ctx, [hx - r * 0.5, hy - r * 0.3, hx - r * 1.9, hy - r * 1.0 + earFlop, hx - r * 1.5, hy - r * 0.2,
    hx - r * 0.5, hy + r * 0.35], S[1], 1.6);
  bBlob(ctx, hx, hy, r, r * 0.92, S[0], S[1]);
  // leaf cap + one red feather
  const sway = Math.sin(time * 6 + seed) * 0.12 + (isWalk ? stride * 0.1 : 0);
  ctx.save();
  ctx.translate(hx - 1, hy - r * 0.75);
  ctx.rotate(-0.4 + sway);
  bPoly(ctx, [0, 0, -1.6, -3, 0, -8.6, 1.6, -3], '#ff5a48', 1.3);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(hx - 0.4, hy - r * 0.6, r * 0.95, r * 0.45, -0.15, Math.PI, 0);
  ctx.quadraticCurveTo(hx + 6.4, hy - r * 0.5, hx + 6, hy - r * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#3f7d26';
  ctx.fill();
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  bShine(ctx, hx - 1.4, hy - r * 0.95, 1.2);
  // big eye with white sclera
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = B_INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(hx + 2.6, hy - 1, 2, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b1a12';
  ctx.beginPath();
  ctx.arc(hx + 3.3, hy - 0.8, 1.05, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(hx + 3.4, hy - 1.6, 0.6, 0.6);
  // round nose + wide grin with fangs
  bBlob(ctx, hx + r * 0.95, hy + 1.2, 1.8, 1.4, S[0], S[1], 1.3);
  ctx.fillStyle = '#5a1a14';
  ctx.beginPath();
  ctx.moveTo(hx + 0.4, hy + 2.6);
  ctx.quadraticCurveTo(hx + 3.4, hy + (isAtk ? 6 : 5.2), hx + 5.6, hy + 2.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  trace(ctx, [hx + 1.6, hy + 2.9, hx + 2.4, hy + 2.9, hx + 2, hy + 4.2]);
  ctx.fill();
  trace(ctx, [hx + 3.8, hy + 2.9, hx + 4.6, hy + 2.9, hx + 4.2, hy + 4.2]);
  ctx.fill();
  ctx.restore();
}

// =====================================================================================
// STYLE C — "Grimdark Scrap": painterly, gritty and gaunt. No black outline (thin dark
// local-colour edges instead), gradient-shaded volumes, a cold rim light, desaturated
// grey-green skin, rust, rags and mud, and glowing eyes that pop out of the dark.
// Gradients are defined in local unit space, so they are built ONCE and cached.
// =====================================================================================
const C_EDGE = 'rgba(22, 20, 12, 0.78)';
const gradCache = new Map();
function cGrad(ctx, key, x0, y0, x1, y1, stops) {
  let g = gradCache.get(key);
  if (!g) {
    g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    gradCache.set(key, g);
  }
  return g;
}
function cFill(ctx, pts, fill, lw = 0.8) {
  trace(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = lw;
  ctx.stroke();
}
function cRim(ctx, pts, alpha = 0.45) {
  ctx.strokeStyle = `rgba(214, 222, 196, ${alpha})`;
  ctx.lineWidth = 0.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.lineCap = 'butt';
}
function cLimb(ctx, x1, y1, x2, y2, w, color) {
  seg(ctx, x1, y1, x2, y2, w + 1, C_EDGE);
  seg(ctx, x1, y1, x2, y2, w, color);
}
function cEyes(ctx, eyes, blink = 1, color = '255, 176, 40', core = '#ffe27a', glowR = 2.4) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of eyes) {
    ctx.fillStyle = `rgba(${color}, 0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = core;
  ctx.beginPath();
  for (const [x, y] of eyes) ctx.ellipse(x, y, 0.85, 0.7 * blink, -0.2, 0, TAU);
  ctx.fill();
}
const C_SKIN = ['#8f9670', '#6a7350', '#3c4230'];

/**
 * C Night Goblin, v2: a crouched, skinny scavenger instead of a cloaked reaper. Dented
 * iron kettle-helm with a ragged neck-cloth, big sickly glowing eyes under the brim,
 * black tabard with a daubed moon, bare bony legs, and a rusty bill-hook spear.
 */
function cNightGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.sin(phase * TAU * 2)) * 1.4 : Math.sin(time * 9 + seed) * 0.3;
  const jab = spearJab(isAtk, phase);

  // crouched, bony legs: hip -> knee (bent forward) -> clawed foot
  const leg = (side, col) => {
    const s = side * stride;
    const fx = side * 2.6 + s * 3;
    const lift = Math.max(0, s) * 1.8;
    const hx = side * 1.2, hy = -7 + bob;
    const kx = (hx + fx) / 2 + 2.2, ky = -4 - lift * 0.6 + bob * 0.5;
    cLimb(ctx, hx, hy, kx, ky, 1.3, col);
    cLimb(ctx, kx, ky, fx, -0.8 - lift, 1.1, col);
    cFill(ctx, [fx - 1.4, -lift, fx + 2.8, -0.2 - lift, fx + 0.4, -1.9 - lift], col, 0.5);
  };
  leg(-1, '#2f3426');
  leg(1, C_SKIN[2]);

  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.26 : 0.16);

  // rusty bill-hook spear (behind the body) with a black rag tied on
  ctx.save();
  ctx.translate(jab, 0);
  cLimb(ctx, -12, -8.6, 12, -11, 1.1, '#3e2c1c');
  cFill(ctx, [11.2, -13.6, 18.8, -12.2, 15.8, -10.8, 13.8, -11.2, 15.2, -9.0, 11.6, -9.4],
    cGrad(ctx, 'c-hook', 0, -13.6, 0, -9, ['#c08048', '#7b4527', '#4a2a18']), 0.6);
  const fl = Math.sin(time * 10 + seed) * 1.0;
  cFill(ctx, [9.4, -10.8, 6 + fl, -7.4, 7.2 + fl * 0.6, -7.0, 9.8, -9.6], '#1d1a20', 0.4);
  ctx.restore();

  // skinny torso under a ragged black tabard
  cFill(ctx, [-3.2, -14.6, 3.0, -14.8, 3.4, -8, -3.0, -7.6],
    cGrad(ctx, 'c-ngtorso', 3, -15, -3, -8, [C_SKIN[0], C_SKIN[1], C_SKIN[2]]), 0.6);
  const tat = Math.sin(time * 9 + seed) * 0.5 + (isWalk ? stride * 0.8 : 0);
  const tabard = [-3.8, -15.2, 3.8, -15.4, 4.6, -5.2, 3.2, -6.2, 2.0, -3.8 + tat * 0.3, 0.6, -5.8,
    -1.0, -3.6 - tat * 0.3, -2.6, -6.0, -4.4, -4.4 + tat * 0.4];
  cFill(ctx, tabard, cGrad(ctx, 'c-tabard' + (seed % 2), 0, -15.4, 0, -3.6,
    seed % 2 ? ['#3a3542', '#1f1c25', '#2a2219'] : ['#33313b', '#1b1a20', '#2a2219']));
  ctx.save();
  trace(ctx, tabard);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-6, -16, 5, 13);
  ctx.restore();
  // daubed moon on the chest
  ctx.strokeStyle = 'rgba(222, 216, 190, 0.8)';
  ctx.lineWidth = 1.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0.9, -10.6, 1.9, -1.3, 1.7);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // rope belt with dangling knucklebones
  seg(ctx, -4, -7.6, 4.2, -8, 0.8, '#6a5a3c', 'butt');
  ctx.fillStyle = '#d8ceb0';
  ctx.fillRect(-2.4 + tat * 0.2, -6.8, 0.8, 1.2);
  ctx.fillRect(-1.2 + tat * 0.3, -6.4, 0.7, 1.0);
  // bony arm with claws on the shaft
  cLimb(ctx, 1.4, -12.6, 6 + jab * 0.6, -10.6, 1.1, C_SKIN[1]);
  ctx.strokeStyle = '#d8ceb0';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(6.6 + jab * 0.6, -10.4); ctx.lineTo(7.4 + jab * 0.6, -9.6);
  ctx.moveTo(6.2 + jab * 0.6, -10.0); ctx.lineTo(6.8 + jab * 0.6, -9.2);
  ctx.stroke();

  // ---- head, thrust low and forward
  const hx = 2.6, hy = -18.4;
  const earFlop = isWalk ? stride * 0.9 : Math.sin(time * 3 + seed) * 0.3;
  const flut = Math.sin(time * 8 + seed) * 0.8 + (isWalk ? stride * 1.0 : 0);
  // ragged neck-cloth hanging off the helm
  cFill(ctx, [hx - 3.4, hy - 2.6, hx - 8.2 - flut, hy + 3.6, hx - 6.2 - flut * 0.6, hy + 2.8,
    hx - 5.2 - flut * 0.8, hy + 5.2, hx - 2.2, hy + 1.6], '#1e1b22', 0.5);
  // long drooping ear
  cFill(ctx, [hx - 2.2, hy - 0.4, hx - 10.6, hy + 1.2 + earFlop, hx - 9.6, hy + 2.2 + earFlop, hx - 1.8, hy + 1.8],
    cGrad(ctx, 'c-ngear', 0, hy - 0.5, 0, hy + 2.4, [C_SKIN[1], C_SKIN[2]]), 0.5);
  seg(ctx, hx - 3, hy + 0.6, hx - 8.6, hy + 1.5 + earFlop, 0.4, 'rgba(20,14,10,0.6)');
  // skull
  const head = [hx - 3.6, hy - 1, hx - 2.8, hy - 3.4, hx + 1.2, hy - 4.2, hx + 4.2, hy - 2.6, hx + 4.8, hy + 0.4,
    hx + 4.2, hy + 3.0, hx + 1.2, hy + 4.0, hx - 2.4, hy + 3.0];
  cFill(ctx, head, cGrad(ctx, 'c-nghead', hx + 4, hy - 4, hx - 3, hy + 4, [C_SKIN[0], C_SKIN[1], C_SKIN[2]]));
  // wide jagged grin
  const open = isAtk ? 1.1 : 0.3;
  ctx.fillStyle = '#140c0a';
  trace(ctx, [hx - 0.2, hy + 2.2, hx + 4.4, hy + 1.8, hx + 3.8, hy + 2.4 + open, hx + 0.6, hy + 2.6 + open]);
  ctx.fill();
  ctx.fillStyle = '#d8ceb0';
  for (let i = 0; i < 4; i++) {
    trace(ctx, [hx + 0.4 + i * 1.0, hy + 2.15, hx + 1.2 + i * 1.0, hy + 2.05, hx + 0.8 + i * 1.0, hy + 2.9]);
    ctx.fill();
  }
  // long hooked nose
  cFill(ctx, [hx + 3.4, hy - 0.8, hx + 9.6, hy + 1.6, hx + 8.8, hy + 3.2, hx + 3.8, hy + 1.6],
    cGrad(ctx, 'c-ngnose', 0, hy - 0.8, 0, hy + 3.2, [C_SKIN[0], C_SKIN[2]]), 0.5);
  // dented kettle-helm: dome + wide brim
  const helm = cGrad(ctx, 'c-nghelm', hx - 4, hy - 9, hx + 4, hy - 2, ['#6a6c70', '#3b3d42', '#1c1d21']);
  ctx.beginPath();
  ctx.moveTo(hx - 3.6, hy - 2.4);
  ctx.quadraticCurveTo(hx - 3.2, hy - 7.6, hx + 0.4, hy - 8.4);
  ctx.quadraticCurveTo(hx + 4.0, hy - 7.6, hx + 4.4, hy - 2.8);
  ctx.closePath();
  ctx.fillStyle = helm;
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // rust bloom + a dent catching the light
  ctx.fillStyle = 'rgba(150, 74, 30, 0.5)';
  ctx.beginPath();
  ctx.ellipse(hx - 1.4, hy - 4.2, 1.3, 0.9, 0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 222, 196, 0.5)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(hx + 1.6, hy - 5.4, 1.0, 3.6, 5.2);
  ctx.stroke();
  cRim(ctx, [hx - 3.2, hy - 5.6, hx - 1.6, hy - 7.8, hx + 0.4, hy - 8.4]);
  cFill(ctx, [hx - 5, hy - 2.8, hx + 5.6, hy - 3.4, hx + 6.0, hy - 2.2, hx - 5.2, hy - 1.6],
    cGrad(ctx, 'c-ngbrim', 0, hy - 3.4, 0, hy - 1.6, ['#55575c', '#25262a']), 0.6);
  // brim shadow over the eyes, then the glow punching through it
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  trace(ctx, [hx - 3.4, hy - 1.8, hx + 4.8, hy - 2.4, hx + 4.6, hy + 0.2, hx - 3.2, hy + 0.4]);
  ctx.fill();
  const blink = Math.sin(time * 1.7 + seed * 3.1) > 0.97 ? 0.2 : 1;
  cEyes(ctx, [[hx + 1.3, hy - 0.9], [hx + 3.6, hy - 1.1]], blink, '200, 235, 60', '#eef58a', 2.2);

  // barrel-lid buckler with a daubed moon (one in three)
  if (seed % 3 === 0) {
    const bx = 5.8, by = -9.6;
    ctx.beginPath();
    ctx.arc(bx, by, 4.6, 0, TAU);
    ctx.fillStyle = cGrad(ctx, 'c-lid', bx + 3, by - 4, bx - 3, by + 4, ['#7a5c3a', '#4e3a24', '#2c2016']);
    ctx.fill();
    ctx.strokeStyle = '#2a2b2f';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(bx - 4.2, by - 1.6); ctx.lineTo(bx + 4.2, by - 1.6);
    ctx.moveTo(bx - 4.2, by + 1.6); ctx.lineTo(bx + 4.2, by + 1.6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 220, 200, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, -1.3, 1.6);
    ctx.stroke();
    ctx.lineCap = 'butt';
    cRim(ctx, [bx - 3.2, by - 3.3, bx, by - 4.6, bx + 3.2, by - 3.3], 0.4);
  }
  ctx.restore();
}

function cForestGoblin(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const hop = isWalk ? -Math.abs(Math.sin(phase * TAU)) * 2.8 : Math.sin(time * 4 + seed) * 0.35;
  // thin rag-wrapped legs
  const lx = -2.6 + stride * 2.8, rx = 2.6 - stride * 2.8;
  const ly = -Math.max(0, stride) * 2.2, ry = -Math.max(0, -stride) * 2.2;
  cLimb(ctx, -1.2, -6 + hop, lx, ly - 1, 1.3, '#5b5140');
  cLimb(ctx, 1.2, -6 + hop, rx, ry - 1, 1.3, '#5b5140');
  cFill(ctx, [lx - 1.6, ly, lx + 2.6, ly - 0.2, lx, ly - 1.8], C_SKIN[2], 0.5);
  cFill(ctx, [rx - 1.6, ry, rx + 2.6, ry - 0.2, rx, ry - 1.8], C_SKIN[2], 0.5);
  ctx.save();
  ctx.translate(0, hop);
  ctx.rotate(isWalk ? 0.16 : 0.08);

  // quiver, black-fletched arrows
  ctx.save();
  ctx.translate(-4.4, -13);
  ctx.rotate(-0.55);
  for (const fx of [-1, 0.4, 1.6]) {
    seg(ctx, fx, -4, fx, -7.2, 0.6, '#3a2a1a');
    cFill(ctx, [fx, -6.2, fx - 0.9, -8.6, fx, -8, fx + 0.9, -8.6], '#1c1c20', 0.3);
  }
  cFill(ctx, [-2, -4.6, 2.2, -4.6, 1.9, 4, -1.7, 4], cGrad(ctx, 'c-quiver', -2, 0, 2.2, 0, ['#2e2216', '#5a4128', '#3a2a1a']), 0.6);
  ctx.restore();

  // gaunt torso with a red handprint
  const torso = [-3.6, -15.6, 3.2, -15.8, 3.8, -10, 2.6, -6, -2.8, -6, -3.8, -10.4];
  cFill(ctx, torso, cGrad(ctx, 'c-torso', 3, -16, -4, -6, [C_SKIN[0], C_SKIN[1], C_SKIN[2]]));
  ctx.fillStyle = 'rgba(122, 30, 22, 0.8)';
  ctx.beginPath();
  ctx.ellipse(0.4, -10, 1.4, 1.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 30, 22, 0.8)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (const a of [-1.2, -0.6, 0, 0.6]) {
    ctx.moveTo(0.4 + Math.sin(a) * 1.2, -10 - Math.cos(a) * 1.0);
    ctx.lineTo(0.4 + Math.sin(a) * 2.6, -10 - Math.cos(a) * 2.4);
  }
  ctx.stroke();
  // rag loincloth
  cFill(ctx, [-3.4, -7, 3.2, -7, 2.6, -3.6, 0.8, -4.6, -0.6, -2.8, -2.4, -4.4, -3.8, -3.4], '#3e3428', 0.6);
  // spiky fur mantle over the shoulders
  const mantle = [-4.6, -13, -4.2, -16.4, -2.4, -17.4, 1, -17.6, 3.8, -16.4, 4.6, -14, 3.2, -14.8, 2.4, -13.4,
    1, -14.6, -0.4, -13.2, -1.8, -14.6, -3, -12.8];
  cFill(ctx, mantle, cGrad(ctx, 'c-fur', 0, -17.6, 0, -12.8, ['#7a6a56', '#4a3e30', '#2c241c']), 0.6);
  cRim(ctx, [-4.2, -16.4, -2.4, -17.4, 1, -17.6, 3.8, -16.4]);

  // rope-wrapped dark bow
  const draw = bowDraw(isAtk, phase);
  ctx.save();
  ctx.translate(5.4, -11);
  ctx.beginPath();
  ctx.moveTo(-1.4, -8);
  ctx.quadraticCurveTo(5, -2.4, 3.4, 0);
  ctx.quadraticCurveTo(5, 2.4, -1.4, 8);
  ctx.strokeStyle = C_EDGE; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.fillStyle = '#9a8a66';
  ctx.fillRect(2.8, -1.6, 1.2, 0.5); ctx.fillRect(2.9, -0.6, 1.2, 0.5); ctx.fillRect(2.8, 0.4, 1.2, 0.5);
  seg(ctx, -1.4, -8, -1.4 - draw * 5, 0, 0.5, '#bdb59a');
  seg(ctx, -1.4 - draw * 5, 0, -1.4, 8, 0.5, '#bdb59a');
  if (draw > 0.05) {
    seg(ctx, -1.4 - draw * 5, 0, 8.4, 0, 0.8, '#2e2216');
    cFill(ctx, [8, -1.2, 10.4, 0, 8, 1.2], '#6a6a66', 0.4);
  }
  ctx.restore();
  cLimb(ctx, 1, -13, 4.4 - draw * 4, -11, 1.1, C_SKIN[1]);

  // crow feathers from a topknot
  const sway = Math.sin(time * 6 + seed) * 0.1 + (isWalk ? stride * 0.1 : 0);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-1.6 + i * 0.6, -22.2);
    ctx.rotate(-1.05 + i * 0.22 + sway);
    cFill(ctx, [0, 0, -1.1, -4, 0, -7.6 + i, 1.1, -4], i === 1 ? '#3a3a42' : '#1a1a1e', 0.4);
    ctx.restore();
  }
  // gaunt long head
  const hx = 0.8, hy = -19.4;
  const earFlop = isWalk ? stride * 1 : 0;
  cFill(ctx, [hx - 1.6, hy - 1.4, hx - 9.4, hy - 2.6 + earFlop, hx - 6, hy - 0.4, hx - 1.4, hy + 1.2],
    cGrad(ctx, 'c-ear', 0, hy - 3, 0, hy + 1.2, [C_SKIN[1], C_SKIN[2]]), 0.5);
  const head = [hx - 3.4, hy - 1.4, hx - 2.4, hy - 3.8, hx + 0.8, hy - 4.6, hx + 3.6, hy - 3.2, hx + 4.4, hy - 0.4,
    hx + 4, hy + 2.6, hx + 1.4, hy + 4.4, hx - 1.8, hy + 3.2, hx - 3.4, hy + 1.2];
  cFill(ctx, head, cGrad(ctx, 'c-head', hx + 4, hy - 4.6, hx - 3, hy + 4, [C_SKIN[0], C_SKIN[1], C_SKIN[2]]));
  cRim(ctx, [hx - 2.4, hy - 3.8, hx + 0.8, hy - 4.6, hx + 3.6, hy - 3.2]);
  // topknot
  ctx.fillStyle = '#1e1c18';
  ctx.beginPath();
  ctx.ellipse(hx - 1.6, hy - 4.4, 1.6, 1.2, -0.4, 0, TAU);
  ctx.fill();
  // sunken eye socket + amber glow
  ctx.fillStyle = 'rgba(10,10,8,0.75)';
  ctx.beginPath();
  ctx.ellipse(hx + 2, hy - 1.2, 1.7, 1.2, -0.2, 0, TAU);
  ctx.fill();
  cEyes(ctx, [[hx + 2.2, hy - 1.2]], 1);
  // long hooked nose + thin mouth with a fang
  cFill(ctx, [hx + 3.4, hy - 1.4, hx + 8.4, hy + 1.6, hx + 7.2, hy + 2.2, hx + 3.8, hy + 1],
    cGrad(ctx, 'c-nose2', 0, hy - 1.4, 0, hy + 2.2, [C_SKIN[0], C_SKIN[2]]), 0.5);
  seg(ctx, hx + 0.6, hy + 2.8, hx + 3.8, hy + (isAtk ? 3.4 : 2.6), 0.6, '#1a120e');
  ctx.fillStyle = '#d8ceb0';
  trace(ctx, [hx + 2.6, hy + 2.7, hx + 3.3, hy + 2.6, hx + 3, hy + 3.9]);
  ctx.fill();
  // bone-bead necklace
  ctx.fillStyle = '#cfc4a2';
  for (let i = 0; i < 4; i++) ctx.fillRect(-1.8 + i * 1.3, -14.6 + Math.abs(i - 1.5) * 0.3, 0.8, 0.9);
  ctx.restore();
}

// ------------------------------------------------------------------ C: orks
const C_ORK = ['#8a9862', '#5e6d3d', '#2f3820'];
const C_IRON = ['#62666d', '#34363c', '#1a1b1f'];

function cSlash(ctx, r, a0, a1, alpha) {
  if (alpha <= 0.05) return;
  ctx.strokeStyle = `rgba(226, 220, 200, ${(alpha * 0.6).toFixed(2)})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, a0, a1);
  ctx.stroke();
}
function cFeet(ctx, stride, spread, w, fill, lift) {
  for (const side of [-1, 1]) {
    const x = side * spread - side * stride * spread * 0.95;
    const y = -Math.max(0, side * -stride) * lift;
    cFill(ctx, [x - w * 0.7, y, x + w, y, x + w * 0.7, y - w * 0.7, x - w * 0.6, y - w * 0.75], fill, 0.7);
  }
}
/** Rust blotches + small highlight nicks inside the current clip / at fixed spots. */
function cRust(ctx, spots, a = 0.45) {
  // soft rust blooms with a short drip streak running down from each
  ctx.fillStyle = `rgba(140, 70, 32, ${(a * 0.7).toFixed(2)})`;
  ctx.beginPath();
  for (const [x, y, r] of spots) {
    ctx.moveTo(x + r * 0.7, y);
    ctx.ellipse(x, y, r * 0.7, r * 0.45, 0.3, 0, TAU);
  }
  ctx.fill();
  ctx.strokeStyle = `rgba(120, 58, 26, ${(a * 0.6).toFixed(2)})`;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [x, y, r] of spots) {
    ctx.moveTo(x - r * 0.2, y);
    ctx.lineTo(x - r * 0.1, y + r * 1.8);
    ctx.moveTo(x + r * 0.3, y);
    ctx.lineTo(x + r * 0.35, y + r * 1.2);
  }
  ctx.stroke();
}
/** Gritty ork head: gradient skull, heavy jaw, yellowed tusks, shadowed brow, red ember eye. */
function cOrkHead(ctx, x, y, r, o = {}) {
  const { jawOpen = 0, tusk = 3.2, ear = 6, key = 'h' } = o;
  ctx.save();
  ctx.translate(x, y);
  const skinG = cGrad(ctx, 'c-ork-skull' + key, r, -r, -r, r, C_ORK);
  cFill(ctx, [-r * 0.45, -r * 0.3, -r * 0.5 - ear, -r * 0.7, -r * 0.4 - ear * 0.6, -r * 0.1, -r * 0.35, r * 0.3],
    cGrad(ctx, 'c-ork-ear' + key, 0, -r, 0, r * 0.3, [C_ORK[1], C_ORK[2]]), 0.6);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.92, 0, 0, TAU);
  ctx.fillStyle = skinG;
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // jaw
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, r * 0.25);
  ctx.quadraticCurveTo(r * 1.35, r * 0.3 + jawOpen, r * 1.15, r * 0.95 + jawOpen);
  ctx.quadraticCurveTo(r * 0.2, r * 1.25 + jawOpen, -r * 0.45, r * 0.75);
  ctx.closePath();
  ctx.fillStyle = cGrad(ctx, 'c-ork-jaw' + key, 0, r * 0.2, 0, r * 1.3, [C_ORK[1], C_ORK[2]]);
  ctx.fill();
  ctx.stroke();
  // back-of-head shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.5, r * 0.1, r * 0.5, r * 0.75, 0, 0, TAU);
  ctx.fill();
  for (const tx of [r * 0.55, r * 0.98]) {
    const by = r * 0.62 + jawOpen * 0.6;
    cFill(ctx, [tx - 1.1, by, tx + 0.2, by - tusk, tx + 1.1, by],
      cGrad(ctx, 'c-tusk' + key, 0, by - tusk, 0, by, ['#e6dcb8', '#a89a70']), 0.5);
  }
  // brow shadow + ember eye
  ctx.fillStyle = 'rgba(10, 12, 6, 0.6)';
  trace(ctx, [r * 0.05, -r * 0.45, r * 1.05, -r * 0.24, r * 1.0, r * 0.12, r * 0.1, -r * 0.05]);
  ctx.fill();
  cRim(ctx, [-r * 0.7, -r * 0.6, -r * 0.1, -r * 0.92, r * 0.6, -r * 0.75]);
  cEyes(ctx, [[r * 0.68, -r * 0.02]], 1, '255, 70, 30', '#ff7a4a', 2.2);
  ctx.restore();
}

function cSavageOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 2.2 : Math.sin(time * 3 + seed) * 0.6;
  const br = isWalk ? 0 : Math.sin(time * 3 + seed) * 0.35;
  cFeet(ctx, stride, 4.6, 3.6, C_ORK[2], 2);
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(isWalk ? 0.2 : 0.1);

  let aFront = 0.6 + stride * 0.5, aBack = -0.2 - stride * 0.5, slash = 0;
  if (isAtk) {
    const c1 = swingCurve(Math.min(1, phase / 0.6), 0.7, 0.6, -1.7, 1.25);
    aFront = c1.a; slash = c1.slash;
    aBack = swingCurve(Math.max(0, (phase - 0.38) / 0.62), 0.55, -0.2, -2.0, 1.1).a;
  }
  const stoneAxe = (hx, len) => {
    cLimb(ctx, hx, 2, hx + len, 2, 1.4, '#4a3520');
    cFill(ctx, [hx + len - 2.5, -2.8, hx + len + 3.5, -4.6, hx + len + 4.6, 1.8, hx + len + 3.2, 7.4, hx + len - 2.5, 5.2],
      cGrad(ctx, 'c-flint', 0, -4.6, 0, 7.4, ['#a19d90', '#6a675e', '#35332e']), 0.7);
    cRim(ctx, [hx + len + 3.5, -4.4, hx + len + 4.5, 1.8], 0.5);
    ctx.strokeStyle = '#8a7a58';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx + len - 3, -0.6); ctx.lineTo(hx + len - 1, 4.4);
    ctx.moveTo(hx + len - 1.4, -1.2); ctx.lineTo(hx + len + 0.6, 4);
    ctx.stroke();
  };

  ctx.save();
  ctx.translate(-3, -15.5);
  ctx.rotate(aBack);
  cLimb(ctx, 0, 0, 7, 3, 3.2, C_ORK[2]);
  ctx.translate(0, 1);
  stoneAxe(5.5, 8);
  ctx.restore();

  // muscular V torso, lit from the front-top
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-7.6, -19.6 - br);
    ctx.quadraticCurveTo(0, -24 - br, 8.6, -19.4 - br);
    ctx.quadraticCurveTo(7.8, -12, 4.6, -5.2);
    ctx.lineTo(-4.6, -5.2);
    ctx.quadraticCurveTo(-7.8, -12, -7.6, -19.6 - br);
    ctx.closePath();
  };
  torso();
  ctx.fillStyle = cGrad(ctx, 'c-sav-torso', 8, -23, -6, -6, C_ORK);
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.save();
  torso();
  ctx.clip();
  // muscle shadows / highlights
  ctx.strokeStyle = 'rgba(20, 26, 10, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3.6, -15.8); ctx.quadraticCurveTo(-0.6, -13.9, 1.6, -15.6);
  ctx.moveTo(1.6, -15.6); ctx.quadraticCurveTo(4, -13.8, 6.8, -15.8);
  ctx.moveTo(1.6, -12.8); ctx.lineTo(1.4, -6.6);
  ctx.moveTo(-1.4, -11.2); ctx.lineTo(4.4, -11.2);
  ctx.moveTo(-1.2, -8.6); ctx.lineTo(4.2, -8.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 230, 190, 0.18)';
  ctx.beginPath();
  ctx.moveTo(-2.6, -17.4); ctx.quadraticCurveTo(0, -16.2, 1.2, -17.2);
  ctx.moveTo(2.6, -17.4); ctx.quadraticCurveTo(4.6, -16.2, 6.2, -17.4);
  ctx.stroke();
  // faded woad smears + old scars
  ctx.strokeStyle = 'rgba(78, 116, 170, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.moveTo(-5.4 + i * 2.6, -19 - br); ctx.lineTo(-2.4 + i * 3, -12.6); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210, 190, 160, 0.55)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(4.6, -18.6); ctx.lineTo(6.6, -12.4);
  ctx.moveTo(-1.6, -9.6); ctx.lineTo(0.8, -7.0);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-9, -25, 5, 20);
  ctx.restore();
  cRim(ctx, [-6.4, -20.6 - br, 0, -22.4 - br, 7.8, -19.8 - br]);
  // tooth necklace
  seg(ctx, -4.6, -19.2, 1, -16.4, 0.6, '#241a10', 'butt');
  seg(ctx, 1, -16.4, 6.4, -19, 0.6, '#241a10', 'butt');
  ctx.fillStyle = '#d8ceb0';
  for (let i = 0; i < 5; i++) {
    const tx = -3.2 + i * 2.3, ty = -18.2 + Math.sin((i / 4) * Math.PI) * 1.8;
    trace(ctx, [tx - 0.6, ty, tx, ty + 2, tx + 0.6, ty]);
    ctx.fill();
  }
  // matted fur loincloth + belt + skull buckle
  cFill(ctx, [-5.6, -6.6, 5.6, -6.6, 6.2, -1.4, 4.6, -2.4, 3.6, -0.6, 2.2, -2.8, 1.0, -0.2, -0.6, -2.6,
    -2.0, -0.4, -3.2, -2.2, -4.6, -0.6, -5.9, -2.6], cGrad(ctx, 'c-fur2', 0, -6.6, 0, 0, ['#6e5a42', '#4a3a28', '#2a2016']), 0.6);
  cFill(ctx, [-5.6, -7.8, 5.8, -7.8, 5.8, -5.9, -5.6, -5.9], '#3a2a1a', 0.5);
  ctx.fillStyle = '#d8ceb0';
  ctx.beginPath();
  ctx.ellipse(1.4, -6.7, 1.4, 1.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0.6, -7.2, 0.6, 0.6);
  ctx.fillRect(1.6, -7.2, 0.6, 0.6);

  // head + matted blood-red mohawk + woad + nose bone
  const hy = -24.4 - br;
  const whip = Math.sin(time * 7 + seed) * 0.8 + (isWalk ? stride * 0.9 : 0);
  ctx.save();
  ctx.translate(2.6, hy);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const cx = -3.8 + i * 1.2, cy = -3.4 - Math.sin((i / 6) * Math.PI) * 1.6;
    ctx.strokeStyle = i % 2 ? '#7a2216' : '#561810';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 1);
    ctx.quadraticCurveTo(cx - 0.6 + whip * 0.5, cy - 2.6, cx - 1.8 + whip * (1 - i * 0.1), cy - 4.4 - (i === 3 ? 0.8 : 0));
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  ctx.restore();
  cOrkHead(ctx, 2.6, hy, 4.9, { jawOpen: isAtk ? 1.4 : 0.3, ear: 6.5, key: 's' });
  ctx.save();
  ctx.translate(2.6, hy);
  ctx.strokeStyle = 'rgba(78, 116, 170, 0.65)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(1.4, -1.6); ctx.lineTo(4.4, -1.0);
  ctx.moveTo(1.4, 0.8); ctx.lineTo(4.6, 1.3);
  ctx.stroke();
  ctx.translate(5.1, 1.1);
  ctx.rotate(0.35);
  cFill(ctx, [-2.4, -0.5, 2.4, -0.5, 2.4, 0.5, -2.4, 0.5], '#cfc4a2', 0.4);
  ctx.restore();

  // front arm (leather wraps) + killing axe
  ctx.save();
  ctx.translate(3, -16.5);
  ctx.rotate(aFront);
  cSlash(ctx, 17, -0.9, 0.5, slash);
  cLimb(ctx, 0, 0, 7, 2, 3.4, C_ORK[1]);
  cRim(ctx, [0, -1.6, 7, 0.4], 0.35);
  seg(ctx, 4.2, -0.6, 4.8, 3.6, 1.1, '#3a2a1a', 'butt');
  seg(ctx, 5.6, -0.4, 6.2, 3.8, 1.1, '#3a2a1a', 'butt');
  stoneAxe(6, 8.5);
  ctx.restore();
  ctx.restore();
}

function cBlackOrk(ctx, k) {
  const { isWalk, isAtk, phase, time, seed } = k;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(phase * TAU)) * 1.1 : Math.sin(time * 2 + seed) * 0.4;
  cFeet(ctx, stride, 5, 4.4, cGrad(ctx, 'c-sabaton', 0, -3.4, 0, 0, [C_IRON[1], C_IRON[2]]), 1.2);
  ctx.save();
  ctx.translate(0, bob);

  let a = -0.55 + stride * 0.08, slash = 0;
  if (isAtk) {
    const c = swingCurve(phase, 0.55, -0.55, -2.35, 0.85);
    a = c.a; slash = c.slash;
  }

  // mail skirt: gradient + ring glints
  const skirt = [-6.8, -9.2, 6.8, -9.2, 7.4, -2.4, -7.4, -2.4];
  cFill(ctx, skirt, cGrad(ctx, 'c-mail', 0, -9.2, 0, -2.4, ['#4a4d53', '#2a2c30', '#2a2219']));
  ctx.fillStyle = 'rgba(170, 176, 184, 0.45)';
  for (let ry = -8.2, row = 0; ry <= -3; ry += 1.4, row++) {
    for (let rx = -6.4 + (row % 2) * 0.7; rx <= 6.6; rx += 1.4) ctx.fillRect(rx, ry, 0.6, 0.5);
  }
  // skull trophy
  const tsw = Math.sin(time * 4 + seed) * 0.6;
  seg(ctx, -4, -9, -4.4 + tsw, -6.4, 0.5, '#2a2016');
  ctx.fillStyle = cGrad(ctx, 'c-bone', 0, -6.6, 0, -3.6, ['#e0d6b8', '#9a8e6c']);
  ctx.beginPath();
  ctx.ellipse(-4.4 + tsw, -5.2, 1.6, 1.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#140f0a';
  ctx.fillRect(-5.2 + tsw, -5.6, 0.6, 0.6);
  ctx.fillRect(-4.1 + tsw, -5.6, 0.6, 0.6);
  // tattered dull-red war rag
  const rag = Math.sin(time * 4 + seed) * 0.8;
  cFill(ctx, [2, -9.2, 5.6, -9.2, 5.2 + rag, -1.2, 4.4 + rag, -2.4, 3.8 + rag * 0.6, 0, 3.0, -2.2, 2.6, -1.0],
    cGrad(ctx, 'c-rag', 0, -9, 0, 0, ['#7a231a', '#4a1410']), 0.5);

  // scrap-plate cuirass: gunmetal gradient, rust, dents, rivets
  const cuir = () => {
    ctx.beginPath();
    ctx.moveTo(-7.4, -22.6);
    ctx.quadraticCurveTo(0, -26.2, 7.6, -22.6);
    ctx.quadraticCurveTo(8, -14, 4.6, -8.4);
    ctx.lineTo(-4.6, -8.4);
    ctx.quadraticCurveTo(-8, -14, -7.4, -22.6);
    ctx.closePath();
  };
  cuir();
  ctx.fillStyle = cGrad(ctx, 'c-cuir', 7, -25, -6, -9, C_IRON);
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.save();
  cuir();
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-9, -27, 6, 20);
  cRust(ctx, [[-4.6, -14, 1.6], [5, -11, 1.2], [2.4, -21.4, 0.9], [-1.4, -10, 1]]);
  // overlapping plate seam + scratched glyph in dull red
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-7, -15.6); ctx.quadraticCurveTo(0, -13.8, 7.6, -15.6);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150, 40, 28, 0.75)';
  ctx.lineWidth = 1.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.0, -16.2);
  ctx.arc(-2.8, -16.2, 1.8, 0, TAU);
  ctx.moveTo(-4.2, -14.0); ctx.lineTo(-4.8, -12.4);
  ctx.moveTo(-1.4, -14.0); ctx.lineTo(-0.8, -12.4);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#8a8e94';
  for (const [rx, ry] of [[-5, -20.2], [5.4, -20.4], [-4.6, -11.6], [4.6, -11.6]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 0.6, 0, TAU);
    ctx.fill();
  }
  cRim(ctx, [-6.6, -23, 0, -25.4, 7.2, -22.8], 0.5);

  // helmet: horns, tusked jaw, visor with ember glow
  ctx.save();
  ctx.translate(1.5, -28.5);
  const horn = cGrad(ctx, 'c-horn', 0, -11, 0, -3.5, ['#e2d8b8', '#a2967a', '#5a5040']);
  cFill(ctx, [-3.5, -3.5, -6.8, -6.8, -9.8, -9.4, -7.4, -6.2, -2, -5.8], horn, 0.6);
  cFill(ctx, [2.5, -4.8, 1.8, -8, 1.6, -11.4, 3.6, -8.4, 5, -4.2], horn, 0.6);
  cFill(ctx, [1, 2.5, 7, 2.5, 6.2, 5.8, 1, 5.5], cGrad(ctx, 'c-bojaw', 0, 2.5, 0, 5.8, [C_ORK[1], C_ORK[2]]), 0.6);
  cFill(ctx, [3, 3, 3.6, -0.2, 4.4, 3], '#cfc39a', 0.4);
  cFill(ctx, [5.4, 3, 6.0, 0.2, 6.6, 3], '#cfc39a', 0.4);
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 5.6, 0, Math.PI * 0.92, Math.PI * 2.1);
  ctx.closePath();
  ctx.fillStyle = cGrad(ctx, 'c-bohelm', 4, -6, -4, 3, C_IRON);
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  cRust(ctx, [[-3, -1.6, 1.1], [2.6, -4.2, 0.7]], 0.4);
  cRim(ctx, [-4.8, -3.4, -1.6, -5.4, 2.6, -5.2], 0.55);
  ctx.fillStyle = '#050505';
  ctx.fillRect(1.2, -1.8, 5.2, 1.6);
  cEyes(ctx, [[4.4, -1.0]], 1, '255, 60, 30', '#ff5a32', 2.6 + 0.3 * Math.sin(time * 6));
  ctx.restore();

  // spiked pauldron
  cFill(ctx, [3, -24.8, 4, -29.6, 5.4, -25.2], cGrad(ctx, 'c-spike', 0, -29.6, 0, -24.8, ['#a8adb4', '#4a4d53']), 0.5);
  cFill(ctx, [6.6, -24.6, 8.8, -28.2, 8.6, -23.6], cGrad(ctx, 'c-spike', 0, -29.6, 0, -24.8, ['#a8adb4', '#4a4d53']), 0.5);
  ctx.beginPath();
  ctx.ellipse(4.6, -22, 4.6, 3.6, 0, 0, TAU);
  ctx.fillStyle = cGrad(ctx, 'c-pauld', 6, -25.6, 2, -18.4, C_IRON);
  ctx.fill();
  ctx.strokeStyle = C_EDGE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  cRim(ctx, [1.4, -24.2, 4.6, -25.6, 8, -24.2], 0.55);

  // notched, rust-streaked cleaver
  ctx.save();
  ctx.translate(3, -19);
  ctx.rotate(a);
  cSlash(ctx, 21, -1.0, 0.6, slash);
  cLimb(ctx, 0, 0, 6, 2.5, 3.2, C_IRON[1]);
  cLimb(ctx, 4, 2, 13, 2, 1.6, '#3a2818');
  const blade = [11, -2.5, 23, -5.5, 24.5, 2, 22, 7.5, 19, 5.5, 17, 7.2, 11, 5];
  cFill(ctx, blade, cGrad(ctx, 'c-cleaver', 0, -5.5, 0, 7.5, ['#7a7e85', '#44474d', '#25262a']), 0.8);
  ctx.save();
  trace(ctx, blade);
  ctx.clip();
  cRust(ctx, [[14, 3.6, 1.6], [18.4, -1.6, 1.1], [21.2, 4.6, 1.2]], 0.5);
  ctx.restore();
  seg(ctx, 23, -4.8, 24.2, 2, 0.8, 'rgba(225, 230, 236, 0.8)', 'butt');
  ctx.restore();
  ctx.restore();
}

// =====================================================================================
export const STYLES = {
  current: {
    key: 'current',
    name: 'Current',
    tagline: 'What ships today',
  },
  A: {
    key: 'A',
    name: 'Ironwood Woodcut',
    tagline: 'Illuminated-manuscript marginalia: faceted shapes, heavy ink, hatch shading, heraldic accents.',
    draw: { ork_night_goblin: aNightGoblin, ork_forest_goblin: aForestGoblin, ork_savage: aSavageOrk, ork_black: aBlackOrk },
    shadow: 0.3,
  },
  B: {
    key: 'B',
    name: 'Chunky Toybox',
    tagline: 'Bright cel-shaded chibis: big heads, two-tone shading, shine dots, a crimson horde team-colour sash.',
    draw: { ork_night_goblin: bNightGoblin, ork_forest_goblin: bForestGoblin },
    shadow: 0.3,
  },
  C: {
    key: 'C',
    name: 'Grimdark Scrap',
    tagline: 'Painterly and gaunt: no black outline, gradient volumes, rim light, rust and rags, glowing eyes.',
    draw: { ork_night_goblin: cNightGoblin, ork_forest_goblin: cForestGoblin, ork_savage: cSavageOrk, ork_black: cBlackOrk },
    shadow: 0.38,
  },
};

/** Same wrapper contract as orkArt.drawOrkUnit (shadow, facing, scale, death topple). */
const SHADOW = {
  ork_night_goblin: [6.5, 3.2], ork_forest_goblin: [6.5, 3.2], ork_savage: [9, 4.4],
  ork_black: [10, 4.8], ork_troll: [11, 5.2], ork_giant: [10, 4.8], ork_shaman: [8.5, 4.2],
};

/** Same wrapper contract as orkArt.drawOrkUnit (frenzy ring, shadow, facing, scale, death topple). */
export function drawStyledUnit(ctx, styleKey, type, x, y, opts = {}) {
  const style = STYLES[styleKey];
  const draw = style && style.draw && style.draw[type];
  const meta = ORK_UNIT_TYPES[type];
  if (!meta || !draw) return drawOrkUnit(ctx, type, x, y, opts);
  const { state = 'idle', phase = 0, facing = 1, time = 0, scale = 1, seed = 0, buffed = false } = opts;
  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);
  if (buffed && state !== 'death') {
    const glow = 0.4 + 0.3 * Math.sin(time * 11 + seed);
    ctx.strokeStyle = `rgba(232, 62, 38, ${glow.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 10 * s, 5.2 * s, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.scale(facing * s, s);
  const [sx, sy] = SHADOW[type] || [8, 4];
  const sh = (rx, ry, a) => {
    ctx.fillStyle = `rgba(20, 16, 10, ${a})`;
    ctx.beginPath();
    ctx.ellipse(0, 1, rx, ry, 0, 0, TAU);
    ctx.fill();
  };
  if (state === 'death') {
    const p = Math.max(0, Math.min(1, phase));
    // heavies topple FORWARD, everyone else falls back (same as js/orkArt.js)
    const heavy = type === 'ork_giant' || type === 'ork_troll';
    const fall = heavy ? easeInCubic(Math.min(1, p * 1.25)) : easeOutCubic(p);
    const dir = heavy ? 1 : -1;
    sh(sx + fall * 6, sy + fall * 1.6, style.shadow * 0.85);
    ctx.translate(fall * 5 * dir, -fall * 2);
    ctx.rotate(dir * fall * Math.PI * 0.48);
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    sh(sx, sy, style.shadow);
  }
  draw(ctx, { state, phase, time, seed, isWalk: state === 'walk', isAtk: state === 'attack' });
  ctx.restore();
}

/** Style-A drawing kit, shared with tests/woodcut-art.js (rest of the horde + human units). */
export const A = {
  TAU, A_INK, A_OR, A_GULES, A_AZURE, easeOutCubic, easeInCubic,
  aFill, aHatch, aLimb, aSlash, aFeet, aOrkHead, seg, trace, swingCurve, bowDraw,
};
