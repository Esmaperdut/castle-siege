// js/sim/tomb.js
// What the dead of the Patient Dynasty do that nobody else does. One rule: death costs them time, not men.
//   As attackers   an Embalmer holds one great rite before the wall: a crowd of Mummies gets up, if he lives to end it.
//                  With Nebamun whoever falls leaves a small mark, and is woken there once, at half his
//                  health: a Soul Bird wakes one for each man you lose, the Great Hourglass
//                  (js/sim/hourglass.js) all of them. Boiling oil and powder burn the marks for good.
//                  Whoever was woken or got up like that pays no gold.
//   For the player whoever falls goes to the tomb under the Keep, which mends them one at a time (the
//                  dearer the longer), and walks from its door back to the post he had.
//   Beetle         digs in before a wall and comes up behind it;  Chariot: drives through a whole line
//   Mummy          whoever he grips stays where he is (in the player's service)
// The fallen are a list (g.fallen), not units: they cost nothing until somebody looks for one.
import { WORLD_W, WORLD_H, isOnCourtyardFloor, getZoneById, getZoneAt, isInCourtyardArea } from '../castles.js';
import { bodyRadius, DEFENDERS, garrisonOf } from '../config.js';
import { clamp, dist, dirVec } from '../utils.js';
import { emitBurst, emitRing } from '../particles.js';
import { getInvader, getSiege, getSegment, registerDefender, setFacing, sfxAt, nid, nearestLiveKeep } from './state.js';
import { inCourtyard, invaderSolidAt, layer1Walkable, invaderNavigateTo } from './movement.js';
import { applyDamage, beginAttack, endAttack, tickAttack, tickLocomotion } from './combat.js';
import { findPostSpot, musterDoor } from './defenders.js';
import { findDefenderPath, hasGridLOS } from './nav.js';
import { climbOut } from './undead.js';
import { knockBack } from './knock.js';
import { isHost } from '../garrisons.js';
import { layBlock } from './ramp.js';

export const VIOLET = '#b9a3e6';
const TAU = Math.PI * 2;
const HALF = 0.5;      // of his health: what a woken one gets up with
const SETTLED = 1.4;   // s he has lain there before anyone can wake him (his fall is over)
const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';

// ------------------------------------------------------------------ those who fell
export function initTombRules(g) {
  g.fallen = []; g.souls = []; g.digs = []; g.ramps = [];
  g.tomb = { line: [], t: 0 };
  if (g.faction !== 'tomb') return;
  g.events.on('invaderDeath', ({ inv, sourceType }) => {
    if (inv.block) layBlock(g, inv.x, inv.y, inv.block);
    if (inv._rite) for (const q of inv._rite.graves) emitBurst(g.fx, q.x, q.y, { count: 3, kind: 'dust', color: '#c9a865', speed: 45, life: 0.6, size: 3.2, gravity: 40 }); // (stopped in time)
    if (!g.directorMeta.wakes || inv.woken || !inv.cfg.wakes || sourceType === 'oil') return;
    // (one who fell off a ladder lies at the foot of it)
    const s = inv.climbT > 0 && inv.climbT < 1 && inv.ladderId ? getSiege(g, inv.ladderId) : null, at = s && s.foot;
    g.fallen.push({ id: inv.id, type: inv.type, x: at ? at.x : inv.x, y: at ? at.y : inv.y, layer: at ? 0 : inv.layer, facing: inv.facing, roadId: inv.roadId, segId: inv.segId, role: inv.role, at: g.time, by: null });
  });
  g.events.on('defenderDeath', ({ d }) => { if (g.invaders.some((u) => u.cfg.fly?.carries && alive(u))) g.souls.push({ x: d.x, y: d.y - (d.layer ? 4 : 0), at: g.time, by: null }); });
}

