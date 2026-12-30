// KEEP & RAMPART - what the dwarfs of the Grudge Hold do that no others do. (The Berserker's fury is
// the Savage Orks', sim/orks.js; the copter flies by sim/flight.js; a Hammer Guard's third blow
// throws its man back, sim/knock.js; the Great Cannon is at the end of this file.)
//   Tunneller      sets his powder keg at the foot of the wall and runs; shot on the way, it goes
//                  off among his friends
//   King Hargrim   writes down every dwarf killed near him: the longer the list, the harder all hit
//   Great Cannon   stops well back from the wall and breaks it from there; it needs its crew
import { SIEGE } from '../config.js';
import { dist, dirVec, perpVec, clamp } from '../utils.js';
import { emitBurst, emitRing, emitPopup } from '../particles.js';
import { sfxAt, getSegment, getInvader, getRoad } from './state.js';
import { applyDamage, damageInvader, damageSegment, fireProjectile, tickAttack, tickLocomotion, beginAttack, endAttack } from './combat.js';
import { engineAdvance, invaderNavigateTo, invaderToward, isInsideNavBounds } from './movement.js';
import { standOff } from './sieges.js';

const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';

// ------------------------------------------------------------------ powder
/** Fire, smoke and flying stones, and every defender within `r` hurt, on whatever floor he stands. */
function explode(g, x, y, r, hurt, by) {
  emitRing(g.fx, x, y, { r0: 6, r1: r, life: 0.4, color: 'rgba(255, 190, 90, 0.95)', width: 4 });
  emitBurst(g.fx, x, y, { count: 12, kind: 'debris', color: '#8b8678', speed: 140, life: 0.65, size: 2.8, gravity: 220 });
  emitBurst(g.fx, x, y - 4, { count: 10, kind: 'ember', color: '#ffb53d', speed: 120, life: 0.45, size: 2.4, gravity: 60 });
  emitBurst(g.fx, x, y - 4, { count: 8, kind: 'smoke', color: '#cfc7b4', speed: 45, life: 1, size: 6, gravity: -12 });
  const hit = (d) => { if (alive(d) && dist(x, y, d.x, d.y) <= r) applyDamage(g, { ref: d, kind: 'unit' }, hurt, by); };
  g.defenderGrid.forEachInRadius(x, y, r, hit);
  hit(g.commander);
}

/** A cannonball or a powder keg against a wall: the wall takes it, and so do the men by it. */
export function blastWall(g, p) {
  const seg = getSegment(g, p.segId);
  if (seg && !g.breached.has(seg.id)) damageSegment(g, seg.id, p.dmg);
  explode(g, p.ex, p.ey + 10, p.splash, p.hurt, p.ownerType);
  sfxAt(g, { x: p.ex, y: p.ey }, 'blast', seg && seg.kind);
}

/** At the wall with his keg still on his back: down it goes, fuse lit, and he runs. */
export function setKeg(g, u, seg, at) {
  const k = u.cfg.keg;
  const x = (u.x + at.x) / 2, y = (u.y + at.y) / 2;
  u.kegSet = true;
  endAttack(u);
  fireProjectile(g, { x, y: y + 6 }, { x, y, entity: null, kind: 'ground' }, 'keg', k.wall * g.diff.dmgMul, {
    faction: 'invader', ownerType: u.type, segId: seg.id, splash: k.r, hurt: k.dmg * g.diff.dmgMul, arc: 0, dur: k.fuse,
  });
  u.fleeT = k.fuse;
  const d = dirVec(seg.approachDir); // (straight away from the wall)
  u._fleeFrom = { x: u.x + d.x * 40, y: u.y + d.y * 40 };
  sfxAt(g, u, 'kegFuse');
}

// ------------------------------------------------------------------ the king
/** How much harder a dwarf hits for what the king has written down. */
export function grudgeMul(g, u) {
  if (u.cfg.faction !== 'dwarf') return 1;
  const king = g.invaders.find((o) => o.cfg.grudge && alive(o));
  return king ? 1 + Math.min(king.cfg.grudge.max, (king.grudges || 0) * king.cfg.grudge.each) : 1;
}

