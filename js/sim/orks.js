// js/sim/orks.js
// Ork Horde behaviour layer. Every ork still runs the shared invader AI (roads,
// walls, ladders, breaches, Keep doctrine); this module adds what makes each
// greenskin act like itself:
//   Night/Forest Goblins  mob courage + panic flight (unless a Black Ork is near)
//   Savage Orks           berserk: swing faster the more they bleed
//   Black Orks            discipline aura, armour (combat.js)
//   Trolls                regeneration (stopped by oil), cleave, dim-witted stupor
//   Giants                stomp, rampart swat, wall-smashing, forward topple (combat.js)
//   Shamans               green bolts with splash + frenzy chant
// plus a shared FRENZY state (shaman chant / Warboss bellow).

import { INVADER_SPEED_MUL } from '../config.js';
import { clamp, dist } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfx, setFacing } from './state.js';
import { invaderSteer, isOnBattlefield } from './movement.js';
import { applyDamage, endAttack, tickLocomotion } from './combat.js';

export function isOrk(inv) {
  return !!(inv && inv.cfg && inv.cfg.faction === 'ork');
}

export function initOrkFields(g, inv) {
  inv.frenzyT = 0;
  inv.fleeT = 0;
  inv.panicCd = 0;
  inv.dazeT = 0;
  inv.burnT = 0;
  inv.stupidT = inv.cfg.stupid ? lerpRange(g, inv.cfg.stupid.every) : 0;
  inv.chantT = inv.cfg.chant ? 1.5 + g.rng.next() * 3 : 0;
}

function lerpRange(g, [a, b]) {
  return a + g.rng.next() * (b - a);
}

/** Free to act on its own (not glued to an engine, ladder, stair or road entry). */
function freeAgent(inv) {
  return inv.entered && !inv.climbing && !inv.descending && !inv.ladderId
    && !inv.ramId && !inv.towerId && !inv.insideTower && inv.layer === 0;
}

function nearestThreat(g, inv, radius) {
  let best = null;
  let bestD = radius;
  g.defenderGrid.forEachInRadius(inv.x, inv.y, radius, (d) => {
    if (d.state === 'death' || d.remove || d.layer !== inv.layer) return;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (dd < bestD) { bestD = dd; best = d; }
  });
  const c = g.commander;
  if (!c.dead && c.layer === inv.layer) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd < bestD) { bestD = dd; best = c; }
  }
  return best;
}

function countAllies(g, inv, radius, pred) {
  let n = 0;
  g.invaderGrid.forEachInRadius(inv.x, inv.y, radius, (o) => {
    if (o === inv || o.state === 'death' || o.remove || o.layer !== inv.layer) return;
    if (pred(o)) n++;
  });
  return n;
}

function blackOrkNear(g, inv) {
  let found = false;
  g.invaderGrid.forEachInRadius(inv.x, inv.y, 140, (o) => {
    if (found || o.type !== 'ork_black' || o.state === 'death' || o.remove) return;
    if (dist(inv.x, inv.y, o.x, o.y) <= (o.cfg.discipline || 130)) found = true;
  });
  return found;
}

/**
 * Per-step ork traits. Returns true when the trait consumed this unit's whole
 * turn (stupor, flight) so the shared invader AI must not also move it.
 */
