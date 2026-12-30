// js/sim/garrisonHosts.js
// What the Undead, the dwarfs and the Lily do for the player beyond striking (numbers: js/garrisons.js).
//   Skeletons        the first time they fall, their bones knit again (whatever felled them)
//   Plague Zombie    whoever he slays gets up on the player's side for a while
//   Charnel Hulk     bursts into zombies when he falls
//   Late King        whoever falls to his own blade, whatever he was, gets up as a spearman of his
//   Reaper           his scythe gives him life;  Hammer Guard: every third blow throws its man back
//   The Black Court's: js/sim/courtGuard.js
//   Riders           the first blow after a gallop;  Maiden: a ward for those round her
import { clamp, dist } from '../utils.js';
import { bodyRadius, garrisonOf } from '../config.js';
import { isOnRampartSurface } from '../castles.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt } from './state.js';
import { UNIT_TYPES } from '../unitArt.js';
import { beginAttack, endAttack, tickAttack } from './combat.js';
import { knockBack } from './knock.js';
import { blessUnit } from './lily.js';
import { grip, takeBody } from './tomb.js';
import { behead } from './courtGuard.js';

const RISING = 0.7;   // s a pile takes to stand up
const GALLOP = 0.4;   // s he may stand before his run is forgotten
const THROWN = 14;    // px: whoever is wider than this stands where he is

/** Every tick, for each living one. */
export function tickGarrisonHost(g, d, dt) {
  if (d.lifeT > 0 && (d.lifeT -= dt) <= 0) { // his time on this side is over
    d.state = 'death'; d.deathT = 0; d.attacking = false; d.buffed = false;
    return;
  }
  if (!d.cfg.pounce) return;
  const moved = d._px === undefined ? 0 : Math.hypot(d.x - d._px, d.y - d._py);
  d._px = d.x; d._py = d.y;
  if (moved > 0.2) { d._runDist = Math.min(400, (d._runDist || 0) + moved); d._stillT = 0; }
  else if (!d.attacking && (d._stillT = (d._stillT || 0) + dt) > GALLOP) d._runDist = 0;
}

/** How much harder this blow lands: a rider's, after his gallop. */
export function gallopMul(d) {
  const p = d.cfg.pounce;
  if (!p) return 1;
  const run = d._runDist || 0;
  d._runDist = 0;
  return run >= p.dist ? p.mul : 1;
}

/** After his blow has landed on `victims`, which took `dealt` between them. */
export function afterBlow(g, d, victims, dealt, raise) {
  const cfg = d.cfg;
  if (cfg.reap && dealt > 0) d.hp = Math.min(d.maxHp, d.hp + dealt * cfg.reap);
  if (cfg.shove) {
    d._blows = (d._blows || 0) + 1;
    const u = victims[0].kind === 'unit' && victims[0].ref;
    if (u && d._blows % cfg.shove.every === 0 && u.state !== 'death' && !u.climbing && !u.descending && u.layer === d.layer && bodyRadius(u) <= THROWN) knockBack(g, d, u, cfg.shove.push);
  }
  if (cfg.behead) for (const v of victims) if (v.kind === 'unit') behead(g, d, v.ref);
  if (cfg.grip) for (const v of victims) if (v.kind === 'unit') grip(g, v.ref, cfg.grip);
  if (cfg.infect && !(d.lifeT > 0)) for (const v of victims) {
    const u = v.ref, c = v.kind === 'unit' && u.cfg;
    if (!c || u.state !== 'death' || u.boneT > 0 || u.maxHp > cfg.infect.maxHp || c.faction === 'undead' || c.stone || c.fly) continue;
    if (raise(g, d, d.type, u.x, u.y, u.layer, cfg.infect.life)) takeBody(g, u), emitPopup(g.fx, u.x, u.y - 28, 'YOURS NOW', '#a6d36a', 11);
  }
}

/** The Commander has killed `u` with his own hand: the Late King has him up again, on his side for good. */
export function kingRaises(g, c, u, raise) {
  const r = garrisonOf(g).raises;
  if (!r || u.boneT > 0) return; // (an enemy skeleton whose bones will knit: not dead yet)
  // (one who fell in a gateway or off the floor gets up at his feet)
  const d = raise(g, c, r.type, u.x, u.y, u.layer, 0) || raise(g, c, r.type, c.x, c.y, c.layer, 0);
  if (!d) return;
  takeBody(g, u);
  d.maxHp = d.hp = Math.round(d.maxHp * r.health);
  g.stats.raised = (g.stats.raised || 0) + 1;
  emitPopup(g.fx, d.x, d.y - 28, 'RISE AND SERVE', '#8cf0aa', 11);
  emitRing(g.fx, d.x, d.y, { r0: 4, r1: 24, life: 0.5, color: 'rgba(140, 240, 170, 0.85)', width: 2.5 });
}

