// js/unitArt.js
// Unit metadata for all 9 human Keep & Rampart characters (used by simulation & woodcut renderer).

import { ORK_UNIT_TYPES } from './orkArt.js';
import { ORK_DEFENDER_ORDER, orkOf } from './orkGarrison.js';

export const UNIT_TYPES = {
  defender_commander:    { id: 'defender_commander',    name: 'Commander',    faction: 'defender', hitPhase: 0.48, baseScale: 1.18 },
  defender_warboss:      { id: 'defender_warboss',      name: 'Warboss',      faction: 'defender', hitPhase: 0.48, baseScale: 1.20 }, // (how the Commander of the orks is drawn)
  defender_shieldbearer: { id: 'defender_shieldbearer', name: 'Shieldbearer', faction: 'defender', hitPhase: 0.50, baseScale: 1.00 },
  defender_longbowman:   { id: 'defender_longbowman',   name: 'Longbowman',   faction: 'defender', hitPhase: 0.65, baseScale: 0.98 },
  defender_crossbowman:  { id: 'defender_crossbowman',  name: 'Crossbowman',  faction: 'defender', hitPhase: 0.35, baseScale: 0.98 },
  defender_halberdier:   { id: 'defender_halberdier',   name: 'Halberdier',   faction: 'defender', hitPhase: 0.45, baseScale: 1.08 },
  defender_mason:        { id: 'defender_mason',        name: 'Castle Mason', faction: 'defender', hitPhase: 0.45, baseScale: 0.96 },
  invader_raider:        { id: 'invader_raider',        name: 'Raider',       faction: 'invader',  hitPhase: 0.50, baseScale: 1.00 },
  invader_knight:        { id: 'invader_knight',        name: 'Heavy Knight', faction: 'invader',  hitPhase: 0.50, baseScale: 1.14 },
  invader_archer:        { id: 'invader_archer',        name: 'Archer',       faction: 'invader',  hitPhase: 0.65, baseScale: 0.98 },
};
// (the Ork garrison: drawn and timed as the same orks among the attackers)
for (const id of ORK_DEFENDER_ORDER) UNIT_TYPES[id] = { ...ORK_UNIT_TYPES[orkOf(id)], id, faction: 'defender' };
