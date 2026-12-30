// js/sim/ramp.js
// The Great Ramp of Senu, the Royal Architect. His people carry blocks to one stretch of wall until a
// slope lies against it, wide enough for four men side by side; then they all walk up. To those who go
// up it is an engine like a ladder (sim/invaders.js finds it, waits for it and climbs it as one), only
// wider, and nothing you strike brings it down: when nobody is on it, a mason takes it away from the top.
//   laid / need   blocks in it, and how many it takes;  state 'earth' until it is done, then 'docked'
// A block whose carrier falls stays where it fell (g.blocks), and the next man with free hands takes it on.
import { WORLD_W, WORLD_H, isOnRampartSurface } from '../castles.js';
import { bodyRadius } from '../config.js';
import { clamp, dist, dirVec, lerp } from '../utils.js';
import { emitBurst, emitRing } from '../particles.js';
import { getInvader, getSlot, nid, registerSiege, setFacing, sfxAt } from './state.js';
import { invaderSolidAt, invaderNavigateTo, layer1Walkable } from './movement.js';
import { beginAttack, endAttack, tickAttack, tickLocomotion } from './combat.js';
import { worthClimbing } from './walkways.js';
import { lineAt, startClimb } from './invaders.js';
import { engineWalks, findDefenderPath } from './nav.js';
import { makeFreeRoads } from './freeRoads.js';

const LANES = 4, LANE = 19;      // men side by side on it, and px between them
const OUT = 84;                  // px from the wall's outer edge to its foot
const UP = 44;                   // px/s they walk up it
const LAY = 30, CREW = 230, UPON = 26, FETCH = 260, ESCORT = 150; // px from it a block is laid; px a man with free hands goes for one that lies about; px a foe is from him when he drops it; px he walks for a block at least; px from it those turn who only cover him
export const RAMP_W = LANES * LANE / 2 + 6; // half its width
const alive = (u) => u && !u.remove && u.state !== 'death';

/** Where a ramp up to `slot` would lie: { top, edge, foot, dir, side }; free: how much of its ground is open (0 to 1). */
export function rampSite(g, slot) {
  const d = dirVec(slot.approachDir), side = { x: -d.y, y: d.x }, a = slot.groundPt, b = slot.rampartPt;
  const edge = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const foot = { x: edge.x - d.x * OUT, y: edge.y - d.y * OUT };
  let open = 0, n = 0;
  for (let k = 0; k <= 8; k++) for (let j = -2; j <= 2; j++) {
    const back = 30 + (OUT - 20) * k / 8, x = edge.x - d.x * back + side.x * j * RAMP_W / 2, y = edge.y - d.y * back + side.y * j * RAMP_W / 2;
    n++; if (!invaderSolidAt(g, x, y) && x > 10 && y > 10 && x < WORLD_W - 10 && y < WORLD_H - 10) open++;
  }
  return { top: b, edge, foot, dir: slot.approachDir, side, free: open / n };
}

/** The first stone: from here on it is one of g.sieges, though nobody can strike it. */
export function startRamp(g, slot, need, roadId) {
  const at = rampSite(g, slot);
  const s = {
    id: nid(g), kind: 'ramp', earth: true, faction: g.faction, segId: slot.segmentId, slotId: slot.id, roadId,
    dir: slot.approachDir, x: at.edge.x, y: at.edge.y, foot: at.foot, edge: at.edge, side: at.side, rampartX: at.top.x, rampartY: at.top.y,
    long: dist(at.foot.x, at.foot.y, at.top.x, at.top.y), face: dist(at.foot.x, at.foot.y, at.edge.x, at.edge.y) / dist(at.foot.x, at.foot.y, at.top.x, at.top.y),
    need, laid: 0, shown: 0, state: 'earth', hp: 1, maxHp: 1, phase: 0, flash: 0, wreckT: 0, remove: false, entered: true, arrowResist: 0,
    capacity: LANES * 4, climbDur: dist(at.foot.x, at.foot.y, at.top.x, at.top.y) / UP, climberIds: [], carrierIds: [], squadQueue: [], squadLeft: 0,
  };
  // where they fetch the blocks from: the places nearest to it to come in by, but not next to it
  const away = engineWalks(g, at.foot), ways = makeFreeRoads(g).map((w) => ({ p: w.waypoints[1], d: away(w.waypoints[1]) })).filter((w) => w.d < Infinity).sort((a, b) => a.d - b.d);
  s.stones = (ways.some((w) => w.d > FETCH) ? ways.filter((w) => w.d > FETCH) : ways.reverse()).slice(0, 5).map((w) => w.p);
  registerSiege(g, s);
  g.ramp = s;
  return s;
}
export const rampUp = (g) => g.ramp && g.ramp.state === 'docked';

