// KEEP & RAMPART - flight: the air is one more floor.
//
// A unit stands on a floor (`layer`): 0 the ground, 1 the wall-walks, and 2 the air. Blows, the
// crowd map, the fronts, the yards and the room bodies keep from one another already go by floor,
// so one in the air is out of reach of every blade, is stopped by no wall, walks through nobody
// below, and is kept clear of the others up there by the same body solver. Arrows and bolts go
// from any floor to any floor: they are what reaches it (boiling oil falls short).
//
// What is left to say here is when it takes wing, where to, and what it does there. A unit type
// that flies has `fly` in its numbers (js/config.js and the armies' own files):
//   floor   the floor its prey stands on (0 the yards, 1 the wall-walks), where it comes down
//   speed   px/s in the air;  high: px above the ground
//   reach   how near prey must be for it to take wing (none: from the edge of the map); once it
//           has landed in the castle, any prey is near enough
//   hunts   'bow': bowmen first
//   slam    { r, dmg, push } what its landing does to those around it (any landing throws aside those
//           right under it: sim/knock.js)
//   bombs   { n, r, dmg, load } it never lands: a bomb over each of n of them, then home to load
//   pass    it neither lands nor bites: one of the Black Court's dragons (js/sim/nightflight.js)
//   sows    it neither lands nor bites: an Owl Rider with an acorn (js/sim/grove.js)
//   carries it neither lands nor fights: a Soul Bird (js/sim/tomb.js)
// and its warlord may say where it first comes down (`u.land`: sim/landing.js).
// So: a Pegasus is { floor: 0 }, a Griffin's leap { floor: 1, reach }, a Steam-Copter { bombs }.
import { WORLD_W, WORLD_H, besideDrop } from '../castles.js';
import { bodyRadius, MOVE } from '../config.js';
import { clamp, dist } from '../utils.js';
import { emitBurst, emitRing } from '../particles.js';
import { sfxAt, setFacing, nearestLiveKeep } from './state.js';
import { inCourtyard } from './movement.js';
import { applyDamage, endAttack, fireProjectile } from './combat.js';
import { knockBack, throwAside, under } from './knock.js';
import { orderedGoal, landOrder } from './landing.js';
import { FCELL, FCOLS, fineGrid, sizeClass } from './flow.js';
import { carrySouls } from './tomb.js';
import { passFlight } from './nightflight.js';
import { owlFlight } from './grove.js';

export const AIR = 2;
const CROUCH = 0.45;  // s it gathers itself on the ground before it takes wing
const CLIMB = 0.8;    // s from the ground to its height
const LANDED = 0.4;   // s it takes to fold its wings and rise from the landing
const REST = 4;       // s on its feet before it takes wing again
const NEAR = 120;     // px: with a foe this near it stays and fights
const NOTICE = 2.6;   // s in the air, at least, for one that comes from off the map: time to see where it will land
const LOOK = 0.5;     // s between looks at where its prey has gone
const smooth = (k) => k * k * (3 - 2 * k);

const alive = (d) => d && !d.remove && !d.dead && d.state !== 'death';
/** Just down: it folds its wings, and stands where it landed. */
export const folding = (g, u) => g.time - (u.landT ?? -9) < LANDED;

/** The one it goes for: the nearest on its floor, bowmen first if it hunts them, not one another already flies at. */
function prey(g, u, skip = null) {
  const { floor, hunts, reach, bombs } = u.cfg.fly;
  const most = u._landed || !reach ? Infinity : reach;
  let best = null, bs = Infinity;
  const look = (d) => {
    if (!alive(d) || d === skip || (floor === 0 && !inCourtyard(g, d.x, d.y))) return;
    if (d.layer !== floor && !bombs) return; // (bombs fall on any floor, on its own sooner)
    const dd = dist(u.x, u.y, d.x, d.y);
    if (dd > most) return;
    let s = dd + (d.layer !== floor ? 400 : 0) - (hunts === 'bow' && d.cfg && d.cfg.ranged ? 400 : 0);
    for (const o of g.invaders) if (o !== u && o.air && o.air.prey === d) s += 160;
    if (s < bs) { bs = s; best = d; }
  };
  for (const d of g.defenders) look(d);
  look(g.commander);
  return best;
}

