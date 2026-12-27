// js/audit.js
// Development-only invariant checker. It inspects live simulation state and
// reports geometry/AI rule violations (units inside masonry, orphaned climbers,
// stuck soldiers, wrong elevation layers...). Used by the automated verification
// pass (tests/geometry-audit.mjs) and by window.__KR_AUDIT_API__ in the browser.
// The shipped game never calls this; it is pure read-only inspection.

import { dist } from './utils.js';
import { AURA_RADIUS, bodyRadius } from './config.js';
import {
  getZoneById, isPointInZone, isInOuterFootprint, isInOuterFootprintAsym, NORTH_FOOT_INSET,
  isInTowerFootprint, isInCourtyardArea, getStairCorridorAt, WALL_FACE_H,
} from './castles.js';
import { engineSolidAt, pointInCliffs, isInBreachPass } from './game.js';
import { findGridPath, hasGridLOS } from './sim/nav.js';
import { engineOnBreach, homeOf } from './sim/state.js';

function inRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

function onRampartOrTower(castle, x, y) {
  for (const r of castle.ramparts) if (inRect(x, y, r, 2)) return true;
  for (const t of castle.towers) if (dist(x, y, t.x, t.y) <= t.r + 2) return true;
  return false;
}

function onStairRect(castle, x, y) {
  if (getStairCorridorAt(castle, x, y)) return true;
  for (const s of castle.stairs) if (inRect(x, y, s, 4)) return true;
  return false;
}

function inBreachOpening(g, x, y) {
  for (const id of g.breached) {
    const seg = g.castle.segments.find((s) => s.id === id);
    if (seg && inRect(x, y, seg, 2)) return true;
  }
  return false;
}

/** True when the point lies in the solid wall ring (outer minus courtyard). */
function inWallRing(castle, x, y) {
  // (a north wall's hidden foot, past its drawn top edge, is open ground)
  if (!isInOuterFootprintAsym(castle, x, y, -NORTH_FOOT_INSET, 0, 0, 0)) return false;
  // exact courtyard bounds, matching invaderSolidAt in the sim: units standing
  // on the inner wall-face line are on the floor, not in masonry
  return !isInCourtyardArea(castle, x, y, 0);
}

/**
 * Per-frame invariant sweep. Returns an array of
 * { kind, who, id, type, x, y, layer, detail }.
 */
