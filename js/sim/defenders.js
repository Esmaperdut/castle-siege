// js/sim/defenders.js
// Garrison stationing, dual-layer A* marching, target acquisition, combat,
// boiling oil, and Castle Mason repairs.

import {
  resolveDefenderMovement, isWalkableForDefender, getTowerBonusAt,
  isOnCourtyardFloor, isOnRampartSurface, pointInRect,
  getZoneAt, getZoneById, isPointInZone, waterSpeedMul, hasSplitGround, groundZoneBelow,
  musterPointOf,
} from '../castles.js';
import { UNIT_TYPES } from '../unitArt.js';
import { DEFENDERS, POST_LEASH, HEAVY_INVADERS, BUFF_ATK_SPEED, bodyRadius } from '../config.js';
import { clamp, lerp, dist, rectDist, pointInRectPad, nearestPointOnRect } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { nid, sfx, getSegment, registerDefender, toast, setFacing, syncKeepTotals, nearestLiveKeep, reachBonus, fightBackReach } from './state.js';
import { computeSeparation, wallStandPoint, invaderSolidAt, isReachableGroundInvader, isOnBattlefield, isInBreachGap } from './movement.js';
import { findDefenderPath, hasGridLOS, findGridPath, CELL } from './nav.js';
import { flowToward, openFor } from './flow.js';
import { claimMeleeSlot, holdMeleeSlot } from './slots.js';
import { inLineOfFire, unitHigh, siegeHigh } from './lineOfFire.js';
import {
  beginAttack, endAttack, tickAttack, tickLocomotion,
  siegeStrikePoint, fireProjectile, applyDamage,
} from './combat.js';

const POST_RINGS = [0, 14, 18, 24, 30, 38, 46, 56, 68, 82, 98, 114];
const POST_ANGLES = 24;

/** An idle melee defender within this distance of its post counts as home. */
const HOME_RADIUS = 24;

// area (optional): a zone the spot must lie in — the commander's own wall or yard, so a
// full platform doesn't spill recruits onto a wall across the yard
// Two posts keep their units' body radii apart (BODY_RADIUS): bowmen pack closer,
// shieldbearers and halberdiers get more room. An unknown recruit counts as radius 8.
function postGap(d, forType) {
  return bodyRadius({ type: forType }) + bodyRadius(d);
}

export function findPostSpot(g, x, y, layer, area = null, forType = null) {
  const margin = layer === 1 ? 5 : 8;
  const isSpotFree = (px, py) => {
    if (!isWalkableForDefender(g.castle, px, py, layer, g.breached, margin, false)) return false;
    if (area && !isPointInZone(g.castle, area, px, py, 2)) return false;
    for (const d of g.defenders) {
      if (d.state === 'death' || d.remove) continue;
      if (dist(d.postX, d.postY, px, py) < postGap(d, forType)) return false;
    }
    return true;
  };

  // Priority 1: inside a watchtower multiplier zone, keep all placements inside
  // that tower deck before ever spilling onto closer non-tower rampart tiles.
  if (layer === 1) {
    const tb = getTowerBonusAt(g.castle, x, y);
    if (tb.onTower) {
      if (isSpotFree(x, y)) return { x, y };
      const tower = g.castle.towers.find((t) => t.id === tb.towerId);
      if (tower) {
        const maxR = Math.max(4, tower.r - 7);
        let best = null;
        let bestD = Infinity;
        for (let dy = -maxR; dy <= maxR; dy += 4) {
          for (let dx = -maxR; dx <= maxR; dx += 4) {
            const px = tower.x + dx;
            const py = tower.y + dy;
            if (getTowerBonusAt(g.castle, px, py).towerId !== tb.towerId) continue;
            if (!isSpotFree(px, py)) continue;
            const dd = dist(x, y, px, py);
            if (dd < bestD) { bestD = dd; best = { x: px, y: py }; }
          }
        }
        if (best) return best;
      }
    }

    // Priority 2: on ramparts, try 2-deep front-to-back lane slot at same wall station
    if (isSpotFree(x, y)) return { x, y };
    for (const r of g.castle.ramparts) {
      if (!pointInRect(x, y, r, 0)) continue;
      const horiz = r.w > r.h;
      let best = null;
      let bestD = Infinity;
      for (const off of [14, -14, 16, -16, 28, -28, 30, -30, 38, -38]) {
        const px = horiz ? x : clamp(x + off, r.x + margin, r.x + r.w - margin);
        const py = horiz ? clamp(y + off, r.y + margin, r.y + r.h - margin) : y;
        if (!isSpotFree(px, py)) continue;
        const dd = dist(x, y, px, py);
        if (dd < bestD) { bestD = dd; best = { x: px, y: py }; }
      }
      if (best) return best;
    }
  }

  // Priority 3: dense symmetric circular search
  for (const r of POST_RINGS) {
    const steps = r === 0 ? 1 : POST_ANGLES;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (isSpotFree(px, py)) return { x: px, y: py };
    }
  }
  return null;
}

export function isZoneUnit(cfg) {
  return !!(cfg && !cfg.ranged);
}

export function isZoneCombatUnit(cfg) {
  return !!(cfg && !cfg.ranged && !cfg.repair);
}

// A melee defender still marching to its guard spot counts as "on duty" the
// moment it stands inside its assigned zone (never mid-staircase): from then on
// it fights whatever is in the zone instead of running past it.
function marchingInOwnZone(g, d) {
  if (!d.route || !d.route.length || d.repairRoute) return false;
  if (!isZoneCombatUnit(d.cfg)) return false;
  if (d.route[0].stair) return false;
  const zone = syncDefenderZone(g, d);
  if (!zone || zone.layer !== d.layer) return false;
  return isPointInZone(g.castle, zone, d.x, d.y, 4, g.breached);
}

function pathDist(sx, sy, pts) {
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

export function syncDefenderZone(g, d) {
  if (!isZoneUnit(d.cfg)) return null;
  let zone = getZoneById(g.castle, d.zoneId);
  if (!zone || zone.layer !== d.postLayer || !isPointInZone(g.castle, zone, d.postX, d.postY, 16, g.breached)) {
    zone = getZoneAt(g.castle, d.postX, d.postY, d.postLayer, d.zoneId);
    d.zoneId = zone ? zone.id : null;
  }
  return zone;
}

function findInZonePath(g, zone, sx, sy, tx, ty) {
  if (!zone) return null;
  g.nav.ensureBuilt(g);
  if (zone.layer === 0) {
    if (hasGridLOS(g.nav.defL0, sx, sy, tx, ty)) return [{ x: tx, y: ty }];
    return findGridPath(g.nav.defL0, sx, sy, tx, ty);
  }
  if (hasGridLOS(g.nav.defL1, sx, sy, tx, ty)
      && isPointInZone(g.castle, zone, (sx + tx) * 0.5, (sy + ty) * 0.5, 14)) {
    return [{ x: tx, y: ty }];
  }
  const p = findGridPath(g.nav.defL1, sx, sy, tx, ty);
  if (!p || !p.length) return null;
  if (!p.every((pt) => isPointInZone(g.castle, zone, pt.x, pt.y, 16))) return null;
  return p;
}

function findZoneGuardSpot(g, zone, nearX, nearY, excludeDefId = null, forType = null) {
  const margin = zone.layer === 1 ? 5 : 8;
  const activeDefs = g.defenders.filter((d) => d.id !== excludeDefId && d.state !== 'death' && !d.remove);
  const allies = activeDefs.filter((d) => isZoneUnit(d.cfg) && d.zoneId === zone.id);

  const isSpotFree = (px, py) => {
    if (!isWalkableForDefender(g.castle, px, py, zone.layer, g.breached, margin, false)) return false;
    if (!isPointInZone(g.castle, zone, px, py, 2)) return false;
    for (const d of activeDefs) {
      if (dist(d.postX, d.postY, px, py) < postGap(d, forType)) return false;
    }
    return true;
  };

  const seen = new Set();
  let best = null;
  let bestScore = -Infinity;
  let bestMinAllyD = 0;
  let bestTowerPen = 45;
  let bestNearD = Infinity;

  const evalCand = (px, py) => {
    const rx = Math.round(px);
    const ry = Math.round(py);
    const key = (rx + 256) * 4096 + (ry + 256);
    if (seen.has(key)) return;
    seen.add(key);
    if (!isSpotFree(rx, ry)) return;
    let minAllyD = 220;
    for (const ally of allies) {
      const ad = dist(rx, ry, ally.postX, ally.postY);
      if (ad < minAllyD) minAllyD = ad;
    }
    const towerPen = (zone.layer === 1 && getTowerBonusAt(g.castle, rx, ry).onTower) ? 45 : 0;
    const nearD = dist(rx, ry, nearX, nearY);
    const score = Math.min(minAllyD, 160) * 1.6 - nearD * 0.25 - towerPen;
    if (score > bestScore) {
      bestScore = score;
      best = { x: rx, y: ry };
      bestMinAllyD = minAllyD;
      bestTowerPen = towerPen;
      bestNearD = nearD;
    }
  };

  for (const pt of (zone.guardPts || [])) evalCand(pt.x, pt.y);
  if (best && bestMinAllyD >= 145 && bestTowerPen === 0 && bestNearD <= 80) return best;

  const offsets = zone.layer === 1 ? [[13, 0], [-13, 0], [0, 13], [0, -13]] : [[18, 0], [-18, 0], [0, 18], [0, -18]];
  for (const pt of (zone.guardPts || [])) {
    for (const [ox, oy] of offsets) evalCand(pt.x + ox, pt.y + oy);
  }
  for (const r of POST_RINGS) {
    const steps = r === 0 ? 1 : 12;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      evalCand(nearX + Math.cos(a) * r, nearY + Math.sin(a) * r);
    }
    // Once a ring yields saturated ally clearance off-tower, larger rings can only worsen nearD
    if (best && bestMinAllyD >= 160 && bestTowerPen === 0) break;
  }
  if (best) return best;
  return findPostSpot(g, nearX, nearY, zone.layer, zone, forType);
}

/**
 * Computes tactical formation slots (D2) for melee defenders intercepting
 * foes in a wall breach crescent or fanning out around a shared attacker.
 */
