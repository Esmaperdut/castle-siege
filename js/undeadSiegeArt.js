// js/undeadSiegeArt.js
// Undead siege engines, one big shape each (same contracts as the woodcut engines):
//   Bone Ladder    dark poles, thick white bone rungs, two skeleton hands on the parapet
//   Coffin Ram     a coffin on wheels, green light under its lid, behind a huge horned skull
//   Ribcage Tower  a dark timber tower inside a giant's ribcage, identical on all four sides
// Tops of things sit at their map position and height shows as faces hanging south. Every
// facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const BONE = '#f4efde', BONE_D = '#cfc9b4', WOOD = '#4c3d34', WOOD_L = '#66523f', WOOD_D = '#2c231d', TEAL = '#2f6b62', IRON = '#8a8e94', VOID = '#17130f', GLOW = '#7dffb4';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hatch = (ctx, p, a = 0.35) => aHatch(ctx, p, 9999, 2.1, a);
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const bone = (ctx, x1, y1, x2, y2, w) => { dot(ctx, x1, y1, w * 0.95, BONE); dot(ctx, x2, y2, w * 0.95, BONE); beam(ctx, x1, y1, x2, y2, w, BONE); dot(ctx, x1, y1, w * 0.6, BONE, 0); dot(ctx, x2, y2, w * 0.6, BONE, 0); };
/** Bold front-on skull: s = half its width. */
function skull(ctx, x, y, s, lit = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 6, s / 6);
  aFill(ctx, [-6, -1.6, -5, -5.6, -2, -7.4, 2, -7.4, 5, -5.6, 6, -1.6, 5, 2, 3.2, 3, 3, 6.6, -3, 6.6, -3.2, 3, -5, 2], BONE, 1.5);
  for (const e of [-1, 1]) { dot(ctx, e * 2.6, -0.8, 1.9, VOID, 0); if (lit) { ctx.fillStyle = GLOW; ctx.fillRect(e * 2.6 - 0.9, -1.7, 1.8, 1.8); } }
  aFill(ctx, [0, 1, 0.9, 2.8, -0.9, 2.8], VOID, 0); for (const t of [-1.1, 1.1]) seg(ctx, t, 4.4, t, 6.4, 0.8, VOID, 'butt');
  ctx.restore();
}
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#3fbf7c', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#d6ffe6'; ctx.fill();
}
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, WOOD_D, 1.6 / squash);
  if (squash > 0.5) for (const a of [0, TAU / 4]) { const c = Math.cos(rot + a) * (r - 1.6), s = Math.sin(rot + a) * (r - 1.6); seg(ctx, -c, -s, c, s, 1.7, BONE); }
  dot(ctx, 0, 0, 1.7, BONE); ctx.restore();
}

const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(58, 64, 60, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}
const stick = (ctx, x, y, a, l, draw) => draw(x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l);

// ================================================================== LADDER
export function drawUndeadLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, wob = carried ? Math.sin(time * 1.9 + seed) * 0.7 : 0;
  const P = (u, b) => { const a = -L + 2 * L * u, c = b + wob * Math.sin(Math.PI * u); return [a * dx - c * dy, a * dy + c * dx - (8 + step) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y);
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + step) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  for (const b of [-hw, hw]) beam(ctx, ...P(0, b), ...P(0.95, b), 2.7, WOOD_L);
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; bone(ctx, ...P(u, -hw - 0.8), ...P(u, hw + 0.8), 2); });
  ctx.lineJoin = 'round'; // two bone hands hook the parapet
  for (const b of [-hw, hw]) {
    const [tx, ty] = P(0.95, b); dot(ctx, tx, ty, 2.7, BONE);
    for (const f of [-1, 0, 1]) { // three fingers, closing over the wall as it docks
      const ux = dx - dy * f * 0.5, uy = dy + dx * f * 0.5, mx = tx + ux * 4.6, my = ty + uy * 4.6;
      inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(mx, my); ctx.lineTo(mx + dx * (4 - k * 2), my + dy * (4 - k * 2) + k * 1.4); }, 1.7, BONE);
    }
    dot(ctx, tx, ty, 2.3, BONE, 0);
  }
  if (hpPct < 0.3) flame(ctx, ...P(0.6, 0), 0.7, time);
  ctx.restore();
}

