// js/lilySiegeArt.js
// The Lily Kingdom's siege engines, a tournament on wheels (same contracts, footprints, heights
// and wall contact as the other armies'):
//   Oak Ladder      pale oak, red and cream wrappings, gold hooks
//   Unicorn Ram     a striped tent on a cart; the log ends in a white unicorn's head, gold horn
//   Pavilion Tower  oak tower hung with striped cloth, a lily shield on every side, four red spires
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { lily } from './lilyArt.js';

const { TAU, A_INK, trace, seg, aFill, easeOutCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RED = '#b03328', RED_D = '#8c2820', CREAM = '#f5eedb', GOLD = '#e0b13c', OAK = '#b08048', OAK_L = '#c99a5e', OAK_D = '#6d4a28', DARK = '#241a12', WHITE = '#f8f5ec';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, OAK_D, 1.6 / squash);
  if (squash > 0.5) for (const a of [0, TAU / 4]) { const c = Math.cos(rot + a) * (r - 1.6), s = Math.sin(rot + a) * (r - 1.6); seg(ctx, -c, -s, c, s, 1.7, OAK_L); }
  dot(ctx, 0, 0, 1.7, GOLD); ctx.restore();
}
function shield(ctx, x, y, s, f, c) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-5.4, -6.6, 5.4, -6.6, 5.4, 0.6, 0, 7.6, -5.4, 0.6], f, 1.6 / s); ctx.restore(); lily(ctx, x, y - 0.6 * s, 4.3 * s, c, 0.7); }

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

// ================================================================== LADDER
export function drawLilyLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const step = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + step) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + step) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u, -hw), ...P(u, hw), 2.2, OAK_L); });
  for (const b of [-hw, hw]) { beam(ctx, ...P(0, b), ...P(0.96, b), 3, OAK); for (const [u, c] of [[0.165, RED], [0.465, CREAM], [0.765, RED]]) seg(ctx, ...P(u - 0.035, b), ...P(u + 0.035, b), 3.4, c, 'butt'); }
  for (const b of [-hw, hw]) { const [tx, ty] = P(0.96, b); inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + dx * 5, ty + dy * 5); ctx.lineTo(tx + dx * (8 - k * 1.5), ty + dy * (8 - k * 1.5) + 3); }, 2.3, GOLD); dot(ctx, tx, ty, 2.3, GOLD); }
  ctx.restore();
}

/** Fallen back off the wall, snapped in pieces. */
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 5; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 2.2, OAK_L);
  [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]].forEach(([f, b, l, t], i) => { const [px, py] = Q(f, b); stick(ctx, px, py, at + t, l, 3); seg(ctx, px - Math.cos(at + t) * 2.4, py - Math.sin(at + t) * 2.4, px + Math.cos(at + t) * 2.4, py + Math.sin(at + t) * 2.4, 3.4, i % 2 ? CREAM : RED, 'butt'); });
  dot(ctx, ...Q(21, -7), 2.3, GOLD); dot(ctx, ...Q(10, 6), 2.3, GOLD);
  ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
