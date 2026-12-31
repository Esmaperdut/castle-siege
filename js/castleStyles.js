// js/castleStyles.js
// A castle painted in the style of the army that holds it (castle.look, set in js/sim/state.js).
// Same plan, same walls, towers, stairs, gates and Keep to the pixel; only the paint changes.
// A style is a set of painters, one per part, so that every castle can wear every style.
import { TERRAIN_KIT, bakeWoodcutBase, gateMouth } from './woodcutTerrain.js';
import { WOODCUT_KIT } from './woodcutArt.js';
import { WALL_FACE_H, INNER_NORTH_FACE_H, WORLD_W, WORLD_H, towerDrumH, getOuterRects, getCourtyardRects, isInOuterFootprint, isInCourtyardArea } from './castles.js';
import { mulberry32 } from './terrain.js';
import { faceOf } from './wholeCastle.js';
import { leaf, clump } from './groveArt.js';

const { TAU, INK, trace, inkPoly, rectPts, blob, clipX, hatch, circlePts, stoneCourses, distToSeg } = TERRAIN_KIT;
const { seg } = WOODCUT_KIT;
const AZ = '#2b5ea8', AZ_D = '#182c4d';
const beam = (ctx, x1, y1, x2, y2, w, c) => { seg(ctx, x1, y1, x2, y2, w + 2.2, INK); seg(ctx, x1, y1, x2, y2, w, c); };
const disc = (ctx, x, y, r, c, lw = 1.2) => inkPoly(ctx, circlePts(x, y, r, 24), c, lw);
const flat = (ctx, pts, c) => { trace(ctx, pts); ctx.fillStyle = c; ctx.fill(); };
const clipTo = (ctx, pts, fn) => { ctx.save(); trace(ctx, pts); ctx.clip(); fn(); ctx.restore(); };
const horizontal = (s) => s.side === 'N' || s.side === 'S';
const OUT = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
/** Curved tusk from (x, y) by way of (cx, cy) to the tip. */
function tusk(ctx, x, y, cx, cy, tx, ty, w, c = '#efe6c8') {
  const a = Math.atan2(cy - y, cx - x), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
  ctx.beginPath(); ctx.moveTo(x + nx, y + ny); ctx.quadraticCurveTo(cx + nx * 0.8, cy + ny * 0.8, tx, ty); ctx.quadraticCurveTo(cx - nx * 0.8, cy - ny * 0.8, x - nx, y - ny); ctx.closePath();
  ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
}
function skull(ctx, x, y, s = 1, c = '#efe6c8') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  inkPoly(ctx, [-4, -3, -2.4, -5.6, 2.4, -5.6, 4, -3, 3.6, 0.4, 2, 1.4, 2, 4, -2, 4, -2, 1.4, -3.6, 0.4], c, 1.2 / s);
  ctx.fillStyle = INK; ctx.fillRect(-2.8, -2.4, 2, 2); ctx.fillRect(0.8, -2.4, 2, 2); ctx.fillRect(-0.4, 1.8, 0.8, 2.2); ctx.restore();
}

const isGate = (g) => g.kind === 'gate' || g.sealed;
/** Where a gate's two turrets stand: at the ends of it. */
const turretsOf = (g) => (horizontal(g) ? [-1, 1].map((s) => [g.x + g.w / 2 + s * (g.w / 2 - 8), g.y + g.h * 0.52, s]) : [-1, 1].map((s) => [g.x + g.w * 0.48, g.y + g.h / 2 + s * (g.h / 2 - 8), s]));
/** The outer edge of a gate on the west or the east: a strip d wide, in the gate's own (outwards, along) measures. */
const sideStrip = (g, a, b, u0, u1) => { const o = g.side === 'W' ? g.x : g.x + g.w, k = g.side === 'W' ? 1 : -1; return rectPts(Math.min(o + k * a, o + k * b), g.y + g.h * u0, Math.abs(b - a), g.h * (u1 - u0)); };
/** Drawn as if the west (or the east) were up. */
const turned = (ctx, x, y, side, fn) => { ctx.save(); ctx.translate(x, y); if (side === 'W') ctx.rotate(-Math.PI / 2); if (side === 'E') ctx.rotate(Math.PI / 2); fn(); ctx.restore(); };
/**
 * What stands about in the yard. things: [{ r: its half width, h: its half height, at: its places at Stonekeep, n: how many
 * elsewhere, draw(ctx, x, y, rng, i) }]. Elsewhere each looks for a free place: off the Keep, the stairs and the towers,
 * clear of every gate, and never against another.
 */
function furnish(ctx, castle, things, rng) {
  if (castle.id === 'stonekeep') { for (const t of things) t.at.forEach(([x, y], i) => t.draw(ctx, x, y, rng, i)); return; }
  const plan = castle.plan || castle, yards = plan.courtyardRects || [plan.courtyard || castle.courtyard], placed = [], K = castle.keepPlatform || castle.keep, R = mulberry32(castle.seed + 77);
  const near = (r, x, y, w, h) => x + w > r.x && x - w < r.x + r.w && y + h > r.y && y - h < r.y + r.h;
  const free = (x, y, w, h) => yards.some((c) => x - w > c.x + 8 && x + w < c.x + c.w - 8 && y - h > c.y + 16 && y + h < c.y + c.h - 8)
    && !near({ x: K.x - 14, y: K.y - 14, w: K.w + 28, h: K.h + 44 }, x, y, w, h)
    && !plan.stairs.some((s) => near({ x: s.x - 8, y: s.y - 8, w: s.w + 16, h: s.h + 16 }, x, y, w, h))
    && !plan.towers.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + Math.max(w, h) + 16)
    && !castle.segments.some((g) => g.inner && near({ x: g.x - 10, y: g.y, w: g.w + 20, h: g.h }, x, y, w, h))
    && !castle.segments.some((g) => g.kind === 'gate' && Math.hypot(g.entryPoint.x - x, g.entryPoint.y - y) < 34 + Math.max(w, h))
    && !(castle.stream || []).some((p, i, all) => i && distToSeg(x, y, all[i - 1].x, all[i - 1].y, p.x, p.y) < 20 + Math.max(w, h))
    && !placed.some((p) => Math.abs(p[0] - x) < p[2] + w + 8 && Math.abs(p[1] - y) < p[3] + h + 8);
  for (const t of things) for (let i = 0; i < t.n; i++) for (let k = 0; k < 90; k++) {
    const c = yards[Math.floor(R() * yards.length)], x = c.x + R() * c.w, y = c.y + R() * c.h, h = t.h || t.r;
    if (!free(x, y, t.r, h)) continue;
    placed.push([x, y, t.r, h]); t.draw(ctx, x, y, rng, i); break;
  }
}

/** Calls back for each exposed run along a line: the same rule as the game's own faces. */
function runs(x0, x1, open, cb) {
  let s = null;
  for (let x = x0; x <= x1; x += 4) { const on = x < x1 && open(x + 2); if (on && s === null) s = x; if (!on && s !== null) { cb(s, x - s); s = null; } }
}
/** Places along the outer edge of a wall, gates and other walls left out. */
function outerEdge(castle, r, step, cb) {
  const [nx, ny] = OUT[r.side], h = horizontal(r), n = Math.floor((h ? r.w : r.h) / step), pad = ((h ? r.w : r.h) - n * step) / 2;
  for (let i = 0; i < n; i++) {
    const u = pad + (i + 0.5) * step, x = h ? r.x + u : nx < 0 ? r.x : r.x + r.w, y = h ? (ny < 0 ? r.y : r.y + r.h) : r.y + u;
    if (isInOuterFootprint(castle, x + nx * 6, y + ny * 6, 0)) continue;
    if (castle.segments.some((g) => isGate(g) && x > g.x - 3 && x < g.x + g.w + 3 && y > g.y - 6 && y < g.y + g.h + 6)) continue;
    if (castle.towers.some((t) => Math.hypot(t.x - x, t.y - y) < t.r - 2)) continue;
    cb(x, y, nx, ny, i);
  }
}
function drumPts(castle, t) {
  const pts = [t.x - t.r, t.y];
  for (let i = 0; i <= 48; i++) {
    const a = Math.PI * (1 - i / 48), x = t.x + Math.cos(a) * t.r, y = t.y + Math.sin(a) * t.r, deck = isInOuterFootprint(castle, x, y + 2.5, 0) && !isInCourtyardArea(castle, x, y + 2.5, 0);
    pts.push(x, y + (deck ? 3.5 : towerDrumH(castle, t)));
  }
  return [...pts, t.x + t.r, t.y];
}
function shade(ctx, pts, dx = 5, dy = 6) { const s = pts.map((v, i) => v + (i % 2 ? dy : dx)); flat(ctx, s, 'rgba(23, 17, 10, 0.2)'); hatch(ctx, s, 2.4, 0.3, 1); }
function fanOf(ctx, castle, s, tiers, cb) {
  const { cx, cy, r, a0, a1 } = s.fan, minR = Math.max(13, r * 0.28), dr = (r - minR) / (tiers - 1);
  ctx.save(); ctx.beginPath(); for (const c of getCourtyardRects(castle)) ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
  const wedge = (q) => { const p = [cx, cy]; for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; p.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } return p; };
  flat(ctx, wedge(r + 2).map((v, i) => v + (i % 2 ? 4 : 3)), 'rgba(23, 17, 10, 0.24)');
  for (let k = tiers - 1; k >= 0; k--) cb(k, wedge(minR + k * dr), minR + k * dr, k ? minR + (k - 1) * dr : 0, cx, cy, a0, a1);
  ctx.restore();
}

/** The body of a Keep that is a slender round tower: the same drum, roof disc and door as Greyhorn's own. fill(cx, topY, r, baseY) paints its side. */
function hornBody(ctx, k, face, fill) {
  const cx = k.x + k.w / 2, r = k.w / 2, topY = k.y + 10, baseY = k.y + k.h + 4, ry = r * 0.32, foot = (dx, dy) => { const p = []; for (let i = 0; i <= 24; i++) { const a = Math.PI - i / 24 * Math.PI; p.push(cx + dx + Math.cos(a) * r, baseY - ry + dy + Math.sin(a) * ry); } return p; };
  const sh = [cx - r, baseY - ry, ...foot(26, 16), cx + r, baseY - ry - 6]; flat(ctx, sh, 'rgba(23, 17, 10, 0.24)'); hatch(ctx, sh, 2.6, 0.24, 1);
  const d = [cx - r, topY, ...foot(0, 0), cx + r, topY]; inkPoly(ctx, d, face, 2.2); clipTo(ctx, d, () => fill(cx, topY, r, baseY)); hatch(ctx, clipX(d, cx + r * 0.25, true), 2, 0.42, 1); inkPoly(ctx, d, null, 2.2);
  return [cx, topY, r, baseY];
}

