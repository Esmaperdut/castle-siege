// js/sim/undead.js
// The Undead Host's behaviour layer. Undead run the shared invader AI and the
// shared horde traits (cleave, pounce, aggro range) from js/sim/orks.js; this
// module adds what only the dead do:
//   Skeletons (spear, sword, bow)  REASSEMBLE: shot down, they become a bone pile and
//                                  rise again after a few seconds (once). Melee, oil, or the
//                                  Commander stepping on the pile ends them.
//   Barrow Bowmen                  chill arrows (combat.js: slower defender attacks)
//   Plague Zombies                 INFECTION: defenders they kill rise as zombies
//   Shroud Reapers                 ethereal vs arrows/bolts (combat.js), reap heals
//   Charnel Hulks                  burst into zombies when slain
// Gold for a skeleton is paid when it stays down.

import { clamp, dist } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt } from './state.js';
import { INVADERS, DEFENDERS } from '../config.js';

export function isUndead(inv) {
  return !!(inv && inv.cfg && inv.cfg.faction === 'undead');
}

/** Ranged hits (and stray damage) only knock bones down; these sources break them. */
function breaksBones(sourceType) {
  if (!sourceType) return false;
  if (sourceType === 'oil') return true;
  const shot = DEFENDERS[sourceType] && DEFENDERS[sourceType].proj;
  if (shot) return false; // (arrows, bolts, lead)
  return sourceType.indexOf('defender_') === 0;
}

/**
 * Called by damageInvader when a hit would kill `inv`. Returns true when the unit
 * collapsed into a bone pile instead of dying (no bounty, no death event).
 */
export function tryReassemble(g, inv, sourceType) {
  const ra = inv.cfg && inv.cfg.reassemble;
  const maxRises = (ra && ra.maxRises) || 1;
  if (!ra || (inv.rises || 0) >= maxRises || inv.reassembled || breaksBones(sourceType)) return false;
  if (inv.climbing || inv.descending || inv.insideTower) return false; // falls off: gone for good
  inv.state = 'death';
  inv.deathT = 0;
  inv.attacking = false;
  inv.hp = 0;
  inv.boneT = ra.delay;
  inv.risingT = 0;
  // let go of any engine it was carrying or crewing
  inv.ladderId = null;
  inv.towerId = null;
  for (const s of g.sieges) {
    const i = s.carrierIds ? s.carrierIds.indexOf(inv.id) : -1;
    if (i >= 0) s.carrierIds.splice(i, 1);
  }
  emitBurst(g.fx, inv.x, inv.y - 10, { count: 7, kind: 'debris', color: '#e6dcc0', speed: 70, life: 0.45, size: 1.8, gravity: 220 });
  sfxAt(g, inv, 'boneRattle');
  return true;
}

/** The pile is scattered for good: pays the bounty and runs the normal death bookkeeping. */
function scatterPile(g, inv, finish) {
  inv.boneT = 0;
  inv.risingT = 0;
  inv.reassembled = true;
  emitBurst(g.fx, inv.x, inv.y - 4, { count: 10, kind: 'debris', color: '#e6dcc0', speed: 110, life: 0.6, size: 2, gravity: 240 });
  emitPopup(g.fx, inv.x, inv.y - 22, 'SCATTERED', '#e8e2c8', 10);
  finish(g, inv);
  inv.deathT = 0.9; // already a pile: don't replay the crumble
}

/**
 * Bone-pile and rising update, called from the invader death branch. Returns true
 * while the unit is a pile or getting up (the caller must not advance its death).
 * `finish(g, inv)` completes a real death (bounty etc.).
 */
export function updateBonePile(g, inv, dt, finish) {
  if (inv.risingT > 0) {
    inv.risingT -= dt;
    inv.phase = clamp(inv.risingT / (inv.climbs || 0.7), 0, 1); // the crumble played backwards
    if (inv.risingT <= 0 && inv.climbs) { inv.climbs = inv.risingT = 0; inv.state = 'idle'; inv.phase = 0; inv.flash = 0.4; return true; }
    if (inv.risingT <= 0) {
      inv.risingT = 0;
      inv.state = 'idle';
      inv.phase = 0;
      const ra = inv.cfg.reassemble;
      const maxRises = ra.maxRises || 1;
      inv.rises = (inv.rises || 0) + 1;
      inv.reassembled = inv.rises >= maxRises;
      const frac = inv.rises >= 2 && ra.secondHpFrac ? ra.secondHpFrac : ra.hpFrac;
      inv.hp = Math.max(1, inv.maxHp * frac);
      inv.flash = 0.6;
      emitRing(g.fx, inv.x, inv.y - 2, { r0: 3, r1: 18, life: 0.45, color: 'rgba(140, 240, 170, 0.85)', width: 2 });
    }
    return true;
  }
  if (!(inv.boneT > 0)) return false;
  inv.deathT += dt;
  inv.phase = clamp(inv.deathT / 0.85, 0, 1);
  inv.boneT -= dt;
  // the Commander stamps the pile flat
  const c = g.commander;
  if (!c.dead && c.layer === inv.layer && dist(c.x, c.y, inv.x, inv.y) < 20) {
    scatterPile(g, inv, finish);
    return true;
  }
  if (Math.random() < dt * 5) {
    emitBurst(g.fx, inv.x + (Math.random() - 0.5) * 12, inv.y - 2, { count: 1, kind: 'ember', color: '#8ff0a8', speed: 14, life: 0.6, size: 1.5, gravity: -30 });
  }
  if (inv.boneT <= 0) {
    inv.boneT = 0;
    inv.risingT = 0.7;
    emitPopup(g.fx, inv.x, inv.y - 26, 'REASSEMBLES!', '#9cf0b4', 10);
    sfxAt(g, inv, 'boneRattle');
  }
  return true;
}

