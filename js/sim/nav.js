// js/sim/nav.js
// Dual-layer navigation grid, Dijkstra flow fields, and string-pulled A* pathfinding
// for ground invaders, rampart units, defenders (across staircases), and siege engines.

import {
  WORLD_W, WORLD_H, isOnCourtyardFloor, isOnRampartSurface,
  isInOuterFootprintAsym, isInTowerFootprint, getKeeps, keepStairsOf, inCausewayWall, inClosedGate,
} from '../castles.js';
import { clamp, dist } from '../utils.js';
import {
  isOnBattlefield, invaderSolidAt, pointInCliffs, layer1Walkable,
} from './movement.js';
import { getSegment } from './state.js';
import { makeFamily, sampleFamily } from './flow.js';
import { shapesOf, cellsToAsk } from './footprint.js';

export const CELL = 16;
export const COLS = Math.ceil(WORLD_W / CELL); // 80
export const ROWS = Math.ceil(WORLD_H / CELL); // 45
export const GRID_N = COLS * ROWS;             // 3600

const INF = 1e9;

// Pre-allocated stamp-based A* scratch buffers
const _gScore = new Float32Array(GRID_N);
const _parent = new Int32Array(GRID_N);
const _seenStamp = new Uint32Array(GRID_N);
const _closedStamp = new Uint32Array(GRID_N);
const _heapIds = new Int32Array(GRID_N);
const _heapPri = new Float32Array(GRID_N);
const _avoidEngGrid = new Uint8Array(GRID_N);
const _ENG_R = { ladder: 18, ram: 28, tower: 34 };
let _astarStamp = 1;
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

export function worldToCell(x, y) {
  return {
    cx: clamp(Math.floor(x / CELL), 0, COLS - 1),
    cy: clamp(Math.floor(y / CELL), 0, ROWS - 1),
  };
}

export function cellToWorld(cx, cy) {
  return { x: cx * CELL + CELL * 0.5, y: cy * CELL + CELL * 0.5 };
}

export function cellIdx(cx, cy) {
  return cy * COLS + cx;
}

function insideBreachRect(g, x, y, pad = -6) {
  if (!g.breached || g.breached.size === 0) return false;
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (seg && x >= seg.x - pad && x <= seg.x + seg.w + pad && y >= seg.y - pad && y <= seg.y + seg.h + pad) {
      return true;
    }
  }
  return false;
}

function insideOuterPadded(castle, x, y, pad) {
  return isInOuterFootprint(castle, x, y, pad);
}

/**
 * True when a unit standing at (x, y) — possibly in a blocked cell, e.g. hugging a thin
 * wall — can walk straight to (tx, ty): every cell the line crosses after its own is open.
 * Keeps "nearest open cell" lookups from picking one on the far side of a wall.
 */
function walkableFrom(grid, x, y, tx, ty) {
  const c0x = Math.max(0, Math.min(COLS - 1, (x / CELL) | 0));
  const c0y = Math.max(0, Math.min(ROWS - 1, (y / CELL) | 0));
  const dx = tx - x;
  const dy = ty - y;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  let pcx = c0x;
  let pcy = c0y;
  for (let i = 1; i <= steps; i++) {
    const px = x + dx * i / steps;
    const py = y + dy * i / steps;
    if (grid.solidAt && grid.solidAt(px, py)) return false;
    const cx = Math.max(0, Math.min(COLS - 1, (px / CELL) | 0));
    const cy = Math.max(0, Math.min(ROWS - 1, (py / CELL) | 0));
    if (cx === c0x && cy === c0y) continue;
    if (grid[cy * COLS + cx] !== 1) return false;
    // no corner cutting, out of its own cell too: a diagonal past a wall's tip clips it
    if (cx !== pcx && cy !== pcy
        && (grid[cy * COLS + pcx] !== 1 || grid[pcy * COLS + cx] !== 1)) return false;
    pcx = cx;
    pcy = cy;
  }
  return true;
}

// fromX/fromY: the unit's own position (the cell must be walkable to from there);
// toX/toY: where it is heading — among equally near cells, take the one on the way
// rather than one behind it (otherwise a unit on a cell edge steps back and forth).
export function findNearestWalkableCell(grid, cx0, cy0, maxR = 4, fromX = null, fromY = null, toX = null, toY = null) {
  const i0 = cellIdx(cx0, cy0);
  if (grid[i0] === 1) return i0;
  let best = -1;
  let bestD2 = Infinity;
  for (let r = 1; r <= maxR; r++) {
    const minX = Math.max(0, cx0 - r);
    const maxX = Math.min(COLS - 1, cx0 + r);
    const minY = Math.max(0, cy0 - r);
    const maxY = Math.min(ROWS - 1, cy0 + r);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        if (cx !== minX && cx !== maxX && cy !== minY && cy !== maxY) continue;
        const idx = cellIdx(cx, cy);
        if (grid[idx] !== 1) continue;
        const wx = cx * CELL + CELL * 0.5;
        const wy = cy * CELL + CELL * 0.5;
        if (fromX !== null && !walkableFrom(grid, fromX, fromY, wx, wy)) continue;
        const d2 = toX !== null
          ? Math.hypot(wx - fromX, wy - fromY) + Math.hypot(toX - wx, toY - wy)
          : (cx - cx0) * (cx - cx0) + (cy - cy0) * (cy - cy0);
        if (d2 < bestD2) { bestD2 = d2; best = idx; }
      }
    }
    if (best !== -1) return best;
  }
  return -1;
}