// =================================================================== ORKS: taken, not built
const O = { stone: '#b9a47d', stoneL: '#cdb98f', stoneD: '#947f5c', face: '#7f6a4c', flag: '#a08a63', wood: '#80582f', woodL: '#a67a48', woodD: '#513720', green: '#5e8038', greenL: '#83a64c', greenD: '#3f5727', iron: '#62656b', ironL: '#8d9196', bone: '#efe6c8', hide: '#7d5735', hideL: '#93693f', mud: '#9b7f57', mudD: '#7f6543', red: '#a83a34' };
function stake(ctx, x, y, nx, ny, l, w, c) {
  const px = -ny, py = nx, p = (a, b) => [x + nx * a + px * b, y + ny * a + py * b];
  inkPoly(ctx, [...p(-8, -w / 2), ...p(l - 5, -w / 2), ...p(l, 0), ...p(l - 5, w / 2), ...p(-8, w / 2)], c, 1.4);
}
/** Sharp logs round a tower, all of them upright: the far half (side -1) or the near half (1). One is missing. */
function palisade(ctx, x, y, r, n, side, rng, gap = -1) {
  const at = []; for (let k = 0; k < n; k++) { const a = k / n * TAU + 0.06; if (k !== gap && (Math.sin(a) > 0.02 ? 1 : -1) === side) at.push(a); }
  at.sort((a, b) => Math.sin(a) - Math.sin(b)); for (const a of at) stake(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r + (side > 0 ? -3 : 3), Math.cos(a) * 0.3, -1, 6 + rng() * 7, r > 20 ? 8 : 6, rng() < 0.45 ? O.woodL : rng() < 0.5 ? O.wood : '#8f6638');
}
const patchIron = (ctx, x, y, w, h, rot) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const p = [-w / 2, -h / 2, w / 2 - 3, -h / 2 - 1, w / 2, h / 2 - 3, -w / 2 + 4, h / 2]; inkPoly(ctx, p, O.iron, 1.5); hatch(ctx, clipX(p, 1, true), 2.2, 0.35, 1); ctx.fillStyle = O.ironL; for (const [a, b] of [[-0.4, -0.36], [0.36, -0.38], [0.38, 0.24], [-0.34, 0.36]]) ctx.fillRect(a * w - 1, b * h - 1, 2.2, 2.2); ctx.restore(); };
const patchHide = (ctx, x, y, r, rng) => { const p = blob(x, y, r, 7, rng, 0.2, 0.8); inkPoly(ctx, p, rng() < 0.5 ? O.hide : O.hideL, 1.4); for (let i = 0; i < p.length; i += 2) seg(ctx, p[i] - 1.6, p[i + 1] - 1.6, p[i] + 1.6, p[i + 1] + 1.6, 1.3, '#d9c391', 'butt'); };
/** Planks laid over a hole: x, y, w, h; across: they run up and down. */
function planks(ctx, x, y, w, h, across, rng) {
  const L = across ? w : h, n = Math.max(2, Math.round(L / 7.5)), d = L / n;
  for (let i = 0; i < n; i++) { const j = rng() * 5 - 2, k = rng() * 5 - 2, c = [O.wood, O.woodL, '#8f6638'][Math.floor(rng() * 3)], p = across ? [x + i * d, y + j, x + (i + 1) * d - 0.6, y + j + 1, x + (i + 1) * d - 0.6, y + h - k, x + i * d, y + h - k] : [x + j, y + i * d, x + w - k, y + i * d, x + w - k, y + (i + 1) * d - 0.6, x + j, y + (i + 1) * d - 0.6]; inkPoly(ctx, p, c, 1.1); }
  ctx.fillStyle = INK; for (const q of [0.22, 0.78]) for (let i = 0; i < n; i++) across ? ctx.fillRect(x + (i + 0.4) * d, y + h * q, 1.6, 1.6) : ctx.fillRect(x + w * q, y + (i + 0.4) * d, 1.6, 1.6);
}
/** The idol of their engines, painted flat: eyes, nose; w wide. */
function idol(ctx, x, y, w, h) {
  const X = (a) => x + a * w / 2, Y = (b) => y + b * h;
  inkPoly(ctx, [X(-1), Y(0.06), X(-0.5), Y(0), X(0.5), Y(0), X(1), Y(0.06), X(0.94), Y(1), X(-0.94), Y(1)], O.green, 1.8);
  flat(ctx, [X(0.3), Y(0.04), X(0.96), Y(0.09), X(0.9), Y(0.96), X(0.3), Y(0.96)], O.greenL);
  ctx.strokeStyle = 'rgba(23,17,10,0.45)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const a of [-0.66, -0.33, 0, 0.33, 0.66]) { ctx.moveTo(X(a), Y(0.04)); ctx.lineTo(X(a * 0.95), Y(0.98)); } ctx.stroke();
  for (const s of [-1, 1]) { inkPoly(ctx, [X(s * 0.2), Y(0.52), X(s * 0.78), Y(0.24), X(s * 0.8), Y(0.54), X(s * 0.34), Y(0.7)], '#f2c53d', 1.5); ctx.fillStyle = INK; ctx.fillRect(X(s * 0.52) - 1.6, Y(0.38), 3.2, h * 0.2); seg(ctx, X(s * 0.1), Y(0.46), X(s * 0.9), Y(0.1), 4, O.greenD, 'butt'); }
  for (const s of [-1, 1]) seg(ctx, X(s * 0.08), Y(0.78), X(s * 0.12), Y(0.9), 2, INK);
}
export const ORK = {
  id: 'ork', floor: O.mud, mouth: { frame: O.wood, leaf: O.woodL, dark: '#2a130f' },
  court(ctx, castle, rng) {
    const c = castle.courtyard; ctx.fillStyle = O.mud; ctx.fillRect(c.x - 70, c.y - 70, c.w + 140, c.h + 140);
    for (let i = 0; i < 24; i++) flat(ctx, blob(c.x + rng() * c.w, c.y + rng() * c.h, 16 + rng() * 26, 8, rng, 0.3, 0.6), rng() < 0.6 ? '#8c7049' : '#a88c62');
    ctx.strokeStyle = 'rgba(23,17,10,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 170; i++) { const x = c.x + rng() * c.w, y = c.y + rng() * c.h; ctx.moveTo(x, y); ctx.lineTo(x + 2 + rng() * 5, y + rng() * 2); } ctx.stroke();
  },
  props(ctx, castle, rng) {
    // the pit where they settle who is boss, a fire that never goes out, and what is left of dinner
    const pit = (c, px, py) => { flat(c, circlePts(px, py, 31, 30, 0.8), '#80643f'); hatch(c, circlePts(px, py, 31, 30, 0.8), 3, 0.25, 1); for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + 0.1, x = px + Math.cos(a) * 32, y = py + Math.sin(a) * 26; if (i % 4 === 1) skull(c, x, y - 2, 1.1); else inkPoly(c, [x - 2.4, y + 3, x - 2, y - 7, x + 0.6, y - 11, x + 2.4, y - 6, x + 2.6, y + 3], i % 2 ? O.wood : O.woodL, 1.2); }
      c.strokeStyle = '#6e2f25'; c.lineWidth = 2; c.beginPath(); c.moveTo(px - 9, py + 3); c.lineTo(px + 3, py - 4); c.moveTo(px + 4, py + 8); c.lineTo(px + 12, py + 4); c.stroke(); };
    const fire = (c, fx, fy) => { disc(c, fx, fy, 17, '#4a3a2a', 0); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; inkPoly(c, blob(fx + Math.cos(a) * 16, fy + Math.sin(a) * 13, 4.2, 6, rng, 0.2), O.stoneD, 1.2); } for (const a of [0.4, 1.7, 2.7]) beam(c, fx - Math.cos(a) * 11, fy - Math.sin(a) * 9, fx + Math.cos(a) * 11, fy + Math.sin(a) * 9, 3.6, O.woodD);
      inkPoly(c, [fx - 8, fy + 3, fx - 9, fy - 8, fx - 4, fy - 4, fx, fy - 20, fx + 4, fy - 6, fx + 9, fy - 10, fx + 8, fy + 3, fx, fy + 6], '#e07a2a', 1.6); flat(c, [fx - 4, fy + 2, fx - 3, fy - 5, fx + 1, fy - 11, fx + 4, fy - 1, fx, fy + 3], '#ffe08a'); };
    const bone = (c, x, y, _, i) => { c.save(); c.translate(x, y); c.rotate([0.4, 2, 1, 2.6, 0.2][i % 5]); beam(c, -6, 0, 6, 0, 1.6, O.bone); for (const e of [-7, 7]) for (const f of [-1.6, 1.6]) disc(c, e, f, 1.8, O.bone, 1); c.restore(); };
    furnish(ctx, castle, [{ r: 38, h: 38, n: 1, at: [[742, 330]], draw: pit }, { r: 22, n: 1, at: [[524, 452]], draw: fire }, { r: 9, n: 5, at: [[566, 462], [496, 408], [735, 392], [570, 262], [716, 470]], draw: bone }, { r: 8, n: 2, at: [[498, 300]], draw: (c, x, y) => skull(c, x, y, 1.5) }], rng);
  },
  inner(ctx, x, y, w, h, rng) { ctx.fillStyle = O.face; ctx.fillRect(x, y, w, h); stoneCourses(ctx, x, y, w, h, true, rng, { stoneL: O.stoneD, stoneD: O.face }, 5.5, 13); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); },
  face(ctx, x, y, w, h, rng) {
    this.inner(ctx, x, y, w, h, rng); hatch(ctx, rectPts(x, y, w, h), 2.2, 0.3, 1);
    for (let u = x + 12; u < x + w - 30; u += 44 + rng() * 40) { const L = 22 + rng() * 18; for (let q = 0; q < L; q += 7) inkPoly(ctx, rectPts(u + q, y - 1, 6.6, h + 1 + rng() * 2), rng() < 0.5 ? O.wood : O.woodL, 1.1); beam(ctx, u + 1, y + h * 0.5, u + L + 4, y + h * 0.42, 2.4, O.woodD); }
  },
  stair(ctx, castle, s, rng) { fanOf(ctx, castle, s, 6, (k, p, r1, r0, cx, cy, a0, a1) => { inkPoly(ctx, p, k % 2 ? O.wood : k < 2 ? O.stoneL : O.woodL, 1.4); ctx.strokeStyle = 'rgba(23,17,10,0.5)'; ctx.lineWidth = 0.9; const n = 3 + k; for (let i = 1; i < n; i++) { const a = a0 + (a1 - a0) * (i + (rng() - 0.5) * 0.4) / n; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); } }); },
  wall(ctx, castle, r, rng) {
    ctx.fillStyle = O.stone; ctx.fillRect(r.x, r.y, r.w, r.h); stoneCourses(ctx, r.x, r.y, r.w, r.h, horizontal(r), rng, O, 10, 17);
    const h = horizontal(r), L = h ? r.w : r.h;
    for (let u = (L < 200 ? 30 : 66) + rng() * 14; u < L - (L < 200 ? 44 : 74); u += 78 + rng() * 34) { const l = 30 + rng() * 20; h ? planks(ctx, r.x + u, r.y + 6, l, r.h - 10, true, rng) : planks(ctx, r.x + 5, r.y + u, r.w - 10, l, false, rng); const e = u + l + 17; if (e < L - 70) { const [x, y] = h ? [r.x + e, r.y + r.h * (0.35 + rng() * 0.35)] : [r.x + r.w * (0.35 + rng() * 0.35), r.y + e]; rng() < 0.55 ? patchIron(ctx, x, y, 22, 17, rng() - 0.5) : patchHide(ctx, x, y, 11, rng); } }
  },
  parapet(ctx, castle, r, rng) { outerEdge(castle, r, horizontal(r) ? 9.5 : 14, (x, y, nx, ny, i) => { if (rng() < 0.1) return; stake(ctx, x - nx * 2, y - (ny > 0 ? 5 : nx ? -5 : -1), nx * 0.75 + (rng() - 0.5) * 0.16, nx ? -0.66 : -1, 6 + rng() * 6, 6.6, rng() < 0.4 ? O.woodL : rng() < 0.6 ? O.wood : '#8f6638'); if (i % 11 === 5) skull(ctx, x + nx * 4, y + ny * 4 - 3, 1); }); },
  tower(ctx, castle, t, rng, i) {
    const d = drumPts(castle, t); shade(ctx, d); inkPoly(ctx, d, O.woodD, 2.2); clipTo(ctx, d, () => { for (let x = t.x - t.r; x < t.x + t.r; x += 7) inkPoly(ctx, rectPts(x, t.y, 6.6, t.r + 14), rng() < 0.5 ? O.wood : '#6d4a28', 1.1); }); hatch(ctx, clipX(d, t.x + 6, true), 2.1, 0.35, 1);
    const n = Math.round(t.r * 0.62); palisade(ctx, t.x, t.y, t.r - 2, n, -1, rng, (i * 7 + 3) % (n >> 1));
    const deck = circlePts(t.x, t.y, t.r - 6); inkPoly(ctx, deck, O.woodL, 1.8);
    clipTo(ctx, deck, () => { for (let y = t.y - t.r; y < t.y + t.r; y += 8.4) { ctx.fillStyle = [O.woodL, '#99703f', '#b08552'][Math.floor(rng() * 3)]; ctx.fillRect(t.x - t.r, y, t.r * 2, 8.4); seg(ctx, t.x - t.r, y, t.x + t.r, y, 1.1, INK, 'butt'); const q = t.x - t.r + rng() * t.r * 2; seg(ctx, q, y, q, y + 8.4, 1.1, INK, 'butt'); } });
    if (t.r < 34) patchIron(ctx, t.x + 5, t.y - 5, 15, 12, 0.3); else if (i % 2) patchHide(ctx, t.x - 11, t.y + 8, 13, rng); else patchIron(ctx, t.x + 12, t.y - 11, 24, 19, 0.3);
    hatch(ctx, clipX(deck, t.x + 13, true), 2.4, 0.2, 1);
    palisade(ctx, t.x, t.y, t.r - 2, n, 1, rng, (n >> 1) + (i * 5 + 2) % 7);
  },
  gate(ctx, castle, g) {
    const rng = mulberry32(g.x), across = horizontal(g), m = g.x + g.w / 2, gw = Math.min(60, g.w * 0.6), gx = m - gw / 2;
    inkPoly(ctx, rectPts(g.x, g.y, g.w, g.h), O.woodD, 2.4); planks(ctx, g.x + 2, g.y + 3, g.w - 4, g.h - 5, across, rng);
    if (g.side === 'S') { // you walk in through its mouth
      idol(ctx, m, g.y + g.h - 52, 52, 47);
      const y = g.y + g.h - 5; inkPoly(ctx, [gx - 5, y, gx + gw + 5, y, gx + gw, y + 21, gx, y + 21], '#2a130f', 2); flat(ctx, [gx + 15, y + 9, gx + gw - 15, y + 9, gx + gw - 11, y + 20, gx + 11, y + 20], O.red);
      for (let x = gx - 2, i = 0; x < gx + gw; x += 9, i++) inkPoly(ctx, [x, y, x + 8, y, x + 4, y + (i % 2 ? 8 : 11)], O.bone, 1.1);
    } else if (g.side === 'N') { inkPoly(ctx, rectPts(gx, g.y - 3, gw, 15), O.woodD, 1.8); for (let x = gx; x < gx + gw - 2; x += 7.6) stake(ctx, x + 4, g.y + 6, 0, -1, 12 + rng() * 5, 7.4, rng() < 0.5 ? O.wood : O.woodL); beam(ctx, gx + 1, g.y + 6, gx + gw - 1, g.y + 3, 3, O.iron); }
    else { // the same mouth from the side: teeth along the edge, a tusk at either end
      const k = g.side === 'W' ? 1 : -1, o = g.side === 'W' ? g.x : g.x + g.w, y0 = g.y + g.h * 0.27, y1 = g.y + g.h * 0.73; inkPoly(ctx, sideStrip(g, -3, 15, 0.25, 0.75), '#2a130f', 2); flat(ctx, sideStrip(g, -2, 5, 0.36, 0.64), O.red);
      for (let y = y0, i = 0; y < y1 - 4; y += 8.4, i++) inkPoly(ctx, [o + k * 15, y, o + k * 15, y + 7.6, o + k * (i % 2 ? 7 : 4), y + 3.8], O.bone, 1.1); for (const s of [-1, 1]) { const y = s < 0 ? y0 - 4 : y1 + 4; tusk(ctx, o + k * 12, y, o - k * 6, y + s * 4, o - k * 9, y - s * 12, 8); }
    }
    if (g.side !== 'S') { const x = across ? m : g.x + g.w * 0.5 + (g.side === 'W' ? 3 : -3), y = across ? g.y + 30 : g.y + g.h / 2 - 4, d = across ? 0 : 3; skull(ctx, x, y, across ? 2.3 : 2); if (across) for (const s of [-1, 1]) beam(ctx, x - s * 12, y + 14, x + s * 12, y + 8 + d, 2.2, O.bone); }
    if (g.hasTurrets) for (const [x, y, s] of turretsOf(g)) { palisade(ctx, x, y, 12, 13, -1, rng); disc(ctx, x, y, 11, O.hideL, 1.6); seg(ctx, x - 7, y - 4, x + 7, y + 4, 1.2, '#d9c391'); palisade(ctx, x, y + 2, 12, 13, 1, rng); if (g.side === 'S') tusk(ctx, x + s * 3, y + 20, x + s * 15, y + 38, x - s * 9, y + 47, 9); if (g.side === 'N') tusk(ctx, x + s * 2, y - 24, x + s * 14, y - 36, x - s * 7, y - 45, 8); }
  },
  keep(ctx, castle, rng) {
    const k = castle.keep, { x, y, w, h } = k, fy = y + h - 24; shade(ctx, rectPts(x, y, w, h), 8, 10);
    ctx.fillStyle = O.woodD; ctx.fillRect(x, fy, w, 24); for (let u = x; u < x + w - 2; u += 7.2) inkPoly(ctx, rectPts(u, fy, 7.2, 24), rng() < 0.5 ? O.wood : '#6d4a28', 1.2);
    // a hall of hides over the ribs of something large
    const A = [x - 3, y + 4], B = [x + w + 3, y + 4], C = [x + w + 4, fy + 4], D = [x - 4, fy + 4], R1 = [x + 24, y + 32], R2 = [x + w - 24, y + 32];
    for (const [p, c] of [[[...A, ...B, ...R2, ...R1], '#a5794a'], [[...A, ...R1, ...D], '#93693f'], [[...B, ...R2, ...C], '#694529'], [[...D, ...R1, ...R2, ...C], O.hide]]) inkPoly(ctx, p, c, 1.6);
    clipTo(ctx, [...A, ...B, ...C, ...D], () => { for (const [a, b, r] of [[x + 30, y + 50, 14], [x + 78, y + 14, 12], [x + 82, y + 55, 13], [x + 46, y + 15, 10]]) patchHide(ctx, a, b, r, rng); });
    hatch(ctx, [...B, ...R2, ...C], 2, 0.4, 1); hatch(ctx, [...D, ...R1, ...R2, ...C], 2.8, 0.2, 1);
    beam(ctx, ...R1, ...R2, 5, O.woodL); for (const e of [-1, -0.55, 0.55, 1]) for (const s of [-1, 1]) { const u = x + w / 2 + e * 29; tusk(ctx, u, y + 32, u + e * 9, y + 32 + s * 12, u + e * 6, y + 32 + s * 25, 5); }
    disc(ctx, x + w / 2, y + 31, 8.5, '#2a130f', 1.8); disc(ctx, x + w / 2, y + 32, 5, '#e07a2a', 0);
    for (const [a, b, s, t] of [[...A, -1, -1], [...B, 1, -1]]) tusk(ctx, a + s * -2, b + 3, a + s * 9, b - 5, a + s * 6, b - 22, 8);
    const dx = x + w / 2; inkPoly(ctx, [dx - 14, y + h, dx - 13, fy + 2, dx + 13, fy + 2, dx + 14, y + h], '#2a130f', 2); for (const s of [-1, 1]) { inkPoly(ctx, [dx + s * 14, y + h, dx + s * 13, fy + 3, dx + s * 1, fy + 3, dx + s * 9, y + h], O.red, 1.3); tusk(ctx, dx + s * 15, y + h + 1, dx + s * 23, fy + 8, dx + s * 12, fy - 9, 7); } skull(ctx, dx, fy + 1, 2);
  },
  horn(ctx, k, rng) { // a watch-tower of logs, a great skull over the door and the beacon in a cage of tusks
    const [cx, y, r, b] = hornBody(ctx, k, O.woodD, (cx, y, r, b) => { for (let x = cx - r; x < cx + r; x += 5.6) inkPoly(ctx, rectPts(x, y, 5.4, b - y + 2), rng() < 0.5 ? O.wood : '#6d4a28', 1); });
    palisade(ctx, cx, y, r - 1, 15, -1, rng); disc(ctx, cx, y, r - 4, O.woodL, 1.7); for (let q = -r + 9; q < r - 6; q += 6) { const w = Math.sqrt((r - 4) ** 2 - q * q); seg(ctx, cx - w, y + q, cx + w, y + q, 1, INK, 'butt'); }
    disc(ctx, cx, y, 8, '#3a2417', 1.6); inkPoly(ctx, [cx - 5, y + 3, cx - 5.6, y - 4, cx - 2, y - 2, cx, y - 12, cx + 2.6, y - 3, cx + 5.6, y - 6, cx + 5, y + 3], '#e07a2a', 1.3); flat(ctx, [cx - 2.4, y + 2, cx, y - 6, cx + 2.4, y + 2], '#ffe08a'); for (const s of [-1, 1]) tusk(ctx, cx + s * 9, y + 5, cx + s * 15, y - 5, cx + s * 5, y - 15, 5);
    palisade(ctx, cx, y + 1, r - 1, 15, 1, rng); inkPoly(ctx, [cx - 7, b, cx - 6, b - 12, cx + 6, b - 12, cx + 7, b], '#2a130f', 1.6); skull(ctx, cx, b - 14, 1.5);
  },
  flag(ctx, x, y, t) { const w = Math.sin(t * 4.5) * 3; beam(ctx, x, y, x, y - 32, 3, O.woodL); inkPoly(ctx, [x + 1, y - 30, x + 13, y - 31 + w, x + 30, y - 27 - w * 0.5, x + 24, y - 23, x + 28, y - 18 - w * 0.4, x + 20, y - 17, x + 21, y - 10 + w * 0.3, x + 12, y - 14, x + 8, y - 8, x + 1, y - 12], AZ, 1.5, AZ_D); skull(ctx, x + 11, y - 20 + w * 0.3, 0.9); skull(ctx, x, y - 34, 1.1); },
};

