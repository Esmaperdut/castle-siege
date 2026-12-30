// js/sim/flow.js
// Unit navigation on fine flow fields.
//
// Flow fields in the style of Supreme Commander 2 / Age of Empires IV: one Dijkstra field per
// goal, shared by every unit heading there, instead of a route per unit that has to be
// re-planned whenever the crowd nudges it. Built on a fine 8 px grid made from the very
// masonry test units collide with (invaderSolidAt), so navigation and collision never
// disagree. Each body-size class gets its own field: a cell is only open to a class when it
// is far enough from masonry for that body, so trolls and giants don't route through gaps
// they'd scrape through. Directions are any-angle (each cell aims at the farthest point
// upstream it can see) and blended between cells, so units turn smoothly instead of in
// 45-degree steps, and a goal in plain sight is walked to in a straight line.

import { WORLD_W, WORLD_H, inCausewayWall, besideKeep, isOnCourtyardFloor, isOnRampartSurface, inClosedGate } from '../castles.js';
import { bodyRadius, MOVE } from '../config.js';
import { invaderSolidAt, layer1Walkable } from './movement.js';
import { shapesOf, cellsToAsk } from './footprint.js';

export const FCELL = 8;
export const FCOLS = Math.ceil(WORLD_W / FCELL);
export const FROWS = Math.ceil(WORLD_H / FCELL);
const FN = FCOLS * FROWS;
const INF = 1e9;
const NO = { vx: 0, vy: 0, dist: INF, ok: false };
const MAX_POINT_FIELDS = 48;
const BUILDS_PER_TICK = 4; // fresh point fields per tick; the rest wait a tick (coarse route meanwhile)
const PULL_STEPS = 14; // how far upstream (cells) a cell looks for the farthest visible point


/** Body-size class: 0 small (goblins, men), 1 big (knights, riders), 2 huge (trolls, giants, hulks). */
export function sizeClass(u) {
  if (!u) return 0;
  const r = bodyRadius(u);
  const m = MOVE.classMaxR;
  return r <= m[0] ? 0 : r <= m[1] ? 1 : 2;
}

// ------------------------------------------------------------------ the fine grid
/**
 * The walkable surfaces, each with the very test its units collide with:
 *   inv0 attackers on the ground, inv1 attackers on ramparts, towers and stairs,
 *   def0 defenders in the courtyard, def1 defenders on the wall-walks.
 * corner: how far from a cell's centre its corners are probed too, so an open cell is open
 * nearly all over (a cell only open at its centre left units rocking in the wedge where a
 * tower's round deck meets a straight wall-walk).
 */
const SURFACES = {
  // (a cannon that stands is in the way like masonry: sim/dwarfs.js)
  inv0: { corner: 3.5, solid: (g, x, y) => invaderSolidAt(g, x, y) || !!(g.guns && g.guns.some((s) => Math.abs(s.x - x) < 11 && Math.abs(s.y - y) < 11)) || !!(g.castle.causeway && inCausewayWall(g.castle, x, y, 3)) },
  inv1: { corner: 2, solid: (g, x, y) => !layer1Walkable(g, x, y) },
  def0: { corner: 2, solid: (g, x, y) => !isOnCourtyardFloor(g.castle, x, y, 8) || inClosedGate(g.castle, x, y, 2) },
  def1: { corner: 2, solid: (g, x, y) => !isOnRampartSurface(g.castle, x, y, g.breached, 5) },
};

/** The surface a unit walks on: attackers and defenders, ground and wall-top. */
export function surfaceOf(u) {
  return (u && u.postLayer !== undefined ? 'def' : 'inv') + (u && u.layer === 1 ? 1 : 0);
}

const BESIDE = [10, 17, 27]; // px beside a hold's wall each size class keeps (its widest body)

