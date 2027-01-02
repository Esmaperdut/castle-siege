// js/sim/combat.js
// Attack-cycle animation sync, projectiles, splash damage, and entity/structure damage.

import { collapse } from './collapse.js';
import { isOnRampartSurface, getZoneAt, getOuterRects, inBreachCut, getStairCorridorAt, onKeepPlatform, isOnCourtyardFloor } from '../castles.js';
import { COMMANDER, AURA_RADIUS, BUFF_ATK_SPEED, BUFF_GOLD_BONUS, TOWER_RANGED_COVER, SIEGE, TOWER_CREW, INVADERS, DEFENDERS, MORALE, UNIT_WALL_DMG_MUL, wallDmgMul, garrisonOf } from '../config.js';
import { clamp, lerp, dist, pointInRectPad, dirVec } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { tryReassemble } from './undead.js';
import { newPostNear } from './defenders.js';
import { toppleOnFoes } from './garrisonOrks.js';
import { fallsToBones, burstOpen } from './garrisonHosts.js';
import { wakeTheWall } from './wallDead.js';
import { cutClimber, hasFallen } from './castleRules.js';
import { raiseDefender } from './defenders.js';
import { isHost, artOf } from '../garrisons.js';
import { blastWall } from './dwarfs.js';
import { burnFallen, goesToTomb, toTomb } from './tomb.js';
import { freeCage } from './captives.js';
import { hedgeBefore, hitHedge, scareTwigs, withers } from './grove.js';
import { felled } from './woods.js';
import { woundStag } from './hunt.js';
import { layDown } from './lily.js';
import {
  nid, sfxAt, getSegment, getSlot, boardPt, getInvader, engineOnBreach, onWallTop,
  addGold, creditGold, toast, endMatch,
  keepStateOf, liveKeeps, syncKeepTotals, noteShot,
} from './state.js';
import { dropIntoBreach, layer1Walkable } from './movement.js';

const PROJ_SPEED = { bomb: 95, shot: 820, ball: 460, arrow: 430, bolt: 540, oil: 250, powder: 230, greenbolt: 300, gravearrow: 400, tombarrow: 340 };
export const ARROW_ARC = { arrow: 0.30, bolt: 0.16, oil: 0.55, powder: 0.55, greenbolt: 0.42, gravearrow: 0.28, tombarrow: 0.3 };

// =====================================================================
//  attack-cycle helpers (exact hitPhase sync)
// =====================================================================
export function atkDurOf(u) {
  const mult = u.buffed ? (u.buffRate || BUFF_ATK_SPEED) : 1;
  const chill = u.chillT > 0 ? (u.chillMul || 1.3) : 1; // Barrow Bowman grave-chill
  return Math.max(0.1, (u.atkDur * chill) / (mult * (u.rage || 1))); // (rage: an Ork defender's, garrisonOrks.js)
}

/** px a foe may step back out of reach without a blow already begun being broken off: on both sides, or whoever fights at the edge of his reach does nothing but begin. */
export const STRIKE_HOLD = 6;
/** ... none for one who is not striking. */
export const holdOf = (u) => (u.attacking ? STRIKE_HOLD : 0);

export function beginAttack(u) {
  if (u.attacking) return;
  u.attacking = true;
  u.state = 'attack';
  u.atkT = 0;
  u.hitFired = false;
}

export function endAttack(u) {
  u.attacking = false;
  u.atkT = 0;
  u.hitFired = false;
  u.state = 'idle';
}

/** Advances the swing; returns true on the exact frame phase crosses hitPhase. */
export function tickAttack(u, dt, hitPhase) {
  const dur = atkDurOf(u);
  u.atkT += dt;
  const phase = clamp(u.atkT / dur, 0, 1);
  u.phase = phase;
  let fired = false;
  if (!u.hitFired && phase >= hitPhase) {
    u.hitFired = true;
    fired = true;
  }
  if (u.atkT >= dur) {
    u.atkT = 0;
    u.hitFired = false;
  }
  return fired;
}

export function tickLocomotion(u, dt, moving, speed) {
  u.state = moving ? 'walk' : 'idle';
  u.animT += dt * (moving ? clamp(speed / 46, 0.7, 2.1) : 0.72);
  u.phase = u.animT % 1;
}

/** World point + elevation layer a defender must strike to damage this engine. */
export function siegeStrikePoint(s) {
  if (onWallTop(s) && (s.state === 'docked' || s.state === 'attack')) {
    return { x: s.rampartX, y: s.rampartY, layer: 1 };
  }
  return { x: s.x, y: s.y, layer: 0 };
}

// =====================================================================
//  projectiles
// =====================================================================
/** Px a flyer is above the ground it is over. */
const highOf = (u) => (u && u.air ? u.air.h : 0);

export function fireProjectile(g, from, aim, kind, dmg, opts = {}) {
  const sx = from.x;
  const sy = from.y - 16 - highOf(from);
  const ex = aim.x;
  const ey = aim.y - 10 - highOf(aim.entity);
  const d = Math.max(12, dist(sx, sy, ex, ey));
  const speed = PROJ_SPEED[kind] || 420;
  g.projectiles.push({
    id: nid(g),
    kind,
    faction: opts.faction || 'defender',
    sx, sy, ex, ey, x: sx, y: sy, z: 0,
    t: 0,
    dur: opts.dur || d / speed,
    arc: d * (opts.arc !== undefined ? opts.arc : (ARROW_ARC[kind] || 0.3)),
    dmg,
    splash: opts.splash || 0,
    hurt: opts.hurt || 0,
    poison: opts.poison || null,
    chill: opts.chill || null,
    pierce: opts.pierce || null,
    owner: from,
    targetRef: aim.entity || null,
    targetKind: opts.targetKind || (aim.kind === 'siege' ? 'siege' : 'unit'),
    segId: opts.segId || null,
    ownerType: opts.ownerType || null,
    auraBonus: !!opts.auraBonus,
    remove: false,
  });
}