/**
 * Checks whether the straight segment from (x1, y1) to (x2, y2) stays in walkable
 * cells on `grid` without cutting diagonally across blocked corners.
 */
export function hasGridLOS(grid, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  let pcx = Math.max(0, Math.min(COLS - 1, (x1 / CELL) | 0));
  let pcy = Math.max(0, Math.min(ROWS - 1, (y1 / CELL) | 0));
  if (grid[pcy * COLS + pcx] !== 1) return false;
  if (len < 1) return true;
  const steps = Math.max(2, Math.ceil(len / 6));
  const invSteps = 1 / steps;
  for (let i = 1; i <= steps; i++) {
    const t = i * invSteps;
    const cx = Math.max(0, Math.min(COLS - 1, ((x1 + dx * t) / CELL) | 0));
    const cy = Math.max(0, Math.min(ROWS - 1, ((y1 + dy * t) / CELL) | 0));
    if (grid[cy * COLS + cx] !== 1) return false;
    if (cx !== pcx && cy !== pcy) {
      if (grid[cy * COLS + pcx] !== 1 || grid[pcy * COLS + cx] !== 1) return false;
    }
    pcx = cx;
    pcy = cy;
  }
  return true;
}

/**
 * The flow toward a shared goal at (x, y) for unit u: { vx, vy, dist, ok }. Goal fields are
 * the fine flow fields' families (flow.js makeFamily), dist in coarse cells.
 */
export function sampleFlow(grid, field, x, y, u = null) {
  if (!field) return { vx: 0, vy: 0, dist: INF, ok: false };
  return sampleFamily(field, u, x, y);
}

/**
 * Single-layer A* search on `grid` with octile heuristic, strict no-corner-cutting,
 * and LOS string-pulling. Returns array of `{ x, y }` waypoints or `null`.
 */
