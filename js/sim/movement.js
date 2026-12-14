// js/sim/movement.js
// Geometry predicates, collision checks (masonry, Keep, highland cliffs),
// local boids crowd separation, flow-field / A* steering, and siege engine routing.

import {
  WORLD_W, WORLD_H, WALL_FACE_H, INNER_NORTH_FACE_H,
  isInOuterFootprintAsym, isInTowerFootprint, isInCourtyardArea,
} from '../castles.js';
import { clamp, lerp, dist, rectDist, pointInRectPad, dirVec } from '../utils.js';
import { emitPopup } from '../particles.js';
import { getSegment, setFacing } from './state.js';
import { hasGridLOS, findGridPath, findEnginePath, findInvaderPath } from './nav.js';
import { bodyRadius, crowdTraits } from '../config.js';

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
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (seg && pointInRectPad(x, y, seg, pad)) return true;
  }
  return false;
}

/** Extended breach corridor piercing the padded exterior/interior wall aprons. */
export function isInBreachPass(g, x, y) {
  if (!g.breached || g.breached.size === 0) return false;
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (!seg) continue;
    if (seg.approachDir === 'up') {
      if (x >= seg.x && x <= seg.x + seg.w && y >= seg.y - 12 && y <= seg.y + seg.h + WALL_FACE_H + 8) return true;
    } else if (seg.approachDir === 'down') {
      if (x >= seg.x && x <= seg.x + seg.w && y >= seg.y - 10 && y <= seg.y + seg.h + INNER_NORTH_FACE_H + 6) return true;
    } else if (y >= seg.y && y <= seg.y + seg.h && x >= seg.x - 12 && x <= seg.x + seg.w + 12) {
      return true;
    }
  }
  return false;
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
  const inBreach = isInBreachPass(g, x, y);
  const inCourt = isInCourtyardArea(c, x, y, 0);
  if (inCourt) {
    const k = c.keep;
    if (x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) return true;
    // Prevent courtyard units from clipping upward into interior North wall faces.
    if (!inBreach && !isInCourtyardArea(c, x, y - INNER_NORTH_FACE_H, 0)) return true;
    if (isInTowerFootprint(c, x, y, 2, 9)) return true;
    return false;
  }
  if (inBreach) return false;
  if (isInTowerFootprint(c, x, y, 5, 15)) return true;
  return isInOuterFootprintAsym(c, x, y, 6, 18, 7, 7);
}

