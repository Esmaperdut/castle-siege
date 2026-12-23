// js/drownedSiegeArt.js
// The Drowned Court's siege engines (same contracts, footprints, heights and wall contact as the other armies'),
// and the one no other army has, the Great Anchor:
//   Boarding Ladder   two ship's spars bound in coral rope, with small anchors for hooks
//   Dragonwing Ram    a ram under two dragon's wings; the log ends in a carved dragon's head
//   Stern Tower       the back end of a warship on wheels: lit cabin windows, lanterns, a folded dragon's wing at each side
//   Great Anchor      drawGreatAnchor: throws an anchor on a chain into the wall and winds the wall down
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { pearlHook, dragonHead, DEEP, DEEP_L, PEARL, PEARL_D, CORAL, CORAL_L, CORAL_D, STEEL } from './drownedArt.js';

const { TAU, A_INK, trace, seg, aFill, easeOutCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const HULL = '#4f464e', HULL_L = '#786c72', HULL_D = '#312b33', DARK = '#17141b', GLOW = '#ffb668', GLOW_L = '#fff0cc', IRON = '#7c8a94';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
/** Ship's wheel: spokes and a coral rim. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, HULL_L, 1.6 / squash); dot(ctx, 0, 0, r - 2, DARK, 0.8);
  if (squash > 0.5) for (let i = 0; i < 3; i++) { const a = rot + (i * Math.PI) / 3, c = Math.cos(a) * (r - 1.6), s = Math.sin(a) * (r - 1.6); seg(ctx, -c, -s, c, s, 1.5, HULL_L, 'butt'); }
  dot(ctx, 0, 0, 2, CORAL); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = HULL) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#f27a48', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffe0b0'; ctx.fill();
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}

/** Lantern on a post, foot at (x, y). */
function lantern(ctx, x, y, h, time) { beam(ctx, x, y, x, y - h, 2.6, HULL_L); dot(ctx, x, y - h - 3.4, 7, `rgba(255, 182, 104, ${(0.2 + Math.sin(time * 4 + x) * 0.05).toFixed(2)})`, 0); aFill(ctx, [x - 2.6, y - h, x - 3, y - h - 5.4, x + 3, y - h - 5.4, x + 2.6, y - h], GLOW, 1.3); aFill(ctx, [x - 3.8, y - h - 5, x, y - h - 9, x + 3.8, y - h - 5], CORAL, 1.2); }
/** Anchor flying along a: its crown at (x, y), the ring behind it. */
export function drawAnchor(ctx, x, y, a, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); beam(ctx, -17, 0, -2, 0, 2.6, IRON); beam(ctx, -13.4, -5, -13.4, 5, 1.8, HULL_L); ctx.beginPath(); ctx.arc(-19, 0, 2.4, 0, TAU); ctx.strokeStyle = A_INK; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = IRON; ctx.lineWidth = 1.3; ctx.stroke();
  aFill(ctx, [2.4, 0, 0, -5.4, -5, -9.4, -11.6, -11.6, -8.4, -7.4, -9.4, -5.6, -5.4, -6, -3, -2.6, -2.6, 0, -3, 2.6, -5.4, 6, -9.4, 5.6, -8.4, 7.4, -11.6, 11.6, -5, 9.4, 0, 5.4], STEEL, 1.5); ctx.restore();
}
/** Chain from (x0, y0) to (x1, y1), hanging sag px. */
export function drawChain(ctx, x0, y0, x1, y1, sag = 0) {
  const go = (w, c, dash) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.stroke(); }; ctx.save(); ctx.lineCap = 'butt'; go(3.6, A_INK, []); go(1.7, STEEL, [3, 1.5]); ctx.restore();
}

