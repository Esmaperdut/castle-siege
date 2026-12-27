// js/sim/walkways.js: is a wall worth climbing?
//   A wall-walk is worth it while it leads somewhere: to a stair down into the castle, to the hold
//   itself, or to somebody up there to fight. Otherwise nobody takes a ladder or a siege tower up it:
//   those carried there go to another wall, and the men at their feet go in by the gaps.
import { onKeepPlatform } from '../castles.js';
import { COLS, GRID_N, worldToCell, findNearestWalkableCell } from './nav.js';

/** Which stretch of joined-up wall-walk each cell belongs to (worked out anew when a wall changes). */
function stretches(g) {
  g.nav.ensureBuilt(g);
  if (g._walks?.version === g.nav.version) return g._walks;
  const l1 = g.nav.invL1, of = new Int16Array(GRID_N).fill(-1), leads = [];
  for (let i = 0; i < GRID_N; i++) {
    if (l1[i] !== 1 || of[i] !== -1) continue;
    const n = leads.push(false) - 1, open = [i];
    of[i] = n;
    while (open.length) {
      const c = open.pop();
      for (const j of [c % COLS ? c - 1 : -1, (c + 1) % COLS ? c + 1 : -1, c - COLS, c + COLS]) {
        if (j >= 0 && j < GRID_N && l1[j] === 1 && of[j] === -1) { of[j] = n; open.push(j); }
      }
    }
  }
  g._walks = { version: g.nav.version, of, leads, at: -1, held: null };
  for (const s of g.castle.stairs) { const n = stretchAt(g, s.topPt); if (n >= 0) leads[n] = true; }
  return g._walks;
}
function stretchAt(g, p) {
  const c = worldToCell(p.x, p.y), i = findNearestWalkableCell(g.nav.invL1, c.cx, c.cy, 2);
  return i === -1 ? -1 : g._walks.of[i];
}

/** Is it worth going up at `slot` (a place for ladders or a siege tower)? */
export function worthClimbing(g, slot) {
  if (!slot) return true;
  if (onKeepPlatform(g.castle, slot.rampartPt.x, slot.rampartPt.y, 4)) return true;
  const w = stretches(g), n = stretchAt(g, slot.rampartPt);
  if (n < 0) return false;
  if (w.leads[n]) return true;
  if (w.at !== g.time) {
    w.at = g.time;
    w.held = new Set();
    for (const u of [g.commander, ...g.defenders]) if (u.layer === 1 && !u.dead && !u.remove && u.state !== 'death') w.held.add(stretchAt(g, u));
  }
  return w.held.has(n);
}
