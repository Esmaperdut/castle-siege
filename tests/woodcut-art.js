// tests/woodcut-art.js
// Style A ("Ironwood Woodcut") for the rest of the Ork Horde (Troll, Giant, Shaman) and for
// all nine human units (6 defenders, 3 invaders). Same painter contracts as js/orkArt.js and
// js/unitArt.js: local space, feet at (0,0), facing +X.
//
// Heraldic language: defenders = azure + or on argent steel; invaders = gules (+ sable);
// orks = earthy skins with gules / or / azure / vert accents. Shading is always diagonal hatch
// on the back half (cross-hatch on the darkest masses), never a second fill colour.

import { STYLES, A } from './goblin-styles.js';
import { UNIT_TYPES } from '../js/unitArt.js';

const {
  TAU, A_INK, A_OR, A_GULES, A_AZURE, easeOutCubic,
  aFill, aHatch, aLimb, aSlash, aFeet, aOrkHead, seg, trace, swingCurve,
} = A;

/** Second hatch direction, for cross-hatching the darkest side of big masses. */
function aXHatch(ctx, pts, maxX = 0, gap = 1.8, alpha = 0.45) {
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
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  const h = y1 - y0;
  for (let x = x0 - h; x < maxX; x += gap) {
    ctx.moveTo(x, y0);
    ctx.lineTo(x + h, y1);
  }
  ctx.stroke();
  ctx.restore();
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
  const swingB = isWalk ? -stride * 0.18 : Math.sin(time * 1.3 + seed) * 0.05;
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
  aFill(ctx, bd, beard, 1.2);
  aHatch(ctx, bd, 1, 1.2, 0.5);
  aLimb(ctx, 1.4, 8.2, 1.6, 11.4, 1.4, beard);
  aFill(ctx, [0.6, 11.4, 2.6, 11.4, 2.4, 12.8, 0.8, 12.8], A_OR, 0.6);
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
  const dsw = Math.sin(time * 3.4 + seed) * 1.4;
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
  const rr = 4 + charge * 4 + Math.sin(time * 7 + seed) * 0.4;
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
  const fsw = Math.sin(time * 4 + seed) * 0.12;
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

Object.assign(STYLES.A.draw, { ork_troll: aTroll, ork_giant: aGiant, ork_shaman: aShaman });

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

function hBow(ctx, x, y, drawAmt, bh) {
  ctx.save();
  ctx.translate(x, y);
  const flex = drawAmt * 2.5, pullX = -3.5 - drawAmt * 6.5;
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

/** Same contract as js/unitArt.js drawUnit, painted in the woodcut style. */
export function drawWoodcutHuman(ctx, type, x, y, opts = {}) {
  const meta = UNIT_TYPES[type] || UNIT_TYPES.defender_shieldbearer;
  const { state = 'idle', phase = 0, facing = 1, time = 0, buffed = false, scale = 1 } = opts;
  const s = meta.baseScale * scale;
  ctx.save();
  ctx.translate(x, y);
  if (buffed && state !== 'death') {
    const glow = 0.45 + 0.25 * Math.sin(time * 6);
    ctx.strokeStyle = `rgba(252, 218, 102, ${glow.toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 11 * s, 6 * s, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.scale(facing * s, s);
  const shadow = (rx, ry, a) => {
    ctx.fillStyle = `rgba(28, 22, 16, ${a})`;
    ctx.beginPath();
    ctx.ellipse(0, 1, rx, ry, 0, 0, TAU);
    ctx.fill();
  };
  if (state === 'death') {
    const p = Math.max(0, Math.min(1, phase));
    const fall = easeOutCubic(p);
    shadow(9 + fall * 5, 4.5 + fall * 1.5, 0.24);
    ctx.translate(fall * -5, -fall * 2);
    ctx.rotate(-fall * (Math.PI * 0.48));
    ctx.globalAlpha = p > 0.85 ? Math.max(0.25, 1 - (p - 0.85) * 4) : 1;
  } else {
    shadow(8.5, 4.2, 0.3);
  }

  const isWalk = state === 'walk', isAtk = state === 'attack';
  const idleBob = state === 'idle' ? Math.sin(phase * TAU) * 0.9 : 0;
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const walkBob = isWalk ? Math.abs(Math.cos(phase * TAU)) * -1.8 : 0;
  const lungeX = isAtk ? Math.sin(phase * Math.PI) * 3.5 : 0;
  const bodyY = -4 + idleBob + walkBob;
  const flut = Math.sin(time * 6 + phase * 6) * 1.4;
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
  const bowAmt = isAtk ? (phase < 0.65 ? phase / 0.65 : Math.max(0, 1 - (phase - 0.65) * 4)) : 0;

  switch (type) {
    case 'defender_commander': {
      const f = Math.sin(time * 6 + phase * 6) * 2.2;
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
      hHead(ctx, bodyY - 15.5, 'commander', { flutter: flut });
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
      hHead(ctx, bodyY - 14.5, 'kettle');
      break;
    }
    case 'defender_longbowman': {
      hQuiver(ctx, bodyY);
      hTorso(ctx, bodyY, 11.5, 11.5, AZ, AZ_L);
      hBow(ctx, 5.5, bodyY - 7, bowAmt, 19);
      hHead(ctx, bodyY - 14.5, 'hood', { hoodColor: A_AZURE, flutter: flut });
      break;
    }
    case 'defender_crossbowman': {
      hTorso(ctx, bodyY, 12, 11.5, AZ, '#5b728f', { quilt: true });
      const recoil = isAtk && phase >= 0.32 && phase <= 0.55 ? Math.sin(((phase - 0.32) / 0.23) * Math.PI) : 0;
      const loaded = !isAtk || phase < 0.35 || phase > 0.85;
      hCrossbow(ctx, 4.5, bodyY - 6.5, recoil, loaded);
      hHead(ctx, bodyY - 14.5, 'skullcap');
      break;
    }
    case 'defender_halberdier': {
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
      const pot = [2.4, bodyY - 5.4, 10.6, bodyY - 5.4, 10, bodyY - 1.6, 8.6, bodyY + 0.8, 4.4, bodyY + 0.8, 3, bodyY - 1.6];
      aFill(ctx, pot, SABLE, 1.3);
      aHatch(ctx, pot, 6, 1.2, 0.5);
      aFill(ctx, [3.6, bodyY - 5.6, 9.4, bodyY - 5.6, 8.8, bodyY - 4.4, 4.2, bodyY - 4.4], '#e0912a', 0.6);
      ctx.fillStyle = '#f6d36a';
      ctx.fillRect(5.2 + Math.sin(time * 5) * 0.8, bodyY - 5.4, 0.8, 0.6);
      ctx.fillRect(7.4, bodyY - 5.3 + Math.sin(time * 7) * 0.2, 0.6, 0.6);
      hHead(ctx, bodyY - 15, 'visor');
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
      hHead(ctx, bodyY - 14.5, 'bandana', { flutter: flut });
      break;
    }
    case 'invader_raider': {
      hTorso(ctx, bodyY, 12.5, 11.5, A_GULES, GU_D);
      hSword(ctx, -3, bodyY - 5, swing + 0.2, 13.5, slash);
      hRoundShield(ctx, 6.5, bodyY - 6, 7.4, A_GULES);
      hHead(ctx, bodyY - 14.5, 'nasal');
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
      hHead(ctx, bodyY - 15.5, 'knight', { flutter: flut });
      break;
    }
    case 'invader_archer': {
      hQuiver(ctx, bodyY);
      hTorso(ctx, bodyY, 11.5, 11.5, '#9d2d25', GU_D);
      hBow(ctx, 5.5, bodyY - 7, bowAmt, 17);
      hHead(ctx, bodyY - 14.5, 'hood', { hoodColor: A_GULES, flutter: flut });
      break;
    }
  }
  ctx.restore();
}

export { UNIT_TYPES };