export function isAliveTarget(t) {
  if (!t || t.remove) return false;
  if (t.state === 'death' || t.state === 'destroyed') return false;
  if (t.hp !== undefined && t.hp <= 0) return false;
  return true;
}

export function updateProjectiles(g, dt) {
  for (const p of g.projectiles) {
    if (p.remove) continue;
    p.t += dt;
    const k = clamp(p.t / p.dur, 0, 1);

    if (p.targetRef) {
      if (isAliveTarget(p.targetRef)) {
        p.ex = p.targetRef.x;
        p.ey = p.targetRef.y - 10 - highOf(p.targetRef);
      } else {
        p.targetRef = null;
      }
    }

    p.x = lerp(p.sx, p.ex, k);
    p.y = lerp(p.sy, p.ey, k);
    p.z = p.arc * Math.sin(Math.PI * k);

    if (k >= 1) {
      p.remove = true;
      projectileImpact(g, p);
    }
  }
  let w = 0;
  for (let i = 0; i < g.projectiles.length; i++) {
    const p = g.projectiles[i];
    if (!p.remove) g.projectiles[w++] = p;
  }
  g.projectiles.length = w;
}

// share of an arrow's damage a wooden gate takes (timber, not flesh)
const WOOD_ARROW_MUL = 0.6;

export function projectileImpact(g, p) {
  if (p.kind === 'oil') {
    const r = p.splash || 50;
    emitRing(g.fx, p.ex, p.ey, { r0: 6, r1: r, life: 0.45, color: 'rgba(255,170,60,0.95)', width: 4 });
    emitBurst(g.fx, p.ex, p.ey, { count: 16, kind: 'ember', color: '#ffb43c', speed: 120, life: 0.5, size: 2.6, gravity: 90 });
    emitBurst(g.fx, p.ex, p.ey, { count: 8, kind: 'smoke', color: '#6b5a45', speed: 40, life: 0.9, size: 5, gravity: -10 });
    g.puddles.push({ x: p.ex, y: p.ey, r: r * 0.72, life: 3.2, max: 3.2 });
    sfxAt(g, { x: p.ex, y: p.ey }, 'oilSplash');

    g.invaderGrid.forEachInRadius(p.ex, p.ey, r, (inv) => {
      if (inv.insideTower || inv.layer === 2) return;
      applyDamage(g, { ref: inv, kind: 'unit' }, p.dmg, 'oil', p.auraBonus);
    });
    burnFallen(g, p.ex, p.ey, r);
    if (g.faction === 'grove') scareTwigs(g, p.ex, p.ey, r);
    for (const s of g.sieges) {
      if (s.state === 'destroyed' || s.remove || s.earth) continue;
      const sp = siegeStrikePoint(s);
      if (dist(p.ex, p.ey, sp.x, sp.y) <= r || dist(p.ex, p.ey, s.x, s.y) <= r) {
        const mult = (s.kind === 'ladder' || s.kind === 'ram' || s.kind === 'tower' || s.kind === 'wood') ? 2.0 : 1.0;
        applyDamage(g, { ref: s, kind: 'siege' }, p.dmg * mult, 'oil', p.auraBonus);
      }
    }
    return;
  }

  if (p.kind === 'powder') { powderBurst(g, p); return; }
  if (p.kind === 'ball' || p.kind === 'keg') { blastWall(g, p); return; }

  // arrows loosed at a wooden gate thud into its timbers
  if (p.segId) {
    if (!g.breached.has(p.segId)) {
      damageSegment(g, p.segId, p.dmg * WOOD_ARROW_MUL * UNIT_WALL_DMG_MUL);
      (g.gateAttackT || (g.gateAttackT = {}))[p.segId] = g.time;
      emitBurst(g.fx, p.ex, p.ey, { count: 3, kind: 'debris', color: '#8a6a44', speed: 50, life: 0.35, size: 1.8, gravity: 160 });
    }
    return;
  }

  const t = p.targetRef;
  if (p.faction === 'invader' && isAliveTarget(t) && t.cfg && t.cfg.ranged) noteShot(g, t, p.owner);
  if (g.hedges.length && p.faction === 'defender' && p.targetKind === 'unit' && isAliveTarget(t)) {
    const h = hedgeBefore(g, p.sx, p.sy, t);
    if (h) { hitHedge(g, h, p); return; }
  }
  if (p.kind === 'greenbolt' && p.faction === 'defender') { burstOnFoes(g, p, t); return; }
  if (p.kind === 'greenbolt' || p.kind === 'bomb') {
    // Shaman bolt or flyer's bomb: it bursts, and hurts every defender caught in it.
    const r = p.splash || 28, green = p.kind === 'greenbolt';
    emitRing(g.fx, p.ex, p.ey, { r0: 4, r1: r, life: 0.4, color: green ? 'rgba(130, 240, 80, 0.9)' : 'rgba(255, 170, 60, 0.95)', width: 3 });
    emitBurst(g.fx, p.ex, p.ey - 4, { count: 12, kind: 'ember', color: green ? '#8cff5a' : '#ffb43c', speed: 100, life: 0.45, size: 2.2, gravity: 40 });
    if (!green) emitBurst(g.fx, p.ex, p.ey - 4, { count: 7, kind: 'smoke', color: '#6b5a45', speed: 45, life: 0.9, size: 5, gravity: -10 });
    sfxAt(g, { x: p.ex, y: p.ey }, green ? 'greenBurst' : 'bombBurst');
    const hit = new Set();
    if (isAliveTarget(t)) {
      applyDamage(g, { ref: t, kind: 'unit' }, p.dmg, p.ownerType);
      hit.add(t);
    }
    g.defenderGrid.forEachInRadius(p.ex, p.ey, r, (d) => {
      if (hit.has(d) || d.state === 'death' || d.remove) return;
      applyDamage(g, { ref: d, kind: 'unit' }, p.dmg * (green ? 0.6 : 1), p.ownerType);
    });
    const c = g.commander;
    if (!hit.has(c) && !c.dead && dist(p.ex, p.ey, c.x, c.y) <= r) {
      applyDamage(g, { ref: c, kind: 'unit' }, p.dmg * (green ? 0.6 : 1), p.ownerType);
    }
    return;
  }
  if (isAliveTarget(t)) {
    if (p.poison && p.targetKind !== 'siege') {
      t.poisonDps = t.poisonT > 0 ? Math.max(t.poisonDps, p.poison.dps) : p.poison.dps;
      t.poisonT = Math.max(t.poisonT || 0, p.poison.dur);
      t.poisonBy = p.ownerType;
    }
    if (p.chill && p.targetKind !== 'siege') {
      t.chillT = Math.max(t.chillT || 0, p.chill.dur);
      t.chillMul = p.chill.mul;
    }
    let mult = 1;
    if (p.pierce) {
      const key = t.type || t.kind;
      if (p.pierce[key]) mult = p.pierce[key];
    }
    applyDamage(g, { ref: t, kind: p.targetKind }, p.dmg * mult, p.ownerType, p.auraBonus);
    emitBurst(g.fx, p.ex, p.ey - 8, { count: 5, kind: 'spark', color: mult > 1 ? '#fff3b0' : '#e8dcc0', speed: 90, life: 0.25, size: 1.8 });
  } else {
    emitBurst(g.fx, p.ex, p.ey, { count: 4, kind: 'dust', color: '#c9bb99', speed: 50, life: 0.3, size: 2, gravity: 80 });
  }
}

