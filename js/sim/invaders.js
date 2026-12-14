// js/sim/invaders.js
// Invader spawning, wall-occluded archer AI with 15s inactivity ascent,
// Shieldbearer aggro pull, rampart battlement sweeping, and ladder/tower climbing.

import { WORLD_W, WORLD_H, isInOuterFootprint, isInCourtyardArea } from '../castles.js';
import { UNIT_TYPES } from '../unitArt.js';
import { ORK_UNIT_TYPES } from '../orkArt.js';
import { INVADERS, KEEP_ASSAULT, ARCHER_IDLE_ASCENT, SIEGE, INVADER_SPEED_MUL, bodyRadius, crowdTraits } from '../config.js';
import { clamp, dist, rectDist, nearestPointOnRect, pointInRectPad, dirVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import {
  nid, sfx, getSegment, getSlot, getSiege, getRoad, resolveRoad,
  registerInvader, setFacing,
} from './state.js';
import {
  inCourtyard, isInBreachGap, isOnBattlefield, isInsideNavBounds,
  invaderSolidAt, invaderToward, invaderSteer,
  layer1Walkable, layer1Toward, layer1Steer, invaderNavigateTo,
  nearestStairTop, stepDescent, wallStandPoint, hackSpotFor, nearestSegmentTo,
  wallFaceDist, wallStrikePoint,
} from './movement.js';
import {
  hasGridLOS, findGridPath, sampleFlow, getKeepFlow, getStairFlow, getSegmentFlow,
} from './nav.js';
import {
  beginAttack, endAttack, tickAttack, tickLocomotion,
  fireProjectile, applyDamage, damageSegment, damageKeep,
} from './combat.js';
import {
  isOrk, initOrkFields, updateOrkTraits, orkDamageMul, orkMeleeExtras,
  giantRampartTarget, orkMeleeRange,
} from './orks.js';
import { isFlickerFix } from '../flickerFix.js';
import { isWideGateAssault } from '../gateAssault.js';

export function hitPhaseOf(type) {
  const m = UNIT_TYPES[type] || ORK_UNIT_TYPES[type];
  return m ? m.hitPhase : 0.5;
}

/** Lands a melee blow from an invader on a unit target (mob courage, cleave, stomp). */
function invaderStrikeUnit(g, inv, target) {
  const heavy = inv.type === 'invader_knight' || inv.type === 'ork_black' || inv.type === 'ork_troll' || inv.type === 'ork_giant' || inv.type === 'ork_boyz';
  let dmg = inv.dmg * (isOrk(inv) ? orkDamageMul(g, inv) : 1);
  // wolf riders: the first bite after a run is a pounce
  if (inv.cfg.pounce) {
    if ((inv._runDist || 0) >= inv.cfg.pounce.dist) {
      dmg *= inv.cfg.pounce.mul;
    }
    inv._runDist = 0;
  }
  emitBurst(g.fx, target.x, target.y - 12, { count: 5, kind: 'spark', color: '#ffd9a0', speed: 90, life: 0.25, size: 1.8 });
  sfx(g, inv.type === 'ork_giant' || inv.type === 'ork_troll' ? 'orkSmash' : 'clang', heavy);
  applyDamage(g, target, dmg, inv.type);
  if (isOrk(inv)) orkMeleeExtras(g, inv, target, dmg);
}

export function spawnInvader(g, type, roadId, role = 'assault') {
  const road = resolveRoad(g, roadId);
  const cfg = INVADERS[type];
  if (!cfg || !road) return null;

  if (!g._roadSpawnSeq) g._roadSpawnSeq = {};
  const seq = g._roadSpawnSeq[road.id] || 0;
  g._roadSpawnSeq[road.id] = seq + 1;

  const wps = road.waypoints;
  const wp0 = wps[0] || road.spawnPt;
  const wp1 = wps[1] || wps[0] || road.spawnPt;
  const edx0 = wp1.x - wp0.x;
  const edy0 = wp1.y - wp0.y;
  const edLen = Math.hypot(edx0, edy0) || 1;
  const ex = edx0 / edLen;
  const ey = edy0 / edLen;
  const epx = -ey;
  const epy = ex;

  const lanes = [0, -1, 1, -1.6, 1.6];
  const laneOffset = lanes[seq % lanes.length] * 10;
  const backJit = g.rng.next() * 14;
  let sx = road.spawnPt.x - ex * backJit + epx * laneOffset;
  let sy = road.spawnPt.y - ey * backJit + epy * laneOffset;
  if (invaderSolidAt(g, sx, sy)) {
    sx = road.spawnPt.x;
    sy = road.spawnPt.y;
  }

  const id = nid(g);
  const maxHp = Math.round(cfg.hp * g.diff.hpMul);
  const inv = {
    id, type, cfg,
    x: sx, y: sy,
    layer: 0,
    facing: 1, state: 'walk', phase: 0, animT: g.rng.next(),
    atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
    hp: maxHp, maxHp,
    dmg: cfg.dmg * g.diff.dmgMul,
    speed: cfg.speed * INVADER_SPEED_MUL,
    flash: 0, buffed: false, buffRate: 1,
    deathT: 0, remove: false,
    role,
    roadId: road.id,
    segId: road.targetSegment,
    ladderId: null, towerId: null, ramId: null,
    climbing: false, climbT: 0,
    inCourt: false, onRampart: false,
    entered: isInsideNavBounds(sx, sy, 16),
    laneOffset,
    wpIdx: 0,
    holdX: 0, holdY: 0,
    idleShootT: 0,
    keepRoll: g.rng.next(),
    rampartRoll: (((id * 2654435761) >>> 0) % 1000) / 1000,
    _aimTarget: null,
    _meleeAnchor: null,
  };

  const last = wps[wps.length - 1];
  const prev = wps[Math.max(0, wps.length - 2)];
  const dx = prev.x - last.x;
  const dy = prev.y - last.y;
  const dd = Math.hypot(dx, dy) || 1;
  const ux = dx / dd;
  const uy = dy / dd;
  const px = -uy;
  const py = ux;

  if (!g._roadArcherSeq) g._roadArcherSeq = {};
  const aSeq = role === 'archer' ? (g._roadArcherSeq[road.id] || 0) : seq;
  if (role === 'archer') g._roadArcherSeq[road.id] = aSeq + 1;

  const cols = [0, -1, 1, -2, 2];
  const col = cols[aSeq % cols.length];
  const rank = Math.floor(aSeq / cols.length) % 2;
  const holdDist = 88 + rank * 26;

  let chosenHx = clamp(last.x + ux * holdDist, 48, WORLD_W - 48);
  let chosenHy = clamp(last.y + uy * holdDist, 60, WORLD_H - 60);
  for (const scl of [1, 0.65, -0.65, 0.3, 0]) {
    const cx = clamp(last.x + ux * holdDist + px * col * 26 * scl, 48, WORLD_W - 48);
    const cy = clamp(last.y + uy * holdDist + py * col * 26 * scl, 60, WORLD_H - 60);
    if (!invaderSolidAt(g, cx, cy) && !inCourtyard(g, cx, cy)) {
      chosenHx = cx;
      chosenHy = cy;
      break;
    }
  }
  inv.holdX = chosenHx;
  inv.holdY = chosenHy;

  inv.facing = Math.abs(last.x - sx) > 6 ? (sx < last.x ? 1 : -1) : (ex >= 0 ? 1 : -1);
  if (cfg.faction === 'ork') initOrkFields(g, inv);
  registerInvader(g, inv);
  return inv;
}

function hasDirectGroundLOS(g, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return !invaderSolidAt(g, x2, y2);
  const steps = Math.max(2, Math.ceil(len / 10));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    if (invaderSolidAt(g, px, py) || !isOnBattlefield(px, py, 6)) return false;
  }
  return true;
}

function l1PathDist(g, sx, sy, tx, ty, maxWalk = 420) {
  const straight = dist(sx, sy, tx, ty);
  if (straight > maxWalk) return Infinity;
  g.nav.ensureBuilt(g);
  if (hasGridLOS(g.nav.invL1, sx, sy, tx, ty)) return straight;
  const path = findGridPath(g.nav.invL1, sx, sy, tx, ty);
  if (!path || !path.length) return Infinity;
  let total = 0;
  let px = sx;
  let py = sy;
  for (let i = 0; i < path.length; i++) {
    total += dist(px, py, path[i].x, path[i].y);
    px = path[i].x;
    py = path[i].y;
    if (total > maxWalk) return Infinity;
  }
  return total;
}

