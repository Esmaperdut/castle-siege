// js/flightArt.js
// How every flyer looks on the wing: one set of poses, worked out from its flight (js/sim/flight.js:
// gathering itself, climbing, cruising, coming down, just landed, shot down), for whichever painter
// draws the creature. Its shadow stays on the ground below: that is where it is, and where it lands.
import { drawLilyFlyer, beat, poseMix, GLIDE, FLARE, RAISED, FOLDED } from './lilyArt.js';
import { drawDwarfCopter } from './dwarfArt.js';
import { drawSoulBird, soul } from './tombArt.js';
import { drawDrownedDragon, nerionUp } from './drownedArt.js';
import { drawAnyUnit } from './artStyle.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { drawGroveOwl, drawAcorn } from './groveArt.js';

const ALOFT = 'defender_drowned_aloft';
const LAND_S = 0.4;                                    // s it takes to fold its wings (LANDED in sim/flight.js)
const BEATS = { lily_griffin: 6.4 };                   // wing beats, rad/s (a heavier body: slower)
const cl = (v) => Math.max(0, Math.min(1, v));
const sm = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
const mix = (a, b, k) => a + (b - a) * k;

/** True while a flyer needs drawing here instead of as a unit on its feet. */
export const onTheWing = (u, now) => !!(u.cfg && u.cfg.fly) && (!!u.air || now - (u.landT ?? -9) < LAND_S);

/** Px its picture is above its place on the ground. */
/** Is this owl of yours on its seat? */
const roosting = (u) => u.state !== 'death' && (u.owl === 'waits' || u.owl === 'sleeps');
/** px over its ground point where the bar of an Owl Rider of yours goes. */
export const overOwl = (u) => (roosting(u) ? 60 : 54 + heightOf(u));
export const heightOf = (u) => (u.air ? u.air.h : 0);

