// KEEP & RAMPART - a warlord tells his flyers where to come down (`land` on a wave: js/siegeDirector.js).
//
// An order is a word, or { at, side }: a place of the castle, by the side the wave comes to unless it
// says another, or somebody to come down on.
//   gate  tower  wall  yard  keep      on top of the gate; the tower with most bowmen on it; the
//                                      wall-walk, at the head of their own ladder if one stands; the yard
//                                      just behind that side's gate or wall; the hold's door
//   bow  mason  commander              beside the nearest of them, on whatever floor he stands
// It is good for one landing: after it the flyer hunts as its kind does (sim/flight.js). Not there any
// more, or another flyer has it: the next nearest of the same, and failing all of them it does as it likes.
import { dist, dirVec } from '../utils.js';

const alive = (d) => d && !d.remove && !d.dead && d.state !== 'death';
const mid = (s) => ({ x: s.x + s.w * 0.5, y: s.y + s.h * 0.5 });
/** Those of a side; all of them where that side has none. */
const ofSide = (list, side) => { const a = list.filter((s) => s.side === side); return a.length ? a : list; };
const walls = (g, side) => ofSide(g.castle.segments.filter((s) => !s.inner && !g.breached.has(s.id)), side);

const PLACES = {
  gate: (g, side) => ofSide(g.castle.segments.filter((s) => s.kind === 'gate' && !s.inner && !g.breached.has(s.id)), side).map((s) => ({ ...mid(s), floor: 1 })),
  tower(g, side) {
    const near = walls(g, side).map(mid);
    const far = (t) => Math.min(...near.map((p) => dist(p.x, p.y, t.x, t.y)), 900);
    const bows = (t) => g.defenders.filter((d) => alive(d) && d.layer === 1 && d.cfg.ranged && dist(d.x, d.y, t.x, t.y) < t.r + 8).length;
    return g.castle.towers.map((t) => ({ x: t.x, y: t.y, floor: 1, s: far(t) - 120 * bows(t) }));
  },
  wall(g, side) {
    const ladder = (k) => g.sieges.some((s) => s.kind === 'ladder' && s.state === 'docked' && s.slotId === k.id);
    return ofSide(g.castle.dockSlots.filter((k) => !g.breached.has(k.segmentId)), side)
      .map((k) => ({ ...k.rampartPt, floor: 1, s: ladder(k) ? 0 : 1000 }));
  },
  yard: (g, side) => ofSide(g.castle.segments.filter((s) => !s.inner), side).map((s) => {
    const d = dirVec(s.approachDir), m = mid(s), k = (d.x ? s.w : s.h) * 0.5 + 50;
    return { x: m.x + d.x * k, y: m.y + d.y * k, floor: 0 };
  }),
  keep: (g) => g.keeps.filter((k) => k.hp > 0).map((k) => ({ x: k.def.x + k.def.w * 0.5, y: k.def.y + k.def.h + 20, floor: 0 })),
};
const PREY = { bow: (d) => d.cfg && d.cfg.ranged, mason: (d) => d.cfg && d.cfg.repair, commander: (d, g) => d === g.commander };

/** The order as given to one flyer. */
export const landOrder = (land, side) => ({ side, ...(typeof land === 'string' ? { at: land } : land), spot: null, who: null });

/** Where its order sends it: { prey, to, floor }, or null. `spotBy(x, y, floor, from)`: free ground there. */
export function orderedGoal(g, u, spotBy, room) {
  const o = u.land;
  if (PREY[o.at]) {
    // (the one it has picked, as long as he lives)
    const all = alive(o.who) ? [o.who] : [...g.defenders, g.commander].filter((d) => alive(d) && PREY[o.at](d, g)).sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y));
    for (const d of all) {
      const to = spotBy(d.x, d.y, d.layer, room(d));
      if (to) { o.who = d; return { prey: d, to, floor: d.layer }; }
    }
    return null;
  }
  // (the best of them for it, then the nearest)
  const far = (p) => (p.s || 0) + dist(u.x, u.y, p.x, p.y);
  const spots = PLACES[o.at](g, o.side).sort((a, b) => far(a) - far(b));
  if (o.spot) spots.unshift(o.spot); // (and the place it has picked, as long as there is room)
  for (const p of spots) {
    const to = spotBy(p.x, p.y, p.floor, 0);
    if (to) { o.spot = p; return { prey: null, to, floor: p.floor }; }
  }
  return null;
}