function findInvaderMeleeTarget(g, inv, maxD = 140) {
  const rampartRaid = inv.layer === 1 && (inv.rampartRaidUntil || 0) > g.time;
  const searchR = inv.layer === 1 ? Math.max(maxD, rampartRaid ? 380 : 180) : maxD;
  const keepRush = invaderIsKeepRush(g, inv);
  let best = null;
  let bestScore = Infinity;
  const invInside = inCourtyard(g, inv.x, inv.y);
  const invInBreach = inv.layer === 0 && isInBreachGap(g, inv.x, inv.y, 4);
  const maxL1Walk = rampartRaid ? 420 : 240;
  const resolveL1Dist = (tx, ty, dd) => {
    if (inv.layer !== 1) return dd;
    if (dd <= inv.cfg.range + 6 || (g.breached.size === 0 && dd <= 180)) return dd;
    return l1PathDist(g, inv.x, inv.y, tx, ty, maxL1Walk);
  };

  // Attack slots: a defender only has room for so many attackers around it;
  // once those slots are taken, the rest look for another defender.
  const focus = meleeFocusCounts(g);
  const slotPenalty = (ref) => {
    let n = focus.get(ref.id) || 0;
    if (inv._meleeTargetId === ref.id) n = Math.max(0, n - 1);
    return n >= meleeSlots(ref, inv) ? 160 : n * 6;
  };

  g.defenderGrid.forEachInRadius(inv.x, inv.y, searchR, (d) => {
    if (d.layer !== inv.layer) return;
    if (inv.layer === 0 && !invInBreach && inCourtyard(g, d.x, d.y) !== invInside) return;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    const effD = resolveL1Dist(d.x, d.y, dd);
    if (!Number.isFinite(effD)) return;
    // Shieldbearers pull nearby melee aggro so they reliably hold choke points.
    const aggroBonus = (!keepRush && d.type === 'defender_shieldbearer' && effD <= 75) ? 42 : 0;
    const sticky = d.id === inv._meleeTargetId ? 26 : 0;
    const score = effD - aggroBonus - sticky + slotPenalty(d);
    if (score < bestScore) { bestScore = score; best = { ref: d, kind: 'unit', x: d.x, y: d.y }; }
  });

  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && (inv.layer === 1 || invInBreach || inCourtyard(g, c.x, c.y) === invInside)) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd <= searchR) {
      const effD = resolveL1Dist(c.x, c.y, dd);
      if (Number.isFinite(effD)) {
        const sticky = c.id === inv._meleeTargetId ? 26 : 0;
        const score = effD - sticky + slotPenalty(c);
        if (score < bestScore) {
          bestScore = score;
          best = { ref: c, kind: 'unit', x: c.x, y: c.y };
        }
      }
    }
  }
  if (best && inv._meleeTargetId != null && best.ref.id !== inv._meleeTargetId && g.time < (inv._meleeLockUntil || 0)) {
    const lockedRef = (!c.dead && c.id === inv._meleeTargetId)
      ? c
      : g.defenders.find((d) => d.id === inv._meleeTargetId && d.state !== 'death' && !d.remove);
    const lockedD = lockedRef ? dist(inv.x, inv.y, lockedRef.x, lockedRef.y) : Infinity;
    const bestInMelee = dist(inv.x, inv.y, best.x, best.y) <= inv.cfg.range;
    if (lockedRef && lockedRef.layer === inv.layer
        && (inv.layer === 1 || invInBreach || inCourtyard(g, lockedRef.x, lockedRef.y) === invInside)
        && lockedD <= searchR + 24
        && Number.isFinite(resolveL1Dist(lockedRef.x, lockedRef.y, lockedD))
        && !(lockedD > inv.cfg.range && bestInMelee)) {
      best = { ref: lockedRef, kind: 'unit', x: lockedRef.x, y: lockedRef.y };
    }
  }
  if (best && best.ref.id !== inv._meleeTargetId) {
    inv._meleeLockUntil = g.time + 1.15;
  }
  inv._meleeTargetId = best ? best.ref.id : null;
  return best;
}

// Breach admission: how many melee attackers a breach gap holds before the
// rest wait outside its mouth (about two loose ranks across the gap).
function breachGapLoad(g) {
  if (g._gapLoadT === g.time) return g._gapLoad;
  const tr = crowdTraits();
  const laneOf = (u) => 2 * bodyRadius(u) * tr.tight.space * tr.breach + 4;
  const lane = 2 * 8 * tr.tight.space * tr.breach + 4;
  const load = [];
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (!seg) continue;
    const horiz = seg.approachDir === 'up' || seg.approachDir === 'down';
    const lateral = horiz ? seg.w : seg.h;
    const depth = horiz ? seg.h : seg.w;
    // measured in body widths, so a troll fills the gap faster than a goblin
    const cap = Math.max(lane * 3, lateral) * Math.max(1, Math.floor(depth / lane) - 1);
    let n = 0;
    for (const a of g.invaders) {
      if (a.role === 'archer' || a.state === 'death' || a.remove || a.layer !== 0) continue;
      if (pointInRectPad(a.x, a.y, seg, 4)) n += laneOf(a);
    }
    load.push({ seg, n, cap });
  }
  g._gapLoad = load;
  g._gapLoadT = g.time;
  return load;
}

/** Hold outside a full breach gap instead of cramming in. True while waiting. */
function holdAtFullBreach(g, inv, dt, faceX) {
  if (inv.layer !== 0 || inv.inCourt || g.breached.size === 0 || isInBreachGap(g, inv.x, inv.y, 4)) return false;
  const gap = breachGapLoad(g).find((b) => rectDist(inv.x, inv.y, b.seg) <= 50);
  if (!gap || gap.n < gap.cap) return false;
  inv.dbg = 'breach-wait';
  inv.breachWait = true;
  endAttack(inv);
  if (faceX < inv.x - 2) setFacing(g, inv, -1);
  else if (faceX > inv.x + 2) setFacing(g, inv, 1);
  tickLocomotion(inv, dt, false, 0);
  return true;
}

// How many attackers of this size fit around a defender.
function meleeSlots(ref, inv) {
  const ra = bodyRadius(inv);
  return Math.max(3, Math.min(8, Math.floor((Math.PI * 2 * (bodyRadius(ref) + ra + 4)) / (ra * 2 + 3))));
}

function meleeFocusCounts(g) {
  if (g._meleeFocusT === g.time && g._meleeFocus) return g._meleeFocus;
  const m = new Map();
  for (const a of g.invaders) {
    if (a.role === 'archer' || a.remove || a.state === 'death' || a._meleeTargetId == null) continue;
    m.set(a._meleeTargetId, (m.get(a._meleeTargetId) || 0) + 1);
  }
  g._meleeFocus = m;
  g._meleeFocusT = g.time;
  return m;
}

function activeMeleeFocusCounts(g) {
  if (g._activeFocusT === g.time && g._activeFocus) return g._activeFocus;
  const m = new Map();
  for (const a of g.invaders) {
    if (a.role === 'archer' || a.remove || a.state === 'death' || a._meleeTargetId == null || a.crowdWait) continue;
    m.set(a._meleeTargetId, (m.get(a._meleeTargetId) || 0) + 1);
  }
  g._activeFocus = m;
  g._activeFocusT = g.time;
  return m;
}

function invaderIsKeepRush(g, inv) {
  if (inv.layer !== 0 || !inCourtyard(g, inv.x, inv.y)) return false;
  if ((g.insideCount || 0) < KEEP_ASSAULT.minInside) return false;
  return (inv.keepRoll || 0) < KEEP_ASSAULT.keepPct;
}

function findClimbableAscent(g, inv, seg, radius = 180) {
  if (inv.cfg && inv.cfg.noClimb) return null;
  let best = null;
  let bestScore = Infinity;
  for (const s of g.sieges) {
    if (s.remove || s.state === 'destroyed') continue;
    const isLadder = s.kind === 'ladder' && s.state === 'docked';
    const isBridge = s.kind === 'tower' && s.state === 'docked' && s.phase >= 1 && s.squadLeft <= 0;
    if (!isLadder && !isBridge) continue;
    const slot = getSlot(g, s.slotId);
    if (!slot) continue;
    const dd = dist(inv.x, inv.y, slot.groundPt.x, slot.groundPt.y);
    if (dd > radius) continue;
    const score = dd - (seg && s.segId === seg.id ? 90 : 0) - (isBridge ? 20 : 0);
    if (score < bestScore) { bestScore = score; best = s; }
  }
  return best;
}

