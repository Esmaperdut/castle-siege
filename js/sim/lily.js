// KEEP & RAMPART - what the Lily Kingdom's people do that no others do. (Its knights' gallop is the
// wolf riders' pounce, sim/orks.js; its flyers are sim/flight.js.)
//   Peasant Mob          a crowd that loses half its people within a few seconds runs, and comes back
//   Maiden of the Lake   blesses the soldiers near her: a ward that takes the next blows for them
import { dist } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { sfxAt } from './state.js';
import { beginAttack, endAttack, tickAttack, tickLocomotion } from './combat.js';
import { LILY_UNIT_TYPES } from '../lilyMeta.js';

/** Lays `ward` px of blessing on a soldier (what it takes before he does). */
export function blessUnit(g, u, ward) {
  u.ward = Math.max(u.ward || 0, ward);
  emitBurst(g.fx, u.x, u.y - 8, { count: 3, kind: 'ember', color: '#ffe484', speed: 40, life: 0.6, size: 1.7, gravity: -40 });
}

const blessable = (u) => u.cfg.faction === 'lily' && !u.cfg.bless && u.state !== 'death' && !u.remove && !u.insideTower && u.layer !== 2;

/** A Maiden raises her chalice when soldiers near her have no ward left. True: her whole turn. */
export function updateLilyTraits(g, u, dt) {
  const b = u.cfg.bless;
  u.blessT = (u.blessT ?? 2) - dt;
  if (!u.attacking) {
    if (u.blessT > 0) return false;
    let n = 0;
    g.invaderGrid.forEachInRadius(u.x, u.y, b.radius, (o) => { if (blessable(o) && !(o.ward > 0)) n++; });
    if (n < b.least) { u.blessT = 1; return false; }
    beginAttack(u);
  }
  tickLocomotion(u, dt, false, 0);
  u.state = 'attack';
  if (tickAttack(u, dt, LILY_UNIT_TYPES[u.type].hitPhase)) {
    g.invaderGrid.forEachInRadius(u.x, u.y, b.radius, (o) => { if (blessable(o)) blessUnit(g, o, b.ward); });
    emitRing(g.fx, u.x, u.y - 6, { r0: 8, r1: b.radius, life: 0.8, color: 'rgba(255, 224, 130, 0.8)', width: 3 });
    sfxAt(g, u, 'blessing');
    u.blessT = b.every;
  }
  if (u.atkT === 0) endAttack(u);
  return true;
}

/** Hooked once per match from js/game.js. */
export function initLilyRules(g) {
  let fallen = [];
  g.events.on('invaderDeath', ({ inv }) => {
    const r = inv && inv.cfg && inv.cfg.rout;
    if (!r) return;
    fallen = fallen.filter((f) => g.time - f.t < r.within);
    fallen.push({ x: inv.x, y: inv.y, t: g.time });
    const lost = fallen.filter((f) => dist(f.x, f.y, inv.x, inv.y) < r.radius).length;
    const crowd = g.invaders.filter((o) => o.cfg.rout && o.state !== 'death' && !o.remove && o.layer === 0 && dist(o.x, o.y, inv.x, inv.y) < r.radius);
    if (lost < r.least || lost < crowd.length || !crowd.length) return;
    let ran = 0;
    for (const o of crowd) {
      if (o.ward > 0 || o.panicCd > 0) continue; // (a blessed man stands)
      o.fleeT = r.flee;
      o.panicCd = r.again;
      ran++;
    }
    if (!ran) return;
    emitPopup(g.fx, inv.x, inv.y - 34, 'THEY RUN!', '#9fe6a0', 11);
    sfxAt(g, inv, 'crowdRuns');
  });
}
