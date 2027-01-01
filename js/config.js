// js/config.js
// Central tuning constants for KEEP & RAMPART. Everything balance-related lives here
// so the simulation modules stay readable and the numbers are auditable in one place.

import { HOST_DEFENDERS, HOST_ORDER, artOf } from './garrisons.js';
import { LILY_UNITS } from './lilyMeta.js';
import { DWARF_UNITS } from './dwarfMeta.js';
import { RAT_UNITS } from './ratMeta.js';
import { SUNLESS_UNITS } from './sunlessMeta.js';
import { DROWNED_UNITS } from './drownedMeta.js';
import { GROVE_UNITS } from './groveMeta.js';
import { NOON_UNITS } from './noonMeta.js';
import { PIT_UNITS } from './pitMeta.js';
import { LANTERN_UNITS } from './lanternMeta.js';
import { TOMB_UNITS } from './tombMeta.js';

// ---------------------------------------------------------------- loop / match
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;
// World speed. Every duration, speed and rate in this file is in GAME seconds, and at the
// game's normal speed (100% world pace in the pause menu, 1x game speed) the world runs
// WORLD_SPEED game-seconds per real second: one game-second lasts 1 / 0.7 ≈ 1.43 real seconds.
// That IS normal speed (the numbers were tuned for a faster world, then slowed as a whole);
// nothing runs "at 70%". The commander, the HUD and the match clock run in real seconds.
export const WORLD_SPEED = 0.7;
/** Game seconds → the real seconds they last at normal speed. */
export const realSeconds = (gameSec) => gameSec / WORLD_SPEED;

/** The game speeds the player can pick (the HUD's buttons, keys [ and ]); 0 freezes the battle. */
export const GAME_SPEEDS = [0, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 5, 10];
export const FINAL_WAVE_SECONDS = 210;     // game s of the final enemy reinforcement wave: 5:00 on the clock
export const MATCH_SECONDS = 240;          // legacy reference duration (match ends on wave clear)
export const START_GOLD = 150;
export const GOLD_PER_SEC = 10;
// share of its blow an attacker adds to an objective it has reached but can't strike
// (a gate it waits its turn at, a hold it is massed around) — see sim/pressure.js
// How much of a unit's damage a wall or gate takes (rams take none of this: they do it all).
// Masonry and oak shrug off most of what units do (blades, crowds pressing, arrows in a wooden
// gate): UNIT_WALL_DMG_MUL. The great beasts marked `wallBreaker` (Troll, Giant, Charnel Hulk)
// do twice what a ram would, in everything they do to one: their blows, the weight of one
// waiting at a gate, a giant toppling onto it: BEAST_WALL_MUL.
// `towering` units (Giant, Charnel Hulk) stand taller than the deepest wall-walk (56-72 px):
// masonry hides only their legs, up to the wall's height. (A Troll, 45 px, does not.)
export const UNIT_WALL_DMG_MUL = 0.5;
export const BEAST_WALL_MUL = 2;
/** The share of a unit's damage a wall or gate takes from it. */
export const wallDmgMul = (cfg) => (cfg && cfg.wallBreaker ? BEAST_WALL_MUL : UNIT_WALL_DMG_MUL);
export const CROWD_PRESSURE = 0.2;            // share of a blow each attacker waiting at a wall adds to it

// ---------------------------------------------------------------- commander
export const COMMANDER = {
  hp: 520,
  dmg: 30,
  range: 40,
  atkDur: 0.95,
  speed: 172,
  regen: 7,
  respawn: 5,
};

// ---------------------------------------------------------------- golden aura
// The Commander's presence is a PERMANENT passive aura — no key required.
export const AURA_RADIUS = 115;
export const BUFF_ATK_SPEED = 1.20;        // +20% attack speed inside the aura
export const BUFF_GOLD_BONUS = 0.20;       // +20% kill bounty (rounded up) inside the aura
export const TOWER_RANGED_COVER = 0.25;    // -25% incoming ranged/magic dmg for ranged defenders on watchtowers

// ---------------------------------------------------------------- keep assault doctrine
// The attackers' true objective is the central Keep — but they only rush it
// once a sufficient force is already inside the castle, and even then only a
// share of them goes for the Keep. The rest hunt the garrison across the
// courtyard, so the defenders are never simply ignored.
export const KEEP_ASSAULT = {
  minInside: 11,    // invaders in the courtyard before a keep rush is attempted (Mid Inside: 11-20)
  keepPct: 0.4,     // share of the inside force that assaults the Keep
};

// ---------------------------------------------------------------- battle rules (pause menu)
// rangedCut: longbow and crossbow damage cut (one of RANGED_CUTS)
// morale:    defenders take up to +MORALE.dmg damage as walls and yards are lost (sim/pressure.js)
// bountyMul: share of the gold paid for each kill (0.5 to 1 in 0.05 steps)
// bodyGap: px always kept between two bodies (negative: they may overlap that much); sim/bodies.js
// holdOpenings: soldiers in a yard defend its breaches, stairs and walls under attack, the next man
//              always where they are most outnumbered; off: each goes for the nearest enemy (assignFronts, sim/defenders.js)
export const BATTLE_RULES = { rangedCut: 0, morale: false, bountyMul: 1, bodyGap: 3, holdOpenings: true };
export const BODY_GAP_RANGE = [-10, 10];
export const RANGED_CUTS = [0, 0.2, 0.4];
export const WIDE_ROAD = { lane: 8, row: 18 }; // a group spawning at once: px between lanes, px between ranks
// tick: s between recounts; stepS: s the applied (and shown) morale takes to move one step
export const MORALE = { dmg: 0.4, stepS: 6, tick: 0.5 };

// ---------------------------------------------------------------- stationing
// posts keep the two units' body radii apart: see postGap in sim/defenders.js
export const POST_RADIUS = 9;
// Stationed defenders leave their post to fight nearby attackers, then walk home.
// Their patrol/defense zone is the same radius as the Commander's aura: they can
// roam anywhere within it around their locked post.
export const POST_LEASH = { range: 115, maxDrift: 115, stopMelee: 4, stopRangedFrac: 0.62 };

// ---------------------------------------------------------------- repairs
// Masons shut a breach with timber at this share of the wall's strength; from then on it is a
// damaged wall like any other, and stone replaces the timber as they mend it.
export const BREACH_SHUT = 0.3;
// Above this share of its strength a wall, gate or keep is only scratched: no health bar, and no
// mason sets out for it (one already at it mends it whole).
export const SCRATCHED = 0.97;

// ---------------------------------------------------------------- defenders
// key: hotkey digit. range is in world px. atkDur is one full swing cycle in seconds.
/** The human garrison. Every race's: GARRISONS below. */
export const DEFENDER_ORDER = [
  'defender_shieldbearer',
  'defender_longbowman',
  'defender_crossbowman',
  'defender_halberdier',
  'defender_mason',
];

