// js/sim/wallDead.js: the dead in the walls of an Undead castle (GARRISONS.undead.castle.dead, js/config.js)
//   Every time a stretch falls, those who lie in it stand up in the gap itself, deep in its stones, side by side from
//   one end to the other: more of them the longer it is. No other soldier can go there, and they never leave it. They
//   hold it until they are cut down, or until a mason begins to close it: at his first blow they are stones again.
//   How they look: drawWallDead (js/breachArt.js), from d.gate = { id, dead, t0: when he climbs out }.
import { garrisonOf } from '../config.js';
import { getZoneAt, isInCourtyardArea, isInOuterFootprint } from '../castles.js';
import { emitBurst, emitPopup } from '../particles.js';
import { sfxAt, setFacing } from './state.js';
import { inGap } from './holdGap.js';
import { faceOf } from '../wholeCastle.js';
import { invaderSolidAt } from './movement.js';
import { endAttack } from './combat.js';
import { standUp } from './defenders.js';
import { inReach, strike } from './rings.js';

const CLIMB = 0.7; // s to climb out; until then he strikes nobody
const STEP = 4, ROOM = 7; // px: how finely places are looked for, and what each keeps to the wall that still stands

/** Where they stand in the gap of `seg`: along the middle of a wall, evenly from end to end; all over the ground a tower stood on. */
export function standsIn(g, seg) {
  const { apart, most } = garrisonOf(g).castle.dead, c = g.castle, box = seg.corner ? seg.corner.foot : [seg], free = [];
  const x0 = Math.min(...box.map((r) => r.x)), x1 = Math.max(...box.map((r) => r.x + r.w)), y0 = Math.min(...box.map((r) => r.y)), y1 = Math.max(...box.map((r) => r.y + r.h));
  const yard = [], out = []; // (what lies round the gap, on either side of the wall)
  for (let y = y0 - 24; y <= y1 + 24; y += STEP) for (let x = x0 - 24; x <= x1 + 24; x += STEP) {
    if (isInCourtyardArea(c, x, y, 0)) yard.push([x, y]); else if (!isInOuterFootprint(c, x, y, 0)) out.push([x, y]);
    if (inGap(seg, x, y, -4) && [[0, 0], [ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].every(([a, b]) => !invaderSolidAt(g, x + a, y + b))) free.push([x, y]);
  }
  const far = (p, all) => all.reduce((m, q) => Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])), 999);
  if (!free.length) return [];
  const big = seg.corner || seg.takes?.tower, off = free.map((p) => Math.abs(far(p, yard) - far(p, out))), least = Math.min(...off), line = free.filter((_, i) => off[i] <= least + (big ? 26 : STEP));
  if (!big) {
    const k = faceOf(seg) === 'N' || faceOf(seg) === 'S' ? 0 : 1, ends = (i) => [Math.min(...free.map((p) => p[i])), Math.max(...free.map((p) => p[i]))], [a, b] = ends(k), [c0, c1] = ends(1 - k), v = (c0 + c1) / 2;
    const n = Math.max(2, Math.min(most, Math.floor((b - a) / apart) + 1)), deep = b - a < apart ? Math.min(11, (c1 - c0) / 2) : 0; // (no room side by side: one a step behind the other)
    return [...Array(n).keys()].map((i) => { const u = a + (b - a) * i / (n - 1), w = v + (i ? deep : -deep); return k ? [w, u] : [u, w]; });
  }
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2], got = [];
  while (got.length < most) {
    let best = null, bd = got.length ? apart * 1.15 : -1;
    for (const p of line) { const d = got.length ? far(p, got) : Math.hypot(p[0] - mid[0], p[1] - mid[1]); if (d > bd) { bd = d; best = p; } }
    if (!best) break;
    got.push(best);
  }
  return got.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

/** A stretch has fallen. */
export function wakeTheWall(g, seg) {
  const D = garrisonOf(g).castle?.dead;
  if (D && !seg.inner && !g.buried.some((b) => b.id === seg.id)) g.buried.push({ id: seg.id, t: g.time + D.after });
}

/** They climb out, once the stones lie still. */
export function raiseBuried(g) {
  while (g.buried.length && g.buried[0].t <= g.time) {
    const seg = g.segmentById.get(g.buried.shift().id);
    if (!g.breached.has(seg.id) || g.phase !== 'playing') continue;
    const at = standsIn(g, seg), e = seg.entryPoint, zone = getZoneAt(g.castle, e.x, e.y, 0) || g.castle.zones.find((z) => z.layer === 0), o = seg.dockPoint, m = seg.x + seg.w / 2;
    at.forEach(([x, y], i) => {
      const d = standUp(g, garrisonOf(g).castle.dead.type, { x, y, layer: 0, post: { x, y }, zoneId: zone.id, life: 1e9, facing: Math.abs(o.x - e.x) > 20 ? Math.sign(o.x - e.x) : x < m ? -1 : 1 });
      Object.assign(d, { state: 'idle', phase: 0, risingT: 0, gate: { id: seg.id, dead: true, in: false, on: false, t0: g.time + i * 0.09 } });
      emitBurst(g.fx, x, y, { count: 6, kind: 'dust', color: '#9aa58c', speed: 48, life: 0.7, size: 3, gravity: 30 });
    });
    if (at.length) emitPopup(g.fx, m, seg.y + seg.h / 2 - 44, 'THE WALL WAKES!', '#8cf0aa', 13, { priority: true });
  }
}

/** One of them, each tick: he stands where he stands. */
export function tickWallDead(g, d, dt) {
  if (!g.breached.has(d.gate.id)) { crumble(g, d); return; }
  d.x = d.postX; d.y = d.postY; d.route = [];
  const foe = g.time > d.gate.t0 + CLIMB && inReach(g, d);
  if (foe) { strike(g, d, foe, dt); return; }
  if (d.attacking) endAttack(d);
  d.targetId = null; d.state = d.animState = 'idle'; d.animT = (d.animT || 0) + dt;
}

function crumble(g, d) {
  if (d.state === 'death') return;
  d.state = 'death'; d.deathT = 0; d.attacking = false; d.buffed = false;
  emitBurst(g.fx, d.x, d.y - 8, { count: 7, kind: 'dust', color: '#b9bccb', speed: 42, life: 0.6, size: 3, gravity: 60 });
}

/** A mason has begun on the gap: they lie down in it, and he builds them in again. */
export function layToRest(g, seg) {
  let n = 0;
  for (const d of g.defenders) if (d.gate?.dead && d.gate.id === seg.id && d.state !== 'death' && !d.remove) { crumble(g, d); n++; }
  if (n) sfxAt(g, seg.entryPoint, 'boneRattle');
}
