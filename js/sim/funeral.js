// js/sim/funeral.js
// Mother Tallow's funeral (js/tallowDirector.js): it walks once round the castle, out of anybody's
// reach, and leaves a ring of lights behind it. The lights are set by her Mourners, one Mourner to a
// stretch of the ring: shoot him, and what he had not lit yet stays dark. Where the land closes the
// ring the funeral walks to the end of it and back, and lights every other stretch each way.
import { WORLD_W, WORLD_H } from '../castles.js';
import { dist } from '../utils.js';
import { emitBurst } from '../particles.js';
import { setFacing, sfxAt } from './state.js';
import { endAttack, tickLocomotion } from './combat.js';
import { findInvaderPath } from './nav.js';
import { invaderSolidAt, invaderNavigateTo } from './movement.js';
import { makeFreeRoads } from './freeRoads.js';

const OUT = 116, ROUND = 92; // px from the walls the ring is laid, and the radius of its corners
const EDGE = 50;             // ... and at least this far from the edge of the map
const STEP = 8;              // px between the points of the way round
const GAP = 42;              // px between two lights
const EACH = 4;              // lights to a Mourner
const PLANT = 1.5;           // s he takes to set one down

/** The way round the castle as far as the land allows, as points about STEP px apart; `closed`: all the way round. */
function wayRound(g) {
  const o = g.castle.outerRect, L = [];
  const x0 = Math.max(EDGE, o.x - OUT), y0 = Math.max(EDGE, o.y - OUT + 14), x1 = Math.min(WORLD_W - EDGE, o.x + o.w + OUT), y1 = Math.min(WORLD_H - EDGE, o.y + o.h + OUT);
  const line = (ax, ay, bx, by) => { const n = Math.hypot(bx - ax, by - ay); for (let d = 0; d < n; d += STEP) L.push({ x: ax + (bx - ax) * d / n, y: ay + (by - ay) * d / n }); };
  const bend = (cx, cy, a0) => { for (let a = 0; a < Math.PI / 2; a += STEP / ROUND) L.push({ x: cx + Math.cos(a0 + a) * ROUND, y: cy + Math.sin(a0 + a) * ROUND }); };
  line(x0 + ROUND, y0, x1 - ROUND, y0); bend(x1 - ROUND, y0 + ROUND, -Math.PI / 2);
  line(x1, y0 + ROUND, x1, y1 - ROUND); bend(x1 - ROUND, y1 - ROUND, 0);
  line(x1 - ROUND, y1, x0 + ROUND, y1); bend(x0 + ROUND, y1 - ROUND, Math.PI / 2);
  line(x0, y1 - ROUND, x0, y0 + ROUND); bend(x0 + ROUND, y0 + ROUND, Math.PI);
  // on open ground: a point in the crags or the river moves out, or in, to the nearest that isn't
  const mx = o.x + o.w / 2, my = o.y + o.h / 2;
  const open = (x, y) => x > 24 && y > 24 && x < WORLD_W - 24 && y < WORLD_H - 24 && !invaderSolidAt(g, x, y) && !invaderSolidAt(g, x, y + 12) && !invaderSolidAt(g, x, y - 12);
  const at = L.map((p) => {
    const d = Math.hypot(p.x - mx, p.y - my), ux = (p.x - mx) / d, uy = (p.y - my) / d;
    for (const k of [0, 10, -10, 20, -20, 32, -32, 44, -44, 56, -56]) if (open(p.x + ux * k, p.y + uy * k)) return { x: p.x + ux * k, y: p.y + uy * k };
    return null;
  });
  // the stretches of it that can be walked from end to end
  const step = (a, b) => {
    if (dist(a.x, a.y, b.x, b.y) < STEP * 3) return [b];
    const p = findInvaderPath(g, a.x, a.y, b.x, b.y);
    let len = 0, q = a;
    for (const w of p || []) { len += dist(q.x, q.y, w.x, w.y); q = w; }
    return p && len < 40 + 2.2 * dist(a.x, a.y, b.x, b.y) ? [...p, b] : null;
  };
  const known = at.filter(Boolean), runs = [];
  let run = null, broken = 0;
  known.forEach((p, i) => {
    const way = i ? step(known[i - 1], p) : null;
    if (way) run.push(...way); else { if (i) broken++; runs.push(run = [p]); }
  });
  const home = known.length > 2 && step(known.at(-1), known[0]);
  if (home && !broken) return { pts: [...runs[0], ...home], closed: true };
  if (home && runs.length > 1) runs[0] = [...runs.pop(), ...home, ...runs[0]];
  return { pts: runs.reduce((a, b) => (a.length >= b.length ? a : b), []), closed: false };
}

