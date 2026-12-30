// js/sim/grove.js
// What the Walking Wood does that no other army does (its warlords: js/groveDirectors.js).
//   Acorns       An Owl Rider with a golden acorn goes once along the outside of your walls, then in over the yard, and
//                lets it fall. A sapling (`cfg.grows`) comes up there: an intruder like any other to those who fight in
//                the yard, only it doesn't move. Not cut down within GROW seconds, it is an Old Birch.
//   Hedges       A Gardener plants one before bowmen who stand and shoot (g.hedges). A shot of yours that would cross
//                it on its way to a man close behind it stops in it, and wears it down; from the side it hides nobody.
//   Mother Root  An engine that stands far off (SIEGE.root). Its root crawls to a free place at the wall and is a
//                ladder from then on: the same rules, only wider and quicker. Cut up on the wall, it starts again
//                from the tree, towards another place; the tree broken, all of it withers.
import { SIEGE, WORLD_SPEED, INVADERS } from '../config.js';
import { WORLD_W, WORLD_H, isOnCourtyardFloor } from '../castles.js';
import { clamp, dist, dirVec } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { nid, sfxAt, getSlot, getSegment, getSiege, getRoad, registerSiege, setFacing, engineOnBreach } from './state.js';
import { beginAttack, destroySiege, endAttack, fireProjectile, tickAttack, tickLocomotion } from './combat.js';
import { engineAdvance, engineSolidAt, inCourtyard, invaderNavigateTo, invaderSolidAt, isOnBattlefield } from './movement.js';
import { hookLadder, standOff } from './sieges.js';
import { noteGuns } from './dwarfs.js';

const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';

// ------------------------------------------------------------------ acorns
// (counted in the player's own seconds, like his Commander's walk)
export const GROW = INVADERS.grove_sapling.grows * WORLD_SPEED;
const APART = 90, STAIR = 44, WALLED = 14; // px between two saplings; from a stair's foot; of open floor round one
const BESIDE = 46;                         // px outside the walls an owl keeps on its round
const OFF = 60;                            // px off the map it goes for the next acorn
export const saplings = (g) => g.invaders.filter((u) => u.cfg.grows && alive(u));
const sowers = (g) => g.invaders.filter((u) => u.seed && alive(u));
const awake = (g) => g.invaders.filter((u) => u.type === 'grove_birch' && alive(u)).length;
/** How many there are, or are on their way. */
export const sown = (g) => saplings(g).length + sowers(g).length;

/** Every place in the yards where one can stand, and be got at. */
function yardSpots(g) {
  if (g._yardSpots) return g._yardSpots;
  const o = g.castle.outerRect, all = [];
  for (let x = o.x; x < o.x + o.w; x += 14) for (let y = o.y; y < o.y + o.h; y += 14) {
    if (!inCourtyard(g, x, y) || !isOnCourtyardFloor(g.castle, x, y, WALLED) || invaderSolidAt(g, x, y)) continue;
    if (g.castle.stairs.some((s) => dist(x, y, s.botPt.x, s.botPt.y) < STAIR)) continue;
    all.push({ x, y });
  }
  return (g._yardSpots = all);
}

/** Where the next one falls: away from the others and from the Commander, somewhere new every time. */
function sowAt(g) {
  const taken = [...saplings(g), ...sowers(g).map((u) => u.seed)];
  let best = null, bs = -Infinity;
  for (const p of yardSpots(g)) {
    const near = taken.reduce((m, q) => Math.min(m, dist(p.x, p.y, q.x, q.y)), 400);
    const s = (near < APART ? near - 1000 : 0) + Math.min(260, dist(p.x, p.y, g.commander.x, g.commander.y)) * 0.6 + g.rng.next() * 160;
    if (s > bs) { bs = s; best = p; }
  }
  return best;
}