/** Fine grid of a surface for the current castle state: clearance (px) from each cell centre to its edge. */
export function fineGrid(g, surf = 'inv0') {
  const nav = g.nav;
  if (!nav.fineS) nav.fineS = {};
  const have = nav.fineS[surf];
  if (have && have.ver === nav.version) return have;
  nav.ensureBuilt(g);
  const S = SURFACES[surf];
  const k0 = S.corner > 0 ? 5 : 1;
  const d = new Float32Array(FN);
  // (only the ground near what has changed is asked again: sim/footprint.js)
  const shapes = shapesOf(g);
  const ask = cellsToAsk(have && have.shapes, shapes, FCELL, FCOLS, FROWS);
  for (let cy = 0; cy < FROWS; cy++) {
    for (let cx = 0; cx < FCOLS; cx++) {
      if (ask && !ask[cy * FCOLS + cx]) { d[cy * FCOLS + cx] = have.clear[cy * FCOLS + cx] === -1 ? 0 : INF; continue; }
      const x = cx * FCELL + FCELL * 0.5;
      const y = cy * FCELL + FCELL * 0.5;
      // any masonry in the cell (centre or a corner) makes it solid: an open cell is then
      // open all over, so a unit following open cells never walks into a wall's edge
      let solid = x < 8 || x > WORLD_W - 8 || y < 8 || y > WORLD_H - 8;
      for (let k = 0; k < k0 && !solid; k++) {
        const sx = x + (k === 0 ? 0 : (k & 1 ? -S.corner : S.corner));
        const sy = y + (k === 0 ? 0 : (k & 2 ? -S.corner : S.corner));
        solid = S.solid(g, sx, sy);
      }
      d[cy * FCOLS + cx] = solid ? 0 : INF;
    }
  }
  // two-pass chamfer distance transform: px from each open cell centre to the nearest solid one
  const A = FCELL;
  const B = FCELL * Math.SQRT2;
  const at = (cx, cy) => (cx < 0 || cy < 0 || cx >= FCOLS || cy >= FROWS ? 0 : d[cy * FCOLS + cx]);
  for (let cy = 0; cy < FROWS; cy++) {
    for (let cx = 0; cx < FCOLS; cx++) {
      const i = cy * FCOLS + cx;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i], at(cx - 1, cy) + A, at(cx - 1, cy - 1) + B, at(cx, cy - 1) + A, at(cx + 1, cy - 1) + B);
    }
  }
  for (let cy = FROWS - 1; cy >= 0; cy--) {
    for (let cx = FCOLS - 1; cx >= 0; cx--) {
      const i = cy * FCOLS + cx;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i], at(cx + 1, cy) + A, at(cx + 1, cy + 1) + B, at(cx, cy + 1) + A, at(cx - 1, cy + 1) + B);
    }
  }
  // centre-to-centre distance minus half a cell: at least the distance to the masonry's edge
  const clear = new Float32Array(FN);
  for (let i = 0; i < FN; i++) {
    clear[i] = d[i] === 0 ? -1 : d[i] - FCELL * 0.5;
    if (surf !== 'inv0' || clear[i] < 0) continue;
    // beside a hold a body needs its whole width: open only to the classes that fit
    const s = besideKeep(g.castle, (i % FCOLS + 0.5) * FCELL, (((i / FCOLS) | 0) + 0.5) * FCELL);
    for (let c = 2; c >= 0; c--) if (s < BESIDE[c]) clear[i] = Math.min(clear[i], MOVE.classClear[c] - 0.1);
  }
  nav.fineS[surf] = { ver: nav.version, shapes, g, surf, solid: S.solid, clear, room: [null, null, null], points: new Map(), builds: 0, buildTick: -1 };
  return nav.fineS[surf];
}

const passable = (F, c, i) => F.clear[i] >= MOVE.classClear[c];
const cellOf = (x, y) => {
  const cx = Math.floor(x / FCELL);
  const cy = Math.floor(y / FCELL);
  return cx < 0 || cy < 0 || cx >= FCOLS || cy >= FROWS ? -1 : cy * FCOLS + cx;
};
const cxOf = (i) => i % FCOLS;
const cyOf = (i) => (i / FCOLS) | 0;
const midX = (i) => cxOf(i) * FCELL + FCELL * 0.5;
const midY = (i) => cyOf(i) * FCELL + FCELL * 0.5;

