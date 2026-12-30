// js/sim/woods.js
// Old Yew's walking woods (his persona: js/groveDirectors.js). A wood is an engine (SIEGE.wood) with an army in it
// (s.inside, a list of types) that nobody sees till it comes out.
//   It walks to a place at your walls, but only while your Commander is not on the wall it is coming to: with him
//   up there it stands still, and is only trees. (From the yard he sees none of them.)
//   At the wall it takes root: roots grow up it, which are ladders like any other (as the Mother Root's: sim/grove.js),
//   and those inside go up them. It is as strong as many are in it; felled, they stand where it stood.
import { INVADERS, SIEGE, WORLD_SPEED } from '../config.js';
import { WORLD_W, WORLD_H, getZoneAt } from '../castles.js';
import { clamp, dist, dirVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import { nid, sfxAt, getSlot, getSegment, getSiege, registerSiege, engineOnBreach } from './state.js';
import { invaderSolidAt, isOnBattlefield } from './movement.js';
import { findEnginePath, engineWalks } from './nav.js';
import { hookLadder } from './sieges.js';
import { lineAt, spawnInvader } from './invaders.js';
import { makeFreeRoads } from './freeRoads.js';
import { destroySiege, endAttack } from './combat.js';

const C = SIEGE.wood;
const WALK = C.walk * WORLD_SPEED, STAYS = C.stays * WORLD_SPEED; // s of its way to the wall; s it stays there once it is empty
const COMES = 46;                 // px/s until all of it is on the map
const BEFORE = 40;                // px before the wall's foot that it stops
const APART = 112;                // px between two of them, if there is room
const WAY = 290;                  // px of way it would like to have
const EDGE = { x: 74, top: 86, low: 16 }; // px from the map's edges at which all of it is seen

/** The wall your Commander is on and looks out from ('N', 'E', ...), or null. */
export function gaze(g) {
  const c = g.commander;
  if (c.dead || c.layer !== 1) return null;
  const z = getZoneAt(g.castle, c.x, c.y, 1, c.zoneId);
  return (z && z.side) || null;
}
export const watched = (g, s) => !!s.watch && s.watch === gaze(g);
export const woods = (g) => g.sieges.filter((s) => s.kind === 'wood' && s.state !== 'destroyed' && !s.remove);
/** How many are still in them. */
export const hidden = (g) => woods(g).reduce((n, s) => n + s.inside.length, 0);

/** The place it goes for: on `side` if one was asked for, where he does not look, and away from the others. */
function placeFor(g, side) {
  const all = woods(g), eye = gaze(g);
  let best = null, bs = Infinity;
  for (const q of g.director.freeSlots(['tower', 'ladder'])) {
    if (q.inner) continue;
    const w = q.zoneGroup || q.side;
    let s = g.rng.next() * 160 + (side && q.side !== side ? 900 : 0) + (w === eye ? 350 : 0);
    for (const o of all) { if (o.watch === w) s += 220; if (dist(o.goal.x, o.goal.y, q.groundPt.x, q.groundPt.y) < APART) s += 500; }
    if (s < bs) { bs = s; best = q; }
  }
  return best;
}

/** One more of them, with these inside; null if there is no wall left for it. */
export function plantWood(g, inside, side = null) {
  const q = placeFor(g, side);
  const seg = q ? getSegment(g, q.segmentId) : g.castle.segments.filter((o) => !o.inner && g.breached.has(o.id)).sort((a, b) => (a.side === side ? 0 : 1) - (b.side === side ? 0 : 1))[0];
  if (!seg) return null;
  const d = dirVec(q ? q.approachDir : seg.approachDir), at = q ? q.groundPt : seg.dockPoint;
  const goal = { x: at.x - d.x * BEFORE, y: Math.max(at.y - d.y * BEFORE * 0.7, Math.min(at.y - 4, EDGE.top)) }; // (at the top of the map it stands nearer, or half of it is off it)
  // (it comes from before that wall if there is WAY to walk there, or else round the corner)
  const far = engineWalks(g, goal), on = q ? q.side : seg.side;
  const road = makeFreeRoads(g).reduce((a, r) => { const p = r.waypoints[1], l = far(p) - WAY, s = (l < 0 ? -2 * l : l) + (r.side === on ? 0 : 60) + g.rng.next() * 60; return !a || s < a.s ? { r, s } : a; }, null).r;
  const hp = Math.round(C.each * inside.length * g.diff.hpMul), p = road.waypoints[1];
  const s = {
    id: nid(g), kind: 'wood', faction: g.faction, roadId: road.id, segId: seg.id, slotId: q ? q.id : null, watch: (q && q.zoneGroup) || seg.side,
    inside: inside.slice(), goal, x: road.spawnPt.x, y: road.spawnPt.y, dir: q ? q.approachDir : seg.approachDir,
    way: [p, ...(findEnginePath(g, p.x, p.y, goal.x, goal.y) || []), goal], pace: 0,
    hp, maxHp: hp, bounty: C.bounty, state: 'approach', entered: false, walks: false, roots: [], emptyT: 0,
    phase: 0, atkT: 0, atkDur: 1, hitFired: false, flash: 0, wreckT: 0, remove: false, rollSpeed: 0,
    carrierIds: [], climberIds: [], squadQueue: [], squadLeft: 0, bridgeT: 0, unloadT: 0,
  };
  registerSiege(g, s);
  g.events.emit('woodComes', { s });
  return s;
}

const allSeen = (s) => s.y > Math.min(EDGE.top, s.goal.y - 10) && s.y < WORLD_H - EDGE.low && s.x > EDGE.x && s.x < WORLD_W - EDGE.x;

export function updateWood(g, s, dt) {
  if (g.routing) { s.inside.length = 0; for (const id of s.roots) cutDown(g, id); fade(g, s); return; } // (they slip away in it)
  if (s.state === 'approach') {
    if (!s.entered && (allSeen(s) || !s.way.length)) { // (from here on he can hold it)
      s.entered = true;
      s.pace = clamp(s.way.reduce((a, p, i) => a + dist(p.x, p.y, i ? s.way[i - 1].x : s.x, i ? s.way[i - 1].y : s.y), 0) / WALK, 5, 26);
    }
    s.walks = !s.entered || !watched(g, s);
    if (!s.walks) return;
    let left = (s.entered ? s.pace : COMES) * dt;
    while (left > 0 && s.way.length) {
      const p = s.way[0], l = dist(s.x, s.y, p.x, p.y);
      if (l <= left) { s.x = p.x; s.y = p.y; s.way.shift(); left -= l; } else { s.x += (p.x - s.x) / l * left; s.y += (p.y - s.y) / l * left; left = 0; }
    }
    if (s.entered && g.tick % 14 === 0) emitBurst(g.fx, s.x + (g.rng.next() - 0.5) * 70, s.y + 4, { count: 2, kind: 'dust', color: '#a07e58', speed: 34, life: 0.6, size: 3.4, gravity: 30 });
    if (s.entered && g.tick % 90 === s.id % 90) sfxAt(g, s, 'woodWalks');
    if (!s.way.length) takeRoot(g, s);
    return;
  }
  // at the wall
  const up = s.roots.map((id) => getSiege(g, id)).filter((r) => r && !r.remove && r.state !== 'destroyed');
  for (const r of up) if (engineOnBreach(g, r)) destroySiege(g, r, 'fell');
  const live = up.filter((r) => r.state === 'docked');
  if (!live.length) { // cut, or the wall has gone: whoever is still in it stands at its foot
    if (s.inside.length && !g.breached.has(s.segId)) emitPopup(g.fx, s.x, s.y - 70, 'ROOTS CUT', '#ffe484', 13, { priority: true });
    spill(g, s); fade(g, s);
    return;
  }
  // (those who don't climb step out beside it: a fox, or one of the trees)
  const low = s.inside.findIndex((t) => INVADERS[t].noClimb);
  if (low >= 0 && live[0].dockT > 0.7) comeOut(g, s, s.inside.splice(low, 1)[0], s.x + (g.rng.next() - 0.5) * 60, s.y + (g.rng.next() - 0.5) * 20);
  for (const r of live) {
    if (!s.inside.length) break;
    if (r.dockT < 0.7 || lineAt(g, r).length > 1) continue;
    const u = comeOut(g, s, s.inside.shift(), r.foot.x + (s.x - r.foot.x) * 0.45, r.foot.y + (s.y - r.foot.y) * 0.45);
    if (!u) continue;
    u.ladderId = r.id; u.waitClimb = true;
    (r.line ??= []).push(u.id);
  }
  if (s.inside.length || live.some((r) => r.climberIds.length || lineAt(g, r).length)) s.emptyT = 0;
  else if ((s.emptyT += dt) > STAYS) { for (const r of live) dropRoot(r); fade(g, s); }
}

/** It has come to the wall: roots up it, or straight in where the wall has gone. */
function takeRoot(g, s) {
  const q = s.slotId && getSlot(g, s.slotId);
  if (!q || g.breached.has(q.segmentId)) { spill(g, s); fade(g, s); return; }
  s.state = 'attack'; s.walks = false;
  const at = (g.castle.ladderSpots || []).filter((o) => o.parentId === q.id), hp = Math.round(C.rootHp * g.diff.hpMul);
  for (const o of at.length ? at : [q]) {
    const r = {
      id: nid(g), kind: 'ladder', root: s.id, segId: o.segmentId || q.segmentId, slotId: o.id, roadId: s.roadId, faction: g.faction, bounty: C.rootBounty,
      capacity: C.capacity, climbDur: C.climb, dir: q.approachDir, x: o.groundPt.x, y: o.groundPt.y, groundX: o.groundPt.x, groundY: o.groundPt.y,
      hp, maxHp: hp, state: 'approach', phase: 0, atkT: 0, atkDur: 1, hitFired: false, flash: 0, wreckT: 0, remove: false, entered: true,
      carrierIds: [], climberIds: [], squadQueue: [], squadLeft: 0, bridgeT: 0, unloadT: 0, rollSpeed: 0,
    };
    hookLadder(g, r, o, 1);
    registerSiege(g, r);
    s.roots.push(r.id);
  }
  sfxAt(g, s, 'rootClimbs');
  g.events.emit('woodRooted', { s, side: q.side });
}

/** A root that nobody is on any more withers; that is worth nothing to anybody. */
function dropRoot(r) { r.state = 'destroyed'; r.hp = 0; r.wreckT = 0; }
function cutDown(g, id) { const r = getSiege(g, id); if (r && !r.remove && r.state !== 'destroyed') destroySiege(g, r, 'fell'); }

/** One of those in it steps out at (x, y). */
function comeOut(g, s, type, x, y) {
  const u = spawnInvader(g, type, s.roadId, type === 'grove_archer' ? 'archer' : 'assault');
  if (!u) return null;
  u.x = u._x0 = x; u.y = u._y0 = y;
  u.entered = true; u.segId = s.segId;
  return u;
}

/** Everybody out, round where it stands. */
export function spill(g, s) {
  const all = s.inside.splice(0);
  let k = 0;
  for (const type of all) {
    let x = s.x, y = s.y;
    for (let i = 0; i < 40; i++) { // (rings of them, on open ground)
      const n = k++, r = 12 + Math.sqrt(n) * 13, a = n * 2.4;
      const px = s.x + Math.cos(a) * r, py = s.y + Math.sin(a) * r * 0.8;
      if (isOnBattlefield(px, py, 10) && !invaderSolidAt(g, px, py)) { x = px; y = py; break; }
    }
    comeOut(g, s, type, x, y);
  }
}
/** Felled (sim/combat.js destroySiege): they stand where it stood, and its roots go with it. */
export function felled(g, s) {
  for (const id of s.roots) cutDown(g, id);
  spill(g, s);
  sfxAt(g, s, 'treeFalls');
  g.events.emit('woodFelled', { s });
}
/** There is nothing in it any more: it is a wood that has gone. */
function fade(g, s) {
  if (s.state === 'gone') return;
  s.state = 'gone'; s.remove = true;
  emitBurst(g.fx, s.x, s.y - 26, { count: 26, kind: 'dust', color: '#6d9a3a', speed: 80, life: 1.1, size: 4, gravity: 50 });
  emitBurst(g.fx, s.x, s.y - 34, { count: 14, kind: 'dust', color: '#ebb63a', speed: 90, life: 1.2, size: 3.4, gravity: 60 });
  g.events.emit('woodGone', { s });
}

/** Old Yew himself: outside your walls he is a tree while your Commander is on the wall before him. */
export function standsStill(g, u) {
  if (u.layer !== 0 || u.inCourt || !u.entered || u.routing) { u.still = false; return false; }
  const eye = gaze(g), near = eye && g.castle.dockSlots.reduce((a, q) => { const d = q.inner ? Infinity : dist(u.x, u.y, q.groundPt.x, q.groundPt.y); return d < a.d ? { q, d } : a; }, { d: Infinity }).q;
  u.still = !!near && (near.zoneGroup || near.side) === eye;
  if (!u.still) return false;
  endAttack(u);
  u.state = 'idle'; u.dbg = 'still';
  return true;
}