/** Hooked once per match from js/game.js. */
export function initDwarfRules(g) {
  g.events.on('engineDestroyed', () => noteGuns(g));
  g.events.on('invaderDeath', ({ inv }) => {
    const c = inv.cfg;
    if (c.faction !== 'dwarf') return;
    if (c.keg && !inv.kegSet) {
      explode(g, inv.x, inv.y, c.keg.r, c.keg.dmg * g.diff.dmgMul, inv.type);
      sfxAt(g, inv, 'blast');
      inv.kegSet = true;
      for (const o of g.invaders) if (o !== inv && alive(o) && o.layer === inv.layer && dist(o.x, o.y, inv.x, inv.y) < c.keg.r) damageInvader(g, o, c.keg.own, inv.type);
    }
    for (const k of g.invaders) {
      if (!k.cfg.grudge || !alive(k) || dist(k.x, k.y, inv.x, inv.y) > k.cfg.grudge.radius) continue;
      k.grudges = (k.grudges || 0) + 1;
      if (k.grudges % 3 === 1) emitPopup(g.fx, k.x, k.y - 78, 'WRITTEN DOWN!', '#ffcf8a', 11);
    }
  });
}

// ------------------------------------------------------------------ the great cannon
// It rolls up its road, stops well back from the wall (standOff), and shoots at it till it falls;
// then at the next. Two men serve it: with one it is slow, with none it neither rolls nor fires,
// and the nearest crewman with no cannon of his own takes it over.
const C = SIEGE.cannon;
const SEATS = [[9, 19], [-25, -10]]; // px [toward the wall, along it]: one by the muzzle, one at the trail
const AT_WORK = 30;                  // px a man may be from his place and still serve it

function crewSeat(s, i) {
  const [a, b] = SEATS[i % SEATS.length], d = dirVec(s.dir), p = perpVec(s.dir);
  return { x: s.x + d.x * a + p.x * b, y: s.y + d.y * a + p.y * b };
}

export function addCrew(s, u) {
  const taken = s.carrierIds.length ? s.crewSeats : (s.crewSeats = {});
  const i = SEATS.findIndex((_, k) => !Object.values(taken).includes(k));
  if (i < 0) return;
  taken[u.id] = i;
  u.towerId = s.id;
  s.carrierIds.push(u.id);
}

function crewOf(g, s) {
  s.carrierIds = s.carrierIds.filter((id) => {
    const u = getInvader(g, id);
    if (alive(u) && u.towerId === s.id) return true;
    delete s.crewSeats[id];
    return false;
  });
  if (s.carrierIds.length < SEATS.length && s.state !== 'parked' && g.tick % 30 === 0) {
    let best = null, bd = Infinity;
    for (const u of g.invaders) {
      if (u.type !== 'dwarf_crew' || !alive(u) || u.towerId || u.routing || u.layer !== 0) continue;
      const d = dist(u.x, u.y, s.x, s.y);
      if (d < bd) { bd = d; best = u; }
    }
    if (best) addCrew(s, best);
  }
  return s.carrierIds.map((id) => getInvader(g, id));
}

/** A crewman's turn: by his cannon, and the ramrod after each shot. */
export function serveCannon(g, u, s, dt) {
  const at = crewSeat(s, s.crewSeats[u.id] ?? 0);
  const d = dist(u.x, u.y, at.x, at.y);
  const loads = s.state === 'attack' && s.atkT > 1.3 && s.atkT < s.atkDur - 0.8 && d < AT_WORK;
  if (d > (u._atGun ? 9 : 3)) {
    u._atGun = false;
    const v = Math.max(u.speed, (s.rollSpeed || 0) * 1.3);
    if (u.attacking) endAttack(u);
    if (u.entered && d > 24) invaderNavigateTo(g, u, at.x, at.y, v, dt); else invaderToward(g, u, at.x, at.y, v, dt);
    if (isInsideNavBounds(u.x, u.y, 16)) u.entered = true;
    tickLocomotion(u, dt, true, v);
    return;
  }
  u._atGun = true;
  const to = dirVec(s.dir).x;
  if (to) u.facing = to > 0 ? 1 : -1;
  if (loads) { beginAttack(u); tickAttack(u, dt, 2); } else { if (u.attacking) endAttack(u); tickLocomotion(u, dt, false, 0); }
}

