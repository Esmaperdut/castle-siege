// js/sim/sieges.js
// Siege engine spawning and state machines (assault ladders, siege towers, battering rams).

import { cutClimber } from './castleRules.js';
import { SIEGE_TYPES } from '../siegeArt.js';
import { HUNT, SIEGE, ORK_SIEGE, UNDEAD_SIEGE, LILY_SIEGE, DWARF_SIEGE, TOMB_SIEGE, DROWNED_SIEGE, GROVE_SIEGE, TOWER_CREW, TOWER_OPENS, INVADER_SPEED_MUL, bodyRadius } from '../config.js';

/** The engine overrides of the enemy faction (null = the human defaults). */
function factionSiege(g) {
  return { ork: ORK_SIEGE, undead: UNDEAD_SIEGE, lily: LILY_SIEGE, dwarf: DWARF_SIEGE, tomb: TOMB_SIEGE, drowned: DROWNED_SIEGE, grove: GROVE_SIEGE }[g.faction] || null;
}
import { clamp, lerp, dist, dirVec, perpVec } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import {
  nid, sfxAt, getSegment, getSlot, boardPt, getRoad, resolveRoad,
  getInvader, registerSiege, standsOff,
} from './state.js';
import {
  isInsideNavBounds, layer1Walkable, invaderSolidAt, invaderToward,
  engineSolidAt, engineAdvance, invaderNavigateTo, isOnBattlefield, ENGINE_RADIUS,
} from './movement.js';
import { tickAttack, destroySiege, damageSegment } from './combat.js';
import { lineAt, roomOn, spawnInvader, startClimb } from './invaders.js';
import { findInvaderPath } from './nav.js';
import { worthClimbing } from './walkways.js';
import { updateCannon, addCrew, nextWall } from './dwarfs.js';
import { updateHourglass } from './hourglass.js';
import { updateAnchor, anchorWall } from './anchor.js';
import { loadCage, tickCage, standsBack } from './captives.js';
import { updateRoot, rootWall } from './grove.js';
import { plantWood, updateWood } from './woods.js';
import { updateRamp } from './ramp.js';
import { climbRate } from './lily.js';
import { deckSpot, cageDoor, LADDER_FOOT } from '../towerDeck.js';

// a siege tower's stair, as shares of the whole climb: hidden on it, then (the last third of a
// second) up through the trapdoor onto the deck, then over the bridge on foot
const TOWER_CLIMB = SIEGE.tower.stairClimb + SIEGE.tower.bridgeWalk;
const STAIR_OUT = SIEGE.tower.stairClimb / TOWER_CLIMB;
const STAIR_TOP = (SIEGE.tower.stairClimb - 0.32) / TOWER_CLIMB;
const DECK_PACE = 70; // px/s the squad runs off at

/** One trooper of a siege tower: up its stair (unless it rode on the deck) and over the bridge. */
function stepTowerClimber(s, c, rp, dur, dt) {
  const rode = c.crossDur > 0;
  c.climbT = Math.min(1, (c.climbT || 0) + dt / (rode ? c.crossDur : dur));
  c.animT += dt * (rode ? 3 : 2.2);
  c.phase = c.animT % 1;
  c.state = 'walk';
  // nobody can aim at or hurt it until it steps onto the wall: defenders fight the tower itself
  c.insideTower = true;
  if (!rode && c.climbT < STAIR_TOP) { c.x = s.x; c.y = s.y; c.layer = 0; return false; }
  if (!rode && c.bridgeOf !== s.id) {
    const h = s.caged ? cageDoor(s.dir) : deckSpot(s.dir, -1);
    c.bridgeOf = s.id;
    c.crossX = s.x + h.x; c.crossY = s.y + h.y;
    c.crossToX = rp.x; c.crossToY = rp.y;
  }
  c.rise = rode ? (c.fromStair ? clamp(c.climbT / 0.25, 0, 1) : 1) : clamp((c.climbT - STAIR_TOP) / (STAIR_OUT - STAIR_TOP), 0, 1);
  const t = rode ? c.climbT : clamp((c.climbT - STAIR_OUT) / (1 - STAIR_OUT), 0, 1);
  c.x = lerp(c.crossX, c.crossToX, t);
  c.y = lerp(c.crossY, c.crossToY, t);
  c.layer = t < 0.5 ? 0 : 1;
  if (c.crossToX < c.crossX - 4) c.facing = -1; else if (c.crossToX > c.crossX + 4) c.facing = 1;
  return c.climbT >= 1;
}

const FOOT = 5; // px from a ladder's foot a man steps onto it