/** Lays the ring and sends the funeral in from the edge of the map, to be all the way round `lasts` s from now. */
export function startFuneral(g, rand, lasts) {
  g.nav.ensureBuilt(g);
  let { pts, closed } = wayRound(g);
  if (pts.length < 12) return null;
  if (closed) { const i = Math.floor(rand() * pts.length); pts = [...pts.slice(i), ...pts.slice(0, i)]; }
  if (rand() < 0.5) pts.reverse();
  const roads = makeFreeRoads(g), near = (p) => roads.reduce((a, b) => (dist(a.waypoints[1].x, a.waypoints[1].y, p.x, p.y) <= dist(b.waypoints[1].x, b.waypoints[1].y, p.x, p.y) ? a : b));
  // evenly spaced, with how far along each is
  const even = [pts[0]];
  for (const p of pts) { let q = even.at(-1); while (dist(q.x, q.y, p.x, p.y) >= STEP) { const d = dist(q.x, q.y, p.x, p.y); even.push(q = { x: q.x + (p.x - q.x) * STEP / d, y: q.y + (p.y - q.y) * STEP / d }); } }
  const n = Math.max(EACH, Math.floor(even.length * STEP / GAP / EACH) * EACH), candles = [];
  for (let i = 0; i < n; i++) { const k = Math.round((i + 0.5) * even.length / n); candles.push({ ...even[Math.min(k, even.length - 1)], k, lit: null, road: near(even[Math.min(k, even.length - 1)]) }); }
  // who lights what, and when: `at` is where along the whole walk the Mourner steps out
  const stretches = [], way = closed ? even : [...even, ...[...even].reverse()];
  for (let s = 0; s * EACH < n; s++) {
    const own = candles.slice(s * EACH, s * EACH + EACH), back = !closed && s % 2 === 1;
    stretches.push(back ? { at: 2 * even.length - own.at(-1).k, own: own.reverse() } : { at: own[0].k, own });
  }
  const first = near(way[0]).waypoints[0], lead = Math.ceil(dist(first.x, first.y, way[0].x, way[0].y) / STEP);
  const walk = [...Array.from({ length: lead }, (_, i) => ({ x: first.x + (way[0].x - first.x) * i / lead, y: first.y + (way[0].y - first.y) * i / lead })), ...way];
  for (const s of stretches) s.at += lead;
  return (g.funeral = { walk, stretches: stretches.sort((a, b) => a.at - b.at), candles, lasts, t: 0, toll: 0, walked: 0, x: first.x, y: first.y, facing: 1, on: true, midnight: null, road: near(way[0]) });
}

/** The funeral walks on. `stepOut(stretch)`: a Mourner leaves it to light his part of the ring. */
export function walkFuneral(g, dt, stepOut) {
  const F = g.funeral;
  if (!F || F.midnight != null) return;
  F.t += dt;
  F.toll = Math.min(1, F.t / F.lasts);
  const k = F.toll * (F.walk.length - 1), i = Math.min(F.walk.length - 2, Math.floor(k)), a = F.walk[i], b = F.walk[i + 1];
  F.x = a.x + (b.x - a.x) * (k - i); F.y = a.y + (b.y - a.y) * (k - i);
  F.walked = k * STEP;
  const ahead = F.walk[Math.min(F.walk.length - 1, i + 8)];
  if (Math.abs(ahead.x - F.x) > 14) F.facing = ahead.x > F.x ? 1 : -1;
  const near = (r) => dist(r.waypoints[1].x, r.waypoints[1].y, F.x, F.y);
  for (const r of makeFreeRoads(g)) if (near(r) < near(F.road)) F.road = r;
  while (F.stretches.length && F.stretches[0].at <= k + 3) stepOut(F.stretches.shift());
}

/** Lord Tallow is down: every light goes out. */
export function lightsOut(g) {
  for (const c of g.funeral.candles) {
    if (c.lit == null) continue;
    c.lit = null;
    emitBurst(g.fx, c.x, c.y - 10, { count: 4, kind: 'smoke', color: '#8d8794', speed: 16, life: 1.3, size: 4, gravity: -26 });
  }
}

/** A Mourner at his work: from light to light of his stretch. False once it is done, and he fights like the rest. */
export function mourn(g, u, dt) {
  const c = u.rite.own[u.rite.i];
  if (!c || g.funeral.midnight != null) { u.rite = null; return false; }
  endAttack(u);
  u.dbg = 'rite';
  if (dist(u.x, u.y, c.x, c.y) > 9) {
    u.rite.t = 0;
    invaderNavigateTo(g, u, c.x, c.y, u.speed, dt);
    tickLocomotion(u, dt, true, u.speed);
    return true;
  }
  tickLocomotion(u, dt, false, 0);
  setFacing(g, u, g.castle.outerRect.x + g.castle.outerRect.w / 2 > u.x ? 1 : -1);
  if ((u.rite.t += dt) < PLANT) return true;
  c.lit = g.time;
  sfxAt(g, c, 'candleLit', g.funeral.candles.filter((x) => x.lit != null).length, g.funeral.candles.length);
  u.rite.i++; u.rite.t = 0;
  emitBurst(g.fx, c.x, c.y - 8, { count: 6, kind: 'ember', color: '#ffc34a', speed: 34, life: 0.7, size: 1.8, gravity: -40 });
  return true;
}
