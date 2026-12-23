// js/dwarfSiegeArt.js
// The Grudge Hold's siege engines (same contracts, footprints, heights and wall contact as the other
// armies'), and the one no other army has, the cannon:
//   Iron Ladder      iron rails, copper rungs, claws that bite the wall
//   Forge Ram        a pine-plated roof on wheels with a smoking boiler; the log ends in a bronze dwarf's head
//   Rolling Hold     an iron tower, a bronze ancestor face over the door on every side, four chimneys
//   Great Cannon     drawDwarfCannon: a bronze barrel on two wheels
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { rune, powder, steam, PINE, PINE_D, COPPER, COPPER_L, COPPER_D, BRASS, IRON, IRON_D, GLOW, GLOW_L } from './dwarfArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OAK = '#9a6b3c', OAK_L = '#b98a55', OAK_D = '#5f4126', DARK = '#1e1813', STEEL = '#8b929b', BRONZE = '#d39a45', BRONZE_L = '#efc36c', BRONZE_D = '#9a6a2b';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const rivets = (ctx, ...p) => { ctx.fillStyle = 'rgba(23, 17, 10, 0.7)'; for (let i = 0; i < p.length; i += 2) ctx.fillRect(p[i] - 0.7, p[i + 1] - 0.7, 1.4, 1.4); };
/** Iron-shod wheel with a copper hub. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, IRON_D, 1.6 / squash); dot(ctx, 0, 0, r - 2, OAK, 0.8);
  if (squash > 0.5) for (const a of [0, TAU / 6, TAU / 3]) { const c = Math.cos(rot + a) * (r - 2), s = Math.sin(rot + a) * (r - 2); seg(ctx, -c, -s, c, s, 1.5, OAK_D); }
  dot(ctx, 0, 0, r * 0.3, COPPER); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = OAK) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#e07a2a', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffe08a'; ctx.fill();
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}
/** Copper chimney standing on (x, y). */
function chimney(ctx, x, y, h, w = 2.6) {
  aFill(ctx, [x - w, y, x - w * 0.8, y - h, x + w * 0.8, y - h, x + w, y], COPPER, 1.4); aFill(ctx, rect(x - w * 1.35, y - h - 2.4, w * 2.7, 3), COPPER_L, 1.2); aFill(ctx, rect(x - w * 0.8, y - h - 2.2, w * 1.6, 1), DARK, 0.4);
}
/** The bronze ancestor, seen from the front: helmet, glowing eyes, nose, a beard of three plates. (x, y) = nose tip, s = half width. */
function face(ctx, x, y, s, beard = 1.5) {
  const P = (...p) => p.map((v, i) => (i % 2 ? y : x) + v * s);
  aFill(ctx, P(-0.95, -0.2, 0.95, -0.2, 0.92, beard * 0.62, 0.4, beard * 0.86, 0, beard, -0.4, beard * 0.86, -0.92, beard * 0.62), BRONZE_D, 1.5);
  aFill(ctx, P(-0.36, 0.2, 0.36, 0.2, 0.3, beard * 0.78, 0, beard, -0.3, beard * 0.78), BRONZE, 1);
  aFill(ctx, P(-0.85, -0.8, 0.85, -0.8, 0.8, 0.1, -0.8, 0.1), BRONZE_L, 1.2);
  for (const e of [-1, 1]) aFill(ctx, P(e * 0.22, -0.42, e * 0.7, -0.52, e * 0.64, -0.2, e * 0.26, -0.18), GLOW, 0.9);
  for (const e of [-1, 1]) aFill(ctx, P(0, 0.06, e * 0.5, 0, e * 1.1, 0.42, e * 0.55, 0.5, 0, 0.36), BRONZE_L, 1.1);
  aFill(ctx, P(-0.18, -0.5, 0.18, -0.5, 0.3, 0.14, -0.3, 0.14), BRONZE, 1.1);
  aFill(ctx, P(-1, -0.6, -0.92, -1.1, -0.5, -1.5, 0, -1.64, 0.5, -1.5, 0.92, -1.1, 1, -0.6), BRONZE, 1.4); aFill(ctx, P(-0.14, -1.72, 0.14, -1.72, 0.16, -0.6, -0.16, -0.6), COPPER, 0.9); aFill(ctx, P(-1.06, -0.78, 1.06, -0.78, 1.02, -0.5, -1.02, -0.5), COPPER, 1);
}