function computeCombatStandPoint(g, d, zt, zone, pt) {
  if (!zt || zt.isSiege) return pt;

  if (d.layer === 0 && g.breached && g.breached.size > 0) {
    let breachSeg = null;
    for (const segId of g.breached) {
      const s = getSegment(g, segId);
      if (s && pointInRectPad(pt.x, pt.y, s, 14)) { breachSeg = s; break; }
    }
    if (breachSeg) {
      const group = [];
      for (const u of g.defenders) {
        if (u.state === 'death' || u.remove || u.layer !== 0 || !isZoneCombatUnit(u.cfg)) continue;
        if (u.route && u.route.length) continue;
        const uzt = u.zoneTarget;
        if (uzt && uzt.ref && !uzt.isSiege && pointInRectPad(uzt.ref.x, uzt.ref.y, breachSeg, 14)) {
          group.push(u.id);
        }
      }
      if (group.length > 0) {
        group.sort((a, b) => a - b);
        const idx = Math.max(0, group.indexOf(d.id));
        const horiz = breachSeg.approachDir === 'down' || breachSeg.approachDir === 'up';
        const span = Math.max(24, (horiz ? breachSeg.w : breachSeg.h) - 20);
        const maxFront = Math.max(3, Math.min(4, Math.floor(span / 24) + 1));
        const frontCount = Math.min(maxFront, group.length);

        const toWorld = (lat, dep) => {
          const cx = breachSeg.x + breachSeg.w * 0.5;
          const cy = breachSeg.y + breachSeg.h * 0.5;
          switch (breachSeg.approachDir) {
            case 'down': return { x: clamp(cx + lat, breachSeg.x + 8, breachSeg.x + breachSeg.w - 8), y: breachSeg.y + breachSeg.h + dep };
            case 'up': return { x: clamp(cx + lat, breachSeg.x + 8, breachSeg.x + breachSeg.w - 8), y: breachSeg.y - dep };
            case 'right': return { x: breachSeg.x + breachSeg.w + dep, y: clamp(cy + lat, breachSeg.y + 8, breachSeg.y + breachSeg.h - 8) };
            case 'left': return { x: breachSeg.x - dep, y: clamp(cy + lat, breachSeg.y + 8, breachSeg.y + breachSeg.h - 8) };
            default: return pt;
          }
        };

        let cand;
        if (idx < frontCount) {
          const t = frontCount === 1 ? 0 : (idx / (frontCount - 1)) * 2 - 1;
          const halfSpan = Math.min(span * 0.5, Math.max(24, (frontCount - 1) * 14));
          const lat = t * halfSpan;
          const dep = 12 + (1 - t * t) * 10;
          cand = toWorld(lat, dep);
        } else {
          const rank2 = idx - frontCount;
          const lat = clamp((rank2 % 2 === 0 ? -1 : 1) * (18 + Math.floor(rank2 / 2) * 24), -span * 0.5, span * 0.5);
          cand = toWorld(lat, 34);
        }
        if (isOnCourtyardFloor(g.castle, cand.x, cand.y, 8) && isPointInZone(g.castle, zone, cand.x, cand.y, 12)) {
          return cand;
        }
        const fb = toWorld(0, 14);
        if (isOnCourtyardFloor(g.castle, fb.x, fb.y, 8) && isPointInZone(g.castle, zone, fb.x, fb.y, 12)) {
          return fb;
        }
      }
    }
  }

  // Fan out multiple defenders targeting the same attacker
  const peerIds = [];
  for (const u of g.defenders) {
    if (u.state === 'death' || u.remove || u.layer !== d.layer || !isZoneCombatUnit(u.cfg)) continue;
    if (u.route && u.route.length) continue;
    if (u.zoneTargetKey === zt.key) peerIds.push(u.id);
  }
  if (peerIds.length > 1) {
    peerIds.sort((a, b) => a - b);
    const slotIdx = Math.max(0, peerIds.indexOf(d.id));
    const standR = Math.max(12, d.cfg.range - 6);
    if (d.layer === 0) {
      const angs = [0, 0.85, -0.85, 1.7, -1.7];
      const baseAng = Math.atan2(d.y - pt.y, d.x - pt.x);
      const a = baseAng + angs[slotIdx % angs.length];
      const cx = pt.x + Math.cos(a) * standR;
      const cy = pt.y + Math.sin(a) * standR;
      if (isOnCourtyardFloor(g.castle, cx, cy, 8) && isPointInZone(g.castle, zone, cx, cy, 12)) {
        return { x: cx, y: cy };
      }
    } else if (d.layer === 1) {
      const sgn = slotIdx % 2 === 0 ? 1 : -1;
      const latOff = sgn * (slotIdx === 0 ? 0 : 18 * Math.ceil(slotIdx / 2));
      const rx = clamp(pt.x + latOff, pt.x - 30, pt.x + 30);
      if (isOnRampartSurface(g.castle, rx, pt.y, g.breached, 5)) return { x: rx, y: pt.y };
    }
  }
  return pt;
}

function findAdjacentSeamTarget(g, Z, d) {
  if (!Z || Z.layer !== 1 || d.layer !== 1) return null;
  g.nav.ensureBuilt(g);
  let best = null;
  let bestScore = Infinity;

  for (const inv of g.invaders) {
    if (inv.state === 'death' || inv.remove || inv.insideTower || inv.layer !== 1) continue;
    const ed = dist(d.x, d.y, inv.x, inv.y);
    if (ed > 120) continue;
    const p = findGridPath(g.nav.defL1, d.x, d.y, inv.x, inv.y);
    if (!p || !p.length) continue;
    const pd = p.length === 1 ? ed : pathDist(d.x, d.y, p);
    if (pd > 145) continue;
    const sticky = d.zoneTargetKey === `u:${inv.id}` ? -60 : 0;
    const score = pd + sticky;
    if (score < bestScore) {
      bestScore = score;
      best = { key: `u:${inv.id}`, ref: inv, kind: 'unit', x: inv.x, y: inv.y, isSiege: false, uncovered: true, crossSeam: true };
    }
  }

  for (const s of g.sieges) {
    if (s.state === 'destroyed' || s.remove || (s.kind !== 'ladder' && s.kind !== 'tower') || s.state !== 'docked') continue;
    const ed = dist(d.x, d.y, s.rampartX, s.rampartY);
    if (ed > 120) continue;
    const p = findGridPath(g.nav.defL1, d.x, d.y, s.rampartX, s.rampartY);
    if (!p || !p.length) continue;
    const pd = p.length === 1 ? ed : pathDist(d.x, d.y, p);
    if (pd > 145) continue;
    const sticky = d.zoneTargetKey === `s:${s.id}` ? -60 : 0;
    const score = pd - 20 + sticky;
    if (score < bestScore) {
      bestScore = score;
      best = { key: `s:${s.id}`, ref: s, kind: 'siege', x: s.rampartX, y: s.rampartY, isSiege: true, uncovered: true, crossSeam: true };
    }
  }
  return best;
}

/** How far soldier `d` strikes foe `ref` from: its weapon (`base`) to the foe's body edge,
 * or as far as the foe just struck it from, whichever is further. */
function unitReach(g, d, ref, base) {
  const r = base + reachBonus(g, ref);
  return Math.max(r, fightBackReach(g, d, ref));
}