export const DEFENDERS = {
  defender_shieldbearer: {
    id: 'defender_shieldbearer', hotkey: '1', name: 'Shieldbearer', cost: 40,
    hp: 215, dmg: 12, range: 30, atkDur: 1.00, ranged: false, cleave: 1,
    arrowResist: 0.35,
    blurb: 'Zone tank (-35% arrow dmg). Defends entire assigned wall or courtyard, splits across threats & chops ladders.',
  },
  defender_longbowman: {
    id: 'defender_longbowman', hotkey: '2', name: 'Longbowman', cost: 50,
    hp: 115, dmg: 13, range: 210, atkDur: 1.10, ranged: true, proj: 'arrow',
    arrowArc: 0.30,
    rangeDecay: { fullFrac: 0.25, minMul: 0.82 },
    blurb: 'Rapid arcing arrows (210px, 100%→82% dmg over live reach). Best vs light troops & crews. Towers boost range & grant -25% ranged cover.',
  },
  defender_crossbowman: {
    id: 'defender_crossbowman', hotkey: '3', name: 'Crossbowman', cost: 75,
    hp: 145, dmg: 11, range: 168, atkDur: 1.75, ranged: true, proj: 'bolt',
    arrowArc: 0.16,
    rangeDecay: { fullFrac: 0.25, minMul: 0.70 },
    pierce: { invader_knight: 3.6, tower: 3.0, ram: 3.0, ork_black: 3.0, ork_troll: 2.6, ork_giant: 2.5, ork_boyz: 2.1, undead_rider: 3.0, undead_hulk: 2.6, undead_lord: 2.5, lily_knight: 3.0, lily_tourney: 3.0, lily_pegasus: 2.4, lily_griffin: 2.6, lily_valmont: 2.6, lily_perrin: 2.4, dwarf_hammer: 3.0, dwarf_copter: 2.4, dwarf_ancestor: 2.6, dwarf_king: 2.4, tomb_lidbearer: 1.7, tomb_chariot: 2.6, tomb_colossus: 2.6, tomb_queen: 2.4, tomb_beetle: 1.6, drowned_drake: 2.6, drowned_headsman: 1.7, drowned_corvane: 2.4, drowned_velka: 2.4, drowned_sisters: 2.6, anchor: 1.8, grove_fox: 2.6, grove_birch: 2.5, grove_lady: 2.4, grove_yew: 2.5, grove_hern: 2.4 },
    blurb: 'Armor-piercing bolts (168px, 100%→70% dmg over live reach): 3.6x Knights, 3x Black Orks/Dread Riders/Towers/Rams, 2.6x Trolls/Hulks, 2.1x Boyz. Towers grant -25% ranged cover.',
  },
  defender_halberdier: {
    id: 'defender_halberdier', hotkey: '4', name: 'Halberdier', cost: 85,
    hp: 165, dmg: 26, range: 36, atkDur: 1.40, ranged: false, cleave: 2,
    antiSiege: 2.2,
    oil: { cd: 6, dmg: 24, radius: 54, triggerCount: 2, triggerRange: 92, beneathRange: 74 },
    blurb: 'Zone anti-siege (2.2x) + cleave: smashes ladders, towers & rams. On a wall he also pours boiling oil on whoever is below.',
  },
  defender_mason: {
    id: 'defender_mason', hotkey: '5', name: 'Castle Mason', cost: 150,
    hp: 210, dmg: 7, range: 26, atkDur: 1.20, ranged: false, cleave: 1,
    marchSpeed: 88, repair: true, repairRange: 130, repairAmount: 13.6, rebuildStep: 34.4, keepRepairAmount: 8,
    blurb: 'Master builder. Works wherever no enemy is near, and behind the Commander while he holds a breach: closes it with timber, then mends walls, gates & the Keep.',
  },
  ...HOST_DEFENDERS,
};
/** The races the player can defend with: who each has, in the order of the number keys, and how their Commander fights. */
// castle: what is their own about the castle they hold (js/sim/castleRules.js), and `says`, that in words
export const GARRISONS = {
  human: { id: 'human', name: 'Castle Garrison', commander: 'defender_commander', order: DEFENDER_ORDER,
    desc: 'Steady men with one job each. Longbows and boiling oil do the killing. Balanced Commander aura (+20% attack speed & gold).' },
  ork: { id: 'ork', name: 'Ork Horde', commander: 'defender_warboss', order: HOST_ORDER.ork,
    cleave: 2, auraRate: 1.30, auraMeleeOnly: true,
    castle: { ruins: { towers: 1, open: 1, planks: 2 }, gold: 120, planks: 0.6, close: 1.2, // (planks: of the strength of the wall that was there; 0.6 of it at 1.2 times the pace is half the time)
      says: 'PLANKS WILL DO: what has fallen goes up again in half the time, but stays of planks, 60% as strong as the wall was. You begin with one tower down, one stretch of wall open and two of planks, others every siege, and with 120 more gold.' },
    aura: 'Brawlers inside your aura strike 30% faster and earn 20% more gold. Bows get nothing from it',
    desc: 'From a cheap goblin to a Giant. Warboss cleaves 2 and whips nearby melee into a +30% WAAAGH! (+20% gold on melee kills only). Trolls and Giants stand in the yard.' },
  undead: { id: 'undead', name: 'Undead Host', commander: 'defender_lateking', order: HOST_ORDER.undead,
    raises: { type: 'defender_undead_skeleton', health: 0.5 }, blade: 20, // (whoever the Late King himself kills serves him for good; he pays with a weaker blow than the others' 30)
    desc: 'Skeletons get up once, and whoever a zombie kills fights for you a while. Those the Late King himself kills serve him for good. The king strikes softer than other Commanders.',
    castle: { wall: 0.8, dead: { type: 'defender_undead_skeleton', apart: 20, most: 7, after: 1.2 }, // (px between two of them; after: s till the stones lie still)
      says: 'THE DEAD ARE IN THE WALLS: walls, gates and towers are 20% weaker, but whenever one falls the dead in it stand up in the gap, more of them the bigger it is. They never leave it, and hold it until they are cut down or the gap is shut.' } },
  dwarf: { id: 'dwarf', name: 'Grudge Hold', commander: 'defender_keywarden', order: HOST_ORDER.dwarf,
    cmdHp: 720, cmdSpeed: 135, cmdRegen: 9, wallDmgMul: 0.80, repairMul: 1.35,
    aura: 'Soldiers inside your aura strike 20% faster and earn 20% more gold. Walls in it take 20% less damage, and masons mend 35% faster',
    desc: 'Slow, stubborn and well armoured. Keywarden is slower and tougher: walls in his aura take 20% less damage and Hold Masons repair 35% faster.',
    castle: { gold: -40, better: { by: 0.3, pace: 0.5 }, // (by: at most; pace: that much of what he mends)
      says: 'NEVER FINISHED: whatever your Hold Masons mend comes out stronger than it was, up to 30%, and with nothing to mend they build on. Bronze bands show it; a wall that falls loses it. In return you begin with 40 less gold.' } },
  lily: { id: 'lily', name: 'Lily Kingdom', commander: 'defender_ladymarshal', order: HOST_ORDER.lily,
    cmdSpeed: 205, cmdRespawn: 3.5, auraSpeedMul: 1.20, auraWard: { every: 6, ward: 12 },
    desc: 'Cheap crowds behind good shields, Maidens to ward them, and knights in the yard. Lady Marshal rides fast (3.5s regroup), hastens nearby defenders (+20% speed) and refreshes a 12-HP ward.',
    castle: { banners: { n: 2, circle: 0.75 }, // (circle: her own and theirs, of the size other Commanders have)
      says: 'TWO BANNERS: when Lady Marshal steps onto a tower her banner goes up there, and her circle stays with it when she leaves. She has two: a third takes down the oldest. A tower that falls loses its banner, and gets none until it is stone again. In return every circle of hers is a quarter smaller than another Commander has.' } },
  tomb: { id: 'tomb', name: 'Patient Dynasty', commander: 'defender_unsealed', order: HOST_ORDER.tomb,
    castle: { wall: 1.25, close: 0.625, seal: true, // (close: 1.25 times the wall at 0.625 of the pace is twice the time)
      says: 'BUILT ONCE: walls, gates and towers are 25% stronger, but a fallen stretch takes twice as long to close. A north gate, where the castle has another one, is walled up: as strong as a wall.' },
    tomb: true, // (whoever falls is mended under the Keep and comes back: js/sim/tomb.js)
    desc: 'The dearest soldiers there are, and you buy each only once. Whoever falls goes to the TOMB under the Keep, which mends them one at a time, the dearer the longer. Then he walks back to his post.' },
  drowned: { id: 'drowned', name: 'Black Court', commander: 'defender_queen', order: HOST_ORDER.drowned,
    mercy: 1 / 3, auraRate: 1, // (whoever near her has less than this left of his health dies: js/sim/courtGuard.js; and nobody strikes faster for her)
    aura: 'MERCY: an enemy inside your circle with less than a third of his health left dies at once (not the great ones). Your soldiers do not strike faster in it, but earn 20% more gold',
    desc: 'Quick, deadly, and easily killed. They wound a crowd, and the Merciful Queen finishes it: near her, whoever is under a third of his health dies. Walk her to where the wounded are.',
    castle: { wall: 0.8, blades: { share: 0.25, most: 70 }, // (of his full health; and no more than that many)
      says: 'THE WALL CUTS: its battlements are blades. Whoever comes over them, by ladder, siege tower, ramp or by hand, loses a quarter of his health (the great ones 70 at most; it never kills). In return walls, gates and towers are 20% weaker.' } },
  grove: { id: 'grove', name: 'Walking Wood', commander: 'defender_keeper', order: HOST_ORDER.grove,
    castle: { wall: 0.8, grows: 0.01, // (of its full strength, each s of the player's)
      says: 'THE WALL IS ALIVE: walls, gates and towers are 20% weaker, but never stop growing back, even while they are struck. A few enemies get nowhere; a crowd is soon through. Where no enemy stands in it, a gap grows shut with a hedge in 30 seconds.' },
    rings: { every: 15, most: 3, health: 0.25, might: 0.2 }, auraRate: 1, // (s of the player's; each leaf: that much more of what he began with: js/sim/rings.js)
    aura: 'RINGS: every 15 seconds in your circle a soldier grows a golden leaf, three at most: 25% more health and 20% harder blows each, until he falls. Nobody strikes faster in it, but all earn 20% more gold',
    desc: 'Weak when they are new, strong when they have grown. Near the Keeper of Rings a soldier gains a golden leaf every 15 seconds, up to three, and keeps them until he falls. Use the quiet: whom do you raise, and who holds without you?' },
};
export const garrisonOf = (g) => GARRISONS[(g && g.defenderRace) || 'human'] || GARRISONS.human;
/** Whose part a defender plays (what he aims at first): his own, or that of the human he is like. */
export const partOf = (d) => (d.cfg && d.cfg.like) || d.type;

