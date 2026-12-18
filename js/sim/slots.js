// KEEP & RAMPART — melee slots around a target.
//
// Every unit fought in melee carries a ring of places around it. An attacker claims an
// arc of that ring wide enough for its own body (big units take wide arcs), walks to it
// and fights from it; when no arc is free it holds a short way behind the ring until one
// is. Claims live only as long as their owner keeps renewing them, so the dead, the
// retargeted and the routed free their place on the next tick. Attackers already
// striking hold the arc they actually stand on, so the board always matches the field.

import { bodyRadius } from '../config.js';
import { invaderSolidAt, isOnBattlefield } from './movement.js';
import { openFor } from './flow.js';

const TAU = Math.PI * 2;
const STEP = (5 * Math.PI) / 180;
const GAP = 2; // px between neighbours on the ring
const STALE = 0.2; // s without renewal and a claim lapses
const SIDES0 = [0];
const SIDES = [1, -1];

const angDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
};

/** Centre-to-centre distance an attacker fights `tgt` from. */
export function ringRadius(inv, tgt) {
  const base = bodyRadius(tgt) + bodyRadius(inv) + 3;
  return Math.max(base, Math.min(inv.cfg.range - 4, base + 5));
}

function board(g, tgt) {
  const all = g._meleeBoards || (g._meleeBoards = new Map());
  let b = all.get(tgt.id);
  if (!b) { b = new Map(); all.set(tgt.id, b); }
  if (b._pruneT !== g.time) {
    b._pruneT = g.time;
    for (const [id, c] of b) if (g.time - c.seen > STALE) b.delete(id);
  }
  return b;
}

function halfArc(inv, R) {
  return Math.asin(Math.min(1, (bodyRadius(inv) + GAP * 0.5) / R));
}

function freeAt(b, selfId, ang, half, engagedOnly, queue = false, R = 0) {
  for (const [id, c] of b) {
    // (the fighters' ring and the waiting ranks behind it are claimed apart, rank by rank)
    if (id === selfId || (engagedOnly && !c.engaged) || !!c.queue !== queue) continue;
    if (queue && R && Math.abs(c.R - R) > 1) continue;
    if (angDiff(ang, c.ang) < half + c.half) return false;
  }
  return true;
}

/** The arcs freeAt would test (same filter), flat [ang, half, ...], for a search of many angles. */
function arcsOf(b, selfId, engagedOnly, queue = false, R = 0) {
  const out = [];
  for (const [id, c] of b) {
    if (id === selfId || (engagedOnly && !c.engaged) || !!c.queue !== queue) continue;
    if (queue && R && Math.abs(c.R - R) > 1) continue;
    out.push(c.ang, c.half);
  }
  return out;
}

/** freeAt over arcs collected by arcsOf. */
function freeIn(arcs, ang, half) {
  for (let i = 0; i < arcs.length; i += 2) {
    if (angDiff(ang, arcs[i]) < half + arcs[i + 1]) return false;
  }
  return true;
}

function standable(g, inv, tgt, x, y, fits) {
  if (fits) return fits(x, y);
  if (invaderSolidAt(g, x, y) || !isOnBattlefield(x, y, 6)) return false;
  return openFor(g, inv, x, y);
}

/** An attacker in reach and striking: it holds the arc it stands on. */
export function holdMeleeSlot(g, inv, tgt) {
  const b = board(g, tgt);
  const R = Math.max(1, Math.hypot(inv.x - tgt.x, inv.y - tgt.y));
  b.set(inv.id, { ang: Math.atan2(inv.y - tgt.y, inv.x - tgt.x), half: halfArc(inv, R), seen: g.time, engaged: true, R });
}

/**
 * The place this unit walks to, or null when every arc is taken. A claim is kept while no
 * unit striking from the ring has come to stand over it. Attackers stand on open ground;
 * a defender's caller passes `fits` (its own floor and zone).
 */