export function geometryViolations(g) {
  const out = [];
  const c = g.castle;
  const push = (kind, who, u, detail) => out.push({
    kind, who, id: u.id, type: u.type || u.kind,
    x: Math.round(u.x), y: Math.round(u.y), layer: u.layer, detail,
  });

  for (const inv of g.invaders) {
    if (inv.state === 'death' || inv.remove) continue;

    // 1. climbers must always have a live ladder under them
    if (inv.climbing) {
      const lad = g.sieges.find((s) => s.id === inv.ladderId);
      if (!lad || lad.remove || lad.state === 'destroyed') {
        push('orphan-climber', 'invader', inv, `climbing with ladder ${inv.ladderId} gone`);
      }
      continue; // mid-climb positions are authored, not simulated
    }

    // 1b. a unit on the ramparts still tied to a ladder and not climbing is
    // frozen there (the top-out release bug): nobody keeps the tie off-climb
    if (inv.layer === 1 && inv.ladderId) {
      push('stranded-climber', 'invader', inv, 'on ramparts still tied to a ladder, not climbing');
    }

    const inCourt = isInCourtyardArea(c, inv.x, inv.y, -2);
    const ring = inWallRing(c, inv.x, inv.y);
    // interior staircases bridge both layers by design; a unit on (or walking
    // down) a stair is not clipping masonry
    // (and one dropping off a broken ladder passes the wall's face on its way down)
    const onStair = onStairRect(c, inv.x, inv.y) || !!inv.descending || !!inv._fall;
    const inBreachP = isInBreachPass(g, inv.x, inv.y);

    // 2. ground invaders may never stand in intact masonry or highland cliffs
    // (the breach corridor pierces the wall's aprons too, as the sim's own collision does)
    if (inv.layer === 0 && ring && !onStair && !inBreachOpening(g, inv.x, inv.y) && !inBreachP) {
      push('invader-in-wall', 'invader', inv, 'layer-0 unit inside solid wall ring');
    }
    if (inv.layer === 0 && pointInCliffs(c, inv.x, inv.y, -2)) {
      push('invader-in-cliff', 'invader', inv, 'layer-0 unit inside impassable highland cliff');
    }
    // 2b. ground invaders may never clip into protruding watchtower cylinders or South wall facades
    if (inv.layer === 0 && !onStair && !inBreachP
        && ((inCourt && isInTowerFootprint(c, inv.x, inv.y, -1, 0))
            || (!isInCourtyardArea(c, inv.x, inv.y, 0) && isInTowerFootprint(c, inv.x, inv.y, 1, 10)))) {
      push('invader-in-tower', 'invader', inv, 'layer-0 unit clipping inside watchtower cylinder');
    }
    if (inv.layer === 0 && !onStair && !inBreachP && !isInOuterFootprint(c, inv.x, inv.y, 0)
        && isInOuterFootprintAsym(c, inv.x, inv.y, 0, WALL_FACE_H - 2, 0, 0)) {
      push('invader-wall-below', 'invader', inv, 'layer-0 unit clipping into south wall facade from below');
    }
    // 3. a breach-free castle keeps invaders out of the courtyard — unless
    // they earned it by walking down an interior staircase from the ramparts
    if (inv.layer === 0 && inCourt && g.breached.size === 0 && !onStair && !inv.viaStair && !inv.viaBreach && !inv.risen) {
      push('invader-in-court', 'invader', inv, 'inside courtyard with no breach');
    }
    // 4. layer-1 units must stand on ramparts/towers
    if (inv.layer === 1 && !onStair && !onRampartOrTower(c, inv.x, inv.y)) {
      push('layer1-off-walk', 'invader', inv, 'layer-1 unit off ramparts/towers');
    }
  }

  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    const marching = !!(d.route && d.route.length);
    if (marching) continue; // route waypoints are walkable by construction
    if (d.layer === 0) {
      if (!isInCourtyardArea(c, d.x, d.y, 6)) push('defender-off-court', 'defender', d, 'layer-0 defender outside courtyard');
      if (inRect(d.x, d.y, c.keep, 2)) push('defender-in-keep', 'defender', d, 'defender inside solid keep');
    } else if (!onRampartOrTower(c, d.x, d.y)) {
      push('defender-off-rampart', 'defender', d, 'layer-1 defender off ramparts/towers');
    }
  }

  const cmd = g.commander;
  if (!cmd.dead) {
    const cmdStair = onStairRect(c, cmd.x, cmd.y);
    if (!cmdStair && cmd.layer === 0 && !isInCourtyardArea(c, cmd.x, cmd.y, 6)) {
      push('commander-off-court', 'commander', cmd, 'commander outside courtyard on layer 0');
    }
    if (!cmdStair && cmd.layer === 1 && !onRampartOrTower(c, cmd.x, cmd.y)) {
      push('commander-off-rampart', 'commander', cmd, 'commander off ramparts on layer 1');
    }
  }

  // hard rule: nobody leaves the battlefield once entered (spawn apron allowed strictly during inward entry)
  const bounds = (u, who) => {
    const strict = (who !== 'invader' && who !== 'siege') || u.entered || u.layer === 1;
    const minX = strict ? -4 : -220;
    const maxX = strict ? 1284 : 1500;
    const minY = strict ? -4 : -220;
    const maxY = strict ? 724 : 940;
    if (u.x < minX || u.x > maxX || u.y < minY || u.y > maxY) {
      push('out-of-bounds', who, u, `position (${Math.round(u.x)},${Math.round(u.y)}) off ${strict ? '1280x720 field' : 'spawn apron'}`);
    }
  };
  for (const inv of g.invaders) if (inv.state !== 'death' && !inv.remove) bounds(inv, 'invader');
  for (const s of g.sieges) if (s.state !== 'destroyed' && !s.remove) bounds(s, 'siege');
  for (const d of g.defenders) if (d.state !== 'death' && !d.remove) bounds(d, 'defender');
  if (!cmd.dead) bounds(cmd, 'commander');

  // hard rule: a ladder (or siege tower) never leans on a stretch of wall that has
  // come down — it topples the moment that stretch breaches
  for (const s of g.sieges) {
    if (s.kind !== 'ladder' && s.kind !== 'tower') continue;
    if (s.remove || s.state === 'destroyed') continue;
    if (engineOnBreach(g, s)) {
      push('engine-on-breach', 'siege', s, `${s.kind} ${s.id} still docked/approaching breached ${s.segId}`);
    }
  }

  // hard rule: the collision safety-net must never have to fire. An eject
  // means some steering path put a unit inside masonry, even for one frame.
  if (g.ejectCount > 0) {
    push('eject-used', 'game', { id: 0, type: 'game', x: 0, y: 0, layer: 0 }, `${g.ejectCount} collision eject(s) this match`);
  }

  // hard rule: no siege engine ever rolls through the castle footprint
  // (wall ring, courtyard, keep) — rams wrap around it instead
  for (const s of g.sieges) {
    if (s.remove || s.state === 'destroyed') continue;
    if (engineSolidAt(g, s.x, s.y)) {
      push('engine-in-footprint', 'siege', s, `${s.kind} ${s.id} inside the footprint at (${Math.round(s.x)},${Math.round(s.y)})`);
    }
  }

  // hard rule: a defender with no threat in its zone and nothing to fight
  // must be back home (walking home is fine — being parked outside the zone
  // with an empty zone is not)
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove || d.attacking) continue;
    if (d.route && d.route.length) continue;
    // a mason mid-march to a damaged wall is on repair duty, not loitering
    if (d.cfg.repair && d.repairWalk) continue;
    const isZoneDef = !d.cfg.ranged && !d.cfg.repair && !!d.zoneId;
    const zone = isZoneDef ? getZoneById(c, d.zoneId) : null;
    const assistingAcrossSeam = !!(isZoneDef && zone && zone.layer === 1 && (
      d.zoneTarget?.crossSeam
      || g.invaders.some((inv) => !inv.insideTower && inv.state !== 'death' && !inv.remove && inv.layer === 1 && dist(inv.x, inv.y, d.x, d.y) <= 135)
    ));
    if (zone && !assistingAcrossSeam && !isPointInZone(c, zone, d.x, d.y, 20)) {
      push('defender-out-of-zone', 'defender', d, `outside assigned ${zone.id} at (${Math.round(d.x)},${Math.round(d.y)})`);
      continue;
    }
    const home = homeOf(d);
    const drift = Math.hypot(d.x - home.x, d.y - home.y);
    if (drift <= (zone ? 24 : AURA_RADIUS + 24)) continue;
    let threat = assistingAcrossSeam;
    // (he waits where he last fought or worked a few seconds before he walks back: LINGER and
    // MASON_STAYS in sim/defenders.js; any longer and he is loitering)
    if (g.time - Math.max(d._foughtT ?? -99, d._workT ?? -99) <= 4.2) threat = true;
    // one still taken up with the enemy it went for has something to fight: an attacker on a
    // courtyard stair (just outside the courtyard's rectangle), or one that fell this very
    // tick (it turns for home on the next)
    const zt = d.zoneTarget && d.zoneTarget.ref;
    // (on a stair it changes level half-way; its hunters turn for home on the next tick)
    if (zt && !zt.remove && !zt.insideTower && (zt.layer === d.layer || zt.descending)) threat = true;
    if (!threat) {
      for (const inv of g.invaders) {
        if (inv.insideTower || inv.state === 'death' || inv.remove) continue;
        if (inv.layer !== d.layer) continue;
        if (d.layer === 0 && !d.cfg.ranged && !isInCourtyardArea(c, inv.x, inv.y, 4) && !inBreachOpening(g, inv.x, inv.y)) continue;
        if (zone) {
          if (zone.layer === 0 || isPointInZone(c, zone, inv.x, inv.y, 12)) { threat = true; break; }
        } else if (dist(inv.x, inv.y, d.postX, d.postY) <= AURA_RADIUS) {
          threat = true;
          break;
        }
      }
    }
    if (!threat && d.layer === 1) {
      for (const s of g.sieges) {
        if (s.state === 'destroyed' || s.remove) continue;
        if ((s.kind === 'ladder' || s.kind === 'tower') && s.state === 'docked') {
          if (zone ? (zone.dockSlotIds.includes(s.slotId) || zone.segmentIds.includes(s.segId))
                   : dist(s.rampartX, s.rampartY, d.postX, d.postY) <= AURA_RADIUS + 20) {
            threat = true;
            break;
          }
        }
      }
    }
    if (!threat) {
      push('defender-out-of-zone', 'defender', d, `parked ${Math.round(drift)}px from post with an empty zone`);
    }
  }

  return out;
}