/** Its way: along one side of the castle, just outside the walls, then in over the yard. */
function roundTrip(g, u, seed) {
  const o = g.castle.outerRect, b = BESIDE, x0 = Math.max(20, o.x - b), y0 = Math.max(34, o.y - b), x1 = Math.min(WORLD_W - 20, o.x + o.w + b), y1 = Math.min(WORLD_H - 12, o.y + o.h + b), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  const ring = [[x0, y0], [cx, y0], [x1, y0], [x1, cy], [x1, y1], [cx, y1], [x0, y1], [x0, cy]].map(([x, y]) => ({ x, y }));
  const at = ring.reduce((m, p, i) => (dist(u.x, u.y, p.x, p.y) < dist(u.x, u.y, ring[m].x, ring[m].y) ? i : m), 0), turn = u.id % 2 ? 1 : 7;
  return [0, 1].map((k) => ring[(at + k * turn) % 8]).concat(seed);
}

const edge = (u) => [{ x: u.x, y: -OFF }, { x: u.x, y: WORLD_H + OFF }, { x: -OFF, y: u.y }, { x: WORLD_W + OFF, y: u.y }].reduce((a, p) => (dist(u.x, u.y, p.x, p.y) < dist(u.x, u.y, a.x, a.y) ? p : a));

/** The nearest of yours under it. */
function mark(g, u) {
  let best = null, bd = u.cfg.range;
  const see = (d) => { const q = alive(d) ? dist(u.x, u.y, d.x, d.y) : Infinity; if (q < bd) { bd = q; best = d; } };
  g.defenderGrid.forEachInRadius(u.x, u.y, u.cfg.range, see);
  see(g.commander);
  return best;
}

/** An Owl Rider's whole turn (sim/flight.js). */
export function owlFlight(g, u, dt) {
  const fly = u.cfg.fly, a = u.air || (u.air = { t: 1, h: fly.high, k: 1, way: null, to: { x: u.x, y: u.y }, loadT: 0 });
  u.layer = 2; u.entered = true; u.onRampart = u.inCourt = false; u.dbg = 'owl';
  a.t += dt;
  if (g.routing) { u.seed = null; a.home = true; a.way = null; }
  if (!a.way && !a.home) {
    if (!u.seed && g.time >= a.loadT && sown(g) + awake(g) < (g.sowMost || 1)) {
      const p = sowAt(g);
      if (p) u.seed = { x: p.x, y: p.y };
    }
    if (u.seed) a.way = roundTrip(g, u, u.seed);
  }
  const to = a.way ? a.way[0] : a.home ? (a.out || (a.out = edge(u))) : { x: u.x, y: u.y };
  const dx = to.x - u.x, dy = to.y - u.y, l = Math.hypot(dx, dy), v = fly.speed * dt;
  if (l > 0.01) { const st = Math.min(l, v); u.x += dx / l * st; u.y += dy / l * st; }
  if (Math.abs(dx) > 6) setFacing(g, u, dx < 0 ? -1 : 1);
  a.to.x = to.x; a.to.y = to.y;
  // (its archer shoots whoever it passes)
  const m = isOnBattlefield(u.x, u.y, 4) ? mark(g, u) : null;
  u._aimTarget = m && { x: m.x, y: m.y };
  if (m) {
    beginAttack(u);
    if (tickAttack(u, dt, 0.55)) {
      fireProjectile(g, u, { x: m.x, y: m.y, entity: m, kind: 'unit' }, 'arrow', u.dmg, { faction: 'invader', ownerType: u.type, arc: 0 });
      sfxAt(g, u, 'bowTwang', 'foe');
    }
  } else { endAttack(u); u.state = 'walk'; }
  if (l > v + 0.5) return;
  if (a.way) {
    a.way.shift();
    if (a.way.length) return;
    a.way = null; a.home = true; a.out = null;
    sow(g, u, u.seed);
    u.seed = null;
  } else if (a.home) {
    if (g.routing) { u.remove = true; return; }
    a.home = false; a.out = null; a.loadT = g.time + fly.sows * WORLD_SPEED;
  }
}

function sow(g, u, p) {
  const s = g.spawnInvader('grove_sapling', u.roadId, 'assault');
  if (!s) return;
  s.x = s._x0 = p.x; s.y = s._y0 = p.y;
  s.entered = true; s.inCourt = true; s.growT = 0; s.facing = u.facing;
  emitBurst(g.fx, p.x, p.y, { count: 12, kind: 'debris', color: '#cfc3a4', speed: 110, life: 0.55, size: 2.4, gravity: 220 });
  emitRing(g.fx, p.x, p.y, { r0: 4, r1: 40, life: 0.6, color: 'rgba(255, 215, 110, 0.95)', width: 3 });
  sfxAt(g, s, 'acornFalls');
  g.events.emit('acornFell', { u: s });
}