/** Fire on the ground: those who lie in it are gone for good. */
export function burnFallen(g, x, y, r) {
  if (!g.fallen.length) return;
  g.fallen = g.fallen.filter((f) => {
    if (dist(x, y, f.x, f.y) > r) return true;
    emitBurst(g.fx, f.x, f.y - 4, { count: 5, kind: 'ember', color: '#ffb43c', speed: 50, life: 0.7, size: 2.2, gravity: -40 });
    return false;
  });
}
/** Somebody else has taken this body (a zombie, the Late King). */
export const takeBody = (g, u) => { if (g.fallen.length) g.fallen = g.fallen.filter((f) => f.id !== u.id); };
export const ready = (g, f) => g.time - f.at > SETTLED;

/** He gets up where he lies, at half his health. False: the floor he lay on is gone, and so is he. */
export function wake(g, f) {
  g.fallen = g.fallen.filter((o) => o !== f);
  if (f.layer === 1 ? !layer1Walkable(g, f.x, f.y) : invaderSolidAt(g, f.x, f.y)) return false;
  const u = g.spawnInvader(f.type, f.roadId, f.role === 'carrier' ? 'assault' : f.role);
  if (!u) return false;
  u.x = f.x; u.y = f.y; u.layer = f.layer; u.onRampart = f.layer === 1;
  u.entered = true; u.woken = true; u.segId = f.segId; u.facing = f.facing;
  u.hp = Math.max(1, Math.round(u.maxHp * HALF));
  climbOut(g, u, 0.9, VIOLET);
  g.events.emit('woken', { u });
  return true;
}

// ------------------------------------------------------------------ the Embalmer
const FAR = [105, 90, 75, 60]; // px before his wall he stands, as far out as there is ground: any bow, crossbow or gun on that wall reaches him
const APART = 175; // px between two of them, where there is room
const ASIDE = [0, 50, -50, 100, -100, 150, -150, 200, -200]; // ... and px to one side, where there is none straight before it
/** Where he does his work: behind the rest, where only a shot reaches him. */
export function workPlace(g, u) {
  const s = getSegment(g, u.segId), d = dirVec(s.approachDir), own = ((u.id * 37) % 70) - 35, ax = s.dockPoint.x - d.x * 24, ay = s.dockPoint.y - d.y * 24;
  const others = g.invaders.filter((o) => o !== u && o._works && !o._riteOver && alive(o));
  g.nav.ensureBuilt(g);
  for (const apart of [APART, 120, 60, 0]) for (const r of FAR) for (const a of ASIDE) {
    const x = s.dockPoint.x - d.x * r - d.y * (own + a), y = s.dockPoint.y - d.y * r + d.x * (own + a);
    if (x > 36 && y > 44 && x < WORLD_W - 36 && y < WORLD_H - 20 && !invaderSolidAt(g, x, y) && hasGridLOS(g.nav.invGround, x, y, ax, ay) && !others.some((o) => dist(x, y, o._works.x, o._works.y) < apart)) return { x, y };
  }
  // (no room before that wall: where he came in)
  const near = (a) => ({ x: clamp(u.x - d.y * a, 36, WORLD_W - 36), y: clamp(u.y + d.x * a, 36, WORLD_H - 20) });
  return [0, APART, -APART].map(near).find((p) => !invaderSolidAt(g, p.x, p.y) && !others.some((o) => dist(p.x, p.y, o._works.x, o._works.y) < 120)) || near(0);
}
const RINGS = [[30, 8], [52, 13], [74, 18]]; // px round him, and how many get up there
/** Where they will get up: round him, the nearest first. */
function graves(g, u, count) {
  const out = [];
  for (const [r, n] of RINGS) for (let i = 0; i < n && out.length < count; i++) {
    const a = u.id + r + i * TAU / n, x = u.x + Math.cos(a) * r, y = u.y + Math.sin(a) * r * 0.72;
    if (x > 14 && y > 14 && x < WORLD_W - 14 && y < WORLD_H - 14 && !invaderSolidAt(g, x, y)) out.push({ x, y });
  }
  return out;
}
/**
 * The Embalmer's one great rite, his whole turn till it is over: out to his place, where the ground opens round
 * him for all to see; then a crowd of Mummies gets up at once. Killed before that, nobody does. After it he fights
 * like the others.
 */
