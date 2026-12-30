// js/warlordTroops.js
// Written by tests/warlord-troops.mjs: what each warlord sends in a whole siege (average, difficulty Siege).
// troops: [type, how many, share of all the gold they pay (%)], the biggest share first.
export const WARLORD_TROOPS = {
  ironmaw: { troops: [['invader_knight', 186, 68], ['invader_raider', 184, 18], ['invader_archer', 85, 14]], engines: [['ladder', 9], ['ram', 2], ['tower', 2]] },
  vesper: { troops: [['invader_raider', 266, 40], ['invader_archer', 141, 35], ['invader_knight', 45, 25]], engines: [['ladder', 19], ['ram', 1]] },
  gorgrak: { troops: [['ork_black', 80, 32], ['ork_savage', 140, 26], ['ork_boyz', 96, 21], ['ork_troll', 13, 8], ['ork_shaman', 17, 5], ['ork_night_goblin', 77, 4], ['ork_wolf_rider', 16, 3], ['ork_giant', 1, 2]], engines: [['ladder', 7], ['tower', 4], ['ram', 2]] },
  skabnatch: { troops: [['ork_night_goblin', 307, 28], ['ork_forest_goblin', 120, 14], ['ork_shaman', 23, 14], ['ork_wolf_rider', 42, 14], ['ork_savage', 28, 10], ['ork_cave_goblin', 62, 7], ['ork_troll', 5, 6], ['ork_black', 8, 6]], engines: [['ladder', 19], ['ram', 1]] },
  grubnak: { troops: [['ork_boyz', 101, 38], ['ork_cave_goblin', 253, 27], ['ork_night_goblin', 122, 10], ['ork_black', 13, 9], ['ork_shaman', 16, 9], ['ork_forest_goblin', 31, 3], ['ork_troll', 3, 3]], engines: [['ladder', 14], ['ram', 2]] },
  ulka: { troops: [['ork_boyz', 159, 39], ['ork_wolf_rider', 172, 33], ['ork_black', 22, 10], ['ork_troll', 7, 5], ['ork_shaman', 14, 5], ['ork_savage', 17, 3], ['ork_night_goblin', 39, 2], ['ork_forest_goblin', 21, 1], ['ork_cave_goblin', 17, 1]], engines: [['ladder', 9], ['tower', 3], ['ram', 2]] },
  vaelith: { troops: [['undead_skeleton', 223, 29], ['undead_swordsman', 91, 19], ['undead_zombie', 137, 18], ['undead_rider', 24, 11], ['undead_archer', 48, 10], ['undead_hulk', 6, 6], ['undead_wraith', 17, 6]], engines: [['ladder', 17], ['ram', 2], ['tower', 1]] },
  tallow: { troops: [['undead_skeleton', 144, 21], ['undead_zombie', 136, 20], ['undead_swordsman', 81, 18], ['undead_wraith', 32, 13], ['undead_archer', 55, 12], ['undead_rider', 15, 8], ['undead_mourner', 16, 5], ['undead_lord', 1, 2]], engines: [['ladder', 15], ['ram', 2]] },
  valmont: { troops: [['lily_knight', 90, 41], ['lily_tourney', 42, 22], ['lily_footman', 166, 20], ['lily_bowman', 68, 14], ['lily_maiden', 4, 2], ['lily_griffin', 1, 1]], engines: [['ladder', 14], ['ram', 2], ['tower', 1]] },
  ysolde: { troops: [['lily_peasant', 309, 32], ['lily_footman', 114, 23], ['lily_bowman', 56, 19], ['lily_maiden', 25, 17], ['lily_knight', 9, 7], ['lily_griffin', 1, 2]], engines: [['ladder', 19], ['ram', 2]] },
  perrin: { troops: [['lily_pegasus', 49, 32], ['lily_footman', 190, 25], ['lily_bowman', 100, 22], ['lily_knight', 33, 16], ['lily_griffin', 3, 4], ['lily_peasant', 33, 2], ['lily_maiden', 1, 0]], engines: [['ladder', 17], ['ram', 2]] },
  hargrim: { troops: [['dwarf_warrior', 205, 42], ['dwarf_hammer', 50, 30], ['dwarf_gunner', 54, 17], ['dwarf_ancestor', 7, 9], ['dwarf_king', 1, 2]], engines: [['ladder', 15], ['ram', 2]] },
  brunna: { troops: [['dwarf_warrior', 171, 36], ['dwarf_gunner', 79, 26], ['dwarf_copter', 19, 14], ['dwarf_hammer', 20, 12], ['dwarf_crew', 63, 12]], engines: [['ladder', 18], ['cannon', 5]] },
  skarn: { troops: [['dwarf_berserker', 158, 53], ['dwarf_warrior', 142, 27], ['dwarf_miner', 48, 18], ['dwarf_hammer', 3, 2]], engines: [['ladder', 19]] },
  tiaret: { troops: [['tomb_lidbearer', 208, 46], ['tomb_bowman', 69, 20], ['tomb_chariot', 18, 12], ['tomb_mummy', 116, 9], ['tomb_colossus', 4, 8], ['tomb_embalmer', 5, 3], ['tomb_queen', 1, 2]], engines: [['ladder', 17], ['ram', 2]] },
  nebamun: { troops: [['tomb_mummy', 435, 41], ['tomb_lidbearer', 80, 23], ['tomb_bowman', 54, 20], ['tomb_soulbird', 15, 14], ['tomb_embalmer', 3, 2]], engines: [['ladder', 18], ['ram', 2], ['hourglass', 1]] },
  senu: { troops: [['tomb_lidbearer', 247, 48], ['tomb_bowman', 77, 20], ['tomb_mummy', 244, 16], ['tomb_beetle', 28, 11], ['tomb_colossus', 2, 3], ['tomb_embalmer', 4, 2]], engines: [['ladder', 13], ['ramp', 2], ['ram', 2]] },
  nerion: { troops: [['drowned_blade', 378, 39], ['drowned_headsman', 53, 16], ['drowned_spiner', 89, 16], ['drowned_dancer', 68, 15], ['drowned_drake', 21, 9], ['drowned_dragon', 6, 4], ['drowned_prince', 1, 1], ['drowned_nerion', 1, 1]], engines: [['ladder', 19], ['ram', 2]] },
  corvane: { troops: [['drowned_blade', 408, 42], ['drowned_headsman', 67, 20], ['drowned_spiner', 93, 16], ['drowned_dancer', 65, 14], ['drowned_sisters', 5, 6], ['drowned_corvane', 1, 1]], engines: [['ladder', 19], ['anchor', 2]] },
  velka: { troops: [['drowned_blade', 407, 42], ['drowned_headsman', 67, 20], ['drowned_dancer', 86, 19], ['drowned_spiner', 102, 18], ['drowned_velka', 1, 1]], engines: [['ladder', 16], ['tower', 2], ['ram', 2]] },
  rowan: { troops: [['grove_guard', 363, 50], ['grove_fox', 35, 17], ['grove_twigling', 166, 10], ['grove_archer', 35, 9], ['grove_owl', 19, 8], ['grove_sapling', 14, 3], ['grove_lady', 1, 2], ['grove_gardener', 4, 1]], engines: [['ladder', 17], ['root', 3], ['ram', 2]] },
  yew: { troops: [['grove_guard', 281, 50], ['grove_archer', 55, 18], ['grove_fox', 28, 17], ['grove_birch', 5, 8], ['grove_twigling', 67, 5], ['grove_yew', 1, 3]], engines: [['wood', 23]] },
  hern: { troops: [['grove_guard', 331, 46], ['grove_fox', 40, 19], ['grove_archer', 43, 11], ['grove_twigling', 161, 10], ['grove_stag', 6, 7], ['grove_birch', 2, 2], ['grove_hern', 1, 2], ['grove_hern_up', 1, 1], ['grove_gardener', 2, 1]], engines: [['ladder', 19]] },
};