export function assignZoneThreats(g) {
  g.nav.ensureBuilt(g);
  const needInit = g._zoneNavVer !== g.nav.version || (g.tick % 6) === 0;
  let stale = false;
  if (!needInit) {
    for (let i = 0; i < g.defenders.length; i++) {
      const d = g.defenders[i];
      if (d.state === 'death' || d.remove || !isZoneCombatUnit(d.cfg)) continue;
      const zt = d.zoneTarget;
      if (zt && zt.ref) {
        const dead = zt.isSiege
          ? (zt.ref.remove || zt.ref.state === 'destroyed')
          : (zt.ref.remove || zt.ref.state === 'death' || zt.ref.layer !== d.layer);
        if (dead) { stale = true; break; }
        zt.x = zt.isSiege ? (zt.ref.rampartX ?? zt.x) : zt.ref.x;
        zt.y = zt.isSiege ? (zt.ref.rampartY ?? zt.y) : zt.ref.y;
      }
    }
    if (!stale) return;
  }
  g._zoneNavVer = g.nav.version;

  const zoneDefs = new Map();
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    if (!isZoneCombatUnit(d.cfg)) continue;
    const zone = syncDefenderZone(g, d);
    if (!zone) { d.zoneTarget = null; d.zoneTargetKey = null; continue; }
    if (d.route && d.route.length && !d.repairRoute && !marchingInOwnZone(g, d)) {
      d.zoneTarget = null;
      continue;
    }
    let arr = zoneDefs.get(zone.id);
    if (!arr) { arr = []; zoneDefs.set(zone.id, arr); }
    arr.push(d);
  }

  const stairs = g.castle.stairs || [];

  for (const [zoneId, defs] of zoneDefs.entries()) {
    const Z = getZoneById(g.castle, zoneId);
    if (!Z) continue;

    // 1. Collect all active threats inside this zone
    const threats = [];
    for (const inv of g.invaders) {
      if (inv.state === 'death' || inv.remove || inv.insideTower) continue;
      if (inv.layer !== Z.layer) continue;
      if (Z.layer === 0) {
        if (!isReachableGroundInvader(g, inv.x, inv.y)) continue;
        if (Z.split && !isPointInZone(g.castle, Z, inv.x, inv.y, 24, g.breached)) continue;
      } else if (!isPointInZone(g.castle, Z, inv.x, inv.y, 12)) {
        continue;
      }

      let urgency = 0;
      if (HEAVY_INVADERS.has(inv.type)) urgency += inv.type === 'ork_giant' ? 80 : 45;
      if (inv.climbing) urgency += 40;
      if (Z.layer === 0) {
        const keep = nearestLiveKeep(g, inv.x, inv.y).def;
        const kx = clamp(inv.x, keep.x, keep.x + keep.w);
        const ky = clamp(inv.y, keep.y, keep.y + keep.h);
        if (dist(inv.x, inv.y, kx, ky) <= 90) urgency += 35;
      } else {
        for (const st of stairs) {
          if (dist(inv.x, inv.y, st.topPt.x, st.topPt.y) <= 70) { urgency += 35; break; }
        }
      }

      threats.push({
        key: `u:${inv.id}`,
        ref: inv,
        kind: 'unit',
        x: inv.x,
        y: inv.y,
        isSiege: false,
        antiSiegeOnly: false,
        capacity: inv.type === 'ork_giant' || inv.type === 'ork_troll' ? 3 : HEAVY_INVADERS.has(inv.type) ? 2 : 1,
        urgency,
        assigned: 0,
      });
    }

    if (Z.layer === 1) {
      for (const s of g.sieges) {
        if (s.state === 'destroyed' || s.remove) continue;
        if ((s.kind === 'ladder' || s.kind === 'tower') && s.state === 'docked') {
          if (!Z.dockSlotIds.includes(s.slotId) && !Z.segmentIds.includes(s.segId)) continue;
          threats.push({
            key: `s:${s.id}`,
            ref: s,
            kind: 'siege',
            x: s.rampartX,
            y: s.rampartY,
            isSiege: true,
            antiSiegeOnly: false,
            capacity: s.kind === 'tower' ? 2 : 1,
            urgency: s.kind === 'tower' ? 55 : (s.climberIds && s.climberIds.length ? 48 : 30),
            assigned: 0,
          });
        }
        // (a ram below the wall is out of melee reach from the wall-walk: no threat up here)
      }
    }

    if (!threats.length) {
      for (const d of defs) {
        const assist = Z.layer === 1 ? findAdjacentSeamTarget(g, Z, d) : null;
        if (assist) {
          d.zoneTargetKey = assist.key;
          d.zoneTarget = assist;
        } else {
          d.zoneTarget = null;
          d.zoneTargetKey = null;
        }
      }
      continue;
    }

    const threatByKey = new Map(threats.map((t) => [t.key, t]));
    const assigned = new Set();

    // Pass 1: Keep defenders already locked in close melee or actively committed (capped at threat capacity)
    const lockCandidates = [];
    for (const d of defs) {
      const strikeReach = d.cfg.range + 10;
      let lockedT = null;
      const prevT = d.zoneTargetKey ? threatByKey.get(d.zoneTargetKey) : null;
      if (prevT && (!prevT.antiSiegeOnly || d.cfg.antiSiege)) {
        const reach = prevT.isSiege ? siegeMeleeReach(d.cfg, prevT.ref) : unitReach(g, d, prevT.ref, strikeReach + 2);
        const ddPrev = dist(d.x, d.y, prevT.x, prevT.y);
        // a soldier sees its foe through (till it falls or can't be reached); re-picking every
        // 0.1 s from where everyone stood, a squad left a breach for a foe nobody covered
        // across the yard, which left the breach uncovered and pulled it back: to and fro
        if (ddPrev <= reach || findInZonePath(g, Z, d.x, d.y, prevT.x, prevT.y)) {
          lockedT = prevT;
        }
      }
      if (!lockedT) {
        // whoever just struck it in melee is fought first (fight back)
        for (const t of threats) if (!t.isSiege && fightBackReach(g, d, t.ref) > 0) { lockedT = t; break; }
      }
      if (!lockedT && d.attacking) {
        let bestD = Infinity;
        for (const t of threats) {
          if (t.antiSiegeOnly && !d.cfg.antiSiege) continue;
          const reach = t.isSiege ? siegeMeleeReach(d.cfg, t.ref) : unitReach(g, d, t.ref, strikeReach + 2);
          const dd = dist(d.x, d.y, t.x, t.y);
          if (dd <= reach && dd < bestD) { bestD = dd; lockedT = t; }
        }
      }
      if (lockedT) lockCandidates.push({ d, t: lockedT, dd: dist(d.x, d.y, lockedT.x, lockedT.y) });
    }
    lockCandidates.sort((a, b) => a.dd - b.dd);
    for (const lc of lockCandidates) {
      if (lc.t.assigned >= lc.t.capacity) continue;
      assigned.add(lc.d.id);
      lc.t.assigned++;
      lc.d.zoneTargetKey = lc.t.key;
      lc.d.zoneTarget = {
        key: lc.t.key, ref: lc.t.ref, kind: lc.t.kind, x: lc.t.x, y: lc.t.y,
        isSiege: lc.t.isSiege, uncovered: false,
      };
    }

    // Pass 2: Global minimum-cost assignment so nearby units split across uncovered threats
    const remaining = defs.filter((d) => !assigned.has(d.id));
    const pathCache = new Map();
    const getZonePath = (d, t) => {
      const ck = `${d.id}:${t.key}`;
      if (pathCache.has(ck)) return pathCache.get(ck);
      const p = findInZonePath(g, Z, d.x, d.y, t.x, t.y);
      pathCache.set(ck, p);
      return p;
    };

    while (remaining.length) {
      let bestPair = null;
      let bestCost = Infinity;

      for (let di = 0; di < remaining.length; di++) {
        const d = remaining[di];
        const cands = [];
        for (let ti = 0; ti < threats.length; ti++) {
          const t = threats[ti];
          if (t.antiSiegeOnly && !d.cfg.antiSiege) continue;
          const satPenalty = t.assigned === 0
            ? -220
            : (t.assigned < t.capacity ? 55 : 280 + (t.assigned - t.capacity) * 160);
          const stickyBonus = d.zoneTargetKey === t.key ? -85 : 0;
          let roleBonus = 0;
          if (d.type === 'defender_halberdier') {
            if (t.isSiege) roleBonus -= 40;
            else if (HEAVY_INVADERS.has(t.ref.type)) roleBonus -= 20;
          } else if (d.type === 'defender_shieldbearer') {
            if (t.isSiege && t.ref.kind === 'ladder') roleBonus -= 14;
            else if (!t.isSiege && HEAVY_INVADERS.has(t.ref.type)) roleBonus -= 22;
          }
          // a soldier fights round the post it was given; any threat it leaves that ground for
          // costs the way back as well (it held the far end of the yard as dearly as the breach
          // it was set in, and shuttled between the two)
          const homeCost = d.postLayer === Z.layer ? dist(t.x, t.y, d.postX, d.postY) : 0;
          const lb = dist(d.x, d.y, t.x, t.y) + satPenalty - t.urgency + stickyBonus + roleBonus + homeCost;
          if (lb < bestCost) cands.push({ t, lb, satPenalty, stickyBonus, roleBonus, homeCost });
        }
        cands.sort((a, b) => a.lb - b.lb);
        for (let ci = 0; ci < cands.length; ci++) {
          const c = cands[ci];
          if (c.lb >= bestCost) break;
          const p = getZonePath(d, c.t);
          if (!p) continue;
          const dd = p.length === 1 ? dist(d.x, d.y, c.t.x, c.t.y) : pathDist(d.x, d.y, p);
          const cost = dd + c.satPenalty - c.t.urgency + c.stickyBonus + c.roleBonus + c.homeCost;
          if (cost < bestCost) {
            bestCost = cost;
            bestPair = { di, d, t: c.t };
          }
        }
      }

      if (!bestPair) {
        for (const d of remaining) {
          d.zoneTarget = null;
          d.zoneTargetKey = null;
        }
        break;
      }

      const { di, d, t } = bestPair;
      const wasUncovered = t.assigned === 0;
      t.assigned++;
      d.zoneTargetKey = t.key;
      d.zoneTarget = {
        key: t.key, ref: t.ref, kind: t.kind, x: t.x, y: t.y,
        isSiege: t.isSiege, uncovered: wasUncovered,
      };
      remaining.splice(di, 1);
    }
  }
}

function routeLen(sx, sy, route) {
  if (!route || !route.length) return 0;
  let len = 0;
  let px = sx;
  let py = sy;
  for (const wp of route) {
    const tx = wp.x !== undefined ? wp.x : (wp.stair ? wp.stair.to.x : px);
    const ty = wp.y !== undefined ? wp.y : (wp.stair ? wp.stair.to.y : py);
    len += Math.hypot(tx - px, ty - py);
    px = tx;
    py = ty;
  }
  return len;
}

/** Door of the living hold nearest (by marching route) to a post, plus that route. */
export function musterDoor(g, x, y, layer) {
  const live = g.keeps.filter((k) => !k.fallen);
  if (live.length <= 1) {
    const door = musterPointOf((live[0] || g.keeps[0]).def);
    return { door, route: null, keep: live[0] || g.keeps[0] };
  }
  let best = null;
  for (const k of live) {
    const door = musterPointOf(k.def);
    const route = findDefenderPath(g, door.x, door.y, door.layer, x, y, layer);
    const ok = route && (route.length > 0 || dist(door.x, door.y, x, y) < 24);
    const len = ok ? routeLen(door.x, door.y, route) : Infinity;
    if (!best || len < best.len) best = { door, route: ok ? route : null, keep: k, len };
  }
  return best;
}

