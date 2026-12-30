// js/sim/hunt.js
// Hern's White Stag and the hunt that goes where it goes (his persona: js/groveDirectors.js).
//   It looks for the place before your walls that the fewest of your bows reach, and stands there. Till the hunt is
//   called it goes on looking, so who posts bows there sends it elsewhere. Then it stays, and they all come in there.
//   Each third of its health it loses, it runs for the quietest place at another wall, and whoever is not on a ladder
//   runs after it: with the ladders they carry, and those that nobody is on. The third time it falls.
import { HUNT, INVADERS } from '../config.js';
import { WORLD_W } from '../castles.js';
import { dist, dirVec, perpVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import { getInvader, getRoad, getSlot, setFacing, sfxAt } from './state.js';
import { invaderNavigateTo, invaderSolidAt, invaderSteer, isInsideNavBounds, isOnBattlefield } from './movement.js';
import { endAttack, tickLocomotion } from './combat.js';

const TOP = 92;  // px from the top of the map, for its antlers
const well = (u) => u && u.state !== 'death' && !u.remove;
const wallOf = (q) => q.zoneGroup || q.side;
export const stags = (g) => g.invaders.filter((u) => u.cfg.leads && well(u));
/** The stag whose hunt `u` belongs to, while it lives. */
export const leaderOf = (g, u) => { const s = u.pack ? getInvader(g, u.pack) : null; return well(s) && s.cfg.leads ? s : null; };
export const packOf = (g, stag) => g.invaders.filter((u) => u.pack === stag.id && well(u));

/** How many of your bows reach (x, y), from where they are posted. */
export function bowsAt(g, x, y) {
  let n = 0;
  for (const d of g.defenders) if (d.cfg.ranged && well(d) && dist(d.postX ?? d.x, d.postY ?? d.y, x, y) <= d.cfg.range + 8) n++;
  return n;
}

/** Every place it could stand: before each place where a ladder goes up. */
function places(g) {
  if (g._stagSpots) return g._stagSpots;
  const all = [];
  for (const q of g.castle.dockSlots) {
    if (q.inner) continue;
    const d = dirVec(q.approachDir);
    for (const back of HUNT.back) {
      const x = q.groundPt.x - d.x * back, y = Math.max(q.groundPt.y - d.y * back, Math.min(TOP, q.groundPt.y - 6));
      if (!isOnBattlefield(x, y, 30) || invaderSolidAt(g, x, y)) continue;
      all.push({ id: q.id, slot: q, wall: wallOf(q), side: q.side, dir: q.approachDir, segId: q.segmentId, x, y });
      break;
    }
  }
  return (g._stagSpots = all);
}

/** The quietest of them for `u`: none at the wall `not`, nor at another stag's. */
function quietest(g, u, not = null) {
  const others = stags(g).filter((o) => o !== u && o.lair);
  let best = null, bs = Infinity;
  for (const p of places(g)) {
    const s = bowsAt(g, p.x, p.y) + dist(u.x, u.y, p.x, p.y) / 1200 + (p.wall === not ? 1000 : 0) - (u.lair && u.lair.id === p.id ? 1.9 : 0)
      + others.reduce((a, o) => a + (o.lair.wall === p.wall ? 40 : 0) + (o.lair.id === p.id ? 400 : 0), 0);
    if (s < bs) { bs = s; best = p; }
  }
  return best;
}

/** It goes and looks for another place, till the hunt is called (`callHunt`). */
export function lookAgain(u) { u.called = false; }
/** The hunt is called: here it stays, and here they come in. */
export function callHunt(g, u) {
  if (!u.lair) u.lair = quietest(g, u);
  u.called = true; u.calledAt = g.time;
  sfxAt(g, u, 'huntCalled');
  g.events.emit('huntCalled', { stag: u, lair: u.lair });
}

export function updateStag(g, u, dt) {
  if (!u.entered) {
    const w = (getRoad(g, u.roadId) || {}).waypoints;
    invaderSteer(g, u, w[1].x - u.x, w[1].y - u.y, u.speed, dt);
    if (isInsideNavBounds(u.x, u.y, 16)) u.entered = true;
    tickLocomotion(u, dt, true, u.speed);
    return;
  }
  if (!u.called && !u.runs && g.time >= (u._lookAt || 0)) {
    u._lookAt = g.time + 1;
    const p = quietest(g, u);
    if (p && (!u.lair || p.id !== u.lair.id)) u.lair = p;
  }
  const p = u.lair;
  if (!p) return;
  const far = dist(u.x, u.y, p.x, p.y), v = u.speed * (u.runs ? HUNT.run : 1);
  if (far > (u._stands ? 52 : g.time - (u._heldT ?? -9) < 0.5 || u._held ? 30 : 8)) { // (among his own people, near it will do)
    u._stands = false;
    endAttack(u);
    if (invaderNavigateTo(g, u, p.x, p.y, v, dt)) { u._stands = true; u.runs = false; }
    tickLocomotion(u, dt, true, v);
    if (u.runs && g.tick % 5 === 0) emitBurst(g.fx, u.x, u.y - 2, { count: 2, kind: 'dust', color: g.tick % 10 ? '#ffe9a8' : '#e8dcc4', speed: 30, life: 0.8, size: 3, gravity: 30 });
    return;
  }
  u._stands = true;
  if (u.runs) { u.runs = false; g.events.emit('stagStands', { stag: u, lair: p }); }
  const d = dirVec(p.dir);
  if (d.x) setFacing(g, u, Math.sign(d.x)); else if (Math.abs(p.slot.groundPt.x - WORLD_W / 2) > 40) setFacing(g, u, p.slot.groundPt.x < WORLD_W / 2 ? 1 : -1);
  endAttack(u);
  tickLocomotion(u, dt, false, 0);
}

/** It was hit (sim/combat.js), and has lost `amount`: no blow takes more than the third it is in. True: that is all of it. */
export function woundStag(g, u, amount) {
  const third = u.maxHp / HUNT.wounds, floor = Math.max(0, Math.ceil(u.hp / third - 1e-6) - 1) * third;
  g.stats.damageDealt += Math.min(u.hp - floor, amount);
  u.hp = Math.max(floor, u.hp - amount);
  u.flash = 1;
  if (u.hp > floor) return true;
  if (floor > 0) { bolt(g, u); return true; }
  if (u.cfg.ridden) dismount(g, u);
  return false; // (dead: as anybody else)
}

/** Wounded: to another wall, and the hunt after it. */
function bolt(g, u) {
  const from = u.lair;
  u.lair = quietest(g, u, from ? from.wall : null) || from;
  u.runs = true; u._stands = false;
  emitPopup(g.fx, u.x, u.y - 74, 'IT RUNS', '#fff6dc', 14, { priority: true });
  emitBurst(g.fx, u.x, u.y - 30, { count: 14, kind: 'dust', color: '#ebb63a', speed: 90, life: 0.9, size: 3.4, gravity: 60 });
  sfxAt(g, u, 'stagRuns');
  let k = 0;
  for (const o of packOf(g, u)) if (o !== u && mayRun(g, o)) runAfter(g, o, u, k++);
  for (const s of g.sieges) if (s.pack === u.id && s.state === 'docked') takeDown(g, s, u);
  g.events.emit('stagRuns', { stag: u, from, lair: u.lair });
}
/** Whoever is outside, on the ground, and has nothing in his hands. */
const mayRun = (g, o) => o.layer === 0 && !o.climbing && !o.inCourt && !o.descending && !o.carrying && !o._fall && !(o.climbT > 0 && o.ladderId);

/** `u` goes where the stag is; the k-th of them to his own place there. */
function runAfter(g, u, stag, k) {
  const p = stag.lair, d = dirVec(p.dir), q = perpVec(p.dir);
  endAttack(u);
  u.ladderId = null; u.waitClimb = false; u.hackWait = false; u._inCrowd = null; u._navPath = null; u._meleeTargetId = null; u.ascentId = null; u._ascentAt = -9;
  u.segId = p.segId;
  for (const s of [1, 0.6, 0.3, 0]) {
    const a = ((k % 9) - 4) * 16 * s, b = (u.role === 'archer' ? -14 : 26) - (k / 9 | 0) * 14, x = p.x + d.x * b + q.x * a, y = p.y + d.y * b + q.y * a;
    if (s && (!isOnBattlefield(x, y, 12) || invaderSolidAt(g, x, y))) continue;
    u.trail = { x: s ? x : p.x, y: s ? y : p.y, until: g.time + HUNT.follow };
    break;
  }
  if (u.role === 'archer') { u.holdX = u.trail.x; u.holdY = u.trail.y; u._chaseFails = 0; }
}
/** On his way after it; true while he is. */
export function followStag(g, u, dt) {
  const t = u.trail;
  if (u.layer !== 0 || u.inCourt || g.time > t.until || dist(u.x, u.y, t.x, t.y) < 44) { u.trail = null; u.seekCd = 0; return false; }
  u.dbg = 'hunt-run';
  endAttack(u);
  const v = u.speed * 1.2;
  invaderNavigateTo(g, u, t.x, t.y, v, dt);
  tickLocomotion(u, dt, true, v);
  return true;
}

/** One of his: he hunts where that stag is. */
export function joinHunt(g, u, stag) {
  if (!well(stag) || !stag.lair) return;
  if (!u.pack && u.type !== 'grove_birch') u.speed *= HUNT.pace;
  u.pack = stag.id;
  const r = getRoad(g, u.roadId), k = stag.hunters = (stag.hunters || 0) + 1;
  if (u.role === 'archer' || (r && r.side !== stag.lair.side)) runAfter(g, u, stag, k % 27);
  else u.segId = stag.lair.segId;
}

/** The free place for a ladder nearest to where the stag stands. */
function ladderPlace(g, s, stag) {
  let best = null, bd = Infinity;
  for (const q of g.director.freeSlots(['ladder'])) {
    const d = q.inner ? Infinity : dist(q.groundPt.x, q.groundPt.y, stag.lair.x, stag.lair.y) + (wallOf(q) === stag.lair.wall ? 0 : 300);
    if (d < bd) { bd = d; best = q; }
  }
  const now = s.slotId && getSlot(g, s.slotId);
  return now && dist(now.groundPt.x, now.groundPt.y, stag.lair.x, stag.lair.y) + (wallOf(now) === stag.lair.wall ? 0 : 300) <= bd ? now : best;
}
/** A ladder on its way goes for the wall the stag is at. */
export function aimLadder(g, s, stag) {
  if (!s.pack) { s.rollSpeed *= HUNT.pace; s.climbDur = HUNT.climb; }
  s.pack = stag.id; s.packAt = stag.lair.id;
  const q = ladderPlace(g, s, stag);
  if (!q || q.id === s.slotId) return;
  s.slotId = q.id; s.segId = q.segmentId; s.inward = !!q.inner;
  s.groundX = q.groundPt.x; s.groundY = q.groundPt.y; s.rampartX = q.rampartPt.x; s.rampartY = q.rampartPt.y;
  s.path = null; s.lined = null; s.wpIdx = s.waypoints ? s.waypoints.length : 0;
}
/** Nobody on it: two of those who run take it along. */
function takeDown(g, s, stag) {
  if (s.climberIds.some((id) => { const c = getInvader(g, id); return well(c) && c.climbT > 0; })) return;
  const two = packOf(g, stag).filter((o) => o.trail && o.type === 'grove_guard' && dist(o.x, o.y, s.foot.x, s.foot.y) < 130)
    .sort((a, b) => dist(a.x, a.y, s.foot.x, s.foot.y) - dist(b.x, b.y, s.foot.x, s.foot.y)).slice(0, 2);
  if (two.length < 2) return;
  const mul = HUNT.holds;
  for (const id of s.climberIds) { const c = getInvader(g, id); if (c) { c.climbing = false; c.ladderId = null; } }
  Object.assign(s, { state: 'approach', maxHp: Math.round(s.maxHp / mul), hp: Math.min(s.maxHp / mul, s.hp / mul), x: s.foot.x, y: s.foot.y, foot: null, ax: undefined, ay: undefined, trail: [], line: [], climberIds: [], carrierIds: two.map((o) => o.id), entered: true });
  two.forEach((o, i) => { o.trail = null; o.ladderId = s.id; o.carrying = true; o.carrySeat = i; o.waitClimb = false; o._carryLagT = o._carryTrailT = 0; });
}
/** Once a step: ladders that their stag has left, or that have just come in. */
export function leadLadders(g) {
  for (const s of g.sieges) {
    if (s.kind !== 'ladder' || s.state !== 'approach') continue;
    let stag = s.pack ? getInvader(g, s.pack) : null;
    if (s.pack && !well(stag)) continue;
    if (!stag) { const w = getSlot(g, s.slotId), all = stags(g).filter((o) => o.lair); stag = all.length ? all.reduce((a, b) => (off(w, b) < off(w, a) ? b : a)) : null; }
    if (stag && stag.lair && s.packAt !== stag.lair.id) {
      aimLadder(g, s, stag);
      for (const id of s.carrierIds) { const c = getInvader(g, id); if (c) c.pack = stag.id; }
    }
  }
}
const off = (w, o) => (w ? dist(w.groundPt.x, w.groundPt.y, o.lair.x, o.lair.y) : 0);

/** The rider gets off: his stag falls, or goes on without him. */
export function dismount(g, u) {
  const h = g.spawnInvader('grove_hern', u.roadId, 'assault');
  u.type = 'grove_stag'; u.cfg = INVADERS.grove_stag;
  if (!h) return;
  Object.assign(h, { x: u.x + 16 * u.facing, y: u.y + 6, _x0: u.x, _y0: u.y, entered: true, segId: u.lair ? u.lair.segId : h.segId, facing: u.facing });
  if (invaderSolidAt(g, h.x, h.y)) { h.x = u.x; h.y = u.y; }
  g.events.emit('hernOnFoot', { hern: h, stag: u });
}