function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) stick(ctx, dx * f - dy * b, dy * f + dx * b, at + t, l, (...p) => beam(ctx, ...p, 2.7, WOOD_L)); // snapped poles
  for (let i = 0; i < 6; i++) { const f = (R() - 0.5) * 44, b = (R() - 0.5) * 22; stick(ctx, dx * f - dy * b, dy * f + dx * b, R() * Math.PI, 5, (...p) => bone(ctx, ...p, 2)); }
  ctx.restore();
}

// ================================================================== RAM
function swing(p) {
  if (p < 0.45) return -9 * easeOutCubic(p / 0.45);
  if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; }
  return 3 * (1 - easeOutCubic((p - 0.62) / 0.38));
}
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
/** Solid from a plan outline [[along, across], ...]: the sides that face the viewer, then the top. */
function prism(ctx, P, plan, zb, zt, side, top, lw = 1.7) {
  const n = plan.length, c = P(plan.reduce((q, v) => q + v[0], 0) / n, 0, 0), T = plan.flatMap(([a, b]) => P(a, b, zt(a)));
  ctx.lineJoin = 'round'; ctx.strokeStyle = A_INK; ctx.lineWidth = lw;
  plan.map((q, i) => [q, plan[(i + 1) % n]]).map(([q, r]) => ({ q, r, y: (P(q[0], q[1], 0)[1] + P(r[0], r[1], 0)[1]) / 2 })).filter((f) => f.y > c[1]).sort((f, g) => f.y - g.y).forEach(({ q, r }) => {
    const f = [...P(q[0], q[1], zt(q[0])), ...P(r[0], r[1], zt(r[0])), ...P(r[0], r[1], zb), ...P(q[0], q[1], zb)]; trace(ctx, f); ctx.fillStyle = side; ctx.fill(); ctx.stroke();
  });
  trace(ctx, T); ctx.fillStyle = top; ctx.fill(); ctx.stroke();
}
const mirror = (half) => [...half, ...half.map(([a, b]) => [a, -b]).reverse()];
const COFFIN = (g) => mirror([[-28 - g, 7.5 + g * 0.8], [-9, 13 + g], [1 + g, 8.5 + g * 0.8]]);
export function drawUndeadRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 1;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2;
  const want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 13, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s;
  const lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0, blaze = hit && p >= 0.6 && p < 0.82;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; }
  ctx.save(); ctx.translate(x, y);
  const c0 = P(A0, -15, 0), c1 = P(A1, 15, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 9, Y1 + 4, X1 + 9, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0;
  const wheels = (near) => { for (const a of [-21, -3]) for (const b of [-14.5, 14.5]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const engineHead = () => { beam(ctx, ...P(-4, 0, z), ...P(tip - 9, 0, z), 5.4, WOOD_D); ramHead(ctx, P(tip, 0, z), dir, blaze); };
  const flameAt = (b) => { const [fx, fy] = P(-25, b, 20); aFill(ctx, [fx - 2.8, fy - 1, fx + 2.8, fy - 1, fx + 1.8, fy + 2.4, fx - 1.8, fy + 2.4], IRON, 1.1); flame(ctx, fx, fy - 0.6, 0.62, time + b); };
  wheels(false);
  if (dir === 'up') engineHead();
  // box, a line of green light, heavy lid
  prism(ctx, P, COFFIN(0), 4, () => 11, WOOD, WOOD, 1.7);
  prism(ctx, P, COFFIN(-0.2), 11.4, () => 16, blaze ? '#d6ffe6' : GLOW, GLOW, 0.8);
  const lt = (a) => 20 - (a + 28) * 0.06;
  prism(ctx, P, COFFIN(0.8), 15.8, lt, WOOD, WOOD_L, 1.8);
  trace(ctx, COFFIN(-2.6).flatMap(([a, b]) => P(a, b, lt(a)))); ctx.strokeStyle = BONE; ctx.lineWidth = 1.5; ctx.stroke();
  bone(ctx, ...P(-23, 0, lt(-23)), ...P(-4, 0, lt(-4)), 2.3); bone(ctx, ...P(-10, -6.6, lt(-10)), ...P(-10, 6.6, lt(-10)), 2.3);
  if (hpPct < 0.6) { ctx.strokeStyle = A_INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(...P(-22, 7, lt(-22))); ctx.lineTo(...P(-17, 3, lt(-17))); ctx.lineTo(...P(-15, 9, lt(-15))); ctx.stroke(); }
  for (const b of dx > 0 ? [-7, 7] : [7, -7]) flameAt(b);
  if (!dy) wheels(true);
  if (dir !== 'up') engineHead();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip + 3, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (9 + t * 4), hy + Math.sin(a) * (9 + t * 4), hx + Math.cos(a) * (13 + t * 6), hy + Math.sin(a) * (13 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  if (hpPct < 0.4) flame(ctx, ...P(-15, 4, 18), 1.2, time);
  ctx.restore();
}
/** The horned skull, head lowered to butt: the same long face, slanted eyes and curling horns
 *  seen from the front, from behind and in profile. T is the tip of the log. */
function ramHead(ctx, [tx, ty], dir, blaze) {
  ctx.save(); ctx.translate(tx, ty); ctx.lineJoin = 'round';
  const horn = (c, col = BONE_D) => { ctx.lineCap = 'round'; for (const [w, k] of [[6.2, A_INK], [3.9, col]]) { ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.bezierCurveTo(...c.slice(2)); ctx.lineWidth = w; ctx.strokeStyle = k; ctx.stroke(); } ctx.lineCap = 'butt'; };
  const eye = (x, y) => dot(ctx, x, y, blaze ? 2.3 : 1.5, blaze ? '#d6ffe6' : GLOW, 0);
  if (dir === 'down') {
    for (const s of [-1, 1]) horn([s * 6, -20, s * 13, -31, s * 25, -16, s * 14.5, -3]);
    aFill(ctx, [-7.6, -18, -5, -24, 5, -24, 7.6, -18, 6.6, -11, 3.8, -5, 3.6, 2.4, -3.6, 2.4, -3.8, -5, -6.6, -11], BONE, 1.8);
    for (const s of [-1, 1]) { aFill(ctx, [s * 1.6, -13.4, s * 6.2, -16.8, s * 5.8, -11.6, s * 2.8, -10], VOID, 0.7); eye(s * 4.2, -13); seg(ctx, s * 1.5, -4.6, s * 1.5, -2.2, 1.2, VOID, 'butt'); }
    for (const x of [-1.8, 0, 1.8]) seg(ctx, x, 0, x, 2.4, 0.9, VOID, 'butt');
  } else if (dir === 'up') {
    aFill(ctx, [-7, 8, -7.6, -1, -5, -6.6, 5, -6.6, 7.6, -1, 7, 8], BONE, 1.8); seg(ctx, 0, -5.4, 0, 1, 0.9, VOID, 'butt');
    for (const s of [-1, 1]) horn([s * 6, -2, s * 13, -13, s * 25, 2, s * 14.5, 13]);
  } else {
    ctx.scale(dir === 'left' ? -1 : 1, 1);
    horn([-10, -19, -13, -34, -27, -29, -25, -17], '#b3ac94');
    aFill(ctx, [-10, 0, 0.4, 1.8, -0.8, 5, -8, 4.6], BONE_D, 1.5);
    aFill(ctx, [-16.6, -14, -13, -20.4, -7, -20.6, -4, -17, 0.4, -7.6, 2.4, -3.4, 1.4, 2, -6, 1.6, -11, -3.4, -16, -7], BONE, 1.8);
    aFill(ctx, [-9.8, -14.6, -4.2, -13.6, -4.4, -9, -9, -8.8], VOID, 0.7); eye(-6.6, -11.6); seg(ctx, -0.6, -5, 0.6, -3.2, 1.2, VOID, 'butt');
    for (const x of [-4.4, -2.4, -0.4]) seg(ctx, x, -0.4, x, 1.8, 0.9, VOID, 'butt');
    horn([-12.4, -17, -17, -32, -36, -20, -22, -4]);
  }
  ctx.restore();
}

/** The coffin burst open: box and lid apart, wheels off, the great skull lying in front. */
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h];
  const tilt = (ca, cb, t) => (a, b, h) => P(ca + (a - ca) * Math.cos(t) - (b - cb) * Math.sin(t), cb + (a - ca) * Math.sin(t) + (b - cb) * Math.cos(t), h);
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const box = tilt(-12, -3, 0.16), lid = tilt(-14, 12, -0.5), lz = () => 3;
  wheel(ctx, ...P(-26, -15, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 17, 3), 6, 1, 0.8);
  prism(ctx, box, COFFIN(0).map(([a, b]) => [a, b - 3]), 0, () => 6, WOOD, VOID, 1.7);
  trace(ctx, COFFIN(-3).flatMap(([a, b]) => box(a, b - 3, 6))); ctx.fillStyle = '#123328'; ctx.fill();
  prism(ctx, lid, COFFIN(0.8).map(([a, b]) => [a - 2, b * 0.9 + 12]), 0, lz, WOOD, WOOD_L, 1.7);
  bone(ctx, ...lid(-24, 12, 3), ...lid(-6, 12, 3), 2.2); bone(ctx, ...lid(-12, 6.4, 3), ...lid(-12, 17.6, 3), 2.2);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 50 - dx * 8, (R() - 0.5) * 34 - dy * 8, R() * Math.PI, 5, (...p) => beam(ctx, ...p, 2.2, WOOD_L));
  ctx.save(); const [hx, hy] = P(19, -5, 0); ctx.translate(hx, hy + (dir === 'up' ? 4 : 0)); ctx.rotate(dy ? 0.35 : 0.3 * dx); ramHead(ctx, [0, 0], dir === 'up' ? 'down' : dir, false); ctx.restore();
  flame(ctx, ...box(-20, -3, 6), 1.1, time); flame(ctx, ...box(-8, -5, 6), 0.8, time + 2); smoke(ctx, -dx * 14, -dy * 14 - 14, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const UNDEAD_TOWER_H = 30;
const TH = UNDEAD_TOWER_H;
export function drawUndeadTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach';
  const sway = (rolling ? Math.sin(time * 3.1 + seed) * 1.1 : 0) + (hpPct < 0.35 ? 2 : 0), torn = hpPct < 0.65, m = sway * 0.5;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) {
    trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
    for (const wx of [x0 + 9, x1 - 9]) wheel(ctx, wx, y1 + TH - 2, 6.4, rolling ? time * 2.2 : 0, dy ? 0.42 : 1);
  }
  // Every side is the same: a lit hollow, a spine for a stair, three pairs of ribs, a bone at each corner.
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 14, y1 - 1, fw + 28, H + 4); ctx.clip();
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1, y1 + TH, x0, y1 + TH], WOOD, 1.8);
  aFill(ctx, [m - 14, y1 + 5, m + 14, y1 + 5, m + 14, y1 + 21, m + 8, y1 + TH - 1.5, m - 8, y1 + TH - 1.5, m - 14, y1 + 21], '#123328', 1.3);
  ctx.globalAlpha = 0.6 + Math.sin(time * 2.4 + seed) * 0.12; ctx.fillStyle = '#35a86c'; ctx.beginPath(); ctx.ellipse(m, y1 + 17, 10, 10.5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  [6, 13, 20].forEach((q, i) => { for (const s of [-1, 1]) { if (torn && i === 1 && s > 0) continue; const w = 17 - i * 1.6; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(m, y1 + q); ctx.bezierCurveTo(m + s * w * 0.7, y1 + q - 2, m + s * w * 1.08, y1 + q + 2, m + s * w * 0.7, y1 + q + 7.4); }, 2.7, BONE); } });
  for (let q = 5; q < TH - 3; q += 5) aFill(ctx, rect(m - 2.5, y1 + q, 5, 3.9), BONE, 1.2);
  if (dir === 'up' && (o.inside ?? false)) skull(ctx, m, y1 + 9 + ((time * 9) % Math.max(4, H - 13)), 3.4);
  // torn shroud hanging from the deck edge
  const cl = [x0 + sway, y1]; cl.push(x1 + sway, y1); for (let i = 0; i <= 8; i++) cl.push(x1 + sway - (fw * i) / 8, y1 + (i % 2 ? 2 : 5) + Math.sin(time * 2 + i) * 0.4); aFill(ctx, cl, TEAL, 1.3);
  for (const s of [-1, 1]) bone(ctx, (s > 0 ? x1 : x0) + sway, y1 + 1, s > 0 ? x1 : x0, y1 + TH - 1.6, 3.8);
  ctx.restore();
  if (H < TH) seg(ctx, x0, y1 + H, x1, y1 + H, 1.6, A_INK, 'butt');
  // deck
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), WOOD_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = y0 + 7.3; q < y1 - 1; q += 7.3) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } else for (let q = x0 + 7.3; q < x1 - 1; q += 7.3) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), VOID, 1.2);
  // parapet on the three sides away from the wall: a rail and two ribs curving out and up
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] }, open3 = Object.keys(S).filter((d) => d !== dir);
  const D = (bx, by, n, out, up) => [bx + n[0] * out, by + n[1] * out - up];
  for (const d of open3) { // north to south
    const n = S[d], half = n[1] ? fw / 2 : fh / 2, ex = (n[0] * fw) / 2, ey = (n[1] * fh) / 2;
    beam(ctx, ex - Math.abs(n[1]) * half, ey - Math.abs(n[0]) * half, ex + Math.abs(n[1]) * half, ey + Math.abs(n[0]) * half, 2.2, BONE_D);
    for (const q of [-0.34, 0.34]) { const bx = ex + Math.abs(n[1]) * half * q, by = ey + Math.abs(n[0]) * half * q; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(bx, by); ctx.bezierCurveTo(...D(bx, by, n, 6, 0), ...D(bx, by, n, 8, 5), ...D(bx, by, n, 5.4, 10)); }, 2.6, BONE); }
  }
  // drawbridge: planks between two long bones, a skull on both faces
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2;
  const B = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, [hx - 2, hy - 11 - len, hx + 2, hy - 11 - len, hx + 2, hy + 11, hx - 2, hy + 11], WOOD_L, 1.7); dot(ctx, hx, hy - 11 - len, 2.3, BONE); bone(ctx, ...B(0.04, 11), ...B(0.98, 11), 2.4); return; } // edge-on
    aFill(ctx, [...B(0, -11), ...B(1, -11), ...B(1, 11), ...B(0, 11)], WOOD, 1.7);
    for (const u of [0.33, 0.66]) seg(ctx, ...B(u, -10), ...B(u, 10), 0.9, 'rgba(0, 0, 0, 0.45)', 'butt');
    skull(ctx, ...B(0.5, 0), 5.6);
    for (const b of [-11, 11]) bone(ctx, ...B(0.04, b), ...B(0.98, b), 2.4);
  };
  // four corner bones stand above the deck; the back pair burn, one of them flies the banner
  const corner = (cx, cy) => {
    const back = cx * dx + cy * dy < 0, tall = back ? 15 : 9; bone(ctx, cx, cy, cx, cy - tall, 3.8);
    if (!back) return;
    if (cx * dy - cy * dx > 0) { // its left-hand corner: a long banner hanging from a crossbar
      const tp = cy - 38, w = Math.sin(time * 3 + seed) * 1.2; beam(ctx, cx, cy - 14, cx, tp - 3, 1.8, WOOD_D);
      aFill(ctx, [cx - 7, tp, cx + 7, tp, cx + 7 + w * 0.5, tp + 12, cx + 6.4 + w, tp + 21, cx + 3 + w, tp + 17, cx + w, tp + 22, cx - 3 + w, tp + 17, cx - 6.4 + w, tp + 21, cx - 7 + w * 0.5, tp + 12], TEAL, 1.5);
      bone(ctx, cx - 8, tp, cx + 8, tp, 1.8); skull(ctx, cx + w * 0.3, tp + 9, 4.6);
    } else { aFill(ctx, [cx - 4, cy - tall - 3.4, cx + 4, cy - tall - 3.4, cx + 2.4, cy - tall + 0.6, cx - 2.4, cy - tall + 0.6], IRON, 1.2); flame(ctx, cx, cy - tall - 3, 1, time); }
  };
  if (dir === 'up') bridge();
  for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) corner(cx, cy);
  if (dir !== 'up') bridge();
  if (hpPct < 0.35) flame(ctx, 8, 4, 1.2, time);
  ctx.restore();
}

