// js/sim/movement.js
// Geometry predicates, collision checks (masonry, Keep, highland cliffs),
// local boids crowd separation, flow-field / A* steering, and siege engine routing.

import {
  WORLD_W, WORLD_H, WALL_FACE_H, INNER_NORTH_FACE_H, NORTH_FOOT_INSET,
  isInOuterFootprintAsym, isInTowerFootprint, isInCourtyardArea,
  pointInAnyKeep, besideKeep, besideDrop, waterSpeedMul, inCausewayWall, inWallStep,
  inWallFoot, innerFaceH,
  breachInsets, inBreachCut,
} from '../castles.js';
import { clamp, lerp, dist, rectDist, nearestPointOnRect, pointInRectPad, dirVec } from '../utils.js';
import { emitPopup } from '../particles.js';
import { getSegment, setFacing } from './state.js';
import {
  hasGridLOS, findGridPath, findEnginePath, findEnginePathAvoiding, findInvaderPath, CELL, COLS, ROWS,
} from './nav.js';
import { bodyRadius, bodyHeight, MAN_HEIGHT } from '../config.js';
import { crowdField, downField, openWay, CLASS_R } from './crowd.js';
import { flowToward, sizeClass } from './flow.js';

// Last resort after the sideways probes: a unit whose steering gets nowhere this frame and
// that has stayed within 2px of one spot (stopped or jittering) for half a second is wedged
// against geometry the nav grid already routes around (a corner it reached off-centre, a
// cell the grid calls blocked); it walks to the centre of the nearest open cell. (A unit
// merely slowed by a crowd still moves each frame and is left alone.)
function unwedge(g, u, grid, toward, prevX, prevY, speed, dt) {
  if (u._held || u._wedgeX == null || Math.hypot(u.x - u._wedgeX, u.y - u._wedgeY) > 2 || g.time - (u._wedgeAt || 0) > 0.2) {
    u._wedgeX = u.x; u._wedgeY = u.y; u._wedgeT = 0;
  }
  u._wedgeAt = g.time;
  u._wedgeT += dt;
  // (one rocking on the spot for long, with nobody holding it up, is wedged all the same)
  const rocks = Math.hypot(u.x - prevX, u.y - prevY) >= 0.05;
  if (u._wedgeT < (rocks ? 2 : 0.5) || !grid) return;
  const cx = (u.x / CELL) | 0;
  const cy = (u.y / CELL) | 0;
  let bx = 0;
  let by = 0;
  let bestD = Infinity;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= COLS || grid[y * COLS + x] !== 1) continue;
      const px = x * CELL + CELL / 2;
      const py = y * CELL + CELL / 2;
      const d = Math.hypot(px - u.x, py - u.y);
      if (rocks && d <= 1.5) { u._wedgeT = 0; return; } // (it has got there: on with its own way)
      if (d > 1.5 && d < bestD) { bestD = d; bx = px; by = py; }
    }
  }
  if (bestD < Infinity) { u.x = prevX; u.y = prevY; toward(g, u, bx, by, speed, dt); }
}

export function isOnBattlefield(x, y, margin = 4) {
  return x >= margin && x <= WORLD_W - margin && y >= margin && y <= WORLD_H - margin;
}

export function isInsideNavBounds(x, y, margin = 18) {
  return x >= margin && x <= WORLD_W - margin && y >= margin && y <= WORLD_H - margin;
}

export function inCourtyard(g, x, y) {
  return isInCourtyardArea(g.castle, x, y, 0);
}

export function isInBreachGap(g, x, y, pad = 2) {
  if (!g.breached || g.breached.size === 0) return false;
  for (const seg of breachedSegs(g)) {
    if (pointInRectPad(x, y, seg, pad) || (seg.corner && inBreachCut(seg, x, y, pad))) return true;
  }
  return false;
}

/** The breached segments, looked up once per tick (and again whenever the set changes). */
export function breachedSegs(g) {
  const c = g._breachSegs;
  if (c && c.tick === g.tick && c.size === g.breached.size && c.time === g.time) return c.list;
  const list = [];
  for (const id of g.breached) { const seg = getSegment(g, id); if (seg) list.push(seg); }
  g._breachSegs = { tick: g.tick, time: g.time, size: g.breached.size, list, boxes: null };
  return list;
}

/** Extended breach corridor piercing the padded exterior/interior wall aprons. */
export function isInBreachPass(g, x, y) {
  if (!g.breached || g.breached.size === 0) return false;
  const segs = breachedSegs(g), at = g._breachSegs;
  const boxes = at.boxes || (at.boxes = segs.map((s) => breachPassBox(g, s)));
  for (let i = 0; i < boxes.length; i++) {
    const p = boxes[i];
    if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) return true;
  }
  return false;
}

const _passBox = new WeakMap();
/** A breached segment's pass corridor as a box (fixed by the castle's geometry: worked out once). */
function breachPassBox(g, seg) {
  let p = _passBox.get(seg);
  if (p && !seg.ins) return p;
  const [a, b] = breachInsets(seg); // the opening the art draws, between its two stubs
  if (seg.approachDir === 'up') {
    p = { x0: seg.x + a, x1: seg.x + seg.w - b, y0: seg.y - 12, y1: seg.y + seg.h + WALL_FACE_H + 8 };
  } else if (seg.approachDir === 'down') {
    p = { x0: seg.x + a, x1: seg.x + seg.w - b, y0: seg.y - 10, y1: seg.y + seg.h + innerFaceH(g.castle, seg.x + seg.w / 2, seg.y + seg.h) + 6 };
  } else {
    p = { x0: seg.x - 12, x1: seg.x + seg.w + 12, y0: seg.y + a, y1: seg.y + seg.h - b };
  }
  _passBox.set(seg, p);
  return p;
}

/** The castle as `u`'s feet know it: to the Commander the floor of every gap, out to the wall's outer face, is floor too. */
export function floorOf(g, u) {
  if (u !== g.commander || !g.breached || !g.breached.size) return g.castle;
  const c = g._floor;
  if (c && c.tick === g.tick && c.size === g.breached.size) return c.castle;
  const gaps = breachedSegs(g).filter((s) => !s.inner && !s.corner).map((s) => {
    const p = breachPassBox(g, s), d = s.approachDir;
    const x0 = d === 'right' ? s.x : p.x0, x1 = d === 'left' ? s.x + s.w : p.x1, y0 = d === 'down' ? s.y : p.y0, y1 = d === 'up' ? s.y + s.h : p.y1;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });
  g._floor = { tick: g.tick, size: g.breached.size, castle: Object.assign(Object.create(g.castle), { gaps }) };
  return g._floor.castle;
}

export function isReachableGroundInvader(g, x, y) {
  return inCourtyard(g, x, y) || isInBreachGap(g, x, y, 2);
}

/** True when (x, y) lies inside an impassable highland cliff polygon/rect. */
export function pointInCliffs(castle, x, y, pad = 0) {
  const cliffs = castle.cliffs;
  if (!cliffs || !cliffs.length) return false;
  if (cliffs !== flat.of) { // (asked thousands of times a step: plain numbers in a row are read far faster)
    flat.of = cliffs;
    flat.box = Float64Array.from(cliffs.flatMap((r) => [r.x, r.x + r.w, r.y, r.y + r.h]));
  }
  const b = flat.box;
  for (let i = 0; i < b.length; i += 4) {
    if (x >= b[i] - pad && x <= b[i + 1] + pad && y >= b[i + 2] - pad && y <= b[i + 3] + pad) return true;
  }
  return false;
}
const flat = { of: null, box: null }; // the cliffs last asked about, as x0, x1, y0, y1

/** Moves any entity (no facing bookkeeping). Returns true when the goal is reached. */
export function moveEntity(e, tx, ty, speed, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return true;
  const step = Math.min(d, speed * dt);
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  return d <= step + 0.7;
}

/** Unit movement with facing hysteresis (only flips on a decisive horizontal velocity). */
export function stepToward(g, u, tx, ty, speed, dt) {
  const vx = tx - u.x;
  const arrived = moveEntity(u, tx, ty, speed, dt);
  if (vx < -10) setFacing(g, u, -1);
  else if (vx > 10) setFacing(g, u, 1);
  return arrived;
}

// =====================================================================
//  invader movement with wall + cliff collision
// =====================================================================
/**
 * Is `u` too wide to stand at (x, y): on the ground it would reach into the hold beside it, up on a
 * wall-walk it would hang over the side? (one already too close may only move off)
 */
const tooWide = (g, u, x, y) => {
  const beside = u.layer === 1 ? besideDrop : besideKeep, s = beside(g.castle, x, y);
  return s < bodyRadius(u) && s < beside(g.castle, u.x, u.y) - 0.01;
};

