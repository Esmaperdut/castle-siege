// js/sim/invaders.js
// Invader spawning, wall-occluded archer AI with 15s inactivity ascent,
// Shieldbearer aggro pull, rampart battlement sweeping, and ladder/tower climbing.

import { WORLD_W, WORLD_H, isInOuterFootprint, isInCourtyardArea, pointInAnyKeep, getTowerBonusAt, keepStairsOf, onKeepPlatform } from '../castles.js';
import { UNIT_TYPES } from '../unitArt.js';
import { ORK_UNIT_TYPES } from '../orkArt.js';
import {
  INVADERS, KEEP_ASSAULT, ARCHER_IDLE_ASCENT, SIEGE, INVADER_SPEED_MUL,
  bodyRadius, crowdTraits, getBreachDoctrine, AGILE_FLANKERS, HEAVY_LINEBREAKERS, WIDE_ROAD,
  UNIT_WALL_DMG_MUL,
} from '../config.js';
import { clamp, dist, rectDist, nearestPointOnRect, pointInRectPad, dirVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import {
  nid, sfx, bark, getSegment, getSlot, getSiege, getRoad, resolveRoad,
  registerInvader, setFacing,
  nearestLiveKeep, reachBonus, noteMeleeHit,
} from './state.js';
import {
  inCourtyard, isInBreachGap, isOnBattlefield, isInsideNavBounds,
  invaderSolidAt, invaderToward, invaderSteer, roomAhead,
  layer1Walkable, layer1Toward, layer1Steer, invaderNavigateTo, layer1FlowTo, breachDescent,
  nearestStairTop, stepDescent, wallStandPoint, hackSpotFor, wallStrikeReach, nearestSegmentTo,
  wallFaceDist, wallStrikePoint, courtSide, blockingInnerGate, intactInnerGate,
} from './movement.js';
import {
  hasGridLOS, findGridPath, sampleFlow, getKeepFlow, getStairFlow, getSegmentFlow,
} from './nav.js';
import {
  beginAttack, endAttack, tickAttack, tickLocomotion,
  fireProjectile, applyDamage, damageSegment, damageKeep, finishInvaderDeath, stepFall,
} from './combat.js';
import {
  isOrk, initOrkFields, updateOrkTraits, orkDamageMul, orkMeleeExtras,
  giantRampartTarget, orkMeleeRange,
} from './orks.js';
import { updateBonePile } from './undead.js';
import { openFor, flowToward } from './flow.js';
import { claimMeleeSlot, claimQueueSpot, holdMeleeSlot, ringHasRoom, ringRadius } from './slots.js';
import { UNDEAD_UNIT_TYPES } from '../undeadMeta.js';

/** Orks and the Undead share the horde trait layer (frenzy, cleave, pounce, aggro range…). */
// the shortest stand once a unit has queued, so a stall isn't undone the very next frame
const QUEUE_MIN_S = 0.6;
const ARCHER_QUEUE = [0, 48]; // a bowman stops at the back of whoever holds its spot
const SLOT_QUEUE = [24, Infinity]; // a slot walker queues behind standers until close to its slot

/**
 * Queue behind a crowd: no headway toward a goal `d` px away for a second means stand,
 * and step on again only once the space ahead has opened (the crowd moved off), not
 * after a set time — so the back of a crowd waits instead of pacing in and out of it.
 * Returns true while standing.
 */
function crowdStalled(g, inv, d) {
  if (inv._queueT != null) {
    if (g.time - inv._queueT < QUEUE_MIN_S || !roomAhead(g, inv, inv._wantX || 0, inv._wantY || 0)) return true;
    inv._queueT = null; // room ahead: measure headway afresh from here
    inv._stallT = g.time;
    inv._stallD = d;
    return false;
  }
  if (inv._stallT == null || g.time - inv._stallT > 2.2) { inv._stallT = g.time; inv._stallD = d; return false; }
  if (g.time - inv._stallT < 1.0) return false;
  const prog = inv._stallD - d;
  inv._stallT = g.time;
  inv._stallD = d;
  if (prog < 6) { inv._queueT = g.time; return true; }
  return false;
}

function isHorde(inv) {
  const f = inv && inv.cfg && inv.cfg.faction;
  return f === 'ork' || f === 'undead';
}

export function hitPhaseOf(type) {
  const m = UNIT_TYPES[type] || ORK_UNIT_TYPES[type] || UNDEAD_UNIT_TYPES[type];
  return m ? m.hitPhase : 0.5;
}

/** Lands a melee blow from an invader on a unit target (mob courage, cleave, stomp). */
function invaderStrikeUnit(g, inv, target) {
  const heavy = inv.type === 'invader_knight' || inv.type === 'ork_black' || inv.type === 'ork_troll' || inv.type === 'ork_giant' || inv.type === 'ork_boyz'
    || inv.type === 'undead_rider' || inv.type === 'undead_hulk';
  let dmg = inv.dmg * (isOrk(inv) ? orkDamageMul(g, inv) : 1);
  // wolf riders: the first bite after a run is a pounce
  if (inv.cfg.pounce) {
    if ((inv._runDist || 0) >= inv.cfg.pounce.dist) {
      dmg *= inv.cfg.pounce.mul;
    }
    inv._runDist = 0;
  }
  emitBurst(g.fx, target.x, target.y - 12, { count: 5, kind: 'spark', color: '#ffd9a0', speed: 90, life: 0.25, size: 1.8 });
  sfx(g, inv.type === 'ork_giant' || inv.type === 'ork_troll' || inv.type === 'undead_hulk' ? 'orkSmash' : 'clang', heavy);
  applyDamage(g, target, dmg, inv.type);
  if (target.ref && target.ref.cfg && !target.ref.cfg.ranged) noteMeleeHit(g, target.ref, inv);
  if (isHorde(inv)) orkMeleeExtras(g, inv, target, dmg);
  // Shroud Reaper: the scythe reaps life back
  if (inv.cfg.reap && inv.hp > 0) inv.hp = Math.min(inv.maxHp, inv.hp + dmg * inv.cfg.reap);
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

  // a group marches out at once: seven abreast, and a second rank behind
  const lanes = [0, -1, 1, -2, 2, -3, 3];
  const laneOffset = lanes[seq % lanes.length] * WIDE_ROAD.lane;
  const backJit = g.rng.next() * 14 + Math.floor((seq % 14) / 7) * WIDE_ROAD.row;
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
    ladderId: null, towerId: null,
    climbing: false, climbT: 0,
    inCourt: false, onRampart: false,
    entered: isInsideNavBounds(sx, sy, 16),
    laneOffset,
    wpIdx: 0,
    holdX: 0, holdY: 0,
    idleShootT: 0,
    keepRoll: g.rng.next(),
    rampartRoll: (((id * 2654435761) >>> 0) % 1000) / 1000,
    breachOrder: null,
    breachOrderAt: -1,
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
  if (cfg.faction === 'ork' || cfg.faction === 'undead') initOrkFields(g, inv);
  registerInvader(g, inv);
  return inv;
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
  const rampartSweep = inv.layer === 1 && inv.breachOrder === 'ramparts';
  const rampartRaid = inv.layer === 1 && (rampartSweep || (inv.rampartRaidUntil || 0) > g.time);
  const searchR = inv.layer === 1 ? Math.max(maxD, rampartSweep ? 900 : (rampartRaid ? 380 : 180)) : maxD;
  const keepRush = invaderIsKeepRush(g, inv);
  let best = null;
  let bestScore = Infinity;
  // which yard it is in (outside / outer yard / behind a standing inner gate): only
  // enemies in the same one can be reached
  const invInside = courtSide(g, inv.x, inv.y);
  const invInBreach = inv.layer === 0 && isInBreachGap(g, inv.x, inv.y, 4);
  const maxL1Walk = rampartSweep ? 900 : (rampartRaid ? 420 : 240);
  const resolveL1Dist = (tx, ty, dd) => {
    if (inv.layer !== 1) return dd;
    if (dd <= inv.cfg.range + 6 || (g.breached.size === 0 && dd <= 180)) return dd;
    return l1PathDist(g, inv.x, inv.y, tx, ty, maxL1Walk);
  };

  // Engaged first: an enemy within my weapon's reach, or one that just hit me in melee,
  // is fought before anything else; the priorities below only rank enemies not yet
  // engaged (so a raider sent for the tower archers still turns on the halberdier
  // cutting at it on the way).
  const ENGAGED = 10000;
  const engaged = (ref, dd) => dd <= inv.cfg.range + 4 + reachBonus(g, ref)
    || (inv._hitBy === ref.id && g.time - (inv._hitT || -9) < 1.5);

  // Attack slots: a defender only has room for so many attackers around it;
  // once those slots are taken, the rest look for another defender.
  const focus = meleeFocusCounts(g);
  const slotPenalty = (ref) => {
    let n = focus.get(ref.id) || 0;
    if (inv._meleeTargetId === ref.id) n = Math.max(0, n - 1);
    // (one already queuing for this target keeps its place in the queue)
    if (inv.layer === 0) return inv._meleeTargetId === ref.id || ringHasRoom(g, inv, ref) ? n * 6 : 160;
    return n >= meleeSlots(ref, inv) ? 160 : n * 6;
  };

  // from the foot of a hold's raised platform, strike the defenders standing on its edge
  const xReach = inv.layer === 0 && g.castle.keepPlatform
    && rectDist(inv.x, inv.y, g.castle.keepPlatform) < 14;
  g.defenderGrid.forEachInRadius(inv.x, inv.y, xReach ? Math.max(searchR, 60) : searchR, (d) => {
    if (xReach && d.layer === 1 && !d.remove && d.state !== 'death') {
      const dd = dist(inv.x, inv.y, d.x, d.y);
      if (dd > inv.cfg.range + 14) return;
      const score = dd - ENGAGED;
      if (score < bestScore) { const k = Math.min(1, (inv.cfg.range - 1) / dd); bestScore = score; best = { ref: d, kind: 'unit', x: inv.x + (d.x - inv.x) * k, y: inv.y + (d.y - inv.y) * k }; }
      return;
    }
    if (d.layer !== inv.layer) return;
    if (inv.layer === 0 && !invInBreach && courtSide(g, d.x, d.y) !== invInside) return;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    const effD = resolveL1Dist(d.x, d.y, dd);
    if (!Number.isFinite(effD)) return;
    // Shieldbearers pull nearby melee aggro; Layer-1 rampart raiders prioritize watchtower & ranged units.
    const aggroBonus = (!keepRush && d.type === 'defender_shieldbearer' && effD <= 75) ? 42 : 0;
    const l1Priority = rampartSweep
      ? ((getTowerBonusAt(g.castle, d.x, d.y).onTower ? 70 : 0) + (d.cfg && d.cfg.ranged ? 55 : 0))
      : 0;
    const sticky = d.id === inv._meleeTargetId ? 26 : 0;
    const score = engaged(d, dd) ? dd - ENGAGED
      : effD - aggroBonus - l1Priority - sticky + slotPenalty(d);
    if (score < bestScore) { bestScore = score; best = { ref: d, kind: 'unit', x: d.x, y: d.y }; }
  });

  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && (inv.layer === 1 || invInBreach || courtSide(g, c.x, c.y) === invInside)) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd <= searchR) {
      const effD = resolveL1Dist(c.x, c.y, dd);
      if (Number.isFinite(effD)) {
        const l1Priority = rampartSweep && getTowerBonusAt(g.castle, c.x, c.y).onTower ? 70 : 0;
        const sticky = c.id === inv._meleeTargetId ? 26 : 0;
        const score = engaged(c, dd) ? dd - ENGAGED : effD - l1Priority - sticky + slotPenalty(c);
        if (score < bestScore) {
          bestScore = score;
          best = { ref: c, kind: 'unit', x: c.x, y: c.y };
        }
      }
    }
  }
  if (best && bestScore > -ENGAGED / 2 && inv._meleeTargetId != null && best.ref.id !== inv._meleeTargetId && g.time < (inv._meleeLockUntil || 0)) {
    const lockedRef = (!c.dead && c.id === inv._meleeTargetId)
      ? c
      : g.defenders.find((d) => d.id === inv._meleeTargetId && d.state !== 'death' && !d.remove);
    const lockedD = lockedRef ? dist(inv.x, inv.y, lockedRef.x, lockedRef.y) : Infinity;
    const bestInMelee = dist(inv.x, inv.y, best.x, best.y) <= inv.cfg.range;
    if (lockedRef && lockedRef.layer === inv.layer
        && (inv.layer === 1 || invInBreach || courtSide(g, lockedRef.x, lockedRef.y) === invInside)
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

export function invaderIsKeepRush(g, inv) {
  if (inv.layer !== 0 || !inCourtyard(g, inv.x, inv.y)) return false;
  if (inv.breachOrder === 'ramparts') return false;
  if (inv.breachOrder === 'keep') return true;
  if (inv.breachOrder === 'court') return false;
  if ((g.insideCount || 0) < KEEP_ASSAULT.minInside) return false;
  return (inv.keepRoll || 0) < KEEP_ASSAULT.keepPct;
}

// An engine takes on only as many attackers as it can lift in ASCENT_WINDOW seconds: those
// climbing it, queued at its foot or walking to it. The rest keep to their own target, so a
// ladder that docks no longer drags a whole gate mob off and back again when it falls.
const ASCENT_WINDOW = 10;
function ascentCap(s) {
  const lift = s.kind === 'tower' ? (SIEGE.tower.capacity || 3) : (s.capacity || 2);
  const dur = s.kind === 'tower' ? SIEGE.tower.bridgeTransit : (s.climbDur || SIEGE.ladder.climbDur);
  return Math.ceil(lift * ASCENT_WINDOW / dur);
}
const ASCENT_RADIUS = 260; // how far a wall attacker looks for a docked ladder or tower
const isStriking = (u) => u.attacking && u.dbg === 'hack';
// wall attackers not striking (waiting, back row, walking up): first in line for a ladder
const FREE_DBG = new Set(['hack-backrow', 'hack-wait', 'hack-queue', 'stand-walk', 'gate-approach']);
function climbableNow(s) {
  if (s.remove || s.state !== 'docked') return false;
  return s.kind === 'ladder' || (s.kind === 'tower' && s.phase >= 1 && s.squadLeft <= 0);
}
/**
 * Attackers each engine has taken on, and how many free wall attackers stand within reach of
 * its foot (rebuilt once a tick; a walker renews its place each tick).
 */
function ascentTakers(g) {
  if (g._takersAt === g.time && g._takers) return g._takers;
  const m = new Map();
  const free = new Map();
  const feet = [];
  for (const s of g.sieges) {
    if (!climbableNow(s)) continue;
    const slot = getSlot(g, s.slotId);
    if (slot) feet.push({ id: s.id, x: slot.groundPt.x, y: slot.groundPt.y });
  }
  for (const u of g.invaders) {
    if (u.state === 'death' || u.remove || u.layer !== 0) continue;
    const id = u.ladderId ?? (g.time - (u._ascentAt ?? -9) < 0.25 ? u.ascentId : null);
    if (id != null) { m.set(id, (m.get(id) || 0) + 1); continue; }
    if (!FREE_DBG.has(u.dbg) || u.role === 'archer' || (u.cfg && u.cfg.noClimb) || u.inCourt) continue;
    for (const f of feet) {
      if (dist(u.x, u.y, f.x, f.y) <= ASCENT_RADIUS) free.set(f.id, (free.get(f.id) || 0) + 1);
    }
  }
  m.free = free;
  g._takers = m;
  g._takersAt = g.time;
  return m;
}
/** Walking to an engine's foot: hold a place among its takers. */
function takeAscent(g, inv, s) {
  if (inv.ascentId !== s.id || g.time - (inv._ascentAt ?? -9) >= 0.25) {
    const m = ascentTakers(g);
    m.set(s.id, (m.get(s.id) || 0) + 1);
    const f = m.free.get(s.id) || 0;
    if (f > 0 && FREE_DBG.has(inv.dbg)) m.free.set(s.id, f - 1); // counted as free this tick
  }
  inv.ascentId = s.id;
  inv._ascentAt = g.time;
}

function findClimbableAscent(g, inv, seg, radius = 180) {
  if (inv.cfg && inv.cfg.noClimb) return null;
  const takers = ascentTakers(g);
  // one striking its wall goes last: only where the free attackers near the foot can't fill it
  const striking = isStriking(inv);
  const held = g.time - (inv._ascentAt ?? -9) < 0.25 ? inv.ascentId : null;
  let best = null;
  let bestScore = Infinity;
  for (const s of g.sieges) {
    if (!climbableNow(s)) continue;
    const isBridge = s.kind === 'tower';
    const slot = getSlot(g, s.slotId);
    if (!slot) continue;
    if (s.id === held) return s; // keep to the one already chosen
    const n = takers.get(s.id) || 0;
    if (n + (striking ? takers.free.get(s.id) || 0 : 0) >= ascentCap(s)) continue;
    const dd = dist(inv.x, inv.y, slot.groundPt.x, slot.groundPt.y);
    if (dd > radius) continue;
    // nearer, at its own wall, a bridge, and with fewer already making for it
    const score = dd - (seg && s.segId === seg.id ? 90 : 0) - (isBridge ? 20 : 0) + n * 25;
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

/**
 * The hold this invader is heading for: on one-keep maps always the Keep; with several holds,
 * the living one that is nearest by ground path (re-chosen every ~1.5s, or when its hold falls).
 */
function invKeep(g, inv) {
  if (g.keeps.length <= 1) return g.keeps[0].def;
  const cur = inv._keepTgt ? g.keeps.find((k) => k.def === inv._keepTgt) : null;
  if (cur && !cur.fallen && g.time - (inv._keepTgtT || -9) < 1.5) return cur.def;
  let best = null;
  let bestD = Infinity;
  for (const k of g.keeps) {
    if (k.fallen) continue;
    const f = sampleFlow(g.nav.invGround, getKeepFlow(g, k.def), inv.x, inv.y, inv);
    const d = f.ok ? f.dist : Infinity;
    if (d < bestD) { bestD = d; best = k.def; }
  }
  if (!best) best = nearestLiveKeep(g, inv.x, inv.y).def;
  inv._keepTgt = best;
  inv._keepTgtT = g.time;
  return best;
}
function invKeepFlow(g, inv) {
  const kf = g.keeps.length <= 1 ? getKeepFlow(g) : getKeepFlow(g, invKeep(g, inv));
  const ig = intactInnerGate(g);
  if (!ig) return kf;
  // Commit to your breach: the yard a unit fights in is the one its own breach opens
  // into. Units in the outer yard (or on their way in through a breach that leads there)
  // break the inner gate; they never walk back out to try another way round.
  let side = courtSide(g, inv.x, inv.y);
  if (side === 0 && inv.segId && g.breached.has(inv.segId)) {
    const seg = getSegment(g, inv.segId);
    if (seg && seg.entryPoint) side = courtSide(g, seg.entryPoint.x, seg.entryPoint.y);
  }
  if (side === 2) return kf;
  if (side === 1) return getSegmentFlow(g, ig.id) || kf;
  // still outside with its own wall standing: any way to the hold, else the inner gate
  if (sampleFlow(g.nav.invGround, kf, inv.x, inv.y, inv).ok) return kf;
  return getSegmentFlow(g, ig.id) || kf;
}

function keepGoal(g, inv) {
  const k = invKeep(g, inv);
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
  // standing in a breach gap counts as being on the side the gap opens into: hunting
  // across the castle from there means walking back out against the incoming crowd
  let side = courtSide(g, inv.x, inv.y);
  if (side === 0 && inv.layer === 0) {
    for (const id of g.breached) {
      const seg = getSegment(g, id);
      if (seg && seg.entryPoint && pointInRectPad(inv.x, inv.y, seg, 4)) { side = courtSide(g, seg.entryPoint.x, seg.entryPoint.y); break; }
    }
  }
  let best = null;
  let bestScore = Infinity;
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    if (d.layer !== inv.layer) continue;
    if (courtSide(g, d.x, d.y) !== side) continue;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (dd < bestScore) { bestScore = dd; best = d; }
  }
  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && courtSide(g, c.x, c.y) === side) {
    const dd = dist(inv.x, inv.y, c.x, c.y) - 50;
    if (dd < bestScore) { bestScore = dd; best = c; }
  }
  return best;
}

function collectLiveL1Targets(g) {
  const targets = [];
  for (const d of g.defenders) {
    if (d.state !== 'death' && !d.remove && d.layer === 1) targets.push(d);
  }
  const c = g.commander;
  if (!c.dead && c.layer === 1) targets.push(c);
  return targets;
}

function countActiveRampartRaiders(g) {
  if (g._rampartRaidT === g.time) return g._rampartRaidCount || 0;
  let n = 0;
  for (const u of g.invaders) {
    if (u.remove || u.state === 'death') continue;
    if (u.breachOrder === 'ramparts' || u.stairAssaultId || (u.descending && u.descending.dir === 'up')
        || (u.layer === 1 && (u.rampartRaidUntil || 0) > g.time)) {
      n++;
    }
  }
  g._rampartRaidT = g.time;
  g._rampartRaidCount = n;
  return n;
}

function scoreStairForL1(g, inv, s, l1Targets, congestion) {
  if (!layer1Walkable(g, s.topPt.x, s.topPt.y) || invaderSolidAt(g, s.botPt.x, s.botPt.y)) return Infinity;
  let bestTgtScore = Infinity;
  for (const t of l1Targets) {
    const td = l1PathDist(g, s.topPt.x, s.topPt.y, t.x, t.y, 640);
    if (!Number.isFinite(td)) continue;
    const rangedBonus = (t.cfg && t.cfg.ranged) ? 55 : 0;
    const towerBonus = getTowerBonusAt(g.castle, t.x, t.y).onTower ? 45 : 0;
    const ts = td * 0.55 - rangedBonus - towerBonus;
    if (ts < bestTgtScore) bestTgtScore = ts;
  }
  if (bestTgtScore === Infinity) return Infinity;
  return dist(inv.x, inv.y, s.botPt.x, s.botPt.y) + bestTgtScore + congestion;
}

function findReachableL1Stair(g, inv, l1Targets, excludeStairId = null) {
  if (!l1Targets.length) return null;
  g.nav.ensureBuilt(g);
  const mySide = courtSide(g, inv.x, inv.y);
  const load = new Map();
  for (const u of g.invaders) {
    if (u === inv || u.remove || u.state === 'death' || !u.stairAssaultId) continue;
    load.set(u.stairAssaultId, (load.get(u.stairAssaultId) || 0) + 1);
  }
  let best = null;
  let bestScore = Infinity;
  for (const s of g.castle.stairs) {
    if (excludeStairId && s.id === excludeStairId) continue;
    if (mySide > 0 && courtSide(g, s.botPt.x, s.botPt.y) !== mySide) continue;
    const sc = scoreStairForL1(g, inv, s, l1Targets, (load.get(s.id) || 0) * 42);
    if (sc < bestScore) { bestScore = sc; best = s; }
  }
  return best;
}

/**
 * Snapshots a locked tactical mission ('ramparts', 'court', or 'keep') the moment
 * a melee attacker enters the courtyard through a breach, parameterized by Warlord,
 * insideCount tier (1-10 / 11-20 / 20+), unit agility weight, and reachable L1 targets.
 */
function assignBreachOrder(g, inv) {
  if (inv.layer !== 0 || !inv.inCourt || inv.breachOrder || inv.viaStair || inv.role === 'archer') return;

  const insideN = Math.max(1, g.insideCount || 0);
  const doc = getBreachDoctrine(g.directorId);
  const [baseRamp, baseKeep] = insideN <= 10 ? doc.low : (insideN <= 20 ? doc.mid : doc.flood);

  let rampP = baseRamp;
  const keepP = baseKeep;

  const canClimb = !inv.cfg.noClimb && !inv.cfg.sapper && !inv.routing && g.time >= (inv.rampartClearCd || 0);
  let candStair = null;

  if (canClimb) {
    const l1Targets = collectLiveL1Targets(g);
    if (l1Targets.length > 0) {
      const mySide = courtSide(g, inv.x, inv.y);
      const c = g.commander;
      let hasCourtDef = !c.dead && c.layer === 0 && inCourtyard(g, c.x, c.y)
        && (mySide === 0 || courtSide(g, c.x, c.y) === mySide);
      if (!hasCourtDef) {
        for (const d of g.defenders) {
          if (d.state === 'death' || d.remove || d.layer !== 0 || !inCourtyard(g, d.x, d.y)) continue;
          if (mySide === 0 || courtSide(g, d.x, d.y) === mySide) { hasCourtDef = true; break; }
        }
      }
      if (!hasCourtDef) rampP += 0.20;

      if (AGILE_FLANKERS.has(inv.type)) rampP += 0.10;
      else if (HEAVY_LINEBREAKERS.has(inv.type) && !doc.heavyClimbs) rampP = Math.max(0.02, rampP - 0.10);

      const cap = Math.min(doc.cap, Math.max(2, l1Targets.length * 2));
      if (countActiveRampartRaiders(g) < cap) {
        candStair = findReachableL1Stair(g, inv, l1Targets);
      }
    }
  }
  rampP = candStair ? clamp(rampP, 0, 0.85) : 0;

  const r = inv.rampartRoll ?? g.rng.next();
  if (r < rampP && candStair) {
    inv.breachOrder = 'ramparts';
    inv.breachOrderAt = g.time;
    inv.stairAssaultId = candStair.id;
    g._rampartRaidT = -1;
    if (!g._breachRampartBarked && doc.bark) {
      g._breachRampartBarked = true;
      bark(g, doc.bark, { mood: 'taunt', gap: 5 });
    }
    emitPopup(g.fx, candStair.botPt.x, candStair.botPt.y - 14, 'TO THE WALLS', '#f59e0b', 10, {
      tag: `breach_stairs_${candStair.id}`,
      cooldown: 10,
      radius: 200,
    });
  } else if (r < rampP + keepP) {
    inv.breachOrder = 'keep';
    inv.breachOrderAt = g.time;
  } else {
    inv.breachOrder = 'court';
    inv.breachOrderAt = g.time;
  }
}

function pickCourtyardAscentStair(g, inv) {
  if (inv.layer !== 0 || !inv.inCourt || inv.breachOrder !== 'ramparts'
      || inv.routing || inv.cfg.noClimb || inv.cfg.sapper || inv.role === 'archer') {
    inv.stairAssaultId = null;
    return null;
  }

  const l1Targets = collectLiveL1Targets(g);
  if (!l1Targets.length) {
    inv.breachOrder = 'court';
    inv.stairAssaultId = null;
    return null;
  }

  g.nav.ensureBuilt(g);
  if (inv.stairAssaultId) {
    const cur = g.castle.stairs.find((s) => s.id === inv.stairAssaultId);
    const mySide = courtSide(g, inv.x, inv.y);
    if (cur && (mySide === 0 || courtSide(g, cur.botPt.x, cur.botPt.y) === mySide)
        && Number.isFinite(scoreStairForL1(g, inv, cur, l1Targets, 0))) {
      return cur;
    }
  }

  const best = findReachableL1Stair(g, inv, l1Targets);
  if (!best) {
    inv.breachOrder = 'court';
    inv.stairAssaultId = null;
    return null;
  }
  inv.stairAssaultId = best.id;
  return best;
}

function invaderGoal(g, inv) {
  if (invaderIsKeepRush(g, inv) || ((inv.chaseCd || 0) > 0 && (g.insideCount || 0) >= KEEP_ASSAULT.minInside)) {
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
/**
 * Open ground an archer can walk to (down the flow field) and shoot `goal` from: the spot
 * beside the target (fx, fy) when that is open, else the reachable ground within 85% of its
 * range of the target that is nearest the archer (rings round the target; an archer outside
 * the walls skips the castle's footprint). Null: none.
 */
function archerFiringSpot(g, inv, goal, fx, fy) {
  const outside = !inv.inCourt && inv.layer === 0;
  const open = (x, y) => !invaderSolidAt(g, x, y) && isOnBattlefield(x, y, 12)
    && !(outside && isInOuterFootprint(g.castle, x, y, 0) && !isInBreachGap(g, x, y));
  if (open(fx, fy) && flowToward(g, inv, fx, fy).ok) return { x: fx, y: fy };
  const R = inv.cfg.range * 0.85;
  const cands = [];
  for (const r of [R * 0.5, R * 0.75, R]) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = goal.x + Math.cos(a) * r;
      const y = goal.y + Math.sin(a) * r;
      if (open(x, y)) cands.push({ x, y, d: dist(inv.x, inv.y, x, y) });
    }
  }
  cands.sort((p, q) => p.d - q.d);
  for (let n = 0; n < Math.min(4, cands.length); n++) {
    if (flowToward(g, inv, cands[n].x, cands[n].y).ok) return { x: cands[n].x, y: cands[n].y };
  }
  return null;
}

function archerCanShootTarget(g, inv, target) {
  if (inv.layer === 1 || inv.inCourt) return true;
  if (target.layer === 1) return true;

  const c = g.castle;
  const steps = 16;

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = inv.x + (target.x - inv.x) * t;
    const py = inv.y + (target.y - inv.y) * t;

    if (pointInAnyKeep(c, px, py, 0)) return false;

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

/**
 * A wooden inner gate a ranged invader in the courtyard can shoot (it bars the way to the hold);
 * null when there is none standing, or the shooter is not on the courtyard side of it.
 */
function woodenGateFor(g, inv) {
  if (inv.layer !== 0 || !inv.cfg.proj) return null;
  const ig = intactInnerGate(g);
  if (!ig || !ig.wooden) return null;
  if (courtSide(g, inv.x, inv.y) !== 1) return null;
  return ig;
}

/**
 * Shoot the wooden gate when in range; otherwise walk up to bow range of it.
 * Returns false when there is no such gate to deal with.
 */
function shootWoodenGate(g, inv, dt, approach = true) {
  const ig = woodenGateFor(g, inv);
  if (!ig) return false;
  const np = nearestPointOnRect(inv.x, inv.y, ig);
  const d = dist(inv.x, inv.y, np.x, np.y);
  const range = inv.cfg.range * 0.9;
  if (d > range) {
    if (!approach) return false;
    inv.dbg = 'gate-approach';
    endAttack(inv);
    // fan out across the courtyard in front of the gate rather than queueing at its face
    const lat = ((inv.id % 7) - 3) * 18;
    const tx = ig.dockPoint.x + range * 0.55;
    const ty = clamp(ig.dockPoint.y + lat, ig.y - 40, ig.y + ig.h + 10);
    invaderNavigateTo(g, inv, tx, ty, inv.speed, dt, 0.7);
    tickLocomotion(inv, dt, true, inv.speed);
    return true;
  }
  inv.dbg = 'gate-shoot';
  inv.crowdWait = false;
  inv._aimTarget = { x: np.x, y: np.y };
  if (np.x < inv.x - 2) setFacing(g, inv, -1);
  else if (np.x > inv.x + 2) setFacing(g, inv, 1);
  beginAttack(inv);
  if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
    const proj = inv.cfg.proj || 'arrow';
    const aimY = clamp(np.y + ((inv.id % 5) - 2) * 9, ig.y + 8, ig.y + ig.h - 8) + 10;
    fireProjectile(g, inv, { x: np.x + 4, y: aimY, entity: null, kind: 'ground' }, proj, inv.dmg, {
      faction: 'invader', ownerType: inv.type, arc: inv.cfg.arrowArc, targetKind: 'segment', segId: ig.id,
    });
    sfx(g, proj === 'greenbolt' ? 'shamanZap' : 'bowTwang');
  }
  return true;
}

function updateArcher(g, inv, dt) {
  const c = g.commander;
  const best = pickArcherTarget(g, inv, dt);
  // nobody to shoot: a wooden gate barring the courtyard is fair game
  if (!best && shootWoodenGate(g, inv, dt)) return;

  if (best) {
    inv.idleShootT = 0;
    inv._chaseFails = 0;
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
        chill: inv.cfg.chill || null,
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
        const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv);
        if (!flow.ok && breachDescent(g, inv, inv.speed, dt)) { tickLocomotion(inv, dt, true, inv.speed); return; }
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

  // two failed chases in a row (no shot fired since): that target can't be reached from
  // out here, so stop trying and let the idle timer send it in through a breach. Ten
  // seconds on, the field has changed (a target moved, a breach opened): it tries again
  if ((inv._chaseFails || 0) >= 2 && g.time > (inv._chaseCd || 0) + 10) inv._chaseFails = 0;
  if (goal && gd > inv.cfg.range * 0.85 && g.time >= (inv._chaseCd || 0) && (inv._chaseFails || 0) < 2) {
    const gx = goal.x - inv.x;
    const gy = goal.y - inv.y;
    const gLen = Math.hypot(gx, gy) || 1;
    const lat = ((inv.id % 7) - 3) * 16;
    const fx = goal.x + (-gy / gLen) * lat;
    const fy = goal.y + (gx / gLen) * lat;
    // walk to open ground within bowshot of the target, down the flow field. A defender up
    // on a wall-walk or a tower stands in a wall cell the field never reaches, so the spot
    // is the first reachable ground on the line from the target back toward the archer
    // (re-picked every half second as the target moves; a tenth when none was found, as
    // the flow fields build a few per tick)
    if (!inv._chaseSpot || g.time - inv._chaseSpot.t > (Number.isFinite(inv._chaseSpot.x) ? 0.5 : 0.1)) {
      inv._chaseSpot = { t: g.time, ...(archerFiringSpot(g, inv, goal, fx, fy) || { x: NaN, y: NaN }) };
    }
    const tx = inv._chaseSpot.x;
    const ty = inv._chaseSpot.y;
    const canWalk = Number.isFinite(tx);
    if (canWalk) invaderNavigateTo(g, inv, tx, ty, inv.speed, dt, 0.85, ARCHER_QUEUE);
    // chase while it gets closer; no progress for 1.2 s (a wall between, or jostling in a
    // crowd) means it can't get there from here: drop the chase for a few seconds
    if (g.time - (inv._chaseTick ?? -9) > 0.5) { inv._chaseBest = Infinity; inv._chaseT = g.time; }
    inv._chaseTick = g.time;
    if (gd < inv._chaseBest - 3) { inv._chaseBest = gd; inv._chaseT = g.time; }
    // a chase is not a shot: the idle clock keeps running, so a chase that never gets
    // it in range can't hold it outside forever
    if (g.time - inv._chaseT < 1.2) {
      inv.idleShootT = (inv.idleShootT || 0) + dt;
      tickLocomotion(inv, dt, canWalk, inv.speed);
      return;
    }
    inv._chaseCd = g.time + 5;
    inv._chaseFails = (inv._chaseFails || 0) + 1;
    // the ground a chase won is its firing spot now: walking back to the old one, then out
    // again at the next defender in sight, went back and forth
    inv.holdX = inv.x; inv.holdY = inv.y;
    inv._keepPost = { x: inv.x, y: inv.y };
  }

  // Already inside with nothing in sight: never wander back out to the skirmish line or a
  // wall face; take a firing post near the keep, where its defenders will show themselves.
  if (inv.inCourt) {
    inv.idleShootT = ARCHER_IDLE_ASCENT;
    // the firing post is where it settled (crowd spacing places neighbours), as long as
    // that stays near its spot at the keep — not the exact spot, or crowds pace forever
    // (wherever the crowd shoves it, as long as the keep stays within bowshot)
    let kg = keepGoal(g, inv);
    const kr = invKeep(g, inv);
    const kp = inv._keepPost && nearestPointOnRect(inv._keepPost.x, inv._keepPost.y, kr);
    if (kp && dist(inv._keepPost.x, inv._keepPost.y, kp.x, kp.y) <= inv.cfg.range) kg = inv._keepPost;
    const kd = dist(inv.x, inv.y, kg.x, kg.y);
    inv._holdWalk = inv._holdWalk ? kd > 14 : kd > 30;
    // close to the spot but blocked by archers already standing there: stand here instead
    if (inv._holdWalk && kd < 80 && (inv._postBlockT || 0) > 1) inv._holdWalk = false;
    if (inv._holdWalk) {
      inv.dbg = 'archer-keep-post';
      // "blocked" = no real progress towards the spot for a while (jostling isn't progress)
      if (kd < (inv._postBest ?? Infinity) - 3) { inv._postBest = kd; inv._postBlockT = 0; }
      else inv._postBlockT = (inv._postBlockT || 0) + dt;
      // further out, the attackers packing the way to the hold: queue until it opens
      if (crowdStalled(g, inv, kd)) { inv.dbg = 'archer-keep-wait'; tickLocomotion(inv, dt, false, 0); return; }
      const kf = sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
      if (kd > 120 && kf.ok && (kf.vx !== 0 || kf.vy !== 0)) invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
      else invaderNavigateTo(g, inv, kg.x, kg.y, inv.speed, dt, 0.6, ARCHER_QUEUE);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      inv.dbg = 'archer-keep-hold';
      inv._postBlockT = 0;
      inv._postBest = Infinity;
      inv._keepPost = { x: inv.x, y: inv.y };
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }

  // Nothing shootable from outside: hold skirmish line for ~15s, then seek a way inside/up.
  inv.idleShootT = (inv.idleShootT || 0) + dt;
  if (inv.idleShootT < ARCHER_IDLE_ASCENT) {
    const hd = dist(inv.x, inv.y, inv.holdX, inv.holdY);
    // once on the skirmish line, the spot it stands on is its hold: archers sent to the
    // same stretch of line spread out by crowd spacing instead of walking back to one point
    const shouldWalk = inv._holdWalk ? hd > 14 : hd > 26;
    inv._holdWalk = shouldWalk;
    if (shouldWalk) {
      invaderNavigateTo(g, inv, inv.holdX, inv.holdY, inv.speed, dt, 0.6, ARCHER_QUEUE);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      inv.holdX = inv.x;
      inv.holdY = inv.y;
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }

  // 15s inactivity reached: advance through a breach if open, or climb a nearby ladder/tower bridge.
  if ((inv.seekCd || 0) > 0) inv.seekCd -= dt;
  const canSeek = inv.layer === 0 && !inv.inCourt;
  const ascent = canSeek && (inv.seekCd || 0) <= 0 ? findClimbableAscent(g, inv, null, 450) : null;

  if (!inv.inCourt && g.breached.size > 0) {
    g.nav.ensureBuilt(g);
    const kf = sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
    // walk in through the breach however far it is, unless a ladder/bridge is the shorter way up
    let viaBreach = kf.ok && (kf.vx !== 0 || kf.vy !== 0);
    if (viaBreach && ascent && kf.dist >= 22) {
      const slot = getSlot(g, ascent.slotId);
      const gp = slot ? slot.groundPt : ascent;
      viaBreach = kf.dist * 16 <= dist(inv.x, inv.y, gp.x, gp.y) * 1.3;
    }
    if (viaBreach) {
      // the ground it has won is its skirmish line now; a shot fired from the breach resets
      // the idle clock, and walking back out to the old line from there, then in again at the
      // next defender in sight, went back and forth for ever
      inv.holdX = inv.x; inv.holdY = inv.y;
      inv.dbg = 'archer-breach';
      // the hold's attackers packing the way in: stand a moment, then try again
      if (crowdStalled(g, inv, kf.dist * 16)) { inv.dbg = 'archer-breach-wait'; tickLocomotion(inv, dt, false, 0); return; }
      invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
  }

  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    takeAscent(g, inv, ascent);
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
    const walkSeg = inv._holdWalk ? sd > 12 : sd > 24;
    inv._holdWalk = walkSeg;
    if (walkSeg) {
      invaderNavigateTo(g, inv, p.x, p.y, inv.speed, dt, 0.6, ARCHER_QUEUE);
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
    if (updateBonePile(g, inv, dt, (gg, u) => finishInvaderDeath(gg, u, 'defender_commander'))) return;
    inv.deathT += dt;
    inv.phase = clamp(inv.deathT / 0.85, 0, 1);
    if (inv.deathT > 1.5) inv.remove = true;
    return;
  }

  if (stepFall(g, inv, dt)) return; // dropping from a broken ladder

  if (inv.routing) {
    endAttack(inv);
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
          const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv);
          if (!flow.ok && breachDescent(g, inv, inv.speed * 1.25, dt)) { tickLocomotion(inv, dt, true, inv.speed * 1.25); return; }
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
  if (inv.layer === 0 && inv.inCourt && !inv.breachOrder && !inv.viaStair && inv.role !== 'archer') {
    assignBreachOrder(g, inv);
  }
  inv._aimTarget = null;
  inv._meleeAnchor = null;
  if (!inv.entered && (inv.layer === 1 || isInsideNavBounds(inv.x, inv.y, 16))) inv.entered = true;
  if (isHorde(inv) && updateOrkTraits(g, inv, dt)) return;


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
          const wantWalk = inv._queueWalk ? qd > 5 : qd > 14;
          let walked = false;
          if (wantWalk) {
            const arrived = invaderToward(g, inv, qSpot.x, qSpot.y, inv.speed * 0.75, dt);
            walked = !arrived;
          }
          inv._queueWalk = walked;
          tickLocomotion(inv, dt, walked, walked ? inv.speed * 0.75 : 0);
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
  const baseMeleeR = invaderIsKeepRush(g, inv) ? 36 : (isHorde(inv) ? orkMeleeRange(inv) : 140);
  const meleeR = (inv.layer === 0 && inv.breachOrder === 'ramparts' && inv.stairAssaultId) ? Math.min(baseMeleeR, 46) : baseMeleeR;
  let melee = findInvaderMeleeTarget(g, inv, meleeR);
  // after a failed chase it stops chasing for a while, but still fights whoever is in reach
  if (melee && (inv.chaseCd || 0) > 0 && dist(inv.x, inv.y, melee.x, melee.y) > inv.cfg.range + 4 + reachBonus(g, melee.ref)
      && !(inv._hitBy === melee.ref.id && g.time - (inv._hitT || -9) < 1.5)) melee = null;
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
    const meleeHold = inv.attacking ? 6 : 0;
    const bonus = reachBonus(g, melee.ref);
    if (dd <= inv.cfg.range + meleeHold + bonus) {
      inv.dbg = 'melee-unit';
      inv.stuckT = 0;
      inv._chaseStall = 0;
      inv.chaseCd = 0;
      inv._meleeAnchor = { kind: 'unit', x: melee.x, y: melee.y, maxR: inv.cfg.range - 0.5 + bonus };
      if (inv.layer === 0 && melee.ref.layer === 0) { holdMeleeSlot(g, inv, melee.ref); inv.crowdWait = false; }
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
    if (inv.layer === 0 && melee.ref.layer === 0) { meleeViaSlot(g, inv, melee, dd, dt); return; }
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
      } else if (inv.layer === 1 && !layer1FlowTo(g, inv, melee.x, melee.y, inv.speed * 0.28, dt, 0.55)) {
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
      // no headway toward the fight for a second (the crowd round it): stand, then try again
      if (inv.layer === 0 && crowdStalled(g, inv, dd)) {
        inv.dbg = 'chase-wait';
        endAttack(inv);
        tickLocomotion(inv, dt, false, 0);
        return;
      }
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
      if (inv.layer === 1 && layer1FlowTo(g, inv, chaseX, chaseY, inv.speed, dt, 0.65)) {
        // (down the wall-walk's flow field)
      } else if (inv.layer === 1) {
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

  // On a hold's walled platform: go for the hold itself.
  if (inv.layer === 1 && onKeepPlatform(g.castle, inv.x, inv.y, 2)) {
    keepPlatformAssault(g, inv, dt);
    return;
  }

  // Rampart invaders follow the Layer-1 stair flow field to the nearest reachable
  // staircase and descend cleanly into the courtyard.
  if (inv.layer === 1) {
    for (const s of g.castle.stairs) {
      if (dist(inv.x, inv.y, s.topPt.x, s.topPt.y) <= 12) {
        if (inv.breachOrder === 'ramparts') inv.breachOrder = 'court';
        inv.stairAssaultId = null;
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
      const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv);
      if (!flow.ok && breachDescent(g, inv, inv.speed, dt)) { tickLocomotion(inv, dt, true, inv.speed); return; }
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
    const kf = sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
    if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
      invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
    } else {
      { const kk = invKeep(g, inv); invaderToward(g, inv, kk.x + kk.w * 0.5, kk.y + kk.h, inv.speed, dt); }
    }
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  const breached = g.breached.has(seg.id) || g.segmentHp[seg.id] <= 0;
  const keepFlow = g.breached.size > 0 ? sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv) : null;
  const nearBreachFlow = !!(keepFlow && keepFlow.ok && keepFlow.dist < 14);

  if (inv.inCourt || breached || nearBreachFlow) {
    if (!inv.inCourt) {
      endAttack(inv);
      const kf = keepFlow || sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
      const sepW = nearAnyBreach(g, inv.x, inv.y) ? 0.25 : 0.55;
      if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
        invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, sepW);
      } else {
        invaderNavigateTo(g, inv, seg.entryPoint.x, seg.entryPoint.y, inv.speed, dt, sepW);
      }
      inv.inCourt = inCourtyard(g, inv.x, inv.y);
      if (inv.inCourt && g.breached.size > 0) inv.viaBreach = true;
      if (inv.layer === 0 && inv.inCourt && !inv.breachOrder && !inv.viaStair && inv.role !== 'archer') {
        assignBreachOrder(g, inv);
      }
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
        const alt = findReachableL1Stair(g, inv, collectLiveL1Targets(g), inv.stairAssaultId);
        if (alt) {
          inv.stairAssaultId = alt.id;
        } else {
          inv.breachOrder = 'court';
          inv.stairAssaultId = null;
          inv.rampartClearCd = g.time + 6;
        }
        inv._stairUpStall = 0;
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
    if (goal.keep) {
      // the hold sits behind an inner gate that still stands: break it first
      const innerGate = blockingInnerGate(g, inv.x, inv.y);
      if (innerGate) {
        inv.crowdWait = false;
        hackWall(g, inv, innerGate, dt, false);
        return;
      }
      // a hold on a walled platform: climb the platform's stair, then strike it from the wall-walk
      // (the nearest of its stairs; each invader keeps the one it picked)
      const kStairs = keepStairsOf(g.castle);
      let kStair = null;
      if (kStairs.length) {
        kStair = kStairs.find((st) => st.id === inv._keepStairId) || null;
        if (!kStair) {
          kStair = kStairs.reduce((b, st) => (dist(inv.x, inv.y, st.botPt.x, st.botPt.y) < dist(inv.x, inv.y, b.botPt.x, b.botPt.y) ? st : b));
          inv._keepStairId = kStair.id;
        }
      }
      const kf = kStair ? keepFlow || sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv) : null;
      if (kf && kf.ok && kf.vx === 0 && kf.vy === 0) {
        // the hold's flow ends at the foot of every stair: one that brought it to another
        // stair's foot than the one it picked (the nearest as the crow flies, not by the way
        // round) takes that stair, or it walked off toward its own and the flow led it back
        const here = kStairs.reduce((b, st) => (dist(inv.x, inv.y, st.botPt.x, st.botPt.y) < dist(inv.x, inv.y, b.botPt.x, b.botPt.y) ? st : b));
        kStair = here;
        inv._keepStairId = here.id;
      }
      if (kStair) {
        inv.crowdWait = false;
        const sd = dist(inv.x, inv.y, kStair.botPt.x, kStair.botPt.y);
        if (sd <= 16) {
          inv.descending = { top: kStair.topPt, bot: kStair.botPt, dir: 'up', t: 0 };
          inv.attacking = false;
          inv.state = 'walk';
          return;
        }
        inv.dbg = 'keep-stair-walk';
        endAttack(inv);
        if (sd > 24 && kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
          invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt, 0.5);
        } else {
          invaderNavigateTo(g, inv, kStair.botPt.x, kStair.botPt.y, inv.speed, dt, 0.3);
        }
        tickLocomotion(inv, dt, true, inv.speed);
        return;
      }
      const k = invKeep(g, inv);
      const keepDist = rectDist(inv.x, inv.y, k);
      const keepHold = inv.attacking ? 6 : 0;
      if (keepDist <= inv.cfg.range + 4 + keepHold) {
        inv.crowdWait = false;
        inv._keepSampleT = null;
        inv.dbg = 'keep-atk';
        inv._meleeAnchor = { kind: 'keep', maxR: inv.cfg.range + 3, rect: k };
        const np = nearestPointOnRect(inv.x, inv.y, k);
        if (np.x < inv.x - 2) setFacing(g, inv, -1);
        else if (np.x > inv.x + 2) setFacing(g, inv, 1);
        beginAttack(inv);
        if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
          damageKeep(g, inv.dmg * (inv.type === 'ork_giant' ? 1.6 : 1), k);
          emitBurst(g.fx, inv.x, inv.y - 10, { count: 5, kind: 'debris', color: '#9a9484', speed: 70, life: 0.4, size: 2, gravity: 180 });
        }
        return;
      }

      // no headway toward the hold for a second (the crowd ahead) means wait, then try again:
      // the same rule from the hold's foot to the back of the queue
      {
        inv._chaseTickT = g.time;
        if (inv.crowdWait) {
          // step on once the space ahead toward the hold has opened
          if (g.time - (inv._keepProbeT ?? 0) >= QUEUE_MIN_S && roomAhead(g, inv, inv._wantX || 0, inv._wantY || 0)) {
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
        const kf = keepFlow || sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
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
  const ascent = (inv.seekCd || 0) <= 0 ? findClimbableAscent(g, inv, seg, ASCENT_RADIUS) : null;
  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    takeAscent(g, inv, ascent);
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

  hackWall(g, inv, seg, dt, true);
}

/** On the hold's walled platform: walk round the wall-walk to the hold and strike it. */
function keepPlatformAssault(g, inv, dt) {
  const k = invKeep(g, inv);
  const keepDist = rectDist(inv.x, inv.y, k);
  if (keepDist <= inv.cfg.range + 4 + (inv.attacking ? 6 : 0)) {
    inv.dbg = 'keep-atk';
    inv._meleeAnchor = { kind: 'keep', maxR: inv.cfg.range + 3, rect: k };
    const np = nearestPointOnRect(inv.x, inv.y, k);
    if (np.x < inv.x - 2) setFacing(g, inv, -1);
    else if (np.x > inv.x + 2) setFacing(g, inv, 1);
    beginAttack(inv);
    if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
      damageKeep(g, inv.dmg * (inv.type === 'ork_giant' ? 1.6 : 1), k);
      emitBurst(g.fx, inv.x, inv.y - 10, { count: 5, kind: 'debris', color: '#9a9484', speed: 70, life: 0.4, size: 2, gravity: 180 });
    }
    return;
  }
  inv.dbg = 'keep-ring-walk';
  endAttack(inv);
  // a striking spot beside the hold, spread along the side the invader is on
  const np = nearestPointOnRect(inv.x, inv.y, k);
  const spread = ((inv.id % 5) - 2) * 9;
  let sx = np.x;
  let sy = np.y;
  if (Math.abs(np.x - k.x) < 1 || Math.abs(np.x - (k.x + k.w)) < 1) sy = clamp(np.y + spread, k.y + 4, k.y + k.h - 4);
  else sx = clamp(np.x + spread, k.x + 4, k.x + k.w - 4);
  const ox = inv.x - sx;
  const oy = inv.y - sy;
  const ol = Math.hypot(ox, oy) || 1;
  const tx = sx + (ox / ol) * inv.cfg.range * 0.55;
  const ty = sy + (oy / ol) * inv.cfg.range * 0.55;
  g.nav.ensureBuilt(g);
  const td = Math.max(1, dist(inv.x, inv.y, tx, ty));
  if (layer1FlowTo(g, inv, tx, ty, inv.speed, dt, td < 12 ? 0.2 : 0.55)) {
    // (down the wall-walk's flow field)
  } else if (hasGridLOS(g.nav.invL1, inv.x, inv.y, tx, ty)) {
    layer1Steer(g, inv, (tx - inv.x) / td, (ty - inv.y) / td, inv.speed, dt, td < 12 ? 0.2 : 0.55);
  } else {
    const path = findGridPath(g.nav.invL1, inv.x, inv.y, tx, ty);
    const wp = path && path.length ? path[0] : { x: tx, y: ty };
    const dw = Math.max(0.5, dist(inv.x, inv.y, wp.x, wp.y));
    layer1Steer(g, inv, (wp.x - inv.x) / dw, (wp.y - inv.y) / dw, inv.speed, dt, 0.55);
  }
  tickLocomotion(inv, dt, true, inv.speed);
}

/** An attacker already striking stands at body contact between inv and its spot. */
function hackerAhead(g, inv, spot) {
  const sx = spot.x - inv.x;
  const sy = spot.y - inv.y;
  const sl = Math.hypot(sx, sy) || 1;
  const ra = bodyRadius(inv);
  let found = false;
  g.invaderGrid.forEachInRadius(inv.x, inv.y, ra + 24, (b) => {
    if (found || b === inv || !b.attacking || b.layer !== 0 || b.state === 'death' || b.remove) return;
    const bx = b.x - inv.x;
    const by = b.y - inv.y;
    const d = Math.hypot(bx, by);
    // touching it (a hand's breadth of slack), and it stands within 45 degrees of the way on
    if (d <= ra + bodyRadius(b) + 4 && (bx * sx + by * sy) / (d * sl || 1) > 0.7) found = true;
  });
  return found;
}

/**
 * Walk to a free place on the target's ring and fight from there; with the
 * ring full, hold just behind it, facing the fight, until a place frees up.
 */
function meleeViaSlot(g, inv, melee, dd, dt) {
  endAttack(inv);
  inv.stuckT = 0;
  inv.chaseCd = 0;
  const slot = claimMeleeSlot(g, inv, melee.ref);
  if (slot) {
    inv.dbg = 'melee-slot';
    inv.crowdWait = false;
    inv._chaseTickT = -9; // a walker like any other (the jam valve lets it squeeze through a crowd)
    invaderNavigateTo(g, inv, slot.x, slot.y, inv.speed, dt, 0.5, SLOT_QUEUE);
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }
  inv.dbg = 'melee-queue';
  inv.crowdWait = true;
  const hold = ringRadius(inv, melee.ref) + bodyRadius(inv) * 2 + 6;
  // its own place on the waiting ring; with that full too, the point on its own way in
  const spot = claimQueueSpot(g, inv, melee.ref, hold);
  const k = hold / Math.max(1, dd);
  const qx = spot ? spot.x : melee.x + (inv.x - melee.x) * k;
  const qy = spot ? spot.y : melee.y + (inv.y - melee.y) * k;
  if (spot ? Math.hypot(qx - inv.x, qy - inv.y) > 3 : dd > hold + 2) {
    invaderNavigateTo(g, inv, qx, qy, inv.speed, dt, 0.6);
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }
  if (melee.x < inv.x - 2) setFacing(g, inv, -1);
  else if (melee.x > inv.x + 2) setFacing(g, inv, 1);
  tickLocomotion(inv, dt, false, 0);
}

/** Open ground all along the straight line from (x0, y0) to (x1, y1), by the fine masonry test. */
function fineGroundClear(g, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(d / 3));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (invaderSolidAt(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}

/** Walk to a hack spot on `seg` and chop at it (outer walls, or an inner gate from the inside). */
function hackWall(g, inv, seg, dt, allowReroute) {
  // bowmen don't queue for an axe slot at a wooden gate: they shoot it from range
  if (seg.wooden && !inv.cfg.chip && shootWoodenGate(g, inv, dt)) return;
  // close to the wall, attackers claim a real hack spot (see hackSpotFor)
  const faceDistNow = wallFaceDist(g, seg, inv.x, inv.y);
  const claim = faceDistNow <= 95 ? hackSpotFor(g, seg, inv) : null;
  const stand = claim ? claim.pt : wallStandPoint(g, seg, inv);
  const dd = dist(inv.x, inv.y, stand.x, stand.y);
  if (claim && claim.wait) {
    // Overflow flank reroute: non-sapper melee attackers spill over to nearby
    // ladders/towers or less-crowded walls/breaches so mobs don't idle behind gates.
    const waitGoal = 2.5 + (inv.id % 5) * 0.35;
    if (allowReroute && !inv.cfg.sapper && g.time >= (inv._rerouteCd || 0)) {
      inv.hackWaitT = (inv.hackWaitT || 0) + dt;
      if (inv.hackWaitT >= waitGoal && g.castle.segments.length > 1) {
        inv.hackWaitT = 0;
        if (!inv.cfg.noClimb && (inv.seekCd || 0) <= 0) {
          const altAsc = findClimbableAscent(g, inv, null, 360);
          const altSlot = altAsc ? getSlot(g, altAsc.slotId) : null;
          if (altAsc && altSlot) {
            takeAscent(g, inv, altAsc);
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
          if (s.id === seg.id || s.inner) continue;
          const isBr = g.breached.has(s.id) || g.segmentHp[s.id] <= 0;
          const hasRam = g.sieges.some((e) => !e.remove && e.state !== 'destroyed' && e.kind === 'ram' && e.segId === s.id);
          const waitCount = g._hackLay && g._hackLay.get(s.id) ? g._hackLay.get(s.id).wait.size : 0;
          if (!isBr && !hasRam && !(curWaitCount >= 2 && waitCount < curWaitCount)) continue;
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
    inv._hackWaitWalk = inv._hackWaitWalk ? dd > 16 : dd > 28;
    if (inv._hackWaitWalk) {
      invaderNavigateTo(g, inv, stand.x, stand.y, inv.speed, dt, 0.65);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      const np = wallStrikePoint(g, seg, inv.x, inv.y);
      if (np.x < inv.x - 2) setFacing(g, inv, -1);
      else if (np.x > inv.x + 2) setFacing(g, inv, 1);
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }
  inv.hackWaitT = 0;
  inv._hackWaitWalk = false;
  // it strikes the wall only from within its own weapon's reach (see the wall contact line in
  // movement.js): the front row, standing against the stone, always reaches; the second row
  // only with a long weapon (a spear, a giant's club) over the front row's shoulders
  const segReach = wallStrikeReach(seg, inv);
  const hackHold = inv.attacking ? 3 : 0;
  const inReach = faceDistNow <= segReach + hackHold;
  // it closes up to its spot on the contact line before it swings (not from the edge of its
  // reach); one it cannot get to (a body in the way) it strikes from as near as it can, below.
  // A blow once begun lands while the wall is in reach: shoved off its spot by the crowd
  // mid-swing it steps back only after the blow (a troll's 1.9 s swing was lost every time)
  const midSwing = inv.attacking && !inv.hitFired;
  const atHackSpot = inReach && (midSwing || dd <= 2.5 + hackHold * 2);
  if (!atHackSpot && !inReach && dd <= 10 && inv.layer === 0 && claim && claim.rank === 1) {
    // its spot is in the second row and its weapon is short: it waits its turn there, facing
    // the wall, till a front-row spot opens (it is then promoted straight forward)
    inv.dbg = 'hack-backrow';
    inv.queueWait = g.time;
    endAttack(inv);
    const np = wallStrikePoint(g, seg, inv.x, inv.y);
    if (np.x < inv.x - 2) setFacing(g, inv, -1);
    else if (np.x > inv.x + 2) setFacing(g, inv, 1);
    tickLocomotion(inv, dt, false, 0);
    return;
  }
  // the hack line in front of a wall is a tight space: shoulder-to-shoulder spacing
  if (dd <= 70) inv._hackLineT = g.time;
  // a spot it cannot get any nearer to (a hacker of its own already stands
  // there, or it lies in the masonry of a slanted wall) while it is within reach of the wall
  // face: it hacks from where it stands instead of shouldering forward for ever
  const nearAsCan = !atHackSpot && inv.layer === 0 && dd <= 48 && (inv._jam || 0) >= 1 && inReach;
  if (!atHackSpot && !nearAsCan && inv.layer === 0 && dd <= 48
      && !openFor(g, inv, stand.x, stand.y) && hackerAhead(g, inv, stand)) {
    // its spot lies in the masonry of a slanted wall, past a hacker already at work shoulder
    // to it: it can come no nearer, so it waits its turn there
    inv.dbg = 'hack-queue';
    inv.queueWait = g.time;
    endAttack(inv);
    const np = wallStrikePoint(g, seg, inv.x, inv.y);
    if (np.x < inv.x - 2) setFacing(g, inv, -1);
    else if (np.x > inv.x + 2) setFacing(g, inv, 1);
    tickLocomotion(inv, dt, false, 0);
    return;
  }
  if (!atHackSpot && !nearAsCan) {
    inv.dbg = 'stand-walk';
    endAttack(inv);
    g.nav.ensureBuilt(g);
    // straight at the spot only when the nav grid sees it (a point-sampled line slips past
    // wall corners the grid knows about); otherwise follow the wall's flow
    // The grid's cells are coarser than the masonry: the row against a wall counts as blocked,
    // though a body stands there. The last pace to the contact line goes by the fine collision.
    const directWalk = dd <= 115 && (hasGridLOS(g.nav.invGround, inv.x, inv.y, stand.x, stand.y)
      || (dd <= 40 && fineGroundClear(g, inv.x, inv.y, stand.x, stand.y)));
    if (directWalk) {
      invaderSteer(g, inv, (stand.x - inv.x) / dd, (stand.y - inv.y) / dd, inv.speed, dt, dd < 8 ? 0 : 0.65);
    } else {
      // the wall's flow brings it to the hack line; along the line itself (where the flow
      // has nothing more to say) it paths to its own spot
      const sf = sampleFlow(g.nav.invGround, getSegmentFlow(g, seg.id), inv.x, inv.y, inv);
      if (sf.ok && sf.dist > 2 && (sf.vx !== 0 || sf.vy !== 0)) {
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
  // an inner gate swings shut the moment enemies set about it
  if (seg.inner) (g.gateAttackT || (g.gateAttackT = {}))[seg.id] = g.time;

  // Giants reach over the parapet and swat rampart defenders instead of stone.
  const swat = inv.cfg.reachUp ? giantRampartTarget(g, inv) : null;
  const np = wallStrikePoint(g, seg, inv.x, inv.y);
  const faceX = swat ? swat.x : np.x;
  if (faceX < inv.x - 2) setFacing(g, inv, -1);
  else if (faceX > inv.x + 2) setFacing(g, inv, 1);
  beginAttack(inv);
  if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
    if (swat) {
      invaderStrikeUnit(g, inv, swat);
    } else if (inv.cfg.chip > 0) {
      let chipDmg = inv.cfg.chip * g.diff.dmgMul * (inv.cfg.wallBreaker ? 1 : UNIT_WALL_DMG_MUL);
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