const WARN_S = 2.2; // s before it comes down that its mark shows
/** Where it is about to come down: a shadow that closes in; as wide as its landing hits, if it does. */
export function drawLandingMark(ctx, u, time) {
  const a = u.air, fly = u.cfg.fly;
  if (!a || a.home || a.t < 0 || fly.bombs || fly.carries || fly.pass || fly.sows || fly.sweep || fly.roosts || u.state === 'death') return;
  const left = Math.hypot(a.to.x - u.x, a.to.y - u.y) / (fly.speed * 0.8);
  if (left > WARN_S) return;
  const k = sm(1 - left / WARN_S), r = fly.slam ? fly.slam.r : 24;
  ctx.save();
  ctx.translate(a.to.x, a.to.y);
  ctx.scale(1, 0.62);
  ctx.fillStyle = `rgba(28, 18, 12, ${(0.12 + 0.24 * k).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(0, 0, r * (0.35 + 0.4 * k), 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(214, 74, 52, ${(0.35 + 0.5 * k).toFixed(3)})`;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([9, 6]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath(); ctx.arc(0, 0, r * (1.35 - 0.35 * k), 0, 7); ctx.stroke();
  ctx.restore();
}

export function drawFlight(ctx, u, now, time) {
  const a = u.air, fly = u.cfg.fly;
  const o = { h: heightOf(u), facing: u.facing, time, seed: u.id };
  if (fly.carries) { // (her own picture: a bird with the face of whoever died last)
    const dead = u.state === 'death';
    if (u.soul && !dead) soul(ctx, u.x + u.facing * 6, u.y - o.h + 22, 1, time);
    drawSoulBird(ctx, u.x, u.y, { h: o.h + (dead ? 0 : Math.sin(time * 2 + u.id) * 3), facing: u.facing, scale: 1.06, time: time + u.id, pitch: dead ? 0.8 * cl(u.deathT * 3) : (u.flash || 0) * -0.12, claws: u.soul ? 1 : 0, glide: sm(Math.sin((a ? a.t : 0) * 0.8 + u.id) * 2 - 0.4) });
    return;
  }
  if (fly.roosts) { // (an Owl Rider of yours: on the Keep's roof, or on its way)
    const dead = u.state === 'death';
    if (roosting(u)) return void drawAnyUnit(ctx, 'defender_grove_perch', u.x, u.y, { state: u.owl === 'sleeps' ? 'walk' : 'idle', phase: (time * 0.3 + u.id * 0.37) % 1, facing: 1, time, seed: u.id, flash: u.flash, scale: 1 });
    if (!dead) { ctx.fillStyle = `rgba(23, 17, 10, ${(0.3 * (1 - o.h / 160)).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(u.x, u.y, 20, 5.6, 0, 0, 7); ctx.fill(); }
    drawAnyUnit(ctx, 'defender_grove_stoop', u.x, u.y - o.h, { state: dead ? 'death' : u.owl === 'strikes' || (u.owl === 'goes' && o.h < 20 && u.owlT > 0.2) ? 'attack' : 'walk', phase: dead ? u.phase : (time * 1.3 + u.id * 0.37) % 1, facing: u.facing, time, seed: u.id, flash: u.flash, scale: 1 });
    return;
  }
  if (fly.sweep) { // (the Court Dragon along the player's own wall: its picture is painted 44 px up, times its size)
    const dead = u.state === 'death', s = DROWNED_UNIT_TYPES.drowned_aloft.baseScale, breath = a ? a.breath : 0;
    if (!dead) { ctx.fillStyle = `rgba(23, 17, 10, ${(0.34 * (1 - o.h / 160)).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(u.x, u.y, 26, 9, 0, 0, 7); ctx.fill(); }
    drawAnyUnit(ctx, ALOFT, u.x, u.y + (dead ? 0 : 44 * s - o.h), { state: dead ? 'death' : breath > 0.5 ? 'attack' : 'walk', phase: dead ? u.phase : breath > 0.5 ? 0.5 + 0.2 * Math.sin(time * 9) : (time * 1.1) % 1, facing: u.facing, time, seed: u.id, flash: u.flash, scale: 1 });
    return;
  }
  if (fly.pass) { // (one of the Black Court's dragons; its neck goes down as it breathes)
    if (u.state === 'death') return void drawAnyUnit(ctx, 'drowned_dragon', u.x, u.y, { state: 'death', phase: u.phase, facing: u.facing, time, seed: u.id, scale: 1 });
    const b = a ? a.breath || 0 : 0, along = u._run && Math.abs(u._run.y - u.y) > Math.abs(u._run.x - u.x) ? -22 * b * u.facing : 0; // (flying up or down the screen: its mouth over the lane)
    drawDrownedDragon(ctx, u.x + along, u.y, { h: o.h + Math.sin(time * 2 + u.id) * 2, facing: u.facing, time: time + u.id, breath: b, aim: b, glide: b * 0.6, len: 34, pitch: (u.flash || 0) * -0.1, crew: fly && u.cfg.rides ? nerionUp : true });
    return;
  }
  if (fly.sows) { // (an Owl Rider, with an acorn in its claws or without)
    if (u.state === 'death') return void drawAnyUnit(ctx, u.type, u.x, u.y, { state: 'death', phase: u.phase, facing: u.facing, time, seed: u.id, scale: 1 });
    const h = o.h + Math.sin(time * 1.8 + u.id) * 2, p = u.attacking ? u.phase : 0;
    drawGroveOwl(ctx, u.x, u.y, { h, facing: u.facing, time: time + u.id, glide: sm(Math.sin(time * 0.7 + u.id) * 1.6 + 0.5), pitch: (u.flash || 0) * -0.12, aim: p < 0.55 ? sm((p - 0.1) / 0.34) : 0, shot: p >= 0.55 && p < 0.75 ? (p - 0.55) / 0.2 : 0 });
    if (u.seed) drawAcorn(ctx, u.x + u.facing * 2, u.y - h + 30, 1.05);
    return;
  }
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