/** Puts a fresh undead unit at a point (layer 0 = ground, 1 = rampart). */
export function spawnUndeadAt(g, type, x, y, layer = 0, roadId = null) {
  const road = roadId || (g.castle.approachRoads[0] && g.castle.approachRoads[0].id);
  const inv = g.spawnInvader(type, road, type === 'undead_archer' ? 'archer' : 'assault');
  if (!inv) return null;
  inv.x = x;
  inv.y = y;
  inv.entered = true;
  inv.layer = layer;
  if (layer === 1) {
    inv.onRampart = true;
    inv.state = 'idle';
  }
  return inv;
}

/** Just placed: it claws its way out of the ground, for `dur` s (its fall played backwards). */
export function climbOut(g, inv, dur = 0.7, light = '#8ff0a8') {
  inv.risen = true;
  inv.state = 'death'; // (not there yet: nobody can hit it)
  inv.climbs = inv.risingT = dur;
  inv.phase = 1;
  emitBurst(g.fx, inv.x, inv.y, { count: 5, kind: 'dust', color: '#5d5a48', speed: 55, life: 0.6, size: 3.4, gravity: 40 });
  emitBurst(g.fx, inv.x, inv.y - 4, { count: 4, kind: 'ember', color: light, speed: 40, life: 0.7, size: 1.8, gravity: -40 });
}

/** Infection and bursting: hooked once per match from js/game.js. */
export function initUndeadRules(g) {
  g.undeadPending = [];
  g.events.on('defenderDeath', ({ d, sourceType }) => {
    if (sourceType !== 'undead_zombie' || !d) return;
    g.undeadPending.push({ t: INVADERS.undead_zombie.infect.delay, type: 'undead_zombie', x: d.x, y: d.y, layer: d.layer || 0, infected: true });
    emitPopup(g.fx, d.x, d.y - 28, 'INFECTED!', '#a6d36a', 11, { priority: true });
  });
  g.events.on('invaderDeath', ({ inv }) => {
    const b = inv && inv.cfg && inv.cfg.burst;
    if (!b) return;
    emitBurst(g.fx, inv.x, inv.y - 20, { count: 22, kind: 'blood', color: '#5f7a2a', speed: 140, life: 0.7, size: 3, gravity: 180 });
    emitRing(g.fx, inv.x, inv.y, { r0: 6, r1: 40, life: 0.6, color: 'rgba(150, 200, 90, 0.85)', width: 3 });
    emitPopup(g.fx, inv.x, inv.y - 70, 'IT BURSTS!', '#b8d86a', 13, { priority: true });
    sfxAt(g, inv, 'greenBurst');
    for (let i = 0; i < b.count; i++) {
      const a = (i / b.count) * Math.PI * 2 + 0.4;
      g.undeadPending.push({ t: 0.25 + i * 0.2, type: b.type, x: inv.x + Math.cos(a) * 16, y: inv.y + Math.sin(a) * 10, layer: inv.layer || 0, roadId: inv.roadId });
    }
  });
}

/** Delayed risings (infected defenders, zombies crawling out of a Hulk). */
export function tickUndead(g, dt) {
  const list = g.undeadPending;
  if (!list || !list.length) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.t -= dt;
    if (p.t > 0) continue;
    list.splice(i, 1);
    if (g.phase !== 'playing') continue;
    const z = spawnUndeadAt(g, p.type, p.x, p.y, p.layer, p.roadId);
    if (!z) continue;
    z.risen = true;
    emitBurst(g.fx, p.x, p.y - 8, { count: 8, kind: 'dust', color: '#6f7a58', speed: 60, life: 0.6, size: 3, gravity: 60 });
    if (p.infected) {
      emitRing(g.fx, p.x, p.y, { r0: 3, r1: 22, life: 0.5, color: 'rgba(160, 220, 100, 0.85)', width: 2 });
      sfxAt(g, p, 'graveMoan');
    }
  }
}
