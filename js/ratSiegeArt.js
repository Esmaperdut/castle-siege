// js/ratSiegeArt.js
// The Undercity's siege engines, all of them stolen (same contracts, footprints, heights and wall contact as
// the other armies'), and the one no other army has, the Great Ladle:
//   Drainpipe Ladder  bent pipes tied with rags, forks for hooks
//   Rowboat Ram       an upturned boat on wheels; the log ends in a rat's head with iron teeth
//   Crooked House     a town house on wheels, windows lit, washing out, its front door for a bridge
//   Great Ladle       drawRatLadle: a catapult that throws spore barrels, and gliders
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { glowcap, blob, PLUM, PLUM_D, PINK, RAG, SHEET, TIN, TIN_D, BRASS, GLOW, GLOW_L } from './ratArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic, easeInCubic, inkCurve } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const WOOD = '#94683e', WOOD_L = '#b58a58', WOOD_D = '#5a3d26', DARK = '#1e1614', PLASTER = '#e9dcb8', RUST = '#a8683a', RATW = '#a87a4e', IRON = '#8d949b';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
/** Cart wheel; no two of them are quite the same size. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, WOOD, 1.6 / squash); dot(ctx, 0, 0, r - 2, WOOD_D, 0.8);
  if (squash > 0.5) for (const a of [0, TAU / 4]) { const c = Math.cos(rot + a) * (r - 1.6), s = Math.sin(rot + a) * (r - 1.6); seg(ctx, -c, -s, c, s, 1.8, WOOD_L); }
  dot(ctx, 0, 0, 1.8, TIN); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = WOOD) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#e07a2a', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffe08a'; ctx.fill();
}
function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}

// ================================================================== LADDER
export function drawRatLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise));
  const lift = carried ? Math.abs(Math.sin(time * 6 + seed)) * 1.6 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.1, 0.24, 0.37, 0.52, 0.66, 0.82].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; const t = [0.02, -0.025, 0.015, 0.03, -0.02, 0.01][i]; beam(ctx, ...P(u - t, -hw - 1.4), ...P(u + t, hw + 1.4), 2.1, i % 2 ? WOOD_L : WOOD); });
  for (const b of [-hw, hw]) { // each rail is three lengths of drainpipe that do not quite line up
    const j = b > 0 ? 1 : -1; for (const [u0, u1, o0] of [[0, 0.36, 0.9], [0.34, 0.68, -0.8], [0.66, 0.96, 0.4]]) beam(ctx, ...P(u0, b + o0 * j), ...P(u1, b + o0 * j), 3, TIN);
    for (const u of [0.35, 0.67]) seg(ctx, ...P(u - 0.035, b), ...P(u + 0.035, b), 6.4, A_INK, 'butt'), seg(ctx, ...P(u - 0.026, b), ...P(u + 0.026, b), 4.8, b > 0 ? PLUM : RAG, 'butt'); // rags
  }
  for (const b of [-hw, hw]) { // a bent fork over the parapet
    const [tx, ty] = P(0.96, b), q = 9 - k * 1.5; beam(ctx, tx, ty, tx + dx * 3, ty + dy * 3, 1.6, IRON);
    for (const e of [-2.4, 0, 2.4]) { seg(ctx, tx + dx * 3 - dy * e, ty + dy * 3 + dx * e, tx + dx * q - dy * e, ty + dy * q + dx * e + 1.4, 2.6, A_INK); } seg(ctx, tx + dx * 3 + dy * 2.6, ty + dy * 3 - dx * 2.6, tx + dx * 3 - dy * 2.6, ty + dy * 3 + dx * 2.6, 3, A_INK);
    for (const e of [-2.4, 0, 2.4]) seg(ctx, tx + dx * 3 - dy * e, ty + dy * 3 + dx * e, tx + dx * q - dy * e, ty + dy * q + dx * e + 1.4, 1.1, '#d5dade');
  }
  ctx.restore();
}
/** Fallen back off the wall: loose pipes and a rag. */
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 5; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 2.1, i % 2 ? WOOD_L : WOOD);
  for (const [f, b, l, t] of [[-14, -6, 8, 0.4], [4, -7, 8, -0.3], [15, 3, 7, 0.8], [-6, 7, 9, -0.12]]) { const [px, py] = Q(f, b), a = at + t; stick(ctx, px, py, a, l, 3, TIN); dot(ctx, px + Math.cos(a) * l, py + Math.sin(a) * l, 1.7, DARK, 1); }
  aFill(ctx, [...Q(-3, -3), ...Q(5, -4), ...Q(6, 2), ...Q(1, 1), ...Q(-2, 4)], PLUM, 1.2);
  ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