/** A Powder Miner's keg: all of it on every enemy in it, twice on engines. */
function powderBurst(g, p) {
  const r = p.splash;
  emitRing(g.fx, p.ex, p.ey, { r0: 6, r1: r, life: 0.4, color: 'rgba(255, 170, 60, 0.95)', width: 4 });
  emitBurst(g.fx, p.ex, p.ey, { count: 14, kind: 'ember', color: '#ffb43c', speed: 130, life: 0.45, size: 2.6, gravity: 90 });
  emitBurst(g.fx, p.ex, p.ey, { count: 8, kind: 'smoke', color: '#6b5a45', speed: 45, life: 0.9, size: 5, gravity: -10 });
  sfxAt(g, { x: p.ex, y: p.ey }, 'bombBurst');
  g.invaderGrid.forEachInRadius(p.ex, p.ey, r, (inv) => { if (!inv.insideTower && inv.layer !== 2) damageInvader(g, inv, p.dmg, 'oil', p.auraBonus); });
  burnFallen(g, p.ex, p.ey, r);
  for (const s of g.sieges) {
    if (s.state === 'destroyed' || s.remove || s.earth) continue;
    const at = siegeStrikePoint(s);
    if (dist(p.ex, p.ey, at.x, at.y) <= r || dist(p.ex, p.ey, s.x, s.y) <= r) damageSiege(g, s, p.dmg * (s.kind === 'cannon' ? 1 : 2), 'oil', p.auraBonus);
  }
}

/** A garrison Shaman's bolt: whole on the one it was meant for, 0.6 of it on the enemies beside him. */
function burstOnFoes(g, p, t) {
  const r = p.splash || 28;
  emitRing(g.fx, p.ex, p.ey, { r0: 4, r1: r, life: 0.4, color: 'rgba(130, 240, 80, 0.9)', width: 3 });
  emitBurst(g.fx, p.ex, p.ey - 4, { count: 12, kind: 'ember', color: '#8cff5a', speed: 100, life: 0.45, size: 2.2, gravity: 40 });
  sfxAt(g, { x: p.ex, y: p.ey }, 'greenBurst');
  const live = isAliveTarget(t);
  if (live) applyDamage(g, { ref: t, kind: p.targetKind }, p.dmg, p.ownerType, p.auraBonus);
  g.invaderGrid.forEachInRadius(p.ex, p.ey, r, (o) => {
    if (o === t || o.insideTower || o.layer === 2 || dist(p.ex, p.ey, o.x, o.y) > r) return;
    damageInvader(g, o, p.dmg * 0.6, p.ownerType, p.auraBonus);
  });
}

// =====================================================================
//  damage
// =====================================================================
export function applyDamage(g, target, amount, sourceType, auraBonus = false) {
  if (!target || !target.ref) return;
  const ref = target.ref;
  if (target.kind === 'siege') {
    damageSiege(g, ref, amount, sourceType, auraBonus);
    return;
  }
  if (ref === g.commander || ref.type === 'defender_commander') {
    damageCommander(g, amount);
    return;
  }
  if (ref.type && ref.type.indexOf('defender_') === 0) damageDefender(g, ref, amount, sourceType);
  else damageInvader(g, ref, amount, sourceType, auraBonus);
}

/** What defender `type` shoots ('arrow', 'bolt', 'greenbolt'); undefined for blades, and for anyone else. */
export const shotOf = (type) => (DEFENDERS[type] ? DEFENDERS[type].proj : undefined);

const isArrow = (shot) => shot === 'arrow' || shot === 'gravearrow';

/** Black Ork plate: arrows glance off, blades bite less; bolts and oil ignore it. */
function armorMul(cfg, sourceType) {
  // Shroud Reapers: arrows AND bolts pass through
  const shot = shotOf(sourceType);
  if (cfg.ethereal && (isArrow(shot) || shot === 'bolt')) return 1 - cfg.ethereal;
  const a = cfg.armor;
  if (!a || !sourceType) return 1;
  if (sourceType === 'oil' || shot === 'bolt' || shot === 'greenbolt' || shot === 'shot') return 1;
  if (isArrow(shot)) return 1 - a.arrow;
  if (sourceType.indexOf('defender_') === 0) return 1 - a.melee;
  return 1;
}

