// js/sim/commander.js
// Player-controlled Commander movement, melee combat, respawn, and passive golden aura.

import { resolveDefenderMovement, getZoneAt, waterSpeedMul, musterPointOf, isOnCourtyardFloor } from '../castles.js';
import { isReachableGroundInvader, isInBreachGap, floorOf } from './movement.js';
import { findDefenderPath } from './nav.js';
import { tickHold } from './holdGap.js';
import { UNIT_TYPES } from '../unitArt.js';
import { bannerTowers, tickBanners } from './castleRules.js';
import { tickMercy } from './courtGuard.js';
import { COMMANDER, AURA_RADIUS, BUFF_ATK_SPEED, garrisonOf } from '../config.js';
import { dist, dist2, clamp, lerp } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt, setFacing, reachBonus, nearestLiveKeep, onWallTop, struckOnes } from './state.js';
import {
  beginAttack, endAttack, tickAttack, tickLocomotion,
  siegeStrikePoint, applyDamage,
} from './combat.js';
import { raiseDefender, tryStation } from './defenders.js';
import { kingRaises } from './garrisonHosts.js';
import { blessUnit } from './lily.js';

export function respawnCommander(g) {
  const c = g.commander;
  c.dead = false;
  c.hp = c.maxHp;
  // he regroups where the troops muster: at the door of the living hold nearest where he fell
  const at = musterPointOf((nearestLiveKeep(g, c.x, c.y) || g.keeps[0]).def);
  c.x = at.x;
  c.y = at.y;
  c.layer = at.layer;
  c.rubble = null; c.pushT = 0;
  c.zoneId = (getZoneAt(g.castle, c.x, c.y, c.layer) || {}).id || 'courtyard';
  c.invulnT = 2.2;
  c.state = 'idle';
  emitRing(g.fx, c.x, c.y, { r0: 8, r1: 60, life: 0.5, color: 'rgba(250,222,126,0.9)', width: 3 });
  emitPopup(g.fx, c.x, c.y - 30, 'COMMANDER REGROUPS', '#f0ca72', 12);
  sfxAt(g, c, 'commanderBack');
}

// What the commander's blade goes for: anything in reach, nearest first, except that a ladder
// or siege tower he stands at wins over the bodies round it. He only reaches one by standing at
// its top on the wall-walk, which is a choice (a ram, reached from as far as any foe, is not).
export function findCommanderTarget(g) {
  const c = g.commander;
  const maxR = COMMANDER.range + 8;
  let best = null;
  let bestD = Infinity;
  let bestOnWall = false;
  const take = (cand, d, onWall) => {
    if (onWall === bestOnWall ? d < bestD : onWall) { best = cand; bestD = d; bestOnWall = onWall; }
  };

  g.invaderGrid.forEachInRadius(c.x, c.y, maxR + 12, (inv) => {
    if (inv.insideTower || inv.layer !== c.layer) return;
    if (c.layer === 0 && !isReachableGroundInvader(g, inv.x, inv.y)) return;
    // (a big body is reached from further off: ranked by the gap to its edge)
    const d = dist(c.x, c.y, inv.x, inv.y) - reachBonus(g, inv);
    if (d < maxR) take({ ref: inv, kind: 'unit', x: inv.x, y: inv.y }, d, false);
  });

  for (const s of struckOnes(g)) {
    if (s.state === 'destroyed' || s.remove || s.earth) continue;
    const onWall = onWallTop(s);
    if (onWall && s.state !== 'docked') continue;
    const p = siegeStrikePoint(s);
    // the commander fights hand to hand: only engines on his own level (a ram below the wall
    // is out of reach from the wall-walk)
    if (p.layer !== c.layer) continue;
    const d = dist(c.x, c.y, p.x, p.y);
    if (d < (onWall ? 26 : maxR)) take({ ref: s, kind: 'siege', x: p.x, y: p.y }, d, onWall);
  }
  return best;
}

export function commanderStrike(g, c, target) {
  emitBurst(g.fx, target.x, target.y - 12, { count: 7, kind: 'spark', color: '#fff0c0', speed: 110, life: 0.32, size: 2.2 });
  sfxAt(g, target, 'commanderHit');
  const gar = garrisonOf(g);
  const dmg = gar.blade || COMMANDER.dmg;
  const u = target.kind === 'unit' && target.ref.state !== 'death' ? target.ref : null;
  applyDamage(g, target, dmg, 'defender_commander');
  if (u && u.state === 'death') kingRaises(g, c, u, raiseDefender);
  if (target.ref) { target.ref._hitBy = c.id; target.ref._hitT = g.time; }
  // Ork Warboss personal cleave: swings through adjacent enemies on the same floor
  if (gar.cleave > 1 && target.kind === 'unit') {
    let extra = gar.cleave - 1;
    g.invaderGrid.forEachInRadius(c.x, c.y, COMMANDER.range + 14, (inv) => {
      if (extra <= 0 || inv === target.ref || inv.insideTower || inv.layer !== c.layer || inv.state === 'death' || inv.remove) return;
      extra--;
      applyDamage(g, { ref: inv, kind: 'unit' }, dmg * 0.75, 'defender_commander');
      inv._hitBy = c.id; inv._hitT = g.time;
    });
    if (extra < gar.cleave - 1) sfxAt(g, target, 'commanderCleave');
  }
}