// ================================================================== LADDER
export function drawDwarfLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 5)) return; beam(ctx, ...P(u, -hw), ...P(u, hw), 2, COPPER_L); }); // rungs close together: short legs
  for (const b of [-hw, hw]) { beam(ctx, ...P(0, b), ...P(0.95, b), 2.8, STEEL); for (const u of [0.14, 0.38, 0.62, 0.86]) dot(ctx, ...P(u, b), 1.9, COPPER, 1); }
  for (const b of [-hw, hw]) { const [tx, ty] = P(0.95, b); for (const e of [-1, 1]) inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + dx * 4 - e * dy * 3.4, ty + dy * 4 + e * dx * 3.4); ctx.lineTo(tx + dx * (9 - k * 1.5) - e * dy * 1.6, ty + dy * (9 - k * 1.5) + e * dx * 1.6 + 2); }, 1.8, BRASS); dot(ctx, tx, ty, 2.6, COPPER); }
  ctx.restore();
}
/** Fallen back off the wall, bent and in pieces. */
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 2, COPPER_L);
  for (const [f, b, l, t] of [[-10, -6, 12, 0.25], [11, -4, 11, -0.35], [-6, 8, 14, -0.12]]) { const [px, py] = Q(f, b), a = at + t; inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); ctx.quadraticCurveTo(px + Math.sin(a) * 5, py - Math.cos(a) * 5, px + Math.cos(a) * l, py + Math.sin(a) * l); }, 2.8, STEEL); }
  dot(ctx, ...Q(21, -7), 2.6, COPPER); dot(ctx, ...Q(9, 7), 2.6, COPPER);
  ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
