// js/ruinArt.js
// How masonry comes down: the picture of what stood there breaks into big jagged pieces that drop
// one after another, each into its own dust, and leave the rubble that was under them all along.
import { drawBush } from './groveGarrisonArt.js';
import { drawJunkStand } from './orkMend.js';
import { WORLD_W, WORLD_H } from './castles.js';
import { bakeAnyCastleBase } from './artStyle.js';
import { mulberry32 } from './terrain.js';
import { RUBBLE_KIT, breachPalette, drawBreachRubble, drawTimberPatch } from './breachArt.js';
import { TERRAIN_KIT } from './woodcutTerrain.js';

export const FALL_S = 1.05;   // s from the first piece to the last
const DROP = 0.42;            // s one piece takes
const easeIn = (k) => k * k;

/** Which way is the yard from a tower, for the direction (c, z)? 1 straight at it, -1 straight away. */
const yardward = (seg) => (seg.corner && !seg.corner.joint ? (c, z) => c * (seg.corner.w ? 1 : -1) + z * (seg.corner.n ? 1 : -1) : (c, z) => ({ down: z, up: -z, right: c, left: -c })[seg.approachDir]);
/** The tower that stood there; at a corner without one, the middle of the corner (`bare`). */
const drumOf = (castle, seg) => (castle.plan || castle).towers.find((t) => t.id === seg.takes.tower)
  || { bare: true, r: castle.wallThickness * 0.55, x: seg.corner.yard.x + (seg.corner.w ? -0.5 : 0.5) * castle.wallThickness, y: seg.corner.yard.y + (seg.corner.n ? -0.5 : 0.5) * castle.wallThickness };

/** The heap a tower leaves. */
export function drawCornerRuin(ctx, castle, seg) {
  const pal = breachPalette(castle), rng = mulberry32((seg.x * 13 + seg.y * 29) | 0), { block, merlonBlock, inkPoly, hatch } = RUBBLE_KIT;
  const t = drumOf(castle, seg), cx = t.x, cy = t.y, R = t.r, inn = yardward(seg);
  // dust and gravel, further in towards the yard than out
  const ring = [];
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    const r = R * (1.08 + rng() * 0.2 + Math.max(0, inn(Math.cos(a), Math.sin(a))) * 0.55);
    ring.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92);
  }
  inkPoly(ctx, ring, pal.dust, 0); hatch(ctx, ring, 2.6, 0.18, -1, 0.6);
  // the stump of the drum: a broken ring of its own courses, open towards the yard
  for (let i = 0; i < 15 && !t.bare; i++) {
    const a = i / 15 * Math.PI * 2;
    if (inn(Math.cos(a), Math.sin(a)) > 0.35) continue;
    const a1 = a + 0.34, r0 = R * 0.72, r1 = R * (0.98 + rng() * 0.06), hi = 3 + rng() * 6;
    const P = (q, r, up) => [cx + Math.cos(q) * r, cy + Math.sin(q) * r - up];
    inkPoly(ctx, [...P(a, r1, 0), ...P(a1, r1, 0), ...P(a1, r1, hi), ...P(a, r1, hi)], pal.face || pal.stoneD, 1.3);
    inkPoly(ctx, [...P(a, r0, hi), ...P(a1, r0, hi), ...P(a1, r1, hi), ...P(a, r1, hi)], pal.stone, 1.5);
  }
  // blocks, big in the middle of the heap, small far out; sorted down the page
  const bs = [];
  for (let i = 0; i < 92; i++) {
    const a = rng() * Math.PI * 2, k = Math.pow(rng(), 0.7), inw = Math.max(0, inn(Math.cos(a), Math.sin(a)));
    const r = R * k * (1.12 + inw * 0.6);
    bs.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 2.4 + (1 - k) * 6 + rng() * 3]);
  }
  bs.sort((p, q) => p[1] - q[1]);
  for (const [x, y, s] of bs) block(ctx, rng, x, y, s, pal);
  for (let i = 0; i < 6; i++) { const a = rng() * Math.PI * 2; merlonBlock(ctx, cx + Math.cos(a) * R * (0.5 + rng() * 0.7), cy + Math.sin(a) * R * (0.5 + rng() * 0.6), rng() * 3, pal); }
}