/** True when the point lies inside solid castle masonry, watchtower cylinders, Keep, or cliffs. */
export function invaderSolidAt(g, x, y) {
  const c = g.castle;
  if (pointInCliffs(c, x, y, 0)) return true;
  if (c.causeway && inCausewayWall(c, x, y, 0)) return true;
  const inBreach = isInBreachPass(g, x, y);
  const inCourt = isInCourtyardArea(c, x, y, 0);
  if (inCourt) {
    if (pointInAnyKeep(c, x, y, 0)) return true;
    if (innerGateSolid(g, x, y, 2)) return true;
    // the inner wall faces (not where a breach knocked them down) and the tower drums
    return inWallFoot(c, x, y, 1, !inBreach);
  }
  if (inBreach) return false;
  if (isInTowerFootprint(c, x, y, 5, 15)) return true;
  return outerWallGroundSolid(c, x, y);
}

/** The outer walls' ground, as a ground unit's centre meets it (north walls: their hidden foot). */
function outerWallGroundSolid(c, x, y) {
  return isInOuterFootprintAsym(c, x, y, -NORTH_FOOT_INSET, 18, 7, 7);
}

// ---------------------------------------------------------------------
//  inner gates (Greyhorn Deep): a breachable gate inside the castle that seals an inner ward
//  (the citadel yard) off from the rest of the courtyard. Defenders pass it freely; invaders
//  must break it, or come over the walls.
// ---------------------------------------------------------------------
const innerGates = (g) => g._innerGates || (g._innerGates = g.castle.segments.filter((s) => s.inner));
/** The first inner gate still standing, or null (also null on castles without an inner ward). */
export function intactInnerGate(g) {
  if (!g.castle.innerWard) return null;
  for (const s of innerGates(g)) if (!g.breached.has(s.id)) return s;
  return null;
}
/** True inside a standing inner gate (solid for invaders). */
export function innerGateSolid(g, x, y, pad = 0) {
  if (!g.castle.innerWard) return false;
  for (const s of innerGates(g)) {
    if (g.breached.has(s.id)) continue;
    if (x >= s.x - pad && x <= s.x + s.w + pad && y >= s.y - pad && y <= s.y + s.h + pad) return true;
  }
  return false;
}
/** 0 = outside, 1 = courtyard, 2 = inner ward while its gate still stands (the gate itself counts as ward). */
export function courtSide(g, x, y) {
  if (!isInCourtyardArea(g.castle, x, y, 0)) return 0;
  const w = g.castle.innerWard;
  if (!w || !intactInnerGate(g)) return 1;
  if (innerGateSolid(g, x, y, 0)) return 2;
  return (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) || g.castle.courtyardRects.some((r) => r.ward && pointInRectPad(x, y, r, 0)) ? 2 : 1;
}
/** The standing inner gate between a courtyard point and the inner ward, if any. */
export function blockingInnerGate(g, x, y) {
  return courtSide(g, x, y) === 1 ? intactInnerGate(g) : null;
}

/** Move an invader toward a point, sliding along solid obstacles. Returns moved bool if requested. */
export function invaderToward(g, u, tx, ty, speed, dt) {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return true;
  const step = Math.min(d, speed * waterSpeedMul(g.castle, u.x, u.y) * dt);
  const nx = u.x + (dx / d) * step;
  const ny = u.y + (dy / d) * step;
  const free = (px, py) => !invaderSolidAt(g, px, py) && !tooWide(g, u, px, py) && (!u.entered || isOnBattlefield(px, py, 4));
  const p = free(nx, ny) ? { x: nx, y: ny } : free(nx, u.y) ? { x: nx, y: u.y } : free(u.x, ny) ? { x: u.x, y: ny } : null;
  if (p) {
    const vx = (p.x - u.x) / dt;
    if (vx > 10) setFacing(g, u, 1);
    else if (vx < -10) setFacing(g, u, -1);
    u.x = p.x;
    u.y = p.y;
  }
  return Math.hypot(tx - u.x, ty - u.y) < 1.5;
}

// =====================================================================
//  steered locomotion
// =====================================================================
/**
 * Steers a ground invader along normalized heading (dirX, dirY) (its wish for the
 * tick: sim/bodies.js then settles it against the other bodies), sliding off masonry corners.
 */
export function invaderSteer(g, u, dirX, dirY, speed, dt) {
  const hLen = Math.hypot(dirX, dirY);
  if (hLen < 0.001) return false;
  const hx = dirX / hLen;
  const hy = dirY / hLen;

  u._wantX = hx; // where it means to go (its actual step may be bent by the crowd)
  u._wantY = hy;

  const prevX = u.x;
  const prevY = u.y;
  const reach = Math.max(12, speed * dt * 2);
  invaderToward(g, u, u.x + hx * reach, u.y + hy * reach, speed, dt);
  // Corner-lip unstick: if axis-aligned heading hits a 1px wall corner lip,
  // probe ±45deg/±60deg tangents, preferring whichever side clears the obstacle ahead.
  if (Math.hypot(u.x - prevX, u.y - prevY) < 0.05) {
    const px = -hy;
    const py = hx;
    const probes = [0.6, -0.6, 1.0, -1.0].map((sgn) => {
      const tx = hx + px * sgn;
      const ty = hy + py * sgn;
      const tLen = Math.hypot(tx, ty) || 1;
      const nx = tx / tLen;
      const ny = ty / tLen;
      // the whole way, not just the end point: past a thin wall (a causeway parapet)
      // the point 10px ahead is open ground on the far side
      const clearAhead = !invaderSolidAt(g, u.x + nx * 4, u.y + ny * 4)
        && !invaderSolidAt(g, u.x + nx * 7, u.y + ny * 7)
        && !invaderSolidAt(g, u.x + nx * 10, u.y + ny * 10) && (!u.entered || isOnBattlefield(u.x + nx * 10, u.y + ny * 10, 4));
      return { tx, ty, clearAhead };
    });
    probes.sort((a, b) => (b.clearAhead ? 1 : 0) - (a.clearAhead ? 1 : 0));
    for (const pr of probes) {
      invaderToward(g, u, u.x + pr.tx * reach, u.y + pr.ty * reach, speed, dt);
      if (Math.hypot(u.x - prevX, u.y - prevY) >= 0.05) break;
    }
  }
  unwedge(g, u, g.nav && g.nav.invGround, invaderToward, prevX, prevY, speed, dt);
  const adx = u.x - prevX;
  const ady = u.y - prevY;
  const aLen = Math.hypot(adx, ady);
  if (aLen > 0.02) {
    u._steerVx = adx / aLen;
    u._steerVy = ady / aLen;
    u._steerAt = g.time;
  } else {
    u._steerVx = hx;
    u._steerVy = hy;
    u._steerAt = g.time;
  }
  return true;
}

// a unit standing (fighting, holding, queuing) digs in against walkers
const isWalking = (g, b) => !b.attacking && g.time - (b._steerAt ?? -1) <= 0.03;

/**
 * Steers a Layer-1 invader along (dirX, dirY) on ramparts/towers/stairs with separation.
 */
export function layer1Steer(g, u, dirX, dirY, speed, dt) {
  const hLen = Math.hypot(dirX, dirY);
  if (hLen < 0.001) return false;
  const hx = dirX / hLen;
  const hy = dirY / hLen;


  const prevX = u.x;
  const prevY = u.y;
  const reach = Math.max(12, speed * dt * 2);
  layer1Toward(g, u, u.x + hx * reach, u.y + hy * reach, speed, dt);
  // blocked outright (a wedge where a tower's round deck meets a straight wall-walk, where
  // neither axis slides): fan the step out from the heading up to 100 degrees either side
  // and take the first that stands, nearest the heading first
  if (Math.hypot(u.x - prevX, u.y - prevY) < 0.05) {
    const a0 = Math.atan2(hy, hx);
    const st = Math.max(0.3, speed * dt);
    for (let k = 1; k <= 10; k++) {
      const a = a0 + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.35;
      const nx = u.x + Math.cos(a) * st;
      const ny = u.y + Math.sin(a) * st;
      if (layer1Walkable(g, nx, ny) && !tooWide(g, u, nx, ny)) { u.x = nx; u.y = ny; break; }
    }
  }
  // Corner-lip unstick: probe ±45deg/±60deg tangents along walkable rampart tiles
  if (Math.hypot(u.x - prevX, u.y - prevY) < 0.05) {
    const px = -hy;
    const py = hx;
    const probes = [0.6, -0.6, 1.0, -1.0].map((sgn) => {
      const tx = hx + px * sgn;
      const ty = hy + py * sgn;
      const tLen = Math.hypot(tx, ty) || 1;
      const nx = tx / tLen;
      const ny = ty / tLen;
      const clearAhead = layer1Walkable(g, u.x + nx * 8, u.y + ny * 8);
      return { tx, ty, clearAhead };
    });
    probes.sort((a, b) => (b.clearAhead ? 1 : 0) - (a.clearAhead ? 1 : 0));
    for (const pr of probes) {
      layer1Toward(g, u, u.x + pr.tx * reach, u.y + pr.ty * reach, speed, dt);
      if (Math.hypot(u.x - prevX, u.y - prevY) >= 0.05) break;
    }
  }
  unwedge(g, u, g.nav && g.nav.invL1, layer1Toward, prevX, prevY, speed, dt);
  const adx = u.x - prevX;
  const ady = u.y - prevY;
  const aLen = Math.hypot(adx, ady);
  u._steerVx = aLen > 0.02 ? adx / aLen : hx;
  u._steerVy = aLen > 0.02 ? ady / aLen : hy;
  u._steerAt = g.time;
  return true;
}

