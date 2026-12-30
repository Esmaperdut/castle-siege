// KEEP & RAMPART - the Black Court in the player's service (numbers: js/garrisons.js). They wound many; two things finish.
//
// MERCY       the Merciful Queen's circle: an enemy in it with less than a third of his health left dies on the spot.
// HEADSMAN    does the same to whoever his own blow leaves that badly hurt.  Neither works on the great ones.
// DRAKE       stands in the yard. When more enemies are up on a wall the Commander is not on than there are in the yard, it
//             runs straight up the inside of that wall, and comes down again when the wall is clear.
// DRAGON      stands in the yard. Every so often, if the Commander is on a wall with enemies at its foot, it flies along
//             that wall-walk and poisons them. It never leaves the castle; bows can reach it while it is in the air.
// THORNS      what the Thorn Wright closes hurts whoever strikes it, until it is stone again (g.patched[id].thorns).
import { getZoneAt, getZoneById, groundZoneBelow, isPointInZone, isOnCourtyardFloor, isOnStair, besideDrop } from '../castles.js';
import { bodyRadius, garrisonOf, worthOf } from '../config.js';
import { clamp, dist, dist2 } from '../utils.js';
import { emitBurst } from '../particles.js';
import { sfxAt, setFacing } from './state.js';
import { damageInvader, endAttack } from './combat.js';
import { layer1Walkable } from './movement.js';
import { findDefenderPath } from './nav.js';
import { marchDefender } from './defenders.js';

const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';

// ------------------------------------------------------------------ mercy
export const GREAT = 250; // health: from here on he is one of the great ones, and nobody's to finish
const dying = (u, share) => alive(u) && u.hp > 0 && u.maxHp <= GREAT && u.hp < u.maxHp * share && !u.insideTower;

function finish(g, u, by, aura) {
  u.ward = 0;
  damageInvader(g, u, 1e5, by, aura);
  g.mercies.push({ x: u.x, y: u.y, at: g.time });
  sfxAt(g, u, 'mercy');
}
/** The share of his health below which an enemy at (x, y) dies here and now; 0 outside the Queen's circle. */
export function mercyAt(g, x, y) {
  const m = garrisonOf(g).mercy, c = g.commander;
  return m && !c.dead && dist2(x, y, c.x, c.y) <= g.auraRadius * g.auraRadius ? m : 0;
}
export function tickMercy(g) {
  const m = garrisonOf(g).mercy, c = g.commander;
  while (g.mercies.length && g.time - g.mercies[0].at > 0.6) g.mercies.shift();
  if (!m || c.dead) return;
  g.invaderGrid.forEachInRadius(c.x, c.y, g.auraRadius, (u) => {
    if (!dying(u, m)) return;
    finish(g, u, 'defender_commander', true);
    g.stats.mercy = (g.stats.mercy || 0) + 1;
  });
}
/** The Headsman's blow has landed on `u`. */
export function behead(g, d, u) { if (dying(u, d.cfg.behead)) finish(g, u, d.type, !!d.buffed); }

// ------------------------------------------------------------------ the drake: up a wall from the inside, and down again
const UP = 62;       // px/s up the face of the wall, and down
const CLEAR = 3;     // s without an enemy on it before he leaves a wall
const LOOK = 0.4;    // s between two looks round
const upThere = (g, z, u) => alive(u) && u.layer === 1 && !u.insideTower && isPointInZone(g.castle, z, u.x, u.y, 4);