export function findGridPath(grid, sx, sy, tx, ty) {
  const scx = Math.max(0, Math.min(COLS - 1, (sx / CELL) | 0));
  const scy = Math.max(0, Math.min(ROWS - 1, (sy / CELL) | 0));
  const tcx = Math.max(0, Math.min(COLS - 1, (tx / CELL) | 0));
  const tcy = Math.max(0, Math.min(ROWS - 1, (ty / CELL) | 0));
  const startIdx = findNearestWalkableCell(grid, scx, scy, 4, sx, sy, tx, ty);
  const goalIdx = findNearestWalkableCell(grid, tcx, tcy, 4);
  if (startIdx === -1 || goalIdx === -1) return null;
  if (startIdx === goalIdx) return [{ x: tx, y: ty }];

  _astarStamp++;
  if (_astarStamp >= 0xffffffff) {
    _seenStamp.fill(0);
    _closedStamp.fill(0);
    _astarStamp = 1;
  }
  const stamp = _astarStamp;

  const gx = goalIdx % COLS;
  const gy = (goalIdx - gx) / COLS;

  _seenStamp[startIdx] = stamp;
  _gScore[startIdx] = 0;
  _parent[startIdx] = -1;

  const sx0 = startIdx % COLS;
  const sy0 = (startIdx - sx0) / COLS;
  const dx0 = Math.abs(sx0 - gx);
  const dy0 = Math.abs(sy0 - gy);
  let heapSize = 1;
  _heapIds[0] = startIdx;
  _heapPri[0] = Math.max(dx0, dy0) + 0.41421356 * Math.min(dx0, dy0);

  let found = false;
  while (heapSize > 0) {
    const u = _heapIds[0];
    heapSize--;
    if (heapSize > 0) {
      const lastId = _heapIds[heapSize];
      const lastP = _heapPri[heapSize];
      let i = 0;
      while (true) {
        const l = (i << 1) + 1;
        if (l >= heapSize) break;
        const r = l + 1;
        let c = l;
        if (r < heapSize && _heapPri[r] < _heapPri[l]) c = r;
        if (_heapPri[c] >= lastP) break;
        _heapIds[i] = _heapIds[c];
        _heapPri[i] = _heapPri[c];
        i = c;
      }
      _heapIds[i] = lastId;
      _heapPri[i] = lastP;
    }

    if (u === goalIdx) { found = true; break; }
    if (_closedStamp[u] === stamp) continue;
    _closedStamp[u] = stamp;

    const ux = u % COLS;
    const uy = (u - ux) / COLS;
    const gu = _gScore[u];

    for (let k = 0; k < DIRS.length; k++) {
      const d = DIRS[k];
      const nx = ux + d[0];
      const ny = uy + d[1];
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      const v = ny * COLS + nx;
      if (_closedStamp[v] === stamp || grid[v] !== 1) continue;
      if (d[0] !== 0 && d[1] !== 0) {
        if (grid[uy * COLS + nx] !== 1 || grid[ny * COLS + ux] !== 1) continue;
      }
      const ng = gu + d[2];
      if (_seenStamp[v] !== stamp || ng < _gScore[v]) {
        _seenStamp[v] = stamp;
        _gScore[v] = ng;
        _parent[v] = u;
        const hdx = Math.abs(nx - gx);
        const hdy = Math.abs(ny - gy);
        const pri = ng + Math.max(hdx, hdy) + 0.41421356 * Math.min(hdx, hdy);
        let hi = heapSize++;
        while (hi > 0) {
          const p = (hi - 1) >> 1;
          if (_heapPri[p] <= pri) break;
          _heapIds[hi] = _heapIds[p];
          _heapPri[hi] = _heapPri[p];
          hi = p;
        }
        _heapIds[hi] = v;
        _heapPri[hi] = pri;
      }
    }
  }

  if (!found) return null;

  const raw = [];
  let cur = goalIdx;
  while (cur !== -1) {
    const cx = cur % COLS;
    const cy = (cur - cx) / COLS;
    raw.push(cellToWorld(cx, cy));
    if (cur === startIdx) break;
    cur = _parent[cur];
  }
  raw.reverse();

  const startWalkable = grid[scy * COLS + scx] === 1;
  if (startWalkable) raw[0] = { x: sx, y: sy };

  const pts = [{ x: sx, y: sy }];
  let anchor = 0;
  while (anchor < raw.length - 1) {
    let farthest = anchor + 1;
    for (let probe = raw.length - 1; probe > anchor + 1; probe--) {
      if (hasGridLOS(grid, raw[anchor].x, raw[anchor].y, raw[probe].x, raw[probe].y)) {
        farthest = probe;
        break;
      }
    }
    pts.push(raw[farthest]);
    anchor = farthest;
  }

  const out = pts.slice(1);
  // standing in a blocked cell (a wall or tower edge): only detour to the open cell's
  // centre when the way to the next waypoint isn't clear from where it actually stands
  if (!startWalkable && out.length && !walkableFrom(grid, sx, sy, out[0].x, out[0].y)) {
    if (dist(sx, sy, raw[0].x, raw[0].y) > 4) out.unshift(raw[0]);
  }
  const goalCenter = cellToWorld(gx, gy);
  const goalCellIdx = tcy * COLS + tcx;
  const last = out.length ? out[out.length - 1] : { x: sx, y: sy };
  if (grid[goalCellIdx] === 1 && hasGridLOS(grid, last.x, last.y, tx, ty)) {
    if (out.length && dist(last.x, last.y, goalCenter.x, goalCenter.y) < 1) {
      out[out.length - 1] = { x: tx, y: ty };
    } else {
      out.push({ x: tx, y: ty });
    }
  } else if (!out.length) {
    out.push(goalCenter);
  }
  return out;
}

function pathLength(sx, sy, pts) {
  if (!pts || !pts.length) return INF;
  let total = 0;
  let px = sx;
  let py = sy;
  for (let i = 0; i < pts.length; i++) {
    total += dist(px, py, pts[i].x, pts[i].y);
    px = pts[i].x;
    py = pts[i].y;
  }
  return total;
}

const ROOM_DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);

