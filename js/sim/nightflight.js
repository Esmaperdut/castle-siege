// KEEP & RAMPART - the Black Court's animals.
//
// DRAGONS (`fly.pass` in js/drownedMeta.js) hunt the Commander, and the player leads them. They circle outside, out of
// bowshot, until it is time; then a lane follows the Commander wherever he goes, along the wall he is on or nearest to.
// It stops, and a moment later they fly down it, one behind the other, and everybody in it is poisoned: his men, theirs,
// and the Commander if he is still there. Then they circle again. g.flight is the one flight they all make together.
//
// DRAKES (`scales`) run up a bare wall, no ladder needed.
import { cutClimber } from './castleRules.js';
import { WORLD_W, WORLD_H, besideDrop, isOnRampartSurface } from '../castles.js';
import { WORLD_SPEED, bodyRadius } from '../config.js';
import { clamp, dist, dirVec } from '../utils.js';
import { emitBurst, emitRing } from '../particles.js';
import { sfxAt, setFacing, toast } from './state.js';
import { invaderSolidAt, layer1Walkable, inCourtyard } from './movement.js';
import { endAttack } from './combat.js';
import { throwAside, under } from './knock.js';
import { worthClimbing } from './walkways.js';

// (the Commander walks in the player's own seconds, so these are counted in them)
export const FOLLOW = 6 * WORLD_SPEED;  // the lane follows him
export const LOCKED = 3 * WORLD_SPEED;  // it has stopped: time to step out
export const AGAIN = 26 * WORLD_SPEED;  // from one flight to the next
export const LANE = 33;                 // px to each side of its middle line
const LONGEST = 640, OUT = 60, FILE = 66; // px: of a lane; before and after it; from one dragon to the next
const POISON = { dps: 7.5, dur: 8 };
const AIR = 2;

const alive = (u) => u && !u.remove && !u.dead && u.state !== 'death';
const apart = (r, x, y) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
export const dragonsOf = (g) => g.invaders.filter((u) => u.cfg.fly && u.cfg.fly.pass && alive(u) && !u.routing);
const start = () => ({ state: 'wait', t: 0, nextAt: 0, lane: null, wall: null, told: false });

/** Prince Nerion's own dragon shot from under him: he goes on on foot. */
export function initNightRules(g) {
  g.flight = start();
  g.unhorsed = [];
  g.events.on('invaderDeath', ({ inv }) => { if (inv.cfg.rides) g.unhorsed.push({ x: inv.x, y: inv.y, type: inv.cfg.rides, roadId: inv.roadId, at: g.time + 0.7 }); });
}

/** The lane through (x, y): along the wall-walk he is on, or through him along the nearest one; from end `a` to end `b`. */
function laneAt(g, x, y, was) {
  let wall = null, bd = Infinity;
  for (const r of g.castle.ramparts) { const d = apart(r, x, y) - (r === was ? 14 : 0); if (d < bd) { bd = d; wall = r; } } // (not from one to the other at each step in a corner)
  const o = g.castle.outerRect, flat = wall.side === 'N' || wall.side === 'S', on = apart(wall, x, y) < 1;
  const c = flat ? (on ? wall.y + wall.h / 2 : y) : on ? wall.x + wall.w / 2 : x;
  const lo = flat ? o.x : o.y, hi = lo + (flat ? o.w : o.h), len = Math.min(LONGEST, hi - lo), from = clamp((flat ? x : y) - len / 2, lo, hi - len);
  return { wall, flat, a: flat ? { x: from, y: c } : { x: c, y: from }, b: flat ? { x: from + len, y: c } : { x: c, y: from + len }, len };
}

/** Where they circle: well clear of the walls, and of the HUD in the corners of the screen. The nearest of those to (x, y). */
function ringBy(g, x, y) {
  const all = [[104, 360], [1176, 360], [330, 38], [950, 38], [330, 684], [950, 684]].map(([px, py]) => ({ x: px, y: py, free: Math.min(...g.castle.ramparts.map((r) => apart(r, px, py))) }));
  const most = Math.max(...all.map((p) => p.free));
  return all.filter((p) => p.free > most - 40).reduce((p, q) => (dist(p.x, p.y, x, y) <= dist(q.x, q.y, x, y) ? p : q));
}