export function startClimb(g, inv, ladder) {
  inv.climbing = true;
  inv.climbT = 0;
  inv.waitClimb = false;
  inv.ladderId = ladder.id;
  inv.insideTower = ladder.kind === 'tower';
  inv.attacking = false;
  ladder.climberIds.push(inv.id);
}

function ladderQueueSpot(g, ladder, inv) {
  const slot = getSlot(g, ladder.slotId);
  const gp = slot ? slot.groundPt : { x: ladder.x, y: ladder.y };
  const dv = dirVec(slot ? slot.approachDir : ladder.dir);
  const baseAng = Math.atan2(-dv.y, -dv.x);
  const angles = [-1.05, -0.52, 0, 0.52, 1.05];
  const ang = baseAng + angles[inv.id % angles.length];
  const rad = 18 + (Math.floor(inv.id / angles.length) % 2) * 10;
  const qx = gp.x + Math.cos(ang) * rad;
  const qy = gp.y + Math.sin(ang) * rad;
  if (!invaderSolidAt(g, qx, qy) && isOnBattlefield(qx, qy, 8)) return { x: qx, y: qy };
  return gp;
}

function joinOrQueueLadder(g, inv, ladder, dt) {
  const slot = getSlot(g, ladder.slotId);
  const gp = slot ? slot.groundPt : { x: ladder.x, y: ladder.y };
  if (dist(inv.x, inv.y, gp.x, gp.y) >= 30) return false;
  const cap = ladder.kind === 'tower' ? (SIEGE.tower.capacity || 3) : (ladder.capacity || 2);
  if (ladder.climberIds.length < cap) {
    startClimb(g, inv, ladder);
    return true;
  }
  inv.dbg = 'ladder-queue';
  inv.ladderId = ladder.id;
  inv.waitClimb = true;
  endAttack(inv);
  tickLocomotion(inv, dt, false, 0);
  return true;
}

function keepGoal(g, inv) {
  const k = g.castle.keep;
  const sideSlot = inv.id % 5;
  let sx;
  let sy;
  if (sideSlot >= 3 && Math.hypot(inv.x - (k.x + k.w * 0.5), inv.y - (k.y + k.h * 0.5)) > k.w * 0.5 + 32) {
    // Spread some attackers around the East/West Keep flanks so they surround instead of piling on one edge.
    const east = inv.id % 2 === 1;
    sx = east ? k.x + k.w : k.x;
    sy = clamp(k.y + k.h * 0.5 + ((inv.id % 3) - 1) * 18, k.y + 10, k.y + k.h - 10);
  } else {
    const np = nearestPointOnRect(inv.x, inv.y, k);
    const spread = ((inv.id % 7) - 3) * 15;
    sx = np.x;
    sy = np.y;
    if (Math.abs(np.x - k.x) < 1 || Math.abs(np.x - (k.x + k.w)) < 1) {
      sy = clamp(np.y + spread, k.y + 8, k.y + k.h - 8);
    } else {
      sx = clamp(np.x + spread, k.x + 8, k.x + k.w - 8);
    }
  }
  const dx = inv.x - sx;
  const dy = inv.y - sy;
  const d = Math.hypot(dx, dy) || 1;
  return { x: sx + (dx / d) * (inv.cfg.range * 0.55), y: sy + (dy / d) * (inv.cfg.range * 0.55) };
}

function findHuntTarget(g, inv) {
  const side = inCourtyard(g, inv.x, inv.y);
  const inBreach = inv.layer === 0 && isInBreachGap(g, inv.x, inv.y, 4);
  let best = null;
  let bestScore = Infinity;
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    if (d.layer !== inv.layer) continue;
    if (!inBreach && inCourtyard(g, d.x, d.y) !== side) continue;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (dd < bestScore) { bestScore = dd; best = d; }
  }
  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && (inBreach || inCourtyard(g, c.x, c.y) === side)) {
    const dd = dist(inv.x, inv.y, c.x, c.y) - 50;
    if (dd < bestScore) { bestScore = dd; best = c; }
  }
  return best;
}

function countActiveRampartRaiders(g) {
  if (g._rampartRaidT === g.time) return g._rampartRaidCount || 0;
  let n = 0;
  for (const u of g.invaders) {
    if (u.remove || u.state === 'death') continue;
    if (u.stairAssaultId || (u.descending && u.descending.dir === 'up') || (u.layer === 1 && (u.rampartRaidUntil || 0) > g.time)) n++;
  }
  g._rampartRaidT = g.time;
  g._rampartRaidCount = n;
  return n;
}

function pickCourtyardAscentStair(g, inv) {
  if (inv.layer !== 0 || !inv.inCourt || inv.routing || inv.cfg.noClimb || inv.cfg.sapper
      || inv.role === 'archer' || invaderIsKeepRush(g, inv) || g.time < (inv.rampartClearCd || 0)) {
    inv.stairAssaultId = null;
    return null;
  }

  const l1Targets = [];
  for (const d of g.defenders) {
    if (d.state !== 'death' && !d.remove && d.layer === 1) l1Targets.push(d);
  }
  const c = g.commander;
  if (!c.dead && c.layer === 1) l1Targets.push(c);
  if (!l1Targets.length) {
    inv.stairAssaultId = null;
    return null;
  }

  let hasCourtDef = !c.dead && c.layer === 0 && inCourtyard(g, c.x, c.y);
  if (!hasCourtDef) {
    for (const d of g.defenders) {
      if (d.state !== 'death' && !d.remove && d.layer === 0 && inCourtyard(g, d.x, d.y)) {
        hasCourtDef = true;
        break;
      }
    }
  }

  if (!inv.stairAssaultId) {
    const share = hasCourtDef ? 0.30 : 0.45;
    if ((inv.rampartRoll ?? 1) >= share) return null;
    const cap = Math.min(10, Math.max(2, l1Targets.length * 2));
    if (countActiveRampartRaiders(g) >= cap) return null;
  }

  g.nav.ensureBuilt(g);
  const evalStair = (s) => {
    if (!layer1Walkable(g, s.topPt.x, s.topPt.y) || invaderSolidAt(g, s.botPt.x, s.botPt.y)) return Infinity;
    let bestTgtScore = Infinity;
    for (const t of l1Targets) {
      const td = l1PathDist(g, s.topPt.x, s.topPt.y, t.x, t.y, 420);
      if (!Number.isFinite(td)) continue;
      const rangedBonus = (t.cfg && t.cfg.ranged) ? 45 : 0;
      const ts = td * 0.6 - rangedBonus;
      if (ts < bestTgtScore) bestTgtScore = ts;
    }
    if (bestTgtScore === Infinity) return Infinity;
    return dist(inv.x, inv.y, s.botPt.x, s.botPt.y) + bestTgtScore;
  };

  if (inv.stairAssaultId) {
    const cur = g.castle.stairs.find((s) => s.id === inv.stairAssaultId);
    if (cur && evalStair(cur) < Infinity) return cur;
  }

  let best = null;
  let bestScore = Infinity;
  for (const s of g.castle.stairs) {
    const sc = evalStair(s);
    if (sc < bestScore) { bestScore = sc; best = s; }
  }
  inv.stairAssaultId = best ? best.id : null;
  return best;
}

function invaderGoal(g, inv) {
  if (invaderIsKeepRush(g, inv) || (inv.chaseCd || 0) > 0) {
    inv.stairAssaultId = null;
    return Object.assign(keepGoal(g, inv), { keep: true });
  }
  const climbStair = pickCourtyardAscentStair(g, inv);
  if (climbStair) return { x: climbStair.botPt.x, y: climbStair.botPt.y, keep: false, climbStair };
  const hunt = findHuntTarget(g, inv);
  if (hunt) return { x: hunt.x, y: hunt.y, keep: false };
  return Object.assign(keepGoal(g, inv), { keep: true });
}

function nearAnyBreach(g, x, y) {
  for (const id of g.breached) {
    const seg = getSegment(g, id);
    if (seg && pointInRectPad(x, y, seg, 22)) return true;
  }
  return false;
}

/**
 * Outside Layer-0 enemy archers cannot fire straight through intact curtain walls
 * or the Keep. They can shoot exposed Layer-1 rampart/tower defenders, or shoot
 * into the courtyard only through an open breached gap.
 */
