// KEEP & RAMPART - thrown back: by a Griffin's landing, by a Hammer Guard's third blow.
import { resolveDefenderMovement } from '../castles.js';

const KNOCK_S = 0.4; // s it takes, fast at first

/** Throws defender `who` `push` px away from `from`. (The Commander stands: he is the player's own man.) */
export function knockBack(g, from, who, push) {
  if (who === g.commander) return;
  (g.knocks || (g.knocks = [])).push({ who, x: from.x, y: from.y, layer: who.layer, push, t: 0 });
}

/** Each goes as far as the floor he stands on does. */
export function stepKnocks(g, dt) {
  if (!g.knocks || !g.knocks.length) return;
  for (const k of g.knocks) {
    const d = k.who;
    k.t += dt;
    if (k.t >= KNOCK_S || d.state === 'death' || d.remove || d.layer !== k.layer) { k.t = KNOCK_S; continue; }
    const v = 2 * k.push * (1 - k.t / KNOCK_S) / KNOCK_S;
    const dx = d.x - k.x, dy = d.y - k.y, l = Math.hypot(dx, dy) || 1;
    const to = resolveDefenderMovement(g.castle, d.x, d.y, d.layer, d.x + dx / l * v * dt, d.y + dy / l * v * dt, g.breached);
    if (to.layer === d.layer) { d.x = to.x; d.y = to.y; }
  }
  g.knocks = g.knocks.filter((k) => k.t < KNOCK_S);
}