/**
 * Navigates a ground invader to (tx, ty) using direct grid LOS or cached A* waypoints.
 * Returns true when arrived within 4px.
 */
/** True line of sight for a walking attacker: no masonry along the way (fine collision, 4 px steps). */
function clearWalk(g, x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.ceil(d / 4));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (invaderSolidAt(g, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}

/** Walk toward (tx, ty); true once there, or as near as it can get. */
export function invaderNavigateTo(g, u, tx, ty, speed, dt) {
  const dGoal = dist(u.x, u.y, tx, ty);
  if (dGoal < 1.5) return true;
  u._navTx = tx; u._navTy = ty; u._navT = g.time; // (for traces)
  // shared flow field to the goal: no per-unit route to fall off and re-plan
  const f = flowToward(g, u, tx, ty);
  if (f.ok) {
    u._navPath = null;
    if (f.vx === 0 && f.vy === 0) {
      // as near as it can stand (the spot itself is in masonry or too tight for its size)
      u.queueWait = g.time;
      return true;
    }
    invaderSteer(g, u, f.vx, f.vy, speed, dt);
    return dist(u.x, u.y, tx, ty) < 4;
  }
  // (no field answer: off the fine grid, say) the coarse route

  g.nav.ensureBuilt(g);
  if (hasGridLOS(g.nav.invGround, u.x, u.y, tx, ty)) {
    u._navPath = null;
    invaderSteer(g, u, (tx - u.x) / dGoal, (ty - u.y) / dGoal, speed, dt);
    return dist(u.x, u.y, tx, ty) < 4;
  }

  const ttl = dGoal > 120 ? 0.90 : 0.55;
  const dueReplan = ((g.tick + (u.id || 0)) & 3) === 0 || (g.time - (u._navTime || 0)) > 1.2;
  const movedRecently = (g.time - (u._navProgT || 0)) < 0.45;
  const cacheValid = u._navPath
    && u._navPath.length > 0
    && u._navVer === g.nav.version
    && u._navGoal
    && dist(u._navGoal.x, u._navGoal.y, tx, ty) <= 22
    && ((movedRecently && (g.time - (u._navTime || 0)) < 1.8) || !dueReplan || (g.time - (u._navTime || 0)) < ttl);

  // Route hysteresis: a unit nudged a few px by the crowd can slip into the coarse nav
  // grid's shadow of a wall corner, and a fresh plan from there starts with a cell centre
  // behind it — walk back, replan, walk on, over and over. While the next waypoint of the
  // current route is still in true line of sight it keeps that route.
  if (!cacheValid && u._navPath && u._navPath.length && u._navVer === g.nav.version && u._navGoal
      && dist(u._navGoal.x, u._navGoal.y, tx, ty) <= 22 && clearWalk(g, u.x, u.y, u._navPath[0].x, u._navPath[0].y)) {
    u._navTime = g.time;
    u._navGoal = { x: tx, y: ty };
    const last = u._navPath[u._navPath.length - 1];
    if (dist(last.x, last.y, tx, ty) > 1) u._navPath[u._navPath.length - 1] = { x: tx, y: ty };
  } else if (!cacheValid) {
    u._navPath = findInvaderPath(g, u.x, u.y, tx, ty);
    u._navVer = g.nav.version;
    u._navGoal = { x: tx, y: ty };
    u._navTime = g.time;
    u._navProgT = g.time;
    u._navBestWpD = u._navPath && u._navPath.length ? dist(u.x, u.y, u._navPath[0].x, u._navPath[0].y) : Infinity;
  }

  if (!u._navPath || !u._navPath.length) {
    invaderSteer(g, u, (tx - u.x) / dGoal, (ty - u.y) / dGoal, speed, dt);
    return dist(u.x, u.y, tx, ty) < 4;
  }

  const canPopWp = (wp0, wp1) => {
    const d0 = dist(u.x, u.y, wp0.x, wp0.y);
    return d0 < 5 || (d0 < 11 && hasGridLOS(g.nav.invGround, u.x, u.y, wp1.x, wp1.y));
  };
  while (u._navPath.length > 1 && canPopWp(u._navPath[0], u._navPath[1])) {
    u._navPath.shift();
    u._navProgT = g.time;
    u._navBestWpD = Infinity;
  }
  const wp = u._navPath[0];
  const dw = dist(u.x, u.y, wp.x, wp.y);
  if (dw < (u._navBestWpD ?? Infinity) - 3) {
    u._navBestWpD = dw;
    u._navProgT = g.time;
  }
  if (dw >= 1) {
    invaderSteer(g, u, (wp.x - u.x) / dw, (wp.y - u.y) / dw, speed, dt);
  }
  if (u._navPath.length > 1 && canPopWp(wp, u._navPath[1])) {
    u._navPath.shift();
    u._navProgT = g.time;
    u._navBestWpD = Infinity;
  }
  return dist(u.x, u.y, tx, ty) < 4;
}

// =====================================================================
//  siege engine movement with castle-footprint + cliff A* routing
// =====================================================================
export function engineSolidAt(g, x, y, s = null) {
  const c = g.castle;
  // a ladder carried in through a breach goes where its carriers walk (the causeway's thin
  // parapet padded as for any engine, or a straight look across it slips through)
  if (s && s.inward) return invaderSolidAt(g, x, y) || !!(c.causeway && inCausewayWall(c, x, y, 6));
  if (pointInCliffs(c, x, y, 0)) return true;
  if (c.causeway && inCausewayWall(c, x, y, 6)) return true;
  if (isInTowerFootprint(c, x, y, 6, 16)) return true;
  return isInOuterFootprintAsym(c, x, y, 8, 18, 8, 8);
}

export function engineToward(g, e, tx, ty, speed, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return true;
  const step = Math.min(d, speed * dt);
  const nx = e.x + (dx / d) * step;
  const ny = e.y + (dy / d) * step;
  const free = (px, py) => !engineSolidAt(g, px, py, e);
  const p = free(nx, ny) ? { x: nx, y: ny } : free(nx, e.y) ? { x: nx, y: e.y } : free(e.x, ny) ? { x: e.x, y: ny } : null;
  if (p) {
    e.x = p.x;
    e.y = p.y;
  }
  return Math.hypot(tx - e.x, ty - e.y) < 1.5;
}

export function pointSegDist(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L;
  t = clamp(t, 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

export function firstWaypointAhead(p, wps) {
  let bestSeg = 0;
  let bestD = Infinity;
  for (let i = 0; i < wps.length - 1; i++) {
    const dd = pointSegDist(p, wps[i], wps[i + 1]);
    if (dd < bestD) { bestD = dd; bestSeg = i; }
  }
  return bestSeg + 1;
}

function hasDirectEngineLOS(g, x1, y1, x2, y2, s = null) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 10));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (!isOnBattlefield(px, py, 10) || engineSolidAt(g, px, py, s)) return false;
  }
  return true;
}

function updateEngineDirFromDelta(g, s, dx, dy, dt) {
  if (dt <= 0) return;
  const vx = dx / dt;
  const vy = dy / dt;
  const instSpd = Math.hypot(vx, vy);
  if (instSpd < 8) return;

  if (s._dirVx === undefined) {
    s._dirVx = vx;
    s._dirVy = vy;
  } else {
    const alpha = Math.min(1, dt * 8);
    s._dirVx += (vx - s._dirVx) * alpha;
    s._dirVy += (vy - s._dirVy) * alpha;
  }

  const svx = s._dirVx;
  const svy = s._dirVy;
  if (Math.hypot(svx, svy) < 10) return;

  let nextDir = null;
  if (Math.abs(svx) > Math.abs(svy) * 1.25) nextDir = svx > 0 ? 'right' : 'left';
  else if (Math.abs(svy) > Math.abs(svx) * 1.25) nextDir = svy > 0 ? 'down' : 'up';

  if (nextDir && nextDir !== s.dir && g.time - (s._dirSetAt ?? -9) >= 0.25) {
    s.dir = nextDir;
    s._dirSetAt = g.time;
  }
}

export const ENGINE_RADIUS = { ladder: 18, ram: 28, tower: 34, cannon: 24, hourglass: 28, anchor: 26, root: 26 };

