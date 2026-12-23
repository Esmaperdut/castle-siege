// js/sunlessSiegeArt.js
// The Sunless' siege engines (same contracts, footprints, heights and wall contact as the other armies'),
// and the one no other army has, the Black Sun:
//   Spruce Ladder     black trunks with the bark on, bone rungs, harpoon heads for hooks
//   Fallen Star Ram   a frame under pale hides; the log ends in a piece of the sky
//   Stave Tower       black planks, a skirt of shingles, a burning window on every side, antlers at the corners
//   Black Sun         drawBlackSun: an iron sun on a mast; where it looks, it is night (nightfall)
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { antler, eclipse, blob, IRON, IRON_L, IRON_D, FUR, FUR_D, BONE, HOT, HOT_L, STEEL } from './sunlessArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const PLANK = '#5b4943', PLANK_L = '#7c665b', PLANK_D = '#3a2e2c', DARK = '#17141b', ROCK = '#38333f', ROCK_L = '#5a5364';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
/** Solid slab wheel with an iron rim. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, IRON_L, 1.6 / squash); dot(ctx, 0, 0, r - 1.8, PLANK, 0.8);
  if (squash > 0.5) for (const o of [-2, 2]) { const c = Math.cos(rot), s = Math.sin(rot), l = r - 2.6; seg(ctx, -c * l - s * o, -s * l + c * o, c * l - s * o, s * l + c * o, 1, A_INK, 'butt'); }
  dot(ctx, 0, 0, 1.8, BONE); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = PLANK) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#ee4b93', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffd0e4'; ctx.fill();
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}

// ================================================================== LADDER
export function drawSunlessLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u, -hw - 2), ...P(u, hw + 2), 1.9, BONE); });
  for (const b of [-hw, hw]) { const j = b > 0 ? 1 : -1; beam(ctx, ...P(0, b), ...P(0.95, b), 3.2, PLANK); for (const u of [0.17, 0.46, 0.77]) beam(ctx, ...P(u, b), ...P(u + 0.05, b + j * 3), 1.3, PLANK); for (const u of [0.31, 0.62]) seg(ctx, ...P(u - 0.02, b), ...P(u + 0.02, b), 3.6, HOT, 'butt'); } // branch stubs and red cord
  for (const b of [-hw, hw]) { const [tx, ty] = P(0.94, b), q = (f, e) => [tx + dx * f - dy * e, ty + dy * f + dx * e + (f > 4 ? k : 0)]; aFill(ctx, [...q(0, -1.4), ...q(3, -1.4), ...q(1.6, -4.4), ...q(10 - k * 1.4, 0), ...q(1.6, 4.4), ...q(3, 1.4), ...q(0, 1.4)], STEEL, 1.3); }
  ctx.restore();
}
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 1.9, BONE);
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) { const [px, py] = Q(f, b); stick(ctx, px, py, at + t, l, 3.2); }
  { const [px, py] = Q(24, -6); aFill(ctx, [px - 4, py - 3.4, px + 5, py, px - 4, py + 3.4], STEEL, 1.2); } ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
export function drawSunlessRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 11, ZR = 27;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-3, 0, z), ...P(tip - 9, 0, z), 5.4, PLANK_L); for (const a of [-13, -10.6]) dot(ctx, ...P(tip + a, 0, z), 3.6, IRON_L); star(ctx, P(tip, 0, z), dir, time + seed); };
  const A_ = (a) => { for (const b of [-1, 1]) beam(ctx, ...P(a, b * B, 5), ...P(a, -b * 2.4, ZR + 4), 2.6, PLANK_L); }; // crossed poles, the ridge lies in the fork
  wheels(false); if (dir === 'up') front();
  aFill(ctx, [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)], DARK, 1.5);
  const [q, r] = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]];
  aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], PLANK, 1.6);
  if (dir !== 'up') A_(dir === 'down' ? A0 - 1 : A0); else A_(A1);
  if (!dy) wheels(true);
  // hides over the poles, one pale, one dark, one pale; their edges hang ragged
  const N = 3, slope = (b) => { for (let i = 0; i < N; i++) { const S0 = A0 + 1, S1 = A1 - 1, a = S0 + ((S1 - S0) * i) / N, e = S0 + ((S1 - S0) * (i + 1)) / N, g = (u, h) => P(mix(a, e, u), b * 1.1, h); if (hpPct < 0.6 && i === 1 && b > 0) { aFill(ctx, [...P(a, 0, ZR), ...P(e, 0, ZR), ...P(mix(a, e, 0.8), b * 0.5, 20), ...P(mix(a, e, 0.3), b * 0.7, 17)], FUR_D, 1.3); continue; } aFill(ctx, [...P(a, 0, ZR), ...P(e, 0, ZR), ...g(1, ZE), ...g(0.8, ZE - 3), ...g(0.62, ZE), ...g(0.4, ZE - 3.6), ...g(0.2, ZE - 0.4), ...g(0, ZE - 2)], i % 2 ? FUR_D : FUR, 1.4); } };
  (dy ? [-B, B] : [-B * dx, B * dx]).forEach(slope);
  { const m = P((A0 + A1) / 2, dy ? 0 : B * 0.62 * dx, dy ? ZR + 0.4 : 17); if (!dy) eclipse(ctx, m[0], m[1], 4.2); }
  beam(ctx, ...P(A0 - 3, 0, ZR + 1), ...P(A1 + 3, 0, ZR + 1), 2.4, PLANK_L); if (dir === 'down') A_(A1); else if (dir === 'up') A_(A0); else A_(A1);
  { const a = dir === 'down' ? A1 + 3 : A0 - 3, [fx, fy] = P(a, 0, ZR + 2); for (const e of [-1, 1]) antler(ctx, fx + e, fy, e, 0.72); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
/** A piece of the sky, bound in iron. The same rock from every side; its front face is the point that strikes. */
function star(ctx, [tx, ty], dir, time) {
  const [dx, dy] = DIRV[dir], cx = tx - dx * 7.4, cy = ty - dy * 7.4 - (dir === 'down' ? 1 : 0), g = 0.75 + Math.sin(time * 4) * 0.25, f = dir === 'left' ? -1 : 1, Q = (...p) => p.map((v, i) => (i % 2 ? cy + v : cx + v * f));
  blob(ctx, cx, cy, 15, `rgba(238, 75, 147, ${(0.2 * g).toFixed(2)})`);
  const r = Q(-9.6, -3, -6, -9.6, 0.4, -8.4, 4, -12.4, 7.4, -6, 10, -1.4, 8, 5, 3.4, 9.6, -3, 8, -8.4, 7.4, -11.4, 2.4); aFill(ctx, r, ROCK, 1.9); aFill(ctx, Q(-6, -9.6, 0.4, -8.4, 2, -2, -4, 0, -9.6, -3), ROCK_L, 0.9);
  for (const c of [[-4, 0, 2, -2, 6, -6.4], [2, -2, 4.4, 3, 3, 8], [-4, 0, -6.6, 5.4], [4.4, 3, 8.6, 1.4]]) { const p = Q(...c); for (const [w, col] of [[2.6, A_INK], [1.5, HOT], [0.6, HOT_L]]) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); } }
}
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.2, i % 2 ? BONE : PLANK_L);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], PLANK, 1.7);
  beam(ctx, ...P(-30, -9, 4), ...P(-6, 12, 5), 2.6, PLANK_L); beam(ctx, ...P(-24, 13, 4), ...P(-2, -10, 5), 2.6, PLANK_L);
  aFill(ctx, [...P(-30, -4, 5), ...P(-22, -12, 4), ...P(-14, -9, 5), ...P(-11, 2, 6), ...P(-16, 12, 4), ...P(-22, 8, 5), ...P(-29, 9, 4)], FUR, 1.5); aFill(ctx, [...P(-12, -10, 4), ...P(-4, -13, 4), ...P(1, -3, 5), ...P(-3, 6, 4), ...P(-10, 3, 6)], FUR_D, 1.4);
  beam(ctx, ...P(2, -5, 3), ...P(12, -6, 2), 5, PLANK_L); star(ctx, P(24, -5, 0), dir, time);
  { const [ax, ay] = P(-31, 12, 2); antler(ctx, ax, ay, 1, 0.8); } flame(ctx, ...P(-16, -1, 5), 1.1, time); flame(ctx, ...P(-6, 1, 5), 0.8, time + 2); smoke(ctx, -dx * 14, -dy * 14 - 14, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const SUNLESS_TOWER_H = 30;
const TH = SUNLESS_TOWER_H;
/** A tall window with a pointed head, burning inside. */
function lancet(ctx, x, y, w, h, c = HOT) { aFill(ctx, [x - w, y, x - w, y - h * 0.62, x, y - h, x + w, y - h * 0.62, x + w, y], c, 1.3); if (c === HOT) flat(ctx, [x - w * 0.5, y - 0.8, x - w * 0.5, y - h * 0.5, x, y - h * 0.74, x + w * 0.5, y - h * 0.5, x + w * 0.5, y - 0.8], HOT_L); }
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
export function drawSunlessTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 3.1 + seed) * 1 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); for (const wx of [x0 + 9, x1 - 9]) wheel(ctx, wx, y1 + TH - 2, 6.4, rolling ? time * 2.2 : 0, dy ? 0.42 : 1); }
  // every side alike: upright black planks, a skirt of shingles, a burning window above it, the door below
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 14, y1 - 1, fw + 28, H + 4); ctx.clip();
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1, y1 + TH, x0, y1 + TH], PLANK, 1.8);
  for (let i = 1; i < 7; i++) { const u = x0 + (fw * i) / 7; seg(ctx, u + sway, y1 + 1, u, y1 + TH, 0.9, 'rgba(23, 17, 10, 0.55)', 'butt'); }
  if (hpPct < 0.65) aFill(ctx, [x1 - 13, y1 + 19, x1 - 4, y1 + 20.4, x1 - 5, y1 + 28, x1 - 12, y1 + 27], DARK, 1.1);
  aFill(ctx, [-6.4, y1 + TH, -6.4, y1 + 22, 0, y1 + 16.4, 6.4, y1 + 22, 6.4, y1 + TH], DARK, 1.5);
  if (o.inside) { const hy = y1 + 27 - ((time * 6) % 7); dot(ctx, 0, hy + 5, 4, FUR); dot(ctx, 0, hy, 3.2, IRON); }
  lancet(ctx, sway * 0.7 - 12.4, y1 + 12.4, 2.8, 10); lancet(ctx, sway * 0.7 + 12.4, y1 + 12.4, 2.8, 10, hpPct < 0.35 ? DARK : HOT); eclipse(ctx, sway * 0.7, y1 + 6.8, 5);
  const n = 7, w = (fw + 6) / n; for (let i = 0; i < n; i++) { const a = x0 - 3 + w * i + sway * 0.5; if (hpPct < 0.5 && i === 5) continue; aFill(ctx, [a, y1 + 12.4, a + w, y1 + 12.4, a + w, y1 + 16, a + w / 2, y1 + 18.6, a, y1 + 16], i % 2 ? IRON : IRON_D, 1.1); }
  ctx.restore();
  for (const s of [-1, 1]) if (H > 6) beam(ctx, (s > 0 ? x1 : x0) + sway, y1 + 1, s > 0 ? x1 : x0, y1 + H - 1, 3.2, PLANK_L);
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), PLANK_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = y0 + 7.3; q < y1 - 1; q += 7.3) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } else for (let q = x0 + 7.3; q < x1 - 1; q += 7.3) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: sharpened stakes on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of Object.keys(S).filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2; for (const q of [-0.5, -0.17, 0.17, 0.5]) { const cx = ex + Math.abs(m[1]) * hf * q * 1.2, cy = ey + Math.abs(m[0]) * hf * q * 1.2, w1 = m[1] ? 2.8 : 1.9; aFill(ctx, [cx - w1, cy + 1, cx - w1, cy - 6, cx, cy - 10, cx + w1, cy - 6, cx + w1, cy + 1], PLANK, 1.3); flat(ctx, [cx - w1 * 0.7, cy - 6.4, cx, cy - 9.2, cx + w1 * 0.7, cy - 6.4], BONE); } }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), PLANK, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], PLANK, 1.7); for (const b of [-11, 8]) aFill(ctx, [...Q(0, b), ...Q(1, b), ...Q(1, b + 3), ...Q(0, b + 3)], IRON_L, 1.1); eclipse(ctx, ...Q(0.5, 0), 5.4);
  };
  const post = (cx, cy) => { beam(ctx, cx, cy, cx, cy - 8, 3.4, PLANK_L); for (const e of [-1, 1]) antler(ctx, cx + e * 0.8, cy - 8, e, 0.86, e < 0 ? BONE : FUR_D); };
  // back to front: far posts, bridge, near posts. A bridge still standing upright is edge-on, behind them all.
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); post(x0, y0); post(x1, y0); if (!early && !dy) bridge(); post(x0, y1); post(x1, y1); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: PLANK, woodL: PLANK_L, woodD: PLANK_D, deck: PLANK_L, interior: DARK, dust: '120, 110, 115',
  clad(ctx, Q, s, R, time, torn) { // planks, and the skirt of shingles across them
    for (let i = 0; i < 5; i++) { if (torn && (i + s) % 4 === 1) continue; const a = i / 5, e = (i + 1) / 5; aFill(ctx, [...Q(a, 0.04), ...Q(e, 0.04), ...Q(e, 0.95), ...Q(a, 0.95)], PLANK, 0.9); aFill(ctx, [...Q(a, 0.42), ...Q(e, 0.42), ...Q(e, 0.55), ...Q((a + e) / 2, 0.66), ...Q(a, 0.55)], i % 2 ? IRON : IRON_D, 0.9); }
    if (!torn) aFill(ctx, [...Q(0.42, 0.36), ...Q(0.42, 0.2), ...Q(0.5, 0.08), ...Q(0.58, 0.2), ...Q(0.58, 0.36)], HOT, 1);
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], PLANK_L, 1);
    for (const u of [0.06, 0.3, 0.54, 0.78]) aFill(ctx, [...Q(u, 0.02), ...Q(u + 0.14, 0.02), ...Q(u + 0.07, -0.3)], BONE, 1);
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.2, PLANK_L); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) aFill(ctx, [x - 6, y, x - 1, y - 4, x + 6, y - 1, x + 2, y + 4], i % 2 ? IRON : FUR_D, 1.1); else stick(ctx, x, y, a, 5, 2.4, i % 2 ? PLANK_L : PLANK); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), PLANK, 1.6); for (const b of [-9, 6]) aFill(ctx, rect(-10, b, 20, 3), IRON_L, 1); ctx.restore(); eclipse(ctx, x, y, 4.8); },
  flag(ctx, x, y) { antler(ctx, x, y, 1, 1.1); antler(ctx, x, y, -1, 1); }, // no flag: a pair of antlers
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, PLANK_L); },
  fire: flame, smoke,
};

