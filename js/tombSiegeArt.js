// js/tombSiegeArt.js
// The Patient Dynasty's siege engines (same contracts, footprints, heights and wall contact as the other armies'),
// and the one no other army has, the Great Hourglass:
//   Cobra Ladder      two painted staves; the snakes on their ends bite the wall and do not let go
//   Coffin Ram        a king's coffin on wheels. He knocks at the gate with his own face
//   Golden Shrine     a gilded shrine on a sledge, a jar at each corner, a row of cobras for a parapet
//   Great Hourglass   drawHourglass: when its sand has run out it turns over, and the fallen stand up again
// Every facing must show the same object: change a part in one view, change it in all of them.

import { WOODCUT_KIT } from './woodcutArt.js';
import { drawTowerWreckKit } from './siegeTowerArt.js';
import { flame, smoke } from './noonSiegeArt.js';
import { maskHead, openEye, jar, blob, spokes, BONE, LINEN, LINEN_D, GOLD, GOLD_L, GOLD_D, VIOLET, VIOLET_L, VIOLET_D, LACQ, SAND, SAND_D, SAND_L } from './tombArt.js';

const { TAU, A_INK, trace, seg, aFill, aHatch, easeOutCubic } = WOODCUT_KIT;
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DARK = '#1b1622', FLOOR = '#dcc694';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2, A_INK, 'round'); seg(ctx, x1, y1, x2, y2, w, c, 'round'); };
const dot = (ctx, x, y, r, c, lw = 1.1) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); if (lw) { ctx.strokeStyle = A_INK; ctx.lineWidth = lw; ctx.stroke(); } };
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
/** Gold rim, thin spokes, violet hub. */
function wheel(ctx, x, y, r, rot, squash) { spokes(ctx, x, y, r - 1.4, rot, squash); }
/** Rearing cobra seen from the front: hood, two eyes. */
function cobra(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); aFill(ctx, [-1.5, 0.6, -1.6, -2, -4.2, -5, -3.8, -8, -1.8, -9.4, -1.7, -12, 1.7, -12, 1.8, -9.4, 3.8, -8, 4.2, -5, 1.6, -2, 1.5, 0.6], GOLD, 1.2 / s); aFill(ctx, [-1.9, -5, 0, -8, 1.9, -5, 0, -3], VIOLET, 0.5); for (const e of [-0.8, 0.8]) blob(ctx, e, -10.6, 0.6, A_INK); ctx.restore(); }
function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const stick = (ctx, x, y, a, l, w = 2.4, c = GOLD_D) => beam(ctx, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, w, c);

// ================================================================== LADDER
/** A stave's end: the hood of a cobra, mouth to the wall. q maps (along, across) to the page. */
function snakeEnd(ctx, q) { aFill(ctx, [...q(-7, -1.4), ...q(-3, -4.6), ...q(2, -4), ...q(5, -2.4), ...q(8.4, -1.4), ...q(8.4, 1.4), ...q(5, 2.4), ...q(2, 4), ...q(-3, 4.6), ...q(-7, 1.4)], GOLD, 1.4); seg(ctx, ...q(-5, 0), ...q(1, 0), 1.5, VIOLET, 'butt'); for (const b of [-1.3, 1.3]) blob(ctx, ...q(4.4, b), 0.9, A_INK); }
export function drawTombLadder(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'docked', raise = 1, hpPct = 1, time = 0, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ladderWreck(ctx, x, y, dir, seed); return; }
  const [dx, dy] = DIRV[dir], L = 26, hw = 8, carried = state === 'approach', k = carried ? 0 : easeOutCubic(clamp01(raise)), at = Math.atan2(dy, dx);
  const lift = carried ? Math.abs(Math.sin(time * 5 + seed)) * 1.2 : 0, P = (u, b) => { const a = -L + 2 * L * u; return [a * dx - b * dy, a * dy + b * dx - (8 + lift) * (1 - k)]; };
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  for (const b of [-hw, hw]) { const s = (u) => { const a = -L + 2 * L * u, z = (8 + lift) * (1 - k) + 16 * u * k; return [a * dx - b * dy + z * 0.62, a * dy + b * dx + z * 0.3]; }; seg(ctx, ...s(0), ...s(1), 3, 'rgba(23, 17, 10, 0.3)'); }
  [0.09, 0.24, 0.39, 0.54, 0.69, 0.84].forEach((u, i) => { if ((hpPct < 0.6 && i === 2) || (hpPct < 0.3 && i === 4)) return; beam(ctx, ...P(u, -hw), ...P(u, hw), 2, BONE); });
  for (const b of [-hw, hw]) { beam(ctx, ...P(0, b), ...P(0.96, b), 3.2, VIOLET); for (const u of [0.03, 0.165, 0.315, 0.465, 0.615, 0.765]) seg(ctx, ...P(u - 0.014, b), ...P(u + 0.014, b), 3.4, GOLD, 'butt'); }
  for (const b of [-hw, hw]) { const p = P(1, b); snakeEnd(ctx, (a, e) => [p[0] + dx * a - dy * e, p[1] + dy * a + dx * e + k * 1.4]); }
  ctx.restore();
}
function ladderWreck(ctx, x, y, dir, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 13 + 2), at = Math.atan2(dy, dx), Q = (f, b) => [dx * f - dy * b, dy * f + dx * b];
  ctx.save(); ctx.translate(x - dx * 20, y - dy * 20);
  ctx.beginPath(); ctx.ellipse(0, 2, dy ? 16 : 28, dy ? 24 : 13, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.18)'; ctx.fill();
  for (let i = 0; i < 6; i++) stick(ctx, ...Q((R() - 0.5) * 44, (R() - 0.5) * 22), R() * Math.PI, 5, 1.8, BONE);
  for (const [f, b, l, t] of [[-10, -6, 13, 0.25], [11, -4, 11, -0.35], [-6, 8, 15, -0.12]]) { const [px, py] = Q(f, b); stick(ctx, px, py, at + t, l, 3.2, VIOLET); seg(ctx, px - Math.cos(at + t) * 2, py - Math.sin(at + t) * 2, px + Math.cos(at + t) * 2, py + Math.sin(at + t) * 2, 3.4, GOLD, 'butt'); }
  for (const [f, b, t] of [[24, 7, 0.4], [21, -8, -0.7]]) { const [px, py] = Q(f, b), c = Math.cos(at + t), n = Math.sin(at + t); snakeEnd(ctx, (a, e) => [px + c * a - n * e, py + n * a + c * e]); } ctx.restore();
}

