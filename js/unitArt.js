// js/unitArt.js
// Unit metadata for all 9 human Keep & Rampart characters (used by simulation & woodcut renderer).

import { ORK_UNIT_TYPES } from './orkArt.js';
import { UNDEAD_UNIT_TYPES } from './undeadMeta.js';
import { DWARF_UNIT_TYPES } from './dwarfMeta.js';
import { LILY_UNIT_TYPES } from './lilyMeta.js';
import { TOMB_UNIT_TYPES } from './tombMeta.js';
import { DROWNED_UNIT_TYPES } from './drownedMeta.js';
import { GROVE_UNIT_TYPES } from './groveMeta.js';
import { HOST_DEFENDERS, artOf } from './garrisons.js';

export const UNIT_TYPES = {
  defender_commander:    { id: 'defender_commander',    name: 'Commander',    faction: 'defender', hitPhase: 0.48, baseScale: 1.18 },
  defender_warboss:      { id: 'defender_warboss',      name: 'Warboss',      faction: 'defender', hitPhase: 0.48, baseScale: 1.20 }, // (how the Commander of the orks is drawn)
  defender_lateking:     { id: 'defender_lateking',     name: 'Late King',    faction: 'defender', hitPhase: 0.48, baseScale: 1.20 }, // (... of the Undead)
  defender_keywarden:    { id: 'defender_keywarden',    name: 'Keywarden',    faction: 'defender', hitPhase: 0.48, baseScale: 1.32 }, // (... of the dwarfs)
  defender_ladymarshal:  { id: 'defender_ladymarshal',  name: 'Lady Marshal', faction: 'defender', hitPhase: 0.48, baseScale: 1.22 }, // (... of the Lily)
  defender_unsealed:     { id: 'defender_unsealed',     name: 'Unsealed King', faction: 'defender', hitPhase: 0.48, baseScale: 1.16 }, // (... of the Patient Dynasty)
  defender_queen:        { id: 'defender_queen',        name: 'Merciful Queen', faction: 'defender', hitPhase: 0.48, baseScale: 1.18 }, // (... of the Black Court)
  defender_keeper:       { id: 'defender_keeper',       name: 'Keeper of Rings', faction: 'defender', hitPhase: 0.50, baseScale: 1.2 }, // (... of the Walking Wood)
  defender_shieldbearer: { id: 'defender_shieldbearer', name: 'Shieldbearer', faction: 'defender', hitPhase: 0.50, baseScale: 1.00 },
  defender_longbowman:   { id: 'defender_longbowman',   name: 'Longbowman',   faction: 'defender', hitPhase: 0.65, baseScale: 0.98 },
  defender_crossbowman:  { id: 'defender_crossbowman',  name: 'Crossbowman',  faction: 'defender', hitPhase: 0.35, baseScale: 0.98 },
  defender_halberdier:   { id: 'defender_halberdier',   name: 'Halberdier',   faction: 'defender', hitPhase: 0.45, baseScale: 1.08 },
  defender_mason:        { id: 'defender_mason',        name: 'Castle Mason', faction: 'defender', hitPhase: 0.45, baseScale: 0.96 },
  invader_raider:        { id: 'invader_raider',        name: 'Raider',       faction: 'invader',  hitPhase: 0.50, baseScale: 1.00 },
  invader_knight:        { id: 'invader_knight',        name: 'Heavy Knight', faction: 'invader',  hitPhase: 0.50, baseScale: 1.14 },
  invader_archer:        { id: 'invader_archer',        name: 'Archer',       faction: 'invader',  hitPhase: 0.65, baseScale: 0.98 },
};
// (the other armies in the player's service: drawn and timed as the same ones among the attackers)
const HOST_TYPES = { ...ORK_UNIT_TYPES, ...UNDEAD_UNIT_TYPES, ...DWARF_UNIT_TYPES, ...LILY_UNIT_TYPES, ...TOMB_UNIT_TYPES, ...DROWNED_UNIT_TYPES, ...GROVE_UNIT_TYPES };
for (const id of Object.keys(HOST_DEFENDERS)) UNIT_TYPES[id] = { ...HOST_TYPES[artOf(id)], id, faction: 'defender' };
