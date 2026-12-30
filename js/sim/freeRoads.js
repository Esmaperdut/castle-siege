// js/sim/freeRoads.js: armies come from anywhere
//
// A road is only used to come in by: from its first point, off the map, to its second, just inside.
// From there on everyone finds his own way (sim/flow.js). So an army that comes from anywhere needs
// no new rules, only more roads: one every STEP degrees round the castle, wherever the land lets
// somebody through to a wall. They are not in the castle's plan: a match makes them, and the
// director picks among them.
import { WORLD_W, WORLD_H } from '../castles.js';
import { clamp } from '../utils.js';
import { invaderSolidAt } from './movement.js';
import { getSegmentFlow, sampleFlow, engineWalks, CELL } from './nav.js';

const STEP = 5;         // degrees
const OFF = 48, IN = 34; // px off the map it starts, and inside it where the way is its own
const CORNER = 72;      // px it keeps from the corners of the map: those who come in side by side need the room
const SPREAD = 14;      // degrees either side of the one before, for those who come together (a warlord's own: `spread` in DIRECTORS)

/** Where the ray from the castle's middle at `deg` (0 = east, 90 = south) leaves the map. */
function edgeAt(g, deg) {
  const o = g.castle.outerRect, cx = o.x + o.w / 2, cy = o.y + o.h / 2, a = deg * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
  const t = Math.min(dx > 0 ? (WORLD_W - cx) / dx : dx < 0 ? -cx / dx : Infinity, dy > 0 ? (WORLD_H - cy) / dy : dy < 0 ? -cy / dy : Infinity);
  const x = cx + dx * t, y = cy + dy * t, horiz = x > 1 && x < WORLD_W - 1;
  return horiz ? { x: clamp(x, CORNER, WORLD_W - CORNER), y } : { x, y: clamp(y, CORNER, WORLD_H - CORNER) };
}

export function makeFreeRoads(g) {
  if (g.freeRoads) return g.freeRoads;
  g.nav.ensureBuilt(g);
  // (whoever comes in goes for the nearest wall or gate. A tower stands out at every corner, and takes two or
  // three times as long: most of an army would stand before those four)
  const walls = g.castle.segments.filter((s) => !s.inner && s.kind !== 'tower');
  g.freeRoads = [];
  for (let deg = 0; deg < 360; deg += STEP) {
    const e = edgeAt(g, deg);
    const horiz = e.x > 1 && e.x < WORLD_W - 1;
    // (straight in from the edge, whatever the bearing: a shallow one would creep along it)
    const nx = horiz ? 0 : Math.sign(e.x - WORLD_W / 2), ny = horiz ? Math.sign(e.y - WORLD_H / 2) : 0;
    const spawnPt = { x: e.x + nx * OFF, y: e.y + ny * OFF }, inside = { x: e.x - nx * IN, y: e.y - ny * IN };
    if (invaderSolidAt(g, inside.x, inside.y) || invaderSolidAt(g, e.x - nx * 4, e.y - ny * 4)) continue;
    let best = null, bd = Infinity;
    for (const s of walls) {
      const f = sampleFlow(g.nav.invGround, getSegmentFlow(g, s.id), inside.x, inside.y);
      if (f.ok && f.dist < bd) { bd = f.dist; best = s; }
    }
    if (!best || bd * CELL > 60 + 1.35 * Math.hypot(best.dockPoint.x - inside.x, best.dockPoint.y - inside.y)) continue; // (no long way round behind the crags)
    const road = { id: `free_${deg}`, deg, side: best.side, free: true, spawnPt, targetSegment: best.id, waypoints: [spawnPt, inside, { ...best.dockPoint }] };
    g.freeRoads.push(road);
    g.roadById.set(road.id, road);
  }
  return g.freeRoads;
}

/** The director's own pick: any bearing on that side, near the last for a while. */
export function freePick(g, rand, spread = SPREAD) {
  const last = new Map(); // side -> { deg, until }
  return (side) => {
    const all = makeFreeRoads(g), pool = side ? all.filter((r) => r.side === side) : all;
    const from = pool.length ? pool : all;
    let L = last.get(side);
    if (!L || g.time > L.until) last.set(side, L = { deg: from[Math.floor(rand() * from.length)].deg, until: g.time + 7 + rand() * 6 });
    const near = from.filter((r) => Math.abs(((r.deg - L.deg + 540) % 360) - 180) <= spread);
    return near[Math.floor(rand() * near.length)] || from[0];
  };
}

const LONGER = 1.25;     // a way in this much longer than the shortest will do, to stay with the others

/**
 * An engine's place comes first, then its way in. `roll` is where its people come from: of the
 * `places` still free ({ side, pt }) it gets the one with the shortest walk from there, and it
 * comes onto the map where the walk to that place is short, as near to `roll` as that allows.
 * (With the way in first, the last ladders had to go round the whole castle to a free place.)
 */
export function engineEntry(g, roll, places) {
  if (!places.length) return null;
  const from = engineWalks(g, roll.waypoints[1]);
  const place = places.map((p) => ({ p, d: from(p.pt) + (p.side === roll.side ? 0 : 1000) })).reduce((a, b) => (a.d <= b.d ? a : b)).p;
  const to = engineWalks(g, place.pt), ways = makeFreeRoads(g).map((r) => ({ r, d: to(r.waypoints[1]) }));
  const far = Math.min(...ways.map((w) => w.d)) * LONGER + 40, turn = (r) => Math.abs(((r.deg - roll.deg + 540) % 360) - 180);
  const near = ways.filter((w) => w.d <= far);
  return { place, road: near.length ? near.reduce((a, b) => (turn(a.r) <= turn(b.r) ? a : b)).r : roll };
}