export function holdRite(g, u, dt) {
  const c = u.cfg.rite;
  if (u._riteOver || !u.entered || u.routing) return false;
  if (!u._rite) {
    const at = u._works || (u._works = workPlace(g, u));
    if (dist(u.x, u.y, at.x, at.y) > 12) {
      u.dbg = 'rite-walk';
      invaderNavigateTo(g, u, at.x, at.y, u.speed, dt);
      tickLocomotion(u, dt, true, u.speed);
      return true;
    }
    u._rite = { k: 0, graves: graves(g, u, c.count) };
    sfxAt(g, u, 'embalm');
  }
  const r = u._rite;
  u.dbg = 'rite';
  beginAttack(u);
  tickAttack(u, dt, 0.8);
  r.k += dt / c.time;
  if (r.k < 1) return true;
  endAttack(u);
  u._rite = null; u._riteOver = true;
  for (const q of r.graves) {
    const m = g.spawnInvader(c.type, u.roadId, 'assault');
    if (!m) continue;
    m.x = q.x; m.y = q.y; m.entered = m.woken = true; m.segId = u.segId; // (woken: he pays nothing, and once is all he gets)
    climbOut(g, m, 0.9, VIOLET);
    g.events.emit('woken', { u: m });
  }
  sfxAt(g, u, 'embalm');
  emitRing(g.fx, u.x, u.y, { r0: 10, r1: 84, life: 0.7, color: 'rgba(185, 163, 230, 0.9)', width: 3.5 });
  return true;
}

// ------------------------------------------------------------------ the Soul Bird
const HOVER = 150, OFF = 60, SOUL_S = 12; // px from the wall it waits; px off the map it goes; s a soul waits for a bird
/** Its whole turn: it takes the soul of a man of yours who died, and brings it to one of its own who lies on the field. */
export function carrySouls(g, u, dt) {
  const fly = u.cfg.fly;
  const a = u.air || (u.air = { t: 1, h: fly.high * 0.6, k: 1, to: { x: u.x, y: u.y }, left: 0 });
  a.t += dt;
  a.h += clamp(fly.high - a.h, -40 * dt, 40 * dt);
  u.layer = 2; u.entered = true; u.dbg = 'souls'; u.state = 'walk';
  let to;
  if (u.routing) {
    to = [{ x: u.x, y: -OFF }, { x: u.x, y: WORLD_H + OFF }, { x: -OFF, y: u.y }, { x: WORLD_W + OFF, y: u.y }].reduce((p, q) => (dist(u.x, u.y, p.x, p.y) <= dist(u.x, u.y, q.x, q.y) ? p : q));
    if (dist(u.x, u.y, to.x, to.y) < 12) { u.remove = true; return; }
  } else if (u.soul) {
    if (u._bears && !g.fallen.includes(u._bears)) u._bears = null;
    if (!u._bears && g.time >= (u._lookAt || 0)) {
      u._lookAt = g.time + 0.4;
      let bd = Infinity;
      for (const f of g.fallen) { const d = ready(g, f) && !(f.by && alive(getInvader(g, f.by))) ? dist(u.x, u.y, f.x, f.y) : Infinity; if (d < bd) { bd = d; u._bears = f; } }
      if (u._bears) u._bears.by = u.id;
    }
    to = u._bears;
    if (to && dist(u.x, u.y, to.x, to.y) < 14) { if (wake(g, to)) sfxAt(g, u, 'soulHome'); u.soul = false; u._bears = null; to = null; }
  } else {
    let s = g.souls.find((o) => o.by === u.id);
    if (!s) { let bd = Infinity; for (const o of g.souls) { const d = o.by && alive(getInvader(g, o.by)) ? Infinity : dist(u.x, u.y, o.x, o.y); if (d < bd) { bd = d; s = o; } } if (s) s.by = u.id; }
    to = s;
    if (s && dist(u.x, u.y, s.x, s.y) < 14) { g.souls.splice(g.souls.indexOf(s), 1); u.soul = true; to = null; sfxAt(g, u, 'soulTaken'); }
  }
  if (!to) { // round and round before the wall
    const seg = getSegment(g, u.segId), d = seg ? dirVec(seg.approachDir) : { x: 0, y: 1 }, p = seg ? seg.dockPoint : u, w = a.t * 0.7 + u.id * 2.4;
    to = { x: clamp(p.x - d.x * HOVER, 40, WORLD_W - 40) + Math.cos(w) * 36, y: clamp(p.y - d.y * HOVER, 40, WORLD_H - 40) + Math.sin(w) * 26 };
  }
  const dx = to.x - u.x, dy = to.y - u.y, l = Math.hypot(dx, dy);
  if (l > 1) { const st = Math.min(l, fly.speed * dt); u.x += dx / l * st; u.y += dy / l * st; }
  if (Math.abs(dx) > 6) setFacing(g, u, dx < 0 ? -1 : 1);
  a.to.x = to.x; a.to.y = to.y;
}