/** The wall that needs him more than his yard does: the most enemies up on it for each drake there; none the Commander is on, none of another yard. */
function wallFor(g, d, yard) {
  const c = g.commander, hers = !c.dead && c.layer === 1 ? getZoneAt(g.castle, c.x, c.y, 1, c.zoneId) : null;
  let best = null, most = 0;
  if (g.insideCount > 0) for (const u of g.invaders) if (alive(u) && u.layer === 0 && u.inCourt && isPointInZone(g.castle, yard, u.x, u.y, 4)) most += worthOf(u);
  for (const z of g.castle.zones) {
    if (z.layer !== 1 || z === hers || groundZoneBelow(g.castle, z) !== yard) continue;
    let n = 0, foe = null;
    for (const u of g.invaders) if (upThere(g, z, u)) { n += worthOf(u); if (!u.climbing) foe = u; }
    if (!foe) continue;
    const s = n / (1 + g.defenders.filter((o) => o !== d && o.face && o.face.zone === z.id && alive(o)).length);
    if (s > most) { most = s; best = { z, foe }; }
  }
  return best;
}
/** Where he goes up (or down) wall `z` from yard `yard`, by (x, y): `top` on the wall-walk, `foot` on the ground below it. */
function faceBy(g, d, z, yard, x, y) {
  const R = bodyRadius(d), at = [];
  for (const r of g.castle.ramparts) {
    if (!z.rects.some((q) => q.x < r.x + r.w && r.x < q.x + q.w && q.y < r.y + r.h && r.y < q.y + q.h)) continue;
    const flat = r.side === 'N' || r.side === 'S', lo = (flat ? r.x : r.y) + R, hi = lo + (flat ? r.w : r.h) - 2 * R;
    for (const way of [1, -1]) { // (down the screen or up it, right or left: whichever side of it is his yard)
      const edge = flat ? (way > 0 ? r.y + r.h : r.y) : way > 0 ? r.x + r.w : r.x, dir = flat ? (way > 0 ? 'up' : 'down') : way > 0 ? 'left' : 'right';
      for (let q = lo; q <= hi; q += 8) for (const deep of [R + 3, R + 12]) {
        const p = (out) => (flat ? { x: q, y: edge + way * out } : { x: edge + way * out, y: q });
        at.push({ top: p(-deep), foot: p(R + 5), dir, d: dist(x, y, p(0).x, p(0).y) + deep * 0.2 });
      }
    }
  }
  at.sort((a, b) => a.d - b.d);
  return at.find(({ top, foot }) => isPointInZone(g.castle, yard, foot.x, foot.y, 0) && isOnCourtyardFloor(g.castle, foot.x, foot.y, 10) && !isOnStair(g.castle, foot.x, foot.y, R)
    && isPointInZone(g.castle, z, top.x, top.y, 2) && layer1Walkable(g, top.x, top.y) && besideDrop(g.castle, top.x, top.y) >= R
    && !g.defenders.some((o) => o !== d && o.face && dist(o.face.top.x, o.face.top.y, top.x, top.y) < R * 2 + 4)) || null;
}
function post(g, d, p, layer, zoneId) {
  Object.assign(d, { postX: p.x, postY: p.y, postLayer: layer, zoneId, zoneTarget: null, zoneTargetKey: null });
}
function walkTo(g, d) {
  d.route = findDefenderPath(g, d.x, d.y, d.layer, d.postX, d.postY, d.postLayer);
  d.routeNavVer = g.nav ? g.nav.version : 0;
  d.routeT = 0; d.stuckT = 0;
}
/** Back to his own place in the yard; d.face is all he remembers of the wall. */
function goHome(g, d) {
  post(g, d, d.home, 0, d.home.zoneId);
  d.face = null; d.home = null;
  walkTo(g, d);
}
function climb(g, d, to, up, dir) {
  d.scale = { x0: d.x, y0: d.y, x1: to.x, y1: to.y, k: 0, up, dir, len: Math.max(24, dist(d.x, d.y, to.x, to.y)) };
  d.route = [];
  endAttack(d);
  sfxAt(g, d, 'landing', 'drowned_drake');
}
/** Running across the yard to a wall that needs him: he stops for nobody. */
export const onTheWay = (d) => !!d.face && d.layer === 0 && !d.face.up;
const BLOCKED = 1.2; // s without getting nearer before he turns on whoever is in his way
/** One tick of a Drake Rider. True: he is running to a wall or on the face of it, and that is all he does. */
export function tickDrake(g, d, dt) {
  const s = d.scale;
  if (s) {
    s.k = Math.min(1, s.k + UP * dt / s.len);
    d.x = s.x0 + (s.x1 - s.x0) * s.k; d.y = s.y0 + (s.y1 - s.y0) * s.k;
    if (Math.abs(s.x1 - s.x0) > 8) setFacing(g, d, s.x1 < s.x0 ? -1 : 1);
    d.state = 'walk'; d.phase = (d.phase + dt * 2.6) % 1;
    if (s.k < 1) return true;
    d.scale = null;
    const up = s.up && layer1Walkable(g, d.x, d.y); // (or the wall came down under him)
    d.layer = up ? 1 : 0;
    emitBurst(g.fx, d.x, d.y, { count: 8, kind: 'dust', color: '#d8cba6', speed: 80, life: 0.5, size: 3.5, gravity: 40 });
    sfxAt(g, d, 'landing', 'drowned_drake');
    if (up) { post(g, d, { x: d.x, y: d.y }, 1, d.face.zone); d.face.up = true; d.face.clearT = g.time; } else goHome(g, d);
    return false;
  }
  if (d.attacking && !d.hitFired) return false;
  const f = d.face, z = f && getZoneById(g.castle, f.zone);
  if (f && d.layer === 0) {
    if (f.up) { goHome(g, d); return false; } // (it came down, and he with it)
    if (dist(d.x, d.y, f.foot.x, f.foot.y) < 10 && layer1Walkable(g, f.top.x, f.top.y)) { climb(g, d, f.top, true, f.dir); return true; }
  }
  if (g.time < (d._lookT || 0)) return onTheWay(d) && runOn(g, d, dt);
  d._lookT = g.time + LOOK;
  if (f && d.layer === 1) {
    if (g.invaders.some((u) => upThere(g, z, u))) { f.clearT = g.time; return false; }
    if (g.time - f.clearT < CLEAR) return false;
    if (!f.down) { // the way down, from where he stands
      const p = faceBy(g, d, z, getZoneById(g.castle, d.home.zoneId), d.x, d.y);
      if (!p) return false;
      f.down = p;
      post(g, d, p.top, 1, z.id); walkTo(g, d);
    }
    if (dist(d.x, d.y, f.down.top.x, f.down.top.y) < 12) { climb(g, d, f.down.foot, false, { up: 'down', down: 'up', left: 'right', right: 'left' }[f.down.dir]); return true; }
    f.down = d.route && d.route.length ? f.down : null;
    return false;
  }
  if (d.layer !== 0 || (d.route && d.route.length && d.route[0].stair)) return false;
  const yard = getZoneById(g.castle, d.home ? d.home.zoneId : d.zoneId);
  if (!yard || yard.layer !== 0) return false;
  const go = wallFor(g, d, yard), p = go && (f && f.zone === go.z.id ? f : faceBy(g, d, go.z, yard, go.foe.x, go.foe.y));
  if (!p) { if (f) goHome(g, d); return false; }
  if (p === f) return runOn(g, d, dt);
  if (!d.home) d.home = { x: d.postX, y: d.postY, zoneId: d.zoneId };
  d.face = { zone: go.z.id, top: p.top, foot: p.foot, dir: p.dir, clearT: g.time, down: null, near: Infinity, nearT: g.time };
  post(g, d, p.foot, 0, yard.id);
  endAttack(d); d.targetId = null;
  walkTo(g, d);
  return runOn(g, d, dt);
}
function runOn(g, d, dt) {
  const f = d.face, left = dist(d.x, d.y, f.foot.x, f.foot.y);
  if (left < f.near - 3) { f.near = left; f.nearT = g.time; }
  if (g.time - f.nearT > BLOCKED) { goHome(g, d); d._lookT = g.time + 3; return false; }
  if (!(d.route && d.route.length)) walkTo(g, d);
  marchDefender(g, d, dt);
  return true;
}

