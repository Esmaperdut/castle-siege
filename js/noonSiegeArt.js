// js/noonSiegeArt.js
// The Long Noon's siege engines (same contracts, footprints, heights and wall contact as the other armies'),
// and the one no other army has, the Noon Mirror:
//   Reed Ladder       bundles of reeds; its hooks are stone lizard feet
//   Tortoise Ram      the shell of a tortoise as big as a cart; a stone head on the log where its own head used to be
//   Sun Stair         a small stepped temple rolled along on logs, with fires at its corners
//   Noon Mirror       drawNoonMirror: a golden mirror in a cart. It throws the sun at your wall (sunBeam, sunSpot)
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { sunEye, stone, RED, RED_D, TURQ, TURQ_L, TURQ_D, STONE, STONE_D, GOLD, GOLD_L, REED, REED_D } from './noonArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DARK = '#1d1612', STONE_L = '#f2ecda', FLOOR = '#d5c08e';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
/** A disc of stone with a turquoise hub. */
function wheel(ctx, x, y, r, rot, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(squash, 1); dot(ctx, 0, 0, r, STONE_D, 1.6 / squash); dot(ctx, 0, 0, r - 1.7, STONE, 0.7);
  if (squash > 0.5) for (const e of [0, TAU / 3, TAU / 1.5]) seg(ctx, Math.cos(rot + e) * 2, Math.sin(rot + e) * 2, Math.cos(rot + e) * (r - 1.4), Math.sin(rot + e) * (r - 1.4), 1, A_INK, 'butt'); dot(ctx, 0, 0, 1.9, TURQ, 0.8); ctx.restore();
}
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = REED) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);
export function flame(ctx, x, y, s, time) {
  const f = Math.sin(time * 11) * 1.2;
  aFill(ctx, [x - 3.4 * s, y - 1, x - 2.4 * s, y - 5 * s, x + f, y - 10.5 * s, x + 2.4 * s, y - 5 * s, x + 3.4 * s, y - 1, x, y + 1.6 * s], '#e07a2a', 1.2);
  trace(ctx, [x - 1.5 * s, y - 0.6, x + f * 0.4, y - 5.4 * s, x + 1.5 * s, y - 0.6]); ctx.fillStyle = '#ffe08a'; ctx.fill();
}
export function smoke(ctx, x, y, time, off = 0) {
  for (let i = 0; i < 4; i++) { const k = (time * 0.55 + i / 4 + off * 0.1) % 1; ctx.beginPath(); ctx.arc(x + k * 6 + Math.sin(k * 6 + i) * 2, y - k * 26, 2.4 + k * 5, 0, TAU); ctx.fillStyle = `rgba(70, 62, 52, ${(0.42 * (1 - k)).toFixed(2)})`; ctx.fill(); }
}

// ================================================================== LADDER
export function drawNoonLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise)), at = Math.atan2(dy, dx);
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u, -hw), ...P(u, hw), 2, i % 2 ? REED : TURQ); });
  for (const b of [-hw, hw]) { beam(ctx, ...P(0, b), ...P(0.98, b), 3.4, REED); seg(ctx, ...P(0.01, b), ...P(0.97, b), 0.8, REED_D, 'butt'); for (const u of [0.04, 0.32, 0.61, 0.9]) seg(ctx, ...P(u - 0.022, b), ...P(u + 0.022, b), 5.2, A_INK, 'butt'), seg(ctx, ...P(u - 0.012, b), ...P(u + 0.012, b), 4.4, TURQ_L, 'butt'); }
  for (const b of [-hw, hw]) { const q = (a, e) => { const p = P(1, b); return [p[0] + dx * a - dy * e, p[1] + dy * a + dx * e + k * 1.4]; }; for (const e of [-0.75, 0, 0.75]) { const t = q(Math.cos(e) * 7, Math.sin(e) * 7); beam(ctx, ...q(0, 0), ...t, 1.8, STONE); dot(ctx, ...t, 1.9, STONE, 1); } dot(ctx, ...q(0, 0), 2.8, STONE, 1.2); } // stone lizard feet
  ctx.restore();
}
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 1.8, i % 2 ? TURQ : REED);
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) { const [px, py] = Q(f, b); stick(ctx, px, py, at + t, l, 3.2); dot(ctx, px, py, 2.4, TURQ_L, 1); }
  for (const e of [-0.8, 0, 0.8]) { const [px, py] = Q(24, 7), a = at + 0.4 + e; beam(ctx, px, py, px + Math.cos(a) * 6, py + Math.sin(a) * 6, 1.8, STONE); } ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