// ------------------------------------------------------------------ the Grave Beetle
const DIG_SPEED = 24; // px/s under the ground
/** At the foot of a wall: down it goes. False where there is no floor behind it to come up on. */
export function startDig(g, u, seg) {
  if (seg.inner || u._noDig === seg.id) return false;
  const d = dirVec(seg.approachDir), q = seg.entryPoint, side = { x: -d.y, y: d.x };
  for (let far = 16; far <= 72; far += 8) for (const lat of [0, 14, -14, 28, -28]) {
    const j = lat + ((u.id * 7) % 13) - 6, x = q.x + d.x * far + side.x * j, y = q.y + d.y * far + side.y * j;
    if (!inCourtyard(g, x, y) || !isInCourtyardArea(g.castle, x, y, 8) || invaderSolidAt(g, x, y)) continue;
    const dig = { x0: u.x, y0: u.y, x1: x, y1: y, k: 0, len: Math.max(20, dist(u.x, u.y, x, y)), end: null };
    u.dig = dig; g.digs.push(dig);
    u.insideTower = true; // (out of everyone's sight and reach, as on a siege tower's stair)
    u.dbg = 'dig'; u.hackWait = false;
    endAttack(u);
    emitBurst(g.fx, u.x, u.y, { count: 10, kind: 'dust', color: '#c9a865', speed: 70, life: 0.7, size: 4, gravity: 40 });
    sfxAt(g, u, 'digIn');
    return true;
  }
  u._noDig = seg.id;
  return false;
}
export function stepDig(g, u, dt) {
  const h = u.dig;
  h.k = Math.min(1, h.k + DIG_SPEED * dt / h.len);
  u.x = h.x0 + (h.x1 - h.x0) * h.k; u.y = h.y0 + (h.y1 - h.y0) * h.k;
  u.state = 'walk';
  if (h.k < 1) return;
  h.end = g.time;
  u.dig = null; u.insideTower = false;
  u.landT = undefined;
  emitBurst(g.fx, u.x, u.y, { count: 14, kind: 'dust', color: '#c9a865', speed: 95, life: 0.8, size: 4.5, gravity: 40 });
  emitBurst(g.fx, u.x, u.y - 4, { count: 8, kind: 'debris', color: '#a98a4e', speed: 110, life: 0.6, size: 2.4, gravity: 220 });
  sfxAt(g, u, 'digOut');
}