export function claimMeleeSlot(g, inv, tgt, fits = null, maxR = 0) {
  const b = board(g, tgt);
  const mine = b.get(inv.id);
  if (mine && !mine.engaged && !mine.queue) {
    const half = halfArc(inv, mine.R);
    const x = tgt.x + Math.cos(mine.ang) * mine.R;
    const y = tgt.y + Math.sin(mine.ang) * mine.R;
    if (freeAt(b, inv.id, mine.ang, half, true) && standable(g, inv, tgt, x, y, fits)) {
      mine.seen = g.time;
      return { x, y, R: mine.R };
    }
  }
  b.delete(inv.id);
  // the nearest free arc to where it comes from, at body contact; where no ground lies that
  // close (a foe inside a breach gap), a little further out, as far as the weapon reaches
  const a0 = Math.atan2(inv.y - tgt.y, inv.x - tgt.x);
  const n = Math.ceil(Math.PI / STEP);
  const R0 = ringRadius(inv, tgt);
  const arcs = arcsOf(b, inv.id, false);
  for (let R = R0; R === R0 || R <= maxR; R += 4) {
    const half = halfArc(inv, R);
    for (let k = 0; k <= n; k++) {
      for (const s of k === 0 ? SIDES0 : SIDES) {
        const ang = a0 + s * k * STEP;
        if (!freeIn(arcs, ang, half)) continue;
        const x = tgt.x + Math.cos(ang) * R;
        const y = tgt.y + Math.sin(ang) * R;
        if (!standable(g, inv, tgt, x, y, fits)) continue;
        b.set(inv.id, { ang, half, seen: g.time, engaged: false, R });
        return { x, y, R };
      }
    }
  }
  return null;
}

/**
 * With every place on the ring taken: where to wait, on a ring R out, clear of the others
 * waiting (they all made for the one point behind the ring on their own way in, the way
 * they all came, and piled up on it). Null when that ring is full too.
 */
export function claimQueueSpot(g, inv, tgt, R) {
  const b = board(g, tgt);
  const mine = b.get(inv.id);
  if (mine && mine.queue && mine.R >= R - 1 && freeAt(b, inv.id, mine.ang, mine.half, false, true, mine.R)) {
    const x = tgt.x + Math.cos(mine.ang) * mine.R;
    const y = tgt.y + Math.sin(mine.ang) * mine.R;
    if (standable(g, inv, tgt, x, y)) {
      mine.seen = g.time;
      return { x, y };
    }
  }
  b.delete(inv.id);
  // rank behind rank, each place clear of the others waiting at that depth
  const a0 = Math.atan2(inv.y - tgt.y, inv.x - tgt.x);
  const n = Math.ceil(Math.PI / STEP);
  const rankStep = bodyRadius(inv) * 2 + 4;
  for (let rank = 0; rank < 3; rank++) {
    const Rr = R + rank * rankStep;
    const half = halfArc(inv, Rr);
    const arcs = arcsOf(b, inv.id, false, true, Rr);
    for (let k = 0; k <= n; k++) {
      for (const s of k === 0 ? SIDES0 : SIDES) {
        const ang = a0 + s * k * STEP;
        if (!freeIn(arcs, ang, half)) continue;
        const x = tgt.x + Math.cos(ang) * Rr;
        const y = tgt.y + Math.sin(ang) * Rr;
        if (!standable(g, inv, tgt, x, y)) continue;
        b.set(inv.id, { ang, half, seen: g.time, engaged: false, R: Rr, queue: true });
        return { x, y };
      }
    }
  }
  return null;
}

/** Is any arc of tgt's ring free for inv? (target choice: a full ring sends it elsewhere) */
export function ringHasRoom(g, inv, tgt) {
  const b = g._meleeBoards && g._meleeBoards.get(tgt.id);
  if (!b || b.size === 0) return true;
  if (b.has(inv.id) && !b.get(inv.id).queue) return true;
  const R = ringRadius(inv, tgt);
  const half = halfArc(inv, R);
  let used = 0;
  for (const [, c] of b) if (!c.queue && g.time - c.seen <= STALE) used += 2 * c.half;
  return used + 2 * half <= TAU * 0.9;
}