export function tryStation(g, typeKey) {
  if (g.phase !== 'playing') return false;
  const cfg = DEFENDERS[typeKey];
  if (!cfg) return false;

  const c = g.commander;
  if (c.dead) {
    toast(g, 'THE COMMANDER HAS FALLEN', `Regrouping in ${Math.ceil(c.respawnT)}s`, '#e8735c');
    sfx(g, 'error');
    return false;
  }
  if (g.gold < cfg.cost) {
    toast(g, 'NOT ENOUGH GOLD', `${cfg.name} costs ${cfg.cost}g — treasury holds ${Math.floor(g.gold)}g`, '#e8a838');
    sfx(g, 'error');
    return false;
  }

  const isMason = !!cfg.repair;
  const zoneMode = !cfg.ranged;
  const homeDoor = nearestLiveKeep(g, c.x, c.y).def.door;
  // a mason works the whole castle, or, where the ground is split into courtyards, the
  // commander's courtyard (from a wall, the one that wall guards, whichever side he stands on)
  const splitGround = hasSplitGround(g.castle);
  const masonNear = splitGround || c.layer === 0;
  const zone = !zoneMode
    ? null
    : isMason
      ? (splitGround && c.layer === 1
        ? (groundZoneBelow(g.castle, getZoneAt(g.castle, c.x, c.y, 1, c.zoneId)) || getZoneAt(g.castle, c.x, c.y, 0))
        : getZoneAt(g.castle, masonNear ? c.x : homeDoor.x, masonNear ? c.y : homeDoor.y, 0))
      : getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId);
  const nearX = isMason ? (masonNear ? c.x : homeDoor.x) : c.x;
  const nearY = isMason ? (masonNear ? c.y : homeDoor.y) : c.y;
  // EXP area cap: a zone holds one defender per areaPer px² of its floor
  if (g.__exp && g.__exp.areaPer && !isMason) {
    const az = zone || getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId);
    if (az) {
      const area = az.rects.reduce((s, r) => s + r.w * r.h, 0);
      let n = 0;
      for (const o of g.defenders) if (o.state !== 'death' && !o.remove && !o.cfg.repair && (o.zoneId === az.id || (o.postLayer === az.layer && isPointInZone(g.castle, az, o.postX, o.postY, 2)))) n++;
      if (n >= Math.max(2, Math.floor(area / g.__exp.areaPer))) { toast(g, 'NO ROOM', 'This stretch is fully manned', '#e8735c'); return false; }
    }
  }
  const spot = zoneMode ? findZoneGuardSpot(g, zone, nearX, nearY, null, typeKey)
    : findPostSpot(g, c.x, c.y, c.layer, getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId), typeKey);
  if (!spot) {
    toast(g, 'NO ROOM TO STAND', 'Every post where the commander stands is taken', '#e8735c');
    sfx(g, 'error');
    return false;
  }
  const x = spot.x;
  const y = spot.y;
  const layer = zone ? zone.layer : c.layer;

  g.gold -= cfg.cost;
  let postId = null;
  if (!zoneMode) {
    const post = { id: nid(g), x, y, layer, ownerId: 0 };
    g.posts.push(post);
    postId = post.id;
  }

  // muster at the living hold whose door is closest (by marching path) to the new post
  const muster = musterDoor(g, x, y, layer);
  const door = muster.door;
  const d = {
    id: nid(g), type: typeKey, cfg,
    x: door.x, y: door.y, layer: door.layer,
    postX: x, postY: y, postLayer: layer,
    zoneId: zone ? zone.id : null,
    zoneTarget: null, zoneTargetKey: null,
    facing: 1, state: 'walk', phase: 0, animT: g.rng.next(),
    atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
    hp: cfg.hp, maxHp: cfg.hp,
    flash: 0, buffed: false, buffRate: 1,
    deathT: 0, remove: false,
    route: muster.route || findDefenderPath(g, door.x, door.y, door.layer, x, y, layer),
    routeNavVer: g.nav ? g.nav.version : 0,
    oilCd: cfg.oil ? cfg.oil.cd * 0.6 : 0,
    targetId: null, onTower: false, rangeMult: 1, postId,
    postOnTower: getTowerBonusAt(g.castle, x, y).onTower,
  };
  if (!zoneMode) {
    const post = g.posts[g.posts.length - 1];
    if (post) post.ownerId = d.id;
  }
  registerDefender(g, d);
  g.stats.stationed++;
  g.lastStationPreview = zoneMode
    ? { isZone: true, zoneId: zone.id, fullCastle: isMason && !splitGround, x, y, layer, type: typeKey, t: 1.8, max: 1.8 }
    : { isZone: false, x, y, layer, type: typeKey, t: 1.4, max: 1.4 };

  sfx(g, 'recruit');
  sfx(g, 'beacon');
  if (!zoneMode) {
    emitRing(g.fx, x, y, { r0: 4, r1: 26, life: 0.4, color: 'rgba(90,180,255,0.9)', width: 2 });
  }
  return true;
}

/**
 * Opening garrison (castle.garrison): every soldier already standing at its post when the
 * battle starts, free of charge. Ranged units get their own post; melee units guard the zone
 * their point lies in (walls or courtyard), exactly as if they had been recruited there.
 */
export function placeGarrison(g, list = g.castle.garrison || []) {
  let placed = 0;
  for (const e of list) {
    const cfg = DEFENDERS[e.type];
    if (!cfg) continue;
    const zoneMode = !cfg.ranged;
    const zone = !zoneMode ? null
      : cfg.repair ? getZoneAt(g.castle, e.x, e.y, 0)
        : getZoneAt(g.castle, e.x, e.y, e.layer);
    const spot = zoneMode ? findZoneGuardSpot(g, zone, e.x, e.y, null, e.type) : findPostSpot(g, e.x, e.y, e.layer, null, e.type);
    if (!spot) continue;
    const layer = zone ? zone.layer : e.layer;
    let postId = null;
    if (!zoneMode) {
      const post = { id: nid(g), x: spot.x, y: spot.y, layer, ownerId: 0 };
      g.posts.push(post);
      postId = post.id;
    }
    const d = {
      id: nid(g), type: e.type, cfg,
      x: spot.x, y: spot.y, layer,
      postX: spot.x, postY: spot.y, postLayer: layer,
      zoneId: zone ? zone.id : null,
      zoneTarget: null, zoneTargetKey: null,
      facing: 1, state: 'idle', phase: 0, animT: g.rng.next(),
      atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
      hp: cfg.hp, maxHp: cfg.hp,
      flash: 0, buffed: false, buffRate: 1,
      deathT: 0, remove: false,
      route: [],
      routeNavVer: g.nav ? g.nav.version : 0,
      oilCd: cfg.oil ? cfg.oil.cd * 0.6 : 0,
      targetId: null, onTower: false, rangeMult: 1, postId,
      postOnTower: getTowerBonusAt(g.castle, spot.x, spot.y).onTower,
      garrison: true,
    };
    if (postId) {
      const post = g.posts[g.posts.length - 1];
      if (post) post.ownerId = d.id;
    }
    registerDefender(g, d);
    finishMarch(g, d);
    d.facing = 1;
    placed++;
  }
  return placed;
}

// a mason walks onto its repair spot (within REPAIR_ARRIVE) and works on while jostled up to
// REPAIR_REACH from it. Arriving at the looser reach stopped it on the side it came from: from
// the keep, that is the far side of a south wall, which it then worked from twice as far off
const REPAIR_ARRIVE = 4;
const REPAIR_REACH = 14;

function finishMarch(g, d) {
  if (d.repairRoute) {
    d.repairRoute = false;
    if (d.repairSegId) d.activeRepairId = d.repairSegId;
    d.routeT = 0;
    d.state = 'idle';
    d.attacking = false;
    return;
  }
  d.x = d.postX;
  d.y = d.postY;
  d.layer = d.postLayer;
  d.state = 'idle';
  d.attacking = false;
  d.routeT = 0;
  const o = g.castle.outerRect;
  const cx = o.x + o.w * 0.5;
  d.facing = d.postX < cx ? -1 : 1;
}

/** marchDefender's flow-field leg walk; false = left to the straight route step this tick. */
function marchByFlow(g, d, speed, dt) {
  const route = d.route;
  let j = 0;
  while (j + 1 < route.length && !route[j + 1].stair) j++;
  const end = route[j];
  if ((end.layer ?? d.layer) !== d.layer) return false;
  const de = dist(d.x, d.y, end.x, end.y);
  if (de <= 3.5) {
    d.x = end.x;
    d.y = end.y;
    route.splice(0, j + 1);
    d.stuckT = 0;
    if (!route.length) finishMarch(g, d);
    return true;
  }
  const f = flowToward(g, d, end.x, end.y);
  // within a cell of the field's goal the last stretch is walked straight: a spot can lie in
  // a cell of the 8 px grid that counts as wall, where the field only rocks across a cell edge
  if (!f.ok || (f.vx === 0 && f.vy === 0) || f.dist < 8) return false;
  const stepLen = Math.min(de, speed * (d.layer === 0 ? waterSpeedMul(g.castle, d.x, d.y) : 1) * dt);
  const res = resolveDefenderMovement(g.castle, d.x, d.y, d.layer, d.x + f.vx * stepLen, d.y + f.vy * stepLen, g.breached);
  const moved = Math.hypot(res.x - d.x, res.y - d.y);
  if (moved < 0.02 || res.layer !== d.layer) return false;
  const vx = (res.x - d.x) / dt;
  if (vx < -10) setFacing(g, d, -1);
  else if (vx > 10) setFacing(g, d, 1);
  d.x = res.x;
  d.y = res.y;
  // drop the route's corners already passed, so a route step (if ever needed) aims ahead
  while (j > 0 && dist(d.x, d.y, route[1].x, route[1].y) < dist(route[0].x, route[0].y, route[1].x, route[1].y)) {
    route.shift();
    j--;
  }
  tickLocomotion(d, dt, true, speed);
  d.routeT = (d.routeT || 0) + dt;
  d.stuckT = 0;
  return true;
}

function marchDefender(g, d, dt) {
  const route = d.route;
  if (!route.length) {
    finishMarch(g, d);
    return;
  }

  const wp = route[0];
  const speed = (d.cfg && d.cfg.marchSpeed) || 78;

  if (!d.repairRoute && d.routeNavVer !== undefined && g.nav && d.routeNavVer !== g.nav.version && !wp.stair) {
    d.route = findDefenderPath(g, d.x, d.y, d.layer, d.postX, d.postY, d.postLayer);
    d.routeNavVer = g.nav.version;
    d.stuckT = 0;
    return;
  }

  // Explicit staircase traversal: move along stair at constant defender marching speed.
  if (wp.stair) {
    if (wp._totalDist === undefined) {
      wp._startX = d.x;
      wp._startY = d.y;
      wp._totalDist = Math.max(1, dist(d.x, d.y, wp.stair.to.x, wp.stair.to.y));
      wp._traveled = 0;
    }
    wp._traveled = Math.min(wp._totalDist, wp._traveled + speed * dt);
    const t = wp._traveled / wp._totalDist;
    const prevX = d.x;
    d.x = lerp(wp._startX, wp.stair.to.x, t);
    d.y = lerp(wp._startY, wp.stair.to.y, t);
    d.layer = t >= 0.5 ? wp.layer : (wp.layer === 1 ? 0 : 1);
    const vx = (d.x - prevX) / Math.max(0.001, dt);
    if (vx < -10) setFacing(g, d, -1);
    else if (vx > 10) setFacing(g, d, 1);
    tickLocomotion(d, dt, true, speed);
    if (t >= 1) {
      d.x = wp.stair.to.x;
      d.y = wp.stair.to.y;
      d.layer = wp.layer;
      route.shift();
      if (!route.length) finishMarch(g, d);
    }
    return;
  }

  // Each same-floor leg is walked down that floor's shared flow field to the leg's end (the
  // step before a staircase, or the post itself) instead of corner to corner along the 16 px
  // route, which flips between two plans as a unit crosses a cell's edge.
  if (marchByFlow(g, d, speed, dt)) return;

  const dd = dist(d.x, d.y, wp.x, wp.y);
  if (dd <= 3.5) {
    d.x = wp.x;
    d.y = wp.y;
    if (wp.layer !== undefined) d.layer = wp.layer;
    route.shift();
    if (!route.length) finishMarch(g, d);
    return;
  }

  const stepLen = Math.min(dd, speed * (d.layer === 0 ? waterSpeedMul(g.castle, d.x, d.y) : 1) * dt);
  const nx = d.x + ((wp.x - d.x) / dd) * stepLen;
  const ny = d.y + ((wp.y - d.y) / dd) * stepLen;
  const res = resolveDefenderMovement(g.castle, d.x, d.y, d.layer, nx, ny, g.breached);
  const dx = res.x - d.x;
  const dy = res.y - d.y;
  const moved = Math.hypot(dx, dy);

  if (moved > 0.01) {
    d.x = res.x;
    d.y = res.y;
    // Only allow explicit stair nodes (or same-layer snapping) to govern layer
    // during an A* march so rampart walkers never drop into the courtyard mid-wall.
    if (wp.layer === undefined || res.layer === wp.layer) {
      d.layer = res.layer;
    }
    const vx = dx / dt;
    if (vx < -10) setFacing(g, d, -1);
    else if (vx > 10) setFacing(g, d, 1);
  } else if (route.length === 1 && dd < 6 && d.layer === (wp.layer ?? d.layer)) {
    d.x = wp.x;
    d.y = wp.y;
    route.shift();
    if (!route.length) finishMarch(g, d);
    return;
  }

  tickLocomotion(d, dt, moved > 0.02, speed);
  d.routeT = (d.routeT || 0) + dt;
  d.stuckT = moved < 0.02 ? (d.stuckT || 0) + dt : 0;

  // If wedged against a corner or newly breached gap, replan promptly via dual-layer A*.
  if (d.stuckT > 0.6 || d.routeT > 20) {
    const wedged = d.stuckT > 0.6;
    d.routeT = 0;
    d.stuckT = 0;
    const end = route[route.length - 1];
    d.route = findDefenderPath(g, d.x, d.y, d.layer, end.x, end.y, end.layer ?? d.postLayer);
    // the plan assumes the clearance of a cell's centre; a unit wedged off-centre against a
    // corner would replan the same blocked line forever, so it steps to its cell's centre first
    const cx = Math.floor(d.x / CELL) * CELL + CELL / 2;
    const cy = Math.floor(d.y / CELL) * CELL + CELL / 2;
    if (wedged && d.route.length && !d.route[0].stair && dist(d.x, d.y, cx, cy) > 1
        && isWalkableForDefender(g.castle, cx, cy, d.layer, g.breached, d.layer === 1 ? 5 : 8, false)) {
      d.route.unshift({ x: cx, y: cy, layer: d.layer });
    }
    d.routeNavVer = g.nav ? g.nav.version : 0;
  } else if (dist(d.x, d.y, wp.x, wp.y) < 4.5) {
    d.x = wp.x;
    d.y = wp.y;
    if (wp.layer !== undefined) d.layer = wp.layer;
    route.shift();
    if (!route.length) finishMarch(g, d);
  }
}