export function createNav(g) {
  const nav = {
    version: 0,
    builtVersion: -1,
    invGround: new Uint8Array(GRID_N),
    engineGrid: new Uint8Array(GRID_N),
    defL0: new Uint8Array(GRID_N),
    defL1: new Uint8Array(GRID_N),
    invL1: new Uint8Array(GRID_N),
    roomGridL0: new Float32Array(GRID_N),
    roomGridL1: new Float32Array(GRID_N),
    keepField: null,
    keepFields: new Map(),
    stairField: null,
    segFields: new Map(),

    markDirty() {
      nav.version++;
      nav.keepField = null;
      nav.keepFields.clear();
      nav.stairField = null;
      nav.segFields.clear();
    },

    ensureBuilt(game = g) {
      if (nav.builtVersion === nav.version) return;
      nav.builtVersion = nav.version;
      const castle = game.castle;
      // fine-grained masonry test for lookups that start inside a blocked cell
      nav.invGround.solidAt = (x, y) => invaderSolidAt(game, x, y);

      // (only the ground near what has changed is asked again: sim/footprint.js)
      const shapes = shapesOf(game);
      const ask = cellsToAsk(nav.shapes, shapes, CELL, COLS, ROWS);
      nav.shapes = shapes;
      const raw = nav.raw || (nav.raw = { defL0: new Uint8Array(GRID_N), defL1: new Uint8Array(GRID_N), invL1: new Uint8Array(GRID_N) });
      for (let cy = 0; cy < ROWS; cy++) {
        for (let cx = 0; cx < COLS; cx++) {
          const i = cy * COLS + cx;
          if (ask && !ask[i]) continue;
          const x = cx * CELL + CELL * 0.5;
          const y = cy * CELL + CELL * 0.5;

          // 1. Layer 0 ground invaders
          const inBoundsInv = x >= 8 && x <= WORLD_W - 8 && y >= 8 && y <= WORLD_H - 8;
          nav.invGround[i] = (
            inBoundsInv
            && !invaderSolidAt(game, x, y)
            && !invaderSolidAt(game, x - 4, y)
            && !invaderSolidAt(game, x + 4, y)
            && !invaderSolidAt(game, x, y - 4)
            && !invaderSolidAt(game, x, y + 4)
            // the causeway parapet is thinner than a cell: mark every cell it touches
            // (as the engine grid does), or diagonal steps slip through it
            && !(castle.causeway && inCausewayWall(castle, x, y, 8))
          ) ? 1 : 0;

          // 2. Siege engines (outside castle footprint + towers + cliffs)
          const inBoundsEng = x >= 16 && x <= WORLD_W - 16 && y >= 16 && y <= WORLD_H - 16;
          nav.engineGrid[i] = (
            inBoundsEng
            && !isInOuterFootprintAsym(castle, x, y, 14, 22, 14, 14)
            && !isInTowerFootprint(castle, x, y, 14, 20)
            && !pointInCliffs(castle, x, y, 8)
            && !(castle.causeway && inCausewayWall(castle, x, y, 8))
          ) ? 1 : 0;

          // 3. Layer 0 & Layer 1 defenders (strict surface separation; stairs act as explicit portals)
          raw.defL0[i] = isOnCourtyardFloor(castle, x, y, 8) && !inClosedGate(castle, x, y, 2) ? 1 : 0;
          raw.defL1[i] = isOnRampartSurface(castle, x, y, game.breached, 5) ? 1 : 0;

          // 4. Layer 1 invaders (ramparts, towers, stairs, excluding breached gaps)
          raw.invL1[i] = layer1Walkable(game, x, y) ? 1 : 0;

          // 5. Perf-4 clearance lookup (8 radial probes at 24px around cell center)
          let freeL0 = 0;
          let freeL1 = 0;
          for (const [dx, dy] of ROOM_DIRS) {
            const px = x + dx * 24;
            const py = y + dy * 24;
            if (isOnBattlefield(px, py, 2) && !invaderSolidAt(game, px, py)) freeL0++;
            if (layer1Walkable(game, px, py)) freeL1++;
          }
          nav.roomGridL0[i] = clamp((freeL0 / 8 - 0.5) / 0.5, 0, 1);
          nav.roomGridL1[i] = clamp((freeL1 / 8 - 0.5) / 0.5, 0, 1);
        }
      }

      nav.defL0.set(raw.defL0);
      nav.defL1.set(raw.defL1);
      nav.invL1.set(raw.invL1);

      // Two neighbouring wall-walk cells only link when a unit can walk straight between their
      // centres: a sliver of open air thinner than a cell (a stair fan set against a wall's
      // face, a tower beside a stair) must not join two surfaces the art keeps apart.
      const l1 = nav.invL1;
      const cracked = [];
      for (let i = 0; i < GRID_N; i++) {
        if (l1[i] !== 1) continue;
        const cx = i % COLS;
        const cy = (i / COLS) | 0;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          if (cx + dx >= COLS || cy + dy >= ROWS) continue;
          const j = i + dx + dy * COLS;
          if (l1[j] !== 1) continue;
          const x0 = cx * CELL + CELL * 0.5;
          const y0 = cy * CELL + CELL * 0.5;
          for (let k = 2; k < CELL; k += 2) {
            if (!layer1Walkable(game, x0 + dx * k, y0 + dy * k)) { cracked.push(i, j); break; }
          }
        }
      }
      for (const i of cracked) l1[i] = 0;

      // Guarantee portal anchor cells are always traversable on their respective grids.
      for (const s of castle.stairs) {
        const topC = worldToCell(s.topPt.x, s.topPt.y);
        const topI = cellIdx(topC.cx, topC.cy);
        nav.invL1[topI] = 1;
        nav.defL1[topI] = 1;

        const botC = worldToCell(s.botPt.x, s.botPt.y);
        nav.defL0[cellIdx(botC.cx, botC.cy)] = 1;
      }
      for (const k of getKeeps(castle)) {
        const kd = worldToCell(k.door.x, k.door.y);
        nav.defL0[cellIdx(kd.cx, kd.cy)] = 1;
      }
    },
  };

  return nav;
}