function stepBridgeClimbers(g, s, gp, rp, dur, dt, boardRadius = 26, opts = {}) {
  const enclosed = !!opts.enclosed;
  const capacity = opts.capacity ?? 2;
  // on an open ladder each climber keeps below the one ahead, as far as their two bodies need
  const long = dist(gp.x, gp.y, rp.x, rp.y) || 1;
  let ahead = null, aheadT = Infinity;
  const worth = worthClimbing(g, getSlot(g, s.slotId)); // (those on the rungs go on up, nobody else)
  const face = enclosed ? 0 : s.face ?? 0.5; // (how far up the wall's edge is)
  for (const id of s.climberIds.slice()) {
    const c = getInvader(g, id);
    if (!c || c.state === 'death' || c.remove || (!worth && !(c.climbT > 0) && !c.crossDur)) {
      s.climberIds.splice(s.climberIds.indexOf(id), 1);
      if (c) { c.climbing = false; c.insideTower = false; c.ladderId = null; }
      continue;
    }
    c.climbing = true;
    if (enclosed) {
      if (!stepTowerClimber(s, c, rp, dur, dt)) continue;
      c.climbing = false;
      c.insideTower = false;
      c.ladderId = null;
      c.bridgeOf = null;
      c.crossDur = 0;
      c.layer = 1;
      c.onRampart = true;
      c.state = 'idle';
      s.climberIds.splice(s.climberIds.indexOf(id), 1);
      cutClimber(g, c);
      continue;
    }
    const gap = Math.max(opts.every ? 0 : 1 / capacity, ahead ? (bodyRadius(ahead) + bodyRadius(c)) / long : 0);
    ahead = c;
    const footD = dist(c.x, c.y, gp.x, gp.y);
    if (!(c.climbT > 0) && footD > FOOT) {
      // not on the ladder yet: the next in line walks up right behind the one on the rungs
      // (those waiting there let him through), the others stand where they are
      const go = aheadT > 0;
      if (go) {
        c._outUntil = g.time + 0.2;
        const k = Math.min(1, (c.speed || 40) * dt / footD);
        c.x += (gp.x - c.x) * k;
        c.y += (gp.y - c.y) * k;
        if (gp.x < c.x - 1) c.facing = -1; else if (gp.x > c.x + 1) c.facing = 1;
        c.animT += dt * 2.2;
      }
      c.state = go ? 'walk' : 'idle';
      c.phase = c.animT % 1;
      aheadT = 0;
      continue;
    }
    const prevT = c.climbT || 0;
    if (opts.every && !(prevT > 0)) { // (his turn has not come: he waits at the foot of it)
      if (g.time < (s.nextOn || 0)) { aheadT = 0; c.state = 'idle'; continue; }
      s.nextOn = g.time + opts.every / climbRate(g, c);
    }
    c.climbT = Math.max(prevT, Math.min(prevT + dt / dur * climbRate(g, c), aheadT - gap));
    aheadT = c.climbT;
    const t = clamp(c.climbT, 0, 1);
    // (up the middle of it from the first rung on)
    if (!(prevT > 0)) { c._offX = c.x - gp.x; c._offY = c.y - gp.y; }
    const off = Math.max(0, 1 - t / 0.12);
    c.x = lerp(gp.x, rp.x, t) + (c._offX || 0) * off;
    c.y = lerp(gp.y, rp.y, t) + (c._offY || 0) * off;
    c.layer = t < face ? 0 : 1;
    const moving = c.climbT > prevT;
    c.state = moving ? 'walk' : 'idle';
    if (moving) c.animT += dt * 2.2;
    c.phase = c.animT % 1;
    if (t >= 1) {
      c.climbing = false;
      c.ladderId = null;
      c.layer = 1;
      c.onRampart = true;
      c.state = 'idle';
      s.climberIds.splice(s.climberIds.indexOf(id), 1);
      cutClimber(g, c);
    }
  }
  if (worth && !lineAt(g, s).length) g.invaderGrid.forEachInRadius(gp.x, gp.y, boardRadius, (inv) => {
    if (!roomOn(g, s) || s.climberIds.length >= capacity) return;
    if (inv.layer !== 0 || inv.climbing || inv.descending || inv.ladderId) return;
    if (inv.cfg && inv.cfg.noClimb) return;
    if (dist(inv.x, inv.y, gp.x, gp.y) < boardRadius) startClimb(g, inv, s);
  });
}

function roadEntryBasis(road) {
  const wps = road.waypoints || [];
  const p0 = wps[0] || road.spawnPt;
  const p1 = wps[1] || wps[0] || road.spawnPt;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const edx = dx / len;
  const edy = dy / len;
  const dir = Math.abs(edx) > Math.abs(edy)
    ? (edx >= 0 ? 'right' : 'left')
    : (edy >= 0 ? 'down' : 'up');
  return { edx, edy, epx: -edy, epy: edx, dir };
}

function findClearSiegeSpawn(g, road, kind) {
  const { edx, edy, epx, epy } = roadEntryBasis(road);
  const radius = SIEGE[kind].radius || 24;
  for (const back of [0, 34, 68, 102]) {
    for (const lat of [0, -14, 14]) {
      const pt = {
        x: road.spawnPt.x - edx * back + epx * lat,
        y: road.spawnPt.y - edy * back + epy * lat,
      };
      if (engineSolidAt(g, pt.x, pt.y)) continue;
      let overlaps = false;
      for (const other of g.sieges) {
        if (other.remove || other.state === 'destroyed') continue;
        const minSep = radius + (SIEGE[other.kind]?.radius || 24) + 6;
        if (dist(pt.x, pt.y, other.x, other.y) < minSep) { overlaps = true; break; }
      }
      if (!overlaps) return pt;
    }
  }
  return {
    x: road.spawnPt.x - edx * 102,
    y: road.spawnPt.y - edy * 102,
  };
}

function findRampartForSlot(castle, slot) {
  const list = castle.ramparts || [];
  if (slot.rampartPt) {
    const hit = list.find((r) =>
      slot.rampartPt.x >= r.x && slot.rampartPt.x <= r.x + r.w
      && slot.rampartPt.y >= r.y && slot.rampartPt.y <= r.y + r.h,
    );
    if (hit) return hit;
  }
  return list.find((r) => r.side === slot.side) || null;
}

/** Where a ladder against a round tower meets its rim, straight in from the ladder's foot. */
function towerRimFor(castle, slot) {
  const t = (castle.towers || []).find((q) => q.id === slot.tower);
  if (!t) return null;
  const u = dirVec(slot.approachDir);
  const o = u.y !== 0 ? slot.rampartPt.x - t.x : slot.rampartPt.y - t.y;
  const back = Math.sqrt(Math.max(0, t.r * t.r - o * o));
  return u.y !== 0 ? { x: slot.rampartPt.x, y: t.y - u.y * back } : { x: t.x - u.x * back, y: slot.rampartPt.y };
}