// =================================================================== PATIENT DYNASTY: built once, for ever
const T = { stone: '#ecdcb0', stoneL: '#faf0d2', stoneD: '#d2ba86', face: '#c5a96e', sand: '#e2c88f', sandD: '#cdb076', gold: '#f0b532', goldL: '#ffe9a6', goldD: '#b27a1f', vio: '#2f62a8', vioL: '#a9cdf0', vioD: '#1f3a66', lacq: '#2c2834', blue: '#4a93a0', palm: '#6f8b3a', palmL: '#93ab4e' };
function glyphs(ctx, x, y, w, rng, s = 1) {
  ctx.strokeStyle = 'rgba(31,58,102,0.9)'; ctx.fillStyle = 'rgba(31,58,102,0.9)'; ctx.lineWidth = 1.1;
  for (let u = x; u < x + w - 6; u += 8.5 * s) { const k = Math.floor(rng() * 6); ctx.beginPath(); if (k === 0) ctx.arc(u + 3, y + 3, 2.2, 0, TAU); else if (k === 1) { ctx.moveTo(u, y + 1); ctx.lineTo(u + 2, y + 4); ctx.lineTo(u + 4, y + 1); ctx.lineTo(u + 6, y + 4); } else if (k === 2) { ctx.moveTo(u + 3, y); ctx.lineTo(u + 3, y + 7); ctx.moveTo(u, y + 2.4); ctx.lineTo(u + 6, y + 2.4); } else if (k === 3) ctx.rect(u + 0.6, y + 1, 4.4, 5); else if (k === 4) { ctx.moveTo(u, y + 6); ctx.quadraticCurveTo(u + 3, y - 3, u + 6, y + 6); } else { ctx.moveTo(u, y + 1); ctx.lineTo(u + 6, y + 1); ctx.moveTo(u, y + 5); ctx.lineTo(u + 6, y + 5); } ctx.stroke(); }
}
const jar = (ctx, x, y) => { inkPoly(ctx, [x - 4, y - 5, x + 4, y - 5, x + 5, y, x + 3, y + 7, x - 3, y + 7, x - 5, y], T.stoneL, 1.4); seg(ctx, x - 4.4, y + 0.6, x + 4.4, y + 0.6, 2, T.vio, 'butt'); inkPoly(ctx, [x - 4, y - 5, x - 3, y - 10, x + 3, y - 10, x + 4, y - 5], T.gold, 1.2); };
function lotus(ctx, x, y, r) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; ctx.save(); ctx.translate(x, y); ctx.rotate(a); inkPoly(ctx, [0, 0, r * 0.5, -r * 0.35, r, 0, r * 0.5, r * 0.35], i % 2 ? '#fff' : T.vioL, 0.8); ctx.restore(); } disc(ctx, x, y, r * 0.25, T.gold, 0.7); }
function palm(ctx, x, y, r, rng) {
  flat(ctx, circlePts(x + 7, y + 9, r * 0.95, 14, 0.6), 'rgba(23,17,10,0.18)'); const a0 = rng() * TAU;
  for (let i = 0; i < 9; i++) { const a = a0 + i / 9 * TAU, l = r * (0.85 + rng() * 0.25), p = (q, b) => [x + Math.cos(a) * q - Math.sin(a) * b, y + Math.sin(a) * q * 0.88 + Math.cos(a) * b]; inkPoly(ctx, [...p(0, 0), ...p(l * 0.35, -3.6), ...p(l * 0.6, -4), ...p(l * 0.66, -2.2), ...p(l * 0.82, -2.8), ...p(l, 1), ...p(l * 0.7, 2), ...p(l * 0.35, 2.6)], i % 2 ? T.palm : T.palmL, 1.2); seg(ctx, ...p(2, 0), ...p(l * 0.85, 0), 0.9, INK); }
  for (const [a, b] of [[-2, 1], [2, 2], [0, -2]]) disc(ctx, x + a, y + b, 2, '#a8562c', 0.9);
}
function obelisk(ctx, x, y, h) { flat(ctx, [x + 5, y + 2, x + 5 + h * 0.5, y + h * 0.24, x + h * 0.5 - 3, y + h * 0.24 + 6, x - 5, y + 4], 'rgba(23,17,10,0.25)'); inkPoly(ctx, rectPts(x - 7, y - 3, 14, 6), T.stoneD, 1.4); inkPoly(ctx, [x - 4.6, y - 3, x - 3.2, y - h, x + 3.2, y - h, x + 4.6, y - 3], T.stoneL, 1.5); flat(ctx, [x + 1, y - 3.6, x + 1, y - h, x + 2.8, y - h, x + 4, y - 3.6], T.stoneD); inkPoly(ctx, [x - 3.4, y - h, x, y - h - 7, x + 3.4, y - h], T.gold, 1.3); for (let q = 8; q < h - 3; q += 6) seg(ctx, x - 1.8, y - q, x + 0.4, y - q, 1.3, T.vio, 'butt'); }
/** Wings either side of a sun, w wide. */
function wingedSun(ctx, x, y, w) { for (const s of [-1, 1]) for (const [k, c] of [[1, T.vio], [0.74, T.gold], [0.48, T.blue]]) { const l = w / 2 * k; inkPoly(ctx, [x, y - 5 * k, x + s * l * 0.6, y - 7 * k, x + s * l, y - 3 * k, x + s * l * 0.85, y + 3 * k, x + s * l * 0.4, y + 6 * k, x, y + 5 * k], c, 1.2); } disc(ctx, x, y, 7, T.gold, 1.6); disc(ctx, x - 1.6, y - 1.8, 2.6, T.goldL, 0); }
export const TOMB = {
  id: 'tomb', floor: T.sand, mouth: { frame: T.gold, leaf: T.vio, dark: T.lacq, flat: true },
  court(ctx, castle, rng) {
    const c = castle.courtyard; ctx.fillStyle = T.sand; ctx.fillRect(c.x - 70, c.y - 70, c.w + 140, c.h + 140);
    ctx.strokeStyle = 'rgba(110,80,35,0.38)'; ctx.lineWidth = 1; ctx.beginPath(); for (let y = c.y, j = 0; y < c.y + c.h; y += 28, j++) { ctx.moveTo(c.x, y); ctx.lineTo(c.x + c.w, y); for (let x = c.x + (j % 2) * 20; x < c.x + c.w; x += 40) { ctx.moveTo(x, y); ctx.lineTo(x, y + 28); } } ctx.stroke();
    for (let i = 0; i < 12; i++) { const p = blob(c.x + rng() * c.w, c.y + rng() * c.h, 14 + rng() * 22, 9, rng, 0.3, 0.45); flat(ctx, p, rng() < 0.5 ? '#ebd5a0' : '#d8bc81'); }
  },
  props(ctx, castle, rng) {
    const pool = (c, x, y) => { x -= 742; y -= 344; c.save(); c.translate(x, y); inkPoly(c, rectPts(714, 304, 56, 80), T.stoneL, 1.8); inkPoly(c, rectPts(720, 310, 44, 68), T.blue, 1.5); hatch(c, rectPts(720, 310, 44, 14), 2.4, 0.4, 1); c.strokeStyle = 'rgba(200,232,236,0.7)'; c.lineWidth = 1.1; c.beginPath(); for (const [a, b, l] of [[728, 340, 12], [744, 352, 14], [726, 366, 9], [748, 330, 9]]) { c.moveTo(a, b); c.lineTo(a + l, b); } c.stroke(); lotus(c, 732, 328, 6); lotus(c, 752, 366, 7); lotus(c, 751, 340, 5); c.restore(); };
    furnish(ctx, castle, [{ r: 28, h: 40, n: 1, at: [[742, 344]], draw: pool }, { r: 19, n: 5, at: [[782, 302], [783, 392], [700, 256], [520, 330], [522, 402]], draw: (c, x, y) => palm(c, x, y, 17, rng) },
      { r: 9, h: 24, n: 2, at: [[604, 454], [676, 454]], draw: (c, x, y) => obelisk(c, x, y + 20, 34) }, { r: 12, h: 12, n: 1, at: [[566, 476]], draw: (c, x, y) => { for (const [a, b] of [[-6, -6], [6, -3], [0, 4]]) jar(c, x + a, y + b); } }], rng);
  },
  inner(ctx, x, y, w, h) { ctx.fillStyle = T.face; ctx.fillRect(x, y, w, h); ctx.fillStyle = T.vio; ctx.fillRect(x, y + h - 4, w, 3); ctx.strokeStyle = 'rgba(23,17,10,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let u = x + 24; u < x + w; u += 34) { ctx.moveTo(u, y); ctx.lineTo(u, y + h - 4); } ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); },
  face(ctx, x, y, w, h, rng) { ctx.fillStyle = T.face; ctx.fillRect(x, y, w, h); ctx.fillStyle = T.stoneD; ctx.fillRect(x, y + 4, w, 8); glyphs(ctx, x + 6, y + 5, w - 8, rng); ctx.fillStyle = T.gold; ctx.fillRect(x, y + 1, w, 2.6); ctx.fillStyle = T.vio; ctx.fillRect(x, y + h - 3, w, 2.4); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); },
  stair(ctx, castle, s) { fanOf(ctx, castle, s, 6, (k, p) => { inkPoly(ctx, p, k === 0 ? T.gold : k % 2 ? T.stoneL : T.stone, 1.3); if (k > 1) hatch(ctx, p, 3.2, 0.05 + k * 0.012, 1); }); },
  wall(ctx, castle, r, rng) {
    ctx.fillStyle = T.stone; ctx.fillRect(r.x, r.y, r.w, r.h); const h = horizontal(r); stoneCourses(ctx, r.x, r.y, r.w, r.h, h, rng, { stoneL: '#f4e7c2', stoneD: '#e3d09f' }, 20.7, 38);
    // along the yard, a painted border that never breaks
    const L = h ? r.w : r.h, at = (u, v) => (h ? [r.x + u, r.side === 'N' ? r.y + r.h - v : r.y + v] : [r.side === 'W' ? r.x + r.w - v : r.x + v, r.y + u]);
    const past = (u) => { const [x, y] = at(u, -4); return isInCourtyardArea(castle, x, y, 0) && !(castle.courtyardRects || []).some((c) => c.ruin && x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h); };
    const inks = (u, v, a, b) => { const p = at(u, a), q = at(v, b); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])]; };
    runs(0, L, past, (u0, l) => { const u1 = Math.min(L, u0 + l); ctx.fillStyle = T.vio; ctx.fillRect(...inks(u0, u1, 1, 9)); ctx.fillStyle = T.gold; ctx.fillRect(...inks(u0, u1, 9, 11)); for (let u = u0 + 3; u < u1 - 8; u += 10) flat(ctx, [...at(u, 2), ...at(u + 8, 2), ...at(u + 4, 8)], T.goldL); seg(ctx, ...at(u0, 11), ...at(u1, 11), 1, INK, 'butt'); });
  },
  parapet(ctx, castle, r) { outerEdge(castle, r, 19, (x, y, nx, ny) => { const px = -ny, py = nx, p = []; const q = (a, b) => [x + nx * a + px * b, y + ny * a + py * b]; p.push(...q(-8, -7)); for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); p.push(...q(-1 + Math.sin(a) * 5, -Math.cos(a) * -7)); } p.push(...q(-8, 7)); inkPoly(ctx, p, T.stoneL, 1.5); hatch(ctx, clipX(p, x + 2, true), 1.8, 0.3, 1); disc(ctx, ...q(-3, 0), 2.1, T.gold, 0.8); }); },
  tower(ctx, castle, t) {
    // a papyrus column: bundled stems, a flower for a rim, the sun for a deck
    const d = drumPts(castle, t); shade(ctx, d); inkPoly(ctx, d, T.stoneD, 2.2); clipTo(ctx, d, () => { for (let x = t.x - t.r, i = 0; x < t.x + t.r; x += 7, i++) { ctx.fillStyle = i % 2 ? T.face : T.stone; ctx.fillRect(x, t.y, 7, t.r + 16); seg(ctx, x, t.y, x, t.y + t.r + 16, 0.9, INK, 'butt'); } }); hatch(ctx, clipX(d, t.x + 8, true), 2.1, 0.35, 1);
    const n = t.r < 34 ? 14 : 20, q = Math.min(1, t.r / 42); for (const [k, r0, r1, c] of [[0.5, t.r - 18, t.r + 4, T.vio], [0, t.r - 18, t.r + 1, T.stoneL]]) for (let i = 0; i < n; i++) { const a = (i + k) / n * TAU, w = 3.4 / n, p = (q, b) => [t.x + Math.cos(a + b) * q, t.y + Math.sin(a + b) * q]; inkPoly(ctx, [...p(r0, -w), ...p(r1 * 0.86, -w), ...p(r1, 0), ...p(r1 * 0.86, w), ...p(r0, w)], k ? c : i % 2 ? c : T.gold, 1.3); }
    disc(ctx, t.x, t.y, t.r - 9, T.stone, 1.8); ctx.strokeStyle = 'rgba(178,122,31,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; ctx.moveTo(t.x + Math.cos(a) * 14 * q, t.y + Math.sin(a) * 14 * q); ctx.lineTo(t.x + Math.cos(a) * 28 * q, t.y + Math.sin(a) * 28 * q); } ctx.stroke(); disc(ctx, t.x, t.y, 11 * q, T.goldL, 1.2); hatch(ctx, clipX(circlePts(t.x, t.y, t.r - 9), t.x + 12, true), 2.4, 0.2, 1);
  },
  gate(ctx, castle, g) {
    const gw = Math.min(54, g.w * 0.48), m = g.x + g.w / 2, gx = m - gw / 2; inkPoly(ctx, rectPts(g.x, g.y, g.w, g.h), T.stoneL, 2.4); stoneCourses(ctx, g.x + 2, g.y + 2, g.w - 4, g.h - 4, horizontal(g), mulberry32(g.x), { stoneL: '#fff7de', stoneD: T.stone }, 20, 30);
    const leafs = (y, h) => { for (const s of [0, 1]) { inkPoly(ctx, rectPts(gx + s * gw / 2, y, gw / 2, h), T.vio, 1.6); ctx.fillStyle = T.gold; ctx.fillRect(gx + s * gw / 2 + 2, y + 2, gw / 2 - 4, 1.8); ctx.fillRect(gx + s * gw / 2 + 2, y + h - 3.6, gw / 2 - 4, 1.8); } disc(ctx, m, y + h / 2, 4, T.gold, 1.2); };
    if (g.sealed) { // walled up on the day of the funeral, and the seal is still whole
      inkPoly(ctx, rectPts(g.x + 12, g.y - 3, g.w - 24, g.h + INNER_NORTH_FACE_H + 1), T.face, 2); stoneCourses(ctx, g.x + 13, g.y - 2, g.w - 26, g.h + INNER_NORTH_FACE_H - 1, true, () => 0.5, { stoneL: T.stoneD, stoneD: '#b99c60' }, 11, 17);
      for (const y of [g.y + 12, g.y + g.h - 16]) inkPoly(ctx, rectPts(g.x + 6, y, g.w - 12, 5), T.vio, 1.3); disc(ctx, m, g.y + g.h / 2, 13, T.gold, 1.8); const e = g.y + g.h / 2; inkPoly(ctx, [m - 9, e, m - 4, e - 5, m + 4, e - 5, m + 9, e, m + 4, e + 4, m - 4, e + 4], '#fff', 1.1); disc(ctx, m, e - 0.4, 3.2, T.vio, 0.8);
    } else if (g.side === 'S') { inkPoly(ctx, rectPts(gx - 5, g.y + g.h - 1, gw + 10, 17), T.lacq, 1.8); leafs(g.y + g.h + 1, 14); inkPoly(ctx, rectPts(gx - 7, g.y + g.h - 7, gw + 14, 7), T.gold, 1.6); wingedSun(ctx, m, g.y + g.h - 30, 54); }
    else if (g.side === 'N') { leafs(g.y + 2, 14); inkPoly(ctx, rectPts(gx - 5, g.y + 16, gw + 10, 5), T.gold, 1.5); wingedSun(ctx, m, g.y + 38, 60); }
    else { // the leaves and the winged sun of the others, turned with the wall
      for (const [a, b] of [[0.27, 0.5], [0.5, 0.73]]) { inkPoly(ctx, sideStrip(g, 2, 16, a, b), T.vio, 1.6); for (const u of [4, 13]) flat(ctx, sideStrip(g, u, u + 1.6, a + 0.02, b - 0.02), T.gold); } inkPoly(ctx, sideStrip(g, 16, 21, 0.23, 0.77), T.gold, 1.5); const o = g.side === 'W' ? g.x + 9 : g.x + g.w - 9; disc(ctx, o, g.y + g.h / 2, 4, T.gold, 1.2);
      turned(ctx, g.x + g.w / 2 + (g.side === 'W' ? 4 : -4), g.y + g.h / 2, g.side, () => wingedSun(ctx, 0, 0, Math.min(50, g.h * 0.52)));
    }
    if (g.hasTurrets) for (const [x, cy] of turretsOf(g)) { // pylons, wider at the foot where one sees it
      const across = horizontal(g), w = across ? 15 : 18, h = across ? 40 : 30, y = across ? g.y + g.h / 2 - 19 : cy - 17, f = g.side === 'S' ? g.y + g.h + 15 : y + h + 7;
      const d = [x - w - 2, y + h, x + w + 2, y + h, x + w + (g.side === 'S' ? 4 : 2), f, x - w - (g.side === 'S' ? 4 : 2), f]; inkPoly(ctx, d, T.stoneD, 2); hatch(ctx, clipX(d, x, true), 2.2, 0.35, 1); if (g.side === 'S') { inkPoly(ctx, rectPts(x - 3.4, y + h + 4, 6.8, f - y - h - 7), T.vio, 1.2); disc(ctx, x, y + h + 10, 2.4, T.gold, 0.8); }
      inkPoly(ctx, rectPts(x - w - 2, y, 2 * w + 4, h), T.gold, 2); inkPoly(ctx, rectPts(x - w + 1.5, y + 3.5, 2 * w - 3, h - 7), T.stoneL, 1.4); hatch(ctx, rectPts(x + 4, y + 3.5, w - 5, h - 7), 2.4, 0.22, 1); disc(ctx, x, y + h / 2, 7, T.vio, 1.3); disc(ctx, x, y + h / 2, 3.6, T.gold, 0.9);
    }
  },
  keep(ctx, castle) {
    const { x, y, w, h } = castle.keep; shade(ctx, rectPts(x, y, w, h), 9, 11); // a stepped pyramid: under it is the tomb
    const N = 5; for (let i = 0; i < N; i++) { const e = i * 9.4, sx = x + e, sy = y + e * 0.72, sw = w - e * 2, sh = h - e * 1.66 - 0, f = i ? 7 : 11; const top = rectPts(sx, sy, sw, sh - f); inkPoly(ctx, rectPts(sx, sy + sh - f, sw, f), i % 2 ? T.stoneD : T.face, 1.6); ctx.strokeStyle = 'rgba(23,17,10,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let u = sx + 12; u < sx + sw; u += 14) { ctx.moveTo(u, sy + sh - f); ctx.lineTo(u, sy + sh); } ctx.stroke(); inkPoly(ctx, top, i % 2 ? T.stoneL : T.stone, 1.8); hatch(ctx, rectPts(sx + sw - 8, sy, 8, sh - f), 2, 0.4, 1); }
    const m = x + w / 2; inkPoly(ctx, [m - 8, y + 50, m + 8, y + 50, m + 11, y + h - 18, m - 11, y + h - 18], T.stoneL, 1.5); for (let q = y + 53; q < y + h - 19; q += 3.6) seg(ctx, m - 9, q, m + 9, q, 0.9, INK, 'butt');
    const c = y + 37; for (const [p, k] of [[[m - 14, c - 11, m + 14, c - 11, m, c], T.goldL], [[m - 14, c - 11, m, c, m - 14, c + 11], T.gold], [[m + 14, c - 11, m + 14, c + 11, m, c], T.goldD], [[m - 14, c + 11, m, c, m + 14, c + 11], '#d99a28']]) inkPoly(ctx, p, k, 1.5);
    inkPoly(ctx, rectPts(m - 14, y + h - 20, 28, 20), T.stoneL, 1.8); inkPoly(ctx, rectPts(m - 16, y + h - 23, 32, 5), T.gold, 1.4); inkPoly(ctx, [m - 8, y + h, m - 6.6, y + h - 16, m + 6.6, y + h - 16, m + 8, y + h], T.lacq, 1.5); seg(ctx, m, y + h - 15, m, y + h, 1, T.gold, 'butt');
    for (const s of [-1, 1]) { const u = m + s * 36; inkPoly(ctx, [u - 5, y + h + 2, u - 6, y + h - 7, u - 4.6, y + h - 16, u + 4.6, y + h - 16, u + 6, y + h - 7, u + 5, y + h + 2], T.vio, 1.4); inkPoly(ctx, [u - 3, y + h - 7, u - 3, y + h - 14, u + 3, y + h - 14, u + 3, y + h - 7, u, y + h - 3], T.gold, 1); ctx.fillStyle = INK; ctx.fillRect(u - 2, y + h - 11, 1.4, 1.2); ctx.fillRect(u + 0.6, y + h - 11, 1.4, 1.2); }
  },
  horn(ctx, k) { // a round shrine under a golden point: the lamp in it has not gone out since the funeral
    const [cx, y, r, b] = hornBody(ctx, k, T.stoneD, (cx, y, r, b) => { for (let x = cx - r, i = 0; x < cx + r; x += 5.5, i++) { ctx.fillStyle = i % 2 ? T.face : T.stone; ctx.fillRect(x, y, 5.5, b - y + 2); seg(ctx, x, y, x, b, 0.8, INK, 'butt'); } ctx.fillStyle = T.vio; ctx.fillRect(cx - r, y + r + 1, r * 2, 4); ctx.fillStyle = T.gold; ctx.fillRect(cx - r, y + r + 5, r * 2, 1.8); });
    for (const [h, q, c] of [[0.5, r + 3, T.vio], [0, r + 1, T.stoneL]]) for (let i = 0; i < 14; i++) { const a = (i + h) / 14 * TAU, p = (e, f) => [cx + Math.cos(a + f) * e, y + Math.sin(a + f) * e]; inkPoly(ctx, [...p(8, -0.2), ...p(q * 0.84, -0.2), ...p(q, 0), ...p(q * 0.84, 0.2), ...p(8, 0.2)], h ? c : i % 2 ? c : T.gold, 1.1); }
    disc(ctx, cx, y, r - 7, T.stone, 1.5); for (const [p, c] of [[[cx - 10, y - 8, cx + 10, y - 8, cx, y - 1], T.goldL], [[cx - 10, y - 8, cx, y - 1, cx - 10, y + 7], T.gold], [[cx + 10, y - 8, cx + 10, y + 7, cx, y - 1], T.goldD], [[cx - 10, y + 7, cx, y - 1, cx + 10, y + 7], '#d99a28']]) inkPoly(ctx, p, c, 1.4);
    inkPoly(ctx, rectPts(cx - 8, b - 15, 16, 3.4), T.gold, 1.2); inkPoly(ctx, [cx - 6.4, b - 1, cx - 5.4, b - 12, cx + 5.4, b - 12, cx + 6.4, b - 1], T.lacq, 1.5);
  },
  flag(ctx, x, y, t) { const w = Math.sin(t * 3) * 2; y -= 4; beam(ctx, x, y, x, y - 34, 2.4, T.gold); disc(ctx, x, y - 37, 5, T.gold, 1.4); beam(ctx, x - 9, y - 30, x + 9, y - 30, 2, T.gold); inkPoly(ctx, [x - 8, y - 29, x + 8, y - 29, x + 7 + w, y - 10, x + w, y - 6, x - 7 + w, y - 10], AZ, 1.4, AZ_D); disc(ctx, x + w * 0.5, y - 20, 3, T.goldL, 1); },
};