export function damageInvader(g, inv, amount, sourceType = null, auraBonus = false) {
  if (inv.state === 'death' || inv.remove) return;
  if (inv.insideTower) return; // on a siege tower: only the tower can be hit
  if (inv.cfg && inv.cfg.fly && inv.cfg.fly.pass) return; // (Prince Nerion on his dragon: nothing hurts him)
  if (inv.cfg) {
    amount *= armorMul(inv.cfg, sourceType);
    if (sourceType === 'oil' && inv.cfg.burnStops) {
      inv.burnT = inv.cfg.burnStops;
    }
  }
  if (inv.ward > 0) { // a Maiden's blessing takes the blow first
    const took = Math.min(inv.ward, amount);
    inv.ward -= took;
    amount -= took;
    emitBurst(g.fx, inv.x, inv.y - 14, { count: 3, kind: 'spark', color: '#ffe484', speed: 60, life: 0.3, size: 1.8 });
    if (!(amount > 0)) return;
  }
  if (inv.cfg.leads) { if (woundStag(g, inv, amount)) return; }
  else {
    g.stats.damageDealt += Math.min(Math.max(0, inv.hp), Math.max(0, amount));
    inv.hp -= amount;
  }
  inv.flash = 1;
  if (inv.hp <= 0) {
    if (inv.rises && layDown(g, inv)) return;
    if (tryReassemble(g, inv, sourceType)) return; // shot-down skeleton: a bone pile for now
    finishInvaderDeath(g, inv, sourceType, auraBonus);
  }
}

const FALL_DUR = 0.3; // s: a climber's drop from a broken ladder to the foot of the wall

/**
 * A climber whose ladder broke under it drops to the foot of the wall: it is moved down over
 * FALL_DUR (accelerating), does nothing else meanwhile, and takes its fall damage on landing.
 * Returns true while it is falling.
 */
export function stepFall(g, inv, dt) {
  const f = inv._fall;
  if (!f) return false;
  f.t += dt;
  const k = Math.min(1, f.t / f.dur);
  const e = k * k;
  inv.x = f.x0 + (f.x1 - f.x0) * e;
  inv.y = f.y0 + (f.y1 - f.y0) * e;
  inv.attacking = false;
  inv.animState = 'idle';
  if (k >= 1) {
    inv._fall = null;
    inv.hp -= f.dmg;
    inv.flash = 1;
    if (inv.hp <= 0) damageInvader(g, inv, 1);
  }
  return true;
}

/** A real invader death: bounty, stats, the death event (also used when a bone pile is scattered). */
export function finishInvaderDeath(g, inv, sourceType = null, auraBonus = false) {
  {
    inv.state = 'death';
    inv.deathT = 0;
    inv.attacking = false;
    inv.climbing = false;
    const baseBounty = inv.woken ? 0 : Math.round(inv.cfg.bounty * g.diff.goldMul); // (one of the Dynasty's who got up again: paid for already)
    const auraKill = sourceType === 'defender_commander' || !!auraBonus;
    const bounty = auraKill ? Math.ceil(baseBounty * (1 + BUFF_GOLD_BONUS)) : baseBounty;
    addGold(g, bounty);
    creditGold(g, (sourceType === 'poison' && inv.poisonBy) || sourceType, baseBounty);
    g.stats.slain++;
    if (g.stats.slainByType && g.stats.slainByType[inv.type] !== undefined) {
      g.stats.slainByType[inv.type]++;
    }
    if (bounty && (auraKill || bounty >= 20)) {
      emitPopup(
        g.fx, inv.x, inv.y - 30, `+${bounty}g`,
        auraKill ? '#ffe484' : '#ffd479', auraKill ? 12 : 11.5,
        { coalesce: 'gold', amount: bounty },
      );
    }
    const fac = inv.cfg && inv.cfg.faction;
    const bones = !!(inv.cfg && (inv.cfg.reassemble || inv.cfg.stone));
    emitBurst(g.fx, inv.x, inv.y - 12, inv.cfg && inv.cfg.wood
      ? { count: 10, kind: 'debris', color: '#a98a4e', speed: 100, life: 0.55, size: 2.4, gravity: 220 }
      : bones ? { count: 8, kind: 'debris', color: inv.cfg.stone ? '#8d929b' : '#e6dcc0', speed: 90, life: 0.5, size: 1.9, gravity: 220 }
      : { count: 9, kind: 'blood', color: fac === 'ork' ? '#4f6a1e' : fac === 'undead' ? '#4a5a2a' : fac === 'tomb' ? '#cdbf9c' : '#a8322a', speed: 80, life: 0.45, size: 2.2, gravity: 150 });
    sfxAt(g, inv, 'unitDeath', fac, inv.type);
    if (bounty) sfxAt(g, inv, 'coin', auraKill);
    g.events.emit('invaderDeath', { inv, sourceType });
    if (inv.cfg && inv.cfg.topple) giantTopple(g, inv);
  }
}