/** Move an invader toward a point, sliding along solid obstacles. Returns moved bool if requested. */
export function invaderToward(g, u, tx, ty, speed, dt) {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return true;
  const step = Math.min(d, speed * dt);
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
const JAM_LIMIT = 3; // seconds of full squeeze before a unit gives up and waits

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
  grid.forEachInRadius(u.x, u.y, radius + 22 + tr.open.pad * 6, (other) => {
    if (other === u || other.remove || other.state === 'death') return;
    if (other.layer !== u.layer) return;
    if (other.climbing || other.descending || other.insideTower) return;
    if (other.ladderId && other.role === 'carrier') return;

    let dx = u.x - other.x;
    let dy = u.y - other.y;
    let d = Math.hypot(dx, dy);
    if (d < 0.05) {
      const ang = ((u.id * 1.618 + other.id * 2.718) % (Math.PI * 2));
      dx = Math.cos(ang);
      dy = Math.sin(ang);
      d = 0.05;
    }
    const r = Math.max(radius * 0.6, (ru + bodyRadius(other)) * 1.4 * (uSpace / 1.1));
    if (d >= r) return;
    const w = 1 - d / r;
    sx += (dx / d) * w;
    sy += (dy / d) * w;
  });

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
      const clearAhead = !invaderSolidAt(g, u.x + nx * 10, u.y + ny * 10) && (!u.entered || isOnBattlefield(u.x + nx * 10, u.y + ny * 10, 4));
      return { tx, ty, clearAhead };
    });
    probes.sort((a, b) => (b.clearAhead ? 1 : 0) - (a.clearAhead ? 1 : 0));
    for (const pr of probes) {
      invaderToward(g, u, u.x + pr.tx * reach, u.y + pr.ty * reach, speed, dt);
      if (Math.hypot(u.x - prevX, u.y - prevY) >= 0.05) break;
    }
  }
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
export function invaderNavigateTo(g, u, tx, ty, speed, dt, sepWeight = 0.7) {
  const dGoal = dist(u.x, u.y, tx, ty);
  if (dGoal < 1.5) return true;
  const effSep = isInBreachPass(g, u.x, u.y) ? Math.min(sepWeight, 0.25) : sepWeight;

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

  if (!cacheValid) {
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
export function engineSolidAt(g, x, y) {
  const c = g.castle;
  if (pointInCliffs(c, x, y, 0)) return true;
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
  const free = (px, py) => !engineSolidAt(g, px, py);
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

function updateEngineDirFromDelta(s, dx, dy) {
  if (Math.hypot(dx, dy) < 0.05) return;
  if (Math.abs(dx) > Math.abs(dy)) s.dir = dx > 0 ? 'right' : 'left';
  else s.dir = dy > 0 ? 'down' : 'up';
}

export const ENGINE_RADIUS = { ladder: 18, ram: 28, tower: 34 };

export function engineAdvance(g, s, targetPt, dt) {
  const px = s.x;
  const py = s.y;
  const wps = s.waypoints;

  let gx = targetPt.x;
  let gy = targetPt.y;
  let usingWp = false;
  const offScreenEntry = !isInsideNavBounds(s.x, s.y, 18);

  if (offScreenEntry && wps && wps.length > 1) {
    const p = wps[Math.min(Math.max(1, s.wpIdx), wps.length - 1)];
    gx = p.x;
    gy = p.y;
    usingWp = true;
  } else if (s.wpIdx < wps.length) {
    const p = wps[s.wpIdx];
    gx = p.x;
    gy = p.y;
    usingWp = true;
  } else {
    g.nav.ensureBuilt(g);
    if (hasGridLOS(g.nav.engineGrid, s.x, s.y, targetPt.x, targetPt.y)) {
      s.path = null;
    } else {
      const needPath = !s.path
        || s.pathVer !== g.nav.version
        || !s.pathGoal
        || dist(s.pathGoal.x, s.pathGoal.y, targetPt.x, targetPt.y) > 4;
      if (needPath) {
        s.path = findEnginePath(g, s.x, s.y, targetPt.x, targetPt.y);
        s.pathVer = g.nav.version;
        s.pathGoal = { x: targetPt.x, y: targetPt.y };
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

    const rSelf = ENGINE_RADIUS[s.kind] || 24;
    for (const other of g.sieges) {
      if (other === s || other.remove || other.state === 'destroyed') continue;
      if (dTarget < 24 && (other.state === 'docked' || other.state === 'attack')) continue;
      const rOther = ENGINE_RADIUS[other.kind] || 24;
      const minSep = rSelf + rOther + 4;
      let dx = s.x - other.x;
      let dy = s.y - other.y;
      let d = Math.hypot(dx, dy);
      if (d >= minSep) continue;
      if (d < 0.05) {
        const ang = ((s.id * 1.618 + other.id * 2.718) % (Math.PI * 2));
        dx = Math.cos(ang);
        dy = Math.sin(ang);
        d = 0.05;
      }
      const ax = dx / d;
      const ay = dy / d;
      const strength = 1 - d / minSep;
      const aheadDot = -(ax * hx + ay * hy);
      if (aheadDot > 0.35) {
        const perpX = -hy;
        const perpY = hx;
        const proj = ax * perpX + ay * perpY;
        const sgn = Math.abs(proj) > 0.1 ? (proj > 0 ? 1 : -1) : (s.id % 2 === 0 ? 1 : -1);
        repX += perpX * sgn * strength * 1.1 + ax * strength * 0.45;
        repY += perpY * sgn * strength * 1.1 + ay * strength * 0.45;
        if (other.state === 'approach' && (other.id < s.id || d < minSep * 0.85)) {
          speedMul = Math.min(speedMul, clamp((d - minSep * 0.65) / (minSep * 0.28), 0.18, 1));
        }
      } else {
        repX += ax * strength * 0.65;
        repY += ay * strength * 0.65;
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
    }
  }

  updateEngineDirFromDelta(s, s.x - px, s.y - py);
  if (!s.entered && isInsideNavBounds(s.x, s.y, 18)) s.entered = true;

  if (usingWp) {
    if (!offScreenEntry && dist(s.x, s.y, gx, gy) < 4) s.wpIdx++;
    return false;
  }
  if (s.path && s.path.length) {
    if (dist(s.x, s.y, gx, gy) < 4) {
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
export function layer1Walkable(g, x, y) {
  const c = g.castle;
  if (isInBreachGap(g, x, y, -6)) return false;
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

export function nearestStairTop(g, inv) {
  let best = null;
  let bestD = Infinity;
  let anyBest = null;
  let anyBestD = Infinity;
  const hasNav = !!(g.nav && g.nav.invL1);
  if (hasNav) g.nav.ensureBuilt(g);

  for (const s of g.castle.stairs) {
    const dd = dist(inv.x, inv.y, s.topPt.x, s.topPt.y);
    if (dd < anyBestD) { anyBestD = dd; anyBest = s; }
    if (hasNav) {
      const reachable = hasGridLOS(g.nav.invL1, inv.x, inv.y, s.topPt.x, s.topPt.y)
        || !!findGridPath(g.nav.invL1, inv.x, inv.y, s.topPt.x, s.topPt.y);
      if (!reachable) continue;
    }
    if (dd < bestD) { bestD = dd; best = s; }
  }
  return best || anyBest;
}

export function stepDescent(g, inv, dt) {
  const st = inv.descending;
  if (st.totalDist === undefined) {
    st.startX = inv.x;
    st.startY = inv.y;
    st.totalDist = Math.max(1, dist(inv.x, inv.y, st.bot.x, st.bot.y));
    st.traveled = 0;
  }
  st.traveled = Math.min(st.totalDist, st.traveled + inv.speed * dt);
  const t = st.traveled / st.totalDist;
  const prevX = inv.x;
  inv.x = lerp(st.startX, st.bot.x, t);
  inv.y = lerp(st.startY, st.bot.y, t);
  const vx = (inv.x - prevX) / Math.max(0.001, dt);
  if (vx < -10) setFacing(g, inv, -1);
  else if (vx > 10) setFacing(g, inv, 1);
  inv.layer = t < 0.55 ? 1 : 0;
  inv.state = 'walk';
  inv.animT += dt * clamp(inv.speed / 46, 0.7, 2.1);
  inv.phase = inv.animT % 1;
  if (t >= 1) {
    inv.descending = null;
    inv.layer = 0;
    inv.onRampart = false;
    inv.viaStair = true;
    inv.mouthDone = false;
    emitPopup(g.fx, inv.x, inv.y - 24, 'DOWN THE STAIRS', '#e8a838', 9.5, { tag: 'stair_down', cooldown: 3.5, radius: 130 });
  }
}

function hackLane(inv) {
  const tr = crowdTraits();
  return Math.max(19, 2 * bodyRadius(inv) * tr.tight.space * tr.breach + 4);
}

function wallDepths(seg) {
  const up = seg.approachDir === 'up';
  return { d0: up ? 22 : 11, d1: up ? 34 : 24, df1: up ? 24 : 14, df2: up ? 30 : 20 };
}

/** Ground point `dep` px out from the wall face, `lat` px along it (with solid-ground fallbacks). */
function wallPoint(g, seg, lat, dep) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  const { df1, df2 } = wallDepths(seg);
  const dv = dirVec(seg.approachDir);
  const cx = seg.x + seg.w * 0.5;
  const cy = seg.y + seg.h * 0.5;
  const makePt = (la, de) => (
    horiz
      ? { x: clamp(cx + la, seg.x + 8, seg.x + seg.w - 8), y: (seg.approachDir === 'down' ? seg.y : seg.y + seg.h) - dv.y * de }
      : { x: (seg.approachDir === 'right' ? seg.x : seg.x + seg.w) - dv.x * de, y: clamp(cy + la, seg.y + 8, seg.y + seg.h - 8) }
  );
  for (const pt of [makePt(lat, dep), makePt(lat * 0.5, df1), makePt(0, df1), makePt(0, df2)]) {
    if (!invaderSolidAt(g, pt.x, pt.y)) return pt;
  }
  if (seg.dockPoint && !invaderSolidAt(g, seg.dockPoint.x, seg.dockPoint.y)) return { ...seg.dockPoint };
  return makePt(0, df2);
}

function wallSpan(seg) {
  const horiz = seg.approachDir === 'down' || seg.approachDir === 'up';
  return Math.max(24, (horiz ? seg.w : seg.h) - 14);
}

/** Default (unclaimed) hack spot: picked by unit id, spaced by body size. */
export function wallStandPoint(g, seg, inv) {
  const span = wallSpan(seg);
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
  const { d0, d1 } = wallDepths(seg);
  const depth = rank === 0 ? d0 : d1 + (lane - 19) * 0.5; // big units' back rank stands a bit further out
  return wallPoint(g, seg, spread, depth);
}

/**
 * Claimed hack spots: attackers close to the wall they hack are packed along it
 * in arrival order, two ranks deep, each taking room for its own body size. Once
 * both ranks are full, latecomers wait one step behind instead of stacking.
 * Returns { pt, wait }.
 */
export function hackSpotFor(g, seg, inv) {
  if (!g._hackReg) { g._hackReg = new Map(); g._hackLay = new Map(); }
  let reg = g._hackReg.get(seg.id);
  if (!reg) { reg = []; g._hackReg.set(seg.id, reg); }
  inv._hackClaimT = g.time;
  inv._hackSeg = seg.id;
  if (!reg.includes(inv.id)) reg.push(inv.id);

  let lay = g._hackLay.get(seg.id);
  if (!lay || lay.t !== g.time || !lay.spots.has(inv.id) && !lay.wait.has(inv.id)) {
    if (g._invByIdT !== g.time) { g._invById = new Map(g.invaders.map((u) => [u.id, u])); g._invByIdT = g.time; }
    // drop claims from units that died or stopped hacking this wall
    for (let i = reg.length - 1; i >= 0; i--) {
      const u = g._invById.get(reg[i]);
      if (!u || u.remove || u.state === 'death' || u._hackSeg !== seg.id || g.time - (u._hackClaimT ?? -9) > 0.3) reg.splice(i, 1);
    }
    const span = wallSpan(seg);
    const { d0, d1 } = wallDepths(seg);
    const spots = new Map();
    const wait = new Set();
    let rank = 0;
    let cursor = -span * 0.5;
    let rowMax = 19;
    for (const id of reg) {
      const u = g._invById.get(id);
      const w = hackLane(u);
      if (cursor + w * 0.5 > span * 0.5 + 0.01 && cursor > -span * 0.5) {
        if (rank === 1) { wait.add(id); continue; }
        rank = 1; cursor = -span * 0.5 + 9; rowMax = 19;
      }
      if (rank === 1 && cursor + w * 0.5 > span * 0.5 + 0.01) { wait.add(id); continue; }
      rowMax = Math.max(rowMax, w);
      spots.set(id, { spread: cursor + w * 0.5, rank, w });
      cursor += w;
    }
    for (const sp of spots.values()) sp.depth = sp.rank === 0 ? d0 : d1 + (sp.w - 19) * 0.5;
    lay = { t: g.time, spots, wait, back: d1 + 10 };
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
      const ia = reg.indexOf(inv.id);
      const ib = occ ? reg.indexOf(occ.id) : -1;
      if (ia >= 0 && ib >= 0) {
        reg[ia] = occ.id;
        reg[ib] = inv.id;
        g._hackLay.delete(seg.id);
        inv._jam = 0;
        return hackSpotFor(g, seg, inv);
      }
    }
    return { pt, wait: false };
  }
  const span = wallSpan(seg);
  const lat = ((((inv.id * 37) % 100) / 100) - 0.5) * span;
  return { pt: wallPoint(g, seg, lat, lay.back + hackLane(inv) + 8), wait: true };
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

function pairMinDist(g, a, b) {
  const tr = crowdTraits();
  const sp = spacingFor(g, tr, a, b);
  let md = (bodyRadius(a) + bodyRadius(b)) * sp.space + sp.pad;
  if (a.layer === 0 && (isInBreachGap(g, a.x, a.y, 4) || isInBreachGap(g, b.x, b.y, 4))) md *= tr.breach; // squeeze through a breach
  else if (onHackLine(g, a) || onHackLine(g, b)) md *= tr.breach; // shoulder to shoulder at a wall
  else if (a.role === 'archer' && b.role === 'archer') md = Math.max(md, 22);
  md *= lerp(1, JAM_SQUEEZE, Math.max(a._jam || 0, b._jam || 0)); // let a jammed walker squeeze past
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

  for (const a of g.invaders) {
    if (a.state === 'death' || a.remove || !a.entered || a.climbing || a.descending || a.insideTower) continue;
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
    if ((a.role === 'carrier' && a.ladderId) || a.ramId) continue;

    let px = 0;
    let py = 0;
    let deep = false;
    g.invaderGrid.forEachInRadius(a.x, a.y, searchR, (b) => {
      if (b === a || b.state === 'death' || b.remove || b.layer !== a.layer || !b.entered) return;
      if (b.climbing || b.descending || b.insideTower) return;
      if ((b.role === 'carrier' && b.ladderId) || b.ramId) return;

      const minDist = pairMinDist(g, a, b);
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      let d = Math.hypot(dx, dy);
      if (d >= minDist) return;
      if (d < 0.05) {
        const ang = ((a.id * 1.618 + b.id * 2.718) % (Math.PI * 2));
        dx = Math.cos(ang);
        dy = Math.sin(ang);
        d = 0.05;
      }
      const w = (minDist - d) / minDist;
      if (w > 0.3) deep = true;
      px += (dx / d) * w;
      py += (dy / d) * w;
    });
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
    } else if (a.attacking && a._meleeAnchor && !deep) {
      const anc = a._meleeAnchor;
      if (anc.kind === 'unit') {
        if (dist(a.x + mx, a.y + my, anc.x, anc.y) > anc.maxR) {
          const t = projectTangential(mx, my, a.x - anc.x, a.y - anc.y);
          mx = t.x; my = t.y;
        }
      } else if (anc.kind === 'keep') {
        const k = g.castle.keep;
        if (rectDist(a.x + mx, a.y + my, k) > a.cfg.range + 3) {
          const t = projectTangential(mx, my, a.x - (k.x + k.w * 0.5), a.y - (k.y + k.h * 0.5));
          mx = t.x; my = t.y;
        }
      } else if (anc.kind === 'seg') {
        const seg = getSegment(g, anc.segId);
        const segMaxR = seg && seg.approachDir === 'up' ? 39 : 26;
        if (seg && (rectDist(a.x + mx, a.y + my, seg) > segMaxR || dist(a.x + mx, a.y + my, anc.standX, anc.standY) > 36)) {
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
      if (a.attacking && a._meleeAnchor && !deep) {
        const anc = a._meleeAnchor;
        if (anc.kind === 'unit' && dist(nx, ny, anc.x, anc.y) > anc.maxR + 0.5) return false;
        if (anc.kind === 'keep' && rectDist(nx, ny, g.castle.keep) > a.cfg.range + 3.5) return false;
        if (anc.kind === 'seg') {
          const seg = getSegment(g, anc.segId);
          const segMaxR = seg && seg.approachDir === 'up' ? 40 : 27;
          if (seg && (rectDist(nx, ny, seg) > segMaxR || dist(nx, ny, anc.standX, anc.standY) > 38)) return false;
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
  }
}

export function nearestSegmentTo(g, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const seg of g.castle.segments) {
    const dd = Math.hypot(x - (seg.x + seg.w * 0.5), y - (seg.y + seg.h * 0.5));
    if (dd < bestD) { bestD = dd; best = seg; }
  }
  return best;
}