/** The room it takes with its wings folded. */
const onFeet = (u) => bodyRadius({ type: u.type });

/**
 * Where `u` can come down on floor `floor` by (x, y): nearest first, on its own side of it first. It
 * comes down with force: whoever stands there is thrown aside (land(), below), unless he is as big as
 * it is; and no two flyers come down on one spot.
 */
function landingSpot(g, u, x, y, floor, from) {
  const F = fineGrid(g, `inv${floor}`);
  const R = onFeet(u);
  const a0 = Math.atan2(u.y - y, u.x - x);
  const taken = [];
  for (const b of g.invaders) {
    if (b === u || b.remove || b.state === 'death') continue;
    if (b.air && b.air.to && b.layer === AIR) taken.push(b.air.to, onFeet(b));
    else if (b.layer === floor && onFeet(b) >= R) taken.push(b, onFeet(b));
  }
  const free = (px, py) => {
    for (let i = 0; i < taken.length; i += 2) if (dist(px, py, taken[i].x, taken[i].y) < R + taken[i + 1] + 2) return false;
    return true;
  };
  const open = (px, py, c) => {
    if (px < 8 || py < 8 || px > WORLD_W - 8 || py > WORLD_H - 8 || !(F.clear[Math.floor(py / FCELL) * FCOLS + Math.floor(px / FCELL)] >= MOVE.classClear[c])) return false;
    return (floor === 1 ? besideDrop(g.castle, px, py) >= R : inCourtyard(g, px, py)) && free(px, py);
  };
  // (the spot it has chosen, as long as that is still where it is bound and still good)
  const had = u.air && u.air.to;
  if (had && had.by && had.floor === floor && dist(had.by.x, had.by.y, x, y) < 12 && open(had.x, had.y, 0)) return had;
  for (let c = sizeClass(u); c >= 0; c--) {
    for (let r = from; r <= from + 130; r += 10) {
      for (let k = 0; k < 16; k++) {
        const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (open(px, py, c)) return { x: px, y: py, floor, by: { x, y } };
      }
    }
  }
  return null;
}

const offMap = (u) => u.x < -30 || u.y < -30 || u.x > WORLD_W + 30 || u.y > WORLD_H + 30;

/** Off the map by the nearest edge. */
function edgeFrom(u) {
  const out = 60;
  return [{ x: u.x, y: -out }, { x: u.x, y: WORLD_H + out }, { x: -out, y: u.y }, { x: WORLD_W + out, y: u.y }]
    .reduce((a, b) => (dist(u.x, u.y, a.x, a.y) <= dist(u.x, u.y, b.x, b.y) ? a : b));
}

/** Where it flies to now: { prey, to }, or null when there is nothing for it. */
function aim(g, u) {
  const { floor, bombs } = u.cfg.fly;
  if (u.land) {
    const goal = orderedGoal(g, u, (x, y, f, from) => landingSpot(g, u, x, y, f, from), (d) => onFeet(u) + bodyRadius(d) + 3);
    if (goal) return goal;
  }
  const p = prey(g, u, bombs && u.air ? u.air.last : null);
  if (p && bombs) return { prey: p, to: { x: p.x, y: p.y } };
  if (p) {
    const to = landingSpot(g, u, p.x, p.y, floor, onFeet(u) + bodyRadius(p) + 3);
    if (to) return { prey: p, to, floor };
  }
  // an empty yard: down at the hold's door
  if (floor === 0 && !u._landed) {
    const k = nearestLiveKeep(g, u.x, u.y);
    const to = k && landingSpot(g, u, k.def.x + k.def.w * 0.5, k.def.y + k.def.h, 0, 20);
    if (to) return { prey: null, to, floor };
  }
  return null;
}