function archerCanShootTarget(g, inv, target) {
  if (inv.layer === 1 || inv.inCourt) return true;
  if (target.layer === 1) return true;

  const c = g.castle;
  const k = c.keep;
  const steps = 16;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = inv.x + (target.x - inv.x) * t;
    const py = inv.y + (target.y - inv.y) * t;

    if (px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h) return false;

    const inOuter = isInOuterFootprint(c, px, py, 0);
    const inCourt = isInCourtyardArea(c, px, py, 0);
    if (inOuter && !inCourt) {
      let throughBreach = false;
      for (const id of g.breached) {
        const seg = getSegment(g, id);
        if (seg && px >= seg.x && px <= seg.x + seg.w && py >= seg.y && py <= seg.y + seg.h) {
          throughBreach = true;
          break;
        }
      }
      if (!throughBreach) return false;
    }
  }
  return true;
}

// Enemy archers do not all shoot the nearest defender (that is always the melee
// line standing in front). Each archer has a temperament, spreads its fire away
// from targets other archers already cover, likes finishing off the wounded, and
// keeps its chosen target for a few seconds before reconsidering.
// All choices are derived from ids (no rng draws), so matches stay reproducible.
const ARCHER_TEMPERAMENTS = ['ranged', 'nearest', 'ranged', 'support', 'nearest', 'ranged', 'support'];

function archerFocusCounts(g) {
  if (g._archerFocusT === g.time && g._archerFocus) return g._archerFocus;
  const m = new Map();
  for (const a of g.invaders) {
    if (a.role !== 'archer' || a.remove || a.state === 'death' || a._shotTargetId == null) continue;
    m.set(a._shotTargetId, (m.get(a._shotTargetId) || 0) + 1);
  }
  g._archerFocus = m;
  g._archerFocusT = g.time;
  return m;
}

function pickArcherTarget(g, inv, dt) {
  const range = inv.cfg.range;
  const c = g.commander;
  if (!isOnBattlefield(inv.x, inv.y, 4)) return null;
  if (!inv.aimPref) inv.aimPref = ARCHER_TEMPERAMENTS[inv.id % ARCHER_TEMPERAMENTS.length];
  inv._retargetT = (inv._retargetT || 0) - dt;
  const focus = archerFocusCounts(g);
  let best = null;
  let bestS = Infinity;
  let current = null;
  const consider = (ref, isCmd) => {
    if (!archerCanShootTarget(g, inv, ref)) return;
    const dd = dist(inv.x, inv.y, ref.x, ref.y);
    if (dd > range) return;
    const cand = { ref, kind: 'unit', x: ref.x, y: ref.y };
    if (ref.id === inv._shotTargetId) current = cand;
    let s = dd;
    const ranged = !isCmd && !!(ref.cfg && ref.cfg.ranged);
    const support = isCmd || !!(ref.cfg && ref.cfg.repair);
    if (inv.aimPref === 'ranged' && ranged) s -= range * 0.5;
    else if (inv.aimPref === 'support' && support) s -= range * 0.45;
    // spread the volley: every other archer already on this target makes it less attractive
    let others = focus.get(ref.id) || 0;
    if (ref.id === inv._shotTargetId) others = Math.max(0, others - 1);
    s += others * range * 0.2;
    // finish off the wounded
    if (ref.maxHp > 0) s -= (1 - Math.max(0, ref.hp) / ref.maxHp) * range * 0.25;
    // a fixed personal whim per archer/target pair, so equal choices don't all line up
    s += (((inv.id * 7919 + ref.id * 104729) >>> 0) % 97) / 97 * range * 0.22;
    if (s < bestS) { bestS = s; best = cand; }
  };
  g.defenderGrid.forEachInRadius(inv.x, inv.y, range, (d) => {
    if (d.state === 'death' || d.remove) return;
    consider(d, false);
  });
  if (!c.dead) consider(c, true);

  if (current && inv._retargetT > 0) return current;
  if (best) {
    if (!current || best.ref !== current.ref) inv._shotTargetId = best.ref.id;
    inv._retargetT = 2.5 + ((inv.id * 37) % 20) / 10; // 2.5–4.4 s before reconsidering
  } else {
    inv._shotTargetId = null;
  }
  return best;
}

