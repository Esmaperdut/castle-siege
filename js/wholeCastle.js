// js/wholeCastle.js: a castle all of which can fall
//
// The game already knows how a named stretch of wall cracks, falls, is walked through and is
// mended. So nothing new is needed for a castle to be fully destructible, only that ALL of its
// outer wall is such stretches:
//   bays     the curtain between two corners, cut into stretches of about BAY px;
//   corners  a tower with the stair in it and the bit of wall on both sides, one piece. When it
//            falls the castle itself changes (no tower, no stair, a shorter wall, open ground).
// A match gets its own copy of the castle, as that changes under it.
import { CASTLES, CASTLE_LIST, prepareCastle } from './castles.js';

const BAY = 74;
const HP_PER_PX = 8.5;     // (a plain curtain wall has 6.3: 760 on 120 px. There are twelve pieces to hold here, not four)
const TOWER_HP = 2200;

const SIDES = {
  N: { dir: 'down', word: 'North' }, S: { dir: 'up', word: 'South' }, W: { dir: 'right', word: 'West' }, E: { dir: 'left', word: 'East' },
};
const WORDS = { NW: 'North-West', NE: 'North-East', SW: 'South-West', SE: 'South-East' };

/** The points the rest of the game wants of a stretch of wall. */
function points(side, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2;
  if (side === 'N') return { dockPoint: { x: cx, y: y - 34 }, entryPoint: { x: cx, y: y + h + 14 }, rampartPoint: { x: cx, y: y + 18 } };
  if (side === 'S') return { dockPoint: { x: cx, y: y + h + 34 }, entryPoint: { x: cx, y: y - 14 }, rampartPoint: { x: cx, y: y + h - 18 } };
  if (side === 'W') return { dockPoint: { x: x - 36, y: cy }, entryPoint: { x: x + w + 16, y: cy }, rampartPoint: { x: x + 16, y: cy } };
  return { dockPoint: { x: x + w + 36, y: cy }, entryPoint: { x: x - 16, y: cy }, rampartPoint: { x: x + w - 16, y: cy } };
}

/** The ground a corner stands on: its bit of the north or south wall, and of the west or east one. */
function cornerFoot(o, T, n, w, wx, wy) {
  return [{ x: w ? o.x : o.x + o.w - wx, y: n ? o.y : o.y + o.h - T, w: wx, h: T }, { x: w ? o.x : o.x + o.w - T, y: n ? o.y : o.y + o.h - wy, w: T, h: wy }];
}

/** The piece of wall an engine's place stands at: it goes when that piece falls. */
function pieceAt(c, { side, rampartPt: p }) {
  const off = (s) => Math.min(...(s.corner ? s.corner.foot : [s]).map((r) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h))));
  return c.segments.filter((s) => s.side === side || s.corner).reduce((a, b) => (off(a) <= off(b) ? a : b));
}