/** Two bound for one place, each for the spot nearer the other, change spots: their ways don't cross. */
function uncross(g, u) {
  const a = u.air, by = a.to.by;
  for (const o of g.invaders) {
    const b = o.air;
    if (o === u || !b || !b.to.by || !by || b.floor !== a.floor || o.type !== u.type || dist(by.x, by.y, b.to.by.x, b.to.by.y) > 40) continue;
    if (dist(u.x, u.y, b.to.x, b.to.y) + dist(o.x, o.y, a.to.x, a.to.y) > dist(u.x, u.y, a.to.x, a.to.y) + dist(o.x, o.y, b.to.x, b.to.y) - 8) continue;
    [a.to, b.to, a.prey, b.prey] = [b.to, a.to, b.prey, a.prey];
    [u.land, o.land] = [o.land, u.land];
  }
}

function foeNear(g, u) {
  let near = false;
  const see = (d) => { if (alive(d) && d.layer === u.layer && dist(u.x, u.y, d.x, d.y) < NEAR) near = true; };
  g.defenderGrid.forEachInRadius(u.x, u.y, NEAR, see);
  see(g.commander);
  return near;
}

/**
 * One tick of a flyer. True while it is taking wing, in the air or just down: its whole turn.
 * On its feet it is an attacker like any other.
 */
export function updateFlight(g, u, dt) {
  const fly = u.cfg.fly;
  if (!fly) return false;
  if (fly.carries) { carrySouls(g, u, dt); return true; }
  if (fly.pass) { passFlight(g, u, dt); return true; }
  if (fly.sows) { owlFlight(g, u, dt); return true; }
  if (!u.air) {
    if (folding(g, u)) { u.state = 'idle'; return true; }
    if (u.climbing || u.descending || u.ladderId || u.towerId) return false;
    if (!u.routing) {
      if (g.time < (u._flyAt || 0) || (fly.reach && !u.entered && !u.land)) return false;
      if (u._landed && foeNear(g, u)) return false;
      u._flyAt = g.time + LOOK;
    }
    const goal = u.routing ? { prey: null, to: edgeFrom(u) } : aim(g, u);
    if (!goal) return !!fly.bombs; // (it never walks)
    // (one that comes from off the map comes in on the wing)
    u.air = { t: u.entered ? -CROUCH : CLIMB, h: 0, k: 0, lookT: g.time + LOOK, left: fly.bombs ? fly.bombs.n : 0, home: !!u.routing, last: null, ...goal };
    if (!u.entered && !fly.bombs) { // (from as far off as that takes)
      const dx = u.x - goal.to.x, dy = u.y - goal.to.y, d = Math.hypot(dx, dy) || 1, far = Math.max(d, fly.speed * NOTICE);
      u.x = goal.to.x + dx / d * far; u.y = goal.to.y + dy / d * far;
    }
    if (!fly.bombs && !u.routing) sfxAt(g, { x: u.air.to.x, y: u.air.to.y }, 'takeWing', u.type); // (heard from where it will land)
    u._meleeTargetId = null;
    endAttack(u);
  }
  const a = u.air;
  a.t += dt;
  if (a.t < 0) { u.state = 'idle'; return true; }
  u.layer = AIR;
  u.entered = true;
  u.onRampart = u.inCourt = false;
  u.dbg = 'fly';
  if (u.routing && !a.home) { a.home = true; a.prey = null; a.to = edgeFrom(u); }

  // its prey moves about: it follows, until it is on its way down
  const down = a.home || fly.bombs ? 0 : fly.speed * 0.9;
  let d = dist(u.x, u.y, a.to.x, a.to.y);
  if (!a.home && g.time >= a.lookT) {
    a.lookT = g.time + LOOK;
    const goal = d > down ? aim(g, u) : a;
    if (goal) { a.prey = goal.prey; a.to = goal.to; a.floor = goal.floor; uncross(g, u); d = dist(u.x, u.y, a.to.x, a.to.y); }
  }
  if (down && d <= down && !a.down) a.down = {}; // (its landing spot is taken: sim/bodies.js)
  a.k = smooth(clamp(Math.min(a.t / CLIMB, down ? d / down : 1), 0, 1));
  a.h = fly.high * a.k;
  u.speed = fly.speed * (0.45 + 0.55 * a.k);
  const step = Math.min(d, u.speed * dt);
  const dx = a.to.x - u.x, dy = a.to.y - u.y;
  if (Math.abs(dx) > 6) setFacing(g, u, dx < 0 ? -1 : 1);
  u.state = 'walk';
  if (d > 0.01) { u.x += dx / d * step; u.y += dy / d * step; }
  // (a bomb needn't fall on his head: several copters over one man don't jostle for the same spot)
  if (d - step > (fly.bombs && !a.home ? fly.bombs.r * 0.5 : 3) && !(a.home && offMap(u))) return true;

  // there
  if (a.home) {
    if (u.routing) { u.remove = true; return true; }
    if (!a.loadT) a.loadT = g.time + fly.bombs.load;
    if (g.time >= a.loadT) { u.air = null; u.layer = 0; u.entered = false; u._flyAt = 0; }
    return true;
  }
  if (fly.bombs) {
    fireProjectile(g, u, { x: u.x, y: u.y, entity: null, kind: 'ground' }, 'bomb', fly.bombs.dmg * g.diff.dmgMul, { faction: 'invader', ownerType: u.type, splash: fly.bombs.r, arc: 0 });
    a.last = a.prey;
    a.lookT = 0;
    const next = --a.left > 0 ? aim(g, u) : null;
    if (next) { a.prey = next.prey; a.to = next.to; } else { a.home = true; a.prey = null; a.to = edgeFrom(u); }
    return true;
  }
  land(g, u, fly);
  return true;
}

