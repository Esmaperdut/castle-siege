// js/artStyle.js
// Single art style module for Keep & Rampart: Ironwood Woodcut + animations
// (formerly "woodcut (A) + animations"), with unit families in their own files.

import { drawWoodcutUnit, drawWoodcutPortrait } from './woodcutArt.js';
import './garrisonArt.js'; // registers the garrison and its Commander
import './warbossArt.js'; // registers the Commander of the Ork garrison
import './goblinArt.js'; // registers the four goblins
import './orkWarriorArt.js'; // registers the four orks
import './trollGiantArt.js'; // registers the Troll and the Giant
import './undeadArt.js'; // registers the Undead Host
import './tallowArt.js'; // ... and Mother Tallow's own
import './lilyArt.js'; // registers the Lily Kingdom
import './dwarfArt.js'; // registers the Grudge Hold (dwarfs)
import './hostCommanders.js'; // registers the Commanders and builders of the Undead, dwarf and Lily garrisons
import './ratArt.js'; // registers the Undercity (rats)
import './sunlessArt.js'; // registers the Sunless (northern raiders)
import './drownedArt.js'; // registers the Black Court (dark elves)
import './courtGarrisonArt.js'; // ... and what it has only as a garrison
import './groveArt.js'; // registers the Walking Wood (wood elves)
import './groveGarrisonArt.js'; // ... and what it has only as a garrison
import './noonArt.js'; // registers the Long Noon (lizards)
import './pitArt.js'; // registers the Brimstone Host (demons)
import './lanternArt.js'; // registers the Thousand Lanterns (the eastern empire)
import './tombArt.js'; // registers the Patient Dynasty (the dead of the desert)
import { bakeWoodcutBase } from './woodcutTerrain.js';
import { bakeGorgeBase } from './gorgeTerrain.js';
import { bakeStyled, styleOf } from './castleStyles.js';
import { breachPalette } from './breachArt.js';

/** Same opts as drawWoodcutUnit: { state, phase, facing, time, buffed, flash, scale, seed }. */
export function drawAnyUnit(ctx, type, x, y, opts = {}) {
  opts.fx = true;
  drawWoodcutUnit(ctx, type, x, y, opts);
}

export function drawAnyPortrait(ctx, type, cx, cy, size = 34) {
  drawWoodcutPortrait(ctx, type, cx, cy, size);
}

/** Baked static map + castle, in the style of the army that holds it if it has one. */
export function bakeAnyCastleBase(castle, scale = 2) {
  if (castle.biome === 'gorge') return bakeGorgeBase(castle, scale, styleOf(castle), breachPalette(castle));
  if (styleOf(castle)) return bakeStyled(castle, styleOf(castle), scale);
  return bakeWoodcutBase(castle, scale);
}