/** A square castle with four corner towers, all of it breakable. */
export function whole(base, id, name, subtitle) {
  const c = structuredClone(base);
  Object.assign(c, { id, name, subtitle, whole: true, description: 'Every wall and every tower of it can fall.' });
  const o = c.outerRect, k = c.courtyard, T = c.wallThickness;
  c.segments = c.segments.filter((s) => s.kind === 'gate');
  // corners: as far along both walls as the stair in them reaches
  for (const t of c.towers) {
    const n = t.y < k.y + k.h / 2, w = t.x < k.x + k.w / 2, at = (n ? 'N' : 'S') + (w ? 'W' : 'E');
    const st = c.stairs.find((s) => (s.y < k.y + k.h / 2) === n && (s.x < k.x + k.w / 2) === w);
    const r = t.r, side = w ? 'W' : 'E';
    const box = { x: t.x - r, y: t.y - r, w: r * 2, h: r * 2 };
    c.segments.push({
      id: t.id, name: `${WORDS[at]} Tower`, kind: 'tower', side, ...box, maxHp: TOWER_HP, approachDir: SIDES[side].dir, ...points(side, box.x, box.y, box.w, box.h),
      entryPoint: { x: w ? k.x + st.w + 6 : k.x + k.w - st.w - 6, y: n ? k.y + st.h + 6 : k.y + k.h - st.h - 6 }, rampartPoint: { x: t.x, y: t.y },
      corner: { tower: t.id, stair: st.id, n, w, wx: T + st.w, wy: T + st.h, foot: [...cornerFoot(o, T, n, w, T + st.w, T + st.h), box] },
    });
  }
  // bays
  const reach = T + c.stairs[0].w;
  const run = (side, a, b) => {
    const horiz = side === 'N' || side === 'S', n = Math.max(1, Math.round((b - a) / BAY)), len = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const p = a + i * len;
      const r = horiz ? { x: p, y: side === 'N' ? o.y : o.y + o.h - T, w: len, h: T } : { x: side === 'W' ? o.x : o.x + o.w - T, y: p, w: T, h: len };
      c.segments.push({ id: `${side}${Math.round(p)}`, name: `${SIDES[side].word} Wall`, kind: 'wall', side, ...r, maxHp: Math.round(len * HP_PER_PX), approachDir: SIDES[side].dir, ...points(side, r.x, r.y, r.w, r.h) });
    }
  };
  for (const side of ['N', 'S']) {
    const g = c.segments.find((s) => s.kind === 'gate' && s.side === side);
    run(side, o.x + reach, g.x); run(side, g.x + g.w, o.x + o.w - reach);
  }
  for (const side of ['W', 'E']) run(side, o.y + reach, o.y + o.h - reach);
  for (const sl of c.dockSlots) sl.segmentId = pieceAt(c, sl).id;
  // the wall as its four strips and the yard: a corner can be taken out of it
  c.outerRects = [{ ...k, yard: true }, ...c.ramparts.map(({ x, y, w, h }) => ({ x, y, w, h }))];
  c.courtyardRects = [{ ...k }];
  for (const r of c.approachRoads) { const s = c.segments.filter((q) => q.side === r.side).reduce((a, b) => (Math.hypot(a.dockPoint.x - r.waypoints.at(-1).x, a.dockPoint.y - r.waypoints.at(-1).y) <= Math.hypot(b.dockPoint.x - r.waypoints.at(-1).x, b.dockPoint.y - r.waypoints.at(-1).y) ? a : b)); r.targetSegment = s.id; }
  return c;
}

/** This match's own copy. */
export function ownCopy(castle) {
  const c = structuredClone(CASTLES[castle.id]);
  delete c.zones; delete c.zoneById; delete c.ladderSpots;
  prepareCastle(c);
  for (const sp of c.ladderSpots) sp.segmentId = pieceAt(c, sp).id; // (the two of a pair may stand at two pieces)
  c.plan = { towers: c.towers, stairs: c.stairs, ramparts: c.ramparts.map((r) => ({ ...r })), courtyardRects: c.courtyardRects, zoneTowers: c.zones.map((z) => z.towerIds) };
  return c;
}

/** The castle as it stands: its plan, less the corners that lie in ruins. (Its zones and slots stay: the wall beside them stands.) */
export function standing(castle, ruins) {
  const plan = castle.plan, o = castle.outerRect;
  const gone = new Set(ruins.flatMap((s) => [s.corner.tower, s.corner.stair]));
  castle.towers = plan.towers.filter((t) => !gone.has(t.id)).map((t) => ({ ...t }));
  castle.stairs = plan.stairs.filter((s) => !gone.has(s.id));
  castle.zones.forEach((z, i) => { z.towerIds = plan.zoneTowers[i].filter((t) => !gone.has(t)); z.towers = castle.towers.filter((t) => z.towerIds.includes(t.id)); });
  castle.ramparts.forEach((r, i) => Object.assign(r, plan.ramparts[i]));
  castle.courtyardRects = plan.courtyardRects.slice();
  for (const { corner: { n, w, wx, wy, foot } } of ruins) {
    for (const r of castle.ramparts) {
      if (r.w > r.h) { // a north or south wall
        if ((r.y < o.y + o.h / 2) !== n) continue;
        if (w) { const x1 = r.x + r.w; r.x = Math.max(r.x, o.x + wx); r.w = x1 - r.x; } else r.w = Math.min(r.x + r.w, o.x + o.w - wx) - r.x;
      } else {
        if ((r.x < o.x + o.w / 2) !== w) continue;
        if (n) { const y1 = r.y + r.h; r.y = Math.max(r.y, o.y + wy); r.h = y1 - r.y; } else r.h = Math.min(r.y + r.h, o.y + o.h - wy) - r.y;
      }
    }
    castle.courtyardRects.push({ ...foot[0], ruin: true }, { ...foot[1], ruin: true });
  }
  castle.outerRects = [castle.outerRects[0], ...castle.ramparts.map(({ x, y, w, h }) => ({ x, y, w, h }))];
}

const open = whole(CASTLES.stonekeep, 'openkeep', 'Stonekeep, Unbound', 'Every stone can fall');
CASTLES.openkeep = open;
delete open.zones; delete open.zoneById; delete open.ladderSpots;
CASTLE_LIST.push(prepareCastle(open));