function effectiveRange(g, d) {
  const cfg = d.cfg;
  if (!cfg.ranged) return cfg.range;
  const tb = d.layer === 1 ? getTowerBonusAt(g.castle, d.x, d.y) : { onTower: false, rangeMult: 1 };
  d.onTower = tb.onTower;
  d.rangeMult = tb.onTower ? tb.rangeMult : 1;
  return tb.onTower ? cfg.range * tb.rangeMult : cfg.range;
}

function siegeMeleeReach(cfg, siege) {
  if (siege && (siege.kind === 'ladder' || siege.kind === 'tower')) {
    return cfg.antiSiege ? Math.min(cfg.range, 26) : Math.min(cfg.range, 21);
  }
  // a ram is a long engine: allow for its bulk when measuring to its centre (same level only)
  if (cfg.antiSiege && siege && siege.kind === 'ram' && siege.state === 'attack') {
    return cfg.range + 6 + 12;
  }
  return cfg.range + 6;
}

function acquireTarget(g, d, range) {
  const cfg = d.cfg;
  let best = null;
  let bestScore = Infinity;

  const consider = (obj, kind, x, y, bonus, customMaxDist = null, high = false) => {
    const dd = dist(d.x, d.y, x, y);
    const limit = customMaxDist !== null ? customMaxDist : (range + 6);
    if (dd > limit) return;
    const score = dd - bonus;
    if (score < bestScore) {
      // (a bow or crossbow needs a line of fire; only checked for a would-be best, it is the costly test)
      if (cfg.ranged && !inLineOfFire(g, d.x, d.y, d.layer, x, y, high)) return;
      bestScore = score;
      best = { ref: obj, kind, x, y };
    }
  };

  g.invaderGrid.forEachInRadius(d.x, d.y, range + 6, (inv) => {
    if (inv.insideTower) return;
    if (!isOnBattlefield(inv.x, inv.y, 4)) return;
    if (!cfg.ranged) {
      // the platform edge cuts both ways: melee on it strikes down at attackers at its foot
      if (d.layer === 1 && inv.layer === 0 && g.castle.keepPlatform && rectDist(inv.x, inv.y, g.castle.keepPlatform) < 14) {
        if (dist(d.x, d.y, inv.x, inv.y) <= range + 14) consider(inv, 'unit', inv.x, inv.y, 0, range + 14);
        return;
      }
      if (inv.layer !== d.layer) return;
      if (d.layer === 0 && !isReachableGroundInvader(g, inv.x, inv.y)) return;
    }
    let bonus = 0;
    if (d.type === 'defender_crossbowman') {
      if (HEAVY_INVADERS.has(inv.type)) bonus += 160;
    } else if (d.type === 'defender_longbowman') {
      if (inv.role === 'archer') bonus += inv.type === 'ork_shaman' ? 120 : 95;
      if (inv.role === 'carrier') bonus += 85;
      if (inv.climbing) bonus += 70;
    } else if (d.type === 'defender_halberdier') {
      if (inv.climbing) bonus += 60;
    } else if (d.type === 'defender_shieldbearer') {
      if (inv.climbing) bonus += 60;
    }
    if (cfg.pierce && cfg.pierce[inv.type]) bonus += 30;
    if (inv.climbing) bonus += 14;
    consider(inv, 'unit', inv.x, inv.y, bonus, null, unitHigh(inv));
  });

  for (const s of g.sieges) {
    if (s.state === 'destroyed' || s.remove) continue;
    if (!isOnBattlefield(s.x, s.y, 4)) continue;
    const p = siegeStrikePoint(s);
    let customMaxDist = null;
    if (!cfg.ranged) {
      // melee only reaches engines on its own level (no striking a ram from the wall-walk)
      if (p.layer !== d.layer) continue;
      if ((s.kind === 'ladder' || s.kind === 'tower') && s.state !== 'docked') continue;
      if (s.kind === 'ram' && !cfg.antiSiege) continue;
      customMaxDist = siegeMeleeReach(cfg, s);
    }
    let bonus = 0;
    if (d.type === 'defender_crossbowman') {
      if (s.kind === 'tower') bonus += 220;
      else if (s.kind === 'ram') bonus += 210;
    } else if (d.type === 'defender_halberdier') {
      if (s.kind === 'ram') bonus += 130;
      else if (s.kind === 'ladder') bonus += 120;
      else if (s.kind === 'tower') bonus += 110;
    } else if (d.type === 'defender_shieldbearer') {
      if (s.kind === 'ladder' && s.state === 'docked') bonus += 75;
      else if (s.kind === 'tower' && s.state === 'docked') bonus += 55;
    } else if (d.type === 'defender_longbowman') {
      if (s.kind === 'ladder') bonus += 40;
    }
    if (cfg.pierce && cfg.pierce[s.kind]) bonus += 70;
    if (cfg.antiSiege && (s.kind === 'ladder' || s.kind === 'ram' || s.kind === 'tower')) bonus += 52;
    if (s.kind === 'ladder' && s.state === 'docked' && s.climberIds.length) bonus += 24;
    consider(s, 'siege', p.x, p.y, bonus, customMaxDist, siegeHigh(s, p));
  }
  return best;
}

function rangeDecayMul(cfg, distPx, effRange) {
  const rd = cfg && cfg.rangeDecay;
  if (!rd || !(effRange > 0)) return 1;
  const frac = clamp(distPx / effRange, 0, 1);
  if (frac <= rd.fullFrac) return 1;
  const t = (frac - rd.fullFrac) / (1 - rd.fullFrac);
  return lerp(1, rd.minMul, t);
}

function defenderStrike(g, d, target, range) {
  const cfg = d.cfg;
  if (cfg.ranged) {
    const shotDist = dist(d.x, d.y, target.x, target.y);
    const shotDmg = cfg.dmg * rangeDecayMul(cfg, shotDist, range)
      * (g.rules && g.rules.rangedCut && (d.type === 'defender_longbowman' || d.type === 'defender_crossbowman') ? 1 - g.rules.rangedCut : 1);
    fireProjectile(g, d, { x: target.x, y: target.y, entity: target.ref, kind: target.kind }, cfg.proj, shotDmg, {
      faction: 'defender',
      pierce: cfg.pierce || null,
      ownerType: d.type,
      auraBonus: !!d.buffed,
    });
    sfx(g, cfg.proj === 'bolt' ? 'crossbowSnap' : 'bowTwang');
    return;
  }

  const primary = target;
  const victims = [primary];
  if (cfg.cleave > 1) {
    g.invaderGrid.forEachInRadius(d.x, d.y, range + 4, (inv) => {
      if (victims.length >= cfg.cleave) return;
      if (inv.insideTower || inv.layer !== d.layer || inv === primary.ref) return;
      victims.push({ ref: inv, kind: 'unit' });
    });
  }
  let any = false;
  for (const v of victims) {
    let dmg = cfg.dmg;
    if (cfg.antiSiege && v.kind === 'siege' && (v.ref.kind === 'ladder' || v.ref.kind === 'ram' || v.ref.kind === 'tower')) dmg *= cfg.antiSiege;
    applyDamage(g, v, dmg, d.type, !!d.buffed);
    if (v.kind === 'unit') { v.ref._hitBy = d.id; v.ref._hitT = g.time; }
    any = true;
  }
  const hx = primary.x !== undefined ? primary.x : d.x;
  const hy = primary.y !== undefined ? primary.y : d.y;
  emitBurst(g.fx, hx, hy - 12, { count: 6, kind: 'spark', color: '#ffe6a8', speed: 100, life: 0.28, size: 2 });
  sfx(g, 'clang', cfg.cleave > 1);
  if (!any) sfx(g, 'axeHit');
}

function countOtherMasonsOn(g, segId, excludeId) {
  let n = 0;
  for (const u of g.defenders) {
    if (u.id === excludeId || u.state === 'death' || u.remove || !u.cfg || !u.cfg.repair) continue;
    if (u.activeRepairId === segId || (u.repairRoute && u.repairSegId === segId)) n++;
  }
  return n;
}

/** The courtyard a mason is assigned to, on maps whose ground is split; null = whole castle. */
function masonZone(g, d) {
  if (!d.zoneId || !hasSplitGround(g.castle)) return null;
  return getZoneById(g.castle, d.zoneId);
}

