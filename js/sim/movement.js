// js/sim/movement.js
// Geometry predicates, collision checks (masonry, Keep, highland cliffs),
// local boids crowd separation, flow-field / A* steering, and siege engine routing.

import {
  WORLD_W, WORLD_H, WALL_FACE_H, INNER_NORTH_FACE_H, NORTH_FOOT_INSET,
  isInOuterFootprintAsym, isInTowerFootprint, isInCourtyardArea,
  isOnCourtyardFloor, isOnRampartSurface, resolveDefenderMovement, isPointInZone, getZoneById, pointInAnyKeep, waterSpeedMul, inCausewayWall, inWallStep,
  inWallFoot, innerFaceH,
  breachInsets, inBreachCut,
} from '../castles.js';
import { clamp, lerp, dist, rectDist, nearestPointOnRect, pointInRectPad, dirVec } from '../utils.js';
import { emitPopup } from '../particles.js';
import { getSegment, setFacing } from './state.js';
import {
  hasGridLOS, findGridPath, findEnginePath, findEnginePathAvoiding, findInvaderPath, CELL, COLS, ROWS,
} from './nav.js';
import { bodyRadius, crowdTraits, unitMass, MOVE } from '../config.js';
import { flowToward } from './flow.js';

// Last resort after the sideways probes: a unit whose steering gets nowhere this frame and
// that has stayed within 2px of one spot (stopped or jittering) for half a second is wedged
// against geometry the nav grid already routes around (a corner it reached off-centre, a
// cell the grid calls blocked); it walks to the centre of the nearest open cell. (A unit
// merely slowed by a crowd still moves each frame and is left alone.)
function unwedge(g, u, grid, toward, prevX, prevY, speed, dt) {
  if (u._wedgeX == null || Math.hypot(u.x - u._wedgeX, u.y - u._wedgeY) > 2 || g.time - (u._wedgeAt || 0) > 0.2) {
    u._wedgeX = u.x; u._wedgeY = u.y; u._wedgeT = 0;
  }
  u._wedgeAt = g.time;
  u._wedgeT += dt;
  if (u._wedgeT < 0.5 || !grid || Math.hypot(u.x - prevX, u.y - prevY) >= 0.05) return;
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
      if (d > 1.5 && d < bestD) { bestD = d; bx = px; by = py; }
    }
  }
  if (bestD < Infinity) toward(g, u, bx, by, speed, dt);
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
    if (pointInRectPad(x, y, seg, pad)) return true;
  }
  return false;
}

/** The breached segments, looked up once per tick (and again whenever the set changes). */
export function breachedSegs(g) {
  const c = g._breachSegs;
  if (c && c.tick === g.tick && c.size === g.breached.size && c.time === g.time) return c.list;
  const list = [];
  for (const id of g.breached) { const seg = getSegment(g, id); if (seg) list.push(seg); }
  g._breachSegs = { tick: g.tick, time: g.time, size: g.breached.size, list };
  return list;
}

/** isInBreachGap(g, u.x, u.y, 4) for a unit, remembered while it stands still within a tick. */
function unitInBreachGap4(g, u) {
  if (u._bg4T === g.time && u._bg4X === u.x && u._bg4Y === u.y && u._bg4N === (g.breached ? g.breached.size : 0)) return u._bg4;
  u._bg4 = isInBreachGap(g, u.x, u.y, 4);
  u._bg4T = g.time; u._bg4X = u.x; u._bg4Y = u.y; u._bg4N = g.breached ? g.breached.size : 0;
  return u._bg4;
}

/** Extended breach corridor piercing the padded exterior/interior wall aprons. */
export function isInBreachPass(g, x, y) {
  if (!g.breached || g.breached.size === 0) return false;
  const segs = breachedSegs(g);
  for (let i = 0; i < segs.length; i++) {
    const p = breachPassBox(g, segs[i]);
    if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) return true;
  }
  return false;
}