export function drawLilyRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 11, ZR = 25;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-4, 0, z), ...P(tip - 9, 0, z), 5.4, OAK_D); for (const a of [-0.5]) { const m = P(tip - 11 + a, 0, z); dot(ctx, m[0], m[1], 3.4, GOLD); } unicorn(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  // cart bed: the side that faces south, and its floor
  const flat = [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)]; aFill(ctx, flat, DARK, 1.5);
  const south = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]]; const [q, r] = south;
  aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], OAK, 1.6);
  for (const e of [q, r]) beam(ctx, ...P(...e, 6), ...P(...e, ZE), 1.8, OAK_L);
  if (!dy) wheels(true);
  // tent roof: two striped slopes, the far one first, then the gable that faces the viewer
  const N = 5, slope = (b) => {
    for (let i = 0; i < N; i++) { const a = A0 - 2 + ((A1 - A0 + 4) * i) / N, e = A0 - 2 + ((A1 - A0 + 4) * (i + 1)) / N, m = (a + e) / 2; aFill(ctx, [...P(a, 0, ZR), ...P(e, 0, ZR), ...P(e, b * 1.12, ZE), ...P(m, b * 1.12, ZE - 3.4), ...P(a, b * 1.12, ZE)], hpPct < 0.6 && i === 1 && b > 0 ? DARK : i % 2 ? CREAM : RED, 1.1); }
  };
  const order = dy ? [-B, B] : [-B * dx, B * dx]; order.forEach(slope);
  if (dy) { const a = dir === 'down' ? A1 + 2 : A0 - 2, bb = B * 1.12; aFill(ctx, [...P(a, 0, ZR), ...P(a, bb, ZE), ...P(a, bb * 0.5, ZE - 2.4), ...P(a, 0, ZE), ...P(a, -bb * 0.5, ZE - 2.4), ...P(a, -bb, ZE)], RED_D, 1.6); lily(ctx, ...P(a, 0, ZE + 5.6), 3.6, GOLD, 0.7); }
  beam(ctx, ...P(A0 - 2, 0, ZR), ...P(A1 + 2, 0, ZR), 1.8, OAK); for (const a of dir === 'down' ? [A0 - 2] : [A0 - 2, A1 + 2]) { const [fx, fy] = P(a, 0, ZR); beam(ctx, fx, fy, fx, fy - 3, 1.4, GOLD); dot(ctx, fx, fy - 4.4, 2.1, GOLD); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
/** The tent collapsed over its cart, wheels off, the unicorn's head lying in front. */
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.2, OAK_L);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], OAK, 1.7);
  const N = 5; for (let i = 0; i < N; i++) { // the cloth, sagging flat over the bed, its edge ragged
    const a = -30 + i * 6.4, e = a + 6.4, q = (j) => 14.5 + ((j * 7 + seed) % 3) * 1.4, h = 5 + (i % 2) * 1.4;
    aFill(ctx, [...P(a, -q(i), 1), ...P((a + e) / 2, -q(i) - 2.4, 1), ...P(e, -q(i + 1), 1), ...P(e, 0, h), ...P(e, q(i + 1), 1), ...P((a + e) / 2, q(i) + 2.4, 1), ...P(a, q(i), 1), ...P(a, 0, h)], i % 2 ? CREAM : RED, 1.2);
  }
  dot(ctx, ...P(-16, 2, 5), 5, DARK, 1); lily(ctx, ...P(-6, -5, 4), 3.6, GOLD, 0.7);
  beam(ctx, ...P(2, -5, 3), ...P(12, -6, 2), 5, OAK_D);
  ctx.save(); const [hx, hy] = P(22, -6, 0); ctx.translate(hx, hy + (dir === 'up' ? 6 : 0)); ctx.rotate(dy ? 0.5 : 0.35 * dx); unicorn(ctx, [0, 0], dir === 'up' ? 'down' : dir); ctx.restore();
  flame(ctx, ...P(-20, -3, 5), 1.1, time); flame(ctx, ...P(-10, 5, 5), 0.8, time + 2); smoke(ctx, -dx * 14, -dy * 14 - 14, time, seed);
  ctx.restore();
}
/** White unicorn, its gold horn pointing up from the brow. The muzzle is the point that strikes. */
function unicorn(ctx, [tx, ty], dir) {
  ctx.save(); ctx.translate(tx, ty); ctx.lineJoin = 'round';
  const horn = (x0, y0, x1, y1, w) => { // spiralled, thick at the brow
    const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, q = (d, e) => [x0 + ux * d - uy * e, y0 + uy * d + ux * e];
    aFill(ctx, [...q(0, -w), ...q(l - 1, -0.9), ...q(l, 0), ...q(l - 1, 0.9), ...q(0, w)], GOLD, 1.3); for (const t of [0.2, 0.42, 0.64]) seg(ctx, ...q(l * t, -w * (1 - t)), ...q(l * (t + 0.09), w * (0.9 - t)), 0.8, A_INK, 'butt');
  };
  if (dir === 'down') {
    ctx.save(); ctx.translate(0, -3); ctx.scale(1.18, 1.18);
    for (const s of [-1, 1]) aFill(ctx, [s * 3, -21, s * 8, -28, s * 7.8, -17.6], WHITE, 1.4);
    aFill(ctx, [-6.8, -18, -4.6, -23, 4.6, -23, 6.8, -18, 6, -11, 4.4, -4, 3.8, 0, -3.8, 0, -4.4, -4, -6, -11], WHITE, 1.7);
    for (const s of [-1, 1]) { ctx.fillStyle = A_INK; ctx.fillRect(s * 4.4 - 1, -15.4, 2, 2.8); seg(ctx, s * 2.6, -3, s * 2.8, -1.4, 1.2, A_INK, 'butt'); }
    seg(ctx, -5, -7.4, 5, -7.4, 1.7, RED, 'butt'); aFill(ctx, [-4.4, -22, -1.6, -27, 0, -24.6, 2, -27, 4.4, -22, 2.4, -17.4, 0, -20, -2.4, -17.4], GOLD, 1.2); ctx.restore();
    horn(0, -24, 0, -49, 4);
  } else if (dir === 'up') {
    horn(0, -8, 0, -28, 3);
    for (const s of [-1, 1]) aFill(ctx, [s * 2.6, -6, s * 8, -14, s * 8, -2], WHITE, 1.5);
    aFill(ctx, [-7.4, 9, -7.8, -3, -4.8, -9, 4.8, -9, 7.8, -3, 7.4, 9], WHITE, 1.8); aFill(ctx, [-2.8, -10, 2.8, -10, 4.2, -2, 2, 0, 4, 8, -4, 8, -2, 0, -4.2, -2], GOLD, 1.3);
  } else {
    ctx.scale(dir === 'left' ? -1 : 1, 1); ctx.translate(4, 0);
    aFill(ctx, [-24, 3, -23, -10, -15, -20, -8, -8, -11, 5], WHITE, 1.7); // neck
    aFill(ctx, [-15, -18, -15.4, -26.6, -10, -20], WHITE, 1.4);
    aFill(ctx, [-17.4, -14.6, -14, -20.6, -8, -20, -4.6, -12, -2.6, -3, -5, 1.4, -9.4, 0, -13.4, -6.6], WHITE, 1.8);
    aFill(ctx, [-12, -23, -19, -20.4, -26, -9, -21.6, -10.4, -25.4, -1, -18, -6, -16.4, -14], GOLD, 1.4); // mane
    ctx.fillStyle = A_INK; ctx.fillRect(-11.4, -15, 2.4, 2.6); seg(ctx, -4.8, -2.6, -4.2, -0.8, 1.2, A_INK, 'butt'); seg(ctx, -10.6, -4, -4, -7.6, 1.7, RED, 'butt');
    horn(-8.6, -18.4, 3.4, -35, 2.9);
  }
  ctx.restore();
}

