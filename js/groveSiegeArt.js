// js/groveSiegeArt.js
// The Walking Wood's siege engines (same contracts, footprints, heights and wall contact as the other armies'),
// and the one no other army has, the Mother Root:
//   Sapling Ladder    two young trees with their branches for rungs, still in leaf
//   Acorn Ram         a roof of giant leaves; the log ends in an acorn as big as a barrel
//   Hollow Oak        a hollow tree stump that walks on its roots; its rings are the deck
//   Mother Root       drawMotherRoot: an old tree in a cart. Its root crawls under the field (rootRidge) and climbs
//                     the wall (rootRamp); men walk up it
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { taper } from './leanKit.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { leaf, clump, marks, blob, MOSS, MOSS_L, MOSS_D, GOLD, GOLD_L, GOLD_D, BIRCH, BARK, BARK_L, BARK_D, BERRY } from './groveArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DARK = '#1d1612', CUT = '#dcb77e', CUT_D = '#a67f4e', NUT = '#b8702f', EARTH = '#8a6a48';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
/** Slice of a log, rings and all. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, BARK, 1.6 / squash); dot(ctx, 0, 0, r - 1.6, CUT, 0.8); ctx.strokeStyle = CUT_D; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, 0, r - 3.4, 0, TAU); ctx.stroke();
  if (squash > 0.5) seg(ctx, 0, 0, Math.cos(rot) * (r - 1.6), Math.sin(rot) * (r - 1.6), 1.1, A_INK, 'butt'); dot(ctx, 0, 0, 1.3, BARK_D, 0); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = BARK) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#e07a2a', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffe08a'; ctx.fill();
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}


// ================================================================== LADDER
export function drawGroveLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise)), at = Math.atan2(dy, dx);
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u + (i % 2 ? 0.02 : -0.02), -hw), ...P(u - (i % 2 ? 0.02 : -0.02), hw), 1.8, BIRCH); });
  for (const b of [-hw, hw]) { const s = b > 0 ? 1 : -1; for (const u of [0.02, 0.05]) beam(ctx, ...P(u, b), ...P(u - 0.06, b + s * (u > 0.03 ? 5 : 1)), 1.6, BARK); taper(ctx, [...P(0, b), ...P(0.33, b + s * 0.8), ...P(0.66, b - s * 0.6), ...P(1.02, b)], 4.6, 2.4, BARK); [[0.16, 1], [0.46, -1], [0.76, 1]].forEach(([u, e], i) => leaf(ctx, ...P(u + (b > 0 ? 0.1 : 0), b + s * 1.4), at + s * 1.05 * (dx < 0 ? 1 : 1) + Math.sin(time * 2 + i) * 0.05, 7.4, 2.4, i % 2 ? GOLD : MOSS_L, 1)); }
  for (const b of [-hw, hw]) { const p = P(1.0, b), h = at + (b > 0 ? -0.5 : 0.5); taper(ctx, [...p, p[0] + dx * 5, p[1] + dy * 5, p[0] + dx * 8 + Math.cos(h) * 1, p[1] + dy * 8 + k * 2, p[0] + dx * 5 - Math.sin(at) * (b > 0 ? 4 : -4), p[1] + dy * 5 + Math.cos(at) * (b > 0 ? 4 : -4)], 2.6, 1.4, BARK); } // shoots that curl round the stone
  ctx.restore();
}
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 1.8, BIRCH);
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) { const [px, py] = Q(f, b); stick(ctx, px, py, at + t, l, 3.2); leaf(ctx, px, py, at + t + 1, 7, 2.3, GOLD, 1); } leaf(ctx, ...Q(22, 6), 0.4, 7, 2.4, MOSS_L, 1); ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
/** An acorn, cap to the log, its point at the striking end. The same from every side. */
function acorn(ctx, [tx, ty], dir) {
  const [dx, dy] = DIRV[dir], q = (...p) => { const r = []; for (let i = 0; i < p.length; i += 2) r.push(tx + dx * p[i] - dy * p[i + 1], ty + dy * p[i] + dx * p[i + 1]); return r; };
  aFill(ctx, q(-11, -8, -5, -7.6, -1.6, -4.6, 0, -1.4, 2.4, 0, 0, 1.4, -1.6, 4.6, -5, 7.6, -11, 8), NUT, 1.8); flat(ctx, q(-10, -5.6, -5, -5.4, -2.4, -3, -5, -3.4, -10, -3.6), '#e0a055');
  const c = q(-10, -9.4, -14, -9, -18, -5.6, -19.4, -2, -19.4, 2, -18, 5.6, -14, 9, -10, 9.4); aFill(ctx, c, BARK_L, 1.7); for (const e of [-6, -2, 2, 6]) seg(ctx, ...q(-10.4, e, -17, e * 0.62), 0.9, A_INK, 'butt'); for (const f of [-12.6, -15.6]) seg(ctx, ...q(f, -8 - (f + 12.6) * -0.6, f, 8 + (f + 12.6) * -0.6), 0.9, A_INK, 'butt');
}
export function drawGroveRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 10, ZR = 26;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-4, 0, z), ...P(tip - 18, 0, z), 5, BIRCH); { const a = P(tip - 21, 0, z); marks(ctx, dy ? [a[0], a[1], 1.4] : [a[0], a[1] - 1, 1.2]); } acorn(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  // roof: four giant leaves hung over a birch pole. It stops short of the front, so the acorn shows from every side
  const S0 = A0 - 1, S1 = A1 - 5, N = 2, W = B * 1.2, near = dir === 'down' ? S1 : S0, frame = (a) => { for (const b of [-1, 1]) beam(ctx, ...P(a, b * (B - 1), 6), ...P(a, -b * 2, ZR + 3), 2.4, BIRCH); };
  aFill(ctx, [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)], BARK_L, 1.5);
  const [q, r] = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]]; aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], BARK, 1.6);
  if (!dy) wheels(true); if (dy) aFill(ctx, [...P(near, -B + 1, 6), ...P(near, 0, ZR), ...P(near, B - 1, 6)], DARK, 1.4);
  const panel = (i, b, c) => { const a0 = mix(S0, S1, i / N), a1 = mix(S0, S1, (i + 1) / N), m = (a0 + a1) / 2, H = (u, k) => P(mix(a0 - 1.6, a1 + 1.6, u), b * W * k, mix(ZR, ZE - 5, k)); aFill(ctx, [...H(0.3, 0), ...H(0.7, 0), ...H(1, 0.3), ...H(0.96, 0.66), ...P(m, b * W * 1.04, ZE - 7), ...H(0.04, 0.66), ...H(0, 0.3)], c, 1.6); seg(ctx, ...H(0.5, 0.02), ...H(0.5, 0.9), 1.2, A_INK, 'butt'); for (const k of [0.3, 0.55]) for (const u of [0.14, 0.86]) seg(ctx, ...H(0.5, k - 0.12), ...H(u, k + 0.06), 0.8, A_INK, 'butt'); if (hpPct < 0.6 && i === 0 && (dy ? b > 0 : b * dx > 0)) aFill(ctx, [...H(0.2, 0.34), ...H(0.7, 0.26), ...H(0.56, 0.5), ...H(0.8, 0.66), ...H(0.3, 0.7)], DARK, 1.1); };
  if (!dy) { frame(S0); frame(S1); }
  (dy ? [-1, 1] : [-dx, dx]).forEach((b, j) => { for (let i = 0; i < N; i++) { const n = dir === 'up' ? N - 1 - i : i; panel(n, b, !dy && !j ? MOSS_D : n % 2 ? GOLD : MOSS_L); } });
  beam(ctx, ...P(S0 - 2, 0, ZR + 0.4), ...P(S1 + 1.6, 0, ZR + 0.4), 2.4, BARK_L); if (dy) frame(near);
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; }, at = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.1, BIRCH);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], BARK, 1.7); beam(ctx, ...P(-30, 9, 4), ...P(-2, -10, 5), 2.4, BIRCH);
  leaf(ctx, ...P(-32, -4, 5), at + 0.5, 22, 7, MOSS_L, 1.6); leaf(ctx, ...P(-14, 10, 5), at - 0.7, 21, 7, GOLD, 1.6); leaf(ctx, ...P(-10, -15, 3), at + 2.6, 17, 5.6, MOSS_D, 1.5);
  beam(ctx, ...P(2, -5, 3), ...P(11, -6, 2), 5, BIRCH); acorn(ctx, P(28, -5, 0), dir); flame(ctx, ...P(-9, 0, 5), 1, time); smoke(ctx, -dx * 14, -dy * 14 - 12, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const GROVE_TOWER_H = 30;
const TH = GROVE_TOWER_H;
export function drawGroveTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 2.6 + seed) * 1.3 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); }
  // every side alike: bark, two lit knot-holes, a leaf over the door, shelf mushrooms, and roots for feet
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 20, y1 - 1, fw + 40, H + 9); ctx.clip();
  const foot = (i, a, f, w) => { const u = rolling ? Math.max(0, Math.sin(time * 5.2 + i * 2.1)) * 3 : 0, st = rolling ? Math.cos(time * 5.2 + i * 2.1) * 2 : 0; taper(ctx, [a, y1 + 18, a + (f - a) * 0.2, y1 + 25, f - (f - a) * 0.3 + st, y1 + 26 - u, f + st, y1 + TH + 2.6 - u], w, 2.6, BARK); };
  foot(0, x0 + 5, x0 - 7, 10); foot(1, x1 - 5, x1 + 7, 10);
  const t = [x0 + sway, y1, x1 + sway, y1, x1 - 1.6 + sway * 0.4, y1 + 12, x1 + 1, y1 + 24, x1 - 4, y1 + TH, x1 - 9, y1 + 26, x1 - 14, y1 + TH + 0.6, x0 + 14, y1 + TH + 0.6, x0 + 9, y1 + 26, x0 + 4, y1 + TH, x0 - 1, y1 + 24, x0 + 1.6 + sway * 0.4, y1 + 12]; aFill(ctx, t, BARK, 1.8);
  for (const [a, e, f, l] of [[-17, 3, 14, 1], [-7, 2, 7, -1], [7.4, 2, 8, 1], [16.6, 4, 13, -1], [-15.4, 17, 25, -1], [15, 18, 26, 1], [-9.6, 14, 20, 1], [10, 15, 21, -1]]) seg(ctx, a + sway * 0.6, y1 + e, a + l, y1 + f, 1.2, BARK_D, 'butt');
  if (hpPct < 0.65) aFill(ctx, [x1 - 14, y1 + 17, x1 - 6, y1 + 18.4, x1 - 5, y1 + 26, x1 - 12, y1 + 27], DARK, 1.1);
  aFill(ctx, [-6.6, y1 + TH, -7, y1 + 22, -3.4, y1 + 16.6, 3, y1 + 16, 7, y1 + 21.4, 6.4, y1 + TH], DARK, 1.6);
  if (o.inside) { const hy = y1 + 27 - ((time * 6) % 7); dot(ctx, 0, hy + 5, 4, MOSS); dot(ctx, 0, hy, 3, '#e9c49d'); }
  for (const s of [-1, 1]) { const X = s * 12 + sway * 0.7, c = hpPct < 0.35 && s > 0 ? DARK : GOLD; ctx.save(); ctx.translate(X, y1 + 9.4); ctx.rotate(s * 0.2); ctx.scale(0.82, 1); dot(ctx, 0, 0, 5, BARK_L, 1.4); dot(ctx, 0, 0, 3.2, c, 1.1); if (c === GOLD) blob(ctx, 0, 0.4, 1.7, GOLD_L); ctx.restore(); }
  leaf(ctx, sway * 0.7, y1 + 2.6, Math.PI / 2, 12, 3.8, GOLD, 1.4);
  for (const [a, b, r] of [[x0 + 2.6, 17, 5], [x0 + 5, 21, 3.8], [x1 - 3, 15.4, 4.4]]) { ctx.beginPath(); ctx.ellipse(a, y1 + b, r, r * 0.62, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = BERRY; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.2; ctx.stroke(); blob(ctx, a - r * 0.3, y1 + b - r * 0.26, 0.8, BIRCH); }
  ctx.restore();
  // the deck: a sawn stump, ring in ring
  ctx.translate(sway, 0); const c = 6, oct = (m) => { const a = x0 + m, b = x1 - m, e = y0 + m, f = y1 - m, q = Math.max(1, c - m * 0.2); return [a + q, e, b - q, e, b, e + q, b, f - q, b - q, f, a + q, f, a, f - q, a, e + q]; };
  aFill(ctx, rect(x0, y0, fw, fh), BARK, 2); aFill(ctx, oct(2.6), CUT, 1.2); ctx.strokeStyle = CUT_D; ctx.lineWidth = 1; for (const m of [6, 9.6, 13.4]) { trace(ctx, oct(m)); ctx.closePath(); ctx.stroke(); } for (const [a, b] of [[-0.6, -0.8], [0.9, 0.5]]) seg(ctx, a * 3, b * 3, a * (fw / 2 - 4), b * (fh / 2 - 4), 1, CUT_D, 'butt');
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: splintered bark on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of ['up', 'left', 'right', 'down'].filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2, W = (q, h) => [ex + Math.abs(m[1]) * hf * q, ey + Math.abs(m[0]) * hf * q - h]; const top = [[-1, 7], [-0.8, 10], [-0.6, 6], [-0.42, 9], [-0.2, 5], [0.06, 9.4], [0.26, 6], [0.5, 10.6], [0.66, 6], [0.86, 9], [1, 6]]; if (m[1]) aFill(ctx, [...top.flatMap(([q, h]) => W(q, h)), ...W(1, -1), ...W(-1, -1)], BARK_L, 1.6); else for (let i = 0; i < 5; i++) { const q = -0.8 + i * 0.4; aFill(ctx, [...W(q - 0.16, -1), ...W(q - 0.14, 5), ...W(q, 9 + (i % 2) * 2), ...W(q + 0.16, 4), ...W(q + 0.16, -1)], BARK_L, 1.3); } }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), BARK, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(0.5, -10), ...Q(0.96, -11.4), ...Q(1.04, -4), ...Q(0.96, 1), ...Q(1.05, 6), ...Q(0.98, 11), ...Q(0.5, 10), ...Q(0, 11)], BARK_L, 1.7); for (const b of [-6, 6]) seg(ctx, ...Q(0.08, b), ...Q(0.9, b * 1.05), 1.1, BARK_D, 'butt'); leaf(ctx, ...Q(0.14, 0), Math.atan2(ty, tx), 12, 4, GOLD, 1.3);
  };
  const bush = (a, b, i) => { clump(ctx, a, b - 4, 7, i % 2 ? MOSS_L : GOLD, i + Math.sin(time * 2 + i) * 0.05, 1.5); };
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); bush(x0, y0, 0); bush(x1, y0, 1); if (!early && !dy) bridge(); bush(x0, y1, 1); bush(x1, y1, 2); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: BARK, woodL: BARK_L, woodD: BARK_D, deck: CUT, interior: DARK, dust: '126, 112, 88',
  clad(ctx, Q, s, R, time, torn) { // bark with its cracks, a knot-hole, and the leaf
    aFill(ctx, torn ? [...Q(0, 0.05), ...Q(0.4, 0), ...Q(0.5, 0.3), ...Q(0.7, 0.1), ...Q(1, 0.2), ...Q(0.94, 0.96), ...Q(0.5, 0.86), ...Q(0.06, 0.97)] : [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.98), ...Q(0, 0.98)], BARK, 1.2);
    for (const [u, a, b] of [[0.14, 0.1, 0.5], [0.4, 0.5, 0.9], [0.64, 0.34, 0.8], [0.88, 0.3, 0.7]]) seg(ctx, ...Q(u, a), ...Q(u + 0.04, b), 1.1, BARK_D, 'butt'); if (!torn) { dot(ctx, ...Q(0.3, 0.3), 3.4, DARK, 1.2); dot(ctx, ...Q(0.74, 0.3), 3.4, DARK, 1.2); }
  },
  deckTop(ctx, Q) { ctx.strokeStyle = CUT_D; ctx.lineWidth = 1; for (const m of [0.16, 0.3, 0.42]) { trace(ctx, [...Q(m, m), ...Q(1 - m, m), ...Q(1 - m, 1 - m), ...Q(m, 1 - m)]); ctx.closePath(); ctx.stroke(); } },
  deckEnd(ctx, Q) { aFill(ctx, [...Q(0, 0.18), ...Q(0, -0.16), ...Q(0.14, -0.3), ...Q(0.26, -0.08), ...Q(0.44, -0.28), ...Q(0.6, -0.06), ...Q(0.78, -0.3), ...Q(1, -0.1), ...Q(1, 0.18)], BARK_L, 1); },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.4, BARK_L); },
  wheel(ctx, x, y, r) { for (const e of [-1, 0.2, 1.2]) taper(ctx, [x, y - 4, x + e * 3, y - 2, x + e * 6, y, x + e * 9, y + 4], 5, 1.6, BARK); }, // roots, not wheels
  wheelFlat(ctx, x, y) { clump(ctx, x, y, 6, MOSS_L, 0.4, 1.4); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) leaf(ctx, x - 5, y, a, 11, 3.6, i % 2 ? GOLD : MOSS_L, 1.2); else stick(ctx, x, y, a, 5, 2.4, i % 2 ? BARK_L : BARK); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-10, -9, 2, -8, 11, -10, 10, 0, 12, 8, 0, 9, -10, 8], BARK_L, 1.6); ctx.restore(); leaf(ctx, x - 6, y, 0.2, 12, 4, GOLD, 1.2); },
  flag(ctx, x, y) { clump(ctx, x, y - 4, 7, GOLD, 0, 1.4); },
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, BARK_L); },
  fire: flame, smoke,
};

