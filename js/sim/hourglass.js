// js/sim/hourglass.js
// The Great Hourglass of Nebamun, Keeper of the Hours. It rolls up by itself and stops far out, where
// only longbows on the nearest tower reach it. Its sand runs for SIEGE.hourglass.sand seconds; then it turns over,
// and everybody of his who fell gets up where he lies (js/sim/tomb.js), once. Broken, there is no other
// until the next assault.
import { SIEGE } from '../config.js';
import { dist, dirVec } from '../utils.js';
import { emitRing } from '../particles.js';
import { sfxAt, getSegment } from './state.js';
import { engineAdvance, engineSolidAt, isOnBattlefield } from './movement.js';
import { standOff } from './sieges.js';
import { noteGuns } from './dwarfs.js';
import { ready, wake } from './tomb.js';

const C = SIEGE.hourglass;
export const TURN = 1.8;   // s it takes to turn over
const RING = 420;          // px/s: how fast the waking goes out from it

/** px it can keep from the walls of `side`: near the edge of the map there is no room for more. */
export const glassRoom = (g, side) => Math.max(0, ...g.castle.segments.filter((q) => !q.inner && q.side === side).map((q) => {
  const d = dirVec(q.approachDir), at = (r) => [q.dockPoint.x - d.x * r, q.dockPoint.y - d.y * r];
  return C.range.find((r) => isOnBattlefield(...at(r), 24) && !engineSolidAt(g, ...at(r))) || 0;
}));

export function updateHourglass(g, s, dt) {
  noteGuns(g);
  const seg = getSegment(g, s.segId);
  if (s.state === 'approach') {
    s.post ||= standOff(g, s, seg, C.range, C.radius * 2 + 8);
    if (!engineAdvance(g, s, s.post, dt)) return;
    s.state = 'attack';
    s.dir = seg.approachDir;
    s.run = 0; s.turnT = 0;
    sfxAt(g, s, 'glassSet');
    return;
  }
  // those it has called get up as the ring reaches them
  if (s.calls) {
    const r = (g.time - s.calls.at) * RING;
    s.calls.who = s.calls.who.filter((f) => { if (dist(s.x, s.y, f.x, f.y) > r) return true; if (g.fallen.includes(f)) wake(g, f); return false; });
    if (!s.calls.who.length) s.calls = null;
  }
  if (s.turnT > 0) {
    s.turnT -= dt;
    if (s.turnT <= 0) { s.turnT = 0; s.run = 0; }
    return;
  }
  s.run = Math.min(1, s.run + dt / C.sand);
  if (s.run < 1) return;
  s.turnT = TURN;
  const who = g.fallen.filter((f) => ready(g, f));
  s.calls = { at: g.time + TURN * 0.55, who };
  emitRing(g.fx, s.x, s.y - 20, { r0: 20, r1: 300, life: 1.6, color: 'rgba(185, 163, 230, 0.85)', width: 5 });
  sfxAt(g, s, 'glassTurns');
  g.events.emit('glassTurned', { s, n: who.length });
}
