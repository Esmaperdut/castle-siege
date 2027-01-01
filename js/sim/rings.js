// KEEP & RAMPART - the Walking Wood in the player's service (numbers: js/garrisons.js). They start weak, and grow.
//
// RINGS       near the Keeper of Rings a soldier grows: a golden leaf every so often, three at most, kept until he falls. Each is
//             more health and a harder blow. Only while the siege clock runs: once the last wave is out, nothing more grows.
// HEDGE       what a Gardener closes is a hedge until it is stone again, and mends itself (g.patched[id].hedge).
// FOX         stands in the yard. It goes round whoever is fighting to those behind them, the bowmen first, and hits harder
//             whoever has his mind on somebody else.
// OWL         waits on the Keep's roof. Whoever has got into the castle, it comes down upon, once: that kills anybody who is not
//             big. Then it goes back and sleeps. It never leaves the castle, and there are as many as the roof has room for.
// BIRCH       stands in the yard, and when a wall is down, in the gap, like a gate: its roots hold whoever comes into it, and the
//             Gardeners close the gap behind it. When it falls, it falls to the side where more of them are.
import { getZoneAt, getZoneById, isPointInZone, isOnCourtyardFloor } from '../castles.js';
import { WORLD_SPEED, bodyRadius, garrisonOf, worthOf } from '../config.js';
import { clamp, dist } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import { getInvader, getSegment, setFacing, sfxAt } from './state.js';
import { beginAttack, damageInvader, endAttack, holdOf, tickAttack, tickLocomotion } from './combat.js';
import { isReachableGroundInvader } from './movement.js';
import { findDefenderPath } from './nav.js';
import { UNIT_TYPES } from '../unitArt.js';
import { defenderStrike, madeWhole, marchDefender } from './defenders.js';
import { inGap } from './holdGap.js';
import { grip } from './tomb.js';

const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';
const LOOK = 0.4; // s between two looks round

// ------------------------------------------------------------------ rings
/** How far the next leaf of `d` is, 0..1. */
export const budOf = (g, d) => clamp((d.ringT || 0) / (garrisonOf(g).rings.every * WORLD_SPEED), 0, 1);
export function tickRings(g, dt) {
  const R = garrisonOf(g).rings;
  if (!R) return;
  for (const id in g.patched) if (g.patched[id].hedge) mendHedge(g, id, dt);
  if (!(g.timeLeft > 0)) return;
  for (const d of g.defenders) {
    if (!d.buffed || !alive(d) || (d.rings || 0) >= R.most) continue;
    d.ringT = (d.ringT || 0) + dt * (d.cfg.quick || 1);
    if (d.ringT < R.every * WORLD_SPEED) continue;
    d.ringT = 0;
    d.rings = (d.rings || 0) + 1;
    d.ringAt = g.time;
    const more = d.cfg.hp * R.health;
    d.maxHp += more; d.hp += more;
    d.might = 1 + R.might * d.rings;
    g.stats.rings = (g.stats.rings || 0) + 1;
    sfxAt(g, d, 'leafGrows');
  }
}

// ------------------------------------------------------------------ the hedge
function mendHedge(g, id, dt) {
  const seg = getSegment(g, id);
  if (!seg || g.breached.has(id)) return;
  g.segmentHp[id] = Math.min(seg.maxHp, g.segmentHp[id] + g.patched[id].hedge * seg.maxHp * dt);
  if (g.segmentHp[id] >= seg.maxHp) madeWhole(g, seg);
}

/** Is `u` in a gap with an Old Birch in it, or at its mouth? He is the Birch's then: no use in anybody of the yard walking at him. */
export function birchHas(g, u) {
  for (const d of g.defenders) if (d.gate && d.gate.on && alive(d) && inGap(getSegment(g, d.gate.id), u.x, u.y, 4)) return true;
  return false;
}