// ================================================================== RAM
function swing(p) { if (p < 0.45) return -9 * easeOutCubic(p / 0.45); if (p < 0.62) { const t = (p - 0.45) / 0.17; return -9 + 12 * t * t; } return 3 * (1 - easeOutCubic((p - 0.62) / 0.38)); }
const kick = (p) => (p <= 0.62 || p >= 0.84 ? 0 : Math.sin(Math.PI * Math.sqrt((p - 0.62) / 0.22)) * 1.6);
const ZLOG = 10, FRONT = 2.4, reachOf = {};
for (const d of ['up', 'down', 'left', 'right']) { let m = -99; for (let i = 0; i <= 200; i++) { const s = swing(i / 200), z = ZLOG + Math.abs(s) * 0.2, a = s + FRONT - kick(i / 200); m = Math.max(m, d === 'down' ? a - z : d === 'up' ? a + z : a); } reachOf[d] = m; }
/** The king's golden head at the end of the log, his face to the wall: in profile from the side, full face from the front, headcloth from behind. */
function kingHead(ctx, [tx, ty], dir) {
  const [dx, dy] = DIRV[dir]; ctx.save(); ctx.translate(tx, ty); if (dx) { ctx.scale(dx, 1); maskHead(ctx, -9.4, -5, { s: 1.6, beard: false }); ctx.restore(); return; }
  ctx.translate(0, dy > 0 ? 2.4 : 12); const c = [-5, -26, 5, -26, 10, -20, 12.6, -7, 11, 0, 5, -1, -5, -1, -11, 0, -12.6, -7, -10, -20]; aFill(ctx, c, VIOLET, 1.9);
  if (dy < 0) { for (const [y, w] of [[-22, 7.4], [-17.4, 9.8], [-12.8, 11], [-8.2, 11.8], [-3.6, 11.2]]) seg(ctx, -w, y, w, y, 2, GOLD, 'butt'); aFill(ctx, [-2.6, -4, 2.6, -4, 1.8, 3, -1.8, 3], GOLD, 1.3); } else {
    for (const [y, a, w] of [[-20.6, 6, 9.4], [-15.4, 6.6, 10.6], [-10.2, 6.6, 11.6], [-5, 5.4, 11.8]]) for (const m of [-1, 1]) seg(ctx, m * a, y, m * w, y + 0.8, 2, GOLD, 'butt'); aFill(ctx, [-5.4, -21, 5.4, -21, 6.6, -13, 4, -5.4, -4, -5.4, -6.6, -13], GOLD, 1.5); aFill(ctx, [-7, -23.6, 7, -23.6, 6, -20, -6, -20], GOLD, 1.2);
    for (const m of [-1, 1]) { aFill(ctx, [m * 1.2, -14.4, m * 3, -15.8, m * 5, -14.4, m * 3, -13.2], LINEN, 0.7); blob(ctx, m * 3, -14.5, 0.9, A_INK); seg(ctx, m * 1, -17.4, m * 5, -17.6, 1.2, A_INK, 'butt'); } seg(ctx, 0, -14, 0, -10.6, 1, A_INK, 'butt'); seg(ctx, -1.8, -8, 1.8, -8, 1.2, A_INK, 'butt'); aFill(ctx, [-1.7, -5.4, 1.7, -5.4, 1.2, 0.6, -1.2, 0.6], LACQ, 1); cobra(ctx, 0, -20.6, 0.72); }
  ctx.restore();
}
export function drawTombRam(ctx, x, y, o = {}) {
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
  const front = () => { beam(ctx, ...P(-10, 0, z), ...P(tip - 14, 0, z), 6, VIOLET); for (const f of [-15, -18.4]) if (tip + f > -7) seg(ctx, ...P(tip + f - 0.9, 0, z), ...P(tip + f + 0.9, 0, z), 6.4, GOLD, 'butt'); kingHead(ctx, P(tip, 0, z), dir); };
  // the coffin: painted walls, a vaulted lid with a gold ridge, two cobras on it. It stops short of the front, so the head shows from every side
  wheels(false); const E0 = A0 - 1, E1 = A1 - 8, W = B + 0.6, V = [[-W, 15], [-W * 0.66, 22], [0, 25], [W * 0.66, 22], [W, 15]], arch = (a) => V.flatMap(([b, h]) => P(a, b, h)); if (dir === 'up') front();
  aFill(ctx, [...P(A0, -B, 6), ...P(A1 - 2, -B, 6), ...P(A1 - 2, B, 6), ...P(A0, B, 6)], LACQ, 1.5);
  const F1 = A1 - 2, [q, r] = dir === 'down' ? [[F1, -B], [F1, B]] : dir === 'up' ? [[A0, -B], [A0, B]] : [[A0, B * dx], [F1, B * dx]]; aFill(ctx, [...P(...q, 7), ...P(...r, 7), ...P(...r, 2.6), ...P(...q, 2.6)], GOLD_D, 1.6);
  if (dy) { const g = dir === 'down' ? E1 : E0, o = dir === 'down' ? E0 : E1, S = (u) => mix(o, g, u); aFill(ctx, [...arch(o), ...P(g, W, 15), ...P(g, -W, 15)], VIOLET, 1.8); for (let i = 0; i < 5; i += 2) { const a = arch(S(i / 5)), c = arch(S((i + 1) / 5)), rv = []; for (let n = 8; n >= 0; n -= 2) rv.push(c[n], c[n + 1]); aFill(ctx, [...a, ...rv], LINEN, 0.9); } beam(ctx, ...P(E0 - 1, 0, 25.4), ...P(E1 + 1, 0, 25.4), 2.4, GOLD); aFill(ctx, [...arch(g), ...P(g, W, 6), ...P(g, -W, 6)], GOLD, 1.8); const n = V.flatMap(([b, h]) => P(g, b * 0.8, h - 2.6)); aFill(ctx, [...n, ...P(g, W * 0.8, 7.4), ...P(g, -W * 0.8, 7.4)], dir === 'down' ? DARK : VIOLET, 1.2); if (dir === 'up') openEye(ctx, ...P(g, 0, 13.4), 6.6); } else {
    const b = W * dx; aFill(ctx, [...P(E0, b, 6), ...P(E1, b, 6), ...P(E1, b, 16), ...P(E0, b, 16)], VIOLET, 1.7); aFill(ctx, [...P(E0, b, 15), ...P(E0 + 1, b * 0.66, 22), ...P(E0 + 3, 0, 25), ...P(E1 - 1.4, 0, 25), ...P(E1, b * 0.66, 22), ...P(E1, b, 15)], VIOLET, 1.8);
    for (let i = 0; i < 5; i += 2) { const u = (t) => mix(E0 + 0.6, E1 - 0.4, t), l = u(i / 5), m = u((i + 1) / 5); aFill(ctx, [...P(l, b, 15), ...P(l + (i ? 0 : 0.8), b * 0.66, 22), ...P(l + (i ? 0.4 : 2.6), 0, 25), ...P(m, 0, 25), ...P(m, b * 0.66, 22), ...P(m, b, 15)], LINEN, 0.9); } aFill(ctx, [...P(E0 - 1.4, b, 16.6), ...P(E1 + 1.4, b, 16.6), ...P(E1 + 1.4, b, 13.6), ...P(E0 - 1.4, b, 13.6)], GOLD, 1.4); beam(ctx, ...P(E0 + 1, 0, 25.6), ...P(E1 - 0.4, 0, 25.6), 2.4, GOLD);  }
  for (const a of [mix(E0, E1, 0.22), mix(E0, E1, 0.78)]) cobra(ctx, ...P(a, 0, 26), 0.8); if (!dy) wheels(true);
  if (hpPct < 0.6) { const [X, Y] = P(mix(E0, E1, 0.4), 6 * (dx || 1), 22); aFill(ctx, [X - 5, Y - 2, X, Y - 4, X + 6, Y - 1, X + 3, Y + 3, X - 3, Y + 2.6], DARK, 1.2); seg(ctx, X + 4, Y - 2, X + 8, Y - 6, 1.2, A_INK, 'butt'); }
  if (dir !== 'up') front();
  if (hit && p >= 0.62 && p < 0.84) { const [hx, hy] = P(tip - 1, 0, z), t = (p - 0.62) / 0.22; for (let i = 0; i < 7; i++) { const a = Math.atan2(dy, dx) + (i - 3) * 0.42; seg(ctx, hx + Math.cos(a) * (6 + t * 4), hy + Math.sin(a) * (6 + t * 4), hx + Math.cos(a) * (10 + t * 6), hy + Math.sin(a) * (10 + t * 6), 1.6 * (1 - t) + 0.3, A_INK); } }
  ctx.restore();
}
function ramWreck(ctx, x, y, dir, time, seed) {
  const [dx, dy] = DIRV[dir] || DIRV.up, R = rng(seed * 41 + 7), c = Math.cos(0.16), n = Math.sin(0.16), P = (a, b, h) => { const e = (a + 12) * c - b * n - 12, f = (a + 12) * n + b * c; return [e * dx - f * dy, e * dy + f * dx - h]; }, at = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(-dx * 8, -dy * 8 + 2, dy ? 26 : 36, dy ? 34 : 22, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill();
  wheel(ctx, ...P(-26, -17, 3), 6, 0.4, 0.8); wheel(ctx, ...P(4, 18, 3), 6, 1, 0.8);
  for (let i = 0; i < 4; i++) stick(ctx, (R() - 0.5) * 56 - dx * 8, (R() - 0.5) * 38 - dy * 8, R() * Math.PI, 5, 2.1, GOLD);
  aFill(ctx, [...P(-28, -13, 3), ...P(1, -13, 3), ...P(1, 13, 3), ...P(-28, 13, 3)], LACQ, 1.7);
  // the lid, split across, and the head that came off
  for (const [a, b, t] of [[-21, -5, 0.2], [-8, 6, -0.35]]) { const [X, Y] = P(a, b, 5); ctx.save(); ctx.translate(X, Y); ctx.rotate(t); aFill(ctx, [-9, -9, -3, -12, 8, -10, 6, -3, 9, 3, 6, 9, -8, 9.4, -10, 0], VIOLET, 1.7); for (const y of [-6, 1.4, 7]) seg(ctx, -9, y, 6.6, y - 0.6, 2.8, LINEN, 'butt'); ctx.restore(); }
  beam(ctx, ...P(-2, -4, 4), ...P(9, -6, 2), 6, VIOLET); { const [X, Y] = P(21, -5, 4); maskHead(ctx, X, Y, { s: 1.5, beard: false, rot: dx < 0 ? -1.9 : 1.25 }); } flame(ctx, ...P(-9, 0, 5), 1, time); smoke(ctx, -dx * 14, -dy * 14 - 12, time, seed);
  ctx.restore();
}

// ================================================================== TOWER
export const TOMB_TOWER_H = 30;
const TH = TOMB_TOWER_H;
export function drawTombTower(ctx, x, y, o = {}) {
  const { dir = 'up', state = 'approach', phase = 0, hpPct = 1, time = 0, reach = 30, faceClip = Infinity, seed = 1 } = o;
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); drawTowerWreckKit(ctx, dir, time, seed, WRECK_SKIN, o.wreckT); ctx.restore(); return; }
  const [dx, dy] = DIRV[dir], fw = dy ? 40 : 44, fh = dy ? 44 : 40, x0 = -fw / 2, x1 = fw / 2, y0 = -fh / 2, y1 = fh / 2, H = Math.min(TH, faceClip), rolling = state === 'approach', sway = (rolling ? Math.sin(time * 2.6 + seed) * 1.3 : 0) + (hpPct < 0.35 ? 2 : 0);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (H === TH) { trace(ctx, [x0 + 2, y1 + TH, x1 + 2, y1 + TH, x1 + 24, y1 + TH - 7, x1 + 24, y0 + TH, x1, y0 + TH]); ctx.fillStyle = 'rgba(23, 17, 10, 0.24)'; ctx.fill(); }
  // every side alike: black lacquer in a gold frame, a winged eye over the door, and a sledge
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 20, y1 - 1, fw + 40, H + 9); ctx.clip(); const s2 = sway * 0.4, G = y1 + TH;
  aFill(ctx, [x0 - 9, G - 9, x0 - 6, G - 10, x0 - 3, G - 5, x1 + 3, G - 5, x1 + 6, G - 10, x1 + 9, G - 9, x1 + 5, G + 0.6, x0 - 5, G + 0.6], GOLD_D, 1.7); seg(ctx, x0 - 3, G - 2, x1 + 3, G - 2, 1.1, GOLD_L, 'butt');
  const t = [x0 + 2 + sway, y1 + 3, x1 - 2 + sway, y1 + 3, x1 + 2 + s2, G - 5, x0 - 2 + s2, G - 5]; aFill(ctx, t, LACQ, 1.8); for (const s of [-1, 1]) { aFill(ctx, [s * (fw / 2 - 2) + sway, y1 + 4, s * (fw / 2 - 6) + sway, y1 + 4, s * (fw / 2 - 3) + s2, G - 5, s * (fw / 2 + 2) + s2, G - 5], GOLD, 1.3); for (const [a, b] of [[12, 11], [12, 17], [12, 23]]) seg(ctx, s * a + s2 - 2.6, y1 + b, s * a + s2 + 2.6, y1 + b, 1.8, b === 17 ? VIOLET_L : GOLD, 'butt'); }
  aFill(ctx, [x0 - 2 + sway, y1, x1 + 2 + sway, y1, x1 - 1 + sway, y1 + 5, x0 + 1 + sway, y1 + 5], GOLD, 1.6); for (let a = x0 + 5; a < x1 - 2; a += 5) seg(ctx, a + sway, y1 + 0.8, a + sway, y1 + 4.4, 1.5, VIOLET, 'butt');
  if (hpPct < 0.65) { aFill(ctx, [x1 - 12, y1 + 16, x1 - 5, y1 + 14, x1 - 2, y1 + 21, x1 - 7, y1 + 24], '#6b4d2c', 1.1); seg(ctx, x0 + 6, y1 + 7, x0 + 11, y1 + 15, 1.3, GOLD_L, 'butt'); }
  aFill(ctx, [-8.6, G - 4, -8, y1 + 13, 8, y1 + 13, 8.6, G - 4], GOLD, 1.4); aFill(ctx, [-6, G - 4, -5.6, y1 + 15.4, 5.6, y1 + 15.4, 6, G - 4], DARK, 1.2);
  if (o.inside) { const hy = y1 + 26 - ((time * 6) % 7); dot(ctx, 0, hy + 5, 3.6, LINEN); dot(ctx, 0, hy, 3, BONE); }
  for (const s of [-1, 1]) aFill(ctx, [s * 3 + sway * 0.7, y1 + 7.4, s * 15 + sway * 0.7, y1 + 6.4, s * 13 + sway * 0.7, y1 + 9.4, s * 9 + sway * 0.7, y1 + 11.4, s * 3 + sway * 0.7, y1 + 11.4], VIOLET, 1.1); disc2(ctx, sway * 0.7, y1 + 9, 4.4);
  ctx.restore();
  // the deck: pale floor, violet border
  ctx.translate(sway, 0); aFill(ctx, rect(x0, y0, fw, fh), GOLD, 2); aFill(ctx, rect(x0 + 3, y0 + 3, fw - 6, fh - 6), VIOLET, 1.1); aFill(ctx, rect(x0 + 6, y0 + 6, fw - 12, fh - 12), FLOOR, 1.1); for (const a of [-7, 7]) seg(ctx, a, y0 + 7, a, y1 - 7, 1, SAND_D, 'butt'); seg(ctx, x0 + 7, 0, x1 - 7, 0, 1, SAND_D, 'butt');
  aFill(ctx, rect(-dx * 9 - 4.5, -dy * 9 - 4.5, 9, 9), DARK, 1.2);
  // parapet: a row of cobras on the three sides away from the wall
  const S = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  for (const d of ['up', 'left', 'right', 'down'].filter((q) => q !== dir)) { const m = S[d], hf = m[1] ? fw / 2 : fh / 2, ex = (m[0] * fw) / 2, ey = (m[1] * fh) / 2; for (const q of m[1] ? [-0.48, -0.16, 0.16, 0.48] : [-0.42, 0, 0.42]) cobra(ctx, ex + Math.abs(m[1]) * hf * q, ey + Math.abs(m[0]) * hf * q + 1.4, 0.95); }
  const open = state === 'docked' ? easeOutCubic(clamp01(phase)) : 0, ang = open * Math.PI / 2, len = 18 + (Math.max(18, reach + 4) - 18) * open, tx = dx * Math.sin(ang), ty = dy * Math.sin(ang) - Math.cos(ang), hx = dx * fw / 2, hy = dy * fh / 2, Q = (u, b) => [hx + tx * len * u - dy * b, hy + ty * len * u + dx * b];
  const bridge = () => {
    if (!dy && open < 0.25) { aFill(ctx, rect(hx - 2, hy - 11 - len, 4, 22 + len), GOLD, 1.7); return; }
    aFill(ctx, [...Q(0, -11), ...Q(1, -11), ...Q(1, 11), ...Q(0, 11)], GOLD, 1.7); aFill(ctx, [...Q(0.1, -8), ...Q(0.9, -8), ...Q(0.9, 8), ...Q(0.1, 8)], VIOLET, 1.2); openEye(ctx, ...Q(0.5, 0), 6.4);
  };
  const urn = (a, b) => jar(ctx, a, b - 4.4, 1.12);
  const early = dir === 'up' || (!dy && open < 0.25);
  if (early) bridge(); urn(x0, y0, 0); urn(x1, y0, 1); if (!early && !dy) bridge(); urn(x0, y1, 1); urn(x1, y1, 2); if (dir === 'down') bridge();
  ctx.restore();
}
/** The gold disc between the wings. */
function disc2(ctx, x, y, r) { dot(ctx, x, y, r, GOLD, 1.3); openEye(ctx, x, y + 0.4, r * 0.76); }
/** Materials for the shared collapsing-tower wreck (js/siegeTowerArt.js). */
const WRECK_SKIN = {
  wood: LACQ, woodL: GOLD, woodD: DARK, deck: FLOOR, interior: DARK, dust: '176, 156, 116',
  clad(ctx, Q, s, R, time, torn) { // lacquer in its gold frame, the eye
    aFill(ctx, torn ? [...Q(0, 0.05), ...Q(0.4, 0), ...Q(0.5, 0.3), ...Q(0.7, 0.1), ...Q(1, 0.2), ...Q(0.94, 0.96), ...Q(0.5, 0.86), ...Q(0.06, 0.97)] : [...Q(0, 0), ...Q(1, 0), ...Q(1, 0.98), ...Q(0, 0.98)], LACQ, 1.2);
    seg(ctx, ...Q(0.05, 0.14), ...Q(0.95, 0.14), 3, GOLD, 'butt'); for (const u of [0.07, 0.93]) seg(ctx, ...Q(u, 0.2), ...Q(u, 0.94), 2.6, GOLD, 'butt'); for (const u of [0.26, 0.74]) seg(ctx, ...Q(u - 0.07, 0.66), ...Q(u + 0.07, 0.66), 2, VIOLET_L, 'butt'); if (!torn) disc2(ctx, ...Q(0.5, 0.42), 4.6);
  },
  deckTop(ctx, Q) { for (const m of [0.33, 0.66]) seg(ctx, ...Q(m, 0.08), ...Q(m, 0.92), 1, SAND_D, 'butt'); seg(ctx, ...Q(0.06, 0.08), ...Q(0.94, 0.08), 2, VIOLET, 'butt'); },
  deckEnd(ctx, Q) { for (const u of [0.16, 0.38, 0.6, 0.82]) { const [a, b] = Q(u, 0.1); cobra(ctx, a, b, 0.8); } },
  post(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 3.6, GOLD); },
  wheel(ctx, x, y, r) { aFill(ctx, [x - 7, y - 3, x + 5, y - 3, x + 9, y - 8, x + 11, y - 6, x + 7, y + 3, x - 7, y + 3], GOLD_D, 1.4); }, // a sledge, not wheels
  wheelFlat(ctx, x, y) { jar(ctx, x, y, 0.9); },
  debris(ctx, x, y, a, i) { if (i % 3 === 1) cobra(ctx, x, y + 4, 0.7); else if (i % 3) stick(ctx, x, y, a, 5, 2.4, GOLD); else aFill(ctx, [x - 4, y - 2, x + 3, y - 3.4, x + 4.4, y + 1.6, x - 3, y + 3], i % 2 ? VIOLET : LACQ, 1.2); },
  bridge(ctx, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); aFill(ctx, [-10, -9, 10, -10, 11, 9, -10, 8], GOLD, 1.6); aFill(ctx, [-7, -6, 7, -7, 8, 6, -7, 5], VIOLET, 1.1); openEye(ctx, 0, 0, 5.4); ctx.restore(); },
  flag(ctx, x, y) { jar(ctx, x, y - 5, 0.9); },
  pole(ctx, x0, y0, x1, y1) { beam(ctx, x0, y0, x1, y1, 2.4, GOLD); },
  fire: flame, smoke,
};