// ================================================================== TOWER
export const LILY_TOWER_H = 30;
const TH = LILY_TOWER_H;
export function drawLilyTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 3.1 + seed) * 1.1 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); for (const wx of [x0 + 9, x1 - 9]) wheel(ctx, wx, y1 + TH - 2, 6.4, rolling ? time * 2.2 : 0, dy ? 0.42 : 1); }
  // every side alike: oak with a dark doorway and stair, striped cloth over it, the lily shield
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 14, y1 - 1, fw + 28, H + 4); ctx.clip();
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1, y1 + TH, x0, y1 + TH], OAK, 1.8);
  aFill(ctx, [-8, y1 + TH, -8, y1 + 15, 8, y1 + 15, 8, y1 + TH], DARK, 1.2); for (const q of [21, 25.6]) seg(ctx, -7, y1 + q, 7, y1 + q, 1.6, OAK_L, 'butt');
  if (o.inside) { const hy = y1 + 26 - ((time * 6) % 8); dot(ctx, 0, hy + 5, 4.2, RED); dot(ctx, 0, hy, 3.2, '#c9a878'); } // a man on the stair
  for (const q of [-1, 1]) seg(ctx, q * 13.5, y1 + 16, q * 13.5, y1 + TH, 0.9, 'rgba(0, 0, 0, 0.4)', 'butt');
  const n = 7, w = fw / n; for (let i = 0; i < n; i++) { const a = x0 + w * i + sway * 0.8, l = hpPct < 0.65 && i === 4 ? 9 : 18.5 + Math.sin(time * 2 + i) * 0.3; aFill(ctx, [a, y1, a + w, y1, a + w, y1 + l - 3.4, a + w / 2, y1 + l, a, y1 + l - 3.4], i % 2 ? CREAM : RED, 1.1); }
  shield(ctx, sway * 0.6, y1 + 11.4, 1.18, CREAM, GOLD); ctx.restore();
  for (const s of [-1, 1]) if (H > 6) beam(ctx, (s > 0 ? x1 : x0) + sway, y1 + 1, s > 0 ? x1 : x0, y1 + H - 1, 3.2, OAK_L);
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), OAK_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = y0 + 7.3; q < y1 - 1; q += 7.3) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } else for (let q = x0 + 7.3; q < x1 - 1; q += 7.3) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: oak merlons on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of Object.keys(S).filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2; for (const q of [-0.46, 0, 0.46]) { const cx = ex + Math.abs(m[1]) * hf * q, cy = ey + Math.abs(m[0]) * hf * q; aFill(ctx, m[1] ? rect(cx - 4, cy - 6.4, 8, 7.4) : rect(cx - 2, cy - 8, 4, 9.6), OAK, 1.4); if (m[1]) seg(ctx, cx - 3.4, cy - 5.4, cx + 3.4, cy - 5.4, 1.6, OAK_L, 'butt'); } }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), OAK, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], OAK, 1.7); for (const b of [-1, 1]) aFill(ctx, [...Q(0, b * 11), ...Q(1, b * 11), ...Q(1, b * 7.4), ...Q(0, b * 7.4)], RED, 1.1);
    for (const u of [0.33, 0.66]) seg(ctx, ...Q(u, -7), ...Q(u, 7), 0.9, 'rgba(0, 0, 0, 0.4)', 'butt'); lily(ctx, ...Q(0.52, 0), 5, GOLD, 0.8);
  };
  const spire = (cx, cy) => {
    beam(ctx, cx, cy, cx, cy - 7, 3.6, OAK_L);
    const t = cy - 21; aFill(ctx, [cx - 5.8, cy - 7, cx, t, cx + 5.8, cy - 7, cx, cy - 5], RED, 1.5); trace(ctx, [cx + 0.6, t + 3, cx + 4.4, cy - 7.4, cx + 0.6, cy - 6]); ctx.fillStyle = RED_D; ctx.fill(); seg(ctx, cx - 5.2, cy - 6.9, cx + 5.2, cy - 6.9, 1.5, GOLD, 'butt');
    dot(ctx, cx, t - 0.6, 1.9, GOLD);
  };
  // back to front: far spires, bridge, near spires. A bridge still standing upright is edge-on, behind them all.
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); spire(x0, y0); spire(x1, y0); if (!early && !dy) bridge(); spire(x0, y1); spire(x1, y1); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: OAK, woodL: OAK_L, woodD: OAK_D, deck: OAK_L, interior: DARK, dust: '150, 135, 110',
  clad(ctx, Q, s, R, time, torn) { // striped cloth over the oak, as on the standing tower
    const n = 6; for (let i = 0; i < n; i++) { if (torn && (i + s) % 3 === 1) continue; const a = i / n, e = (i + 1) / n; aFill(ctx, [...Q(a, 0.06), ...Q(e, 0.06), ...Q(e, 0.66), ...Q((a + e) / 2, 0.8), ...Q(a, 0.66)], i % 2 ? CREAM : RED, 0.9); }
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], OAK_L, 1);
    for (const u of [0.08, 0.42, 0.76]) aFill(ctx, [...Q(u, 0.02), ...Q(u + 0.18, 0.02), ...Q(u + 0.18, -0.2), ...Q(u, -0.2)], OAK, 1);
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.2, OAK_L); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) aFill(ctx, [x - 6, y, x - 1, y - 4, x + 6, y - 1, x + 2, y + 4], i % 2 ? CREAM : RED, 1.1); else stick(ctx, x, y, a, 5, 2.4, OAK_L); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), OAK, 1.6); for (const b of [-9, 6]) aFill(ctx, rect(-10, b, 20, 3), RED, 1); ctx.restore(); lily(ctx, x, y, 4.6, GOLD, 0.8); },
  flag(ctx, x, y, a) { // it flies no flag: a fallen spire instead
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-4, -5.8, 11, 0, -4, 5.8], RED, 1.5); seg(ctx, -3.6, -5.2, -3.6, 5.2, 1.5, GOLD, 'butt'); dot(ctx, 11.4, 0, 1.9, GOLD); ctx.restore();
  },
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, OAK_L); },
  fire: flame, smoke,
};