/** For every cell, how many cells off (in any direction) the nearest one shut to class c is; past the edge all is shut. */
function roomOf(F, c) {
  const d = new Uint8Array(FN), C = FCOLS;
  const least = (a, b, e, f) => { const m = a < b ? a : b, n = e < f ? e : f; return m < n ? m : n; };
  for (let y = 1; y < FROWS - 1; y++) for (let i = y * C + 1; i < y * C + C - 1; i++) {
    if (passable(F, c, i)) d[i] = Math.min(254, least(d[i - 1], d[i - C - 1], d[i - C], d[i - C + 1]) + 1);
  }
  for (let y = FROWS - 2; y > 0; y--) for (let i = y * C + C - 2; i > y * C; i--) {
    if (d[i]) d[i] = Math.min(d[i], least(d[i + 1], d[i + C + 1], d[i + C], d[i + C - 1]) + 1);
  }
  return (F.room[c] = d);
}

/** Straight line from (x1,y1) to (x2,y2) through cells open to class c (4 px samples, no corner cuts). */
function sight(F, c, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  // (in the open: nothing shut anywhere near the line)
  const s = cellOf(x1, y1);
  const room = F.room[c] || roomOf(F, c);
  if (s >= 0 && room[s] > Math.max(Math.abs(dx), Math.abs(dy)) / FCELL + 2) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  let pi = s;
  if (pi < 0 || !passable(F, c, pi)) return false;
  for (let k = 1; k <= n; k++) {
    const i = cellOf(x1 + (dx * k) / n, y1 + (dy * k) / n);
    if (i === pi) continue;
    if (i >= 0 && room[i] > 2) { k += 2 * (room[i] - 2) - 1; pi = i; continue; } // (nothing shut within so many steps)
    if (i < 0 || !passable(F, c, i)) return false;
    if (pi >= 0 && i !== pi) {
      const pcx = cxOf(pi);
      const pcy = cyOf(pi);
      const icx = cxOf(i);
      const icy = cyOf(i);
      if (pcx !== icx && pcy !== icy
        && (!passable(F, c, pcy * FCOLS + icx) || !passable(F, c, icy * FCOLS + pcx))) return false;
    }
    pi = i;
  }
  return true;
}

/** Nothing solid on the straight line (the surface's collision test itself, every 2 px). */
function physClear(F, x1, y1, x2, y2) {
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
  for (let k = 1; k <= n; k++) if (F.solid(F.g, x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n)) return false;
  return true;
}

// ------------------------------------------------------------------ Dijkstra fields
const HEAP_CAP = FN * 8;
const heapId = new Int32Array(HEAP_CAP);
const heapPri = new Float32Array(HEAP_CAP);
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
const NBX = NB.map((d) => d[0]);
const NBY = NB.map((d) => d[1]);
const NBW = NB.map((d) => d[2]);