export function tickNight(g, dt) {
  for (const f of g.unhorsed.splice(0)) if (g.time < f.at) g.unhorsed.push(f); else onFoot(g, f);
  const F = g.flight, all = dragonsOf(g);
  if (!all.length) { if (F.state !== 'wait') Object.assign(F, start(), { told: F.told }); return; }
  F.t += dt;
  if (F.state === 'wait') {
    if (g.time < F.nextAt || !all.some((u) => u._ring && !u._run)) return;
    Object.assign(F, { state: 'follow', t: 0, wall: null });
    sfxAt(g, g.commander, 'takeWing', 'drowned_dragon');
    if (!F.told) { F.told = true; toast(g, 'THE DRAGONS FOLLOW YOUR COMMANDER', 'Lead them to your bowmen, or to where nobody stands', '#e0b8ff'); }
  }
  if (F.state === 'follow') {
    const c = g.commander, lane = laneAt(g, c.x, c.y, F.wall), lead = all.find((u) => u._ring) || all[0];
    F.wall = lane.wall;
    // (down it from the end nearer to them)
    if (dist(lead.x, lead.y, lane.b.x, lane.b.y) + (F.lane && F.lane.turned ? -30 : 30) < dist(lead.x, lead.y, lane.a.x, lane.a.y)) { [lane.a, lane.b] = [lane.b, lane.a]; lane.turned = true; }
    lane.ux = (lane.b.x - lane.a.x) / lane.len; lane.uy = (lane.b.y - lane.a.y) / lane.len;
    F.lane = lane;
    if (F.t < FOLLOW) return;
    F.state = 'locked'; F.t = 0;
    all.sort((p, q) => dist(p.x, p.y, lane.a.x, lane.a.y) - dist(q.x, q.y, lane.a.x, lane.a.y)).forEach((u, i) => {
      const back = OUT + i * FILE, x = lane.a.x - lane.ux * back, y = lane.a.y - lane.uy * back;
      u._run = { x, y, v: clamp(dist(u.x, u.y, x, y) / LOCKED, 60, 330), on: false };
      u._ring = null;
    });
    sfxAt(g, g.commander, 'takeWing', 'drowned_dragon');
    return;
  }
  if (F.state === 'locked' && F.t >= LOCKED && all.every((u) => !u._run || dist(u.x, u.y, u._run.x, u._run.y) < 14)) {
    F.state = 'dive';
    for (const u of all) if (u._run) Object.assign(u._run, { on: true, x: F.lane.b.x + F.lane.ux * OUT, y: F.lane.b.y + F.lane.uy * OUT });
  }
  if (F.state !== 'dive' || all.some((u) => u._run)) return;
  Object.assign(F, { state: 'wait', lane: null, nextAt: g.time + AGAIN });
}

/** One tick of a dragon: round and round outside, or on its way down the lane. */
export function passFlight(g, u, dt) {
  const fly = u.cfg.fly, a = u.air || (u.air = { t: 1, h: fly.high, k: 1, breath: 0, to: { x: u.x, y: u.y } });
  a.t += dt;
  u.layer = AIR;
  u.entered = true;
  u.onRampart = u.inCourt = false;
  u.state = 'walk';
  u.dbg = 'fly';
  let to, v = fly.speed * 1.25, over = false, low = 0;
  if (u.routing) {
    to = [{ x: u.x, y: -90 }, { x: u.x, y: WORLD_H + 90 }, { x: -90, y: u.y }, { x: WORLD_W + 90, y: u.y }].reduce((p, q) => (dist(u.x, u.y, p.x, p.y) <= dist(u.x, u.y, q.x, q.y) ? p : q));
    if (dist(u.x, u.y, to.x, to.y) < 12) { u.remove = true; return; }
  } else if (u._run) {
    to = u._run;
    v = to.on ? fly.speed : to.v;
    if (to.on) {
      const L = g.flight.lane, s = (u.x - L.a.x) * L.ux + (u.y - L.a.y) * L.uy;
      over = s > -20 && s < L.len + 10;
      if (over) breathe(g, u, L, s);
      if (dist(u.x, u.y, to.x, to.y) < 8) u._run = null;
    }
  }
  if (!to) {
    const r = u._ring || (u._ring = ringBy(g, u.x, u.y)), w = a.t * 1.15 + u.id * 2.1;
    to = { x: r.x + Math.cos(w) * 58, y: r.y + Math.sin(w) * (r.y === 360 ? 40 : 18) };
    if (r.y < 100) low = 24; // (at the top of the map: low, or nobody would see them)
  }
  const dx = to.x - u.x, dy = to.y - u.y, l = Math.hypot(dx, dy), step = Math.min(l, v * dt);
  if (l > 0.5) { u.x += dx / l * step; u.y += dy / l * step; }
  if (Math.abs(dx) > 8) setFacing(g, u, dx < 0 ? -1 : 1);
  u.speed = v;
  a.breath = clamp(a.breath + (over ? 4 : -3) * dt, 0, 1);
  a.h += (fly.high - 14 * a.breath - low - a.h) * Math.min(1, dt * 3);
  a.to.x = to.x; a.to.y = to.y;
}

