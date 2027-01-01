// js/orkMend.js: what orks shut a gap with. Whatever was lying about: boards that do not match, thrown over the hole and tied
// down, daylight between them, crooked poles for a parapet, and an old wheel or a door where the boards ran out.
// Nothing like the walls they keep (js/castleStyles.js), so that you see at a glance where the castle is weak.
import { RUBBLE_KIT, frameFor } from './breachArt.js';
import { breachInsets } from './castles.js';

const INK = '#17110a', BOARDS = ['#e2cb98', '#b9b0a0', '#cfae74', '#9c9488', '#dcc08a'], POLE = '#a89a84', POLE_L = '#c9b893', ROPE = '#dccb9c', HOLE = '#2c1f14', HIDE = '#a8683f', IRON = '#6f7683', BLUE = '#294f86';
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const line = (ctx, x0, y0, x1, y1, w, c) => { ctx.lineCap = 'round'; for (const [q, s] of [[w + 2.4, INK], [w, c]]) { ctx.lineWidth = q; ctx.strokeStyle = s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); } };
/** A board from one point to another, both ends broken off. */
function board(ctx, x0, y0, x1, y1, w, c, rng) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, a = (x1 - x0) / l, b = (y1 - y0) / l, P = (u, v) => [x0 + a * u - b * v, y0 + b * u + a * v], h = w / 2, e = () => rng() * 6 - 1;
  const p = [...P(e(), -h), ...P(l - e(), -h), ...P(l + 3, -h * 0.2), ...P(l - 3 - e(), h * 0.3), ...P(l + 1, h), ...P(e(), h), ...P(-4, h * 0.35), ...P(3, -h * 0.25)];
  ctx.fillStyle = 'rgba(23, 17, 10, 0.45)'; ctx.save(); ctx.translate(2, 3); ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.fill(); ctx.restore();
  RUBBLE_KIT.inkPoly(ctx, p, c, 1.7);
  ctx.strokeStyle = 'rgba(23, 17, 10, 0.45)'; ctx.lineWidth = 0.9; ctx.beginPath(); const s = l * (0.2 + rng() * 0.3); ctx.moveTo(...P(s, -h * 0.2)); ctx.lineTo(...P(s + l * 0.3, h * 0.15)); ctx.stroke();
  ctx.fillStyle = INK; for (const u of [6, l - 8]) { const [x, y] = P(u, 0); ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2); }
}
const knot = (ctx, x, y, r) => { line(ctx, x - r, y - r, x + r, y + r, 2, ROPE); line(ctx, x - r, y + r, x + r, y - r, 2, ROPE); };
/** What was left over: 0 a cart wheel, 1 a hide, 2 a shield, 3 a door. */
function junk(ctx, kind, x, y, turn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
  const ring = (r, c, lw) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
  if (kind === 0) { ring(15, '#8a5f35', 1.8); ring(10.5, HOLE, 1.4); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; line(ctx, -Math.cos(a) * 11, -Math.sin(a) * 11, Math.cos(a) * 11, Math.sin(a) * 11, 2.4, '#b98a52'); } ring(3.4, IRON, 1.4); }
  else if (kind === 1) { RUBBLE_KIT.inkPoly(ctx, [-18, -11, -6, -8, 5, -13, 18, -9, 15, 2, 20, 12, 6, 9, -4, 14, -10, 8, -20, 11, -15, 0], HIDE, 1.8); ctx.strokeStyle = ROPE; ctx.lineWidth = 1.5; ctx.beginPath(); for (const [a, b] of [[-15, -8], [14, -7], [15, 8], [-14, 8]]) { ctx.moveTo(a - 3, b - 3); ctx.lineTo(a + 3, b + 3); ctx.moveTo(a - 3, b + 3); ctx.lineTo(a + 3, b - 3); } ctx.stroke(); }
  else if (kind === 2) { ring(12, '#7d4f2b', 1.8); ring(9.4, BLUE, 1.2); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(3, -12); ctx.lineTo(-1, -5); ctx.lineTo(4, 1); ctx.lineTo(1, 6); ctx.stroke(); ring(3.6, IRON, 1.4); }
  else { RUBBLE_KIT.inkPoly(ctx, [-24, -15, 24, -15, 24, 15, -24, 15], '#7d4f2b', 2); ctx.strokeStyle = 'rgba(23, 17, 10, 0.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); for (const v of [-5, 5]) { ctx.moveTo(-24, v); ctx.lineTo(24, v); } ctx.stroke(); for (const u of [-14, 13]) RUBBLE_KIT.inkPoly(ctx, [u - 2.4, -15, u + 2.4, -15, u + 2.4, 15, u - 2.4, 15], IRON, 1.2); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(1, 0, 4, 0, 7); ctx.stroke(); }
  ctx.restore();
}
/** Crooked poles from [x, y, tip x, tip y], a slack rope from one to the next, a rag on it. */
function poles(ctx, at, sag) {
  ctx.lineCap = 'round';
  for (let i = 1; i < at.length; i++) { const [, , a, b] = at[i - 1], [, , c, d] = at[i]; if (Math.hypot(a - c, b - d) > 64) continue; const mx = (a + c) / 2 + sag[0], my = (b + d) / 2 + sag[1]; for (const [w, s] of [[3.6, INK], [1.7, ROPE]]) { ctx.lineWidth = w; ctx.strokeStyle = s; ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(mx, my, c, d); ctx.stroke(); } }
  at.forEach(([x, y, a, b], i) => line(ctx, x, y, a, b, 3.6, i % 2 ? POLE : POLE_L));
}