function updateArcher(g, inv, dt) {
  const c = g.commander;
  const best = pickArcherTarget(g, inv, dt);

  const smooth = isFlickerFix();
  if (best) {
    inv.idleShootT = 0;
    inv._holdWalk = false;
    inv._aimTarget = { x: best.x, y: best.y };
    if (best.x < inv.x - 2) setFacing(g, inv, -1);
    else if (best.x > inv.x + 2) setFacing(g, inv, 1);
    beginAttack(inv);
    if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
      const proj = inv.cfg.proj || 'arrow';
      fireProjectile(g, inv, { x: best.x, y: best.y, entity: best.ref, kind: 'unit' }, proj, inv.dmg, {
        faction: 'invader', ownerType: inv.type,
        arc: inv.cfg.arrowArc,
        splash: inv.cfg.splash || 0,
        poison: inv.cfg.poison || null,
      });
      sfx(g, proj === 'greenbolt' ? 'shamanZap' : 'bowTwang');
    }
    return;
  }
  inv._aimTarget = null;
  endAttack(inv);

  // On the ramparts (layer 1): hold and fire from up here while anything is in
  // reach; once every target is out of range, take the nearest stairs down and
  // carry on as a courtyard archer (never loiter on a stair top / tower).
  if (inv.layer === 1) {
    let targetPt = null;
    let minD = Infinity;
    for (const d of g.defenders) {
      if (d.state === 'death' || d.remove) continue;
      const dd = dist(inv.x, inv.y, d.x, d.y);
      if (dd < minD) { minD = dd; targetPt = d; }
    }
    if (!c.dead) {
      const dd = dist(inv.x, inv.y, c.x, c.y);
      if (dd < minD) { minD = dd; targetPt = c; }
    }
    if (targetPt && minD > inv.cfg.range * 0.85) {
      const stair = nearestStairTop(g, inv);
      if (stair) {
        const sd = dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y);
        if (sd <= 12) {
          inv.dbg = 'archer-descend';
          inv.descending = { top: stair.topPt, bot: stair.botPt, t: 0 };
          inv.onRampart = false;
          inv.state = 'walk';
          return;
        }
        inv.dbg = 'archer-stair-walk';
        const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y);
        if (sd > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
          layer1Steer(g, inv, flow.vx, flow.vy, inv.speed, dt, 0.5);
        } else {
          layer1Toward(g, inv, stair.topPt.x, stair.topPt.y, inv.speed, dt);
        }
        tickLocomotion(inv, dt, true, inv.speed);
        return;
      }
    }
    inv.dbg = 'archer-hold';
    tickLocomotion(inv, dt, false, 0);
    return;
  }

  // Look for a shootable target within tactical reach (exposed on ramparts or visible via breach).
  let goal = null;
  let gd = 320;
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    if (!archerCanShootTarget(g, inv, d)) continue;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (dd < gd) { gd = dd; goal = { x: d.x, y: d.y, layer: d.layer }; }
  }
  if (!c.dead && archerCanShootTarget(g, inv, c)) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd < gd) { gd = dd; goal = { x: c.x, y: c.y, layer: c.layer }; }
  }

  if (goal && gd > inv.cfg.range * 0.85) {
    const px = inv.x;
    const py = inv.y;
    const gx = goal.x - inv.x;
    const gy = goal.y - inv.y;
    const gLen = Math.hypot(gx, gy) || 1;
    const lat = ((inv.id % 7) - 3) * 16;
    const fx = goal.x + (-gy / gLen) * lat;
    const fy = goal.y + (gx / gLen) * lat;
    const tx = (!invaderSolidAt(g, fx, fy) && isOnBattlefield(fx, fy, 12)) ? fx : goal.x;
    const ty = (!invaderSolidAt(g, fx, fy) && isOnBattlefield(fx, fy, 12)) ? fy : goal.y;
    invaderNavigateTo(g, inv, tx, ty, inv.speed, dt, 0.85);
    const moved = Math.hypot(inv.x - px, inv.y - py);
    inv.stuckT = moved < 0.3 ? (inv.stuckT || 0) + dt : 0;
    if ((inv.stuckT || 0) < 1.2) {
      inv.idleShootT = 0;
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    inv.stuckT = 0;
  }

  // Nothing shootable from outside: hold skirmish line for ~15s, then seek a way inside/up.
  inv.idleShootT = (inv.idleShootT || 0) + dt;
  const smoothHold = isFlickerFix();
  if (inv.idleShootT < ARCHER_IDLE_ASCENT) {
    const hd = dist(inv.x, inv.y, inv.holdX, inv.holdY);
    const shouldWalk = smoothHold
      ? (inv._holdWalk ? hd > 14 : hd > 26)
      : hd > 18;
    if (smoothHold) inv._holdWalk = shouldWalk;
    if (shouldWalk) {
      invaderNavigateTo(g, inv, inv.holdX, inv.holdY, inv.speed, dt, 0.6);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }

  // 15s inactivity reached: advance through a breach if open, or climb a nearby ladder/tower bridge.
  if (!inv.inCourt && g.breached.size > 0) {
    const kf = sampleFlow(g.nav.invGround, getKeepFlow(g), inv.x, inv.y);
    if (kf.ok && kf.dist < 22 && (kf.vx !== 0 || kf.vy !== 0)) {
      invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
  }

  if ((inv.seekCd || 0) > 0) inv.seekCd -= dt;
  const canSeek = inv.layer === 0 && !inv.inCourt;
  const ascent = canSeek && (inv.seekCd || 0) <= 0 ? findClimbableAscent(g, inv, null, 450) : null;
  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    endAttack(inv);
    const slot = getSlot(g, ascent.slotId);
    const gp = slot ? slot.groundPt : { x: ascent.x, y: ascent.y };
    const px = inv.x;
    const py = inv.y;
    invaderNavigateTo(g, inv, gp.x, gp.y, inv.speed, dt, 0.4);
    const moved = Math.hypot(inv.x - px, inv.y - py);
    inv.stuckT = moved < 0.3 ? (inv.stuckT || 0) + dt : 0;
    if (inv.stuckT > 1.2) { inv.stuckT = 0; inv.seekCd = 2.5; }
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  const seg = nearestSegmentTo(g, inv.x, inv.y);
  if (seg) {
    const p = wallStandPoint(g, seg, inv);
    const sd = dist(inv.x, inv.y, p.x, p.y);
    const walkSeg = smoothHold ? (inv._holdWalk ? sd > 12 : sd > 24) : sd > 16;
    if (smoothHold) inv._holdWalk = walkSeg;
    if (walkSeg) {
      invaderNavigateTo(g, inv, p.x, p.y, inv.speed, dt, 0.6);
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
  }
  tickLocomotion(inv, dt, false, 0);
}

export function updateInvader(g, inv, dt) {
  inv.flash = Math.max(0, inv.flash - dt * 4);
  inv.hackWait = false;
  inv.breachWait = false;
  // second-rank waiting only lasts while the unit is still lining up on its target
  if (inv.crowdWait && g.time - (inv._chaseTickT ?? -9) > 0.1) inv.crowdWait = false;

  if (inv.state === 'death') {
    inv.deathT += dt;
    inv.phase = clamp(inv.deathT / 0.85, 0, 1);
    if (inv.deathT > 1.5) inv.remove = true;
    return;
  }

  if (inv.routing) {
    endAttack(inv);
    inv.ramId = null;
    inv.stairAssaultId = null;
    if (inv.descending) { stepDescent(g, inv, dt); return; }
    if (!inv.climbing) {
      inv.ladderId = null;
      inv.towerId = null;
      inv.waitClimb = false;
      inv.dbg = 'rout';
      if (inv.layer === 1) {
        const stair = nearestStairTop(g, inv);
        if (stair && dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y) <= 14) {
          inv.descending = { top: stair.topPt, bot: stair.botPt, t: 0 };
          inv.onRampart = false;
          return;
        }
        if (stair) {
          g.nav.ensureBuilt(g);
          const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y);
          if (dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y) > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
            layer1Steer(g, inv, flow.vx, flow.vy, inv.speed * 1.25, dt, 0.55);
          } else {
            layer1Toward(g, inv, stair.topPt.x, stair.topPt.y, inv.speed * 1.25, dt);
          }
          tickLocomotion(inv, dt, true, inv.speed * 1.25);
          return;
        }
      }
      const exitPts = [
        { x: inv.x, y: -36 },
        { x: inv.x, y: WORLD_H + 36 },
        { x: -36, y: inv.y },
        { x: WORLD_W + 36, y: inv.y },
      ];
      exitPts.sort((a, b) => dist(inv.x, inv.y, a.x, a.y) - dist(inv.x, inv.y, b.x, b.y));
      const exit = exitPts[0];
      if (!isInsideNavBounds(inv.x, inv.y, 0)) {
        const dx = inv.x - WORLD_W * 0.5;
        const dy = inv.y - WORLD_H * 0.5;
        const dl = Math.hypot(dx, dy) || 1;
        invaderSteer(g, inv, dx / dl, dy / dl, inv.speed * 1.35, dt, 0.3);
      } else {
        invaderNavigateTo(g, inv, exit.x, exit.y, inv.speed * 1.35, dt, 0.35);
      }
      tickLocomotion(inv, dt, true, inv.speed * 1.35);
      if (inv.x < -28 || inv.x > WORLD_W + 28 || inv.y < -28 || inv.y > WORLD_H + 28) {
        inv.remove = true;
      }
      return;
    }
  }

  inv.inCourt = inCourtyard(g, inv.x, inv.y);
  if (inv.inCourt && g.breached.size > 0) inv.viaBreach = true;
  inv._aimTarget = null;
  inv._meleeAnchor = null;
  if (!inv.entered && (inv.layer === 1 || isInsideNavBounds(inv.x, inv.y, 16))) inv.entered = true;
  if (isOrk(inv) && updateOrkTraits(g, inv, dt)) return;

  if (inv.ramId) {
    const ram = getSiege(g, inv.ramId);
    if (ram && !ram.remove && ram.state === 'approach') return;
    inv.ramId = null;
  }

  if (inv.ladderId) {
    const ladder = getSiege(g, inv.ladderId);
    if (ladder && !ladder.remove && ladder.state !== 'destroyed') {
      if (inv.waitClimb) {
        const slot = getSlot(g, ladder.slotId);
        const gp = slot ? slot.groundPt : { x: ladder.x, y: ladder.y };
        const cap = ladder.kind === 'tower' ? (SIEGE.tower.capacity || 3) : (ladder.capacity || 2);
        if (ladder.climberIds.length < cap && dist(inv.x, inv.y, gp.x, gp.y) < 36) {
          inv.waitClimb = false;
          inv._queueWalk = false;
          startClimb(g, inv, ladder);
        } else {
          const qSpot = ladderQueueSpot(g, ladder, inv);
          const qd = dist(inv.x, inv.y, qSpot.x, qSpot.y);
          const smoothQ = isFlickerFix();
          if (smoothQ) {
            const wantWalk = inv._queueWalk ? qd > 5 : qd > 14;
            let walked = false;
            if (wantWalk) {
              const arrived = invaderToward(g, inv, qSpot.x, qSpot.y, inv.speed * 0.75, dt);
              walked = !arrived;
            }
            inv._queueWalk = walked;
            tickLocomotion(inv, dt, walked, walked ? inv.speed * 0.75 : 0);
          } else {
            const arrived = qd <= 4 || invaderToward(g, inv, qSpot.x, qSpot.y, inv.speed * 0.75, dt);
            tickLocomotion(inv, dt, !arrived, !arrived ? inv.speed * 0.75 : 0);
          }
        }
      }
      return;
    }
    inv.ladderId = null;
    inv.climbing = false;
    inv.waitClimb = false;
    inv.insideTower = false;
  }
  if (inv.climbing) return;
  if (inv.descending) { stepDescent(g, inv, dt); return; }

  if (inv.layer === 0 && !inv.descending && invaderSolidAt(g, inv.x, inv.y)) {
    const seg2 = nearestSegmentTo(g, inv.x, inv.y);
    if (seg2) {
      const p = wallStandPoint(g, seg2, inv);
      inv.x = p.x;
      inv.y = p.y;
      g.ejectCount++;
    }
  }

  if (inv.towerId) {
    const tower = getSiege(g, inv.towerId);
    if (tower && !tower.remove && tower.state !== 'destroyed' && tower.state === 'approach') {
      const dv = dirVec(tower.dir);
      const pv = { x: -dv.y, y: dv.x };
      const side = inv.id % 2 === 0 ? -1 : 1;
      let tx = tower.x - dv.x * 16 + pv.x * side * 26;
      let ty = tower.y - dv.y * 16 + pv.y * side * 26;
      if (invaderSolidAt(g, tx, ty)) { tx = tower.x; ty = tower.y; }
      endAttack(inv);
      const escSpd = Math.max(inv.speed, tower.rollSpeed * 1.15);
      if (!inv.entered) {
        invaderToward(g, inv, tx, ty, escSpd, dt);
        if (isInsideNavBounds(inv.x, inv.y, 16)) inv.entered = true;
      } else {
        invaderNavigateTo(g, inv, tx, ty, escSpd, dt, 0.5);
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    inv.towerId = null;
  }

  if (!inv.entered) {
    const road = getRoad(g, inv.roadId);
    const wps = road && road.waypoints ? road.waypoints : null;
    const wp0 = wps && wps.length ? wps[0] : { x: inv.x, y: inv.y };
    const wp1 = wps && wps.length > 1 ? wps[1] : { x: 640, y: 360 };
    const edx = wp1.x - wp0.x;
    const edy = wp1.y - wp0.y;
    const edLen = Math.hypot(edx, edy) || 1;
    const latX = wp1.x + (-edy / edLen) * (inv.laneOffset || 0);
    const latY = wp1.y + (edx / edLen) * (inv.laneOffset || 0);
    const tx = !invaderSolidAt(g, latX, latY) ? latX : wp1.x;
    const ty = !invaderSolidAt(g, latX, latY) ? latY : wp1.y;
    endAttack(inv);
    invaderSteer(g, inv, tx - inv.x, ty - inv.y, inv.speed, dt, 0.75);
    if (isInsideNavBounds(inv.x, inv.y, 16)) inv.entered = true;
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  if (inv.role === 'archer') {
    updateArcher(g, inv, dt);
    return;
  }

  if (inv.chaseCd > 0) inv.chaseCd = Math.max(0, inv.chaseCd - dt);
  const baseMeleeR = invaderIsKeepRush(g, inv) ? 36 : (isOrk(inv) ? orkMeleeRange(inv) : 140);
  const meleeR = inv.stairAssaultId ? Math.min(baseMeleeR, 64) : baseMeleeR;
  let melee = (inv.chaseCd || 0) > 0 ? null : findInvaderMeleeTarget(g, inv, meleeR);
  // Long berserker charges need a clear run: never chase around the Keep or a wall corner.
  if (melee && meleeR > 140 && inv.layer === 0 && dist(inv.x, inv.y, melee.x, melee.y) > 140) {
    g.nav.ensureBuilt(g);
    if (!hasGridLOS(g.nav.invGround, inv.x, inv.y, melee.x, melee.y)) melee = findInvaderMeleeTarget(g, inv, 140);
  }
  if (melee) {
    if (inv.layer === 1 && (inv.rampartRaidUntil || 0) > g.time) {
      inv.rampartRaidUntil = Math.max(inv.rampartRaidUntil, g.time + 8);
    }
    const dd = dist(inv.x, inv.y, melee.x, melee.y);
    const meleeHold = (isFlickerFix() && inv.attacking) ? 6 : 0;
    if (dd <= inv.cfg.range + meleeHold) {
      inv.dbg = 'melee-unit';
      inv.stuckT = 0;
      inv._chaseStall = 0;
      inv.chaseCd = 0;
      inv._meleeAnchor = { kind: 'unit', x: melee.x, y: melee.y, maxR: inv.cfg.range - 0.5 };
      if (melee.x < inv.x - 2) setFacing(g, inv, -1);
      else if (melee.x > inv.x + 2) setFacing(g, inv, 1);
      beginAttack(inv);
      if (tickAttack(inv, dt, hitPhaseOf(inv.type))) invaderStrikeUnit(g, inv, melee);
      return;
    }
    // Second rank: when the attackers already on this defender keep us from
    // closing in, hold just behind them instead of shoving into the melee.
    if (g.time - (inv._chaseTickT ?? -9) > 0.1) { inv._chaseSampleT = null; inv._chaseStall = 0; } // fresh approach
    inv._chaseTickT = g.time;
    // A defended breach only takes so many bodies: the rest hold outside its mouth.
    if (inCourtyard(g, melee.x, melee.y) !== inCourtyard(g, inv.x, inv.y) && holdAtFullBreach(g, inv, dt, melee.x)) return;
    if (g.time - (inv._chaseSampleT ?? -9) >= 1) {
      // progress = distance closed (or net physical displacement if target switched)
      const sameTgt = inv._chaseTargetId === melee.ref.id;
      const netMoved = inv._chaseSampleT == null ? 99 : Math.hypot(inv.x - (inv._chaseX ?? inv.x), inv.y - (inv._chaseY ?? inv.y));
      const progress = inv._chaseSampleT == null ? 99 : (sameTgt ? (inv._chaseD - dd) : netMoved);
      // the crowd around one target grows outward roughly with √(attackers)
      const activeN = activeMeleeFocusCounts(g).get(melee.ref.id) || 0;
      const tr = crowdTraits();
      const ring = Math.sqrt(activeN) * (bodyRadius(inv) * 2 * tr.open.space + tr.open.pad) * 0.75;
      const near = dd <= inv.cfg.range + bodyRadius(melee.ref) + ring + 30;
      inv.crowdWait = near && progress < 6 && activeN >= 2;
      if (inv.crowdWait) inv._crowdProbeT = g.time;
      if (!inv.crowdWait && inv._chaseSampleT != null && progress < 6) {
        inv._chaseStall = 0;
        inv.stuckT = 0;
        inv.chaseCd = 2.5;
        endAttack(inv);
        tickLocomotion(inv, dt, false, 0);
        return;
      } else {
        inv._chaseStall = 0;
      }
      inv._chaseD = dd;
      inv._chaseX = inv.x;
      inv._chaseY = inv.y;
      inv._chaseTargetId = melee.ref.id;
      inv._chaseSampleT = g.time;
    }
    if (inv.crowdWait) {
      const activeN = activeMeleeFocusCounts(g).get(melee.ref.id) || 0;
      if (activeN < 1 || g.time - (inv._crowdProbeT ?? g.time) >= 1.5) {
        inv.crowdWait = false;
        inv._crowdProbeT = g.time;
        inv._chaseSampleT = g.time;
        inv._chaseD = dd;
        inv._chaseX = inv.x;
        inv._chaseY = inv.y;
      }
    }
    if (inv.crowdWait) {
      inv.dbg = 'melee-wait';
      endAttack(inv);
      if (melee.x < inv.x - 2) setFacing(g, inv, -1);
      else if (melee.x > inv.x + 2) setFacing(g, inv, 1);
      // keep leaning in gently so the gap closes the moment a slot frees up
      if (inv.layer === 0) {
        invaderNavigateTo(g, inv, melee.x, melee.y, inv.speed * 0.25, dt, 0.8);
      } else if (inv.layer === 1) {
        g.nav.ensureBuilt(g);
        if (hasGridLOS(g.nav.invL1, inv.x, inv.y, melee.x, melee.y)) {
          layer1Steer(g, inv, (melee.x - inv.x) / Math.max(1, dd), (melee.y - inv.y) / Math.max(1, dd), inv.speed * 0.28, dt, 0.55);
        } else {
          const l1Path = findGridPath(g.nav.invL1, inv.x, inv.y, melee.x, melee.y);
          if (l1Path && l1Path.length) {
            const wp = l1Path[0];
            const dw = dist(inv.x, inv.y, wp.x, wp.y);
            if (dw > 0.5) layer1Steer(g, inv, (wp.x - inv.x) / dw, (wp.y - inv.y) / dw, inv.speed * 0.28, dt, 0.55);
          }
        }
      }
      tickLocomotion(inv, dt, false, 0);
      return;
    }
    if ((inv.stuckT || 0) <= 0.8) {
      const px = inv.x;
      const py = inv.y;
      inv.dbg = 'melee-chase';
      endAttack(inv);
      let chaseX = melee.x;
      let chaseY = melee.y;
      if (dd < 70) {
        const baseAng = Math.atan2(inv.y - melee.y, inv.x - melee.x);
        const offAng = ((inv.id % 5) - 2) * 0.42;
        const rad = Math.max(12, inv.cfg.range * 0.72);
        const fx = melee.x + Math.cos(baseAng + offAng) * rad;
        const fy = melee.y + Math.sin(baseAng + offAng) * rad;
        const ok = inv.layer === 1
          ? layer1Walkable(g, fx, fy)
          : (!invaderSolidAt(g, fx, fy) && isOnBattlefield(fx, fy, 8));
        if (ok) { chaseX = fx; chaseY = fy; }
      }
      if (inv.layer === 1) {
        g.nav.ensureBuilt(g);
        if (hasGridLOS(g.nav.invL1, inv.x, inv.y, chaseX, chaseY)) {
          const dc = Math.max(1, dist(inv.x, inv.y, chaseX, chaseY));
          layer1Steer(g, inv, (chaseX - inv.x) / dc, (chaseY - inv.y) / dc, inv.speed, dt, 0.65);
        } else {
          const l1Path = findGridPath(g.nav.invL1, inv.x, inv.y, melee.x, melee.y);
          if (l1Path && l1Path.length) {
            const wp = l1Path[0];
            const dw = dist(inv.x, inv.y, wp.x, wp.y);
            if (dw > 0.5) layer1Steer(g, inv, (wp.x - inv.x) / dw, (wp.y - inv.y) / dw, inv.speed, dt, 0.65);
          } else {
            layer1Toward(g, inv, melee.x, melee.y, inv.speed, dt);
          }
        }
      } else {
        invaderNavigateTo(g, inv, chaseX, chaseY, inv.speed, dt, 0.8);
      }
      const moved = Math.hypot(inv.x - px, inv.y - py);
      inv.stuckT = moved < 0.3 ? (inv.stuckT || 0) + dt : 0;
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    inv.stuckT = 0;
    inv.chaseCd = 2.5;
  }

  // Rampart invaders follow the Layer-1 stair flow field to the nearest reachable
  // staircase and descend cleanly into the courtyard.
  if (inv.layer === 1) {
    for (const s of g.castle.stairs) {
      if (dist(inv.x, inv.y, s.topPt.x, s.topPt.y) <= 12) {
        inv.descending = { top: s.topPt, bot: s.botPt, t: 0 };
        inv.onRampart = false;
        inv.attacking = false;
        inv.state = 'walk';
        return;
      }
    }
    const stair = nearestStairTop(g, inv);
    if (stair) {
      const dd = dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y);
      inv.dbg = 'stair-walk';
      endAttack(inv);
      const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y);
      if (dd > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
        layer1Steer(g, inv, flow.vx, flow.vy, inv.speed, dt, 0.65);
      } else {
        layer1Toward(g, inv, stair.topPt.x, stair.topPt.y, inv.speed, dt);
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    endAttack(inv);
    tickLocomotion(inv, dt, false, 0);
    return;
  }

  const seg = getSegment(g, inv.segId) || nearestSegmentTo(g, inv.x, inv.y);
  // marching in through an open breach: wait outside if the gap is already packed
  if (seg && g.breached.has(seg.id) && holdAtFullBreach(g, inv, dt, seg.x + seg.w * 0.5)) return;
  if (!seg) {
    endAttack(inv);
    const kf = sampleFlow(g.nav.invGround, getKeepFlow(g), inv.x, inv.y);
    if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
      invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
    } else {
      invaderToward(g, inv, g.castle.keep.x + g.castle.keep.w * 0.5, g.castle.keep.y + g.castle.keep.h, inv.speed, dt);
    }
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  const breached = g.breached.has(seg.id) || g.segmentHp[seg.id] <= 0;
  const keepFlow = g.breached.size > 0 ? sampleFlow(g.nav.invGround, getKeepFlow(g), inv.x, inv.y) : null;
  const nearBreachFlow = !!(keepFlow && keepFlow.ok && keepFlow.dist < 14);

  if (inv.inCourt || breached || nearBreachFlow) {
    if (!inv.inCourt) {
      endAttack(inv);
      const kf = keepFlow || sampleFlow(g.nav.invGround, getKeepFlow(g), inv.x, inv.y);
      const sepW = nearAnyBreach(g, inv.x, inv.y) ? 0.25 : 0.55;
      if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
        invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, sepW);
      } else {
        invaderNavigateTo(g, inv, seg.entryPoint.x, seg.entryPoint.y, inv.speed, dt, sepW);
      }
      inv.inCourt = inCourtyard(g, inv.x, inv.y);
  if (inv.inCourt && g.breached.size > 0) inv.viaBreach = true;
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }

    const goal = invaderGoal(g, inv);
    if (goal.climbStair) {
      const dd = dist(inv.x, inv.y, goal.climbStair.botPt.x, goal.climbStair.botPt.y);
      if (dd <= 16) {
        inv.descending = { top: goal.climbStair.topPt, bot: goal.climbStair.botPt, dir: 'up', t: 0 };
        inv.attacking = false;
        inv.state = 'walk';
        inv._stairUpStall = 0;
        return;
      }
      inv.dbg = 'stair-up-walk';
      endAttack(inv);
      const px = inv.x;
      const py = inv.y;
      invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt, 0.55);
      const moved = Math.hypot(inv.x - px, inv.y - py);
      inv._stairUpStall = moved < 0.3 ? (inv._stairUpStall || 0) + dt : 0;
      if (inv._stairUpStall > 2.0) {
        inv.stairAssaultId = null;
        inv.rampartClearCd = g.time + 6;
        inv._stairUpStall = 0;
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    if (goal.keep) {
      const k = g.castle.keep;
      const keepDist = rectDist(inv.x, inv.y, k);
      const keepHold = (isFlickerFix() && inv.attacking) ? 6 : 0;
      if (keepDist <= inv.cfg.range + 4 + keepHold) {
        inv.crowdWait = false;
        inv._keepSampleT = null;
        inv.dbg = 'keep-atk';
        inv._meleeAnchor = { kind: 'keep', maxR: inv.cfg.range + 3 };
        const np = nearestPointOnRect(inv.x, inv.y, k);
        if (np.x < inv.x - 2) setFacing(g, inv, -1);
        else if (np.x > inv.x + 2) setFacing(g, inv, 1);
        beginAttack(inv);
        if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
          damageKeep(g, inv.dmg * (inv.type === 'ork_giant' ? 1.6 : 1));
          emitBurst(g.fx, inv.x, inv.y - 10, { count: 5, kind: 'debris', color: '#9a9484', speed: 70, life: 0.4, size: 2, gravity: 180 });
        }
        return;
      }

      if (isFlickerFix()) {
        if (keepDist <= inv.cfg.range + 65) {
          inv._chaseTickT = g.time;
          if (inv.crowdWait) {
            if (g.time - (inv._keepProbeT ?? 0) >= 1.2) {
              inv._keepProbeT = g.time;
              inv.crowdWait = false;
              inv._keepSampleT = g.time;
              inv._keepD = keepDist;
            } else {
              inv.dbg = 'keep-wait';
              endAttack(inv);
              const np = nearestPointOnRect(inv.x, inv.y, k);
              if (np.x < inv.x - 2) setFacing(g, inv, -1);
              else if (np.x > inv.x + 2) setFacing(g, inv, 1);
              tickLocomotion(inv, dt, false, 0);
              return;
            }
          }
          if (inv._keepSampleT == null || g.time - inv._keepSampleT > 2.2) {
            inv._keepSampleT = g.time;
            inv._keepD = keepDist;
          } else if (g.time - inv._keepSampleT >= 1.0) {
            const prog = inv._keepD - keepDist;
            inv._keepSampleT = g.time;
            inv._keepD = keepDist;
            if (prog < 6) {
              inv.crowdWait = true;
              inv._keepProbeT = g.time;
              inv.dbg = 'keep-wait';
              endAttack(inv);
              tickLocomotion(inv, dt, false, 0);
              return;
            }
          }
        } else {
          inv._keepSampleT = null;
          inv.crowdWait = false;
        }
      }

      inv.dbg = 'keep-walk';
      endAttack(inv);
      const dd = dist(inv.x, inv.y, goal.x, goal.y);
      if (hasGridLOS(g.nav.invGround, inv.x, inv.y, goal.x, goal.y)) {
        const dx = goal.x - inv.x;
        const dy = goal.y - inv.y;
        const len = Math.hypot(dx, dy) || 1;
        invaderSteer(g, inv, dx / len, dy / len, inv.speed, dt, dd < 18 ? 0 : 0.45);
      } else {
        const kf = keepFlow || sampleFlow(g.nav.invGround, getKeepFlow(g), inv.x, inv.y);
        if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
          invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
        } else {
          invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt, 0.5);
        }
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }

    const dd = dist(inv.x, inv.y, goal.x, goal.y);
    if (dd > 8) {
      endAttack(inv);
      invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt, 0.7);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      endAttack(inv);
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }

  if ((inv.seekCd || 0) > 0) inv.seekCd -= dt;
  const ascent = (inv.seekCd || 0) <= 0 ? findClimbableAscent(g, inv, seg, 260) : null;
  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    inv.dbg = 'ladder-walk';
    endAttack(inv);
    const slot = getSlot(g, ascent.slotId);
    const gp = slot ? slot.groundPt : { x: ascent.x, y: ascent.y };
    const px = inv.x;
    const py = inv.y;
    const sepW = dist(inv.x, inv.y, gp.x, gp.y) < 32 ? 0.2 : 0.65;
    invaderNavigateTo(g, inv, gp.x, gp.y, inv.speed, dt, sepW);
    const moved = Math.hypot(inv.x - px, inv.y - py);
    inv.stuckT = moved < 0.3 ? (inv.stuckT || 0) + dt : 0;
    if (inv.stuckT > 1.2) { inv.stuckT = 0; inv.seekCd = 2.5; }
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  // close to the wall, attackers claim a real hack spot (see hackSpotFor)
  const wide = isWideGateAssault();
  const faceDistNow = wide ? wallFaceDist(g, seg, inv.x, inv.y) : rectDist(inv.x, inv.y, seg);
  const claim = faceDistNow <= (wide ? 95 : 90) ? hackSpotFor(g, seg, inv) : null;
  const stand = claim ? claim.pt : wallStandPoint(g, seg, inv);
  const dd = dist(inv.x, inv.y, stand.x, stand.y);
  if (claim && claim.wait) {
    // Overflow flank reroute:
    // - ORIGINAL (W1): only noClimb non-sappers split off after 2.5s.
    // - WIDE ASSAULT (G3): all non-sapper melee attackers spill over to nearby
    //   ladders/towers or less-crowded walls/breaches so mobs don't idle behind gates.
    const canOverflow = wide ? !inv.cfg.sapper : (inv.cfg.noClimb && !inv.cfg.sapper);
    const waitGoal = wide ? (2.5 + (inv.id % 5) * 0.35) : 2.5;
    if (canOverflow && (!wide || g.time >= (inv._rerouteCd || 0))) {
      inv.hackWaitT = (inv.hackWaitT || 0) + dt;
      if (inv.hackWaitT >= waitGoal && g.castle.segments.length > 1) {
        inv.hackWaitT = 0;
        if (wide && !inv.cfg.noClimb && (inv.seekCd || 0) <= 0) {
          const altAsc = findClimbableAscent(g, inv, null, 360);
          const altSlot = altAsc ? getSlot(g, altAsc.slotId) : null;
          if (altAsc && altSlot) {
            inv._rerouteCd = g.time + 6;
            inv.hackWait = false;
            endAttack(inv);
            invaderNavigateTo(g, inv, altSlot.groundPt.x, altSlot.groundPt.y, inv.speed, dt, 0.55);
            tickLocomotion(inv, dt, true, inv.speed);
            return;
          }
        }
        const curWaitCount = g._hackLay && g._hackLay.get(seg.id) ? g._hackLay.get(seg.id).wait.size : 0;
        let bestAlt = null;
        let bestAltScore = Infinity;
        for (const s of g.castle.segments) {
          if (s.id === seg.id) continue;
          const isBr = g.breached.has(s.id) || g.segmentHp[s.id] <= 0;
          const hasRam = g.sieges.some((e) => !e.remove && e.state !== 'destroyed' && e.kind === 'ram' && e.segId === s.id);
          const waitCount = g._hackLay && g._hackLay.get(s.id) ? g._hackLay.get(s.id).wait.size : 0;
          if (wide && !isBr && !hasRam && !(curWaitCount >= 2 && waitCount < curWaitCount)) continue;
          const hpPct = g.segmentHp[s.id] / s.maxHp;
          const sDist = dist(inv.x, inv.y, s.dockPoint.x, s.dockPoint.y);
          const score = (isBr ? -2000 : hasRam ? -600 : 0) + waitCount * 300 + hpPct * 160 + sDist * 0.25;
          if (score < bestAltScore) { bestAltScore = score; bestAlt = s; }
        }
        if (bestAlt) {
          inv.segId = bestAlt.id;
          inv._rerouteCd = g.time + 7;
          inv._navPath = null;
          inv.hackWait = false;
          endAttack(inv);
          const npt = wallStandPoint(g, bestAlt, inv);
          invaderNavigateTo(g, inv, npt.x, npt.y, inv.speed, dt, 0.65);
          tickLocomotion(inv, dt, true, inv.speed);
          return;
        }
      }
    }
    // every spot along this wall is taken: wait one step behind the hack line
    inv.dbg = 'hack-wait';
    inv.hackWait = true;
    endAttack(inv);
    if (isFlickerFix()) {
      inv._hackWaitWalk = inv._hackWaitWalk ? dd > 16 : dd > 28;
      if (inv._hackWaitWalk) {
        invaderNavigateTo(g, inv, stand.x, stand.y, inv.speed, dt, 0.65);
        tickLocomotion(inv, dt, true, inv.speed);
      } else {
        const np = wide ? wallStrikePoint(g, seg, inv.x, inv.y) : nearestPointOnRect(inv.x, inv.y, seg);
        if (np.x < inv.x - 2) setFacing(g, inv, -1);
        else if (np.x > inv.x + 2) setFacing(g, inv, 1);
        tickLocomotion(inv, dt, false, 0);
      }
    } else if (dd > 20) {
      invaderNavigateTo(g, inv, stand.x, stand.y, inv.speed, dt, 0.65);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }
  inv.hackWaitT = 0;
  inv._hackWaitWalk = false;
  const segReach = wide ? (seg.approachDir === 'up' ? 42 : 30) : (seg.approachDir === 'up' ? 38 : 26);
  const hackHold = (isFlickerFix() && inv.attacking) ? 6 : 0;
  const atHackSpot = dd <= (14 + hackHold) || (faceDistNow <= (segReach + hackHold) && dd <= ((wide ? 25 : 28) + hackHold));
  // the hack line in front of a wall is a tight space: shoulder-to-shoulder spacing
  if (dd <= 70) inv._hackLineT = g.time;
  if (!atHackSpot) {
    inv.dbg = 'stand-walk';
    endAttack(inv);
    g.nav.ensureBuilt(g);
    const directWalk = dd <= (wide ? 115 : 90)
      && (hasGridLOS(g.nav.invGround, inv.x, inv.y, stand.x, stand.y)
          || (wide && hasDirectGroundLOS(g, inv.x, inv.y, stand.x, stand.y)));
    if (directWalk) {
      invaderSteer(g, inv, (stand.x - inv.x) / dd, (stand.y - inv.y) / dd, inv.speed, dt, dd < 8 ? 0 : 0.65);
    } else {
      const sf = sampleFlow(g.nav.invGround, getSegmentFlow(g, seg.id), inv.x, inv.y);
      if (sf.ok && (sf.vx !== 0 || sf.vy !== 0)) {
        invaderSteer(g, inv, sf.vx, sf.vy, inv.speed, dt, 0.65);
      } else {
        invaderNavigateTo(g, inv, stand.x, stand.y, inv.speed, dt, 0.65);
      }
    }
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }
  inv.dbg = 'hack';
  inv._meleeAnchor = { kind: 'seg', segId: seg.id, standX: stand.x, standY: stand.y };

  // Giants reach over the parapet and swat rampart defenders instead of stone.
  const swat = inv.cfg.reachUp ? giantRampartTarget(g, inv) : null;
  const np = wide ? wallStrikePoint(g, seg, inv.x, inv.y) : nearestPointOnRect(inv.x, inv.y, seg);
  const faceX = swat ? swat.x : np.x;
  if (faceX < inv.x - 2) setFacing(g, inv, -1);
  else if (faceX > inv.x + 2) setFacing(g, inv, 1);
  beginAttack(inv);
  if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
    if (swat) {
      invaderStrikeUnit(g, inv, swat);
    } else if (inv.cfg.chip > 0) {
      let chipDmg = inv.cfg.chip * g.diff.dmgMul;
      let pounceGate = false;
      if (inv.cfg.pounce && seg.kind === 'gate' && (inv._runDist || 0) >= inv.cfg.pounce.dist) {
        chipDmg *= inv.cfg.pounce.mul;
        inv._runDist = 0;
        pounceGate = true;
      }
      const big = chipDmg >= 20;
      damageSegment(g, seg.id, chipDmg);
      if (inv.cfg.sapper) g.events.emit('sapperDig', { inv, seg, amount: chipDmg });
      emitBurst(g.fx, np.x, np.y, { count: big || pounceGate ? 10 : 4, kind: 'debris', color: seg.kind === 'gate' ? '#8c6137' : '#8b8678', speed: big ? 120 : 65, life: 0.5, size: big ? 2.8 : 1.8, gravity: 190 });
      if (big) {
        emitBurst(g.fx, np.x, np.y, { count: 4, kind: 'dust', color: '#c9bb99', speed: 50, life: 0.6, size: 4, gravity: 30 });
        sfx(g, 'ramImpact');
        if (inv.type === 'ork_giant') g.hitstop = Math.max(g.hitstop, 0.02);
      } else {
        sfx(g, 'axeHit');
      }
    }
  }
}