function buildField(F, c, seeds, goal = null) {
  const dist = new Float32Array(FN).fill(INF);
  const parent = new Int32Array(FN).fill(-1);
  // (Dijkstra over the whole grid, the hottest loop of a crowded siege: the heap and the
  // passability test are written out inline; same order, same sums as the plain version)
  const clear = F.clear;
  const need = MOVE.classClear[c];
  const step = FCELL;
  let n = 0;
  for (const s0 of seeds) {
    if (dist[s0] === 0) continue;
    dist[s0] = 0;
    if (n >= HEAP_CAP) continue;
    let i = n++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heapPri[up] <= 0) break;
      heapId[i] = heapId[up]; heapPri[i] = heapPri[up]; i = up;
    }
    heapId[i] = s0; heapPri[i] = 0;
  }
  while (n > 0) {
    const p = heapPri[0];
    // pop
    const u = heapId[0];
    {
      const lastId = heapId[--n];
      const lastP = heapPri[n];
      let i = 0;
      for (;;) {
        let ch = i * 2 + 1;
        if (ch >= n) break;
        if (ch + 1 < n && heapPri[ch + 1] < heapPri[ch]) ch++;
        if (heapPri[ch] >= lastP) break;
        heapId[i] = heapId[ch]; heapPri[i] = heapPri[ch]; i = ch;
      }
      heapId[i] = lastId; heapPri[i] = lastP;
    }
    if (p > dist[u]) continue;
    const ux = u % FCOLS;
    const uy = (u / FCOLS) | 0;
    const du = dist[u];
    for (let k = 0; k < 8; k++) {
      const ox = NBX[k];
      const oy = NBY[k];
      const vx = ux + ox;
      const vy = uy + oy;
      if (vx < 0 || vy < 0 || vx >= FCOLS || vy >= FROWS) continue;
      const v = vy * FCOLS + vx;
      if (!(clear[v] >= need)) continue;
      if (ox && oy && (!(clear[uy * FCOLS + vx] >= need) || !(clear[vy * FCOLS + ux] >= need))) continue;
      const nd = du + NBW[k] * step;
      if (nd < dist[v]) {
        dist[v] = nd; parent[v] = u;
        // push
        if (n >= HEAP_CAP) continue;
        let i = n++;
        while (i > 0) {
          const up = (i - 1) >> 1;
          if (heapPri[up] <= nd) break;
          heapId[i] = heapId[up]; heapPri[i] = heapPri[up]; i = up;
        }
        heapId[i] = v; heapPri[i] = nd;
      }
    }
  }
  return { F, c, dist, parent, aim: new Float32Array(FN * 2), aimDone: new Uint8Array(FN), goal };
}

/**
 * Where a cell's units aim: the farthest cell upstream still in straight sight (or the goal
 * itself), so headings are any-angle rather than one of 8 neighbours. NaN = a goal cell.
 */
function cellAim(fl, i) {
  if (fl.aimDone[i]) return;
  fl.aimDone[i] = 1;
  const { F, c, parent } = fl;
  const x = midX(i);
  const y = midY(i);
  let best = -1;
  let k = parent[i];
  for (let s = 0; k >= 0 && s < PULL_STEPS; s++) {
    if (!sight(F, c, x, y, midX(k), midY(k))) break;
    best = k;
    if (parent[k] < 0) break;
    k = parent[k];
  }
  let tx = NaN;
  let ty = NaN;
  if (fl.goal && (best < 0 || parent[best] < 0) && sight(F, c, x, y, fl.goal.x, fl.goal.y)) {
    tx = fl.goal.x; ty = fl.goal.y;
  } else if (best >= 0) {
    tx = midX(best); ty = midY(best);
  } else if (parent[i] >= 0) {
    tx = midX(parent[i]); ty = midY(parent[i]);
  }
  fl.aim[i * 2] = tx;
  fl.aim[i * 2 + 1] = ty;
}

/**
 * Direction at a world point. Each of the four surrounding cells the unit can walk straight
 * to votes (weighted by nearness): for the point that cell aims at if the unit can walk
 * straight there too, else for the cell's own centre — so a unit only ever steers along a
 * line it can actually walk, and headings blend smoothly between cells. A unit standing
 * in masonry's cell (pressed to a wall face) first steps out to the best open cell beside it.
 * dist is the path length to the goal in px.
 */
