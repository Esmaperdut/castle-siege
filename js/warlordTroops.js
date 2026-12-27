// js/warlordTroops.js
// Written by tests/warlord-troops.mjs: what each warlord sends in a whole siege (average, difficulty Siege).
// troops: [type, how many, share of all the gold they pay (%)], the biggest share first.
export const WARLORD_TROOPS = {
  ironmaw: { troops: [['invader_knight', 184, 68], ['invader_raider', 179, 18], ['invader_archer', 83, 14]], engines: [['ladder', 6], ['ram', 4], ['tower', 1]] },
  vesper: { troops: [['invader_raider', 309, 41], ['invader_archer', 137, 30], ['invader_knight', 58, 28]], engines: [['ladder', 49], ['ram', 3], ['tower', 1]] },
  gorgrak: { troops: [['ork_black', 67, 28], ['ork_savage', 140, 27], ['ork_boyz', 94, 21], ['ork_troll', 13, 9], ['ork_shaman', 17, 6], ['ork_night_goblin', 79, 4], ['ork_wolf_rider', 19, 3], ['ork_giant', 1, 2]], engines: [['ram', 3], ['tower', 2], ['ladder', 2]] },
  skabnatch: { troops: [['ork_night_goblin', 431, 34], ['ork_forest_goblin', 140, 15], ['ork_wolf_rider', 46, 14], ['ork_shaman', 23, 12], ['ork_savage', 28, 9], ['ork_troll', 6, 7], ['ork_cave_goblin', 53, 6], ['ork_black', 6, 4]], engines: [['ladder', 54]] },
  grubnak: { troops: [['ork_boyz', 103, 42], ['ork_cave_goblin', 199, 23], ['ork_black', 18, 14], ['ork_night_goblin', 92, 8], ['ork_shaman', 14, 8], ['ork_forest_goblin', 28, 3], ['ork_troll', 1, 1]], engines: [['ladder', 7], ['ram', 3]] },
  ulka: { troops: [['ork_boyz', 148, 36], ['ork_wolf_rider', 163, 31], ['ork_black', 31, 14], ['ork_troll', 7, 5], ['ork_shaman', 14, 5], ['ork_savage', 20, 4], ['ork_forest_goblin', 22, 2], ['ork_night_goblin', 28, 1], ['ork_cave_goblin', 16, 1]], engines: [['ladder', 5], ['ram', 3], ['tower', 1]] },
  vaelith: { troops: [['undead_skeleton', 209, 27], ['undead_zombie', 150, 19], ['undead_swordsman', 91, 18], ['undead_rider', 29, 14], ['undead_archer', 46, 9], ['undead_wraith', 21, 8], ['undead_hulk', 6, 6]], engines: [['ladder', 10], ['ram', 4], ['tower', 1]] },
  tallow: { troops: [['undead_skeleton', 145, 22], ['undead_zombie', 130, 20], ['undead_swordsman', 73, 18], ['undead_archer', 53, 13], ['undead_wraith', 26, 12], ['undead_rider', 14, 8], ['undead_mourner', 14, 5], ['undead_lord', 1, 2]], engines: [['ladder', 17], ['ram', 4]] },
  valmont: { troops: [['lily_knight', 86, 40], ['lily_footman', 177, 23], ['lily_tourney', 40, 22], ['lily_bowman', 58, 12], ['lily_maiden', 4, 2], ['lily_griffin', 1, 1]], engines: [['ladder', 13], ['ram', 4]] },
  ysolde: { troops: [['lily_footman', 172, 31], ['lily_peasant', 316, 29], ['lily_bowman', 53, 16], ['lily_maiden', 25, 15], ['lily_knight', 10, 7], ['lily_griffin', 1, 2]], engines: [['ladder', 47], ['ram', 2], ['tower', 1]] },
  perrin: { troops: [['lily_pegasus', 45, 29], ['lily_footman', 215, 28], ['lily_bowman', 105, 22], ['lily_knight', 31, 15], ['lily_griffin', 3, 4], ['lily_peasant', 35, 2], ['lily_maiden', 1, 0]], engines: [['ladder', 25], ['ram', 3]] },
  hargrim: { troops: [['dwarf_warrior', 204, 41], ['dwarf_hammer', 49, 28], ['dwarf_gunner', 63, 19], ['dwarf_ancestor', 7, 9], ['dwarf_king', 1, 2]], engines: [['ladder', 19], ['ram', 3]] },
  brunna: { troops: [['dwarf_warrior', 193, 39], ['dwarf_gunner', 84, 26], ['dwarf_copter', 19, 14], ['dwarf_crew', 59, 11], ['dwarf_hammer', 18, 10]], engines: [['ladder', 31], ['cannon', 5]] },
  skarn: { troops: [['dwarf_berserker', 180, 52], ['dwarf_warrior', 200, 32], ['dwarf_miner', 45, 15], ['dwarf_hammer', 3, 1]], engines: [['ladder', 47]] },
};
