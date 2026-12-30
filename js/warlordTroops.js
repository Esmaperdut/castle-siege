// js/warlordTroops.js
// Written by tests/warlord-troops.mjs: what each warlord sends in a whole siege (average, difficulty Siege).
// troops: [type, how many, share of all the gold they pay (%)], the biggest share first.
export const WARLORD_TROOPS = {
  ironmaw: { troops: [['invader_knight', 171, 65], ['invader_raider', 193, 20], ['invader_archer', 84, 15]], engines: [['ladder', 10], ['ram', 2], ['tower', 2]] },
  vesper: { troops: [['invader_raider', 257, 39], ['invader_archer', 135, 34], ['invader_knight', 49, 27]], engines: [['ladder', 19], ['ram', 2]] },
  gorgrak: { troops: [['ork_black', 73, 30], ['ork_savage', 145, 28], ['ork_boyz', 94, 21], ['ork_troll', 12, 7], ['ork_shaman', 16, 5], ['ork_night_goblin', 78, 4], ['ork_wolf_rider', 18, 3], ['ork_giant', 1, 2]], engines: [['ladder', 6], ['tower', 5], ['ram', 2]] },
  skabnatch: { troops: [['ork_night_goblin', 315, 27], ['ork_forest_goblin', 130, 15], ['ork_wolf_rider', 43, 14], ['ork_shaman', 21, 12], ['ork_savage', 30, 10], ['ork_black', 11, 8], ['ork_cave_goblin', 59, 7], ['ork_troll', 5, 6]], engines: [['ladder', 19], ['ram', 1]] },
  grubnak: { troops: [['ork_boyz', 99, 37], ['ork_cave_goblin', 260, 28], ['ork_black', 16, 11], ['ork_night_goblin', 119, 10], ['ork_shaman', 15, 8], ['ork_troll', 3, 3], ['ork_forest_goblin', 29, 3]], engines: [['ladder', 14], ['ram', 2]] },
  ulka: { troops: [['ork_boyz', 154, 37], ['ork_wolf_rider', 172, 33], ['ork_black', 28, 13], ['ork_shaman', 14, 5], ['ork_troll', 6, 4], ['ork_savage', 17, 4], ['ork_night_goblin', 36, 2], ['ork_forest_goblin', 18, 1], ['ork_cave_goblin', 18, 1]], engines: [['ladder', 8], ['tower', 3], ['ram', 2]] },
  vaelith: { troops: [['undead_skeleton', 221, 30], ['undead_zombie', 137, 18], ['undead_swordsman', 83, 17], ['undead_rider', 26, 13], ['undead_archer', 40, 8], ['undead_wraith', 18, 7], ['undead_hulk', 6, 6]], engines: [['ladder', 18], ['ram', 2], ['tower', 1]] },
  tallow: { troops: [['undead_skeleton', 147, 22], ['undead_swordsman', 85, 20], ['undead_zombie', 127, 19], ['undead_wraith', 34, 14], ['undead_archer', 52, 12], ['undead_rider', 12, 6], ['undead_mourner', 16, 5], ['undead_lord', 1, 2]], engines: [['ladder', 15], ['ram', 2]] },
  valmont: { troops: [['lily_knight', 91, 41], ['lily_tourney', 40, 21], ['lily_footman', 168, 21], ['lily_bowman', 66, 14], ['lily_maiden', 4, 2], ['lily_griffin', 1, 1]], engines: [['ladder', 14], ['ram', 2]] },
  ysolde: { troops: [['lily_peasant', 317, 32], ['lily_footman', 114, 23], ['lily_bowman', 54, 18], ['lily_maiden', 25, 17], ['lily_knight', 9, 7], ['lily_griffin', 1, 2]], engines: [['ladder', 19], ['ram', 2]] },
  perrin: { troops: [['lily_pegasus', 50, 32], ['lily_footman', 192, 25], ['lily_bowman', 105, 22], ['lily_knight', 31, 15], ['lily_griffin', 3, 4], ['lily_peasant', 33, 2], ['lily_maiden', 1, 0]], engines: [['ladder', 18], ['ram', 2]] },
  hargrim: { troops: [['dwarf_warrior', 208, 43], ['dwarf_hammer', 46, 28], ['dwarf_gunner', 57, 18], ['dwarf_ancestor', 7, 9], ['dwarf_king', 1, 2]], engines: [['ladder', 15], ['ram', 2]] },
  brunna: { troops: [['dwarf_warrior', 168, 36], ['dwarf_gunner', 78, 26], ['dwarf_copter', 18, 14], ['dwarf_crew', 64, 12], ['dwarf_hammer', 20, 12]], engines: [['ladder', 18], ['cannon', 5]] },
  skarn: { troops: [['dwarf_berserker', 158, 53], ['dwarf_warrior', 139, 26], ['dwarf_miner', 51, 19], ['dwarf_hammer', 3, 2]], engines: [['ladder', 19]] },
  tiaret: { troops: [['tomb_lidbearer', 204, 45], ['tomb_bowman', 74, 22], ['tomb_chariot', 18, 12], ['tomb_mummy', 114, 8], ['tomb_colossus', 4, 8], ['tomb_embalmer', 5, 3], ['tomb_queen', 1, 2]], engines: [['ladder', 17], ['ram', 2]] },
  nebamun: { troops: [['tomb_mummy', 420, 41], ['tomb_bowman', 60, 23], ['tomb_lidbearer', 68, 20], ['tomb_soulbird', 14, 14], ['tomb_embalmer', 3, 2]], engines: [['ladder', 18], ['ram', 2], ['hourglass', 1]] },
  senu: { troops: [['tomb_lidbearer', 256, 48], ['tomb_bowman', 83, 21], ['tomb_mummy', 245, 15], ['tomb_beetle', 29, 11], ['tomb_colossus', 2, 3], ['tomb_embalmer', 4, 2]], engines: [['ladder', 13], ['ramp', 2], ['ram', 2]] },
  nerion: { troops: [['drowned_blade', 380, 39], ['drowned_headsman', 57, 17], ['drowned_spiner', 91, 16], ['drowned_dancer', 62, 14], ['drowned_drake', 21, 9], ['drowned_dragon', 6, 4], ['drowned_prince', 1, 1], ['drowned_nerion', 1, 1]], engines: [['ladder', 19], ['ram', 2]] },
  corvane: { troops: [['drowned_blade', 404, 42], ['drowned_headsman', 66, 20], ['drowned_spiner', 91, 16], ['drowned_dancer', 62, 14], ['drowned_sisters', 5, 7], ['drowned_corvane', 1, 1]], engines: [['ladder', 19], ['anchor', 2]] },
};
