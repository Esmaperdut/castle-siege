// js/wholeCastle.js: a castle all of which can fall
//
// The game already knows how a named stretch of wall cracks, falls, is walked through and is
// mended. So nothing new is needed for a castle to be fully destructible, only that ALL of its
// outer wall is such stretches:
//   bays     the curtain between two corners, cut into stretches of about BAY px;
//   corners  a tower with the stair in it and the bit of wall on both sides, one piece;
//   bastions a tower in the middle of a wall.
// What stands on a stretch or against it goes down with it: `takes` names its tower and its stair.
// Then the castle itself changes (no tower, no stair; at a corner a shorter wall and open ground).
// js/castles.js has it made for every castle marked `whole`; its plan there names only the gates.
// A match gets its own copy of the castle, as that changes under it.

const BAY = 74;
const HP_PER_PX = 8.5;     // (a plain curtain wall has 6.3: 760 on 120 px. There are twelve pieces to hold here, not four)
const TOWER_HP = 2200;
const TOO_SHORT = 40;     // a bit of wall this short between a corner and a gate goes with the corner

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

/** A square castle with a tower at each corner, all of it breakable. */
export function makeWhole(c) {
  const o = c.outerRect, k = c.courtyard, T = c.wallThickness, asked = c.dockSlots || [];
  c.dockSlots = []; // one at each bay, for ladders or a siege tower; the corners have a stair behind them, and are for the rams
  const isCorner = (t) => Math.min(Math.abs(t.x - o.x), Math.abs(t.x - o.x - o.w)) < T && Math.min(Math.abs(t.y - o.y), Math.abs(t.y - o.y - o.h)) < T;
  // corners: as far along both walls as the stair in them reaches, or to a gate just beyond it
  for (const t of c.towers.filter(isCorner)) {
    const n = t.y < k.y + k.h / 2, w = t.x < k.x + k.w / 2, at = (n ? 'N' : 'S') + (w ? 'W' : 'E');
    const st = c.stairs.reduce((a, b) => (Math.hypot(a.topPt.x - t.x, a.topPt.y - t.y) <= Math.hypot(b.topPt.x - t.x, b.topPt.y - t.y) ? a : b));
    const r = t.r, side = w ? 'W' : 'E';
    const box = { x: t.x - r, y: t.y - r, w: r * 2, h: r * 2 };
    const toGate = (s0, far, len) => { // (`s0`: the wall it is on; `far`: does the wall run on up the page's numbers?)
      const horiz = s0 === 'N' || s0 === 'S', from = horiz ? o.x : o.y, all = horiz ? o.w : o.h;
      const free = c.segments.filter((s) => s.kind === 'gate' && s.side === s0).map((s) => { const a = (horiz ? s.x : s.y) - from; return far ? a : all - a - (horiz ? s.w : s.h); });
      const d = Math.min(...free);
      return d - len < TOO_SHORT ? d : len;
    };
    const wx = toGate(n ? 'N' : 'S', w, T + st.w), wy = toGate(side, n, T + st.h);
    c.segments.push({
      id: t.id, name: `${WORDS[at]} Tower`, kind: 'tower', side, ...box, maxHp: TOWER_HP, approachDir: SIDES[side].dir, ...points(side, box.x, box.y, box.w, box.h),
      entryPoint: { x: w ? k.x + st.w + 6 : k.x + k.w - st.w - 6, y: n ? k.y + st.h + 6 : k.y + k.h - st.h - 6 }, rampartPoint: { x: t.x, y: t.y },
      takes: { tower: t.id, stair: st.id }, corner: { n, w, wx, wy, foot: [...cornerFoot(o, T, n, w, wx, wy), box] },
    });
  }
  // bastions: the drum out to its face, and the wall behind it
  for (const t of c.towers.filter((q) => !isCorner(q))) {
    const n = t.y < k.y + k.h / 2, y = n ? t.y - t.r : o.y + o.h - T, h = n ? o.y + T - y : t.y + t.r - y;
    c.segments.push({ id: t.id, name: t.name, kind: 'tower', side: n ? 'N' : 'S', x: t.x - t.r, y, w: t.r * 2, h, maxHp: TOWER_HP, approachDir: n ? 'down' : 'up', ...points(n ? 'N' : 'S', t.x - t.r, y, t.r * 2, h), rampartPoint: { x: t.x, y: t.y }, takes: { tower: t.id },
      entryPoint: { x: t.x, y: n ? t.y + t.r + 14 : t.y - t.r - 14 }, bulge: { x: t.x - t.r, y: n ? o.y + T : t.y - t.r, w: t.r * 2, h: n ? t.y + t.r - o.y - T : o.y + o.h - T - t.y + t.r } }); // (`bulge`: where the drum stands out into the yard)
  }
  // bays
  const run = (side, a, b) => {
    const horiz = side === 'N' || side === 'S', mine = asked.filter((s) => s.side === side), types = mine.length ? [...new Set(mine.flatMap((s) => s.types))] : ['ladder', 'tower'], n = Math.max(1, Math.round((b - a) / BAY)), len = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const p = a + i * len;
      const r = horiz ? { x: p, y: side === 'N' ? o.y : o.y + o.h - T, w: len, h: T } : { x: side === 'W' ? o.x : o.x + o.w - T, y: p, w: T, h: len };
      const id = `${side}${Math.round(p)}`, at = points(side, r.x, r.y, r.w, r.h);
      c.segments.push({ id, name: `${SIDES[side].word} Wall`, kind: 'wall', side, ...r, maxHp: Math.round(len * HP_PER_PX), approachDir: SIDES[side].dir, ...at });
      const st = c.stairs.find((s) => !c.segments.some((q) => q.takes?.stair === s.id) && (horiz ? Math.abs(s.y + (side === 'N' ? 0 : s.h) - at.entryPoint.y) < 20 && s.x > r.x - 8 && s.x + s.w < r.x + r.w + 8 : false));
      if (st) c.segments.at(-1).takes = { stair: st.id };
      const foot = { N: { y: o.y - 30 }, S: { y: o.y + o.h + 30 }, W: { x: o.x - 30 }, E: { x: o.x + o.w + 30 } }[side];
      c.dockSlots.push({ id: `at_${id}`, side, approachDir: SIDES[side].dir, types, groundPt: { ...at.dockPoint, ...foot }, rampartPt: { ...at.rampartPoint }, segmentId: id });
    }
  };
  for (const side of ['N', 'S', 'W', 'E']) {
    // the wall between what is there already: corners, gates, bastions; a stair in the middle of it has a bay of its own
    const horiz = side === 'N' || side === 'S', from = horiz ? o.x : o.y, len = horiz ? o.w : o.h, cor = (f) => c.segments.filter((s) => s.corner && (horiz ? s.corner.n === (side === 'N') : s.corner.w === (side === 'W')) && f(s.corner));
    const [c0] = cor((q) => (horiz ? q.w : q.n)), [c1] = cor((q) => (horiz ? !q.w : !q.n)), reach = (q) => (horiz ? q.corner.wx : q.corner.wy);
    const there = c.segments.filter((s) => !s.corner && s.side === side).map((s) => (horiz ? [s.x, s.x + s.w] : [s.y, s.y + s.h])).sort((a, b) => a[0] - b[0]);
    let a = from + reach(c0);
    for (const [p, q] of [...there, [from + len - reach(c1), 0]]) {
      const cuts = !horiz ? [] : c.stairs.filter((s) => s.x > a - 8 && s.x + s.w < p + 8 && (s.y < k.y + k.h / 2) === (side === 'N')).flatMap((s) => [s.x, s.x + s.w]).sort((u, v) => u - v);
      const marks = [a, ...cuts.filter((v) => v - a > 8 && p - v > 8), p];
      for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > 1) run(side, marks[i - 1], marks[i]);
      a = q;
    }
    // no bay at all (a gate between two corners): the places the plan has there, on the corners' walls
    if (!c.segments.some((s) => s.kind === 'wall' && s.side === side)) for (const s of asked.filter((q) => q.side === side)) {
      const on = c.segments.find((q) => q.corner && q.corner.foot.some((r) => s.rampartPt.x >= r.x && s.rampartPt.x <= r.x + r.w && s.rampartPt.y >= r.y && s.rampartPt.y <= r.y + r.h));
      if (on) c.dockSlots.push({ ...s, segmentId: on.id });
    }
  }
  // the wall as its four strips and the yard: a corner can be taken out of it
  c.outerRects = [{ ...k, yard: true }, ...c.ramparts.map(({ x, y, w, h }) => ({ x, y, w, h }))];
  c.courtyardRects = [{ ...k }];
  for (const r of c.approachRoads) { const s = c.segments.filter((q) => q.side === r.side).reduce((a, b) => (Math.hypot(a.dockPoint.x - r.waypoints.at(-1).x, a.dockPoint.y - r.waypoints.at(-1).y) <= Math.hypot(b.dockPoint.x - r.waypoints.at(-1).x, b.dockPoint.y - r.waypoints.at(-1).y) ? a : b)); r.targetSegment = s.id; }
  return c;
}

/** The castle as it stands: its plan, less what went down with the stretches `ruins`. (Its zones and slots stay: the wall beside them stands.) */
export function standing(castle, ruins) {
  const plan = castle.plan, o = castle.outerRect;
  const gone = new Set(ruins.flatMap((s) => [s.takes.tower, s.takes.stair]));
  castle.towers = plan.towers.filter((t) => !gone.has(t.id)).map((t) => ({ ...t }));
  castle.stairs = plan.stairs.filter((s) => !gone.has(s.id));
  castle.zones.forEach((z, i) => { z.towerIds = plan.zoneTowers[i].filter((t) => !gone.has(t)); z.towers = castle.towers.filter((t) => z.towerIds.includes(t.id)); });
  castle.ramparts.forEach((r, i) => Object.assign(r, plan.ramparts[i]));
  castle.courtyardRects = plan.courtyardRects.slice();
  castle.fallen = plan.towers.filter((t) => ruins.some((s) => s.bulge && s.takes.tower === t.id)); // (bastions in ruins)
  for (const { corner: { n, w, wx, wy, foot } } of ruins.filter((s) => s.corner)) {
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