export function engineAdvance(g, s, targetPt, dt) {
  const px = s.x;
  const py = s.y;
  const wps = s.waypoints;
  const rSelf = ENGINE_RADIUS[s.kind] || 24;

  let gx = targetPt.x;
  let gy = targetPt.y;
  let usingWp = false;
  const offScreenEntry = !isInsideNavBounds(s.x, s.y, 18);

  if (!offScreenEntry && wps && s.wpIdx < wps.length) {
    while (s.wpIdx < wps.length) {
      const p = wps[s.wpIdx];
      // Never walk onto an unrelated dock slot at the end of a road.
      if (s.wpIdx === wps.length - 1 && dist(p.x, p.y, targetPt.x, targetPt.y) > 16) {
        s.wpIdx = wps.length;
        break;
      }
      let wpBlocked = false;
      for (const other of g.sieges) {
        if (other === s || other.remove || other.state === 'destroyed') continue;
        const rOther = ENGINE_RADIUS[other.kind] || 24;
        if (dist(other.x, other.y, p.x, p.y) < rSelf + rOther) {
          wpBlocked = true;
          break;
        }
      }
      if (wpBlocked) {
        s.wpIdx++;
        continue;
      }
      if (
        dist(s.x, s.y, targetPt.x, targetPt.y) + 8 < dist(p.x, p.y, targetPt.x, targetPt.y)
        || !hasDirectEngineLOS(g, s.x, s.y, p.x, p.y, s)
      ) {
        s.wpIdx = wps.length;
        break;
      }
      break;
    }
  }

  if (offScreenEntry && wps && wps.length > 1) {
    const p = wps[Math.min(Math.max(1, s.wpIdx), wps.length - 1)];
    gx = p.x;
    gy = p.y;
    usingWp = true;
  } else if (wps && s.wpIdx < wps.length) {
    const p = wps[s.wpIdx];
    gx = p.x;
    gy = p.y;
    usingWp = true;
  } else {
    g.nav.ensureBuilt(g);
    const avoidActive = (s._avoidUntil || 0) > g.time;
    const grid = s.inward ? g.nav.invGround : g.nav.engineGrid;
    const directClear = hasGridLOS(grid, s.x, s.y, targetPt.x, targetPt.y)
      || hasDirectEngineLOS(g, s.x, s.y, targetPt.x, targetPt.y, s);

    if (!avoidActive && directClear) {
      s.path = null;
    } else {
      const needPath = !s.path
        || s.pathVer !== g.nav.version
        || !s.pathGoal
        || dist(s.pathGoal.x, s.pathGoal.y, targetPt.x, targetPt.y) > 4;
      if (needPath) {
        s.path = avoidActive && !s.inward
          ? findEnginePathAvoiding(g, s.x, s.y, targetPt.x, targetPt.y, s.id, rSelf)
          : (s.inward ? findInvaderPath : findEnginePath)(g, s.x, s.y, targetPt.x, targetPt.y);
        s.pathVer = g.nav.version;
        s.pathGoal = { x: targetPt.x, y: targetPt.y };
      }
      while (s.path && s.path.length) {
        if (dist(s.x, s.y, s.path[0].x, s.path[0].y) < 10) {
          s.path.shift();
          continue;
        }
        if (avoidActive) break;
        if (
          s.path.length > 1
          && (hasGridLOS(grid, s.x, s.y, s.path[1].x, s.path[1].y)
            || hasDirectEngineLOS(g, s.x, s.y, s.path[1].x, s.path[1].y, s))
        ) {
          s.path.shift();
          continue;
        }
        if (s.path.length === 1 && directClear) {
          s.path.shift();
          continue;
        }
        break;
      }
      if (s.path && s.path.length) {
        gx = s.path[0].x;
        gy = s.path[0].y;
      }
    }
  }

  const dGoal = dist(s.x, s.y, gx, gy);
  const dTarget = dist(s.x, s.y, targetPt.x, targetPt.y);

  if (dGoal > 0.5) {
    const hx = (gx - s.x) / dGoal;
    const hy = (gy - s.y) / dGoal;
    let repX = 0;
    let repY = 0;
    let speedMul = 1.0;
    let nearStationary = false;
    let sideClearStationary = true;
    let yieldToMoving = false;
    let sawLatchedOther = false;

    for (const other of g.sieges) {
      if (other === s || other.remove || other.state === 'destroyed') continue;
      const isStationary = other.state === 'docked' || other.state === 'attack';
      if (dTarget < 24 && isStationary) continue;

      const rOther = ENGINE_RADIUS[other.kind] || 24;
      const minSep = isStationary
        ? Math.round(rSelf * 0.78 + rOther * 0.80)
        : (rSelf + rOther + 4);
      const avoidDist = isStationary ? Math.max(minSep + 18, rSelf + rOther + 8) : minSep;

      let dx = s.x - other.x;
      let dy = s.y - other.y;
      let d = Math.hypot(dx, dy);
      if (d >= avoidDist) continue;

      if (isStationary) nearStationary = true;
      if (other.id === s._passOtherId) sawLatchedOther = true;

      if (d < 0.05) {
        const ang = ((s.id * 1.618 + other.id * 2.718) % (Math.PI * 2));
        dx = Math.cos(ang);
        dy = Math.sin(ang);
        d = 0.05;
      }
      const ax = dx / d;
      const ay = dy / d;
      const latStrength = 1 - d / avoidDist;
      const pushStrength = d < minSep ? (1 - d / minSep) : 0;
      const aheadDot = -(ax * hx + ay * hy);

      if (aheadDot > (isStationary ? 0.25 : 0.35)) {
        const perpX = -hy;
        const perpY = hx;
        const proj = ax * perpX + ay * perpY;

        let sgn = null;
        if (s._passOtherId === other.id && s._passSide) {
          const probeD = minSep * 0.85;
          const lpx = other.x + perpX * s._passSide * probeD;
          const lpy = other.y + perpY * s._passSide * probeD;
          if (isOnBattlefield(lpx, lpy, 10) && !engineSolidAt(g, lpx, lpy, s)) {
            sgn = s._passSide;
          }
        }
        if (sgn === null) {
          const canPassSide = (sign) => {
            const p1x = other.x + perpX * sign * minSep;
            const p1y = other.y + perpY * sign * minSep;
            const p2x = other.x + perpX * sign * (minSep * 0.72);
            const p2y = other.y + perpY * sign * (minSep * 0.72);
            return isOnBattlefield(p1x, p1y, 10) && !engineSolidAt(g, p1x, p1y, s)
              && isOnBattlefield(p2x, p2y, 10) && !engineSolidAt(g, p2x, p2y, s);
          };
          const posOk = canPassSide(1);
          const negOk = canPassSide(-1);
          if (posOk && !negOk) sgn = 1;
          else if (negOk && !posOk) sgn = -1;
          else sgn = Math.abs(proj) > 0.1 ? (proj > 0 ? 1 : -1) : (s.id % 2 === 0 ? 1 : -1);
          s._passOtherId = other.id;
          s._passSide = sgn;
          sawLatchedOther = true;
        }

        if (isStationary) {
          if (proj * sgn < 0.45 && d < minSep * 1.15) {
            sideClearStationary = false;
            repX += perpX * sgn * Math.max(latStrength, 0.55) * 1.85 + ax * pushStrength * 0.85;
            repY += perpY * sgn * Math.max(latStrength, 0.55) * 1.85 + ay * pushStrength * 0.85;
            if (d < minSep * 0.90) speedMul = Math.min(speedMul, 0.55);
          } else {
            repX += perpX * sgn * latStrength * 1.35 + ax * pushStrength * 0.35;
            repY += perpY * sgn * latStrength * 1.35 + ay * pushStrength * 0.35;
          }
        } else {
          repX += perpX * sgn * pushStrength * 1.1 + ax * pushStrength * 0.45;
          repY += perpY * sgn * pushStrength * 1.1 + ay * pushStrength * 0.45;
          if (other.state === 'approach' && (other.id < s.id || d < minSep * 0.85)) {
            yieldToMoving = true;
            speedMul = Math.min(speedMul, clamp((d - minSep * 0.65) / (minSep * 0.28), 0.18, 1));
          }
        }
      } else if (d < minSep) {
        const pushW = isStationary ? 0.55 : 0.65;
        repX += ax * pushStrength * pushW;
        repY += ay * pushStrength * pushW;
      }
    }

    if (!sawLatchedOther && s._passOtherId !== null) {
      s._passOtherId = null;
      s._passSide = 0;
    }

    if (nearStationary && !yieldToMoving && sideClearStationary) {
      const repDot = repX * hx + repY * hy;
      if (repDot < -0.25) {
        repX -= hx * (repDot + 0.25);
        repY -= hy * (repDot + 0.25);
      }
    }

    let vx = hx + repX;
    let vy = hy + repY;
    const vLen = Math.hypot(vx, vy);
    if (vLen > 0.01) { vx /= vLen; vy /= vLen; }
    else { vx = hx; vy = hy; }

    const reach = (repX !== 0 || repY !== 0) ? Math.max(12, s.rollSpeed * speedMul * dt * 2) : dGoal;
    const tx = (repX !== 0 || repY !== 0) ? s.x + vx * reach : gx;
    const ty = (repX !== 0 || repY !== 0) ? s.y + vy * reach : gy;

    if (offScreenEntry) {
      moveEntity(s, tx, ty, s.rollSpeed * speedMul, dt);
    } else {
      engineToward(g, s, tx, ty, s.rollSpeed * speedMul, dt);
      if (Math.hypot(s.x - px, s.y - py) < 0.05 && (repX !== 0 || repY !== 0)) {
        engineToward(g, s, gx, gy, s.rollSpeed * speedMul, dt);
      }
      if (Math.hypot(s.x - px, s.y - py) < 0.05) {
        const step = s.rollSpeed * speedMul * dt;
        const baseAng = Math.atan2(hy, hx);
        for (const off of [0.55, -0.55, 1.05, -1.05, 1.45, -1.45]) {
          const cx = s.x + Math.cos(baseAng + off) * step;
          const cy = s.y + Math.sin(baseAng + off) * step;
          if (isOnBattlefield(cx, cy, 10) && !engineSolidAt(g, cx, cy, s)) {
            s.x = cx;
            s.y = cy;
            break;
          }
        }
      }
    }
  }

  if (s._engProgT === undefined) {
    s._engProgT = g.time;
    s._engProgX = s.x;
    s._engProgY = s.y;
  } else if (dist(s.x, s.y, s._engProgX, s._engProgY) >= 10) {
    s._engProgT = g.time;
    s._engProgX = s.x;
    s._engProgY = s.y;
  } else if (!offScreenEntry && g.time - s._engProgT >= 1.8) {
    s.wpIdx = wps ? wps.length : 0;
    s.path = s.inward ? findInvaderPath(g, s.x, s.y, targetPt.x, targetPt.y)
      : findEnginePathAvoiding(g, s.x, s.y, targetPt.x, targetPt.y, s.id, rSelf);
    s.pathVer = g.nav.version;
    s.pathGoal = { x: targetPt.x, y: targetPt.y };
    s._avoidUntil = g.time + 4.0;
    s._engProgT = g.time;
    s._engProgX = s.x;
    s._engProgY = s.y;
    s._passOtherId = null;
    s._passSide = 0;
    usingWp = false;
  }

  updateEngineDirFromDelta(g, s, s.x - px, s.y - py, dt);
  if (!s.entered && isInsideNavBounds(s.x, s.y, 18)) s.entered = true;

  if (usingWp) {
    if (!offScreenEntry && dist(s.x, s.y, gx, gy) < 4) s.wpIdx++;
    return false;
  }
  if (s.path && s.path.length) {
    if (dist(s.x, s.y, gx, gy) < 10) {
      s.path.shift();
      return s.path.length === 0 && dist(s.x, s.y, targetPt.x, targetPt.y) < 4;
    }
    return false;
  }
  return dist(s.x, s.y, targetPt.x, targetPt.y) < 3.5;
}