const PUSH = 0.5;  // s he pushes against the broken end of a wall before he climbs down there
const CLIMB = 58;  // px/s down the rubble
/** Where he lands if he climbs down the rubble straight before him; null where the wall is whole. (Down only, and only into the gap.) */
export function rubbleBelow(g, c, mx, my) {
  if (!g.breached.size || c.layer !== 1 || !isInBreachGap(g, c.x + mx * 16, c.y + my * 16, 0)) return null;
  const floor = floorOf(g, c);
  for (const r of [32, 40, 48, 56, 64, 26, 20]) for (const a of [0, 0.4, -0.4, 0.8, -0.8]) {
    const x = c.x + (mx * Math.cos(a) - my * Math.sin(a)) * r, y = c.y + (mx * Math.sin(a) + my * Math.cos(a)) * r;
    if (isInBreachGap(g, x, y, 0) && isOnCourtyardFloor(floor, x, y, 8)) return { x, y };
  }
  return null;
}
function climbDown(g, c, dt) {
  const s = c.rubble;
  s.t = Math.min(1, s.t + dt / s.dur);
  c.x = s.x0 + (s.x1 - s.x0) * s.t;
  c.y = s.y0 + (s.y1 - s.y0) * s.t;
  tickLocomotion(c, dt, true, CLIMB);
  if ((s.puff = (s.puff || 0) - dt) <= 0) { s.puff = 0.16; emitBurst(g.fx, c.x, c.y, { count: 3, kind: 'debris', color: '#9a9484', speed: 45, life: 0.45, size: 2.2, gravity: 160 }); }
  if (s.t < 1) return;
  c.rubble = null;
  if (isOnCourtyardFloor(floorOf(g, c), c.x, c.y, 8)) c.layer = 0;
  else { c.x = s.x0; c.y = s.y0; } // (closed under him: he is where he was)
  c.zoneId = (getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId) || {}).id || c.zoneId;
}

export function clearCommanderRoute(g) {
  if (!g || !g.commander) return;
  const c = g.commander;
  c.moveRoute = null;
  c.moveGoal = null;
  c.queuedStation = null;
  c._routeStuckT = 0;
}

/**
 * Sets a dual-layer A* walk destination for the Commander (used by mobile Tap-to-Move
 * and Drag-to-Post). Optional `queuedStation` ({ type }) auto-stations on arrival.
 */
export function setCommanderTarget(g, x, y, layer, queuedStation = null) {
  if (!g || !g.commander || g.phase !== 'playing') return false;
  const c = g.commander;
  if (c.dead) return false;
  if (queuedStation && c.layer === layer && dist(c.x, c.y, x, y) <= 22) {
    clearCommanderRoute(g);
    return tryStation(g, queuedStation.type);
  }
  const route = findDefenderPath(g, c.x, c.y, c.layer, x, y, layer);
  if (!route || !route.length) return false;
  // Drop hold-here degenerate single waypoint if already standing right there
  if (route.length === 1 && route[0].hold && dist(c.x, c.y, route[0].x, route[0].y) < 10) {
    clearCommanderRoute(g);
    return false;
  }
  c.moveRoute = route;
  c.moveGoal = { x, y, layer };
  c.routeNavVer = g.nav ? g.nav.version : 0;
  c.queuedStation = queuedStation || null;
  c._routeStuckT = 0;
  return true;
}

/** Gently pulls analog thumbstick steering into a nearby staircase mouth when aligned. */
function stairAssist(castle, c, mx, my) {
  if (!castle.stairs || !castle.stairs.length) return [mx, my];
  let best = null, bestD = 30;
  for (const st of castle.stairs) {
    const entry = c.layer === 0 ? st.botPt : st.topPt;
    const exit = c.layer === 0 ? st.topPt : st.botPt;
    const d = dist(c.x, c.y, entry.x, entry.y);
    if (d < bestD) {
      const dx = exit.x - entry.x, dy = exit.y - entry.y;
      const len = Math.hypot(dx, dy) || 1;
      const dot = (mx * dx + my * dy) / len;
      if (dot > 0.55) { bestD = d; best = { entry, exit, dx: dx / len, dy: dy / len }; }
    }
  }
  if (!best) return [mx, my];
  const tx = best.exit.x - c.x, ty = best.exit.y - c.y;
  const tl = Math.hypot(tx, ty) || 1;
  const bx = mx * 0.6 + (tx / tl) * 0.4;
  const by = my * 0.6 + (ty / tl) * 0.4;
  const bl = Math.hypot(bx, by) || 1;
  return [bx / bl, by / bl];
}

