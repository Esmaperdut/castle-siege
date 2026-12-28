// js/wholeCastle.js: a castle all of which can fall
//
// The game already knows how a named stretch of wall cracks, falls, is walked through and is
// mended. So nothing new is needed for a castle to be fully destructible, only that ALL of its
// outer wall is such stretches:
//   corners  where two walls meet: the tower and the stair in it, if any, and the bit of wall on both sides, one piece;
//   notches  a corner that points into the yard, where a wing meets the body of the castle: with the wall that leads to it;
//   joints   a tower over the step between two runs of one wall, with the end of both;
//   bastions a tower in the middle of a wall;
//   bays     the rest of the curtain, cut into stretches of about BAY px (or the one the plan names there).
// The walls are the plan's `ramparts`, so a castle may have any shape made of straight ones.
// Walls the plan says `stands: true` don't fall: the hold's own, and one behind the outer wall.
// Where nobody can stand before a wall (a river under it) there is nothing to cut: it can't be struck.
// What stands on a stretch or against it goes down with it: `takes` names its tower and its stair.
// Then the castle itself changes (no tower, no stair; at a corner a shorter wall and open ground).
// js/castles.js has it made for every castle marked `whole`; its plan there names only the gates.
// A match gets its own copy of the castle, as that changes under it.
// (`side` of a stretch is whose front it belongs to, as in the plan; which way it faces is its `approachDir`.)

const BAY = 74;
const HP_PER_PX = 8.5;     // (a plain curtain wall has 6.3: 760 on 120 px. There are a dozen pieces or more to hold here, not four)
const TOWER_HP = 2200;
const RAM = 24;            // px a ram needs beside a causeway's parapet
const NOTCH_WALL = 60;     // px of wall at least that go with a notch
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

const FACES = { down: 'N', up: 'S', right: 'W', left: 'E' };
/** Which way a stretch faces. */
export const faceOf = (s) => FACES[s.approachDir];
const horizontal = (r) => r.side === 'N' || r.side === 'S';
const within = (x, y, r, pad = 0) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** Where two walls meet. `x, y` is the point out in the field; a notch's is the one its two wings close in. */
function meetings(c, T) {
  const all = [];
  for (const H of c.ramparts.filter((r) => horizontal(r) && !r.stands)) for (const V of c.ramparts.filter((r) => !horizontal(r))) {
    // (the block is part of both walls, or of `V` alone, where `H` only comes up to it from inside)
    const upTo = V.side === 'E' ? H.x + H.w === V.x : V.x + V.w === H.x;
    const x = upTo ? V.x : Math.max(H.x, V.x), y = Math.max(H.y, V.y);
    if ((!upTo && Math.min(H.x + H.w, V.x + V.w) - x < T) || Math.min(H.y + H.h, V.y + V.h) - y < T) continue;
    const n = H.side === 'N', w = V.side === 'W';
    const notch = (H.x + H.w / 2 > x + T / 2) !== w;
    const p = { x: w ? x : x + T, y: n ? y : y + T }, block = { x, y, w: T, h: T };
    all.push({ H, V, n, w, notch, ...p, block, stair: c.stairs.find((s) => within(s.topPt.x, s.topPt.y, block)) });
  }
  for (const t of c.towers) { // (each at the nearest one, if any is near)
    const m = all.filter((q) => Math.abs(t.x - q.x) < T && Math.abs(t.y - q.y) < T).sort((a, b) => Math.hypot(t.x - a.x, t.y - a.y) - Math.hypot(t.x - b.x, t.y - b.y))[0];
    if (m) m.tower = t;
  }
  for (const m of all) if (!m.stair && m.tower) m.stair = c.stairs.find((s) => within(s.topPt.x, s.topPt.y, { x: m.tower.x - m.tower.r, y: m.tower.y - m.tower.r, w: m.tower.r * 2, h: m.tower.r * 2 }));
  // (in the order of the plan's towers, then those without)
  const at = (m) => (m.tower ? c.towers.indexOf(m.tower) : c.towers.length);
  return all.sort((a, b) => at(a) - at(b));
}