function findRepairTarget(g, d, prevRepairId = null) {
  const localRange = d.cfg.repairRange || 130;
  let best = null;
  let bestScore = Infinity;
  const mz = masonZone(g, d);

  for (const seg of g.castle.segments) {
    if (mz && !mz.segmentIds.includes(seg.id)) continue;
    const hp = g.segmentHp[seg.id];
    const isBreached = g.breached.has(seg.id) || hp <= 0;
    if (!isBreached && hp >= seg.maxHp) continue;
    const pct = hp / seg.maxHp;
    const rProg = isBreached && g.rebuildProgress ? (g.rebuildProgress[seg.id] || 0) / seg.maxHp : 0;
    const other = countOtherMasonsOn(g, seg.id, d.id);
    const sticky = prevRepairId === seg.id ? -65 : 0;
    const dd = Math.max(0, Math.hypot(
      d.x - clamp(d.x, seg.x, seg.x + seg.w),
      d.y - clamp(d.y, seg.y, seg.y + seg.h),
    ));
    const localBonus = dd <= localRange ? -45 : 0;
    let urgency;
    if (isBreached && other === 0) {
      urgency = -2000 - (rProg > 0 ? 120 : 0) - rProg * 200;
    } else if (!isBreached && other === 0) {
      urgency = -500 + (pct < 0.4 ? -220 : pct < 0.8 ? -60 : 60);
    } else if (isBreached) {
      urgency = -150 - rProg * 60 + other * 120;
    } else {
      urgency = (pct < 0.4 ? -120 : pct < 0.8 ? -20 : 80) + other * 140;
    }
    const score = dd + urgency + localBonus + sticky;
    if (score < bestScore) {
      bestScore = score;
      best = seg;
    }
  }
  return best;
}

// a little room between a mason and the stone it works on, whichever wall
const MASON_WALL_GAP = 2;

function innerFacePoint(seg, lat = 0, dep = 18) {
  const cx = seg.x + seg.w * 0.5;
  const cy = seg.y + seg.h * 0.5;
  switch (seg.approachDir) {
    // (a south wall is below the feet: the body rises away from it, so the feet come closer,
    // as they do to any wall below them on the courtyard floor)
    case 'up': return { x: clamp(cx + lat, seg.x + 8, seg.x + seg.w - 8), y: seg.y - Math.max(dep * 0.5, dep - 9) - MASON_WALL_GAP };
    case 'down': return { x: clamp(cx + lat, seg.x + 8, seg.x + seg.w - 8), y: seg.y + seg.h + dep + MASON_WALL_GAP };
    case 'right': return { x: seg.x + seg.w + dep + MASON_WALL_GAP, y: clamp(cy + lat, seg.y + 8, seg.y + seg.h - 8) };
    case 'left': return { x: seg.x - dep - MASON_WALL_GAP, y: clamp(cy + lat, seg.y + 8, seg.y + seg.h - 8) };
    default: return { x: cx, y: cy };
  }
}

function repairStandPoint(g, seg, d) {
  const group = [];
  for (const u of g.defenders) {
    if (u.state === 'death' || u.remove || !u.cfg || !u.cfg.repair) continue;
    if (u.id === d.id || u.activeRepairId === seg.id || (u.repairRoute && u.repairSegId === seg.id)) {
      group.push(u.id);
    }
  }
  if (group.length <= 1) {
    const solo = innerFacePoint(seg, 0, 18);
    if (isOnCourtyardFloor(g.castle, solo.x, solo.y, 8)) return solo;
    return innerFacePoint(seg, 0, 10);
  }
  group.sort((a, b) => a - b);
  const idx = Math.max(0, group.indexOf(d.id));
  const horiz = seg.approachDir === 'up' || seg.approachDir === 'down';
  const span = Math.max(24, (horiz ? seg.w : seg.h) - 16);
  const cols = Math.max(2, Math.floor(span / 22) + 1);
  const rank = Math.floor(idx / cols);
  const rowsTotal = Math.floor(group.length / cols);
  const inRank = rank < rowsTotal ? cols : (group.length % cols || cols);
  const posInRank = idx % cols;
  const step = cols > 1 ? span / (cols - 1) : 0;
  const stagger = (rank % 2) * Math.min(6, step * 0.25);
  const lat = clamp((posInRank - (inRank - 1) * 0.5) * step + stagger, -span * 0.5, span * 0.5);
  const dep = 18 + rank * 18;
  for (const cand of [innerFacePoint(seg, lat, dep), innerFacePoint(seg, lat * 0.5, dep), innerFacePoint(seg, lat, 16), innerFacePoint(seg, 0, 18), innerFacePoint(seg, 0, 10)]) {
    if (isOnCourtyardFloor(g.castle, cand.x, cand.y, 8)) return cand;
  }
  return innerFacePoint(seg, 0, 10);
}

/** The damaged living hold a mason works on (sticky while it still needs work). */
function masonKeep(g, d) {
  if (d._repairKeepId) {
    const cur = g.keeps.find((k) => k.id === d._repairKeepId);
    if (cur && !cur.fallen && cur.hp < cur.maxHp) return cur;
  }
  let best = null;
  let bestD = Infinity;
  const mz = masonZone(g, d);
  for (const k of g.keeps) {
    if (k.fallen || k.hp >= k.maxHp) continue;
    if (mz && !isPointInZone(g.castle, mz, k.def.door.x, k.def.door.y, 4)) continue;
    const dd = dist(d.x, d.y, k.def.door.x, k.def.door.y);
    if (dd < bestD) { bestD = dd; best = k; }
  }
  d._repairKeepId = best ? best.id : null;
  return best;
}
function anyKeepDamaged(g, d = null) {
  const mz = d ? masonZone(g, d) : null;
  for (const k of g.keeps) {
    if (k.fallen || k.hp >= k.maxHp) continue;
    if (mz && !isPointInZone(g.castle, mz, k.def.door.x, k.def.door.y, 4)) continue;
    return true;
  }
  return false;
}

function keepRepairPoint(g, d) {
  const ks = masonKeep(g, d) || g.keeps.find((k) => !k.fallen) || g.keeps[0];
  const kd = ks.def.door;
  const k = ks.def;
  const group = [];
  for (const u of g.defenders) {
    if (u.state === 'death' || u.remove || !u.cfg || !u.cfg.repair) continue;
    if (u.id !== d.id && (u._repairKeepId || null) !== (d._repairKeepId || null)) continue;
    if (u.id === d.id || u.activeRepairId === '__keep__' || (u.repairRoute && u.repairSegId === '__keep__')) {
      group.push(u.id);
    }
  }
  if (group.length <= 1) return kd;
  group.sort((a, b) => a - b);
  const idx = Math.max(0, group.indexOf(d.id));
  const span = Math.max(32, k.w - 16);
  const cols = Math.max(3, Math.floor(span / 22) + 1);
  const rank = Math.floor(idx / cols);
  const rowsTotal = Math.floor(group.length / cols);
  const inRank = rank < rowsTotal ? cols : (group.length % cols || cols);
  const posInRank = idx % cols;
  const step = cols > 1 ? span / (cols - 1) : 0;
  const lat = clamp((posInRank - (inRank - 1) * 0.5) * step, -span * 0.5, span * 0.5);
  const px = kd.x + lat;
  const py = kd.y + rank * 18;
  if (isOnCourtyardFloor(g.castle, px, py, 8)) return { x: px, y: py };
  return kd;
}

export function masonTeamMultiplier(n) {
  if (n <= 1) return 1;
  return Math.min(3.0, 1 + 2.0 * (Math.log(n) / Math.log(8)));
}

function countWorkingMasons(g, targetId) {
  let n = 0;
  for (const u of g.defenders) {
    if (u.state === 'death' || u.remove) continue;
    if (u.cfg && u.cfg.repair && u.layer === 0 && u.activeRepairId === targetId) n++;
  }
  return Math.max(1, n);
}

function consumeRepairStep(g, bucketKey, baseAmt, d, targetId) {
  const n = countWorkingMasons(g, targetId);
  const rawStep = baseAmt * (masonTeamMultiplier(n) / n);
  if (!g.repairBuckets) g.repairBuckets = {};
  let b = g.repairBuckets[bucketKey];
  const buffMul = d.buffed ? (d.buffRate || BUFF_ATK_SPEED) : 1;
  const atkDur = (d.cfg && d.cfg.atkDur) || 1.2;
  const maxRate = (baseAmt / atkDur) * 3.0 * buffMul;
  const maxCap = baseAmt * 3.0;
  if (!b) {
    b = { t: g.time, avail: maxCap };
    g.repairBuckets[bucketKey] = b;
  } else {
    const elapsed = Math.max(0, g.time - b.t);
    b.t = g.time;
    b.avail = Math.min(maxCap, b.avail + elapsed * maxRate);
  }
  const grant = Math.min(rawStep, Math.max(0, b.avail));
  b.avail -= grant;
  return grant;
}

function doRepair(g, d, seg) {
  const cfg = d.cfg;
  const cur = g.segmentHp[seg.id];
  const np = nearestPointOnRect(d.x, d.y, seg);
  if (g.breached.has(seg.id) || cur <= 0) {
    if (!g.rebuildProgress) g.rebuildProgress = {};
    const step = consumeRepairStep(g, `${seg.id}:rebuild`, cfg.rebuildStep || 55, d, seg.id);
    if (step <= 0.05) return;
    const nextProg = Math.min(seg.maxHp, (g.rebuildProgress[seg.id] || 0) + step);
    g.rebuildProgress[seg.id] = nextProg;
    g.stats.repairs++;

    if (nextProg < seg.maxHp) {
      emitBurst(g.fx, np.x, np.y, { count: 6, kind: 'dust', color: '#bae6fd', speed: 52, life: 0.5, size: 2.5, gravity: 55 });
      sfx(g, 'hammerTap');
      return;
    }

    // 100% reconstructed: seal the breach cleanly and push any occupiers outside.
    g.rebuildProgress[seg.id] = 0;
    if (g.repairBuckets) delete g.repairBuckets[`${seg.id}:rebuild`];
    g.segmentHp[seg.id] = seg.maxHp;
    g.breached.delete(seg.id);
    if (g.nav) g.nav.markDirty();
    for (const inv of g.invaders) {
      if (inv.state === 'death' || inv.remove || inv.descending || inv.layer !== 0) continue;
      const inGap = pointInRectPad(inv.x, inv.y, seg, 6);
      const inApron = !inGap
        && pointInRectPad(inv.x, inv.y, seg, seg.approachDir === 'up' ? 24 : 12)
        && invaderSolidAt(g, inv.x, inv.y);
      if (!inGap && !inApron) continue;
      const p = wallStandPoint(g, seg, inv);
      inv.x = p.x;
      inv.y = p.y;
      inv.inCourt = false;
    }
    const label = seg.kind === 'gate' ? 'GATE REBUILT!' : 'WALL REBUILT!';
    emitPopup(g.fx, np.x, np.y - 16, label, '#7dd3fc', 12.5, { priority: true });
    emitBurst(g.fx, np.x, np.y, { count: 16, kind: 'dust', color: '#d8cdb2', speed: 75, life: 0.75, size: 3.4, gravity: 40 });
    sfx(g, 'stoneCrumble');
  } else {
    const before = cur;
    const step = consumeRepairStep(g, `${seg.id}:repair`, cfg.repairAmount, d, seg.id);
    if (step <= 0.05) return;
    g.segmentHp[seg.id] = Math.min(seg.maxHp, cur + step);
    const gained = Math.round(g.segmentHp[seg.id] - before);
    if (gained <= 0) return;
    g.stats.repairs++;
    emitBurst(g.fx, np.x, np.y, { count: 5, kind: 'dust', color: '#cfc4a8', speed: 46, life: 0.45, size: 2.4, gravity: 60 });
    sfx(g, 'hammerTap');
  }
}