/** A slain Giant falls FORWARD like a felled oak, crushing friend and foe alike (an Old Birch backwards). */
function giantTopple(g, inv) {
  const tp = inv.cfg.topple;
  const dir = (inv.facing || 1) * (tp.back ? -1 : 1);
  const x0 = inv.x;
  const x1 = inv.x + dir * tp.len;
  const y = inv.y;
  const inLine = (ux, uy) => (dir > 0 ? ux >= x0 - 4 && ux <= x1 : ux <= x0 + 4 && ux >= x1) && Math.abs(uy - y) <= tp.width;
  emitPopup(g.fx, inv.x + dir * tp.len * 0.5, y - 60, 'TIMBERRR!', '#ffcf8a', 14, { priority: true });
  sfxAt(g, inv, inv.cfg.wood ? 'treeFalls' : 'giantFall');
  g.hitstop = Math.max(g.hitstop, 0.06);
  const midX = (x0 + x1) * 0.5;
  for (let i = 0; i <= 4; i++) {
    const px = x0 + (x1 - x0) * (i / 4);
    emitBurst(g.fx, px, y, { count: 6, kind: 'dust', color: '#bfae88', speed: 90, life: 0.9, size: 5, gravity: 20 });
  }
  emitRing(g.fx, midX, y, { r0: 10, r1: tp.len * 0.6, life: 0.7, color: 'rgba(205, 180, 130, 0.85)', width: 5 });
  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove || d.layer !== 0) continue;
    if (inLine(d.x, d.y)) damageDefender(g, d, tp.unitDmg, inv.type);
  }
  const c = g.commander;
  if (!c.dead && c.layer === 0 && inLine(c.x, c.y)) damageCommander(g, tp.unitDmg);
  for (const o of g.invaders) {
    if (o === inv || o.state === 'death' || o.remove || o.layer !== 0) continue;
    if (inLine(o.x, o.y)) damageInvader(g, o, tp.unitDmg * 0.6, inv.type);
  }
  if (tp.wallDmg) for (const seg of g.castle.segments) {
    if (g.breached.has(seg.id)) continue;
    const sx = clamp(midX, seg.x, seg.x + seg.w);
    const sy = clamp(y, seg.y, seg.y + seg.h);
    if (inLine(sx, sy) || dist(sx, sy, x1, y) < 18) {
      damageSegment(g, seg.id, tp.wallDmg * wallDmgMul(inv.cfg));
      emitPopup(g.fx, sx, sy - 24, 'GIANT FELL ON THE WALL!', '#ff9a7a', 11);
      break;
    }
  }
}

export function damageDefender(g, d, amount, sourceType = null) {
  if (d.state === 'death' || d.remove) return;
  let dmg = amount;
  const srcCfg = sourceType ? INVADERS[sourceType] : null;
  if (d.cfg && d.cfg.arrowResist && srcCfg && srcCfg.proj === 'arrow') {
    dmg *= (1 - d.cfg.arrowResist);
  }
  if (d.cfg && d.cfg.armor && srcCfg) dmg *= 1 - (!srcCfg.proj ? d.cfg.armor.melee : srcCfg.proj === 'arrow' ? d.cfg.armor.arrow : 0);
  if (d.cfg && d.cfg.ethereal && srcCfg && isArrow(srcCfg.proj)) dmg *= 1 - d.cfg.ethereal; // (a Reaper: they pass through)
  if (d.cfg && d.cfg.ranged && d.onTower && d.layer === 1 && srcCfg && srcCfg.proj) {
    dmg *= (1 - TOWER_RANGED_COVER);
  }
  // Morale rule: up to +MORALE.dmg as the castle is lost (the applied morale eases one step per MORALE.stepS)
  if (g.rules && g.rules.morale && g.moraleMax) dmg *= 1 + MORALE.dmg * (1 - g.moraleShown / g.moraleMax);
  if (d.ward > 0) { // a Maiden's blessing takes the blow first
    const took = Math.min(d.ward, dmg);
    d.ward -= took;
    dmg -= took;
    if (!(dmg > 0)) return;
  }
  d.hp -= dmg;
  d.flash = 1;
  if (d.hp <= 0) {
    if (fallsToBones(g, d)) return; // (a skeleton, the first time)
    d.state = 'death';
    d.deathT = 0;
    d.attacking = false;
    d.buffed = false;
    if (goesToTomb(g, d)) toTomb(g, d); // (the Dynasty's: he will be back)
    else g.stats.defendersLost++;
    g.posts = g.posts.filter((p) => p.ownerId !== d.id);
    emitBurst(g.fx, d.x, d.y - 12, { count: 8, kind: 'blood', color: /^(ork|undead)_/.test(artOf(d.type)) ? '#4f6a1e' : /^tomb_/.test(artOf(d.type)) ? '#cdbf9c' : '#8e2b23', speed: 70, life: 0.4, size: 2, gravity: 150 });
    sfxAt(g, d, 'defenderDeath', artOf(d.type));
    if (d.cfg.topple) toppleOnFoes(g, d);
    if (d.cfg.burst) burstOpen(g, d, raiseDefender);
    if (g.events) g.events.emit('defenderDeath', { d, sourceType });
  }
}

export function damageCommander(g, amount) {
  const c = g.commander;
  if (c.dead || c.invulnT > 0) return;
  c.hp -= amount;
  c.flash = 1;
  g.redFlash = Math.min(0.5, g.redFlash + 0.18);
  if (c.hp <= 0) {
    c.hp = 0;
    c.dead = true;
    c.respawnT = garrisonOf(g).cmdRespawn || COMMANDER.respawn;
    c.attacking = false;
    emitBurst(g.fx, c.x, c.y - 14, { count: 18, kind: 'blood', color: '#a8322a', speed: 110, life: 0.6, size: 2.6, gravity: 140 });
    emitPopup(g.fx, c.x, c.y - 40, 'COMMANDER DOWN!', '#ff8a72', 14, { priority: true });
    toast(g, 'THE COMMANDER HAS FALLEN', 'He regroups at the Keep door', '#e8735c');
    sfxAt(g, c, 'commanderDown');
  } else sfxAt(g, c, 'commanderHurt');
}

