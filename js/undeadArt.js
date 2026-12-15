// js/undeadArt.js
// Woodcut (A) art for the Undead faction — DESIGN PROPOSAL, not wired into the game yet.
// Six units: Skeleton Spearman, Plague Zombie, Barrow Bowman, Dread Rider, Shroud Reaper and
// the Charnel Hulk. They plug into js/woodcutArt.js through registerWoodcutUnit, so they share
// the shadow, the "+ animations" layer (squash/stretch, hit-stop, impact burst, recoil), the
// hit flash and the sprite cache with the human and ork rosters.
// Palette: weathered bone, rust, sable iron and rotten cloth, with one accent: a cold
// spectral green for eyes, arrows, the reaper's blade and the hulk's spark.
// Painter contract: feet at the origin, facing +X, body up to about -30 (the rider and the
// hulk stand taller), k = { state, phase, time, seed, fx, isWalk, isAtk }.

import { registerWoodcutUnit, WOODCUT_KIT } from './woodcutArt.js';

const {
  TAU, A_INK, easeOutCubic, easeInCubic,
  trace, seg, aFill, aHatch, aLimb, aSlash, swingCurve, spearJab, bowDraw, inkCurve,
} = WOODCUT_KIT;

export const UNDEAD_UNIT_TYPES = {
  undead_skeleton: { id: 'undead_skeleton', name: 'Skeleton Spearman', faction: 'undead', hitPhase: 0.41, baseScale: 1.0, barY: -38, barW: 16 },
  undead_zombie: { id: 'undead_zombie', name: 'Plague Zombie', faction: 'undead', hitPhase: 0.48, baseScale: 1.0, barY: -34, barW: 16 },
  undead_archer: { id: 'undead_archer', name: 'Barrow Bowman', faction: 'undead', hitPhase: 0.60, baseScale: 1.0, barY: -38, barW: 15 },
  undead_rider: { id: 'undead_rider', name: 'Dread Rider', faction: 'undead', hitPhase: 0.50, baseScale: 1.05, barY: -56, barW: 24 },
  undead_wraith: { id: 'undead_wraith', name: 'Shroud Reaper', faction: 'undead', hitPhase: 0.50, baseScale: 1.0, barY: -48, barW: 16 },
  undead_hulk: { id: 'undead_hulk', name: 'Charnel Hulk', faction: 'undead', hitPhase: 0.58, baseScale: 1.55, barY: -80, barW: 32 },
};