/** All the ground stretch `s` can cover, standing or fallen: its walls, its tower and its stair, with their shadows and the stones that roll off. */
function groundOf(castle, s) {
  const P = 34, t = s.takes.tower && drumOf(castle, s), st = s.takes.stair && castle.plan.stairs.find((q) => q.id === s.takes.stair);
  const all = [...(s.corner ? s.corner.foot : [s])]; if (t) all.push({ x: t.x - t.r * 1.3, y: t.y - t.r * 1.3, w: t.r * 2.6, h: t.r * 2.6 + 16 });
  return [...all.map((r) => ({ x: r.x - P, y: r.y - P, w: r.w + 2 * P, h: r.h + 2 * P + 14 })), ...(st ? [{ x: st.x - 8, y: st.y - 8, w: st.w + 16, h: st.h + 20 }] : [])];
}

/** The land and the castle as they are now, ruins and all: `was`, with the ground of the stretches that `changed` painted anew. */
export function bakeRuined(castle, segs, was, changed) {
  const now = bakeAnyCastleBase(castle, 2);
  const cv = document.createElement('canvas'); cv.width = now.width; cv.height = now.height;
  const ctx = cv.getContext('2d'), k = cv.width / WORLD_W;
  ctx.drawImage(was, 0, 0);
  ctx.scale(k, k); ctx.lineJoin = 'round';
  ctx.beginPath(); for (const s of changed) for (const r of groundOf(castle, s)) ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.drawImage(now, 0, 0, WORLD_W, WORLD_H);
  for (const s of segs) {
    if (!s.takes.tower && !s.corner) continue; // (a bay's own rubble is drawn over the picture)
    // the bits of wall on both sides of the tower, as any fallen stretch
    for (const a of arms(castle, s)) drawBreachRubble(ctx, castle, a);
    drawCornerRuin(ctx, castle, s);
  }
  return cv;
}

/** The pieces a stretch breaks into: a rough grid with its corners shaken. */
function pieces(f) {
  if (f.pieces) return f.pieces;
  const rng = mulberry32((f.x * 7 + f.y * 3) | 0), nx = Math.max(2, Math.round(f.w / 24)), ny = Math.max(2, Math.round(f.h / 26));
  const P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([f.x + (i + (i && i < nx ? (rng() - 0.5) * 0.7 : 0)) * f.w / nx, f.y + (j + (j && j < ny ? (rng() - 0.5) * 0.7 : 0)) * f.h / ny]);
  f.pieces = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = [P[j * (nx + 1) + i], P[j * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i]];
    // (only masonry falls)
    const c = [q.reduce((a, b) => a + b[0], 0) / 4, q.reduce((a, b) => a + b[1], 0) / 4];
    if (!f.of.some((s) => (s.r ? Math.hypot(c[0] - s.x, c[1] - s.y) < s.r + 10 : c[0] > s.x - 6 && c[0] < s.x + s.w + 6 && c[1] > s.y - 6 && c[1] < s.y + s.h + 6))) continue;
    // from where the blows fell, outwards
    const far = Math.hypot(c[0] - f.hx, c[1] - f.hy) / Math.hypot(f.w, f.h);
    f.pieces.push({ q, c, at: Math.min(FALL_S - DROP, far * 0.62 + rng() * 0.12), rot: (rng() - 0.5) * 0.9, dx: (c[0] - f.x - f.w / 2) * 0.22 + (rng() - 0.5) * 6 });
  }
  return f.pieces;
}