/** The stone head, beak to the striking end. Two eyes from above, one in profile. */
function stoneHead(ctx, [tx, ty], dir) {
  const [dx, dy] = DIRV[dir], q = (...p) => { const r = []; for (let i = 0; i < p.length; i += 2) r.push(tx + dx * p[i] - dy * p[i + 1], ty + dy * p[i] + dx * p[i + 1]); return r; };
  if (dx) { ctx.save(); ctx.translate(tx, ty); ctx.scale(dx, 1); aFill(ctx, [-21, -4, -14, -9.4, -6.6, -10.4, -1.6, -7, 2.4, -1, 2.2, 4, -1, 3, -2.6, 5.6, -10, 7.6, -21, 6], STONE, 1.9); flat(ctx, [-20, 3.4, -10, 4, -3.6, 3.6, -3.4, 4.8, -10, 6.6, -20, 5], STONE_D); aFill(ctx, [-5, -8.6, -1.6, -7, 2.4, -1, 2.2, 4, -1, 3, -5.4, 2, -3.6, -3], TURQ, 1.3); seg(ctx, -1.4, 2.8, -9.6, 1.6, 1.3, A_INK, 'butt'); dot(ctx, -8.4, -4, 2.7, GOLD, 1.3); seg(ctx, -8.2, -6, -8.2, -2, 1.1, A_INK, 'butt'); seg(ctx, -12, -7, -5, -7, 1.5, A_INK, 'butt'); for (const f of [-17.6, -14.6]) seg(ctx, f, -5.6, f + 0.8, 3, 1.1, A_INK, 'butt'); ctx.restore(); return; } // in profile from the side
  aFill(ctx, q(-20, -5, -15, -8.4, -8, -8.6, -3.4, -6, 0, -2.6, 2.4, 0, 0, 2.6, -3.4, 6, -8, 8.6, -15, 8.4, -20, 5), STONE, 1.9); flat(ctx, q(-18, 4, -14, 6.8, -8, 7, -4, 4.8, -5, 2.8, -16, 2.6), STONE_D);
  aFill(ctx, q(-5, -4.6, 0, -2.4, 2.4, 0, 0, 2.4, -5, 4.6, -3.4, 0), TURQ, 1.2); for (const b of [-1, 1]) { const e = q(-9.4, b * 5); dot(ctx, ...e, 2.3, GOLD, 1.2); seg(ctx, ...q(-11, b * 5), ...q(-7.8, b * 5), 1, A_INK, 'butt'); } seg(ctx, ...q(-18, 0), ...q(-7, 0), 1.1, A_INK, 'butt'); for (const f of [-16, -13]) seg(ctx, ...q(f, -4), ...q(f, 4), 1, A_INK, 'butt');
}
/** The shell as a dome on P(a, b, h): silhouette, rim, and the plates that face us. */
function shell(ctx, P, dir, ca, ra, rb, h0, H, hole) {
  const [dx, dy] = DIRV[dir], D = (u, v, m = 1) => P(ca + u * ra * m, v * rb * m, h0 + H * Math.sqrt(Math.max(0, 1 - u * u - v * v))), c = P(ca, 0, h0), rx = dy ? rb : ra, ry = dy ? ra : rb, top = Math.sqrt(ry * ry + H * H), o = [], N = 18;
  const rim = []; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, S = Math.sin(a); o.push(c[0] + Math.cos(a) * rx, c[1] + S * (S > 0 ? ry : top)); rim.push(c[0] + Math.cos(a) * (rx + 2.4), c[1] + 1.6 + S * (S > 0 ? ry + 1.6 : ry)); }
  aFill(ctx, rim, STONE, 1.7); for (let i = 1; i < N / 2; i++) { const a = (i / (N / 2)) * Math.PI; seg(ctx, c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry, c[0] + Math.cos(a) * (rx + 2.4), c[1] + 1.6 + Math.sin(a) * (ry + 1.6), 1.1, A_INK, 'butt'); }
  aFill(ctx, o.map((v, i) => (i % 2 ? v - (v > c[1] ? 2.2 : 0) : v)), TURQ_D, 1.8);
  const seen = (u, v) => (dy ? u * dy : v * dx) + Math.sqrt(Math.max(0, 1 - u * u - v * v)) > 0.12, hex = (u, v, l, w) => { if (seen(u, v)) aFill(ctx, [...D(u - l, v), ...D(u - l * 0.55, v - w), ...D(u + l * 0.55, v - w), ...D(u + l, v), ...D(u + l * 0.55, v + w), ...D(u - l * 0.55, v + w)], TURQ, 1.2); };
  for (const v of [-0.66, 0.66]) for (const u of [-0.36, 0.36]) hex(u, v, 0.3, 0.22); for (const u of [-0.66, 0.66]) hex(u, 0, 0.24, 0.3); hex(0, 0, 0.36, 0.34); sunEye(ctx, ...D(0, 0), 4.6, STONE);
  if (hole) { const u = dy ? 0.42 * dy : 0.3, v = dy ? 0.45 : 0.55 * dx, [X, Y] = D(u, v); aFill(ctx, [X - 5, Y - 1, X - 2, Y - 4.4, X + 1, Y - 2, X + 5, Y - 3, X + 4, Y + 2.4, X, Y + 4, X - 3, Y + 2.6], DARK, 1.2); seg(ctx, X + 4, Y - 2, X + 8, Y - 6, 1.1, A_INK, 'butt'); }
}
export function drawNoonRam(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 20, seed = 1 } = o, faceH = o.faceH ?? (dir === 'up' ? 16 : 0);
  if (state === 'destroyed' || hpPct <= 0) { ramWreck(ctx, x, y, dir, time, seed); return; }
  const [dx, dy] = DIRV[dir], p = clamp01(phase), hit = state === 'attack', rolling = state === 'approach', A0 = -28, A1 = 0, B = 13;
  const s = hit ? swing(p) : Math.sin(time * 3 + seed) * 1.2, z = ZLOG + Math.abs(s) * 0.2, want = (dir === 'up' ? reach + faceH * 0.5 : reach + 1) - reachOf[dir], tip0 = Math.max(A1 + 14, Math.min(23, want)), shift = want - tip0 - (hit ? kick(p) : 0), tip = tip0 + s, lift = rolling ? Math.abs(Math.sin(time * 6 + seed)) * 0.6 : 0;
  const P = (a, b, h) => [(a + shift) * dx - b * dy, (a + shift) * dy + b * dx - h - lift];
  if (o.probe) { const f = P(tip + FRONT, 0, z); o.probe.front = [f[0] + x, f[1] + y]; o.probe.z = z; } // validation hook
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  const c0 = P(A0, -B, 0), c1 = P(A1, B, 0), X0 = Math.min(c0[0], c1[0]), X1 = Math.max(c0[0], c1[0]), Y0 = Math.min(c0[1], c1[1]), Y1 = Math.max(c0[1], c1[1]);
  trace(ctx, [X0, Y1, X1, Y1, X1 + 11, Y1 + 5, X1 + 11, Y0 + 5, X1, Y0]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  const rot = rolling ? time * 2.3 : 0, wheels = (near) => { for (const a of [-22, -5]) for (const b of [-14, 14]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.6); wheel(ctx, c[0], c[1], 6, rot, dy ? 0.42 : 1); } };
  const front = () => { beam(ctx, ...P(-6, 0, z), ...P(tip - 18, 0, z), 5, REED); stoneHead(ctx, P(tip, 0, z), dir); };
  wheels(false); if (dir === 'up') front();
  aFill(ctx, [...P(A0, -B, 6), ...P(A1 - 2, -B, 6), ...P(A1 - 2, B, 6), ...P(A0, B, 6)], REED, 1.5);
  const F1 = A1 - 2, [q, r] = dir === 'down' ? [[F1, -B], [F1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [F1, B * dx]]; aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], REED_D, 1.6);
  if (dir === 'up') { const t = P(A0 - 1, 0, 7); aFill(ctx, [t[0] - 3.4, t[1] - 3, t[0] + 3.4, t[1] - 3, t[0], t[1] + 7], STONE, 1.4); } else if (!dy) aFill(ctx, [...P(A0 + 2, 0, 11), ...P(A0 + 2, 0, 5), ...P(A0 - 6, 0, 5)], STONE, 1.4); // its little tail
  shell(ctx, P, dir, -16.5, 13.4, B + 2, 7, 16, hpPct < 0.6); if (!dy) wheels(true); if (dir === 'down') { const c = P(F1 - 1, 0, 6); aFill(ctx, [c[0] - 7, c[1] + 1, c[0] - 6, c[1] - 6, c[0], c[1] - 9, c[0] + 6, c[1] - 6, c[0] + 7, c[1] + 1], DARK, 1.4); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; }, at = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.1, REED);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], REED_D, 1.7);
  // the shell, broken in two
  const half = (a, b, s) => { const [X, Y] = P(a, b, 4), o = []; for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI; o.push(X + s * Math.sin(t) * 13, Y - Math.cos(t) * 13); } o.push(X + s * 2, Y + 7, X - s * 1.6, Y + 2, X + s * 2.4, Y - 4); aFill(ctx, o, TURQ_D, 1.8); aFill(ctx, [X + s * 4, Y - 5, X + s * 8, Y - 6, X + s * 10.4, Y, X + s * 8, Y + 6, X + s * 4, Y + 5], TURQ, 1.2); };
  half(-20, -4, dy ? -1 : -(dx || 1)); half(-11, 5, dy ? 1 : dx || 1);
  beam(ctx, ...P(2, -5, 3), ...P(11, -6, 2), 5, REED); stoneHead(ctx, P(30, -5, 0), dir); flame(ctx, ...P(-9, 0, 5), 1, time); smoke(ctx, -dx * 14, -dy * 14 - 12, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const NOON_TOWER_H = 30;
const TH = NOON_TOWER_H;
export function drawNoonTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 2.6 + seed) * 1.3 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); }
  // every side alike: two tiers of stone, a sun over the door, and logs to roll on
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 20, y1 - 1, fw + 40, H + 9); ctx.clip(); const roll = rolling ? time * 3 : 0.4;
  for (let i = 0; i < 6; i++) { const X = x0 - 1 + (i * (fw + 2)) / 5; dot(ctx, X, y1 + TH - 2.4, 4.3, REED_D, 1.5); dot(ctx, X, y1 + TH - 2.4, 2.6, REED, 0.7); seg(ctx, X, y1 + TH - 2.4, X + Math.cos(roll) * 2.6, y1 + TH - 2.4 + Math.sin(roll) * 2.6, 0.9, A_INK, 'butt'); }
  const L0 = x0 - 5, L1 = x1 + 5, s2 = sway * 0.4; aFill(ctx, [L0 + 1 + s2, y1 + 13, L1 - 1 + s2, y1 + 13, L1, y1 + TH - 5, L0, y1 + TH - 5], STONE, 1.8); aFill(ctx, [L0 + s2, y1 + 11, L1 + s2, y1 + 11, L1 + s2, y1 + 15, L0 + s2, y1 + 15], STONE_L, 1.4); aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1 + 0.6 + s2, y1 + 11.6, x0 - 0.6 + s2, y1 + 11.6], STONE, 1.8);
  aFill(ctx, [x0 + sway, y1, x1 + sway, y1, x1 + sway, y1 + 3.4, x0 + sway, y1 + 3.4], TURQ, 1.2); for (const [a, b, e] of [[-15, 3.4, 11], [14.6, 3.4, 11], [-20, 15, 20], [20, 15, 20], [-15, 20, 25], [15, 20, 25]]) seg(ctx, a + s2, y1 + b, a + s2, y1 + e, 1, STONE_D, 'butt'); for (const s of [-1, 1]) seg(ctx, s * 10 + s2, y1 + 20, s * (fw / 2 + 4) + s2, y1 + 20, 1, STONE_D, 'butt');
  if (hpPct < 0.65) { aFill(ctx, [x1 - 9, y1 + 14, x1 - 3, y1 + 13, x1 + 1, y1 + 19, x1 - 4, y1 + 22, x1 - 9, y1 + 19], DARK, 1.1); seg(ctx, x0 + 6, y1 + 3, x0 + 10, y1 + 11, 1.3, A_INK, 'butt'); }
  aFill(ctx, [-6, y1 + TH, -7.6, y1 + 15, 7.6, y1 + 15, 6, y1 + TH], DARK, 1.6); aFill(ctx, [-9.6, y1 + 12.6, 9.6, y1 + 12.6, 9, y1 + 16, -9, y1 + 16], RED, 1.3);
  if (o.inside) { const hy = y1 + 28 - ((time * 6) % 7); dot(ctx, 0, hy + 5, 4, RED); dot(ctx, 0, hy, 3, RED); } sunEye(ctx, sway * 0.7, y1 + 7, 6);
  ctx.restore();
  // the deck: pale flags round a sun
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), STONE, 2); aFill(ctx, rect(x0 + 3.4, y0 + 3.4, fw - 6.8, fh - 6.8), FLOOR, 1.1); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; seg(ctx, Math.cos(a) * 11, Math.sin(a) * 11, Math.cos(a) * 18, Math.sin(a) * 18, 1.1, REED, 'butt'); } ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.strokeStyle = REED; ctx.lineWidth = 1.2; ctx.stroke();
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: little stepped blocks on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of ['up', 'left', 'right', 'down'].filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2, W = (q, h) => [ex + Math.abs(m[1]) * hf * q, ey + Math.abs(m[0]) * hf * q - h]; for (const q of m[1] ? [-0.5, 0, 0.5] : [-0.45, 0, 0.45]) { if (m[1]) aFill(ctx, [...W(q - 0.21, -1.4), ...W(q - 0.21, 4), ...W(q - 0.11, 4), ...W(q - 0.11, 8), ...W(q + 0.11, 8), ...W(q + 0.11, 4), ...W(q + 0.21, 4), ...W(q + 0.21, -1.4)], STONE_L, 1.4); else { const [X, Y] = W(q, 0); aFill(ctx, [X - 2.6, Y - 4 - 4, X + 2.6, Y - 4 - 4, X + 2.6, Y + 3, X - 2.6, Y + 3], STONE_L, 1.4); seg(ctx, X - 2.6, Y - 3, X + 2.6, Y - 3, 1, A_INK, 'butt'); } } }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), REED, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], REED, 1.7); for (const b of [-7.4, -3.8, 0, 3.8, 7.4]) seg(ctx, ...Q(0.04, b), ...Q(0.96, b), 1, REED_D, 'butt'); for (const u of [0.12, 0.88]) seg(ctx, ...Q(u, -10.4), ...Q(u, 10.4), 2.6, TURQ, 'butt'); sunEye(ctx, ...Q(0.5, 0), 5.4, RED);
  };
  const fire = (a, b, i) => { flame(ctx, a, b - 6, 0.86, time + i * 0.7); aFill(ctx, [a - 5.4, b - 7.4, a + 5.4, b - 7.4, a + 3, b - 1.6, a - 3, b - 1.6], GOLD, 1.4); aFill(ctx, [a - 3, b - 1.6, a + 3, b - 1.6, a + 3.4, b + 1.6, a - 3.4, b + 1.6], STONE, 1.2); };
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); fire(x0, y0, 0); fire(x1, y0, 1); if (!early && !dy) bridge(); fire(x0, y1, 1); fire(x1, y1, 2); if (dir === 'down') bridge();
  ctx.restore();
}
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: STONE, woodL: STONE_L, woodD: STONE_D, deck: FLOOR, interior: DARK, dust: '168, 152, 122',
  clad(ctx, Q, s, R, time, torn) { // two tiers of blocks and the sun
    aFill(ctx, torn ? [...Q(0, 0.05), ...Q(0.4, 0), ...Q(0.5, 0.3), ...Q(0.7, 0.1), ...Q(1, 0.2), ...Q(0.94, 0.96), ...Q(0.5, 0.86), ...Q(0.06, 0.97)] : [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.98), ...Q(0, 0.98)], STONE, 1.2);
    for (const [u, a, b] of [[0.2, 0.1, 0.45], [0.6, 0.45, 0.9], [0.85, 0.3, 0.45], [0.3, 0.45, 0.9]]) seg(ctx, ...Q(u, a), ...Q(u, b), 1, STONE_D, 'butt'); seg(ctx, ...Q(0.03, 0.45), ...Q(0.96, 0.45), 2.6, TURQ, 'butt'); if (!torn) sunEye(ctx, ...Q(0.5, 0.26), 5);
  },
  deckTop(ctx, Q) { for (const m of [0.25, 0.5, 0.75]) { seg(ctx, ...Q(m, 0.05), ...Q(m, 0.95), 1, REED, 'butt'); seg(ctx, ...Q(0.05, m), ...Q(0.95, m), 1, REED, 'butt'); } },
  deckEnd(ctx, Q) { for (const u of [0.1, 0.42, 0.74]) aFill(ctx, [...Q(u, 0.16), ...Q(u, -0.24), ...Q(u + 0.18, -0.24), ...Q(u + 0.18, 0.16)], STONE_L, 1); },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.6, REED); },
  wheel(ctx, x, y, r) { dot(ctx, x, y, r * 0.7, REED_D, 1.5); dot(ctx, x, y, r * 0.42, REED, 0.8); },
  wheelFlat(ctx, x, y) { stick(ctx, x, y, 0.4, 8, 5, REED); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) stone(ctx, x, y, 4); else if (i % 3) stick(ctx, x, y, a, 5, 2.4, REED); else aFill(ctx, [x - 4, y - 2, x + 3, y - 3.4, x + 4.4, y + 1.6, x - 3, y + 3], i % 2 ? TURQ : STONE, 1.2); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-10, -9, 10, -10, 11, 9, -10, 8], REED, 1.6); for (const e of [-5, 0, 5]) seg(ctx, -9, e, 10, e, 1, REED_D, 'butt'); sunEye(ctx, 0, 0, 5, RED); ctx.restore(); },
  flag(ctx, x, y) { aFill(ctx, [x - 5, y - 4, x + 5, y - 4, x + 2.6, y + 1.6, x - 2.6, y + 1.6], GOLD, 1.3); },
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, REED); },
  fire: flame, smoke,
};