export function updateOrkTraits(g, inv, dt) {
  const cfg = inv.cfg;

  // ---- frenzy / berserk → attack-rate & speed modifiers
  if (inv.frenzyT > 0) inv.frenzyT = Math.max(0, inv.frenzyT - dt);
  let rate = 1;
  let spd = 1;
  if (inv.frenzyT > 0) {
    rate = inv.frenzyRate || 1.3;
    spd = inv.frenzySpeed || 1.25;
  }
  if (cfg.berserk) {
    const hpPct = clamp(inv.hp / inv.maxHp, 0, 1);
    rate = Math.max(rate, 1 + (1 - hpPct) * (cfg.berserk.maxRate - 1));
  }
  // wolf riders: distance run since the last bite charges the pounce
  if (cfg.pounce) {
    if (inv._px !== undefined && !inv.attacking) inv._runDist = (inv._runDist || 0) + Math.hypot(inv.x - inv._px, inv.y - inv._py);
    inv._px = inv.x;
    inv._py = inv.y;
  }
  inv.buffRate = rate;
  inv.buffed = rate > 1.04;
  inv.speed = cfg.speed * INVADER_SPEED_MUL * spd;

  // ---- troll regeneration (oil scalds stop it)
  if (inv.burnT > 0) {
    inv.burnT = Math.max(0, inv.burnT - dt);
    if (Math.random() < dt * 6) {
      emitBurst(g.fx, inv.x, inv.y - 18, { count: 1, kind: 'smoke', color: '#6b5a45', speed: 20, life: 0.6, size: 3.5, gravity: -20 });
    }
  } else if (cfg.regen && inv.hp < inv.maxHp) {
    inv.hp = Math.min(inv.maxHp, inv.hp + cfg.regen * dt);
    if (Math.random() < dt * 3) {
      emitBurst(g.fx, inv.x + (Math.random() - 0.5) * 14, inv.y - 20, { count: 1, kind: 'ember', color: '#7bea4f', speed: 18, life: 0.5, size: 1.6, gravity: -40 });
    }
  }

  // ---- troll stupor: stands there, slack-jawed, then lumbers on
  if (cfg.stupid) {
    if (inv.dazeT > 0) {
      inv.dazeT -= dt;
      endAttack(inv);
      tickLocomotion(inv, dt, false, 0);
      return true;
    }
    inv.stupidT -= dt;
    if (inv.stupidT <= 0) {
      inv.stupidT = lerpRange(g, cfg.stupid.every);
      if (freeAgent(inv) && !inv.attacking && g.rng.next() < cfg.stupid.chance) {
        inv.dazeT = cfg.stupid.dur;
        emitPopup(g.fx, inv.x, inv.y - 54, pick(g, ['DUH…?', 'WOT?', 'HUNGRY…', '…SHINY?']), '#b8d6c4', 10, { tag: 'troll_daze', cooldown: 3, radius: 80 });
        endAttack(inv);
        tickLocomotion(inv, dt, false, 0);
        return true;
      }
    }
  }

  // ---- goblin panic flight
  if (cfg.coward) {
    if (inv.panicCd > 0) inv.panicCd -= dt;
    if (inv.fleeT > 0) {
      inv.fleeT -= dt;
      if (!freeAgent(inv)) { inv.fleeT = 0; return false; }
      const threat = nearestThreat(g, inv, 160);
      let vx;
      let vy;
      if (threat) {
        vx = inv.x - threat.x;
        vy = inv.y - threat.y;
      } else {
        vx = inv.x - 640;
        vy = inv.y - 360;
      }
      const px = inv.x;
      const py = inv.y;
      endAttack(inv);
      invaderSteer(g, inv, vx, vy, inv.speed * 1.3, dt, 0.4);
      if (!isOnBattlefield(inv.x, inv.y, 10)) { inv.x = px; inv.y = py; }
      if (Math.hypot(inv.x - px, inv.y - py) < 0.05) inv.fleeT = 0; // cornered: turn and fight
      if (vx < -1) setFacing(g, inv, -1);
      else if (vx > 1) setFacing(g, inv, 1);
      tickLocomotion(inv, dt, true, inv.speed * 1.3);
      return true;
    }
    const k = cfg.coward;
    const panicReady = (((g.tick || 0) + inv.id) % 6) === 0;
    if (panicReady && inv.panicCd <= 0 && freeAgent(inv) && inv.hp < inv.maxHp * k.hpFrac && !blackOrkNear(g, inv)) {
      const threat = nearestThreat(g, inv, k.threatRadius);
      if (threat && countAllies(g, inv, k.allyRadius, isOrk) === 0) {
        inv.fleeT = k.fleeT;
        inv.panicCd = k.cooldown;
        emitPopup(g.fx, inv.x, inv.y - 26, pick(g, ['EEEK!', 'RUN!', 'NOT ME!', 'MUMMY!']), '#c8e86a', 9.5, { tag: 'gob_flee', cooldown: 2.2, radius: 90 });
        sfx(g, 'gobShriek');
        return true;
      }
    }
  }

  // ---- shaman chant: whips nearby orks into a frenzy
  if (cfg.chant) {
    inv.chantT -= dt;
    if (inv.chantT <= 0 && inv.entered && !inv.climbing && !inv.insideTower) {
      const ch = cfg.chant;
      let n = 0;
      g.invaderGrid.forEachInRadius(inv.x, inv.y, ch.radius, (o) => {
        if (o.state === 'death' || o.remove || !isOrk(o) || o.layer !== inv.layer) return;
        if (dist(inv.x, inv.y, o.x, o.y) > ch.radius) return;
        frenzy(o, ch.dur, ch.rate, ch.speedMul);
        n++;
      });
      inv.chantT = ch.cd + g.rng.next() * 2;
      if (n >= 2) {
        emitRing(g.fx, inv.x, inv.y - 10, { r0: 8, r1: ch.radius, life: 0.7, color: 'rgba(120, 235, 80, 0.85)', width: 3 });
        emitBurst(g.fx, inv.x, inv.y - 30, { count: 10, kind: 'ember', color: '#8cff5a', speed: 70, life: 0.6, size: 2, gravity: -30 });
        emitPopup(g.fx, inv.x, inv.y - 46, pick(g, ['ZOG-ZOG-KRUMP!', 'DA GREEN TAKES YA!', 'FEEL DA MOON!']), '#9cff6a', 10, { tag: 'chant', cooldown: 4, radius: 140 });
        sfx(g, 'shamanChant');
      } else {
        inv.chantT = 2; // nobody to rouse: try again soon
      }
    }
  }
  return false;
}