// ------------------------------------------------------------------ the fox
const busyElsewhere = (d, u) => u._meleeTargetId !== d.id;
/** How much harder its blow lands on `u`: whoever is looking at somebody else. */
export const flankMul = (d, u) => (d.cfg.flanks && busyElsewhere(d, u) ? d.cfg.flanks : 1);
/** Picks its prey in the yard, in place of the place in the line others are given. False: nobody there for it, or it cannot get on. */
export function goesRound(g, d) {
  if (d.layer !== 0 || !(g.insideCount > 0) || g.time < (d._lineT || 0)) return false;
  if (d._held && g.time - (d._heldT || 0) > 1) { d._lineT = g.time + 5; return false; } // (no way round: for a while it stands in the line like the rest)
  const yard = getZoneById(g.castle, d.zoneId);
  let best = null, bs = Infinity;
  for (const u of g.invaders) {
    if (!alive(u) || u.layer !== 0 || u.insideTower || !isReachableGroundInvader(g, u.x, u.y) || !isOnCourtyardFloor(g.castle, u.x, u.y, 8) || (yard && !isPointInZone(g.castle, yard, u.x, u.y, 4)) || birchHas(g, u)) continue;
    let s = dist(d.x, d.y, u.x, u.y) - (u.role === 'archer' ? 300 : 0) - (u.attacking && busyElsewhere(d, u) ? 90 : 0) - (d.zoneTarget && d.zoneTarget.ref === u ? 80 : 0);
    for (const o of g.defenders) if (o !== d && o.cfg.flanks && o.zoneTarget && o.zoneTarget.ref === u && alive(o)) s += 120;
    if (s < bs) { bs = s; best = u; }
  }
  if (!best) return false;
  const key = `u:${best.id}`;
  d._guard = null; d._front = null;
  d.zoneTargetKey = key;
  d.zoneTarget = { key, ref: best, kind: 'unit', x: best.x, y: best.y, isSiege: false, uncovered: false };
  return true;
}

// ------------------------------------------------------------------ the owl
const AIR = 2, SEAT_W = 44, SEAT_H = 41; // px of roof for each owl
/** The places on the Keep's roof where an owl can sit: as many as its size has room for. */
export function roofSeats(castle) {
  const K = castle.keep, cols = 1 + Math.floor(K.w / SEAT_W), rows = Math.max(1, Math.floor(K.h / SEAT_H)), out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: K.x + 2 + (K.w - 4) * c / (cols - 1), y: K.y + 3 + (rows > 1 ? r / (rows - 1) * (K.h * 0.7 - 3) : 0) }); // (the eaves are at 0.7 of it)
  return out.sort((a, b) => hidesFlag(K, a) - hidesFlag(K, b));
}
const hidesFlag = (K, s) => +(Math.abs(s.x - K.bannerX) < 14 && s.y > K.bannerY); // (that place is the last to be taken)
const owls = (g) => g.defenders.filter((o) => o.cfg.fly?.roosts && alive(o));
/** The first seat nobody has, or null: the roof is full. */
export function freeSeat(g) {
  const taken = new Set(owls(g).map((o) => o.seat)), all = roofSeats(g.castle), i = all.findIndex((_, k) => !taken.has(k));
  return i < 0 ? null : { ...all[i], i };
}
/** Does one blow of it do for `u`? Everybody who is not big (they begin at 340, the rest end at 230). */
const falls = (g, d, u) => u.maxHp <= d.cfg.dmg * g.diff.hpMul;
/** Is he inside the castle, on his feet in a yard or up on the walls? */
const gotIn = (g, u) => alive(u) && u.entered && !u.insideTower && !u.climbing && (u.layer === 1 || (u.layer === 0 && isOnCourtyardFloor(g.castle, u.x, u.y, 4)));
/** Whom it goes for: in the yards, or else on the part of the walls where most of them are. The best it can kill. */
function prey(g, d) {
  const taken = new Set(owls(g).map((o) => o._prey)), yard = [], walls = new Map();
  for (const u of g.invaders) {
    if (taken.has(u.id) || !gotIn(g, u)) continue;
    if (u.layer === 0) yard.push(u);
    else { const z = getZoneAt(g.castle, u.x, u.y, 1)?.id; walls.set(z, [...(walls.get(z) || []), u]); }
  }
  const from = yard.length ? yard : [...walls.values()].reduce((a, b) => (b.length > a.length ? b : a), []);
  const worth = (u) => (falls(g, d, u) ? 1000 : 0) + worthOf(u) * 100 - dist(d.x, d.y, u.x, u.y) * 0.1;
  return from.length ? from.reduce((a, b) => (worth(b) > worth(a) ? b : a)) : null;
}
/** An Owl Rider's whole turn. d.owl: 'waits' on its seat, 'goes', 'strikes', 'returns', 'sleeps'; d.owlT: s of it. */
export function tickOwl(g, d, dt) {
  const fly = d.cfg.fly, a = d.air || (d.air = { h: 0 }), seat = roofSeats(g.castle)[d.seat], is = (s) => { d.owl = s; d.owlT = 0; };
  if (!d.owl) { is('returns'); sfxAt(g, d, 'takeWing', 'grove_owl'); }
  d.owlT += dt; d.attacking = false; d.targetId = null;
  const fliesTo = (x, y, h) => {
    const l = dist(d.x, d.y, x, y), v = Math.min(l, fly.speed * dt);
    if (l > 0.01) { d.x += (x - d.x) / l * v; d.y += (y - d.y) / l * v; }
    if (Math.abs(x - d.x) > 4) setFacing(g, d, x < d.x ? -1 : 1);
    a.h += (Math.min(h, l * 1.1 + (h === fly.high ? h : 0)) - a.h) * Math.min(1, dt * 7);
    d.state = 'walk'; d.speed = fly.speed;
    return l <= v + 0.01;
  };
  if (d.owl === 'goes') {
    let u = getInvader(g, d._prey);
    if (!u || !gotIn(g, u)) { d._prey = null; u = prey(g, d); d._prey = u ? u.id : null; if (!u) { is('returns'); return; } }
    if (!fliesTo(u.x, u.y - 1, dist(d.x, d.y, u.x, u.y) < 70 ? 0 : fly.high)) return;
    is('strikes'); d._prey = null;
    emitBurst(g.fx, u.x, u.y - 14, { count: 10, kind: 'spark', color: '#fff3c4', speed: 120, life: 0.35, size: 3 });
    emitBurst(g.fx, u.x, u.y - 18, { count: 5, kind: 'dust', color: '#a98a68', speed: 60, life: 0.8, size: 3.4, gravity: 26 });
    sfxAt(g, d, 'owlStrikes');
    damageInvader(g, u, falls(g, d, u) ? 1e4 : d.cfg.great * (d.might || 1), d.type, !!d.buffed);
  } else if (d.owl === 'strikes') { if (d.owlT > 0.16) is('returns'); }
  else if (d.owl === 'returns') { if (fliesTo(seat.x, seat.y, dist(d.x, d.y, seat.x, seat.y) < 60 ? 0 : fly.high)) { d.x = seat.x; d.y = seat.y; a.h = 0; is('sleeps'); } }
  else {
    d.state = 'idle';
    if (d.owl === 'sleeps' && d.owlT < owlSleep(d)) return;
    if (d.owl === 'sleeps') is('waits');
    if ((g.tick + d.seat) % 6) return; // (it looks round ten times a second)
    const u = prey(g, d);
    if (u) { d._prey = u.id; is('goes'); sfxAt(g, d, 'takeWing', 'grove_owl'); }
  }
}
/** s it sleeps after a blow: each golden leaf makes it shorter. */
export const owlSleep = (d) => d.cfg.fly.sleep * WORLD_SPEED / (1 + 0.2 * (d.rings || 0));