// ---------------------------------------------------------------- invaders
// Invaders are glass cannons: fragile individually, overwhelming in numbers.
export const INVADERS = {
  invader_raider: {
    id: 'invader_raider', name: 'Raider', hp: 58, dmg: 9, range: 27, atkDur: 1.00,
    speed: 50, bounty: 6, chip: 5,
  },
  invader_knight: {
    id: 'invader_knight', name: 'Heavy Knight', hp: 132, dmg: 17, range: 31, atkDur: 1.35,
    speed: 37, bounty: 22, chip: 9,
  },
  invader_archer: {
    id: 'invader_archer', name: 'Archer', hp: 48, dmg: 7, range: 168, atkDur: 1.55,
    speed: 45, bounty: 10, chip: 0, arrowArc: 0.26, proj: 'arrow',
  },

  // ------------------------------------------------------------ THE ORK HORDE
  // Night Goblins: the cheap, cowardly mass. Brave in a mob, they bolt when alone.
  ork_night_goblin: {
    id: 'ork_night_goblin', name: 'Night Goblin', faction: 'ork', hp: 34, dmg: 6, range: 24, atkDur: 0.85,
    speed: 56, bounty: 3, chip: 3,
    mob: { radius: 48, count: 4, dmgMul: 1.3 },
    coward: { hpFrac: 0.65, allyRadius: 52, threatRadius: 78, fleeT: 1.8, cooldown: 6 },
    blurb: 'Hooded swarmers. In a mob of 4+ they hit 1.3x harder; isolated and hurt, they shriek and RUN. Black Orks stop the panic.',
  },
  // Forest Goblins: hopping skirmishers with poisoned arrows.
  ork_forest_goblin: {
    id: 'ork_forest_goblin', name: 'Forest Goblin', faction: 'ork', hp: 30, dmg: 4, range: 150, atkDur: 1.15,
    speed: 60, bounty: 4, chip: 0, arrowArc: 0.34, proj: 'arrow',
    poison: { dps: 3.5, dur: 3.5 },
    coward: { hpFrac: 0.65, allyRadius: 52, threatRadius: 70, fleeT: 1.6, cooldown: 6 },
    blurb: 'Feathered skirmishers. Weak arrows, but each one poisons (3.5 dmg/s for 3.5s). Also flee when alone.',
  },
  // Savage Orks: warpainted berserkers who hunt the garrison.
  ork_savage: {
    id: 'ork_savage', name: 'Savage Ork', faction: 'ork', hp: 88, dmg: 11, range: 28, atkDur: 0.95,
    speed: 55, bounty: 12, chip: 6,
    berserk: { maxRate: 1.8 }, aggroR: 230,
    blurb: 'Bare-chested berserkers. Swing faster the more wounded they are (up to 1.8x) and charge any defender within 230px.',
  },
  // Black Orks: iron-clad elite, the backbone that keeps the rabble in line.
  ork_black: {
    id: 'ork_black', name: 'Black Ork', faction: 'ork', hp: 210, dmg: 22, range: 32, atkDur: 1.5,
    speed: 33, bounty: 26, chip: 12,
    armor: { arrow: 0.45, melee: 0.2 }, discipline: 130,
    blurb: 'Plate-armoured elite (-45% arrows, -20% melee). Goblins within 130px never panic. Crossbows pierce (3x).',
  },
  // Trolls: regenerating, dim-witted wall-wreckers.
  ork_troll: {
    id: 'ork_troll', name: 'Troll', faction: 'ork', hp: 460, dmg: 30, range: 36, atkDur: 1.9,
    speed: 31, bounty: 40, chip: 26, wallBreaker: true,
    regen: 9, burnStops: 5, cleave: 2, noClimb: true,
    stupid: { every: [5, 11], chance: 0.4, dur: 1.4 },
    blurb: 'Regenerates 9 HP/s unless scalded by OIL (stops regen 5s). Club cleaves 2. Too heavy to climb; sometimes forgets what it was doing.',
  },
  // Giants: walking battering rams that swat defenders off the battlements.
  ork_giant: {
    id: 'ork_giant', name: 'Giant', faction: 'ork', hp: 1150, dmg: 48, range: 46, atkDur: 2.7,
    speed: 23, bounty: 120, chip: 85, wallBreaker: true, towering: true,
    stomp: 50, reachUp: 72, noClimb: true, topple: { len: 110, width: 30, unitDmg: 70, wallDmg: 120 },
    blurb: 'Smashes walls like a ram (85 per blow), STOMPS everything nearby, and plucks defenders off the ramparts. Falls FORWARD when slain, crushing all in its path.',
  },
  // Shamans: green-bolt casters who whip nearby orks into a frenzy.
  ork_shaman: {
    id: 'ork_shaman', name: 'Ork Shaman', faction: 'ork', hp: 72, dmg: 14, range: 175, atkDur: 2.2,
    speed: 40, bounty: 20, chip: 0, arrowArc: 0.42, proj: 'greenbolt', splash: 30,
    chant: { cd: 8, radius: 105, dur: 5, rate: 1.3, speedMul: 1.25 },
    blurb: 'Lobs splashing green bolts and chants every 8s: orks within 105px FRENZY (+30% attack speed, +25% speed) for 5s.',
  },
  // Cave Goblins: tunnel-born sappers. They never climb: they dig into the wall with picks.
  ork_cave_goblin: {
    id: 'ork_cave_goblin', name: 'Cave Goblin', faction: 'ork', hp: 30, dmg: 5, range: 24, atkDur: 1.0,
    speed: 58, bounty: 4, chip: 8, noClimb: true, aggroR: 46, sapper: true,
    mob: { radius: 48, count: 4, dmgMul: 1.3 },
    coward: { hpFrac: 0.6, allyRadius: 52, threatRadius: 70, fleeT: 1.6, cooldown: 6 },
    blurb: 'Sappers with miner\'s picks: never climb, dig at the wall for 8 per blow (almost 3x a Night Goblin) and ignore defenders unless cornered. Flee when alone.',
  },
  // Wolf Riders: fast goblin cavalry. Too clumsy for ladders, deadly through a breach.
  ork_wolf_rider: {
    id: 'ork_wolf_rider', name: 'Goblin Wolf Rider', faction: 'ork', hp: 76, dmg: 12, range: 30, atkDur: 1.0,
    speed: 86, bounty: 11, chip: 6, noClimb: true, aggroR: 210,
    pounce: { dist: 70, mul: 2.2 },
    blurb: 'Fastest thing on the field. Can\'t climb; hunts any defender within 210px, rams wooden gates with a 2.2x opening POUNCE after a 70px run, and flanks elsewhere if blocked.',
  },
  // Orc Boyz: the shield-carrying mob between Savage and Black Orks.
  ork_boyz: {
    id: 'ork_boyz', name: 'Orc Boyz', faction: 'ork', hp: 124, dmg: 14, range: 30, atkDur: 1.1,
    speed: 44, bounty: 14, chip: 8,
    armor: { arrow: 0.3, melee: 0 },
    mob: { radius: 60, count: 3, dmgMul: 1.25, kinds: ['ork_boyz'] },
    blurb: 'Painted round shields stop 30% of arrow damage. Three or more Boyz together hit 1.25x harder ("MOAR BOYZ!").',
  },

  // ------------------------------------------------------------ THE LILY KINGDOM
  // Led by the warlords in js/lilyDirectors.js; its flyers: js/sim/flight.js.
  ...LILY_UNITS,

  // ------------------------------------------------------------ THE GRUDGE HOLD (dwarfs)
  // Led by the warlords in js/dwarfDirectors.js; its cannon and its powder: js/sim/dwarfs.js.
  ...DWARF_UNITS,

  // ------------------------------------------------------------ THE UNDERCITY (rats)
  // Art and first-guess stats only (js/ratMeta.js says what is missing).
  ...RAT_UNITS,

  // ------------------------------------------------------------ THE SUNLESS (northern raiders)
  // Art and first-guess stats only (js/sunlessMeta.js says what is missing).
  ...SUNLESS_UNITS,

  // ------------------------------------------------------------ THE BLACK COURT (dark elves)
  // Prince Nerion, Admiral Corvane and Mistress Velka: js/drownedDirectors.js.
  ...DROWNED_UNITS,

  // ------------------------------------------------------------ THE WALKING WOOD (wood elves)
  // Led by the warlords in js/groveDirectors.js; what is theirs alone: js/sim/grove.js.
  ...GROVE_UNITS,

  // ------------------------------------------------------------ THE LONG NOON (lizards)
  // Art and first-guess stats only (js/noonMeta.js says what is missing).
  ...NOON_UNITS,

  // ------------------------------------------------------------ THE BRIMSTONE HOST (demons), THE THOUSAND LANTERNS (the eastern empire)
  // Art and first-guess stats only (js/pitMeta.js and js/lanternMeta.js say what is missing).
  ...PIT_UNITS,
  ...LANTERN_UNITS,

  // ------------------------------------------------------------ THE PATIENT DYNASTY (the dead of the desert)
  // Led by the warlords in js/tombDirectors.js; the fallen who get up again, and the rest: js/sim/tomb.js.
  ...TOMB_UNITS,

  // ------------------------------------------------------------ THE UNDEAD HOST
  // Faction rule: skeletons that are SHOT down (arrows, bolts) fall into a bone pile and
  // REASSEMBLE a few seconds later at half health (once). Blades, halberds, boiling oil,
  // or the Commander walking over the pile end them for good.
  // Gold is paid when they stay down. The dead never panic.
  undead_skeleton: {
    id: 'undead_skeleton', name: 'Skeleton Spearman', faction: 'undead', hp: 54, dmg: 9, range: 34, atkDur: 1.05,
    speed: 44, bounty: 7, chip: 5,
    armor: { arrow: 0.25, melee: 0 }, reassemble: { delay: 4, hpFrac: 0.5 },
    blurb: 'Bare bones and a long spear. Arrows rattle through the ribs (-25%). SHOT down, it REASSEMBLES after 4s at half health; blades, oil or the Commander scatter it for good.',
  },
  undead_swordsman: {
    id: 'undead_swordsman', name: 'Skeleton Swordsman', faction: 'undead', hp: 70, dmg: 11, range: 28, atkDur: 0.95,
    speed: 46, bounty: 11, chip: 6,
    armor: { arrow: 0.4, melee: 0.1 }, reassemble: { delay: 4, hpFrac: 0.5 },
    blurb: 'Heater shield and a notched sword: -40% arrow, -10% melee damage. Reassembles like the Spearman when shot down. Meet it with steel.',
  },
  undead_archer: {
    id: 'undead_archer', name: 'Barrow Bowman', faction: 'undead', hp: 40, dmg: 7, range: 165, atkDur: 1.6,
    speed: 44, bounty: 11, chip: 0, arrowArc: 0.28, proj: 'gravearrow',
    armor: { arrow: 0.25, melee: 0 }, reassemble: { delay: 4, hpFrac: 0.5 },
    chill: { dur: 3, mul: 1.3 },
    blurb: 'Grave-lit arrows CHILL: a defender hit attacks 30% slower for 3s. Reassembles when shot down. Send a Shieldbearer to break its bones.',
  },
  undead_zombie: {
    id: 'undead_zombie', name: 'Plague Zombie', faction: 'undead', hp: 84, dmg: 10, range: 24, atkDur: 1.4,
    speed: 31, bounty: 7, chip: 7, infect: { delay: 1.4 },
    blurb: 'Slow and soft, but relentless. INFECTION: any defender a zombie kills rises as a zombie a moment later, right where it fell. Don\'t let them reach your men.',
  },
  undead_rider: {
    id: 'undead_rider', name: 'Dread Rider', faction: 'undead', hp: 190, dmg: 19, range: 36, atkDur: 1.3,
    speed: 72, bounty: 26, chip: 10, noClimb: true, aggroR: 200,
    armor: { arrow: 0.4, melee: 0.15 }, pounce: { dist: 90, mul: 2.4 },
    blurb: 'Black plate on a skeletal warhorse (-40% arrows, crossbows pierce 3x). LANCE CHARGE: the first blow after a 90px gallop hits 2.4x, gates included. Can\'t climb.',
  },
  undead_wraith: {
    id: 'undead_wraith', name: 'Shroud Reaper', faction: 'undead', hp: 115, dmg: 15, range: 34, atkDur: 1.4,
    speed: 52, bounty: 20, chip: 3, ethereal: 0.6, cleave: 3, reap: 0.5,
    blurb: 'ETHEREAL: arrows AND bolts pass through it (-60%); blades and oil hit it fully. Its scythe cleaves 3 defenders and REAPS half the damage back as health.',
  },
  undead_hulk: {
    id: 'undead_hulk', name: 'Charnel Hulk', faction: 'undead', hp: 640, dmg: 34, range: 40, atkDur: 2.0,
    speed: 25, bounty: 55, chip: 40, wallBreaker: true, towering: true, noClimb: true, cleave: 2,
    burst: { type: 'undead_zombie', count: 3 },
    blurb: 'Stitched from many bodies. Its cleaver smashes walls (40 per blow) and cleaves 2. When it falls it BURSTS: 3 Plague Zombies crawl out. Kill it away from your men.',
  },
  // Mother Tallow's own (js/tallowDirector.js)
  undead_mourner: {
    id: 'undead_mourner', name: 'Mourner', faction: 'undead', hp: 78, dmg: 8, range: 26, atkDur: 1.2,
    speed: 44, bounty: 16, chip: 4,
    blurb: 'Walks with Mother Tallow\'s funeral and sets four LIGHTS on the ground behind it. The dead rise at every light at midnight. Shot before he is done, the rest of his lights stay dark. Longbows aim at him first.',
  },
  undead_lord: {
    id: 'undead_lord', name: 'The Late Lord Tallow', faction: 'undead', hp: 1300, dmg: 42, range: 46, atkDur: 2.4,
    speed: 26, bounty: 110, chip: 95, wallBreaker: true, towering: true, noClimb: true, cleave: 3,
    armor: { arrow: 0.25, melee: 0 },
    blurb: 'Gets out of his coffin at MIDNIGHT and beats down the nearest tower or wall with its lid (95 per blow). Arrows rattle through him (-25%); bolts, halberds and oil do not. One night only.',
  },
};