/**
 * Idle-stuck detector: keeps a short position history per entity and flags
 * living combatants that have made no progress for `window` seconds while
 * neither attacking, climbing nor holding a ranged line.
 */
export function createIdleTracker(windowSecs = 3) {
  const hist = new Map(); // id -> [{t,x,y}]
  const piledSince = new Map(); // id -> time the unit became buried in a heap
  const defPiledSince = new Map(); // defender.id -> time stacked under 3+ allies
  const engHist = new Map(); // siege.id -> [{t,x,y}]
  const engWin = Math.max(4, windowSecs + 1);
  return function check(g, now) {
    const out = [];
    // unit-stacked: an attacker buried under 3+ others (closer than 80% of their
    // combined body radii) for windowSecs straight — the crowd collapsed into a heap.
    const live = g.invaders.filter((u) => u.state !== 'death' && !u.remove && u.entered && !u.climbing
      && !u.descending && !u.insideTower && !(u.ladderId && u.role === 'carrier'));
    for (const u of live) {
      let n = 0;
      for (const o of live) {
        if (o !== u && o.layer === u.layer && dist(u.x, u.y, o.x, o.y) < (bodyRadius(u) + bodyRadius(o)) * 0.8) n++;
      }
      if (n < 3) { piledSince.delete(u.id); continue; }
      if (!piledSince.has(u.id)) piledSince.set(u.id, now);
      else if (now - piledSince.get(u.id) >= windowSecs) out.push({
        kind: 'unit-stacked', who: 'unit', id: u.id, type: u.type, x: Math.round(u.x), y: Math.round(u.y),
        layer: u.layer, detail: `buried under ${n} units for ${(now - piledSince.get(u.id)).toFixed(1)}s`,
      });
    }
    const liveDefs = g.defenders.filter((d) => d.state !== 'death' && !d.remove && d.cfg && !d.cfg.ranged && !d.cfg.repair && (!d.route || !d.route.length));
    for (const d of liveDefs) {
      let n = 0;
      for (const o of liveDefs) {
        if (o !== d && o.layer === d.layer && dist(d.x, d.y, o.x, o.y) < (bodyRadius(d) + bodyRadius(o)) * 0.8) n++;
      }
      if (n < 3) { defPiledSince.delete(d.id); continue; }
      if (!defPiledSince.has(d.id)) defPiledSince.set(d.id, now);
      else if (now - defPiledSince.get(d.id) >= windowSecs) out.push({
        kind: 'defender-stacked', who: 'defender', id: d.id, type: d.type, x: Math.round(d.x), y: Math.round(d.y),
        layer: d.layer, detail: `stacked under ${n} defenders for ${(now - defPiledSince.get(d.id)).toFixed(1)}s`,
      });
    }
    const anyTarget = !g.commander.dead || g.defenders.some((d) => d.state !== 'death' && !d.remove);
    const consider = (u, skip) => {
      if (skip || u.state === 'death' || u.remove || u.attacking) {
        // gaps in coverage (attacking/climbing/etc.) must not linger in the
        // history, or a unit that fought for 20s then moved 2px reads as frozen
        hist.delete(u.id);
        return;
      }
      let h = hist.get(u.id);
      if (!h) { h = []; hist.set(u.id, h); }
      h.push({ t: now, x: u.x, y: u.y });
      while (h.length > 2 && now - h[0].t > windowSecs + 0.5) h.shift();
      if (h.length < 2) return;
      const old = h[0];
      if (now - old.t < windowSecs) return;
      const moved = Math.hypot(u.x - old.x, u.y - old.y);
      let maxSpan = 0;
      for (const pt of h) maxSpan = Math.max(maxSpan, Math.hypot(pt.x - old.x, pt.y - old.y));
      if (moved < 2 && maxSpan < 8) out.push({
        kind: 'idle-stuck', who: u.role === 'commander' ? 'commander' : 'unit',
        id: u.id, type: u.type || u.kind, x: Math.round(u.x), y: Math.round(u.y),
        layer: u.layer, detail: `no movement for ${(now - old.t).toFixed(1)}s`,
      });
    };

    for (const inv of g.invaders) {
      // archers outside hold a fire line on purpose (but an archer up on the
      // ramparts must shoot, walk or take the stairs); carriers/escorts follow engines;
      // stationed defenders waiting at an empty post are by design — the
      // combat tracker's defender-passive check owns that case instead.
      // queueWait = standing at the back of whoever holds the spot it is walking to (by design)
      // _held = stopped behind a body standing in its way (sim/bodies.js; checked anew every tick)
      const skip = (inv.role === 'archer' && (inv.layer === 0 || !anyTarget)) || inv.ladderId || inv.towerId || inv.climbing || inv.descending || inv.hackWait || inv._held
        || g.time - (inv.queueWait ?? -9) < 0.1;
      consider(inv, skip);
    }

    for (const s of g.sieges) {
      if (s.state !== 'approach' || s.remove || !s.entered) {
        engHist.delete(s.id);
        continue;
      }
      let eh = engHist.get(s.id);
      if (!eh) { eh = []; engHist.set(s.id, eh); }
      eh.push({ t: now, x: s.x, y: s.y });
      while (eh.length > 2 && now - eh[0].t > engWin + 0.5) eh.shift();
      if (eh.length < 2) continue;
      const old = eh[0];
      if (now - old.t < engWin) continue;
      const moved = Math.hypot(s.x - old.x, s.y - old.y);
      let maxSpan = 0;
      for (const pt of eh) maxSpan = Math.max(maxSpan, Math.hypot(pt.x - old.x, pt.y - old.y));
      if (moved < 3 && maxSpan < 10) {
        out.push({
          kind: 'engine-stuck', who: 'engine',
          id: s.id, type: s.kind, x: Math.round(s.x), y: Math.round(s.y),
          layer: 0, detail: `no movement for ${(now - old.t).toFixed(1)}s`,
        });
      }
    }
    return out;
  };
}