function findOilCluster(g, d, oilCfg) {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let nearest = null;
  let nearestD = oilCfg.beneathRange;

  g.invaderGrid.forEachInRadius(d.x, d.y, oilCfg.triggerRange, (inv) => {
    if (n >= 6 || inv.insideTower) return;
    if (d.layer === 0 && inv.layer !== 0) return;
    const dd = dist(d.x, d.y, inv.x, inv.y);
    n++;
    sx += inv.x;
    sy += inv.y;
    if (dd < nearestD) { nearestD = dd; nearest = inv; }
  });
  if (n >= oilCfg.triggerCount) return { x: sx / n, y: sy / n, count: n };

  // Also lob boiling oil directly onto docked/attacking siege engines within range.
  let bestEngine = null;
  let bestEngD = oilCfg.triggerRange;
  for (const s of g.sieges) {
    if (s.state === 'destroyed' || s.remove) continue;
    if (s.state !== 'docked' && s.state !== 'attack') continue;
    const sp = siegeStrikePoint(s);
    const dd = Math.min(dist(d.x, d.y, s.x, s.y), dist(d.x, d.y, sp.x, sp.y));
    if (dd <= bestEngD && (d.layer === 1 || s.kind === 'ram' || s.kind === 'tower')) {
      bestEngD = dd;
      bestEngine = { x: s.x, y: s.y, count: 1 };
    }
  }
  if (bestEngine) return bestEngine;

  if (d.layer === 1 && nearest) return { x: nearest.x, y: nearest.y, count: 1 };
  return null;
}