export function frenzy(inv, dur, rate = 1.3, speedMul = 1.25) {
  inv.frenzyT = Math.max(inv.frenzyT || 0, dur);
  inv.frenzyRate = Math.max(rate, inv.frenzyT > dur ? (inv.frenzyRate || 1) : rate);
  inv.frenzySpeed = speedMul;
}

function pick(g, arr) {
  return arr[Math.floor(g.rng.next() * arr.length) % arr.length];
}

const GOBLIN_KINDS = ['ork_night_goblin', 'ork_forest_goblin', 'ork_cave_goblin'];

/** Damage multiplier from goblin mob courage (or Boyz safety in numbers). */
export function orkDamageMul(g, inv) {
  const mob = inv.cfg.mob;
  if (!mob) return 1;
  const kinds = mob.kinds || GOBLIN_KINDS;
  const n = countAllies(g, inv, mob.radius, (o) => kinds.includes(o.type));
  if (n + 1 >= mob.count) {
    if (!inv._mobShown) {
      inv._mobShown = true;
      const boyz = inv.type === 'ork_boyz';
      emitPopup(g.fx, inv.x, inv.y - (boyz ? 40 : 26), boyz ? 'MOAR BOYZ!' : 'MOB!', boyz ? '#e88a6a' : '#c8e86a', 9, { tag: boyz ? 'boyz' : 'mob', cooldown: 5, radius: 120 });
    }
    return mob.dmgMul;
  }
  return 1;
}

/**
 * Extra effects when an ork melee blow lands on `target` ({ ref, kind, x, y }):
 * troll cleave and giant stomp. The primary hit is applied by the caller.
 */
export function orkMeleeExtras(g, inv, target, dmg) {
  const cfg = inv.cfg;
  if (cfg.cleave && cfg.cleave > 1) {
    let extra = cfg.cleave - 1;
    g.defenderGrid.forEachInRadius(inv.x, inv.y, cfg.range + 12, (d) => {
      if (extra <= 0 || d === target.ref || d.state === 'death' || d.remove || d.layer !== inv.layer) return;
      extra--;
      applyDamage(g, { ref: d, kind: 'unit' }, dmg * 0.75, inv.type);
    });
    emitBurst(g.fx, target.x, target.y - 4, { count: 6, kind: 'dust', color: '#a99a7a', speed: 60, life: 0.5, size: 3, gravity: 60 });
  }
  if (cfg.stomp) giantStomp(g, inv, target.ref, dmg * 0.5);
}

export function giantStomp(g, inv, skip, dmg) {
  const r = inv.cfg.stomp;
  const fx = inv.x + inv.facing * 18;
  const fy = inv.y;
  emitRing(g.fx, fx, fy, { r0: 6, r1: r + 6, life: 0.55, color: 'rgba(205, 180, 130, 0.9)', width: 4 });
  emitBurst(g.fx, fx, fy, { count: 14, kind: 'dust', color: '#bfae88', speed: 110, life: 0.7, size: 4, gravity: 40 });
  sfx(g, 'giantStomp');
  g.hitstop = Math.max(g.hitstop, 0.03);
  g.defenderGrid.forEachInRadius(fx, fy, r, (d) => {
    if (d === skip || d.state === 'death' || d.remove || d.layer !== 0) return;
    applyDamage(g, { ref: d, kind: 'unit' }, dmg, inv.type);
  });
  const c = g.commander;
  if (c !== skip && !c.dead && c.layer === 0 && dist(fx, fy, c.x, c.y) <= r) {
    applyDamage(g, { ref: c, kind: 'unit' }, dmg, inv.type);
  }
  emitPopup(g.fx, fx, fy - 40, 'STOMP!', '#e8c88a', 11, { tag: 'stomp', cooldown: 2.5, radius: 120 });
}

/** Giants are tall enough to pluck defenders straight off the battlements. */
export function giantRampartTarget(g, inv) {
  const reach = inv.cfg.reachUp;
  if (!reach || inv.layer !== 0) return null;
  let best = null;
  let bestD = reach;
  g.defenderGrid.forEachInRadius(inv.x, inv.y, reach, (d) => {
    if (d.state === 'death' || d.remove || d.layer !== 1) return;
    const dd = dist(inv.x, inv.y, d.x, d.y);
    if (dd < bestD) { bestD = dd; best = d; }
  });
  const c = g.commander;
  if (!c.dead && c.layer === 1) {
    const dd = dist(inv.x, inv.y, c.x, c.y);
    if (dd < bestD) { bestD = dd; best = c; }
  }
  return best ? { ref: best, kind: 'unit', x: best.x, y: best.y } : null;
}

export function orkMeleeRange(inv) {
  return inv.cfg.aggroR || (inv.type === 'ork_giant' ? 60 : inv.type === 'ork_troll' ? 110 : 140);
}
