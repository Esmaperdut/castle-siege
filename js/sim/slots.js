// KEEP & RAMPART - room round a foe.
//
// How many can be at one foe at once: each who fights it, or is on the way to it, takes up as
// much of the ring round it as its body is wide. Only room is counted, no place is given out:
// where on the ring it ends up is for the crowd map and the bodies to settle. What is taken lasts
// only as long as its owner renews it, so the dead and the retargeted free theirs at once.

import { bodyRadius } from '../config.js';

const TAU = Math.PI * 2;
const GAP = 2;     // px between neighbours on the ring
const STALE = 0.2; // s without renewal and it lapses

/** Middle-to-middle distance `u` fights `foe` from. */
export function ringRadius(u, foe) {
  const base = bodyRadius(foe) + bodyRadius(u) + 3;
  return Math.max(base, Math.min(u.cfg.range - 4, base + 5));
}

function board(g, foe) {
  const all = g._meleeBoards || (g._meleeBoards = new Map());
  let b = all.get(foe.id);
  if (!b) { b = new Map(); all.set(foe.id, b); }
  if (b._pruneT !== g.time) {
    b._pruneT = g.time;
    for (const [id, c] of b) if (g.time - c.seen > STALE) b.delete(id);
  }
  return b;
}

const arc = (u, foe) => 2 * Math.asin(Math.min(1, (bodyRadius(u) + GAP * 0.5) / ringRadius(u, foe)));

/** Is there room at foe for u? (one that has room there keeps it) */
export function ringHasRoom(g, u, foe) {
  const b = board(g, foe);
  if (b.has(u.id)) return true;
  let used = arc(u, foe);
  for (const c of b.values()) used += c.arc;
  return used <= TAU * 0.9;
}

/** u is at foe, or on its way there. */
export function takeRoom(g, u, foe) { board(g, foe).set(u.id, { arc: arc(u, foe), seen: g.time }); }

/** It leaves foe to the others. */
export function leaveRoom(g, u, foe) { board(g, foe).delete(u.id); }