export function damageSiege(g, s, amount, sourceType = null, auraBonus = false) {
  if (s.state === 'destroyed' || s.remove) return;
  if (s.kind === 'chain') { // (its engine sees to the rest: js/sim/anchor.js)
    s.hp -= amount;
    s.flash = 1;
    if (s.hp <= 0) s.state = 'destroyed';
    else emitBurst(g.fx, s.x, s.y - 12, { count: 2, kind: 'spark', color: '#eef2f8', speed: 90, life: 0.25, size: 1.8 });
    return;
  }
  const resist = s.arrowResist !== undefined ? s.arrowResist : SIEGE[s.kind].arrowResist;
  if (resist && (isArrow(shotOf(sourceType)) || shotOf(sourceType) === 'tombarrow' || sourceType === 'invader_archer')) {
    amount *= (1 - resist);
  }
  // (hooked, a ladder is easy work for the Commander, and more than twice as much for his men)
  if (s.kind === 'ladder' && !s.root && s.state === 'docked' && sourceType !== 'defender_commander') amount /= SIEGE.ladder.holdsOut;
  g.stats.damageDealt += Math.min(Math.max(0, s.hp), Math.max(0, amount));
  s.hp -= amount;
  s.flash = 1;
  if (s.hp <= 0) destroySiege(g, s, 'destroyed', sourceType, auraBonus);
  else if (g.rng.next() < 0.5) {
    emitBurst(g.fx, s.x, s.y - 8, { count: 3, kind: 'debris', color: '#8c6137', speed: 60, life: 0.4, size: 2, gravity: 180 });
  }
}

export function destroySiege(g, s, how, sourceType = null, auraBonus = false) {
  s.state0 = s.state; // (what it was at when it broke)
  s.state = 'destroyed';
  if (s.chain) { g.chains = g.chains.filter((c) => c !== s.chain); s.chain = null; }
  s.hp = 0;
  s.wreckT = 0;
  const baseBounty = Math.round((s.bounty || SIEGE[s.kind].bounty) * g.diff.goldMul);
  const auraKill = sourceType === 'defender_commander' || !!auraBonus;
  const bounty = auraKill ? Math.ceil(baseBounty * (1 + BUFF_GOLD_BONUS)) : baseBounty;
  addGold(g, bounty);
  creditGold(g, sourceType, baseBounty);
  g.stats.engines++;
  g.events.emit('engineDestroyed', { s, how });
  if (auraKill || bounty >= 20) {
    emitPopup(
      g.fx, s.x, s.y - 26, `+${bounty}g`,
      auraKill ? '#ffe484' : '#ffd479', 12,
      { coalesce: 'gold', amount: bounty },
    );
  }
  emitBurst(g.fx, s.x, s.y - 6, { count: 16, kind: 'debris', color: '#7a5330', speed: 110, life: 0.7, size: 3, gravity: 200 });
  emitBurst(g.fx, s.x, s.y - 6, { count: 8, kind: 'smoke', color: '#5d5145', speed: 40, life: 1.1, size: 6, gravity: -12 });
  if (s.kind !== 'wood') sfxAt(g, s, 'engineDown', s.kind);

  if (s.cage && s.cage.length) freeCage(g, s);
  if (s.kind === 'root') withers(g, s);
  if (s.kind === 'wood') felled(g, s);
  if (s.kind === 'tower') {
    let trappedDeaths = 0;
    for (const id of s.climberIds) {
      const inv = getInvader(g, id);
      if (!inv || inv.state === 'death' || inv.remove) continue;
      inv.climbing = false;
      inv.insideTower = false;
      inv.ladderId = null;
      if (inv.bridgeOf && inv.layer === 1 && isOnRampartSurface(g.castle, inv.x, inv.y, g.breached, 5)) {
        inv.onRampart = true; // already over the parapet
        inv.bridgeOf = null;
        inv.crossDur = 0;
        continue;
      }
      damageInvader(g, inv, inv.hp + 999);
      if (inv.state === 'death') creditGold(g, sourceType, Math.round(inv.cfg.bounty * g.diff.goldMul)); // his who broke the tower
      trappedDeaths++;
    }
    if ((s.squadQueue && s.squadQueue.length) || s.squadLeft > 0) {
      const rem = (s.squadQueue && s.squadQueue.length)
        ? s.squadQueue.splice(0)
        : Array(s.squadLeft).fill(TOWER_CREW[s.faction || 'human']);
      s.squadLeft = 0;
      for (const uType of rem) {
        const bounty = Math.round((INVADERS[uType]?.bounty || 6) * g.diff.goldMul);
        addGold(g, bounty);
        creditGold(g, sourceType, bounty);
        g.stats.slain++;
        if (g.stats.slainByType && g.stats.slainByType[uType] !== undefined) {
          g.stats.slainByType[uType]++;
        }
        trappedDeaths++;
      }
    }
    if (trappedDeaths > 0) {
      emitBurst(g.fx, s.x, s.y - 12, { count: 14, kind: 'ember', color: '#ff8a5c', speed: 105, life: 0.55, size: 2.5, gravity: 150 });
      emitPopup(g.fx, s.x, s.y - 42, `CRUSHED INSIDE! (×${trappedDeaths})`, '#ff9a7a', 12.5, { priority: true });
    }
  } else {
    for (const id of s.climberIds) {
      const inv = getInvader(g, id);
      if (!inv || inv.state === 'death') continue;
      if (inv.climbing) {
        inv.climbing = false;
        inv.ladderId = null;
        const slot = getSlot(g, s.slotId);
        const rp = s.top || (slot ? slot.rampartPt : { x: s.rampartX ?? inv.x, y: s.rampartY ?? inv.y });
        const gp = boardPt(g, s);
        if ((inv.climbT || 0) >= 0.85 && layer1Walkable(g, rp.x, rp.y)) {
          inv.x = rp.x;
          inv.y = rp.y;
          inv.layer = 1;
          inv.onRampart = true;
          cutClimber(g, inv);
        } else {
          inv.layer = 0;
          const o = getOuterRects(g.castle).find((r) =>
            rp.x >= r.x && rp.x <= r.x + r.w && rp.y >= r.y && rp.y <= r.y + r.h,
          ) || g.castle.outerRect;
          const dv = dirVec(s.dir || (slot ? slot.approachDir : 'down'));
          const jitter = (g.rng.next() - 0.5) * 10;
          let lx = inv.x, ly = inv.y;
          if (dv.y > 0.5) { lx = gp.x + jitter; ly = Math.min(inv.y, o.y - 10); }
          else if (dv.y < -0.5) { lx = gp.x + jitter; ly = Math.max(inv.y, o.y + o.h + 22); }
          else if (dv.x > 0.5) { lx = Math.min(inv.x, o.x - 10); ly = gp.y + jitter; }
          else { lx = Math.max(inv.x, o.x + o.w + 10); ly = gp.y + jitter; }
          // it falls to the foot of the wall (a short drop, not a jump cut): see stepFall
          inv._fall = { x0: inv.x, y0: inv.y, x1: lx, y1: ly, t: 0, dur: FALL_DUR, dmg: 26 };
          inv.flash = 1;
        }
      }
    }
  }
  for (const id of s.carrierIds) {
    const inv = getInvader(g, id);
    if (inv && inv.state !== 'death') {
      inv.ladderId = null;
      inv.towerId = null;
    }
  }
  s.climberIds.length = 0;
  if (how === 'fell') sfxAt(g, s, 'stoneCrumble');
}

