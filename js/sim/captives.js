// js/sim/captives.js
// Mistress Velka does not kill your men, she keeps them. Before each assault but the first her siege tower comes early,
// with a cage on top, to the wall where most of your men stand close together, and stops short of it. A circle marks
// the fullest place within REACH of it; MARK seconds later her chains take those in it, the nearest to its middle first, TAKES at most (never the Commander). So
// the way to lose few is to space them out. She keeps them in the cage, in sight, and with the assault the tower rolls:
//   no bow, bolt or spell of yours is aimed at it while one of them is inside, or while it waits;
//   its bridge down, a Headsman takes one of them every SLAY seconds;
//   broken by hand, whoever is still inside steps out onto that wall and walks to his post, at half his health.
// All of it is `g.captor` and `s.cage` (those on the tower). Once empty it is a siege tower like any other.
import { SIEGE, WORLD_SPEED } from '../config.js';
import { dirVec, dist, lerp, clamp } from '../utils.js';
import { emitBurst, emitPopup, emitRing } from '../particles.js';
import { WORLD_W, WORLD_H, isOnRampartSurface } from '../castles.js';
import { getSlot, sfxAt } from './state.js';
import { comeBack } from './tomb.js';

export const TAKES = 12;                                // of them at once
export const CIRCLE = 90;                               // px round its middle
export const REACH = 300;                               // px from her tower to that middle, at most
export const BACK = 170;                                // px from its place at the wall that the tower waits, at most
export const MARK = 6 * WORLD_SPEED;                    // from the circle to the chains (counted, as all of this, in the player's own seconds)
export const SLAY = SIEGE.tower.cageSlay * WORLD_SPEED;
const FLY = 1.2, NEXT = 0.03, HAUL = FLY + NEXT * TAKES; // s: a man through the air, one after another, all of them
const LATE = 9;                                         // s she waits for her tower at most

/** The siege is hers. phase: '' | 'comes' (her tower) | 'marks' | 'pulls' | 'holds' (till the assault). */
export function startCaptives(g) { g.captor = { held: [], phase: '', t: 0, at: null, tower: null, side: null, call: null, callT: 0 }; }

const alive = (d) => d.state !== 'death' && !d.remove;
/** Those of yours on the walls she can take. */
const onWalls = (g) => g.defenders.filter((d) => d.layer === 1 && alive(d) && !(d.lifeT > 0));
/** Whom the chains take from the circle round `at`, now. */
export const inCircle = (g, at) => onWalls(g).map((d) => ({ d, q: dist(d.x, d.y, at.x, at.y) })).filter((o) => o.q < CIRCLE).sort((a, b) => a.q - b.q || a.d.id - b.d.id).slice(0, TAKES).map((o) => o.d);
/** Where most of them stand together (`from`: within her chains' reach of it): { x, y, n }, the closest together of those with as many. Null: nobody is there. */
export function fullest(g, from = null) {
  const all = onWalls(g);
  let best = null, most = 0;
  for (const a of all) {
    if (from && dist(a.x, a.y, from.x, from.y) > REACH) continue;
    const near = [];
    for (const b of all) { const q = dist(a.x, a.y, b.x, b.y); if (q < CIRCLE) near.push(q); }
    near.sort((p, q) => p - q).splice(TAKES);
    const k = near.length - near.reduce((s, q) => s + q, 0) / (CIRCLE * TAKES + 1);
    if (k > most) { most = k; best = { x: a.x, y: a.y, n: near.length }; }
  }
  return best;
}

const towerOf = (g) => g.sieges.find((s) => s.id === g.captor.tower && s.state !== 'destroyed' && !s.remove) || null;
/** Her tower stands back till the assault: well on the map, no farther than BACK and with the fullest place in reach, or as near the wall as this. */
export function standsBack(g, s) {
  const V = g.captor;
  return !!V && V.phase !== '' && V.tower === s.id && ((s.x > 56 && s.x < WORLD_W - 56 && s.y > 64 && s.y < WORLD_H - 84 && dist(s.x, s.y, s.groundX, s.groundY) < BACK && !(V.want && dist(s.x, s.y, V.want.x, V.want.y) > REACH - 10)) || dist(s.x, s.y, s.groundX, s.groundY) < 40);
}
/** Nobody shoots at it: with your men in it, or while it waits for them. */
export const cageSafe = (g, s) => !!(s.cage && s.cage.length) || (!!g.captor && g.captor.phase !== '' && g.captor.tower === s.id);