// ------------------------------------------------------------------ the dragon
const LONGEST = 640; // px of wall at most
const AIR = 2;

/** The middle of the wall-walk `s` px along lane L. */
const onLane = (L, s) => {
  const v = L.from + clamp(s, 0, L.len), r = L.run.find((q) => v <= q.hi) || L.run.at(-1);
  return L.flat ? { x: v, y: r.mid } : { x: r.mid, y: v };
};
/** Every stretch of wall-walk the Commander stands on (two at a corner), end to end: `run`, its pieces; `out`, the side the enemy is on. */
function lanes(g) {
  const c = g.commander;
  if (c.dead || c.layer !== 1) return [];
  const all = g.castle.ramparts.map((r) => {
    const flat = r.side === 'N' || r.side === 'S';
    return { side: r.side, flat, lo: flat ? r.x : r.y, hi: flat ? r.x + r.w : r.y + r.h, mid: flat ? r.y + r.h / 2 : r.x + r.w / 2, half: (flat ? r.h : r.w) / 2, apart: Math.hypot(Math.max(r.x - c.x, 0, c.x - r.x - r.w), Math.max(r.y - c.y, 0, c.y - r.y - r.h)) };
  });
  const least = Math.min(...all.map((r) => r.apart)); // (on a tower: the nearest)
  return all.filter((r) => r.apart < least + 1).map((r) => {
    const run = [r], joins = (p, q) => q.side === p.side && Math.abs(q.mid - p.mid) < 40;
    for (let n; (n = all.find((q) => joins(run[0], q) && Math.abs(q.hi - run[0].lo) < 2)); ) run.unshift(n);
    for (let n; (n = all.find((q) => joins(run.at(-1), q) && Math.abs(q.lo - run.at(-1).hi) < 2)); ) run.push(n);
    const lo = run[0].lo + r.half, hi = Math.max(lo + 1, run.at(-1).hi - r.half), len = Math.min(LONGEST, hi - lo), from = clamp((r.flat ? c.x : c.y) - len / 2, lo, hi - len);
    return { run, flat: r.flat, out: r.side === 'N' || r.side === 'W' ? -1 : 1, half: r.half, from, len };
  });
}
/** Enemies at the foot of that wall, the climbers on it too: `f(u, s)`, s: how far along it. */
function atFoot(g, L, reach, f) {
  for (const u of g.invaders) {
    if (!alive(u) || u.insideTower || !(u.layer === 0 || u.climbing)) continue;
    const s = (L.flat ? u.x : u.y) - L.from, m = onLane(L, s), off = (L.flat ? u.y - m.y : u.x - m.x) * L.out;
    if (off > L.half - 14 && off < L.half + reach && s > -30 && s < L.len + 30) f(u, s);
  }
}
/** Is the straight way from p to q over the castle, all of it? */
function within(g, p, q) {
  const O = g.castle.outerRects || [g.castle.outerRect];
  for (let k = 0; k <= 1; k += 0.02) { const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k; if (!O.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)) return false; }
  return true;
}
/** The way between p and the point `s` of the lane, over the castle: straight, or by the nearest of the lane that is. (`home`: from there to p) */
function wayTo(g, L, p, s, home = false) {
  const to = onLane(L, s), end = home ? p : to;
  if (within(g, p, to)) return [end];
  let via = null;
  for (let q = 0; q <= L.len; q += 16) { const m = onLane(L, q); if ((!via || dist(p.x, p.y, m.x, m.y) < dist(p.x, p.y, via.x, via.y)) && within(g, p, m)) via = m; }
  return via ? [via, end] : [end];
}
/** Is it rested, and in the yard to take wing? (js/courtView.js shows it) */
export const dragonReady = (g, d) => !d.air && d.layer === 0 && g.time >= (d._flyAt ?? Infinity);