// ================================================================== THE NOON MIRROR
const MH = 34, MR = 17;
/** Middle of the mirror, relative to (x, y): where the beam starts. */
export const mirrorEye = () => [0, -MH];
/**
 * A golden mirror hung between two posts on a cart. state 'idle' | 'move' | 'destroyed'; lit 0..1: it has caught the sun.
 * tilt (radians) turns it a little on its posts, to follow the spot. The light itself: sunBeam and sunSpot.
 */
export function drawNoonMirror(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', lit = 0, tilt = 0, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; mirrorWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const move = state === 'move', jog = move ? Math.abs(Math.sin(time * 5 + seed)) * 0.8 : 0, P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h - jog], rot = move ? time * 2 : 0, sw = tilt + (move ? Math.sin(time * 2.6) * 0.04 : 0), g = clamp01(lit);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.ellipse(0, 3, dy ? 21 : 26, dy ? 22 : 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  const W = (near) => { for (const a of [-11, 11]) for (const b of [-13, 13]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.8); wheel(ctx, c[0], c[1], 6.4, rot, dy ? 0.42 : 1); } };
  // two posts and their struts, on the left and right of the mirror
  const post = (b) => { beam(ctx, ...P(-9, b * 11, 10), ...P(0, b * 11, 24), 2.2, REED_D); beam(ctx, ...P(9, b * 11, 10), ...P(0, b * 11, 24), 2.2, REED_D); beam(ctx, ...P(0, b * 11, 9), ...P(0, b * (MR + 2.6), MH), 3.2, REED); }, boss = (b) => dot(ctx, ...P(0, b * (MR + 2.6), MH), 3, TURQ, 1.3);
  const glass = () => { ctx.save(); ctx.translate(0, -MH - jog); ctx.rotate(dy ? sw : sw * 0.6 - dx * 0.12); const back = dir === 'up', q = dy ? 1 : 0.42;
    ctx.save(); if (!dy) ctx.translate(-dx * 3.4, 0); ctx.scale(q, 1); if (!dy) dot(ctx, 0, 0, MR, RED_D, 1.8 / q); ctx.restore(); // its thickness, from the side
    ctx.scale(q, 1); dot(ctx, 0, 0, MR, back ? RED : TURQ, 1.9 / Math.sqrt(q)); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; seg(ctx, Math.cos(a) * (MR - 3.4), Math.sin(a) * (MR - 3.4), Math.cos(a) * MR, Math.sin(a) * MR, 1.1, A_INK, 'butt'); }
    if (back) { dot(ctx, 0, 0, MR - 3.6, REED, 1.3); for (const a of [0, TAU / 4]) { const X = Math.cos(a) * (MR - 4), Y = Math.sin(a) * (MR - 4); beam(ctx, -X, -Y, X, Y, 2.6, REED_D); } dot(ctx, 0, 0, 3.6, TURQ, 1.3); } else {
      dot(ctx, 0, 0, MR - 3.6, g > 0.5 ? GOLD_L : GOLD, 1.3); for (const [a, b, w] of [[-7, 3, 3], [-1, 8, 2]]) seg(ctx, a - 1, b, a + 8, b - 11, w, g > 0.5 ? '#ffffff' : GOLD_L, 'butt'); }
    ctx.restore(); if (!back && g > 0.4) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + time * 0.6, r0 = MR + 3, r1 = MR + 6 + (i % 2) * 4 * g, k = dy ? 1 : 0.5; seg(ctx, Math.cos(a) * r0 * k + dx * 3, -MH + Math.sin(a) * r0, Math.cos(a) * r1 * k + dx * 3, -MH + Math.sin(a) * r1, 1.8, GOLD); } };
  W(false); aFill(ctx, [...P(-17, -12, 10), ...P(17, -12, 10), ...P(17, 12, 10), ...P(-17, 12, 10)], REED, 1.6); for (const b of [-6, 0, 6]) seg(ctx, ...P(-16, b, 10), ...P(16, b, 10), 1, REED_D, 'butt');
  const f = dir === 'down' ? [[17, -12], [17, 12]] : dir === 'up' ? [[-17, 12], [-17, -12]] : [[-17, 12 * dx], [17, 12 * dx]]; aFill(ctx, [...P(...f[0], 10), ...P(...f[1], 10), ...P(...f[1], 4), ...P(...f[0], 4)], STONE, 1.6); { const a = P(...f[0], 7), b = P(...f[1], 7); for (const u of [0.25, 0.5, 0.75]) dot(ctx, mix(a[0], b[0], u), a[1], 1.7, TURQ, 0.9); }
  if (dy) { post(-1); post(1); glass(); boss(-1); boss(1); } else { post(-dx); glass(); post(dx); boss(dx); W(true); }
  if (hpPct < 0.6 && dir !== 'up') { const k = dy ? 1 : 0.4; seg(ctx, -9 * k, -MH - 8, 1 * k, -MH, 1.3, A_INK, 'butt'); seg(ctx, 1 * k, -MH, -2 * k, -MH + 9, 1.3, A_INK, 'butt'); seg(ctx, 1 * k, -MH, 9 * k, -MH + 3, 1.3, A_INK, 'butt'); } ctx.restore();
}
/** The light from the mirror to (x1, y1), k 0..1 of its strength. */
export function sunBeam(ctx, x0, y0, x1, y1, k, time = 0, w0 = 12, w1 = 15) {
  if (k <= 0) return; const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a), B = (m, c, al) => { trace(ctx, [x0 + nx * w0 * m, y0 + ny * w0 * m, x1 + nx * w1 * m, y1 + ny * w1 * m, x1 - nx * w1 * m, y1 - ny * w1 * m, x0 - nx * w0 * m, y0 - ny * w0 * m]); ctx.fillStyle = `rgba(${c}, ${(al * k).toFixed(2)})`; ctx.fill(); };
  B(1, '255, 214, 92', 0.42); B(0.55, '255, 240, 180', 0.5); const L = Math.hypot(x1 - x0, y1 - y0); for (let i = 0; i < 6; i++) { const t = (time * 0.9 + i / 6) % 1, s = ((i * 0.37) % 1) * 1.5 - 0.75, X = (u) => [mix(x0, x1, u) + nx * s * mix(w0, w1, u), mix(y0, y1, u) + ny * s * mix(w0, w1, u)]; seg(ctx, ...X(t), ...X(Math.min(1, t + 14 / L)), 1.2, `rgba(255, 255, 255, ${(0.9 * k * Math.sin(t * Math.PI)).toFixed(2)})`, 'butt'); }
}
/** Where the light lands: what stands in it burns. */
export function sunSpot(ctx, x, y, k, time = 0, r = 17) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = k; const o = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + time * 0.5, q = r * (i % 2 ? 0.86 : 1.12 + Math.sin(time * 9 + i) * 0.05); o.push(Math.cos(a) * q, Math.sin(a) * q * 0.62); } trace(ctx, o); ctx.fillStyle = 'rgba(255, 205, 80, 0.75)'; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.66, r * 0.4, 0, 0, TAU); ctx.fillStyle = 'rgba(255, 246, 205, 0.9)'; ctx.fill(); ctx.restore();
}
/** The cart on its side, the mirror in pieces, still shining. */
function mirrorWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.ellipse(2, 3, 34, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); ctx.save(); ctx.scale(s, 1); wheel(ctx, -25, -5, 6.2, 1, 0.55);
  aFill(ctx, [-26, 0, -22, -9, -2, -11, 1, 1, -6, 6, -22, 7], REED, 1.7); for (const e of [-5, 0]) seg(ctx, -22, e, -2, e - 1.6, 1, REED_D, 'butt'); stick(ctx, -8, -11, -0.5, 13, 3, REED); stick(ctx, 2, 9, 0.16, 13, 3, REED);
  const o = [], c = [17, -2]; for (let i = 0; i <= 9; i++) { const a = 0.5 + (i / 9) * 3.9; o.push(c[0] + Math.cos(a) * 14, c[1] + Math.sin(a) * 9.4); } aFill(ctx, [...o, c[0] - 1, c[1] - 1, c[0] + 5, c[1] + 2], TURQ, 1.8); const n = []; for (let i = 0; i <= 9; i++) { const a = 0.6 + (i / 9) * 3.6; n.push(c[0] + Math.cos(a) * 10.6, c[1] + Math.sin(a) * 6.6); } aFill(ctx, [...n, c[0] - 1, c[1] - 0.6, c[0] + 4, c[1] + 1.6], GOLD, 1.1); seg(ctx, 9, 1, 14, -5, 2, GOLD_L, 'butt');
  for (const [a, b, r] of [[30, -10, 5], [35, 1, 4.4], [28, 9, 4]]) { aFill(ctx, [a - r, b + r * 0.5, a - r * 0.2, b - r * 0.8, a + r, b, a + r * 0.3, b + r * 0.7], GOLD, 1.2); seg(ctx, a - r * 0.4, b + r * 0.2, a + r * 0.3, b - r * 0.3, 1.1, GOLD_L, 'butt'); } wheel(ctx, 5, 10, 6.2, 0.4, 0.8); ctx.restore(); flame(ctx, -13 * s, -6, 0.9, time); smoke(ctx, -13 * s, -13, time, seed);
}