/** She sends for them. `call(at)` brings her tower to the wall by `at`, where most of them stand (null: no room for it yet). */
export function sendCage(g, call) { Object.assign(g.captor, { phase: 'comes', t: 0, at: null, want: null, tower: null, side: null, call, callT: 0 }); }
/** The assault: her tower rolls. */
export function letRoll(g) {
  const V = g.captor, s = towerOf(g);
  if (!V.phase) return;
  if (V.phase === 'marks') grab(g);
  if (s) board(g, s);
  V.phase = '';
  if (s && s.cage.length) g.events.emit('cageComes', { s });
}
/** Is her tower for this assault on the field already? */
export const towerIsOut = (g) => !!g.captor.phase && !!towerOf(g);

function board(g, s) { s.cage.push(...g.captor.held.splice(0)); }

function grab(g) {
  const V = g.captor, s = towerOf(g), men = V.at ? inCircle(g, V.at) : [];
  // (with no tower of hers there: over the nearest edge of the map)
  const far = V.at && [[V.at.x, -60], [V.at.x, WORLD_H + 60], [-60, V.at.y], [WORLD_W + 60, V.at.y]].reduce((a, b) => (dist(a[0], a[1], V.at.x, V.at.y) <= dist(b[0], b[1], V.at.x, V.at.y) ? a : b));
  men.forEach((d, i) => {
    V.held.push({ type: d.type, x: d.postX, y: d.postY, layer: d.postLayer, zoneId: d.zoneId });
    Object.assign(d, { state: 'death', deathT: -i * NEXT, attacking: false, buffed: false, route: [], targetId: null, layer: 2, hauled: { x0: d.x, y0: d.y, x1: s ? s.x : far[0], y1: s ? s.y - 14 : far[1] } });
    g.posts = g.posts.filter((p) => p.ownerId !== d.id);
    g.stats.defendersLost++; // (until he comes home)
    emitBurst(g.fx, d.x, d.y, { count: 4, kind: 'dust', color: '#d8cba6', speed: 60, life: 0.4, size: 3, gravity: 30 });
    if (i % 4 === 0) sfxAt(g, d, 'manChained');
  });
  if (men.length) {
    sfxAt(g, V.at, 'anchorThrown');
    emitPopup(g.fx, V.at.x, V.at.y + 24, `${men.length} TAKEN`, '#ff9d8a', 17, { priority: true });
    g.events.emit('menTaken', { n: men.length });
  }
  V.phase = 'pulls';
  V.t = 0;
}

export function tickCaptor(g, dt) {
  const V = g.captor;
  if (!V.phase || g.routing) return;
  V.t += dt;
  const s = towerOf(g);
  if (V.phase === 'comes') {
    if (!s && V.t >= V.callT) { V.callT = V.t + 1; V.want = fullest(g); const n = V.call && V.call(V.want); if (n) { V.tower = n.id; V.side = getSlot(g, n.slotId)?.side || null; } }
    if (!(s && standsBack(g, s)) && V.t < LATE) return;
    V.at = fullest(g, s);
    V.phase = V.at ? 'marks' : 'holds';
    V.t = 0;
    if (V.at) { sfxAt(g, V.at, 'chainWinds'); g.events.emit('chainsMark', { at: V.at }); }
  } else if (V.phase === 'marks') {
    if (V.t >= MARK) grab(g);
  } else if (V.phase === 'pulls' && V.t >= HAUL) {
    V.phase = 'holds';
    if (s) board(g, s);
  }
}

/** Through the air to her cage, at the end of his chain. True when he is in it. */
export function haul(d) {
  const h = d.hauled, k = clamp(d.deathT / FLY, 0, 1), e = k * k * (3 - 2 * k);
  d.x = lerp(h.x0, h.x1, e);
  d.y = lerp(h.y0, h.y1, e) - Math.sin(k * Math.PI) * 26;
  return k >= 1;
}

/** A tower of hers comes onto the field: whoever she holds and has no cage for goes with it. */
export function loadCage(g, s) {
  s.caged = true;
  s.cage = g.captor.phase ? [] : g.captor.held.splice(0, TAKES);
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
    const row = men.length > 6 ? 2 : 1, o = (Math.floor(i / row) - (Math.ceil(men.length / row) - 1) / 2) * 17, b = row > 1 ? (i % 2) * 18 : 0;
    const x = s.rampartX + Math.abs(u.y) * o + u.x * b, y = s.rampartY + Math.abs(u.x) * o + u.y * b;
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