/**
 * Ground flow field toward the holds. With `keepDef` it leads to that hold only; without it,
 * to whichever living hold is closest by path (fallen holds are no longer a goal).
 */
export function getKeepFlow(g, keepDef = null) {
  g.nav.ensureBuilt(g);
  if (!keepDef && g.nav.keepField) return g.nav.keepField;
  if (keepDef && g.nav.keepFields.has(keepDef.id)) return g.nav.keepFields.get(keepDef.id);

  const seeds = [];
  // a hold on a walled platform is reached by the foot of the platform's stair
  const kss = keepStairsOf(g.castle);
  if (kss.length) {
    for (const ks of kss) {
      const c0 = worldToCell(ks.botPt.x - 20, ks.botPt.y - 20);
      const c1 = worldToCell(ks.botPt.x + 20, ks.botPt.y + 20);
      for (let cy = c0.cy; cy <= c1.cy; cy++) {
        for (let cx = c0.cx; cx <= c1.cx; cx++) {
          const idx = cellIdx(cx, cy);
          if (g.nav.invGround[idx] === 1) seeds.push(idx);
        }
      }
    }
    const field = makeFamily(g, seeds, COLS, CELL);
    if (keepDef) g.nav.keepFields.set(keepDef.id, field);
    else g.nav.keepField = field;
    return field;
  }
  const targets = keepDef ? [keepDef] : (g.keeps ? g.keeps.filter((s) => !s.fallen).map((s) => s.def) : [g.castle.keep]);
  if (!targets.length) targets.push(g.castle.keep);
  const cyRect = g.castle.courtyard;
  for (const k of targets) {
    const minX = Math.max(cyRect.x, k.x - 24);
    const maxX = Math.min(cyRect.x + cyRect.w, k.x + k.w + 24);
    const minY = Math.max(cyRect.y, k.y - 24);
    const maxY = Math.min(cyRect.y + cyRect.h, k.y + k.h + 24);
    const c0 = worldToCell(minX, minY);
    const c1 = worldToCell(maxX, maxY);
    for (let cy = c0.cy; cy <= c1.cy; cy++) {
      for (let cx = c0.cx; cx <= c1.cx; cx++) {
        const idx = cellIdx(cx, cy);
        if (g.nav.invGround[idx] !== 1) continue;
        const wp = cellToWorld(cx, cy);
        const dx = Math.max(k.x - wp.x, 0, wp.x - (k.x + k.w));
        const dy = Math.max(k.y - wp.y, 0, wp.y - (k.y + k.h));
        if (Math.hypot(dx, dy) <= 24) seeds.push(idx);
      }
    }
  }
  const field = makeFamily(g, seeds, COLS, CELL);
  if (keepDef) g.nav.keepFields.set(keepDef.id, field);
  else g.nav.keepField = field;
  return field;
}

export function getStairFlow(g) {
  g.nav.ensureBuilt(g);
  if (g.nav.stairField) return g.nav.stairField;

  const seeds = [];
  for (const s of g.castle.stairs) {
    const c = worldToCell(s.topPt.x, s.topPt.y);
    const idx = findNearestWalkableCell(g.nav.invL1, c.cx, c.cy, 2);
    if (idx !== -1) seeds.push(idx);
  }
  g.nav.stairField = makeFamily(g, seeds, COLS, CELL, 'inv1');
  return g.nav.stairField;
}

export function getSegmentFlow(g, segId) {
  g.nav.ensureBuilt(g);
  let field = g.nav.segFields.get(segId);
  if (field) return field;

  const seg = getSegment(g, segId);
  if (!seg) return null;

  const seeds = [];
  let minX = seg.x;
  let maxX = seg.x + seg.w;
  let minY = seg.y;
  let maxY = seg.y + seg.h;

  if (seg.approachDir === 'down') {
    minY = seg.y - 32;
    maxY = seg.y - 10;
  } else if (seg.approachDir === 'up') {
    minY = seg.y + seg.h + 20;
    maxY = seg.y + seg.h + 44;
  } else if (seg.approachDir === 'right') {
    minX = seg.x - 32;
    maxX = seg.x - 10;
  } else if (seg.approachDir === 'left') {
    minX = seg.x + seg.w + 10;
    maxX = seg.x + seg.w + 32;
  }

  const c0 = worldToCell(minX, minY);
  const c1 = worldToCell(maxX, maxY);
  for (let cy = c0.cy; cy <= c1.cy; cy++) {
    for (let cx = c0.cx; cx <= c1.cx; cx++) {
      const idx = cellIdx(cx, cy);
      if (g.nav.invGround[idx] === 1) seeds.push(idx);
    }
  }
  if (!seeds.length && seg.dockPoint) {
    const dc = worldToCell(seg.dockPoint.x, seg.dockPoint.y);
    const near = findNearestWalkableCell(g.nav.invGround, dc.cx, dc.cy, 3);
    if (near !== -1) seeds.push(near);
  }
  field = makeFamily(g, seeds, COLS, CELL);
  g.nav.segFields.set(segId, field);
  return field;
}