/**
 * Combat-effectiveness tracker: catches AI that LOOKS busy but changes nothing.
 *  - wall-attack-no-damage: attackers pressing a segment for `windowSecs`
 *    while its HP never moves (swings that never land).
 *  - defender-passive: a threat inside a defender's post zone while the
 *    defender neither moves nor fights.
 */
export function createCombatTracker(windowSecs = 6) {
  const segHist = new Map(); // segId -> { t, hp }
  const dHist = new Map();   // defenderId -> [{t,x,y}]
  return function check(g, now) {
    const out = [];

    for (const seg of g.castle.segments) {
      const hp = g.segmentHp[seg.id];
      let h = segHist.get(seg.id);
      if (!h) { h = { t: now, hp, dmg0: g.segDmg[seg.id] || 0, streak: 0 }; segHist.set(seg.id, h); }
      if (now - h.t < windowSecs) continue;
      let pressing = 0;
      for (const inv of g.invaders) {
        if (inv.state === 'death' || inv.remove || inv.climbing) continue;
        if (!inv.attacking) continue;
        // only count swings that actually target the masonry: an archer lobbing
        // arrows over the wall, or a raider brawling with a defender at the
        // wall face, is busy but not "pressing the wall"
        if (inv.dbg !== 'hack') continue;
        const cx = seg.x + seg.w * 0.5;
        const cy = seg.y + seg.h * 0.5;
        if (inv.segId ? inv.segId === seg.id : Math.hypot(inv.x - cx, inv.y - cy) < 90) pressing++;
      }
      // Damage dealt inside this window — even if a mason repaired it straight
      // back — means the swings are landing. Only an untouched section while
      // attackers press it is a real frozen-attacker bug. Net HP alone would
      // misread a chip==repair stalemate as "no damage".
      const damaged = (g.segDmg[seg.id] || 0) > h.dmg0;
      const idleWindow = pressing > 0 && !damaged && g.breached.size === 0;
      h.streak = idleWindow ? h.streak + 1 : 0;
      // two consecutive silent windows: a real frozen attacker, not a blip
      if (h.streak >= 2) {
        out.push({
          kind: 'wall-attack-no-damage', who: 'segment', id: seg.id, type: seg.id,
          x: Math.round(cx0(seg)), y: Math.round(cy0(seg)), layer: 0,
          detail: `${pressing} attacker(s), segment took no damage for ${((now - h.t) * 2).toFixed(1)}s (2 windows)`,
        });
      }
      segHist.set(seg.id, { t: now, hp, dmg0: g.segDmg[seg.id] || 0, streak: h.streak });
    }

    for (const d of g.defenders) {
      if ((d.cfg && d.cfg.repair) || d.state === 'death' || d.remove || d.attacking || (d.route && d.route.length)) {
        dHist.delete(d.id);
        continue;
      }
      const isZoneDef = !d.cfg.ranged && !!d.zoneId;
      const zone = isZoneDef ? getZoneById(g.castle, d.zoneId) : null;
      const wallHasBreach = !!(zone && zone.layer === 1 && zone.segmentIds.some((id) => g.breached.has(id)));
      const reachableInZone = (tx, ty) => {
        if (!zone || zone.layer === 0 || !wallHasBreach) return true;
        g.nav.ensureBuilt(g);
        if (hasGridLOS(g.nav.defL1, d.x, d.y, tx, ty) && isPointInZone(g.castle, zone, (d.x + tx) * 0.5, (d.y + ty) * 0.5, 14)) return true;
        const p = findGridPath(g.nav.defL1, d.x, d.y, tx, ty);
        return !!(p && p.length && p.every((pt) => isPointInZone(g.castle, zone, pt.x, pt.y, 16)));
      };
      const mouth = d._front && g.castle.segments.find((s) => s.id === d._front);
      const guards = d.layer === 0 && mouth && mouth.entryPoint && dist(d.x, d.y, mouth.entryPoint.x, mouth.entryPoint.y) < 72;
      let threat = false;
      for (const inv of g.invaders) {
        if (inv.insideTower || inv.state === 'death' || inv.remove) continue;
        if (inv.layer !== d.layer) continue;
        if (d.layer === 0 && !d.cfg.ranged && !isInCourtyardArea(g.castle, inv.x, inv.y, 4) && !inBreachOpening(g, inv.x, inv.y)) continue;
        // a soldier at the mouth of the opening he guards waits for those still inside it, out of his reach
        if (guards && !isInCourtyardArea(g.castle, inv.x, inv.y, 4) && dist(inv.x, inv.y, d.x, d.y) > d.cfg.range + 16) continue;
        if (zone) {
          if ((zone.layer === 0 || isPointInZone(g.castle, zone, inv.x, inv.y, 12)) && reachableInZone(inv.x, inv.y)) {
            threat = true;
            break;
          }
        } else if (dist(inv.x, inv.y, d.postX, d.postY) <= AURA_RADIUS) {
          threat = true;
          break;
        }
      }
      if (!threat && zone && d.layer === 1) {
        for (const s of g.sieges) {
          if (s.state === 'destroyed' || s.remove) continue;
          if ((s.kind === 'ladder' || s.kind === 'tower') && s.state === 'docked'
              && (zone.dockSlotIds.includes(s.slotId) || zone.segmentIds.includes(s.segId))
              && reachableInZone(s.rampartX, s.rampartY)) {
            threat = true;
            break;
          }
        }
      }
      if (!threat) { dHist.delete(d.id); continue; }
      let h = dHist.get(d.id);
      if (!h) { h = []; dHist.set(d.id, h); }
      h.push({ t: now, x: d.x, y: d.y });
      while (h.length > 2 && now - h[0].t > windowSecs + 0.5) h.shift();
      if (h.length < 2 || now - h[0].t < windowSecs) continue;
      const moved = Math.hypot(d.x - h[0].x, d.y - h[0].y);
      if (moved < 2) {
        out.push({
          kind: 'defender-passive', who: 'defender', id: d.id, type: d.type,
          x: Math.round(d.x), y: Math.round(d.y), layer: d.layer,
          detail: `threat in post zone, no movement/fight for ${(now - h[0].t).toFixed(1)}s`,
        });
      }
    }
    return out;
  };
}