/** The wall for a cannon with none: the tower its warlord wants, or the one the other cannons are at, or the nearest on its own side first. */
export function nextWall(g, s) {
  const prey = getSegment(g, g.director.prey);
  if (prey && !g.breached.has(prey.id)) return prey;
  for (const o of g.sieges) {
    const w = o !== s && o.kind === 'cannon' && o.state !== 'destroyed' && getSegment(g, o.segId);
    if (w && !g.breached.has(w.id)) return w;
  }
  const road = getRoad(g, s.roadId);
  return g.director.pickRamTarget(road && road.side, s, true);
}

/** The cannons that stand still, for the ways round them (sim/flow.js). */
export function noteGuns(g) {
  const now = g.sieges.filter((s) => (s.kind === 'cannon' || s.kind === 'hourglass') && (s.state === 'attack' || s.state === 'parked') && !s.remove);
  const was = g.guns || [];
  if (now.length === was.length && now.every((s, i) => s === was[i])) return;
  g.guns = now;
  if (g.nav) g.nav.markDirty();
}

function aimAt(g, s, seg) {
  s.segId = seg.id;
  // (from where it stands, if that is before this wall too)
  const far = dist(s.x, s.y, seg.dockPoint.x, seg.dockPoint.y);
  if (s.state === 'attack' && s.dir === seg.approachDir && far < C.range[0] + 60) return;
  s.post = standOff(g, s, seg, C.range, C.radius * 2 + 8);
  s.state = 'approach';
  s.path = null;
  s.pathGoal = null;
  if (isInsideNavBounds(s.x, s.y, 18)) s.wpIdx = s.waypoints.length;
}

export function updateCannon(g, s, dt) {
  noteGuns(g);
  const crew = crewOf(g, s);
  let seg = getSegment(g, s.segId);
  if (!seg || g.breached.has(seg.id)) {
    seg = nextWall(g, s);
    if (!seg) { // no wall left to shoot at: its crew goes to fight
      s.state = 'parked';
      s.segId = null;
      for (const u of crew) u.towerId = null;
      return;
    }
    aimAt(g, s, seg);
  }
  if (!s.post) aimAt(g, s, seg);
  const hands = crew.filter((u) => dist(u.x, u.y, s.x, s.y) < AT_WORK * 2).length;
  if (s.state === 'approach') {
    s.rollSpeed = C.rollSpeed * (hands > 1 ? 1 : 0.6);
    if (!hands || !engineAdvance(g, s, s.post, dt)) return;
    s.state = 'attack';
    s.dir = seg.approachDir;
    s.atkT = C.shot; // (it still has to be loaded)
    s.hitFired = true;
    return;
  }
  if (!hands && s.atkT >= C.shot) return;
  s.atkDur = s.salvo > 0 ? C.shot : C.cycle * (hands > 1 ? 1 : 1.6);
  if (!tickAttack(s, dt, C.fireAt * C.shot / s.atkDur)) return;
  if (s.salvo > 0) s.salvo--;
  const d = dirVec(s.dir), along = (g.rng.next() - 0.5) * 0.7;
  const from = { x: s.x + d.x * 24, y: s.y + d.y * 24 };
  const at = d.x
    ? { x: d.x > 0 ? seg.x + 8 : seg.x + seg.w - 8, y: seg.y + seg.h * (0.5 + along) }
    : { x: seg.x + seg.w * (0.5 + along), y: d.y > 0 ? seg.y + 8 : seg.y + seg.h - 8 };
  fireProjectile(g, from, { ...at, entity: null, kind: 'ground' }, 'ball', C.segDmg * g.diff.dmgMul, {
    faction: 'invader', ownerType: 'dwarf_crew', segId: seg.id, splash: C.splash, hurt: C.dmg * g.diff.dmgMul, arc: 0.09,
  });
  sfxAt(g, s, 'cannonShot');
}
