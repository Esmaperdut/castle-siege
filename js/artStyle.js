// js/artStyle.js
// Unit art style switch (pause menu): 'classic' (the original art), 'woodcut' (style A)
// or 'woodcut_fx' (style A with the improved-animation layer). Everything that paints a
// unit, a unit portrait or the baked map goes through drawAnyUnit / drawAnyPortrait /
// bakeAnyCastleBase. Both woodcut styles use the woodcut maps and castles.

import { drawUnit, drawUnitPortrait } from './unitArt.js';
import { ORK_UNIT_TYPES, drawOrkUnit, drawOrkPortrait } from './orkArt.js';
import { drawWoodcutUnit, drawWoodcutPortrait } from './woodcutArt.js';
import { bakeCastleBase } from './terrain.js';
import { bakeWoodcutBase } from './woodcutTerrain.js';

export const ART_STYLES = ['classic', 'woodcut', 'woodcut_fx'];
const LS_ART = 'kr_art_style';

let style = 'classic';
try {
  const saved = localStorage.getItem(LS_ART);
  if (ART_STYLES.includes(saved)) style = saved;
} catch (e) { /* private mode */ }

const listeners = new Set();

export function getArtStyle() { return style; }

export function setArtStyle(next) {
  if (!ART_STYLES.includes(next) || next === style) return;
  style = next;
  try { localStorage.setItem(LS_ART, style); } catch (e) { /* private mode */ }
  for (const fn of listeners) fn(style);
}

export function onArtStyleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Same opts as drawOrkUnit / drawUnit: { state, phase, facing, time, buffed, flash, scale, seed }. */
export function drawAnyUnit(ctx, type, x, y, opts) {
  if (style === 'classic') {
    if (ORK_UNIT_TYPES[type]) drawOrkUnit(ctx, type, x, y, opts);
    else drawUnit(ctx, type, x, y, opts);
    return;
  }
  opts.fx = style === 'woodcut_fx';
  drawWoodcutUnit(ctx, type, x, y, opts);
}

export function drawAnyPortrait(ctx, type, cx, cy, size) {
  if (style !== 'classic') drawWoodcutPortrait(ctx, type, cx, cy, size);
  else if (ORK_UNIT_TYPES[type]) drawOrkPortrait(ctx, type, cx, cy, size);
  else drawUnitPortrait(ctx, type, cx, cy, size);
}

/** Baked static map + castle for the current style (same geometry either way). */
export function bakeAnyCastleBase(castle, scale = 2) {
  return style === 'classic' ? bakeCastleBase(castle, scale) : bakeWoodcutBase(castle, scale);
}