// =====================================================================
//  rampart patrol & interior staircase descent (layer 1)
// =====================================================================
function isInRampartBreach(g, x, y) {
  if (!g.breached || g.breached.size === 0) return false;
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (!seg) continue;
    if (inBreachCut(seg, x, y)) return true;
  }
  return false;
}

/** On wall-walk a breach has since taken away (the stretch the art no longer draws). */
export function onFallenWalk(g, x, y) {
  return isInRampartBreach(g, x, y);
}

/**
 * An attacker left on wall-walk that came down climbs down the rubble to the nearest floor of
 * the gap (as from a broken end; see breachDescent). False if there is none near.
 */
export function dropIntoBreach(g, inv) {
  // (a few steps away at least, so the climb down the rubble is seen)
  for (let r = 10; r <= 64; r += 4) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = inv.x + Math.cos(a) * r;
      const y = inv.y + Math.sin(a) * r;
      if (!isInBreachGap(g, x, y, 0) || invaderSolidAt(g, x, y)) continue;
      inv.dbg = 'rubble-descend';
      inv.descending = { top: { x: inv.x, y: inv.y }, bot: { x, y }, t: 0 };
      inv.onRampart = false;
      inv.attacking = false;
      inv.state = 'walk';
      return true;
    }
  }
  return false;
}

export function layer1Walkable(g, x, y) {
  const c = g.castle;
  if (isInRampartBreach(g, x, y)) return false;
  if (c.wallSteps && inWallStep(c, x, y, 3)) return false;
  for (const r of c.ramparts) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return true;
  for (const t of c.towers) if (dist(x, y, t.x, t.y) <= t.r) return true;
  for (const s of c.stairs) if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return true;
  return false;
}

export function layer1Toward(g, u, tx, ty, speed, dt) {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return true;
  const step = Math.min(d, speed * dt);
  const nx = u.x + (dx / d) * step;
  const ny = u.y + (dy / d) * step;
  const free = (px, py) => layer1Walkable(g, px, py) && !tooWide(g, u, px, py);
  const p = free(nx, ny) ? { x: nx, y: ny } : free(nx, u.y) ? { x: nx, y: u.y } : free(u.x, ny) ? { x: u.x, y: ny } : null;
  if (p) {
    const vx = (p.x - u.x) / dt;
    if (vx > 10) setFacing(g, u, 1);
    else if (vx < -10) setFacing(g, u, -1);
    u.x = p.x;
    u.y = p.y;
  }
  return Math.hypot(tx - u.x, ty - u.y) < 1.5;
}

/**
 * Steer a Layer-1 attacker toward (tx, ty) down the rampart flow field.
 * false = no answer this tick (the caller's coarse route).
 */
export function layer1FlowTo(g, u, tx, ty, speed, dt) {
  const f = flowToward(g, u, tx, ty, 'inv1');
  if (!f.ok) return false;
  if (f.vx === 0 && f.vy === 0) { u.queueWait = g.time; return true; } // as near as it can get
  layer1Steer(g, u, f.vx, f.vy, speed, dt);
  return true;
}

/** The broken ends of the wall-walk at every breach, and where one who climbs down there lands (worked out anew when a wall changes). */
export function brokenEnds(g) {
  if (g._ends && g._ends.version === g.nav.version) return g._ends.all;
  const ends = [];
  const gaps = [];
  for (const id of g.breached) {
    const seg = getSegment(g, id), c = seg && seg.corner;
    // (a corner of the castle: the gap in each of its two walls, open at the end away from the corner)
    if (c && c.joint) gaps.push({ seg: c.foot[0], horiz: true, ends: [-1] }, { seg: c.foot[1], horiz: true, ends: [1] });
    else if (c) gaps.push({ seg: c.foot[0], horiz: true, ends: [c.w !== !!c.notch ? 1 : -1] }, { seg: c.foot[1], horiz: false, ends: [c.n !== !!c.notch ? 1 : -1] });
    else if (seg) gaps.push({ seg, horiz: seg.approachDir === 'up' || seg.approachDir === 'down', ends: [-1, 1] });
  }
  for (const { seg, horiz, ends: at } of gaps) {
    const cx = seg.x + seg.w * 0.5;
    const cy = seg.y + seg.h * 0.5;
    for (const sgn of at) {
      // the broken end of the wall-walk: the walkable point nearest the gap on this side
      let end = null;
      let endD = Infinity;
      for (let a = -12; a <= 12; a += 2) {
        for (let b = -seg.h * 0.5 - 8; b <= seg.h * 0.5 + 8 && horiz; b += 2) {
          const x = sgn < 0 ? seg.x + a : seg.x + seg.w + a;
          const y = cy + b;
          const d = Math.abs(x - cx) + Math.abs(b) * 0.5;
          if (d < endD && layer1Walkable(g, x, y)) { endD = d; end = { x, y }; }
        }
        for (let b = -seg.w * 0.5 - 8; b <= seg.w * 0.5 + 8 && !horiz; b += 2) {
          const y = sgn < 0 ? seg.y + a : seg.y + seg.h + a;
          const x = cx + b;
          const d = Math.abs(y - cy) + Math.abs(b) * 0.5;
          if (d < endD && layer1Walkable(g, x, y)) { endD = d; end = { x, y }; }
        }
      }
      if (!end) continue;
      // where it lands: the gap's floor just inside the broken end
      let land = null;
      for (let k = 14; k <= 40 && !land; k += 4) {
        const lx = horiz ? end.x - sgn * k : cx;
        const ly = horiz ? cy : end.y - sgn * k;
        if (!invaderSolidAt(g, lx, ly) && isInBreachGap(g, lx, ly)) land = { x: lx, y: ly };
      }
      if (!land) continue;
      ends.push({ end, land });
    }
  }
  g._ends = { version: g.nav.version, all: ends };
  return ends;
}

/**
 * An attacker on a stretch of wall-walk that breaches have cut off from every
 * staircase climbs down the rubble of the nearest breach it can reach. Returns true while
 * it is handling the unit (walking to the broken end, or starting down).
 */
export function breachDescent(g, inv, speed, dt) {
  if (!g.breached || !g.breached.size) return false;
  let best = null;
  for (const { end, land } of brokenEnds(g)) {
    const f = flowToward(g, inv, end.x, end.y, 'inv1');
    if (f.ok && (!best || f.dist < best.f.dist)) best = { end, land, f };
  }
  if (!best) return false;
  if (dist(inv.x, inv.y, best.end.x, best.end.y) <= 10 || (best.f.vx === 0 && best.f.vy === 0)) {
    inv.dbg = 'rubble-descend';
    inv.descending = { top: { x: inv.x, y: inv.y }, bot: best.land, t: 0 };
    inv.onRampart = false;
    inv.attacking = false;
    inv.state = 'walk';
    return true;
  }
  inv.dbg = 'rubble-walk';
  layer1Steer(g, inv, best.f.vx, best.f.vy, speed, dt);
  return true;
}