export function findEnginePath(g, sx, sy, tx, ty) {
  g.nav.ensureBuilt(g);
  return findGridPath(g.nav.engineGrid, sx, sy, tx, ty);
}

/** How far an engine rolls from `pt` to anywhere, in px: one flood over its ground, then ask it for each point. */
export function engineWalks(g, pt) {
  g.nav.ensureBuilt(g);
  const grid = g.nav.engineGrid, D = new Float32Array(COLS * ROWS).fill(Infinity), rings = [[]];
  const at = (p) => { const c = worldToCell(clamp(p.x, 1, COLS * CELL - 1), clamp(p.y, 1, ROWS * CELL - 1)); return findNearestWalkableCell(grid, c.cx, c.cy, 4); };
  const s = at(pt);
  if (s >= 0) { D[s] = 0; rings[0].push(s); }
  for (let k = 0; k < rings.length; k++) for (const i of rings[k] || []) { // (rings half a cell apart)
    if (D[i] < k / 2 - 1e-3) continue;
    const cx = i % COLS, cy = (i - cx) / COLS;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const x = cx + a, y = cy + b, j = y * COLS + x;
      if ((!a && !b) || x < 0 || y < 0 || x >= COLS || y >= ROWS || !grid[j]) continue;
      if (a && b && !(grid[cy * COLS + x] && grid[y * COLS + cx])) continue;
      const d = D[i] + (a && b ? 1.414 : 1);
      if (d < D[j] - 1e-3) { D[j] = d; const r = Math.floor(d * 2); (rings[r] || (rings[r] = [])).push(j); }
    }
  }
  return (p) => { const i = at(p); return i < 0 ? Infinity : D[i] * CELL; };
}

/**
 * Engine A* detour avoiding live stationary (docked / attacking) siege engines
 * when a corridor is too tight to pass through.
 */
export function findEnginePathAvoiding(g, sx, sy, tx, ty, selfId, rSelf = 24) {
  g.nav.ensureBuilt(g);
  _avoidEngGrid.set(g.nav.engineGrid);

  for (const other of g.sieges) {
    if (other.id === selfId || other.remove || other.state === 'destroyed') continue;
    if (other.state !== 'docked' && other.state !== 'attack') continue;
    const pad = (_ENG_R[other.kind] || 24) + rSelf * 0.55;
    const cMin = worldToCell(other.x - pad, other.y - pad);
    const cMax = worldToCell(other.x + pad, other.y + pad);
    for (let cy = cMin.cy; cy <= cMax.cy; cy++) {
      for (let cx = cMin.cx; cx <= cMax.cx; cx++) {
        const wp = cellToWorld(cx, cy);
        if (dist(wp.x, wp.y, other.x, other.y) <= pad
          && dist(wp.x, wp.y, tx, ty) > 24
          && dist(wp.x, wp.y, sx, sy) > 24) {
          _avoidEngGrid[cellIdx(cx, cy)] = 0;
        }
      }
    }
  }

  const path = findGridPath(_avoidEngGrid, sx, sy, tx, ty);
  return (path && path.length) ? path : findEnginePath(g, sx, sy, tx, ty);
}

export function findInvaderPath(g, sx, sy, tx, ty) {
  g.nav.ensureBuilt(g);
  return findGridPath(g.nav.invGround, sx, sy, tx, ty);
}

/**
 * Dual-layer A* routing for defenders and Masons across Courtyard (layer 0),
 * interior staircases, and Ramparts/Watchtowers (layer 1).
 */