/** Types whose kills count toward "heavy" heuristics (defender priorities, crowding). */
export const HEAVY_INVADERS = new Set(['invader_knight', 'ork_black', 'ork_troll', 'ork_giant', 'undead_rider', 'undead_hulk', 'undead_lord', 'lily_knight', 'lily_tourney', 'lily_pegasus', 'lily_griffin', 'lily_valmont', 'lily_perrin', 'dwarf_hammer', 'dwarf_copter', 'dwarf_ancestor', 'dwarf_king', 'tomb_chariot', 'tomb_colossus', 'tomb_queen', 'drowned_headsman', 'drowned_drake', 'drowned_corvane', 'drowned_velka', 'drowned_sisters', 'grove_fox', 'grove_birch', 'grove_lady', 'grove_yew', 'grove_hern']);

export const ORK_TYPES = Object.keys(INVADERS).filter((k) => INVADERS[k].faction === 'ork');
export const UNDEAD_TYPES = Object.keys(INVADERS).filter((k) => INVADERS[k].faction === 'undead');
export const LILY_TYPES = Object.keys(LILY_UNITS);
export const DWARF_TYPES = Object.keys(DWARF_UNITS);
export const RAT_TYPES = Object.keys(RAT_UNITS);
export const SUNLESS_TYPES = Object.keys(SUNLESS_UNITS);
export const DROWNED_TYPES = Object.keys(DROWNED_UNITS);
export const GROVE_TYPES = Object.keys(GROVE_UNITS);
export const NOON_TYPES = Object.keys(NOON_UNITS);
export const PIT_TYPES = Object.keys(PIT_UNITS);
export const LANTERN_TYPES = Object.keys(LANTERN_UNITS);
export const TOMB_TYPES = Object.keys(TOMB_UNITS);

// The Lily Kingdom's engines: the Oak Ladder, the Pavilion Tower and the Unicorn Ram.
export const LILY_SIEGE = {
  ladder: { hp: 230, bounty: 8, carrySpeed: 62, climbDur: 2.1, carriers: 2, carrierType: 'lily_footman' },
  tower: {
    hp: 900, bounty: 45, rollSpeed: 35, arrowResist: 0.45,
    escortType: 'lily_footman', escortHeavyType: 'lily_knight',
  },
  ram: {
    hp: 440, bounty: 26, rollSpeed: 43, segDmg: 42, cycle: 1.9,
  },
};

// The dwarfs' engines: the Iron Ladder, the Rolling Hold and the Forge Ram. Iron: slower and tougher.
// (Their Great Cannon is SIEGE.cannon: nobody else has one.)
export const DWARF_SIEGE = {
  ladder: { hp: 290, bounty: 9, carrySpeed: 54, climbDur: 2.35, carriers: 2, carrierType: 'dwarf_warrior' },
  tower: {
    hp: 1050, bounty: 48, rollSpeed: 31, arrowResist: 0.6,
    escortType: 'dwarf_warrior', escortHeavyType: 'dwarf_hammer',
  },
  ram: {
    hp: 520, bounty: 28, rollSpeed: 38, segDmg: 46, cycle: 2.0,
  },
};

// Undead engines: the Bone Ladder, the Ossuary Ram and the Charnel Spire.
export const UNDEAD_SIEGE = {
  ladder: { hp: 210, bounty: 7, carrySpeed: 58, climbDur: 2.0, carriers: 2, carrierType: 'undead_skeleton' },
  tower: {
    hp: 968, bounty: 46, rollSpeed: 32, arrowResist: 0.45,
    escortType: 'undead_swordsman', escortHeavyType: 'undead_wraith',
  },
  ram: {
    hp: 473, bounty: 28, rollSpeed: 40, segDmg: 44, cycle: 1.95,
  },
};

// Ork engines are built from the same rules as the human ones, with these overrides.
export const ORK_SIEGE = {
  ladder: { hp: 175, bounty: 6, carrySpeed: 70, climbDur: 1.7, carriers: 3, carrierType: 'ork_night_goblin' },
  tower: {
    hp: 814, bounty: 42, rollSpeed: 35.2, arrowResist: 0.3,
    escortType: 'ork_savage', escortHeavyType: 'ork_black',
  },
  ram: {
    hp: 429, bounty: 26, rollSpeed: 46, segDmg: 40, cycle: 1.85,
  },
};

// The Dynasty's: the Cobra Ladder, the Coffin Ram and the Golden Shrine. (Their Great Hourglass is SIEGE.hourglass.)
export const TOMB_SIEGE = {
  ladder: { hp: 220, bounty: 8, carrySpeed: 58, climbDur: 2.15, carriers: 2, carrierType: 'tomb_mummy' },
  tower: {
    hp: 940, bounty: 46, rollSpeed: 32, arrowResist: 0.5,
    escortType: 'tomb_mummy', escortHeavyType: 'tomb_lidbearer',
  },
  ram: {
    hp: 470, bounty: 27, rollSpeed: 40, segDmg: 42, cycle: 1.95,
  },
};

// The Black Court's: the Boarding Ladder, the Dragonwing Ram and the Stern Tower. Quick, and not made to last.
export const DROWNED_SIEGE = {
  ladder: { hp: 200, bounty: 8, carrySpeed: 64, climbDur: 2.1, carriers: 2, carrierType: 'drowned_blade' },
  tower: {
    hp: 860, bounty: 45, rollSpeed: 38, arrowResist: 0.45,
    escortType: 'drowned_blade', escortHeavyType: 'drowned_headsman',
  },
  ram: {
    hp: 420, bounty: 26, rollSpeed: 45, segDmg: 41, cycle: 1.85,
  },
};

// The Walking Wood's: the Sapling Ladder, the Acorn Ram and the Hollow Oak. (The Mother Root is SIEGE.root.)
export const GROVE_SIEGE = {
  ladder: { hp: 200, bounty: 8, carrySpeed: 62, climbDur: 2.15, carriers: 2, carrierType: 'grove_guard' },
  tower: {
    hp: 900, bounty: 45, rollSpeed: 34, arrowResist: 0.5,
    escortType: 'grove_guard', escortHeavyType: 'grove_guard',
  },
  ram: {
    hp: 400, bounty: 25, rollSpeed: 44, segDmg: 38, cycle: 1.8,
  },
};

export const ARCHER_IDLE_ASCENT = 15.0; // seconds of outside inactivity before archers seek a ladder/bridge

// ---------------------------------------------------------------- siege engines
// Siege rebalance (2026-12-18): towers roll 20%
// slower and have 10% more life, hooked ladders keep a fifth of their life, and warlords
// send every ladder in pairs. Applies to the human, ork and undead engines alike.
export const SIEGE = {
  ladder: {
    id: 'ladder', hp: 230, bounty: 8, carrySpeed: 62, climbDur: 2.25, radius: 18,
    // the first man is soon up, and a new one steps on every `next` climbs: whoever comes to break a
    // ladder finds a man there as well, and no more come up it in all than when they climbed slowly
    next: 1.8,
    // a ladder hooked on the wall keeps a fifth of its life: easy to push off once up
    dockedHpMul: 1 / 5,
    holdsOut: 2.2, // ... for the Commander; his men need this many times as long: two of them no longer have it down before the first man is up
    // every ladder a warlord sends comes with a second one (a slot's other ladder spot),
    // 1.8 s behind: ~105-125 px at carrying pace, so the two read as two ladders (a carried
    // ladder is ~52 px long with its carriers beside and behind it)
    twins: 2, twinDelay: 1.8,
  },
  tower: {
    id: 'tower', hp: 913, bounty: 45, rollSpeed: 36.8, bridgeDur: 0.5,
    squad: 4, unloadInterval: 0.35, capacity: 3,
    // its bridge down on the wall-walk, it keeps half its life: the defenders it lands among
    // can pull it down
    dockedHpMul: 1 / 2,
    cageSlay: 5, // Velka's (js/sim/captives.js): seconds between one captive and the next, in the player's own time
    // from the ground up the inner stair to the deck, then over the bridge to the wall (s)
    stairClimb: 4.5, bridgeWalk: 1.44,
    arrowResist: 0.50, oneEscortSpeedMul: 0.82, noEscortSpeedMul: 0.65, radius: 34,
    squadWeights: {
      skirmish:  { vesper: [90, 10,  0,  0,  0], ironmaw: [65, 25, 10,  0,  0] },
      assault:   { vesper: [70, 20,  8,  2,  0], ironmaw: [42, 30, 19,  7,  2] },
      siege:     { vesper: [50, 30, 14,  5,  1], ironmaw: [22, 33, 27, 13,  5] },
      onslaught: { vesper: [35, 30, 21, 10,  4], ironmaw: [15, 26, 28, 20, 11] },
      laststand: { vesper: [22, 30, 26, 15,  7], ironmaw: [10, 20, 28, 26, 16] },
    },
    escortKnightChance: {
      skirmish:  { vesper: 0.00, ironmaw: 0.00 },
      assault:   { vesper: 0.05, ironmaw: 0.15 },
      siege:     { vesper: 0.10, ironmaw: 0.30 },
      onslaught: { vesper: 0.18, ironmaw: 0.40 },
      laststand: { vesper: 0.25, ironmaw: 0.50 },
    },
  },
  ram: {
    // a ram rolls itself, with no crew: speed and hit rate halfway between the old full crew
    // (x1) and no crew (x0.55 speed, x1.45 cycle), and 10% more life for the crew it lost
    id: 'ram', hp: 385, bounty: 24, rollSpeed: 48, cycle: 1.70, segDmg: 34,
    speedMul: 0.775, cycleMul: 1.225, radius: 28,
  },
  // the dwarfs' Great Cannon (js/sim/dwarfs.js). range: px back from the wall's foot, the furthest with
  // room; cycle: s from shot to shot with two men, shot: s of it the shot and its recoil take, fireAt:
  // the share of those before the powder catches; segDmg for the wall, dmg for those within splash px
  cannon: {
    id: 'cannon', hp: 300, bounty: 40, rollSpeed: 30, radius: 24, body: 16, arrowResist: 0.6,
    range: [150, 130, 110, 90, 70, 52], cycle: 8, shot: 3.2, fireAt: 0.12, segDmg: 54, dmg: 18, splash: 27,
  },
  // the Keeper's Great Hourglass (js/sim/hourglass.js). range as a cannon's, further out; sand: s till it turns over
  hourglass: {
    id: 'hourglass', hp: 340, bounty: 40, rollSpeed: 36, radius: 28, body: 18, arrowResist: 0,
    range: [190, 175, 160, 145, 130, 115, 100, 85, 70, 55], sand: 45,
  },
  // Admiral Corvane's Great Anchor (js/sim/anchor.js). wind: seconds to bring a wall down; aim, reload: seconds to the
  // first throw, and to the next one after its chain is cut (all three in the player's own seconds)
  anchor: {
    id: 'anchor', hp: 340, bounty: 40, rollSpeed: 38, radius: 26, body: 17, arrowResist: 0.5,
    range: [130, 118, 106, 94, 82, 70, 58], wind: 25, aim: 3, reload: 20, chainHp: 190,
  },
  // Old Yew's walking woods (js/sim/woods.js). heads: how many in each, most: how many woods at once (before the first assault, then by assault); each: health for every one in it; walk: seconds of its way to the wall, stays:
  // seconds it stands there empty (the player's own seconds); rootHp, capacity, climb: each of its two roots, as a ladder's
  wood: { id: 'wood', hp: 400, bounty: 24, rollSpeed: 0, body: 17, arrowResist: 0, heads: [7, 14, 20, 26, 32], most: [3, 3, 4, 5, 6], each: 44, walk: 22, stays: 8, rootHp: 300, rootBounty: 4, capacity: 4, climb: 2.2 },
  // the Walking Wood's Mother Root (js/sim/grove.js). range as a cannon's, as far out as there is room; crawl: seconds
  // its root takes for `far` px, again: seconds till it starts once more after it was cut (the player's own seconds);
  // rampHp, capacity, climb: the root up the wall, as a ladder's
  root: {
    id: 'root', hp: 420, bounty: 42, rollSpeed: 32, radius: 26, body: 17, arrowResist: 0.5,
    range: [215, 200, 185, 170, 155, 140, 126, 112, 98, 84, 70], far: 150, crawl: 14, again: 16,
    rampHp: 800, rampBounty: 10, capacity: 4, climb: 2.8,
  },
};