export function drawRatRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13, ZE = 11;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.8 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, a < -9 ? 5.6 : 5); wheel(ctx, c[0], c[1], a < -9 ? 6.2 : 5.4, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-4, 0, z), ...P(tip - 9, 0, z), 5.4, WOOD_D); const m = P(tip - 11.5, 0, z); dot(ctx, m[0], m[1], 3.4, RAG); ratHead(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  aFill(ctx, [...P(A0, -B, 6), ...P(A1, -B, 6), ...P(A1, B, 6), ...P(A0, B, 6)], DARK, 1.5);
  const [q, r] = dir === 'down' ? [[A1, -B], [A1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [A1, B * dx]];
  aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], WOOD, 1.6);
  for (const e of [q, r]) beam(ctx, ...P(...e, 6), ...P(...e, ZE), 1.8, WOOD_L);
  if (!dy) wheels(true);
  // the boat, keel up: square at the stern, pointed at the bow, three planks a side
  const ST = [[A0 - 3, 0.62, 20], [A0 + 5, 1.06, 23.4], [A0 + 15, 1.2, 24.4], [A0 + 24, 0.96, 23.6], [A1 + 5, 0.16, 19]], hb = (i, v) => P(ST[i][0], B * ST[i][1] * v.b, mix(ST[i][2], ZE - 2.4, v.h));
  const V = [{ b: 0, h: 0 }, { b: 0.52, h: 0.3 }, { b: 0.86, h: 0.64 }, { b: 1, h: 1 }];
  const side = (sg) => { for (let j = 0; j < 3; j++) { const t = [], u = []; for (let i = 0; i < 5; i++) { t.push(...hb(i, { b: V[j].b * sg, h: V[j].h })); u.unshift(...hb(i, { b: V[j + 1].b * sg, h: V[j + 1].h })); } aFill(ctx, [...t, ...u], [WOOD_L, WOOD, PLUM][j], 1.3); }
    if (hpPct < 0.6 && sg > 0) aFill(ctx, [...hb(1, { b: 0.3, h: 0.2 }), ...hb(2, { b: 0.4, h: 0.24 }), ...hb(2, { b: 0.86, h: 0.6 }), ...hb(1, { b: 0.8, h: 0.6 })], DARK, 1.1); };
  (dy ? [-1, 1] : [-dx, dx]).forEach(side);
  if (dir === 'up') { const v = (b, h) => hb(0, { b, h }); aFill(ctx, [...v(0, 0), ...v(0.52, 0.3), ...v(0.86, 0.64), ...v(1, 1), ...v(-1, 1), ...v(-0.86, 0.64), ...v(-0.52, 0.3)], WOOD_D, 1.5); seg(ctx, ...v(-0.8, 0.62), ...v(0.8, 0.62), 1, A_INK, 'butt'); } // the flat stern
  for (let i = 0; i < 4; i++) beam(ctx, ...P(ST[i][0], 0, ST[i][2] + 0.6), ...P(ST[i + 1][0], 0, ST[i + 1][2] + 0.6), 1.9, RAG); // the keel
  { const [gx, gy] = P(A0 + 9, 0, 24.4); glowcap(ctx, gx, gy, 0.95); const [hx, hy] = P(A0 + 16, 0, 24.6); glowcap(ctx, hx, hy, 0.7); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
/** The carved rat on the log: tin-lined ears, two iron teeth. The nose is the point that strikes. */
function ratHead(ctx, [tx, ty], dir) {
  ctx.save(); ctx.translate(tx, ty); ctx.lineJoin = 'round';
  const ear = (x, y, r = 5) => { dot(ctx, x, y, r, RATW, 1.6); blob(ctx, x, y, r * 0.58, PINK); };
  if (dir === 'down') {
    ear(-7.4, -19); ear(7.4, -19);
    aFill(ctx, [-3.6, -2, 3.6, -2, 3.4, 5.4, 0.3, 5.4, 0, 1, -0.3, 5.4, -3.4, 5.4], '#d5dade', 1.4);
    const h = [-8.4, -15, -5.4, -20, 5.4, -20, 8.4, -15, 6.6, -8, 4.4, -1, -4.4, -1, -6.6, -8]; aFill(ctx, h, RATW, 1.8); aHatch(ctx, h, -3, 1.7, 0.4);
    for (const e of [-1, 1]) { aFill(ctx, [e * 2.6, -13, e * 6.4, -14.6, e * 5.6, -11.4], GLOW, 1); } dot(ctx, 0, -3.4, 2.8, PINK, 1.3); aFill(ctx, [-5, -17.6, 5, -17.6, 5.6, -15.6, -5.6, -15.6], TIN_D, 1);
  } else if (dir === 'up') {
    dot(ctx, 0, -9, 2.6, PINK, 1.2); aFill(ctx, [-8, 9, -8.6, -1, -5, -7.4, 5, -7.4, 8.6, -1, 8, 9], RATW, 1.8); aHatch(ctx, [-8, 9, -8.6, -1, -5, -7.4, -2, -7.4, -2, 9], -3, 1.7, 0.4);
    for (const e of [-1, 1]) dot(ctx, e * 7.4, -2, 5, RATW, 1.6); aFill(ctx, [-6.4, 2.4, 6.4, 2.4, 6.8, 5, -6.8, 5], TIN_D, 1.1);
  } else {
    ctx.scale(dir === 'left' ? -1 : 1, 1);
    dot(ctx, -9.4, -13.6, 4.4, RATW, 1.5);
    aFill(ctx, [-5, 2, 0.4, 2, 0.6, 9.4, -1.8, 9.4, -2.2, 5, -2.6, 9.4, -5, 9.4], '#d5dade', 1.4);
    const h = [-19, 4, -19, -7, -13, -12.4, -7, -10.6, -1, -4, 2.4, -1.6, 2, 3, -7, 4.4, -13, 7]; aFill(ctx, h, RATW, 1.8); aHatch(ctx, h, -12, 1.7, 0.4);
    aFill(ctx, [-8.4, -7, -4.4, -5.4, -7.8, -4], GLOW, 1); dot(ctx, 1.8, -0.8, 2.4, PINK, 1.2); aFill(ctx, [-13.4, -12.2, -11, -11.8, -11.6, 6, -14, 6.6], TIN_D, 1); ear(-15, -12, 5.2);
  }
  ctx.restore();
}
/** The boat cracked open over its cart, wheels off, the rat's head lying in front. */
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 5.4, 1, 0.8);
  for (let i = 0; i < 5; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.2, i % 2 ? PLUM : WOOD_L);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], WOOD_D, 1.7);
  for (const e of [-1, 1]) { const g = (a, b) => P(a, b * e, 4 + (e > 0 ? 1 : 0)); aFill(ctx, [...g(-31, 4), ...g(-20, 2), ...g(-10, 3), ...g(3, 6), ...g(-6, 11), ...g(-16, 13), ...g(-29, 11)], WOOD_L, 1.4); aFill(ctx, [...g(-30, 11), ...g(-16, 13), ...g(-4, 10), ...g(3, 6), ...g(-2, 13), ...g(-15, 17.4), ...g(-29, 15)], PLUM, 1.3); seg(ctx, ...g(-30, 7.6), ...g(-3, 7.4), 1, A_INK, 'butt'); }
  beam(ctx, ...P(2, -5, 3), ...P(12, -6, 2), 5, WOOD_D); glowcap(ctx, ...P(-22, 1, 3), 0.9);
  { const [hx, hy] = P(21, -4, 0); ctx.save(); ctx.translate(hx, hy); ctx.rotate(dy ? 0.5 : 0.5 * dx); ratHead(ctx, [0, 0], dir === 'up' ? 'down' : dir); ctx.restore(); }
  flame(ctx, ...P(-14, -1, 5), 1.1, time); flame(ctx, ...P(-6, 3, 5), 0.8, time + 2); smoke(ctx, -dx * 14, -dy * 14 - 14, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const RAT_TOWER_H = 30;
const TH = RAT_TOWER_H;
/** A crooked lit window. */
function pane(ctx, x, y, w, h, t, lit = true) { aFill(ctx, [x, y + t, x + w, y, x + w - 0.6, y + h, x + 0.6, y + h - t], lit ? GLOW : DARK, 1.4); if (lit) blob(ctx, x + w * 0.4, y + h * 0.45, 1.3, GLOW_L); seg(ctx, x + w / 2, y + t / 2, x + w / 2, y + h - t / 2, 1, A_INK, 'butt'); seg(ctx, x, y + h / 2, x + w, y + h / 2, 1, A_INK, 'butt'); }
export function drawRatTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 3.1 + seed) * 1.6 : 0) + (hpPct < 0.35 ? 2 : 0), LEAN = 1.8;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); wheel(ctx, x0 + 9, y1 + TH - 2, 6.8, rolling ? time * 2.2 : 0, dy ? 0.42 : 1); wheel(ctx, x1 - 9, y1 + TH - 1.4, 5.8, rolling ? time * 2.6 : 1, dy ? 0.42 : 1); }
  // every side alike: plaster and crooked timber, two lit windows over a plum door
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 14, y1 - 1, fw + 28, H + 4); ctx.clip();
  const at = (u, v) => [mix(x0, x1, u) + sway * (1 - v) - LEAN * v * 0.8, y1 + v * TH], T = (a, b, c, d, w = 2.2) => beam(ctx, ...at(a, b), ...at(c, d), w, WOOD_D);
  aFill(ctx, [...at(0, 0), ...at(1, 0), ...at(0.98, 1), ...at(0.03, 1)], PLASTER, 1.8);
  if (hpPct < 0.65) aFill(ctx, [...at(0.7, 0.52), ...at(0.93, 0.46), ...at(0.9, 0.82), ...at(0.74, 0.88)], DARK, 1.2);
  T(0.04, 0.96, 0.3, 0.56, 1.8); if (hpPct >= 0.65) T(0.94, 0.96, 0.7, 0.56, 1.8); T(0, 0.5, 1, 0.54);
  { const [wx, wy] = at(0.12, 0.13), [vx, vy] = at(0.66, 0.1); pane(ctx, wx, wy, fw * 0.23, 9, 1.4); pane(ctx, vx, vy, fw * 0.2, 9.6, -1.2, hpPct >= 0.35); }
  { const [mx, my] = at(0.5, 0.5), w = 6.4; aFill(ctx, [mx - w, y1 + TH, mx - w + 0.6, my + 1, mx + w + 0.6, my + 0.4, mx + w, y1 + TH], o.inside ? DARK : PLUM, 1.5); if (o.inside) { const hy = y1 + 26 - ((time * 7) % 8); dot(ctx, mx, hy + 5, 4, PLUM); dot(ctx, mx, hy, 3, '#94704f'); for (const e of [-2.4, 2.4]) dot(ctx, mx + e, hy - 2.6, 1.7, PINK, 1); } else { seg(ctx, mx, my + 1.6, mx - 0.4, y1 + TH, 1, 'rgba(23, 17, 10, 0.6)', 'butt'); dot(ctx, mx + 3.6, my + 8, 1.3, BRASS, 0.9); } } // a rat on the stair
  ctx.restore();
  for (const s of [0, 1]) if (H > 6) beam(ctx, ...at(s, 0.03), at(s, Math.min(1, H / TH))[0], y1 + H - 1, 3.2, WOOD);
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), WOOD_L, 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (dy) for (let q = y0 + 7.3; q < y1 - 1; q += 7.3) { ctx.moveTo(x0, q); ctx.lineTo(x1, q); } else for (let q = x0 + 7.3; q < x1 - 1; q += 7.3) { ctx.moveTo(q, y0); ctx.lineTo(q, y1); } ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2); blob(ctx, -dx * 9, -dy * 9, 2.2, GLOW);
  // parapet: what is left of the roof, rows of plum shingles, on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of Object.keys(S).filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2; [-0.46, 0, 0.46].forEach((q, i) => { const cx = ex + Math.abs(m[1]) * hf * q, cy = ey + Math.abs(m[0]) * hf * q, up = [0.6, -0.8, 0.2][i]; if (m[1]) { aFill(ctx, [cx - 4.6, cy + 1, cx - 4, cy - 6 + up, cx, cy - 8 + up, cx + 4, cy - 6 + up, cx + 4.6, cy + 1], i % 2 ? PLUM_D : PLUM, 1.4); seg(ctx, cx, cy - 6 + up, cx, cy, 0.9, A_INK, 'butt'); } else aFill(ctx, rect(cx - 2, cy - 8 + up, 4, 9.6), i % 2 ? PLUM_D : PLUM, 1.4); }); }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => { // the front door
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), PLUM, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], PLUM, 1.8); for (const [u, v] of [[0.12, 0.46], [0.56, 0.9]]) for (const b of [-8.4, 1.4]) aFill(ctx, [...Q(u, b), ...Q(v, b), ...Q(v, b + 7), ...Q(u, b + 7)], PLUM_D, 1);
    dot(ctx, ...Q(0.51, 8.8), 1.6, BRASS, 1);
  };
  const post = (cx, cy, i) => { const t = [1.4, -1.2, -1, 1.6][i]; beam(ctx, cx, cy, cx + t, cy - 12, 2.2, WOOD); glowcap(ctx, cx + t, cy - 11.4, i % 2 ? 0.8 : 1.05); };
  // the washing line: always along the side away from the wall
  const line = () => { const A = [-dx * fw / 2 - (dy ? fw / 2 : 0), -dy * fh / 2 - (dx ? fh / 2 : 0) - 9.6], Z = [A[0] + (dy ? fw : 0), A[1] + (dx ? fh : 0)], n = dy ? 1 : 0.34, sag = (u) => [mix(A[0], Z[0], u), mix(A[1], Z[1], u) + Math.sin(u * Math.PI) * 2.6];
    ctx.strokeStyle = A_INK; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(...sag(0)); for (let u = 0.1; u <= 1.01; u += 0.1) ctx.lineTo(...sag(u)); ctx.stroke();
    [[0.24, SHEET, 0], [0.5, PLUM, 1], [0.76, RAG, 0]].forEach(([u, c, shirt], i) => { const [a, b] = sag(u), w = Math.sin(time * 2.6 + i * 1.7) * 1.1; if (shirt) aFill(ctx, [a - 5 * n, b, a + 5 * n, b, a + 6 * n, b + 3.4, a + 3 * n, b + 3.6, a + 3.2 * n + w, b + 9, a - 3.2 * n + w, b + 9, a - 3 * n, b + 3.6, a - 6 * n, b + 3.4], c, 1.2); else aFill(ctx, [a - 3.6 * n, b, a + 3.6 * n, b, a + 3.8 * n + w, b + 8, a - 3.4 * n + w, b + 8.6], c, 1.2); }); };
  // back to front: far posts, bridge, near posts. A bridge still standing upright is edge-on, behind them all.
  const early = dir === 'up' || (!dy && open < 0.25);
  if (dir === 'down') line(); if (early) bridge(); post(x0, y0, 0); post(x1, y0, 1); if (!early && !dy) bridge(); if (!dy) line(); post(x0, y1, 2); post(x1, y1, 3); if (dir === 'up') line(); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: PLASTER, woodL: WOOD_L, woodD: WOOD_D, deck: WOOD_L, interior: DARK, dust: '170, 155, 125',
  clad(ctx, Q, s, R, time, torn) { // plaster between crooked timbers
    for (let i = 0; i < 3; i++) { if (torn && (i + s) % 3 === 1) continue; const a = i / 3, e = (i + 1) / 3; aFill(ctx, [...Q(a, 0.04), ...Q(e, 0.04), ...Q(e, 0.94), ...Q(a, 0.94)], PLASTER, 1); beam(ctx, ...Q(a + 0.05, 0.9), ...Q(e - 0.05, 0.5), 1.5, WOOD_D); aFill(ctx, [...Q(a + 0.09, 0.14), ...Q(e - 0.09, 0.14), ...Q(e - 0.09, 0.42), ...Q(a + 0.09, 0.42)], (i + s) % 2 ? DARK : GLOW, 1.1); }
    beam(ctx, ...Q(0.02, 0.5), ...Q(0.98, 0.5), 1.8, WOOD_D);
  },
  deckTop(ctx, Q) { for (const v of [0.25, 0.5, 0.75]) seg(ctx, ...Q(0, v), ...Q(1, v), 0.8, 'rgba(0, 0, 0, 0.4)', 'butt'); },
  deckEnd(ctx, Q) {
    aFill(ctx, [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.18), ...Q(0, 0.18)], WOOD_L, 1);
    for (const u of [0.08, 0.42, 0.76]) aFill(ctx, [...Q(u, 0.02), ...Q(u + 0.18, 0.02), ...Q(u + 0.09, -0.24)], PLUM, 1);
  },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.2, WOOD); },
  wheel(ctx, x, y, r, squash) { wheel(ctx, x, y, r, 0.4, squash); },
  wheelFlat(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); wheel(ctx, 0, 0, 6.5, 0.4, 1); ctx.restore(); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) aFill(ctx, [x - 6, y, x - 1, y - 4, x + 6, y - 1, x + 2, y + 4], i % 2 ? PLUM : SHEET, 1.1); else stick(ctx, x, y, a, 5, 2.4, i % 2 ? WOOD_D : WOOD_L); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, rect(-10, -9, 20, 18), PLUM, 1.6); for (const u of [-7.6, 1]) for (const v of [-7, 1]) aFill(ctx, rect(u, v, 6.4, 6), PLUM_D, 1); ctx.restore(); },
  flag(ctx, x, y) { glowcap(ctx, x, y, 1.1); }, // no flag: a mushroom that will outlive the house
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, WOOD); },
  fire: flame, smoke,
};

