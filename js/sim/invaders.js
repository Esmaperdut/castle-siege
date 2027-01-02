// js/sim/invaders.js
// Invader spawning, wall-occluded archer AI with 15s inactivity ascent,
// Shieldbearer aggro pull, rampart battlement sweeping, and ladder/tower climbing.

import { WORLD_W, WORLD_H, isInOuterFootprint, getTowerBonusAt, keepStairsOf, onKeepPlatform } from '../castles.js';
import { UNIT_TYPES } from '../unitArt.js';
import { ORK_UNIT_TYPES } from '../orkArt.js';
import {
  INVADERS, KEEP_ASSAULT, ARCHER_IDLE_ASCENT, SIEGE, INVADER_SPEED_MUL,
  bodyRadius, getBreachDoctrine, AGILE_FLANKERS, HEAVY_LINEBREAKERS, WIDE_ROAD,
  wallDmgMul, partOf,
} from '../config.js';
import { clamp, dist, rectDist, nearestPointOnRect, pointInRectPad, dirVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import {
  nid, sfxAt, blowOf, bark, getSegment, getSlot, boardPt, getSiege, getRoad, resolveRoad,
  registerInvader, setFacing, getInvader,
  nearestLiveKeep, reachBonus, noteMeleeHit,
} from './state.js';
import {
  inCourtyard, isInBreachGap, isOnBattlefield, isInsideNavBounds,
  invaderSolidAt, invaderToward, invaderSteer,
  layer1Walkable, layer1Toward, layer1Steer, invaderNavigateTo, layer1FlowTo, breachDescent,
  nearestStairTop, stepDescent, wallStandPoint, wayToWall, crowdDepth, wallStrikeReach, wallContactDepth, nearestSegmentTo,
  wallFaceDist, wallStrikePoint, courtSide, blockingInnerGate, intactInnerGate,
  onFallenWalk, dropIntoBreach, breachedSegs,
} from './movement.js';
import { inLineOfFire, unitHigh } from './lineOfFire.js';
import {
  hasGridLOS, findGridPath, sampleFlow, getKeepFlow, getStairFlow, getSegmentFlow,
} from './nav.js';
import { worthClimbing } from './walkways.js';
import {
  beginAttack, endAttack, holdOf, tickAttack, tickLocomotion,
  fireProjectile, applyDamage, damageSegment, damageKeep, finishInvaderDeath, stepFall,
} from './combat.js';
import {
  isOrk, initOrkFields, updateOrkTraits, orkDamageMul, orkMeleeExtras,
  giantRampartTarget, orkMeleeRange,
} from './orks.js';
import { updateBonePile } from './undead.js';
import { rideOn } from './charge.js';
import { driveThrough, startDig, stepDig, holdRite } from './tomb.js';
import { rampHasRoom, takeLane, workOnRamp } from './ramp.js';
import { TOMB_UNIT_TYPES } from '../tombMeta.js';
import { mourn } from './funeral.js';
import { flowToward } from './flow.js';
import { ringHasRoom, ringRadius, takeRoom, leaveRoom } from './slots.js';
import { wayToFoe, wayToPlace, wayToHold, wayInCost } from './crowd.js';
import { UNDEAD_UNIT_TYPES } from '../undeadMeta.js';
import { LILY_UNIT_TYPES } from '../lilyMeta.js';
import { DWARF_UNIT_TYPES } from '../dwarfMeta.js';
import { serveCannon, setKeg, grudgeMul } from './dwarfs.js';
import { knockBack } from './knock.js';
import { updateLilyTraits, getsUp, bannerUp } from './lily.js';
import { updateFlight, fallFromAir } from './flight.js';
import { startScale, stepScale } from './nightflight.js';
import { pricked } from './courtGuard.js';
import { DROWNED_UNIT_TYPES } from '../drownedMeta.js';
import { GROVE_UNIT_TYPES } from '../groveMeta.js';
import { growTree, plantHedge } from './grove.js';
import { standsStill } from './woods.js';
import { followStag, updateStag } from './hunt.js';
import { shapeInvader } from './unitShape.js';

/** Orks and the Undead share the horde trait layer (frenzy, cleave, pounce, aggro range…). */

function isHorde(inv) {
  const f = inv && inv.cfg && inv.cfg.faction;
  return f === 'ork' || f === 'undead' || f === 'lily' || f === 'dwarf' || f === 'tomb' || f === 'drowned' || f === 'grove';
}

export function hitPhaseOf(type) {
  const m = UNIT_TYPES[type] || ORK_UNIT_TYPES[type] || UNDEAD_UNIT_TYPES[type] || LILY_UNIT_TYPES[type] || DWARF_UNIT_TYPES[type] || TOMB_UNIT_TYPES[type] || DROWNED_UNIT_TYPES[type] || GROVE_UNIT_TYPES[type];
  return m ? m.hitPhase : 0.5;
}

/** The Three Sisters: how many of her heads are still up. */
export const headsOf = (u) => Math.max(1, Math.ceil(u.cfg.heads.length * u.hp / u.maxHp - 1e-6));

/** Each head bites in its turn of the swing, and each a man of its own while there are any. */
function biteHeads(g, inv) {
  const { heads, range } = inv.cfg, was = inv._bitAt || 0, now = inv.phase;
  if (now < was) inv._bitten = null;
  inv._bitAt = now;
  for (let i = heads.length - headsOf(inv); i < heads.length; i++) {
    if (!(heads[i] <= now && (heads[i] > was || now < was))) continue;
    const bitten = inv._bitten || (inv._bitten = []), all = [];
    const near = (d) => { if (d.state !== 'death' && !d.remove && !d.dead && d.layer === inv.layer && dist(inv.x, inv.y, d.x, d.y) < range + 14) all.push(d); };
    g.defenderGrid.forEachInRadius(inv.x, inv.y, range + 14, near);
    near(g.commander);
    if (!all.length) return;
    all.sort((a, b) => bitten.includes(a.id) - bitten.includes(b.id) || dist(inv.x, inv.y, a.x, a.y) - dist(inv.x, inv.y, b.x, b.y));
    const d = all[0];
    bitten.push(d.id);
    emitBurst(g.fx, d.x, d.y - 12, { count: 6, kind: 'spark', color: '#ffd9a0', speed: 100, life: 0.3, size: 2 });
    sfxAt(g, inv, blowOf(inv.type), true);
    applyDamage(g, { ref: d, kind: 'unit', x: d.x, y: d.y }, inv.dmg, inv.type);
    if (d.cfg && !d.cfg.ranged) noteMeleeHit(g, d, inv);
  }
}

/** Lands a melee blow from an invader on a unit target (mob courage, cleave, stomp). */
function invaderStrikeUnit(g, inv, target) {
  if (inv.cfg.heads) return; // (biteHeads)
  const heavy = inv.type === 'invader_knight' || inv.type === 'ork_black' || inv.type === 'ork_troll' || inv.type === 'ork_giant' || inv.type === 'ork_boyz'
    || inv.type === 'undead_rider' || inv.type === 'undead_hulk' || ((inv.cfg.faction === 'lily' || inv.cfg.faction === 'dwarf' || inv.cfg.faction === 'tomb' || inv.cfg.faction === 'drowned' || inv.cfg.faction === 'grove') && inv.dmg >= 15);
  let dmg = inv.dmg * (isOrk(inv) ? orkDamageMul(g, inv) : grudgeMul(g, inv));
  // wolf riders: the first bite after a run is a pounce
  if (inv.cfg.pounce) {
    if ((inv._runDist || 0) >= inv.cfg.pounce.dist) {
      dmg *= inv.cfg.pounce.mul;
    }
    inv._runDist = 0;
  }
  emitBurst(g.fx, target.x, target.y - 12, { count: 5, kind: 'spark', color: '#ffd9a0', speed: 90, life: 0.25, size: 1.8 });
  sfxAt(g, inv, blowOf(inv.type), heavy);
  applyDamage(g, target, dmg, inv.type);
  // the Headsman: whoever that leaves badly hurt, he finishes (the Commander is not one of those)
  const left = inv.cfg.behead && target.ref && target.ref !== g.commander ? target.ref : null;
  if (left && left.state !== 'death' && left.hp > 0 && left.hp < left.maxHp * inv.cfg.behead) {
    applyDamage(g, target, left.hp + (left.ward || 0) + 1, inv.type);
    emitBurst(g.fx, target.x, target.y - 16, { count: 8, kind: 'spark', color: '#e9ecf4', speed: 130, life: 0.3, size: 2.2 });
  }
  if (target.ref && target.ref.cfg && !target.ref.cfg.ranged) noteMeleeHit(g, target.ref, inv);
  if (isHorde(inv)) orkMeleeExtras(g, inv, target, dmg);
  if (inv.cfg.shove && target.ref) {
    inv._blows = (inv._blows || 0) + 1;
    if (inv._blows % inv.cfg.shove.every === 0) knockBack(g, inv, target.ref, inv.cfg.shove.push);
  }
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
  shapeInvader(inv); // (every field it will use, so all attackers share one object shape)
  if (isHorde(inv)) initOrkFields(g, inv);
  registerInvader(g, inv);
  return inv;
}

function l1PathDist(g, sx, sy, tx, ty, maxWalk = 420) {
  const straight = dist(sx, sy, tx, ty);
  if (straight > maxWalk) return Infinity;
  g.nav.ensureBuilt(g);
  if (hasGridLOS(g.nav.invL1, sx, sy, tx, ty)) return straight;
  // (the walks round are remembered, from one stretch of rampart to the next, until a wall changes)
  if (!g._l1Walks || g._l1Walks.version !== g.nav.version) g._l1Walks = { version: g.nav.version, of: new Map() };
  const key = [sx, sy, tx, ty, maxWalk].map((v) => v >> 4).join();
  let d = g._l1Walks.of.get(key);
  if (d === undefined) g._l1Walks.of.set(key, d = l1Walk(g, sx, sy, tx, ty, maxWalk));
  return d;
}

function l1Walk(g, sx, sy, tx, ty, maxWalk) {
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

/** A foe worth walking to: a place left round it, and not one it just failed to get to. */
function roomToFight(g, inv, ref) {
  if (inv._giveUpId === ref.id && g.time < (inv._giveUpT || 0)) return false;
  return ringHasRoom(g, inv, ref);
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
    if (dd <= inv.cfg.range + 6) return dd;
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
    if (inv.layer === 0) return n * 6;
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
    const aggroBonus = inv.cfg.hunts === 'bow' || (inv.cfg.fly && inv.cfg.fly.hunts === 'bow') ? (d.cfg && d.cfg.ranged ? 90 : 0)
      : (!keepRush && partOf(d) === 'defender_shieldbearer' && effD <= 75) ? 42 : 0;
    const l1Priority = rampartSweep
      ? ((getTowerBonusAt(g.castle, d.x, d.y).onTower ? 70 : 0) + (d.cfg && d.cfg.ranged ? 55 : 0))
      : 0;
    const sticky = d.id === inv._meleeTargetId ? 26 : 0;
    const inReach = engaged(d, dd);
    if (!inReach && inv.layer === 0 && !roomToFight(g, inv, d)) return;
    const score = inReach ? dd - ENGAGED
      : effD - aggroBonus - l1Priority - sticky + slotPenalty(d);
    if (score < bestScore) { bestScore = score; best = { ref: d, kind: 'unit', x: d.x, y: d.y }; }
  });

  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && (inv.layer === 1 || invInBreach || courtSide(g, c.x, c.y) === invInside)) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd <= searchR) {
      const effD = resolveL1Dist(c.x, c.y, dd);
      if (Number.isFinite(effD) && (inv.layer === 1 || engaged(c, dd) || roomToFight(g, inv, c))) {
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
    if (lockedRef && lockedRef.layer === inv.layer && (inv.layer === 1 || roomToFight(g, inv, lockedRef))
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
/** How many climb it at once, and how long each takes to the top. */
const lifts = (s) => (s.kind === 'tower' ? SIEGE.tower.capacity || 3 : s.capacity || 2);
const climbTime = (s) => (s.kind === 'tower' ? SIEGE.tower.stairClimb + SIEGE.tower.bridgeWalk : s.climbDur);
const ascentCap = (s) => Math.ceil(ASCENT_WINDOW / liftTime(s));
/** s between one man off the ground on this engine and the next. */
const liftTime = (s) => s.every || climbTime(s) / lifts(s);
/** s till `inv` is at the hold by way of engine `s`: the walk to it, those before him there, the climb, and on from the top. */
function timeUp(g, inv, s, walk, before) {
  const slot = getSlot(g, s.slotId), k = invKeep(g, inv), v = Math.max(20, inv.speed);
  return walk / v + before * liftTime(s) + climbTime(s) + rectDist(slot.rampartPt.x, slot.rampartPt.y, k) * 1.3 / v;
}
/** ... and by the gaps on foot. */
const timeIn = (g, inv) => (g.breached.size && !intactInnerGate(g) ? wayInCost(g, inv, invKeep(g, inv)) / Math.max(20, inv.speed) : Infinity);

/** To the gaps, on foot: his wall is the nearest that is down. */
function takeGap(g, inv) {
  let best = null, bd = Infinity;
  for (const q of breachedSegs(g)) { const d = q.inner ? Infinity : rectDist(inv.x, inv.y, q); if (d < bd) { bd = d; best = q; } }
  if (!best) return false;
  inv.segId = best.id; inv._navPath = null; inv.ladderId = null; inv.waitClimb = false; inv.seekCd = 8;
  return true;
}

const SOONER = 2; // s another way must save to leave the queue he is in
/** One waiting at an engine's foot, once a second: is there a sooner way by now? Then he leaves for it. */
function leavesQueue(g, inv, s) {
  if (g.time < (inv._thinkT ?? 0)) return false;
  inv._thinkT = g.time + 1;
  const here = timeUp(g, inv, s, 0, Math.max(0, lineAt(g, s).indexOf(inv.id)) + s.climberIds.length * 0.5);
  if (timeIn(g, inv) + SOONER < here) return takeGap(g, inv);
  const other = inv.role === 'archer' ? null : findClimbableAscent(g, inv, null, ASCENT_RADIUS, s.id);
  if (!other) return false;
  const p = boardPt(g, other);
  if (timeUp(g, inv, other, dist(inv.x, inv.y, p.x, p.y), ascentTakers(g).get(other.id) || 0) + SOONER >= here) return false;
  inv.ladderId = null; inv.waitClimb = false; inv._thinkT = g.time + 5;
  takeAscent(g, inv, other);
  return true;
}

const ASCENT_RADIUS = 260; // how far a wall attacker looks for a docked ladder or tower
const isStriking = (u) => u.attacking && u.dbg === 'hack';
// wall attackers not striking (waiting, back row, walking up): first in line for a ladder
const FREE_DBG = new Set(['hack-wait', 'stand-walk', 'gate-approach']);
function climbableNow(g, s) {
  if (s.remove || s.state !== 'docked' || !worthClimbing(g, getSlot(g, s.slotId))) return false;
  return s.kind === 'ladder' || s.kind === 'ramp' || (s.kind === 'tower' && s.phase >= 1 && s.squadLeft <= 0);
}
/**
 * Attackers each engine has taken on, and how many free wall attackers stand within reach of
 * its foot (rebuilt once a tick; a walker renews its place each tick). `near`: how far off one may
 * be and still be among the nearest its free places are for.
 */
function ascentTakers(g) {
  if (g._takersAt === g.time && g._takers) return g._takers;
  const m = new Map();
  const free = new Map();
  const feet = [];
  const able = []; // those who might climb and have not chosen yet
  for (const s of g.sieges) {
    if (!climbableNow(g, s)) continue;
    const p = boardPt(g, s);
    feet.push({ id: s.id, x: p.x, y: p.y, cap: ascentCap(s) });
  }
  for (const u of g.invaders) {
    if (u.state === 'death' || u.remove || u.layer !== 0) continue;
    const taking = g.time - (u._ascentAt ?? -9) < 0.25;
    const id = u.ladderId ?? (taking ? u.ascentId : null);
    if (id != null) m.set(id, (m.get(id) || 0) + 1);
    if (!feet.length || u.role === 'archer' || (u.cfg && u.cfg.noClimb) || u.inCourt) continue;
    const idle = FREE_DBG.has(u.dbg);
    if (id == null && idle) {
      for (const f of feet) if (dist(u.x, u.y, f.x, f.y) <= ASCENT_RADIUS) free.set(f.id, (free.get(f.id) || 0) + 1);
    }
    if (u.entered && !u.ladderId && !taking && (idle || u.dbg === 'hack')) able.push(u);
  }
  m.free = free;
  m.near = new Map();
  for (const f of feet) {
    const left = f.cap - (m.get(f.id) || 0);
    m.near.set(f.id, left <= 0 ? 0 : able.length > left ? able.map((u) => dist(u.x, u.y, f.x, f.y)).sort((a, b) => a - b)[left - 1] + 1 : Infinity);
  }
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
  inv._ascentSeg = s.segId;
  inv._ascentAt = g.time;
}

function findClimbableAscent(g, inv, seg, radius = 180, not = null) {
  if (inv.cfg && inv.cfg.noClimb) return null;
  const takers = ascentTakers(g);
  // one striking its wall goes last: only where the free attackers near the foot can't fill it
  const striking = isStriking(inv);
  const held = g.time - (inv._ascentAt ?? -9) < 0.25 ? inv.ascentId : null;
  let best = null;
  let bestScore = Infinity;
  for (const s of g.sieges) {
    if (s.id === not || !climbableNow(g, s)) continue;
    const isBridge = s.kind === 'tower';
    const foot = boardPt(g, s);
    if (s.id === held) return s; // keep to the one already chosen
    const n = takers.get(s.id) || 0;
    if (n + (striking ? takers.free.get(s.id) || 0 : 0) >= ascentCap(s)) continue;
    let dd = dist(inv.x, inv.y, foot.x, foot.y);
    if (dd > radius || dd > (takers.near.get(s.id) ?? Infinity)) continue; // (the nearest go)
    // as far as it is to walk: one just over a parapet may be a long way round
    const walk = flowToward(g, inv, foot.x, foot.y);
    if (walk.ok) dd = walk.dist;
    if (dd > radius) continue;
    // nearer, at its own wall, a bridge, and with fewer already making for it
    const score = dd - (seg && s.segId === seg.id ? 90 : 0) - (isBridge ? 20 : 0) + n * liftTime(s) * inv.speed;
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
  if (ladder.earth) takeLane(g, ladder, inv);
  ladder.climberIds.push(inv.id);
}

/** Room for one more on this engine: on a ladder they step on one at a time, the rest wait clear of it. */
export function roomOn(g, s) {
  if (s.earth) return rampHasRoom(g, s);
  return s.climberIds.length < lifts(s) && (s.kind !== 'ladder' || s.climberIds.every((id) => getInvader(g, id)?.climbT > 0));
}

/** Does (x, y) lie under a hooked ladder, between its foot and the wall? */
export function onLadder(s, u) {
  if (!s.foot || s.earth) return false;
  const d = dirVec(s.dir), dx = u.x - s.foot.x, dy = u.y - s.foot.y, up = dx * d.x + dy * d.y;
  return up > 3 && up < 62 && Math.abs(dx * d.y) + Math.abs(dy * d.x) < 14;
}

/** Those waiting at an engine's foot, first come first. */
export function lineAt(g, s) {
  s.line = (s.line || []).filter((id) => { const u = getInvader(g, id); return u && u.state !== 'death' && !u.remove && u.ladderId === s.id && u.waitClimb; });
  const b = s.line.length > 1 && bannerUp(g); // (Jehanne goes first)
  if (b && b.waitClimb && b.ladderId === s.id && s.line[0] !== b.id) { s.line.splice(s.line.indexOf(b.id), 1); s.line.unshift(b.id); }
  return s.line;
}

function ladderQueueSpot(g, ladder, inv) {
  const slot = getSlot(g, ladder.slotId);
  const gp = boardPt(g, ladder);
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
  const gp = boardPt(g, ladder);
  if (dist(inv.x, inv.y, gp.x, gp.y) >= 30) return false;
  const line = lineAt(g, ladder);
  if (roomOn(g, ladder) && !line.length) {
    startClimb(g, inv, ladder);
    return true;
  }
  line.push(inv.id);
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

const AT_GAP = 40; // px from a gap: in the crowd going in by it
/**
 * On by the way in (`kf`, the flow to the hold): near the castle down the crowd map of it, so
 * round those who stand there busy with a wall or a foe, or by a gap less crowded.
 */
function walkIn(g, inv, kf, dt) {
  const k = invKeep(g, inv);
  const toHold = invKeepFlow(g, inv) === (g.keeps.length <= 1 ? getKeepFlow(g) : getKeepFlow(g, k)); // (not to an inner gate still shut)
  let way = toHold && !inv.viaBreach ? wayToHold(g, inv, k) : null; // (one who was in already and stepped back onto a gap: straight in again)
  // (once at a gap he is in it with the rest: round those before him, but never back out for another)
  if (way && way.x * kf.vx + way.y * kf.vy < 0 && breachedSegs(g).some((s) => rectDist(inv.x, inv.y, s) < AT_GAP)) way = null;
  invaderSteer(g, inv, way ? way.x : kf.vx, way ? way.y : kf.vy, inv.speed, dt);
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
  let bestD2 = Infinity;
  for (let i = 0; i < g.defenders.length; i++) {
    const d = g.defenders[i];
    if (d.state === 'death' || d.remove) continue;
    if (d.layer !== inv.layer) continue;
    if (courtSide(g, d.x, d.y) !== side) continue;
    const dx = d.x - inv.x, dy = d.y - inv.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = d; }
  }
  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && courtSide(g, c.x, c.y) === side) {
    const dd = dist(inv.x, inv.y, c.x, c.y) - 50;
    if (dd < Math.sqrt(bestD2)) best = c;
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
  if (invaderIsKeepRush(g, inv)) {
    inv.stairAssaultId = null;
    return Object.assign(keepGoal(g, inv), { keep: true });
  }
  const climbStair = pickCourtyardAscentStair(g, inv);
  if (climbStair) return { x: climbStair.botPt.x, y: climbStair.botPt.y, keep: false, climbStair };
  const hunt = findHuntTarget(g, inv);
  if (hunt) return { x: hunt.x, y: hunt.y, keep: false };
  return Object.assign(keepGoal(g, inv), { keep: true });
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
  return inLineOfFire(g, inv.x, inv.y, inv.layer, target.x, target.y, unitHigh(target));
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
    // (in range first: the line-of-fire test is the costly one, and neither has side effects)
    const dd = dist(inv.x, inv.y, ref.x, ref.y);
    if (dd > range) return;
    if (!archerCanShootTarget(g, inv, ref)) return;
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
    invaderNavigateTo(g, inv, tx, ty, inv.speed, dt);
    tickLocomotion(inv, dt, true, inv.speed);
    return true;
  }
  inv.dbg = 'gate-shoot';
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
    sfxAt(g, inv, proj === 'greenbolt' ? 'shamanZap' : proj === 'shot' ? 'gunShot' : 'bowTwang', 'foe');
  }
  return true;
}

/** One up on a wall-walk with no stair left to it: down the rubble at its nearest broken end. */
function downTheRubble(g, inv, speed, dt) {
  if (!g.breached.size) return false;
  g.nav.ensureBuilt(g);
  if (sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv).ok || !breachDescent(g, inv, speed, dt)) return false;
  endAttack(inv);
  tickLocomotion(inv, dt, true, speed);
  return true;
}

function updateArcher(g, inv, dt) {
  const c = g.commander;
  const armed = !inv.cfg.bless && !inv.cfg.plants; // (a Maiden keeps to the archers' line, and shoots nobody; a Gardener too)
  const best = armed ? pickArcherTarget(g, inv, dt) : null;
  // nobody to shoot: a wooden gate barring the courtyard is fair game
  if (armed && !best && shootWoodenGate(g, inv, dt)) return;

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
      sfxAt(g, inv, proj === 'greenbolt' ? 'shamanZap' : proj === 'shot' ? 'gunShot' : 'bowTwang', 'foe');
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
      if (downTheRubble(g, inv, inv.speed, dt)) return;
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
        if (sd > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
          layer1Steer(g, inv, flow.vx, flow.vy, inv.speed, dt);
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
    // (nearer than the best so far first: the line-of-fire test is the costly one)
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (!armed || dd >= gd || !archerCanShootTarget(g, inv, d)) continue;
    gd = dd; goal = { x: d.x, y: d.y, layer: d.layer };
  }
  if (!c.dead) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (armed && dd < gd && archerCanShootTarget(g, inv, c)) { gd = dd; goal = { x: c.x, y: c.y, layer: c.layer }; }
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
    if (canWalk) invaderNavigateTo(g, inv, tx, ty, inv.speed, dt);
    // the ground it wins is its line now: walking back to the old one, then out again at the next
    // defender in sight, went back and forth
    inv.holdX = inv.x; inv.holdY = inv.y; inv._onLine = true;
    inv._keepPost = { x: inv.x, y: inv.y };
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
      const kf = sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
      if (kd > 120 && kf.ok && (kf.vx !== 0 || kf.vy !== 0)) invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt);
      else invaderNavigateTo(g, inv, kg.x, kg.y, inv.speed, dt);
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
    // once on the skirmish line, wherever it stands is its place: it never walks back to one
    if (!inv._onLine && hd > 14 && !(inv._held && hd < 60)) {
      invaderNavigateTo(g, inv, inv.holdX, inv.holdY, inv.speed, dt);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      inv._onLine = true;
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
      const gp = boardPt(g, ascent);
      viaBreach = kf.dist * 16 <= dist(inv.x, inv.y, gp.x, gp.y) * 1.3;
    }
    if (viaBreach) {
      // the ground it has won is its skirmish line now; a shot fired from the breach resets
      // the idle clock, and walking back out to the old line from there, then in again at the
      // next defender in sight, went back and forth for ever
      inv.holdX = inv.x; inv.holdY = inv.y;
      inv.dbg = 'archer-breach';
      // the hold's attackers packing the way in: stand a moment, then try again
      walkIn(g, inv, kf, dt);
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
  }

  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    takeAscent(g, inv, ascent);
    endAttack(inv);
    const gp = boardPt(g, ascent);
    const px = inv.x;
    const py = inv.y;
    invaderNavigateTo(g, inv, gp.x, gp.y, inv.speed, dt);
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
      invaderNavigateTo(g, inv, p.x, p.y, inv.speed, dt);
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }
  }
  tickLocomotion(inv, dt, false, 0);
}