/** A block on the ground, at (x, y). */
export function layBlock(g, x, y, n) { (g.blocks ||= []).push({ x, y, n, by: null }); }

// ------------------------------------------------------------------ those who build
/** The turn of one with a block in his arms, on his way to one, or keeping the builders covered. False: nothing to do there. */
export function workOnRamp(g, u, dt) {
  const r = g.ramp;
  if (!u.entered || u.layer !== 0 || u.inCourt || u.climbing || u.descending || u.ladderId || u.towerId || u.routing) return false;
  if (!r || r.state === 'docked') { if (u.block) { layBlock(g, u.x, u.y, u.block); u.block = 0; } u._fetch = null; return false; }
  if (u.role === 'archer' || u.cfg.digs || u.cfg.drive || !(u.crew || u.block || u._fetch)) return false;
  // with one of yours upon him he puts it down and fights
  let near = false;
  const upon = (o) => { if (alive(o) && !o.dead && o.layer === 0 && dist(o.x, o.y, u.x, u.y) < UPON + bodyRadius(u)) near = true; };
  g.defenderGrid.forEachInRadius(u.x, u.y, 60, upon);
  upon(g.commander);
  if (near) { if (u.block) { layBlock(g, u.x, u.y, u.block); u.block = 0; } return false; }
  let b = u._fetch;
  if (b && (!g.blocks.includes(b) || b.by !== u.id)) b = u._fetch = null;
  if (b) {
    if (dist(u.x, u.y, b.x, b.y) < 15) { g.blocks.splice(g.blocks.indexOf(b), 1); u.block = b.n; u._fetch = null; return true; }
    u.dbg = 'block-walk';
    endAttack(u);
    invaderNavigateTo(g, u, b.x, b.y, u.speed, dt);
    tickLocomotion(u, dt, true, u.speed);
    return true;
  }
  // to the ramp with a block and back for the next; those who cover the servants walk up and down beside them
  const d = dirVec(r.dir), servant = u.type === 'tomb_mummy', by = besideRamp(r, u, d);
  if (u.block && by < LAY) {
    r.laid = Math.min(r.need, r.laid + u.block); u.block = 0; u._back = true;
    emitBurst(g.fx, u.x + d.x * 10, u.y + d.y * 10, { count: 6, kind: 'dust', color: '#d8b98a', speed: 55, life: 0.6, size: 3.6, gravity: 40 });
    sfxAt(g, u, 'blockLaid');
    // (a Colossus carries once, and then sees to the wall beside it)
    if (u.cfg.wallBreaker) { u.crew = false; u.segId = nextTo(g, r) || u.segId; }
    return true;
  }
  if (!u.block && by < LAY) u._back = true;
  const q = r.stones[u.id % r.stones.length];
  if (u._back && (servant ? dist(u.x, u.y, q.x, q.y) < 40 : by > ESCORT)) { u._back = false; if (servant) u.block = u.cfg.hauls; }
  const off = ((u.id * 7919) % 100 / 50 - 1) * RAMP_W * 0.8;
  const x = u._back ? q.x : r.foot.x + r.side.x * off, y = u._back ? q.y : r.foot.y + r.side.y * off, v = u.speed * (u.block ? 0.85 : 1);
  u.dbg = u.block ? 'block-carry' : u._back ? 'block-back' : 'cover';
  endAttack(u);
  invaderNavigateTo(g, u, x, y, v, dt);
  tickLocomotion(u, dt, true, v);
  return true;
}