// ================================================================== THE GREAT LADLE
export const THROW_AT = 0.16;
const PIV = [4, 15], ARM = 31, COCKED = Math.PI * 0.985, FLUNG = Math.PI * 0.42;
/** Arm angle over the throw: cocked, flung in a blink, a shudder, then wound back down. */
function armAngle(q) { if (q <= 0) return COCKED; if (q < 0.07) return mix(COCKED, FLUNG, easeInCubic(q / 0.07)); if (q < 0.3) return FLUNG + Math.sin((q - 0.07) * 60) * 0.14 * (1 - (q - 0.07) / 0.23); return mix(FLUNG, COCKED, clamp01((q - 0.36) / 0.5)); }
/** Where the ladle lets go, on screen, relative to (x, y). */
export function ladleRelease(dir) { const [dx, dy] = DIRV[dir], a = PIV[0] + Math.cos(FLUNG) * ARM, h = PIV[1] + Math.sin(FLUNG) * ARM; return [a * dx, a * dy - h]; }
/** The barrel it throws, tumbling at angle a. */
export function sporeBarrel(ctx, x, y, s = 1, a = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); aFill(ctx, [-4.6, -5, 4.6, -5, 5.6, 0, 4.6, 5, -4.6, 5, -5.6, 0], WOOD, 1.4); for (const y1 of [-3.4, 2]) aFill(ctx, rect(-5.2, y1, 10.4, 1.6), TIN_D, 0.8); for (const [mx, my] of [[-1.8, -4.8], [2, -5]]) glowcap(ctx, mx, my, 0.62, 0); ctx.restore(); }
/**
 * state 'idle' | 'move' | 'fire' (phase 0..1: it lets go at THROW_AT) | 'destroyed'. load: 'barrel' | 'none'
 * (none: the renderer puts a glider in the bowl). +dir points at the wall; it never goes near it.
 */