// =================================================================== WALKING WOOD: nobody built it, it grew
const W = { bark: '#7a5f4b', barkL: '#987a60', barkD: '#4b382d', cut: '#dcb77e', cutL: '#ecd09c', cutD: '#a67f4e', moss: '#5f7d31', mossL: '#8dab4c', mossD: '#384a20', gold: '#ebb63a', goldL: '#ffe391', grass: '#9cab62', grassD: '#82934c', birch: '#f2ecde', berry: '#d03c34' };
function strand(ctx, x0, y0, x1, y1, w, c, wob, ph) {
  const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, A = [], B = [], C = [];
  for (let q = 0; q <= l + 0.1; q += 6) { const o = Math.sin(q * 0.032 + ph) * wob + Math.sin(q * 0.075 + ph * 2) * wob * 0.35, k = w / 2 * (1 + 0.16 * Math.sin(q * 0.05 + ph * 3)), P = (b) => [x0 + ux * q - uy * b, y0 + uy * q + ux * b]; A.push(...P(o - k)); B.unshift(...P(o + k)); C.push(P(o + k * 0.3)); }
  // (B was filled back to front in pairs)
  const b = []; for (let i = 0; i < B.length; i += 2) b.push(B[i], B[i + 1]);
  inkPoly(ctx, [...A, ...b], c, 1.5); ctx.strokeStyle = 'rgba(23,17,10,0.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); C.forEach((p, i) => { if (i % 6 < 4) (i % 6 ? ctx.lineTo(...p) : ctx.moveTo(...p)); }); ctx.stroke();
}
function mushroom(ctx, x, y, s, c = W.berry) { inkPoly(ctx, [x - 1.3 * s, y, x - 1 * s, y - 4 * s, x + 1 * s, y - 4 * s, x + 1.3 * s, y], W.birch, 0.9); inkPoly(ctx, [x - 4 * s, y - 3.4 * s, x - 2.6 * s, y - 6.6 * s, x, y - 7.6 * s, x + 2.6 * s, y - 6.6 * s, x + 4 * s, y - 3.4 * s], c, 1.1); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1.6 * s, y - 6 * s, 1.2 * s, 1.2 * s); ctx.fillRect(x + 1 * s, y - 5 * s, 1.1 * s, 1.1 * s); }
/** The end of a felled trunk that is still alive. */
function rings(ctx, x, y, r, c = W.cut) { inkPoly(ctx, circlePts(x, y, r, 36), c, 1.7); ctx.strokeStyle = W.cutD; ctx.lineWidth = 1.1; for (let q = r - 5, i = 0; q > 2; q -= 5, i++) { ctx.beginPath(); ctx.arc(x + i * 0.5, y - i * 0.35, q, 0.3 + i, i + TAU - 0.35); ctx.stroke(); } }
export const GROVE = {
  id: 'grove', floor: W.grass, mouth: { frame: W.moss, leaf: W.cut, dark: '#2b2018' },
  /** Fresh shoots on stretch `s`, which has been growing for `t` seconds (js/sim/castleRules.js). */
  shoots(ctx, castle, s, t, time) {
    const drum = s.takes?.tower && (castle.plan || castle).towers.find((q) => q.id === s.takes.tower), across = horizontal({ side: faceOf(s) }), L = across ? s.w : s.h, T = across ? s.h : s.w, at = [];
    if (drum) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4; at.push([drum.x + Math.cos(a) * drum.r * 0.66, drum.y + Math.sin(a) * drum.r * 0.6]); }
    else for (let i = 0, n = Math.max(2, Math.round(L / 34)); i < n; i++) { const u = (i + 0.5) / n * L, v = T * (i % 2 ? 0.7 : 0.4); at.push(across ? [s.x + u, s.y + v] : [s.x + v, s.y + u]); }
    at.sort((a, b) => a[1] - b[1]).forEach(([x, y], i) => {
      const k = Math.max(0, Math.min(1, t * 1.4 - (i * 3 % 5) * 0.25)), sway = Math.sin(time * 1.6 + i * 2.1) * 0.08;
      if (k > 0) for (const [e, l, c] of [[-2.45, 0.85, W.mossL], [-0.7, 0.85, W.mossL], [-1.57, 1.1, W.gold]]) leaf(ctx, x, y + 5, e + sway, 15 * l * k, 4.4 * k, c, 1.3);
    });
  },
  court(ctx, castle, rng) {
    const c = castle.courtyard; ctx.fillStyle = W.grass; ctx.fillRect(c.x - 70, c.y - 70, c.w + 140, c.h + 140);
    for (let i = 0; i < 20; i++) flat(ctx, blob(c.x + rng() * c.w, c.y + rng() * c.h, 18 + rng() * 28, 9, rng, 0.3, 0.6), rng() < 0.6 ? W.grassD : '#adbb73');
    ctx.strokeStyle = 'rgba(56,74,32,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 190; i++) { const x = c.x + rng() * c.w, y = c.y + rng() * c.h; ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 4); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 4); } ctx.stroke();
    for (let i = 0; i < 40; i++) { const x = c.x + 6 + rng() * (c.w - 12), y = c.y + 14 + rng() * (c.h - 20); leaf(ctx, x, y, rng() * TAU, 5.4, 1.9, rng() < 0.7 ? W.gold : '#d8662c', 0.8); }
  },
  props(ctx, castle, rng) {
    const pool = (c, px, py) => { inkPoly(c, blob(px, py, 32, 13, rng, 0.1, 0.8), '#b9b79c', 1.6); inkPoly(c, blob(px, py, 26, 13, rng, 0.08, 0.78), '#3f7f86', 1.5); c.strokeStyle = 'rgba(205,235,230,0.75)'; c.lineWidth = 1.2; for (const r of [8, 15]) { c.beginPath(); c.ellipse(px - 2, py, r, r * 0.6, 0, 0.4, 5.2); c.stroke(); } leaf(c, px + 8, py + 8, 0.3, 7, 2.4, W.gold); leaf(c, px - 16, py - 6, 2, 6, 2, W.mossL); };
    const fairies = (c, x, y) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; mushroom(c, x + Math.cos(a) * 21, y + Math.sin(a) * 16, 1 + (i % 3) * 0.15, i % 3 ? W.berry : '#e6d6b0'); } };
    const bush = (c, x, y, _, i) => { const r = [11, 9, 10][i % 3]; flat(c, circlePts(x + 5, y + 7, r, 14, 0.6), 'rgba(23,17,10,0.2)'); clump(c, x - r * 0.5, y + 2, r, W.moss, 1, 1.5); clump(c, x + r * 0.5, y - 2, r * 0.9, W.gold, 3, 1.5); };
    furnish(ctx, castle, [{ r: 35, h: 28, n: 1, at: [[744, 336]], draw: pool }, { r: 26, h: 22, n: 1, at: [[536, 420]], draw: fairies }, { r: 16, h: 12, n: 4, at: [[712, 252], [572, 470], [722, 470]], draw: bush }], rng);
  },
  inner(ctx, x, y, w, h, rng) { ctx.fillStyle = W.barkD; ctx.fillRect(x, y, w, h); for (let u = x; u < x + w - 3; u += 8 + rng() * 5) inkPoly(ctx, [u, y, u + 7, y, u + 9 + rng() * 3, y + h + 3, u - 2, y + h + 3], rng() < 0.5 ? W.bark : W.barkL, 1.1); },
  face(ctx, x, y, w, h, rng) {
    ctx.fillStyle = W.barkD; ctx.fillRect(x, y, w, h); for (let u = x; u < x + w - 4; ) { const d = 9 + rng() * 7, b = 1 + rng() * 3; inkPoly(ctx, [u, y, u + d, y, u + d - 1, y + h * 0.55, u + d + b, y + h + 1 + b, u - b, y + h + 1 + b, u + 1, y + h * 0.55], rng() < 0.5 ? W.bark : '#6b5240', 1.3); u += d; }
    for (let u = x + 5; u < x + w - 5; u += 15 + rng() * 20) { const l = 5 + rng() * 7; inkPoly(ctx, [u - 5, y - 1, u + 5, y - 1, u + 3, y + l * 0.6, u, y + l, u - 3, y + l * 0.5], rng() < 0.5 ? W.moss : W.mossL, 1); }
  },
  stair(ctx, castle, s, rng) { fanOf(ctx, castle, s, 6, (k, p, r1, r0, cx, cy, a0, a1) => { inkPoly(ctx, p, k % 2 ? W.cut : W.cutL, 1.5); if (k) { ctx.strokeStyle = W.moss; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(cx, cy, r1 - 2, a0 + rng() * 0.5, a0 + 0.7 + rng() * 0.6); ctx.stroke(); } }); },
  wall(ctx, castle, r, rng) {
    const h = horizontal(r), T0 = h ? r.h : r.w, L = h ? r.w : r.h; ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.fillStyle = W.barkD; ctx.fillRect(r.x, r.y, r.w, r.h);
    const at = (u, v) => (h ? [r.x + u, r.y + v] : [r.x + v, r.y + u]), n = 5, d = T0 / n;
    for (const i of [0, 4, 1, 3, 2]) strand(ctx, ...at(0, (i + 0.5) * d), ...at(L, (i + 0.5) * d), d * (i === 2 ? 1.35 : 1.2), i === 2 ? W.cutL : i % 2 ? '#c09a68' : W.barkL, 2.6, i * 1.9 + r.x);
    for (let u = 60; u < L - 60; u += 26 + rng() * 30) { const v = T0 * (rng() < 0.5 ? 0.12 : 0.88) + rng() * 4; inkPoly(ctx, blob(...at(u, v), 6 + rng() * 4, 8, rng, 0.25, 0.7), rng() < 0.5 ? W.moss : W.mossL, 1); }
    ctx.restore();
  },
  parapet(ctx, castle, r, rng) { outerEdge(castle, r, 13, (x, y, nx, ny, i) => { const a = Math.atan2(ny, nx); if (i % 2) for (const e of [-0.5, 0.5]) leaf(ctx, x + nx * 2, y + ny * 2, a + e, 11, 3, W.mossL, 1.1); clump(ctx, x - nx * 2, y - ny * 2, 7.4 + rng() * 1.6, i % 6 === 3 ? W.gold : i % 2 ? W.moss : W.mossL, i * 1.7, 1.4); if (i % 9 === 4) disc(ctx, x - nx * 1, y - ny * 1, 1.9, W.berry, 0.9); }); },
  tower(ctx, castle, t, rng, i) {
    // a hollow oak, cut long ago; its rings are the deck and it has put out leaves again
    const d = drumPts(castle, t); shade(ctx, d); inkPoly(ctx, d, W.bark, 2.2); clipTo(ctx, d, () => { for (let x = t.x - t.r; x < t.x + t.r; x += 8) inkPoly(ctx, [x, t.y, x + 7, t.y, x + 9, t.y + t.r + 16, x - 2, t.y + t.r + 16], rng() < 0.5 ? W.bark : '#6b5240', 1.2); }); hatch(ctx, clipX(d, t.x + 8, true), 2.1, 0.35, 1);
    for (const a of [0.5, 1.15, 1.9, 2.6]) { const x = t.x + Math.cos(a) * t.r, y = t.y + Math.sin(a) * t.r + 10; if (isInOuterFootprint(castle, x, y, 2)) continue; tusk(ctx, x - Math.cos(a) * 4, y - 6, x + Math.cos(a) * 8, y + 2, x + Math.cos(a) * 15, y + 4, 9, W.bark); }
    const rim = []; for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, q = t.r + (k % 2 ? -1.5 : 1.5) + rng() * 1.5; rim.push(t.x + Math.cos(a) * q, t.y + Math.sin(a) * q); } inkPoly(ctx, rim, W.barkL, 2.2); rings(ctx, t.x, t.y, t.r - 7);
    hatch(ctx, clipX(circlePts(t.x, t.y, t.r - 7), t.x + 13, true), 2.4, 0.18, 1);
    const ax = Math.sign(t.x - (castle.courtyard.x + castle.courtyard.w / 2)), ay = Math.sign(t.y - (castle.courtyard.y + castle.courtyard.h / 2)), a0 = Math.atan2(ay, ax);
    [[-1.5, 7], [-1.1, 9], [-0.62, 11], [-0.1, 13], [0.42, 11], [0.95, 9], [1.4, 7]].forEach(([e, r], k) => clump(ctx, t.x + Math.cos(a0 + e) * (t.r - 1), t.y + Math.sin(a0 + e) * (t.r - 1), r * Math.min(1, t.r / 40), k % 3 === i % 3 ? W.gold : k % 2 ? W.moss : W.mossL, k, 1.6));
  },
  gate(ctx, castle, g) {
    const rng = mulberry32(g.x), across = horizontal(g), gw = Math.min(56, g.w * 0.52), m = g.x + g.w / 2, gx = m - gw / 2, d = (across ? g.h : g.w) / 5; inkPoly(ctx, rectPts(g.x, g.y, g.w, g.h), W.barkD, 2.2);
    clipTo(ctx, rectPts(g.x, g.y, g.w, g.h), () => { for (const i of [0, 4, 1, 3, 2]) { const v = (i + 0.5) * d, c = i === 2 ? W.cutL : i % 2 ? '#c09a68' : W.barkL; across ? strand(ctx, g.x, g.y + v, g.x + g.w, g.y + v, d * 1.2, c, 2, i * 2 + 1) : strand(ctx, g.x + v, g.y, g.x + v, g.y + g.h, d * 1.2, c, 2, i * 2 + 1); } });
    const doors = (y, h) => { inkPoly(ctx, [gx - 2, y + h, gx - 1, y + 3, gx + 5, y, gx + gw - 5, y, gx + gw + 1, y + 3, gx + gw + 2, y + h], W.barkD, 1.8); for (let u = gx + 3, i = 0; u < gx + gw - 1; u += 6.4, i++) beam(ctx, u + rng() * 2, y + 2, u + rng() * 2, y + h - 1, 3, i % 2 ? W.birch : W.cut); seg(ctx, m, y, m, y + h, 1.6, INK, 'butt'); leaf(ctx, m - 8, y + h * 0.5, 0, 16, 5, W.gold, 1.4); };
    if (g.side === 'S') { doors(g.y + g.h, 16); for (let u = gx - 4; u <= gx + gw + 4; u += 9) clump(ctx, u, g.y + g.h - 3 - Math.sin((u - gx) / gw * Math.PI) * 5, 6.4, Math.round(u) % 2 ? W.moss : W.mossL, u, 1.3); }
    else if (g.side === 'N') { doors(g.y - 2, 15); for (let u = gx - 4; u <= gx + gw + 4; u += 9) clump(ctx, u, g.y + 15, 5.6, Math.round(u) % 2 ? W.moss : W.gold, u, 1.3); }
    else { const k = g.side === 'W' ? 1 : -1, o = g.side === 'W' ? g.x : g.x + g.w, y0 = g.y + g.h * 0.26, y1 = g.y + g.h * 0.74; inkPoly(ctx, sideStrip(g, -2, 14, 0.24, 0.76), W.barkD, 1.8); for (let y = y0, i = 0; y < y1; y += 6.4, i++) beam(ctx, o - k, y + rng() * 2, o + k * 12, y + rng() * 2, 3, i % 2 ? W.birch : W.cut); leaf(ctx, o + k * 6, g.y + g.h / 2 - 8, Math.PI / 2, 16, 5, W.gold, 1.4); for (let y = y0 - 3; y <= y1 + 3; y += 9) clump(ctx, o + k * 16, y, 5.6, Math.round(y) % 2 ? W.moss : W.gold, y, 1.3); }
    if (g.hasTurrets) for (const [tx, ty, s] of turretsOf(g)) { // two old birches keep the gate
      const x = tx + (across ? s * 2 : 0), y = across ? ty - (g.side === 'S' ? 4 : 2) : ty - 6, l = g.side === 'S' ? g.y + g.h + 18 - y : 24; inkPoly(ctx, [x - 7, y, x + 7, y, x + 8, y + l - 12, x + 14, y + l, x + 4, y + l - 4, x - 4, y + l - 3, x - 14, y + l, x - 8, y + l - 12], W.birch, 1.8); for (let q = 16, i = 0; q < l - 6; q += 7.4, i++) { const a = [-3, 2, -2, 3, -4][i % 5], b = [3, 4, 3.4, 3, 3][i % 5]; seg(ctx, x + a - b, y + q, x + a + b, y + q + 0.6, 1.6, INK, 'butt'); }
      clump(ctx, x + 3 * s, y + 5, 15, W.moss, 1); clump(ctx, x - 6, y - 8, 14, W.gold, 2); clump(ctx, x + 7, y - 9, 13, W.goldL, 4); clump(ctx, x, y - 17, 10, W.gold, 5); }
  },
  keep(ctx, castle, rng) {
    // the oak everything else sprang from
    const { x, y, w, h } = castle.keep, m = x + w / 2, fy = y + h - 24; shade(ctx, circlePts(m, y + h / 2, w / 2 + 6, 28, 0.86), 9, 12);
    inkPoly(ctx, [x + 8, fy - 14, x + w - 8, fy - 14, x + w - 6, fy + 12, x + w + 5, y + h + 3, x + w - 16, y + h, x + w - 30, y + h + 4, m + 13, y + h, m - 13, y + h, x + 30, y + h + 4, x + 16, y + h, x - 5, y + h + 3, x + 6, fy + 12], W.bark, 2.2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); for (const u of [14, 24, 34, 74, 84, 95]) { ctx.moveTo(x + u, fy - 4); ctx.quadraticCurveTo(x + u + 3, fy + 10, x + u - 1, y + h - 3); } ctx.stroke(); hatch(ctx, [m + 14, fy - 10, x + w - 7, fy - 10, x + w - 6, y + h, m + 14, y + h], 2.2, 0.35, 1);
    const p = [m - 11, y + h]; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; p.push(m + Math.cos(a) * 11, y + h - 10 + Math.sin(a) * 13); } p.push(m + 11, y + h); inkPoly(ctx, p, '#f0b04a', 2.6); inkPoly(ctx, [m - 11, y + h, m - 10.4, y + h - 14, m - 2, y + h - 11, m - 2, y + h + 1], W.cutD, 1.3); inkPoly(ctx, [m + 11, y + h, m + 10.4, y + h - 14, m + 2, y + h - 11, m + 2, y + h + 1], W.cutD, 1.3);
    for (const [u, v] of [[25, 8], [83, 8]]) { disc(ctx, x + u, fy + v, 4, '#f0b04a', 1.6); }
    const cl = [[8, 54, 17, W.mossD], [100, 54, 17, W.mossD], [32, 60, 17, W.moss], [78, 60, 17, W.moss], [54, 59, 15, W.mossD], [6, 30, 18, W.moss], [102, 30, 18, W.moss], [20, 11, 17, W.mossL], [88, 11, 17, W.mossL], [54, 5, 17, W.moss], [30, 40, 20, W.mossL], [78, 41, 20, W.gold], [54, 24, 21, W.mossL], [36, 22, 16, W.gold], [74, 21, 16, W.mossL], [53, 45, 17, W.gold], [54, 30, 12, W.goldL]];
    cl.forEach(([u, v, r, c], i) => clump(ctx, x + u, y + v, r, c, i * 1.3, 1.7)); hatch(ctx, circlePts(x + 92, y + 42, 22, 20, 0.9), 2.4, 0.22, 1);
  },
  horn(ctx, k, rng) { // the tallest tree of the wood, hollow, with a light in its crown
    const [cx, y, r, b] = hornBody(ctx, k, W.bark, (cx, y, r, b) => { ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.beginPath(); for (let x = cx - r + 5; x < cx + r; x += 6) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, (y + b) / 2, x - 1, b); } ctx.stroke(); });
    for (const s of [-1, 1]) tusk(ctx, cx + s * (r - 4), b - 9, cx + s * (r + 5), b - 2, cx + s * (r + 11), b + 1, 8, W.bark);
    for (const [u, v, q, c] of [[-15, 8, 10, W.mossD], [15, 8, 10, W.mossD], [0, 13, 11, W.moss], [-17, -5, 11, W.moss], [17, -5, 11, W.mossL], [-9, -15, 11, W.mossL], [9, -15, 11, W.gold], [-8, 3, 11, W.gold], [9, 3, 11, W.mossL], [0, -6, 12, W.gold]]) clump(ctx, cx + u, y + v, q, c, u + v, 1.5);
    disc(ctx, cx, y - 5, 5.4, W.goldL, 1.4); inkPoly(ctx, [cx - 6, b - 1, cx - 6, b - 9, cx - 3, b - 14, cx + 3, b - 14, cx + 6, b - 9, cx + 6, b - 1], '#f0b04a', 2);
  },
  flag(ctx, x, y, t) { const w = Math.sin(t * 4) * 3; beam(ctx, x, y - 2, x, y - 32, 2.6, W.birch); inkPoly(ctx, [x + 1, y - 30, x + 9, y - 35 + w * 0.5, x + 20, y - 32 + w, x + 32, y - 22 - w, x + 19, y - 16 + w * 0.4, x + 8, y - 15, x + 1, y - 20], AZ, 1.5, AZ_D); seg(ctx, x + 1, y - 25, x + 25, y - 23 - w * 0.5, 1.4, W.goldL); leaf(ctx, x, y - 31, -1.57, 9, 2.8, W.gold, 1.1); },
};

