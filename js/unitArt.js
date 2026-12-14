// js/unitArt.js
// Unit metadata for all 9 human Keep & Rampart characters (used by simulation & woodcut renderer).

export const UNIT_TYPES = {
  defender_commander:    { id: 'defender_commander',    name: 'Commander',    faction: 'defender', hitPhase: 0.48, baseScale: 1.18 },
  defender_shieldbearer: { id: 'defender_shieldbearer', name: 'Shieldbearer', faction: 'defender', hitPhase: 0.50, baseScale: 1.00 },
  defender_longbowman:   { id: 'defender_longbowman',   name: 'Longbowman',   faction: 'defender', hitPhase: 0.65, baseScale: 0.98 },
  defender_crossbowman:  { id: 'defender_crossbowman',  name: 'Crossbowman',  faction: 'defender', hitPhase: 0.35, baseScale: 0.98 },
  defender_halberdier:   { id: 'defender_halberdier',   name: 'Halberdier',   faction: 'defender', hitPhase: 0.45, baseScale: 1.08 },
  defender_mason:        { id: 'defender_mason',        name: 'Castle Mason', faction: 'defender', hitPhase: 0.45, baseScale: 0.96 },
  invader_raider:        { id: 'invader_raider',        name: 'Raider',       faction: 'invader',  hitPhase: 0.50, baseScale: 1.00 },
  invader_knight:        { id: 'invader_knight',        name: 'Heavy Knight', faction: 'invader',  hitPhase: 0.50, baseScale: 1.14 },
  invader_archer:        { id: 'invader_archer',        name: 'Archer',       faction: 'invader',  hitPhase: 0.65, baseScale: 0.98 },
};
