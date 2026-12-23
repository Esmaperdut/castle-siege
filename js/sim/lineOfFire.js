// KEEP & RAMPART - line of fire: one rule for every bow, crossbow and shaman, on both sides.
//
//   * Height sees over the walls: a shooter or a target up on the wall-walk, a tower or the
//     keep's platform (or a body on a ladder, or a tall engine) is always in sight.
//   * Ground to ground, the shot must not cross masonry: the walls, the towers, the keep and a
//     standing gate. A breach is only the gap the art shows, so shooting through one takes a
//     real line through the opening (the wall's thickness narrows the angle by itself).
//
// The rule is symmetric (if A can shoot B, B can shoot A). It decides which targets a shooter
// may pick and where an archer walks to get a shot; an arrow already flying lands as before.
//
// Masonry is kept as a grid of 8 px cells, made again only when a breach opens or is mended;
// a shot walks the cells its line crosses.
import { WORLD_W, WORLD_H, pointInAnyKeep, isInCourtyardArea, isInOuterFootprint, isInTowerFootprint } from '../castles.js';
import { isInBreachPass, innerGateSolid } from './movement.js';

const CELL = 8;
const COLS = Math.ceil(WORLD_W / CELL);
const ROWS = Math.ceil(WORLD_H / CELL);

/** True where solid castle stone stands at ground level (cliffs and water don't stop arrows). */
export function masonryAt(g, x, y) {
  const c = g.castle;
  if (pointInAnyKeep(c, x, y, 0)) return true;
  if (innerGateSolid(g, x, y, 0)) return true;
  if (isInTowerFootprint(c, x, y, 0, 0)) return true;
  if (isInCourtyardArea(c, x, y, 0)) return false;
  return isInOuterFootprint(c, x, y, 0) && !isInBreachPass(g, x, y);
}

function masonryGrid(g) {
  let m = g._lof;
  if (m && m.tick === g.tick) return m.cells;
  const key = g.breached ? [...g.breached].join(',') : '';
  if (!m || m.key !== key || m.castle !== g.castle) {
    const cells = new Uint8Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++) {
      for (let q = 0; q < COLS; q++) {
        if (masonryAt(g, (q + 0.5) * CELL, (r + 0.5) * CELL)) cells[r * COLS + q] = 1;
      }
    }
    m = g._lof = { key, castle: g.castle, cells, tick: g.tick };
  }
  m.tick = g.tick;
  return m.cells;
}

/** True when the straight ground-level line from (ax, ay) to (bx, by) crosses no masonry. */
export function clearShot(g, ax, ay, bx, by) {
  const cells = masonryGrid(g);
  let q = Math.floor(ax / CELL);
  let r = Math.floor(ay / CELL);
  const qEnd = Math.floor(bx / CELL);
  const rEnd = Math.floor(by / CELL);
  const dx = bx - ax;
  const dy = by - ay;
  const sq = dx > 0 ? 1 : -1;
  const sr = dy > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(CELL / dx) : Infinity;
  const tdy = dy !== 0 ? Math.abs(CELL / dy) : Infinity;
  let tx = dx !== 0 ? ((dx > 0 ? (q + 1) * CELL - ax : ax - q * CELL) / Math.abs(dx)) : Infinity;
  let ty = dy !== 0 ? ((dy > 0 ? (r + 1) * CELL - ay : ay - r * CELL) / Math.abs(dy)) : Infinity;
  // (the shooter's and the target's own cells don't count: a body against a wall still sees past it)
  let n = Math.abs(qEnd - q) + Math.abs(rEnd - r);
  while (n-- > 1) {
    if (tx < ty) { q += sq; tx += tdx; } else { r += sr; ty += tdy; }
    if (q < 0 || r < 0 || q >= COLS || r >= ROWS) continue;
    if (cells[r * COLS + q]) return false;
  }
  return true;
}

/** Can a shooter at ground or height `shooterLayer` hit a target at (tx, ty)? (`targetHigh`: it stands above the walls) */
export function inLineOfFire(g, sx, sy, shooterLayer, tx, ty, targetHigh) {
  if (shooterLayer === 1 || targetHigh) return true;
  return clearShot(g, sx, sy, tx, ty);
}

/** A unit stands above the walls: on the wall-walk, a tower or the keep's platform, on a ladder, or in the air. */
export function unitHigh(u) {
  return u.layer >= 1 || !!u.climbing;
}

/** An engine stands above the walls: a siege tower or a ladder (a ram is down on the ground). */
export function siegeHigh(s, p) {
  return p.layer === 1 || s.kind === 'tower' || s.kind === 'ladder';
}