export function nearestStairTop(g, inv) {
  let best = null;
  let bestD = Infinity;
  let anyBest = null;
  let anyBestD = Infinity;
  const hasNav = !!(g.nav && g.nav.invL1);
  if (hasNav) g.nav.ensureBuilt(g);

  // whether a path exists depends only on the start cell (when it is walkable: A* searches
  // the whole grid), so it is remembered per cell until the rampart grid changes
  let memo = null;
  let cellKey = -1;
  if (hasNav) {
    const grid = g.nav.invL1;
    memo = g._stairReach;
    if (!memo || memo.grid !== grid || memo.ver !== g.nav.builtVersion) {
      memo = g._stairReach = { grid, ver: g.nav.builtVersion, map: new Map() };
    }
    const cx = Math.max(0, Math.min(COLS - 1, (inv.x / CELL) | 0));
    const cy = Math.max(0, Math.min(ROWS - 1, (inv.y / CELL) | 0));
    if (grid[cy * COLS + cx] === 1) cellKey = (cy * COLS + cx) * 64;
  }
  const stairs = g.castle.stairs;
  for (let si = 0; si < stairs.length; si++) {
    const s = stairs[si];
    const dd = dist(inv.x, inv.y, s.topPt.x, s.topPt.y);
    if (dd < anyBestD) { anyBestD = dd; anyBest = s; }
    if (hasNav) {
      let path;
      if (cellKey >= 0) {
        path = memo.map.get(cellKey + si);
        if (path === undefined) {
          path = !!findGridPath(g.nav.invL1, inv.x, inv.y, s.topPt.x, s.topPt.y);
          memo.map.set(cellKey + si, path);
        }
      }
      const reachable = path || hasGridLOS(g.nav.invL1, inv.x, inv.y, s.topPt.x, s.topPt.y)
        || (path === undefined && !!findGridPath(g.nav.invL1, inv.x, inv.y, s.topPt.x, s.topPt.y));
      if (!reachable) continue;
    }
    if (dd < bestD) { bestD = dd; best = s; }
  }
  return best || anyBest;
}

/** One on the stair, or at the end of it, right in front of `u` as it comes along: it waits its turn. */
function stairBlocked(g, u, st, to) {
  const dx = to.x - u.x, dy = to.y - u.y, d = Math.hypot(dx, dy) || 1, r = bodyRadius(u);
  return g.invaders.some((q) => {
    if (Math.abs(q.x - u.x) > 90 || Math.abs(q.y - u.y) > 90) return false; // (far off, as most are)
    if (q === u || q.remove || q.state === 'death' || (q.descending ? q.descending.dir !== st.dir || q.descending.traveled < st.traveled : q.layer !== (st.dir === 'up' ? 1 : 0) || q.climbing)) return false;
    const qx = q.x - u.x, qy = q.y - u.y, qd = Math.hypot(qx, qy);
    return qd < r + bodyRadius(q) && qx * dx + qy * dy > 0.4 * qd * d;
  });
}

export function stepDescent(g, inv, dt) {
  const st = inv.descending;
  const up = st.dir === 'up';
  const endPt = up ? st.top : st.bot;
  if (st.totalDist === undefined) {
    st.startX = inv.x;
    st.startY = inv.y;
    st.totalDist = Math.max(1, dist(inv.x, inv.y, endPt.x, endPt.y));
    st.traveled = 0;
  }
  // (nobody waits there for ever: after a while it pushes in among them)
  if ((st.waited || 0) < 2 && stairBlocked(g, inv, st, endPt)) { st.waited = (st.waited || 0) + dt; inv.state = 'idle'; return; }
  st.traveled = Math.min(st.totalDist, st.traveled + inv.speed * dt);
  const t = st.traveled / st.totalDist;
  const prevX = inv.x;
  inv.x = lerp(st.startX, endPt.x, t);
  inv.y = lerp(st.startY, endPt.y, t);
  const vx = (inv.x - prevX) / Math.max(0.001, dt);
  if (vx < -10) setFacing(g, inv, -1);
  else if (vx > 10) setFacing(g, inv, 1);
  inv.layer = up ? (t < 0.45 ? 0 : 1) : (t < 0.55 ? 1 : 0);
  inv.state = 'walk';
  inv.animT += dt * clamp(inv.speed / 46, 0.7, 2.1);
  inv.phase = inv.animT % 1;
  if (t >= 1) {
    inv.descending = null;
    if (up) {
      inv.layer = 1;
      inv.onRampart = true;
      inv.inCourt = false;
      inv.stairAssaultId = null;
      inv.rampartRaidUntil = g.time + 18;
    } else {
      inv.layer = 0;
      inv.onRampart = false;
      inv.viaStair = true;
      inv.mouthDone = false;
      inv.rampartClearCd = g.time + 14;
    }
  }
}

// ---------------------------------------------------------------------
//  The wall contact line: the one place that says where a body standing against an outer
//  wall or gate is, and what it can strike from there. The attack spots, the strike check
//  and the crowd's relax pass all read it. (Each used to keep its own idea of the wall's
//  edge: the spots asked for ground nobody could reach, a generous strike check hid it, and
//  an honest one left whole crowds standing a pace off the stone.)
//  Depths are measured as wallFaceDist measures them: from the wall's footprint line. A south
//  wall's stone face hangs WALL_FACE_H below that line, so its bodies stand that much further out.
// ---------------------------------------------------------------------
const CONTACT_GAP = 1;   // px of air between a body and the stone at the contact line
const STRIKE_GAP = 4;    // the least any melee unit reaches past its own body (a goblin's knife)
const NOMINAL_R = 8;     // a front-row body, as the second row sees it
const REACH_SPARE = 2;   // ... and one keeping back at the length of its weapon stays this much inside it
const FIST_R = 8;        // a melee range runs centre to centre: the target's half of it

/**
 * Where the wall's foot is, in wallFaceDist terms: a south wall's face hangs WALL_FACE_H below
 * its line; a north wall's foot lies hidden that far inside its drawn top edge.
 */
function wallFaceOffset(seg) { return seg.approachDir === 'up' ? WALL_FACE_H : seg.approachDir === 'down' ? -WALL_FACE_H : 0; }

/** The nearest collision lets a body's centre come to this wall (cached per segment). */
function wallCollisionContact(g, seg) {
  if (!g._wallContact) g._wallContact = new Map();
  let c = g._wallContact.get(seg.id);
  if (c !== undefined) return c;
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const dv = dirVec(seg.approachDir);
  const face = horiz ? (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) : (seg.approachDir === 'right' ? seg.x : seg.x + seg.w);
  const lo = horiz ? seg.x : seg.y;
  const len = horiz ? seg.w : seg.h;
  const found = [];
  for (let k = 0; k < 5; k++) {
    const lat = lo + len * (0.1 + 0.2 * k);
    for (let d = -24; d <= 40; d += 0.5) {
      const px = horiz ? lat : face - dv.x * d;
      const py = horiz ? face - dv.y * d : lat;
      if (!invaderSolidAt(g, px, py)) { found.push(d); break; }
    }
  }
  found.sort((a, b) => a - b);
  c = found.length ? found[Math.floor(found.length / 2)] + 0.5 : wallFaceOffset(seg) + 8;
  g._wallContact.set(seg.id, c);
  return c;
}

/**
 * How far `u` keeps back from this wall: at a south one, a tall attacker uses the length of its weapon and stands off
 * by what it is above a man, so as not to hide those on the wall-walk.
 */
function keepsBack(seg, u) {
  const more = seg.approachDir === 'up' ? bodyHeight(u) - MAN_HEIGHT : 0;
  return more > 0 ? clamp(wallStrikeReach(seg, u) - REACH_SPARE - wallFaceOffset(seg) - bodyRadius(u) - CONTACT_GAP, 0, more) : 0;
}

/** The depth at which `u` stands with its body against the stone (or as near as it goes: keepsBack): the front row's line. */
export function wallContactDepth(g, seg, u) {
  return Math.max(wallCollisionContact(g, seg), wallFaceOffset(seg) + bodyRadius(u) + CONTACT_GAP + keepsBack(seg, u));
}

/** The second row's line for `u`: one front-row body further out than the contact line. */
function wallSecondRowDepth(g, seg, u) {
  return Math.max(wallCollisionContact(g, seg), wallFaceOffset(seg) + CONTACT_GAP) + 2 * NOMINAL_R + 2 + bodyRadius(u);
}

/**
 * How far out (in wallFaceDist terms) `u` can strike this wall: its melee range less the
 * target's half of it, never less than its own body plus a knife's length, so the contact
 * line is always within reach. A spear or a giant's club reaches past the front row's shoulders.
 */
export function wallStrikeReach(seg, u) {
  const r = bodyRadius(u);
  return wallFaceOffset(seg) + Math.max(r + STRIKE_GAP, (u.cfg && u.cfg.range ? u.cfg.range : 24) - FIST_R);
}

/** Lateral room one body takes at the wall: shoulder to shoulder, the wall front being a tight spot. */
function hackLane(inv) {
  return 2 * bodyRadius(inv) + 2;
}

/** Nominal depths for a wall's frontage and fallbacks (bounds probing, unclaimed spots). */
function wallDepths(seg) {
  const f = wallFaceOffset(seg);
  return { d0: f + NOMINAL_R + CONTACT_GAP, d1: f + 3 * NOMINAL_R + 2 + CONTACT_GAP, df1: f + 12, df2: f + 18 };
}