/** px from `u` to the nearest part of the ramp's ground. */
function besideRamp(r, u, d) {
  const x = u.x - r.foot.x, y = u.y - r.foot.y, along = x * d.x + y * d.y, off = Math.abs(x * r.side.x + y * r.side.y);
  return Math.hypot(Math.max(0, -along), Math.max(0, off - RAMP_W));
}
/** The wall next to it still standing. */
function nextTo(g, r) {
  const free = g.castle.segments.filter((s) => !s.inner && s.id !== r.segId && !g.breached.has(s.id));
  return free.length ? free.reduce((a, b) => (dist(a.dockPoint.x, a.dockPoint.y, r.foot.x, r.foot.y) <= dist(b.dockPoint.x, b.dockPoint.y, r.foot.x, r.foot.y) ? a : b)).id : null;
}

/** Twice a second: every block that lies about gets a man with free hands. */
function sendForBlocks(g) {
  for (const b of g.blocks || []) {
    if (b.by) { const u = getInvader(g, b.by); if (alive(u) && u._fetch === b) continue; b.by = null; }
    let best = null, bd = CREW;
    for (const u of g.invaders) {
      if (u.type !== 'tomb_mummy' || !alive(u) || u.block || u._fetch || !u.entered || u.layer !== 0 || u.inCourt || u.climbing || u.ladderId || u.routing) continue;
      const q = dist(u.x, u.y, b.x, b.y);
      if (q < bd) { bd = q; best = u; }
    }
    if (best) { b.by = best.id; best._fetch = b; }
  }
}

// ------------------------------------------------------------------ the slope itself
const laneX = (s, i) => (i - (LANES - 1) / 2) * LANE;
/** A free lane at the foot of it, or -1. */
function freeLane(g, s) {
  const last = new Array(LANES).fill(2);
  for (const id of s.climberIds) { const c = getInvader(g, id); if (c) last[c.lane] = Math.min(last[c.lane], c.climbT); }
  const at = last.map((t, i) => [t, i]).filter(([t]) => t > 0.24).sort((a, b) => b[0] - a[0])[0];
  return at ? at[1] : -1;
}
export const rampHasRoom = (g, s) => s.state === 'docked' && freeLane(g, s) >= 0;
/** He steps onto it from where he stands: `_side` is how far that is from his lane, less with every step. */
export function takeLane(g, s, u) {
  u.lane = Math.max(0, freeLane(g, s));
  u.climbT = 1e-3;
  u._side = { x: u.x - s.foot.x - s.side.x * laneX(s, u.lane), y: u.y - s.foot.y - s.side.y * laneX(s, u.lane) };
}

