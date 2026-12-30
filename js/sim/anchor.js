// js/sim/anchor.js
// The Great Anchor of Admiral Corvane. It rolls up to a wall, throws an anchor into it and winds the chain in: the
// wall comes down in WIND seconds, whatever it is made of. Two answers, and they are not the same:
//   the CHAIN  hangs over the wall-walk, and whoever stands there with a blade cuts it (the Commander, swordsmen).
//              The engine needs RELOAD seconds to throw again. The wall stays as far as it had come.
//   the ENGINE stands before the wall, in reach of bows. Broken, that is the end of it.
// A wall down, it goes on to the next. Each has a wall to itself.
//
// The chain is a thing to strike of its own, `s.chain`, listed in g.chains: up there it is to the defenders what a
// hooked ladder is (`onWallTop` in js/sim/state.js), and no bow, oil or bolt ever aims at it.
import { SIEGE, WORLD_SPEED } from '../config.js';
import { clamp, dist, dirVec } from '../utils.js';
import { emitBurst, emitPopup } from '../particles.js';
import { nid, sfxAt, getSegment, getRoad } from './state.js';
import { engineAdvance, engineSolidAt, isOnBattlefield, layer1Walkable } from './movement.js';
import { damageSegment } from './combat.js';
import { standOff } from './sieges.js';
import { noteGuns } from './dwarfs.js';
import { worthClimbing } from './walkways.js';

const C = SIEGE.anchor;
// (counted in the player's own seconds, like his Commander's walk)
export const WIND = C.wind * WORLD_SPEED, RELOAD = C.reload * WORLD_SPEED, AIM = C.aim * WORLD_SPEED;
export const FLY = 0.55; // s the anchor is in the air
const INSET = 15;        // px in from the wall's outer edge it bites

/** Where on wall `seg` an anchor thrown from (x, y) bites: on the wall-walk, where somebody can get at it. */
function hookOn(g, seg, x, y) {
  const d = dirVec(seg.approachDir), slot = g.castle.dockSlots.find((q) => q.segmentId === seg.id);
  const p = d.x
    ? { x: d.x > 0 ? seg.x + INSET : seg.x + seg.w - INSET, y: clamp(y, seg.y + 14, seg.y + seg.h - 14) }
    : { x: clamp(x, seg.x + 14, seg.x + seg.w - 14), y: d.y > 0 ? seg.y + INSET : seg.y + seg.h - INSET };
  return layer1Walkable(g, p.x, p.y) || !slot ? p : { ...slot.rampartPt };
}

/** Room before the wall for the engine to stand. */
const hasRoom = (g, seg) => C.range.some((r) => { const d = dirVec(seg.approachDir), x = seg.dockPoint.x - d.x * r, y = seg.dockPoint.y - d.y * r; return isOnBattlefield(x, y, 24) && !engineSolidAt(g, x, y); });

/** The nearest wall that no other anchor has, on `side` first. Only one with a wall-walk that can be got to: the chain has to be cut from there. */
export function anchorWall(g, side, at, self = null) {
  let best = null, bs = Infinity;
  for (const seg of g.castle.segments) {
    if (seg.inner || seg.kind !== 'wall' || g.breached.has(seg.id)) continue;
    if (g.sieges.some((o) => o !== self && o.kind === 'anchor' && o.state !== 'destroyed' && !o.remove && o.segId === seg.id)) continue;
    const slot = g.castle.dockSlots.find((q) => q.segmentId === seg.id);
    if (!slot || !worthClimbing(g, slot) || !hasRoom(g, seg)) continue;
    const score = dist(at.x, at.y, seg.dockPoint.x, seg.dockPoint.y) + (seg.side === side ? 0 : 1000);
    if (score < bs) { bs = score; best = seg; }
  }
  return best;
}

function letGo(g, s) {
  if (!s.chain) return;
  s.chain.state = 'destroyed';
  g.chains = g.chains.filter((c) => c !== s.chain);
  s.chain = null;
}

function goTo(g, s, seg) {
  s.segId = seg.id;
  s.post = standOff(g, s, seg, C.range, C.radius * 2 + 8);
  s.state = 'approach';
  s.path = null;
  s.pathGoal = null;
}

export function updateAnchor(g, s, dt) {
  noteGuns(g);
  let seg = getSegment(g, s.segId);
  if (!seg || g.breached.has(seg.id)) {
    letGo(g, s);
    seg = anchorWall(g, (getRoad(g, s.roadId) || {}).side, s, s);
    if (!seg) { s.state = 'parked'; s.segId = null; return; }
    goTo(g, s, seg);
    if (s.entered) s.wpIdx = s.waypoints.length; // (its road is behind it)
  } else if (!s.post) goTo(g, s, seg);
  if (s.state === 'approach') {
    if (!engineAdvance(g, s, s.post, dt)) return;
    s.state = 'attack';
    s.dir = seg.approachDir;
    s.load = 0; s.loadDur = AIM; s.flyT = 0;
    return;
  }
  if (g.routing) return;
  const c = s.chain;
  if (c && c.state === 'destroyed') { // cut
    s.cutT = g.time; s.cutAt = { x: c.x, y: c.y };
    letGo(g, s);
    s.load = 0; s.loadDur = RELOAD;
    emitBurst(g.fx, s.cutAt.x, s.cutAt.y - 14, { count: 12, kind: 'spark', color: '#eef2f8', speed: 150, life: 0.4, size: 2.4 });
    emitPopup(g.fx, s.cutAt.x, s.cutAt.y - 34, 'CHAIN CUT', '#ffe484', 13, { priority: true });
    sfxAt(g, s.cutAt, 'chainCut');
    g.events.emit('chainCut', { s });
    return;
  }
  if (c) { // winding
    s.turn = (s.turn || 0) + dt * 1.5;
    c.flash = Math.max(0, c.flash - dt * 4);
    const whole = seg.maxHp / (seg.dmgTakenMul || 1);
    if (g.time > (s._groanAt || 0)) {
      s._groanAt = g.time + 1.6;
      sfxAt(g, c, 'chainWinds');
      emitBurst(g.fx, c.x, c.y, { count: 5, kind: 'debris', color: '#8b8678', speed: 60, life: 0.5, size: 2.2, gravity: 190 });
    }
    damageSegment(g, seg.id, whole * dt / WIND * g.diff.dmgMul, c);
    if (g.breached.has(seg.id)) g.events.emit('anchorPulled', { s, seg });
    return;
  }
  if (s.load < 1) {
    s.load = Math.min(1, s.load + dt / s.loadDur);
    if (s.load < 1) return;
    s.hook = hookOn(g, seg, s.x, s.y);
    s.flyT = g.time;
    sfxAt(g, s, 'anchorThrown');
  }
  if (g.time - s.flyT < FLY) return;
  const { x, y } = s.hook, hp = Math.round(C.chainHp * g.diff.hpMul);
  s.chain = { id: nid(g), kind: 'chain', state: 'docked', of: s.id, segId: seg.id, slotId: null, x, y, rampartX: x, rampartY: y, hp, maxHp: hp, flash: 0, climberIds: [] };
  g.chains.push(s.chain);
  emitBurst(g.fx, x, y, { count: 16, kind: 'debris', color: '#8b8678', speed: 130, life: 0.6, size: 3, gravity: 200 });
  g.hitstop = Math.max(g.hitstop, 0.03);
  sfxAt(g, s.hook, 'anchorBites');
  g.events.emit('anchorBites', { s, seg });
}