/** Any castle of straight walls, all of it breakable. `inParapet(castle, x, y, pad)`: is that in or by the parapet of its causeway? */
export function makeWhole(c, inParapet) {
  const T = c.wallThickness, asked = c.dockSlots || [], yards = c.courtyardRects || [c.courtyard];
  c.dockSlots = []; // one at each bay, for ladders or a siege tower; the corners have a stair behind them, and are for the rams
  const met = meetings(c, T), corners = met.filter((m) => !m.notch), notches = met.filter((m) => m.notch);
  const walls = c.ramparts.filter((r) => !r.stands), named = c.segments.filter((s) => s.kind === 'wall' && !s.inner);
  const joints = c.towers.filter((t) => !met.some((m) => m.tower === t)).flatMap((t) => walls.flatMap((a) => walls.filter((b) => horizontal(a) && a.side === b.side && a.x + a.w === b.x && a.y !== b.y && Math.abs(t.x - b.x) < t.r && within(t.x, t.y, a, t.r) && within(t.x, t.y, b, t.r)).map((b) => ({ t, a, b }))));
  const bastions = c.towers.filter((t) => !met.some((m) => m.tower === t) && !joints.some((j) => j.t === t) && walls.some((r) => within(t.x, t.y, r)));
  const dry = (p) => !(c.cliffs || []).some((r) => within(p.x, p.y, r, 4));
  const askedOn = (r) => asked.filter((s) => s.approachDir === SIDES[r.side].dir && within(s.rampartPt.x, s.rampartPt.y, r));
  const group = (r) => (r.zoneGroup ? { side: askedOn(r)[0]?.side || r.zoneGroup, zoneGroup: r.zoneGroup } : { side: r.side });
  const arm = (r) => (r.zoneGroup ? `${SIDES[r.zoneGroup].word} Arm, ` : ''); // (a castle with wings has several walls of a name)
  const span = (r, q) => (horizontal(r) ? [q.x, q.x + q.w] : [q.y, q.y + q.h]);
  const gatesOn = (r) => c.segments.filter((s) => s.kind === 'gate' && faceOf(s) === r.side && within(s.rampartPoint.x, s.rampartPoint.y, r));
  const bastionsOn = (r) => bastions.filter((t) => within(t.x, t.y, r)).map((t) => ({ x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 }));
  const wallOf = (m, r) => m.H === r || m.V === r;

  // corners: as far along both walls as the stair or the tower in them reaches, or to whatever comes just beyond
  const corner = (m) => {
    const { n, w, tower: t, stair: st, H, V } = m;
    const reach = (r, plus) => {
      const far = r === H ? w : n, from = r === H ? m.x : m.y; // (`far`: does the wall run on up the page's numbers?)
      const len = Math.max(T + plus, t ? Math.abs((r === H ? t.x : t.y) - from) + t.r : 0);
      const off = (q) => { const [a, b] = span(r, q); return far ? a - from : from - b; };
      const nt = r === H && notches.find((q) => q.H === r);
      if (nt) return Math.min(len, off(nt.block) - NOTCH_WALL);
      const d = Math.min(...[...gatesOn(r), ...bastionsOn(r), ...notches.filter((q) => q.V === r).map((q) => q.block)].map(off));
      return d - len < TOO_SHORT ? d : len;
    };
    return Object.assign(m, { wx: reach(H, st ? st.w : 0), wy: reach(V, st && !V.stands ? st.h : 0) });
  };
  corners.forEach(corner);
  // (what would be left between two corners of a short wall goes with the one that has no stair)
  for (const a of corners) for (const b of corners) if (a.w && !b.w && a.H === b.H) {
    const left = b.x - b.wx - a.x - a.wx;
    if (left < TOO_SHORT && left !== 0) (a.stair ? b : a).wx += left;
  }
  for (const m of corners) {
    const { n, w, tower: t, stair: st, H, V, wx, wy } = m;
    const foot = [{ x: w ? m.x : m.x - wx, y: n ? m.y : m.y - T, w: wx, h: T }, { x: w ? m.x : m.x - T, y: n ? m.y : m.y - wy, w: T, h: wy }];
    // it is struck from the side, or from the front if its side is not an outer one of the castle
    const on = m.x === (w ? c.outerRect.x : c.outerRect.x + c.outerRect.w) ? V : H;
    const box = t ? { x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 } : { ...foot[on === H ? 0 : 1] };
    const yard = { x: w ? m.x + T : m.x - T, y: n ? m.y + T : m.y - T };
    c.segments.push({
      id: t ? t.id : `corner_${m.x}_${m.y}`, name: yards.length > 1 ? t?.name || `${arm(on)}${(n ? 'N' : 'S') + (w ? 'W' : 'E')} Corner` : `${WORDS[(n ? 'N' : 'S') + (w ? 'W' : 'E')]} Tower`, kind: t ? 'tower' : 'wall', ...group(on), ...box,
      maxHp: t ? TOWER_HP : Math.round(Math.max(wx, wy) * HP_PER_PX), approachDir: SIDES[on.side].dir, ...points(on.side, box.x, box.y, box.w, box.h),
      entryPoint: { x: yard.x + (w ? 1 : -1) * ((st ? st.w : 20) + 6), y: yard.y + (n ? 1 : -1) * ((st ? st.h : 20) + 6) }, ...(t ? { rampartPoint: { x: t.x, y: t.y } } : {}),
      takes: { ...(t ? { tower: t.id } : {}), ...(st ? { stair: st.id } : {}) }, corner: { n, w, wx, wy, yard, foot: t ? [...foot, box] : foot },
    });
  }
  // joints
  for (const { t, a, b } of joints) {
    const drum = { x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 }, foot = [{ x: drum.x, y: a.y, w: b.x - drum.x, h: a.h }, { x: b.x, y: b.y, w: drum.x + drum.w - b.x, h: b.h }, drum];
    const n = a.side === 'N', y = Math.min(...foot.map((f) => f.y)), box = { x: drum.x, y, w: drum.w, h: Math.max(...foot.map((f) => f.y + f.h)) - y };
    c.segments.push({ id: t.id, name: t.name, kind: 'tower', ...group(a), ...box, maxHp: TOWER_HP, approachDir: SIDES[a.side].dir, ...points(a.side, box.x, box.y, box.w, box.h), rampartPoint: { x: t.x, y: t.y },
      takes: { tower: t.id }, corner: { n, w: true, yard: { x: b.x, y: n ? y + box.h : y }, notch: true, joint: true, foot } });
  }
  // bastions: the drum out to its face, and the wall behind it
  for (const t of bastions) {
    const r = walls.find((q) => within(t.x, t.y, q)), d = SIDES[r.side].dir;
    const drum = { x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 }, box = { ...drum }, bulge = { ...drum };
    if (r.side === 'N') { box.h = r.y + T - box.y; bulge.y = r.y + T; bulge.h = t.y + t.r - r.y - T; }
    if (r.side === 'S') { box.y = r.y; box.h = t.y + t.r - r.y; bulge.h = r.y - bulge.y; }
    if (r.side === 'W') { box.w = r.x + T - box.x; bulge.x = r.x + T; bulge.w = t.x + t.r - r.x - T; }
    if (r.side === 'E') { box.x = r.x; box.w = t.x + t.r - r.x; bulge.w = r.x - bulge.x; }
    // (a scrap of wall beside it, up to the next gate or tower or the end of the wall, goes with it, or with the narrower of two)
    const flat = horizontal(r), [p, q] = flat ? ['x', 'w'] : ['y', 'h'], a0 = box[p], b0 = a0 + box[q];
    const others = [...gatesOn(r).map((o) => [...span(r, o), Infinity]), ...bastions.filter((o) => o !== t && within(o.x, o.y, r)).map((o) => [o[p] - o.r, o[p] + o.r, Math.min(o[p] + o.r, r[p] + r[q]) - Math.max(o[p] - o.r, r[p])])];
    const wide = Math.min(b0, r[p] + r[q]) - Math.max(a0, r[p]), goes = (o, gap) => gap > 0 && gap < TOO_SHORT && (o[2] > wide || (o[2] === wide && o[0] < a0));
    const before = others.filter((o) => o[1] <= a0 + 1).sort((u, v) => v[1] - u[1])[0], after = others.filter((o) => o[0] >= b0 - 1).sort((u, v) => u[0] - v[0])[0];
    const from = Math.max(r[p], before && goes(before, a0 - before[1]) ? before[1] : a0), to = Math.min(r[p] + r[q], after && goes(after, after[0] - b0) ? after[0] : b0);
    box[p] = from; box[q] = to - from;
    const at = points(r.side, box.x, box.y, box.w, box.h), st = flat && c.stairs.find((s) => within(s.topPt.x, s.topPt.y, box) && !c.segments.some((o) => o.takes?.stair === s.id));
    if (!dry(at.dockPoint)) continue;
    const inn = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, left: { x: -1, y: 0 } }[d];
    c.segments.push({ id: t.id, name: t.name, kind: 'tower', ...group(r), ...box, maxHp: TOWER_HP, approachDir: d, ...at, rampartPoint: { x: t.x, y: t.y }, takes: { tower: t.id, ...(st ? { stair: st.id } : {}) },
      entryPoint: { x: t.x + inn.x * (t.r + 14), y: t.y + inn.y * (t.r + 14) }, bulge }); // (`bulge`: where the drum stands out into the yard)
  }
  // bays
  const place = (r, id, box, types) => { // (a place for ladders or a siege tower at the middle of it)
    const at = points(r.side, box.x, box.y, box.w, box.h), foot = { N: { y: r.y - 30 }, S: { y: r.y + r.h + 30 }, W: { x: r.x - 30 }, E: { x: r.x + r.w + 30 } }[r.side];
    c.dockSlots.push({ id: `at_${id}`, ...group(r), approachDir: SIDES[r.side].dir, types, groundPt: { ...at.dockPoint, ...foot }, rampartPt: { ...at.rampartPoint }, segmentId: id });
  };
  // (what the towers on wall `r` took of it)
  const ofTowers = (r) => c.segments.filter((s) => s.kind === 'tower' && ((s.corner?.joint && s.corner.foot.slice(0, 2).some((f) => f.y === r.y && f.x < r.x + r.w && f.x + f.w > r.x)) || (!s.corner && bastions.some((t) => t.id === s.id && within(t.x, t.y, r)))))
    .map((s) => (s.corner ? s.corner.foot.slice(0, 2).filter((f) => f.y === r.y && f.x < r.x + r.w && f.x + f.w > r.x).map((f) => [f.x, f.x + f.w])[0] : span(r, s)));
  const run = (r, a, b) => {
    const own = named.find((s) => faceOf(s) === r.side && within(s.rampartPoint.x, s.rampartPoint.y, r) && s.rampartPoint[horizontal(r) ? 'x' : 'y'] > a && s.rampartPoint[horizontal(r) ? 'x' : 'y'] < b);
    const horiz = horizontal(r), mine = askedOn(r), types = mine.length ? [...new Set(mine.flatMap((s) => s.types))] : ['ladder', 'tower'], n = own ? 1 : Math.max(1, Math.round((b - a) / BAY)), len = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const p = a + i * len, box = horiz ? { x: p, y: r.y, w: len, h: T } : { x: r.x, y: p, w: T, h: len };
      const id = `${r.side}${Math.round(p)}`, at = points(r.side, box.x, box.y, box.w, box.h);
      if (!dry(at.dockPoint)) continue;
      if (own) c.segments.splice(c.segments.indexOf(own), 1);
      c.segments.push({ ...(own || { id, name: `${arm(r)}${SIDES[r.side].word} Wall`, kind: 'wall', ...group(r), maxHp: Math.round(len * HP_PER_PX), approachDir: SIDES[r.side].dir }), ...box, ...at });
      const st = c.stairs.find((s) => !c.segments.some((q) => q.takes?.stair === s.id) && (horiz ? Math.abs(s.y + (r.side === 'N' ? 0 : s.h) - at.entryPoint.y) < 20 && s.x > box.x - 8 && s.x + s.w < box.x + box.w + 8 : false));
      if (st) c.segments.at(-1).takes = { stair: st.id };
      if (!own) place(r, id, box, types);
    }
  };
  for (const r of ['N', 'S', 'W', 'E'].flatMap((side) => walls.filter((q) => q.side === side))) {
    // the wall between what is there already: corners, gates, bastions; a stair in the middle of it has a bay of its own
    const horiz = horizontal(r), k = yards[0];
    const feet = corners.filter((m) => wallOf(m, r)).map((m) => c.segments.find((s) => s.corner && s.corner.yard.x === (m.w ? m.x + T : m.x - T) && s.corner.yard.y === (m.n ? m.y + T : m.y - T)).corner.foot[horiz ? 0 : 1]);
    const ends = notches.filter((m) => wallOf(m, r));
    const there = [...feet, ...gatesOn(r), ...ends.map((m) => m.block)].map((q) => span(r, q)).concat(ofTowers(r), r.runs ? [[r.x, r.x], [r.x + r.w, r.x + r.w]] : []).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (let q = 1; q < there.length; q++) {
      let a = there[q - 1][1], p = there[q][0];
      // a notch goes down with the wall that leads to it
      const nt = horiz && ends.find((m) => Math.abs(m.block.x + T - a) < 1 || Math.abs(m.block.x - p) < 1);
      if (nt) {
        const before = Math.abs(nt.block.x - p) < 1, a0 = Math.max(a, before ? p - BAY * 1.5 : a), p0 = Math.min(p, before ? p : a + BAY * 1.5);
        const box = { x: a0, y: r.y, w: p0 - a0, h: T }, t = nt.tower, id = t ? t.id : `notch_${nt.x}_${nt.y}`, at = points(r.side, box.x, box.y, box.w, box.h);
        const long = { x: Math.min(a0, nt.block.x), y: r.y, w: p0 - a0 + T, h: T }, yard = { x: nt.w ? nt.x + T : nt.x - T, y: nt.n ? nt.y + T : nt.y - T };
        const st = c.stairs.find((s) => within(s.topPt.x, s.topPt.y, box) && !c.segments.some((q) => q.takes?.stair === s.id));
        c.segments.push({ id, name: t ? t.name : `${WORDS[(nt.n ? 'N' : 'S') + (nt.x < c.outerRect.x + c.outerRect.w / 2 ? 'W' : 'E')]} Wing`, kind: t ? 'tower' : 'wall', ...group(r), ...box, maxHp: t ? TOWER_HP : Math.round(long.w * HP_PER_PX), approachDir: SIDES[r.side].dir, ...at,
          takes: { ...(t ? { tower: t.id } : {}), ...(st ? { stair: st.id } : {}) }, corner: { n: nt.n, w: nt.w, wx: long.w, wy: T, yard, notch: true, foot: [long, { ...nt.block }, ...(t ? [{ x: t.x - t.r, y: t.y - t.r, w: t.r * 2, h: t.r * 2 }] : [])] } });
        const mine = askedOn(r);
        place(r, id, box, mine.length ? [...new Set(mine.flatMap((s) => s.types))] : ['ladder']);
        if (before) p = a0; else a = p0;
      }
      const cuts = !horiz ? [] : c.stairs.filter((s) => s.x > a - 8 && s.x + s.w < p + 8 && (s.y < k.y + k.h / 2) === (r.side === 'N')).flatMap((s) => [s.x, s.x + s.w]).sort((u, v) => u - v);
      const marks = [a, ...cuts.filter((v) => v - a > 8 && p - v > 8), p];
      for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > 1) run(r, marks[i - 1], marks[i]);
    }
    // no bay at all (a gate between two corners): the places the plan has there, on the corners' walls
    if (!c.dockSlots.some((s) => s.approachDir === SIDES[r.side].dir && within(s.rampartPt.x, s.rampartPt.y, r))) for (const s of askedOn(r)) {
      const on = c.segments.find((q) => q.corner && q.corner.foot.some((f) => within(s.rampartPt.x, s.rampartPt.y, f)));
      if (on) c.dockSlots.push({ ...s, segmentId: on.id });
    }
  }
  // the wall as its strips and the yard: a corner can be taken out of it
  if (c.placesStand) c.dockSlots = asked.map((s) => { // (this castle's places for ladders and towers are its plan's own, each on the stretch it stands against)
    const on = !s.inner && c.segments.find((q) => (s.tower ? q.takes?.tower === s.tower : (q.corner ? q.corner.foot : [q]).some((f) => within(s.rampartPt.x, s.rampartPt.y, f))));
    return on ? { ...s, segmentId: on.id } : s;
  });
  // (a ram beside a walled causeway keeps clear of its parapet)
  if (c.causeway) for (const s of c.segments) if (horizontal({ side: faceOf(s) }) && s.kind !== 'gate') {
    const at = (d) => !inParapet(c, s.dockPoint.x + d, s.dockPoint.y, RAM);
    for (let d = 0; d < s.w / 2; d += 2) { const by = at(d) ? d : at(-d) ? -d : null; if (by !== null) { s.dockPoint.x += by; break; } }
  }
  c.outerRects = [...yards.map((k) => ({ ...k, yard: true })), ...c.ramparts.map(({ x, y, w, h }) => ({ x, y, w, h }))];
  c.courtyardRects = yards.map((k) => ({ ...k }));
  for (const r of c.approachRoads) { const s = c.segments.filter((q) => q.side === r.side && !q.inner).reduce((a, b) => (Math.hypot(a.dockPoint.x - r.waypoints.at(-1).x, a.dockPoint.y - r.waypoints.at(-1).y) <= Math.hypot(b.dockPoint.x - r.waypoints.at(-1).x, b.dockPoint.y - r.waypoints.at(-1).y) ? a : b)); r.targetSegment = s.id; }
  return c;
}