function staticExtFree(castle, px, py) {
  if (!isOnBattlefield(px, py, 12)) return false;
  if (pointInCliffs(castle, px, py, 0)) return false;
  if (castle.causeway && inCausewayWall(castle, px, py, 2)) return false;
  if (isInTowerFootprint(castle, px, py, 5, 15)) return false;
  return !outerWallGroundSolid(castle, px, py);
}

/** Lateral [min, max] bounds along a wall/gate segment for wide assault frontage (G1/G4). */
export function wideAssaultBounds(g, seg) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const baseMin = (horiz ? seg.x : seg.y) + 6;
  const baseMax = (horiz ? seg.x + seg.w : seg.y + seg.h) - 6;

  if (!g._wideBoundsCache) g._wideBoundsCache = new Map();
  const cached = g._wideBoundsCache.get(seg.id);
  if (cached) return cached;

  const castle = g.castle;
  const { d0, d1 } = wallDepths(seg);
  const dv = dirVec(seg.approachDir);
  const faceCoord = horiz
    ? (seg.approachDir === 'down' ? seg.y : seg.y + seg.h)
    : (seg.approachDir === 'right' ? seg.x : seg.x + seg.w);

  // Limit within hosting rampart wall band(s) so flankers never walk off a parapet corner.
  let bandMin = -Infinity;
  let bandMax = Infinity;
  const hostBands = (castle.ramparts || []).filter((r) => (
    horiz
      ? (r.w >= seg.w * 0.8 && r.y <= seg.y + seg.h && r.y + r.h >= seg.y)
      : (r.h >= seg.h * 0.8 && r.x <= seg.x + seg.w && r.x + r.w >= seg.x)
  ));
  if (hostBands.length) {
    bandMin = Math.min(...hostBands.map((r) => (horiz ? r.x : r.y))) + 14;
    bandMax = Math.max(...hostBands.map((r) => (horiz ? r.x + r.w : r.y + r.h))) - 14;
  }

  const others = (castle.segments || []).filter(
    (o) => o.id !== seg.id && o.side === seg.side && o.approachDir === seg.approachDir,
  );
  const clearOfOthers = (lat) => !others.some((o) => {
    const o0 = horiz ? o.x : o.y;
    const o1 = horiz ? o.x + o.w : o.y + o.h;
    return lat >= o0 - 10 && lat <= o1 + 10;
  });

  const canStandAt = (lat) => {
    if (lat < bandMin || lat > bandMax || !clearOfOthers(lat)) return false;
    for (const dep of [d0, d1]) {
      const px = horiz ? lat : faceCoord - dv.x * dep;
      const py = horiz ? faceCoord - dv.y * dep : lat;
      if (!staticExtFree(castle, px, py)) return false;
      // Verify 6px lateral shoulder margin stays off nearby watchtowers/cliffs
      const sx0 = horiz ? px - 6 : px;
      const sy0 = horiz ? py : py - 6;
      const sx1 = horiz ? px + 6 : px;
      const sy1 = horiz ? py : py + 6;
      if (!staticExtFree(castle, sx0, sy0) || !staticExtFree(castle, sx1, sy1)) return false;
    }
    return true;
  };

  const maxExpand = seg.kind === 'gate' ? 54 : 32;
  let minLat = baseMin;
  let maxLat = baseMax;
  for (let p = baseMin - 6; p >= baseMin - maxExpand; p -= 6) {
    if (!canStandAt(p)) break;
    minLat = p;
  }
  for (let p = baseMax + 6; p <= baseMax + maxExpand; p += 6) {
    if (!canStandAt(p)) break;
    maxLat = p;
  }
  // a gate boxed in by masonry on a side (flanking towers, a causeway's parapets) is still
  // struck right up to its jamb there
  if (seg.kind === 'gate') {
    if (minLat === baseMin) minLat = baseMin - 6;
    if (maxLat === baseMax) maxLat = baseMax + 6;
  }
  const res = { min: minLat, max: maxLat };
  g._wideBoundsCache.set(seg.id, res);
  return res;
}

export function assaultFaceRect(g, seg) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const b = wideAssaultBounds(g, seg);
  return horiz
    ? { x: b.min, y: seg.y, w: Math.max(16, b.max - b.min), h: seg.h }
    : { x: seg.x, y: b.min, w: seg.w, h: Math.max(16, b.max - b.min) };
}

/**
 * Distance from (x, y) out to the wall's face line, along its approach; negative past the
 * drawn edge (where ground units stand at a north wall's hidden foot).
 */
export function wallFaceDist(g, seg, x, y) {
  const r = assaultFaceRect(g, seg);
  const d = rectDist(x, y, r);
  if (d > 0) return d;
  switch (seg.approachDir) {
    case 'down': return -(y - r.y);
    case 'up': return -(r.y + r.h - y);
    case 'right': return -(x - r.x);
    default: return -(r.x + r.w - x);
  }
}

export function wallStrikePoint(g, seg, x, y) {
  return nearestPointOnRect(x, y, assaultFaceRect(g, seg));
}

/** Ground point `dep` px out from the wall face, `lat` px along it (with solid-ground fallbacks). */
function wallPoint(g, seg, lat, dep) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const { df1, df2 } = wallDepths(seg);
  const dv = dirVec(seg.approachDir);
  const cx = seg.x + seg.w * 0.5;
  const cy = seg.y + seg.h * 0.5;
  const b = wideAssaultBounds(g, seg);
  const minL = b.min;
  const maxL = b.max;
  const makePt = (la, de) => (
    horiz
      ? { x: clamp(cx + la, minL, maxL), y: (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) - dv.y * de }
      : { x: (seg.approachDir === 'right' ? seg.x : seg.x + seg.w) - dv.x * de, y: clamp(cy + la, minL, maxL) }
  );
  for (const pt of [makePt(lat, dep), makePt(lat * 0.5, df1), makePt(0, df1), makePt(0, df2)]) {
    if (!invaderSolidAt(g, pt.x, pt.y)) return pt;
  }
  if (seg.dockPoint && !invaderSolidAt(g, seg.dockPoint.x, seg.dockPoint.y)) return { ...seg.dockPoint };
  return makePt(0, df2);
}

function wallSpan(g, seg) {
  const b = wideAssaultBounds(g, seg);
  return Math.max(24, b.max - b.min);
}

/** Default (unclaimed) hack spot: picked by unit id, spaced by body size. */
export function wallStandPoint(g, seg, inv) {
  const span = wallSpan(g, seg);
  // spots are spaced by body size so big units (trolls, black orks, giants)
  // get wider spots instead of overlapping on the 19px grid built for raiders
  const lane = hackLane(inv);
  const cols = Math.max(2, Math.floor(span / lane) + 1);
  const slot = inv.id % (cols * 2);
  const col = slot % cols;
  const rank = Math.floor(slot / cols);
  const step = cols > 1 ? span / (cols - 1) : 0;
  const spread = clamp(
    -span * 0.5 + col * step + (rank === 1 ? Math.min(lane * 0.47, step * 0.45) : 0),
    -span * 0.5,
    span * 0.5,
  );
  const depth = rank === 0 ? wallContactDepth(g, seg, inv) : wallSecondRowDepth(g, seg, inv);
  return wallPoint(g, seg, spread, depth);
}

const LADDER_HALF = 9.5;     // a ladder's rails, from its middle: no body stands on its foot
const CROWD_DEEP = 280;      // px out from the face the crowd at a wall may reach
const CROWD_WIDE = 130;      // ... and past either end of its front

/** How far along the wall its crowd may spread: past its front, half way to the next wall on that side. */
function crowdSides(g, seg, b, horiz) {
  let min = b.min - CROWD_WIDE, max = b.max + CROWD_WIDE;
  for (const o of g.castle.segments) {
    if (o.id === seg.id || o.side !== seg.side || o.approachDir !== seg.approachDir || !!o.inner !== !!seg.inner) continue;
    const o0 = horiz ? o.x : o.y;
    const o1 = o0 + (horiz ? o.w : o.h);
    if (o1 <= b.min) min = Math.max(min, (o1 + b.min) / 2);
    if (o0 >= b.max) max = Math.min(max, (o0 + b.max) / 2);
  }
  return { min: Math.min(min, b.min), max: Math.max(max, b.max) };
}

/** The ground at `lat` along the wall (map coordinate) and `depth` out from its face. */
function offWall(seg, lat, depth) {
  const dv = dirVec(seg.approachDir);
  return seg.approachDir === 'down' || seg.approachDir === 'up'
    ? { x: lat, y: (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) - dv.y * depth }
    : { x: (seg.approachDir === 'right' ? seg.x : seg.x + seg.w) - dv.x * depth, y: lat };
}

/**
 * How `inv` closes up to this wall or gate: straight at the stone once it is at its foot, or
 * down the crowd map to wherever the front is still free, or in behind those who stand there. The
 * map only brings it to the crowd: once stopped in it, it has its place, and presses straight on.
 * Null outside the crowd's ground (the wall's flow brings it there).
 */