export function updateInvader(g, inv, dt) {
  if (!(inv.gripT > 0) || inv.state === 'death') { takeTurn(g, inv, dt); return; }
  // a Mummy has hold of him: he fights, but he goes nowhere
  inv.gripT -= dt;
  const v = inv.speed;
  inv.speed = 0;
  takeTurn(g, inv, dt);
  if (inv.speed === 0) inv.speed = v;
}

function takeTurn(g, inv, dt) {
  inv.flash = Math.max(0, inv.flash - dt * 4);
  inv.hackWait = false;
  // second-rank waiting only lasts while the unit is still lining up on its target

  if (inv.state === 'death') {
    if (getsUp(g, inv, dt)) return;
    if (updateBonePile(g, inv, dt, (gg, u) => finishInvaderDeath(gg, u, 'defender_commander'))) return;
    inv.deathT += dt;
    fallFromAir(g, inv, dt);
    inv.phase = clamp(inv.deathT / 0.85, 0, 1);
    if (inv.deathT > 1.5) inv.remove = true;
    return;
  }

  if (inv.cfg.heads && inv.attacking) biteHeads(g, inv);
  if (stepFall(g, inv, dt)) return; // dropping from a broken ladder
  if (inv._drive && !inv.cfg.drive) { rideOn(g, inv, dt); return; } // at the gallop
  if (inv.dig) { stepDig(g, inv, dt); return; } // under the wall
  if (inv.scale) { stepScale(g, inv, dt); return; } // up the face of it
  if (inv.cfg.grows) { growTree(g, inv, dt); return; } // (a sapling: it stands where it stands)
  if (inv.cfg.leads && !inv.routing) { updateStag(g, inv, dt); return; }
  if (inv.cfg.fly && updateFlight(g, inv, dt)) return; // on the wing

  if (inv.routing && !g.routing && !inv.climbing && (inv.layer === 1 || inCourtyard(g, inv.x, inv.y))) inv.routing = false; // (his army runs, and he is in already: he fights on)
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
        if (downTheRubble(g, inv, inv.speed * 1.25, dt)) return;
        const stair = nearestStairTop(g, inv);
        if (stair && dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y) <= 14) {
          inv.descending = { top: stair.topPt, bot: stair.botPt, t: 0 };
          inv.onRampart = false;
          return;
        }
        if (stair) {
          g.nav.ensureBuilt(g);
          const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv);
          if (dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y) > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
            layer1Steer(g, inv, flow.vx, flow.vy, inv.speed * 1.25, dt);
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
      if (!inv.entered || !isInsideNavBounds(inv.x, inv.y, 20)) { // at the edge: straight off the map, out of everybody's way
        const d = dist(inv.x, inv.y, exit.x, exit.y) || 1, step = inv.speed * 1.35 * dt;
        inv.entered = false;
        inv.x += (exit.x - inv.x) / d * step; inv.y += (exit.y - inv.y) / d * step;
      } else {
        invaderNavigateTo(g, inv, exit.x, exit.y, inv.speed * 1.35, dt);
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
  if (inv.cfg.bless && updateLilyTraits(g, inv, dt)) return;
  if (inv.cfg.plants && plantHedge(g, inv, dt)) return;
  if (inv.cfg.shy && standsStill(g, inv)) return;
  if (inv.trail && inv.entered && !inv.ladderId && followStag(g, inv, dt)) return;
  if (inv.rite && mourn(g, inv, dt)) return;
  if (inv.cfg.rite && holdRite(g, inv, dt)) return;
  if (inv.cfg.drive && driveThrough(g, inv, dt)) return;
  if (inv.cfg.faction === 'tomb' && (g.ramps.length || inv.block) && workOnRamp(g, inv, dt)) return;

  if (inv.ladderId) {
    const ladder = getSiege(g, inv.ladderId);
    // (one still waiting for its turn leaves a ladder that has come to lead nowhere)
    if (ladder && !ladder.remove && ladder.state !== 'destroyed' && !(inv.waitClimb && (!worthClimbing(g, getSlot(g, ladder.slotId)) || ladder.state === 'earth'))) {
      if (inv.waitClimb) {
        const gp = boardPt(g, ladder), room = roomOn(g, ladder);
        // (the first of those near enough to step onto it: one shut out further back holds nobody up)
        const first = lineAt(g, ladder).find((id) => { const u = getInvader(g, id); return dist(u.x, u.y, gp.x, gp.y) < 36; }) === inv.id;
        if (first && room && dist(inv.x, inv.y, gp.x, gp.y) < 36) {
          inv.waitClimb = false;
          inv._queueWalk = false;
          startClimb(g, inv, ladder);
        } else {
          // (its turn, and still a step off: up to the foot of it)
          if (leavesQueue(g, inv, ladder)) return;
          const turn = first && room;
          const qSpot = turn ? gp : ladderQueueSpot(g, ladder, inv);
          const qd = dist(inv.x, inv.y, qSpot.x, qSpot.y);
          const wantWalk = turn || onLadder(ladder, inv) || (inv._queueWalk ? qd > 5 : qd > 14);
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

  // still up on wall-walk that has since come down (it got there as the wall fell): down the rubble
  if (inv.layer === 1 && g.breached.size && onFallenWalk(g, inv.x, inv.y) && dropIntoBreach(g, inv)) return;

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
    if (tower && tower.kind === 'cannon' && tower.state !== 'destroyed') { serveCannon(g, inv, tower, dt); return; }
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
        invaderNavigateTo(g, inv, tx, ty, escSpd, dt);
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
    invaderSteer(g, inv, tx - inv.x, ty - inv.y, inv.speed, dt);
    if (isInsideNavBounds(inv.x, inv.y, 16)) inv.entered = true;
    tickLocomotion(inv, dt, true, inv.speed);
    return;
  }

  if (inv.role === 'archer') {
    updateArcher(g, inv, dt);
    return;
  }

  const baseMeleeR = invaderIsKeepRush(g, inv) ? 36 : (isHorde(inv) ? orkMeleeRange(inv) : 140);
  const meleeR = (inv.layer === 0 && inv.breachOrder === 'ramparts' && inv.stairAssaultId) ? Math.min(baseMeleeR, 46) : baseMeleeR;
  let melee = findInvaderMeleeTarget(g, inv, meleeR);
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
    const meleeHold = holdOf(inv);
    const bonus = reachBonus(g, melee.ref);
    if (dd <= inv.cfg.range + meleeHold + bonus) {
      inv.dbg = 'melee-unit';
      inv.stuckT = 0;
      inv._meleeAnchor = { kind: 'unit', x: melee.x, y: melee.y, maxR: inv.cfg.range - 0.5 + bonus };
      if (inv.layer === melee.ref.layer) takeRoom(g, inv, melee.ref);
      if (melee.x < inv.x - 2) setFacing(g, inv, -1);
      else if (melee.x > inv.x + 2) setFacing(g, inv, 1);
      beginAttack(inv);
      if (tickAttack(inv, dt, hitPhaseOf(inv.type))) invaderStrikeUnit(g, inv, melee);
      return;
    }
    if (inv.layer === melee.ref.layer && closeWithFoe(g, inv, melee, dt)) return;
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
    if (downTheRubble(g, inv, inv.speed, dt)) return;
    const stair = nearestStairTop(g, inv);
    if (stair) {
      const dd = dist(inv.x, inv.y, stair.topPt.x, stair.topPt.y);
      inv.dbg = 'stair-walk';
      endAttack(inv);
      const flow = sampleFlow(g.nav.invL1, getStairFlow(g), inv.x, inv.y, inv);
      if (dd > 18 && flow.ok && (flow.vx !== 0 || flow.vy !== 0)) {
        layer1Steer(g, inv, flow.vx, flow.vy, inv.speed, dt);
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
  if (!seg) {
    endAttack(inv);
    const kf = sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
    if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
      invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt);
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
      if (kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
        if (!inv.viaBreach) inv.dbg = 'way-in'; // (else he keeps the errand he has inside)
        walkIn(g, inv, kf, dt);
      } else {
        invaderNavigateTo(g, inv, seg.entryPoint.x, seg.entryPoint.y, inv.speed, dt);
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
      const way = wayToPlace(g, inv, `stair:${goal.climbStair.id}`, goal.climbStair.botPt, 'inv0');
      if (way) invaderSteer(g, inv, way.x, way.y, inv.speed, dt);
      else invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt);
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
        hackWall(g, inv, innerGate, dt, false);
        return;
      }
      // a hold on a walled platform: climb the platform's stair, then strike it from the wall-walk
      // (the hold's flow leads to the nearest by the way round; it keeps to the first it has in
      // sight, and joins those waiting at the foot of it, as at any other stair)
      const kStairs = keepStairsOf(g.castle);
      if (kStairs.length) {
        const kf = keepFlow || sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
        const nearest = () => kStairs.reduce((b, st) => (dist(inv.x, inv.y, st.botPt.x, st.botPt.y) < dist(inv.x, inv.y, b.botPt.x, b.botPt.y) ? st : b));
        let kStair = kStairs.find((st) => st.id === inv._keepStairId);
        if (!kStair) {
          kStair = nearest();
          if ((kf.ok && kf.vx === 0 && kf.vy === 0) || (dist(inv.x, inv.y, kStair.botPt.x, kStair.botPt.y) < 200 && hasGridLOS(g.nav.invGround, inv.x, inv.y, kStair.botPt.x, kStair.botPt.y))) inv._keepStairId = kStair.id;
        }
        const sd = dist(inv.x, inv.y, kStair.botPt.x, kStair.botPt.y);
        if (sd <= 16) {
          inv.descending = { top: kStair.topPt, bot: kStair.botPt, dir: 'up', t: 0 };
          inv.attacking = false;
          inv.state = 'walk';
          return;
        }
        inv.dbg = 'keep-stair-walk';
        endAttack(inv);
        const way = inv._keepStairId ? wayToPlace(g, inv, `stair:${kStair.id}`, kStair.botPt, 'inv0') : null;
        if (way) invaderSteer(g, inv, way.x, way.y, inv.speed, dt);
        else if (!inv._keepStairId && sd > 24 && kf.ok && (kf.vx !== 0 || kf.vy !== 0)) {
          invaderSteer(g, inv, kf.vx, kf.vy, inv.speed, dt);
        } else {
          invaderNavigateTo(g, inv, kStair.botPt.x, kStair.botPt.y, inv.speed, dt);
        }
        tickLocomotion(inv, dt, true, inv.speed);
        return;
      }
      const k = invKeep(g, inv);
      const keepDist = rectDist(inv.x, inv.y, k);
      const keepHold = holdOf(inv);
      if (keepDist <= inv.cfg.range + 4 + keepHold) {
        inv.dbg = 'keep-atk';
        inv._meleeAnchor = { kind: 'keep', maxR: inv.cfg.range + 3, rect: k };
        const np = nearestPointOnRect(inv.x, inv.y, k);
        if (np.x < inv.x - 2) setFacing(g, inv, -1);
        else if (np.x > inv.x + 2) setFacing(g, inv, 1);
        beginAttack(inv);
        if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
          damageKeep(g, inv.dmg * wallDmgMul(inv.cfg), k); // masonry: as a wall takes it
          emitBurst(g.fx, inv.x, inv.y - 10, { count: 5, kind: 'debris', color: '#9a9484', speed: 70, life: 0.4, size: 2, gravity: 180 });
        }
        return;
      }

      inv.dbg = 'keep-walk';
      endAttack(inv);
      const dx = goal.x - inv.x;
      const dy = goal.y - inv.y;
      const way = keepFlow || sampleFlow(g.nav.invGround, invKeepFlow(g, inv), inv.x, inv.y, inv);
      const flows = way.ok && (way.vx !== 0 || way.vy !== 0);
      // straight at it once in sight, unless the way round leads elsewhere (its goal lies on
      // another side of the hold than the field's: it turned back and forth between the two)
      if (!(flows && way.vx * dx + way.vy * dy < 0) && hasGridLOS(g.nav.invGround, inv.x, inv.y, goal.x, goal.y)) {
        const len = Math.hypot(dx, dy) || 1;
        invaderSteer(g, inv, dx / len, dy / len, inv.speed, dt);
      } else {
        if (flows) {
          invaderSteer(g, inv, way.vx, way.vy, inv.speed, dt);
        } else {
          invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt);
        }
      }
      tickLocomotion(inv, dt, true, inv.speed);
      return;
    }

    const dd = dist(inv.x, inv.y, goal.x, goal.y);
    if (dd > 8) {
      endAttack(inv);
      invaderNavigateTo(g, inv, goal.x, goal.y, inv.speed, dt);
      tickLocomotion(inv, dt, true, inv.speed);
    } else {
      endAttack(inv);
      tickLocomotion(inv, dt, false, 0);
    }
    return;
  }

  if ((inv.seekCd || 0) > 0) inv.seekCd -= dt;
  const had = g.time - (inv._ascentAt ?? -9) < 0.25 ? inv.ascentId : null;
  let ascent = (inv.seekCd || 0) <= 0 ? findClimbableAscent(g, inv, seg, ASCENT_RADIUS) : null;
  // the ladder it was making for is down: at the wall it stood against, then, for a while; not
  // all the way back to its old one, nor straight off to the next ladder
  if (had != null && (!ascent || ascent.id !== had)) {
    ascent = null;
    inv.seekCd = Math.max(inv.seekCd || 0, 3);
    if (inv._ascentSeg && !g.breached.has(inv._ascentSeg)) { inv.segId = inv._ascentSeg; inv._navPath = null; return hackWall(g, inv, getSegment(g, inv.segId), dt, true); }
  }
  // by a gap, if that is the sooner way
  if (ascent && g.breached.size && g.time >= (inv._thinkT ?? 0)) {
    inv._thinkT = g.time + 1;
    const p = boardPt(g, ascent);
    if (timeIn(g, inv) + SOONER < timeUp(g, inv, ascent, dist(inv.x, inv.y, p.x, p.y), Math.max(0, (ascentTakers(g).get(ascent.id) || 0) - 1)) && takeGap(g, inv)) return;
  }
  if (ascent) {
    if (joinOrQueueLadder(g, inv, ascent, dt)) return;
    takeAscent(g, inv, ascent);
    inv.dbg = 'ladder-walk';
    endAttack(inv);
    const gp = boardPt(g, ascent);
    const px = inv.x;
    const py = inv.y;
    invaderNavigateTo(g, inv, gp.x, gp.y, inv.speed, dt);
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
  if (keepDist <= inv.cfg.range + 4 + holdOf(inv)) {
    inv.dbg = 'keep-atk';
    inv._meleeAnchor = { kind: 'keep', maxR: inv.cfg.range + 3, rect: k };
    const np = nearestPointOnRect(inv.x, inv.y, k);
    if (np.x < inv.x - 2) setFacing(g, inv, -1);
    else if (np.x > inv.x + 2) setFacing(g, inv, 1);
    beginAttack(inv);
    if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
      damageKeep(g, inv.dmg * wallDmgMul(inv.cfg), k); // masonry: as a wall takes it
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
  if (layer1FlowTo(g, inv, tx, ty, inv.speed, dt)) {
    // (down the wall-walk's flow field)
  } else if (hasGridLOS(g.nav.invL1, inv.x, inv.y, tx, ty)) {
    layer1Steer(g, inv, (tx - inv.x) / td, (ty - inv.y) / td, inv.speed, dt);
  } else {
    const path = findGridPath(g.nav.invL1, inv.x, inv.y, tx, ty);
    const wp = path && path.length ? path[0] : { x: tx, y: ty };
    const dw = Math.max(0.5, dist(inv.x, inv.y, wp.x, wp.y));
    layer1Steer(g, inv, (wp.x - inv.x) / dw, (wp.y - inv.y) / dw, inv.speed, dt);
  }
  tickLocomotion(inv, dt, true, inv.speed);
}

/**
 * Close with the foe, by whichever side of it is open. False when it has as many on it as fit,
 * or the way stays blocked: this one then leaves it to them and goes on with its own errand, so
 * one defender never holds up more than it can fight.
 */
function closeWithFoe(g, inv, melee, dt) {
  const foe = melee.ref;
  const stuck = inv._held && g.time - (inv._heldT || 0) > 0.7;
  const R = ringRadius(inv, foe);
  const way = stuck ? null : wayToFoe(g, inv, foe, R, inv.layer ? 'inv1' : 'inv0');
  // turned back on its way there, and soon after turned back again: round either side it is full
  let dithers = false;
  if (way && !inv.layer && dist(inv.x, inv.y, foe.x, foe.y) > R + 20 && way.x * (inv._wantX || 0) + way.y * (inv._wantY || 0) < -0.3) {
    dithers = g.time - (inv._turnT ?? -9) < 3;
    inv._turnT = g.time;
  }
  if (stuck || dithers || !ringHasRoom(g, inv, foe)) {
    leaveRoom(g, inv, foe);
    inv._giveUpId = foe.id;
    inv._giveUpT = g.time + 10;
    inv._meleeTargetId = null;
    return false;
  }
  takeRoom(g, inv, foe);
  endAttack(inv);
  inv.stuckT = 0;
  inv.dbg = 'melee-slot';
  if (inv.layer) {
    if (way) layer1Steer(g, inv, way.x, way.y, inv.speed, dt);
    else if (!layer1FlowTo(g, inv, foe.x, foe.y, inv.speed, dt)) layer1Toward(g, inv, foe.x, foe.y, inv.speed, dt);
  } else if (way) invaderSteer(g, inv, way.x, way.y, inv.speed, dt);
  else invaderNavigateTo(g, inv, foe.x, foe.y, inv.speed, dt);
  tickLocomotion(inv, dt, true, inv.speed);
  return true;
}

/** Attackers with nothing to strike yet at this wall, packed there or on their way to it (nearer to it than `within` px). */
function waitingAt(g, segId, within = Infinity) {
  const at = within < Infinity ? getSegment(g, segId).dockPoint : null;
  let n = 0;
  for (const u of g.invaders) {
    if (u.segId === segId && !u.attacking && u.layer === 0 && u.entered && u.role !== 'archer'
      && !u.ladderId && !u.towerId && !u.inCourt && u.state !== 'death' && !u.remove && (!at || dist(u.x, u.y, at.x, at.y) < within)) n++;
  }
  return n;
}

/**
 * Another wall to go for than `seg`, or null. On the way: one clearly less crowded, and worth the
 * walk for the men it would have before it here. `waiting` in the crowd: only one that is open.
 */
function betterWall(g, inv, seg, waiting) {
  const way = dist(inv.x, inv.y, seg.dockPoint.x, seg.dockPoint.y);
  const here = waiting ? 0 : waitingAt(g, seg.id, way);
  if (!waiting && here < 6) return null;
  let best = null, bs = Infinity;
  for (const s of g.castle.segments) {
    if (s.id === seg.id || s.inner) continue;
    const open = g.breached.has(s.id) || g.segmentHp[s.id] <= 0;
    const n = open ? 0 : waitingAt(g, s.id); // (a breach takes them all)
    const d = dist(inv.x, inv.y, s.dockPoint.x, s.dockPoint.y);
    if (waiting ? !open : n + 2 >= here * 0.6 || d - way > (here - n) * WORTH_WALK) continue;
    const ram = g.sieges.some((e) => !e.remove && e.state !== 'destroyed' && e.kind === 'ram' && e.segId === s.id);
    const k = (open ? -2000 : ram ? -600 : 0) + n * 300 + g.segmentHp[s.id] / s.maxHp * 160 + d * 0.25;
    if (k < bs) { bs = k; best = s; }
  }
  return best;
}

const WORTH_WALK = 45; // px further it goes for each man fewer before it

function goToWall(g, inv, seg, dt) {
  inv.segId = seg.id;
  inv._navPath = null;
  inv.hackWait = false;
  inv.dbg = 'stand-walk';
  endAttack(inv);
  const p = wallStandPoint(g, seg, inv);
  invaderNavigateTo(g, inv, p.x, p.y, inv.speed, dt);
  tickLocomotion(inv, dt, true, inv.speed);
}

/** One step on toward this wall: through the crowd there, or down the wall's flow to it. */
function walkToWall(g, inv, seg, way, dt) {
  if (way) invaderSteer(g, inv, way.x, way.y, inv.speed, dt);
  else {
    g.nav.ensureBuilt(g);
    const sf = sampleFlow(g.nav.invGround, getSegmentFlow(g, seg.id), inv.x, inv.y, inv);
    if (sf.ok && sf.dist > 2 && (sf.vx !== 0 || sf.vy !== 0)) invaderSteer(g, inv, sf.vx, sf.vy, inv.speed, dt);
    else { const p = wallStandPoint(g, seg, inv); invaderNavigateTo(g, inv, p.x, p.y, inv.speed, dt); }
  }
  tickLocomotion(inv, dt, true, inv.speed);
}

const GAP_NEAR = 200; // px: with a wall down this near, he leaves the one he is at
/** At a wall that stands, or on his way to one, once a second: is one near by down? Then in by that, once his blow has landed. */
function seesGap(g, inv) {
  if (!g.breached.size || g.time < (inv._gapT ?? 0) || (inv.attacking && !inv.hitFired) || inv.cfg.sapper || inv.cfg.wallBreaker) return false;
  inv._gapT = g.time + 1;
  return breachedSegs(g).some((q) => !q.inner && rectDist(inv.x, inv.y, q) < GAP_NEAR) && takeGap(g, inv);
}

/** Close up to `seg` and chop at it (outer walls, or an inner gate from the inside). */
function hackWall(g, inv, seg, dt, allowReroute) {
  if (allowReroute && seesGap(g, inv)) { endAttack(inv); return; }
  // bowmen don't queue for an axe slot at a wooden gate: they shoot it from range
  if (seg.wooden && !inv.cfg.chip && shootWoodenGate(g, inv, dt)) return;
  const faceDistNow = wallFaceDist(g, seg, inv.x, inv.y);
  if (inv.cfg.digs && faceDistNow < 40 && startDig(g, inv, seg)) return;
  if (inv.cfg.scales && faceDistNow < Math.max(40, wallContactDepth(g, seg, inv) + 3) && startScale(g, inv, seg)) return;
  // At the wall, or the crowd there, it closes up to whatever is free of the front (wayToWall).
  // It strikes from the foot of the wall, or from where others hold it up if its weapon
  // reaches; held up out of reach, it waits its turn there, pressing
  const near = faceDistNow <= Math.max(95, crowdDepth(g, seg) + 45);
  if (near) inv._hackSeg = seg.id;
  const way = near ? wayToWall(g, seg, inv) : null;
  const inReach = faceDistNow <= wallStrikeReach(seg, inv) + (inv.attacking ? 3 : 0);
  if (inv._held && near && !inReach) {
    inv._waitT = g.time;
    // (in the crowd once the one it stands behind is, or is at the wall: not behind a bowman out here)
    const o = inv._waitFor;
    if (o && (o._inCrowd === seg.id || (o.attacking && o._hackSeg === seg.id))) inv._inCrowd = seg.id;
  } else if (!near || inReach) inv._inCrowd = null;
  // it makes up its mind on the way: once in the crowd it stays, unless another wall falls (below)
  if (allowReroute && !near && !inv.cfg.sapper && !inv.cfg.scales && faceDistNow < 420 && g.time >= (inv._rerouteCd || 0)) {
    const alt = betterWall(g, inv, seg, false);
    inv._rerouteCd = g.time + (alt ? 20 : 1); // (no wandering from wall to wall)
    if (alt) { goToWall(g, inv, alt, dt); return; }
  }
  if (near && !inReach && g.time - (inv._waitT ?? -9) < 0.8) {
    // after a wait, a ladder close by with room, or a wall that has fallen
    const waitGoal = 2.5 + (inv.id % 5) * 0.35;
    if (allowReroute && !inv.cfg.sapper && g.time >= (inv._rerouteCd || 0)) {
      inv.hackWaitT = (inv.hackWaitT || 0) + dt;
      if (inv.hackWaitT >= waitGoal && g.castle.segments.length > 1) {
        inv.hackWaitT = 0;
        if (!inv.cfg.noClimb && (inv.seekCd || 0) <= 0) {
          const altAsc = findClimbableAscent(g, inv, null, 360);
          if (altAsc) {
            const foot = boardPt(g, altAsc);
            takeAscent(g, inv, altAsc);
            inv._rerouteCd = g.time + 6;
            inv.hackWait = false;
            endAttack(inv);
            invaderNavigateTo(g, inv, foot.x, foot.y, inv.speed, dt);
            tickLocomotion(inv, dt, true, inv.speed);
            return;
          }
        }
        const alt = betterWall(g, inv, seg, true);
        if (alt) { inv._rerouteCd = g.time + 20; goToWall(g, inv, alt, dt); return; }
      }
    }
    inv.dbg = 'hack-wait';
    inv.hackWait = true;
    endAttack(inv);
    walkToWall(g, inv, seg, way, dt);
    return;
  }
  inv.hackWaitT = 0;
  // A blow once begun lands while the wall is in reach: shoved back by the crowd mid-swing it
  // closes up again only after the blow (a troll's 1.9 s swing was lost every time)
  const midSwing = inv.attacking && !inv.hitFired;
  if (!inReach || !(midSwing || (inv.attacking && !(way && way.aside)) || inv._held || (way && way.there))) {
    inv.dbg = 'stand-walk';
    endAttack(inv);
    walkToWall(g, inv, seg, way, dt);
    return;
  }
  inv.dbg = 'hack';
  if (!inv.attacking || !inv._meleeAnchor || inv._meleeAnchor.segId !== seg.id) inv._meleeAnchor = { kind: 'seg', segId: seg.id, standX: inv.x, standY: inv.y };
  // an inner gate swings shut the moment enemies set about it
  if (seg.inner) (g.gateAttackT || (g.gateAttackT = {}))[seg.id] = g.time;

  // Giants reach over the parapet and swat rampart defenders instead of stone.
  const swat = inv.cfg.reachUp ? giantRampartTarget(g, inv) : null;
  const np = wallStrikePoint(g, seg, inv.x, inv.y);
  if (inv.cfg.keg && !inv.kegSet) { setKeg(g, inv, seg, np); return; }
  const faceX = swat ? swat.x : np.x;
  if (faceX < inv.x - 2) setFacing(g, inv, -1);
  else if (faceX > inv.x + 2) setFacing(g, inv, 1);
  beginAttack(inv);
  if (tickAttack(inv, dt, hitPhaseOf(inv.type))) {
    if (swat) {
      invaderStrikeUnit(g, inv, swat);
    } else if (inv.cfg.chip > 0) {
      let chipDmg = inv.cfg.chip * g.diff.dmgMul * wallDmgMul(inv.cfg);
      let pounceGate = false;
      if (inv.cfg.pounce && seg.kind === 'gate' && (inv._runDist || 0) >= inv.cfg.pounce.dist) {
        chipDmg *= inv.cfg.pounce.mul;
        inv._runDist = 0;
        pounceGate = true;
      }
      const big = chipDmg >= 20;
      damageSegment(g, seg.id, chipDmg);
      pricked(g, inv, seg);
      if (inv.cfg.sapper) g.events.emit('sapperDig', { inv, seg, amount: chipDmg });
      emitBurst(g.fx, np.x, np.y, { count: big || pounceGate ? 10 : 4, kind: 'debris', color: seg.kind === 'gate' ? '#8c6137' : '#8b8678', speed: big ? 120 : 65, life: 0.5, size: big ? 2.8 : 1.8, gravity: 190 });
      if (big) {
        emitBurst(g.fx, np.x, np.y, { count: 4, kind: 'dust', color: '#c9bb99', speed: 50, life: 0.6, size: 4, gravity: 30 });
        sfxAt(g, np, 'ramImpact', seg.kind);
        if (inv.type === 'ork_giant') g.hitstop = Math.max(g.hitstop, 0.02);
      } else {
        sfxAt(g, np, 'axeHit', seg.kind);
      }
    }
  }
}