export function findDefenderPath(g, sx, sy, sLayer, tx, ty, tLayer, _short = false) {
  g.nav.ensureBuilt(g);
  // no way there (an inner gate shut, a breach rebuilt): as near as it can get, and it holds
  // there (marchDefender re-plans when the ways change); never a straight line into a wall
  const noWay = () => (_short ? holdHere(sx, sy, sLayer, tx, ty, tLayer) : heldShortRoute(g, sx, sy, sLayer, tx, ty, tLayer));
  const startGrid = sLayer === 0 ? g.nav.defL0 : g.nav.defL1;
  const endGrid = tLayer === 0 ? g.nav.defL0 : g.nav.defL1;

  if (sLayer === tLayer) {
    const direct = findGridPath(startGrid, sx, sy, tx, ty);
    if (direct && direct.length) {
      return direct.map((p) => ({ x: p.x, y: p.y, layer: tLayer }));
    }
    // If Layer 1 is split by multiple breaches, route down a stair -> Layer 0 -> up another stair.
    if (sLayer === 1) {
      let bestRoute = null;
      let bestCost = Infinity;
      for (const s1 of g.castle.stairs) {
        const leg1 = findGridPath(g.nav.defL1, sx, sy, s1.topPt.x, s1.topPt.y);
        if (!leg1) continue;
        const c1 = pathLength(sx, sy, leg1) + dist(s1.topPt.x, s1.topPt.y, s1.botPt.x, s1.botPt.y);
        for (const s2 of g.castle.stairs) {
          if (s2.id === s1.id) continue;
          const leg2 = findGridPath(g.nav.defL0, s1.botPt.x, s1.botPt.y, s2.botPt.x, s2.botPt.y);
          if (!leg2) continue;
          const leg3 = findGridPath(g.nav.defL1, s2.topPt.x, s2.topPt.y, tx, ty);
          if (!leg3) continue;
          const total = c1
            + pathLength(s1.botPt.x, s1.botPt.y, leg2)
            + dist(s2.botPt.x, s2.botPt.y, s2.topPt.x, s2.topPt.y)
            + pathLength(s2.topPt.x, s2.topPt.y, leg3);
          if (total < bestCost) {
            bestCost = total;
            bestRoute = [
              ...leg1.map((p) => ({ x: p.x, y: p.y, layer: 1 })),
              { x: s1.botPt.x, y: s1.botPt.y, layer: 0, stair: { from: s1.topPt, to: s1.botPt } },
              ...leg2.map((p) => ({ x: p.x, y: p.y, layer: 0 })),
              { x: s2.topPt.x, y: s2.topPt.y, layer: 1, stair: { from: s2.botPt, to: s2.topPt } },
              ...leg3.map((p) => ({ x: p.x, y: p.y, layer: 1 })),
            ];
          }
        }
      }
      if (bestRoute) return bestRoute;
    }
    return noWay();
  }

  let bestRoute = null;
  let bestCost = Infinity;
  for (const st of g.castle.stairs) {
    const entry = sLayer === 0 ? st.botPt : st.topPt;
    const exit = sLayer === 0 ? st.topPt : st.botPt;
    const leg1 = findGridPath(startGrid, sx, sy, entry.x, entry.y);
    if (!leg1) continue;
    const leg2 = findGridPath(endGrid, exit.x, exit.y, tx, ty);
    if (!leg2) continue;
    const total = pathLength(sx, sy, leg1) + dist(entry.x, entry.y, exit.x, exit.y) + pathLength(exit.x, exit.y, leg2);
    if (total < bestCost) {
      bestCost = total;
      bestRoute = [
        ...leg1.map((p) => ({ x: p.x, y: p.y, layer: sLayer })),
        { x: exit.x, y: exit.y, layer: tLayer, stair: { from: entry, to: exit } },
        ...leg2.map((p) => ({ x: p.x, y: p.y, layer: tLayer })),
      ];
    }
  }

  if (bestRoute) return bestRoute;
  return noWay();
}

/** A route that stays where it is: the target is out of reach and nothing nearer is. */
function holdHere(sx, sy, sLayer, tx, ty, tLayer) {
  const r = [{ x: sx, y: sy, layer: sLayer, hold: true }];
  r.target = { x: tx, y: ty, layer: tLayer };
  return r;
}

/**
 * The route to the walkable spot nearest (tx, ty) that a defender at (sx, sy) can reach,
 * ending in a hold point (route.target keeps where it really means to go).
 */
function heldShortRoute(g, sx, sy, sLayer, tx, ty, tLayer) {
  const near = nearestReachable(g, sx, sy, sLayer, tx, ty, tLayer);
  if (!near || (near.layer === sLayer && Math.hypot(near.x - sx, near.y - sy) < 12)) return holdHere(sx, sy, sLayer, tx, ty, tLayer);
  const r = findDefenderPath(g, sx, sy, sLayer, near.x, near.y, near.layer, true);
  const last = r[r.length - 1];
  if (!last.hold) r.push({ x: near.x, y: near.y, layer: near.layer, hold: true });
  r.target = { x: tx, y: ty, layer: tLayer };
  return r;
}

/**
 * The defenders' walkable ground split into the parts joined by open ground or a staircase,
 * worked out once per nav version: comp[layer][cell] = part number (0 = not walkable).
 */