// where someone standing on a stretch of wall-walk that just came down is put: the nearest
// wall-walk still standing, on whichever side of the gap (at a corner breach that is beside
// it, not beyond its ends), or the gap's floor when none is near
function safeBreachEvacPt(g, seg, x, y) {
  for (let r = 8; r <= 72; r += 4) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (isOnRampartSurface(g.castle, px, py, g.breached, 8)) return { x: px, y: py, layer: 1 };
    }
  }
  const ep = seg.entryPoint || seg.rampartPoint || { x: seg.x + seg.w * 0.5, y: seg.y + seg.h * 0.5 };
  return { x: ep.x, y: ep.y, layer: 0 };
}

/** Does anything still stand under this spot up there: wall-walk, a tower, steps, a hold's platform? */
const heldUp = (g, x, y) => layer1Walkable(g, x, y) || !!getStairCorridorAt(g.castle, x, y) || onKeepPlatform(g.castle, x, y, 12);

/** Where one lands whose steps (or a tower's rim over the yard) went down under him: the nearest floor, as a rule right below. */
function floorBelow(g, seg, x, y) {
  for (let r = 0; r <= 72; r += 4) {
    for (let k = 0; k < (r ? 24 : 1); k++) {
      const a = (k / 24) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (isOnCourtyardFloor(g.castle, px, py, 8)) return { x: px, y: py, layer: 0 };
    }
  }
  return safeBreachEvacPt(g, seg, x, y);
}

/** Where one on that spot goes now that `seg` is down, or null if he still stands on something. */
function landing(g, seg, x, y, keep) {
  if (inBreachCut(seg, x, y, keep)) return safeBreachEvacPt(g, seg, x, y);
  return heldUp(g, x, y) ? null : floorBelow(g, seg, x, y);
}

function evacuateBreachedRampart(g, seg) {
  const c = g.commander;
  // (where they stood: the picture shows them thrown clear from there, render.js)
  const were = g.castle.whole ? [c, ...g.defenders, ...g.invaders].filter((u) => u.layer === 1).map((u) => [u, u.x, u.y]) : [];
  // (in a castle that can fall whole, the stub an older gap had here goes as well: js/sim/collapse.js)
  for (const s of g.castle.whole ? g.castle.segments.filter((q) => g.breached.has(q.id)) : [seg]) moveOffRampart(g, s);
  for (const [u, x, y] of were) if (dist(x, y, u.x, u.y) > 6) u.hurled = { x, y, t0: g.time };
}

function moveOffRampart(g, seg) {
  const c = g.commander;
  const to = !c.dead && c.layer === 1 && landing(g, seg, c.x, c.y, 4);
  if (to) Object.assign(c, to);

  for (const d of g.defenders) {
    if (d.state === 'death' || d.remove) continue;
    const pt = d.layer === 1 && landing(g, seg, d.x, d.y, 4);
    if (pt) Object.assign(d, pt, { attacking: false });
    if (d.postLayer === 1 && (inBreachCut(seg, d.postX, d.postY, 4) || !heldUp(g, d.postX, d.postY))) {
      let pt = safeBreachEvacPt(g, seg, d.postX, d.postY);
      // every post of the breached run lands on the same point beside the gap: give each
      // its own free spot there, or neighbours share a post and shove each other forever
      const free = newPostNear(g, pt.x, pt.y, pt.layer, null, d.type);
      if (free) pt = { x: free.x, y: free.y, layer: pt.layer };
      d.postX = pt.x;
      d.postY = pt.y;
      d.postLayer = pt.layer;
      if (d.cfg && !d.cfg.ranged) {
        const nz = getZoneAt(g.castle, pt.x, pt.y, pt.layer, d.zoneId);
        if (nz) d.zoneId = nz.id;
      }
      const post = g.posts.find((p) => p.id === d.postId || p.ownerId === d.id);
      if (post) {
        post.x = pt.x;
        post.y = pt.y;
        post.layer = pt.layer;
      }
      if (d.route && d.route.length && !d.repairRoute) {
        d.route = [{ x: pt.x, y: pt.y, layer: pt.layer }];
        d.routeNavVer = g.nav ? g.nav.version : 0;
      }
    }
  }

  for (const inv of g.invaders) {
    if (inv.state === 'death' || inv.remove || inv.climbing) continue;
    // (halfway up steps that lead nowhere now: he goes down with them)
    const up = inv.descending && inv.descending.dir === 'up' && !heldUp(g, inv.descending.top.x, inv.descending.top.y);
    if (inv.descending && !up) continue;
    if (up || (inv.layer === 1 && !inBreachCut(seg, inv.x, inv.y, 2) && !heldUp(g, inv.x, inv.y))) {
      Object.assign(inv, floorBelow(g, seg, inv.x, inv.y), { descending: null, stairAssaultId: null, onRampart: false, viaStair: true, mouthDone: false });
      continue;
    }
    // (the stretch the breach took: the same the wall-walk loses, so no one is left standing on air)
    if (inv.layer === 1 && inBreachCut(seg, inv.x, inv.y, 2)) {
      if (dropIntoBreach(g, inv)) continue;
      const pt = safeBreachEvacPt(g, seg, inv.x, inv.y);
      inv.x = pt.x;
      inv.y = pt.y;
      inv.layer = pt.layer;
    }
  }
}