function computeDockHookPoint(castle, slot, inset = 10) {
  if (slot.tower) return { x: slot.rampartPt.x, y: slot.rampartPt.y }; // on the tower's top
  const band = findRampartForSlot(castle, slot);
  if (!band) return { x: slot.rampartPt.x, y: slot.rampartPt.y };
  if (slot.approachDir === 'down') return { x: slot.groundPt.x, y: band.y + inset };
  if (slot.approachDir === 'up') return { x: slot.groundPt.x, y: band.y + band.h - inset };
  if (slot.approachDir === 'right') return { x: band.x + inset, y: slot.groundPt.y };
  if (slot.approachDir === 'left') return { x: band.x + band.w - inset, y: slot.groundPt.y };
  return { x: slot.rampartPt.x, y: slot.rampartPt.y };
}

function rollTowerSquad(g) {
  if (g.faction !== 'human' && g.director && g.director.rollTowerSquad) return g.director.rollTowerSquad();
  const weights = SIEGE.tower.squadWeights?.[g.difficultyId]?.[g.directorId] || [50, 30, 14, 5, 1];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = g.rng.next() * total;
  let knights = 0;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) { knights = i; break; }
  }
  const squadN = SIEGE.tower.squad || 4;
  knights = clamp(knights, 0, squadN);
  const queue = [];
  for (let i = 0; i < knights; i++) queue.push('invader_knight');
  for (let i = knights; i < squadN; i++) queue.push('invader_raider');
  return queue;
}

const RAMS_WHOLE = 2; // rams at one time against a castle all of whose walls can be rammed (its many short walls would each get one)

export function spawnSiege(g, kind, roadId, opts = {}) {
  if (kind === 'wood') return plantWood(g, g.director.persona.inWood(), opts.side); // (it finds its own way in)
  if (kind === 'ram' && g.castle.whole && g.sieges.filter((s) => s.kind === 'ram' && s.state !== 'destroyed' && !s.remove).length >= RAMS_WHOLE) return null;
  if (kind === 'ladder' && g.captor && g.director.freeSlots(['tower']).length < 2) return null; // (Velka keeps a place for her cage)
  const asked = resolveRoad(g, roadId, opts.side);
  if (!asked) return null;
  const way = g.director.entry(kind, asked, opts.near); // (a free warlord's: the place first, then the way in)
  const road = way ? way.road : asked;

  const entry = roadEntryBasis(road);
  const startPt = findClearSiegeSpawn(g, road, kind);
  const startWpIdx = Math.min(1, road.waypoints.length - 1);
  const startedIn = isInsideNavBounds(startPt.x, startPt.y, 18);

  const far = standsOff(kind); // (it stops well back from the wall)
  if (kind === 'ram' || far) {
    const seg = kind === 'anchor' ? anchorWall(g, opts.side || road.side, startPt) : kind === 'root' ? rootWall(g, opts.side || road.side, startPt) : kind === 'cannon' ? nextWall(g, { roadId: road.id, ...startPt }) : far ? g.director.pickRamTarget(road.side, startPt, true) : way ? way.place.seg : g.director.pickRamTarget(road.side, startPt);
    if (!seg) return null;
    const fr = far ? SIEGE[kind] : factionSiege(g) ? factionSiege(g).ram : null;
    const maxHp = Math.round((fr ? fr.hp : SIEGE.ram.hp) * g.diff.hpMul);
    const s = {
      id: nid(g), kind, segId: seg.id, slotId: null, roadId: road.id,
      faction: g.faction || 'human',
      bounty: fr ? fr.bounty : undefined,
      segDmg: fr ? fr.segDmg : SIEGE.ram.segDmg,
      baseCycle: fr ? fr.cycle : SIEGE.ram.cycle,
      baseRoll: fr ? fr.rollSpeed : SIEGE.ram.rollSpeed,
      dir: entry.dir,
      x: startPt.x, y: startPt.y,
      waypoints: road.waypoints, wpIdx: startWpIdx,
      entered: startedIn,
      hp: maxHp, maxHp,
      state: 'approach', phase: 0, atkT: 0, atkDur: SIEGE.ram.cycle, hitFired: false,
      flash: 0, wreckT: 0, remove: false,
      carrierIds: [], climberIds: [], squadQueue: [], squadLeft: 0, bridgeT: 0, unloadT: 0,
      rollSpeed: fr ? fr.rollSpeed : SIEGE.ram.rollSpeed,
    };
    registerSiege(g, s);
    for (let i = 0; kind === 'cannon' && i < 2; i++) {
      const inv = spawnInvader(g, 'dwarf_crew', road.id, 'carrier');
      if (!inv) continue;
      inv.x = startPt.x - entry.edx * 20 + entry.epx * (i ? 18 : -18);
      inv.y = startPt.y - entry.edy * 20 + entry.epy * (i ? 18 : -18);
      inv.entered = isInsideNavBounds(inv.x, inv.y, 16);
      addCrew(s, inv);
    }
    return s;
  }

  let slot = way ? way.place.slot : g.director.pickFreeSlot([kind], road.side, startPt);
  if (kind === 'ladder') slot = g.director.farOfPair(slot, startPt);
  if (!slot) return null;

  const okCfg = factionSiege(g) ? factionSiege(g)[kind] : null;
  const maxHp = Math.round((okCfg ? okCfg.hp : SIEGE[kind].hp) * g.diff.hpMul);
  const towerSquad = kind === 'tower' ? rollTowerSquad(g) : [];
  const s = {
    id: nid(g), kind, segId: slot.segmentId, slotId: slot.id, roadId: road.id,
    inward: !!slot.inner, // carried into the castle: goes where its carriers walk
    faction: g.faction || 'human',
    bounty: okCfg ? okCfg.bounty : undefined,
    climbDur: kind === 'ladder' ? (okCfg ? okCfg.climbDur : SIEGE.ladder.climbDur) : undefined,
    arrowResist: kind === 'tower' && okCfg ? okCfg.arrowResist : undefined,
    baseRoll: kind === 'tower' ? (okCfg ? okCfg.rollSpeed : SIEGE.tower.rollSpeed) : undefined,
    dir: entry.dir,
    x: startPt.x, y: startPt.y,
    waypoints: offCauseway(g.castle, road.waypoints), wpIdx: startWpIdx,
    entered: startedIn,
    groundX: slot.groundPt.x, groundY: slot.groundPt.y,
    rampartX: slot.rampartPt.x, rampartY: slot.rampartPt.y,
    hp: maxHp, maxHp,
    state: 'approach', phase: 0, atkT: 0, atkDur: 1, hitFired: false,
    flash: 0, wreckT: 0, remove: false,
    carrierIds: [], climberIds: [],
    squadQueue: towerSquad,
    squadLeft: towerSquad.length,
    bridgeT: 0, unloadT: 0,
    rollSpeed: kind === 'tower'
      ? (okCfg ? okCfg.rollSpeed : SIEGE.tower.rollSpeed)
      : (okCfg ? okCfg.carrySpeed : SIEGE.ladder.carrySpeed) * INVADER_SPEED_MUL, // carried on foot
  };
  registerSiege(g, s);

  if (kind === 'ladder') {
    const nCarry = okCfg ? okCfg.carriers : 2;
    for (let i = 0; i < nCarry; i++) {
      const inv = spawnInvader(g, okCfg ? okCfg.carrierType : 'invader_raider', road.id, 'carrier');
      if (inv) {
        const side = i % 2 === 0 ? -1 : 1;
        const back = 16 + Math.floor(i / 2) * 14;
        const cx = startPt.x - entry.edx * back + entry.epx * side * 13;
        const cy = startPt.y - entry.edy * back + entry.epy * side * 13;
        if (!invaderSolidAt(g, cx, cy)) { inv.x = cx; inv.y = cy; }
        inv.entered = isInsideNavBounds(inv.x, inv.y, 16);
        inv.ladderId = s.id;
        inv.carrying = true;
        inv.carrySeat = i; // its own place on the ladder, for the whole carry
        s.carrierIds.push(inv.id);
      }
    }
  } else if (kind === 'tower') {
    if (g.captor) loadCage(g, s);
    const kChance = SIEGE.tower.escortKnightChance?.[g.difficultyId]?.[g.directorId] ?? 0.15;
    for (let i = 0; i < 2; i++) {
      const heavy = g.rng.next() < (okCfg ? kChanceOrk(g) : kChance);
      const escortType = okCfg
        ? (heavy ? okCfg.escortHeavyType : okCfg.escortType)
        : (heavy ? 'invader_knight' : 'invader_raider');
      const inv = spawnInvader(g, escortType, road.id, 'assault');
      if (inv) {
        const side = i % 2 === 0 ? -1 : 1;
        const back = 16;
        const cx = startPt.x - entry.edx * back + entry.epx * side * 26;
        const cy = startPt.y - entry.edy * back + entry.epy * side * 26;
        if (!invaderSolidAt(g, cx, cy)) { inv.x = cx; inv.y = cy; }
        inv.entered = isInsideNavBounds(inv.x, inv.y, 16);
        inv.towerId = s.id;
        s.carrierIds.push(inv.id);
      }
    }
  }
  return s;
}

