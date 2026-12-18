// js/sim/sieges.js
// Siege engine spawning and state machines (assault ladders, siege towers, battering rams).

import { SIEGE_TYPES } from '../siegeArt.js';
import { SIEGE, ORK_SIEGE, UNDEAD_SIEGE, INVADER_SPEED_MUL } from '../config.js';

/** The engine overrides of the enemy faction (null = the human defaults). */
function factionSiege(g) {
  return g.faction === 'ork' ? ORK_SIEGE : g.faction === 'undead' ? UNDEAD_SIEGE : null;
}
import { clamp, lerp, dist, dirVec, perpVec } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import {
  nid, sfx, getSegment, getSlot, getRoad, resolveRoad,
  getInvader, registerSiege,
} from './state.js';
import {
  isInsideNavBounds, layer1Walkable, invaderSolidAt, invaderToward,
  engineSolidAt, engineAdvance, invaderNavigateTo, isOnBattlefield, ENGINE_RADIUS,
} from './movement.js';
import { tickAttack, destroySiege, damageSegment } from './combat.js';
import { spawnInvader, startClimb } from './invaders.js';

function stepBridgeClimbers(g, s, gp, rp, dur, dt, boardRadius = 26, opts = {}) {
  const enclosed = !!opts.enclosed;
  const capacity = opts.capacity || 2;
  // on an open ladder each climber keeps a body's length below the one ahead: the carriers
  // started up together when it docked and climbed as one, a man drawn on top of a man
  const gap = enclosed ? 0 : 1 / capacity;
  let aheadT = Infinity;
  for (const id of s.climberIds.slice()) {
    const c = getInvader(g, id);
    if (!c || c.state === 'death' || c.remove) {
      s.climberIds.splice(s.climberIds.indexOf(id), 1);
      continue;
    }
    c.climbing = true;
    c.insideTower = enclosed;
    const footD = dist(c.x, c.y, gp.x, gp.y);
    if (gap > 0 && !(c.climbT > 0) && footD > 1) {
      // not on the ladder yet: it stands where it is till the foot is clear, then steps to it
      const go = aheadT - gap > 0;
      if (go) {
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
    c.climbT = Math.max(prevT, Math.min(prevT + dt / dur, aheadT - gap));
    aheadT = c.climbT;
    const t = clamp(c.climbT, 0, 1);
    c.x = lerp(gp.x, rp.x, t);
    c.y = lerp(gp.y, rp.y, t);
    c.layer = t < 0.5 ? 0 : 1;
    const moving = c.climbT > prevT;
    c.state = moving ? 'walk' : 'idle';
    if (moving) c.animT += dt * 2.2;
    c.phase = c.animT % 1;
    if (t >= 1) {
      c.climbing = false;
      c.insideTower = false;
      c.ladderId = null;
      c.layer = 1;
      c.onRampart = true;
      c.state = 'idle';
      s.climberIds.splice(s.climberIds.indexOf(id), 1);
    }
  }
  g.invaderGrid.forEachInRadius(gp.x, gp.y, boardRadius, (inv) => {
    if (s.climberIds.length >= capacity) return;
    if (inv.layer !== 0 || inv.climbing || inv.descending || inv.ladderId || inv.ramId) return;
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

function computeDockHookPoint(castle, slot, inset = 10) {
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

export function spawnSiege(g, kind, roadId, opts = {}) {
  const road = resolveRoad(g, roadId, opts.side);
  if (!road) return null;

  const entry = roadEntryBasis(road);
  const startPt = findClearSiegeSpawn(g, road, kind);
  const startWpIdx = Math.min(1, road.waypoints.length - 1);
  const startedIn = isInsideNavBounds(startPt.x, startPt.y, 18);

  if (kind === 'ram') {
    const seg = g.director.pickRamTarget(road.side, startPt);
    if (!seg) return null;
    const ork = g.faction === 'ork';
    const fr = factionSiege(g) ? factionSiege(g).ram : null;
    const maxHp = Math.round((fr ? fr.hp : SIEGE.ram.hp) * g.diff.hpMul);
    const s = {
      id: nid(g), kind, segId: seg.id, slotId: null, roadId: road.id,
      faction: g.faction || 'human',
      bounty: fr ? fr.bounty : undefined,
      segDmg: fr ? fr.segDmg : SIEGE.ram.segDmg,
      baseCycle: fr ? fr.cycle : SIEGE.ram.cycle,
      baseRoll: fr ? fr.rollSpeed : SIEGE.ram.rollSpeed,
      trollPush: false,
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

    if (!opts.noCrew) {
      const count = fr ? fr.crewCount : (SIEGE.ram.crewCount || 2);
      for (let i = 0; i < count; i++) {
        // An ork ram may be shoved by a Troll instead of its lead goblin.
        const crewType = !fr ? 'invader_raider'
          : (ork && i === 0 && opts.trollPush ? 'ork_troll' : fr.crewType);
        const inv = spawnInvader(g, crewType, road.id, 'ram_crew');
        if (inv && crewType === 'ork_troll') s.trollPush = true;
        if (inv) {
          const side = i % 2 === 0 ? -1 : 1;
          const back = 14 + Math.floor(i / 2) * 14;
          const cx = startPt.x - entry.edx * back + entry.epx * side * 20;
          const cy = startPt.y - entry.edy * back + entry.epy * side * 20;
          if (!invaderSolidAt(g, cx, cy)) { inv.x = cx; inv.y = cy; }
          inv.entered = isInsideNavBounds(inv.x, inv.y, 16);
          inv.ramId = s.id;
          s.carrierIds.push(inv.id);
        }
      }
    }
    return s;
  }

  const slot = g.director.pickFreeSlot([kind], road.side, startPt);
  if (!slot) return null;

  const okCfg = factionSiege(g) ? factionSiege(g)[kind] : null;
  const maxHp = Math.round((okCfg ? okCfg.hp : SIEGE[kind].hp) * g.diff.hpMul);
  const towerSquad = kind === 'tower' ? rollTowerSquad(g) : [];
  const s = {
    id: nid(g), kind, segId: slot.segmentId, slotId: slot.id, roadId: road.id,
    faction: g.faction || 'human',
    bounty: okCfg ? okCfg.bounty : undefined,
    capacity: kind === 'ladder' ? (okCfg ? okCfg.capacity : 2) : undefined,
    climbDur: kind === 'ladder' ? (okCfg ? okCfg.climbDur : SIEGE.ladder.climbDur) : undefined,
    arrowResist: kind === 'tower' && okCfg ? okCfg.arrowResist : undefined,
    baseRoll: kind === 'tower' ? (okCfg ? okCfg.rollSpeed : SIEGE.tower.rollSpeed) : undefined,
    dir: entry.dir,
    x: startPt.x, y: startPt.y,
    waypoints: road.waypoints, wpIdx: startWpIdx,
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
        s.carrierIds.push(inv.id);
      }
    }
  } else if (kind === 'tower') {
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

export function updateSiege(g, s, dt) {
  s.flash = Math.max(0, s.flash - dt * 4);
  if (g.routing && s.kind === 'ram' && s.state === 'attack') return;

  if (s.state === 'destroyed') {
    s.wreckT += dt;
    if (s.wreckT > 7) s.remove = true;
    return;
  }

  const slot = getSlot(g, s.slotId);

  if (s.kind === 'ladder') {
    if (s.state === 'approach') {
      const carriers = s.carrierIds
        .map((id) => getInvader(g, id))
        .filter((c) => c && c.state !== 'death' && !c.remove);
      if (!carriers.length) {
        destroySiege(g, s, 'fell');
        return;
      }
      const gp = slot ? slot.groundPt : { x: s.groundX, y: s.groundY };
      const arrived = engineAdvance(g, s, gp, dt);
      const dv = dirVec(s.dir);
      const pv = perpVec(s.dir);
      carriers.forEach((c, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const back = 16 + Math.floor(i / 2) * 14;
        const nx = s.x - dv.x * back + pv.x * side * 13;
        const ny = s.y - dv.y * back + pv.y * side * 13;
        if (!invaderSolidAt(g, nx, ny)) {
          c.x = nx;
          c.y = ny;
        }
        if (!c.entered && isInsideNavBounds(c.x, c.y, 16)) c.entered = true;
        c.state = 'walk';
        c.animT += dt * 1.6;
        c.phase = c.animT % 1;
        c.facing = dv.x !== 0 ? (dv.x > 0 ? 1 : -1) : c.facing;
      });
      if (arrived && slot) {
        s.state = 'docked';
        s.dockT = 0;
        s.dir = slot.approachDir;
        // hooked on the wall it keeps a fifth of its life (the same share of it it had)
        const mul = SIEGE.ladder.dockedHpMul ?? 1;
        s.maxHp = Math.max(1, Math.round(s.maxHp * mul));
        s.hp = Math.min(s.maxHp, Math.max(1, s.hp * mul));
        s.path = null;
        const hookPt = computeDockHookPoint(g.castle, slot, 10);
        s.rampartX = hookPt.x;
        s.rampartY = hookPt.y;
        const band = findRampartForSlot(g.castle, slot);
        const u = dirVec(slot.approachDir);
        if (band) {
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
        for (const id of s.carrierIds) {
          const c = getInvader(g, id);
          if (c && c.state !== 'death' && !c.remove && s.climberIds.indexOf(id) === -1) {
            s.climberIds.push(id);
          }
        }
        sfx(g, 'woodCrack');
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
      const gp = slot ? slot.groundPt : { x: s.x, y: s.y };
      const rp = slot ? slot.rampartPt : { x: s.rampartX, y: s.rampartY };
      stepBridgeClimbers(g, s, gp, rp, s.climbDur || SIEGE.ladder.climbDur, dt, 26, { capacity: s.capacity || 2 });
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

      const gp = slot ? slot.groundPt : { x: s.groundX, y: s.groundY };
      const arrived = engineAdvance(g, s, gp, dt);
      if (arrived && slot) {
        s.state = 'docked';
        s.dir = slot.approachDir;
        s.path = null;
        const hookPt = computeDockHookPoint(g.castle, slot, 14);
        s.rampartX = hookPt.x;
        s.rampartY = hookPt.y;
        s.bridgeT = 0;
        s.unloadT = 0;
        s.phase = 0;
        s.x = gp.x;
        s.y = gp.y;
        emitPopup(g.fx, s.x, s.y - 30, s.faction === 'ork' ? 'DA JAW DROPS!' : s.faction === 'undead' ? 'THE COFFIN-LID FALLS!' : 'SIEGE TOWER DOCKED', '#ff9a7a', 12);
        sfx(g, 'woodCrack');
      }
      return;
    }
    if (s.state === 'docked') {
      s.bridgeT += dt;
      s.phase = clamp(s.bridgeT / SIEGE.tower.bridgeDur, 0, 1);
      if (s.phase >= 1) {
        if (s.squadLeft > 0) {
          s.unloadT -= dt;
          if (s.unloadT <= 0 && slot) {
            const avail = (s.squadQueue && s.squadQueue.length) ? s.squadQueue.length : s.squadLeft;
            const batch = Math.min(SIEGE.tower.unloadBatch || 2, avail);
            const horiz = slot.approachDir === 'down' || slot.approachDir === 'up';
            let kCount = 0;
            let rCount = 0;
            for (let bi = 0; bi < batch; bi++) {
              const fallback = s.faction === 'ork' ? 'ork_savage' : s.faction === 'undead' ? 'undead_skeleton' : 'invader_raider';
              const uType = (s.squadQueue && s.squadQueue.length) ? s.squadQueue.shift() : fallback;
              if (uType === 'invader_knight' || uType === 'ork_black' || uType === 'undead_wraith') kCount++;
              else rCount++;
              const inv = spawnInvader(g, uType, s.roadId, 'assault');
              if (inv) {
                const spread = (bi - (batch - 1) * 0.5) * 16;
                let kx = slot.rampartPt.x + (horiz ? spread : 0);
                let ky = slot.rampartPt.y + (horiz ? 0 : spread);
                if (!layer1Walkable(g, kx, ky)) { kx = slot.rampartPt.x; ky = slot.rampartPt.y; }
                inv.x = kx;
                inv.y = ky;
                inv.layer = 1;
                inv.onRampart = true;
                inv.entered = true;
                inv.segId = s.segId;
              }
            }
            s.squadLeft = s.squadQueue ? s.squadQueue.length : Math.max(0, s.squadLeft - batch);
            s.unloadT = SIEGE.tower.unloadInterval;
            sfx(g, 'clang', true);
          }
        } else {
          // Enclosed internal staircase climb: attackers enter tower base & ascend hidden inside.
          const gp = slot ? slot.groundPt : { x: s.groundX, y: s.groundY };
          const rp = slot ? slot.rampartPt : { x: s.rampartX, y: s.rampartY };
          stepBridgeClimbers(g, s, gp, rp, SIEGE.tower.bridgeTransit, dt, 30, {
            enclosed: true,
            capacity: SIEGE.tower.capacity || 3,
          });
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
      // the crew it docked with pick the ram back up for the new target — but only
      // those still outside and close by; anyone already off fighting stays free
      for (const id of s.carrierIds) {
        const c = getInvader(g, id);
        if (!c || c.state === 'death' || c.remove || c.ramId) continue;
        if (c.layer !== 0 || c.inCourt || c.climbing || c.descending || c.ladderId || c.towerId) continue;
        if (dist(c.x, c.y, s.x, s.y) <= 120) c.ramId = s.id;
      }
    }

    const liveCrew = s.carrierIds
      .map((id) => getInvader(g, id))
      .filter((c) => c && c.state !== 'death' && !c.remove);

    if (s.state === 'approach') {
      // Only crew still attached push and are walked by the ram. Crew it released
      // (at a dock, or when their own update dropped the link) run their own AI;
      // steering them here as well made the two fight every frame.
      const crew = liveCrew.filter((c) => c.ramId === s.id);
      const speedMul = crew.length >= 2
        ? 1.0
        : crew.length === 1
          ? SIEGE.ram.oneCrewSpeedMul
          : SIEGE.ram.noCrewSpeedMul;
      const trollMul = s.trollPush && crew.some((c) => c.type === 'ork_troll') ? ORK_SIEGE.ram.trollPush.speedMul : 1;
      s.rollSpeed = (s.baseRoll || SIEGE.ram.rollSpeed) * speedMul * trollMul;

      const arrived = engineAdvance(g, s, seg.dockPoint, dt);
      const dv = dirVec(s.dir);
      const pv = perpVec(s.dir);
      crew.forEach((c, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const back = 12 + Math.floor(i / 2) * 14;
        const cand = [
          { x: s.x - dv.x * back + pv.x * side * 20, y: s.y - dv.y * back + pv.y * side * 20 },
          { x: s.x - dv.x * back - pv.x * side * 20, y: s.y - dv.y * back - pv.y * side * 20 },
          { x: s.x - dv.x * (back + 6), y: s.y - dv.y * (back + 6) },
        ];
        let placed = false;
        for (const pt of cand) {
          if (!invaderSolidAt(g, pt.x, pt.y) && dist(c.x, c.y, pt.x, pt.y) <= 44) {
            c.x = pt.x;
            c.y = pt.y;
            placed = true;
            break;
          }
        }
        if (!placed) {
          const targetPt = cand.find((pt) => !invaderSolidAt(g, pt.x, pt.y)) || { x: s.x, y: s.y };
          const crewSpd = Math.max(c.speed, s.rollSpeed * 1.25);
          if (!c.entered) {
            invaderToward(g, c, targetPt.x, targetPt.y, crewSpd, dt);
          } else {
            invaderNavigateTo(g, c, targetPt.x, targetPt.y, crewSpd, dt, 0.25);
          }
        }
        if (!c.entered && isInsideNavBounds(c.x, c.y, 16)) c.entered = true;
        c.state = 'walk';
        c.animT += dt * 1.4;
        c.phase = c.animT % 1;
        c.facing = dv.x !== 0 ? (dv.x > 0 ? 1 : -1) : c.facing;
      });

      if (arrived) {
        s.state = 'attack';
        s.atkT = 0;
        s.hitFired = false;
        s.dir = seg.approachDir;
        for (const c of liveCrew) c.ramId = null;
      }
      return;
    }

    if (s.state === 'attack') {
      const nearCrew = liveCrew.filter((c) => dist(c.x, c.y, s.x, s.y) <= 90).length;
      const cycleMul = nearCrew >= 2
        ? 1.0
        : nearCrew === 1
          ? SIEGE.ram.oneCrewCycleMul
          : SIEGE.ram.noCrewCycleMul;
      const trollNear = s.trollPush && liveCrew.some((c) => c.type === 'ork_troll' && dist(c.x, c.y, s.x, s.y) <= 90);
      s.atkDur = (s.baseCycle || SIEGE.ram.cycle) * cycleMul * (trollNear ? ORK_SIEGE.ram.trollPush.cycleMul : 1);

      if (tickAttack(s, dt, SIEGE_TYPES.ram.hitPhase)) {
        const dv = dirVec(seg.approachDir);
        const hx = seg.dockPoint.x + dv.x * 20;
        const hy = seg.dockPoint.y + dv.y * 20;
        damageSegment(g, seg.id, (s.segDmg || SIEGE.ram.segDmg) * g.diff.dmgMul);
        emitBurst(g.fx, hx, hy, { count: 12, kind: 'debris', color: '#8b8678', speed: 130, life: 0.6, size: 2.8, gravity: 220 });
        emitBurst(g.fx, hx, hy, { count: 5, kind: 'dust', color: '#c9bb99', speed: 60, life: 0.6, size: 4, gravity: 30 });
        emitRing(g.fx, hx, hy, { r0: 4, r1: 30, life: 0.3, color: 'rgba(255,220,160,0.8)', width: 3 });
        sfx(g, 'ramImpact');
        g.hitstop = Math.max(g.hitstop, 0.025);
      }
    }
  }
}

/**
 * Where a ram with nothing left to batter waits: backed straight out from the wall it was
 * working, clear of the breach, other engines and the castle (first open spot tried).
 */
function ramParkPoint(g, s, seg) {
  const dv = dirVec(seg.approachDir); // toward the wall
  const pv = perpVec(seg.approachDir);
  const base = seg.dockPoint;
  for (const back of [90, 70, 115, 140]) {
    for (const side of [0, 1, -1, 2, -2]) {
      const x = base.x - dv.x * back + pv.x * side * 36;
      const y = base.y - dv.y * back + pv.y * side * 36;
      if (!isOnBattlefield(x, y, 24) || engineSolidAt(g, x, y)) continue;
      const crowded = g.sieges.some((o) => o !== s && !o.remove && o.state !== 'destroyed'
        && dist(o.x, o.y, x, y) < (ENGINE_RADIUS[o.kind] || 24) + (ENGINE_RADIUS.ram || 28));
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
  s.rollSpeed = (s.baseRoll || SIEGE.ram.rollSpeed) * SIEGE.ram.noCrewSpeedMul;
  const arrived = dist(s.x, s.y, s.parkPt.x, s.parkPt.y) < 4 || engineAdvance(g, s, s.parkPt, dt);
  s.dir = faceDir; // backs out, the head still toward the wall
  s._backing = !arrived;
  if (arrived) s.parkPt = null;
}