// ================================================================== LADDER
export function drawDrownedLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u, -hw), ...P(u, hw), 1.8, HULL_L); });
  for (const b of [-hw, hw]) { beam(ctx, ...P(0, b), ...P(0.93, b), 3, HULL); for (const u of [0.09, 0.24, 0.39, 0.54, 0.69, 0.84]) seg(ctx, ...P(u - 0.026, b), ...P(u + 0.026, b), 4.4, CORAL, 'butt'); }
  for (const b of [-hw, hw]) drawAnchor(ctx, ...P(1.08 - k * 0.02, b), Math.atan2(dy, dx), 0.5);
  ctx.restore();
}
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 1.9, HULL_L);
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) { const [px, py] = Q(f, b), a = at + t; stick(ctx, px, py, a, l, 3); for (const e of [-6, 5]) seg(ctx, px + Math.cos(a) * (e - 1.3), py + Math.sin(a) * (e - 1.3), px + Math.cos(a) * (e + 1.3), py + Math.sin(a) * (e + 1.3), 4.4, CORAL, 'butt'); }
  drawAnchor(ctx, ...Q(25, -6), at + 0.5, 0.55); ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
/** Carved dragon's head on the end of the log: from the side, or from above when it points up or down the screen. */
function ramHead(ctx, [tx, ty], dir) {
  if (dir === 'left' || dir === 'right') { ctx.save(); ctx.translate(tx, ty); if (dir === 'left') ctx.scale(-1, 1); dragonHead(ctx, -13.6, 0.4, 0, 0.35, 1.1, DEEP_L); aFill(ctx, [-22.6, -4.8, -18.8, -5.2, -18.8, 5.4, -22.6, 5], CORAL, 1.3); ctx.restore(); return; }
  const dy = DIRV[dir][1], q = (...p) => p.map((v, i) => (i % 2 ? ty + v * dy : tx + v));
  for (const s of [-1, 1]) aFill(ctx, q(s * 4, -12.6, s * 9.6, -11.4, s * 8, -9, s * 9.4, -5.8, s * 4.4, -7.4), CORAL, 1.1); // cheek frills
  aFill(ctx, q(-4.4, -20, 4.4, -20, 4.8, -16, -4.8, -16), CORAL, 1.3);
  aFill(ctx, q(-4, -17, 4, -17, 6, -12, 5.2, -8, 2.8, -4.6, 3.5, -0.6, 1.8, 2.4, -1.8, 2.4, -3.5, -0.6, -2.8, -4.6, -5.2, -8, -6, -12), DEEP_L, 1.6);
  for (const s of [-1, 1]) { aFill(ctx, q(s * 1.4, -12.6, s * 4.2, -11.6, s * 7.4, -14.6, s * 9.2, -20.6, s * 5.4, -17.4), PEARL, 1.2); aFill(ctx, q(s * 1.8, -7.4, s * 4.8, -9.6, s * 4, -6.2), '#ffcf5c', 0.8); dot(ctx, tx + s * 1.7, ty + 0.4 * dy, 0.7, A_INK, 0); }
  for (const f of [-9.6, -6.4, -3.4]) seg(ctx, ...q(-0.9, f, 0, f + 1.2), 0.9, A_INK, 'butt'), seg(ctx, ...q(0.9, f, 0, f + 1.2), 0.9, A_INK, 'butt'); // scales down the nose
}
export function drawDrownedRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 9, ZR = 26;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-3, 0, z), ...P(tip - 19, 0, z), 5.2, HULL_L); ramHead(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  // roof: two dragon's wings over a timber frame. It stops short of the front, so the head shows from every side
  const S0 = A0 - 1, S1 = A1 - 6, N = 2, at = (i) => mix(S0, S1, i / N), top = (i) => mix(S0 + 5, S1 - 1, i / N), W = B * 1.14;
  aFill(ctx, [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)], HULL_L, 1.5);
  const [q, r] = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]]; aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], HULL, 1.6);
  if (!dy) wheels(true);
  const near = dir === 'down' ? S1 : S0, frame = (a) => { for (const b of [-1, 1]) beam(ctx, ...P(a, b * (B - 1), 6), ...P(a, 0, ZR - 1), 2.4, HULL_L); };
  if (dy) aFill(ctx, [...P(near, -B + 1, 6), ...P(near, 0, ZR), ...P(near, B - 1, 6)], DARK, 1.4);
  const side = (b, skin) => {
    const p = [...P(S0 + 1, 0, ZR), ...P(S1, 0, ZR)]; for (let i = N; i >= 0; i--) { p.push(...P(at(i), b * W, ZE - 4)); if (i) p.push(...P((at(i) + at(i - 1)) / 2, b * W * 0.86, ZE + 2.4)); } aFill(ctx, p, skin, 1.7);
    if (hpPct < 0.6 && (dy ? b > 0 : b * dx > 0)) { const h = (i, u, k) => { const m = mix(top(i), top(i + 1), u), n = mix(at(i), at(i + 1), u); return P(mix(m, n, k), b * W * k, mix(ZR, ZE, k)); }; aFill(ctx, [...h(0, 0.24, 0.22), ...h(0, 0.7, 0.16), ...h(0, 0.62, 0.5), ...h(0, 0.84, 0.76), ...h(0, 0.36, 0.84), ...h(0, 0.46, 0.5)], DARK, 1.2); }
    for (let i = 0; i <= N; i++) beam(ctx, ...P(top(i), b * 0.6, ZR - 0.6), ...P(at(i), b * W, ZE - 4), 1.3, PEARL);
  };
  (dy ? [-1, 1] : [-dx, dx]).forEach((b, i) => side(b, !dy && !i ? CORAL_D : CORAL));
  if (dir === 'down') frame(S1); else if (dir === 'up') { frame(S0); const c = P(S0, 0, 12); aFill(ctx, [c[0] - 5, c[1] - 5, c[0] + 5, c[1] - 5, c[0] + 5, c[1] + 4, c[0], c[1] + 7, c[0] - 5, c[1] + 4], DEEP, 1.3); pearlHook(ctx, c[0], c[1] - 0.4, 3); }
  beam(ctx, ...P(S0 - 1, 0, ZR + 0.4), ...P(S1 + 2, 0, ZR + 0.4), 2.6, HULL_L); for (let i = 0; i < 3; i++) { const c = P(mix(S0 + 4, S1 - 3, i / 2), 0, ZR + 1.2); aFill(ctx, [c[0] - 2, c[1], c[0] - 2.2 * dx, c[1] - 5, c[0] + 2, c[1]], PEARL, 1.1); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.2, HULL_L);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], HULL, 1.7); beam(ctx, ...P(-28, 9, 4), ...P(-2, -10, 5), 2.6, HULL_L);
  // one wing lies across the wreck, the other is in rags
  aFill(ctx, [...P(-31, -6, 5), ...P(-20, -15, 5), ...P(-17, -8, 6), ...P(-9, -14, 5), ...P(-8, -4, 6), ...P(-1, -2, 5), ...P(-12, 4, 7), ...P(-27, 6, 6)], CORAL, 1.6); for (const [e, h] of [[-20, -15], [-9, -14], [-1, -2]]) beam(ctx, ...P(-26, 4, 6), ...P(e, h, 5), 1.4, PEARL);
  aFill(ctx, [...P(-10, 8, 4), ...P(2, 6, 4), ...P(-1, 14, 4), ...P(-6, 11, 4)], CORAL_D, 1.4);
  beam(ctx, ...P(2, -5, 3), ...P(10, -6, 2), 5, HULL_L); ramHead(ctx, P(27, -5, 0), dir); flame(ctx, ...P(-5, -3, 5), 1, time); smoke(ctx, -dx * 14, -dy * 14 - 12, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const DROWNED_TOWER_H = 30;
const TH = DROWNED_TOWER_H;
/** A dragon's wing folded against the hull: knuckle and claw at the top, the skin hanging in points. */
function foldedWing(ctx, x, y, s) {
  const q = (...p) => p.map((v, i) => (i % 2 ? y + v : x + v * s)); aFill(ctx, q(0, -17, 8, -25, 14, -17, 19, -4, 12.6, -6.4, 10, 6, 5, -0.6, 0, 5), CORAL, 1.8);
  seg(ctx, ...q(8, -23, 10, 4), 1.3, A_INK, 'butt'); beam(ctx, ...q(0, -9, 8, -24), 1.7, DEEP_L); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(...q(8, -24)); ctx.quadraticCurveTo(...q(15, -17, 18.6, -5)); }, 1.5, DEEP_L); aFill(ctx, q(6, -24.4, 8.6, -30, 10.4, -23.6), PEARL, 1.1);
}
export function drawDrownedTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 2.4 + seed) * 1.2 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); for (const wx of [x0 + 10, x1 - 10]) wheel(ctx, wx, y1 + TH - 2, 6.4, rolling ? time * 2.2 : 0, dy ? 0.42 : 1); }
  // every side alike: a hull that narrows to the keel, a lit cabin gallery, a door, a folded wing at each side
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 20, y1 - 10, fw + 40, H + 13); ctx.clip();
  for (const s of [-1, 1]) foldedWing(ctx, (s > 0 ? x1 : x0) + sway * 0.6 - s * 2.4, y1 + 22, s);
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1 - 1, y1 + 14, x1 - 5, y1 + TH, x0 + 5, y1 + TH, x0 + 1, y1 + 14], HULL, 1.8);
  for (const h of [17.4, 21.6, 25.8]) seg(ctx, x0 + 2 + (h - 14) * 0.25, y1 + h, x1 - 2 - (h - 14) * 0.25, y1 + h, 0.9, 'rgba(23, 17, 10, 0.55)', 'butt');
  if (hpPct < 0.65) aFill(ctx, [x1 - 15, y1 + 18, x1 - 6, y1 + 19.4, x1 - 7, y1 + 27, x1 - 14, y1 + 26], DARK, 1.1);
  aFill(ctx, [-6, y1 + TH, -6, y1 + 21, -3, y1 + 17.4, 3, y1 + 17.4, 6, y1 + 21, 6, y1 + TH], DARK, 1.5);
  if (o.inside) { const hy = y1 + 27 - ((time * 6) % 7); dot(ctx, 0, hy + 5, 4, DEEP); dot(ctx, 0, hy, 3, PEARL); }
  for (const e of [-12.6, 0, 12.6]) { const X = e + sway * 0.7, c = hpPct < 0.35 && e > 0 ? DARK : GLOW; aFill(ctx, [X - 4, y1 + 11, X - 4, y1 + 6, X - 2, y1 + 3.4, X + 2, y1 + 3.4, X + 4, y1 + 6, X + 4, y1 + 11], c, 1.4); if (c === GLOW) flat(ctx, [X - 2.4, y1 + 10, X - 2.4, y1 + 7, X + 2.4, y1 + 7, X + 2.4, y1 + 10], GLOW_L); seg(ctx, X, y1 + 4, X, y1 + 11, 1, A_INK, 'butt'); }
  aFill(ctx, rect(x0 - 1 + sway * 0.6, y1 + 11.6, fw + 2, 3.2), CORAL, 1.3); aFill(ctx, rect(x0 - 1 + sway, y1 - 0.4, fw + 2, 2.8), CORAL, 1.2);
  ctx.restore();
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), HULL_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = x0 + 5; q < x1 - 1; q += 5) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } else for (let q = y0 + 5; q < y1 - 1; q += 5) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // the ship's rail on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of Object.keys(S).filter((q) => q !== dir)) { const m = S[d], ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2, hf = m[1] ? fw / 2 : fh / 2, W = (q, h) => [ex + Math.abs(m[1]) * hf * q, ey + Math.abs(m[0]) * hf * q - h]; for (const q of [-0.72, -0.36, 0, 0.36, 0.72]) seg(ctx, ...W(q, 0), ...W(q, 6), 2.6, A_INK, 'butt'), seg(ctx, ...W(q, 0), ...W(q, 6), 1.1, PEARL_D, 'butt'); beam(ctx, ...W(-1, 6.6), ...W(1, 6.6), 2.2, CORAL); }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), HULL, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], DEEP, 1.7); for (const b of [-11, 8.4]) aFill(ctx, [...Q(0, b), ...Q(1, b), ...Q(1, b + 2.6), ...Q(0, b + 2.6)], HULL_L, 1.1); pearlHook(ctx, ...Q(0.5, 0), 5);
  };
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); lantern(ctx, x0, y0, 9, time); lantern(ctx, x1, y0, 9, time); if (!early && !dy) bridge(); lantern(ctx, x0, y1, 9, time); lantern(ctx, x1, y1, 9, time); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: HULL, woodL: HULL_L, woodD: HULL_D, deck: HULL_L, interior: DARK, dust: '120, 112, 116',
  clad(ctx, Q, s, R, time, torn) { // hull planks, the coral moulding and the cabin windows
    for (let i = 0; i < 4; i++) { if (torn && (i + s) % 3 === 1) continue; aFill(ctx, [...Q(0.03, 0.42 + i * 0.14), ...Q(0.97, 0.42 + i * 0.14), ...Q(0.97, 0.56 + i * 0.14), ...Q(0.03, 0.56 + i * 0.14)], HULL, 0.9); }
    aFill(ctx, [...Q(0.02, 0.33), ...Q(0.98, 0.33), ...Q(0.98, 0.43), ...Q(0.02, 0.43)], CORAL, 1); for (const u of [0.12, 0.42, 0.72]) aFill(ctx, [...Q(u, 0.3), ...Q(u + 0.17, 0.3), ...Q(u + 0.17, 0.08), ...Q(u, 0.08)], torn || u > 0.5 ? DARK : GLOW, 1);
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) { aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], HULL_L, 1); for (const u of [0.1, 0.4, 0.7, 0.95]) seg(ctx, ...Q(u, 0.02), ...Q(u, -0.2), 1.6, A_INK); seg(ctx, ...Q(0.04, -0.22), ...Q(0.75, -0.22), 3.4, A_INK); seg(ctx, ...Q(0.04, -0.22), ...Q(0.75, -0.22), 1.7, CORAL); },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.8, HULL_L); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) { aFill(ctx, [x - 6, y + 2, x + 1, y - 5, x + 7, y + 1, x + 2, y + 1, x, y + 5], CORAL, 1.2); beam(ctx, x + 1, y - 5, x + 6, y + 1, 1.2, PEARL); } else stick(ctx, x, y, a, 5, 2.4, i % 2 ? HULL_L : HULL); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), DEEP, 1.6); for (const b of [-9, 6.4]) aFill(ctx, rect(-10, b, 20, 2.6), HULL_L, 1); ctx.restore(); pearlHook(ctx, x, y, 4.6); },
  flag(ctx, x, y, time = 0) { aFill(ctx, [x - 2.6, y, x - 3, y - 5.4, x + 3, y - 5.4, x + 2.6, y], PEARL_D, 1.3); aFill(ctx, [x - 3.8, y - 5, x, y - 9, x + 3.8, y - 5], CORAL, 1.2); }, // no flag: a lantern gone out
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, HULL_L); },
  fire: flame, smoke,
};