function sampleField(fl, x, y) {
  const { F, dist } = fl;
  const own = cellOf(x, y);
  if (own < 0) return NO;
  if (passable(F, 0, own)) {
    const fx = x / FCELL - 0.5;
    const fy = y / FCELL - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    let sx = 0;
    let sy = 0;
    let ws = 0;
    let ds = 0;
    let atGoal = 0;
    for (let b = 0; b < 2; b++) {
      for (let a = 0; a < 2; a++) {
        const cx = x0 + a;
        const cy = y0 + b;
        if (cx < 0 || cy < 0 || cx >= FCOLS || cy >= FROWS) continue;
        const i = cy * FCOLS + cx;
        if (dist[i] >= INF) continue;
        const mx = midX(i);
        const my = midY(i);
        if (!sight(F, 0, x, y, mx, my)) continue;
        const w = (a ? tx : 1 - tx) * (b ? ty : 1 - ty) + 1e-4;
        cellAim(fl, i);
        let px = fl.aim[i * 2];
        let py = fl.aim[i * 2 + 1];
        ws += w;
        ds += dist[i] * w;
        if (Number.isNaN(px)) { atGoal += w; continue; }
        // aim out of straight sight from here (a corner grazed): the next cell down the
        // field instead, never the cell's own centre, which may lie behind the unit
        if (!sight(F, 0, x, y, px, py)) {
          const pi = fl.parent[i];
          if (pi < 0 || !sight(F, 0, x, y, midX(pi), midY(pi))) continue;
          px = midX(pi); py = midY(pi);
        }
        const dx = px - x;
        const dy = py - y;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) continue;
        sx += (dx / len) * w;
        sy += (dy / len) * w;
      }
    }
    if (ws > 0) {
      const len = Math.hypot(sx, sy);
      if (len > 0.05 && atGoal < ws * 0.5) return { vx: sx / len, vy: sy / len, dist: ds / ws, ok: true };
      if (atGoal > 0) return { vx: 0, vy: 0, dist: ds / ws, ok: true }; // at the goal
    }
  }
  // pressed into masonry's cell, or nothing reachable in sight: make for the best open cell nearby
  const ccx = cxOf(own);
  const ccy = cyOf(own);
  let best = -1;
  let bestS = INF;
  for (let r = 1; r <= 3 && best < 0; r++) {
    for (let cy = ccy - r; cy <= ccy + r; cy++) {
      for (let cx = ccx - r; cx <= ccx + r; cx++) {
        if (Math.max(Math.abs(cx - ccx), Math.abs(cy - ccy)) !== r) continue;
        if (cx < 0 || cy < 0 || cx >= FCOLS || cy >= FROWS) continue;
        const i = cy * FCOLS + cx;
        if (dist[i] >= INF || !passable(F, 0, i)) continue;
        const s = dist[i] + Math.hypot(midX(i) - x, midY(i) - y);
        if (s < bestS && physClear(F, x, y, midX(i), midY(i))) { bestS = s; best = i; }
      }
    }
  }
  if (best < 0) return NO;
  const dx = midX(best) - x;
  const dy = midY(best) - y;
  const len = Math.hypot(dx, dy) || 1;
  return { vx: dx / len, vy: dy / len, dist: dist[best] + len, ok: true };
}