/** Who fills an army's siege towers, and what is shouted when the bridge comes down. */
export const TOWER_CREW = { human: 'invader_raider', ork: 'ork_savage', undead: 'undead_skeleton', lily: 'lily_footman', dwarf: 'dwarf_warrior', tomb: 'tomb_mummy', drowned: 'drowned_blade', grove: 'grove_guard' };
export const TOWER_OPENS = { human: 'SIEGE TOWER DOCKED', ork: 'DA JAW DROPS!', undead: 'THE COFFIN-LID FALLS!', lily: 'THE PAVILION OPENS!', dwarf: 'THE HOLD IS OPEN!', tomb: 'THE TOMB IS OPEN!', drowned: 'BOARDERS ON THE WALL!', grove: 'THE OAK OPENS!' };

// ---------------------------------------------------------------- enemy warlords (directors)
export const DIRECTORS = [
  {
    id: 'random', name: 'Unknown Warlord', tag: 'Random',
    desc: 'Scout reports are muddled — face a randomly chosen siege commander.',
  },
  {
    id: 'ironmaw', name: 'Lord Ironmaw', tag: 'Wallbreaker',
    desc: 'Methodical siegecraft: focuses rams, siege towers, and Heavy Knights onto one breach.',
  },
  {
    id: 'vesper', name: 'Lady Vesper', tag: 'Swarm',
    spread: 50, // (degrees: hers come in wide apart: sim/freeRoads.js)
    desc: 'Multi-front encirclement: probes weak flanks with ladders, raiders, and covering archers.',
  },
  {
    id: 'gorgrak', name: 'Warboss Gorgrak', short: 'GORGRAK', tag: 'Ork · Brute Krump', faction: 'ork',
    desc: 'Wants da BIGGEST fight: hurls Orc Boyz, Black Orks, Savage Orks, Trolls and a Giant at your strongest wall. Every dead ork feeds his RAGE.',
    lore: [
      'Picks the wall you defend HARDEST ("Where da fightin\' is!") and holds a grudge against it.',
      'RAGE meter fills as his orks die and engines burn. At 100% he BELLOWS: every ork on the field frenzies and fresh Savage Orks charge in.',
      'Impatient: no breach by 1:40 and he throws everything at the gate.',
      'Brings a Giant to the third surge. Kill it AWAY from your walls — it falls forward.',
      'Red Tusk outriders: a few Wolf Riders always swing round to your second-busiest wall.',
    ],
  },
  {
    id: 'skabnatch', name: 'Skabnatch Moonsneer', short: 'SKABNATCH', tag: 'Goblin · Dirty Tricks', faction: 'ork',
    spread: 50, // (they sneak up from all over that side)
    desc: 'Paranoid night-goblin schemer. His war-horns LIE, he sneaks around your Commander, and floods quiet walls with goblin ladders.',
    lore: [
      'FEINTS: the warning arrows of his 1st and 3rd surges (and maybe the 4th) point at the WRONG walls. The real attack lands elsewhere.',
      'Always attacks the walls farthest from your Commander — move the Commander to bait him.',
      'Any breach makes him slip a Troll off its leash, straight for the hole.',
      'Kill goblins fast and he loses his nerve: a pause to "regroup"… followed by a spiteful counter-wave.',
      'Cave Goblin sappers and Wolf Riders slip round to the SECOND-quietest wall: watch two fronts.',
    ],
  },
  {
    id: 'grubnak', name: 'Grubnak Deepdelve', short: 'GRUBNAK', tag: 'Goblin · Undermine', faction: 'ork',
    desc: 'Goblin mine-boss. Never climbs: picks one DIG SITE and swarms it with Cave Goblin sappers, some bursting out of tunnels right under your walls.',
    lore: [
      'Chooses one wall as his dig site and keeps at it until it breaks. Clear the sappers off it!',
      'TUNNELS: a dust mound and "TUNNEL!" give ~3s warning before goblins (and later a Troll) climb out right below the wall.',
      'Sapper digging fills his DIG meter. At 100% the ground rumbles: kill every Cave Goblin at that wall within 6s or it CAVES IN (huge wall damage).',
      'Every dead sapper drains the meter. Archers and boiling oil on the dig site are your best friends.',
    ],
  },
  {
    id: 'ulka', name: 'Ulka Fangrunner', short: 'ULKA', tag: 'Ork · Wolf Hunt', faction: 'ork',
    desc: 'Hammer and anvil: Orc Boyz shieldwalls pin your best-held wall while wolf packs circle to the weakest. Keep a reserve: the pack never stays put.',
    lore: [
      'The Boyz (shields: -30% arrow damage) always march on the wall you hold HARDEST, to pin your best troops.',
      'HOWL: every ~18s the whole pack outside your walls turns and runs for the least-defended, most-damaged wall.',
      'SMELL BLOOD: any breach pulls every wolf to it at once. Plug holes fast.',
      'HUNT meter fills over time and when wolves kill defenders. At 100%: BLOOD MOON HUNT, every wolf frenzies and fresh riders charge.',
    ],
  },
  {
    id: 'vaelith', name: 'Vaelith, the Hollow King', short: 'VAELITH', tag: 'Undead · Endless Dead', faction: 'undead',
    desc: 'A crowned lich who wins by attrition. His dead get back up, his zombies turn your fallen against you, and every death on the field feeds his SOULS.',
    lore: [
      'Grinds the WEAKEST wall (the most damaged, the least defended) and never lets go of it.',
      'THE CLOSING RING: his dead claw up out of the open field, two or three at a time, where the earth is churned, nearer than anybody who has to walk in.',
      'REASSEMBLE: skeletons shot down by arrows or bolts rise again after 4s. Finish them with melee or oil, or walk the Commander over the bone pile.',
      'SOULS meter fills with every death on the field, his and yours. At 100%: GRAVE TIDE, the ground churns green below a wall (3s warning) and skeletons claw their way out.',
      'Zombie INFECTION: defenders slain by zombies join him. Charnel Hulks burst into zombies when they fall.',
      'The night riders: Dread Riders always swing round to your second-weakest wall.',
    ],
  },
  {
    id: 'tallow', name: 'Mother Tallow, the Candle Widow', short: 'TALLOW', tag: 'Undead · The Long Procession', faction: 'undead',
    desc: 'A gentle old widow burying her husband. The funeral walks once round your castle, her dead come from wherever it is, and it leaves a ring of candles behind. At midnight, they all rise.',
    lore: [
      'THE FUNERAL walks round the castle like the hand of a clock. Her dead come from wherever it is: get your men to the next wall before it does.',
      'MOURNERS step out of it to light the ring, four candles each. Shoot one and the rest of his candles stay dark: longbows see to them first.',
      'THE TOLL counts twelve strokes. The twelfth is MIDNIGHT, two thirds into the siege: one of the dead rises at nearly every candle, all round you at once.',
      'Where you left a gap in the ring, nobody rises.',
      'At midnight THE LATE LORD TALLOW gets out of his coffin and goes for the nearest tower or wall with its lid. Keep crossbows for him: when he falls every light goes out, and the rest come from one side only.',
    ],
  },
  {
    id: 'valmont', name: 'Duke Valmont the Courteous', short: 'VALMONT', tag: 'Lily · The Charge', faction: 'lily',
    desc: 'A perfect gentleman. He tells you which gate he will break, and breaks it with rams and heavy foot. The moment there is a gap in your walls a horn blows, and his cavalry rides through it.',
    lore: [
      'NAMES HIS GATE 10s before each assault, and he never lies. Everything important goes there.',
      'THE CHARGE: once in each assault, as soon as a wall, tower or gate is down, a horn blows and a red course shows where they will ride. 3s later the lances cross the field, 5, then 7, 9 and 12 of them.',
      'ONE LANCE, ONE MAN: each rides on until he hits somebody. If nobody is in the way, he rides on to your Keep. Keep men behind the gap, and your Commander in it: he stops every lance that comes his way.',
      'No gap, no charge: hold your walls through an assault, or have your masons close them before the next, and those lances stay at home.',
      'In the last assault he leads it HIMSELF, and rides even if your walls stand: then straight at the gate he named.',
    ],
  },
  {
    id: 'jehanne', name: 'Jehanne the Shepherdess', short: 'JEHANNE', tag: 'Lily · All of Us', faction: 'lily',
    spread: 40, // (villages have no column)
    desc: 'A farmer\'s daughter in borrowed armour, with half the kingdom behind her. All of them go to ONE wall, and she is the first one up the ladder. Bring her down, and they all run.',
    lore: [
      'EVERY ASSAULT GOES TO ONE WALL, another each time (Greyhorn Deep has only the one). She names it 10s before: bring everybody there.',
      'HER BANNER: while she stands her peasants never run, they climb twice as fast, and for every ladder you break another is on its way.',
      'BRING HER DOWN and every peasant outside your walls goes home. Arrows and bolts do her little harm: your Commander, swords and oil do.',
      'She is back with the next assault, with more of them.',
      'In the last assault she gets up again, once.',
    ],
  },
  {
    id: 'perrin', name: 'Sir Perrin Skylark', short: 'PERRIN', tag: 'Lily · From the Sky', faction: 'lily',
    desc: 'A vain young knight who speaks in rhyme and wins from above. He sends flyers and little else, and more of them every time: at one wall, at two, and in the end at all of them, your courtyard and you.',
    lore: [
      'PEGASUS KNIGHTS: 6 at one wall, 10 at two, 16 at every wall and your yard. In the last assault, the whole sky.',
      'Only arrows and bolts reach them in the air: keep bowmen on every side, and blades in the yard.',
      'They land on your walls first, then hunt your bowmen. A closing red ring marks the spot 2s before.',
      'In the last assault come three ROYAL GRIFFINS, whose landing throws your men aside, and SIR PERRIN himself, straight for your COMMANDER.',
    ],
  },
  {
    id: 'hargrim', name: 'King Hargrim Grudgekeeper', short: 'HARGRIM', tag: 'Dwarf · The Book of Grudges', faction: 'dwarf',
    desc: 'A very old king with a very long book. Every dwarf you kill is written down against the wall where he fell, and that wall is where the next assault goes. In the end he comes to collect in person.',
    lore: [
      'YOU choose where he attacks: each assault goes to the wall with the most dwarfs written against it, and he reads the bill aloud first.',
      'A wall that is breached is PAID, and its page is torn out.',
      'GRUDGES fill with every dwarf killed, more for the heavy ones. At 100%: THE FIRST KING WAKES, and a Stone Ancestor walks to the wall that owes most.',
      'KING HARGRIM joins the last assault. Dwarfs killed near him make all the others hit harder: shoot him, or fight his army away from him.',
    ],
  },
  {
    id: 'brunna', name: 'Brunna Blackpowder', short: 'BRUNNA', tag: 'Dwarf · The Long Bombard', faction: 'dwarf',
    desc: 'A master engineer, cheerful and nearly deaf. She sees no reason to come near a wall that she can shoot down from over there. When it falls, everybody goes in.',
    lore: [
      'GREAT CANNONS stop far from the wall and shoot it down, with the men on it. They all aim at the SAME wall until it falls.',
      'With two cannons or more she may want a TOWER instead, and she shouts it first. It takes long: break all but one, and she gives it up.',
      'A cannon without its crew is silent. Longbowmen on the wall, better on a tower, can just reach them. Crossbows can not.',
      'POWDER fills faster the more cannons are manned, and spills when you break one. At 100%: BROADSIDE, three quick shots from every cannon, and copters.',
      'The breach is her signal: her foot waits for it, and then comes all at once. Keep masons, and men behind that wall.',
    ],
  },
  {
    id: 'skarn', name: 'Skarn the Oathless', short: 'SKARN', tag: 'Dwarf · A Good Death', faction: 'dwarf',
    desc: 'He broke his oath, so he owes the gods a good death, and he has brought friends who owe them one too. Charming, tireless, and delighted to meet you.',
    lore: [
      'BERSERKERS on ladders at two or three walls, very fast for dwarfs. The more wounded they are, the faster they strike.',
      'TUNNELLERS run to the wall with powder kegs. Shoot them on the way and the keg goes off among his own.',
      'GLORY fills when a berserker dies in a proper fight, blade to blade; being shot is a shame, and drains it. At 100%: THE LAST OATH, all of them in a fury and a fresh pack behind.',
      'So: bows and bolts for the berserkers, and oil. Every fair duel you give him is one more song.',
    ],
  },
  {
    id: 'tiaret', name: 'Queen Tiaret', short: 'TIARET', tag: 'Dynasty · The Rent', faction: 'tomb',
    desc: 'Your castle stands on her land. Before each big assault her Collector drives up under a white flag and names the rent. Pay, and the worst of it stays at home. Refuse, and it is written down.',
    lore: [
      'THE COLLECTOR stops before one gate and waits 12 seconds. To pay, stand your Commander ON THAT GATE until the ring is full. Nobody shoots at a white flag.',
      'PAID: her chariots and her Colossus stay at home for that assault. The rest still comes.',
      'REFUSED: everything comes, and the bill stays open. ARREARS shows what you owe.',
      'In the last assault QUEEN TIARET comes for any bill still open, a third stronger for each one more. With all of them paid she does not come at all.',
      'HER EMBALMERS stop before your wall, and the ground opens round them. Kill them before the rite is done, or twenty Mummies get up at once.',
    ],
  },
  {
    id: 'nebamun', name: 'Nebamun, Keeper of the Hours', short: 'NEBAMUN', tag: 'Dynasty · The Second Time', faction: 'tomb', wakes: true, // (his fallen wait: js/sim/tomb.js)
    desc: 'He has all the time in the world, and a very big hourglass to keep it in. When the sand has run out it turns over, and everybody you have killed stands up where he lies.',
    lore: [
      'THE GREAT HOURGLASS stops far out, where only longbows on the nearest tower reach it.',
      'Its SAND runs for 45 seconds, and you can watch it. Then it TURNS, and all the fallen get up at half health, each only once. In your yard too, if that is where they fell.',
      'So burn them where they lie: boiling oil and powder leave nobody to wake.',
      'Break the glass and he has no other until his next assault.',
      'SOUL BIRDS carry the soul of each man you lose to one of his. Longbows and crossbows can shoot them down on the way.',
    ],
  },
  {
    id: 'senu', name: 'Senu, the Royal Architect', short: 'SENU', tag: 'Dynasty · The Great Ramp', faction: 'tomb',
    desc: 'He has looked at your wall and he has remarks. He picks one stretch of it and builds a road to the top, block by block. When it is done his whole army walks up, and with the next assault he picks another wall.',
    lore: [
      'THE RAMP goes up against one stretch of wall. Every servant with a block brings it nearer; a Colossus brings five at once.',
      'Kill them on the way, best with boiling oil from that very wall. A dropped block stays there, and the next one picks it up.',
      'Finished, four men walk up side by side. There is no ladder to cut and no gate to hold: hold the top.',
      'WHAT HE HAS BUILT STAYS. With each assault he begins ANOTHER, at another wall, but never before the last one is finished: the more carriers you stop, the fewer ramps there are at the end.',
      'GRAVE BEETLES dig under that same wall and come up in the yard behind it. The moving earth shows where.',
    ],
  },
  {
    id: 'nerion', name: 'Prince Nerion', short: 'NERION', tag: 'Black Court · The Night Flight', faction: 'drowned',
    desc: 'Thrown out of his own kingdom for cruelty, and he took it as a compliment. He has come for one crown, and his dragon goes wherever it goes. So lead it.',
    lore: [
      'HE CIRCLES outside on his dragon, and no arrow reaches him. Then a violet lane FOLLOWS YOUR COMMANDER for 6 seconds, along the wall he is on. It stops, and 3 seconds later the dragon flies down it.',
      'WHOEVER IS ON FOOT in the lane dies at once, your Commander too, however much health he has. Riders and giants lose half of theirs.',
      'So lead it to where nobody stands, and step out when it stops. It is back in half a minute.',
      'Or over HIS OWN MEN. The dragon does not choose.',
      'DRAKES run up the bare wall FARTHEST from your Commander, without a ladder. Keep a few swords on every wall.',
    ],
  },
  {
    id: 'corvane', name: 'Admiral Corvane', short: 'CORVANE', tag: 'Black Court · Anchors Away', faction: 'drowned',
    desc: 'He has not set foot on dry land for sixty years. He throws an anchor into your wall and winds it in, wall and all, and by the last assault he has three at it at once.',
    lore: [
      'THE GREAT ANCHOR stops before a wall, throws, and winds. That wall is down in 25 seconds, whatever it is made of.',
      'CUT THE CHAIN where it bites, up on the wall, by hand: your Commander and every swordsman posted there. The next throw takes them 20 seconds.',
      'BREAK THE ENGINE with bows, from the walls. That ends it. Arrows do half damage to it, bolts far more.',
      'So post a sword or two on every wall, and keep your bowmen where they reach several.',
      'If a wall does fall, THE THREE SISTERS walk in through it. Each head bites a different man, and they fall one by one. Hold the gap, and let your Masons close it.',
    ],
  },
  {
    id: 'velka', name: 'Mistress Velka', short: 'VELKA', tag: 'Black Court · The Cage', faction: 'drowned',
    desc: 'She does not kill your men, she keeps them. Before each great assault her chains empty the wall where they stand closest together. Space them out, or go and get them back.',
    lore: [
      'HER CHAINS come down three times, before her second, third and fourth assault. Her cage tower comes to the wall where most of your men stand close together, and a circle marks the place for 6 seconds.',
      'SHE TAKES 12 AT MOST, those nearest the middle. Never your Commander, and never a man in the courtyard. SPACE YOUR MEN OUT along the walls and she goes home with three or four.',
      'THE CAGE TOWER waits out there with them, and comes to that same wall with the assault. It is a siege tower too: the bridge comes down, and her army with it.',
      'NO BOWMAN OF YOURS SHOOTS AT IT with your men inside. An empty cage protects nothing.',
      'BREAK IT BY HAND, and fast: your Commander, swordsmen, halberdiers. Once its bridge is down, a Headsman takes one man every 5 seconds.',
      'Everybody still inside comes home: they walk back to their posts, at half their health, for nothing.',
    ],
  },
  {
    id: 'rowan', name: 'Lady Rowan', short: 'ROWAN', tag: 'Walking Wood · The Planting', faction: 'grove',
    desc: 'She knows the name of every tree you cut down to build this. She has come to plant them again, and she is starting with your courtyard.',
    lore: [
      'OWLS bring golden ACORNS once along your walls, then over your courtyard. Shot down before that, they drop nothing.',
      'WHERE ONE FALLS, A TREE GROWS. In 30 seconds it is an Old Birch, awake, inside your castle. Your Commander cuts a sapling down, and so does anyone with a blade posted near it.',
      'By the last assault there are up to four at once. Which one first?',
      'THE MOTHER ROOT stands far off, and her root crawls to your wall and up it. CUT IT UP THERE and it withers; it starts again elsewhere. Your bows can break the tree itself, slowly.',
      'FAR BOWS outreach your walls, not your towers. Behind a HEDGE no arrow from the front finds them.',
    ],
  },
  {
    id: 'yew', name: 'Old Yew', short: 'YEW', tag: 'Walking Wood · The Moving Forest', faction: 'grove',
    desc: 'There is a wood before your north wall. It was not there this morning. You are nearly sure of it.',
    lore: [
      'YOU WILL SEE NO ARMY, only woods round your castle, and it is in them. At first three, by the last assault six.',
      'A WOOD WALKS WHILE NOBODY LOOKS. With your Commander on the wall it is coming to, it stands still. From the courtyard he sees none of them.',
      'AT YOUR WALL IT TAKES ROOT, and up to thirty walk up the roots. Cut both by hand, and those still inside stand at the foot of the wall.',
      'YOUR BOWS THIN IT OUT, all the way. So hold it still where they reach it. Felled, everybody in it stands in the open, far from your wall. Boiling oil does it twice the harm.',
      'YOUR COMMANDER CAN ONLY BE ON ONE WALL. The others need men of their own.',
      'LAST OF ALL HE COMES HIMSELF, and he does not move while you look at him either.',
    ],
  },
  {
    id: 'hern', name: 'Hern the Huntsman', short: 'HERN', tag: 'Walking Wood · The Hunt', faction: 'grove',
    desc: 'Nobody has seen his face, and nobody has outrun him. You will see the stag first.',
    lore: [
      'THE WHITE STAG COMES FIRST, and stands before the wall that the fewest of your bows reach. There the whole hunt comes in.',
      'SO YOU CHOOSE THE WALL, by where you post your bows. Until his horn sounds, it still looks for a quieter one.',
      'LEAVE ONE WALL WITHOUT BOWS, and wait there with everything that carries a blade.',
      'WOUND THE STAG AND IT RUNS to another wall. Whoever is not on a ladder yet runs after it, past your archers. The third time, it falls.',
      'WITHOUT A STAG the hunt has no wall of its own. The next one comes with the next assault.',
      'IN THE LAST ASSAULT he rides it himself, with two more: three walls. Bring his down, and he fights on, on foot.',
    ],
  },
];

