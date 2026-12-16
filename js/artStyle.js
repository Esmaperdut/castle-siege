// js/artStyle.js
// Single art style module for Keep & Rampart: Ironwood Woodcut + animations
// (formerly "woodcut (A) + animations"), including custom units in js/woodcutNewUnits.js.

import { drawWoodcutUnit, drawWoodcutPortrait } from './woodcutArt.js';
import './woodcutNewUnits.js'; // registers Cave Goblin, Wolf Rider and Orc Boyz
import './undeadArt.js'; // registers the Undead Host
import { bakeWoodcutBase } from './woodcutTerrain.js';
import { bakeGorgeBase } from './gorgeTerrain.js';

/** Same opts as drawWoodcutUnit: { state, phase, facing, time, buffed, flash, scale, seed }. */
export function drawAnyUnit(ctx, type, x, y, opts = {}) {
  opts.fx = true;
  drawWoodcutUnit(ctx, type, x, y, opts);
}

export function drawAnyPortrait(ctx, type, cx, cy, size = 34) {
  drawWoodcutPortrait(ctx, type, cx, cy, size);
}

/** Baked static map + castle. */
/** opts.roads === false: leave the approach roads off the map (the Show Roads option). */
export function bakeAnyCastleBase(castle, scale = 2, opts = {}) {
  if (castle.biome === 'gorge') return bakeGorgeBase(castle, scale, opts);
  return bakeWoodcutBase(castle, scale, opts);
}