/** The castle as it stands: its plan, less what went down with the stretches `ruins`. (Its zones and slots stay: the wall beside them stands.) */
export function standing(castle, ruins) {
  const plan = castle.plan;
  const gone = new Set(ruins.flatMap((s) => [s.takes.tower, s.takes.stair]));
  castle.towers = plan.towers.filter((t) => !gone.has(t.id)).map((t) => ({ ...t }));
  castle.stairs = plan.stairs.filter((s) => !gone.has(s.id));
  castle.zones.forEach((z, i) => { z.towerIds = plan.zoneTowers[i].filter((t) => !gone.has(t)); z.towers = castle.towers.filter((t) => z.towerIds.includes(t.id)); });
  castle.ramparts.forEach((r, i) => Object.assign(r, plan.ramparts[i]));
  castle.courtyardRects = plan.courtyardRects.slice();
  castle.fallen = plan.towers.filter((t) => ruins.some((s) => s.bulge && s.takes.tower === t.id)); // (bastions in ruins)
  for (const { corner: { foot, yard } } of ruins.filter((s) => s.corner)) {
    for (const r of castle.ramparts) for (const f of foot.slice(0, 2)) shorten(r, f);
    const ruin = { ruin: true, ward: !!castle.innerWard && within(yard.x, yard.y, castle.innerWard) }; // (`ward`: open to the inner yard)
    castle.courtyardRects.push({ ...foot[0], ...ruin }, { ...foot[1], ...ruin });
  }
  castle.outerRects = [...castle.outerRects.filter((r) => r.yard), ...castle.ramparts.filter((r) => r.w > 0).map(({ x, y, w, h }) => ({ x, y, w, h }))];
}

/** Wall `r` without the end of it that stands on the ground `f`. */
function shorten(r, f) {
  const x0 = Math.max(r.x, f.x), y0 = Math.max(r.y, f.y), x1 = Math.min(r.x + r.w, f.x + f.w), y1 = Math.min(r.y + r.h, f.y + f.h);
  if (x1 - x0 < 0.5 || y1 - y0 < 0.5) return;
  if (horizontal(r)) { if (x0 - r.x < 0.5) { r.w -= x1 - r.x; r.x = x1; } else r.w = x0 - r.x; }
  else if (y0 - r.y < 0.5) { r.h -= y1 - r.y; r.y = y1; } else r.h = y0 - r.y;
  if (r.w < 1 || r.h < 1) Object.assign(r, { x: -999, y: -999, w: 0, h: 0 }); // (all of it is down)
}