// ------------------------------------------------------------------ palette
const BONE = '#e6dcc0', BONE_D = '#c4b693', BONE_S = '#a59776';
const RUST = '#7b4a2a', RUST_L = '#9a6136';
const IRON = '#7a7d83', IRON_D = '#4a4c52', IRON_L = '#a3a8ad';
const SABLE = '#26262c', SABLE_L = '#3b3b44', SABLE_H = '#5a5a66';
const RAG = '#5b5040', RAG_D = '#3d342a';
const SHROUD = '#2f3a35', SHROUD_L = '#46544c';
const ROT_D = '#5f6b4a';
const FLESH = '#ab968a', FLESH_D = '#86716a', FLESH_L = '#c5b2a4', FLESH_P = '#9a8494';
const LEATHER = '#5e4128', WOOD = '#4e3b2a', WOOD_D = '#33271d';
const VOID = '#120e0a';
const GLOW = '125, 255, 180';
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ------------------------------------------------------------------ shared helpers
/** Piecewise key-framed value with ease-in-out between keys: keys = [[t, v], ...]. */
function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1], [t1, v1] = ks[i];
      const u = (t - t0) / (t1 - t0);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      return v0 + (v1 - v0) * e;
    }
  }
  return ks[ks.length - 1][1];
}
function circle(ctx, x, y, r, fill, lw = 1.2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); }
}
/** Spectral light: a soft green halo around a hard pale core. The faction's only bright accent. */
function glow(ctx, x, y, r, a = 1) {
  if (a <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  g.addColorStop(0, `rgba(${GLOW}, ${(0.55 * a).toFixed(3)})`);
  g.addColorStop(1, `rgba(${GLOW}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(226, 255, 236, ${a.toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
/** Glowing stroke along a path (blade edges, arrow trails). */
function glowStroke(ctx, build, w, a = 1) {
  if (a <= 0.02) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  build(); ctx.strokeStyle = `rgba(${GLOW}, ${(0.35 * a).toFixed(3)})`; ctx.lineWidth = w * 3; ctx.stroke();
  build(); ctx.strokeStyle = `rgba(214, 255, 230, ${a.toFixed(3)})`; ctx.lineWidth = w; ctx.stroke();
  ctx.lineCap = 'butt';
}
/** A long bone: inked shaft with knobbed ends. */
function bone(ctx, x1, y1, x2, y2, w, col = BONE) {
  aLimb(ctx, x1, y1, x2, y2, w, col);
  const r = w * 0.62 + 0.25;
  circle(ctx, x1, y1, r, col, 0.7);
  circle(ctx, x2, y2, r, col, 0.7);
}
/** Mail rings inside a polygon. */
function mailTex(ctx, pts, alpha = 0.45) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
  }
  ctx.save();
  trace(ctx, pts); ctx.clip();
  ctx.strokeStyle = `rgba(23, 17, 10, ${alpha})`; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let ry = y0 + 0.8, row = 0; ry <= y1; ry += 1.4, row++) {
    for (let rx = x0 + (row % 2) * 0.8; rx <= x1 + 1; rx += 1.6) { ctx.moveTo(rx + 0.8, ry); ctx.arc(rx, ry, 0.8, 0, Math.PI); }
  }
  ctx.stroke();
  ctx.restore();
}
/** Stitched seam: the line plus cross ticks. */
function stitches(ctx, pts, every = 1.6, col = '#2a1a14') {
  ctx.strokeStyle = col; ctx.lineWidth = 0.7; ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.lineWidth = 0.55; ctx.beginPath();
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
    const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let d = every * 0.5; d < L; d += every) {
      const x = ax + (bx - ax) * (d / L), y = ay + (by - ay) * (d / L);
      ctx.moveTo(x - nx * 1.1, y - ny * 1.1); ctx.lineTo(x + nx * 1.1, y + ny * 1.1);
    }
  }
  ctx.stroke();
}
/** Thin ragged cloth strip hanging from (x, y), length L, swinging by `sway`. */
function tatter(ctx, x, y, L, w, sway, col, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const bx = x + sway, by = y + L;
  aFill(ctx, [x - w / 2, y, x + w / 2, y, bx + w * 0.25, by - 1.2, bx, by, bx - w * 0.35, by - 1.8], col, 0.7);
  ctx.restore();
}

/** Faceted skull in profile facing +X, cranium centred on (x, y). */
function skull(ctx, x, y, r, o = {}) {
  const { jaw = 0.08, eye = 1, rot = 0, helm = null, col = BONE } = o;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (helm === 'hood') hoodBack(ctx, r);
  // the mandible, hinged under the ear
  ctx.save();
  ctx.translate(-r * 0.15, r * 0.36);
  ctx.rotate(jaw);
  aFill(ctx, [-r * 0.2, -r * 0.05, r * 0.02, r * 0.55, r * 0.95, r * 0.62, r * 1.02, r * 0.36, r * 0.25, r * 0.28], BONE_D, 1.1);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const tx = r * (0.38 + i * 0.17); ctx.moveTo(tx, r * 0.3); ctx.lineTo(tx, r * 0.44); }
  ctx.stroke();
  ctx.restore();
  const cran = [-r * 0.95, -r * 0.05, -r * 0.8, -r * 0.75, -r * 0.15, -r * 1.05, r * 0.6, -r * 0.88, r * 1.0, -r * 0.35,
    r * 1.08, r * 0.2, r * 0.85, r * 0.42, r * 0.9, r * 0.62, r * 0.2, r * 0.66, -r * 0.35, r * 0.5, -r * 0.85, r * 0.35];
  aFill(ctx, cran, col, 1.4);
  aHatch(ctx, cran, -r * 0.25, 1.2, 0.5);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const tx = r * (0.3 + i * 0.17); ctx.moveTo(tx, r * 0.5); ctx.lineTo(tx, r * 0.66); }
  ctx.stroke();
  seg(ctx, r * 0.02, r * 0.14, r * 0.6, r * 0.26, 0.6, A_INK, 'butt');
  trace(ctx, [r * 0.22, -r * 0.4, r * 0.72, -r * 0.44, r * 0.8, -r * 0.05, r * 0.3, r * 0.06]);
  ctx.fillStyle = VOID; ctx.fill();
  trace(ctx, [r * 0.86, r * 0.02, r * 1.03, r * 0.1, r * 0.9, r * 0.36]);
  ctx.fill();
  if (eye > 0) glow(ctx, r * 0.52, -r * 0.18, r * 0.15, eye);
  if (helm && helm !== 'hood') skullHelm(ctx, r, helm);
  if (helm === 'hood') hoodFront(ctx, r);
  ctx.restore();
}
function hoodBack(ctx, r) {
  const back = [-r * 1.45, r * 1.5, -r * 1.55, -r * 0.2, -r * 0.95, -r * 1.25, r * 0.1, -r * 1.55, r * 0.6, -r * 1.2, r * 0.2, r * 1.3];
  aFill(ctx, back, SHROUD, 1.3);
  aHatch(ctx, back, 9, 1.3, 0.5);
}
function hoodFront(ctx, r) {
  // the cowl's lip shades the brow: the eye glows out of the dark
  const lip = [-r * 0.75, -r * 0.85, -r * 0.05, -r * 1.5, r * 0.95, -r * 1.15, r * 1.35, -r * 0.35, r * 0.95, -r * 0.5,
    r * 0.4, -r * 0.8, -r * 0.35, -r * 0.4, -r * 0.55, r * 0.9, -r * 1.05, r * 1.4, -r * 1.2, r * 0.1];
  aFill(ctx, lip, SHROUD_L, 1.3);
  aHatch(ctx, lip, r * 0.2, 1.3, 0.55);
}
function skullHelm(ctx, r, kind) {
  if (kind === 'circlet') {
    aFill(ctx, [-r * 0.98, -r * 0.5, r * 0.9, -r * 0.66, r * 0.94, -r * 0.4, -r * 0.98, -r * 0.24], RUST_L, 0.9);
    for (const sx of [-0.45, 0.1, 0.62]) aFill(ctx, [r * (sx - 0.14), -r * 0.58, r * sx, -r * 1.05, r * (sx + 0.14), -r * 0.6], RUST_L, 0.7);
    return;
  }
  const col = kind === 'sallet' ? '#6f6b66' : IRON_D;
  if (kind === 'horned') {
    // far horn first, darker; then the near horn sweeping up and back, ridged
    const horn = (ox, oy, c) => {
      const h = [-r * 0.35 + ox, -r * 1.0 + oy, r * 0.25 + ox, -r * 1.1 + oy, -r * 0.05 + ox, -r * 1.75 + oy, -r * 0.65 + ox, -r * 2.35 + oy,
        -r * 1.35 + ox, -r * 2.45 + oy, -r * 0.85 + ox, -r * 2.05 + oy, -r * 0.75 + ox, -r * 1.5 + oy];
      aFill(ctx, h, c, 1);
      aHatch(ctx, h, -r * 0.3 + ox, 1.2, 0.45);
    };
    horn(-r * 0.55, r * 0.12, BONE_S);
    horn(0, 0, BONE_D);
  }
  const cap = [-r * 1.14, r * 0.42, -r * 1.05, -r * 0.7, -r * 0.4, -r * 1.24, r * 0.55, -r * 1.14, r * 1.08, -r * 0.6,
    r * 1.18, -r * 0.4, r * 0.3, -r * 0.5, -r * 0.5, -r * 0.3, -r * 0.62, r * 0.42];
  aFill(ctx, cap, col, 1.3);
  aHatch(ctx, cap, -r * 0.1, 1.2, 0.55);
  // rust bloom + rivets along the brow
  ctx.fillStyle = 'rgba(123, 74, 42, 0.75)';
  for (const [bx, by] of [[-0.6, -0.6], [0.2, -0.9], [0.75, -0.7]]) { ctx.beginPath(); ctx.arc(r * bx, r * by, r * 0.12, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A_INK;
  for (const rx of [-0.25, 0.25, 0.75]) ctx.fillRect(r * rx - 0.3, -r * 0.62, 0.6, 0.6);
  if (kind === 'crest') {
    // ragged black horsehair crest running back from the brow
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const t = i / 6, bx = r * (0.5 - t * 1.6), by = -r * (1.15 - t * 0.1) + (t > 0.7 ? r * (t - 0.7) : 0);
      ctx.moveTo(bx, by); ctx.lineTo(bx - r * 0.5, by - r * (0.55 + (i % 2) * 0.3));
    }
    ctx.stroke();
    ctx.strokeStyle = SABLE_H; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

// =====================================================================================
// SKELETONS — shared rig for the Spearman and the Bowman
// =====================================================================================
function skelLegs(ctx, stride, bob) {
  for (const side of [-1, 1]) {
    const fx = side * 3.4 - side * stride * 3.6;
    const fy = -Math.max(0, side * -stride) * 2;
    const hx = side * 1.3, hy = -11.5 + bob;
    const kx = (hx + fx) / 2 + 1.6, ky = (hy + fy) / 2 - 0.4;
    const c = side < 0 ? BONE_S : BONE;
    bone(ctx, hx, hy, kx, ky, 1.5, c);
    bone(ctx, kx, ky, fx, fy - 1.2, 1.3, c);
    aFill(ctx, [fx - 1.4, fy, fx + 3.4, fy, fx + 2.4, fy - 1.4, fx - 0.6, fy - 2], c, 1);
    if (side > 0) aFill(ctx, [kx - 1.6, ky + 0.6, kx + 1.6, ky + 0.2, kx + 1.2, ky + 4, kx - 1.4, ky + 4.2], RUST, 0.8); // a rusted greave
  }
}
function ragSkirt(ctx, bob, col, mail, flutter = 0) {
  const y = bob;
  const pts = [-4.6, -15 + y, 4.4, -15.2 + y, 5.2, -9.6 + y, 4, -10.6 + y + flutter * 0.3, 3, -8.4 + y, 1.4, -9.8 + y,
    0, -7.6 + y + flutter * 0.4, -1.6, -9.4 + y, -3, -7.9 + y, -4.4, -9.6 + y, -5.4, -8.8 + y];
  aFill(ctx, pts, col, 1.2);
  if (mail) mailTex(ctx, pts);
  aHatch(ctx, pts, -1.2, 1.4, 0.5);
  aFill(ctx, [-4.8, -15.6 + y, 4.6, -15.8 + y, 4.6, -14 + y, -4.8, -13.8 + y], '#3a2a1c', 0.9);
  circle(ctx, 2.2, -14.8 + y, 0.8, RUST_L, 0.5);
}
function skelTorso(ctx, bob) {
  const y = bob;
  bone(ctx, 0, -13 + y, 0.4, -24.6 + y, 1.3, BONE_D);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let vy = -15; vy > -24; vy -= 1.5) { ctx.moveTo(-0.9, vy + y); ctx.lineTo(1.2, vy + y); }
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ry = -23.4 + i * 1.75 + y, len = 4.6 - i * 0.45;
    inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(0.1, ry); ctx.quadraticCurveTo(-len * 0.45, ry - 1, -len * 0.6, ry + 1.1); }, 0.8, BONE_S);
    inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(0.3, ry); ctx.quadraticCurveTo(len * 0.7, ry - 1.4, len, ry + 1.3); }, 0.9, BONE);
  }
  seg(ctx, 4.2, -22.6 + y, 3.4, -17.6 + y, 1.6, A_INK);
  seg(ctx, 4.2, -22.6 + y, 3.4, -17.6 + y, 0.7, BONE_D);
  bone(ctx, -1.2, -24 + y, 2.6, -23.6 + y, 1.1, BONE);
}
function arm(ctx, sx, sy, hx, hy, bend, w, col) {
  const mx = (sx + hx) / 2 + bend[0], my = (sy + hy) / 2 + bend[1];
  bone(ctx, sx, sy, mx, my, w, col);
  bone(ctx, mx, my, hx, hy, w * 0.9, col);
  circle(ctx, hx, hy, 1.1, col, 0.7);
  return [mx, my];
}

function spear(ctx, hx, hy, ang, back, fwd) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  aLimb(ctx, -back, 0, fwd - 4, 0, 1.1, '#5b4430');
  seg(ctx, -1.8, 0, 1.8, 0, 1.9, '#3a2a1c', 'butt');
  const head = [fwd - 5, -1.6, fwd + 1, -1.3, fwd + 4.4, 0, fwd + 1, 1.3, fwd - 5, 1.6];
  aFill(ctx, head, RUST_L, 1);
  seg(ctx, fwd - 4.4, 0, fwd + 2.6, 0, 0.5, A_INK, 'butt');
  ctx.restore();
}
/** Point along a rotated shaft, in the caller's space. */
function along(hx, hy, ang, d) { return [hx + Math.cos(ang) * d, hy + Math.sin(ang) * d]; }
function pennon(ctx, x, y, time, seed, len = 11) {
  const w1 = Math.sin(time * 6 + seed) * 1.4, w2 = Math.sin(time * 6 + seed - 1.2) * 2;
  const f = [x, y, x - len * 0.55, y + 0.6 + w1 * 0.4, x - len, y + w2, x - len * 0.72, y + 2.8 + w1 * 0.3, x - len * 0.95, y + 5.6 + w2, x - len * 0.4, y + 4.6 + w1 * 0.3, x, y + 4.6];
  aFill(ctx, f, SABLE, 0.9);
  aHatch(ctx, f, 99, 1.4, 0.35);
  seg(ctx, x - 1, y + 2.3, x - len * 0.55, y + 2.5 + w1 * 0.4, 0.8, `rgba(${GLOW}, 0.85)`, 'butt');
}

function boneShield(ctx, x, y, r, v) {
  ctx.save();
  ctx.translate(x, y);
  const rim = [], inner = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const bite = i === 1 ? 0.68 : i === 2 ? 0.86 : 1; // a chunk hacked out of the top edge
    rim.push(Math.cos(a) * r * 0.78 * bite, Math.sin(a) * r * bite);
    inner.push(Math.cos(a) * r * 0.6 * bite, Math.sin(a) * r * 0.8 * bite);
  }
  aFill(ctx, rim, IRON_D, 1.5);
  aFill(ctx, inner, WOOD, 0.8);
  if (v === 2) {
    ctx.strokeStyle = `rgba(${GLOW}, 0.8)`; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.36, r * 0.5, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.5); ctx.moveTo(-r * 0.3, -r * 0.1); ctx.lineTo(r * 0.3, -r * 0.1); ctx.stroke();
  } else {
    // a faded painted skull
    circle(ctx, 0, -r * 0.16, r * 0.3, BONE_D, 0.5);
    aFill(ctx, [-r * 0.16, r * 0.08, r * 0.16, r * 0.08, r * 0.12, r * 0.3, -r * 0.12, r * 0.3], BONE_D, 0.4);
    ctx.fillStyle = A_INK;
    ctx.fillRect(-r * 0.17, -r * 0.2, r * 0.12, r * 0.12); ctx.fillRect(r * 0.05, -r * 0.2, r * 0.12, r * 0.12);
  }
  aHatch(ctx, rim, -r * 0.15, 1.4, 0.45);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.7)'; ctx.lineWidth = 0.7; ctx.beginPath();
  ctx.moveTo(r * 0.2, -r * 0.7); ctx.lineTo(r * 0.05, -r * 0.3); ctx.lineTo(r * 0.22, r * 0.05); ctx.stroke(); // crack
  circle(ctx, r * 0.1, r * 0.08, r * 0.14, IRON, 0.6);
  ctx.restore();
}

function blackBow(ctx, x, y, drawAmt, bh, twang = 0) {
  ctx.save();
  ctx.translate(x, y);
  const flex = drawAmt * 2.4, pullX = -3.5 - drawAmt * 6.5 + twang;
  seg(ctx, 2 - flex, -bh / 2, pullX, 0, 0.7, '#cfd8c8');
  seg(ctx, pullX, 0, 2 - flex, bh / 2, 0.7, '#cfd8c8');
  inkCurve(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(2 - flex, -bh / 2);
    ctx.quadraticCurveTo(8.5 - flex * 0.5, 0, 2 - flex, bh / 2);
  }, 1.6, '#2e2620');
  circle(ctx, 2 - flex, -bh / 2, 1, BONE, 0.6); // bone nocks
  circle(ctx, 2 - flex, bh / 2, 1, BONE, 0.6);
  if (drawAmt > 0.12) {
    seg(ctx, pullX, 0, pullX + 15, 0, 1.2, A_INK, 'butt');
    aFill(ctx, [pullX - 0.6, -1.6, pullX + 2.4, -0.4, pullX + 2.4, 0.4, pullX - 0.6, 1.6], '#9fd9b4', 0.5);
    glow(ctx, pullX + 16, 0, 1.1, 0.6 + drawAmt * 0.4);
    aFill(ctx, [pullX + 14, -1.7, pullX + 18.5, 0, pullX + 14, 1.7], '#b9f5cf', 0.7);
  }
  ctx.restore();
}
function quiver(ctx, y) {
  ctx.save();
  ctx.translate(-5, y - 10);
  ctx.rotate(-0.42);
  for (const fx of [-1.4, 0.2, 1.6]) {
    seg(ctx, fx, -5, fx, -8, 0.6, '#3a2a1c');
    aFill(ctx, [fx - 0.9, -7, fx + 0.9, -7, fx + 0.7, -9.6, fx - 0.7, -9.6], '#9fd9b4', 0.5);
  }
  const q = [-2.5, -5, 2.5, -5, 2.2, 4, -2.2, 4];
  aFill(ctx, q, RAG_D, 1.2);
  aHatch(ctx, q, 0.4, 1.3, 0.5);
  seg(ctx, -2.4, -2.6, 2.4, -2.6, 0.9, RUST_L, 'butt');
  ctx.restore();
}

// ---------------------------------------------------------------- 1. SKELETON SPEARMAN
// A phalanx of the restless dead: rusted helm, notched round shield, a mail skirt rotted to
// rags, a long spear. Marches with a stiff rattling gait; idles chattering its jaw.
function skeletonSpearman(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, state } = k;
  const v = ((seed % 3) + 3) % 3;
  if (state === 'death') { skelCrumble(ctx, k, 'spear', v); return; }
  const idle = state === 'idle';
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  // marching: the bob snaps (no muscle to soften it) and the joints shiver
  const bob = isWalk ? -Math.pow(Math.abs(Math.cos(phase * TAU)), 0.5) * 1.6 : Math.sin(time * 1.6 + seed) * 0.3;
  const rattle = isWalk ? Math.sin(phase * TAU * 6) * 0.35 : 0;
  const jab = spearJab(isAtk, phase);
  const chatter = idle ? Math.pow(Math.max(0, Math.sin(time * 1.3 + seed)), 8) * Math.abs(Math.sin(time * 30)) * 0.45 : 0;
  const tilt = idle ? Math.sin(time * 0.8 + seed) * 0.14 : rattle * 0.12;

  skelLegs(ctx, stride, bob);
  // back arm + spear: sloped while marching, upright at rest, levelled to strike
  let hx, hy, ang, back;
  if (isAtk) { hx = 1 + jab; hy = -17 + bob; ang = -0.08; back = 10; }
  else if (isWalk) { hx = 1.2 + stride * 0.6; hy = -15.5 + bob; ang = -1.15 + rattle * 0.05; back = 9; }
  else { hx = 2.4; hy = -14 + bob; ang = -1.42; back = 13.8; }
  arm(ctx, -0.6, -23 + bob, hx, hy, [-1.8, 1], 1.2, BONE_S);
  spear(ctx, hx, hy, ang, back, 20);
  if (v === 2) { const [px, py] = along(hx, hy, ang, 14); pennon(ctx, px, py, time, seed); }
  ragSkirt(ctx, bob, IRON_D, true, rattle * 3);
  skelTorso(ctx, bob + rattle * 0.3);
  bone(ctx, 0.4, -24.4 + bob, 1, -26.2 + bob, 1, BONE_D);
  const jaw = 0.1 + chatter + (isAtk && phase > 0.3 && phase < 0.55 ? 0.35 : 0);
  skull(ctx, 1.6 + Math.max(0, jab) * 0.12, -28.4 + bob + rattle * 0.4, 3.6,
    { jaw, rot: tilt, helm: ['sallet', 'crest', 'horned'][v] });
  // front arm behind the shield; the shield braces forward on the thrust, sags at rest
  const brace = isAtk ? 0.8 + Math.max(0, jab) * 0.12 : 0;
  arm(ctx, 1.4, -23 + bob, 5 + brace, -18.4 + bob + (idle ? 1.4 : 0), [-0.4, 1.4], 1.2, BONE);
  boneShield(ctx, 6.4 + brace, -17.2 + bob + (idle ? 1.4 : 0) + rattle * 0.3, 7, v);
}

// ---------------------------------------------------------------- 3. BARROW BOWMAN
// Hooded skeleton archer (or bare skull and a rusted circlet), black bow with bone nocks,
// arrows that burn with grave-light. The loosed arrow leaves a green streak.
function skeletonArcher(ctx, k) {
  const { isWalk, isAtk, phase, time, seed, state } = k;
  const v = ((seed % 2) + 2) % 2;
  if (state === 'death') { skelCrumble(ctx, k, 'bow', v); return; }
  const idle = state === 'idle';
  const stride = isWalk ? Math.sin(phase * TAU) : 0;
  const bob = isWalk ? -Math.pow(Math.abs(Math.cos(phase * TAU)), 0.5) * 1.5 : Math.sin(time * 1.6 + seed) * 0.3;
  const rattle = isWalk ? Math.sin(phase * TAU * 6) * 0.3 : 0;
  const drawAmt = bowDraw(isAtk, phase);
  const twang = isAtk && phase > 0.62 && phase < 0.88 ? Math.sin((phase - 0.62) * 140) * (1 - (phase - 0.62) / 0.26) * 1.6 : 0;
  const tilt = idle ? Math.sin(time * 0.8 + seed) * 0.12 : rattle * 0.1;
  const flut = Math.sin(time * 5 + phase * 6) * (isWalk ? 2 : 1);

  // cloak hanging from the shoulders, behind everything
  const cloak = [-1.5, -24.5 + bob, -6.6, -21 + bob, -9 + flut * 0.3, -12 + bob, -7.2, -13.4 + bob, -8 + flut * 0.5, -9.6 + bob,
    -5.6, -11.6 + bob, -4.4, -9.2 + bob, -2.4, -14 + bob];
  aFill(ctx, cloak, v ? RAG_D : SHROUD, 1.2);
  aHatch(ctx, cloak, 9, 1.4, 0.5);
  quiver(ctx, bob - 2);
  skelLegs(ctx, stride, bob);
  const bowX = 7.2, bowY = -19.5 + bob;
  const pullX = bowX - 3.5 - drawAmt * 6.5 + twang;
  arm(ctx, -0.6, -23 + bob, drawAmt > 0.05 ? pullX : 0.6, drawAmt > 0.05 ? bowY : -15.5 + bob, [-1.6, 0.8], 1.2, BONE_S);
  ragSkirt(ctx, bob, v ? RAG : RAG_D, false, rattle * 3);
  skelTorso(ctx, bob + rattle * 0.3);
  bone(ctx, 0.4, -24.4 + bob, 1, -26.2 + bob, 1, BONE_D);
  skull(ctx, 1.6, -28.4 + bob + rattle * 0.4, 3.6, { jaw: 0.1, rot: tilt + (drawAmt > 0.4 ? 0.06 : 0), helm: v ? 'circlet' : 'hood' });
  arm(ctx, 1.4, -23 + bob, bowX - 0.8, bowY + (idle ? 2 : 0), [-0.6, 0.6], 1.2, BONE);
  ctx.save();
  if (idle) { ctx.translate(bowX, bowY + 2); ctx.rotate(0.25); ctx.translate(-bowX, -bowY - 2); }
  blackBow(ctx, bowX, bowY + (idle ? 2 : 0), drawAmt, 19, twang);
  ctx.restore();
  // the loosed arrow streaks away
  if (isAtk && phase >= 0.62 && phase < 0.8) {
    const t = (phase - 0.62) / 0.18, x0 = bowX + 8 + t * 22;
    glowStroke(ctx, () => { ctx.beginPath(); ctx.moveTo(x0 - 9, bowY); ctx.lineTo(x0, bowY); }, 0.8, 1 - t);
  }
}

/** Skeleton death: the binding fails, every bone drops into a heap, the skull rolls, the light goes out. */
const SKEL_BONES = [
  [-1.3, -11.5, 0.5, -5.8, 1.5, BONE_S], [0.5, -5.8, -3.4, -1.2, 1.3, BONE_S],
  [1.3, -11.5, 2.9, -5.8, 1.5, BONE], [2.9, -5.8, 3.4, -1.2, 1.3, BONE],
  [-2.4, -12.2, 2.4, -12.2, 2, BONE_D],
  [0, -12.5, 0.4, -24.6, 1.3, BONE_D],
  [0.3, -23.4, 4.6, -22.2, 0.9, BONE], [0.3, -21.6, 4.1, -20.4, 0.9, BONE], [0.3, -19.9, 3.7, -18.7, 0.9, BONE], [0.3, -18.1, 3.2, -17.1, 0.9, BONE],
  [-0.6, -23, -2.4, -18.6, 1.2, BONE_S], [-2.4, -18.6, 0.6, -15.6, 1.1, BONE_S],
  [1.4, -23, 3.2, -19.6, 1.2, BONE], [3.2, -19.6, 5, -18.4, 1.1, BONE],
  [-1.2, -24, 2.6, -23.6, 1.1, BONE],
];
function skelCrumble(ctx, k, kind, v) {
  const p = clamp01(k.phase);
  const jolt = keys(p, [[0, 0], [0.08, 1], [0.2, 0]]);
  ctx.save();
  ctx.translate(-jolt * 1.6, 0);
  // the rags settle first, under everything
  const fr = easeInCubic(clamp01((p - 0.1) / 0.3));
  ctx.save();
  ctx.translate(0, -1); ctx.scale(1 + fr * 0.5, 1 - fr * 0.75); ctx.translate(0, 1);
  ragSkirt(ctx, 0, kind === 'spear' ? IRON_D : (v ? RAG : RAG_D), kind === 'spear');
  ctx.restore();
  // the weapon falls flat
  const fw = easeInCubic(clamp01((p - 0.12) / 0.3)), bw = Math.sin(clamp01((p - 0.42) / 0.12) * Math.PI) * 1.4;
  if (kind === 'spear') {
    spear(ctx, 1.5 + (-2 - 1.5) * fw, -15 + (-1.4 + 15) * fw - bw, -1.15 + (0.03 + 1.15) * fw, 9, 20);
  } else {
    ctx.save();
    ctx.translate(7 + (10 - 7) * fw, -19.5 + (-2 + 19.5) * fw - bw);
    ctx.rotate(fw * 1.5); ctx.scale(1, 1 - fw * 0.35);
    blackBow(ctx, 0, 0, 0, 19);
    ctx.restore();
  }
  // bones: the joints let go roughly bottom-up, each falls with gravity and a small bounce
  SKEL_BONES.forEach((b, i) => {
    const start = 0.1 + (i % 5) * 0.022 + (b[1] < -18 ? 0.07 : 0);
    const f = easeInCubic(clamp01((p - start) / 0.26));
    const land = clamp01((p - start - 0.26) / 0.12);
    const bounce = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 1.3 : 0;
    const mx0 = (b[0] + b[2]) / 2, my0 = (b[1] + b[3]) / 2;
    const len = Math.hypot(b[2] - b[0], b[3] - b[1]), a0 = Math.atan2(b[3] - b[1], b[2] - b[0]);
    const mx1 = -6 + ((i * 5.3) % 14), my1 = -0.9 - (i % 3) * 0.8;
    let a1 = (((i * 1.7) % 3) - 1.5) * 0.35;
    a1 += Math.round((a0 - a1) / Math.PI) * Math.PI;
    const mx = mx0 + (mx1 - mx0) * f, my = my0 + (my1 - my0) * f - bounce, a = a0 + (a1 - a0) * f;
    const hx = Math.cos(a) * len / 2, hy = Math.sin(a) * len / 2;
    bone(ctx, mx - hx, my - hy, mx + hx, my + hy, b[4], b[5]);
  });
  if (kind === 'spear') {
    const fs = easeInCubic(clamp01((p - 0.16) / 0.26));
    ctx.save();
    ctx.translate(6.4 + (5 - 6.4) * fs, -17.2 + (-2.4 + 17.2) * fs);
    ctx.rotate(fs * 0.25); ctx.scale(1, 1 - fs * 0.62);
    boneShield(ctx, 0, 0, 7, v);
    ctx.restore();
  }
  // the skull drops last, bounces once and rolls forward; its light gutters out
  const fall = easeInCubic(clamp01((p - 0.2) / 0.28));
  const roll = easeOutCubic(clamp01((p - 0.48) / 0.26));
  const hop = Math.sin(clamp01((p - 0.48) / 0.1) * Math.PI) * 2.4;
  const sx = 1.6 + (8 - 1.6) * fall + roll * 4, sy = -28.4 + (-3.4 + 28.4) * fall - hop;
  const eye = 1 - clamp01((p - 0.58) / 0.26);
  skull(ctx, sx, sy, 3.6, { jaw: 0.1 + fall * 0.3, rot: fall * 0.4 + roll * 1.7, eye,
    helm: kind === 'spear' ? ['sallet', 'crest', 'horned'][v] : (v ? 'circlet' : 'hood') });
  if (p > 0.58 && p < 0.98) {
    const t = (p - 0.58) / 0.4;
    ctx.fillStyle = `rgba(${GLOW}, ${(0.35 * (1 - t)).toFixed(3)})`;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx + Math.sin(t * 5 + i * 2) * 2, sy - 3 - t * 14 - i * 3, 1.2 + t * 2, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 2. PLAGUE ZOMBIE
// Hunched rotting peasants in grave-rags with crude weapons (rusty cleaver, nail club, or
// nothing but grasping hands). A dragging limp, a lolling head, a cloud of flies.
function zombieHead(ctx, x, y, r, skin, jaw, rot, eyeA) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  // hanging jaw first, the dark of the mouth between
  ctx.save();
  ctx.translate(-r * 0.1, r * 0.42);
  ctx.rotate(jaw);
  aFill(ctx, [-r * 0.25, -r * 0.05, r * 0.95, -r * 0.02, r * 0.85, r * 0.55, r * 0.05, r * 0.62], ROT_D, 1.1);
  ctx.strokeStyle = BONE_D; ctx.lineWidth = 0.6; ctx.beginPath();
  for (const tx of [0.35, 0.6, 0.78]) { ctx.moveTo(r * tx, -r * 0.02); ctx.lineTo(r * tx, -r * 0.2); }
  ctx.stroke();
  ctx.restore();
  aFill(ctx, [-r * 0.1, r * 0.25, r * 0.95, r * 0.32, r * 0.9, r * 0.55, -r * 0.05, r * 0.6], '#2a1712', 0.6);
  const head = [-r * 0.9, -r * 0.3, -r * 0.6, -r * 0.95, r * 0.3, -r * 1.05, r * 0.85, -r * 0.6, r * 1.0, -r * 0.1,
    r * 1.2, r * 0.18, r * 0.95, r * 0.3, r * 0.2, r * 0.36, -r * 0.6, r * 0.6];
  aFill(ctx, head, skin, 1.4);
  aHatch(ctx, head, -r * 0.2, 1.3, 0.55);
  // torn ear, scalp gash, lank hair
  aFill(ctx, [-r * 0.35, -r * 0.25, -r * 0.05, -r * 0.4, 0, r * 0.1, -r * 0.3, r * 0.2], ROT_D, 0.8);
  seg(ctx, -r * 0.1, -r * 0.92, r * 0.55, -r * 0.7, 1, '#5a2a20', 'butt');
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const hx = -r * (0.2 + i * 0.22); ctx.moveTo(hx, -r * 0.9); ctx.quadraticCurveTo(hx - r * 0.4, -r * 0.4, hx - r * 0.3, r * (0.2 + i * 0.12)); }
  ctx.stroke();
  // sunken socket and a dim, sick light
  trace(ctx, [r * 0.3, -r * 0.42, r * 0.75, -r * 0.45, r * 0.78, -r * 0.12, r * 0.35, -r * 0.08]);
  ctx.fillStyle = VOID; ctx.fill();
  glow(ctx, r * 0.55, -r * 0.26, r * 0.11, eyeA);
  ctx.restore();
}
function plagueZombie(ctx, k) {
  const { isWalk, isAtk, phase: p, time, seed, state } = k;
  const v = ((seed % 3) + 3) % 3;
  const idle = state === 'idle';
  const skin = ['#8d9a72', '#9a9d80', '#86936b'][v];
  const shirt = ['#6b5b45', '#5c5a4a', '#6e4f3c'][v];
  // the good leg steps; the bad one drags behind, toes scraping
  const s = isWalk ? Math.sin(p * TAU) : 0;
  const bob = isWalk ? -Math.max(0, s) * 1.8 + Math.max(0, -s) * 0.6 : Math.sin(time * 1.1 + seed) * 0.4;
  const lurch = isWalk ? s * 0.12 : idle ? Math.sin(time * 0.9 + seed) * 0.06 : 0;
  let lean = 0.28 + lurch, jaw = 0.35 + (idle ? Math.sin(time * 1.7 + seed) * 0.08 : 0), reach = 0;
  let ca = isWalk ? 0.75 + s * 0.25 : 0.7 + Math.sin(time * 1.2 + seed) * 0.08, slash = 0;
  if (isAtk) {
    if (v === 2) {
      // lunge and bite: both hands grab, the head snaps forward
      lean = 0.28 + keys(p, [[0, 0], [0.3, -0.12], [0.52, 0.32], [0.75, 0.2], [1, 0]]);
      reach = keys(p, [[0, 0], [0.3, -2], [0.52, 4], [1, 0]]);
      jaw = keys(p, [[0, 0.35], [0.4, 0.8], [0.55, 0.05], [0.7, 0.15], [1, 0.35]]);
      ca = 0.2 + reach * 0.05;
    } else {
      const c = swingCurve(p, 0.48, 0.7, -2.5, 0.75);
      ca = c.a; slash = c.slash;
      lean = 0.28 + keys(p, [[0, 0], [0.3, -0.1], [0.55, 0.2], [1, 0]]);
      jaw = keys(p, [[0, 0.35], [0.45, 0.7], [0.6, 0.4], [1, 0.35]]);
    }
  }
  // legs (not hunched): the good leg in front, the dragging leg behind
  {
    const lift = isWalk ? Math.max(0, Math.cos(p * TAU)) * 2.2 : 0;
    const fx = 2.8 + s * 3.4, fy = -lift;
    const hx = 1.2, hy = -11 + bob;
    aLimb(ctx, -1, hy, -2.6 - s * 1, -5.4, 2.4, RAG_D);
    aLimb(ctx, -2.6 - s * 1, -5.4, -4.4 - s * 1.4, -1.4, 1.9, skin);
    aFill(ctx, [-6 - s * 1.4, -0.2, -2.6 - s * 1.4, 0, -3.4 - s * 1.4, -2.2, -5.6 - s * 1.4, -1.6], ROT_D, 1);
    if (isWalk && s < -0.3) { ctx.strokeStyle = 'rgba(90, 70, 44, 0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-7 - s * 1.4, 0.4); ctx.lineTo(-10, 0.6); ctx.stroke(); }
    const kx = (hx + fx) / 2 + 1.6, ky = (hy + fy) / 2;
    aLimb(ctx, hx, hy, kx, ky, 2.6, shirt === '#5c5a4a' ? RAG : RAG_D);
    aLimb(ctx, kx, ky, fx, fy - 1.4, 2, skin);
    aFill(ctx, [fx - 1.8, fy, fx + 3.4, fy, fx + 2.4, fy - 2, fx - 1, fy - 2.4], ROT_D, 1);
  }
  ctx.save();
  ctx.translate(0, -11 + bob);
  ctx.rotate(lean);
  ctx.translate(reach * 0.3, 11);
  // back arm with its weapon (or a second grasping hand), behind the body
  ctx.save();
  ctx.translate(-1.2, -21.5);
  ctx.rotate(ca);
  aSlash(ctx, 15, -1.0, 0.6, slash);
  aLimb(ctx, 0, 0, 5.2, 0, 2.2, RAG_D);
  aLimb(ctx, 5.2, 0, 10, 0.6, 1.7, skin);
  if (v === 0) {
    aLimb(ctx, 9.4, 0.6, 12.6, 0.6, 1.2, '#4a3520');
    const blade = [12.2, -1.6, 19.4, -2.2, 19.8, 4.6, 12.4, 4.2];
    aFill(ctx, blade, RUST_L, 1.2);
    aHatch(ctx, blade, 15.5, 1.2, 0.5);
    ctx.fillStyle = 'rgba(60, 26, 16, 0.7)'; ctx.fillRect(16, 2, 2.6, 1.6);
    circle(ctx, 13.6, -0.4, 0.6, VOID, 0);
  } else if (v === 1) {
    const club = [9.2, -0.4, 19.6, -2.4, 20.4, 2.8, 9.4, 1.4];
    aFill(ctx, club, '#6b4a2c', 1.2);
    aHatch(ctx, club, 14, 1.3, 0.5);
    ctx.strokeStyle = IRON_L; ctx.lineWidth = 0.8; ctx.beginPath();
    for (const [nx, ny] of [[15, -1.6], [17.6, -2.2], [16.4, 2.8], [19, 2.6]]) { ctx.moveTo(nx, ny); ctx.lineTo(nx + 0.6, ny + (ny < 0 ? -1.6 : 1.6)); }
    ctx.stroke();
  } else {
    ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.beginPath();
    for (const d of [-0.9, 0, 0.9]) { ctx.moveTo(10, 0.6 + d * 0.6); ctx.lineTo(12.4, 0.6 + d * 1.4); }
    ctx.stroke();
  }
  ctx.restore();
  // rag shirt, a rotten hole showing ribs, dark stains
  const torso = [-5, -22.5, 4, -23.4, 5.6, -20, 5, -14, 5.4, -11.2, 3.4, -12.2, 2, -10.4, 0.4, -12, -1.6, -10.6, -3, -12.2, -5, -11, -5.6, -16];
  aFill(ctx, torso, shirt, 1.6);
  aHatch(ctx, torso, -1.8, 1.5, 0.55);
  const hole = [1.2, -19.4, 4.6, -19, 4.8, -15.2, 1.6, -15.6];
  aFill(ctx, hole, '#3a2418', 0.9);
  ctx.strokeStyle = BONE_D; ctx.lineWidth = 0.8; ctx.beginPath();
  for (const ry of [-18.4, -17, -15.8]) { ctx.moveTo(1.8, ry); ctx.quadraticCurveTo(3.4, ry - 0.8, 4.4, ry + 0.4); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(52, 30, 20, 0.55)';
  ctx.beginPath(); ctx.ellipse(-2.4, -16, 1.6, 2.4, 0.3, 0, TAU); ctx.fill();
  aFill(ctx, [-5.2, -14, 5.2, -14, 5.2, -12.6, -5.2, -12.6], '#3a2a1c', 0.8); // rope belt
  // neck and the lolling head
  aLimb(ctx, 1.5, -22.6, 4, -24.6, 2.2, skin);
  const loll = idle ? Math.sin(time * 0.7 + seed) * 0.3 : isWalk ? lurch * 1.6 : 0.1;
  zombieHead(ctx, 5.4 + reach * 0.2, -26.6, 3.8, skin, jaw, loll, 0.55);
  // front arm, reaching
  const grab = isWalk ? Math.sin(p * TAU + 1) * 0.12 : idle ? Math.sin(time * 1.4 + seed) * 0.1 : 0;
  ctx.save();
  ctx.translate(2.8, -21.5);
  ctx.rotate(-0.35 + grab - (v === 2 && isAtk ? 0.2 : 0) + (isAtk && v !== 2 ? 0.3 : 0));
  aLimb(ctx, 0, 0, 5, 0.4, 2.3, shirt);
  aLimb(ctx, 5, 0.4, 10.6 + (v === 2 ? reach : 0), 0.8, 1.8, skin);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.9; ctx.beginPath();
  const hx = 10.6 + (v === 2 ? reach : 0);
  for (const d of [-1, 0, 1]) { ctx.moveTo(hx, 0.8 + d * 0.6); ctx.lineTo(hx + 2.4, 0.8 + d * 1.3 + 0.6); }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  // flies, and a string of green drool now and then
  ctx.fillStyle = A_INK;
  for (let i = 0; i < 3; i++) {
    const fx = 5 + Math.cos(time * 9 + i * 2.1) * 6, fy = -31 + Math.sin(time * 13 + i * 1.3) * 3.4;
    ctx.fillRect(fx - 0.5, fy - 0.5, 1, 1);
    ctx.fillStyle = 'rgba(23, 17, 10, 0.4)'; ctx.fillRect(fx - 1.3, fy - 1, 0.8, 0.5); ctx.fillRect(fx + 0.5, fy - 1, 0.8, 0.5);
    ctx.fillStyle = A_INK;
  }
  const dr = (time * 0.6 + seed * 0.37) % 1;
  if (dr < 0.4) {
    const t = dr / 0.4;
    ctx.fillStyle = `rgba(${GLOW}, ${(0.7 * (1 - t)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(8.4, -21 + t * 12, 0.7, 0, TAU); ctx.fill();
  }
}

// ---------------------------------------------------------------- 4. DREAD RIDER
// A knight in black plate on a skeletal warhorse: tattered barding, an iron champfron,
// green-lit eyes in helm and horse skull, a lance with a black pennon, a grave-lantern
// swinging from the saddle. Canters with a heavy bound; charges with a couched lance.
function horseLeg(ctx, hx, hy, swing, lift, hind, col) {
  const L1 = 6.8, L2 = 7.2;
  const a1 = Math.PI / 2 - swing + (hind ? 0.32 : -0.08);
  const kx = hx + Math.cos(a1) * L1, ky = hy + Math.sin(a1) * L1;
  const a2 = hind ? Math.PI / 2 - swing - 0.3 + lift * 0.4 : a1 + 0.12 + lift * 1.25;
  let fx = kx + Math.cos(a2) * L2, fy = ky + Math.sin(a2) * L2;
  if (fy > 0) fy = 0;
  bone(ctx, hx, hy, kx, ky, 1.8, col);
  bone(ctx, kx, ky, fx, fy - 1.2, 1.4, col);
  aFill(ctx, [fx - 1.6, fy, fx + 2.2, fy, fx + 1.6, fy - 2, fx - 1.2, fy - 2], SABLE_L, 1);
}
function dreadRider(ctx, k) {
  const { isWalk, isAtk, phase: p, time, seed, state } = k;
  const v = ((seed % 2) + 2) % 2;
  const dead = state === 'death', idle = state === 'idle';
  let lift = 0, pitch = 0, lunge = 0, rear = 0, jaw = 0.06, lAng = -0.95, thrust = 0, headRot = 0.1;
  if (isWalk) {
    lift = -Math.max(0, Math.sin(p * TAU)) * 2.6;
    pitch = Math.sin(p * TAU + 1.2) * 0.06;
    lAng = -0.62 + Math.sin(p * TAU) * 0.04;
    headRot = 0.12 + Math.sin(p * TAU + 0.6) * 0.12;
  } else if (isAtk) {
    rear = keys(p, [[0, 0], [0.3, -0.1], [0.52, 0.05], [0.72, 0.02], [1, 0]]);
    lunge = keys(p, [[0, 0], [0.3, -2], [0.55, 5], [0.75, 3], [1, 0]]);
    lAng = keys(p, [[0, -0.3], [0.3, -0.36], [0.52, 0.06], [0.76, 0.04], [1, -0.3]]);
    thrust = keys(p, [[0, 0], [0.3, -3], [0.55, 4], [0.8, 1.5], [1, 0]]);
    jaw = keys(p, [[0, 0.06], [0.28, 0.6], [0.5, 0.05], [1, 0.06]]);
    headRot = keys(p, [[0, 0.1], [0.3, -0.2], [0.55, 0.22], [1, 0.1]]);
  } else if (idle) {
    headRot = 0.16 + Math.sin(time * 1.7 + seed) * 0.06;
  }
  // idle: the horse paws the ground with the near foreleg
  const pawT = idle ? (time * 0.55 + seed * 0.3) % 1 : 1;
  const paw = pawT < 0.35 ? Math.sin((pawT / 0.35) * Math.PI) : 0;
  // death: legs fold, the body drops onto them, the rider topples back off the saddle
  const drop = dead ? keys(p, [[0, 0], [0.2, 2], [0.5, 8.5], [0.6, 7.6], [1, 8.4]]) : 0;
  const roll = dead ? keys(p, [[0, 0], [0.2, -0.1], [0.5, 0.08], [1, 0.06]]) : 0;
  const fold = dead ? keys(p, [[0, 0], [0.5, 1], [1, 1]]) : 0;
  if (dead) { jaw = keys(p, [[0, 0.06], [0.2, 0.7], [0.6, 0.3], [1, 0.35]]); headRot = keys(p, [[0, 0.1], [0.3, -0.25], [0.6, 0.55], [1, 0.6]]); }
  const eyeA = dead ? 1 - clamp01((p - 0.55) / 0.3) : 0.85 + Math.sin(time * 3 + seed) * 0.15;

  const legSwing = (off) => (isWalk ? Math.sin((p + off) * TAU) * 0.55 : 0);
  const legLift = (off) => (isWalk ? Math.max(0, Math.cos((p + off) * TAU)) : 0);

  ctx.save();
  ctx.translate(-10, 0); ctx.rotate(rear); ctx.translate(10, 0); // rear up about the hind hooves
  ctx.translate(lunge, lift + drop);
  ctx.rotate(pitch + roll);
  // far legs, tail
  horseLeg(ctx, 8.5, -13.5, legSwing(0.1) - fold * 1.2, legLift(0.1) + fold, false, BONE_S);
  horseLeg(ctx, -10, -14, legSwing(0.6) + fold * 0.9, legLift(0.6), true, BONE_S);
  const tw = Math.sin(time * 4 + seed) * 1.2 + (isWalk ? Math.sin(p * TAU) * 1.5 : 0);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < 4; i++) { ctx.moveTo(-14, -20 + i * 0.6); ctx.quadraticCurveTo(-19 + tw, -16 + i, -18 + tw * 1.4 - i * 0.8, -9 + i * 0.8); }
  ctx.stroke(); ctx.lineCap = 'butt';
  // exposed ribcage under the saddle-cloth
  const barrel = [-13, -21.5, 10, -22.5, 12, -16, 7, -11.6, -9, -11.8, -13.6, -15];
  aFill(ctx, barrel, '#2a2420', 1.3);
  for (let i = 0; i < 6; i++) {
    const rx = -6.5 + i * 2.2;
    inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(rx, -21.6); ctx.quadraticCurveTo(rx + 1.8, -17, rx + 0.4, -12.2); }, 0.9, i % 2 ? BONE_D : BONE);
  }
  bone(ctx, -13, -21.4, 10.6, -22.2, 1.6, BONE_D);
  // barding: crupper over the haunches, peytral over the chest, ragged hems and a green trim
  const hem = (x0, x1, y, n) => { const out = []; for (let i = 0; i <= n; i++) { const x = x1 - (x1 - x0) * (i / n); out.push(x, y + (i % 2 ? -1.6 : 0) + Math.sin(time * 5 + i + seed) * 0.4); } return out; };
  const crupper = [-15, -20.5, -4.6, -22.6, -3.6, -12.4, ...hem(-15.6, -4, -10.8, 6)];
  aFill(ctx, crupper, SABLE, 1.3);
  aHatch(ctx, crupper, 99, 1.5, 0.4);
  seg(ctx, -14.6, -13.2, -4, -13.6, 0.8, `rgba(${GLOW}, 0.7)`, 'butt');
  const peyt = [5, -22.6, 11.6, -22.6, 13.8, -18, ...hem(3.8, 13.2, -10.6, 5)];
  aFill(ctx, peyt, SABLE, 1.3);
  aHatch(ctx, peyt, 7, 1.5, 0.45);
  seg(ctx, 4.4, -13.4, 13, -13.6, 0.8, `rgba(${GLOW}, 0.7)`, 'butt');
  // near legs
  horseLeg(ctx, 9.5, -13.2, legSwing(0.0) - 0.75 * paw - fold * 1.3, legLift(0.0) + paw + fold, false, BONE);
  horseLeg(ctx, -8.8, -13.6, legSwing(0.5) + fold * 1.0, legLift(0.5), true, BONE);
  // neck of bare vertebrae, a ragged mane, the armoured horse skull
  const nx = 17.4, ny = -31.6;
  for (let i = 0; i < 5; i++) { const t = i / 4; circle(ctx, 10.6 + (nx - 10.6) * t, -21.2 + (ny + 1.4 + 21.2) * t, 2.1 - t * 0.4, i % 2 ? BONE_D : BONE, 0.9); }
  ctx.strokeStyle = A_INK; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < 5; i++) { const t = i / 4, mx = 10 + (nx - 10) * t, my = -22.4 + (ny + 22.4) * t; ctx.moveTo(mx, my - 1.4); ctx.lineTo(mx - 3 - Math.sin(time * 6 + i) * 0.8, my - 0.4 + i * 0.3); }
  ctx.stroke();
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(headRot);
  ctx.scale(1.22, 1.22);
  ctx.save();
  ctx.translate(1, 2.6); ctx.rotate(jaw);
  aFill(ctx, [0, -0.4, 6, -0.2, 9.4, 0.6, 8.6, 1.8, 2.8, 2, -0.4, 0.8], BONE_D, 1);
  ctx.restore();
  const hs = [-1.5, -1.5, 3, -2.6, 8.5, -1.4, 11.6, 1.4, 11.2, 3, 7, 2.6, 2, 2.8, -1.2, 1.6];
  aFill(ctx, hs, BONE, 1.3);
  aHatch(ctx, hs, 2, 1.2, 0.5);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.5; ctx.beginPath();
  for (let tx = 4.5; tx < 10.5; tx += 1.2) { ctx.moveTo(tx, 2.5); ctx.lineTo(tx, 3.3); }
  ctx.stroke();
  const champ = [-1, -2.2, 3, -3.2, 8.6, -2, 11.2, 0.4, 8, 0.4, 3, -0.4, -0.6, 0.2];
  aFill(ctx, champ, IRON_D, 1.1);
  aHatch(ctx, champ, 4, 1.2, 0.5);
  aFill(ctx, [3, -3, 4.6, -3.1, 6.6, -7.2], IRON_L, 0.8); // brow spike
  aFill(ctx, [-0.6, -2, 0.8, -2.4, 0.4, -4.6], IRON_D, 0.8); // ear guard
  trace(ctx, [2.2, -0.9, 4.6, -1.1, 4.4, 0.6, 2.4, 0.6]); ctx.fillStyle = VOID; ctx.fill();
  glow(ctx, 3.4, -0.2, 0.55, eyeA);
  circle(ctx, 10.4, 1.4, 0.5, VOID, 0);
  ctx.restore();
  // the rider
  ctx.save();
  if (dead) {
    const rr = keys(p, [[0, 0], [0.25, -0.2], [0.55, -1.25], [0.65, -1.15], [1, -1.3]]);
    ctx.translate(-2, -22); ctx.rotate(rr); ctx.translate(2 - keys(p, [[0, 0], [0.55, 5], [1, 5]]), 22 + keys(p, [[0, 0], [0.55, 7], [1, 8]]));
  }
  const flowX = isWalk ? 3 : 0;
  const cw = Math.sin(time * 5 + seed) * 1.5;
  const cape = [-3.4, -34.5, -8 - flowX, -31 + cw * 0.4, -16 - flowX * 1.6, -24 + cw, -14.6 - flowX, -21.4 + cw, -16.4 - flowX * 1.2, -18.6 + cw * 0.8,
    -11.2, -20.2, -9, -18, -6, -22.6];
  aFill(ctx, cape, '#1d1d22', 1.3);
  aHatch(ctx, cape, 99, 1.6, 0.35);
  aFill(ctx, [-7, -24.6, 3.4, -25, 4, -22.4, -7.4, -22], LEATHER, 1.1); // saddle
  // grave-lantern swinging from the cantle
  const la = Math.sin(time * 3 + seed) * 0.3 + (isWalk ? Math.sin(p * TAU) * 0.25 : 0);
  const lx = -6.6 + Math.sin(la) * 5, ly = -23 + Math.cos(la) * 5;
  seg(ctx, -6.6, -23, lx, ly - 1.6, 0.7, IRON_D);
  aFill(ctx, [lx - 1.6, ly - 1.8, lx + 1.6, ly - 1.8, lx + 1.3, ly + 2, lx - 1.3, ly + 2], 'rgba(40, 60, 50, 0.9)', 0.9);
  glow(ctx, lx, ly, 0.9, eyeA);
  // near leg in black plate, in the stirrup
  aLimb(ctx, -1.2, -25.6, 3.2, -20.6, 3, SABLE_L);
  aLimb(ctx, 3.2, -20.6, 2.4, -15, 2.4, SABLE);
  aFill(ctx, [0.8, -14.6, 5.2, -14.4, 4.6, -16.6, 1.4, -16.8], SABLE, 1);
  circle(ctx, 3.2, -20.6, 1.2, SABLE_H, 0.7);
  // lance arm (far) and the lance, couched
  const hx = 3.2 + thrust, hy = -29 + (isAtk ? 0 : 0.6);
  aLimb(ctx, -0.4, -33, -2.6, -29.4, 2.4, SABLE_L);
  aLimb(ctx, -2.6, -29.4, hx, hy, 2.2, SABLE_L);
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(lAng);
  aLimb(ctx, -9, 0, 24, 0, 1.4, '#2b2420');
  aFill(ctx, [2.2, -3.2, 6.4, -0.9, 6.4, 0.9, 2.2, 3.2], IRON_D, 1); // vamplate
  aFill(ctx, [22.4, -1.6, 26.6, -0.6, 28.6, 0, 26.6, 0.6, 22.4, 1.6], IRON_L, 1);
  ctx.restore();
  { const [px, py] = along(hx, hy, lAng, 21.5); pennon(ctx, px, py, time, seed + 1, 10); }
  // cuirass, emblem, fauld
  const cuir = [-4.2, -34.6, 3.6, -35, 5, -30, 3.8, -25.4, -3.8, -25.4, -4.8, -30];
  aFill(ctx, cuir, SABLE_L, 1.5);
  aHatch(ctx, cuir, -1.4, 1.4, 0.55);
  seg(ctx, -3.6, -28, 4.4, -28.2, 0.6, A_INK, 'butt');
  circle(ctx, 1.4, -31.4, 1.2, BONE_D, 0.6);
  ctx.fillStyle = A_INK; ctx.fillRect(0.9, -31.8, 0.4, 0.4); ctx.fillRect(1.6, -31.8, 0.4, 0.4);
  aFill(ctx, [-4.2, -25.8, 4.2, -25.8, 5, -23, -4.6, -23], SABLE, 1);
  // reins arm (near), gauntlet on the reins
  const mouthX = nx + (Math.cos(headRot) * 9.5 - Math.sin(headRot) * 3) * 1.22;
  const mouthY = ny + (Math.sin(headRot) * 9.5 + Math.cos(headRot) * 3) * 1.22;
  aLimb(ctx, 1.8, -33, 4.6, -29.6, 2.4, SABLE_L);
  aLimb(ctx, 4.6, -29.6, 7.2, -28.6, 2.2, SABLE_L);
  if (!dead) seg(ctx, 7.2, -28.6, mouthX, mouthY, 0.6, '#3a2a1c', 'butt');
  circle(ctx, 7.4, -28.6, 1.1, SABLE_H, 0.7);
  // pauldron and the great helm with its glowing slit
  aFill(ctx, [0.2, -35.8, 4.8, -35.2, 6.2, -32, 3, -30.8, -0.4, -32.6], SABLE, 1.2);
  aFill(ctx, [2, -35.4, 2.8, -38.2, 3.6, -35.3], IRON_L, 0.7);
  const helm = [-3.6, -35.4, -3.8, -41.6, -1.5, -44, 2.6, -44, 4.4, -41.4, 4.6, -35.8];
  if (v === 1) {
    for (const [ox, c] of [[-1.6, BONE_S], [0, BONE_D]]) {
      const h = [-2 + ox, -42.6, 0 + ox, -43.6, -2.4 + ox, -47.4, -6.4 + ox, -49.4, -4.6 + ox, -47, -3.4 + ox, -44.6];
      aFill(ctx, h, c, 1);
    }
  }
  aFill(ctx, helm, SABLE, 1.5);
  aHatch(ctx, helm, -1, 1.3, 0.6);
  if (v === 0) for (const sx of [-2.2, 0.4, 3]) aFill(ctx, [sx - 1, -43.6, sx, -47.4, sx + 1, -43.6], IRON_D, 0.8);
  aFill(ctx, [1.2, -40.9, 4.5, -40.9, 4.5, -39.6, 1.2, -39.6], VOID, 0.5);
  glow(ctx, 2.6, -40.2, 0.5, eyeA);
  glow(ctx, 3.9, -40.2, 0.45, eyeA);
  ctx.fillStyle = A_INK;
  for (const [bx, by] of [[3, -38], [3.9, -38], [3, -37], [3.9, -37]]) ctx.fillRect(bx, by, 0.5, 0.5);
  ctx.restore();
  // death: the green leaves as smoke
  if (dead && p > 0.5) {
    const t = (p - 0.5) / 0.5;
    ctx.fillStyle = `rgba(${GLOW}, ${(0.3 * (1 - t)).toFixed(3)})`;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-6 + i * 7, -18 - t * 16 - (i % 2) * 4, 1.6 + t * 3, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 5. SHROUD REAPER
// A hooded spirit with no feet: a robe that ends in streaming tatters and grave-mist, two
// green eyes in an empty hood, bone hands on a great scythe whose edge burns green.
function mist(ctx, time, trail, alpha, seed) {
  for (let i = 0; i < 6; i++) {
    const t = (time * 0.35 + i / 6 + seed * 0.13) % 1;
    const x = -2 + Math.sin(i * 2.3) * 5 - trail * t * 14, y = -2.5 - t * 5;
    ctx.fillStyle = `rgba(178, 222, 200, ${(alpha * 0.22 * Math.sin(t * Math.PI)).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(x, y, 3 + t * 4, 1.6 + t * 2, 0, 0, TAU); ctx.fill();
  }
}
function scythe(ctx, px, py, ang, edgeA) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  aLimb(ctx, -10, 0, 22.5, 0, 1.3, '#3a2e24');
  seg(ctx, 6, -1.6, 6, 1.6, 1.2, '#3a2e24'); // the snath's grip peg
  const blade = [21, -1, 23.6, 0.4, 24.8, 5.2, 22.8, 10.8, 18.4, 15.6, 20.4, 9.8, 21.2, 4.8, 20.2, 1.4];
  aFill(ctx, blade, IRON_D, 1.1);
  aHatch(ctx, blade, 99, 1.4, 0.35);
  glowStroke(ctx, () => { ctx.beginPath(); ctx.moveTo(20.2, 1.4); ctx.lineTo(21.2, 4.8); ctx.lineTo(20.4, 9.8); ctx.lineTo(18.4, 15.6); }, 0.7, edgeA);
  aFill(ctx, [20.6, -1.8, 23.6, -1.8, 23.6, 1.6, 20.6, 1.6], RUST, 0.8); // collar
  ctx.restore();
}
function shroudReaper(ctx, k) {
  const { isWalk, isAtk, phase: p, time, seed, state } = k;
  const dead = state === 'death', idle = state === 'idle';
  const H = -5 + Math.sin(time * 2.1 + seed) * 1.2;
  const trail = isWalk ? 1 : 0.15;
  const df = dead ? easeInCubic(clamp01((p - 0.15) / 0.55)) : 0; // collapse
  const fade = dead ? 1 - clamp01((p - 0.2) / 0.6) : 1;
  mist(ctx, time, trail, dead ? 1 + p * 2 : 1, seed);
  let ang = -1.25 + (idle ? Math.sin(time * 1.3 + seed) * 0.06 : 0), slash = 0, grip = 0;
  if (isAtk) {
    const c = swingCurve(p, 0.5, -1.25, -2.35, 0.35);
    ang = c.a; slash = c.slash;
    grip = keys(p, [[0, 0], [0.3, -1.5], [0.58, 2.5], [1, 0]]);
  }
  const lean = isWalk ? 0.14 : 0;
  const shriek = dead ? keys(p, [[0, 0], [0.1, 1], [0.25, 0.6], [0.6, 0]]) : 0;
  // the scythe drops when the spirit goes
  if (dead) {
    const fs = easeInCubic(clamp01((p - 0.1) / 0.32)), bs = Math.sin(clamp01((p - 0.42) / 0.12) * Math.PI) * 1.4;
    ctx.save();
    ctx.translate(0, -1);
    ctx.scale(1, 1 - fs * 0.5);
    ctx.translate(0, 1);
    scythe(ctx, 3.5 + (-6 - 3.5) * fs, -24 + H + (-2 - (-24 + H)) * fs - bs, -1.25 + (0.04 + 1.25) * fs, 1 - clamp01((p - 0.3) / 0.4));
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(0, -1); ctx.scale(1 + df * 0.35, 1 - df * 0.85); ctx.translate(0, 1);
  ctx.translate(0, H);
  ctx.translate(0, -20); ctx.rotate(lean - shriek * 0.2); ctx.translate(0, 20);
  // streaming tatters below the robe (semi-transparent, lightly inked)
  for (let i = 0; i < 6; i++) {
    const x = -6 + i * 2.2, len = 9 + (i % 3) * 2.4;
    const sway = -trail * (3 + i * 0.9) + Math.sin(time * 4 + i * 1.7 + seed) * 1.4;
    tatter(ctx, x, -15, len, 2.8, sway, i % 2 ? SHROUD : SHROUD_L, 0.55 + (i % 2) * 0.15);
  }
  // back sleeve
  aFill(ctx, [-3.6, -30.5, 0.8, -29.8, 2.6 + grip * 0.5, -23.4, -1.4 + grip * 0.5, -22.2], SHROUD, 1.1);
  // the robe
  const robe = [-5.5, -36.5, -1, -40.6, 3.5, -39.6, 6.4, -35.5, 6.2, -30, 6.8, -22, 5.2, -14.4, 3, -13.2, 0.6, -15, -2, -13, -4.4, -15, -6.8, -13.6, -7.2, -22, -6.8, -31];
  aFill(ctx, robe, SHROUD, 1.6);
  aHatch(ctx, robe, -1.2, 1.5, 0.55);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); // fold lines
  for (const fx of [-3.6, -0.6, 2.4]) { ctx.moveTo(fx, -30); ctx.quadraticCurveTo(fx + 0.8, -22, fx - 0.4, -15); }
  ctx.stroke();
  // a rusted chain belt with a little hanging bone charm
  ctx.strokeStyle = IRON_D; ctx.lineWidth = 1; ctx.setLineDash([1.2, 0.8]);
  ctx.beginPath(); ctx.moveTo(-6.8, -24); ctx.quadraticCurveTo(0, -21.6, 6.6, -24.4); ctx.stroke(); ctx.setLineDash([]);
  bone(ctx, 1.8, -22.6, 1.4 + Math.sin(time * 3) * 0.6, -19.4, 0.7, BONE_D);
  // the empty hood: darkness and two eyes
  const hood = [-6, -35.8, -3.4, -41.8, 2, -42.6, 6.4, -38.6, 7.6, -33.4, 5.8, -29.6, 2.2, -30.6, 1.8, -36.8];
  aFill(ctx, hood, SHROUD_L, 1.5);
  aHatch(ctx, hood, -1, 1.4, 0.55);
  ctx.save();
  ctx.translate(4.6, -34.2); ctx.rotate(-0.15);
  ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 3.6 + shriek, 0, 0, TAU); ctx.fillStyle = VOID; ctx.fill();
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.restore();
  const blink = idle && ((time * 0.4 + seed * 0.2) % 1) > 0.94 ? 0.25 : 1;
  const eyeA = (dead ? 1 - clamp01((p - 0.55) / 0.3) : 1) * blink;
  ctx.save();
  ctx.globalAlpha /= Math.max(0.05, fade); // the eyes outlast the robe
  glow(ctx, 4.1, -34.8, 0.6, eyeA);
  glow(ctx, 6, -34.6, 0.5, eyeA);
  ctx.restore();
  // scythe and the front sleeve with a bone hand
  if (!dead) {
    if (slash > 0.05) {
      ctx.save();
      ctx.translate(3.5 + grip, -24);
      glowStroke(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 24, ang - 0.9, ang + 0.15); }, 1.2, slash * 0.9);
      aSlash(ctx, 27, ang - 0.9, ang + 0.1, slash);
      ctx.restore();
    }
    scythe(ctx, 3.5 + grip, -24, ang, 0.75 + Math.sin(time * 5 + seed) * 0.2);
  }
  aFill(ctx, [-0.4, -31.4, 4.6, -31.2, 6.2 + grip, -25.6, 2.2 + grip, -23.2, -1, -26], SHROUD_L, 1.2);
  aHatch(ctx, [-0.4, -31.4, 4.6, -31.2, 6.2 + grip, -25.6, 2.2 + grip, -23.2, -1, -26], 1.5, 1.4, 0.5);
  if (!dead) {
    for (const d of [-0.8, 0.8]) bone(ctx, 4.6 + grip, -24.6 + d, 6 + grip + Math.cos(ang) * 0.8, -24 + d + Math.sin(ang) * 0.8, 0.6, BONE);
  }
  ctx.restore();
  // death: mist bursts and the shreds of robe drift up
  if (dead && p > 0.12) {
    const t = clamp01((p - 0.12) / 0.8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI + 0.3;
      tatter(ctx, Math.cos(a) * t * 10, -16 - t * 18 - Math.sin(a) * t * 6, 5, 2, Math.sin(time * 6 + i) * 2, SHROUD_L, (1 - t) * 0.7);
    }
  }
}

// ---------------------------------------------------------------- 6. CHARNEL HULK
// A giant sewn together from many bodies: patchwork hide and stitches, iron bolts in the
// shoulders, an iron jaw-mask, a green spark sealed in a jar in its chest, a rusted butcher's
// cleaver, and a manacle whose broken chain drags behind it.
function chainLine(ctx, pts, link = 1.6) {
  ctx.lineWidth = 0.8;
  let flip = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
    const L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    for (let d = 0; d < L; d += link) {
      const x = ax + Math.cos(a) * d, y = ay + Math.sin(a) * d;
      ctx.beginPath();
      ctx.ellipse(x, y, link * 0.62, flip++ % 2 ? 0.45 : 0.9, a, 0, TAU);
      ctx.strokeStyle = A_INK; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = IRON; ctx.lineWidth = 0.7; ctx.stroke();
    }
  }
}
function charnelHulk(ctx, k) {
  const { isWalk, isAtk, phase: p, time, seed, state } = k;
  const idle = state === 'idle';
  const stride = isWalk ? Math.sin(p * TAU) : 0;
  const bob = isWalk ? -Math.abs(Math.cos(p * TAU)) * 2 : 0;
  const breathe = idle ? Math.sin(time * 1.6 + seed) : 0;
  const sway = isWalk ? Math.sin(p * TAU) * 0.05 : 0;
  let ca = isWalk ? 1.2 + stride * 0.15 : 1.15 + breathe * 0.03, slash = 0;
  if (isAtk) { const c = swingCurve(p, 0.58, 1.15, -2.55, 0.8); ca = c.a; slash = c.slash; }
  const fa = isWalk ? -stride * 0.18 : idle ? Math.sin(time * 0.9 + seed) * 0.05 : (isAtk ? -0.1 : 0);

  // the broken chain drags on the ground behind
  const wrist = [11.4 + Math.sin(fa) * 10, -13.4 + bob];
  const dragX = -15 - (isWalk ? Math.sin(p * TAU + 0.6) * 1.5 : 0);
  chainLine(ctx, [wrist[0], wrist[1] + 1.4, wrist[0] - 1, -2, wrist[0] - 6, -0.8, dragX + 6, -0.6, dragX, -0.4]);
  // legs: stumps wrapped in rags, an iron shackle on the near ankle
  for (const side of [-1, 1]) {
    const fx = side * 5 - side * stride * 4.4;
    const fy = -Math.max(0, side * -stride) * 2.4;
    const c = side < 0 ? FLESH_D : FLESH;
    aLimb(ctx, side * 3.6, -15 + bob, fx + 0.6, fy - 6, 5.2, RAG_D);
    aLimb(ctx, fx + 0.6, fy - 6, fx + 0.4, fy - 2, 4.4, c);
    aFill(ctx, [fx - 3.4, fy, fx + 5, fy, fx + 4.2, fy - 3, fx - 2.8, fy - 3.2], c, 1.3);
    if (side > 0) aFill(ctx, [fx - 2.2, fy - 4.6, fx + 3.4, fy - 4.8, fx + 3.4, fy - 3, fx - 2.2, fy - 2.8], IRON_D, 0.9);
  }
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(sway);
  ctx.translate(0, -16); ctx.scale(1 + breathe * 0.012, 1 + breathe * 0.02); ctx.translate(0, 16);
  // back arm with the cleaver (behind the bulk)
  ctx.save();
  ctx.translate(-4, -36);
  ctx.rotate(ca);
  aSlash(ctx, 34, -1.1, 0.55, slash);
  aLimb(ctx, 0, 0, 8, 0, 4.4, FLESH_D);
  aLimb(ctx, 8, 0, 15, 0.6, 3.8, FLESH_D);
  stitches(ctx, [7.6, -2.2, 8.4, 2.4], 1.2);
  aLimb(ctx, 14.6, 0.6, 19.6, 0.6, 1.8, '#3a2a1c');
  const blade = [19, -2.2, 33.4, -2.6, 34.4, 9.4, 31.6, 8.4, 29.8, 9.8, 27, 8.6, 24.4, 9.6, 19.4, 8.8];
  aFill(ctx, blade, '#8a6a52', 1.5);
  aHatch(ctx, blade, 25, 1.3, 0.5);
  ctx.fillStyle = 'rgba(70, 34, 18, 0.65)';
  ctx.beginPath(); ctx.ellipse(29, 3, 2.6, 1.6, 0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(22.6, 6.4, 1.4, 1, 0, 0, TAU); ctx.fill();
  circle(ctx, 31, 0.2, 1.3, VOID, 0.7); // the hanging hole
  seg(ctx, 19.6, 7.6, 33.4, 7.8, 0.6, '#d0c4b0', 'butt');
  ctx.restore();
  // butcher's apron
  const apron = [-7, -21, 7.6, -21, 8.6, -8.4, 4.4, -7.2, 0, -8.6, -4.6, -7.4, -8, -8.6];
  aFill(ctx, apron, LEATHER, 1.4);
  aHatch(ctx, apron, -2, 1.5, 0.5);
  ctx.fillStyle = 'rgba(70, 30, 18, 0.5)'; ctx.beginPath(); ctx.ellipse(3, -13, 2.4, 3.6, 0.2, 0, TAU); ctx.fill();
  // the hunched patchwork body
  const torso = [-11, -22, -12.4, -32, -8, -41.4, -1, -43.2, 6, -40.4, 10.6, -34, 11.6, -25, 9, -18.4, -8.4, -17.2];
  aFill(ctx, torso, FLESH, 1.9);
  ctx.save();
  trace(ctx, torso); ctx.clip();
  trace(ctx, [1.6, -39, 11.4, -35, 12, -27, 3.6, -28.4]); ctx.fillStyle = FLESH_P; ctx.fill();
  trace(ctx, [-5, -27, 6, -25.4, 9.8, -17, -7, -16]); ctx.fillStyle = FLESH_L; ctx.fill();
  trace(ctx, [-13, -36, -5, -42, -2, -36, -10, -28]); ctx.fillStyle = FLESH_D; ctx.fill();
  ctx.restore();
  aHatch(ctx, torso, -5, 1.6, 0.55);
  stitches(ctx, [1.6, -39, 3.6, -28.4, 11.4, -27.2]);
  stitches(ctx, [-8.6, -26.6, -5, -27, 6, -25.4, 10.4, -21]);
  stitches(ctx, [-11.6, -35, -5, -42, -2, -36.4]);
  // straps crossing the chest, and the green spark in its jar
  seg(ctx, -9, -38, 9.6, -20, 1.6, '#4a321e', 'butt');
  seg(ctx, -10.6, -24.6, 6, -40, 1.6, '#4a321e', 'butt');
  circle(ctx, 0.2, -31.2, 1.4, IRON_D, 0.8);
  const sp = 0.7 + Math.sin(time * 7 + seed) * 0.2 + (isAtk && p > 0.55 && p < 0.7 ? 0.3 : 0);
  aFill(ctx, [4.2, -32.6, 7.8, -32.6, 7.6, -27, 4.4, -27], 'rgba(60, 110, 86, 0.85)', 1.1);
  glow(ctx, 6, -29.6, 1, sp);
  aFill(ctx, [3.8, -33.8, 8.2, -33.8, 8.2, -32.4, 3.8, -32.4], IRON_D, 0.8);
  // iron bolts in the back and neck, green sparks jumping between them
  for (const [bx, by, a] of [[-6.4, -41, -2], [-9.6, -37.4, -2.5], [5.6, -40.2, -0.6]]) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
    aFill(ctx, [0, -1, 4.6, -1, 4.6, 1, 0, 1], IRON, 0.9);
    aFill(ctx, [4.4, -1.8, 6, -1.8, 6, 1.8, 4.4, 1.8], IRON_D, 0.8);
    ctx.restore();
  }
  const zap = (time * 1.1 + seed * 0.3) % 1;
  if (zap < 0.18 || (isAtk && p > 0.56 && p < 0.66)) {
    glowStroke(ctx, () => {
      ctx.beginPath(); ctx.moveTo(-7.5, -45);
      for (let i = 1; i <= 4; i++) ctx.lineTo(-7.5 - i * 1.2 + (i % 2 ? 1.6 : -1.2), -45 + i * 1.6 + Math.sin(time * 60 + i));
    }, 0.6, 0.9);
  }
  // the small sunken head with its iron jaw-mask
  const tw = idle && ((time * 0.5 + seed * 0.3) % 1) < 0.08 ? 0.15 : 0;
  ctx.save();
  ctx.translate(9, -38.6); ctx.rotate(tw + (isAtk ? keys(p, [[0, 0], [0.4, -0.15], [0.62, 0.12], [1, 0]]) : 0));
  const head = [-4, -1, -2.6, -5, 1.6, -6, 4.6, -3.6, 5.2, 0.6, 3, 3.4, -2.4, 3];
  aFill(ctx, head, FLESH_L, 1.4);
  aHatch(ctx, head, -1, 1.2, 0.5);
  stitches(ctx, [-3, -3.6, 0.6, -5.6, 3.8, -4], 1.1);
  trace(ctx, [0.8, -3, 3.4, -3.2, 3.6, -1.4, 1, -1.2]); ctx.fillStyle = VOID; ctx.fill();
  glow(ctx, 2.3, -2.2, 0.55, 0.95);
  const mask = [-1.2, -0.6, 5.8, -0.8, 6.2, 2.6, 4.2, 4.8, -0.4, 4.4];
  aFill(ctx, mask, RUST_L, 1.2);
  aHatch(ctx, mask, 1.5, 1.1, 0.5);
  ctx.strokeStyle = A_INK; ctx.lineWidth = 0.6; ctx.beginPath();
  for (const vx of [2.4, 3.6, 4.8]) { ctx.moveTo(vx, 1.2); ctx.lineTo(vx, 3.4); }
  ctx.stroke();
  ctx.fillStyle = A_INK; for (const [rx, ry] of [[-0.4, 0], [5.4, -0.2], [-0.2, 3.6]]) ctx.fillRect(rx - 0.4, ry - 0.4, 0.8, 0.8);
  ctx.restore();
  // the near arm: huge, hanging to the knees, manacled
  ctx.save();
  ctx.translate(6.6, -34.6);
  ctx.rotate(Math.PI / 2 - 0.35 + fa);
  aLimb(ctx, 0, 0, 10, 0.6, 5.6, FLESH);
  aLimb(ctx, 10, 0.6, 19.4, -0.6, 5, FLESH);
  stitches(ctx, [9.6, -3, 10.4, 3.4], 1.1);
  aFill(ctx, [16, -3.6, 19, -3.6, 19, 3, 16, 3], IRON_D, 1);
  ctx.restore();
  const fxp = 6.6 + Math.cos(Math.PI / 2 - 0.35 + fa) * 21, fyp = -34.6 + Math.sin(Math.PI / 2 - 0.35 + fa) * 21;
  circle(ctx, fxp, fyp, 3.2, FLESH_D, 1.2); // fist
  ctx.restore();
}

// ------------------------------------------------------------------ registration
registerWoodcutUnit('undead_skeleton', { meta: UNDEAD_UNIT_TYPES.undead_skeleton, paint: skeletonSpearman, shadow: [7.2, 3.4], reach: [24, -18], customDeath: true, variants: 3 });
registerWoodcutUnit('undead_zombie', { meta: UNDEAD_UNIT_TYPES.undead_zombie, paint: plagueZombie, shadow: [8.4, 3.8], reach: [19, -14], variants: 3 });
registerWoodcutUnit('undead_archer', { meta: UNDEAD_UNIT_TYPES.undead_archer, paint: skeletonArcher, shadow: [7.2, 3.4], ranged: true, customDeath: true, variants: 2 });
registerWoodcutUnit('undead_rider', { meta: UNDEAD_UNIT_TYPES.undead_rider, paint: dreadRider, shadow: [17, 4.6], reach: [38, -24], customDeath: true, wide: true, variants: 2 });
registerWoodcutUnit('undead_wraith', { meta: UNDEAD_UNIT_TYPES.undead_wraith, paint: shroudReaper, shadow: [6.4, 2.6], reach: [22, -10], customDeath: true, wide: true });
registerWoodcutUnit('undead_hulk', { meta: UNDEAD_UNIT_TYPES.undead_hulk, paint: charnelHulk, shadow: [14, 5.2], reach: [27, -8], heavy: true, wide: true });

export const UNDEAD_UNITS = [
  {
    type: 'undead_skeleton', from: 'The Restless Phalanx (Skeleton Warriors)', variants: ['rusted sallet', 'horsehair crest', 'horned champion · pennon'],
    pitch: 'The rank-and-file of the dead: a rusted helm, a notched round shield with a faded skull, a mail skirt rotted to rags and a long spear. Bare bone everywhere else, so they read as "skeletons" at a glance even in a crowd.',
    anim: [
      'Walk: a stiff march with a snapping bob (no muscle to soften it) and a shiver in every joint; the spear rides sloped.',
      'Attack: the spear drops level and jabs from behind the shield, which braces forward on the thrust; the jaw gapes.',
      'Idle: spear grounded upright, shield sagging; the skull creaks to the side and the jaw chatters in short bursts.',
      'Death: the binding fails: rags settle, every bone drops into a heap bottom-up, the shield falls flat, the skull bounces once, rolls, and its green light gutters out in a wisp.',
    ],
  },
  {
    type: 'undead_zombie', from: 'The Shambling Horde (Plague Zombies)', variants: ['rusty cleaver', 'nail club', 'bare hands (bites)'],
    pitch: 'Rotting peasants in grave-rags: grey-green skin, a hole in the belly showing ribs, a hanging jaw, lank hair, flies. Three looks: a rusty cleaver, a nail-studded club, or nothing but grasping hands.',
    anim: [
      'Walk: a lurching limp: the good leg steps while the bad one drags behind, toes scraping a groove; the body rolls, the head lolls, one arm always reaches forward.',
      'Attack: a clumsy overhead chop with the whole body behind it; the bare-handed one lunges and bites instead, jaw snapping shut on the hit.',
      'Idle: swaying in place, head lolling, jaw working; a string of green drool now and then.',
      'Death: the shared woodcut death: knocked back, knees buckle, falls flat with dust.',
    ],
  },
  {
    type: 'undead_archer', from: 'Barrow Bowmen (Cursed Skeleton Archers)', variants: ['tattered hood', 'bare skull · rusted circlet'],
    pitch: 'Skeleton archers in tattered hoods or rusted circlets, with a black bow tipped in bone and arrows that burn with grave-light. The glowing arrowhead is the faction\'s signature at range.',
    anim: [
      'Walk: the same rattling skeleton march, bow carried low, cloak flapping behind.',
      'Attack: a slow draw with the arrowhead glowing brighter as it comes back, a twanging string on release, and a green streak flying off.',
      'Idle: bow lowered and tilted, skull turning.',
      'Death: collapses into a bone heap like the spearman; the bow drops and the skull rolls.',
    ],
  },
  {
    type: 'undead_rider', from: 'Dread Knights (Black Knights)', variants: ['spiked crown helm', 'horned helm'],
    pitch: 'The heavy cavalry: a knight in black plate on a skeletal warhorse. Tattered barding with a green trim leaves the ribcage bare, an iron champfron with a brow spike, green eyes in both the helm slit and the horse skull, a lance with a black pennon, and a grave-lantern swinging from the saddle.',
    anim: [
      'Walk: a heavy canter with one bound per stride, the mane and tail streaming, the cape flying back, the lantern swinging.',
      'Attack: the horse rears a little and shrieks with its jaw open, then the lance drops level and drives forward with the whole mount behind it.',
      'Idle: the horse paws the ground with a foreleg, head bobbing; the eyes pulse.',
      'Death: the legs fold, the body drops, the rider is thrown back off the saddle, and the green leaves as smoke.',
    ],
  },
  {
    type: 'undead_wraith', from: 'Cairn Wraiths (Spectral Reapers)', variants: [],
    pitch: 'A hooded spirit with no feet: the robe ends in streaming semi-transparent tatters and grave-mist, the hood is empty except for two green eyes, and bone hands hold a great scythe whose edge burns green. It never touches the ground.',
    anim: [
      'Walk: a glide, not a step: it hovers and bobs, leaning forward, tatters and mist streaming behind.',
      'Attack: the scythe swings back over the hood, then sweeps through in a wide arc that leaves a green trail.',
      'Idle: hovering, robe rippling, the scythe rocking; the eyes blink out for a moment now and then.',
      'Death: it shrieks, the robe collapses and fades into a burst of mist while shreds of cloth drift up; the eyes linger last, and the iron scythe clatters to the ground.',
    ],
  },
  {
    type: 'undead_hulk', from: 'The Charnel Hulk (Flesh Golem)', variants: [],
    pitch: 'The faction\'s big one (Troll/Giant tier): a giant stitched together from many bodies, with patchwork hide, iron bolts in its back and neck, a rusted iron jaw-mask, a green spark sealed in a jar in its chest, a butcher\'s apron, a rusted cleaver as long as a man, and a manacle whose broken chain drags behind it.',
    anim: [
      'Walk: a heavy lumber with footfall dust; the huge near arm swings and the chain drags and rattles along the ground.',
      'Attack: the cleaver goes up behind the hump and comes down in a huge overhead chop; sparks jump between the bolts and the chest jar flares on the hit.',
      'Idle: slow heaving breaths, a twitch of the head, green sparks crackling between the bolts now and then.',
      'Death: the shared heavy woodcut death: topples with a big dust burst.',
    ],
  },
];