export function getDirector(id) {
  return DIRECTORS.find((d) => d.id === id) || DIRECTORS[1];
}

// ---------------------------------------------------------------- breach doctrines
// Controls how courtyard infiltrators split between rampart/tower clearing,
// courtyard garrison combat, and direct Keep rushes by Warlord & insideCount tier:
//   low (1–10 inside), mid (11–20), flood (20+). Each pair is [rampartShare, keepShare].
export const AGILE_FLANKERS = new Set(['invader_raider', 'ork_night_goblin', 'ork_savage', 'undead_skeleton', 'lily_peasant', 'lily_footman', 'dwarf_berserker', 'tomb_mummy', 'drowned_blade', 'drowned_dancer', 'grove_guard', 'grove_twigling']);
export const HEAVY_LINEBREAKERS = new Set(['invader_knight', 'ork_black', 'undead_swordsman', 'lily_knight', 'dwarf_hammer', 'tomb_lidbearer', 'drowned_headsman']);

export const BREACH_DOCTRINES = {
  hern: {
    cap: 12,
    low: [0.30, 0.10],
    mid: [0.35, 0.25],
    flood: [0.35, 0.40],
    bark: 'It is in the open. Run.',
  },
  yew: {
    cap: 10,
    heavyClimbs: true,
    low: [0.40, 0],
    mid: [0.40, 0.20],
    flood: [0.30, 0.35],
    bark: 'Go on in. Nobody saw you.',
  },
  rowan: {
    cap: 10,
    heavyClimbs: true,
    low: [0.40, 0],
    mid: [0.40, 0.20],
    flood: [0.30, 0.35],
    bark: 'Up the steps, softly. And mind the seedlings.',
  },
  vesper: {
    cap: 12,
    heavyClimbs: false,
    low: [0.45, 0],
    mid: [0.50, 0.20],
    flood: [0.35, 0.30],
    bark: 'Take the towers — silence their bows!',
  },
  ironmaw: {
    cap: 6,
    heavyClimbs: true,
    low: [0.10, 0],
    mid: [0.20, 0.30],
    flood: [0.15, 0.50],
    bark: 'Clear the battlements — crush the wall guards!',
  },
  skabnatch: {
    cap: 12,
    heavyClimbs: false,
    low: [0.55, 0],
    mid: [0.45, 0.20],
    flood: [0.30, 0.35],
    bark: "Up da steps, sneaky-like! Stab da shooty ones!",
  },
  gorgrak: {
    cap: 9,
    heavyClimbs: true,
    low: [0.25, 0],
    mid: [0.35, 0.20],
    flood: [0.25, 0.25],
    bark: 'UP ON DA WALLS! KRUMP DA BOW-BOYZ!',
  },
  grubnak: {
    cap: 6,
    heavyClimbs: false,
    low: [0.10, 0],
    mid: [0.15, 0.30],
    flood: [0.10, 0.55],
    bark: "A few boyz up da steps — rest o' ya, swamp da Keep!",
  },
  vaelith: {
    cap: 10,
    heavyClimbs: true,
    low: [0.30, 0],
    mid: [0.35, 0.25],
    flood: [0.25, 0.40],
    bark: 'Up the walls, my faithful. Silence the living.',
  },
  tallow: {
    cap: 9,
    heavyClimbs: false,
    low: [0.25, 0],
    mid: [0.30, 0.25],
    flood: [0.25, 0.40],
    bark: 'Up the stairs, dears. See that everybody is in bed.',
  },
  ulka: {
    cap: 9,
    heavyClimbs: false,
    low: [0.20, 0],
    mid: [0.30, 0.25],
    flood: [0.20, 0.40],
    bark: 'Foot boyz up da towers! Leave da yard ta da wolves!',
  },
  // (his heavy foot is for the hold; up the stairs go the few who are asked to)
  valmont: {
    cap: 6,
    heavyClimbs: false,
    low: [0.10, 0],
    mid: [0.20, 0.30],
    flood: [0.15, 0.50],
    bark: 'Would somebody be so good as to clear those stairs?',
  },
  jehanne: {
    cap: 12,
    heavyClimbs: false,
    low: [0.45, 0],
    mid: [0.45, 0.20],
    flood: [0.30, 0.35],
    bark: 'Stairs! At last something with a handrail. Up, all of you!',
  },
  perrin: {
    cap: 9,
    heavyClimbs: true,
    low: [0.35, 0],
    mid: [0.40, 0.20],
    flood: [0.30, 0.30],
    bark: 'The stairs, the stairs! For those with feet! I\'ll take the air, it\'s twice as neat!',
  },
  hargrim: {
    cap: 8,
    heavyClimbs: true,
    low: [0.25, 0],
    mid: [0.30, 0.25],
    flood: [0.20, 0.45],
    bark: 'Up those stairs. Somebody up there owes me for a ladder.',
  },
  brunna: {
    cap: 8,
    heavyClimbs: false,
    low: [0.20, 0],
    mid: [0.25, 0.30],
    flood: [0.20, 0.45],
    bark: 'WHAT? STAIRS? YES, LOVELY STAIRS! GO UP THEM!',
  },
  skarn: {
    cap: 12,
    heavyClimbs: false,
    low: [0.45, 0],
    mid: [0.45, 0.15],
    flood: [0.35, 0.30],
    bark: 'Up the stairs! It is a much better view to die with!',
  },
  tiaret: {
    cap: 8,
    heavyClimbs: true,
    low: [0.25, 0],
    mid: [0.30, 0.25],
    flood: [0.20, 0.40],
    bark: 'Go up and count the towers. I am charging for each.',
  },
  velka: {
    cap: 10,
    heavyClimbs: true,
    low: [0.35, 0],
    mid: [0.35, 0.15],
    flood: [0.20, 0.30],
    bark: 'A door. How considerate. Go in, all of you, and wipe your feet.',
  },
  corvane: {
    cap: 10,
    heavyClimbs: true,
    low: [0.35, 0],
    mid: [0.35, 0.15],
    flood: [0.20, 0.30],
    bark: 'She is holed! In through the gap, the lot of you, before they plug her.',
  },
  nerion: {
    cap: 10,
    heavyClimbs: true,
    low: [0.40, 0],
    mid: [0.40, 0.20],
    flood: [0.30, 0.35],
    bark: 'Up those stairs. Whoever brings me the crown may choose his own cabin.',
  },
  nebamun: {
    cap: 10,
    heavyClimbs: false,
    low: [0.30, 0],
    mid: [0.35, 0.25],
    flood: [0.25, 0.40],
    bark: 'Up the stairs. You have done it before. You will do it again.',
  },
  senu: {
    cap: 10,
    heavyClimbs: true,
    low: [0.35, 0],
    mid: [0.35, 0.25],
    flood: [0.25, 0.40],
    bark: 'Those steps are uneven. Go up them anyway.',
  },
};