function cx0(seg) { return seg.x + seg.w * 0.5; }
function cy0(seg) { return seg.y + seg.h * 0.5; }

/**
 * Teleport tracker: an elevation change must be gradual — staircases and
 * climbs move a unit a few px per frame. A layer flip with a large position
 * jump means a unit teleported off a wall (the old "jump down" behaviour),
 * skipping the castle interior entirely.
 */
export function createTeleportTracker(maxJump = 24) {
  const byGame = new WeakMap();
  return function check(g) {
    let seen = byGame.get(g);
    if (!seen) { seen = new Map(); byGame.set(g, seen); }
    const out = [];
    for (const inv of g.invaders) {
      if (inv.state === 'death' || inv.remove) { seen.delete(inv.id); continue; }
      const prev = seen.get(inv.id);
      seen.set(inv.id, { x: inv.x, y: inv.y, layer: inv.layer });
      if (!prev || prev.layer === inv.layer) continue;
      const jump = Math.hypot(inv.x - prev.x, inv.y - prev.y);
      if (jump > maxJump) {
        out.push({
          kind: 'teleport-jump', who: 'unit', id: inv.id, type: inv.type,
          x: Math.round(inv.x), y: Math.round(inv.y), layer: inv.layer,
          detail: `layer ${prev.layer}->${inv.layer} across a ${Math.round(jump)}px jump`,
        });
      }
    }
    return out;
  };
}
