// js/sim/garrisonOrks.js
// What the Ork garrison does beyond striking (numbers: js/orkGarrison.js): goblins and Boyz hit
// harder in a mob, Savage Orks strike faster the more they bleed, Trolls grow back, Shamans chant,
// and the Giant stomps, reaches up to the wall-walk and falls on whoever killed him.

import { clamp, dist } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt } from './state.js';
import { damageInvader } from './combat.js';
import { turnToFall } from './rings.js';

/** Every tick, for each living ork of the garrison. `d.rage` is how much faster he strikes (combat.js atkDurOf). */
export function tickGarrisonOrk(g, d, dt) {
  const cfg = d.cfg;
  if (d.frenzyT > 0) d.frenzyT = Math.max(0, d.frenzyT - dt);
  let rage = d.frenzyT > 0 ? d.frenzyRate : 1;
  if (cfg.berserk) rage = Math.max(rage, 1 + (1 - clamp(d.hp / d.maxHp, 0, 1)) * (cfg.berserk.maxRate - 1));
  d.rage = rage;
  if (cfg.regen && d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + cfg.regen * dt);

  if (!cfg.chant) return;
  d.chantT = (d.chantT ?? 2) - dt;
  if (d.chantT > 0) return;
  // (no enemy about, nobody to rouse: he keeps his breath and looks again soon)
  const ch = cfg.chant;
  d.chantT = 1;
  if (!d.attacking && !g.defenders.some((o) => o.attacking && dist(o.x, o.y, d.x, d.y) <= ch.radius)) return;
  let n = 0;
  g.defenderGrid.forEachInRadius(d.x, d.y, ch.radius, (o) => {
    if (o === d || o.state === 'death' || o.remove || dist(o.x, o.y, d.x, d.y) > ch.radius) return;
    o.frenzyT = ch.dur;
    o.frenzyRate = ch.rate;
    n++;
  });
  if (!n) return;
  d.chantT = ch.cd;
  emitRing(g.fx, d.x, d.y - 10, { r0: 8, r1: ch.radius, life: 0.7, color: 'rgba(120, 235, 80, 0.7)', width: 2.5 });
  sfxAt(g, d, 'shamanChant');
}

/** How much harder a goblin or a Boy hits with his friends about. */
export function mobMul(g, d) {
  const mob = d.cfg.mob;
  if (!mob) return 1;
  let n = 0;
  g.defenderGrid.forEachInRadius(d.x, d.y, mob.radius, (o) => {
    if (o.state !== 'death' && !o.remove && o.layer === d.layer && mob.kinds.includes(o.type) && dist(o.x, o.y, d.x, d.y) <= mob.radius) n++;
  });
  return n >= mob.count ? mob.dmgMul : 1;
}

/** The Giant's blow shakes the ground: half of it to every enemy round where it lands. */
export function stomp(g, d, skip) {
  const r = d.cfg.stomp, x = d.x + d.facing * 18, y = d.y;
  emitRing(g.fx, x, y, { r0: 6, r1: r + 6, life: 0.55, color: 'rgba(205, 180, 130, 0.9)', width: 4 });
  emitBurst(g.fx, x, y, { count: 12, kind: 'dust', color: '#bfae88', speed: 110, life: 0.7, size: 4, gravity: 40 });
  sfxAt(g, d, 'giantStomp');
  g.invaderGrid.forEachInRadius(x, y, r, (o) => {
    if (o === skip || o.layer !== 0 || o.insideTower || dist(x, y, o.x, o.y) > r) return;
    damageInvader(g, o, d.cfg.dmg * 0.5, d.type, !!d.buffed);
  });
}

/** An enemy on the wall-walk within the Giant's reach from the yard. */
export function upOnTheWall(g, d) {
  let best = null, bd = d.cfg.reachUp;
  g.invaderGrid.forEachInRadius(d.x, d.y, bd, (o) => {
    if (o.layer !== 1 || o.insideTower || o.state === 'death' || o.remove) return;
    const dd = dist(d.x, d.y, o.x, o.y);
    if (dd < bd) { bd = dd; best = o; }
  });
  return best && { ref: best, kind: 'unit', x: best.x, y: best.y };
}

/** Slain, he falls the way he faces: on the enemy (his own side knows to step back). */
export function toppleOnFoes(g, d) {
  const tp = d.cfg.topple;
  if (tp.back) turnToFall(g, d);
  const dir = (d.facing || 1) * (tp.back ? -1 : 1);
  emitPopup(g.fx, d.x + dir * tp.len * 0.5, d.y - 60, 'TIMBERRR!', '#ffcf8a', 14, { priority: true });
  emitRing(g.fx, d.x + dir * tp.len * 0.5, d.y, { r0: 10, r1: tp.len * 0.6, life: 0.7, color: 'rgba(205, 180, 130, 0.85)', width: 5 });
  sfxAt(g, d, tp.back ? 'treeFalls' : 'giantFall');
  for (const o of g.invaders) {
    if (o.state === 'death' || o.remove || o.layer !== 0) continue;
    const along = (o.x - d.x) * dir;
    if (along >= -4 && along <= tp.len && Math.abs(o.y - d.y) <= tp.width) damageInvader(g, o, tp.dmg, d.type);
  }
}