export function getBreachDoctrine(directorId) {
  return BREACH_DOCTRINES[directorId] || BREACH_DOCTRINES.ironmaw;
}

// ---------------------------------------------------------------- difficulties
export const DIFFICULTIES = [
  {
    id: 'skirmish', name: 'Skirmish', tag: 'Easy',
    desc: 'Thin raiding parties. Time to learn the ramparts.',
    spawnMul: 1.10, hpMul: 0.85, dmgMul: 0.80, goldMul: 1.15, siegeMul: 0.9,
  },
  {
    id: 'assault', name: 'Assault', tag: 'Fair',
    desc: 'Bolder warbands and the first siege engines. Learn to answer them.',
    spawnMul: 1.40, hpMul: 0.92, dmgMul: 0.90, goldMul: 1.08, siegeMul: 1.05,
  },
  {
    id: 'siege', name: 'Siege', tag: 'Normal',
    desc: 'A proper siege: ladders, towers and rams in concert.',
    spawnMul: 1.70, hpMul: 1.00, dmgMul: 1.00, goldMul: 1.00, siegeMul: 1.2,
  },
  {
    id: 'onslaught', name: 'Onslaught', tag: 'Hard',
    desc: 'Wave after wave, heavier engines, little time to breathe.',
    spawnMul: 2.15, hpMul: 1.08, dmgMul: 1.08, goldMul: 0.95, siegeMul: 1.4,
  },
  {
    id: 'laststand', name: 'Last Stand', tag: 'Brutal',
    desc: 'Relief is late and the horizon is black with steel.',
    spawnMul: 2.60, hpMul: 1.15, dmgMul: 1.15, goldMul: 0.90, siegeMul: 1.6,
  },
];

