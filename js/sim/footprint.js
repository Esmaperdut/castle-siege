// js/sim/footprint.js: what of the castle has changed since a map of its ground was made
//
// The maps units find their way by (sim/nav.js, sim/flow.js) ask of every cell whether the castle
// lets one stand there. When a wall falls or a gate shuts only the ground round it can answer
// otherwise: the castle is listed as shapes, and only the cells near a shape that is new, gone or
// altered are asked again.

import { towerDrumH, closedGatesOf } from '../castles.js';

const NEAR = 64; // px round a shape its walls, faces, drums and the margins kept from them can reach

/** Every shape that decides where one can stand, as text -> its box [x0, y0, x1, y1]. */
export function shapesOf(g) {
  const c = g.castle, all = new Map();
  const add = (what, x, y, w, h) => all.set(`${what}|${x}|${y}|${w}|${h}`, [x, y, x + w, y + h]);
  for (const t of c.towers) add(`tower|${t.id}|${t.r}`, t.x - t.r, t.y - t.r, t.r * 2, t.r * 2 + towerDrumH(c, t));
  for (const t of c.fallen || []) add(`fallen|${t.id}|${t.r}`, t.x - t.r, t.y - t.r, t.r * 2, t.r * 2 + towerDrumH(c, t));
  for (const s of c.stairs) add(`stair|${s.id}`, s.x, s.y, s.w, s.h);
  for (const r of c.ramparts) add(`wall|${r.faceH || 0}`, r.x, r.y, r.w, r.h);
  for (const r of c.courtyardRects || []) add(`yard|${!!r.ruin}|${!!r.ward}`, r.x, r.y, r.w, r.h);
  for (const r of c.outerRects || []) add(`outer|${!!r.yard}`, r.x, r.y, r.w, r.h);
  for (const id of g.breached) {
    const s = g.segmentById.get(id);
    if (!s) continue;
    let x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.h;
    for (const f of s.corner ? s.corner.foot : []) { x0 = Math.min(x0, f.x); y0 = Math.min(y0, f.y); x1 = Math.max(x1, f.x + f.w); y1 = Math.max(y1, f.y + f.h); }
    add(`breach|${id}|${s.ins || ''}`, x0, y0, x1 - x0, y1 - y0);
  }
  for (const s of closedGatesOf(c)) add('shut', s.x, s.y, s.w, s.h);
  for (const s of g.guns || []) add('gun', s.x - 11, s.y - 11, 22, 22);
  return all;
}

/** Which cells (of `size` px, `cols` a row) to ask again, now that the shapes are `now` and were `was`; null: all of them. */
export function cellsToAsk(was, now, size, cols, rows) {
  if (!was) return null;
  const ask = new Uint8Array(cols * rows);
  const near = ([x0, y0, x1, y1]) => {
    const a = Math.max(0, Math.floor((x0 - NEAR) / size)), b = Math.min(cols - 1, Math.floor((x1 + NEAR) / size));
    const c = Math.max(0, Math.floor((y0 - NEAR) / size)), d = Math.min(rows - 1, Math.floor((y1 + NEAR) / size));
    for (let y = c; y <= d; y++) ask.fill(1, y * cols + a, y * cols + b + 1);
  };
  for (const [k, box] of was) if (!now.has(k)) near(box);
  for (const [k, box] of now) if (!was.has(k)) near(box);
  return ask;
}
