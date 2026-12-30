// js/sim/commander.js
// Player-controlled Commander movement, melee combat, respawn, and passive golden aura.

import { resolveDefenderMovement, getZoneAt, waterSpeedMul, musterPointOf } from '../castles.js';
import { isReachableGroundInvader, floorOf } from './movement.js';
import { tickHold } from './holdGap.js';
import { UNIT_TYPES } from '../unitArt.js';
import { tickMercy } from './courtGuard.js';
import { COMMANDER, AURA_RADIUS, BUFF_ATK_SPEED, garrisonOf } from '../config.js';
import { dist, dist2 } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt, setFacing, reachBonus, nearestLiveKeep, onWallTop, struckOnes } from './state.js';
import {
  beginAttack, endAttack, tickAttack, tickLocomotion,
  siegeStrikePoint, applyDamage,
} from './combat.js';
import { raiseDefender } from './defenders.js';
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

export function updateCommander(g, dt) {
  const c = g.commander;
  c.flash = Math.max(0, c.flash - dt * 4);

  if (c.dead) {
    c.respawnT -= dt;
    if (c.respawnT <= 0) respawnCommander(g);
    return;
  }
  const gar = garrisonOf(g);
  if (c.invulnT > 0) c.invulnT -= dt;
  c.hp = Math.min(c.maxHp, c.hp + (gar.cmdRegen || COMMANDER.regen) * dt);

  const inp = g.input;
  let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) { mx /= mag; my /= mag; }

  const speed = (gar.cmdSpeed || COMMANDER.speed) * (c.layer === 0 ? waterSpeedMul(g.castle, c.x, c.y) : 1);
  let moved = false;
  if (mag > 0) {
    const nx = c.x + mx * speed * dt;
    const ny = c.y + my * speed * dt;
    const res = resolveDefenderMovement(floorOf(g, c), c.x, c.y, c.layer, nx, ny, g.breached);
    const dx = res.x - c.x;
    const dy = res.y - c.y;
    c.x = res.x;
    c.y = res.y;
    c.layer = res.layer;
    const nextZone = getZoneAt(g.castle, c.x, c.y, c.layer, c.zoneId);
    if (nextZone && nextZone.id !== c.zoneId) {
      c.zoneId = nextZone.id;
      if (g.time > 0.25) g.zoneEnterFlash = { zoneId: c.zoneId, t: 1.0, max: 1.0 };
    }
    if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) moved = true;
    const vx = dx / dt;
    if (vx < -10) setFacing(g, c, -1);
    else if (vx > 10) setFacing(g, c, 1);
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
  g.auraRadius += (AURA_RADIUS - g.auraRadius) * Math.min(1, dt * 7);
  const r2 = g.auraRadius * g.auraRadius;
  const c = g.commander;
  const live = !c.dead;
  const gar = garrisonOf(g);
  const rate = gar.auraRate || BUFF_ATK_SPEED;
  const wardCfg = gar.auraWard;
  let doWard = false;
  if (live && wardCfg) {
    c._wardT = (c._wardT ?? wardCfg.every * 0.5) - dt;
    if (c._wardT <= 0) {
      c._wardT = wardCfg.every;
      doWard = true;
    }
  }

  tickMercy(g);

  let wardedAny = false;
  for (const d of g.defenders) {
    if (d.state === 'death') { d.buffed = false; d.speedMul = 1; d.repairMul = 1; continue; }
    const inAura = live && dist2(d.x, d.y, c.x, c.y) <= r2;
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
    emitRing(g.fx, c.x, c.y - 6, { r0: 10, r1: g.auraRadius, life: 0.65, color: 'rgba(255, 226, 132, 0.65)', width: 2 });
  }
}