/** What is still coming down. `onLand(x, y)`: a piece has struck the ground. */
export function drawFalls(ctx, g, onLand) {
  if (!g.falls) return;
  for (const f of g.falls) {
    const t = g.time - f.t0;
    if (t > FALL_S + 0.1) continue;
    if (!f.mask) {
      f.mask = new Path2D();
      for (const s of f.of) { if (s.r) { f.mask.moveTo(s.x + s.r, s.y); f.mask.arc(s.x, s.y, s.r, 0, Math.PI * 2); f.mask.rect(s.x - s.r, s.y, s.r * 2, 14); f.mask.moveTo(s.x + s.r, s.y + 13); f.mask.arc(s.x, s.y + 13, s.r, 0, Math.PI * 2); } else f.mask.rect(s.x, s.y, s.w, s.h); }
    }
    for (const p of pieces(f)) {
      const k = (t - p.at) / DROP;
      if (k >= 1) { if (!p.down) { p.down = true; onLand(p.c[0] + p.dx, p.c[1] + 8); } continue; }
      const e = k > 0 ? easeIn(k) : 0, sway = k <= 0 ? Math.sin(g.time * 60 + p.c[0]) * 0.8 * Math.min(1, t * 4) : 0;
      ctx.save();
      ctx.translate(p.c[0] + p.dx * e + sway, p.c[1] + 15 * e); ctx.rotate(p.rot * e); ctx.scale(1 - 0.32 * e, 1 - 0.42 * e); ctx.translate(-p.c[0], -p.c[1]);
      ctx.beginPath(); p.q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.clip(); ctx.clip(f.mask); ctx.drawImage(f.was, 0, 0, WORLD_W, WORLD_H);
      if (k > -0.5) { ctx.fillStyle = `rgba(23, 17, 10, ${(0.35 * e).toFixed(2)})`; ctx.fill(); ctx.strokeStyle = '#17110a'; ctx.lineWidth = Math.min(3, 1 + (k + 0.5) * 3); ctx.stroke(); }
      ctx.restore();
    }
  }
}

/** The bits of wall on both sides of a corner tower, as stretches of their own. */
function arms(castle, s) {
  const T = castle.wallThickness, d = s.approachDir, piece = { id: s.id, kind: 'wall', side: s.side, approachDir: d };
  if (!s.corner) { // (a bastion: the strip of wall it stands on)
    const flat = d === 'up' || d === 'down';
    return [{ ...piece, ins: s.ins || (flat ? [8, 8] : [18, 6]), x: d === 'right' ? s.x + s.w - T : s.x, y: d === 'down' ? s.y + s.h - T : s.y, w: flat ? s.w : T, h: flat ? T : s.h }];
  }
  const { n, w, notch, foot: [H, V] } = s.corner, bare = !s.takes.tower;
  if (notch) return (s.corner.joint ? [H, V] : [H]).map((f) => ({ ...piece, ins: [0, 0], ...f }));
  const R = bare ? 0 : s.w - 34, off = bare ? T : R; // (what its drum covers is left out; without one the second begins where the first ends)
  return [
    { id: s.id, kind: 'wall', side: n ? 'N' : 'S', approachDir: n ? 'down' : 'up', ins: [0, 0], x: w ? H.x + R : H.x, y: H.y, w: H.w - R, h: T },
    { id: s.id, kind: 'wall', side: w ? 'W' : 'E', approachDir: w ? 'right' : 'left', ins: [0, 0], x: V.x, y: n ? V.y + off : V.y, w: T, h: V.h - off },
  ].filter((a) => a.w > 6 && a.h > 6);
}
const cornerSpace = (castle, s) => {
  if (!s.corner) { const t = drumOf(castle, s); return { x: t.x - t.r - 26, y: t.y - t.r - 26, w: t.r * 2 + 52, h: t.r * 2 + 66 }; }
  const { n, w, notch, foot } = s.corner, P = 26, q = notch ? P : 0, on = notch ? foot : foot.slice(0, 2);
  const x0 = Math.min(...on.map((f) => f.x)), y0 = Math.min(...on.map((f) => f.y)), x1 = Math.max(...on.map((f) => f.x + f.w)), y1 = Math.max(...on.map((f) => f.y + f.h));
  const x = x0 - (w ? P : q), y = y0 - (n ? P : q);
  return { x, y, w: x1 + (w ? q : P) - x, h: y1 + (n ? q : P) - y };
};