/** The tower's materials for the shared collapse (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: WOOD, woodL: WOOD_L, woodD: WOOD_D, deck: WOOD_L, interior: VOID, dust: '150, 152, 138',
  clad(ctx, Q, s, R, time, torn) { // spine and ribs, as on the standing tower
    aFill(ctx, [...Q(0.17, 0.12), ...Q(0.83, 0.12), ...Q(0.83, 0.88), ...Q(0.17, 0.88)], '#1d5a40', 1);
    [0.2, 0.55].forEach((v, i) => { for (const e of [-1, 1]) { if (torn && e > 0 && (i + s) % 2) continue; const u = (d) => 0.5 + e * d; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(...Q(u(0), v)); ctx.bezierCurveTo(...Q(u(0.28), v - 0.08), ...Q(u(0.44), v + 0.06), ...Q(u(0.3), v + 0.32)); }, 2.3, BONE); } });
    beam(ctx, ...Q(0.5, 0.08), ...Q(0.5, 0.92), 2.6, BONE);
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], TEAL, 1);
    for (const u of [0.2, 0.5, 0.8]) { const [ax, ay] = Q(u, 0.02), [bx, by] = Q(u + 0.06, -0.2); beam(ctx, ax, ay, bx, by, 2.2, BONE); }
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.4, BONE); dot(ctx, x1, y1, 2.4, BONE); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 2) stick(ctx, x, y, a, 5, (...p) => bone(ctx, ...p, 2)); else stick(ctx, x, y, a, 5, (...p) => beam(ctx, ...p, 2.4, WOOD_L)); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), WOOD, 1.6); bone(ctx, -9, -10, 9, -10, 2.2); bone(ctx, -9, 10, 9, 10, 2.2); ctx.restore(); skull(ctx, x, y, 5, 0); },
  flag(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); beam(ctx, -12, 0, 3, 0, 1.8, WOOD_D); bone(ctx, 3, -8, 3, 8, 1.8); aFill(ctx, [3, -7, 20, -6, 16, -2.4, 21, 0, 16, 3, 20, 6.4, 3, 7], TEAL, 1.4); ctx.restore(); skull(ctx, x + Math.cos(a) * 10, y + Math.sin(a) * 10, 4, 0); },
  pole(ctx, x0, y0, x1, y1, time) { beam(ctx, x0, y0, x1, y1, 1.8, WOOD_D); bone(ctx, x1 - 7, y1, x1 + 7, y1, 1.8); aFill(ctx, [x1 - 6, y1 + 1, x1 + 6, y1 + 1, x1 + 6, y1 + 17, x1 + 2, y1 + 14, x1, y1 + 18, x1 - 2, y1 + 14, x1 - 6, y1 + 17], TEAL, 1.3); skull(ctx, x1, y1 + 8, 4); void time; },
  fire: flame, smoke,
};