// ------------------------------------------------------------------ the birch
const ROOTS = 0.35;  // s they still hold one who has come out from between them
const STEP_ON = 3;   // px from where it means to stand
/** Where one stands in the gap `seg` leaves: in the thick of the wall. */
const midGap = (seg) => {
  const e = seg.entryPoint, q = seg.dockPoint;
  if (!seg.corner && !seg.takes?.tower) return { x: (e.x + q.x) / 2, y: (e.y + q.y) / 2 };
  return { x: e.x + (seg.x + seg.w / 2 - e.x) * 0.65, y: e.y + (seg.y + seg.h / 2 - e.y) * 0.65 }; // (where a tower stood: on the side of the yard)
};
/** A birch of yours stands in that gap. */
export const gated = (g, seg) => !!garrisonOf(g).rings && g.defenders.some((d) => d.gate && d.gate.in && d.gate.id === seg.id && alive(d));
/** ... and is asked to step out of it: the last of the hedge is about to close. */
export function askOut(g, seg) {
  let any = false;
  for (const d of g.defenders) if (d.gate && !d.gate.dead && d.gate.id === seg.id && alive(d) && inGap(seg, d.x, d.y, 4)) { d.gate.outT = g.time; any = true; }
  return any;
}
function gapFor(g, d) {
  const yard = getZoneById(g.castle, d.zoneId);
  let best = null, bd = Infinity;
  for (const s of g.castle.segments) {
    if (s.inner || !g.breached.has(s.id) || (yard && !isPointInZone(g.castle, yard, s.entryPoint.x, s.entryPoint.y, 8))) continue;
    if (g.defenders.some((o) => o !== d && o.gate && o.gate.id === s.id && alive(o))) continue;
    const q = dist(d.x, d.y, s.entryPoint.x, s.entryPoint.y) - (d.gate && d.gate.id === s.id ? 200 : 0);
    if (q < bd) { bd = q; best = s; }
  }
  return best;
}
function stepTo(g, d, p, dt) {
  const l = dist(d.x, d.y, p.x, p.y);
  if (l <= STEP_ON) return true;
  const v = Math.min(l, d.cfg.marchSpeed * dt);
  d.x += (p.x - d.x) / l * v; d.y += (p.y - d.y) / l * v;
  if (Math.abs(p.x - d.x) > 4) setFacing(g, d, p.x < d.x ? -1 : 1);
  endAttack(d);
  tickLocomotion(d, dt, true, d.cfg.marchSpeed);
  return false;
}
/** Whoever is within its reach, the nearest first. */
export function inReach(g, d) {
  let best = null, bd = Infinity;
  g.invaderGrid.forEachInRadius(d.x, d.y, d.cfg.range + 20, (u) => {
    if (!alive(u) || u.layer !== 0 || u.insideTower || u.climbing) return;
    const q = dist(d.x, d.y, u.x, u.y) - bodyRadius(u);
    if (q <= d.cfg.range + holdOf(d) && q < bd) { bd = q; best = u; }
  });
  return best;
}
/** One tick of an Old Birch. True: a gap has all its attention. */
export function tickBirch(g, d, dt) {
  if (d.layer !== 0) return false;
  let t = d.gate, seg = t && getSegment(g, t.id);
  if (!t || !g.breached.has(t.id) || g.time >= (d._lookT || 0)) {
    d._lookT = g.time + LOOK;
    if (t && t.in && g.breached.has(t.id)) { /* it stays where it stands */ } else {
      const was = seg;
      seg = gapFor(g, d);
      if (seg && (!t || t.id !== seg.id)) { t = d.gate = { id: seg.id, in: false, on: false, outT: -9 }; d.route = []; d.zoneTarget = null; d.zoneTargetKey = null; }
      if (!seg) {
        if (!t) return false;
        // shut: out of what is left of the gap, and home
        if (!isOnCourtyardFloor(g.castle, d.x, d.y, 8) && !stepTo(g, d, was.entryPoint, dt)) return true;
        d.gate = null; endAttack(d);
        return false;
      }
    }
  }
  const e = seg.entryPoint, foe = inReach(g, d), out = g.time - t.outT < 2.5; // (till the next blow of the hammer)
  if (out) { t.in = false; t.best = undefined; if (stepTo(g, d, e, dt)) { endAttack(d); tickLocomotion(d, dt, false, 0); } return true; }
  if (!t.on && (dist(d.x, d.y, e.x, e.y) < 24 || inGap(seg, d.x, d.y, 6))) t.on = true; // (from here on straight over the rubble)
  if (!t.on) { // across the yard (it stops for whoever is in its way)
    if (foe) return strike(g, d, foe, dt);
    if (!d.route.length || d.routeNavVer !== g.nav.version) { d.route = findDefenderPath(g, d.x, d.y, 0, e.x, e.y, 0); d.routeNavVer = g.nav.version; }
    marchDefender(g, d, dt);
    return true;
  }
  if (d.route.length) d.route = [];
  if (!t.in) {
    const m = midGap(seg), far = dist(d.x, d.y, m.x, m.y);
    if (!(far > t.best - 4)) { t.best = far; t.bestT = g.time; }
    if (foe && g.time - t.bestT > 0.5) return strike(g, d, foe, dt); // (they stand in its way: first through them)
    if (!stepTo(g, d, m, dt)) return true;
    t.in = true; t.best = undefined;
    emitBurst(g.fx, d.x, d.y, { count: 14, kind: 'dust', color: '#a98a4e', speed: 90, life: 0.7, size: 4, gravity: 40 });
    emitPopup(g.fx, d.x, d.y - 104, 'NOBODY PASSES', '#ffe391', 12);
    sfxAt(g, d, 'rootsDown');
  }
  // (they come up to it, and there they stay; and so does whoever is level with it, however wide the gap)
  const nx = e.x - d.x, ny = e.y - d.y, n = Math.hypot(nx, ny) || 1;
  g.invaderGrid.forEachInRadius(d.x, d.y, 110, (u) => {
    if (!alive(u) || u.layer !== 0 || !inGap(seg, u.x, u.y, 4)) return;
    if (dist(u.x, u.y, d.x, d.y) < bodyRadius(d) + bodyRadius(u) + 6 || ((u.x - d.x) * nx + (u.y - d.y) * ny) / n > -6) grip(g, u, ROOTS);
  });
  if (foe) return strike(g, d, foe, dt);
  endAttack(d);
  tickLocomotion(d, dt, false, 0);
  return true;
}
export function strike(g, d, u, dt) {
  if (Math.abs(u.x - d.x) > 2) setFacing(g, d, u.x < d.x ? -1 : 1);
  d.targetId = u.id;
  beginAttack(d);
  if (tickAttack(d, dt, UNIT_TYPES[d.type].hitPhase)) defenderStrike(g, d, { ref: u, kind: 'unit', x: u.x, y: u.y }, d.cfg.range + 10);
  return true;
}
/** Slain: it falls backwards (js/groveArt.js), so its back is turned to the side where more of them are. */
export function turnToFall(g, d) {
  const tp = d.cfg.topple;
  let n = 0;
  for (const u of g.invaders) if (alive(u) && u.layer === 0 && Math.abs(u.x - d.x) <= tp.len && Math.abs(u.y - d.y) <= tp.width) n += Math.sign(u.x - d.x);
  d.facing = n > 0 ? -1 : n < 0 ? 1 : d.facing || 1;
}