function kChanceOrk(g) {
  return [0.1, 0.22, 0.35, 0.48, 0.6][g.diff.rank ?? 2];
}

const CARRY_SLACK = 10;   // px a carrier may trail its place before the ladder waits for it
const CARRY_LET_GO = 3;   // s a carrier held fast short of its place lets go of the ladder
const CARRY_WAIT = 1;     // s the ladder waits for one carrier trailing its place, at most
/**
 * A carrier's place on its ladder: beside it (alternate sides, pairs further back), or, where
 * stone stands there or between it and the ladder (the thin causeway parapet the ladder has
 * just rounded), tucked in behind it on the line it has just travelled.
 */
function carryPlace(g, s, c) {
  const k = c.carrySeat || 0;
  const dv = dirVec(s.dir);
  const pv = perpVec(s.dir);
  const side = k % 2 === 0 ? -1 : 1;
  const back = 16 + Math.floor(k / 2) * 14;
  const x = s.x - dv.x * back + pv.x * side * 13;
  const y = s.y - dv.y * back + pv.y * side * 13;
  if (groundClear(g, s.x, s.y, x, y)) return { x, y };
  return trailPoint(s, 26 + k * 12);
}

const RUN_UP = 36; // px straight out from its place a ladder is turned to the wall
/**
 * Where a ladder is squared up to the wall before it goes in: so it comes at the wall top first with
 * its men at its foot, and passes behind the ladders that stand there. Null with no room for it.
 */
function runUp(g, s, slot) {
  const d = dirVec(slot.approachDir), gp = slot.groundPt, p = { x: gp.x - d.x * RUN_UP, y: gp.y - d.y * RUN_UP };
  return isOnBattlefield(p.x, p.y, 8) && !engineSolidAt(g, p.x, p.y) && groundClear(g, p.x, p.y, gp.x, gp.y) ? p : null;
}