export function drawRatLadle(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', phase = 0, hpPct = 1, time = 0, seed = 1, load = 'barrel' } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ladleWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const q = state === 'fire' ? (phase - THROW_AT) / (1 - THROW_AT) + 0.07 : 0, th = armAngle(q), buck = q > 0.06 && q < 0.3 ? Math.sin((q - 0.06) / 0.24 * Math.PI) * 2.4 : 0, P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h - buck * (a < 0 ? 1 : 0.2)], rot = state === 'move' ? time * 2 : 0;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 5, -dy * 5 + 2, dy ? 17 : 31, dy ? 25 : 9, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.26)'; ctx.fill();
  const W = (near) => { for (const a of [-19, 11]) for (const b of [-11, 11]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.4); wheel(ctx, c[0], c[1], a < 0 ? 5.6 : 6.2, rot, dy ? 0.42 : 1); } };
  const rail = (b) => { beam(ctx, ...P(-25, b, 6.4), ...P(17, b, 6.4), 3.4, WOOD); }, frame = (b) => { beam(ctx, ...P(-7, b, 7), ...P(PIV[0], b, PIV[1] + 6), 2.4, WOOD_D); beam(ctx, ...P(12, b, 7), ...P(PIV[0], b, PIV[1] + 6), 3, WOOD); dot(ctx, ...P(PIV[0], b, PIV[1]), 2, TIN, 1); };
  const cross = () => { beam(ctx, ...P(PIV[0], -8.6, PIV[1] + 7), ...P(PIV[0], 8.6, PIV[1] + 7), 3, WOOD); beam(ctx, ...P(PIV[0], -4.6, PIV[1] + 7), ...P(PIV[0], 4.6, PIV[1] + 7), 5, RAG); }; // the padded bar that stops the arm
  const near = dx || 1, C = Math.cos(th), Sn = Math.sin(th), E = (d) => P(PIV[0] + C * d, 0, PIV[1] + Sn * d);
  const arm = () => {
    beam(ctx, ...E(-7), ...E(ARM - 5), 3.2, TIN); beam(ctx, ...E(-3), ...E(2), 5.4, PLUM); // a soup ladle as long as a cart, bound at the pivot
    const [bx, by] = E(ARM), full = load === 'barrel' && (state !== 'fire' || phase < THROW_AT || q > 0.9), hollow = Math.max(0.35, dy ? 0.8 : 0.42), flip = th < Math.PI * 0.7;
    if (full && !flip) sporeBarrel(ctx, bx, by - 5, 0.95, 0.1);
    ctx.save(); ctx.translate(bx, by); if (flip) { dot(ctx, 0, 0, 7, TIN, 1.7); ctx.beginPath(); ctx.ellipse(dy ? 0 : -1.4 * near, dy ? -1 : 0, dy ? 5 : 2.6, 5, 0, 0, TAU); ctx.fillStyle = TIN_D; ctx.fill(); } else { ctx.beginPath(); ctx.arc(0, -0.6, 7.4, 0, Math.PI); ctx.closePath(); ctx.fillStyle = TIN; ctx.fill(); ctx.strokeStyle = A_INK; ctx.lineWidth = 1.7; ctx.stroke(); if (!full) { ctx.beginPath(); ctx.ellipse(0, -0.6, 7.4, 2.4 * hollow + 0.6, 0, 0, TAU); ctx.fillStyle = TIN_D; ctx.fill(); ctx.stroke(); } seg(ctx, -5, 2.4, -2, 5, 1.2, '#d5dade'); } ctx.restore();
  };
  if (dy) { W(false); rail(-8); rail(8); for (const a of [-24, 15]) beam(ctx, ...P(a, -8, 6.4), ...P(a, 8, 6.4), 2.6, WOOD_L); if (dir === 'down') { arm(); frame(-8); frame(8); cross(); } else { frame(-8); frame(8); cross(); arm(); } }
  else { W(false); rail(-8 * near); frame(-8 * near); arm(); cross(); rail(8 * near); frame(8 * near); W(true); }
  { const [gx, gy] = P(16, 8 * near, 8); glowcap(ctx, gx, gy, 0.8); }
  if (hpPct < 0.35) smoke(ctx, 0, -16, time, seed);
  ctx.restore();
}
/** Frame down, the ladle bent in two, the last barrel leaking. */
function ladleWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1, up = dir === 'up' || dir === 'down'; ctx.save(); ctx.scale(s, 1); if (up) ctx.rotate(dir === 'down' ? 0.5 : -0.5);
  ctx.beginPath(); ctx.ellipse(0, 2, 32, 12, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.2)'; ctx.fill();
  ctx.save(); ctx.translate(-22, -3); ctx.scale(1, 0.55); wheel(ctx, 0, 0, 6.4, 0.4, 1); ctx.restore(); stick(ctx, -6, 4, 0.12, 17, 3.4, WOOD); stick(ctx, 2, -6, -0.3, 13, 3, WOOD_D); stick(ctx, 12, 1, 0.9, 8, 2.6, WOOD_L);
  inkCurve(ctx, () => { ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(2, -4); ctx.lineTo(19, -10); }, 3.2, TIN); dot(ctx, 22, -11, 6.8, TIN, 1.7); dot(ctx, 22, -11, 4.4, TIN_D, 0.8); wheel(ctx, 27, 5, 6, 1, 0.55); ctx.restore();
  sporeBarrel(ctx, -14 * s, 5, 0.9, 1.5); flame(ctx, 2 * s, -5, 1, time); smoke(ctx, 2 * s, -12, time, seed);
}