// ================================================================== THE GREAT ANCHOR
const MOUTH = [28, 25]; // along, up: where the loaded anchor's crown is
/** Where the chain leaves the engine, relative to (x, y). */
export const anchorMouth = (dir) => { const [dx, dy] = DIRV[dir]; return [dx * 10, dy * 10 - 21]; };
/**
 * A ship's bow on wheels that throws an anchor, and the capstan that winds it back with the wall on it.
 * state 'idle' | 'move' | 'destroyed'; loaded: the anchor is in the trough; draw 0..1: how far the bow is drawn;
 * turn: angle of the capstan. +dir points at the wall. The chain and the flying anchor: drawChain, drawAnchor.
 */
export function drawGreatAnchor(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', loaded = true, draw = 1, turn = 0.4, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; anchorWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const jog = state === 'move' ? Math.abs(Math.sin(time * 6 + seed)) * 0.7 : 0, P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h - jog], rot = state === 'move' ? time * 2 : 0;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(0, 3, dy ? 18 : 28, dy ? 26 : 12, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  const W = (near) => { for (const a of [-14, 12]) for (const b of [-12, 12]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.4); wheel(ctx, c[0], c[1], 5.8, rot, dy ? 0.42 : 1); } };
  W(false); aFill(ctx, [...P(-21, -9, 7), ...P(14, -9, 7), ...P(21, 0, 7), ...P(14, 9, 7), ...P(-21, 9, 7)], HULL_L, 1.7); // a boat's deck, pointed at the front
  { const e = dir === 'down' ? [[14, 9], [21, 0], [14, -9]] : dir === 'up' ? [[-21, -9], [-21, 9]] : [[-21, 9 * dx], [14, 9 * dx], [21, 0]], p = e.flatMap(([a, b]) => P(a, b, 7)), q = [...e].reverse().flatMap(([a, b]) => P(a, b, 2.6)); aFill(ctx, [...p, ...q], HULL, 1.6); }
  if (!dy) W(true);
  const capstan = () => {
    const c = P(-11, 0, 7), t = P(-11, 0, 17); aFill(ctx, [c[0] - 5.4, c[1], c[0] - 4.2, t[1], c[0] + 4.2, t[1], c[0] + 5.4, c[1]], HULL, 1.5); for (const h of [3, 5.6]) seg(ctx, c[0] - 5, c[1] - h, c[0] + 5, c[1] - h, 1.7, STEEL, 'butt');
    const bar = (a) => { const ex = Math.cos(a) * 14, ey = Math.sin(a) * 7; beam(ctx, t[0] - ex, t[1] - ey, t[0] + ex, t[1] + ey, 1.7, HULL_L); for (const s of [-1, 1]) dot(ctx, t[0] + ex * s, t[1] + ey * s, 1.6, CORAL, 0.9); }; bar(turn); bar(turn + Math.PI / 2); ctx.save(); ctx.translate(...t); ctx.scale(1, 0.6); dot(ctx, 0, 0, 4.8, CORAL, 1.4); ctx.restore(); pearlHook(ctx, t[0], t[1] - 1, 2);
  };
  const bow = () => {
    beam(ctx, ...P(3, -6, 7), ...P(7, 0, 20), 2.2, HULL); beam(ctx, ...P(3, 6, 7), ...P(7, 0, 20), 2.2, HULL); beam(ctx, ...P(12, 0, 7), ...P(8, 0, 20), 2.2, HULL);
    beam(ctx, ...P(-5, 0, 17), ...P(20, 0, 24), 3.6, HULL_L); const nock = P(mix(9, -4, draw), 0, mix(21, 18, draw));
    for (const s of [-1, 1]) { const e = P(mix(12, 5, draw), s * mix(19, 16, draw), 22), m = P(13, s * 9, 22), r = P(10, s * 1.6, 21); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(...r); ctx.quadraticCurveTo(...m, ...e); }, 3, PEARL); seg(ctx, ...e, ...nock, 1.1, A_INK); dot(ctx, ...e, 1.7, CORAL, 1); }
    if (loaded) { const t = P(MOUTH[0], 0, MOUTH[1]); drawAnchor(ctx, ...t, dy ? (dy > 0 ? Math.PI / 2 : -Math.PI / 2) : dx > 0 ? -0.24 : Math.PI + 0.24, 0.95); }
  };
  if (dir === 'up') { bow(); capstan(); } else { capstan(); bow(); }
  if (hpPct < 0.35) smoke(ctx, 0, -14, time, seed);
  ctx.restore();
}
function anchorWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.ellipse(0, 2, 31, 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); ctx.save(); ctx.scale(s, 1);
  ctx.save(); ctx.translate(-25, 0); ctx.scale(1, 0.55); wheel(ctx, 0, 0, 6, 0.4, 1); ctx.restore(); aFill(ctx, [-20, -6, -4, -9, -1, -4, -6, 0, -2, 5, -18, 7], HULL_L, 1.7); aFill(ctx, [3, -8, 15, -6, 22, 1, 13, 6, 2, 5, 6, -1], HULL_L, 1.7);
  drawChain(ctx, -12, 6, 12, 9, 3); drawAnchor(ctx, 31, 6, 0.3, 0.95); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(12, -17, 20, -10); }, 3, PEARL);
  aFill(ctx, [-16, -4, -13, -13, -6, -11, -7, -2], HULL, 1.5); dot(ctx, -9.6, -12, 4, CORAL, 1.3); stick(ctx, 0, 9, 0.2, 7, 1.8, HULL_L); wheel(ctx, 24, -6, 5.6, 1, 0.55); ctx.restore(); flame(ctx, -11 * s, -3, 0.9, time); smoke(ctx, -8 * s, -10, time, seed);
}