const pictures = new Map(); // of each finished one, by where it is: it is always made the same way
/** `paint(ctx)`, which stays within the box, and always paints the same: the second time on it is only a picture. */
function once(ctx, key, x, y, w, h, paint) {
  let cv = pictures.get(key);
  if (!cv) { cv = document.createElement('canvas'); cv.width = Math.ceil(w * 2.5); cv.height = Math.ceil(h * 2.5); const c = cv.getContext('2d'); c.scale(2.5, 2.5); c.translate(-x, -y); paint(c); pictures.set(key, cv); }
  ctx.drawImage(cv, x, y, w, h);
}
/** What they have ready, on the ground round (x, y), along `a` (js/worksArt.js): `n` boards, `n` poles, and the one thing that will go on top. */
export function orkHeap(ctx, x, y, a, n, rng) { for (let i = 0; i < n; i++) { const t = a + (rng() - 0.5) * 0.7, o = (i % 3 - 1) * 6, u = Math.cos(t) * 19, v = Math.sin(t) * 19, X = x - Math.sin(a) * o, Y = y + Math.cos(a) * o - i; board(ctx, X - u, Y - v, X + u, Y + v, 7.5, BOARDS[i % 5], rng); } }
export function orkPoles(ctx, x, y, a, n) { for (let i = 0; i < n; i++) { const t = a + (i % 2 ? 0.16 : -0.12), o = (i - 1.5) * 5, u = Math.cos(t) * 15, v = Math.sin(t) * 15, X = x - Math.sin(a) * o, Y = y + Math.cos(a) * o; line(ctx, X - u, Y - v, X + u, Y + v, 3.4, i % 2 ? POLE : POLE_L); } }
export const orkJunk = (ctx, seg, x, y) => junk(ctx, seg.takes?.tower ? (kindAt(seg.x, seg.y) ? 0 : 1) : seg.kind === 'gate' ? 3 : kindAt(seg.x, seg.y), x, y, 0.3);
const kindAt = (x, y) => Math.floor(x / 62 + y / 47) % 3; // (neighbours seldom have the same)