// ------------------------------------------------------------------ point goals
function nearestOpen(F, c, x, y, maxR = 3) {
  const ci = cellOf(x, y);
  if (ci < 0) return -1;
  if (passable(F, c, ci)) return ci;
  const ccx = cxOf(ci);
  const ccy = cyOf(ci);
  let best = -1;
  let bestD = INF;
  for (let cy = ccy - maxR; cy <= ccy + maxR; cy++) {
    for (let cx = ccx - maxR; cx <= ccx + maxR; cx++) {
      if (cx < 0 || cy < 0 || cx >= FCOLS || cy >= FROWS) continue;
      const i = cy * FCOLS + cx;
      if (!passable(F, c, i)) continue;
      const d = Math.hypot(cx - ccx, cy - ccy);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return best;
}

function pointField(g, F, c, tx, ty) {
  const key = c * 100000 + ((ty >> 4) * 1000 + (tx >> 4));
  let fl = F.points.get(key);
  if (fl) {
    F.points.delete(key); // most recently used goes to the back
    F.points.set(key, fl);
    return fl;
  }
  if (F.buildTick !== g.tick) { F.buildTick = g.tick; F.builds = 0; }
  if (F.builds >= BUILDS_PER_TICK) return null;
  F.builds++;
  const seed = nearestOpen(F, c, tx, ty);
  if (seed < 0) return null;
  fl = buildField(F, c, [seed], { x: tx, y: ty });
  F.points.set(key, fl);
  if (F.points.size > MAX_POINT_FIELDS) F.points.delete(F.points.keys().next().value);
  return fl;
}

/**
 * Which way should unit u walk to reach (tx, ty)? Straight at it when it is in plain sight;
 * otherwise down the shared flow field for that goal (falling back to a smaller size class
 * when no route fits its body). ok=false: no answer this tick (the caller's coarse route).
 */
export function flowToward(g, u, tx, ty, surf = surfaceOf(u)) {
  if (cellOf(u.x, u.y) < 0) return NO;
  if (surf === 'inv0' && u.layer !== 0) return NO;
  const F = fineGrid(g, surf);
  // defenders' surface tests already hold a body off the edges: one class fits them all
  for (let c = surf[0] === 'd' ? 0 : sizeClass(u); c >= 0; c--) {
    if (sight(F, c, u.x, u.y, tx, ty)) {
      const dx = tx - u.x;
      const dy = ty - u.y;
      const len = Math.hypot(dx, dy) || 1;
      return { vx: dx / len, vy: dy / len, dist: len, ok: true };
    }
    const fl = pointField(g, F, c, tx, ty);
    if (!fl) continue;
    const s = sampleField(fl, u.x, u.y);
    if (s.ok) return s;
  }
  return NO;
}

// ------------------------------------------------------------------ goal families
/**
 * A shared goal (the hold, a wall's approach) seeded from the coarse nav cells the old
 * field used. Fields per size class are built on first use.
 */
export function makeFamily(g, coarseSeeds, coarseCols, coarseCell, surf = 'inv0') {
  return { fineFamily: true, g, surf, coarseSeeds, coarseCols, coarseCell, byClass: [null, null, null], ver: -1 };
}

function familyField(fam, c) {
  const F = fineGrid(fam.g, fam.surf);
  if (fam.ver !== F.ver) { fam.ver = F.ver; fam.byClass = [null, null, null]; }
  if (fam.byClass[c]) return fam.byClass[c];
  const seeds = [];
  const k = fam.coarseCell / FCELL;
  for (const ci of fam.coarseSeeds) {
    const ccx = ci % fam.coarseCols;
    const ccy = (ci / fam.coarseCols) | 0;
    for (let oy = 0; oy < k; oy++) {
      for (let ox = 0; ox < k; ox++) {
        const fx = ccx * k + ox;
        const fy = ccy * k + oy;
        if (fx >= FCOLS || fy >= FROWS) continue;
        const i = fy * FCOLS + fx;
        if (passable(F, c, i)) seeds.push(i);
      }
    }
  }
  fam.byClass[c] = buildField(F, c, seeds);
  return fam.byClass[c];
}

/** sampleFlow's answer for a family: dist in coarse (16 px) cells. */
export function sampleFamily(fam, u, x, y) {
  if (cellOf(x, y) < 0) return NO;
  const k = sizeClass(u), ver = fineGrid(fam.g, fam.surf).ver;
  if (last.fam === fam && last.x === x && last.y === y && last.k === k && last.ver === ver) return last.s;
  last.fam = fam; last.x = x; last.y = y; last.k = k; last.ver = ver;
  return (last.s = askFamily(fam, k, x, y));
}
const last = { fam: null, x: 0, y: 0, k: 0, ver: -1, s: NO }; // (one unit often asks the same twice over)

function askFamily(fam, k, x, y) {
  for (let c = k; c >= 0; c--) {
    const s = sampleField(familyField(fam, c), x, y);
    if (s.ok) return { vx: s.vx, vy: s.vy, dist: s.dist / fam.coarseCell, ok: true };
  }
  return NO;
}

/** Can a unit of u's size stand at (x, y)? (fine-grid clearance for its size class) */
export function openFor(g, u, x, y, surf = surfaceOf(u)) {
  if (u.layer === 2) return true; // (in the air)
  const F = fineGrid(g, surf);
  const i = cellOf(x, y);
  // (defenders' surface tests already hold a body off the edges, as in flowToward)
  return i >= 0 && passable(F, surf[0] === 'd' ? 0 : sizeClass(u), i);
}
