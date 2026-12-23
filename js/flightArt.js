// js/flightArt.js
// How every flyer looks on the wing: one set of poses, worked out from its flight (js/sim/flight.js:
// gathering itself, climbing, cruising, coming down, just landed, shot down), for whichever painter
// draws the creature. Its shadow stays on the ground below: that is where it is, and where it lands.
import { drawLilyFlyer, beat, poseMix, GLIDE, FLARE, RAISED, FOLDED } from './lilyArt.js';
import { drawDwarfCopter } from './dwarfArt.js';

const LAND_S = 0.4;                                    // s it takes to fold its wings (LANDED in sim/flight.js)
const BEATS = { lily_griffin: 6.4 };                   // wing beats, rad/s (a heavier body: slower)
const cl = (v) => Math.max(0, Math.min(1, v));
const sm = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
const mix = (a, b, k) => a + (b - a) * k;

/** True while a flyer needs drawing here instead of as a unit on its feet. */
export const onTheWing = (u, now) => !!(u.cfg && u.cfg.fly) && (!!u.air || now - (u.landT ?? -9) < LAND_S);

/** Px its picture is above its place on the ground. */
export const heightOf = (u) => (u.air ? u.air.h : 0);

export function drawFlight(ctx, u, now, time) {
  const a = u.air, fly = u.cfg.fly;
  const o = { h: heightOf(u), facing: u.facing, time, seed: u.id };
  if (fly.bombs) { // (a machine: its rotor turns, and it leans the way it goes)
    if (u.state === 'death') Object.assign(o, { spin: 0.2, pitch: 0.5 * cl(u.deathT * 3) });
    drawDwarfCopter(ctx, u.x, u.y, { ...o, h: o.h + Math.sin(time * 3 + u.id) * 2, pitch: o.pitch ?? 0.1, bombs: a && !a.home ? a.left : 0 });
    return;
  }
  const draw = (more) => drawLilyFlyer(ctx, u.type, u.x, u.y, { ...o, ...more });
  if (u.state === 'death') return draw({ state: 'death', phase: u.phase });
  if (!a) { // down: it takes the weight on bent legs, and folds its wings
    const k = sm(1 - (now - u.landT) / LAND_S);
    return draw({ state: 'idle', crouch: k, wings: poseMix(FOLDED, FLARE, k) });
  }
  if (a.t < 0) { // gathering itself: down on its legs, wings up
    const k = 1 + a.t / 0.45;
    return draw({ state: 'idle', crouch: Math.sin(k * Math.PI * 0.75), wings: poseMix(GLIDE, RAISED, sm(k * 1.1)) });
  }
  const w = BEATS[u.type] || 7.4;
  const climb = 1 - sm(a.t / 0.9), down = a.t > 0.8 ? 1 - a.k : 0; // (its height is only given up to land)
  const glide = sm(Math.sin(a.t * 1.1 + u.id) * 2 - 0.6) * (1 - climb) * (1 - sm(down * 3));
  let wings = poseMix(beat(a.t * w + u.id), GLIDE, glide);
  wings = poseMix(wings, poseMix(beat(a.t * w * 1.5, 0.4), FLARE, 0.75), sm(down * 1.6));
  draw({
    h: o.h + Math.sin(time * 2 + u.id) * 3 * a.k,
    air: {
      w: wings,
      pitch: mix(mix(-0.05, 0.1, glide), -0.32, Math.max(climb, sm(down * 1.5))) - (u.flash || 0) * 0.12,
      reach: sm(down * 1.7),
      low: glide * 0.5,
    },
  });
}
