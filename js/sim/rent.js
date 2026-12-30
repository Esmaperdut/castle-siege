// js/sim/rent.js
// Queen Tiaret's Collector: before a big assault he drives up to one gate under a white pennon, names the
// rent, waits, and drives off again. To pay, the Commander stands on that gate till the coin under him is
// full, from the moment the Collector comes in sight. He is not one of g.invaders: nobody shoots at a man
// under that flag. What he says stands in a bubble over him (js/tombView.js).
import { dist, dirVec, clamp } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { sfx, sfxAt } from './state.js';
import { getSegmentFlow, sampleFlow, CELL } from './nav.js';
import { makeFreeRoads } from './freeRoads.js';
import { invaderSolidAt } from './movement.js';

const SPEED = 92, BACK = 40;     // px/s; px before the gate he stops
export const WAITS = 12, PAY_S = 1.4; // s he waits; s the Commander stands there to pay
const LAST = 4;                  // s before he goes his gong sounds again
const NEAR = 30;                 // px from the gate's middle the Commander must be

/** The gate he drives to: one still standing on `side` first, then any gate, then any wall. */
export function rentGate(g, side) {
  const c = g.castle.segments.filter((s) => !s.inner);
  const k = (s) => (g.breached.has(s.id) ? 4 : 0) + (s.kind === 'gate' ? 0 : s.kind === 'tower' || s.corner ? 9 : 2) + (s.side === side ? 0 : 1);
  return c.slice().sort((a, b) => k(a) - k(b))[0];
}
export const payPoint = (seg) => ({ x: seg.x + seg.w / 2, y: seg.y + seg.h / 2 });

/** `sends`: what she sends if he goes without, [[type, how many]]; done(paid) returns what he says as he goes, [first line, second line]. */
export function sendCollector(g, side, rent, sends, done) {
  const seg = rentGate(g, side);
  const roads = makeFreeRoads(g), at = seg.dockPoint;
  const road = roads.reduce((a, r) => (dist(r.spawnPt.x, r.spawnPt.y, at.x, at.y) < dist(a.spawnPt.x, a.spawnPt.y, at.x, at.y) ? r : a), roads[0]);
  if (!road) { done(false); return null; }
  g.collector = { x: road.spawnPt.x, y: road.spawnPt.y, seg, rent, sends, done, says: null, rung: false, trail: [{ ...road.spawnPt }], state: 'comes', t: 0, ring: 0, facing: 1, anim: 0, pays: payPoint(seg) };
  return g.collector;
}

function moveTo(g, c, x, y, step) {
  const dx = x - c.x, dy = y - c.y, l = Math.hypot(dx, dy) || 1, k = Math.min(1, step / l);
  c.x += dx * k; c.y += dy * k;
  if (Math.abs(dx) > 1) c.facing = dx < 0 ? -1 : 1;
  c.anim += step / 40;
}

export function tickCollector(g, dt) {
  const c = g.collector;
  if (!c) return;
  c.t += dt;
  if (c.state !== 'goes' && payRent(g, c, dt)) return;
  if (c.state === 'comes') {
    const d = dirVec(c.seg.approachDir), to = { x: c.seg.dockPoint.x - d.x * BACK, y: c.seg.dockPoint.y - d.y * BACK };
    const f = sampleFlow(g.nav.invGround, getSegmentFlow(g, c.seg.id), c.x, c.y), far = dist(c.x, c.y, to.x, to.y);
    // (near enough to the gate, but to one side of it: over to its middle, if nothing stands in between)
    const by = f.ok && f.dist * CELL < BACK, shut = by && invaderSolidAt(g, c.x + (to.x - c.x) / far * 14, c.y + (to.y - c.y) / far * 14);
    if (far < 6 || shut || c.t > 16) {
      c.state = 'waits'; c.t = 0;
      if (d.x) c.facing = d.x;
      sfxAt(g, c, 'rentCalled');
      return;
    }
    const v = by ? to : far > 60 && f.ok && (f.vx || f.vy) ? { x: c.x + f.vx * 20, y: c.y + f.vy * 20 } : far > 60 && c.trail.length < 2 ? { x: c.seg.dockPoint.x, y: c.seg.dockPoint.y } : to;
    moveTo(g, c, v.x, v.y, SPEED * dt);
    const last = c.trail[c.trail.length - 1];
    if (dist(last.x, last.y, c.x, c.y) > 24) c.trail.push({ x: c.x, y: c.y });
    return;
  }
  if (c.state === 'waits') {
    if (!c.rung && c.t > WAITS - LAST) { c.rung = true; sfxAt(g, c, 'rentLast'); }
    if (c.t < WAITS) return;
    sfx(g, 'rentRefused');
    leave(c, false);
    return;
  }
  // back the way he came
  const p = c.trail[c.trail.length - 1];
  if (!p) { g.collector = null; return; }
  if (dist(c.x, c.y, p.x, p.y) < 5) c.trail.pop();
  else moveTo(g, c, p.x, p.y, SPEED * 1.25 * dt);
}

function leave(c, paid) {
  c.state = 'goes'; c.t = 0; c.paid = paid;
  c.says = c.done(paid);
}
/** The Commander on the coin, with gold enough: it fills, and full it is paid. True: paid. */
function payRent(g, c, dt) {
  const u = g.commander, on = !u.dead && dist(u.x, u.y, c.pays.x, c.pays.y) < NEAR;
  c.ring = clamp(c.ring + (on && g.gold >= c.rent ? dt / PAY_S : -dt * 2), 0, 1);
  if (c.ring < 1) return false;
  g.gold -= c.rent;
  g.stats.rent = (g.stats.rent || 0) + c.rent;
  emitPopup(g.fx, c.pays.x, c.pays.y - 34, `-${c.rent}g PAID`, '#ffe9a6', 14, { priority: true });
  emitRing(g.fx, c.pays.x, c.pays.y, { r0: 10, r1: 50, life: 0.6, color: 'rgba(255, 226, 132, 0.95)', width: 3 });
  emitBurst(g.fx, c.pays.x, c.pays.y - 10, { count: 14, kind: 'spark', color: '#ffd24a', speed: 110, life: 0.6, size: 2.4, gravity: 160 });
  sfx(g, 'rentPaid');
  leave(c, true);
  return true;
}