export function updateDefender(g, d, dt) {
  d.flash = Math.max(0, d.flash - dt * 4);

  if (d.state === 'death') {
    d.deathT += dt;
    d.phase = clamp(d.deathT / 0.9, 0, 1);
    if (d.deathT > 1.6) d.remove = true;
    return;
  }

  if (d.route && d.route.length) {
    if (d.repairRoute) {
      if (d.repairSegId === '__keep__') {
        const segTarget = ((g.tick + d.id) % 6 === 0) ? findRepairTarget(g, d, '__keep__') : null;
        if (!anyKeepDamaged(g, d) || segTarget) {
          d.route.length = 0;
          d.repairRoute = false;
          d.repairWalk = false;
          d.repairSegId = null;
        } else {
          if (d.repairNavVer !== g.nav.version) {
            const kd = keepRepairPoint(g, d);
            d.route = findDefenderPath(g, d.x, d.y, d.layer, kd.x, kd.y, 0);
            d.repairNavVer = g.nav.version;
          }
          marchDefender(g, d, dt);
          return;
        }
      } else {
        const seg = getSegment(g, d.repairSegId);
        const slotPt = seg ? repairStandPoint(g, seg, d) : null;
        if (!seg || (!g.breached.has(seg.id) && g.segmentHp[seg.id] >= seg.maxHp)) {
          d.route.length = 0;
          d.repairRoute = false;
          d.repairWalk = false;
          d.repairSegId = null;
        } else if (d.layer === 0 && slotPt && dist(d.x, d.y, slotPt.x, slotPt.y) <= REPAIR_ARRIVE) {
          d._repairPt = slotPt;
          d.route.length = 0;
          d.repairRoute = false;
          d.repairWalk = false;
          d.activeRepairId = seg.id;
          d.repairSegId = null;
        } else {
          const onBreach = g.breached.has(seg.id) || g.segmentHp[seg.id] <= 0;
          if (!onBreach && ((g.tick + d.id) % 6 === 0)) {
            const better = findRepairTarget(g, d, seg.id);
            if (better && better.id !== seg.id && (g.breached.has(better.id) || g.segmentHp[better.id] <= 0)) {
              const ap = repairStandPoint(g, better, d);
              d.repairSegId = better.id;
              d.route = findDefenderPath(g, d.x, d.y, d.layer, ap.x, ap.y, 0);
              d.repairNavVer = g.nav.version;
              marchDefender(g, d, dt);
              return;
            }
          }
          const routeEnd = d.route[d.route.length - 1];
          const slotMoved = slotPt && routeEnd && dist(routeEnd.x, routeEnd.y, slotPt.x, slotPt.y) > 16 && ((g.tick + d.id) % 6 === 0);
          if (d.repairNavVer !== g.nav.version || slotMoved) {
            const ap = slotPt || repairStandPoint(g, seg, d);
            d.route = findDefenderPath(g, d.x, d.y, d.layer, ap.x, ap.y, 0);
            d.repairNavVer = g.nav.version;
          }
          marchDefender(g, d, dt);
          return;
        }
      }
    } else {
      // Inside its own zone with an enemy to fight: drop the march and engage
      // (it walks back to its guard spot once the zone is clear).
      let engage = false;
      if (d.cfg.repair && ((g.tick + d.id) % 4 === 0)) {
        if (findRepairTarget(g, d) || (anyKeepDamaged(g, d) && d.cfg.keepRepairAmount)) engage = true;
      } else if (marchingInOwnZone(g, d)) {
        const zt0 = d.zoneTarget;
        engage = !!(zt0 && zt0.ref && !zt0.ref.remove && zt0.ref.state !== 'death' && zt0.ref.state !== 'destroyed')
          || !!acquireTarget(g, d, effectiveRange(g, d));
      }
      if (!engage) {
        marchDefender(g, d, dt);
        return;
      }
      d.route = [];
      d.routeT = 0;
      d.stuckT = 0;
    }
  }

  const cfg = d.cfg;
  const range = effectiveRange(g, d);

  if (cfg.oil) {
    d.oilCd -= dt * (d.buffed ? d.buffRate : 1);
    if (d.oilCd <= 0) {
      const cluster = findOilCluster(g, d, cfg.oil);
      if (cluster) {
        fireProjectile(g, d, { x: cluster.x, y: cluster.y, entity: null, kind: 'ground' }, 'oil', cfg.oil.dmg, {
          faction: 'defender', splash: cfg.oil.radius, ownerType: d.type, auraBonus: !!d.buffed,
        });
        d.oilCd = cfg.oil.cd;
        sfx(g, 'oilHiss');
      } else {
        d.oilCd = 0.35;
      }
    }
  }

  if (cfg.repair) {
    const prevRepairId = d.activeRepairId || (d.repairRoute ? d.repairSegId : null);
    d.activeRepairId = null;
    const seg = findRepairTarget(g, d, prevRepairId);
    if (seg) {
      d.activeRepairId = seg.id;
      const ap = repairStandPoint(g, seg, d);
      // its spot moved (another mason joined or left the work): walk over, even if within reach
      const slotMoved = d._repairPt && dist(d._repairPt.x, d._repairPt.y, ap.x, ap.y) > 6;
      if (!d._repairPt) d._repairPt = ap;
      if (d.layer !== 0 || dist(d.x, d.y, ap.x, ap.y) > REPAIR_REACH || slotMoved) {
        d._repairPt = ap;
        d.activeRepairId = null;
        d.repairWalk = true;
        d.repairRoute = true;
        d.repairSegId = seg.id;
        d.repairNavVer = g.nav.version;
        d.route = findDefenderPath(g, d.x, d.y, d.layer, ap.x, ap.y, 0);
        d.routeNavVer = g.nav ? g.nav.version : 0;
        endAttack(d);
        marchDefender(g, d, dt);
        return;
      }
      d.repairWalk = false;
      d.repairRoute = false;
      d.repairSegId = null;
      const np = nearestPointOnRect(d.x, d.y, seg);
      if (np.x < d.x - 2) setFacing(g, d, -1);
      else if (np.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES.defender_mason.hitPhase)) doRepair(g, d, seg);
      return;
    }
    const repKeep = cfg.keepRepairAmount ? masonKeep(g, d) : null;
    if (repKeep) {
      d.activeRepairId = '__keep__';
      const kd = keepRepairPoint(g, d);
      if (d.layer !== 0 || dist(d.x, d.y, kd.x, kd.y) > 14) {
        d.activeRepairId = null;
        d.repairWalk = true;
        d.repairRoute = true;
        d.repairSegId = '__keep__';
        d.repairNavVer = g.nav.version;
        d.route = findDefenderPath(g, d.x, d.y, d.layer, kd.x, kd.y, 0);
        d.routeNavVer = g.nav ? g.nav.version : 0;
        endAttack(d);
        marchDefender(g, d, dt);
        return;
      }
      d.repairWalk = false;
      d.repairRoute = false;
      d.repairSegId = null;
      setFacing(g, d, kd.x >= d.x ? 1 : -1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES.defender_mason.hitPhase)) {
        const bucket = g.keeps.length > 1 ? `__keep__:${repKeep.id}` : '__keep__';
        const step = consumeRepairStep(g, bucket, cfg.keepRepairAmount, d, '__keep__');
        if (step > 0.05) {
          const before = repKeep.hp;
          repKeep.hp = Math.min(repKeep.maxHp, repKeep.hp + step);
          syncKeepTotals(g);
          const gained = Math.round(repKeep.hp - before);
          if (gained > 0) {
            g.stats.repairs++;
            emitBurst(g.fx, kd.x, kd.y - 12, { count: 5, kind: 'dust', color: '#cfc4a8', speed: 46, life: 0.45, size: 2.4, gravity: 60 });
            sfx(g, 'hammerTap');
          }
        }
      }
      return;
    }
    d.repairWalk = false;
    d.repairRoute = false;
    d.repairSegId = null;
  }

  if (cfg.ranged || cfg.repair) {
    const target = acquireTarget(g, d, range);
    d.targetId = target ? target.ref.id : null;

    if (target) {
      if (target.x < d.x - 2) setFacing(g, d, -1);
      else if (target.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, target, range);
      return;
    }

    if (dist(d.x, d.y, d.postX, d.postY) > 6 || d.layer !== d.postLayer) {
      d.repairRoute = false;
      d.repairWalk = false;
      d.route = findDefenderPath(g, d.x, d.y, d.layer, d.postX, d.postY, d.postLayer);
      d.routeNavVer = g.nav ? g.nav.version : 0;
      marchDefender(g, d, dt);
      return;
    }

    endAttack(d);
    tickLocomotion(d, dt, false, 0);
    return;
  }

  // Zone-based combat defenders (Shieldbearers, Halberdiers) defend their entire assigned
  // wall or courtyard, spreading across threats without clumping onto the same enemy.
  const zone = syncDefenderZone(g, d);
  const zt = d.zoneTarget;
  const ztAlive = !!(zt && zt.ref && !zt.ref.remove && zt.ref.state !== 'death' && zt.ref.state !== 'destroyed');

  if (ztAlive) {
    const pt = zt.isSiege ? siegeStrikePoint(zt.ref) : { x: zt.ref.x, y: zt.ref.y, layer: zt.ref.layer };
    const strikeLimit = zt.isSiege ? siegeMeleeReach(cfg, zt.ref) : unitReach(g, d, zt.ref, range + 6);
    const dd = dist(d.x, d.y, pt.x, pt.y);

    if (dd <= strikeLimit) {
      if (zt.kind === 'unit' && zt.ref.layer === d.layer) holdMeleeSlot(g, d, zt.ref);
      const strikeTarget = { ref: zt.ref, kind: zt.kind, x: pt.x, y: pt.y };
      d._combatTargetPt = { x: pt.x, y: pt.y, maxR: strikeLimit };
      d.targetId = zt.ref.id;
      if (pt.x < d.x - 2) setFacing(g, d, -1);
      else if (pt.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, strikeTarget, range);
      return;
    }

    const oppRange = zt.uncovered ? Math.min(range, 22) : range;
    const opp = acquireTarget(g, d, oppRange);
    if (opp && (opp.kind !== 'siege' || dist(d.x, d.y, opp.x, opp.y) <= siegeMeleeReach(cfg, opp.ref))) {
      d._combatTargetPt = { x: opp.x, y: opp.y, maxR: opp.kind === 'siege' ? siegeMeleeReach(cfg, opp.ref) : (range + 6) };
      d.targetId = opp.ref.id;
      if (opp.x < d.x - 2) setFacing(g, d, -1);
      else if (opp.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, opp, range);
      return;
    }

    const stopDist = zt.isSiege
      ? ((zt.ref.kind === 'ladder' || zt.ref.kind === 'tower') ? (cfg.antiSiege ? 15 : 11) : Math.max(10, d.cfg.range - 6))
      : Math.max(8, d.cfg.range - POST_LEASH.stopMelee);

    let standPt = computeCombatStandPoint(g, d, zt, zone, pt);
    // a soldier fighting a foe takes a place on that foe's ring, in striking reach, as
    // attackers do round defenders; the formation spot above is only where it waits while
    // every place on the ring is taken (standing there, out of reach, it left the breach to
    // the enemy: a loose line some 60 px back from the mouth)
    if (zt.kind === 'unit' && zt.ref.layer === d.layer) {
      const slot = claimMeleeSlot(g, d, zt.ref, (x, y) => openFor(g, d, x, y)
        && (!zone || zt.crossSeam || isPointInZone(g.castle, zone, x, y, 12)), range + 2 + reachBonus(g, zt.ref));
      if (slot) standPt = slot;
    }
    const dStand = dist(d.x, d.y, standPt.x, standPt.y);

    if ((standPt !== pt ? dStand > 4 : dd > stopDist) && zone) {
      const routeAim = () => {
        let zp = null;
        if (zt.crossSeam && zone.layer === 1) {
          g.nav.ensureBuilt(g);
          zp = hasGridLOS(g.nav.defL1, d.x, d.y, standPt.x, standPt.y)
            ? [{ x: standPt.x, y: standPt.y }]
            : findGridPath(g.nav.defL1, d.x, d.y, standPt.x, standPt.y);
        } else {
          zp = findInZonePath(g, zone, d.x, d.y, standPt.x, standPt.y);
        }
        // a first waypoint right beside it is only the centre of a nearby open cell: aiming
        // at it while a neighbour's spacing pushes back made units rock on a cell edge
        if (zp && zp.length > 1 && dist(d.x, d.y, zp[0].x, zp[0].y) < 12) zp = zp.slice(1);
        const aimX = zp && zp.length ? zp[0].x : standPt.x;
        const aimY = zp && zp.length ? zp[0].y : standPt.y;
        const ad = dist(d.x, d.y, aimX, aimY);
        return ad > 0.5 ? { x: (aimX - d.x) / ad, y: (aimY - d.y) / ad, ad } : null;
      };
      // down the courtyard's / wall-walk's shared flow field, which doesn't flip between two
      // routes as the unit crosses a nav cell's edge (it rocked in place); the field saying
      // "here" means here (falling back to the coarse route then, which still aimed at the
      // spot's exact point, stepped the soldier off and the field stepped it back, every
      // tick: walking in place)
      const f = flowToward(g, d, standPt.x, standPt.y);
      let aim = f.ok && (f.vx !== 0 || f.vy !== 0) ? { x: f.vx, y: f.vy, ad: f.dist, flow: true } : null;
      if (!f.ok) aim = routeAim();

      if (aim) {
        const ad = aim.ad;
        const hx0 = aim.x;
        const hy0 = aim.y;
        let hx = hx0;
        let hy = hy0;
        if (g.defenderGrid) {
          const sep = computeSeparation(g, d, g.defenderGrid, 22, 0.55);
          const vx = hx0 + sep.x;
          const vy = hy0 + sep.y;
          const mag = Math.hypot(vx, vy);
          if (mag > 0.01) { hx = vx / mag; hy = vy / mag; }
        }
        const speed = 76;
        const remD = standPt !== pt ? dStand : (dd - stopDist);
        const stepLen = Math.min(Math.max(ad, remD), speed * dt);
        const alreadyOutside = !isPointInZone(g.castle, zone, d.x, d.y, 12);

        const tryStep = (ux, uy) => {
          const nx = d.x + ux * stepLen;
          const ny = d.y + uy * stepLen;
          const res = resolveDefenderMovement(g.castle, d.x, d.y, d.layer, nx, ny, g.breached);
          const validSurface = res.layer === d.layer && (
            d.layer === 0
              ? isOnCourtyardFloor(g.castle, res.x, res.y, 8)
              : isOnRampartSurface(g.castle, res.x, res.y, g.breached, 5)
          );
          if (!validSurface) return null;
          if (!zt.crossSeam && !alreadyOutside && !isPointInZone(g.castle, zone, res.x, res.y, 12)) return null;
          const movedDist = Math.hypot(res.x - d.x, res.y - d.y);
          return movedDist > 0.05 ? res : null;
        };

        let movedRes = tryStep(hx, hy);
        if (movedRes && aim.flow && (hx !== hx0 || hy !== hy0)) {
          // a mate's spacing only bends the way, never undoes it: a step to where the field
          // points back (a narrow stretch of wall-walk beside a standing archer) is not taken,
          // or the soldier rocked there between the field and the shove
          const f2 = flowToward(g, { x: movedRes.x, y: movedRes.y, layer: d.layer, postLayer: d.postLayer, type: d.type }, standPt.x, standPt.y);
          if (f2.ok && f2.vx * hx + f2.vy * hy < 0) movedRes = null;
        }
        if (!movedRes && Math.abs(hx) > 0.2) movedRes = tryStep(Math.sign(hx), 0);
        if (!movedRes && Math.abs(hy) > 0.2) movedRes = tryStep(0, Math.sign(hy));
        if (!movedRes && (hx !== hx0 || hy !== hy0)) {
          movedRes = tryStep(hx0, hy0);
        }
        if (!movedRes && aim.flow) {
          // the field's way leaves this soldier's zone: its in-zone route instead
          const ca = routeAim();
          if (ca) movedRes = tryStep(ca.x, ca.y);
        }

        if (movedRes) {
          const dxm = movedRes.x - d.x;
          if (Math.abs(dxm) / dt > 10) setFacing(g, d, dxm < 0 ? -1 : 1);
          d.x = movedRes.x;
          d.y = movedRes.y;
          d.targetId = null;
          d._combatTargetPt = null;
          endAttack(d);
          tickLocomotion(d, dt, true, speed);
          return;
        }
      }
    }
  } else {
    const opp = acquireTarget(g, d, range);
    if (opp) {
      d._combatTargetPt = { x: opp.x, y: opp.y, maxR: opp.kind === 'siege' ? siegeMeleeReach(cfg, opp.ref) : (range + 6) };
      d.targetId = opp.ref.id;
      if (opp.x < d.x - 2) setFacing(g, d, -1);
      else if (opp.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, opp, range);
      return;
    }
  }

  d.targetId = null;
  d._combatTargetPt = null;
  // "home" is a small area, not a point: the crowd-spacing pass may nudge an idle
  // soldier a few steps off its post without it marching straight back
  if (!ztAlive && (dist(d.x, d.y, d.postX, d.postY) > HOME_RADIUS || d.layer !== d.postLayer)) {
    if (d.layer === 1 && d.postLayer === 1 && zone && !findInZonePath(g, zone, d.x, d.y, d.postX, d.postY)) {
      // Wall is split by a breach between current spot and old guard spot: adopt a local intact post
      d.postX = d.x;
      d.postY = d.y;
    } else {
      d.repairRoute = false;
      d.repairWalk = false;
      d.route = findDefenderPath(g, d.x, d.y, d.layer, d.postX, d.postY, d.postLayer);
      d.routeNavVer = g.nav ? g.nav.version : 0;
      marchDefender(g, d, dt);
      return;
    }
  }

  endAttack(d);
  tickLocomotion(d, dt, false, 0);
}
