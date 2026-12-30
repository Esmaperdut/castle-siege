// js/warlordTroops.js
// Written by tests/warlord-troops.mjs: what each warlord sends in a whole siege (average, difficulty Siege).
// troops: [type, how many, share of all the gold they pay (%)], the biggest share first.
export const WARLORD_TROOPS = {
  ironmaw: { troops: [['invader_knight', 180, 65], ['invader_raider', 191, 19], ['invader_archer', 97, 16]], engines: [['ladder', 7], ['tower', 4], ['ram', 2]] },
  vesper: { troops: [['invader_raider', 318, 43], ['invader_archer', 135, 31], ['invader_knight', 52, 26]], engines: [['ladder', 51], ['ram', 2], ['tower', 1]] },
  gorgrak: { troops: [['ork_black', 81, 33], ['ork_savage', 141, 26], ['ork_boyz', 97, 21], ['ork_troll', 11, 7], ['ork_shaman', 15, 5], ['ork_night_goblin', 75, 4], ['ork_wolf_rider', 19, 3], ['ork_giant', 1, 2]], engines: [['ladder', 7], ['tower', 4], ['ram', 2]] },
  skabnatch: { troops: [['ork_night_goblin', 428, 34], ['ork_forest_goblin', 127, 14], ['ork_shaman', 23, 12], ['ork_wolf_rider', 41, 12], ['ork_savage', 26, 8], ['ork_black', 11, 8], ['ork_cave_goblin', 57, 6], ['ork_troll', 5, 6]], engines: [['ladder', 55], ['ram', 1], ['tower', 1]] },
  grubnak: { troops: [['ork_boyz', 99, 36], ['ork_cave_goblin', 264, 28], ['ork_black', 18, 12], ['ork_night_goblin', 134, 11], ['ork_shaman', 14, 8], ['ork_troll', 3, 3], ['ork_forest_goblin', 25, 3]], engines: [['ladder', 20], ['ram', 2]] },
  ulka: { troops: [['ork_boyz', 153, 37], ['ork_wolf_rider', 174, 33], ['ork_black', 24, 11], ['ork_troll', 9, 6], ['ork_shaman', 13, 5], ['ork_savage', 18, 4], ['ork_night_goblin', 38, 2], ['ork_cave_goblin', 19, 1], ['ork_forest_goblin', 18, 1]], engines: [['ladder', 8], ['tower', 3], ['ram', 2]] },
  vaelith: { troops: [['undead_skeleton', 245, 30], ['undead_zombie', 150, 18], ['undead_swordsman', 93, 18], ['undead_rider', 25, 12], ['undead_archer', 41, 8], ['undead_wraith', 20, 7], ['undead_hulk', 7, 7]], engines: [['ladder', 23], ['tower', 3], ['ram', 2]] },
  tallow: { troops: [['undead_skeleton', 190, 26], ['undead_zombie', 137, 19], ['undead_swordsman', 74, 16], ['undead_wraith', 35, 14], ['undead_archer', 52, 11], ['undead_rider', 18, 9], ['undead_mourner', 14, 4], ['undead_lord', 1, 2]], engines: [['ladder', 35], ['ram', 2], ['tower', 2]] },
  valmont: { troops: [['lily_knight', 94, 43], ['lily_footman', 177, 22], ['lily_tourney', 38, 21], ['lily_bowman', 57, 12], ['lily_maiden', 4, 2], ['lily_griffin', 1, 1]], engines: [['ladder', 20], ['ram', 2], ['tower', 1]] },
  ysolde: { troops: [['lily_footman', 175, 31], ['lily_peasant', 304, 27], ['lily_bowman', 56, 17], ['lily_maiden', 26, 16], ['lily_knight', 11, 7], ['lily_griffin', 1, 2]], engines: [['ladder', 45], ['ram', 2], ['tower', 1]] },
  perrin: { troops: [['lily_pegasus', 49, 30], ['lily_footman', 205, 25], ['lily_bowman', 116, 23], ['lily_knight', 39, 17], ['lily_griffin', 3, 3], ['lily_peasant', 32, 2], ['lily_maiden', 1, 0]], engines: [['ladder', 27], ['ram', 2], ['tower', 1]] },
  hargrim: { troops: [['dwarf_warrior', 232, 44], ['dwarf_hammer', 49, 27], ['dwarf_gunner', 62, 18], ['dwarf_ancestor', 7, 9], ['dwarf_king', 1, 2]], engines: [['ladder', 33], ['ram', 2]] },
  brunna: { troops: [['dwarf_warrior', 206, 41], ['dwarf_gunner', 84, 26], ['dwarf_copter', 18, 13], ['dwarf_hammer', 18, 10], ['dwarf_crew', 56, 10]], engines: [['ladder', 35], ['cannon', 5], ['tower', 1]] },
  skarn: { troops: [['dwarf_berserker', 177, 50], ['dwarf_warrior', 213, 34], ['dwarf_miner', 49, 16], ['dwarf_hammer', 3, 1]], engines: [['ladder', 53]] },
  tiaret: { troops: [['tomb_lidbearer', 208, 42], ['tomb_bowman', 69, 19], ['tomb_chariot', 18, 11], ['tomb_mummy', 149, 10], ['tomb_embalmer', 15, 8], ['tomb_colossus', 4, 7], ['tomb_queen', 1, 2]], engines: [['ladder', 37], ['ram', 2], ['tower', 1]] },
  nebamun: { troops: [['tomb_mummy', 461, 40], ['tomb_bowman', 56, 20], ['tomb_lidbearer', 69, 18], ['tomb_soulbird', 15, 13], ['tomb_embalmer', 14, 9]], engines: [['ladder', 41], ['ram', 2], ['hourglass', 1]] },
  senu: { troops: [['tomb_lidbearer', 208, 47], ['tomb_bowman', 66, 20], ['tomb_mummy', 229, 17], ['tomb_beetle', 24, 11], ['tomb_colossus', 2, 4], ['tomb_embalmer', 4, 2]], engines: [['ladder', 20], ['ram', 2], ['ramp', 1]] },
};
