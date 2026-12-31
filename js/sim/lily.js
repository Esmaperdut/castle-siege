// KEEP & RAMPART - what the Lily Kingdom's people do that no others do. (Its knights' gallop is the
// wolf riders' pounce, sim/orks.js; its flyers are sim/flight.js.)
//   Peasant Mob          a crowd that loses half its people within a few seconds runs, and comes back
//   Jehanne's banner     while it stands no peasant runs, and they climb twice as fast; when it falls they all go home
//   Maiden of the Lake   blesses the soldiers near her: a ward that takes the next blows for them
import { dist } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { sfxAt } from './state.js';
import { beginAttack, endAttack, tickAttack, tickLocomotion } from './combat.js';
import { LILY_UNIT_TYPES } from '../lilyMeta.js';
import { inCourtyard } from './movement.js';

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

// ------------------------------------------------------------------ the banner
/** Jehanne, while she is on her feet. */
export const bannerUp = (g) => { const b = g.banner; return b && b.state !== 'death' && !b.remove ? b : null; };
/** How much faster than others `u` climbs: her people, behind her banner. */
export const climbRate = (g, u) => ((u.cfg.rout || u.cfg.banner) && bannerUp(g) ? g.banner.cfg.banner.climb : 1);
/** She comes with an assault, unless she is still on her feet from the one before: then she fights on, as good as new. */
export function raiseBanner(g, u, rises) {
  const b = bannerUp(g) || (g.banner && g.banner.downT > 0 ? g.banner : null);
  if (b) { u.remove = true; b.hp = Math.max(b.hp, b.downT > 0 ? 0 : b.maxHp); b.rises = rises; } else { g.banner = u; u.rises = rises; }
}
const peasants = (g) => g.invaders.filter((o) => o.cfg.rout && o.state !== 'death' && !o.remove);

/** Struck down, and not for good (`rises`: how often she still gets up): there she lies, and gets up again. True: that is all for now. */
export function layDown(g, u) {
  if (!(u.rises > 0)) return false;
  if (u.climbing || u.descending) { u.hp = 1; return true; } // (on a ladder or a stair: as soon as she is off it)
  u.rises--;
  u.state = 'death'; u.deathT = 0; u.attacking = false; u.hp = 0;
  u.downT = u.cfg.banner.down;
  u.ladderId = null;
  for (const o of peasants(g)) if (o.layer === 0 && !o.climbing) { o.fleeT = 2.5; o.panicCd = 12; } // (they waver)
  emitPopup(g.fx, u.x, u.y - 46, 'SHE IS DOWN!', '#9fe6a0', 13, { priority: true });
  sfxAt(g, u, 'crowdRuns');
  return true;
}
/** While she lies there. True: her whole turn. */
export function getsUp(g, u, dt) {
  if (!(u.downT > 0)) return false;
  u.downT -= dt;
  u.deathT += dt;
  u.phase = Math.min(0.85, u.deathT / 0.85, Math.max(0, u.downT / 0.6)); // (past 0.85 the dead fade; at the end the fall played backwards)
  if (u.downT > 0) return true;
  u.state = 'idle'; u.phase = 0; u.flash = 0.6;
  u.hp = u.maxHp * u.cfg.banner.hpFrac;
  for (const o of peasants(g)) o.fleeT = 0;
  emitRing(g.fx, u.x, u.y - 4, { r0: 10, r1: 90, life: 0.8, color: 'rgba(245, 238, 219, 0.9)', width: 4 });
  g.events.emit('bannerRises', u);
  return true;
}

/** Hooked once per match from js/game.js. */
export function initLilyRules(g) {
  let fallen = [];
  g.events.on('invaderDeath', ({ inv }) => {
    if (inv.cfg.banner) { // everybody still outside goes home (who is in, or on the wall, fights on)
      let home = 0;
      for (const o of peasants(g)) if (o.layer === 0 && !o.climbing && !o.insideTower && !inCourtyard(g, o.x, o.y)) { o.routing = true; o.fleeT = 0; home++; }
      if (home) emitPopup(g.fx, inv.x, inv.y - 50, 'THEY RUN!', '#9fe6a0', 15, { priority: true });
      sfxAt(g, inv, 'crowdRuns');
      return;
    }
    if (bannerUp(g)) return;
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