DIFFICULTIES.forEach((d, i) => { d.rank = i; }); // 0 = easiest … 4 = hardest

export function getDifficulty(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES.find((d) => d.id === 'siege');
}

// Every attacker walks at this fraction of its listed speed (gives the player
// time to react). Rolling engines (towers, rams) are not affected.
/** Hern's White Stag (js/sim/hunt.js). back: px before the wall's foot that it stands, as far as there is room; wounds: how often it is
 * wounded, the last time to death; run: how much faster it runs then; pace: how much faster his people go than Lady Rowan's, and carry; follow: seconds the hunt runs after it at most;
 * holds: the share of its life a ladder keeps at the stag's wall (anybody else's keep a fifth); climb: seconds up it */
export const HUNT = { back: [125, 110, 95, 80, 65, 50], wounds: 3, run: 2.3, pace: 1.35, holds: 0.7, climb: 1.8, follow: 16 };
export const INVADER_SPEED_MUL = 0.9;

// Physical footprint of each unit (px radius at the feet): half the width of its body as drawn,
// shield included; capes, banners and
// weapons held clear of it left out. Decided by eye: tests/body-sizes.mjs says when the art has changed.
export const BODY_RADIUS = {
  ork_night_goblin: 7.5, ork_forest_goblin: 6.5, ork_shaman: 8.5, ork_savage: 10, ork_black: 11.5,
  ork_mason: 9.5, undead_gravedigger: 8, dwarf_mason: 9.5, lily_mason: 8, ork_troll: 19.5, ork_giant: 26, ork_cave_goblin: 7.5, ork_wolf_rider: 15, ork_boyz: 11,
  undead_skeleton: 7.5, undead_swordsman: 8.5, undead_archer: 7.5, undead_zombie: 9,
  undead_rider: 15, undead_wraith: 9, undead_hulk: 20, undead_mourner: 7.5, undead_lord: 22,
  lily_peasant: 6.5, lily_footman: 9.5, lily_bowman: 7.5, lily_knight: 11, lily_maiden: 8,
  lily_tourney: 15, lily_pegasus: 15, lily_griffin: 19.5, lily_valmont: 17, lily_jehanne: 9, lily_perrin: 16, dwarf_copter: 17,
  dwarf_warrior: 9, dwarf_gunner: 8, dwarf_hammer: 10, dwarf_berserker: 8.5, dwarf_miner: 9, dwarf_crew: 8,
  dwarf_ancestor: 19, dwarf_king: 19,
  tomb_lidbearer: 9.5, tomb_mummy: 7.5, tomb_bowman: 7.5, tomb_beetle: 13, tomb_embalmer: 8, tomb_chariot: 16.5,
  tomb_soulbird: 11, tomb_colossus: 21, tomb_queen: 10, tomb_mason: 8,
  drowned_wright: 8, drowned_wyrm: 19,
  drowned_velka: 10, drowned_corvane: 10, drowned_blade: 9, drowned_spiner: 7.5, drowned_dancer: 8, drowned_headsman: 9.5, drowned_drake: 15, drowned_nerion: 16, drowned_sisters: 21,
  grove_guard: 9, grove_archer: 7.5, grove_twigling: 7, grove_gardener: 8, grove_fox: 15, grove_owl: 13, grove_sapling: 11, grove_birch: 20, grove_lady: 10, grove_yew: 22, grove_stag: 15, grove_hern: 10, grove_hern_up: 15,
  invader_raider: 9.5, invader_archer: 8.5, invader_knight: 11,
  defender_shieldbearer: 9, defender_halberdier: 8.5, defender_longbowman: 7.5,
  defender_crossbowman: 7.5, defender_mason: 7.5, defender_commander: 9,
};
for (const id of Object.keys(HOST_DEFENDERS)) BODY_RADIUS[id] = BODY_RADIUS[artOf(id)];
const WINGS = 1.8; // in the air (layer 2) its wings are out: it takes this much more room
// How tall those are who stand well above a foot soldier: px from the feet to the top of the art. At the foot of a south wall
// that much of them is drawn up over the wall-walk, and over whoever stands there (keepsBack, js/sim/movement.js). The giants,
// trolls and trees are not here: no weapon is long enough to clear the wall of them, and they mean to loom over it.
export const MAN_HEIGHT = 36;
const BODY_HEIGHT = {
  undead_rider: 60, lily_knight: 48, lily_tourney: 67, lily_valmont: 76, dwarf_ancestor: 67, dwarf_king: 67, tomb_chariot: 52, tomb_queen: 56,
  drowned_headsman: 56, drowned_drake: 55, drowned_corvane: 56, drowned_velka: 61,
  grove_fox: 55, grove_hern: 73, grove_lady: 47,
};
export const bodyHeight = (u) => BODY_HEIGHT[u.type] || MAN_HEIGHT;
export function bodyRadius(u) { return (BODY_RADIUS[u.type] || (SIEGE[u.type]?.body || 8)) * (u.layer === 2 ? WINGS : 1); }

// Movement mass: who gives way when bodies press together. The lighter of two
// overlapping units takes most of the separation (a goblin makes room for a giant, never the
// reverse); standing/fighting/queuing units count MOVE.holdMul times heavier than walkers.
export const UNIT_MASS = {
  ork_night_goblin: 1, ork_forest_goblin: 1, ork_cave_goblin: 1, ork_shaman: 1.5, ork_savage: 2,
  ork_boyz: 2.5, ork_black: 3, ork_wolf_rider: 3, ork_troll: 5, ork_giant: 8,
  undead_skeleton: 1.2, undead_swordsman: 1.5, undead_archer: 1.2, undead_zombie: 1.5,
  undead_wraith: 1.5, undead_rider: 3, undead_hulk: 5, undead_mourner: 1.2, undead_lord: 8,
  lily_peasant: 1, lily_footman: 1.5, lily_bowman: 1.2, lily_knight: 2.5, lily_maiden: 1.2,
  lily_tourney: 3, lily_pegasus: 3, lily_griffin: 5, lily_valmont: 4, lily_jehanne: 2.5, lily_perrin: 3.5,
  dwarf_warrior: 2, dwarf_gunner: 1.5, dwarf_hammer: 3, dwarf_berserker: 2, dwarf_miner: 2, dwarf_crew: 1.5,
  dwarf_ancestor: 7, dwarf_king: 5,
  tomb_lidbearer: 1.8, tomb_mummy: 1.1, tomb_bowman: 1.2, tomb_beetle: 2.5, tomb_embalmer: 1.3, tomb_chariot: 4,
  tomb_soulbird: 2, tomb_colossus: 8, tomb_queen: 4, drowned_wyrm: 6,
  drowned_velka: 4, drowned_corvane: 4, drowned_blade: 1.4, drowned_spiner: 1.2, drowned_dancer: 1.3, drowned_headsman: 2.3, drowned_drake: 3, drowned_nerion: 4, drowned_sisters: 8,
  grove_guard: 1.6, grove_archer: 1.2, grove_twigling: 1, grove_gardener: 1.2, grove_fox: 3, grove_owl: 2, grove_sapling: 20, grove_birch: 8, grove_lady: 4, grove_yew: 9, grove_stag: 7, grove_hern: 4, grove_hern_up: 7,
  invader_raider: 1.5, invader_archer: 1.2, invader_knight: 2.5,
  defender_shieldbearer: 3, defender_halberdier: 2.5, defender_longbowman: 1.5,
  defender_crossbowman: 1.5, defender_mason: 1.5, defender_commander: 4,
  defender_ork_night_goblin: 1.8, defender_ork_forest_goblin: 1.3, defender_ork_boyz: 3, defender_ork_savage: 2.5,
  defender_ork_black: 3.5, defender_ork_shaman: 1.5, defender_ork_mason: 2, defender_ork_troll: 6, defender_ork_giant: 9,
};
// (the others who serve the player: a little firmer on their feet than the same ones attacking)
for (const id of Object.keys(HOST_DEFENDERS)) UNIT_MASS[id] ??= Math.max(1.3, (UNIT_MASS[artOf(id)] || 1.5) * 1.2);
export function unitMass(u) { return UNIT_MASS[u.type] || 2; }

/**
 * What an attacker is worth in a fight, in raiders: how long it lasts times how hard it hits, from
 * its own numbers above (a goblin 0.5, a knight 1.8, a troll 5, a hulk 6.5).
 */
export function worthOf(u) {
  const c = INVADERS[u.type], r = INVADERS.invader_raider;
  if (!c) return 1;
  const might = (e) => Math.sqrt(e.hp * (e.dmg || 0) / (e.atkDur || 1) * (e.cleave || 1));
  return Math.max(0.4, might(c) / might(r));
}
export const MOVE = {
  holdMul: 4, // a standing unit's mass multiplier
  // flow-field size classes by body radius: needed clearance from masonry (px)
  classMaxR: [9.5, 16.5, Infinity], classClear: [2, 6, 9],
};
// Optional readability add-on: faction-tinted footprint under every unit.
export const FOOT_MARKERS = false;

// ---------------------------------------------------------------- the assaults (each warlord has his own: the directors)
export const SURGE_TELEGRAPH = 4.0;   // seconds of warning before a surge lands
export const SURGE_BADGE_TIME = 9.0;  // seconds the "ACTIVE SURGE" badge stays lit

// ---------------------------------------------------------------- trickle spawn pacing
export const TRICKLE = {
  firstAt: 1.5,          // ~2.1 real s, + the walk in from off the map: on screen at ~4 s
  baseInterval: 6.0,
  minInterval: 1.9,
  rampSeconds: 150,     // interval shrinks linearly to minInterval over this long
  groupMin: 2,
  groupMax: 5,
  maxInvaders: 192,
};

export const ROUT_THRESHOLD = 16;