// =================================================================== the whole picture
/** As bakeWoodcutBase, in a style. `castle` may have lost towers and walls (js/wholeCastle.js); what lies there is js/ruinArt.js's. */
export function bakeStyled(castle, S, scale = 2) {
  const off = { x: -900, y: -900 }, land = { ...castle, towers: [], stairs: [], ramparts: [], segments: [], keep: { ...castle.keep, ...off } };
  const cv = bakeWoodcutBase(land, scale), ctx = cv.getContext('2d'), rng = mulberry32(castle.seed + 11);
  ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.lineJoin = 'round';
  const yards = getCourtyardRects(castle), plan = castle.plan || castle;
  ctx.save(); ctx.beginPath(); for (const c of yards) ctx.rect(c.x, c.y, c.w, c.h); ctx.clip(); S.court(ctx, castle, rng); ctx.restore();
  for (const c of yards.filter((r) => !r.ruin)) runs(c.x, c.x + c.w, (x) => !isInCourtyardArea(castle, x, c.y - 2, 0), (x, w) => S.inner(ctx, x, c.y, w, INNER_NORTH_FACE_H, rng));
  for (const s of castle.stairs) S.stair(ctx, castle, s, rng);
  for (const o of getOuterRects(castle).filter((r) => !r.yard)) runs(o.x, o.x + o.w, (x) => !isInOuterFootprint(castle, x, o.y + o.h + 2, 0), (x, w) => S.face(ctx, x, o.y + o.h, w, WALL_FACE_H, rng));
  const walls = castle.ramparts.filter((r) => r.w > 0);
  for (const r of walls) S.wall(ctx, castle, r, rng);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'square'; ctx.beginPath();
  for (const r of walls) for (const [x0, y0, x1, y1, nx, ny] of [[r.x, r.y, r.x + r.w, r.y, 0, -1], [r.x, r.y + r.h, r.x + r.w, r.y + r.h, 0, 1], [r.x, r.y, r.x, r.y + r.h, -1, 0], [r.x + r.w, r.y, r.x + r.w, r.y + r.h, 1, 0]]) { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; runs(0, l, (q) => { const x = x0 + ux * q + nx * 3, y = y0 + uy * q + ny * 3; return !isInOuterFootprint(castle, x, y, 0) || isInCourtyardArea(castle, x, y, 0); }, (q, d) => { ctx.moveTo(x0 + ux * q, y0 + uy * q); ctx.lineTo(x0 + ux * Math.min(l, q + d), y0 + uy * Math.min(l, q + d)); }); }
  ctx.stroke(); ctx.lineCap = 'butt';
  for (const r of walls) S.parapet(ctx, castle, r, rng);
  for (const t of castle.towers) S.tower(ctx, castle, t, rng, plan.towers.findIndex((q) => q.id === t.id));
  for (const g of castle.segments) if (isGate(g)) { S.gate(ctx, castle, g); if (!g.sealed) gateMouth(ctx, g, S.mouth); }
  S.props(ctx, castle, rng); S.keep(ctx, castle, rng);
  return cv;
}