export function wayToWall(g, seg, inv) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const b = wideAssaultBounds(g, seg);
  const contact = wallContactDepth(g, seg, inv);
  // the foot of the wall right in front of it (just inside the front's end, for one past it)
  const lat = horiz ? inv.x : inv.y;
  const foot = offWall(seg, clamp(lat, b.min + 2, b.max - 2), contact);
  const dx = foot.x - inv.x, dy = foot.y - inv.y, d = Math.hypot(dx, dy);
  const dv = dirVec(seg.approachDir);
  const lanes = [];
  // a ladder against this wall (docked, or about to be) keeps the ground at its foot
  for (const s of g.sieges) {
    if (s.kind !== 'ladder' || s.remove || s.state === 'destroyed') continue;
    if (s.state !== 'docked' && dist(s.x, s.y, s.groundX, s.groundY) > 140) continue;
    if (Math.abs(wallFaceDist(g, seg, s.groundX, s.groundY)) > 70) continue;
    lanes.push(horiz ? s.groundX : s.groundY);
  }
  // (one that can't climb keeps its whole body off it)
  const room = LADDER_HALF + (inv.cfg.noClimb ? CLASS_R[sizeClass(inv)] : 2.5);
  const field = () => crowdField(g, inv, inv.cfg.noClimb ? `${seg.id}|off` : seg.id,
    { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) },
    (x, y) => { const at = offWall(seg, clamp(horiz ? x : y, b.min, b.max), contact); return Math.hypot(at.x - x, at.y - y) < 12; },
    (x, y) => { const l = horiz ? x : y; return lanes.some((a) => Math.abs(l - a) < room) || !ownGround(g, seg, l, x, y); });
  const side = crowdSides(g, seg, b, horiz);
  const p = offWall(seg, side.min, -10), q = offWall(seg, side.max, CROWD_DEEP);
  // and leaves such ground, if there is anywhere to go (at work there it may stand a little nearer;
  // one waiting behind, as near as the rails: between two ladders those waiting shoved each other round)
  if (d < 60 && inv.cfg.noClimb && lanes.some((a) => Math.abs(lat - a) < (d > 14 ? LADDER_HALF : room - (inv.attacking ? 4 : 1)))) {
    const out = downField(field(), inv.x, inv.y, inv._wantX || 0, inv._wantY || 0, room + 8); // (it looks past the ladder)
    if (out) return { x: out.x, y: out.y, aside: true };
  }
  if (d <= 1.5 || (lat > b.min + 1 && lat < b.max - 1 && dx * dv.x + dy * dv.y <= 1.5 && d < 20)) return { x: dv.x, y: dv.y, there: true };
  if (d <= 14) return { x: dx / d, y: dy / d };
  const f = field();
  const way = downField(f, inv.x, inv.y, inv._wantX || 0, inv._wantY || 0);
  if (inv._inCrowd === seg.id) {
    // (unless the way to a free place lies quite open)
    if (!way || (openWay(f, inv.x, inv.y, way) > d + 16 && mayPress(g, inv, dx / d * 2, dy / d * 2))) return { x: dx / d, y: dy / d };
    inv._inCrowd = null;
  }
  return way || (d < 60 ? { x: dx / d, y: dy / d } : null);
}

/** Can it go that way at all, if only sliding along the stone? */
const mayPress = (g, u, x, y) => crowdMayPlace(g, u, u.x + x, u.y + y) || (Math.abs(x) > 0.5 && crowdMayPlace(g, u, u.x + x, u.y)) || (Math.abs(y) > 0.5 && crowdMayPlace(g, u, u.x, u.y + y));

/** How far out the crowd standing at this wall reaches now (0 with nobody there). */
export function crowdDepth(g, seg) {
  const all = g._wallCrowd || (g._wallCrowd = new Map());
  let c = all.get(seg.id);
  if (!c || g.time - c.t > 0.25) {
    c = { t: g.time, deep: 0 };
    for (const u of g.invaders) if (u._hackSeg === seg.id && u.layer === 0 && u.state !== 'death' && !u.remove && (u.attacking ? u._meleeAnchor && u._meleeAnchor.segId === seg.id : g.time - (u._waitT ?? -9) < 1)) c.deep = Math.max(c.deep, wallFaceDist(g, seg, u.x, u.y));
    all.set(seg.id, c);
  }
  return c.deep;
}

/** Ground on this wall's own outer side; looked up once per cell while the masonry stands. */
function ownGround(g, seg, lat, x, y) {
  let c = g._ownGround;
  if (!c || c.ver !== g.nav.version) c = g._ownGround = { ver: g.nav.version, m: new Map() };
  let m = c.m.get(seg.id);
  if (!m) { const f = wallPoint(g, seg, 0, wallFaceOffset(seg) + 14); c.m.set(seg.id, m = { cells: new Map(), yard: courtSide(g, f.x, f.y), inner: inCourtyard(g, f.x, f.y) }); }
  const k = Math.round(x / 4) * 1000 + Math.round(y / 4);
  let ok = m.cells.get(k);
  if (ok === undefined) m.cells.set(k, ok = inCourtyard(g, x, y) === m.inner && courtSide(g, x, y) === m.yard);
  return ok;
}

const ROOM_DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
/**
 * 0 = cramped (breach gap, against masonry, narrow rampart) … 1 = open ground.
 * Sampled once per tick per unit: 8 probes at 24px around its feet.
 */
export function roomOf(g, u) {
  if (u._roomT === g.time) return u._room;
  if (u.layer === 0 && isInBreachGap(g, u.x, u.y, 6)) {
    u._room = 0;
    u._roomT = g.time;
    u._roomX = u.x;
    u._roomY = u.y;
    return 0;
  }
  if (g.nav && g.nav.roomGridL0) {
    g.nav.ensureBuilt(g);
    const cx = clamp(Math.floor(u.x / CELL), 0, COLS - 1);
    const cy = clamp(Math.floor(u.y / CELL), 0, ROWS - 1);
    const idx = cy * COLS + cx;
    const f = u.layer === 1 ? g.nav.roomGridL1[idx] : g.nav.roomGridL0[idx];
    u._room = f;
    u._roomT = g.time;
    u._roomX = u.x;
    u._roomY = u.y;
    return f;
  }
  if (u._roomT !== undefined && (g.time - u._roomT) < 0.1
      && (Math.abs(u.x - u._roomX) + Math.abs(u.y - u._roomY)) < 10) {
    return u._room;
  }
  let free = 0;
  for (const [dx, dy] of ROOM_DIRS) {
    const px = u.x + dx * 24;
    const py = u.y + dy * 24;
    const ok = u.layer === 1 ? layer1Walkable(g, px, py) : (isOnBattlefield(px, py, 2) && !invaderSolidAt(g, px, py));
    if (ok) free++;
  }
  const f = clamp((free / 8 - 0.5) / 0.5, 0, 1);
  u._room = f;
  u._roomT = g.time;
  u._roomX = u.x;
  u._roomY = u.y;
  return f;
}

/**
 * May attacker `a` be moved to (nx, ny) by the crowd? Never into masonry or through a wall, and
 * never out of reach of what it is striking.
 */
export function crowdMayPlace(g, a, nx, ny) {
  if (a.layer === 1) return layer1Walkable(g, nx, ny) && !tooWide(g, a, nx, ny);
  if (a.layer === 2) return true; // (in the air: sim/flight.js)
  if (!isOnBattlefield(nx, ny, 6) || invaderSolidAt(g, nx, ny) || tooWide(g, a, nx, ny)) return false;
  if (inCourtyard(g, nx, ny) !== inCourtyard(g, a.x, a.y) && !isInBreachGap(g, a.x, a.y, 2) && !isInBreachGap(g, nx, ny, 2)) return false;
  if (!a.attacking) return true;
  if (a.role === 'archer' && a._aimTarget) {
    const t = a._aimTarget;
    if (dist(nx, ny, t.x, t.y) > Math.max(a.cfg.range - 0.5, dist(a.x, a.y, t.x, t.y))) return false;
  }
  const anc = a._meleeAnchor;
  if (anc) {
    if (anc.kind === 'unit' && dist(nx, ny, anc.x, anc.y) > anc.maxR + 0.5) return false;
    if (anc.kind === 'keep' && rectDist(nx, ny, anc.rect || g.castle.keep) > a.cfg.range + 3.5) return false;
    if (anc.kind === 'seg') {
      const seg = getSegment(g, anc.segId);
      if (seg && (wallFaceDist(g, seg, nx, ny) > wallStrikeReach(seg, a) + 2.5 || dist(nx, ny, anc.standX, anc.standY) > 30)) return false;
      if (seg && keepsBack(seg, a) && wallFaceDist(g, seg, nx, ny) < Math.min(wallContactDepth(g, seg, a) - 1, wallFaceDist(g, seg, a.x, a.y))) return false; // (nor shoved in from where it keeps back)
    }
  }
  return true;
}

export function nearestSegmentTo(g, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const seg of g.castle.segments) {
    if (seg.inner) continue;
    const dd = Math.hypot(x - (seg.x + seg.w * 0.5), y - (seg.y + seg.h * 0.5));
    if (dd < bestD) { bestD = dd; best = seg; }
  }
  return best;
}