/** A sapling's whole turn: it stands, and grows. */
export function growTree(g, u, dt) {
  if (g.routing) { u.state = 'death'; u.deathT = 0; return; } // (nobody left to come for: it withers)
  u.x = u._x0 = u.rootX ?? (u.rootX = u.x); u.y = u._y0 = u.rootY ?? (u.rootY = u.y);
  u.state = 'idle'; u.inCourt = true; u.dbg = 'grow';
  u.growT += dt;
  if (u.growT < GROW) return;
  u.remove = true;
  const b = g.spawnInvader('grove_birch', u.roadId, 'assault');
  if (!b) return;
  b.x = b._x0 = u.x; b.y = b._y0 = u.y;
  b.entered = b.inCourt = true; b.facing = u.facing;
  emitBurst(g.fx, u.x, u.y, { count: 22, kind: 'debris', color: '#a98a4e', speed: 150, life: 0.7, size: 3, gravity: 220 });
  emitBurst(g.fx, u.x, u.y - 60, { count: 16, kind: 'dust', color: '#ebb63a', speed: 90, life: 0.9, size: 3, gravity: 60 });
  emitPopup(g.fx, u.x, u.y - 96, 'IT WAKES', '#ffe391', 15, { priority: true });
  sfxAt(g, b, 'treeWakes');
  g.events.emit('treeWoke', { u: b });
}

// ------------------------------------------------------------------ hedges
const HEDGE = { hp: 150, w: 78, before: 24, behind: 62, dig: 3, look: 280 }; // its life; px wide; px before the bowmen; px behind it that are safe; s to plant; px she looks for bowmen
const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const cuts = (h, ax, ay, bx, by) => cross(h.x0, h.y0, h.x1, h.y1, ax, ay) * cross(h.x0, h.y0, h.x1, h.y1, bx, by) < 0 && cross(ax, ay, bx, by, h.x0, h.y0) * cross(ax, ay, bx, by, h.x1, h.y1) < 0;

/** The hedge that a shot from (x, y) at `u` stops in, or null. */
export function hedgeBefore(g, x, y, u) {
  if (u.layer !== 0) return null;
  for (const h of g.hedges) if (h.k >= 1 && dist(h.x, h.y, u.x, u.y) < HEDGE.behind && cuts(h, x, y, u.x, u.y)) return h;
  return null;
}
export function hitHedge(g, h, p) {
  h.hp -= p.dmg; h.flash = 1;
  emitBurst(g.fx, p.ex, p.ey - 4, { count: 4, kind: 'debris', color: '#6d9a3a', speed: 60, life: 0.4, size: 2, gravity: 140 });
  if (h.hp > 0) return;
  g.hedges.splice(g.hedges.indexOf(h), 1);
  emitBurst(g.fx, h.x, h.y - 10, { count: 20, kind: 'debris', color: '#4b6a2e', speed: 90, life: 0.7, size: 3, gravity: 160 });
}
const covered = (g, u) => g.hedges.some((h) => dist(h.x, h.y, u.x, u.y) < HEDGE.behind);

