// js/sim/holdGap.js: the Commander holds a gap, and the masons close it behind him
//   While he stands in a gap (and STEPS_OUT s after, for the last blow of the hammer) enemies in it
//   or before it don't keep the masons away: only those who got past him do. The last plank waits
//   till he is out (js/sim/defenders.js), and as the timber goes up it drives out whoever is in the gap.
import { inBreachCut } from '../castles.js';
import { bodyRadius } from '../config.js';
import { pointInRectPad } from '../utils.js';
import { emitPopup, emitRing } from '../particles.js';
import { sfxAt } from './state.js';
import { breachedSegs, invaderSolidAt, inCourtyard } from './movement.js';

const STEPS_OUT = 1.6;
const SAID_AGAIN = 10; // s

/** Is (x, y) in the gap `seg` leaves, or within `pad` px of it? */
export const inGap = (seg, x, y, pad = 0) => pointInRectPad(x, y, seg, pad) || !!(seg.bulge && pointInRectPad(x, y, seg.bulge, pad)) || !!(seg.corner && inBreachCut(seg, x, y, pad));

/** Which gap he holds (every tick, as he moves). */
export function tickHold(g) {
  const c = g.commander, seg = !c.dead && c.layer === 0 && g.breached.size ? breachedSegs(g).find((s) => inGap(s, c.x, c.y)) : null;
  if (!seg) return;
  if (c.holds?.id !== seg.id && g.time > (c._holdSaid ?? -99) + SAID_AGAIN) {
    c._holdSaid = g.time;
    const any = g.defenders.some((d) => d.cfg.repair && d.state !== 'death' && !d.remove);
    if (any) sfxAt(g, c, 'gapHeld');
    emitPopup(g.fx, c.x, c.y - 40, any ? 'HOLD IT! THE MASONS CLOSE IT' : 'NO MASON TO CLOSE IT', any ? '#7dd3fc' : '#ffb27a', 12, { priority: true });
  }
  c.holds = { id: seg.id, t: g.time };
}

export const holdsGap = (g, seg) => !g.commander.dead && g.commander.holds?.id === seg.id && g.time - g.commander.holds.t < STEPS_OUT;

/** The gap of `seg` has just been shut: each enemy who was in it is thrown to the nearest free ground outside. */
export function driveOut(g, seg) {
  const those = g.invaders.filter((u) => u.state !== 'death' && !u.remove && !u.air
    && (u.layer === 0 ? inGap(seg, u.x, u.y, 2) : u.descending && inGap(seg, u.descending.bot.x, u.descending.bot.y, 2)));
  const placed = new Set();
  for (const u of those) {
    const r = bodyRadius(u), near = g.invaders.filter((o) => o !== u && o.layer === 0 && o.state !== 'death' && !o.remove && (!those.includes(o) || placed.has(o)));
    const free = (x, y) => !inCourtyard(g, x, y) && !invaderSolidAt(g, x, y) && near.every((o) => Math.hypot(o.x - x, o.y - y) >= r + bodyRadius(o));
    let to = null;
    for (let far = 8; far < 170 && !to; far += 6) {
      for (let k = 0; k < 24 && !to; k++) {
        const a = k * Math.PI / 12, x = u.x + Math.cos(a) * far, y = u.y + Math.sin(a) * far;
        if (free(x, y)) to = { x, y };
      }
    }
    if (!to) continue; // (sim/invaders.js puts him at the foot of the wall)
    u.hurled = { x: u.x, y: u.y, t0: g.time };
    u.x = to.x; u.y = to.y; u.layer = 0; u.descending = null; u.inCourt = false; u.viaBreach = false; u._navPath = null;
    placed.add(u);
  }
  if (those.length) emitRing(g.fx, seg.x + seg.w / 2, seg.y + seg.h / 2, { r0: 12, r1: 70, life: 0.5, color: 'rgba(125, 211, 252, 0.8)', width: 4 });
}