// ================================================================== THE BLACK SUN
/**
 * An iron sun on a mast. lit 0..1: how hard its rim burns. state 'idle' | 'move' | 'destroyed'.
 * +dir points at the wall; it stands out of bowshot and faces the stretch it darkens (nightfall).
 */
export function drawBlackSun(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', lit = 0, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; sunWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const sway = state === 'move' ? Math.sin(time * 3 + seed) * 1.4 : Math.sin(time * 1.1 + seed) * 0.5, P = (a, b, h) => [a * dx - b * dy + sway * (h / 46), a * dy + b * dx - h], rot = state === 'move' ? time * 2 : 0;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(0, 3, dy ? 17 : 24, dy ? 20 : 10, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  const W = (near) => { for (const a of [-13, 13]) for (const b of [-11, 11]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.4); wheel(ctx, c[0], c[1], 5.8, rot, dy ? 0.42 : 1); } };
  W(false); for (const b of [-8, 8]) beam(ctx, ...P(-18, b, 6), ...P(18, b, 6), 3.2, PLANK); for (const a of [-16, 0, 16]) beam(ctx, ...P(a, -8, 6), ...P(a, 8, 6), 2.6, PLANK_L); if (!dy) W(true);
  const C = P(3, 0, 47), sq = dy ? 1 : 0.46, mast = () => { for (const [a, b] of [[-15, -8], [-15, 8], [14, -8], [14, 8]]) beam(ctx, ...P(a, b, 6), ...P(0, 0, 30), 1.8, PLANK_L); beam(ctx, ...P(0, 0, 6), ...P(1, 0, 44), 3.6, PLANK_L); for (const h of [14, 24]) seg(ctx, ...P(0, 0, h), ...P(0, 0, h + 3), 5.6, HOT, 'butt'); };
  const sun = () => {
    const R = 16, g = lit * (0.85 + Math.sin(time * 7) * 0.15);
    if (g > 0.02) { ctx.save(); ctx.translate(C[0], C[1]); ctx.scale(sq * 0.7 + 0.3, 1); blob(ctx, 0, 0, R * 1.9, `rgba(238, 75, 147, ${(0.16 * g).toFixed(2)})`); blob(ctx, 0, 0, R * 1.45, `rgba(238, 75, 147, ${(0.22 * g).toFixed(2)})`); ctx.restore(); }
    ctx.save(); ctx.translate(C[0], C[1]); ctx.scale(sq, 1);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + time * 0.12 * (0.3 + lit), l = R + (i % 2 ? 5 : 8) + g * 3 * Math.sin(time * 5 + i * 2); aFill(ctx, [Math.cos(a - 0.15) * R, Math.sin(a - 0.15) * R, Math.cos(a) * l, Math.sin(a) * l, Math.cos(a + 0.15) * R, Math.sin(a + 0.15) * R], i % 2 ? IRON : lit > 0.3 ? HOT : BONE, 1.3); }
    dot(ctx, 0, 0, R, IRON_L, 1.9); dot(ctx, 0, 0, R - 2.4, lit > 0.3 ? HOT : '#8e3b62', 1); if (lit > 0.3) { ctx.beginPath(); ctx.arc(0, 0, R - 3.2, 0, TAU); ctx.strokeStyle = HOT_L; ctx.lineWidth = 1.2; ctx.stroke(); } dot(ctx, 0.8, 0.6, R - 5, dir === 'up' ? IRON_D : DARK, 1);
    if (dir === 'up') for (const a of [0.5, 2.1, 3.7, 5.2]) seg(ctx, 0, 0, Math.cos(a) * (R - 1), Math.sin(a) * (R - 1), 1.8, IRON_L); ctx.restore(); // its back: iron braces
  };
  if (dir === 'up') { sun(); mast(); } else { mast(); sun(); }
  if (hpPct < 0.35) smoke(ctx, 0, -16, time, seed);
  ctx.restore();
}
/** The night it throws on the wall: an oval of dark with a burning edge and a few stars. k 0..1 grows it. */
export function nightfall(ctx, x, y, rx, ry, k, time = 0) {
  if (k <= 0.01) return; ctx.save(); ctx.translate(x, y); ctx.scale(rx * k, ry * k); ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU);
  const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1); g.addColorStop(0, 'rgba(22, 12, 40, 0.6)'); g.addColorStop(0.86, 'rgba(22, 12, 40, 0.56)'); g.addColorStop(0.94, 'rgba(150, 40, 100, 0.6)'); g.addColorStop(1, 'rgba(238, 75, 147, 0)'); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  for (let i = 0; i < 14; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 14) * 0.82, tw = 0.5 + Math.sin(time * 3 + i * 1.7) * 0.5, sx = x + Math.cos(a) * d * rx * k, sy = y + Math.sin(a) * d * ry * k, l = 1.2 + tw * 1.2; seg(ctx, sx - l, sy, sx + l, sy, 0.7, `rgba(255, 230, 242, ${(0.35 + tw * 0.5).toFixed(2)})`, 'butt'); seg(ctx, sx, sy - l, sx, sy + l, 0.7, `rgba(255, 230, 242, ${(0.35 + tw * 0.5).toFixed(2)})`, 'butt'); }
}
/** The sun fallen flat, cracked, its mast snapped. */
function sunWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.ellipse(0, 2, 30, 12, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); ctx.save(); ctx.scale(s, 1);
  ctx.save(); ctx.translate(-23, -2); ctx.scale(1, 0.55); wheel(ctx, 0, 0, 6, 0.4, 1); ctx.restore(); stick(ctx, -10, 4, 0.1, 14, 3.2); stick(ctx, -8, -6, -0.35, 13, 3, PLANK_L); stick(ctx, -2, 7, 0.7, 6, 2.4, PLANK_L);
  ctx.save(); ctx.translate(13, -3); ctx.rotate(-0.12); ctx.scale(1, 0.56); for (let i = 0; i < 12; i++) { if (i === 3 || i === 8) continue; const a = (i / 12) * TAU, l = i % 2 ? 20 : 23; aFill(ctx, [Math.cos(a - 0.15) * 15, Math.sin(a - 0.15) * 15, Math.cos(a) * l, Math.sin(a) * l, Math.cos(a + 0.15) * 15, Math.sin(a + 0.15) * 15], i % 2 ? IRON : BONE, 1.3); } dot(ctx, 0, 0, 16, IRON_L, 1.9); dot(ctx, 0, 0, 13.4, '#8e3b62', 1); dot(ctx, 0, 0, 11, DARK, 1); ctx.restore();
  aFill(ctx, [6, -9, 11, -5, 9, -1, 15, 4, 12.4, -1.4, 14.6, -5, 9.6, -9.6], IRON_L, 1); wheel(ctx, 30, 6, 5.6, 1, 0.55); ctx.restore(); flame(ctx, -8 * s, -4, 1, time); smoke(ctx, -6 * s, -10, time, seed);
}