// ================================================================== THE GREAT HOURGLASS
const HH = 39, HR = 21, GW = 13;
/**
 * An hourglass as tall as a house, hung on a cart so that it can turn over. state 'idle' | 'move' | 'destroyed';
 * run 0..1: how much of its sand has fallen; turn 0..1: how far it has turned over; lit 0..1: the moment the dead get up.
 */
export function drawHourglass(ctx, x, y, o = {}) {
  const { dir = 'right', state = 'idle', run = 0.4, turn = 0, lit = 0, hpPct = 1, time = 0, seed = 1 } = o, [dx, dy] = DIRV[dir];
  if (state === 'destroyed' || hpPct <= 0) { ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; hourWreck(ctx, dir, time, seed); ctx.restore(); return; }
  const move = state === 'move', jog = move ? Math.abs(Math.sin(time * 5 + seed)) * 0.8 : 0, P = (a, b, h) => [a * dx - b * dy, a * dy + b * dx - h - jog], rot = move ? time * 2 : 0, g = clamp01(lit);
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.ellipse(0, 3, dy ? 21 : 26, dy ? 22 : 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.28)'; ctx.fill();
  const W = (near) => { for (const a of [-11, 11]) for (const b of [-13, 13]) if (dy ? !near : (b * dx > 0) === near) { const c = P(a, b, 5.8); wheel(ctx, c[0], c[1], 6.6, rot, dy ? 0.42 : 1); } };
  const post = (b) => { beam(ctx, ...P(-9, b * 11, 10), ...P(0, b * 12, 26), 2.2, LACQ); beam(ctx, ...P(9, b * 11, 10), ...P(0, b * 12, 26), 2.2, LACQ); beam(ctx, ...P(0, b * 11.6, 9), ...P(0, b * 16, HH), 3.2, GOLD_D); }, boss = (b) => { dot(ctx, ...P(0, b * 16, HH), 3.4, GOLD, 1.3); dot(ctx, ...P(0, b * 16, HH), 1.4, VIOLET, 0.7); };
  const hour = () => {
    ctx.save(); ctx.translate(0, -HH - jog); if (dy) { let c = Math.cos(turn * Math.PI); if (Math.abs(c) < 0.16) c = 0.16 * (c < 0 ? -1 : 1); ctx.scale(1, c); } else ctx.rotate(turn * Math.PI * dx + (move ? Math.sin(time * 2.6) * 0.03 : 0));
    const cap = (s) => aFill(ctx, [-GW - 3, s * HR, GW + 3, s * HR, GW + 1.4, s * (HR - 4.4), -GW - 1.4, s * (HR - 4.4)], GOLD, 1.7), bulb = (s, m = 0) => [-1.8 + m * 0.4, 0, -GW * 0.62 + m, s * 5, -GW + m, s * 10.4, -GW + 1 + m, s * (HR - 4), GW - 1 - m, s * (HR - 4), GW - m, s * 10.4, GW * 0.62 - m, s * 5, 1.8 - m * 0.4, 0];
    for (const e of [-1, 1]) beam(ctx, e * (GW + 0.4), -HR + 3, e * (GW + 0.4), HR - 3, 1.8, VIOLET); for (const s of [-1, 1]) { aFill(ctx, bulb(s), g > 0.4 ? '#efe6ff' : '#dfeae6', 1.6); }
    // sand: a level in each bulb, a thread between them. The bulb that is up is the one that empties
    const over = turn > 0.5, U = over ? 1 : -1, L = -U, still = turn > 0.02 && turn < 0.98, amt = over ? 1 - run : run, fill = (s, a, down) => { if (a < 0.03) return; ctx.save(); trace(ctx, bulb(s, 1.4)); ctx.clip(); const T = HR - 4, h = down ? (T - 0.4) * Math.sqrt(a) : T * Math.sqrt(a) * 0.86; const c = g > 0.4 ? VIOLET_L : GOLD; if (down) aFill(ctx, [-GW, s * h + 0.8, 0, s * (h - 2.4), GW, s * h + 0.8, 3, 0, -3, 0], c, 1.1); else aFill(ctx, [-GW - 2, s * (T + 2), -GW - 2, s * (T - h * 0.7), 0, s * (T - h - 1.6), GW + 2, s * (T - h * 0.7), GW + 2, s * (T + 2)], c, 1.1); ctx.restore(); };
    if (!over) { fill(-1, 1 - amt, true); fill(1, amt, false); } else { fill(1, run, true); fill(-1, 1 - run, false); } if (!still && run > 0.01 && run < 0.99) seg(ctx, 0, L * 1, 0, L * (HR - 6), 1.5, GOLD_D, 'butt');
    for (const s of [-1, 1]) { seg(ctx, -GW + 4, s * 13.6, -GW + 5.6, s * 8, 1.8, '#ffffff', 'butt'); cap(s); for (const e of [-9, -3, 3, 9]) seg(ctx, e, s * (HR - 0.8), e, s * (HR - 3.6), 1.6, VIOLET, 'butt'); } aFill(ctx, [-4.4, -1.8, 4.4, -1.8, 4.4, 1.8, -4.4, 1.8], GOLD, 1.3);
    if (hpPct < 0.6) { seg(ctx, 2, -13, 6, -8, 1.2, A_INK, 'butt'); seg(ctx, 6, -8, 4, -4, 1.2, A_INK, 'butt'); seg(ctx, 6, -8, 10, -9, 1.2, A_INK, 'butt'); } ctx.restore();
    if (g > 0.05) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + time * 0.5, r0 = 24, r1 = 27 + (i % 2) * 5 * g; seg(ctx, Math.cos(a) * r0, -HH + Math.sin(a) * r0, Math.cos(a) * r1, -HH + Math.sin(a) * r1, 2, VIOLET_L); }
  };
  W(false); aFill(ctx, [...P(-17, -12, 10), ...P(17, -12, 10), ...P(17, 12, 10), ...P(-17, 12, 10)], LACQ, 1.6); for (const b of [-6, 0, 6]) seg(ctx, ...P(-16, b, 10), ...P(16, b, 10), 1, '#55506a', 'butt');
  const f = dir === 'down' ? [[17, -12], [17, 12]] : dir === 'up' ? [[-17, 12], [-17, -12]] : [[-17, 12 * dx], [17, 12 * dx]]; aFill(ctx, [...P(...f[0], 10), ...P(...f[1], 10), ...P(...f[1], 4), ...P(...f[0], 4)], GOLD, 1.6); { const a = P(...f[0], 7), b = P(...f[1], 7); for (const u of [0.2, 0.4, 0.6, 0.8]) seg(ctx, mix(a[0], b[0], u), a[1] - 2, mix(a[0], b[0], u), a[1] + 2, 2, VIOLET, 'butt'); }
  if (dy) { post(-1); post(1); hour(); boss(-1); boss(1); } else { post(-dx); hour(); post(dx); boss(dx); W(true); } ctx.restore();
}
/** A drift of sand, broken glass, and time to spare. */
function hourWreck(ctx, dir, time, seed) {
  const s = dir === 'left' ? -1 : 1; ctx.beginPath(); ctx.ellipse(2, 3, 35, 14, 0, 0, TAU); ctx.fillStyle = 'rgba(23, 17, 10, 0.22)'; ctx.fill(); ctx.save(); ctx.scale(s, 1); wheel(ctx, -25, -5, 6.4, 1, 0.55);
  aFill(ctx, [-26, 0, -22, -9, -2, -11, 1, 1, -6, 6, -22, 7], LACQ, 1.7); seg(ctx, -24, 5, -5, 4, 3, GOLD, 'butt'); stick(ctx, -8, -11, -0.5, 13, 3, GOLD_D); const d = [-6, 9, 2, 2, 10, -4, 18, -6, 26, -1, 34, 6, 38, 10, 16, 12]; aFill(ctx, d, SAND, 1.6); aHatch(ctx, d, 0, 2, 0.3);
  aFill(ctx, [6, -4, 12, -15, 22, -17, 29, -10, 27, -3, 22, -7, 18, -2, 14, -8, 10, -2], '#dfeae6', 1.6); seg(ctx, 13, -12, 17, -14, 1.6, '#ffffff', 'butt'); ctx.save(); ctx.translate(31, -9); ctx.rotate(1.1); aFill(ctx, [-13, -2.4, 13, -2.4, 12, 2.4, -12, 2.4], GOLD, 1.6); for (const e of [-7, 0, 7]) seg(ctx, e, -1.6, e, 1.8, 1.6, VIOLET, 'butt'); ctx.restore();
  for (const [a, b, r] of [[36, 3, 4], [5, 11, 4.4], [26, 12, 3.6]]) aFill(ctx, [a - r, b + r * 0.5, a - r * 0.2, b - r * 0.9, a + r, b, a + r * 0.3, b + r * 0.7], '#eef5f2', 1.1); ctx.restore(); smoke(ctx, -13 * s, -10, time, seed);
}
/** Broken ground over something that digs, from (x0, y0) to (x1, y1), k 0..1 of the way; the newest hump shakes. */
export function burrow(ctx, x0, y0, x1, y1, k, time = 0) {
  if (k <= 0) return; const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 7), a = Math.atan2(y1 - y0, x1 - x0); ctx.save(); ctx.lineJoin = 'round';
  for (let i = 0; i <= n * k; i++) { const t = i / n, w = Math.sin(i * 1.7) * 2.2, X = mix(x0, x1, t) - Math.sin(a) * w, Y = mix(y0, y1, t) + Math.cos(a) * w, head = i > n * k - 2 && k < 1, r = (head ? 7.4 + Math.sin(time * 20) * 0.9 : 4.6) + (i % 3) * 0.6; aFill(ctx, [X - r, Y + 2.4, X - r * 0.7, Y - r * 0.6, X + 0.6, Y - r * 0.9, X + r * 0.8, Y - r * 0.5, X + r, Y + 2.4], i % 2 ? SAND_D : SAND, 1.3); } ctx.restore();
}
/** Where it went in, or came out. */
export function pit(ctx, x, y, k = 1) { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); aFill(ctx, [-15, 1, -11, -5, -3, -7.4, 6, -6.6, 13, -3, 15, 2, 9, 5.4, -2, 6.6, -11, 5], SAND_D, 1.5); aFill(ctx, [-10, 0.6, -5, -3.6, 4, -3.8, 10, 0, 5, 3, -5, 3.4], DARK, 1.1); ctx.restore(); }