/** One tick of a Court Dragon. True: it is in the air. */
export function tickDragon(g, d, dt) {
  const w = d.cfg.fly.sweep;
  if (!d.air) {
    if (d._flyAt === undefined) { if (!(d.route && d.route.length)) d._flyAt = g.time + 2; return false; }
    if (!dragonReady(g, d) || (d.attacking && !d.hitFired) || g.time < (d._lookT || 0)) return false;
    d._lookT = g.time + LOOK;
    let L = null, most = w.least - 1;
    for (const l of lanes(g)) { let n = 0; atFoot(g, l, w.reach, () => { n++; }); if (n > most) { most = n; L = l; } }
    if (!L) return false;
    const [a, b] = [0, L.len].map((s) => onLane(L, s));
    L.back = dist(d.x, d.y, b.x, b.y) < dist(d.x, d.y, a.x, a.y); // (from the end nearer to it)
    d.air = { t: 0, h: 0, breath: 0, lane: L, s: null, way: wayTo(g, L, d, L.back ? L.len : 0) };
    d._flyAt = g.time + w.every;
    d.route = []; d.zoneTarget = null; d.zoneTargetKey = null; d.targetId = null;
    d.layer = AIR;
    endAttack(d);
    sfxAt(g, d, 'takeWing', 'drowned_dragon');
  }
  // `way`: there, and home again; between the two, `s` runs along the wall
  const a = d.air, L = a.lane, along = a.s !== null && a.s >= 0 && a.s <= L.len, home = a.s !== null && !along;
  a.t += dt;
  const v = w.speed * (along ? 1 : 1.35) * Math.min(1, 0.25 + a.t * 1.6);
  if (along) a.s += (L.back ? -1 : 1) * v * dt;
  const p = along ? onLane(L, a.s + (L.back ? -8 : 8)) : a.way[0], left = dist(d.x, d.y, p.x, p.y), k = Math.min(1, v * dt / (left || 1));
  if (Math.abs(p.x - d.x) > 4) setFacing(g, d, p.x < d.x ? -1 : 1);
  d.x += (p.x - d.x) * k; d.y += (p.y - d.y) * k;
  const last = home && a.way.length === 1;
  a.h += (w.high * (last ? clamp(left / 90, 0, 1) : 1) - a.h) * Math.min(1, dt * (last ? 7 : 3.2));
  a.breath = clamp(a.breath + (along ? 5 : -4) * dt, 0, 1);
  d.state = 'walk'; d.phase = (d.phase + dt * 1.1) % 1;
  d.speed = v;
  if (along) {
    breathe(g, d, L, w);
    if (a.s < 0 || a.s > L.len) a.way = wayTo(g, L, { x: d.postX, y: d.postY }, a.s, true);
    return true;
  }
  if (k < 1) return true;
  a.way.shift();
  if (a.way.length) return true;
  if (!home) { a.s = L.back ? L.len : 0; return true; }
  d.air = null;
  d.layer = 0; d.state = 'idle';
  emitBurst(g.fx, d.x, d.y, { count: 12, kind: 'dust', color: '#d8cba6', speed: 90, life: 0.6, size: 4, gravity: 40 });
  sfxAt(g, d, 'landing', 'drowned_dragon');
  return false;
}
function breathe(g, d, L, w) {
  const s0 = (L.flat ? d.x : d.y) - L.from, at = s0 + (L.back ? -24 : 24);
  atFoot(g, L, w.reach, (u, s) => { if (Math.abs(s - s0) < 40) Object.assign(u, { poisonT: w.dur, poisonDps: w.dps, poisonBy: d.type }); });
  if (g.time < (d._puffAt || 0)) return;
  d._puffAt = g.time + 0.04;
  const m = onLane(L, at);
  for (const o of [10, 42, 74]) { const off = (L.half + o) * L.out; emitBurst(g.fx, m.x + (L.flat ? 0 : off), m.y + (L.flat ? off : 0), { count: 1, kind: 'smoke', color: '#a988c9', speed: 22, life: 1, size: 6.5, gravity: -6 }); }
}

// ------------------------------------------------------------------ thorns
/** `inv` has struck wall `seg`. */
export function pricked(g, inv, seg) {
  const t = g.patched[seg.id] && g.patched[seg.id].thorns;
  if (!t) return;
  damageInvader(g, inv, t, 'thorns');
  emitBurst(g.fx, inv.x, inv.y - 12, { count: 3, kind: 'spark', color: '#d3d8e0', speed: 80, life: 0.25, size: 1.8 });
}