/** Where a ladder that has just hooked on stands on the ground: at the foot of it as drawn, or as near to it as there is ground to walk on. */
function ladderFoot(g, s, slot) {
  const d = dirVec(s.dir), gp = slot.groundPt, x = s.ax - d.x * LADDER_FOOT, y = s.ay - d.y * LADDER_FOOT;
  for (let k = 0; k < 1; k += 0.1) {
    const p = { x: lerp(x, gp.x, k), y: lerp(y, gp.y, k) };
    if (isOnBattlefield(p.x, p.y, 8) && groundClear(g, gp.x, gp.y, p.x, p.y)) return p;
  }
  return gp;
}

/** True when nothing an invader can't walk through lies on the straight line a-b. */
function groundClear(g, ax, ay, bx, by) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
  for (let i = 1; i <= n; i++) if (invaderSolidAt(g, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
  return true;
}

const TRAIL_STEP = 4;   // px between the points a carried ladder remembers of its way
const TRAIL_LEN = 24;   // points kept: ~90 px, more than the last carrier's place behind it
/** The point `back` px behind the ladder along the way it actually came. */
function trailPoint(s, back) {
  let px = s.x, py = s.y, left = back;
  const tr = s.trail || [];
  for (let i = tr.length - 1; i >= 0; i--) {
    const d = Math.hypot(tr[i].x - px, tr[i].y - py);
    if (d >= left) return { x: px + ((tr[i].x - px) * left) / d, y: py + ((tr[i].y - py) * left) / d };
    left -= d; px = tr[i].x; py = tr[i].y;
  }
  const dv = dirVec(s.dir); // a fresh ladder: straight back along its heading
  return { x: px - dv.x * left, y: py - dv.y * left };
}

/** Can a ladder bound for an inner wall still be carried there on foot? (asked again when the walls change) */
function inwardReachable(g, s, slot) {
  if (!slot) return false;
  g.nav.ensureBuilt(g);
  if (s._reachVer !== g.nav.version || s._reachSlot !== slot.id) {
    s._reachVer = g.nav.version;
    s._reachSlot = slot.id;
    s._reachOk = !!findInvaderPath(g, s.x, s.y, slot.groundPt.x, slot.groundPt.y);
  }
  return s._reachOk;
}

/**
 * A ladder or siege tower whose way to its wall has closed, or whose wall has come to lead nowhere,
 * goes to the nearest free place for one (looked for every 2 s). With none free for 10 s its men
 * leave it and join the assault on foot. True while it stays put.
 */
const RESLOT_GIVE_UP = 10;
function reslot(g, s) {
  if (g.time < (s._reslotT || 0)) return true;
  s._reslotT = g.time + 2;
  const next = g.director.pickFreeSlot([s.kind], null, { x: s.x, y: s.y });
  if (!next || next.id === s.slotId) {
    s._strandT = s._strandT ?? g.time;
    if (g.time - s._strandT >= RESLOT_GIVE_UP) {
      for (const id of s.carrierIds) { const c = getInvader(g, id); if (c && c.ladderId === s.id) { c.carrying = false; c.ladderId = null; } }
      if (s.kind === 'tower') leaveTower(g, s);
    }
    return true;
  }
  s._strandT = null;
  s.slotId = next.id;
  s.segId = next.segmentId;
  s.inward = !!next.inner;
  s.groundX = next.groundPt.x; s.groundY = next.groundPt.y;
  s.rampartX = next.rampartPt.x; s.rampartY = next.rampartPt.y;
  s.path = null;
  s.wpIdx = s.waypoints ? s.waypoints.length : 0;
  return false;
}

/** No wall anywhere is worth its bridge: its squad gets off where it stands, and the tower is left to fall. */
function leaveTower(g, s) {
  const crew = s.squadQueue && s.squadQueue.length ? s.squadQueue.splice(0) : Array(s.squadLeft).fill(TOWER_CREW[s.faction || 'human']);
  s.squadLeft = 0;
  crew.forEach((type, i) => {
    const u = spawnInvader(g, type, s.roadId, 'assault');
    if (u) { u.x = s.x + (i % 2 ? 14 : -14); u.y = s.y + 10 + Math.floor(i / 2) * 12; u.entered = isInsideNavBounds(u.x, u.y, 16); }
  });
  s.state = 'destroyed'; s.hp = 0; s.wreckT = 0;
}

/**
 * A road's waypoints up to where it goes onto a walled causeway: only rams go up one (it leads
 * to a gate and nothing else); a ladder or tower leaves the road at its foot.
 */
function offCauseway(castle, wps) {
  const cw = castle.causeway;
  if (!cw) return wps;
  const foot = cw.pts[0];
  const i = wps.findIndex((p) => Math.hypot(p.x - foot.x, p.y - foot.y) < cw.halfWidth);
  return i >= 0 ? wps.slice(0, i) : wps;
}

/** A ladder (or a Mother Root's root: sim/grove.js) hooks on at `slot`, and keeps `mul` of its life. */
export function hookLadder(g, s, slot, mul = SIEGE.ladder.dockedHpMul ?? 1) {
  s.state = 'docked';
  s.dockT = 0;
  s.dir = slot.approachDir;
  // hooked on the wall it keeps a fifth of its life (the same share of it it had)
  s.maxHp = Math.max(1, Math.round(s.maxHp * mul));
  s.hp = Math.min(s.maxHp, Math.max(1, s.hp * mul));
  s.path = null;
  const hookPt = computeDockHookPoint(g.castle, slot, 10);
  s.rampartX = hookPt.x;
  s.rampartY = hookPt.y;
  const band = slot.tower ? null : findRampartForSlot(g.castle, slot);
  const u = dirVec(slot.approachDir);
  const rim = slot.tower ? towerRimFor(g.castle, slot) : null;
  if (rim) {
    // against a tower: its top rests on the rim, as on a wall's parapet
    const dockDist = slot.approachDir === 'up' ? 24 : 20;
    s.ax = u.y !== 0 ? slot.groundPt.x : rim.x - u.x * dockDist;
    s.ay = u.y !== 0 ? rim.y - u.y * dockDist : slot.groundPt.y;
  } else if (band) {
    if (slot.approachDir === 'down' || slot.approachDir === 'up') {
      const edge = slot.approachDir === 'down' ? band.y : band.y + band.h;
      const dockDist = slot.approachDir === 'up' ? 24 : 20;
      s.ax = slot.groundPt.x;
      s.ay = edge - u.y * dockDist;
    } else {
      const edge = slot.approachDir === 'right' ? band.x : band.x + band.w;
      s.ay = slot.groundPt.y;
      s.ax = edge - u.x * 20;
    }
  } else {
    s.ax = (slot.groundPt.x + slot.rampartPt.x) * 0.5;
    s.ay = (slot.groundPt.y + slot.rampartPt.y) * 0.5;
  }
  s.foot = ladderFoot(g, s, slot);
  const { groundPt: a, rampartPt: b } = slot;
  s.top = topOf(g, s.foot, b);
  if (!s.root) s.every = s.climbDur * SIEGE.ladder.next;
  s.face = Math.min(0.95, dist(s.foot.x, s.foot.y, (a.x + b.x) / 2, (a.y + b.y) / 2) / (dist(s.foot.x, s.foot.y, s.top.x, s.top.y) || 1));
}
const STEP_OFF = 11; // px onto the wall-walk he is up: clear of the battlements
/** Where the climb ends: as soon as there is wall-walk under his feet. */
function topOf(g, foot, rp) {
  const l = dist(foot.x, foot.y, rp.x, rp.y) || 1, at = (d) => ({ x: lerp(foot.x, rp.x, d / l), y: lerp(foot.y, rp.y, d / l) });
  for (let d = l * 0.4; d < l - STEP_OFF; d += 2) { const p = at(d); if (layer1Walkable(g, p.x, p.y)) return at(d + STEP_OFF); }
  return rp;
}

export function updateSiege(g, s, dt) {
  s.flash = Math.max(0, s.flash - dt * 4);
  if (g.routing && s.kind === 'ram' && s.state === 'attack') return;

  if (s.state === 'destroyed') {
    s.wreckT += dt;
    if (s.wreckT > 7) s.remove = true;
    return;
  }

  if (s.kind === 'cannon') { updateCannon(g, s, dt); return; }
  if (s.kind === 'hourglass') { updateHourglass(g, s, dt); return; }
  if (s.kind === 'anchor') { updateAnchor(g, s, dt); return; }
  if (s.kind === 'ramp') { updateRamp(g, s, dt); return; }
  if (s.kind === 'root') { updateRoot(g, s, dt); return; }
  if (s.kind === 'wood') { updateWood(g, s, dt); return; }

  const slot = getSlot(g, s.slotId);

  if (s.kind === 'ladder') {
    if (s.state === 'approach') {
      // The carriers carry the ladder: each walks to its own place on it, and the ladder only
      // moves on while every one of them is at its place.
      const carriers = s.carrierIds
        .map((id) => getInvader(g, id))
        .filter((c) => c && c.state !== 'death' && !c.remove && c.carrying && c.ladderId === s.id);
      if (!carriers.length) {
        destroySiege(g, s, 'fell');
        return;
      }
      // bound for an inner wall and the way in has closed (its breach rebuilt): another wall
      if (((s.inward && !inwardReachable(g, s, slot)) || !worthClimbing(g, slot)) && reslot(g, s)) return;
      const gp = slot ? slot.groundPt : { x: s.groundX, y: s.groundY };
      // it waits for a carrier trailing its place, but never long: one that hasn't caught up
      // within CARRY_WAIT (blocked, jostled by the crowd) catches up as the ladder goes on
      const lagging = carriers.some((c) => {
        const p = carryPlace(g, s, c);
        return dist(c.x, c.y, p.x, p.y) > CARRY_SLACK && (c._carryTrailT || 0) < CARRY_WAIT;
      });
      const front = slot && s.lined !== slot.id ? runUp(g, s, slot) : null; // (squared up to the wall first)
      const there = !lagging && engineAdvance(g, s, front || gp, dt);
      if (slot && (!front || there || dist(s.x, s.y, front.x, front.y) < 10)) s.lined = slot.id;
      const arrived = there && !front;
      const tr = s.trail || (s.trail = []);
      const last = tr[tr.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) >= TRAIL_STEP) {
        tr.push({ x: s.x, y: s.y });
        if (tr.length > TRAIL_LEN) tr.shift();
      }
      const dv = dirVec(s.dir);
      for (const c of carriers) {
        const p = carryPlace(g, s, c);
        const x0 = c.x;
        const y0 = c.y;
        const d0 = dist(c.x, c.y, p.x, p.y);
        const spd = Math.max(c.speed, s.rollSpeed * 1.5);
        // far behind (knocked back, round an obstacle): find the way; close: step straight in
        if (d0 > 24 && c.entered) invaderNavigateTo(g, c, p.x, p.y, spd, dt);
        else invaderToward(g, c, p.x, p.y, spd, dt);
        const d1 = dist(c.x, c.y, p.x, p.y);
        const moved = Math.hypot(c.x - x0, c.y - y0) > 0.05;
        // one held fast (by a tower drum, a crowd), not just catching up, lets go after a
        // while: the others carry on
        const held = d1 > CARRY_SLACK && d1 > d0 - c.speed * dt * 0.25;
        c._carryLagT = held ? (c._carryLagT || 0) + dt : 0;
        c._carryTrailT = d1 > CARRY_SLACK ? (c._carryTrailT || 0) + dt : 0;
        if (c._carryLagT > CARRY_LET_GO) { c.carrying = false; c.ladderId = null; continue; }
        if (!c.entered && isInsideNavBounds(c.x, c.y, 16)) c.entered = true;
        c.state = moved ? 'walk' : 'idle';
        if (moved) { c.animT += dt * 1.6; c.phase = c.animT % 1; }
        c.facing = dv.x !== 0 ? (dv.x > 0 ? 1 : -1) : c.facing;
      }
      if (arrived && slot) {
        hookLadder(g, s, slot, s.pack ? HUNT.holds : undefined);
        // those who carried it are the first in line at its foot
        for (const id of s.carrierIds) {
          const c = getInvader(g, id);
          if (!c || !c.carrying) continue;
          c.carrying = false;
          if (c.state !== 'death' && !c.remove && c.ladderId === s.id) { c.waitClimb = true; (s.line ??= []).push(id); }
        }
        sfxAt(g, s, 'ladderHook');
      }
      return;
    }

    if (s.state === 'docked') {
      s.dockT += dt;
      if (s.ax !== undefined) {
        const k = Math.min(1, dt * 16);
        s.x += (s.ax - s.x) * k;
        s.y += (s.ay - s.y) * k;
      }
      const gp = boardPt(g, s);
      stepBridgeClimbers(g, s, gp, s.top, s.climbDur, dt, 26, { capacity: s.capacity, every: s.every });
      return;
    }
    return;
  }

  if (s.kind === 'tower') {
    const liveEscorts = s.carrierIds
      .map((id) => getInvader(g, id))
      .filter((c) => c && c.state !== 'death' && !c.remove);

    if (s.state === 'approach') {
      const speedMul = liveEscorts.length >= 2
        ? 1.0
        : liveEscorts.length === 1
          ? SIEGE.tower.oneEscortSpeedMul
          : SIEGE.tower.noEscortSpeedMul;
      s.rollSpeed = (s.baseRoll || SIEGE.tower.rollSpeed) * speedMul;
      if (s.caged && standsBack(g, s)) return; // (Velka's: till her assault)

      if (!worthClimbing(g, slot) && reslot(g, s)) return;
      const place = getSlot(g, s.slotId);
      const gp = place ? place.groundPt : { x: s.groundX, y: s.groundY };
      const arrived = engineAdvance(g, s, gp, dt);
      if (arrived && slot) {
        s.state = 'docked';
        s.dir = slot.approachDir;
        s.path = null;
        // its bridge down, it keeps half its life (the same share of it it had)
        const mul = SIEGE.tower.dockedHpMul ?? 1;
        s.maxHp = Math.max(1, Math.round(s.maxHp * mul));
        s.hp = Math.min(s.maxHp, Math.max(1, s.hp * mul));
        const hookPt = computeDockHookPoint(g.castle, slot, 14);
        s.rampartX = hookPt.x;
        s.rampartY = hookPt.y;
        s.bridgeT = 0;
        s.unloadT = 0;
        s.phase = 0;
        s.x = gp.x;
        s.y = gp.y;
        emitPopup(g.fx, s.x, s.y - 30, TOWER_OPENS[s.faction || 'human'], '#ff9a7a', 12);
        sfxAt(g, s, 'bridgeDrop');
      }
      return;
    }
    if (s.state === 'docked') {
      s.bridgeT += dt;
      s.phase = clamp(s.bridgeT / SIEGE.tower.bridgeDur, 0, 1);
      if (s.phase >= 1) {
        if (s.cage) tickCage(g, s, dt);
        // those on the bridge walk on; once the squad is off, others go in at the tower's foot
        // and climb its inner stair
        const gp = slot ? slot.groundPt : { x: s.groundX, y: s.groundY };
        const rp = slot ? slot.rampartPt : { x: s.rampartX, y: s.rampartY };
        stepBridgeClimbers(g, s, gp, rp, TOWER_CLIMB, dt, 30, {
          enclosed: true,
          capacity: s.squadLeft > 0 ? 0 : SIEGE.tower.capacity || 3,
        });
        if (s.squadLeft > 0) {
          s.unloadT -= dt;
          if (s.unloadT <= 0 && slot) {
            // one after another, each from its own place on the deck (a fifth and later: up
            // through the trapdoor), alternating sides of the bridge
            const nth = s.squadOut || 0;
            s.squadOut = nth + 1;
            const horiz = slot.approachDir === 'down' || slot.approachDir === 'up';
            const uType = (s.squadQueue && s.squadQueue.length) ? s.squadQueue.shift() : TOWER_CREW[s.faction || 'human'];
            const inv = spawnInvader(g, uType, s.roadId, 'assault');
            if (inv) {
              const spread = nth % 2 ? 8 : -8;
              let kx = slot.rampartPt.x + (horiz ? spread : 0);
              let ky = slot.rampartPt.y + (horiz ? 0 : spread);
              if (!layer1Walkable(g, kx, ky)) { kx = slot.rampartPt.x; ky = slot.rampartPt.y; }
              const from = s.caged ? cageDoor(s.dir) : deckSpot(s.dir, nth);
              inv.crossX = inv.x = s.x + from.x;
              inv.crossY = inv.y = s.y + from.y;
              inv.crossToX = kx;
              inv.crossToY = ky;
              inv.crossDur = dist(inv.x, inv.y, kx, ky) / DECK_PACE;
              inv.bridgeOf = s.id;
              inv.fromStair = nth > 3 || !!s.caged;
              inv.rise = inv.fromStair ? 0 : 1;
              inv.climbing = true;
              inv.insideTower = true;
              inv.climbT = 0;
              inv.ladderId = s.id;
              inv.entered = true;
              inv.segId = s.segId;
              s.climberIds.push(inv.id);
            }
            s.squadLeft = s.squadQueue ? s.squadQueue.length : Math.max(0, s.squadLeft - 1);
            s.unloadT = SIEGE.tower.unloadInterval;
            sfxAt(g, s, 'clang', true);
          }
        }
      }
      return;
    }
    return;
  }

  if (s.kind === 'ram') {
    const road = getRoad(g, s.roadId);
    if (s.state === 'parked') {
      // every outer wall and gate is down: it waits back from the wall till one is rebuilt
      const next = g.director.pickRamTarget(road ? road.side : null, { x: s.x, y: s.y });
      if (!next) { parkRam(g, s, dt); return; }
      s.segId = next.id; // a rebuilt piece: back to work
    }
    let seg = getSegment(g, s.segId);
    if (!seg) { s.remove = true; return; }
    if (s.state === 'parked' || g.breached.has(seg.id) || g.segmentHp[seg.id] <= 0) {
      const next = s.state === 'parked' ? seg : g.director.pickRamTarget(road ? road.side : null, { x: s.x, y: s.y });
      if (!next) {
        // nothing left to batter: roll back out of the breach's way and wait (not vanish)
        s.state = 'parked';
        s.parkPt = ramParkPoint(g, s, seg);
        s.segId = null;
        s.atkT = 0;
        s.hitFired = false;
        parkRam(g, s, dt);
        return;
      }
      s.parkPt = null;
      s._backing = false;
      s.segId = next.id;
      s.state = 'approach';
      s.atkT = 0;
      s.hitFired = false;
      s.path = null;
      s.pathGoal = null;
      s.wpIdx = isInsideNavBounds(s.x, s.y, 18) ? s.waypoints.length : Math.min(1, s.waypoints.length - 1);
      seg = next;
    }

    if (s.state === 'approach') {
      // a ram rolls itself (no crew) at a fixed share of its base speed
      s.rollSpeed = (s.baseRoll || SIEGE.ram.rollSpeed) * SIEGE.ram.speedMul;
      const arrived = engineAdvance(g, s, seg.dockPoint, dt);
      if (arrived) {
        s.state = 'attack';
        s.atkT = 0;
        s.hitFired = false;
        s.dir = seg.approachDir;
      }
      return;
    }

    if (s.state === 'attack') {
      s.atkDur = (s.baseCycle || SIEGE.ram.cycle) * SIEGE.ram.cycleMul;

      if (tickAttack(s, dt, SIEGE_TYPES.ram.hitPhase)) {
        const dv = dirVec(seg.approachDir);
        const hx = seg.dockPoint.x + dv.x * 20;
        const hy = seg.dockPoint.y + dv.y * 20;
        damageSegment(g, seg.id, (s.segDmg || SIEGE.ram.segDmg) * g.diff.dmgMul);
        emitBurst(g.fx, hx, hy, { count: 12, kind: 'debris', color: '#8b8678', speed: 130, life: 0.6, size: 2.8, gravity: 220 });
        emitBurst(g.fx, hx, hy, { count: 5, kind: 'dust', color: '#c9bb99', speed: 60, life: 0.6, size: 4, gravity: 30 });
        emitRing(g.fx, hx, hy, { r0: 4, r1: 30, life: 0.3, color: 'rgba(255,220,160,0.8)', width: 3 });
        sfxAt(g, { x: hx, y: hy }, 'ramImpact', seg.kind);
        g.hitstop = Math.max(g.hitstop, 0.025);
      }
    }
  }
}