function land(g, u, fly) {
  // on the very spot, where there is room for it, and at rest there: the crowd gives way, not it
  u.x = u._x0 = u.air.to.x; u.y = u._y0 = u.air.to.y;
  u.layer = u.air.floor;
  u.land = fly.duel ? landOrder(fly.duel) : null; // (its order is carried out; one who came for somebody goes on after him)
  u.air = null;
  u._landed = true;
  u.landT = g.time;
  u._squeezeT = 0; // (brushing past another ends with the flight)
  u._flyAt = g.time + REST;
  u.state = 'idle';
  if (u.layer === 1) { u.onRampart = true; u.rampartRaidUntil = g.time + 12; }
  emitRing(g.fx, u.x, u.y, { r0: 8, r1: fly.slam ? fly.slam.r : 26, life: 0.5, color: 'rgba(205, 180, 130, 0.9)', width: fly.slam ? 4 : 2.5 });
  emitBurst(g.fx, u.x, u.y, { count: fly.slam ? 14 : 7, kind: 'dust', color: '#d8cba6', speed: fly.slam ? 110 : 70, life: 0.6, size: 4, gravity: 40 });
  sfxAt(g, u, 'landing', u.type);
  const beneath = under(g, u);
  throwAside(g, u, beneath);
  if (!fly.slam) return;
  g.hitstop = Math.max(g.hitstop, 0.03);
  const hit = (d) => {
    if (!alive(d) || d.layer !== u.layer || dist(u.x, u.y, d.x, d.y) > fly.slam.r) return;
    if (!beneath.includes(d)) knockBack(g, u, d, fly.slam.push);
    applyDamage(g, { ref: d, kind: 'unit' }, fly.slam.dmg * g.diff.dmgMul, u.type);
  };
  g.defenderGrid.forEachInRadius(u.x, u.y, fly.slam.r, hit);
  hit(g.commander);
}

/** Shot down: it drops to the ground below. */
export function fallFromAir(g, u, dt) {
  const a = u.air;
  if (!a || !(a.h > 0)) return;
  a.fall = (a.fall || 0) + 420 * dt;
  a.h = Math.max(0, a.h - a.fall * dt);
  if (a.h > 0) return;
  emitBurst(g.fx, u.x, u.y, { count: 10, kind: 'dust', color: '#d8cba6', speed: 80, life: 0.6, size: 4, gravity: 40 });
  sfxAt(g, u, 'shotDown', u.type);
}