/** Everybody in the lane below its mouth, friend or foe, on any floor. */
function breathe(g, u, L, s) {
  const at = s + 30, poison = (d) => {
    if (!alive(d) || d.layer === AIR || d.insideTower) return;
    const x = d.x - L.a.x, y = d.y - L.a.y;
    if (Math.abs(x * L.ux + y * L.uy - at) > 30 || Math.abs(x * L.uy - y * L.ux) > LANE) return;
    d.poisonT = POISON.dur;
    d.poisonDps = POISON.dps * g.diff.dmgMul;
  };
  for (const d of g.defenders) poison(d);
  for (const d of g.invaders) poison(d);
  poison(g.commander);
  if (g.time < (u._puffAt || 0)) return;
  u._puffAt = g.time + 0.07;
  if (s > 0 && s < L.len) emitBurst(g.fx, L.a.x + L.ux * at, L.a.y + L.uy * at - 6, { count: 2, kind: 'smoke', color: '#a988c9', speed: 34, life: 1.5, size: 8, gravity: -6 });
}

/** On his feet where his dragon came down, or as near to it as there is floor. */
function onFoot(g, f) {
  const u = g.spawnInvader(f.type, f.roadId, 'assault');
  if (!u) return;
  const R = bodyRadius(u);
  for (let r = 0; r < 200; r += 8) for (let k = 0; k < (r ? 12 : 1); k++) {
    const x = clamp(f.x, 30, WORLD_W - 30) + Math.cos(k * 0.5236) * r, y = clamp(f.y, 30, WORLD_H - 30) + Math.sin(k * 0.5236) * r;
    const up = layer1Walkable(g, x, y) && besideDrop(g.castle, x, y) >= R;
    if (!up && (invaderSolidAt(g, x, y) || x < 20 || y < 20 || x > WORLD_W - 20 || y > WORLD_H - 20)) continue;
    Object.assign(u, { x, y, _x0: x, _y0: y, layer: up ? 1 : 0, onRampart: up, entered: true, inCourt: !up && inCourtyard(g, x, y) });
    if (up) u.rampartRaidUntil = g.time + 12;
    throwAside(g, u, under(g, u));
    emitRing(g.fx, x, y, { r0: 8, r1: 46, life: 0.6, color: 'rgba(200, 140, 255, 0.95)', width: 3.5 });
    g.events.emit('unhorsed', { u });
    return;
  }
}

// ------------------------------------------------------------------ the drakes
const UP = 48; // px/s up the face of a wall
/** At the foot of a wall: up it goes. False where it cannot (a gate, no way down behind it, no room at the top). */
export function startScale(g, u, seg) {
  if (seg.inner || seg.kind !== 'wall' || g.breached.has(seg.id) || g.time < (u._noScale || 0)) return false;
  const R = bodyRadius(u), d = dirVec(seg.approachDir), slot = g.castle.dockSlots.find((s) => s.segmentId === seg.id);
  if (!slot || worthClimbing(g, slot)) for (const lat of [0, 16, -16, 32, -32, 48, -48]) {
    const x0 = u.x - d.y * lat, y0 = u.y + d.x * lat;
    for (let far = 16; far < 130; far += 6) {
      const x = x0 + d.x * far, y = y0 + d.y * far;
      if (!isOnRampartSurface(g.castle, x, y, g.breached, 5) || !layer1Walkable(g, x, y) || besideDrop(g.castle, x, y) < R) continue;
      if (g.invaders.some((o) => o.scale && dist(o.scale.x1, o.scale.y1, x, y) < R * 2 + 4) || g.sieges.some((s) => s.state === 'docked' && s.kind === 'ladder' && dist(s.x, s.y, x0, y0) < R + 14)) break;
      u.scale = { x0: u.x, y0: u.y, x1: x, y1: y, k: 0, len: Math.max(30, dist(u.x, u.y, x, y)), seg: seg.id, dir: seg.approachDir };
      u.climbing = true; u.climbT = 0; u.hackWait = false; u.dbg = 'scale';
      endAttack(u);
      sfxAt(g, u, 'landing', u.type);
      return true;
    }
  }
  u._noScale = g.time + 2;
  return false;
}
export function stepScale(g, u, dt) {
  const s = u.scale;
  s.k = u.climbT = Math.min(1, s.k + UP * dt / s.len);
  const fell = g.breached.has(s.seg) || u.state === 'death';
  if (!fell) {
    u.x = s.x0 + (s.x1 - s.x0) * s.k; u.y = s.y0 + (s.y1 - s.y0) * s.k;
    if (Math.abs(s.x1 - s.x0) > 8) setFacing(g, u, s.x1 < s.x0 ? -1 : 1);
    u.state = 'walk';
    u.phase = (u.phase + dt * 2.6) % 1;
    if (s.k < 1) return;
  } else { u.x = s.x0; u.y = s.y0; }
  u.scale = null; u.climbing = false; u.climbT = 0;
  if (fell) return;
  u.layer = 1; u.onRampart = true; u.rampartRaidUntil = g.time + 12;
  cutClimber(g, u);
  throwAside(g, u, under(g, u));
  emitBurst(g.fx, u.x, u.y, { count: 8, kind: 'dust', color: '#d8cba6', speed: 80, life: 0.5, size: 3.5, gravity: 40 });
  sfxAt(g, u, 'landing', u.type);
}