export function damageSegment(g, segId, amount, from = null) {
  const seg = getSegment(g, segId);
  if (!seg) return;
  const cur = g.segmentHp[segId];
  if (cur <= 0) return;
  // Keywarden Fortification aura: walls and gates within his aura take reduced damage
  const gar = garrisonOf(g);
  const c = g.commander;
  let auraWallMul = 1;
  if (gar.wallDmgMul && c && !c.dead) {
    const nx = clamp(c.x, seg.x, seg.x + seg.w);
    const ny = clamp(c.y, seg.y, seg.y + seg.h);
    if (dist(c.x, c.y, nx, ny) <= (g.auraRadius || AURA_RADIUS)) auraWallMul = gar.wallDmgMul;
  }
  // timber gates take more from every blow than stone and iron (seg.dmgTakenMul)
  const next = Math.max(0, cur - amount * (seg.dmgTakenMul || 1) * auraWallMul);
  g.segmentHp[segId] = next;
  g.segDmg[segId] += cur - next;
  if (next <= 0) {
    g.breached.add(segId);
    if (g.rebuildProgress) g.rebuildProgress[segId] = 0;
    delete g.patched[segId];
    hasFallen(g, seg);
    if (g.repairBuckets) delete g.repairBuckets[`${segId}:rebuild`];
    if (g.nav) g.nav.markDirty();
    if (g.castle.whole) collapse(g, seg, from, damageSegment);
    evacuateBreachedRampart(g, seg);
    g.stats.breaches++;
    const cx = seg.x + seg.w * 0.5;
    const cy = seg.y + seg.h * 0.5;
    emitRing(g.fx, cx, cy, { r0: 8, r1: 74, life: 0.6, color: 'rgba(226,120,60,0.9)', width: 4 });
    emitBurst(g.fx, cx, cy, { count: 26, kind: 'debris', color: '#8b8678', speed: 150, life: 0.9, size: 3.4, gravity: 220 });
    emitBurst(g.fx, cx, cy, { count: 12, kind: 'smoke', color: '#6d6355', speed: 55, life: 1.4, size: 8, gravity: -14 });
    emitPopup(g.fx, cx, cy - 26, `${seg.name.toUpperCase()} BREACHED`, '#ff9a7a', 14, { priority: true });
    toast(g, `${seg.name} BREACHED!`, 'Invaders are pouring into the courtyard', '#ff8a72');
    sfxAt(g, { x: cx, y: cy }, 'breach', seg.kind === 'tower' || seg.corner ? 'tower' : 'wall');
    g.hitstop = Math.max(g.hitstop, 0.05);
    g.events.emit('breach', { seg });
    wakeTheWall(g, seg);
    // a ladder or tower falls only if it leans on the stretch of wall that came down
    for (const s of g.sieges) {
      if (!s.remove && s.state !== 'destroyed' && s.segId === segId && engineOnBreach(g, s)) destroySiege(g, s, 'fell');
    }
  }
}

export function damageKeep(g, amount, keepDef = null) {
  if (g.phase !== 'playing') return;
  const ks = keepStateOf(g, keepDef);
  if (!ks || ks.fallen) return;
  if (amount > 0) { g.keepHit = true; ks.hitT = g.time; }
  ks.hp = Math.max(0, ks.hp - amount);
  syncKeepTotals(g);
  g.redFlash = Math.min(0.6, g.redFlash + 0.2);
  const k = ks.def;
  sfxAt(g, { x: k.x + k.w * 0.5, y: k.y + k.h * 0.5 }, 'keepHit');
  emitBurst(g.fx, k.x + k.w * 0.5 + (g.rng.next() - 0.5) * k.w, k.y + k.h - 6, {
    count: 6, kind: 'debris', color: '#9a9484', speed: 80, life: 0.5, size: 2.4, gravity: 200,
  });
  if (ks.hp > 0) return;
  if (liveKeeps(g).length <= 1) {
    ks.fallen = true;
    syncKeepTotals(g);
    endMatch(g, 'defeat');
    return;
  }
  // one hold of several has fallen: it stops mustering troops and paying gold, the rest fight on
  ks.fallen = true;
  syncKeepTotals(g);
  if (g.nav) { g.nav.keepField = null; if (g.nav.keepFields) g.nav.keepFields.clear(); }
  const cx = k.x + k.w * 0.5;
  const cy = k.y + k.h * 0.5;
  emitRing(g.fx, cx, cy, { r0: 10, r1: 96, life: 0.8, color: 'rgba(226,120,60,0.9)', width: 5 });
  emitBurst(g.fx, cx, cy, { count: 34, kind: 'debris', color: '#8b8678', speed: 170, life: 1.0, size: 3.6, gravity: 220 });
  emitBurst(g.fx, cx, cy, { count: 16, kind: 'smoke', color: '#5d554b', speed: 60, life: 1.8, size: 10, gravity: -16 });
  emitPopup(g.fx, cx, k.y - 18, `${(k.shortName || k.name || 'KEEP').toUpperCase()} HAS FALLEN`, '#ff9a7a', 15, { priority: true });
  const rest = liveKeeps(g).map((x) => x.def.name).join(' & ');
  toast(g, `${(k.name || 'A HOLD').toUpperCase()} HAS FALLEN!`, `Its troops and gold are lost — hold ${rest} at all costs`, '#ff8a72');
  sfxAt(g, { x: cx, y: cy }, 'keepFallen');
  g.hitstop = Math.max(g.hitstop, 0.08);
  g.events.emit('keepFallen', { keep: k });
}