// ------------------------------------------------------------------ the chariot
/** The way along (vx, vy) from (x, y) is floor for `len` px: how far it goes. */
function runOf(g, ours, x, y, vx, vy, len) {
  const free = ours ? (a, b) => isOnCourtyardFloor(g.castle, a, b, 8) : (a, b) => !invaderSolidAt(g, a, b) && a > 14 && b > 14 && a < WORLD_W - 14 && b < WORLD_H - 14;
  let l = 0;
  while (l < len && free(x + vx * (l + 8), y + vy * (l + 8))) l += 8;
  return l;
}
/** Through them and out on the other side, each struck once and thrown aside; then it needs a while to turn. True: its whole turn. */
export function driveThrough(g, u, dt) {
  const c = u.cfg.drive, ours = isHost(u.type);
  let r = u._drive;
  const foes = (x, y, rad, f) => {
    (ours ? g.invaderGrid : g.defenderGrid).forEachInRadius(x, y, rad, (o) => { if (alive(o) && o.layer === 0 && !o.insideTower && !o.climbing) f(o); });
    if (!ours && alive(g.commander) && g.commander.layer === 0 && dist(x, y, g.commander.x, g.commander.y) < rad) f(g.commander);
  };
  if (!r) {
    if (g.time < (u._driveAt || 0) || u.layer !== 0 || u.climbing || u.descending || (!ours && (!u.entered || u.routing))) return false;
    u._driveAt = g.time + 0.3;
    let best = null, most = 0;
    foes(u.x, u.y, c.to, (o) => {
      const d = dist(u.x, u.y, o.x, o.y);
      if (d < c.from || d > c.to) return;
      const vx = (o.x - u.x) / d, vy = (o.y - u.y) / d, len = runOf(g, ours, u.x, u.y, vx, vy, c.len);
      if (len < d + 34) return;
      let n = 0;
      foes(u.x + vx * len / 2, u.y + vy * len / 2, len / 2 + 20, (q) => { const a = (q.x - u.x) * vx + (q.y - u.y) * vy; if (a > 0 && a < len && Math.abs((q.x - u.x) * vy - (q.y - u.y) * vx) < c.wide + bodyRadius(q)) n++; });
      if (n > most) { most = n; best = { vx, vy, left: len, hit: new Set() }; }
    });
    if (!best) return false;
    r = u._drive = best;
    endAttack(u);
    sfxAt(g, u, 'chariot');
  }
  const st = Math.min(r.left, c.speed * dt);
  if (runOf(g, ours, u.x, u.y, r.vx, r.vy, 8) < 8) r.left = 0;
  else { u.x += r.vx * st; u.y += r.vy * st; r.left -= st; }
  if (Math.abs(r.vx) > 0.15) setFacing(g, u, r.vx < 0 ? -1 : 1);
  u.dbg = 'drive';
  tickLocomotion(u, dt, true, c.speed);
  foes(u.x + r.vx * 12, u.y + r.vy * 12, c.wide + 24, (o) => {
    if (r.hit.has(o) || dist(u.x + r.vx * 12, u.y + r.vy * 12, o.x, o.y) > c.wide + bodyRadius(o)) return;
    r.hit.add(o);
    const s = (o.x - u.x) * r.vy - (o.y - u.y) * r.vx > 0 ? 1 : -1;
    if (bodyRadius(o) <= 14) knockBack(g, { x: o.x - r.vy * s * 9 - r.vx * 5, y: o.y + r.vx * s * 9 - r.vy * 5 }, o, c.push); // (to the side it drives past him on)
    applyDamage(g, { ref: o, kind: 'unit' }, c.dmg * (ours ? 1 : g.diff.dmgMul), u.type, !!u.buffed);
    emitBurst(g.fx, o.x, o.y - 10, { count: 5, kind: 'spark', color: '#ffe6a8', speed: 100, life: 0.3, size: 2 });
  });
  if (r.left <= 0) { u._drive = null; u._driveAt = g.time + c.cd; }
  return true;
}

/** A Mummy's blow in the player's service: he has hold of him (the great ones tear themselves loose). */
export function grip(g, u, s) { if (alive(u) && bodyRadius(u) <= 14 && !u.climbing && !u.descending && u.layer !== 2) u.gripT = s; }