/** Is this place on a wall-walk clear, r round it: no tower, gate or stair-head over it, and not across the end of the wall? */
const inSight = (castle, x, y, r) => !castle.towers.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r) && !castle.segments.some((g) => isGate(g) && x > g.x - r && x < g.x + g.w + r && y > g.y - r && y < g.y + g.h + r);

// =================================================================== THE UNDEAD: a castle that is one great grave
const U = { stone: '#8388a0', stoneL: '#999eb5', stoneD: '#676b84', face: '#454960', slate: '#3f4a6b', slateL: '#556187', slateD: '#2c3450', bone: '#e9e2cc', boneD: '#c4bb9d', iron: '#33353f', ghost: '#86efd0', ghostL: '#d8fff0', dark: '#161b2b', earth: '#7c7b62', earthD: '#66654f', earthL: '#8d8c71', gold: '#d9a83a' };
/** A gravestone, upright: (x, y) is the middle of its foot. k: 0 round, 1 pointed, 2 broken, 3 a cross. */
function grave(ctx, x, y, w, h, k, c = U.stoneL) {
  const p = k === 3 ? [x - w * 0.17, y, x - w * 0.17, y - h * 0.5, x - w / 2, y - h * 0.5, x - w / 2, y - h * 0.76, x - w * 0.17, y - h * 0.76, x - w * 0.17, y - h, x + w * 0.17, y - h, x + w * 0.17, y - h * 0.76, x + w / 2, y - h * 0.76, x + w / 2, y - h * 0.5, x + w * 0.17, y - h * 0.5, x + w * 0.17, y]
    : k === 2 ? [x - w / 2, y, x - w / 2, y - h * 0.72, x - w * 0.12, y - h * 0.5, x + w * 0.12, y - h * 0.66, x + w / 2, y - h * 0.4, x + w / 2, y]
      : k === 1 ? [x - w / 2, y, x - w / 2, y - h * 0.62, x, y - h * 1.06, x + w / 2, y - h * 0.62, x + w / 2, y]
        : [x - w / 2, y, x - w / 2, y - h * 0.66, x - w * 0.33, y - h * 0.92, x, y - h, x + w * 0.33, y - h * 0.92, x + w / 2, y - h * 0.66, x + w / 2, y];
  inkPoly(ctx, p, c, 1.4); if (k !== 3) hatch(ctx, clipX(p, x + w * 0.12, true), 1.8, 0.35, 1);
  if (k < 2 && w > 9) { seg(ctx, x - w * 0.22, y - h * 0.5, x + w * 0.22, y - h * 0.5, 1, INK, 'butt'); seg(ctx, x - w * 0.22, y - h * 0.3, x + w * 0.14, y - h * 0.3, 1, INK, 'butt'); }
}
/** The lid of a coffin let into the floor, along (across: false: up and down). */
function lid(ctx, x, y, l, w, across, c) {
  const q = (a, b) => (across ? [x + a * l, y + b * w] : [x + b * w, y + a * l]), p = [...q(-0.5, -0.28), ...q(-0.2, -0.5), ...q(0.5, -0.3), ...q(0.5, 0.3), ...q(-0.2, 0.5), ...q(-0.5, 0.28)];
  inkPoly(ctx, p, c, 1.2); seg(ctx, ...q(-0.38, 0), ...q(0.38, 0), 1.1, 'rgba(23,17,10,0.55)', 'butt'); seg(ctx, ...q(-0.16, -0.24), ...q(-0.16, 0.24), 1.1, 'rgba(23,17,10,0.55)', 'butt');
}
/** A light with nobody to light it. */
function ghostlight(ctx, x, y, s) {
  ctx.save(); ctx.globalAlpha = 0.28; disc(ctx, x, y - 3 * s, 9 * s, U.ghost, 0); ctx.restore();
  inkPoly(ctx, [x - 4 * s, y + s, x - 4.6 * s, y - 4 * s, x - 1.6 * s, y - 3 * s, x, y - 11 * s, x + 2 * s, y - 4 * s, x + 4.6 * s, y - 6 * s, x + 4 * s, y + s, x, y + 3 * s], U.ghost, 1.3); flat(ctx, [x - 1.8 * s, y + s, x - 1.6 * s, y - 2 * s, x + 0.2 * s, y - 6 * s, x + 2 * s, y - s, x + 1.4 * s, y + 1.4 * s], U.ghostL);
}
/** One who stands and waits, in stone: a hood, a robe, both hands on a sword. (x, y): the middle of his foot. */
function watcher(ctx, x, y, h) {
  const w = h * 0.34; flat(ctx, circlePts(x + 4, y + 2, w * 1.05, 14, 0.4), 'rgba(23,17,10,0.25)');
  inkPoly(ctx, rectPts(x - w - 1, y - 4, w * 2 + 2, 7), U.stoneD, 1.5);
  const p = [x - w, y - 3, x - w * 0.92, y - h * 0.62, x - w * 0.52, y - h * 0.8, x, y - h, x + w * 0.52, y - h * 0.8, x + w * 0.92, y - h * 0.62, x + w, y - 3]; inkPoly(ctx, p, U.stoneL, 1.8); hatch(ctx, clipX(p, x + w * 0.2, true), 2, 0.4, 1);
  inkPoly(ctx, [x - w * 0.42, y - h * 0.62, x - w * 0.36, y - h * 0.79, x, y - h * 0.9, x + w * 0.36, y - h * 0.79, x + w * 0.42, y - h * 0.62, x, y - h * 0.53], U.dark, 1.3); ctx.fillStyle = U.ghost; ctx.fillRect(x - w * 0.24, y - h * 0.71, 2.4, 2); ctx.fillRect(x + w * 0.24 - 2.4, y - h * 0.71, 2.4, 2);
  beam(ctx, x, y - h * 0.42, x, y - 4, 2, U.bone); beam(ctx, x - w * 0.36, y - h * 0.4, x + w * 0.36, y - h * 0.4, 1.8, U.gold);
}
/** The Late King's sign: a skull that still wears its crown. */
function lateSign(ctx, x, y, s) { skull(ctx, x, y, s, U.bone); inkPoly(ctx, [x - 4.6 * s, y - 4 * s, x - 5.2 * s, y - 9.4 * s, x - 2.4 * s, y - 6.8 * s, x, y - 10.4 * s, x + 2.4 * s, y - 6.8 * s, x + 5.2 * s, y - 9.4 * s, x + 4.6 * s, y - 4 * s], U.gold, 1.5); }
export const BARROW = {
  id: 'undead', floor: U.earth, mouth: { frame: U.stoneD, leaf: U.iron, dark: U.dark },
  court(ctx, castle, rng) {
    const c = castle.courtyard; ctx.fillStyle = U.earth; ctx.fillRect(c.x - 70, c.y - 70, c.w + 140, c.h + 140);
    for (let i = 0; i < 16; i++) flat(ctx, blob(c.x + rng() * c.w, c.y + rng() * c.h, 20 + rng() * 30, 9, rng, 0.3, 0.6), rng() < 0.5 ? U.earthD : U.earthL);
    ctx.strokeStyle = 'rgba(40,40,28,0.42)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 110; i++) { const x = c.x + rng() * c.w, y = c.y + rng() * c.h; ctx.moveTo(x - 2.4, y - 3); ctx.lineTo(x, y); ctx.lineTo(x + 1.6, y - 4); } ctx.stroke();
  },
  props(ctx, castle, rng) {
    const plot = (c, x, y, _, i) => { flat(c, blob(x, y + 9, 10, 9, rng, 0.12, 0.9), '#5f5c45'); hatch(c, circlePts(x, y + 9, 9, 12, 0.9), 3, 0.2, 1); grave(c, x, y + 2, 13, 17, [0, 1, 3, 2, 0, 3, 1, 0][i % 8]); };
    const open = (c, x, y) => { inkPoly(c, blob(x + 19, y + 2, 11, 9, rng, 0.2, 1.3), '#5a563f', 1.4); hatch(c, circlePts(x + 20, y + 4, 9, 12, 1.2), 2.4, 0.3, 1); inkPoly(c, rectPts(x - 11, y - 15, 21, 34), '#2a2a20', 1.8); inkPoly(c, rectPts(x - 7, y - 11, 13, 26), U.dark, 0.8); grave(c, x - 0.5, y - 15, 16, 19, 1); beam(c, x + 15, y + 12, x + 26, y - 12, 2, '#6f5a3e'); inkPoly(c, [x + 12, y + 9, x + 18, y + 12, x + 15, y + 20, x + 10, y + 16], U.iron, 1.2); };
    const tree = (c, x, y) => { flat(c, circlePts(x + 7, y + 20, 15, 14, 0.4), 'rgba(23,17,10,0.22)'); const T1 = '#4a4650', b = (a, d, e, f, w) => beam(c, x + a, y + d, x + e, y + f, w, T1); b(0, -4, -13, -16, 3); b(0, -6, 12, -20, 3.4); b(-7, -11, -18, -9, 2); b(-10, -14, -9, -25, 2); b(7, -15, 18, -13, 2); b(9, -17, 7, -28, 2); tusk(c, x, y + 20, x - 2, y + 4, x + 1, y - 12, 12, T1); seg(c, x - 6, y + 20, x + 7, y + 20, 3, T1); };
    furnish(ctx, castle, [{ r: 22, h: 22, n: 1, at: [[738, 414]], draw: tree }, { r: 24, h: 26, n: 1, at: [[528, 440]], draw: open }, { r: 12, h: 18, n: 9, at: [[508, 318], [536, 318], [508, 362], [536, 362], [736, 292], [764, 292], [736, 338], [764, 338]], draw: plot }, { r: 8, h: 10, n: 2, at: [[604, 462], [676, 462]], draw: (c, x, y) => { inkPoly(c, rectPts(x - 5, y, 10, 8), U.stoneD, 1.4); ghostlight(c, x, y - 1, 1); } }], rng);
  },
  bones(ctx, x, y, w, h, s, step) { // shelves of them
    ctx.fillStyle = U.face; ctx.fillRect(x, y, w, h); for (let u = x + step * 0.6, i = 0; u < x + w - step * 0.4; u += step, i++) skull(ctx, u, y + h * 0.56, s, i % 3 ? U.bone : U.boneD);
    ctx.fillStyle = U.stoneD; ctx.fillRect(x, y, w, 2); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  },
  inner(ctx, x, y, w, h) { BARROW.bones(ctx, x, y, w, h, 0.95, 21); },
  face(ctx, x, y, w, h) { BARROW.bones(ctx, x, y, w, h, 1.35, 12.6); },
  stair(ctx, castle, s) { fanOf(ctx, castle, s, 6, (k, p) => { inkPoly(ctx, p, k === 0 ? U.stoneL : k % 2 ? U.stoneD : U.stone, 1.3); if (k > 1) hatch(ctx, p, 3.2, 0.05 + k * 0.014, 1); }); },
  wall(ctx, castle, r, rng) {
    const h = horizontal(r), L = h ? r.w : r.h, M = h ? r.h : r.w; ctx.fillStyle = U.stone; ctx.fillRect(r.x, r.y, r.w, r.h); stoneCourses(ctx, r.x, r.y, r.w, r.h, h, rng, { stoneL: '#8c91a8', stoneD: '#777c94' }, 20.7, 34);
    for (let u = 30; u < L - 28;) { const x = h ? r.x + u : r.x + M * 0.5, y = h ? r.y + M * 0.5 : r.y + u, end = !h && L > 200 && (u < M + 10 || u > L - M - 10); if (end || !inSight(castle, x, y, 23)) { u += 6; continue; } lid(ctx, x, y, 40, 21, h, U.stoneL); u += 100 + rng() * 26; }
  },
  parapet(ctx, castle, r) { outerEdge(castle, r, 15.5, (x, y, nx, ny, i) => grave(ctx, x - nx * 5, y + (ny < 0 ? 9 : ny > 0 ? 3 : 7), 12.4, 15 + (i * 7 % 4), [0, 0, 1, 0, 2, 0, 3, 1, 0][(i * 5 + (nx ? 3 : 0)) % 9], (i * 3) % 4 ? U.stoneL : '#a9aec2')); },
  tower(ctx, castle, t, rng, i) {
    // a round tomb: niches with a light in them, stones round the edge, and a grating over what is below
    const d = drumPts(castle, t), n = t.r < 34 ? 10 : 13; shade(ctx, d); inkPoly(ctx, d, U.face, 2.2); clipTo(ctx, d, () => { for (let x = t.x - t.r + 7; x < t.x + t.r; x += 13) { const y = t.y + Math.sqrt(Math.max(0, t.r ** 2 - (x - t.x) ** 2)) + 3; inkPoly(ctx, [x - 3, y + 10, x - 3, y + 3, x, y - 1, x + 3, y + 3, x + 3, y + 10], U.ghost, 1.1); } }); hatch(ctx, clipX(d, t.x + 8, true), 2.1, 0.35, 1);
    const at = []; for (let k = 0; k < n; k++) at.push(k / n * TAU + 0.12); at.sort((a, b) => Math.sin(a) - Math.sin(b)); const row = (s) => at.forEach((a, k) => { if ((Math.sin(a) > 0.02 ? 1 : -1) === s) grave(ctx, t.x + Math.cos(a) * (t.r - 5), t.y + Math.sin(a) * (t.r - 5) + (s > 0 ? 7 : 5), t.r < 34 ? 9 : 12, (t.r < 34 ? 13 : 16) * (s > 0 ? 0.72 : 1), [0, 1, 0, 3, 0, 2][(k + i) % 6], k % 3 ? U.stoneL : '#a9aec2'); });
    disc(ctx, t.x, t.y, t.r - 1, U.stoneD, 2); row(-1); disc(ctx, t.x, t.y, t.r - 8, U.stone, 1.8); ctx.strokeStyle = 'rgba(23,17,10,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ctx.moveTo(t.x + Math.cos(a) * t.r * 0.42, t.y + Math.sin(a) * t.r * 0.42); ctx.lineTo(t.x + Math.cos(a) * (t.r - 9), t.y + Math.sin(a) * (t.r - 9)); } ctx.stroke();
    const g = t.r * 0.3; disc(ctx, t.x, t.y, g + 3, U.iron, 1.5); disc(ctx, t.x, t.y, g, '#4fae98', 1); for (let q = -g + 4; q < g; q += 4.6) { const w = Math.sqrt(g * g - q * q); seg(ctx, t.x + q, t.y - w, t.x + q, t.y + w, 1.6, U.iron, 'butt'); } seg(ctx, t.x - g, t.y, t.x + g, t.y, 1.8, U.iron, 'butt'); hatch(ctx, clipX(circlePts(t.x, t.y, t.r - 9), t.x + 12, true), 2.4, 0.2, 1); row(1);
  },
  gate(ctx, castle, g) {
    const across = horizontal(g), gw = Math.min(56, g.w * 0.52), m = g.x + g.w / 2, gx = m - gw / 2; inkPoly(ctx, rectPts(g.x, g.y, g.w, g.h), U.stone, 2.4); stoneCourses(ctx, g.x + 2, g.y + 2, g.w - 4, g.h - 4, across, mulberry32(g.x), { stoneL: U.stoneL, stoneD: U.stoneD }, 18, 26);
    const bars = (y, h) => { inkPoly(ctx, rectPts(gx - 4, y - 1, gw + 8, h + 2), U.dark, 1.8); ctx.save(); ctx.globalAlpha = 0.45; flat(ctx, rectPts(gx + 5, y + h * 0.5, gw - 10, h * 0.5), U.ghost); ctx.restore(); for (let u = gx + 1; u <= gx + gw; u += 6.7) { seg(ctx, u, y + 1, u, y + h, 2.6, '#8b90a2', 'butt'); } seg(ctx, gx - 2, y + h * 0.36, gx + gw + 2, y + h * 0.36, 2, '#8b90a2', 'butt'); };
    if (g.side === 'S') { bars(g.y + g.h, 16); inkPoly(ctx, [gx - 9, g.y + g.h + 1, m, g.y + g.h - 13, gx + gw + 9, g.y + g.h + 1], U.stoneL, 1.8); lateSign(ctx, m, g.y + g.h - 26, 2.9); }
    else if (g.side === 'N') { bars(g.y + 1, 14); inkPoly(ctx, rectPts(gx - 6, g.y + 14, gw + 12, 4.6), U.stoneL, 1.5); lateSign(ctx, m, g.y + 44, 2.6); }
    else { const k = g.side === 'W' ? 1 : -1, o = g.side === 'W' ? g.x : g.x + g.w; inkPoly(ctx, sideStrip(g, -1, 14, 0.25, 0.75), U.dark, 1.8); ctx.save(); ctx.globalAlpha = 0.45; flat(ctx, sideStrip(g, -1, 6, 0.3, 0.7), U.ghost); ctx.restore(); for (let y = g.y + g.h * 0.28; y < g.y + g.h * 0.74; y += 6.7) seg(ctx, o, y, o + k * 13, y, 2.6, '#8b90a2', 'butt'); inkPoly(ctx, sideStrip(g, 14, 18.6, 0.22, 0.78), U.stoneL, 1.5); lateSign(ctx, g.x + g.w / 2 + k * 6, g.y + g.h / 2 + 8, 2.2); }
    if (g.hasTurrets) for (const [x, y] of turretsOf(g)) watcher(ctx, x, across ? g.y + g.h + (g.side === 'S' ? 14 : -4) : y + 15, across && g.side === 'S' ? 58 : 42);
  },
  spire(ctx, x, y, h) { inkPoly(ctx, rectPts(x - 6, y - h * 0.5, 12, h * 0.5), U.stoneL, 1.6); hatch(ctx, rectPts(x + 1, y - h * 0.5, 5, h * 0.5), 2, 0.4, 1); const p = [x - 8, y - h * 0.48, x, y - h * 1.25, x + 8, y - h * 0.48]; inkPoly(ctx, p, U.slateL, 1.7); hatch(ctx, clipX(p, x, true), 2, 0.5, 1); disc(ctx, x, y - h * 1.27, 2.2, U.bone, 1.1); },
  keep(ctx, castle) {
    const { x, y, w, h } = castle.keep, m = x + w / 2, rd = y + h * 0.3, ev = y + h - 24; shade(ctx, rectPts(x, y, w, h), 9, 11); // a chapel over the vault where they laid the king
    BARROW.spire(ctx, x + 5, y + 14, 30); BARROW.spire(ctx, x + w - 5, y + 14, 30);
    inkPoly(ctx, rectPts(x + 3, ev - 3, w - 6, 27), U.stone, 2); for (let u = x + 14; u < x + w - 6; u += 13) if (Math.abs(u - m) > 24) inkPoly(ctx, [u - 3, y + h - 3, u - 3, ev + 9, u, ev + 4, u + 3, ev + 9, u + 3, y + h - 3], U.ghost, 1.2);
    const back = [x + 9, y + 2, x + w - 9, y + 2, x + w - 1, rd, x + 1, rd], front = [x + 1, rd, x + w - 1, rd, x + w + 2, ev, x - 2, ev]; inkPoly(ctx, back, U.slateD, 2); inkPoly(ctx, front, U.slate, 2);
    clipTo(ctx, front, () => { ctx.strokeStyle = 'rgba(12,16,30,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); for (let q = rd + 8, j = 0; q < ev; q += 8, j++) { ctx.moveTo(x - 4, q); ctx.lineTo(x + w + 4, q); for (let u = x + (j % 2) * 5; u < x + w; u += 10) { ctx.moveTo(u, q - 8); ctx.lineTo(u, q); } } ctx.stroke(); }); hatch(ctx, clipX(front, x + w * 0.72, true), 2.4, 0.35, 1);
    beam(ctx, x + 1, rd, x + w - 1, rd, 3.6, U.bone); for (let u = x + 9; u < x + w - 4; u += 11) disc(ctx, u, rd, 3.4, U.bone, 1.2); // a spine for a ridge
    const p = [m - 23, y + h + 2, m - 23, ev - 6, m, ev - 38, m + 23, ev - 6, m + 23, y + h + 2]; inkPoly(ctx, p, U.stoneL, 2); hatch(ctx, clipX(p, m + 12, true), 2.2, 0.35, 1); beam(ctx, m - 25, ev - 4, m, ev - 39, 2.6, U.stoneD); beam(ctx, m + 25, ev - 4, m, ev - 39, 2.6, U.stoneD);
    disc(ctx, m, ev - 11, 8.6, U.dark, 1.6); disc(ctx, m, ev - 11, 6.6, U.ghost, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; seg(ctx, m, ev - 11, m + Math.cos(a) * 7, ev - 11 + Math.sin(a) * 7, 1.3, U.dark, 'butt'); }
    inkPoly(ctx, [m - 9, y + h + 2, m - 9, y + h - 13, m, y + h - 21, m + 9, y + h - 13, m + 9, y + h + 2], U.dark, 1.8); flat(ctx, [m - 5, y + h + 1, m - 4, y + h - 10, m, y + h - 14, m + 4, y + h - 10, m + 5, y + h + 1], '#3f8f80');
    BARROW.spire(ctx, x + 1, y + h + 1, 38); BARROW.spire(ctx, x + w - 1, y + h + 1, 38);
  },
  horn(ctx, k) { // the bell tower: it rings when somebody dies, and they come
    const [cx, y, r, b] = hornBody(ctx, k, U.stoneD, (cx, y, r, b) => { stoneCourses(ctx, cx - r, y, r * 2, b - y, true, () => 0.5, { stoneL: U.stone, stoneD: U.face }, 7, 13); });
    for (const s of [-1, 1]) inkPoly(ctx, [cx + s * r * 0.55 - 3, y + r + 14, cx + s * r * 0.55 - 3, y + r + 6, cx + s * r * 0.55, y + r + 2, cx + s * r * 0.55 + 3, y + r + 6, cx + s * r * 0.55 + 3, y + r + 14], U.ghost, 1.2);
    disc(ctx, cx, y, r, U.stoneL, 2); const p = circlePts(cx, y, r - 3, 8); inkPoly(ctx, p, U.slate, 1.8); hatch(ctx, clipX(p, cx + 2, true), 2, 0.4, 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; seg(ctx, cx, y - 8, cx + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3), 1.2, INK, 'butt'); } beam(ctx, cx, y - 6, cx, y - 20, 2, U.bone); ghostlight(ctx, cx, y - 4, 0.9);
    inkPoly(ctx, [cx - 6.4, b - 1, cx - 6.4, b - 9, cx, b - 16, cx + 6.4, b - 9, cx + 6.4, b - 1], U.dark, 1.6);
  },
  flag(ctx, x, y, t) { const w = Math.sin(t * 2.4) * 2; y -= 4; beam(ctx, x, y, x, y - 36, 2.4, U.boneD); beam(ctx, x - 9, y - 32, x + 9, y - 32, 2, U.boneD); inkPoly(ctx, [x - 8, y - 31, x + 8, y - 31, x + 7 + w, y - 12, x + 4 + w, y - 16, x + 1.5 + w, y - 8, x - 2 + w, y - 14, x - 5 + w, y - 9, x - 7 + w, y - 15], AZ, 1.4, AZ_D); skull(ctx, x + w * 0.4, y - 23, 1.1, U.bone); },
};

// =================================================================== THE DWARFS: cut to last, and kept in repair
const D = { stone: '#99948b', stoneL: '#b8b2a7', stoneD: '#79746b', face: '#5f5a51', deep: '#4c4539', bronze: '#c1823a', bronzeL: '#e6b364', bronzeD: '#86521f', copper: '#b0623a', copperL: '#cc7f50', copperD: '#7c4227', rock: '#8f8877', rockD: '#7d7666', rockL: '#9d9684', blue: '#2f62a8', dark: '#211b16', fire: '#f08a2c', fireL: '#ffe08a', iron: '#5a5d63' };
/** A block with its edges cut off, lit from the upper left. */
function block(ctx, x, y, w, h, c, e = 2.4) {
  ctx.fillStyle = c; ctx.fillRect(x, y, w, h); flat(ctx, [x, y, x + w, y, x + w - e, y + e, x + e, y + e, x + e, y + h - e, x, y + h], 'rgba(255,246,224,0.34)'); flat(ctx, [x + w, y + h, x, y + h, x + e, y + h - e, x + w - e, y + h - e, x + w - e, y + e, x + w, y], 'rgba(23,17,10,0.26)');
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.strokeRect(x, y, w, h);
}
/** A bronze cramp that holds two blocks together. */
const cramp = (ctx, x, y, across) => { const q = (a, b) => (across ? [x + a, y + b] : [x + b, y + a]); inkPoly(ctx, [...q(-7, -4), ...q(0, -1.6), ...q(7, -4), ...q(7, 4), ...q(0, 1.6), ...q(-7, 4)], D.bronze, 1.2); };
const octagon = (x, y, r) => circlePts(x, y, r / Math.cos(Math.PI / 8), 8).map((v, i, a) => { const k = i >> 1, an = (k + 0.5) / 8 * TAU; return i % 2 ? y + Math.sin(an) * r / Math.cos(Math.PI / 8) : x + Math.cos(an) * r / Math.cos(Math.PI / 8); });
const rivet = (ctx, x, y) => { ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 2.2, 2.2); };
/** The Keywarden's sign: a wheel of bronze with a keyhole in it. */
function vault(ctx, x, y, r) {
  const p = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = (i % 4 < 2) ? r : r * 0.84; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  inkPoly(ctx, p, D.bronze, 1.8); hatch(ctx, clipX(p, x + r * 0.3, true), 2, 0.35, 1); disc(ctx, x, y, r * 0.64, D.blue, 1.5); disc(ctx, x, y, r * 0.44, D.bronzeL, 1.3); const s = r / 20; inkPoly(ctx, [x - 1.6 * s, y - 0.4 * s, x - 3 * s, y + 6 * s, x + 3 * s, y + 6 * s, x + 1.6 * s, y - 0.4 * s], INK, 0.5); disc(ctx, x, y - 2 * s, 3 * s, INK, 0.5);
}
function flame(ctx, x, y, s) { inkPoly(ctx, [x - 6 * s, y + 2 * s, x - 6.6 * s, y - 5 * s, x - 3 * s, y - 3 * s, x, y - 13 * s, x + 3 * s, y - 4 * s, x + 6.6 * s, y - 7 * s, x + 6 * s, y + 2 * s, x, y + 4 * s], D.fire, 1.4); flat(ctx, [x - 2.8 * s, y + s, x - 2 * s, y - 3 * s, x + 0.4 * s, y - 7 * s, x + 2.8 * s, y, x, y + 2 * s], D.fireL); }
export const HOLD = {
  id: 'dwarf', floor: D.rock, mouth: { frame: D.bronze, leaf: D.bronzeD, dark: D.dark, flat: true },
  court(ctx, castle, rng) { // the living rock, cut flat
    const c = castle.courtyard; ctx.fillStyle = D.rock; ctx.fillRect(c.x - 70, c.y - 70, c.w + 140, c.h + 140);
    for (let i = 0; i < 13; i++) flat(ctx, blob(c.x + rng() * c.w, c.y + rng() * c.h, 24 + rng() * 34, 6, rng, 0.3, 0.7), rng() < 0.5 ? D.rockD : D.rockL);
    ctx.strokeStyle = 'rgba(40,33,22,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 46; i++) { const x = c.x + rng() * c.w, y = c.y + rng() * c.h; ctx.moveTo(x, y); ctx.lineTo(x + 7 + rng() * 8, y - 3); if (i % 3 === 0) ctx.lineTo(x + 18, y + 3); } ctx.stroke();
  },
  props(ctx, castle, rng) {
    const forge = (c, x, y) => { block(c, x - 24, y - 17, 34, 32, D.stoneD, 3); inkPoly(c, rectPts(x - 18, y - 11, 22, 20), D.dark, 1.5); for (let i = 0; i < 7; i++) inkPoly(c, blob(x - 7 + (rng() - 0.5) * 15, y + (rng() - 0.5) * 12, 3.4, 5, rng, 0.2), i % 2 ? '#d9541e' : D.fire, 1); flame(c, x - 7, y, 0.9);
      flat(c, circlePts(x + 26, y + 11, 10, 12, 0.4), 'rgba(23,17,10,0.25)'); inkPoly(c, [x + 14, y - 1, x + 32, y - 1, x + 38, y + 1, x + 30, y + 5, x + 28, y + 9, x + 32, y + 13, x + 18, y + 13, x + 22, y + 9, x + 20, y + 5, x + 14, y + 4], D.iron, 1.6); };
    const cart = (c, x, y) => { for (const q of [6, 12]) seg(c, x - 27, y + q, x + 27, y + q, 2, D.iron, 'butt'); for (let u = -23; u < 26; u += 9) seg(c, x + u, y + 3, x + u, y + 15, 2.4, '#5d432b', 'butt'); for (let i = 0; i < 8; i++) inkPoly(c, blob(x - 11 + i * 3.2, y - 9 - (i % 3) * 3, 5, 6, rng, 0.2), i % 3 ? '#77706a' : D.bronzeL, 1.2); inkPoly(c, [x - 17, y - 8, x + 17, y - 8, x + 13, y + 8, x - 13, y + 8], D.bronzeD, 1.8); seg(c, x - 15, y - 3, x + 15, y - 3, 1.6, D.bronzeL, 'butt'); for (const s of [-8, 8]) disc(c, x + s, y + 9, 4.4, D.iron, 1.4); };
    const kegs = (c, x, y) => { for (const [a, b] of [[-8, -5], [8, -5], [0, 4]]) { inkPoly(c, [x + a - 6, y + b - 8, x + a + 6, y + b - 8, x + a + 8, y + b, x + a + 6, y + b + 9, x + a - 6, y + b + 9, x + a - 8, y + b], '#8a5c33', 1.5); inkPoly(c, circlePts(x + a, y + b - 8, 6, 14, 0.5), '#b98850', 1.2); for (const q of [-3, 5]) seg(c, x + a - 7, y + b + q, x + a + 7, y + b + q, 1.5, D.iron, 'butt'); } };
    const bars = (c, x, y) => { for (const [a, b] of [[-8, 5], [8, 5], [0, -2]]) { inkPoly(c, [x + a - 8, y + b + 3, x + a - 5.6, y + b - 3, x + a + 5.6, y + b - 3, x + a + 8, y + b + 3], D.bronzeL, 1.3); inkPoly(c, rectPts(x + a - 8, y + b + 3, 16, 4), D.bronze, 1.2); } };
    furnish(ctx, castle, [{ r: 38, h: 20, n: 1, at: [[738, 318]], draw: forge }, { r: 28, h: 20, n: 1, at: [[528, 430]], draw: cart }, { r: 17, h: 15, n: 2, at: [[528, 318], [772, 402]], draw: kegs }, { r: 17, h: 10, n: 2, at: [[722, 452]], draw: bars }], rng);
  },
  inner(ctx, x, y, w, h) { ctx.fillStyle = D.face; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(23,17,10,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); for (let u = x + 26; u < x + w; u += 40) { ctx.moveTo(u, y); ctx.lineTo(u, y + h); } ctx.stroke(); ctx.fillStyle = D.bronze; ctx.fillRect(x, y + h - 4, w, 2.4); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); },
  face(ctx, x, y, w, h) { ctx.fillStyle = D.face; ctx.fillRect(x, y, w, h); const n = Math.max(1, Math.round(w / 40)); for (let i = 0; i < n; i++) block(ctx, x + i * w / n, y + 1, w / n, h - 1, i % 2 ? D.face : '#6a655b', 2.6); ctx.strokeStyle = D.bronzeL; ctx.lineWidth = 1.7; ctx.lineJoin = 'miter'; ctx.beginPath(); const y0 = y + h * 0.68, y1 = y + h * 0.36; for (let u = x + 5, i = 0; u <= x + w - 5; u += 7, i++) i ? ctx.lineTo(u, i % 2 ? y1 : y0) : ctx.moveTo(u, y0); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); },
  stair(ctx, castle, s) { fanOf(ctx, castle, s, 5, (k, p) => { inkPoly(ctx, p, k === 0 ? D.bronze : k % 2 ? D.stone : D.stoneL, 1.5); if (k > 1) hatch(ctx, p, 3.2, 0.05 + k * 0.012, 1); }); },
  wall(ctx, castle, r, rng) { // two courses of blocks no other people could lift, cramped with bronze
    const h = horizontal(r), L = h ? r.w : r.h, M = h ? r.h : r.w, d = M / 2, n = Math.max(1, Math.round(L / 46)), l = L / n, C = [D.stone, D.stone, '#a29d93', '#908b82'];
    for (let j = 0; j < 2; j++) for (let i = -1; i < n; i++) { const a = Math.max(0, (i + (j ? 0.5 : 0)) * l), b = Math.min(L, (i + 1 + (j ? 0.5 : 0)) * l); if (b - a < 1) continue; const c = C[Math.floor(rng() * 4)]; h ? block(ctx, r.x + a, r.y + j * d, b - a, d, c, 3) : block(ctx, r.x + j * d, r.y + a, d, b - a, c, 3); }
    for (let i = 1; i < n; i++) { const u = (i % 2 ? i : i - 0.5) * l, v = d * (i % 2 ? 0.5 : 1.5), x = h ? r.x + u : r.x + v, y = h ? r.y + v : r.y + u; if (u > 9 && u < L - 9 && inSight(castle, x, y, 9)) cramp(ctx, x, y, h); }
  },
  parapet(ctx, castle, r) { outerEdge(castle, r, 31, (x, y, nx, ny) => { const w = nx ? 14 : 21, h = nx ? 21 : 14, X = x - w / 2 - nx * 4, Y = y - h / 2 - ny * 4; block(ctx, X, Y, w, h, D.stoneL, 3); inkPoly(ctx, nx ? rectPts(X + w / 2 + nx * 3.4 - 1.8, Y + 1, 3.6, h - 2) : rectPts(X + 1, Y + h / 2 + ny * 3.4 - 1.8, w - 2, 3.6), D.bronze, 1); }); },
  tower(ctx, castle, t) { // eight sides, because a corner is a corner
    const d = drumPts(castle, t), R = t.r, o = octagon(t.x, t.y, R - 1); shade(ctx, d); inkPoly(ctx, d, D.face, 2.2); clipTo(ctx, d, () => { for (const a of [0.383, 0.924]) for (const s of [-1, 1]) { const x = t.x + s * a * R; seg(ctx, x, t.y, x, t.y + R + 20, 1.6, INK, 'butt'); } ctx.fillStyle = D.bronze; ctx.fillRect(t.x - R * 0.383, t.y + R + 6, R * 0.766, 2.6); }); hatch(ctx, clipX(d, t.x + 8, true), 2.1, 0.35, 1);
    inkPoly(ctx, o, D.stoneD, 2.2); const q = octagon(t.x, t.y, R - 10); inkPoly(ctx, q, D.stone, 1.8); ctx.strokeStyle = 'rgba(23,17,10,0.55)'; ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = 0; i < 16; i += 2) { ctx.moveTo(t.x, t.y); ctx.lineTo(q[i], q[i + 1]); } ctx.stroke();
    const s = R < 34 ? 0.7 : 1; for (let i = 0; i < 8; i++) { ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(i / 8 * TAU); const w = 13 * s, l = R * 0.46; inkPoly(ctx, rectPts(R - 1 - w * 0.86, -l / 2, w, l), D.stoneL, 1.6); inkPoly(ctx, rectPts(R - 1 - w * 0.3, -l / 2 + 1, 3.4 * s, l - 2), D.bronze, 1); ctx.restore(); }
    inkPoly(ctx, octagon(t.x, t.y, R * 0.36), D.bronze, 1.5); inkPoly(ctx, octagon(t.x, t.y, R * 0.25), D.stoneL, 1.3); inkPoly(ctx, octagon(t.x, t.y, R * 0.11), D.blue, 1.1); hatch(ctx, clipX(q, t.x + 10, true), 2.4, 0.2, 1);
  },
  gate(ctx, castle, g) {
    const across = horizontal(g), gw = Math.min(58, g.w * 0.54), m = g.x + g.w / 2, gx = m - gw / 2, n = across ? 3 : 2, k = across ? 2 : 3; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) block(ctx, g.x + i * g.w / n, g.y + j * g.h / k, g.w / n, g.h / k, (i + j) % 2 ? D.stoneL : '#aaa499', 3.4); inkPoly(ctx, rectPts(g.x, g.y, g.w, g.h), null, 2.4);
    const leaves = (y, h) => { for (const s of [0, 1]) { inkPoly(ctx, rectPts(gx + s * gw / 2, y, gw / 2, h), D.bronze, 1.6); hatch(ctx, rectPts(gx + s * gw / 2 + gw * 0.34, y, gw * 0.16, h), 2, 0.35, 1); for (const u of [4, gw / 2 - 4]) for (const v of [3.4, h - 3.4]) rivet(ctx, gx + s * gw / 2 + u, y + v); } seg(ctx, gx, y + h / 2, gx + gw, y + h / 2, 2.2, D.bronzeD, 'butt'); };
    if (g.side === 'S') { inkPoly(ctx, rectPts(gx - 6, g.y + g.h - 1, gw + 12, 18), D.deep, 1.8); leaves(g.y + g.h + 2, 14); block(ctx, gx - 12, g.y + g.h - 8, gw + 24, 10, D.stoneL, 2.4); vault(ctx, m, g.y + g.h * 0.48 - 1, 22); }
    else if (g.side === 'N') { leaves(g.y + 1, 14); block(ctx, gx - 10, g.y + 15, gw + 20, 8, D.stoneL, 2); vault(ctx, m, g.y + g.h * 0.6, 18); }
    else { const s = g.side === 'W' ? 1 : -1; for (const [a, b] of [[0.25, 0.5], [0.5, 0.75]]) { inkPoly(ctx, sideStrip(g, 1, 15, a, b), D.bronze, 1.6); const o = g.side === 'W' ? g.x : g.x + g.w; for (const u of [4.4, 11.6]) for (const v of [a + 0.035, b - 0.035]) rivet(ctx, o + s * u, g.y + g.h * v); } inkPoly(ctx, sideStrip(g, 15, 21, 0.2, 0.8), D.stoneL, 1.6); vault(ctx, g.x + g.w / 2 + s * 6, g.y + g.h / 2, 16); }
    if (g.hasTurrets) for (const [x, y] of turretsOf(g)) { // a fire on either side that is never let go out
      const f = g.side === 'S' ? g.y + g.h + 15 : y + 19, w = 15; inkPoly(ctx, rectPts(x - w, y + 8, w * 2, f - y - 8), D.face, 1.9); hatch(ctx, rectPts(x + 3, y + 8, w - 3, f - y - 8), 2, 0.4, 1); if (g.side === 'S') { ctx.fillStyle = D.bronze; ctx.fillRect(x - w + 1, f - 9, w * 2 - 2, 2.6); } block(ctx, x - w - 1, y - 19, w * 2 + 2, 29, D.stoneL, 4); inkPoly(ctx, rectPts(x - w - 1, y - 19, w * 2 + 2, 29), null, 1.9);
      inkPoly(ctx, octagon(x, y - 4, 9.4), D.bronze, 1.5); inkPoly(ctx, octagon(x, y - 4, 6.4), D.dark, 1.1); flame(ctx, x, y - 4, 0.86);
    }
  },
  keep(ctx, castle) {
    const { x, y, w, h } = castle.keep, m = x + w / 2, f = 21; shade(ctx, rectPts(x, y, w, h), 9, 11); // the hall: stone below, copper above, and the forge under it always lit
    inkPoly(ctx, rectPts(x, y, w, h), D.stoneD, 2.2); const n = 5; for (let i = 0; i < n; i++) block(ctx, x + i * w / n, y + h - f, w / n, f, i % 2 ? D.stone : '#8b867d', 3); block(ctx, x, y, w, h - f, D.stone, 5);
    const X0 = x + 9, X1 = x + w - 9, Y0 = y + 8, Y1 = y + h - f - 7, a = X0 + 25, b = X1 - 25, c = (Y0 + Y1) / 2 - 2; for (const [p, q] of [[[X0, Y0, X1, Y0, b, c, a, c], D.copperD], [[X0, Y0, a, c, X0, Y1], D.copper], [[X1, Y0, b, c, X1, Y1], D.copperD], [[X0, Y1, a, c, b, c, X1, Y1], D.copperL]]) inkPoly(ctx, p, q, 1.8);
    ctx.strokeStyle = 'rgba(40,18,8,0.65)'; ctx.lineWidth = 1.1; ctx.beginPath(); for (let u = X0 + 9; u < X1 - 4; u += 9) { const k = Math.min(1, Math.min(u - X0, X1 - u) / 25); ctx.moveTo(u, Y1); ctx.lineTo(u, Y1 + (c - Y1) * k); ctx.moveTo(u, Y0); ctx.lineTo(u, Y0 + (c - Y0) * k); } ctx.stroke(); hatch(ctx, [X1, Y0, b, c, X1, Y1], 2.2, 0.4, 1); beam(ctx, a, c, b, c, 3.4, D.bronzeL);
    for (const s of [-1, 1]) { const u = m + s * (w * 0.2); inkPoly(ctx, rectPts(u - 7, c - 14, 14, 23), D.face, 1.7); hatch(ctx, rectPts(u + 1, c - 14, 6, 23), 2, 0.4, 1); block(ctx, u - 8.5, c - 20, 17, 13, D.stoneL, 2.4); inkPoly(ctx, rectPts(u - 4.5, c - 16.6, 9, 6), D.fire, 1.2); flat(ctx, rectPts(u - 2.4, c - 15, 4.8, 3), D.fireL); }
    for (const [u, v] of [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + h - f], [x + w - 3, y + h - f]]) { if (v > y + 9) inkPoly(ctx, rectPts(u - 9, v, 18, f + 1), D.stone, 1.8); block(ctx, u - 10, v - 10, 20, 19, D.stoneL, 3.4); inkPoly(ctx, octagon(u, v - 0.6, 4.6), D.bronze, 1.2); }
    inkPoly(ctx, [m - 19, y + h + 2, m - 19, y + h - 21, m - 12, y + h - 29, m + 12, y + h - 29, m + 19, y + h - 21, m + 19, y + h + 2], D.stoneL, 2); inkPoly(ctx, [m - 12, y + h + 2, m - 12, y + h - 16, m - 7, y + h - 22, m + 7, y + h - 22, m + 12, y + h - 16, m + 12, y + h + 2], D.bronze, 1.8); seg(ctx, m, y + h - 21, m, y + h + 1, 1.5, INK, 'butt'); for (const s of [-1, 1]) for (const v of [15, 8, 2]) rivet(ctx, m + s * 8.6, y + h - v); disc(ctx, m, y + h - 9, 4.4, D.blue, 1.2); disc(ctx, m, y + h - 9, 1.6, INK, 0.4);
  },
  horn(ctx, k) { // a chimney of the deep forges, with a fire on it that three valleys can see
    const [cx, y, r, b] = hornBody(ctx, k, D.stoneD, (cx, y, r, b) => { for (const a of [-1, -0.383, 0.383]) block(ctx, cx + a * r, y, (a === -0.383 ? 0.766 : 0.617) * r, b - y + 6, a === -1 ? D.stone : a < 0 ? D.stoneL : D.stoneD, 2.6); ctx.fillStyle = D.bronze; ctx.fillRect(cx - r, y + r + 2, r * 2, 3.4); });
    inkPoly(ctx, octagon(cx, y, r), D.stoneL, 2.2); inkPoly(ctx, octagon(cx, y, r - 5), D.bronze, 1.5); inkPoly(ctx, octagon(cx, y, r - 9), D.dark, 1.4); flame(ctx, cx, y + 1, 1.25);
    inkPoly(ctx, [cx - 7, b - 1, cx - 7, b - 11, cx - 4, b - 15, cx + 4, b - 15, cx + 7, b - 11, cx + 7, b - 1], D.bronze, 1.7); seg(ctx, cx, b - 14, cx, b - 2, 1.2, INK, 'butt');
  },
  flag(ctx, x, y, t) { const w = Math.sin(t * 2.8) * 1.8; y -= 4; beam(ctx, x, y, x, y - 36, 3, D.bronze); inkPoly(ctx, octagon(x, y - 38, 4.4), D.bronzeL, 1.3); beam(ctx, x - 11, y - 31, x + 11, y - 31, 2.4, D.bronze); inkPoly(ctx, [x - 10, y - 30, x + 10, y - 30, x + 9.4 + w, y - 9, x - 9.4 + w, y - 9], AZ, 1.5, AZ_D); const e = x + w * 0.5; disc(ctx, e, y - 23, 3.4, D.bronzeL, 1.1); disc(ctx, e, y - 23, 1.2, AZ_D, 0.3); seg(ctx, e, y - 19.6, e, y - 12, 2.2, D.bronzeL, 'butt'); seg(ctx, e, y - 13, e + 3.6, y - 13, 1.8, D.bronzeL, 'butt'); },
};

/** A square walled platform in the yard (Greyhorn's, under the Horn Tower): a wall-walk with a parapet all round, open where a stair arrives. */
export function platform(ctx, castle, S, p, stairs, rng) {
  const own = { outerRects: [p], segments: [], towers: stairs.map((s) => ({ x: s.fan.cx, y: s.fan.cy, r: s.fan.r + 5 })), courtyardRects: [], ramparts: [] };
  S.inner(ctx, p.x, p.y + p.h, p.w, p.faceH, rng);
  S.wall(ctx, own, { ...p, side: 'S' }, rng);
  for (const side of ['N', 'W', 'E', 'S']) S.parapet(ctx, own, { ...p, side }, rng);
  inkPoly(ctx, rectPts(p.x, p.y, p.w, p.h), null, 2.6);
}

const LOOKS = { ork: ORK, tomb: TOMB, grove: GROVE, undead: BARROW, dwarf: HOLD };
/** How a castle looks when `race` holds it: a style's id, or undefined for its own stone. */
export const lookOf = (race) => (LOOKS[race] ? race : undefined);
export const styleOf = (castle) => LOOKS[castle.look];