export function drawDwarfRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 12, ZR = 23;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-4, 0, z), ...P(tip - 9, 0, z), 5.4, STEEL); const m = P(tip - 11.5, 0, z); dot(ctx, m[0], m[1], 3.6, COPPER); ramHead(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  // iron bed: the side that faces south, and its floor
  aFill(ctx, [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)], DARK, 1.5);
  const [q, r] = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]];
  aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], IRON, 1.6);
  for (const e of [q, r]) beam(ctx, ...P(...e, 6), ...P(...e, ZE), 1.8, OAK_L);
  if (!dy) wheels(true);
  // roof: two slopes of pine-green iron plates, a copper ridge
  const N = 3, slope = (b) => {
    for (let i = 0; i < N; i++) { const a = A0 - 2 + ((A1 - A0 + 4) * i) / N, e = A0 - 2 + ((A1 - A0 + 4) * (i + 1)) / N, b1 = b * 1.12, hole = hpPct < 0.6 && i === 1 && b > 0; aFill(ctx, [...P(a, 0, ZR), ...P(e, 0, ZR), ...P(e, b1, ZE - 2), ...P(a, b1, ZE - 2)], hole ? DARK : i % 2 ? PINE_D : PINE, 1.3); if (!hole) { const g = (u, v) => P(a + (e - a) * u, b1 * v, ZR + (ZE - 2 - ZR) * v); rivets(ctx, ...g(0.2, 0.25), ...g(0.8, 0.25), ...g(0.2, 0.8), ...g(0.8, 0.8)); } }
  };
  (dy ? [-B, B] : [-B * dx, B * dx]).forEach(slope);
  if (dy) { const a = dir === 'down' ? A1 + 2 : A0 - 2, bb = B * 1.12; aFill(ctx, [...P(a, 0, ZR), ...P(a, bb, ZE - 2), ...P(a, -bb, ZE - 2)], IRON, 1.6); rune(ctx, ...P(a, 0, ZE + 3.4), 2.7, 0); }
  beam(ctx, ...P(A0 - 2, 0, ZR), ...P(A1 + 2, 0, ZR), 2.2, COPPER);
  const [fx, fy] = P(A0 + 6, 0, ZR); chimney(ctx, fx, fy + 1, 11); if (hpPct > 0.3) steam(ctx, fx, fy - 13, time + seed, 0.8, 4, dx ? -dx * 7 : 5);
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
/** The bronze head on the log. The helmet's brow is the point that strikes. */
function ramHead(ctx, [tx, ty], dir) {
  ctx.save(); ctx.translate(tx, ty); ctx.lineJoin = 'round';
  if (dir === 'down') { ctx.translate(0, -8); face(ctx, 0, 0, 9, 1.5); }
  else if (dir === 'up') { // the back of the helmet
    aFill(ctx, [-9, 9, -9.4, -1, -7.6, -6.4, -4, -9.4, 0, -10.4, 4, -9.4, 7.6, -6.4, 9.4, -1, 9, 9], BRONZE, 1.8); aHatch(ctx, [-9, 9, -9.4, -1, -7.6, -6.4, -4, -9.4, -2, 9], -4, 1.6, 0.4); aFill(ctx, [-1.6, -11, 1.6, -11, 1.8, 5, -1.8, 5], COPPER, 1.1); aFill(ctx, [-9.8, 3.4, 9.8, 3.4, 9.6, 7, -9.6, 7], COPPER, 1.2);
  } else {
    ctx.scale(dir === 'left' ? -1 : 1, 1);
    aFill(ctx, [-14, -4, -1.6, -3, 0.6, 3, -2.6, 10, -7, 14.4, -11, 11, -14, 5], BRONZE_D, 1.6); seg(ctx, -9.6, 3, -8, 11, 1, A_INK, 'butt'); seg(ctx, -5.4, 4, -5.6, 11, 1, A_INK, 'butt'); // beard
    aFill(ctx, [-13, -8, -1, -8, 0, 0.4, -13, 1.4], BRONZE_L, 1.4); aFill(ctx, [-6.6, -5, -2, -4.6, -2.4, -2, -6, -2], GLOW, 0.9);
    aFill(ctx, [-10, 1, -3, -0.4, 2, 2.6, -2.6, 4.6, -8, 4.4], BRONZE_L, 1.2); aFill(ctx, [-1.8, -6, 1, -4, 2.2, 0.6, -1.8, 1], BRONZE, 1.2);
    aFill(ctx, [-15, -4, -15, -10, -12, -15, -6.6, -17, -1.6, -14.6, 1.4, -9, 1.8, -5.4, -9, -6, -11, -1], BRONZE, 1.7); aHatch(ctx, [-15, -4, -15, -10, -12, -15, -8, -16.6, -9, -6, -11, -1], -9, 1.6, 0.4); aFill(ctx, [-15.6, -9, 1.6, -9, 2.4, -5.4, -15.4, -5.4], COPPER, 1.2);
  }
  ctx.restore();
}
/** Roof plates down over the bed, wheels off, the bronze head lying in front. */
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.2, i % 2 ? COPPER : OAK_L);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], IRON, 1.7);
  for (const [a, b, r, col] of [[-22, -7, 0.3, PINE], [-20, 9, -0.5, PINE_D], [-7, 8, 0.2, PINE], [-9, -8, -0.24, PINE_D]]) { const g = (u, v) => P(a + (u * Math.cos(r) - v * Math.sin(r)) * 6, b + (u * Math.sin(r) + v * Math.cos(r)) * 8, 5); aFill(ctx, [...g(-1, -1), ...g(1, -1), ...g(1, 1), ...g(-1, 1)], col, 1.4); rivets(ctx, ...g(-0.7, -0.7), ...g(0.7, -0.7), ...g(-0.7, 0.7), ...g(0.7, 0.7)); }
  beam(ctx, ...P(2, -5, 3), ...P(12, -6, 2), 5, STEEL);
  { const [cx, cy] = P(-30, 2, 4); ctx.save(); ctx.translate(cx, cy); ctx.rotate(1.2); chimney(ctx, 0, 5, 10); ctx.restore(); }
  { const [hx, hy] = P(21, -4, 0); ctx.save(); ctx.translate(hx, hy); ctx.rotate(dy ? 0.5 : 0.5 * dx); ramHead(ctx, [0, 0], dir === 'up' ? 'down' : dir); ctx.restore(); }
  flame(ctx, ...P(-18, -1, 5), 1.1, time); flame(ctx, ...P(-8, 2, 5), 0.8, time + 2); smoke(ctx, -dx * 14, -dy * 14 - 14, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const DWARF_TOWER_H = 30;
const TH = DWARF_TOWER_H;
export function drawDwarfTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 3.1 + seed) * 0.8 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); for (const wx of [x0 + 9, x1 - 9]) wheel(ctx, wx, y1 + TH - 2, 6.4, rolling ? time * 2.2 : 0, dy ? 0.42 : 1); }
  // every side alike: pine-green iron plates, and the bronze ancestor whose beard is the door
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 14, y1 - 1, fw + 28, H + 4); ctx.clip();
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1, y1 + TH, x0, y1 + TH], PINE, 1.8);
  for (const q of [-1, 1]) { const a = q * fw * 0.5, c = q * 11; if (hpPct < 0.65 && q > 0) aFill(ctx, [c + 1, y1 + 14, a - 2, y1 + 15, a - 2, y1 + 25, c + 2, y1 + 23], DARK, 1.1); seg(ctx, a, y1 + 15, c, y1 + 15, 1, 'rgba(23, 17, 10, 0.75)', 'butt'); for (const v of [5, 12, 18.6, 27]) rivets(ctx, a - q * 4 + sway * (1 - v / TH), y1 + v, c + q * 1.4, y1 + v); }
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1 + sway, y1 + 2.6, x0 + sway, y1 + 2.6], COPPER, 1);
  aFill(ctx, [-9, y1 + TH, -9, y1 + 14, 9, y1 + 14, 9, y1 + TH], DARK, 1.2); for (const q of [22, 26.4]) seg(ctx, -8, y1 + q, 8, y1 + q, 1.6, COPPER, 'butt');
  if (o.inside) { const hy = y1 + 26 - ((time * 6) % 8); dot(ctx, 0, hy + 5, 4.4, PINE); dot(ctx, 0, hy, 3.4, STEEL); } // a dwarf on the stair
  face(ctx, sway * 0.6, y1 + 13, 9.4, 0.78); ctx.restore();
  for (const s of [-1, 1]) if (H > 6) beam(ctx, (s > 0 ? x1 : x0) + sway, y1 + 1, s > 0 ? x1 : x0, y1 + H - 1, 3.2, STEEL);
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), OAK_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = y0 + 7.3; q < y1 - 1; q += 7.3) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } else for (let q = x0 + 7.3; q < x1 - 1; q += 7.3) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: iron merlons with copper tops on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of Object.keys(S).filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2; for (const q of [-0.46, 0, 0.46]) { const cx = ex + Math.abs(m[1]) * hf * q, cy = ey + Math.abs(m[0]) * hf * q; aFill(ctx, m[1] ? rect(cx - 4, cy - 6.4, 8, 7.4) : rect(cx - 2, cy - 8, 4, 9.6), IRON, 1.4); if (m[1]) seg(ctx, cx - 3.4, cy - 5.4, cx + 3.4, cy - 5.4, 1.8, COPPER, 'butt'); } }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), IRON, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], IRON, 1.7); for (const u of [0.03, 0.87]) aFill(ctx, [...Q(u, -11), ...Q(u + 0.12, -11), ...Q(u + 0.12, 11), ...Q(u, 11)], COPPER, 1.1);
    rivets(ctx, ...Q(0.3, -8.6), ...Q(0.3, 8.6), ...Q(0.7, -8.6), ...Q(0.7, 8.6)); rune(ctx, ...Q(0.5, 0), 3.4, 2);
  };
  const stack = (cx, cy, i) => { chimney(ctx, cx, cy + 1, 13, 3.6); if (hpPct > 0.2 && i % 3 === 0) steam(ctx, cx, cy - 15, time * 0.8 + i * 0.37, 0.9, 4, 6); };
  // back to front: far chimneys, bridge, near chimneys. A bridge still standing upright is edge-on, behind them all.
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); stack(x0, y0, 0); stack(x1, y0, 1); if (!early && !dy) bridge(); stack(x0, y1, 2); stack(x1, y1, 3); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: PINE, woodL: OAK_L, woodD: IRON_D, deck: OAK_L, interior: DARK, dust: '150, 135, 110',
  clad(ctx, Q, s, R, time, torn) { // the green plates, some torn off
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { if (torn && (i + j + s) % 3 === 1) continue; const a = i / 3, e = (i + 1) / 3, v = 0.04 + j * 0.46, w = v + 0.44; aFill(ctx, [...Q(a, v), ...Q(e, v), ...Q(e, w), ...Q(a, w)], (i + j) % 2 ? PINE_D : PINE, 1); rivets(ctx, ...Q(a + 0.05, v + 0.08), ...Q(e - 0.05, v + 0.08), ...Q(a + 0.05, w - 0.08), ...Q(e - 0.05, w - 0.08)); }
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], COPPER, 1);
    for (const u of [0.08, 0.42, 0.76]) aFill(ctx, [...Q(u, 0.02), ...Q(u + 0.18, 0.02), ...Q(u + 0.18, -0.2), ...Q(u, -0.2)], IRON, 1);
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.2, STEEL); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) aFill(ctx, [x - 6, y, x - 1, y - 4, x + 6, y - 1, x + 2, y + 4], i % 2 ? PINE : IRON, 1.1); else stick(ctx, x, y, a, 5, 2.4, i % 2 ? COPPER : OAK_L); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), IRON, 1.6); for (const b of [-10, 7]) aFill(ctx, rect(b, -9, 3, 18), COPPER, 1); ctx.restore(); rune(ctx, x, y, 3.2, 2); },
  flag(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); chimney(ctx, 0, 0, 13, 3.6); ctx.restore(); }, // no flag: a fallen chimney
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, STEEL); },
  fire: flame, smoke,
};

