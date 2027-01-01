// js/sim/defenders.js
// Garrison stationing, dual-layer A* marching, target acquisition, combat,
// boiling oil, and Castle Mason repairs.

import { hedgeBefore } from './grove.js';
import { joinGaps, asItStands } from './collapse.js';
import { buildOn, canBuildOn } from './castleRules.js';
import { layToRest, tickWallDead } from './wallDead.js';
import {
  resolveDefenderMovement, isWalkableForDefender, getTowerBonusAt,
  isOnCourtyardFloor, isOnRampartSurface, isOnStair, pointInRect,
  getZoneAt, getZoneById, isPointInZone, inClosedGate, waterSpeedMul, hasSplitGround, groundZoneBelow,
  musterPointOf,
} from '../castles.js';
import { UNIT_TYPES } from '../unitArt.js';
import { DEFENDERS, POST_LEASH, HEAVY_INVADERS, BUFF_ATK_SPEED, BREACH_SHUT, SCRATCHED, bodyRadius, worthOf, partOf, garrisonOf } from '../config.js';
import { artOf } from '../garrisons.js';
import { clamp, lerp, dist, rectDist, pointInRectPad, nearestPointOnRect } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { nid, sfx, sfxAt, blowOf, getSegment, registerDefender, toast, setFacing, syncKeepTotals, nearestLiveKeep, reachBonus, fightBackReach, homeOf, onWallTop, struckOnes } from './state.js';
import { bodyGap } from './bodies.js';
import { driveThrough } from './tomb.js';
import { haul, cageSafe } from './captives.js';
import { tickDrake, tickDragon, onTheWay } from './courtGuard.js';
import { askOut, birchHas, flankMul, freeSeat, gated, goesRound, tickBirch, tickOwl } from './rings.js';
import { holdsGap, inGap, driveOut } from './holdGap.js';
import { STAND_IN, isHost } from '../garrisons.js';
import { tickGarrisonOrk, mobMul, stomp, upOnTheWall } from './garrisonOrks.js';
import { tickGarrisonHost, gallopMul, afterBlow, tickBones, tickBlessing } from './garrisonHosts.js';
import { courtSide, isReachableGroundInvader, isOnBattlefield, isInsideNavBounds } from './movement.js';
import { joined, findDefenderPath, hasGridLOS, findGridPath, cellCentreNear } from './nav.js';
import { flowToward, surfaceOf } from './flow.js';
import { ringRadius } from './slots.js';
import { wayToFoe } from './crowd.js';
import { inLineOfFire, unitHigh, siegeHigh } from './lineOfFire.js';
import {
  beginAttack, endAttack, holdOf, tickAttack, tickLocomotion,
  siegeStrikePoint, fireProjectile, applyDamage,
} from './combat.js';

const POST_RINGS = [0, 14, 18, 24, 30, 38, 46, 56, 68, 82, 98, 114];
const POST_STEP = 2; // px: posts are sought this finely, so that whatever the BODY SPACING no room is lost
const POST_ANGLES = 24;
const POST_COS = Array.from({ length: POST_ANGLES }, (_, i) => Math.cos((i / POST_ANGLES) * Math.PI * 2 - Math.PI / 2));
const POST_SIN = Array.from({ length: POST_ANGLES }, (_, i) => Math.sin((i / POST_ANGLES) * Math.PI * 2 - Math.PI / 2));

/** An idle melee defender within this distance of its post counts as home. */
const WORK_CLEAR = 90; // px round a mason's work that must be free of enemies
const WORK_LEAVE = 50; // ... and once at it, how near they may come before he leaves it
const CLEAR_S = 3;     // s it must have been clear before he sets out
const MASON_STAYS = 4; // s a mason waits at a mended wall before he goes home
const YIELD = 0.8; // s a soldier shoved back waits before he closes with the enemy again
const HOME_RADIUS = 24;
// As many go to a threat as it takes, not the whole garrison: from further off than JOIN_NEAR a
// soldier only sets out while fewer than `mostFor` are on it; the rest hold their ground.
const JOIN_NEAR = 90;
const mostFor = (t) => Math.max(t.capacity > 1 ? t.capacity * 2 : 2, t.isSiege ? 0 : Math.round(worthOf(t.ref)));
const LINGER = 4; // s a soldier stays where he last fought before he walks back to his post

// area (optional): a zone the spot must lie in — the commander's own wall or yard, so a
// full platform doesn't spill recruits onto a wall across the yard
// Two posts keep their units' body radii apart (BODY_RADIUS): bowmen pack closer,
// shieldbearers and halberdiers get more room. An unknown recruit counts as radius 8.
function postGap(g, d, forType, gap = bodyGap(g)) {
  return bodyRadius({ type: forType }) + bodyRadius(d) + Math.max(0, gap);
}

