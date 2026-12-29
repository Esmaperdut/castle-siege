// KEEP & RAMPART - thrown back: by a Griffin's landing, by a Hammer Guard's third blow; and thrown
// aside, by whatever comes down from the air on the spot where they stand.
import { resolveDefenderMovement, isOnCourtyardFloor, isOnRampartSurface, besideDrop } from '../castles.js';
import { bodyRadius } from '../config.js';
import { emitBurst } from '../particles.js';
import { crowdMayPlace, invaderSolidAt, layer1Walkable, inCourtyard, floorOf } from './movement.js';
import { endAttack } from './combat.js';

const KNOCK_S = 0.4; // s it takes, fast at first

const up = (d) => d && !d.remove && !d.dead && d.state !== 'death';
const isInvader = (g, d) => d !== g.commander && d.postLayer === undefined;
const throwTo = (g, who, dx, dy) => (g.knocks || (g.knocks = [])).push({ who, layer: who.layer, dx, dy, t: 0 });

/** Throws `who`, a defender or an attacker, `push` px away from `from`. (The Commander stands: he is the player's own man.) */
export function knockBack(g, from, who, push) {
  if (who === g.commander) return;
  const dx = who.x - from.x, dy = who.y - from.y, l = Math.hypot(dx, dy) || 1;
  throwTo(g, who, dx / l * push, dy / l * push);
  if (isInvader(g, who)) g.knocks.at(-1).reels = true; // (his own blow is lost: it would hold him where he strikes from)
}

/** Those who stand where `u` comes down, friend or foe: it lands with force, and they are thrown clear. */
export function under(g, u) {
  const R = bodyRadius(u);
  return [...g.invaders, ...g.defenders, g.commander].filter((d) => d !== u && up(d) && d.layer === u.layer
    && !d.climbing && !d.descending && !d.towerId && Math.hypot(d.x - u.x, d.y - u.y) < R + bodyRadius(d));
}

/** Each of them goes to the nearest floor beside it that has room for him. */
export function throwAside(g, u, those) {
  const all = [...g.invaders, ...g.defenders, g.commander].filter((d) => d !== u && up(d) && d.layer === u.layer);
  const at = new Map(all.map((d) => [d, d]));
  const R = bodyRadius(u);
  // (the outermost first: he makes way for those behind him)
  for (const d of those.slice().sort((a, b) => Math.hypot(b.x - u.x, b.y - u.y) - Math.hypot(a.x - u.x, a.y - u.y))) {
    const r = bodyRadius(d);
    const floor = isInvader(g, d)
      ? (x, y) => (d.layer === 1 ? layer1Walkable(g, x, y) && besideDrop(g.castle, x, y) >= r : !invaderSolidAt(g, x, y) && inCourtyard(g, x, y) === inCourtyard(g, u.x, u.y))
      : (x, y) => (d.layer === 1 ? isOnRampartSurface(g.castle, x, y, g.breached, 5) : isOnCourtyardFloor(floorOf(g, d), x, y, 8));
    const a0 = Math.atan2(d.y - u.y, d.x - u.x);
    let best = null, bs = Infinity;
    for (let far = R + r + 4; far < R + r + 40; far += 7) {
      for (let k = 0; k < 24; k++) {
        const a = a0 + k * Math.PI / 12, x = u.x + Math.cos(a) * far, y = u.y + Math.sin(a) * far;
        let s = Math.hypot(x - d.x, y - d.y);
        if (s >= bs || !floor(x, y)) continue;
        for (const [o, p] of at) if (o !== d) s += 3 * Math.max(0, r + bodyRadius(o) + 2 - Math.hypot(p.x - x, p.y - y));
        if (s < bs) { bs = s; best = { x, y }; }
      }
    }
    if (!best) continue;
    at.set(d, best);
    if (isInvader(g, d)) endAttack(d);
    throwTo(g, d, best.x - d.x, best.y - d.y);
    emitBurst(g.fx, d.x, d.y, { count: 3, kind: 'dust', color: '#d8cba6', speed: 60, life: 0.45, size: 3, gravity: 40 });
  }
}

/** Each goes as far as the floor he stands on does. */
export function stepKnocks(g, dt) {
  if (!g.knocks || !g.knocks.length) return;
  for (const k of g.knocks) {
    const d = k.who;
    k.t += dt;
    if (k.t >= KNOCK_S || !up(d) || d.layer !== k.layer) { k.t = KNOCK_S; continue; }
    const v = 2 * (1 - k.t / KNOCK_S) / KNOCK_S * dt;
    const x = d.x + k.dx * v, y = d.y + k.dy * v;
    if (isInvader(g, d)) {
      d._held = false;
      if (k.reels && d.attacking) endAttack(d);
      if (crowdMayPlace(g, d, x, y)) { d.x = x; d.y = y; } else if (crowdMayPlace(g, d, x, d.y)) d.x = x; else if (crowdMayPlace(g, d, d.x, y)) d.y = y;
      continue;
    }
    const to = resolveDefenderMovement(floorOf(g, d), d.x, d.y, d.layer, x, y, g.breached);
    // (nobody is thrown up a stair: he would end between the floor and the wall)
    if (to.layer === d.layer && (d.layer === 1 || isOnCourtyardFloor(floorOf(g, d), to.x, to.y, 8))) { d.x = to.x; d.y = to.y; }
  }
  g.knocks = g.knocks.filter((k) => k.t < KNOCK_S);
}
