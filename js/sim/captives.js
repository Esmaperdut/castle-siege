// js/sim/captives.js
// Mistress Velka does not kill your men, she keeps them. Whoever falls on an outer wall is chained and pulled over the
// edge (never the Commander, never one who was only there for a while). With her next assault they come back, in the
// cage on top of her siege tower:
//   no bow, bolt or spell of yours is aimed at it while one of them is inside;
//   its bridge down, a Headsman takes one of them every SLAY seconds;
//   broken by hand, whoever is still inside steps out onto that wall and walks to his post, at half his health.
// All of it is `g.captor = { held }` (those waiting for a tower) and `s.cage` (those on it). Once empty it is a siege
// tower like any other, and in everything else it always was one.
import { SIEGE, WORLD_SPEED } from '../config.js';
import { dirVec, dist, lerp, clamp } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { isOnRampartSurface, isOnCourtyardFloor } from '../castles.js';
import { sfxAt } from './state.js';
import { isOnBattlefield, invaderSolidAt } from './movement.js';
import { comeBack } from './tomb.js';

export const CAGE_MOST = 6;                             // of them in one cage
export const SLAY = SIEGE.tower.cageSlay * WORLD_SPEED; // (counted in the player's own seconds, like his Commander's walk)
const REACH = 100;                                 // px of wall-walk he is dragged at most
const HAUL = 1.5;                                  // s from his fall until he is over the edge and gone

/** The siege is hers: from now on she takes prisoners. */
export function startCaptives(g) { g.captor = { held: [] }; }

/** Over which edge he goes from where he fell: { ex, ey } the edge, { x1, y1 } below it. Null: too far from any. */
function edgeFrom(g, d) {
  let best = null, bd = Infinity;
  for (const s of g.castle.dockSlots) {
    const q = dist(d.x, d.y, s.rampartPt.x, s.rampartPt.y);
    if (!s.inner && q < bd) { bd = q; best = s; }
  }
  if (!best) return null;
  const u = dirVec(best.approachDir); // (toward the wall: he goes the other way)
  for (let k = 0; k <= REACH; k += 3) {
    const x = d.x - u.x * k, y = d.y - u.y * k;
    if (isOnRampartSurface(g.castle, x, y, g.breached, 0)) continue;
    const x1 = x - u.x * 24, y1 = y - u.y * 24;
    return isOnBattlefield(x1, y1, 4) && !isOnCourtyardFloor(g.castle, x1, y1, 0) && !invaderSolidAt(g, x1 - u.x * 8, y1 - u.y * 8) ? { ex: x, ey: y, x1, y1 } : null;
  }
  return null;
}

/** `d` has just fallen: does she take him? */
export function takesCaptive(g, d) {
  const V = g.captor;
  if (!V || d.layer !== 1 || d.lifeT > 0 || V.held.length >= CAGE_MOST) return false;
  const to = edgeFrom(g, d);
  if (!to) return false;
  V.held.push({ type: d.type, x: d.postX, y: d.postY, layer: d.postLayer, zoneId: d.zoneId });
  d.hauled = { x0: d.x, y0: d.y, ...to };
  sfxAt(g, d, 'manChained');
  emitPopup(g.fx, d.x, d.y - 34, 'CHAINED', '#d9b0ff', 12, { priority: true });
  g.events.emit('manTaken', { d });
  return true;
}

/** Drags him to the edge and over it. True when he is gone. */
export function haul(d) {
  const h = d.hauled, t = d.deathT / HAUL, k = clamp((t - 0.22) / 0.5, 0, 1), f = clamp((t - 0.72) / 0.28, 0, 1);
  d.x = lerp(lerp(h.x0, h.ex, k * k), h.x1, f);
  d.y = lerp(lerp(h.y0, h.ey, k * k), h.y1, f);
  return t >= 1;
}

/** Her tower sets out: with everybody she has. */
export function loadCage(g, s) {
  s.caged = true;
  s.cage = g.captor.held.splice(0, CAGE_MOST);
  s.slayT = SLAY;
  if (s.cage.length) g.events.emit('cageComes', { s });
}

/** The bridge is down: one after another. */
export function tickCage(g, s, dt) {
  if (!s.cage.length || g.routing) return;
  if (!s.cageSeen) { s.cageSeen = true; g.events.emit('cageOpens', { s }); }
  s.slayT -= dt;
  if (s.slayT > 0) return;
  s.slayT += SLAY;
  s.slainT = g.time;
  s.cage.shift();
  emitBurst(g.fx, s.x, s.y - 14, { count: 9, kind: 'blood', color: '#8f2320', speed: 90, life: 0.5, size: 2.4, gravity: 150 });
  emitPopup(g.fx, s.x, s.y - 52, s.cage.length ? `ONE GONE, ${s.cage.length} LEFT` : 'THE LAST ONE IS GONE', '#ff8a72', 12, { priority: true });
  sfxAt(g, s, 'captiveSlain');
  g.events.emit('captiveSlain', { s });
}

/** The tower is down, whatever brought it down: they come home. */
export function freeCage(g, s) {
  const men = s.cage.splice(0), u = dirVec(s.dir);
  let home = 0;
  men.forEach((e, i) => {
    // (along the wall, out of each other's way; with no wall left there he comes round by the Keep)
    const o = (i - (men.length - 1) / 2) * 15, x = s.rampartX + Math.abs(u.y) * o, y = s.rampartY + Math.abs(u.x) * o;
    const at = [[x, y], [s.rampartX, s.rampartY]].find(([a, b]) => s.state0 === 'docked' && !g.breached.has(s.segId) && isOnRampartSurface(g.castle, a, b, g.breached, 5));
    const d = comeBack(g, e, at && { x: at[0], y: at[1], layer: 1 });
    if (!d) return;
    d.hp = d.maxHp / 2;
    g.stats.defendersLost--;
    home++;
    emitRing(g.fx, d.x, d.y, { r0: 4, r1: 24, life: 0.7, color: 'rgba(255, 216, 102, 0.95)', width: 2.5 });
  });
  if (!home) return;
  emitPopup(g.fx, s.rampartX, s.rampartY - 44, `${home} ${home > 1 ? 'MEN' : 'MAN'} HOME`, '#ffe484', 15, { priority: true });
  sfxAt(g, s, 'cageFreed');
  g.events.emit('menHome', { s, n: home });
}