export function updateRamp(g, s, dt) {
  s.shown += clamp(s.laid / s.need - s.shown, -dt * 0.4, dt * 0.4); // (what is seen of it: it doesn't grow in jumps)
  if (g.breached.has(s.segId)) { // the wall it leans on is gone: it slides into the ditch
    for (const id of s.climberIds) { const c = getInvader(g, id); if (c) { c.climbing = false; c.ladderId = null; c.layer = 0; } }
    s.remove = true;
    if (g.ramp === s) g.ramp = null;
    emitBurst(g.fx, s.x, s.y, { count: 26, kind: 'dust', color: '#d8b98a', speed: 90, life: 1.1, size: 6, gravity: 30 });
    return;
  }
  if (g.tick % 30 === 0) sendForBlocks(g);
  if (s.state === 'earth' && s.laid >= s.need) {
    s.state = 'docked';
    emitRing(g.fx, s.x, s.y, { r0: 10, r1: 90, life: 0.8, color: 'rgba(240, 200, 130, 0.9)', width: 4 });
    sfxAt(g, s, 'rampDone');
    g.events.emit('rampDone', { s });
  } else if (s.state === 'docked' && s.laid < s.need && !s.climberIds.length) s.state = 'earth';
  if (!s.climberIds.length && s.state !== 'docked') return;

  const slot = getSlot(g, s.slotId), worth = s.state === 'docked' && worthClimbing(g, slot);
  const ahead = new Array(LANES).fill(null);
  for (const id of s.climberIds.slice()) {
    const c = getInvader(g, id), drop = () => s.climberIds.splice(s.climberIds.indexOf(id), 1);
    if (!alive(c)) { drop(); continue; }
    c.climbing = true;
    const o = laneX(s, c.lane || 0), fx = s.foot.x + s.side.x * o, fy = s.foot.y + s.side.y * o;
    const before = ahead[c.lane]; ahead[c.lane] = c;
    const was = c.climbT || 0, room = before ? before.climbT - (bodyRadius(before) + bodyRadius(c) + 3) / s.long : 1;
    c.climbT = Math.max(was, Math.min(was + Math.min(UP, c.speed) * dt / s.long, room, 1));
    const off = c._side || (c._side = { x: 0, y: 0 }), far = Math.hypot(off.x, off.y), left = far > 0 ? Math.max(0, 1 - c.speed * dt / far) : 0;
    off.x *= left; off.y *= left;
    c.x = lerp(fx, s.rampartX + s.side.x * o, c.climbT) + off.x; c.y = lerp(fy, s.rampartY + s.side.y * o, c.climbT) + off.y;
    c.layer = c.climbT < s.face ? 0 : 1;
    const moves = c.climbT > was || left > 0;
    c.state = moves ? 'walk' : 'idle';
    if (moves) c.animT += dt * 1.3;
    c.phase = c.animT % 1;
    if (c.climbT < 1) continue;
    if (!layer1Walkable(g, c.x, c.y)) { c.x = s.rampartX; c.y = s.rampartY; }
    c.climbing = false; c.ladderId = null; c.layer = 1; c.onRampart = true; c.state = 'idle';
    drop();
  }
  if (worth && !lineAt(g, s).length) g.invaderGrid.forEachInRadius(s.foot.x, s.foot.y, RAMP_W + 8, (u) => {
    if (u.layer !== 0 || u.climbing || u.descending || u.ladderId || u.insideTower || u.cfg.noClimb || !alive(u) || !rampHasRoom(g, s)) return;
    startClimb(g, u, s);
  });
}

// ------------------------------------------------------------------ and the one who takes it away
const BY_THE_TOP = 70; // px: with an enemy this near its top no mason goes there
/** Mason `d`'s turn if the ramp is what needs him most: up on the wall, one block after another. True: he is at it. */
export function undoRamp(g, d, dt, hit) {
  const s = g.ramp;
  if (!s || s.laid <= 0 || s.climberIds.length) { d._ramp = false; return false; }
  const top = { x: s.rampartX, y: s.rampartY };
  if (g._rampFoeT !== g.tick) {
    g._rampFoeT = g.tick;
    if (g.invaders.some((u) => alive(u) && u.layer === 1 && dist(u.x, u.y, top.x, top.y) < BY_THE_TOP)) g._rampFoe = g.time;
  }
  const there = g.defenders.filter((o) => o !== d && o._ramp && alive(o)).length;
  if (g.time - (g._rampFoe ?? -9) < 2 || there >= 2 || !isOnRampartSurface(g.castle, top.x, top.y, g.breached, 5)) { d._ramp = false; return false; }
  const at = { x: top.x + s.side.x * (there ? 20 : -8), y: top.y + s.side.y * (there ? 20 : -8) };
  if (!isOnRampartSurface(g.castle, at.x, at.y, g.breached, 5)) { at.x = top.x; at.y = top.y; }
  d._ramp = true;
  if (d.layer !== 1 || dist(d.x, d.y, at.x, at.y) > 13) {
    endAttack(d);
    d.route = findDefenderPath(g, d.x, d.y, d.layer, at.x, at.y, 1);
    d.routeNavVer = g.nav.version;
    if (!d.route.length) { d._ramp = false; return false; }
    return true;
  }
  const v = dirVec(s.dir);
  if (v.x) setFacing(g, d, v.x > 0 ? -1 : 1);
  beginAttack(d);
  if (tickAttack(d, dt, hit)) {
    s.laid = Math.max(0, s.laid - d.cfg.rebuildStep / 34);
    g.stats.repairs++;
    emitBurst(g.fx, s.x, s.y, { count: 6, kind: 'debris', color: '#c98a55', speed: 70, life: 0.5, size: 2.4, gravity: 200 });
    sfxAt(g, d, 'hammerTap');
  }
  return true;
}