// ------------------------------------------------------------------ the tomb under the Keep
export const TOMB_GOLD_PER_S = 8;       // gold of soldier it mends in a second
const HANDS = 1.5;                      // ... times this with an Embalmer standing in the yard
export const mendTime = (type) => DEFENDERS[type].cost / TOMB_GOLD_PER_S;
/** Will this one who has just fallen be back? */
export const goesToTomb = (g, d) => !!garrisonOf(g).tomb && isHost(d.type) && !(d.lifeT > 0);
export function toTomb(g, d) {
  g.tomb.line.push({ type: d.type, x: d.postX, y: d.postY, layer: d.postLayer, zoneId: d.zoneId, postId: d.postId, need: mendTime(d.type), at: g.time, from: { x: d.x, y: d.y }, door: nearestLiveKeep(g, d.x, d.y).def.door });
  g.stats.mended = (g.stats.mended || 0) + 1;
}
export const tombPace = (g) => (g.defenders.some((d) => d.cfg.mends && alive(d)) ? HANDS : 1);
/** s until everybody in it is out again. */
export const tombWait = (g) => Math.max(0, g.tomb.line.reduce((a, e) => a + e.need, 0) - g.tomb.t) / tombPace(g);

export function tickTomb(g, dt) {
  if (g.souls.length) g.souls = g.souls.filter((s) => g.time - s.at < SOUL_S);
  if (g.digs.length) g.digs = g.digs.filter((h) => h.end === null || g.time - h.end < 9);
  const T = g.tomb, first = T.line[0];
  if (!first) return;
  T.t += dt * tombPace(g);
  if (T.t < first.need) return;
  if (!comeBack(g, first)) { T.t = first.need; return; } // (nowhere to stand: he waits for room)
  T.line.shift();
  T.t = 0;
}

/**
 * Back to his post, or as near to it as there is floor left: out of the Keep's door, or from `from` { x, y, layer }.
 * Null with nowhere to stand.
 */
export function comeBack(g, e, from = null) {
  const cfg = DEFENDERS[e.type];
  let { x, y, layer, zoneId } = e;
  let spot = findPostSpot(g, x, y, layer, null, e.type, undefined, true);
  if (!spot) { // (the wall he stood on is gone)
    const at = musterDoor(g, x, y, layer).door;
    spot = findPostSpot(g, at.x, at.y, 0, null, e.type);
    layer = 0;
  }
  if (!spot) return null;
  ({ x, y } = spot);
  if (zoneId && getZoneById(g.castle, zoneId)?.layer !== layer) zoneId = (getZoneAt(g.castle, x, y, layer) || {}).id || null;
  const muster = from ? { door: from } : musterDoor(g, x, y, layer), door = muster.door;
  const d = {
    id: nid(g), type: e.type, cfg, x: door.x, y: door.y, layer: door.layer,
    postX: x, postY: y, postLayer: layer, zoneId, zoneTarget: null, zoneTargetKey: null,
    facing: 1, state: 'walk', phase: 0, animT: g.rng.next(), atkT: 0, atkDur: cfg.atkDur, hitFired: false, attacking: false,
    hp: cfg.hp, maxHp: cfg.hp, flash: 0, buffed: false, buffRate: 1, deathT: 0, remove: false,
    route: muster.route || findDefenderPath(g, door.x, door.y, door.layer, x, y, layer), routeNavVer: g.nav ? g.nav.version : 0,
    oilCd: 0, targetId: null, onTower: false, rangeMult: 1, postId: null, postOnTower: false,
  };
  if (cfg.ranged) { const post = { id: nid(g), x, y, layer, ownerId: d.id }; g.posts.push(post); d.postId = post.id; }
  registerDefender(g, d);
  g.stats.served[d.type]--; // (the same man)
  emitRing(g.fx, d.x, d.y, { r0: 4, r1: 26, life: 0.6, color: 'rgba(150, 180, 235, 0.9)', width: 2.5 });
  if (!from) sfxAt(g, d, 'riseOurs');
  return d;
}