/** The ruin of corner `s` as the picture `base` shows it (it lies under the timber when the picture has the tower again). */
export function pictureOf(base, s) {
  const k = base.width / WORLD_W, cv = document.createElement('canvas'), b = s.space;
  cv.width = b.w * k; cv.height = b.h * k;
  cv.getContext('2d').drawImage(base, b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, cv.width, cv.height);
  return cv;
}

/** The stair of stretch `s` in planks, `steps` 0..1 of it (its lowest step last). */
export function drawTimberSteps(ctx, castle, s, steps) {
  const st = steps > 0 && s.takes?.stair && castle.plan.stairs.find((q) => q.id === s.takes.stair), pal = breachPalette(castle);
  if (st && st.fan) TERRAIN_KIT.drawStairs(ctx, { ...st, fan: { ...st.fan, r: st.fan.r * (0.35 + 0.65 * steps) } }, { ...pal, stone: pal.woodL, stoneL: '#b58c5a', stoneD: pal.wood }, null);
}

/**
 * A tower the masons raise again: first in timber, `k` 0..1 of it, then in stone, `stone` 0..1 of it:
 * from both walls towards the outer corner, as in any mended stretch from its ends to the middle.
 */
export function drawTimberTower(ctx, castle, s, k, stone = 0, thorns = false) {
  if (k <= 0) return;
  const { inkPoly, hatch } = RUBBLE_KIT, { circlePts } = TERRAIN_KIT, pal = breachPalette(castle);
  const beside = s.corner && !s.corner.joint; // (a joint is mended as a bastion is)
  const t = drumOf(castle, s), w = beside ? s.corner.w : true, n = beside ? s.corner.n : s.approachDir === 'down', b = s.space, cx = t.x, cy = t.y, r = t.r - 1, inn = yardward(s), FACE = 15, rng = mulberry32((s.x * 3 + s.y) | 0);
  const rect = (x, y, rw, h) => [x, y, x + rw, y, x + rw, y + h, x, y + h];
  const part = (a, z) => Math.max(0, Math.min(1, (k - a) / (z - a)));
  ctx.save(); ctx.lineJoin = 'round';
  if (stone > 0) { // (what is stone again shows the tower in the picture)
    const q = 1 - stone; ctx.beginPath();
    if (beside) ctx.rect(w ? b.x : b.x + b.w * stone, n ? b.y : b.y + b.h * stone, b.w * q, b.h * q);
    else if (s.approachDir === 'up' || s.approachDir === 'down') ctx.rect(b.x + b.w * stone / 2, b.y, b.w * q, b.h); // (a bastion: from both ends)
    else ctx.rect(b.x, b.y + b.h * stone / 2, b.w, b.h * q);
    ctx.clip();
  }
  if (k >= 1 && s.ruin) ctx.drawImage(s.ruin, b.x, b.y, b.w, b.h);
  // steps of planks in the corner of the yard
  drawTimberSteps(ctx, castle, s, part(0.7, 1));
  for (const a of arms(castle, s)) drawTimberPatch(ctx, castle, a, part(0.1, 0.75), 0, thorns);
  if (t.bare) { ctx.restore(); return; }
  const way = (c, z) => (beside ? c * (w ? 1 : -1) > 0.62 || z * (n ? 1 : -1) > 0.62 || inn(c, z) > 0.7 : inn(c, z) > -0.2); // (on to the walls and down to the yard)
  if (castle.look === 'ork') { drawJunkStand(ctx, cx, cy, r, (s.x * 3 + s.y) | 0, k, way); ctx.restore(); return; }
  // the frame: posts set in the old drum, braced crosswise, open to look through
  const up = part(0, 0.35), N = 14, P = (i, rr, dy = 0) => [cx + Math.cos(i / N * Math.PI * 2) * rr, cy + Math.sin(i / N * Math.PI * 2) * rr + dy];
  if (up > 0) {
    ctx.fillStyle = 'rgba(23, 17, 10, 0.55)'; ctx.beginPath(); ctx.ellipse(cx, cy + FACE * 0.6, r * 0.96, r * 0.98, 0, 0, Math.PI * 2); ctx.globalAlpha = part(0.3, 0.6); ctx.fill(); ctx.globalAlpha = 1;
    for (let i = 0; i <= N / 2; i++) { // (the side that faces us)
      const [x0, y0] = P(i, r - 2, FACE), [x1, y1] = P(i, r - 2, FACE * (1 - up));
      if (i < N / 2 && k > 0.4) { const [ax, ay] = P(i, r - 3, FACE - 1), [bx, by] = P(i + 1, r - 3, 1); ctx.lineWidth = 3.4; ctx.strokeStyle = '#17110a'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = pal.woodL; ctx.stroke(); }
      inkPoly(ctx, rect(x1 - 2.4, y1 - 2, 4.8, y0 - y1 + 4), pal.wood, 1.3);
    }
    if (k < 0.75) for (let i = 0; i < N; i++) { const [x, y] = P(i, r - 2, FACE * (1 - up)); inkPoly(ctx, circlePts(x, y, 3.2, 8), pal.woodL, 1.2); }
  }
  // the deck, plank by plank
  const deck = part(0.35, 0.8);
  if (deck > 0) {
    const W = 8.2, m = Math.ceil((2 * r) / W);
    for (let i = 0; i < m * deck; i++) {
      const u = -r + i * W, uu = u + W - 0.7, h = (q) => Math.sqrt(Math.max(0, r * r - q * q)) - 3, j = rng();
      const x = (q) => cx + (w ? q : -q);
      const pl = [x(u), cy - h(u), x(uu), cy - h(uu), x(uu), cy + h(uu), x(u), cy + h(u)];
      inkPoly(ctx, pl, j < 0.4 ? pal.wood : j < 0.8 ? pal.woodL : '#b58c5a', 1.2); hatch(ctx, pl, 3.6, 0.2, 0.12, 0.6);
    }
    if (deck >= 1) for (const v of [-0.42, 0.42]) { const hw = Math.sqrt(1 - v * v) * r - 5; inkPoly(ctx, rect(cx - hw, cy + v * r - 2.2, 2 * hw, 4.4), pal.wood, 1.2); ctx.fillStyle = '#3a3a3e'; for (let x = cx - hw + 5; x < cx + hw - 3; x += 16.4) ctx.fillRect(x, cy + v * r - 1, 2, 2); }
  }
  // sharpened stakes all round, but for the way on to the walls and down to the yard
  const stakes = part(0.75, 1), M = 30;
  for (let i = 0; i < M * stakes; i++) {
    const a = i / M * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), z = Math.sin(a);
    if (way(c, z)) continue;
    const x = cx + c * (r - 2.5), y = cy + z * (r - 2.5), L = 10 + (i * 7 % 3);
    if (thorns === 'hedge') { if (i % 2) drawBush(ctx, x, y + 6, i, 0.95); continue; }
    inkPoly(ctx, [x - 3.2, y + 4, x - 3.2, y - L + 5, x, y - L, x + 3.2, y - L + 5, x + 3.2, y + 4], i % 2 ? pal.wood : pal.woodL, 1.3);
    if (thorns && i % 2) { // (the Thorn Wright's iron, leaning out)
      const X = x + c * 12, Y = y + z * 10 - 8;
      inkPoly(ctx, [x - z * 3.4, y + c * 3.4, X, Y, x + z * 3.4, y - c * 3.4], '#37323f', 1.3);
      ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X - c * 1.4, Y - z * 1.4 + 0.8); ctx.lineTo(x + (X - x) * 0.45, y + (Y - y) * 0.45); ctx.stroke();
    }
  }
  ctx.restore();
}
export { cornerSpace };