// ================================================================== CANNON
/** Where the muzzle is on screen, relative to (x, y): for the ball and the smoke. */
export function cannonMuzzle(dir, recoil = 0) { const [dx, dy] = DIRV[dir]; const a = (dir === 'up' ? 18 : 25) - recoil; return [dx * a, dy * a - 19]; }
/**
 * The Great Cannon. state 'idle' | 'move' | 'fire' (phase 0..1: the shot leaves at FIRE_AT, then it recoils
 * and is pushed back into place) | 'destroyed'. +dir points at the wall; it never goes near it.
 */
export const FIRE_AT = 0.12;
export function drawDwarfCannon(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', phase = 0, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir], dead = state === 'destroyed' || hpPct <= 0;
  const q = state === 'fire' && phase >= FIRE_AT ? (phase - FIRE_AT) / (1 - FIRE_AT) : -1, rec = q < 0 ? 0 : q < 0.08 ? 8 * easeOutCubic(q / 0.08) : 8 * (1 - easeOutCubic(clamp01((q - 0.3) / 0.5)));
  const P = (a, b, h) => [(a - rec) * dx - b * dy, (a - rec) * dy + b * dx - h], rot = (state === 'move' ? time * 2 : 0) - rec * 0.12;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 6, -dy * 6 + 2, dy ? 16 : 28, dy ? 22 : 8, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.26)'; ctx.fill();
  if (dead) { cannonWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const W = (b) => { const c = P(0, b, 9); wheel(ctx, c[0], c[1], 9, rot, dy ? 0.4 : 1); }, near = dx || 1;
  if (dy) { W(-11); W(11); beam(ctx, ...P(0, -10, 9), ...P(0, 10, 9), 2.6, IRON); } else W(-9 * near);
  const TA = dir === 'up' ? -19 : -25; // drawn shorter where it points at the viewer
  // trail: two oak cheeks meeting in one iron-shod tail
  for (const b of dy ? [-5, 5] : [0]) beam(ctx, ...P(2, b, 11), ...P(TA, b * 0.3, 2), dy ? 4 : 5.6, OAK); dot(ctx, ...P(TA - 1, 0, 2.4), 3.4, IRON);
  // barrel: fat at the breech, a flared mouth, two copper bands
  const A = P(-11, 0, 13), M = P(dir === 'up' ? 18 : 25, 0, 19), L = Math.hypot(M[0] - A[0], M[1] - A[1]), ux = (M[0] - A[0]) / L, uy = (M[1] - A[1]) / L, B = (d, e) => [A[0] + ux * d * L - uy * e, A[1] + uy * d * L + ux * e];
  const breech = () => { dot(ctx, ...B(-0.1, 0), 3, COPPER, 1.4); };
  if (dir !== 'up') breech();
  const bar = [...B(0, -6.4), ...B(0.5, -5.6), ...B(0.88, -4.4), ...B(1, -6.4), ...B(1, 6.4), ...B(0.88, 4.4), ...B(0.5, 5.6), ...B(0, 6.4), ...B(-0.05, 3.4), ...B(-0.05, -3.4)];
  aFill(ctx, bar, BRONZE, 1.8); trace(ctx, [...B(0.02, -4.6 * (dx || 1)), ...B(0.86, -3 * (dx || 1)), ...B(0.86, -1 * (dx || 1)), ...B(0.02, -1.6 * (dx || 1))]); ctx.fillStyle = BRONZE_L; ctx.fill();
  for (const [d, e] of [[0.06, 6.8], [0.5, 6.2]]) aFill(ctx, [...B(d, -e), ...B(d + 0.1, -e), ...B(d + 0.1, e), ...B(d, e)], COPPER, 1.2);
  rune(ctx, ...B(0.32, 0), 2.7, 0, 1);
  if (dir === 'down') { dot(ctx, ...B(1, 0), 6.4, BRONZE_L, 1.6); dot(ctx, ...B(1, 0), 4, DARK, 1); } else if (dir === 'up') { breech(); dot(ctx, ...B(0.02, 0), 5, BRONZE_L, 1.3); dot(ctx, ...B(0.02, 0), 2, COPPER, 1); }
  else { const [mx, my] = B(1, 0); ctx.beginPath(); ctx.ellipse(mx, my, 2, 6, Math.atan2(uy, ux), 0, TAU); ctx.fillStyle = DARK; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.4; ctx.stroke(); }
  if (!dy) W(9 * near);
  if (state === 'fire' && phase < FIRE_AT + 0.02) { const [fx, fy] = B(0.1, 0); for (let i = 0; i < 5; i++) { const a = i * 1.26 + time * 9; seg(ctx, fx, fy - 7, fx + Math.cos(a) * 3.4, fy - 7 + Math.sin(a) * 3.4, 1.1, GLOW); } dot(ctx, fx, fy - 7, 1.4, GLOW_L, 0); }
  if (q >= 0) powder(ctx, ...B(1.04, 0), q / 0.8, 1.7, Math.atan2(uy, ux));
  if (hpPct < 0.35) smoke(ctx, 0, -16, time, seed);
  ctx.restore();
}
/** Split barrel on the ground, one wheel flat, the other rolled away. */
function cannonWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1, up = dir === 'up' || dir === 'down'; ctx.save(); ctx.scale(s, 1); if (up) ctx.rotate(dir === 'down' ? 0.5 : -0.5);
  ctx.save(); ctx.translate(-19, -3); ctx.scale(1, 0.55); wheel(ctx, 0, 0, 9, 0.4, 1); ctx.restore(); stick(ctx, -8, 3, 0.35, 12, 4.4, OAK); stick(ctx, 4, -9, -0.6, 7, 2.6, OAK_L);
  ctx.save(); ctx.translate(6, -4); ctx.rotate(0.14); const b = [-17, -6.4, 2, -5.4, 5, -9, 6, -4, 12, -7.6, 17, -8, 18, 4.6, 10, 5, 1, 5.6, -17, 6.4]; aFill(ctx, b, BRONZE, 1.8); aFill(ctx, [2, -4.6, 5, -8, 6, -3.4, 11, -6, 9, 0, 3, 0.6], DARK, 1); aFill(ctx, [-15, -6.8, -11, -6.8, -11, 6.8, -15, 6.8], COPPER, 1.2); rune(ctx, -5.4, 0, 2.7, 0, 0); ctx.restore();
  wheel(ctx, 22, 5, 8, 1, 0.55); ctx.restore(); flame(ctx, 4 * s, -9, 1, time); smoke(ctx, 2 * s, -16, time, seed);
}