// ================================================================== THE MOTHER ROOT
/** Where its root goes into the ground, relative to (x, y). */
export const rootMouth = (dir) => { const [dx, dy] = DIRV[dir]; return [dx * 30, dy * 30]; };
/**
 * An old oak in a cart. state 'idle' | 'move' | 'destroyed'; rooted 0..1: its great root reaches down in front of the
 * cart (towards dir) and into the ground, and its eyes light up. The rest of the root: rootRidge, rootRamp.
 */
export function drawMotherRoot(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', rooted = 0, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; motherWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const move = state === 'move', jog = move ? Math.abs(Math.sin(time * 5 + seed)) * 0.8 : 0, sway = move ? Math.sin(time * 2.6) * 0.03 : Math.sin(time * 1.2 + seed) * 0.014, P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h - jog], rot = move ? time * 2 : 0;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(0, 3, dy ? 20 : 27, dy ? 23 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  const W = (near) => { for (const a of [-12, 12]) for (const b of [-13, 13]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6.2, rot, dy ? 0.42 : 1); } };
  const great = () => { const r = clamp01(rooted), e = P(mix(22, 31, r), 0, mix(13, -1, r)), s = P(5, 0, 15), m = P(18, 0, 20); taper(ctx, [...s, ...m, ...P(mix(26, 29, r), 0, mix(20, 12, r)), ...e], 9, r > 0.95 ? 6 : 3, BARK_L); if (r > 0.9) for (const b of [-1, 1]) taper(ctx, [...P(20, b * 2, 13), ...P(25, b * 5, 13), ...P(28, b * 9, 8), ...P(dy > 0 ? 25 : 30, b * 13, -0.6)], 4.4, 2, BARK); };
  W(false); if (dir === 'up') great();
  aFill(ctx, [...P(-18, -11, 13), ...P(18, -11, 13), ...P(18, 11, 13), ...P(-18, 11, 13)], EARTH, 1.6); // earth in a birch-log box
  const face = dir === 'down' ? [[18, -11], [18, 11]] : dir === 'up' ? [[-18, 11], [-18, -11]] : [[-18, 11 * dx], [18, 11 * dx]]; for (const h of [5, 9.4]) beam(ctx, ...P(...face[0], h), ...P(...face[1], h), 3, BIRCH); { const a = P(...face[0], 7), b = P(...face[1], 7); marks(ctx, [mix(a[0], b[0], 0.25), a[1] + 2, 1.6, mix(a[0], b[0], 0.7), a[1] + 1.6, 1.8, mix(a[0], b[0], 0.5), a[1] - 2.6, 1.6]); } if (!dy) W(true);
  // the tree: short, twisted and very old. It turns its face to the wall
  const c = P(-2, 0, 13), f = dx || 0; ctx.save(); ctx.translate(...c); ctx.rotate(sway);
  for (const [e, w] of [[-14, 6], [13, 6], [-7, 5], [8, 5]]) taper(ctx, [e * 0.3, -7, e * 0.7, -4, e * 0.9, -1, e, 3], w, 2, BARK);
  taper(ctx, [-4, -22, -12, -28, -14, -30, -17, -38], 7, 3, BARK); taper(ctx, [4, -22, 12, -27, 14, -30, 16, -39], 7, 3, BARK); clump(ctx, -15, -38, 11, MOSS, 0.3 + sway); clump(ctx, 15, -39, 11, MOSS, 1 - sway);
  aFill(ctx, [-9, 0, -7, -9, -8.4, -18, -5, -27, 5, -27, 8, -18, 6.6, -9, 9.4, 0, 3, -2.4, -3, -2.4], BARK, 1.9); aHatch(ctx, [-9, 0, -7, -9, -8.4, -18, -5, -27, 1, -27, 0, -3], -3, 1.8, 0.4); clump(ctx, 0, -42, 14, MOSS_L, -sway); clump(ctx, -8, -34, 8, GOLD, 0.9); clump(ctx, 9, -33, 7.6, GOLD, 1.9);
  if (dir !== 'up') { const g = clamp01(rooted); for (const e of [-3.2, 3.2]) { aFill(ctx, [e + f * 1.6 - 2.4, -17, e + f * 1.6, -19, e + f * 1.6 + 2.4, -17, e + f * 1.6, -14.6], BARK_D, 1.1); if (g > 0.05) blob(ctx, e + f * 1.6, -16.8, 1.4 * g, GOLD_L); } aFill(ctx, [f * 1.6 - 3.4, -10.4, f * 1.6 + 3.4, -10.6, f * 1.6 + 1.8, -7 + g, f * 1.6 - 2, -7 + g], BARK_D, 1.1); } else for (const [a, b] of [[-3, -20], [2.6, -16], [-1, -9]]) seg(ctx, a, b, a + 0.8, b + 5, 1.2, BARK_D, 'butt');
  ctx.restore(); if (dir !== 'up') great(); if (hpPct < 0.35) smoke(ctx, 0, -20, time, seed); ctx.restore();
}
/** The root on its way: broken earth from (x0, y0) towards (x1, y1), k 0..1 of the distance. */
export function rootRidge(ctx, x0, y0, x1, y1, k, time = 0) {
  if (k <= 0) return; const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 7), a = Math.atan2(y1 - y0, x1 - x0); ctx.save(); ctx.lineJoin = 'round';
  for (let i = 0; i <= n * k; i++) { const t = i / n, w = Math.sin(i * 1.9) * 2.6, X = mix(x0, x1, t) - Math.sin(a) * w, Y = mix(y0, y1, t) + Math.cos(a) * w, head = i > n * k - 2, r = (head ? 6.4 + Math.sin(time * 18) * 0.7 : 5) + (i % 3) * 0.6; aFill(ctx, [X - r, Y + 2.4, X - r * 0.7, Y - r * 0.6, X + 0.6, Y - r * 0.9, X + r * 0.8, Y - r * 0.5, X + r, Y + 2.4], i % 2 ? EARTH : '#a07e58', 1.3); if (i % 4 === 2 && !head) taper(ctx, [X - 6, Y + 1, X - 3, Y - 8, X + 4, Y - 8, X + 6, Y + 2], 3.4, 2.6, BARK_L); }
  ctx.restore();
}
/** The root over the wall: a living ramp from its foot (0) to L along dir at (x, y), grown by k 0..1. */
export function rootRamp(ctx, x, y, dir, L, k, time = 0) {
  if (k <= 0) return; const at = Math.atan2(...[...DIRV[dir]].reverse()); ctx.save(); ctx.translate(x, y); ctx.rotate(at); ctx.lineJoin = 'round'; const g = easeOutCubic(clamp01(k)) * L;
  seg(ctx, 0, 4, g * 0.9, 4, 15, 'rgba(23, 17, 10, 0.22)', 'round');
  for (let i = 0; i < 6; i++) { const u = 0.1 + i * 0.145; if (u * L > g - 3) break; seg(ctx, u * L - 1.4, -8, u * L + 1.4, 8, 4.4, A_INK); seg(ctx, u * L - 1.4, -8, u * L + 1.4, 8, 2.4, BARK_L); }
  for (const [s, w, e] of [[-1, 6.4, 0.94], [1, 7, 1]]) { const l = g * e; taper(ctx, [-4, s * 11, l * 0.3, s * 5, l * 0.7, s * 9.4, l, s * 5], w, 3, s > 0 ? BARK_L : BARK); taper(ctx, [l - 1, s * 5, l + 5, s * 4, l + 6, s * 9, l + 1, s * 10], 3, 1.4, s > 0 ? BARK_L : BARK); }
  for (const [u, s, c] of [[0.2, -1, GOLD], [0.42, 1, MOSS_L], [0.6, -1, MOSS_L], [0.8, 1, GOLD], [0.92, -1, GOLD]]) { const q = clamp01((g / L - u) * 5); if (q > 0) leaf(ctx, u * L, s * 8.6, s * 1.2 + Math.sin(time * 2 + u * 9) * 0.08, 8 * q, 2.7 * q, c, 1.1); } ctx.restore();
}
/** The cart burst open, the tree on its side with its roots in the air. */
function motherWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.ellipse(2, 3, 34, 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); ctx.save(); ctx.scale(s, 1);
  wheel(ctx, -24, -5, 6, 1, 0.55); aFill(ctx, [-26, 0, -18, -7, -4, -8, 2, -1, -3, 6, -20, 8], EARTH, 1.6); stick(ctx, -18, 7, 0.12, 12, 3, BIRCH); stick(ctx, -20, -7, -0.4, 8, 3, BIRCH);
  for (const [e, f] of [[-12, -14], [-16, -4], [-13, 6]]) taper(ctx, [-2, -3, -6, -6, -10, f * 0.6, e, f], 5, 1.6, BARK); aFill(ctx, [-5, -10, 6, -9.4, 18, -8, 19, 2, 6, 3.4, -5, 5], BARK, 1.8); for (const e of [2, 8, 13]) seg(ctx, e, -7, e + 3, -1, 1.2, BARK_D, 'butt');
  clump(ctx, 24, -11, 10, MOSS, 0.4); clump(ctx, 27, 3, 10.6, MOSS_L, 1.2); clump(ctx, 18, 5, 6.4, GOLD, 0.2); wheel(ctx, 6, 9, 6, 0.4, 0.8); leaf(ctx, 34, 12, 0.3, 8, 2.6, GOLD, 1); ctx.restore(); flame(ctx, 12 * s, -7, 0.9, time); smoke(ctx, 10 * s, -14, time, seed);
}