/** A Gardener's turn while she has something to plant: before bowmen who stand and shoot. False: nothing to do. */
export function plantHedge(g, u, dt) {
  if (u.layer !== 0 || u.inCourt || !u.entered || u.routing || u.ladderId || !(u.seeds ?? (u.seeds = u.cfg.plants))) return false;
  let b = u._bed;
  if (b && !alive(b.for)) b = u._bed = null;
  if (!b) {
    if (g.time < (u._lookAt || 0)) return false;
    u._lookAt = g.time + 0.7;
    let best = null, bd = HEDGE.look;
    for (const o of g.invaders) {
      if (o.type !== 'grove_archer' || !alive(o) || !o.attacking || !o._aimTarget || o.layer !== 0 || o.inCourt || covered(g, o)) continue;
      if (g.invaders.some((q) => q !== u && q._bed && dist(q._bed.x, q._bed.y, o.x, o.y) < HEDGE.behind)) continue;
      const q = dist(u.x, u.y, o.x, o.y);
      if (q < bd) { bd = q; best = o; }
    }
    if (!best) return false;
    const dx = best._aimTarget.x - best.x, dy = best._aimTarget.y - best.y, l = Math.hypot(dx, dy) || 1, x = best.x + dx / l * HEDGE.before, y = best.y + dy / l * HEDGE.before;
    if (invaderSolidAt(g, x, y) || !isOnBattlefield(x, y, 12)) return false;
    b = u._bed = { for: best, x, y, nx: dx / l, ny: dy / l, t: 0 };
  }
  u.dbg = 'plant';
  const x = b.x - b.nx * 8, y = b.y - b.ny * 8;
  if (!b.t && dist(u.x, u.y, x, y) > 12) {
    b.walk = (b.walk || 0) + dt;
    if (b.walk > 9) { u._bed = null; u._lookAt = g.time + 4; return false; }
    endAttack(u);
    invaderNavigateTo(g, u, x, y, u.speed, dt);
    tickLocomotion(u, dt, true, u.speed);
    return true;
  }
  b.t += dt;
  if (Math.abs(b.nx) > 0.2) setFacing(g, u, b.nx < 0 ? -1 : 1);
  beginAttack(u);
  tickAttack(u, dt, 0.5);
  if (b.t < HEDGE.dig) return true;
  endAttack(u);
  u.seeds--; u._bed = null;
  const w = HEDGE.w / 2;
  g.hedges.push({ id: nid(g), x: b.x, y: b.y, x0: b.x - b.ny * w, y0: b.y + b.nx * w, x1: b.x + b.ny * w, y1: b.y - b.nx * w, hp: HEDGE.hp * g.diff.hpMul, maxHp: HEDGE.hp * g.diff.hpMul, k: 0, flash: 0 });
  sfxAt(g, u, 'hedgeGrows');
  if (!u.seeds) u.role = 'assault'; // (and then she comes along with the others)
  return true;
}

/** Once a tick. */
export function tickGrove(g, dt) {
  for (const h of g.hedges) { h.k = Math.min(1, h.k + dt / 1.2); h.flash = Math.max(0, h.flash - dt * 4); }
}

/** Fire among the Twiglings: whoever it did not reach runs from it. */
export function scareTwigs(g, x, y, r) {
  g.invaderGrid.forEachInRadius(x, y, r * 1.9, (u) => {
    if (!u.cfg.fears || !alive(u) || u.layer !== 0 || u.climbing || u.ladderId) return;
    u.fleeT = u.cfg.fears; u._fleeFrom = { x, y };
  });
}

// ------------------------------------------------------------------ the Mother Root
const C = SIEGE.root;
const CRAWL = C.crawl * WORLD_SPEED, AGAIN = C.again * WORLD_SPEED; // s across C.far px of ground; s till she tries again
const TALL = 84; // px from the top of the map, so that her crown is on it
const FAR = 330; // px her root goes at most

/** The nearest free place for it on her side of the castle; not the one just cut, if there is another. */
function placeFor(g, s, not) {
  let best = null, bs = Infinity;
  for (const q of g.director.freeSlots(['tower'])) {
    if (q.inner) continue;
    const d = dirVec(q.approachDir), dx = q.groundPt.x - s.x, dy = q.groundPt.y - s.y, l = Math.hypot(dx, dy) || 1;
    if (l > FAR || (dx * d.x + dy * d.y) / l < 0.35) continue; // (it comes at the wall from the front)
    const score = l + (q.id === not ? 500 : 0);
    if (score < bs) { bs = score; best = q; }
  }
  return best;
}
/** The free places on the outer walls, the best for her first: on `side`, near `at`, and not where another one is. */
function placesNear(g, side, at) {
  const score = (q) => dist(at.x, at.y, q.groundPt.x, q.groundPt.y) + (q.side === side ? 0 : 1000) + (g.sieges.some((o) => o !== at && o.kind === 'root' && o.state !== 'destroyed' && o.segId === q.segmentId) ? 600 : 0);
  return g.director.freeSlots(['tower']).filter((q) => !q.inner).map((q) => ({ q, d: score(q) })).sort((a, b) => a.d - b.d).map((o) => o.q);
}
/** The wall she is brought to, or null: there is no free place left. */
export function rootWall(g, side, at) {
  const q = placesNear(g, side, at)[0];
  return q ? getSegment(g, q.segmentId) : null;
}
/** Where she stands: before the first of those places with room for her. */
function takePost(g, s) {
  for (const q of placesNear(g, getSegment(g, s.segId).side, s)) {
    const d = dirVec(q.approachDir), p = standOff(g, s, { approachDir: q.approachDir, dockPoint: q.groundPt }, C.range.filter((b) => q.groundPt.y - d.y * b > TALL), C.radius * 2 + 10);
    if (p.x === s.x && p.y === s.y) continue;
    s.segId = q.segmentId; s.faces = q.approachDir; s.post = p;
    return true;
  }
  return false;
}
const rampOf = (g, s) => { const r = s.rampId && getSiege(g, s.rampId); return r && !r.remove && r.state !== 'destroyed' ? r : null; };