export function findPostSpot(g, x, y, layer, area = null, forType = null, gap = bodyGap(g), onWay = false) {
  const margin = layer === 1 ? 5 : 8;
  // the posts taken, as x, y and the gap to keep, in a row: thousands of spots are tried against them
  const taken = [];
  for (const d of g.defenders) if (d.state !== 'death' && !d.remove) taken.push(d.postX, d.postY, postGap(g, d, forType, gap));
  const isSpotFree = (px, py) => {
    for (let i = 0; i < taken.length; i += 3) {
      const dx = px - taken[i], dy = py - taken[i + 1], gapped = taken[i + 2];
      if (dx > gapped || dx < -gapped || dy > gapped || dy < -gapped) continue; // (no need to work out how far)
      if (Math.hypot(dx, dy) < gapped) return false;
    }
    return isWalkableForDefender(g.castle, px, py, layer, g.breached, margin, false)
      && !(layer === 0 && inClosedGate(g.castle, px, py, 2))
      && (!area || isPointInZone(g.castle, area, px, py, 2))
      && (!onWay || hasGridLOS(layer ? g.nav.defL1 : g.nav.defL0, px, py, px, py)); // (its cell of the map is open)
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
        for (let dy = -maxR; dy <= maxR; dy += POST_STEP) {
          for (let dx = -maxR; dx <= maxR; dx += POST_STEP) {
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

    // Priority 2: on ramparts, the next rank at the same wall station
    if (isSpotFree(x, y)) return { x, y };
    for (const r of g.castle.ramparts) {
      if (!pointInRect(x, y, r, 0)) continue;
      const horiz = r.w > r.h;
      for (let off = 1; off <= 40; off++) {
        for (const o of [off, -off]) {
          const px = horiz ? x : x + o;
          const py = horiz ? y + o : y;
          if (pointInRectPad(px, py, r, -margin) && isSpotFree(px, py)) return { x: px, y: py };
        }
      }
    }
  }

  // Priority 3: dense symmetric circular search
  for (let r = 0; r <= 114; r += POST_STEP) {
    const steps = r === 0 ? 1 : POST_ANGLES;
    for (let i = 0; i < steps; i++) {
      const px = x + POST_COS[i] * r;
      const py = y + POST_SIN[i] * r;
      if (isSpotFree(px, py)) return { x: px, y: py };
    }
  }
  return null;
}

/**
 * A new post for one who lost his to a breach: shoulder to shoulder if what is left is that crowded,
 * and on ground he can walk to (not on a sliver of wall left standing between two gaps).
 */
export function newPostNear(g, x, y, layer, area, forType) {
  g.nav.ensureBuilt(g);
  // One who can't get to the post he finds, or finds none, asks again on every step: the answer
  // is the same until a post, the walls or he has moved
  let sum = `${g.nav.version}|${g.breached.size}|${x}|${y}|${layer}|${area ? area.id : ''}|${forType}|${bodyGap(g)}`;
  for (const d of g.defenders) if (d.state !== 'death' && !d.remove) sum += `|${d.type},${d.layer === 2},${d.postX},${d.postY}`;
  const known = g._newPosts || (g._newPosts = new Map());
  const was = known.get(sum);
  if (was !== undefined) return was && { ...was };
  const spot = findPostSpot(g, x, y, layer, area, forType, bodyGap(g), true) || findPostSpot(g, x, y, layer, area, forType, 0, true)
    || findPostSpot(g, x, y, layer, area, forType, 0);
  if (known.size > 60) known.clear();
  known.set(sum, spot && { ...spot });
  return spot;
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
/** The yard a soldier on the floor stands in, with no way left to his post: he fights there till one opens. */
function cutOffYard(g, d) {
  if (d.layer !== 0 || d.repairRoute || (d.route && d.route.length && d.route[0].stair)) return null;
  return joined(g, d.x, d.y, 0, d.postX, d.postY, d.postLayer) ? null : getZoneAt(g.castle, d.x, d.y, 0);
}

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
      if (dist(d.postX, d.postY, px, py) < postGap(g, d, forType)) return false;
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

  for (const s of struckOnes(g)) {
    if (s.state === 'destroyed' || s.remove || !onWallTop(s) || s.state !== 'docked') continue;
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

const AT_WALL = 130;  // px: attackers this near an opening's outer side are at it
const GUARD_R = 44;   // px from an opening's inner mouth its first guards stand
const GUARD_MAX = 230; // ... and the furthest
const CLOSE_UP = 24;  // px nearer a free place must be for the last man to move up
const MOUTH = 4;      // men who stand shoulder to shoulder in an opening: no more are needed for those still outside it
const SOON = 12;      // s a wall under attack has left for men to spare to get ready behind it
const LULL = 4;       // s in which the need of a front that has gone quiet falls to a third

/**
 * Men go where they are most needed, soldiers to the fronts and masons to the walls alike: `need`
 * against the men there. A man changes place only when he is needed clearly more at the other one,
 * the more so the longer the walk. Having gone, it would take as clear a turn to send him back.
 */
const needPerMan = (need, men) => need / Math.max(0.5, men);
const needsHimMore = (there, here, way) => there > Math.max(0.01, here) * (1.5 + way / 300);

/** s till standing wall `s` is down at the rate it has been losing life (Infinity: nobody is at it). */
function fallsIn(g, s) {
  const all = g._wallLoss || (g._wallLoss = {}), hp = g.segmentHp[s.id], was = all[s.id] || (all[s.id] = { hp, t: g.time, rate: 0 }), dt = g.time - was.t;
  if (dt >= 0.5) { was.rate += (Math.max(0, was.hp - hp) / dt - was.rate) * Math.min(1, dt / 4); was.hp = hp; was.t = g.time; }
  return was.rate > 0.5 ? hp / was.rate : Infinity;
}

/**
 * The yard is defended by its openings. Each breach, stair enemies come down, and wall or gate
 * under attack is a front; every enemy inside belongs to the one he came in by, and counts for what
 * he is worth in a fight (worthOf). A front's need rises at once and falls slowly. An enemy inside
 * counts whole, one still outside a breach half, and all those outside no more than the men its
 * mouth holds. The next man always goes where they are most outnumbered: most need for each soldier
 * there. Distance only decides who goes. A wall that still stands gets men only if it is about to
 * fall, and only men to spare: whoever is inside and every breach has his man first. At his front a soldier fights whoever he can
 * get at; one held up behind his friends takes another enemy close by, or goes where men are
 * short; and with nobody to fight he guards its mouth, where that is least manned (guardSpot).
 */
function assignFronts(g, Z, defs, all) {
  const fronts = new Map();
  const front = (key, x, y, open) => { let q = fronts.get(key); if (!q) fronts.set(key, q = { key, x, y, open, foes: [], need: 0, men: [], live: false }); return q; };
  let side = 0; // which side of a standing inner gate this yard is
  for (const s of g.castle.segments) {
    const e = s.entryPoint;
    if (!e || !isPointInZone(g.castle, Z, e.x, e.y, 8)) continue;
    side = side || courtSide(g, e.x, e.y);
    const open = g.breached.has(s.id);
    let at = 0;
    const falls = open ? 0 : fallsIn(g, s);
    if (falls > SOON) { front(s.id, e.x, e.y, false); continue; }
    for (const u of g.invaders) {
      if (u.layer !== 0 || !u.entered || u.state === 'death' || u.remove || dist(u.x, u.y, s.dockPoint.x, s.dockPoint.y) >= AT_WALL) continue;
      if (s.inner ? courtSide(g, u.x, u.y) === 1 : !u.inCourt) at += worthOf(u) * (open && !pointInRectPad(u.x, u.y, s, 12) ? 0.5 : 1);
    }
    front(s.id, e.x, e.y, open).need = Math.min(MOUTH, at);
  }
  // (one at the other side of a standing inner gate is not in this yard, however near)
  const threats = all.filter((t) => { const c = courtSide(g, t.x, t.y); return !c || !side || c === side; });
  const ways = [...fronts.values()].filter((q) => q.open);
  for (const st of g.castle.stairs || []) if (isPointInZone(g.castle, Z, st.botPt.x, st.botPt.y, 8)) ways.push(front(`stair:${st.id}`, st.botPt.x, st.botPt.y, true));
  for (const t of threats) {
    let best = null, bd = Infinity;
    const u = t.ref;
    if (u._cameBy) best = ways.find((q) => q.key === u._cameBy) || null;
    if (!best) for (const q of ways) { const d = dist(q.x, q.y, t.x, t.y); if (d < bd) { bd = d; best = q; } }
    if (!best) best = { key: 'yard', x: t.x, y: t.y };
    u._cameBy = best.key;
    const q = front(best.key, best.x, best.y, true);
    q.foes.push(t); q.need += worthOf(u);
  }
  const kept = g._frontNeed || (g._frontNeed = {});
  for (const q of fronts.values()) {
    const was = kept[q.key];
    if (was) q.need = Math.max(q.need, was.need * Math.exp((was.t - g.time) / LULL));
    kept[q.key] = { need: q.need, t: g.time };
    q.live = q.need > 0.1;
  }

  const live = [...fronts.values()].filter((q) => q.live);
  for (const q of live) { const s = g.segmentById.get(q.key), M = s && mouthOf(g, Z, s); if (M) { q.x = M.x; q.y = M.y; } } // (how far it is: to the middle of the hole)
  const cost = (d, q) => dist(d.x, d.y, q.x, q.y);
  const send = (d, q) => {
    const was = d._front && fronts.get(d._front);
    if (was) { const i = was.men.indexOf(d); if (i >= 0) was.men.splice(i, 1); }
    d._front = q.key;
    q.men.push(d);
  };
  let free = [];
  for (const d of defs) { const q = d._front && fronts.get(d._front); if (q && q.live) q.men.push(d); else { d._front = null; free.push(d); } }
  const odds = (q, more) => needPerMan(q.need, q.men.length + more); // (counting `more` who might join)
  // a wall that still stands gets only men to spare: first whoever is inside and every gap has his man
  const open = live.filter((q) => q.open), short = () => open.filter((q) => q.men.length < q.need);
  const most = (list, from) => list.reduce((b, q) => (q !== from && (!b || odds(q, 1) > odds(b, 1)) ? q : b), null);
  const neediest = (from) => most(short(), from) || most(live.filter((q) => !q.open && q.men.length < q.need), from) || most(open, from);
  for (let q = most(short(), null); q; q = most(short(), null)) { // called back from a wall
    const men = live.filter((w) => !w.open).flatMap((w) => w.men).filter((d) => !d.attacking);
    if (!men.length) break;
    send(men.reduce((b, f) => (cost(f, q) < cost(b, q) ? f : b)), q);
  }
  while (free.length) {
    const q = neediest(null);
    if (!q) break;
    const d = free.reduce((b, f) => (cost(f, q) < cost(b, q) ? f : b));
    free = free.filter((f) => f !== d);
    send(d, q);
  }
  for (const d of free) { d.zoneTarget = null; d.zoneTargetKey = null; d._guard = null; }
  // and as the fight shifts, one man at a time changes front: never one who is fighting, and
  // sooner one who can't get at anybody
  const stuck = (d) => !d.attacking && d._held && g.time - (d._heldT || 0) > 1;
  let mover = null, to = null, gain = 0;
  for (const q of live) for (const d of q.men) {
    if (d.attacking) continue;
    const b = neediest(q);
    if (!b) continue;
    if (!b.open && q.open && q.men.length - 1 < q.need) continue;
    const there = odds(b, 1) * (stuck(d) ? 2 : 1);
    if (!needsHimMore(there, odds(q, 0), cost(d, b))) continue;
    const k = there / Math.max(0.01, odds(q, 0));
    if (k > gain || (k === gain && mover && cost(d, b) < cost(mover, to))) { gain = k; mover = d; to = b; }
  }
  if (mover) send(mover, to);

  const left = (d, t) => t.key === d._leftKey && g.time < d._leftT; // (he couldn't get at that one: his friends have it)
  const set = (d, t) => { t.assigned++; d._guard = null; d.zoneTargetKey = t.key; d.zoneTarget = { key: t.key, ref: t.ref, kind: t.kind, x: t.x, y: t.y, isSiege: false, uncovered: false }; };
  for (const q of live) {
    const rest = [], guards = [];
    for (const d of q.men) {
      if (stuck(d) && d.zoneTarget && d.zoneTarget.kind === 'unit') { d._leftKey = d.zoneTargetKey; d._leftT = g.time + 10; }
      const own = q.foes.find((t) => t.key === d.zoneTargetKey && !left(d, t)) || q.foes.find((t) => fightBackReach(g, d, t.ref) > 0);
      if (own) set(d, own); else rest.push(d);
    }
    rest.sort((a, b) => cost(a, q) - cost(b, q));
    for (const d of rest) {
      let bt = null, bc = Infinity;
      for (const t of threats) {
        const dd = dist(d.x, d.y, t.x, t.y);
        if (left(d, t) || (dd > JOIN_NEAR && (t.ref._cameBy !== q.key || t.assigned >= mostFor(t)))) continue;
        const c = dd + t.assigned * 40;
        if (c < bc && findInZonePath(g, Z, d.x, d.y, t.x, t.y)) { bc = c; bt = t; }
      }
      if (bt) { set(d, bt); continue; }
      guards.push(d);
    }
    // the rest wait before the mouth, all along it. Shieldbearers choose first, and the
    // man furthest back closes up when a place much nearer comes free
    const spotFor = (d) => guardSpot(g, Z, q, d);
    for (const d of guards) if (d._guard && (d._guard.key !== q.key || !isFree(g, d, d._guard, posted(g, Z)))) d._guard = null;
    for (const shields of [true, false]) {
      for (const d of guards) if (!d._guard && (partOf(d) === 'defender_shieldbearer') === shields) d._guard = spotFor(d);
    }
    const last = guards.reduce((b, d) => (d._guard && (!b || d._guard.r > b._guard.r) ? d : b), null);
    const nearer = last && spotFor(last);
    if (nearer && nearer.r < last._guard.r - CLOSE_UP) last._guard = nearer;
    for (const d of guards) {
      const p = d._guard || (d._guard = { key: q.key, r: GUARD_MAX, ...freeNear(g, d, d.x, d.y) }); // (no place left there: where he is)
      d.zoneTargetKey = `g:${q.key}`;
      d.zoneTarget = { key: d.zoneTargetKey, ref: { id: q.key, x: p.x, y: p.y, layer: Z.layer, state: 'guard' }, kind: 'guard', x: p.x, y: p.y, lookX: q.x, isSiege: false, uncovered: false };
    }
  }
}

/** Those who keep their own place in the yard: bowmen at their posts, masons (at work: where they work), the commander while he stands. */
function posted(g, Z) {
  const out = [];
  for (const o of g.defenders) {
    if (o.state === 'death' || o.remove || o.postLayer !== Z.layer || !(o.cfg.ranged || o.cfg.repair)) continue;
    const at = o.cfg.repair && o.attacking ? { x: o.x, y: o.y } : homeOf(o);
    out.push({ who: o, type: o.type, ...at });
  }
  const c = g.commander;
  if (!c.dead && c.layer === Z.layer && c.state === 'idle') out.push({ who: c, type: 'defender_commander', x: c.x, y: c.y });
  return out;
}
/** The free place nearest (x, y) on the floor `d` is on (the spot itself, with none left). */
function freeNear(g, d, x, y) {
  const others = [];
  for (const o of g.defenders) {
    if (o === d || o.state === 'death' || o.remove) continue;
    const end = o.route && o.route[o.route.length - 1];
    const at = !(end && end.hold) ? { ...homeOf(o), layer: o.postLayer } : end.free ? end : null;
    if (at && (at.layer ?? o.layer) === d.layer) others.push({ who: o, type: o.type, x: at.x, y: at.y });
    if (o._guard && d.layer === 0) others.push({ who: o, type: o.type, x: o._guard.x, y: o._guard.y });
  }
  const grid = d.layer ? g.nav.defL1 : g.nav.defL0;
  for (let r = 0; r < 160; r += 6) {
    const n = Math.max(1, Math.ceil(r * 0.8));
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (!isFree(g, d, p, others)) continue;
      if ((d.layer ? isOnRampartSurface(g.castle, p.x, p.y, g.breached, 5) : isOnCourtyardFloor(g.castle, p.x, p.y, 9)) && hasGridLOS(grid, x, y, p.x, p.y)) return p;
    }
  }
  return { x, y };
}
const isFree = (g, d, p, others) => !others.some((o) => o.who !== d && dist(p.x, p.y, o.x, o.y) < postGap(g, d, o.type));

/** Everybody a new guard keeps clear of. */
function guardsAnd(g, Z) {
  const out = posted(g, Z);
  for (const o of g.defenders) if (o._guard && !o.cfg.repair && o.state !== 'death' && !o.remove) out.push({ who: o, type: o.type, x: o._guard.x, y: o._guard.y });
  return out;
}

const ROW = 22;       // px from one row of guards to the next
const BARE = 52;      // px from the nearest guard: that stretch of the edge has nobody
const FROM_EDGE = 26; // px from the edge the first row stands
/**
 * The hole wall `s` leaves, or would leave: the edge along which it opens on yard Z, whatever its shape. { x, y } the
 * middle of it, `edge` points all along it, `places` the floor before it, row by row and each row from the middle out.
 */
export function mouthOf(g, Z, s) {
  const at = g._mouths?.v === g.nav.version ? g._mouths : (g._mouths = { v: g.nav.version, of: {} }), id = `${Z.id}|${s.id}`;
  if (id in at.of) return at.of[id];
  const foot = [s, s.bulge, ...(s.corner ? s.corner.foot : [])].filter(Boolean);
  const off = (x, y) => Math.min(...foot.map((r) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h))));
  const x0 = Math.min(...foot.map((r) => r.x)), x1 = Math.max(...foot.map((r) => r.x + r.w)), y0 = Math.min(...foot.map((r) => r.y)), y1 = Math.max(...foot.map((r) => r.y + r.h));
  const edge = [], floor = [], far = 170, step = 6;
  for (let x = x0 - far; x <= x1 + far; x += step) for (let y = y0 - far; y <= y1 + far; y += step) {
    const o = off(x, y);
    if (o < 1 || o > far || !isOnCourtyardFloor(g.castle, x, y, 9) || !isPointInZone(g.castle, Z, x, y, 4)) continue;
    floor.push({ x, y });
    if (o < 15) edge.push({ x, y });
  }
  if (!edge.length) return (at.of[id] = null);
  const nearest = (p) => edge.reduce((n, e) => Math.min(n, dist(p.x, p.y, e.x, e.y)), Infinity), all = (p) => edge.reduce((n, e) => n + dist(p.x, p.y, e.x, e.y), 0);
  const mid = edge.map((p) => ({ p, k: all(p) })).reduce((a, b) => (b.k < a.k ? b : a)).p;
  const places = [];
  for (const { x, y } of floor) {
    const r = nearest({ x, y }), row = Math.floor((r - FROM_EDGE) / ROW);
    if (row >= 0) places.push({ x, y, row, r: GUARD_R + r - FROM_EDGE, k: row * 1e4 + dist(x, y, mid.x, mid.y) + r });
  }
  places.sort((a, b) => a.k - b.k);
  return (at.of[id] = { x: mid.x, y: mid.y, edge, places });
}

/**
 * A place for one more guard at a front. At a hole: the first in the middle of its edge, the next wherever the edge is
 * barest, and once all of it is manned a second row. At the foot of a stair (and wherever a hole has no edge on this
 * yard): outward from GUARD_R in half circles. Always on open yard floor, as far from the others as two posts are
 * (postGap). Masons wait there too, behind the soldiers: `from` further out.
 */
export function guardSpot(g, Z, q, d, from = GUARD_R) {
  const s = g.castle.segments.find((e) => e.id === q.key), M = s && mouthOf(g, Z, s), others = guardsAnd(g, Z);
  if (M) {
    const free = (p) => isFree(g, d, p, others), give = (p) => p && { key: q.key, x: p.x, y: p.y, r: p.r };
    const mates = from > GUARD_R ? [] : g.defenders.filter((o) => o !== d && o._guard?.key === q.key && !o.cfg.repair && o.state !== 'death' && !o.remove);
    if (mates.length) {
      let bare = null, most = BARE, at = null, near = 60;
      for (const e of M.edge) { const k = mates.reduce((n, o) => Math.min(n, dist(e.x, e.y, o._guard.x, o._guard.y)), Infinity); if (k > most) { most = k; bare = e; } }
      if (bare) for (const p of M.places) { if (p.row) break; const k = dist(p.x, p.y, bare.x, bare.y); if (k < near && free(p)) { near = k; at = p; } }
      if (at) return give(at);
    }
    return give(M.places.find((p) => p.r >= from && free(p))) || null;
  }
  const mid = s ? Math.atan2(s.entryPoint.y - s.dockPoint.y, s.entryPoint.x - s.dockPoint.x) : Math.PI / 2;
  for (let r = from; r < GUARD_MAX; r += 4) {
    const step = 6 / r, n = Math.floor(Math.PI / 2 / step);
    for (let k = 0; k <= 2 * n; k++) {
      const a = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
      const p = { key: q.key, x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r, r };
      if (isFree(g, d, p, others) && isOnCourtyardFloor(g.castle, p.x, p.y, 9) && isPointInZone(g.castle, Z, p.x, p.y, 4)) return p;
    }
  }
  return null;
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
    if (!isZoneCombatUnit(d.cfg) || d.layer === 2 || d.scale || onTheWay(d) || d.gate) continue; // (in the air, on the face of a wall, or running to it; or a gap is its own)
    if (d.cfg.flanks && goesRound(g, d)) continue;
    const cutOff = cutOffYard(g, d);
    if (cutOff) d.zoneId = cutOff.id;
    const zone = cutOff || syncDefenderZone(g, d);
    if (!zone) { d.zoneTarget = null; d.zoneTargetKey = null; continue; }
    if (!cutOff && d.route && d.route.length && !d.repairRoute && !marchingInOwnZone(g, d)) {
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
        if (birchHas(g, inv)) continue;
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
      for (const s of struckOnes(g)) {
        if (s.state === 'destroyed' || s.remove) continue;
        if (onWallTop(s) && s.state === 'docked') {
          if (!Z.dockSlotIds.includes(s.slotId) && !Z.segmentIds.includes(s.segId)) continue;
          threats.push({
            key: `s:${s.id}`,
            ref: s,
            kind: 'siege',
            x: s.rampartX,
            y: s.rampartY,
            isSiege: true,
            antiSiegeOnly: false,
            capacity: s.kind === 'ladder' ? 1 : 2,
            urgency: s.kind !== 'ladder' ? 55 : (s.climberIds && s.climberIds.length ? 48 : 30),
            assigned: 0,
          });
        }
        // (a ram below the wall is out of melee reach from the wall-walk: no threat up here)
      }
    }

    if (Z.layer === 0 && (!g.rules || g.rules.holdOpenings !== false)) { assignFronts(g, Z, defs, threats); continue; }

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
          if (t.assigned >= mostFor(t) && dist(d.x, d.y, t.x, t.y) > JOIN_NEAR) continue;
          const satPenalty = t.assigned === 0
            ? -220
            : (t.assigned < t.capacity ? 55 : 280 + (t.assigned - t.capacity) * 160);
          const stickyBonus = d.zoneTargetKey === t.key ? -85 : 0;
          let roleBonus = 0;
          if (partOf(d) === 'defender_halberdier') {
            if (t.isSiege) roleBonus -= 40;
            else if (HEAVY_INVADERS.has(t.ref.type)) roleBonus -= 20;
          } else if (partOf(d) === 'defender_shieldbearer') {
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
    // (a door its post can't be reached from right now only if no other can)
    const len = ok ? routeLen(door.x, door.y, route) + (route.target ? 1e6 : 0) : Infinity;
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

  const isMason = !!cfg.repair, flies = !!cfg.fly?.roosts, seat = flies && freeSeat(g); // (on the Keep's roof: it needs no post)
  const zoneMode = !cfg.ranged;
  const homeDoor = nearestLiveKeep(g, c.x, c.y).def.door;
  // a mason works the whole castle, or, where the ground is split into courtyards, the
  // commander's courtyard (from a wall, the one that wall guards, whichever side he stands on)
  const splitGround = hasSplitGround(g.castle);
  const masonNear = splitGround || c.layer === 0;
  const zone = !zoneMode || flies
    ? null
    : cfg.yard && c.layer === 1
      ? groundZoneBelow(g.castle, getZoneAt(g.castle, c.x, c.y, 1, c.zoneId)) || getZoneAt(g.castle, homeDoor.x, homeDoor.y, 0)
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
  if (flies && !seat) {
    toast(g, 'THE ROOF IS FULL', `No room for another ${cfg.name} on your Keep`, '#e8735c');
    sfx(g, 'error');
    return false;
  }
  const spot = flies ? seat : zoneMode ? findZoneGuardSpot(g, zone, nearX, nearY, null, typeKey)
    : findPostSpot(g, c.x, c.y, c.layer, getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId), typeKey);
  if (!spot) {
    toast(g, 'NO ROOM TO STAND', 'Every post where the commander stands is taken', '#e8735c');
    sfx(g, 'error');
    return false;
  }
  const x = spot.x;
  const y = spot.y;
  const layer = flies ? 2 : zone ? zone.layer : c.layer;

  g.gold -= cfg.cost;
  let postId = null;
  if (!zoneMode) {
    const post = { id: nid(g), x, y, layer, ownerId: 0 };
    g.posts.push(post);
    postId = post.id;
  }

  // muster at the living hold whose door is closest (by marching path) to the new post
  const muster = musterDoor(g, x, y, flies ? 0 : layer);
  const door = muster.door;
  const d = {
    id: nid(g), type: typeKey, cfg,
    x: door.x, y: door.y, layer: flies ? 2 : door.layer,
    postX: x, postY: y, postLayer: layer,
    zoneId: zone ? zone.id : null,
    zoneTarget: null, zoneTargetKey: null,
    facing: 1, state: 'walk', phase: 0, animT: g.rng.next(),
    atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
    hp: cfg.hp, maxHp: cfg.hp,
    flash: 0, buffed: false, buffRate: 1,
    deathT: 0, remove: false,
    route: flies ? [] : muster.route || findDefenderPath(g, door.x, door.y, door.layer, x, y, layer),
    routeNavVer: g.nav ? g.nav.version : 0,
    oilCd: cfg.oil ? cfg.oil.cd * 0.6 : 0,
    targetId: null, onTower: false, rangeMult: 1, postId,
    postOnTower: getTowerBonusAt(g.castle, x, y).onTower,
  };
  if (!zoneMode) {
    const post = g.posts[g.posts.length - 1];
    if (post) post.ownerId = d.id;
  }
  if (flies) d.seat = seat.i;
  registerDefender(g, d);
  g.stats.stationed++;
  if (layer === 1 && (!d.route || d.route.target)) toast(g, 'NO WAY UP TO THAT WALL', cfg.ranged ? 'He waits in the yard until there is one' : 'He fights in the yard until there is one', '#e8a838');
  g.lastStationPreview = flies ? null : zoneMode
    ? { isZone: true, zoneId: zone.id, fullCastle: isMason && !splitGround, x, y, layer, type: typeKey, t: 1.8, max: 1.8 }
    : { isZone: false, x, y, layer, type: typeKey, t: 1.4, max: 1.4 };

  sfxAt(g, d, 'recruit', typeKey);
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
    const type = STAND_IN[g.defenderRace] ? STAND_IN[g.defenderRace][e.type] : e.type;
    const cfg = DEFENDERS[type];
    if (!cfg) continue;
    const zoneMode = !cfg.ranged;
    const zone = !zoneMode ? null
      : cfg.repair || cfg.yard ? getZoneAt(g.castle, e.x, e.y, 0)
        : getZoneAt(g.castle, e.x, e.y, e.layer);
    const spot = zoneMode ? findZoneGuardSpot(g, zone, e.x, e.y, null, type) : findPostSpot(g, e.x, e.y, e.layer, null, type);
    if (!spot) continue;
    const layer = zone ? zone.layer : e.layer;
    let postId = null;
    if (!zoneMode) {
      const post = { id: nid(g), x: spot.x, y: spot.y, layer, ownerId: 0 };
      g.posts.push(post);
      postId = post.id;
    }
    const d = {
      id: nid(g), type, cfg,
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

/**
 * One more for the player, free, for `life` seconds only (0: for good): `type` gets up at (x, y), and guards the zone of
 * defender `by`. (Null where he couldn't stand, or if that zone has no room.)
 */
export function raiseDefender(g, by, type, x, y, layer, life) {
  const cfg = DEFENDERS[type], zone = g.castle.zones.find((z) => z.id === by.zoneId);
  if (!zone || zone.layer !== layer || g.phase !== 'playing') return null;
  if (layer === 0 ? !isOnCourtyardFloor(g.castle, x, y, 8) : !isOnRampartSurface(g.castle, x, y, g.breached, 5)) return null;
  const spot = findZoneGuardSpot(g, zone, x, y, null, type);
  if (!spot) return null;
  const d = standUp(g, type, { x, y, layer, post: spot, zoneId: zone.id, facing: by.facing || 1, life });
  sfxAt(g, d, 'riseOurs');
  return d;
}

/** ... or wherever he is wanted. */
export function standUp(g, type, { x, y, layer, post, zoneId, facing, life }) {
  const cfg = DEFENDERS[type];
  const d = {
    id: nid(g), type, cfg, x, y, layer,
    postX: post.x, postY: post.y, postLayer: layer, zoneId, zoneTarget: null, zoneTargetKey: null,
    facing, state: 'death', phase: 1, animT: g.rng.next(),
    atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
    hp: cfg.hp, maxHp: cfg.hp, flash: 0, buffed: false, buffRate: 1, deathT: 0, remove: false,
    route: [], routeNavVer: g.nav ? g.nav.version : 0, oilCd: 0,
    targetId: null, onTower: false, rangeMult: 1, postId: null, postOnTower: false,
    lifeT: life, risingT: 0.7, whole: true, risen: true, // (he has got up once already)
  };
  registerDefender(g, d);
  return d;
}

// a mason walks onto its repair spot (within REPAIR_ARRIVE) and works on while jostled up to
// REPAIR_REACH from it. Arriving at the looser reach stopped it on the side it came from: from
// the keep, that is the far side of a south wall, which it then worked from twice as far off
const REPAIR_ARRIVE = 4;
const REPAIR_REACH = 14;

function finishMarch(g, d) {
  // (a route held short of a target out of reach never ends at the target: it stands)
  if (d.route && d.route.target) {
    d.route.push({ x: d.x, y: d.y, layer: d.layer, hold: true });
    tickLocomotion(d, 0, false, 0);
    return;
  }
  if (d.repairRoute) {
    d.repairRoute = false;
    if (d.repairSegId) d.activeRepairId = d.repairSegId;
    d.routeT = 0;
    d.state = 'idle';
    d.attacking = false;
    return;
  }
  const home = homeOf(d);
  d.x = home.x;
  d.y = home.y;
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
  if (!f.ok || (f.vx === 0 && f.vy === 0) || f.dist < 8) {
    if (f.ok) route.splice(0, j); // (straight to the leg's end, not back to a corner of the route)
    return false;
  }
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

export function marchDefender(g, d, dt) {
  const route = d.route;
  if (!route.length) {
    finishMarch(g, d);
    return;
  }

  // cut off from where it is bound: near the closest point to it, it takes a free place to wait at
  const end = route[route.length - 1];
  if (end.hold && !end.free && (end.layer ?? d.layer) === d.layer && dist(d.x, d.y, end.x, end.y) < 80) {
    route[route.length - 1] = { ...freeNear(g, d, end.x, end.y), layer: d.layer, hold: true, free: true };
  }
  const wp = route[0];
  if (d.attacking) endAttack(d); // (who walks is not striking: the others would push him about as one who stands and fights)
  const speed = ((d.cfg && d.cfg.marchSpeed) || 78) * (d.speedMul || 1);

  // held short of a target out of reach: it waits at the nearest point it can get to
  if (route.length === 1 && wp.hold && (wp.layer ?? d.layer) === d.layer && dist(d.x, d.y, wp.x, wp.y) <= 6) {
    if (g.nav && d.routeNavVer !== g.nav.version && route.target) {
      const t = route.target; // the ways have changed: try again for where it means to go
      d.route = findDefenderPath(g, d.x, d.y, d.layer, t.x, t.y, t.layer);
      d.routeNavVer = g.nav.version;
    }
    d.stuckT = 0;
    d.routeT = 0;
    tickLocomotion(d, dt, false, 0);
    return;
  }
  if ((!d.repairRoute || route.target) && d.routeNavVer !== undefined && g.nav && d.routeNavVer !== g.nav.version && !wp.stair) {
    const t = route.target || { ...homeOf(d), layer: d.postLayer };
    d.route = findDefenderPath(g, d.x, d.y, d.layer, t.x, t.y, t.layer);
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
  if (!wp.out && marchByFlow(g, d, speed, dt)) return;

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
  // (out of a corner, a step or two over the stones that hold it there)
  const res = wp.out ? { x: nx, y: ny, layer: d.layer } : resolveDefenderMovement(g.castle, d.x, d.y, d.layer, nx, ny, g.breached);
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
    const end = route.target || route[route.length - 1];
    d.route = findDefenderPath(g, d.x, d.y, d.layer, end.x, end.y, end.layer ?? d.postLayer);
    // the plan assumes the clearance of a cell's centre; a unit wedged off-centre against a
    // corner would replan the same blocked line forever, so it steps to the nearest one first
    const c = wedged && d.route.length && !d.route[0].stair ? cellCentreNear(g, d.x, d.y, d.layer) : null;
    if (c && dist(d.x, d.y, c.x, c.y) > 1) d.route.unshift({ x: c.x, y: c.y, layer: d.layer, out: true });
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
  if (siege && onWallTop(siege)) {
    return cfg.antiSiege ? Math.min(cfg.range, 26) : Math.min(cfg.range, 21);
  }
  // a ram is a long engine: allow for its bulk when measuring to its centre (same level only)
  if (cfg.antiSiege && siege && siege.kind === 'ram' && siege.state === 'attack') {
    return cfg.range + 6 + 12;
  }
  return cfg.range + 6;
}

const SHOOT_BACK_S = 4; // s a bowman remembers who shot him

/** The enemy bowman who is shooting at bowman `d`, if he can be shot from here. */
function shooterAt(g, d, range) {
  if (d._shotBy == null) return null;
  const u = d._shotBy;
  if (g.time - d._shotT > SHOOT_BACK_S || u.state === 'death' || u.remove || u.insideTower
    || dist(d.x, d.y, u.x, u.y) > range + 6 || !isOnBattlefield(u.x, u.y, 4)) { d._shotBy = null; return null; }
  if (g.time - (d._hitT ?? -9) < 1.5) return null; // (one with an enemy at his throat sees to that one)
  return inLineOfFire(g, d.x, d.y, d.layer, u.x, u.y, unitHigh(u)) ? { ref: u, kind: 'unit', x: u.x, y: u.y } : null;
}

/** What a crossbow is for: it doesn't turn from these to an archer. */
const boltWork = (t) => (t.kind === 'siege' ? t.ref.kind === 'ram' || t.ref.kind === 'tower' : HEAVY_INVADERS.has(t.ref.type));

function acquireTarget(g, d, range) {
  const cfg = d.cfg;
  // a bowman under fire shoots back (his aim is free until the arrow leaves: the draw goes on)
  const shooter = cfg.ranged ? shooterAt(g, d, range) : null;
  if (shooter && partOf(d) === 'defender_longbowman') return shooter;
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
    if (inv.insideTower || (inv.cfg.fly && inv.cfg.fly.pass)) return;
    if (inv.layer === 2 ? !isInsideNavBounds(inv.x, inv.y, 0) : !isOnBattlefield(inv.x, inv.y, 4)) return;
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
    if (partOf(d) === 'defender_crossbowman') {
      if (HEAVY_INVADERS.has(inv.type)) bonus += 160;
    } else if (partOf(d) === 'defender_longbowman') {
      if (inv.role === 'archer') bonus += inv.type === 'lily_maiden' ? 125 : inv.type === 'ork_shaman' ? 120 : 95;
      if (inv.role === 'carrier') bonus += 85;
      if (inv.type === 'dwarf_miner' && !inv.kegSet) bonus += 130; // (his keg goes off where he falls: better out there than at the wall)
      if (inv.rite) bonus += 160; // (a Mourner at his lights comes before all but those upon him)
      if (inv.layer === 2) bonus += 95; // (only arrows and bolts reach it up there)
      if (inv.climbing) bonus += 70;
    } else if (partOf(d) === 'defender_halberdier') {
      if (inv.climbing) bonus += 60;
    } else if (partOf(d) === 'defender_shieldbearer') {
      if (inv.climbing) bonus += 60;
    }
    if (cfg.ranged && inv.cfg && inv.cfg.ethereal && (cfg.proj === 'arrow' || cfg.proj === 'gravearrow' || cfg.proj === 'bolt')) {
      bonus -= 140; // (they pass through a Shroud Reaper: anybody else first)
    }
    if (g.hedges.length && cfg.ranged && hedgeBefore(g, d.x, d.y, inv)) bonus -= 140; // (behind a hedge: anybody else first)
    if (cfg.ranged && inv.cfg.grows) bonus -= 260; // (a sapling is for axes)
    if (cfg.ranged && inv.cfg.leads) bonus += 120; // (the White Stag: where it goes, all of them go)
    if (cfg.ranged && inv.seed) bonus += 90; // (an owl that has not dropped its acorn yet)
    if (cfg.ranged && inv.layer === 1 && !inv.climbing) bonus += 84; // (over the top: as pressing as when he was on the ladder)
    if (cfg.ranged && inv._rite) bonus += 130; // (an Embalmer at his rite: there is no undoing it once it is done)
    if (cfg.pierce && cfg.pierce[inv.type]) bonus += 30;
    if (inv.climbing) bonus += 14;
    consider(inv, 'unit', inv.x, inv.y, bonus, null, unitHigh(inv));
  });

  for (const s of cfg.ranged ? g.sieges : struckOnes(g)) {
    if (s.state === 'destroyed' || s.remove || s.earth) continue;
    if (s.kind !== 'chain' && !isOnBattlefield(s.x, s.y, 4)) continue;
    if (cfg.ranged && s.kind === 'ladder') continue; // (nobody shoots a ladder to pieces: they shoot who carries it and who climbs it)
    if (cfg.ranged && s.caged && cageSafe(g, s)) continue; // (their own men are in it)
    const p = siegeStrikePoint(s);
    let customMaxDist = null;
    if (!cfg.ranged) {
      // melee only reaches engines on its own level (no striking a ram from the wall-walk)
      if (p.layer !== d.layer) continue;
      if (onWallTop(s) && s.state !== 'docked') continue;
      if (s.kind === 'ram' && !cfg.antiSiege) continue;
      customMaxDist = siegeMeleeReach(cfg, s);
    }
    let bonus = 0;
    if (partOf(d) === 'defender_crossbowman') {
      if (s.kind === 'tower') bonus += 220;
      else if (s.kind === 'ram') bonus += 210;
    } else if (partOf(d) === 'defender_halberdier') {
      if (s.kind === 'ram') bonus += 130;
      else if (s.kind === 'ladder') bonus += 120;
      else if (s.kind === 'tower') bonus += 110;
    } else if (partOf(d) === 'defender_shieldbearer') {
      if (s.kind === 'ladder' && s.state === 'docked') bonus += 75;
      else if (s.kind === 'tower' && s.state === 'docked') bonus += 55;
    }
    if (cfg.ranged && (s.kind === 'anchor' || s.kind === 'root') && s.state === 'attack') bonus += s.kind === 'root' ? 40 : 110; // (it is at your wall)
    if (cfg.ranged && s.kind === 'wood') bonus += s.state === 'approach' ? 60 : -60; // (before it gets there; after that, those who come out of it)
    if (s.kind === 'chain') bonus += 110;
    if (cfg.pierce && cfg.pierce[s.kind]) bonus += 70;
    if (cfg.antiSiege && (s.kind === 'ladder' || s.kind === 'ram' || s.kind === 'tower')) bonus += 52;
    if (s.kind === 'ladder' && s.state === 'docked' && s.climberIds.length) bonus += 24;
    consider(s, 'siege', p.x, p.y, bonus, customMaxDist, siegeHigh(s, p));
  }
  if (shooter && !(best && boltWork(best))) return shooter;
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

export function defenderStrike(g, d, target, range) {
  const cfg = d.cfg;
  if (cfg.ranged) {
    const shotDist = dist(d.x, d.y, target.x, target.y);
    const shotDmg = cfg.dmg * (d.might || 1) * (cfg.antiEngine && target.kind === 'siege' ? cfg.antiEngine : 1) * rangeDecayMul(cfg, shotDist, range)
      * (g.rules && g.rules.rangedCut && /^(arrow|gravearrow|tombarrow|bolt)$/.test(cfg.proj) ? 1 - g.rules.rangedCut : 1);
    fireProjectile(g, d, { x: target.x, y: target.y, entity: target.ref, kind: target.kind }, cfg.proj, shotDmg, {
      faction: 'defender',
      pierce: cfg.pierce || null, poison: cfg.poison || null, chill: cfg.chill || null, splash: cfg.splash || 0, arc: cfg.arrowArc,
      ownerType: d.type,
      auraBonus: !!d.buffed,
    });
    sfxAt(g, d, cfg.proj === 'bolt' ? 'crossbowSnap' : cfg.proj === 'greenbolt' ? 'shamanZap' : cfg.proj === 'shot' ? 'gunShot' : 'bowTwang');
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
  const mob = mobMul(g, d) * gallopMul(d) * (d.might || 1);
  let dealt = 0;
  for (const v of victims) {
    let dmg = cfg.dmg * mob;
    if (cfg.antiSiege && v.kind === 'siege' && (v.ref.kind === 'ram' || onWallTop(v.ref))) dmg *= cfg.antiSiege;
    if (cfg.flanks && v.kind === 'unit') dmg *= flankMul(d, v.ref);
    const hp = v.ref.hp;
    applyDamage(g, v, dmg, d.type, !!d.buffed);
    dealt += Math.max(0, hp - Math.max(0, v.ref.hp));
    if (v.kind === 'unit') { v.ref._hitBy = d.id; v.ref._hitT = g.time; }
  }
  afterBlow(g, d, victims, dealt, raiseDefender);
  if (cfg.stomp) stomp(g, d, primary.ref);
  const hx = primary.x !== undefined ? primary.x : d.x;
  const hy = primary.y !== undefined ? primary.y : d.y;
  emitBurst(g.fx, hx, hy - 12, { count: 6, kind: 'spark', color: '#ffe6a8', speed: 100, life: 0.28, size: 2 });
  sfxAt(g, d, blowOf(artOf(d.type)), cfg.cleave > 1 || !!cfg.shove);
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

/**
 * Is a mason's work (`key`: a wall, gate or keep) clear of enemies? `near(u, begun)` tells whether
 * enemy u is too near. He sets out once it has been clear for CLEAR_S; from then on (`begun`)
 * only enemies almost upon it turn him back, so one at the edge doesn't send him to and fro.
 */
function workClear(g, key, near) {
  if (g._workClear?.tick !== g.tick) g._workClear = { tick: g.tick, at: {}, lastFoe: g._workClear?.lastFoe || {} };
  const { at, lastFoe } = g._workClear;
  if (at[key] !== undefined) return at[key];
  const begun = g.defenders.some((u) => u.cfg.repair && u.state !== 'death'
    && (u.activeRepairId === key || (u.repairRoute && u.repairSegId === key)));
  const foe = g.invaders.some((u) => u.layer === 0 && u.state !== 'death' && !u.remove && !u.climbing && near(u, begun));
  if (foe) lastFoe[key] = g.time;
  return (at[key] = !foe && (begun || g.time - (lastFoe[key] ?? -99) > CLEAR_S));
}
/** Can a mason work on `seg`? No enemy in or about an open breach (unless the Commander holds it), nor on his side of the wall. */
function safeWork(g, seg) {
  const open = g.breached.has(seg.id) && !holdsGap(g, seg) && !gated(g, seg);
  const p = innerFacePoint(seg), yard = courtSide(g, seg.entryPoint.x, seg.entryPoint.y);
  return workClear(g, seg.id, (u, begun) => {
    // (a south wall's face hangs below it: those at its foot stand further out)
    const pad = !begun ? WORK_CLEAR : seg.approachDir === 'up' ? 24 : 12;
    if (open && inGap(seg, u.x, u.y, pad)) return true;
    return (seg.inner ? courtSide(g, u.x, u.y) === yard : u.inCourt)
      && dist(u.x, u.y, p.x, p.y) < (begun ? WORK_LEAVE : WORK_CLEAR);
  });
}
const safeKeep = (g, k) => workClear(g, g.keeps.length > 1 ? k.id : '__keep__',
  (u, begun) => dist(u.x, u.y, k.def.door.x, k.def.door.y) < (begun ? WORK_LEAVE : WORK_CLEAR));

/** Is keep `k` work for mason `d`: safe, and more than scratched, or begun by him and not whole yet? */
const keepWork = (g, k, d) => !k.fallen && k.hp < k.maxHp * (d && d._repairKeepId === k.id ? 1 : SCRATCHED) && safeKeep(g, k);

/** With no safe work left, a mason waits behind the soldiers at the nearest breach till it clears. */
function readySpot(g, d) {
  const mz = masonZone(g, d);
  let s = null, bd = Infinity;
  for (const o of g.castle.segments) {
    if (!g.breached.has(o.id) || (mz && !mz.segmentIds.includes(o.id))) continue;
    const k = dist(d.x, d.y, o.entryPoint.x, o.entryPoint.y) - (d._guard?.key === o.id ? 80 : 0);
    if (k < bd) { bd = k; s = o; }
  }
  const Z = s && getZoneAt(g.castle, s.entryPoint.x, s.entryPoint.y, 0);
  if (!Z) return (d._guard = null);
  const mine = d._guard?.key === s.id ? d._guard : null;
  if (mine && (g.tick + d.id) % 30) return mine;
  const there = g.defenders.filter((u) => u._guard?.key === s.id && u.state !== 'death' && !u.remove);
  const back = Math.max(GUARD_R, ...there.filter((u) => !u.cfg.repair).map((u) => u._guard.r)) + 26;
  if (mine && mine.r > back - 8 && mine.r < back + 60) return mine;
  return (d._guard = guardSpot(g, Z, { key: s.id, x: s.entryPoint.x, y: s.entryPoint.y }, d, back));
}

/**
 * The wall, gate or breach mason `d` works on next: where masons are most needed, the more broken
 * and the fewer at it the more. He leaves the work he is at (`prevRepairId`) by the soldiers' rule.
 */
function findRepairTarget(g, d, prevRepairId = null) {
  const mz = masonZone(g, d);
  const way = (seg) => rectDist(d.x, d.y, seg);
  const need = (seg) => {
    const n = 1 + countOtherMasonsOn(g, seg.id, d.id); // (together they get little more done than three: consumeRepairStep)
    return needPerMan(g.breached.has(seg.id) ? 5 : 4 * (1 - g.segmentHp[seg.id] / seg.maxHp), n * n);
  };
  let at = null, best = null, most = 0;
  for (const seg of g.castle.segments) {
    if (mz && !mz.segmentIds.includes(seg.id)) continue;
    const whole = g.breached.has(seg.id) ? 0 : g.segmentHp[seg.id] / seg.maxHp;
    if (whole >= (seg.id === prevRepairId ? 1 : SCRATCHED) || !safeWork(g, seg)) continue;
    if (seg.id === prevRepairId) { at = seg; continue; }
    if (whole > 0.9 && countOtherMasonsOn(g, seg.id, d.id)) continue; // (a scratch: one is enough)
    const k = need(seg) / (1.5 + way(seg) / 300);
    if (k > most) { most = k; best = seg; }
  }
  return (at && !(best && needsHimMore(need(best), need(at), way(best))) ? at : best) || findWallToBuildOn(g, d, prevRepairId, mz);
}
/** Nothing is broken: a dwarf builds on all the same. The stretch he has begun, or the nearest to his post, towers last. */
function findWallToBuildOn(g, d, prevId, mz) {
  if (!garrisonOf(g).castle?.better || g.breached.size || anyKeepDamaged(g, d)) return null;
  const may = (s) => canBuildOn(g, s) && (!mz || mz.segmentIds.includes(s.id)) && safeWork(g, s), was = prevId && getSegment(g, prevId);
  if (was && may(was)) return was;
  const home = homeOf(d), way = (s) => rectDist(home.x, home.y, s) + (s.kind === 'tower' ? 2000 : 0);
  let best = null;
  for (const s of g.castle.segments) if (may(s) && !countOtherMasonsOn(g, s.id, d.id) && (!best || way(s) < way(best))) best = s;
  return best;
}

// a little room between a mason and the stone it works on, whichever wall
const MASON_WALL_GAP = 2;

function innerFacePoint(seg, lat = 0, dep = 18) {
  if (seg.corner && !seg.corner.notch) return { ...seg.entryPoint };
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

/**
 * Where masons stand at a stretch with a stair in it (a whole castle's corner, say): round the foot of
 * the stair, first beside the walls; while the stair lies in ruins right up at the rubble, and out of
 * its way again before the new steps go up.
 */
const STEPS_FROM = 0.62; // of a gap's timber: from there on the masons leave them room
const stairDown = (g, seg) => !!seg.takes?.stair && g.breached.has(seg.id) && (g.rebuildProgress?.[seg.id] || 0) < seg.maxHp * BREACH_SHUT * STEPS_FROM;
/** (a corner with no stair in it: the quarter of the yard it opens to) */
function cornerFan({ corner: c }) {
  if (!c || c.notch) return null;
  const mid = Math.atan2(c.n ? 1 : -1, c.w ? 1 : -1);
  return { cx: c.yard.x, cy: c.yard.y, r: 8, a0: mid - Math.PI / 4, a1: mid + Math.PI / 4 };
}
function* roundTheStair(g, seg) {
  const st = seg.takes?.stair && g.castle.plan.stairs.find((s) => s.id === seg.takes.stair), f = st ? st.fan : cornerFan(seg);
  if (!f) return;
  const none = stairDown(g, seg);
  if (none && !seg.corner) return; // (then it is a gap like any other)
  const r = none ? 24 : f.r, mid = (f.a0 + f.a1) / 2;
  for (const dep of [10, 27, 44]) {
    for (let a = (f.a1 - f.a0) / 2; a >= 0; a -= 0.05) for (const s of [1, -1]) yield { x: f.cx + Math.cos(mid + s * a) * (r + dep), y: f.cy + Math.sin(mid + s * a) * (r + dep) };
  }
}

/** Where mason `d` works on `seg`: the free place nearest the middle of its inside; he keeps it while he is at it. */
function repairStandPoint(g, seg, d) {
  const taken = [];
  for (const o of g.defenders) {
    if (o === d || o.state === 'death' || o.remove || o.postLayer !== 0) continue;
    if (o.cfg.ranged) taken.push({ x: o.postX, y: o.postY, r: postGap(g, d, o.type) });
    else if (o._place && o._place.key === seg.id && (o.activeRepairId === seg.id || o.repairSegId === seg.id)) taken.push({ x: o._place.x, y: o._place.y, r: postGap(g, d, o.type) });
  }
  const ok = (p, slack) => isOnCourtyardFloor(g.castle, p.x, p.y, 8) && !taken.some((o) => dist(p.x, p.y, o.x, o.y) < o.r - slack);
  const near = stairDown(g, seg);
  if (d._place && d._place.key === seg.id && d._place.near === near && ok(d._place, 1)) return d._place;
  for (const p of roundTheStair(g, seg)) if (ok(p, 0) && !isOnStair(g.castle, p.x, p.y, 6)) return (d._place = { key: seg.id, x: p.x, y: p.y, near });
  const half = Math.max(12, ((seg.approachDir === 'up' || seg.approachDir === 'down' ? seg.w : seg.h) - 16) / 2);
  for (const dep of [18, 10, 34, 50]) {
    for (let k = 0; k * 5 <= 2 * half; k++) {
      const p = innerFacePoint(seg, (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5, dep);
      if (ok(p, 0)) return (d._place = { key: seg.id, x: p.x, y: p.y, near });
    }
  }
  return innerFacePoint(seg, 0, 10);
}

/** The damaged living hold a mason works on (sticky while it still needs work). */
function masonKeep(g, d) {
  if (d._repairKeepId) {
    const cur = g.keeps.find((k) => k.id === d._repairKeepId);
    if (cur && keepWork(g, cur, d)) return cur;
  }
  let best = null;
  let bestD = Infinity;
  const mz = masonZone(g, d);
  for (const k of g.keeps) {
    if (!keepWork(g, k, d)) continue;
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
    if (!keepWork(g, k, d)) continue;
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
  const repMul = (d.repairMul || 1) * (d.might || 1);
  const effAmt = baseAmt * repMul;
  const rawStep = effAmt * (masonTeamMultiplier(n) / n);
  if (!g.repairBuckets) g.repairBuckets = {};
  let b = g.repairBuckets[bucketKey];
  const buffMul = d.buffed ? (d.buffRate || BUFF_ATK_SPEED) : 1;
  const atkDur = (d.cfg && d.cfg.atkDur) || 1.2;
  const maxRate = (effAmt / atkDur) * 3.0 * buffMul;
  const maxCap = effAmt * 3.0;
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

/** Not a plank of timber left in it: it is a wall again. */
export function madeWhole(g, seg) {
  if (garrisonOf(g).castle?.planks) return; // (an ork's planks are never anything else)
  delete g.patched[seg.id];
  if (seg.takes?.tower) g.castle.towers.find((t) => t.id === seg.takes.tower).timber = false;
}

/**
 * `step` more laid over the gap of `seg`, seen at `np`. `hand`: whoever lays it (a mason's cfg), or null where a living
 * wall grows (js/sim/castleRules.js). True: it is shut, and from here on a weak wall to mend.
 */
export function closeGap(g, seg, step, np, hand) {
  const shut = seg.maxHp * BREACH_SHUT;
  const nextProg = Math.min(shut, (g.rebuildProgress[seg.id] || 0) + step);
  g.rebuildProgress[seg.id] = nextProg;
  if (!hand && nextProg < shut) return false;

  // (our own men walk through an inner gate, and the Commander through any gap: the last plank waits till they are out of it)
  const inWay = (u) => u.state !== 'death' && !u.dead && (u.rubble ? inGap(seg, u.rubble.x1, u.rubble.y1, 6) : u.layer === 0 && inGap(seg, u.x, u.y, 6));
  const him = nextProg >= shut && inWay(g.commander);
  if (him && g.time > (g._asideT || 0)) { g._asideT = g.time + 3; emitPopup(g.fx, g.commander.x, g.commander.y - 40, hand ? 'THE MASONS WAIT FOR YOU' : 'THE WALL WAITS FOR YOU', '#7dd3fc', 12, { priority: true }); }
  if (nextProg < shut || him || askOut(g, seg) || (seg.inner && g.defenders.some(inWay))) return false;

  // shut (enemies are in the gap only if the Commander held it)
  g.rebuildProgress[seg.id] = 0;
  if (g.repairBuckets) delete g.repairBuckets[`${seg.id}:rebuild`];
  g.segmentHp[seg.id] = shut;
  g.patched[seg.id] = hand?.thorns ? { thorns: hand.thorns } : !hand || hand.hedge ? { hedge: hand?.hedge || 0 } : true; // (what grew shut is a hedge too, but grows only while it is left alone)
  g.breached.delete(seg.id);
  layToRest(g, seg);
  if (seg.takes) asItStands(g);
  if (g.castle.whole) joinGaps(g);
  if (g.nav) g.nav.markDirty();
  const held = holdsGap(g, seg);
  driveOut(g, seg);
  emitPopup(g.fx, np.x, np.y - 16, !hand ? 'GROWN SHUT!' : seg.kind === 'gate' ? 'GATE CLOSED!' : 'BREACH CLOSED!', '#7dd3fc', 12.5, { priority: true });
  emitBurst(g.fx, np.x, np.y, { count: 16, kind: 'dust', color: '#d8cdb2', speed: 75, life: 0.75, size: 3.4, gravity: 40 });
  sfxAt(g, np, 'breachClosed');
  if (held) sfxAt(g, np, 'gapShut');
  return true;
}

function doRepair(g, d, seg) {
  const cfg = d.cfg;
  const cur = g.segmentHp[seg.id];
  const np = nearestPointOnRect(d.x, d.y, seg);
  if (g.breached.has(seg.id) || cur <= 0) {
    const step = consumeRepairStep(g, `${seg.id}:rebuild`, cfg.rebuildStep || 55, d, seg.id) * (garrisonOf(g).castle?.close || 1);
    if (step <= 0.05) return;
    g.stats.repairs++;
    if (!closeGap(g, seg, step, np, cfg)) {
      emitBurst(g.fx, np.x, np.y, { count: 6, kind: 'dust', color: '#bae6fd', speed: 52, life: 0.5, size: 2.5, gravity: 55 });
      sfxAt(g, np, 'hammerTap');
      return;
    }
    if (cfg.closeRaise) {
      const cr = cfg.closeRaise;
      let raised = 0;
      for (let i = 0; i < cr.count; i++) {
        const ox = (i === 0 ? -12 : 12);
        if (raiseDefender(g, d, cr.type, d.x + ox, d.y, 0, cr.life) || raiseDefender(g, d, cr.type, d.x, d.y, 0, cr.life)) raised++;
      }
      if (raised) emitPopup(g.fx, d.x, d.y - 28, 'BONE GUARD!', '#8cf0aa', 11);
    }
  } else {
    const before = cur;
    const step = consumeRepairStep(g, `${seg.id}:repair`, cfg.repairAmount, d, seg.id);
    if (step <= 0.05) return;
    buildOn(g, seg, step);
    g.segmentHp[seg.id] = Math.min(seg.maxHp, cur + step);
    if (g.patched[seg.id] === true && g.segmentHp[seg.id] >= seg.maxHp * SCRATCHED) g.segmentHp[seg.id] = seg.maxHp; // (a mason called away now would not come back for the last scratches, and it would stay of planks)
    if (g.segmentHp[seg.id] >= seg.maxHp && g.patched[seg.id]) madeWhole(g, seg);
    else if (g.patched[seg.id]?.thorns && g.segmentHp[seg.id] >= seg.maxHp * SCRATCHED) g.patched[seg.id] = true; // (the last thorns come out)
    const gained = Math.round(g.segmentHp[seg.id] - before);
    if (gained <= 0) return;
    g.stats.repairs++;
    emitBurst(g.fx, np.x, np.y, { count: 5, kind: 'dust', color: '#cfc4a8', speed: 46, life: 0.45, size: 2.4, gravity: 60 });
    sfxAt(g, np, 'hammerTap');
  }
}

/** Oil is tipped off a wall: the thickest press below or before him, or an engine at the wall's foot. */
function findOilCluster(g, d, oilCfg) {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let nearest = null;
  let nearestD = oilCfg.beneathRange;

  g.invaderGrid.forEachInRadius(d.x, d.y, oilCfg.triggerRange, (inv) => {
    if (n >= 6 || inv.insideTower || inv.layer === 2) return;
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
    if (dd <= bestEngD) {
      bestEngD = dd;
      bestEngine = { x: s.x, y: s.y, count: 1 };
    }
  }
  if (bestEngine) return bestEngine;

  if (nearest) return { x: nearest.x, y: nearest.y, count: 1 };
  return null;
}

/** Under an inner gate as it swings shut: he steps on in, to the yard behind it. */
function clearOfGate(g, d, dt) {
  if (d.layer !== 0 || d.attacking || !g.closedGates || !g.closedGates.size) return false;
  const s = g.castle.segments.find((q) => g.closedGates.has(q.id) && pointInRect(d.x, d.y, q, 2));
  if (!s) return false;
  const e = s.entryPoint, across = s.approachDir === 'left' || s.approachDir === 'right', speed = d.cfg.marchSpeed || 78;
  const tx = across ? e.x : clamp(d.x, s.x + 14, s.x + s.w - 14), ty = across ? clamp(d.y, s.y + 14, s.y + s.h - 14) : e.y;
  const dd = dist(d.x, d.y, tx, ty) || 1, step = Math.min(dd, speed * dt);
  d.x += ((tx - d.x) / dd) * step;
  d.y += ((ty - d.y) / dd) * step;
  setFacing(g, d, tx < d.x ? -1 : 1);
  tickLocomotion(d, dt, true, speed);
  return true;
}

export function updateDefender(g, d, dt) {
  d.flash = Math.max(0, d.flash - dt * 4);

  if (d.state === 'death') {
    if ((d.boneT > 0 || d.risingT > 0) && tickBones(g, d, dt)) return;
    d.deathT += dt;
    if (d.hauled && haul(d)) d.remove = true;
    d.phase = clamp(d.deathT / 0.9, 0, 1);
    if (d.deathT > 1.6) d.remove = true;
    return;
  }
  if (d.gate?.dead) { tickWallDead(g, d, dt); return; }
  if (isHost(d.type)) {
    tickGarrisonOrk(g, d, dt);
    tickGarrisonHost(g, d, dt);
    if (d.state === 'death') return;
    if (d.cfg.drive && !(d.route && d.route.length && d.route[0].stair) && driveThrough(g, d, dt)) return;
    if (d.cfg.fly && d.cfg.fly.roosts) { tickOwl(g, d, dt); return; }
    if (d.cfg.gate && tickBirch(g, d, dt)) return;
    if ((d.cfg.climbs && tickDrake(g, d, dt)) || (d.cfg.fly && tickDragon(g, d, dt))) return;
  }
  if (clearOfGate(g, d, dt)) return;

  if (d.route && d.route.length) {
    if (d.repairRoute) {
      if (d.route[0].stair) { marchDefender(g, d, dt); return; } // (off the stair first, then he thinks again)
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
        if (!seg || !safeWork(g, seg) || (!g.breached.has(seg.id) && g.segmentHp[seg.id] >= seg.maxHp && !canBuildOn(g, seg))) {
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
            if (better && better.id !== seg.id) {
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
      } else if (marchingInOwnZone(g, d) || (d.zoneTarget && d.route.target && cutOffYard(g, d))) {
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

  if (cfg.oil && d.layer === 1) { // no oil on level ground: in a yard he has his halberd
    d.oilCd -= dt * (d.buffed ? d.buffRate : 1);
    if (d.oilCd <= 0) {
      const cluster = findOilCluster(g, d, cfg.oil);
      if (cluster) {
        fireProjectile(g, d, { x: cluster.x, y: cluster.y, entity: null, kind: 'ground' }, cfg.oil.kind || 'oil', cfg.oil.dmg, {
          faction: 'defender', splash: cfg.oil.radius, ownerType: d.type, auraBonus: !!d.buffed,
        });
        d.oilCd = cfg.oil.cd;
        sfxAt(g, d, cfg.oil.kind === 'powder' ? 'kegFuse' : 'oilHiss');
      } else {
        d.oilCd = 0.35;
      }
    }
  }

  if (cfg.repair) {
    const prevRepairId = d.activeRepairId || (d.repairRoute ? d.repairSegId : null);
    const seg = findRepairTarget(g, d, prevRepairId);
    if (seg) {
      d._guard = null;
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
      d._workT = g.time;
      d._workId = seg.id;
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) doRepair(g, d, seg);
      return;
    }
    const repKeep = cfg.keepRepairAmount ? masonKeep(g, d) : null;
    d.activeRepairId = null; // (only now: whether work is clear depends on whether he is at it)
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
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) {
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
            sfxAt(g, kd, 'hammerTap');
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
    // (a mason leaves the fight to the soldiers while he can walk away from it)
    const ready = cfg.repair ? readySpot(g, d) : null;
    const { x: hx, y: hy } = homeOf(d);
    const away = ready && dist(d.x, d.y, hx, hy) > 14 && g.time - (d._hitT ?? -9) > 1;
    if (cfg.bless && tickBlessing(g, d, dt)) return;
    const target = away || cfg.bless ? null : acquireTarget(g, d, range);
    d.targetId = target ? target.ref.id : null;

    if (target) {
      if (target.x < d.x - 2) setFacing(g, d, -1);
      else if (target.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, target, range);
      return;
    }

    // (a mason stays at a wall just mended a while: the next blow would call him straight back)
    const stays = cfg.repair && g.time - (d._workT ?? -99) < MASON_STAYS && safeWork(g, getSegment(g, d._workId));
    if (!stays && (dist(d.x, d.y, hx, hy) > (ready ? 10 : 6) || d.layer !== d.postLayer)) {
      d.repairRoute = false;
      d.repairWalk = false;
      d.route = findDefenderPath(g, d.x, d.y, d.layer, hx, hy, d.postLayer);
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
    d._foughtT = g.time;
    const pt = zt.isSiege ? siegeStrikePoint(zt.ref) : { x: zt.ref.x, y: zt.ref.y, layer: zt.ref.layer };
    const strikeLimit = zt.kind === 'guard' ? -1 : zt.isSiege ? siegeMeleeReach(cfg, zt.ref) : unitReach(g, d, zt.ref, range + 6);
    const dd = dist(d.x, d.y, pt.x, pt.y);

    if (dd <= strikeLimit + (zt.kind === 'guard' ? 0 : holdOf(d))) {
      const strikeTarget = { ref: zt.ref, kind: zt.kind, x: pt.x, y: pt.y };
      d._combatTargetPt = { x: pt.x, y: pt.y, maxR: strikeLimit };
      d.targetId = zt.ref.id;
      if (pt.x < d.x - 2) setFacing(g, d, -1);
      else if (pt.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, strikeTarget, range);
      return;
    }

    const oppRange = (zt.uncovered ? Math.min(range, 22) : range) + holdOf(d);
    const opp = cfg.flanks && zt.kind === 'unit' && !d._held ? null : acquireTarget(g, d, oppRange); // (a Fox Rider stops for nobody on its way round)
    if (opp && (opp.kind !== 'siege' || dist(d.x, d.y, opp.x, opp.y) <= siegeMeleeReach(cfg, opp.ref))) {
      d._combatTargetPt = { x: opp.x, y: opp.y, maxR: opp.kind === 'siege' ? siegeMeleeReach(cfg, opp.ref) : (range + 6) };
      d.targetId = opp.ref.id;
      if (opp.x < d.x - 2) setFacing(g, d, -1);
      else if (opp.x > d.x + 2) setFacing(g, d, 1);
      beginAttack(d);
      if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, opp, range);
      return;
    }

    const stopDist = zt.kind === 'guard' ? (d.state === 'walk' ? 3 : 10) : zt.isSiege
      ? (onWallTop(zt.ref) ? (cfg.antiSiege ? 15 : 11) : Math.max(10, d.cfg.range - 6))
      : Math.max(8, d.cfg.range - POST_LEASH.stopMelee);

    // he closes with his foe by whichever side of it is open, or closes up behind the friends
    // already there
    const foe = zt.kind === 'unit' && zt.ref.layer === d.layer ? zt.ref : null;

    // in a line that is giving ground he holds where he is driven to and lets them come, rather
    // than stepping forward to be shoved back again
    const yields = zt.kind === 'unit' && g.time - (d._yieldT ?? -9) < YIELD;
    if (!yields && (foe || dd > stopDist) && zone) {
      const routeAim = () => {
        let zp = null;
        if (zt.crossSeam && zone.layer === 1) {
          g.nav.ensureBuilt(g);
          zp = hasGridLOS(g.nav.defL1, d.x, d.y, pt.x, pt.y)
            ? [{ x: pt.x, y: pt.y }]
            : findGridPath(g.nav.defL1, d.x, d.y, pt.x, pt.y);
        } else {
          zp = findInZonePath(g, zone, d.x, d.y, pt.x, pt.y);
        }
        // a first waypoint right beside it is only the centre of a nearby open cell: aiming
        // at it while a neighbour's spacing pushes back made units rock on a cell edge
        if (zp && zp.length > 1 && dist(d.x, d.y, zp[0].x, zp[0].y) < 12) zp = zp.slice(1);
        const aimX = zp && zp.length ? zp[0].x : pt.x;
        const aimY = zp && zp.length ? zp[0].y : pt.y;
        const ad = dist(d.x, d.y, aimX, aimY);
        return ad > 0.5 ? { x: (aimX - d.x) / ad, y: (aimY - d.y) / ad, ad } : null;
      };
      // down the courtyard's / wall-walk's shared flow field, which doesn't flip between two
      // routes as the unit crosses a nav cell's edge (it rocked in place); the field saying
      // "here" means here (falling back to the coarse route then, which still aimed at the
      // spot's exact point, stepped the soldier off and the field stepped it back, every
      // tick: walking in place)
      const way = foe && wayToFoe(g, d, foe, ringRadius(d, foe), surfaceOf(d), zt.crossSeam ? '' : zone.id,
        zt.crossSeam ? null : (x, y) => !isPointInZone(g.castle, zone, x, y, 12));
      const f = way ? { ok: true, vx: way.x, vy: way.y, dist: dd } : flowToward(g, d, pt.x, pt.y);
      let aim = f.ok && (f.vx !== 0 || f.vy !== 0) ? { x: f.vx, y: f.vy, ad: f.dist, flow: true } : null;
      if (!f.ok) aim = routeAim();

      if (aim) {
        const ad = aim.ad;
        const hx = aim.x;
        const hy = aim.y;
        const speed = (cfg.chaseSpeed || 76) * (d.speedMul || 1);
        const remD = foe ? dd : dd - stopDist;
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
        if (!movedRes && Math.abs(hx) > 0.2) movedRes = tryStep(Math.sign(hx), 0);
        if (!movedRes && Math.abs(hy) > 0.2) movedRes = tryStep(0, Math.sign(hy));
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
    const opp = acquireTarget(g, d, range + holdOf(d));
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

  // the Giant plucks climbers off the wall beside him while he has nobody in the yard
  const up = cfg.reachUp && !(ztAlive && zt.kind === 'unit') ? upOnTheWall(g, d) : null;
  if (up) {
    d.targetId = up.ref.id;
    setFacing(g, d, up.x < d.x ? -1 : 1);
    beginAttack(d);
    if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, up, range);
    return;
  }

  d.targetId = null;
  d._combatTargetPt = null;
  // "home" is a small area, not a point: the crowd-spacing pass may nudge an idle
  // soldier a few steps off its post without it marching straight back
  if (!ztAlive && g.time - (d._foughtT ?? -99) > LINGER && (dist(d.x, d.y, d.postX, d.postY) > HOME_RADIUS || d.layer !== d.postLayer)) {
    if (d.layer === 1 && d.postLayer === 1 && zone && !findInZonePath(g, zone, d.x, d.y, d.postX, d.postY)) {
      // Wall is split by a breach between current spot and old guard spot: adopt a local intact post
      const p = newPostNear(g, d.x, d.y, d.layer, zone, d.type) || d;
      d.postX = p.x;
      d.postY = p.y;
    } else {
      d.repairRoute = false;
      d.repairWalk = false;
      d.route = findDefenderPath(g, d.x, d.y, d.layer, d.postX, d.postY, d.postLayer);
      d.routeNavVer = g.nav ? g.nav.version : 0;
      marchDefender(g, d, dt);
      return;
    }
  }

  if (ztAlive && zt.kind === 'guard' && Math.abs(zt.lookX - d.x) > 6) setFacing(g, d, zt.lookX < d.x ? -1 : 1);
  endAttack(d);
  tickLocomotion(d, dt, false, 0);
}