function updateCommanderZone(g, c) {
  const nextZone = getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId);
  if (nextZone && nextZone.id !== c.zoneId) {
    c.zoneId = nextZone.id;
    if (g.time > 0.25) g.zoneEnterFlash = { zoneId: c.zoneId, t: 1.0, max: 1.0 };
  }
}

function stepCommanderRoute(g, c, speed, dt) {
  const route = c.moveRoute;
  if (!route || !route.length) return false;
  const wp = route[0];

  if (g.nav && c.routeNavVer !== g.nav.version && !wp.stair && c.moveGoal) {
    const next = findDefenderPath(g, c.x, c.y, c.layer, c.moveGoal.x, c.moveGoal.y, c.moveGoal.layer);
    c.routeNavVer = g.nav.version;
    if (next && next.length) { c.moveRoute = next; return true; }
    clearCommanderRoute(g);
    return false;
  }

  if (wp.stair) {
    if (wp._totalDist === undefined) {
      wp._startX = c.x;
      wp._startY = c.y;
      wp._totalDist = Math.max(1, dist(c.x, c.y, wp.stair.to.x, wp.stair.to.y));
      wp._traveled = 0;
    }
    wp._traveled = Math.min(wp._totalDist, wp._traveled + speed * dt);
    const t = wp._traveled / wp._totalDist;
    const prevX = c.x;
    c.x = lerp(wp._startX, wp.stair.to.x, t);
    c.y = lerp(wp._startY, wp.stair.to.y, t);
    c.layer = t >= 0.5 ? wp.layer : (wp.layer === 1 ? 0 : 1);
    const vx = (c.x - prevX) / Math.max(0.001, dt);
    if (vx < -10) setFacing(g, c, -1);
    else if (vx > 10) setFacing(g, c, 1);
    updateCommanderZone(g, c);
    if (wp._traveled >= wp._totalDist - 0.5) {
      c.x = wp.stair.to.x;
      c.y = wp.stair.to.y;
      c.layer = wp.layer;
      route.shift();
      updateCommanderZone(g, c);
    }
    return true;
  }

  const d = dist(c.x, c.y, wp.x, wp.y);
  const stopR = route.length === 1 ? 8 : 11;
  if (d <= stopR) {
    route.shift();
    c._routeStuckT = 0;
    if (!route.length) {
      const queued = c.queuedStation;
      clearCommanderRoute(g);
      if (queued && (!c.dead)) tryStation(g, queued.type);
      return false;
    }
    return true;
  }

  const stepLen = Math.min(d, speed * dt);
  const nx = c.x + ((wp.x - c.x) / d) * stepLen;
  const ny = c.y + ((wp.y - c.y) / d) * stepLen;
  const res = resolveDefenderMovement(floorOf(g, c), c.x, c.y, c.layer, nx, ny, g.breached);
  const dx = res.x - c.x;
  const dy = res.y - c.y;
  const movedDist = Math.hypot(dx, dy);
  c.x = res.x;
  c.y = res.y;
  c.layer = res.layer;
  updateCommanderZone(g, c);

  if (movedDist < stepLen * 0.15) {
    c._routeStuckT = (c._routeStuckT || 0) + dt;
    if (c._routeStuckT > 0.45) {
      const queued = c.queuedStation;
      const nearGoal = c.moveGoal && c.layer === c.moveGoal.layer && dist(c.x, c.y, c.moveGoal.x, c.moveGoal.y) < 34;
      clearCommanderRoute(g);
      if (queued && nearGoal) tryStation(g, queued.type);
      return false;
    }
  } else {
    c._routeStuckT = 0;
    const vx = dx / Math.max(0.001, dt);
    if (vx < -10) setFacing(g, c, -1);
    else if (vx > 10) setFacing(g, c, 1);
  }
  return true;
}