export function updateRoot(g, s, dt) {
  noteGuns(g);
  if (!s.post) {
    if (!takePost(g, s)) { s.remove = true; return; } // (no wall left that she is wanted for)
    s.state = 'approach'; s.crawl = 0; s.waitT = 0;
  }
  if (s.state === 'approach') {
    if (!engineAdvance(g, s, s.post, dt)) return;
    s.state = 'attack'; s.dir = s.faces; s.rooted = 0;
  }
  s.rooted = Math.min(1, s.rooted + dt / 1.4);
  if (g.routing) return;
  const r = rampOf(g, s);
  if (r) {
    if (engineOnBreach(g, r)) destroySiege(g, r, 'fell');
    return;
  }
  if (s.rampId) { // cut, up on the wall
    s.cutT = g.time; s.lost = s.slotId; s.rampId = null; s.slotId = null; s.crawl = 0; s.waitT = AGAIN;
    g.events.emit('rootCut', { s });
    return;
  }
  if (s.waitT > 0) { s.waitT -= dt; return; }
  let q = s.slotId && getSlot(g, s.slotId);
  if (!q || g.breached.has(q.segmentId)) {
    q = placeFor(g, s, s.lost);
    s.crawl = 0; s.slotId = q ? q.id : null;
    if (!q) { s.waitT = 2; return; }
    sfxAt(g, s, 'rootCrawls');
    g.events.emit('rootComes', { s, side: q.side });
  }
  const far = dist(s.x, s.y, q.groundPt.x, q.groundPt.y) || 1;
  s.crawl = Math.min(1, s.crawl + dt / (CRAWL * far / C.far));
  if (g.tick % 9 === 0) emitBurst(g.fx, s.x + (q.groundPt.x - s.x) * s.crawl, s.y + (q.groundPt.y - s.y) * s.crawl, { count: 3, kind: 'dust', color: '#a07e58', speed: 50, life: 0.6, size: 3.4, gravity: 40 });
  if (s.crawl < 1) return;
  const hp = Math.round(C.rampHp * g.diff.hpMul);
  const ramp = {
    id: nid(g), kind: 'ladder', root: s.id, segId: q.segmentId, slotId: q.id, roadId: s.roadId, faction: g.faction, bounty: C.rampBounty,
    capacity: C.capacity, climbDur: C.climb, dir: q.approachDir, x: q.groundPt.x, y: q.groundPt.y, groundX: q.groundPt.x, groundY: q.groundPt.y,
    hp, maxHp: hp, state: 'approach', phase: 0, atkT: 0, atkDur: 1, hitFired: false, flash: 0, wreckT: 0, remove: false, entered: true,
    carrierIds: [], climberIds: [], squadQueue: [], squadLeft: 0, bridgeT: 0, unloadT: 0, rollSpeed: 0,
  };
  hookLadder(g, ramp, q, 1);
  registerSiege(g, ramp);
  s.rampId = ramp.id;
  sfxAt(g, ramp, 'rootClimbs');
  g.events.emit('rootUp', { s, ramp, side: q.side });
}

/** The tree is broken: so is what grew out of it. */
export function withers(g, s) {
  const r = rampOf(g, s);
  s.rampId = null;
  if (r) destroySiege(g, r, 'fell');
}