function defenderParts(g) {
  const nav = g.nav;
  if (nav._parts && nav._parts.ver === nav.version) return nav._parts;
  const grids = [nav.defL0, nav.defL1];
  const comp = [new Int32Array(COLS * ROWS), new Int32Array(COLS * ROWS)];
  const parent = [0];
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  let next = 1;
  const q = new Int32Array(COLS * ROWS);
  for (let L = 0; L < 2; L++) {
    for (let i0 = 0; i0 < COLS * ROWS; i0++) {
      if (grids[L][i0] !== 1 || comp[L][i0]) continue;
      const id = next++;
      parent[id] = id;
      let qh = 0, qt = 0;
      q[qt++] = i0; comp[L][i0] = id;
      while (qh < qt) {
        const i = q[qh++];
        const cx = i % COLS, cy = (i - cx) / COLS;
        for (let k = 0; k < 4; k++) {
          const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const j = cellIdx(nx, ny);
          if (grids[L][j] === 1 && !comp[L][j]) { comp[L][j] = id; q[qt++] = j; }
        }
      }
    }
  }
  // a staircase joins the part at its foot to the part at its top
  const at = (L, p) => {
    const i = findNearestWalkableCell(grids[L], Math.max(0, Math.min(COLS - 1, (p.x / CELL) | 0)), Math.max(0, Math.min(ROWS - 1, (p.y / CELL) | 0)), 2);
    return i < 0 ? 0 : comp[L][i];
  };
  for (const st of g.castle.stairs || []) {
    const a = at(0, st.botPt), b = at(1, st.topPt);
    if (a && b) parent[find(a)] = find(b);
  }
  for (let L = 0; L < 2; L++) for (let i = 0; i < COLS * ROWS; i++) if (comp[L][i]) comp[L][i] = find(comp[L][i]);
  nav._parts = { ver: nav.version, comp, near: new Map() };
  return nav._parts;
}

/** Can a defender get from one place to the other as things stand, over floors and staircases? */
export function joined(g, ax, ay, aLayer, bx, by, bLayer) {
  g.nav.ensureBuilt(g);
  const { comp } = defenderParts(g);
  const at = (L, x, y) => {
    const i = findNearestWalkableCell(L ? g.nav.defL1 : g.nav.defL0, Math.max(0, Math.min(COLS - 1, (x / CELL) | 0)), Math.max(0, Math.min(ROWS - 1, (y / CELL) | 0)), 4);
    return i < 0 ? 0 : comp[L][i];
  };
  return at(aLayer, ax, ay) === at(bLayer, bx, by);
}

/** The middle of the walkable cell (x, y) is in, or of one right beside it; null if there is none. */
export function cellCentreNear(g, x, y, layer) {
  g.nav.ensureBuilt(g);
  const grid = layer ? g.nav.defL1 : g.nav.defL0, cx = (x / CELL) | 0, cy = (y / CELL) | 0;
  let best = null, bd = Infinity;
  for (let j = Math.max(0, cy - 1); j <= Math.min(ROWS - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(COLS - 1, cx + 1); i++) {
    if (!grid[cellIdx(i, j)]) continue;
    const px = (i + 0.5) * CELL, py = (j + 0.5) * CELL, d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = { x: px, y: py }; }
  }
  return best;
}

/** The walkable cell centre nearest (tx, ty) in the part of the ground (sx, sy) stands on. */
function nearestReachable(g, sx, sy, sLayer, tx, ty, tLayer) {
  const parts = defenderParts(g);
  const grid = sLayer === 0 ? g.nav.defL0 : g.nav.defL1;
  const si = findNearestWalkableCell(grid, Math.max(0, Math.min(COLS - 1, (sx / CELL) | 0)), Math.max(0, Math.min(ROWS - 1, (sy / CELL) | 0)), 4);
  if (si < 0) return null;
  const part = parts.comp[sLayer][si];
  const key = `${part}|${tLayer}|${(tx / CELL) | 0},${(ty / CELL) | 0}`;
  if (parts.near.has(key)) return parts.near.get(key);
  let best = null;
  let bestD = Infinity;
  // (on the floor it was bound for, if any of that can be reached: not up on a wall over the yard)
  for (const L of parts.comp[tLayer].includes(part) ? [tLayer] : [0, 1]) {
    const c = parts.comp[L];
    for (let i = 0; i < COLS * ROWS; i++) {
      if (c[i] !== part) continue;
      const cx = i % COLS, cy = (i - cx) / COLS;
      const wx = cx * CELL + CELL * 0.5, wy = cy * CELL + CELL * 0.5;
      // (the other floor only counts for a little less: nearer on its own floor wins a tie)
      const d = Math.hypot(wx - tx, wy - ty) + (L === tLayer ? 0 : 8);
      if (d < bestD) { bestD = d; best = { x: wx, y: wy, layer: L }; }
    }
  }
  parts.near.set(key, best);
  return best;
}