export function updateCommander(g, dt) {
  const c = g.commander;
  c.flash = Math.max(0, c.flash - dt * 4);

  if (c.dead) {
    c.rubble = null;
    clearCommanderRoute(g);
    c.respawnT -= dt;
    if (c.respawnT <= 0) respawnCommander(g);
    return;
  }
  const gar = garrisonOf(g);
  if (c.invulnT > 0) c.invulnT -= dt;
  c.hp = Math.min(c.maxHp, c.hp + (gar.cmdRegen || COMMANDER.regen) * dt);

  if (c.rubble) { climbDown(g, c, dt); return; }

  const inp = g.input;
  let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  let analog = false;
  if (mx === 0 && my === 0 && (inp.ax || inp.ay)) {
    mx = inp.ax || 0;
    my = inp.ay || 0;
    analog = true;
  }
  let mag = Math.hypot(mx, my);
  const speedMul = analog ? Math.min(1, mag) : 1;
  if (mag > 0.05) {
    mx /= mag; my /= mag;
    if (analog) [mx, my] = stairAssist(g.castle, c, mx, my);
  } else {
    mag = 0;
  }

  const speed = (gar.cmdSpeed || COMMANDER.speed) * (c.layer === 0 ? waterSpeedMul(g.castle, c.x, c.y) : 1);
  let moved = false;
  if (mag > 0) {
    if (c.moveRoute) clearCommanderRoute(g);
    const nx = c.x + mx * speed * speedMul * dt;
    const ny = c.y + my * speed * speedMul * dt;
    const res = resolveDefenderMovement(floorOf(g, c), c.x, c.y, c.layer, nx, ny, g.breached);
    const dx = res.x - c.x;
    const dy = res.y - c.y;
    c.x = res.x;
    c.y = res.y;
    c.layer = res.layer;
    updateCommanderZone(g, c);
    if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) moved = true;
    const on = dx * mx + dy * my, down = on < speed * dt * 0.3 && rubbleBelow(g, c, mx, my);
    c.pushT = down ? (c.pushT || 0) + dt : 0;
    if (c.pushT >= PUSH) {
      c.pushT = 0;
      c.rubble = { x0: c.x, y0: c.y, x1: down.x, y1: down.y, t: 0, dur: clamp(dist(c.x, c.y, down.x, down.y) / CLIMB, 0.6, 1.2) };
      endAttack(c);
      sfxAt(g, c, 'stoneCrumble');
      return;
    }
    const vx = dx / dt;
    if (vx < -10) setFacing(g, c, -1);
    else if (vx > 10) setFacing(g, c, 1);
  } else if (c.moveRoute && c.moveRoute.length) {
    c.pushT = 0;
    moved = stepCommanderRoute(g, c, speed, dt);
  } else {
    c.pushT = 0;
  }

  tickHold(g);
  const target = findCommanderTarget(g);
  if (target) {
    if (target.x < c.x - 2) setFacing(g, c, -1);
    else if (target.x > c.x + 2) setFacing(g, c, 1);
    beginAttack(c);
    if (tickAttack(c, dt, UNIT_TYPES.defender_commander.hitPhase)) {
      commanderStrike(g, c, target);
    }
  } else {
    endAttack(c);
    tickLocomotion(c, dt, moved, speed);
  }
}

export function updateBuffs(g, dt) {
  tickBanners(g);
  g.auraRadius += (AURA_RADIUS * (garrisonOf(g).castle?.banners?.circle ?? 1) - g.auraRadius) * Math.min(1, dt * 7);
  const r2 = g.auraRadius * g.auraRadius;
  const c = g.commander;
  const live = !c.dead;
  const gar = garrisonOf(g);
  const rate = gar.auraRate || BUFF_ATK_SPEED;
  const wardCfg = gar.auraWard;
  let doWard = false;
  if (wardCfg && (live || g.banners.length)) {
    c._wardT = (c._wardT ?? wardCfg.every * 0.5) - dt;
    if (c._wardT <= 0) {
      c._wardT = wardCfg.every;
      doWard = true;
    }
  }

  tickMercy(g);

  let wardedAny = false;
  const flags = bannerTowers(g); // (the Lady Marshal's circle is there too)
  for (const d of g.defenders) {
    if (d.state === 'death') { d.buffed = false; d.speedMul = 1; d.repairMul = 1; continue; }
    const inAura = (live && dist2(d.x, d.y, c.x, c.y) <= r2) || flags.some((t) => dist2(d.x, d.y, t.x, t.y) <= r2);
    const on = inAura && (!gar.auraMeleeOnly || !(d.cfg && d.cfg.ranged));
    d.buffed = on;
    d.buffRate = rate;
    d.speedMul = inAura && gar.auraSpeedMul ? gar.auraSpeedMul : 1;
    d.repairMul = inAura && gar.repairMul ? gar.repairMul : 1;
    if (doWard && inAura && !d.cfg?.bless && (d.ward || 0) < wardCfg.ward) {
      blessUnit(g, d, wardCfg.ward);
      wardedAny = true;
    }
  }
  if (wardedAny) {
    sfxAt(g, c, 'marshalWard');
    for (const [x, y] of [...(live ? [[c.x, c.y - 6]] : []), ...flags.map((t) => [t.x, t.y])]) emitRing(g.fx, x, y, { r0: 10, r1: g.auraRadius, life: 0.65, color: 'rgba(255, 226, 132, 0.65)', width: 2 });
  }
}