/** Would he fall now? Then his bones lie a while instead, and he is not dead yet. */
export function fallsToBones(g, d) {
  if (!d.cfg.rise || d.risen || d.lifeT > 0) return false;
  d.risen = true;
  d.state = 'death'; d.deathT = 0; d.attacking = false; d.buffed = false; d.hp = 0;
  d.boneT = d.cfg.rise.delay;
  emitBurst(g.fx, d.x, d.y - 10, { count: 7, kind: 'debris', color: '#e6dcc0', speed: 70, life: 0.45, size: 1.8, gravity: 220 });
  sfxAt(g, d, 'boneRattle');
  return true;
}

/** Lying in pieces, or getting up. True: his whole turn. */
export function tickBones(g, d, dt) {
  if (d.risingT > 0) {
    d.risingT -= dt;
    d.phase = clamp(d.risingT / RISING, 0, 1); // the fall played backwards
    if (d.risingT <= 0) {
      d.risingT = 0; d.phase = 0;
      d.state = 'idle';
      d.hp = Math.max(1, d.maxHp * (d.whole ? 1 : d.cfg.rise.hpFrac));
      emitRing(g.fx, d.x, d.y - 2, { r0: 3, r1: 18, life: 0.45, color: 'rgba(140, 240, 170, 0.85)', width: 2 });
    }
    return true;
  }
  if (!(d.boneT > 0)) return false;
  d.deathT += dt;
  d.phase = clamp(d.deathT / 0.85, 0, 1);
  if ((d.boneT -= dt) > 0) return true;
  d.boneT = 0;
  // (the wall he lay on is gone: so is he)
  if (d.layer === 1 && !isOnRampartSurface(g.castle, d.x, d.y, g.breached, 5)) return false;
  d.risingT = RISING;
  sfxAt(g, d, 'boneRattle');
  return true;
}

/** A Hulk falls: his zombies crawl out. */
export function burstOpen(g, d, raise) {
  const b = d.cfg.burst;
  emitBurst(g.fx, d.x, d.y - 20, { count: 22, kind: 'blood', color: '#5f7a2a', speed: 140, life: 0.7, size: 3, gravity: 180 });
  emitRing(g.fx, d.x, d.y, { r0: 6, r1: 40, life: 0.6, color: 'rgba(150, 200, 90, 0.85)', width: 3 });
  sfxAt(g, d, 'greenBurst');
  for (let i = 0; i < b.count; i++) { const a = i / b.count * Math.PI * 2 + 0.4; raise(g, d, b.type, d.x + Math.cos(a) * 18, d.y + Math.sin(a) * 12, d.layer, b.life); }
}

/** The Maiden's turn: she blesses when somebody near her has no ward and there is an enemy about. True: she is at it. */
export function tickBlessing(g, d, dt) {
  const b = d.cfg.bless;
  d.blessT = (d.blessT ?? 1) - dt;
  if (!d.attacking) {
    if (d.blessT > 0) return false;
    d.blessT = 0.5;
    if (!g.invaders.some((u) => u.entered && u.state !== 'death' && dist(u.x, u.y, d.x, d.y) < b.radius * 2.2)) return false;
    let n = 0;
    g.defenderGrid.forEachInRadius(d.x, d.y, b.radius, (o) => {
      if (o !== d && o.state !== 'death' && !o.remove && ((o.ward || 0) < b.ward / 2 || (b.heal && o.hp < o.maxHp))) n++;
    });
    if (!n) return false;
    beginAttack(d);
  }
  const was = d.atkT;
  if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) {
    d.blessT = b.every;
    g.defenderGrid.forEachInRadius(d.x, d.y, b.radius, (o) => {
      if (!o.cfg.bless && o.state !== 'death' && !o.remove && dist(o.x, o.y, d.x, d.y) <= b.radius) {
        blessUnit(g, o, b.ward);
        if (b.heal && o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + b.heal);
      }
    });
    emitRing(g.fx, d.x, d.y - 6, { r0: 8, r1: b.radius, life: 0.7, color: 'rgba(255, 226, 132, 0.8)', width: 2.5 });
    sfxAt(g, d, 'blessing');
  } else if (d.atkT < was) { endAttack(d); return false; } // (one raising of the cup, not two)
  return true;
}