/** A gap in a wall or a gate (as drawTimberPatch). */
export function drawJunkPatch(ctx, seg) {
  once(ctx, `${seg.x} ${seg.y} ${seg.w} ${seg.h} ${seg.kind} ${seg.approachDir} ${seg.openEnd} ${breachInsets(seg)}`, seg.x - 30, seg.y - 30, seg.w + 60, seg.h + 76, (c) => patch(c, seg));
}
function patch(ctx, seg) {
  const { L, T, face, m } = frameFor(seg), rng = random(seg.x * 13 + seg.y * 7 + 3), ins = breachInsets(seg), a = ins[0] - 5, b = L - ins[1] + 5, v0 = Math.max(5, face + 3), v1 = T - 4, n = 4, span = b - a;
  ctx.save(); ctx.transform(...m); ctx.lineJoin = 'round';
  // the hole, still there under it
  ctx.globalAlpha = 0.8; ctx.fillStyle = HOLE; ctx.beginPath(); for (const [u, v] of [[a + 7, v0 + 1], [a + span * 0.4, v0 + 5], [b - 8, v0], [b - 4, (v0 + v1) / 2], [b - 9, v1 - 1], [a + span * 0.55, v1 - 5], [a + 6, v1], [a + 3, (v0 + v1) / 2]]) ctx.lineTo(u, v); ctx.fill(); ctx.globalAlpha = 1;
  // boards from one broken end to the other, no two alike; where they do not reach, two of them
  const rows = [...Array(n).keys()].map((i) => ({ v: v0 + (i + 0.5) / n * (v1 - v0), t: (rng() - 0.5) * 15, w: 9 + rng() * 4, c: BOARDS[(i * 2 + seg.x + seg.y | 0) % 5], j: rng() }));
  for (const i of [1, 3, 0, 2]) {
    const r = rows[i];
    if (span > 62 && i % 2) { const c = a + span * (0.45 + r.j * 0.2); board(ctx, a, r.v - r.t * 0.6, c + 9, r.v + r.t * 0.5, r.w, r.c, rng); board(ctx, c - 9, r.v - r.t * 0.6, b, r.v + r.t * 0.7, r.w - 1, BOARDS[(i + 3) % 5], rng); knot(ctx, c, r.v, 4); }
    else board(ctx, a - 2, r.v - r.t / 2, a + span + 4, r.v + r.t / 2, r.w, r.c, rng);
  }
  junk(ctx, seg.kind === 'gate' ? 3 : kindAt(seg.x, seg.y), a + span * (seg.kind === 'gate' ? 0.5 : 0.3 + rng() * 0.4), (v0 + v1) / 2 + 2, (rng() - 0.5) * 0.7);
  // outside: poles that lean every way; on a south wall, props under it as well
  const N = Math.max(3, Math.round(span / 24)), at = []; for (let i = 0; i < N; i++) { const u = a + 3 + (i + (rng() - 0.5) * 0.4) * (span - 6) / (N - 1); at.push([u, v0 + 4, u + (rng() - 0.5) * 12, v0 - 9 - rng() * 11]); }
  if (face) for (const u of [a + span * 0.24, a + span * 0.7]) { board(ctx, u - 14, 3, u + 12, face + 2, 7, BOARDS[u & 3], rng); }
  poles(ctx, at, [0, 7]);
  ctx.restore();
}

/** What they raise where a tower stood (cx, cy, r): a rickety stand on the heap. `free(c, z)`: no pole there, the way on to the walls. */
export function drawJunkStand(ctx, cx, cy, r, seed, free) {
  once(ctx, `${cx} ${cy} ${r}`, cx - r - 34, cy - r - 40, 2 * r + 68, 2 * r + 80, (c) => stand(c, cx, cy, r, seed, free));
}
function stand(ctx, cx, cy, r, seed, free) {
  const rng = random(seed), tilt = (rng() < 0.5 ? -1 : 1) * (0.12 + rng() * 0.14), C = Math.cos(tilt), S = Math.sin(tilt), P = (u, v) => [cx + C * u - S * v, cy - 2 + S * u + C * v];
  ctx.save(); ctx.lineJoin = 'round';
  // legs
  for (const [a, q] of [[0.25, 0.1], [0.95, -0.25], [1.6, 0.2], [2.2, 0.15], [2.9, -0.2]]) { const x = cx + Math.cos(a) * (r - 5), y = cy + Math.sin(a) * (r - 6); line(ctx, x + q * 26, y + 17, x, y - 2, 4.2, POLE); }
  ctx.globalAlpha = 0.8; ctx.fillStyle = HOLE; ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.97, r * 0.95, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  // a floor of boards, with holes in it
  const n = Math.max(4, Math.round(r / 7.4)), w = 2 * r / n;
  for (const v of [-0.4, 0.45]) { const h = Math.sqrt(1 - v * v) * r - 4; line(ctx, ...P(v * r, -h), ...P(v * r + 5, h), 4, POLE); }
  for (let q = 0; q < n; q++) { // (every other one first, the rest over them)
    const i = q * 2 < n ? q * 2 : q * 2 - n + (n % 2 ? 0 : 1);
    const v = -r + (i + 0.5) * w, h = Math.sqrt(Math.max(0, r * r - v * v)), j = (rng() - 0.5) * 6;
    board(ctx, ...P(-h - rng() * 3 + 1, v - j / 2), ...P(-h + 2 * h + rng() * 4 - 1, v + j / 2), w - 2.4, BOARDS[(i + Math.abs(seed)) % 5], rng);
  }
  junk(ctx, kindAt(cx, cy) ? 0 : 1, ...P(-r * 0.15, r * 0.36), rng() - 0.5); knot(ctx, ...P(-r * 0.4, -r * 0.35), 4.4);
  const at = [], M = 11; for (let i = 0; i < M; i++) { const a = i / M * Math.PI * 2 + 0.2, c = Math.cos(a), z = Math.sin(a), j = rng(), l = rng(); if (free(c, z)) continue; const x = cx + c * (r - 3), y = cy + z * (r - 3); at.push([x, y + 5, x + c * 5 + (j - 0.5) * 10, y - 9 - l * 13]); }
  poles(ctx, at, [0, 7]);
  ctx.restore();
}