const _passBox = new WeakMap();
/** A breached segment's pass corridor as a box (fixed by the castle's geometry: worked out once). */
function breachPassBox(g, seg) {
  let p = _passBox.get(seg);
  if (p) return p;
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

export function isReachableGroundInvader(g, x, y) {
  return inCourtyard(g, x, y) || isInBreachGap(g, x, y, 2);
}

/** True when (x, y) lies inside an impassable highland cliff polygon/rect. */
export function pointInCliffs(castle, x, y, pad = 0) {
  const cliffs = castle.cliffs;
  if (!cliffs || !cliffs.length) return false;
  for (let i = 0; i < cliffs.length; i++) {
    const r = cliffs[i];
    if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) {
      return true;
    }
  }
  return false;
}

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
/** The first inner gate still standing, or null (also null on castles without an inner ward). */
export function intactInnerGate(g) {
  if (!g.castle.innerWard) return null;
  for (const s of g.castle.segments) if (s.inner && !g.breached.has(s.id)) return s;
  return null;
}
/** True inside a standing inner gate (solid for invaders). */
export function innerGateSolid(g, x, y, pad = 0) {
  if (!g.castle.innerWard) return false;
  for (const s of g.castle.segments) {
    if (!s.inner || g.breached.has(s.id)) continue;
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
  return x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h ? 2 : 1;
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
  const free = (px, py) => !invaderSolidAt(g, px, py) && (!u.entered || isOnBattlefield(px, py, 4));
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
//  local boids crowd separation & steered locomotion
// =====================================================================
// a walker stuck >1s in a crowd slips between allies at this fraction of normal spacing
const JAM_SQUEEZE = 0.3;
const JAM_LIMIT = 1; // seconds of full squeeze before a unit gives up and waits

/**
 * Is there room to step forward along (dirX, dirY)? False while an attacker that isn't
 * walking the same way (standing, fighting, queuing) fills the personal space ahead:
 * a unit queuing behind a crowd waits on this rather than on a timer.
 */
export function roomAhead(g, u, dirX, dirY) {
  const len = Math.hypot(dirX, dirY);
  if (len < 0.001 || !g.invaderGrid) return true;
  const vx = dirX / len;
  const vy = dirY / len;
  const ru = bodyRadius(u);
  let room = true;
  g.invaderGrid.forEachInRadius(u.x, u.y, 64, (b) => {
    if (!room || b === u || b.state === 'death' || b.remove || b.layer !== u.layer || !b.entered) return;
    if (b.climbing || b.descending || b.insideTower) return;
    const dx = b.x - u.x;
    const dy = b.y - u.y;
    const d = Math.hypot(dx, dy) || 0.05;
    if ((vx * dx + vy * dy) / d < 0.5) return; // not ahead
    // one walking our way is the queue moving off, not a blocker
    if (!b.attacking && g.time - (b._steerAt ?? -1) <= 0.03 && (b._steerVx || 0) * vx + (b._steerVy || 0) * vy > 0.5) return;
    if (d >= (ru + bodyRadius(b)) * 2.6 + 10) return;
    if (d < pairMinDist(g, u, b, false) + 4) room = false; // (queue at the spacing standers keep)
  });
  return room;
}

/** Another attacker within normal personal space of u (i.e. u is held up by a crowd). */
function crowdedAround(g, u) {
  const tr = crowdTraits();
  let hit = false;
  g.invaderGrid.forEachInRadius(u.x, u.y, 60, (o) => {
    if (hit || o === u || o.state === 'death' || o.remove || o.layer !== u.layer) return;
    if (Math.hypot(o.x - u.x, o.y - u.y) < (bodyRadius(u) + bodyRadius(o)) * tr.open.space + tr.open.pad + 4) hit = true;
  });
  return hit;
}

function onHackLine(g, u) { return g.time - (u._hackLineT ?? -1) < 0.1; }

export function computeSeparation(g, u, grid, radius = 22, maxForce = 0.65) {
  let sx = 0;
  let sy = 0;
  const tr = crowdTraits();
  const ru = bodyRadius(u);
  // defenders hold their posts at the tight spacing so they never jitter
  const isDef = u.type && u.type.indexOf('defender_') === 0;
  const uSpace = isDef ? tr.tight.space
    : (onHackLine(g, u) ? tr.tight.space * tr.breach : spacingFor(g, tr, u).space * lerp(1, JAM_SQUEEZE, u._jam || 0));
  // (the grid's cells walked directly, in forEachInRadius's order and with its test)
  const ux = u.x;
  const uy = u.y;
  const layer = u.layer;
  const R = radius + 22 + tr.open.pad * 6;
  const R2 = R * R;
  const { buckets, cols, rows, cellSize } = grid;
  const minCX = Math.max(0, Math.floor((ux - R) / cellSize));
  const maxCX = Math.min(cols - 1, Math.floor((ux + R) / cellSize));
  const minCY = Math.max(0, Math.floor((uy - R) / cellSize));
  const maxCY = Math.min(rows - 1, Math.floor((uy + R) / cellSize));
  const r0 = radius * 0.6;
  const sp = uSpace / 1.1;
  for (let cy = minCY; cy <= maxCY; cy++) {
    for (let cx = minCX; cx <= maxCX; cx++) {
      const bucket = buckets[cy * cols + cx];
      for (let i = 0; i < bucket.length; i++) {
        const other = bucket[i];
        const ex = other.x - ux;
        const ey = other.y - uy;
        if (ex * ex + ey * ey > R2) continue;
        if (other === u || other.remove || other.state === 'death') continue;
        if (other.layer !== layer) continue;
        if (other.climbing || other.descending || other.insideTower) continue;

        let dx = ux - other.x;
        let dy = uy - other.y;
        let d = Math.hypot(dx, dy);
        if (d < 0.05) {
          const ang = ((u.id * 1.618 + other.id * 2.718) % (Math.PI * 2));
          dx = Math.cos(ang);
          dy = Math.sin(ang);
          d = 0.05;
        }
        const r = Math.max(r0, (ru + bodyRadius(other)) * 1.4 * sp);
        if (d >= r) continue;
        const w = 1 - d / r;
        sx += (dx / d) * w;
        sy += (dy / d) * w;
      }
    }
  }

  const mag = Math.hypot(sx, sy);
  if (mag > maxForce && mag > 0) {
    sx = (sx / mag) * maxForce;
    sy = (sy / mag) * maxForce;
  }
  return { x: sx, y: sy };
}

function combineHeadingAndSeparation(dirX, dirY, sepX, sepY, sepWeight) {
  let sx = sepX * sepWeight;
  let sy = sepY * sepWeight;
  // Guarantee forward progress along the primary navigation vector so crowds
  // never stall or cancel out into zero net motion.
  const dot = sx * dirX + sy * dirY;
  if (dot < -0.35) {
    const fix = -0.35 - dot;
    sx += dirX * fix;
    sy += dirY * fix;
  }
  let vx = dirX + sx;
  let vy = dirY + sy;
  const mag = Math.hypot(vx, vy);
  if (mag > 0.001) {
    vx /= mag;
    vy /= mag;
  } else {
    vx = dirX;
    vy = dirY;
  }
  return { vx, vy };
}

/**
 * Steers a ground invader along normalized heading (dirX, dirY) blended with
 * local crowd separation. Falls back to pure heading if separation pushes into a corner.
 */
export function invaderSteer(g, u, dirX, dirY, speed, dt, sepWeight = 1.0) {
  const hLen = Math.hypot(dirX, dirY);
  if (hLen < 0.001) return false;
  const hx = dirX / hLen;
  const hy = dirY / hLen;

  let vx = hx;
  let vy = hy;
  if (sepWeight > 0.01 && g.invaderGrid) {
    const sep = computeSeparation(g, u, g.invaderGrid, 22, 0.65);
    if (sep.x !== 0 || sep.y !== 0) {
      const comb = combineHeadingAndSeparation(hx, hy, sep.x, sep.y, sepWeight);
      vx = comb.vx;
      vy = comb.vy;
    }
  }
  u._wantX = hx; // where it means to go (its actual step may be bent by the crowd)
  u._wantY = hy;

  const prevX = u.x;
  const prevY = u.y;
  const reach = Math.max(12, speed * dt * 2);
  invaderToward(g, u, u.x + vx * reach, u.y + vy * reach, speed, dt);
  if (Math.hypot(u.x - prevX, u.y - prevY) < 0.05 && (vx !== hx || vy !== hy)) {
    invaderToward(g, u, u.x + hx * reach, u.y + hy * reach, speed, dt);
  }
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
export function layer1Steer(g, u, dirX, dirY, speed, dt, sepWeight = 0.7) {
  const hLen = Math.hypot(dirX, dirY);
  if (hLen < 0.001) return false;
  const hx = dirX / hLen;
  const hy = dirY / hLen;

  let vx = hx;
  let vy = hy;
  if (sepWeight > 0.01 && g.invaderGrid) {
    const sep = computeSeparation(g, u, g.invaderGrid, 20, 0.58);
    if (sep.x !== 0 || sep.y !== 0) {
      const comb = combineHeadingAndSeparation(hx, hy, sep.x, sep.y, sepWeight);
      vx = comb.vx;
      vy = comb.vy;
    }
  }

  const prevX = u.x;
  const prevY = u.y;
  const reach = Math.max(12, speed * dt * 2);
  layer1Toward(g, u, u.x + vx * reach, u.y + vy * reach, speed, dt);
  if (Math.hypot(u.x - prevX, u.y - prevY) < 0.05 && (vx !== hx || vy !== hy)) {
    layer1Toward(g, u, u.x + hx * reach, u.y + hy * reach, speed, dt);
  }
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
      if (layer1Walkable(g, nx, ny)) { u.x = nx; u.y = ny; break; }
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

/**
 * Walk toward (tx, ty). `queue` = [minD, maxD] makes the walker stand
 * (u.queueWait) instead of shoving into units standing in its way while it is between
 * minD and maxD px from the goal — closer in, it slips between them to its spot.
 */
export function invaderNavigateTo(g, u, tx, ty, speed, dt, sepWeight = 0.7, queue = null) {
  const dGoal = dist(u.x, u.y, tx, ty);
  if (dGoal < 1.5) return true;
  const effSep = isInBreachPass(g, u.x, u.y) ? Math.min(sepWeight, 0.25) : sepWeight;
  u._navTx = tx; u._navTy = ty; u._navT = g.time; // (for traces)
  // shared flow field to the goal: no per-unit route to fall off and re-plan
  const f = flowToward(g, u, tx, ty);
  if (f.ok) {
    u._navPath = null;
    // a spot already taken by others standing there: stop at the back of them (arrived)
    if (queue && dGoal >= queue[0] && dGoal < queue[1] && !roomAhead(g, u, f.vx, f.vy)) {
      u.queueWait = g.time;
      return queue[1] <= 48; // (a taken spot near the goal counts as reached)
    }
    if (f.vx === 0 && f.vy === 0) {
      // as near as it can stand (the spot itself is in masonry or too tight for its size)
      u.queueWait = g.time;
      return true;
    }
    const sw = dGoal < 6 ? 0 : dGoal < 18 ? effSep * 0.45 : effSep;
    invaderSteer(g, u, f.vx, f.vy, speed, dt, sw);
    return dist(u.x, u.y, tx, ty) < 4;
  }
  // (no field answer: off the fine grid, say) the coarse route

  g.nav.ensureBuilt(g);
  if (hasGridLOS(g.nav.invGround, u.x, u.y, tx, ty)) {
    u._navPath = null;
    const sw = dGoal < 6 ? 0 : dGoal < 18 ? effSep * 0.45 : effSep;
    invaderSteer(g, u, (tx - u.x) / dGoal, (ty - u.y) / dGoal, speed, dt, sw);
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
    invaderSteer(g, u, (tx - u.x) / dGoal, (ty - u.y) / dGoal, speed, dt, effSep);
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
    const sw = u._navPath.length === 1 && dw < 6 ? 0 : (u._navPath.length === 1 && dw < 18 ? effSep * 0.45 : effSep);
    invaderSteer(g, u, (wp.x - u.x) / dw, (wp.y - u.y) / dw, speed, dt, sw);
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

export const ENGINE_RADIUS = { ladder: 18, ram: 28, tower: 34 };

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
  const free = (px, py) => layer1Walkable(g, px, py);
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
export function layer1FlowTo(g, u, tx, ty, speed, dt, sepWeight = 0.65) {
  const f = flowToward(g, u, tx, ty, 'inv1');
  if (!f.ok) return false;
  if (f.vx === 0 && f.vy === 0) { u.queueWait = g.time; return true; } // as near as it can get
  layer1Steer(g, u, f.vx, f.vy, speed, dt, sepWeight);
  return true;
}

/**
 * An attacker on a stretch of wall-walk that breaches have cut off from every
 * staircase climbs down the rubble of the nearest breach it can reach. Returns true while
 * it is handling the unit (walking to the broken end, or starting down).
 */
export function breachDescent(g, inv, speed, dt) {
  if (!g.breached || !g.breached.size) return false;
  let best = null;
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (!seg) continue;
    const horiz = seg.approachDir === 'up' || seg.approachDir === 'down';
    const cx = seg.x + seg.w * 0.5;
    const cy = seg.y + seg.h * 0.5;
    for (const sgn of [-1, 1]) {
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
      const f = flowToward(g, inv, end.x, end.y, 'inv1');
      if (!f.ok) continue;
      if (!best || f.dist < best.f.dist) best = { end, land, f };
    }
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
  layer1Steer(g, inv, best.f.vx, best.f.vy, speed, dt, 0.65);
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

/** The depth at which `u` stands with its body against the stone: the front row's line. */
export function wallContactDepth(g, seg, u) {
  return Math.max(wallCollisionContact(g, seg), wallFaceOffset(seg) + bodyRadius(u) + CONTACT_GAP);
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

function findNearestFreeLat(occ, targetLat, w, minLat, maxLat) {
  const lo = minLat + w * 0.5;
  const hi = maxLat - w * 0.5;
  if (lo > hi) {
    const mid = (minLat + maxLat) * 0.5;
    return occ.length === 0 ? mid : null;
  }
  const pref = clamp(targetLat, lo, hi);
  const fits = (lat) => {
    const a0 = lat - w * 0.5 + 1;
    const a1 = lat + w * 0.5 - 1;
    for (let i = 0; i < occ.length; i++) {
      if (a0 < occ[i][1] && occ[i][0] < a1) return false;
    }
    return true;
  };
  if (fits(pref)) return pref;
  const maxD = maxLat - minLat;
  for (let delta = 4; delta <= maxD; delta += 4) {
    const c1 = pref + delta;
    const c2 = pref - delta;
    const order = targetLat >= pref ? [c1, c2] : [c2, c1];
    for (const cand of order) {
      if (cand >= lo - 0.01 && cand <= hi + 0.01 && fits(clamp(cand, lo, hi))) {
        return clamp(cand, lo, hi);
      }
    }
  }
  return null;
}

/**
 * Assigns each wall-hacker a personal spot along the wall/gate using
 * proximity-matched stable lateral slots across the gate + flanking curtain piers,
 * promoting Rank-1 straight forward without shuffling. Returns { pt, wait }.
 */
const LADDER_LANE_HALF = 12; // a ladder's rails (half width 8.5-9.5) plus a hand's breadth

export function hackSpotFor(g, seg, inv) {
  if (!g._hackReg) { g._hackReg = new Map(); g._hackLay = new Map(); g._hackSlots = new Map(); }
  let reg = g._hackReg.get(seg.id);
  if (!reg) { reg = []; g._hackReg.set(seg.id, reg); }
  inv._hackClaimT = g.time;
  inv._hackSeg = seg.id;
  if (!reg.includes(inv.id)) reg.push(inv.id);

  let lay = g._hackLay.get(seg.id);
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const centerLat = horiz ? (seg.x + seg.w * 0.5) : (seg.y + seg.h * 0.5);

  if (!lay || lay.t !== g.time || (!lay.spots.has(inv.id) && !lay.wait.has(inv.id))) {
    if (g._invByIdT !== g.time) { g._invById = new Map(g.invaders.map((u) => [u.id, u])); g._invByIdT = g.time; }
    // drop claims from units that died or stopped hacking this wall
    for (let i = reg.length - 1; i >= 0; i--) {
      const u = g._invById.get(reg[i]);
      if (!u || u.remove || u.state === 'death' || u._hackSeg !== seg.id || g.time - (u._hackClaimT ?? -9) > 0.3) reg.splice(i, 1);
    }
    const spots = new Map();
    const wait = new Set();

    const b = wideAssaultBounds(g, seg);
    let prevSlots = g._hackSlots.get(seg.id);
    if (!prevSlots) { prevSlots = new Map(); g._hackSlots.set(seg.id, prevSlots); }

    // A ladder against this wall (docked, or about to be) owns its strip of the face from
    // the wall up to its foot: no hacker takes a spot there, and one already on it moves
    // aside, so only the units going up stand on a ladder.
    const ladderLanes = [];
    for (const s of g.sieges) {
      if (s.kind !== 'ladder' || s.remove || s.state === 'destroyed') continue;
      if (s.state !== 'docked' && dist(s.x, s.y, s.groundX, s.groundY) > 140) continue;
      if (Math.abs(wallFaceDist(g, seg, s.groundX, s.groundY)) > 70) continue;
      const lat = horiz ? s.groundX : s.groundY;
      if (lat < b.min - LADDER_LANE_HALF || lat > b.max + LADDER_LANE_HALF) continue;
      ladderLanes.push([lat - LADDER_LANE_HALF, lat + LADDER_LANE_HALF]);
    }
    const occ0 = ladderLanes.map((l) => [...l]);
    const occ1 = ladderLanes.map((l) => [...l]);
    const keptRank1 = [];
    const unassigned = [];

    // Keep existing valid slot holders at their lateral positions to prevent shuffling.
    for (const id of reg) {
      const u = g._invById.get(id);
      const w = hackLane(u);
      const held = prevSlots.get(id);
      if (held && held.lat >= b.min && held.lat <= b.max) {
        if (held.rank === 0) {
          const lat = findNearestFreeLat(occ0, held.lat, w, b.min, b.max);
          if (lat !== null && Math.abs(lat - held.lat) <= 12) {
            occ0.push([lat - w * 0.5, lat + w * 0.5]);
            spots.set(id, { spread: lat - centerLat, lat, rank: 0, w, depth: wallContactDepth(g, seg, u) });
            continue;
          }
        }
        keptRank1.push({ u, id, w, held });
      } else {
        unassigned.push({ u, id, w });
      }
    }

    // Promote Rank-1 holders forward if Rank-0 opened up directly ahead of them.
    const stillRank1 = [];
    for (const k of keptRank1) {
      const frontLat = findNearestFreeLat(occ0, k.held.lat, k.w, b.min, b.max);
      if (frontLat !== null && Math.abs(frontLat - k.held.lat) <= 26) {
        occ0.push([frontLat - k.w * 0.5, frontLat + k.w * 0.5]);
        spots.set(k.id, { spread: frontLat - centerLat, lat: frontLat, rank: 0, w: k.w, depth: wallContactDepth(g, seg, k.u) });
      } else {
        const backLat = findNearestFreeLat(occ1, k.held.lat, k.w, b.min, b.max);
        if (backLat !== null && Math.abs(backLat - k.held.lat) <= 14) {
          occ1.push([backLat - k.w * 0.5, backLat + k.w * 0.5]);
          spots.set(k.id, { spread: backLat - centerLat, lat: backLat, rank: 1, w: k.w, depth: wallSecondRowDepth(g, seg, k.u) });
        } else {
          stillRank1.push(k);
        }
      }
    }

    for (const k of stillRank1) unassigned.push({ u: k.u, id: k.id, w: k.w });
    // Assign closest units first so frontline attackers don't trek behind latecomers.
    unassigned.sort((a, c) => wallFaceDist(g, seg, a.u.x, a.u.y) - wallFaceDist(g, seg, c.u.x, c.u.y));
    for (const item of unassigned) {
      const uLat = horiz ? item.u.x : item.u.y;
      const fLat = findNearestFreeLat(occ0, uLat, item.w, b.min, b.max);
      if (fLat !== null) {
        occ0.push([fLat - item.w * 0.5, fLat + item.w * 0.5]);
        spots.set(item.id, { spread: fLat - centerLat, lat: fLat, rank: 0, w: item.w, depth: wallContactDepth(g, seg, item.u) });
        continue;
      }
      const bLat = findNearestFreeLat(occ1, uLat, item.w, b.min, b.max);
      if (bLat !== null) {
        occ1.push([bLat - item.w * 0.5, bLat + item.w * 0.5]);
        spots.set(item.id, { spread: bLat - centerLat, lat: bLat, rank: 1, w: item.w, depth: wallSecondRowDepth(g, seg, item.u) });
      } else {
        wait.add(item.id);
      }
    }

    prevSlots.clear();
    for (const [id, sp] of spots.entries()) prevSlots.set(id, sp);
    lay = { t: g.time, b, spots, wait, back: wallDepths(seg).d1 + 10 };
    g._hackLay.set(seg.id, lay);
  }
  const spot = lay.spots.get(inv.id);
  if (spot) {
    const pt = wallPoint(g, seg, spot.spread, spot.depth);
    // Blocked on the way to my spot by someone already hacking on it (hackers may
    // work a little off their own spot)? Swap claims: they keep the spot they
    // stand on and I take theirs, which is free.
    if ((inv._jam || 0) >= 1 && dist(inv.x, inv.y, pt.x, pt.y) > 14) {
      const occ = g.invaders.find((o) => o !== inv && o.dbg === 'hack' && o._hackSeg === seg.id && o.state !== 'death'
        && dist(o.x, o.y, pt.x, pt.y) < (bodyRadius(o) + bodyRadius(inv)) * 1.2);
      if (occ) {
        const prevSlots = g._hackSlots.get(seg.id);
        const sa = prevSlots && prevSlots.get(inv.id);
        const sb = prevSlots && prevSlots.get(occ.id);
        if (sa && sb) {
          prevSlots.set(inv.id, sb);
          prevSlots.set(occ.id, sa);
          g._hackLay.delete(seg.id);
          inv._jam = 0;
          return hackSpotFor(g, seg, inv);
        }
      }
    }
    return { pt, wait: false, rank: spot.rank };
  }
  const uLat = horiz ? inv.x : inv.y;
  const clampedLat = clamp(uLat, lay.b.min, lay.b.max) - centerLat;
  return { pt: wallPoint(g, seg, clampedLat, lay.back + hackLane(inv) + 10), wait: true };
}

function projectTangential(mx, my, rx, ry) {
  const len = Math.hypot(rx, ry);
  if (len < 0.001) return { x: mx, y: my };
  const tx = -ry / len;
  const ty = rx / len;
  const proj = mx * tx + my * ty;
  return { x: tx * proj, y: ty * proj };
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

/** Effective spacing for a unit (or a pair: pass both) under the active crowd model. */
function spacingFor(g, tr, a, b = null) {
  const f = b ? Math.min(roomOf(g, a), roomOf(g, b)) : roomOf(g, a);
  return {
    space: lerp(tr.tight.space, tr.open.space, f),
    pad: lerp(tr.tight.pad, tr.open.pad, f),
    defSpace: lerp(tr.tight.defSpace, tr.open.defSpace, f),
  };
}

function pairMinDist(g, a, b, passing = true) {
  const tr = crowdTraits();
  const f = Math.min(roomOf(g, a), roomOf(g, b));
  let md = (bodyRadius(a) + bodyRadius(b)) * lerp(tr.tight.space, tr.open.space, f) + lerp(tr.tight.pad, tr.open.pad, f);
  if (a.layer === 0 && (unitInBreachGap4(g, a) || unitInBreachGap4(g, b))) md *= tr.breach; // squeeze through a breach
  else if (onHackLine(g, a) || onHackLine(g, b)) md *= tr.breach; // shoulder to shoulder at a wall
  else if (a.role === 'archer' && b.role === 'archer') md = Math.max(md, 22);
  md *= lerp(1, JAM_SQUEEZE, Math.max(a._jam || 0, b._jam || 0)); // let a jammed walker squeeze past
  // the readable spacing is kept between units that move together (both standing, or
  // walking the same way); any other pair is passing each other, a walker past a stander or
  // two walkers crossing, and passes at body contact (a troll walking against a milling
  // crowd was shoved back by every walker it met head-on, over and over)
  if (passing) {
    const aW = !a.attacking && g.time - (a._steerAt ?? -1) <= 0.03;
    const bW = !b.attacking && g.time - (b._steerAt ?? -1) <= 0.03;
    const together = aW === bW && (!aW || (a._steerVx || 0) * (b._steerVx || 0) + (a._steerVy || 0) * (b._steerVy || 0) > 0.5);
    if (!together) md = Math.min(md, bodyRadius(a) + bodyRadius(b) + 1);
  }
  return md;
}

/**
 * Post-update soft personal-space relaxation pass across active same-layer attackers.
 * Resolves overlap during static melee fights, wall-hacking, archer volleys, and ladder queues
 * while strictly respecting terrain walkability, forward walk progress, and weapon/hack anchor reach.
 */
export function relaxInvaderCrowds(g, dt) {
  if (!g.invaderGrid) return;
  const tr = crowdTraits();
  const maxStep = Math.min(tr.step, tr.step * 19 * dt);
  const searchR = Math.min(96, 36 * tr.open.space + tr.open.pad + 6);
  // the widest a pair's spacing can ever be (pairMinDist only ever shrinks it, archers aside):
  // pairs further apart than this are skipped before the costly spacing checks
  const maxSpace = Math.max(tr.open.space, tr.tight.space);
  const maxPad = Math.max(tr.open.pad, tr.tight.pad);
  const { buckets, cols: gCols, rows: gRows, cellSize: cs } = g.invaderGrid;
  let maxR = 0; // the bulkiest attacker on the field bounds every unit's search
  for (const u of g.invaders) if (!u.remove && u.state !== 'death') maxR = Math.max(maxR, bodyRadius(u));

  // Each unit's part of the pair test, copied into flat arrays once per pass (the pass reads
  // every neighbour of every unit, and the units are objects of many shapes, slow to read
  // in a tight loop). What the pass changes is kept in step: a unit's position when it
  // moves, its jam when its own turn updates it; room and breach are looked up on first use.
  const invs = g.invaders;
  const n = invs.length;
  const S = relaxScratch(n, buckets.length);
  const { X, Y, RAD, LAY, ELIG, MASS, WALK, SVX, SVY, HACK, ARCH, JAM, ROOM, BG, cellStart, cellItems } = S;
  const breachOpen = !!(g.breached && g.breached.size);
  for (let i = 0; i < n; i++) {
    const u = invs[i];
    u._ri = i;
    X[i] = u.x; Y[i] = u.y;
    RAD[i] = bodyRadius(u);
    LAY[i] = u.layer;
    ELIG[i] = (u.state === 'death' || u.remove || !u.entered || u.climbing || u.descending || u.insideTower) ? 0 : 1;
    MASS[i] = unitMass(u);
    WALK[i] = (!u.attacking && g.time - (u._steerAt ?? -1) <= 0.03) ? 1 : 0;
    SVX[i] = u._steerVx || 0; SVY[i] = u._steerVy || 0;
    HACK[i] = onHackLine(g, u) ? 1 : 0;
    ARCH[i] = u.role === 'archer' ? 1 : 0;
    JAM[i] = u._jam || 0;
    ROOM[i] = -1;
    BG[i] = -1;
  }
  let k = 0;
  for (let c = 0; c < buckets.length; c++) {
    cellStart[c] = k;
    const bk = buckets[c];
    for (let i = 0; i < bk.length; i++) cellItems[k++] = bk[i]._ri;
  }
  cellStart[buckets.length] = k;
  const tightSpace = tr.tight.space, openSpace = tr.open.space, tightPad = tr.tight.pad, openPad = tr.open.pad;
  const holdMul = MOVE.holdMul;

  for (let ai = 0; ai < n; ai++) {
    const a = invs[ai];
    if (!ELIG[ai]) continue;
    // Jam valve: a unit that is trying to walk but makes no progress (narrow
    // rampart, stair, corner) gradually drops to breach spacing until it is through.
    // If it still hasn't got anywhere after JAM_LIMIT seconds of full squeeze it is
    // queuing at a crowded destination, not passing through: it returns to normal
    // spacing and waits there, so crowds never collapse into a heap.
    if (g.time - (a._jamT ?? -9) >= 0.5) {
      const chasing = g.time - (a._chaseTickT ?? -9) < 0.1; // chasers queue as a second rank instead
      const walking = a.state === 'walk' && !a.attacking && !a.crowdWait && !a.hackWait && !a.breachWait && !a.waitClimb && !chasing;
      // measured from an anchor so back-and-forth jostling doesn't count as progress
      const away = a._jamX == null ? 99 : Math.hypot(a.x - a._jamX, a.y - a._jamY);
      // a queuing unit only stops waiting once it has really moved on
      if (a._jamHold && Math.hypot(a.x - a._holdX, a.y - a._holdY) >= 20) a._jamHold = false;
      if (away >= 8 && !a._jamHold) {
        a._jam = Math.max(0, (a._jam || 0) - 0.34);
        a._jamX = a.x; a._jamY = a.y; a._jamFullT = null;
      } else if (walking && !a._jamHold) {
        a._jam = Math.min(1, (a._jam || 0) + 0.34);
        if (a._jam >= 1) {
          if (a._jamFullT == null) a._jamFullT = g.time;
          else if (g.time - a._jamFullT >= JAM_LIMIT && crowdedAround(g, a)) {
            // blocked by a crowd (not by terrain): queue here at normal spacing
            a._jamHold = true; a._holdX = a.x; a._holdY = a.y; a._jamFullT = null;
          }
        }
      } else {
        a._jam = Math.max(0, (a._jam || 0) - 0.34);
      }
      a._jamT = g.time;
    }
    JAM[ai] = a._jam || 0;
    // a carrier keeps its place on its ladder; the others go round it
    if (a.carrying && a.ladderId) continue;

    let px = 0;
    let py = 0;
    let deep = false;
    const ra0 = bodyRadius(a);
    // a standing unit (queuing, holding, fighting) gives little way to walkers: they are
    // the ones moving, so they slide round it instead of shoving it out of its place
    const aStands = a.attacking || (g.time - (a._steerAt || -1)) > 0.03;
    const reachA = Math.min(searchR, Math.max((ra0 + maxR) * maxSpace + maxPad, 22));
    // (the grid's cells walked here directly: forEachInRadius's order and test, without a
    // call per neighbour; pairMinDist's sums inlined with a's half worked out once)
    const ax = a.x;
    const ay = a.y;
    const aLayer = LAY[ai];
    let roomA = -1; // (looked up at a's first neighbour, as pairMinDist did: roomOf remembers it for the tick)
    if (aLayer === 0 && breachOpen && BG[ai] < 0) BG[ai] = isInBreachGap(g, ax, ay, 4) ? 1 : 0;
    const bgA = aLayer === 0 && breachOpen && BG[ai] === 1;
    const hackA = HACK[ai] === 1;
    const archerA = ARCH[ai] === 1;
    const jamA = JAM[ai];
    const aW = WALK[ai] === 1;
    const aSvx = SVX[ai];
    const aSvy = SVY[ai];
    const mA = aStands ? MASS[ai] * holdMul : MASS[ai];
    const minCX = Math.max(0, Math.floor((ax - reachA) / cs));
    const maxCX = Math.min(gCols - 1, Math.floor((ax + reachA) / cs));
    const minCY = Math.max(0, Math.floor((ay - reachA) / cs));
    const maxCY = Math.min(gRows - 1, Math.floor((ay + reachA) / cs));
    const reachA2 = reachA * reachA;
    for (let cy = minCY; cy <= maxCY; cy++) {
      for (let cx = minCX; cx <= maxCX; cx++) {
        const c = cy * gCols + cx;
        const end = cellStart[c + 1];
        for (let bk = cellStart[c]; bk < end; bk++) {
          const j = cellItems[bk];
          let dx = ax - X[j];
          let dy = ay - Y[j];
          const d2 = dx * dx + dy * dy;
          if (d2 > reachA2) continue;
          if (j === ai || !ELIG[j] || LAY[j] !== aLayer) continue;
          const rb = RAD[j];
          const reach = Math.max((ra0 + rb) * maxSpace + maxPad, 22);
          if (d2 >= reach * reach) continue;
          // pairMinDist(g, a, b)
          if (roomA < 0) roomA = roomOf(g, a);
          if (ROOM[j] < 0) ROOM[j] = roomOf(g, invs[j]);
          const f = Math.min(roomA, ROOM[j]);
          let minDist = (ra0 + rb) * lerp(tightSpace, openSpace, f) + lerp(tightPad, openPad, f);
          let bgB = false;
          if (aLayer === 0 && breachOpen && !bgA) {
            if (BG[j] < 0) BG[j] = isInBreachGap(g, X[j], Y[j], 4) ? 1 : 0;
            bgB = BG[j] === 1;
          }
          if (aLayer === 0 && (bgA || bgB)) minDist *= tr.breach;
          else if (hackA || HACK[j]) minDist *= tr.breach;
          else if (archerA && ARCH[j]) minDist = Math.max(minDist, 22);
          minDist *= lerp(1, JAM_SQUEEZE, Math.max(jamA, JAM[j]));
          const bW = WALK[j] === 1;
          const together = aW === bW && (!aW || aSvx * SVX[j] + aSvy * SVY[j] > 0.5);
          if (!together) minDist = Math.min(minDist, ra0 + rb + 1);
          let d = Math.hypot(dx, dy);
          if (d >= minDist) continue;
          if (d < 0.05) {
            const b = invs[j];
            const ang = ((a.id * 1.618 + b.id * 2.718) % (Math.PI * 2));
            dx = Math.cos(ang);
            dy = Math.sin(ang);
            d = 0.05;
          }
          let w = (minDist - d) / minDist;
          if (w > 0.3) deep = true;
          // inverse mass: the lighter of the two gives the most way; one standing digs in
          // (MOVE.holdMul), so a walker slides off it unless it far outweighs it
          const mB = bW ? MASS[j] : MASS[j] * holdMul;
          w *= (2 * mB) / (mA + mB);
          px += (dx / d) * w;
          py += (dy / d) * w;
        }
      }
    }
    // solid bodies: attackers also keep out of the defenders they fight
    if (g.defenderGrid) {
      const ra = bodyRadius(a);
      g.defenderGrid.forEachInRadius(a.x, a.y, 32, (d) => {
        if (d.state === 'death' || d.remove || d.layer !== a.layer) return;
        // never hold an attacker further off than its own weapon can reach
        const md = Math.min((ra + bodyRadius(d)) * spacingFor(g, tr, a).defSpace, a.cfg.range - 4);
        let dx = a.x - d.x;
        let dy = a.y - d.y;
        let dd = Math.hypot(dx, dy);
        if (dd >= md) return;
        if (dd < 0.05) { dx = 1; dy = 0; dd = 0.05; }
        const w = (md - dd) / md;
        if (w > 0.3) deep = true;
        px += (dx / dd) * w * 1.5;
        py += (dy / dd) * w * 1.5;
      });
      const c = g.commander;
      if (c && !c.dead && c.layer === a.layer) {
        const md = Math.min((ra + bodyRadius(c)) * spacingFor(g, tr, a).defSpace, a.cfg.range - 4);
        const dd = Math.hypot(a.x - c.x, a.y - c.y);
        if (dd < md && dd > 0.05) {
          const w = (md - dd) / md;
          px += ((a.x - c.x) / dd) * w * 1.5;
          py += ((a.y - c.y) / dd) * w * 1.5;
        }
      }
    }

    const pLen = Math.hypot(px, py);
    if (pLen < 0.001) continue;

    const mag = Math.min(maxStep, pLen * maxStep);
    let mx = (px / pLen) * mag;
    let my = (py / pLen) * mag;

    // Actively walking units only relax perpendicular to their heading so forward
    // path progress never stalls into zero net motion behind crowds or at corners.
    const isActivelySteering = !a.attacking && !a.waitClimb && (g.time - (a._steerAt || -1)) <= 0.03;
    if (isActivelySteering && (a._steerVx || a._steerVy) && !deep) {
      const side = projectTangential(mx, my, a._steerVx, a._steerVy);
      mx = side.x * 0.65;
      my = side.y * 0.65;
      if (Math.hypot(mx, my) < 0.02) continue;
    } else if (isActivelySteering && (a._steerVx || a._steerVy)) {
      // Deep in a crowd a walker may be held up (second rank), but never thrown
      // backwards faster than it walks — otherwise it bounces off the crowd and
      // loops back and forth instead of settling into the queue.
      const hl = Math.hypot(a._steerVx, a._steerVy);
      const hx = a._steerVx / hl;
      const hy = a._steerVy / hl;
      const back = -(mx * hx + my * hy);
      const cap = (a.speed || 40) * dt;
      if (back > cap) {
        mx += hx * (back - cap);
        my += hy * (back - cap);
      }
    }

    let aimCurD = Infinity;
    if (a.attacking && a.role === 'archer' && a._aimTarget) {
      const tx = a._aimTarget.x;
      const ty = a._aimTarget.y;
      aimCurD = dist(a.x, a.y, tx, ty);
      const nextD = dist(a.x + mx, a.y + my, tx, ty);
      if (nextD > a.cfg.range - 2.5) {
        const t = projectTangential(mx, my, a.x - tx, a.y - ty);
        const rx = tx - a.x;
        const ry = ty - a.y;
        const rLen = Math.hypot(rx, ry) || 1;
        // Slide tangentially while gently tucking inside max range to avoid ring edge-lock.
        const inward = Math.min(0.45, Math.max(0.08, (aimCurD - (a.cfg.range - 6)) * 0.08));
        mx = t.x + (rx / rLen) * inward;
        my = t.y + (ry / rLen) * inward;
      }
    } else if (a.attacking && a._meleeAnchor) {
      const anc = a._meleeAnchor;
      if (anc.kind === 'unit') {
        if (dist(a.x + mx, a.y + my, anc.x, anc.y) > anc.maxR) {
          const t = projectTangential(mx, my, a.x - anc.x, a.y - anc.y);
          mx = t.x; my = t.y;
        }
      } else if (anc.kind === 'keep') {
        const k = anc.rect || g.castle.keep;
        if (rectDist(a.x + mx, a.y + my, k) > a.cfg.range + 3) {
          const t = projectTangential(mx, my, a.x - (k.x + k.w * 0.5), a.y - (k.y + k.h * 0.5));
          mx = t.x; my = t.y;
        }
      } else if (anc.kind === 'seg') {
        const seg = getSegment(g, anc.segId);
        const segMaxR = seg ? wallStrikeReach(seg, a) + 2 : 0;
        const segD = seg ? wallFaceDist(g, seg, a.x + mx, a.y + my) : 0;
        if (seg && (segD > segMaxR || dist(a.x + mx, a.y + my, anc.standX, anc.standY) > 28)) {
          const dv = dirVec(seg.approachDir);
          const t = projectTangential(mx, my, dv.x, dv.y);
          mx = t.x; my = t.y;
        }
      }
    }

    const wasCourt = a.layer === 0 ? inCourtyard(g, a.x, a.y) : false;
    const canPlace = (nx, ny) => {
      if (a.layer === 1) return layer1Walkable(g, nx, ny);
      if (!isOnBattlefield(nx, ny, 6) || invaderSolidAt(g, nx, ny)) return false;
      const nowCourt = inCourtyard(g, nx, ny);
      if (nowCourt !== wasCourt && !isInBreachGap(g, a.x, a.y, 2) && !isInBreachGap(g, nx, ny, 2)) return false;
      if (a.attacking && a.role === 'archer' && a._aimTarget) {
        const allowR = Math.max(a.cfg.range - 0.5, aimCurD);
        if (dist(nx, ny, a._aimTarget.x, a._aimTarget.y) > allowR) return false;
      }
      if (a.attacking && a._meleeAnchor) {
        const anc = a._meleeAnchor;
        if (anc.kind === 'unit' && dist(nx, ny, anc.x, anc.y) > anc.maxR + 0.5) return false;
        if (anc.kind === 'keep' && rectDist(nx, ny, anc.rect || g.castle.keep) > a.cfg.range + 3.5) return false;
        if (anc.kind === 'seg') {
          const seg = getSegment(g, anc.segId);
          const segMaxR = seg ? wallStrikeReach(seg, a) + 2.5 : 0;
          const segD = seg ? wallFaceDist(g, seg, nx, ny) : 0;
          if (seg && (segD > segMaxR || dist(nx, ny, anc.standX, anc.standY) > 30)) return false;
        }
      }
      return true;
    };

    if (canPlace(a.x + mx, a.y + my)) {
      a.x += mx;
      a.y += my;
    } else if (Math.abs(mx) > 0.02 && canPlace(a.x + mx, a.y)) {
      a.x += mx;
    } else if (Math.abs(my) > 0.02 && canPlace(a.x, a.y + my)) {
      a.y += my;
    }
    if (a.x !== X[ai] || a.y !== Y[ai]) { X[ai] = a.x; Y[ai] = a.y; BG[ai] = -1; }
  }
}

let _relax = null;
/** Typed arrays for relaxInvaderCrowds, grown as the horde grows. */
function relaxScratch(n, cells) {
  if (_relax && _relax.cap >= n && _relax.cells >= cells) return _relax;
  const cap = Math.max(n, 64) * 2;
  const F = () => new Float64Array(cap);
  const B = () => new Int8Array(cap);
  _relax = {
    cap, cells,
    X: F(), Y: F(), RAD: F(), MASS: F(), SVX: F(), SVY: F(), JAM: F(), ROOM: F(),
    LAY: B(), ELIG: B(), WALK: B(), HACK: B(), ARCH: B(), BG: B(),
    cellStart: new Int32Array(cells + 1), cellItems: new Int32Array(cap),
  };
  return _relax;
}

/**
 * Pairwise post-step relaxation for active melee defenders (D1) so units fanning
 * along breach lips, ramparts, and around Masons keep readable separation.
 */
export function relaxDefenderCrowds(g, dt) {
  if (!g.defenderGrid || dt <= 0) return;
  const maxStep = Math.min(3.5, 5.5 * 14 * dt);

  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove || !d.cfg || d.cfg.ranged || d.cfg.repair) continue;
    // walkers steer around their mates themselves; shoving them as well pushed a soldier
    // walking past a standing archer on a narrow wall-walk back every tick
    if ((d.route && d.route.length) || d.state === 'walk') continue;

    let px = 0;
    let py = 0;
    const rd = bodyRadius(d);
    // two soldiers both fighting stand shoulder to shoulder, as on a wall-walk (the rings
    // they fight from are packed so); the roomy spacing is for those at rest, and pushing a
    // fighting line out to it loosened it and shoved men off their places
    const engagedD = !!d.zoneTarget;
    g.defenderGrid.forEachInRadius(d.x, d.y, 40, (o) => {
      if (o === d || o.state === 'death' || o.remove || o.layer !== d.layer) return;
      const ro = bodyRadius(o);
      const atRest = !(engagedD && o.zoneTarget);
      const targetSep = (o.cfg && o.cfg.repair)
        ? (rd + ro) * 1.18
        : (o.cfg && o.cfg.ranged)
          ? (rd + ro) * 1.10
          : (d.layer === 0 && atRest ? (rd + ro) * 1.52 : (rd + ro) * 1.18);

      let dx = d.x - o.x;
      let dy = d.y - o.y;
      let dd = Math.hypot(dx, dy);
      if (dd >= targetSep) return;
      if (dd < 0.05) {
        const ang = ((d.id * 1.618 + o.id * 2.718) % (Math.PI * 2));
        dx = Math.cos(ang);
        dy = Math.sin(ang);
        dd = 0.05;
      }
      const w = ((targetSep - dd) / targetSep) * (o.cfg && o.cfg.repair ? 1.25 : 1.0);
      px += (dx / dd) * w;
      py += (dy / dd) * w;
    });

    const pLen = Math.hypot(px, py);
    if (pLen < 0.005) continue;

    const mag = Math.min(maxStep, pLen * maxStep * 1.6);
    const sx = (px / pLen) * mag;
    const sy = (py / pLen) * mag;
    const zone = d.zoneId ? getZoneById(g.castle, d.zoneId) : null;
    const crossSeam = !!(d.zoneTarget && d.zoneTarget.crossSeam);

    const canPlaceDef = (nx, ny) => {
      const res = resolveDefenderMovement(g.castle, d.x, d.y, d.layer, nx, ny, g.breached);
      if (res.layer !== d.layer) return null;
      const validSurface = d.layer === 0
        ? isOnCourtyardFloor(g.castle, res.x, res.y, 8)
        : isOnRampartSurface(g.castle, res.x, res.y, g.breached, 5);
      if (!validSurface) return null;
      if (zone && !crossSeam && !isPointInZone(g.castle, zone, res.x, res.y, 12)) return null;
      return res;
    };

    let picked = canPlaceDef(d.x + sx, d.y + sy);
    if (picked && d.attacking && d._combatTargetPt) {
      const ct = d._combatTargetPt;
      if (dist(picked.x, picked.y, ct.x, ct.y) > ct.maxR) {
        const rx = ct.x - d.x;
        const ry = ct.y - d.y;
        const rLen = Math.hypot(rx, ry) || 1;
        const tx = -ry / rLen;
        const ty = rx / rLen;
        const tang = (picked.x - d.x) * tx + (picked.y - d.y) * ty;
        const alt = Math.abs(tang) > 0.05 ? canPlaceDef(d.x + tx * tang, d.y + ty * tang) : null;
        picked = (alt && dist(alt.x, alt.y, ct.x, ct.y) <= ct.maxR) ? alt : null;
      }
    }
    if (!picked && Math.abs(sx) > 0.05) {
      const ax = canPlaceDef(d.x + sx, d.y);
      if (ax && (!d.attacking || !d._combatTargetPt || dist(ax.x, ax.y, d._combatTargetPt.x, d._combatTargetPt.y) <= d._combatTargetPt.maxR)) {
        picked = ax;
      }
    }
    if (!picked && Math.abs(sy) > 0.05) {
      const ay = canPlaceDef(d.x, d.y + sy);
      if (ay && (!d.attacking || !d._combatTargetPt || dist(ay.x, ay.y, d._combatTargetPt.x, d._combatTargetPt.y) <= d._combatTargetPt.maxR)) {
        picked = ay;
      }
    }

    if (picked && Math.hypot(picked.x - d.x, picked.y - d.y) > 0.02) {
      d.x = picked.x;
      d.y = picked.y;
    }
  }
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