/**
 * Where a ram with nothing left to batter waits: backed straight out from the wall it was
 * working, clear of the breach, other engines and the castle (first open spot tried).
 */
const ramParkPoint = (g, s, seg) => standOff(g, s, seg, [90, 70, 115, 140], 36);

/**
 * An open spot straight out from a wall: the first of the distances `backs` with room, or beside
 * it in steps of `aside` px. Clear of the castle and of every other engine, and of where the
 * cannons are headed.
 */
export function standOff(g, s, seg, backs, aside) {
  const dv = dirVec(seg.approachDir); // toward the wall
  const pv = perpVec(seg.approachDir);
  const base = seg.dockPoint;
  for (const back of backs) {
    for (const side of [0, 1, -1, 2, -2]) {
      const x = base.x - dv.x * back + pv.x * side * aside;
      const y = base.y - dv.y * back + pv.y * side * aside;
      if (!isOnBattlefield(x, y, 24) || engineSolidAt(g, x, y)) continue;
      const crowded = g.sieges.some((o) => o !== s && !o.remove && o.state !== 'destroyed'
        && [o, o.post].some((p) => p && dist(p.x, p.y, x, y) < (ENGINE_RADIUS[o.kind] || 24) + (ENGINE_RADIUS[s.kind] || 28)));
      if (!crowded) return { x, y };
    }
  }
  return { x: s.x, y: s.y };
}

/** A parked ram rolls back to its waiting spot, still facing the wall, then stands. */
function parkRam(g, s, dt) {
  if (!s.parkPt) { s._backing = false; return; }
  const faceDir = s.dir;
  s.wpIdx = s.waypoints ? s.waypoints.length : 0;
  s.rollSpeed = (s.baseRoll || SIEGE.ram.rollSpeed) * SIEGE.ram.speedMul;
  const arrived = dist(s.x, s.y, s.parkPt.x, s.parkPt.y) < 4 || engineAdvance(g, s, s.parkPt, dt);
  s.dir = faceDir; // backs out, the head still toward the wall
  s._backing = !arrived;
  if (arrived) s.parkPt = null;
}

